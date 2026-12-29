# Kế hoạch triển khai — CateringBox Order (3 lần push Git)

> Nguyên tắc: chỉ chạy `git push` khi có lệnh của người dùng. Mọi bước đều kèm tiêu chí kiểm chứng thực tế trước khi chuyển bước tiếp theo.

---

## Lần push 1 — Khởi tạo & Chuẩn bị tài liệu trước khi giao việc

### Bước 1 (Commit 1): Commit `starter-kit` nguyên bản chưa sửa
- **Phạm vi:** toàn bộ tệp gốc trong `starter-kit/` (không gồm `.env`, `backend/.gradle/`, `backend/build/`, `frontend/node_modules/`).
- **Cách kiểm:**
  - `git show --stat HEAD` hiển thị đúng 35 tệp gốc của starter-kit.
  - `git ls-files` không chứa `.env`, `.gradle/`, `build/`, `node_modules/`, `dist/`.

### Bước 2 (Commit 2): Tài liệu quy ước, đặc tả và kế hoạch
- **Tệp tạo/sửa:** `AGENTS.md`, `docs/spec.md`, `docs/plan.md`, `submission.md` (cập nhật thông tin sinh viên và mục 1).
- **Nội dung bắt buộc:** quy ước kiểm chứng được, đặc tả đầy đủ trường hợp biên & phạm vi không làm, quy tắc tự quyết mục 4.3 (chặn tăng suất sau giờ chốt bếp `deliveryDate == TODAY + 1`).
- **Cách kiểm:**
  - `git log --oneline` có đúng 2 commit.
  - `git status` sạch (`nothing to commit, working tree clean`).
  - `git diff HEAD~1 -- sample-agent.diff cateringbox-order/database/init.sql` trống.

---

## Lần push 2 — Triển khai Mục 4.1 & Mục 4.2 (Backend + MySQL + React)

*(Điều kiện tiên quyết: người dùng đã cấu hình đúng `DB_PASSWORD` trong `cateringbox-order/.env` và MySQL 8 đang chạy.)*

### Bước 3 (Commit 3): Mục 4.1 — Sửa lỗi tạo đơn, lọc ngày giao và xác nhận đơn
- **Backend:**
  - `MealOrderRepository`: thêm truy vấn theo ngày giao, theo trạng thái + ngày giao, và theo `(menuItemId, deliveryDate, statuses)`.
  - `MealOrderService`: thêm hàm `remainingBoxes` (không mutate entity `MenuItem`), sửa `createOrder` chặn vượt suất còn lại (`409`), sửa `listOrders(status, date)` hỗ trợ kết hợp cả hai bộ lọc và validate `date` chặt (`400`), thêm `confirmOrder(id)`.
  - `MealOrderController`: nhận `@RequestParam(required = false) String date`, thêm `POST /api/orders/{id}/confirm`.
- **Frontend:**
  - `ordersApi.js`: truyền `date` trong `fetchOrders`, thêm `confirmOrder(id)`.
  - `App.jsx`: thêm ô chọn ngày giao ở bộ lọc (hoạt động cùng lọc trạng thái) và nút **Xác nhận**.
