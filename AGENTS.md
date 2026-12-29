# AGENTS.md — Quy ước dự án CateringBox Order

Tệp này quy định các nguyên tắc bắt buộc khi AI agent hoặc lập trình viên làm việc trên repository này. Mọi quy tắc đều có thể kiểm chứng trực tiếp bằng mã nguồn, lệnh build hoặc kiểm thử chạy thật.

## 1. Công nghệ & môi trường
- **Backend:** Java 17 (Gradle toolchain trong `cateringbox-order/backend/build.gradle`), Spring Boot 3.3.5, Spring Data JPA, MySQL 8. Chạy bằng `.\gradlew.bat bootRun` (Windows) hoặc `./gradlew bootRun` (macOS) từ thư mục `cateringbox-order/backend/`.
- **Database:** MySQL 8, cấu hình kết nối qua `cateringbox-order/.env` (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `CATERINGBOX_TODAY`).
- **Frontend:** Node.js 18+, React 18, Vite 5 (`cateringbox-order/frontend/`). Cổng `5173`, proxy `/api` về `http://localhost:8080`.
- **Kiểm chứng build Frontend:** `npm run build` tại `cateringbox-order/frontend/` phải thoát mã `0`, không lỗi biên dịch.

## 2. Quy ước ngày hệ thống
- Luôn lấy ngày hiện tại từ `MealOrderService.getToday()` (đọc biến `CATERINGBOX_TODAY` trong `.env`, mặc định `2026-12-16`).
- **Cấm** gọi `LocalDate.now()`, `new Date()` hoặc tương đương ở Backend/Frontend cho logic nghiệp vụ.
- **Cấm** sửa giá trị `CATERINGBOX_TODAY` trong `.env` và `.env.example`.

## 3. Bảo toàn tệp gốc & thiết kế CSDL
- **Không sửa** `cateringbox-order/database/init.sql` và `sample-agent.diff`.
- Mọi bảng CSDL mới (như lịch sử tăng suất `quantity_change_logs`) phải khai báo bằng JPA `@Entity` để Hibernate (`spring.jpa.hibernate.ddl-auto=update`) tự động tạo bảng khi Backend khởi động trên `init.sql` gốc hoặc bất kỳ bộ dữ liệu chấm nào khác.
- Không viết cứng ID món, ID đơn, ngày cụ thể, tên công ty hay số tiền mẫu trong mã nguồn Backend/Frontend.

## 4. Quy ước đặt tên (tiếng Anh có nghĩa)
- **Java:** Lớp/Enum dùng `UpperCamelCase`, phương thức/biến dùng `lowerCamelCase`, hằng số dùng `UPPER_SNAKE_CASE`.
- **SQL / Cột bảng:** dùng `snake_case` (ví dụ: `quantity_change_logs`, `order_id`, `old_quantity`, `new_quantity`, `added_boxes`, `changed_date`).
- **React / JS:** Component dùng `PascalCase`, hàm/biến dùng `camelCase`.

## 5. Kiến trúc phân lớp
- `controller`: chỉ nhận HTTP request, chuyển tiếp DTO/tham số sang service và trả response JSON. Không đặt logic nghiệp vụ hay truy vấn DB trực tiếp trong controller.
- `service`: chứa toàn bộ kiểm tra quy tắc nghiệp vụ, tính tiền và điều phối transaction.
- `repository`: chỉ khai báo truy vấn Spring Data JPA.
- `dto`: đối tượng request/response rõ ràng.

## 6. Chuẩn API, dữ liệu & xử lý lỗi
- Mọi lỗi nghiệp vụ hoặc đầu vào phải ném `ApiException(HttpStatus, message)` để `GlobalExceptionHandler` trả JSON dạng `{ "error": "..." }` với đúng mã:
  - `400 Bad Request`: dữ liệu thiếu, sai định dạng, sai kiểu số nguyên, ngoài giới hạn đầu vào.
  - `404 Not Found`: không tìm thấy đơn hàng hoặc món ăn.
  - `409 Conflict`: vi phạm trạng thái hoặc quy tắc nghiệp vụ (vượt số suất còn lại, sai trạng thái, quá ngày/chưa tới ngày giao, đã qua giờ chốt bếp, vượt số lần tăng suất).
- Parse ngày chặt định dạng `YYYY-MM-DD` qua `MealOrderService.parseStrictDate(...)` (chặn các ngày sai như `2026-13-01`, `2026-02-30`).
- Tiền tệ là **số nguyên VND**: tính toán bằng số học nguyên (`long` cho phép nhân/chia trung gian) để tránh sai số dấu phẩy động khi tính 90%, 5%, 8% và làm tròn hàng nghìn.
- Giữ nguyên hợp đồng các API đã có: `GET /api/health`, `GET /api/menu-items`, `GET /api/orders` (sắp xếp tăng dần theo `id`, hỗ trợ lọc `status`), `POST /api/orders` (trả `201` với `{ "order": ... }`).

## 7. An toàn JPA & Transaction
- **Cấm** gọi setter làm thay đổi state của entity tham chiếu đang được Hibernate quản lý (ví dụ `menuItem.setDailyLimit(...)`) khi chỉ thực hiện phép tính đọc. Mọi tính toán số suất còn lại dùng biến cục bộ.
- Mọi thao tác ghi nhiều bảng (ví dụ cập nhật `meal_orders` + thêm bản ghi vào `quantity_change_logs`) bắt buộc đánh dấu `@Transactional` để đảm bảo rollback toàn bộ nếu có lỗi.
- Khi kiểm tra số suất còn lại, đảm bảo kết quả không âm (`Math.max(0, dailyLimit - usedBoxes)`).

## 8. Quy ước Frontend
- Mọi lệnh gọi API tập trung trong `cateringbox-order/frontend/src/api/ordersApi.js`.
- Giữ nguyên các chức năng đã có: xem thực đơn trong form tạo đơn, tạo đơn (chặn < 5 suất), xem danh sách đơn và lọc theo trạng thái.
- Không để phát sinh lỗi đỏ trên Console trình duyệt.
- Sau thao tác cập nhật/xác nhận/tăng suất/giao đơn phải tải lại dữ liệu từ Backend (không chỉ giữ ở state bộ nhớ) để khi tải lại trang dữ liệu vẫn nhất quán.

## 9. Quy ước Git & bảo mật
- Commit đầu tiên phải là `starter-kit` nguyên bản chưa sửa.
- Chia nhỏ các commit theo tiến độ rõ ràng (tối thiểu 3 commit sau commit đầu).
- **Tuyệt đối không commit:** `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`, `frontend/dist/`.
- **Không tự ý chạy `git push`** nếu chưa có yêu cầu rõ ràng từ người dùng.
- Trước khi hoàn tất mỗi mốc: kiểm tra `git status` sạch và `git diff --stat` đúng phạm vi.