- **Cách kiểm:**
  - Nạp `init.sql`, khởi động Backend (`.\gradlew.bat bootRun`), gọi API thật: tạo đơn vượt suất còn lại (`409`), tạo đơn bằng đúng suất còn lại (`201`), lọc `date=2026-12-18` (`#5,#6,#7,#8`) + `status=PENDING` (`#5,#7`), ngày sai `2026-13-01` (`400`), xác nhận đơn `PENDING` ngày hôm nay/tương lai (`200`), sai trạng thái (`409`), quá ngày (`409`), không tồn tại (`404`).
  - Thao tác lọc ngày và bấm Xác nhận trên React UI, reload trang kiểm tra dữ liệu còn giữ nguyên.
  - **Tạo đơn dưới 5 suất.** Trên dữ liệu mẫu, món 6 ngày `2026-12-24` còn đủ 30 suất. Đếm số đơn của món trong ngày đó, rồi gọi `POST /api/orders` với `{"companyName":"Minimum quantity test","menuItemId":6,"deliveryDate":"2026-12-24","quantity":4}`. Kỳ vọng HTTP `400` với trường `error`. Đếm lại, số đơn phải bằng trước khi gọi.
  - **Xác nhận đơn đã quá ngày.** Với `TODAY = 2026-12-16`, tạo một đơn thử ở trạng thái `PENDING` trong CSDL thử bằng SQL dưới đây. Dùng `order_id` vừa nhận để gọi `POST /api/orders/{order_id}/confirm`. Kỳ vọng HTTP `409` và khi đọc lại đơn trong MySQL, trạng thái vẫn là `PENDING`.

    ```sql
    INSERT INTO meal_orders
      (menu_item_id, company_name, delivery_date, quantity, unit_price, base_amount, status)
    SELECT id, 'Past delivery test', '2026-12-15', 5, unit_price, 5 * unit_price, 'PENDING'
    FROM menu_items WHERE id = 6;
    SELECT LAST_INSERT_ID() AS order_id;
    ```

### Bước 4 (Commit 4): Mục 4.2 — Tăng số suất có tính phí và lưu lịch sử
- **Backend & MySQL:**
  - Thêm entity `QuantityChangeLog` (bảng `quantity_change_logs`), `QuantityChangeLogRepository`, DTO `ChangeQuantityRequest` (kiểm soát parse JSON/số nguyên chặt).
  - `MealOrderService`: thêm `calculateAddedFee` bằng số học nguyên, `getOrderDetail(id)`, `@Transactional changeQuantity(id, newQuantity)` (validate đủ thứ tự: `404`, trạng thái `409`, `deliveryDate <= TODAY` `409`, `deliveryDate == TODAY + 1` `409` theo mục 6 của `docs/spec.md`, `modifyCount >= 2` `409`, `newQuantity` sai `400`, `addedBoxes > 30` `400`, vượt `remainingBoxes` `409`).
  - `MealOrderController`: thêm `GET /api/orders/{id}` và `POST /api/orders/{id}/quantity`.
- **Frontend:**
  - `ordersApi.js`: thêm `fetchOrderDetail(id)`, `changeOrderQuantity(id, newQuantity)`.
  - `App.jsx` & `styles.css`: thêm nút **Tăng suất** (nhập số suất mới, hiển thị phí lần này) và nút **Lịch sử** xem bảng lịch sử tăng suất đọc từ MySQL.
- **Cách kiểm:**
  - Gọi API thật: thêm 1–10 suất, thêm từ 11 suất (VD 15 suất), thêm vượt suất còn lại (`409`, đơn không đổi), thêm bằng đúng suất còn lại (`200`), tăng suất lần 3 trên `#9` (`409`), `newQuantity` thiếu/nhỏ hơn/thêm > 30 (`400`), đơn đã tới ngày giao (`409`), đơn giao ngày mai `#3` (`409` theo quy tắc tự quyết), đơn `DELIVERED`/`CANCELLED` (`409`), kiểm tra bản ghi trong MySQL bảng `quantity_change_logs`.
  - Reload trang trên UI và mở lại lịch sử vẫn còn nguyên.

---

## Lần push 3 — Triển khai Mục 4.3, Phản biện 4.4 & Hoàn thiện nộp bài

### Bước 5 (Commit 5): Mục 4.3 — Giao đơn, tính phí dịch vụ, VAT và báo cáo theo ngày
- **Backend:**
  - Thêm DTO `DeliverOrderRequest` (validate `lateMinutes` tuỳ chọn nguyên `>= 0`, sai kiểu/âm → `400`).
  - `MealOrderService`: thêm hàm tính phí dịch vụ (5% làm tròn lên hàng nghìn, trần `150.000`, miễn phí khi `lateMinutes >= 30`), VAT (8% làm tròn gần nhất `>= 500` lên), `deliverOrder(id, lateMinutes)`, `getDailyReport(date)` (làm tròn `0.5` lên).
  - `MealOrderController`: thêm `POST /api/orders/{id}/deliver`.
  - Thêm `ReportController` với `GET /api/reports/daily?date=YYYY-MM-DD`.
- **Frontend:**
  - `ordersApi.js`: thêm `deliverOrder(id, lateMinutes)`, `fetchDailyReport(date)`.
  - `App.jsx` & `styles.css`: thêm nút **Giao đơn** (ô nhập `lateMinutes`), hiển thị phí dịch vụ/VAT/tổng tiền/phút trễ/ngày giao thực tế, và khu vực **Báo cáo theo ngày giao**.
- **Cách kiểm:**
  - Gọi API thật: giao đúng giờ (`#1`), giao trễ `29` phút (vẫn tính phí), giao trễ `>= 30` phút (`serviceFee = 0`), đơn có tạm tính chạm trần `150.000`, kiểm tra làm tròn lên `61.200 -> 62.000`, `lateMinutes` âm/sai kiểu (`400`), giao sai trạng thái hoặc sai ngày (`409`), không tồn tại (`404`), sau `DELIVERED` xác nhận/tăng suất đều `409`.
  - Báo cáo `2026-12-15` (4 đơn, 100 suất, `40%`, doanh thu `5.338.000`), kiểm ca `90/240 -> 38%`, thiếu/sai `date` (`400`).
  - Kiểm tra trên giao diện React không có lỗi đỏ Console.
  - **Giao đơn chạm trần phí dịch vụ.** Sau khi kiểm báo cáo mẫu (tổng `dailyLimit = 250`), chạy các câu SQL dưới đây trong cùng một phiên MySQL trên CSDL thử. Món mới có 40 suất, đơn giá 80.000 đồng. Đơn thử đã xác nhận, giao đúng `TODAY`, tạm tính 3.200.000 đồng.

    ```sql
    INSERT INTO menu_items (name, unit_price, daily_limit)
    VALUES ('Service fee cap test', 80000, 40);
    INSERT INTO meal_orders
      (menu_item_id, company_name, delivery_date, quantity, unit_price, base_amount, status)
    VALUES (LAST_INSERT_ID(), 'Fee cap test', '2026-12-16', 40, 80000, 3200000, 'CONFIRMED');
    SELECT LAST_INSERT_ID() AS order_id;
    ```

    Gọi `POST /api/orders/{order_id}/deliver` với `{"lateMinutes":0}`. Phí 5% trước khi áp trần là 160.000 đồng. Kỳ vọng HTTP `200`, `status = DELIVERED`, `serviceFee = 150000`, `vatAmount = 268000` và `totalAmount = 3618000`. Đọc lại đơn trong MySQL để đối chiếu các giá trị đã lưu.

### Bước 6 (Commit 6): Mục 4.4 phản biện `sample-agent.diff`, tổng kiểm tra & hoàn thiện `submission.md`
- Đọc kỹ `sample-agent.diff` (không sửa tệp này), ghi chính xác 3 lỗi vào bảng mục 5 của `submission.md` kèm đoạn mã lỗi, hậu quả (có ví dụ bằng dữ liệu mẫu), và cách sửa đúng.
- Dừng Backend → nạp lại `init.sql` gốc sạch → khởi động lại Backend → chạy lại bộ ca kiểm chứng thực tế để ghi nguyên văn đầu vào/kết quả vào mục 2, 3, 4 của `submission.md`.
- Chạy `npm run build` trong `cateringbox-order/frontend/`.
- Dán kết quả `git log --oneline`, `git diff --stat <commit đầu> HEAD`, `git status` và `npm run build` vào mục 6 của `submission.md`, kèm nhận xét phạm vi sửa.
- Kiểm tra cuối: `git status` sạch, `sample-agent.diff` và `database/init.sql` nguyên vẹn, không track `.env`/build/`node_modules`.
