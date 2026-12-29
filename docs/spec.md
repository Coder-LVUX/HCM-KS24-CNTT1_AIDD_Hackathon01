# Đặc tả nghiệp vụ — CateringBox Order (Đề bài số 05)

## 1. Tổng quan & quy ước nền
- **Hệ thống:** `cateringbox-order` (Backend Spring Boot cổng `8080`, Frontend React/Vite cổng `5173`, MySQL 8 `cateringbox_db`).
- **Ngày hệ thống (`TODAY`):** đọc từ `CATERINGBOX_TODAY` trong `.env` (mặc định `2026-12-16`). Không sửa giá trị này và không dùng ngày thực của máy.
- **Trạng thái đơn (`OrderStatus`):** `PENDING` (chờ xác nhận), `CONFIRMED` (đã xác nhận), `DELIVERED` (đã giao), `CANCELLED` (đã huỷ).
- **Đơn giữ suất:** `PENDING`, `CONFIRMED`, `DELIVERED` giữ suất. Đơn `CANCELLED` **không** giữ suất.
- **Số suất còn lại của món `m` trong ngày giao `d`:**
  - `usedBoxes = sum(quantity)` của mọi đơn có `menu_item_id = m`, `delivery_date = d`, `status IN ('PENDING', 'CONFIRMED', 'DELIVERED')`.
  - `remainingBoxes = Math.max(0, m.daily_limit - usedBoxes)`.
  - Số suất còn lại không được âm.
- **Giờ chốt bếp:** bếp chốt số suất ngày giao `D` lúc 15:00 ngày `D - 1`. Vì hệ thống chỉ lưu ngày (`DATE`), mọi đơn có `deliveryDate == TODAY + 1` được coi là **đã qua giờ chốt bếp**. Giờ chốt bếp chỉ ảnh hưởng đến nghiệp vụ **tăng suất** (xem mục 6); tạo đơn và xác nhận đơn vẫn tuân theo mục 3.
- **Đơn giá & tiền suất:** `unitPrice` lưu lại đơn giá món tại thời điểm tạo đơn; `baseAmount = quantity_initial * unitPrice` (không thay đổi khi tăng suất). Mọi giá trị tiền là **số nguyên VND**.
- **Định dạng lỗi thống nhất:** `{ "error": "<thông báo>" }` với mã HTTP `400` (dữ liệu sai), `404` (không tìm thấy), `409` (vi phạm trạng thái hoặc quy tắc nghiệp vụ).

---

## 2. Thiết kế bảng MySQL mới: `quantity_change_logs`
Khai báo bằng JPA `@Entity` (`QuantityChangeLog`) để Hibernate `ddl-auto=update` tự tạo bảng khi chạy trên `init.sql` gốc hoặc bộ dữ liệu chấm khác.

| Cột | Kiểu dữ liệu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | `BIGINT` | PK, `AUTO_INCREMENT` | Mã bản ghi lịch sử |
| `order_id` | `BIGINT` | `NOT NULL` | Mã đơn hàng (`meal_orders.id`) |
| `old_quantity` | `INT` | `NOT NULL` | Số suất trước khi tăng |
| `new_quantity` | `INT` | `NOT NULL` | Số suất sau khi tăng |
| `added_boxes` | `INT` | `NOT NULL` | Số suất thêm (`new_quantity - old_quantity`) |
| `fee` | `INT` | `NOT NULL` | Phí tăng suất của riêng lần này (VND) |
| `changed_date` | `DATE` | `NOT NULL` | Ngày hệ thống (`TODAY`) khi thực hiện |

---

## 3. Mục 4.1 — Sửa lỗi tạo đơn, lọc theo ngày giao và xác nhận đơn

### 3.1. Sửa lỗi tạo đơn (`POST /api/orders`)
- **Kiểm tra hiện có (giữ nguyên):** `companyName` không rỗng (`400`), `menuItemId` bắt buộc (`400`) và tồn tại (`404`), `deliveryDate` hợp lệ định dạng `YYYY-MM-DD` và `deliveryDate > TODAY` (`400`), `quantity` nguyên `>= 5` (`400`).
- **Kiểm tra bổ sung:** tính `remainingBoxes` của món trong ngày giao `deliveryDate`.
  - Nếu `quantity > remainingBoxes` → trả `409 Conflict` (`{ "error": "Not enough boxes left for this menu item on that day" }`).
  - Nếu `quantity == remainingBoxes` → cho phép tạo bình thường (`201 Created`).
- Không được thay đổi `dailyLimit` của `MenuItem` trong DB/persistence context.

### 3.2. Lọc danh sách đơn theo ngày giao (`GET /api/orders`)
- Tham số query tuỳ chọn: `status` và `date` (`YYYY-MM-DD`).
- Hỗ trợ truyền riêng lẻ hoặc kết hợp đồng thời cả `status` và `date`.
- Nếu `status` khác giá trị enum `OrderStatus` → `400`.
- Nếu `date` có mặt và không đúng định dạng/ngày lịch hợp lệ (ví dụ `2026-13-01`, `2026-02-30`) → `400`.
- Kết quả luôn sắp xếp tăng dần theo `id`, trả `{ "orders": [...] }`.

### 3.3. Xác nhận đơn (`POST /api/orders/{id}/confirm`)
- Nếu đơn không tồn tại → `404 Not Found`.
- Nếu `order.status != PENDING` (`CONFIRMED`, `DELIVERED`, `CANCELLED`) → `409 Conflict`.
- Nếu `order.deliveryDate < TODAY` → `409 Conflict`.
- Nếu `order.deliveryDate == TODAY` → **cho phép xác nhận** (vẫn trong ngày giao).
- Thành công: cập nhật `status = CONFIRMED`, lưu DB, trả `200 OK` với `{ "order": ... }`.

### 3.4. Giao diện React (4.1)
- Bổ sung ô chọn ngày giao (`<input type="date">`) trong khu vực lọc đơn, hoạt động đồng thời với ô chọn trạng thái (có nút xoá lọc ngày hoặc để trống để xem tất cả).
- Thêm nút **Xác nhận** cho các đơn (ít nhất hiển thị/khả dụng trên dòng đơn `PENDING`) gọi API xác nhận và làm mới danh sách từ Backend.

---

## 4. Mục 4.2 — Tăng số suất có tính phí và lưu lịch sử

### 4.1. Lấy chi tiết đơn và lịch sử (`GET /api/orders/{id}`)
- Nếu đơn không tồn tại → `404 Not Found`.
- Trả `200 OK`: `{ "order": ..., "history": [...] }` với `history` là danh sách `QuantityChangeLog` của đơn sắp xếp tăng dần theo `id`.

### 4.2. Tăng số suất (`POST /api/orders/{id}/quantity`)
- Body JSON: `{ "newQuantity": <số nguyên> }`.
  - Chú ý xử lý trường hợp body rỗng hoặc `newQuantity` không phải số nguyên (chuỗi, số thập phân, null) → `400`.
- **Thứ tự kiểm tra hợp lệ:**
  1. Đơn không tồn tại → `404 Not Found`.
  2. Trạng thái đơn không phải `PENDING` hoặc `CONFIRMED` (`DELIVERED`, `CANCELLED`) → `409 Conflict`.
  3. Ngày giao đã tới hoặc đã qua (`deliveryDate <= TODAY`) → `409 Conflict`.
  4. Ngày giao là ngày mai (`deliveryDate == TODAY + 1`, đã qua giờ chốt bếp) → `409 Conflict` (theo quy tắc tự quyết tại **mục 6**).
  5. Số lần tăng suất đã đạt giới hạn (`modifyCount >= 2`) → `409 Conflict`.
  6. `newQuantity` thiếu, không phải số nguyên, hoặc `newQuantity <= order.quantity` → `400 Bad Request`.
  7. `addedBoxes = newQuantity - order.quantity > 30` → `400 Bad Request`.
  8. `addedBoxes > remainingBoxes(menuItem, deliveryDate)` → `409 Conflict`, giữ nguyên dữ liệu đơn.
  - Nếu `addedBoxes == remainingBoxes` → **cho phép** tăng suất.
  - Ghi chú về lưu lượng: khi kiểm tra `remainingBoxes`, số suất cũ của đơn đã được tính trong `usedBoxes`, nên chỉ so sánh phần tăng thêm `addedBoxes` với `remainingBoxes`.

### 4.3. Công thức tính phí tăng suất (tính riêng cho từng lần)
Dùng `unitPrice` lưu trên đơn (không lấy giá hiện tại của bảng món):
- `fullPriceBoxes = Math.min(addedBoxes, 10)` (suất thêm thứ 1 → 10: `100% unitPrice`).
- `discountedBoxes = Math.max(addedBoxes - 10, 0)` (từ suất thêm thứ 11 trở đi: `90% unitPrice`).
- Tính bằng số học nguyên (`long` trung gian):
  - `fullFee = (long) fullPriceBoxes * unitPrice`
  - `discountedFee = ((long) discountedBoxes * unitPrice * 90 + 50) / 100` (chia nguyên làm tròn gần nhất, 0.5 lên; với `unitPrice` là bội của 100/1000 VND thì chia hết chính xác)
  - `fee = Math.toIntExact(fullFee + discountedFee)`
- Ví dụ kiểm: thêm 15 suất, `unitPrice = 45.000` → `10 * 45.000 + 5 * 40.500 = 450.000 + 202.500 = 652.500`.

### 4.4. Cập nhật dữ liệu (`@Transactional`)
- `order.quantity = newQuantity`
- `order.modifyCount = order.modifyCount + 1`
- `order.addedAmount = order.addedAmount + fee`
- Lưu bản ghi mới vào `quantity_change_logs` (`order_id`, `old_quantity`, `new_quantity`, `added_boxes`, `fee`, `changed_date = TODAY`).
- Trả `200 OK`: `{ "order": updatedOrder, "fee": fee, "history": historyList }`.

### 4.5. Giao diện React (4.2)
- Thêm nút **Tăng suất** cho đơn (mở modal/khu vực nhập `newQuantity`, gửi API, hiển thị thông báo phí tăng suất lần này).
- Thêm nút **Lịch sử** trên mỗi đơn để xem danh sách các lần tăng suất tải từ `GET /api/orders/{id}`; tải lại trang (F5) lịch sử vẫn còn nguyên vì đọc từ MySQL.

---

## 5. Mục 4.3 — Giao đơn, tính phí dịch vụ, VAT và báo cáo

### 5.1. Giao đơn (`POST /api/orders/{id}/deliver`)
- Body JSON (tuỳ chọn): `{ "lateMinutes": <số nguyên >= 0> }`.
  - Nếu không gửi body hoặc `lateMinutes` là `null` → mặc định `0`.
  - Nếu `lateMinutes` âm, số thập phân hoặc không phải số → `400 Bad Request`.
- **Kiểm tra trạng thái & ngày giao:**
  1. Đơn không tồn tại → `404 Not Found`.
  2. `order.status != CONFIRMED` (`PENDING`, `DELIVERED`, `CANCELLED`) → `409 Conflict`.
  3. `order.deliveryDate != TODAY` (trước hoặc sau `TODAY`) → `409 Conflict`.
- **Công thức tính tiền (số học nguyên `long` trung gian):**
  - `subtotal = (long) baseAmount + addedAmount`
  - **Phí dịch vụ (`serviceFee`):**
    - Nếu `lateMinutes >= 30` → `serviceFee = 0` (trễ `29` phút vẫn tính phí).
    - Nếu `lateMinutes < 30`:
      - 5% tạm tính làm tròn **lên** đến hàng nghìn: `rawRoundedUp = ((subtotal * 5 + 99_999) / 100_000) * 1000`.
      - Trần tối đa `150.000`: `serviceFee = Math.min(rawRoundedUp, 150_000)`.
  - **VAT (`vatAmount`):**
    - 8% của `(subtotal + serviceFee)`, làm tròn đến hàng nghìn gần nhất (phần lẻ `>= 500` làm tròn lên):
    - `taxable = subtotal + serviceFee`
    - `vatNumerator = taxable * 8` (chia cho `100` để ra VND, chia cho `100_000` để ra số nghìn)
    - `vatAmount = ((vatNumerator + 50_000) / 100_000) * 1000`
  - **Tổng tiền:** `totalAmount = subtotal + serviceFee + vatAmount`.
- **Kiểm chứng nhanh công thức với ví dụ của đề:**
  - `subtotal = 1.350.000`, `lateMinutes = 0`:
    - `5% = 67.500` → `((1.350.000 * 5 + 99.999) / 100.000) * 1000 = (6.849.999 / 100.000) * 1000 = 68.000`.
    - `taxable = 1.418.000`, `8% = 113.440` → `((11.344.000 + 50.000) / 100.000) * 1000 = (11.394.000 / 100.000) * 1000 = 113.000`.
    - `totalAmount = 1.531.000`. (Khớp đơn `#22`.)
  - `subtotal = 1.224.000`: `5% = 61.200` → `((6.120.000 + 99.999) / 100.000) * 1000 = 62.000`. (Khớp đề.)
  - `subtotal = 3.200.000`: `5% = 160.000` → chạm trần `150.000`. (Khớp đề.)
- **Cập nhật DB & phản hồi:**
  - Lưu `lateMinutes`, `serviceFee`, `vatAmount`, `totalAmount`, `status = DELIVERED`, `deliveredDate = TODAY`.
  - Trả `200 OK`: `{ "order": updatedOrder }`.
- **Ràng buộc sau giao:** đơn `DELIVERED` gọi xác nhận hoặc tăng suất đều trả `409 Conflict`.

### 5.2. Báo cáo theo ngày giao (`GET /api/reports/daily?date=YYYY-MM-DD`)
- Nếu thiếu `date` hoặc `date` rỗng/sai định dạng/ngày lịch không tồn tại → `400 Bad Request`.
- Chỉ tính các đơn `status == DELIVERED` và `delivery_date == date`.
- Các trường trả về:
  - `date`: chuỗi `YYYY-MM-DD`.
  - `deliveredOrders`: số đơn đã giao (`int`).
  - `deliveredBoxes`: tổng `quantity` các đơn đã giao (`int`).
  - `totalDailyLimit`: tổng `daily_limit` của **tất cả** món trong `menu_items` (`int`).
  - `occupancyRate`: tỷ lệ lấp đầy `%`, làm tròn nguyên với `0.5` làm tròn lên:
    - Nếu `totalDailyLimit == 0` → `0`.
    - Ngược lại: `(int) (((long) deliveredBoxes * 100 * 2 + totalDailyLimit) / (2L * totalDailyLimit))`.
    - Kiểm ví dụ 1: `100` trên `250` → `(20000 + 250) / 500 = 40%`.
    - Kiểm ví dụ 2: `90` trên `240` → `(18000 + 240) / 480 = 38%` (chính xác `37.5` làm tròn lên `38`).
  - `revenue`: tổng `total_amount` của các đơn đó (`long`).
- Kiểm ví dụ `date = 2026-12-15` với `init.sql`: 4 đơn (`#12, #13, #14, #16`), `35+28+22+15 = 100` suất, `totalDailyLimit = 250`, `occupancyRate = 40`, `revenue = 1.786.000 + 1.512.000 + 1.360.000 + 680.000 = 5.338.000`.

### 5.3. Giao diện React (4.3)
- Thêm nút **Giao đơn** trên dòng đơn (nhập số phút trễ, mặc định `0`), hiển thị đầy đủ các cột/thông tin sau giao: phí dịch vụ, VAT, tổng tiền, phút trễ, ngày giao thực tế.
- Thêm khu vực **Báo cáo theo ngày giao**: chọn ngày (`<input type="date">`), nút xem báo cáo, hiển thị số đơn đã giao, tổng suất đã giao, tỷ lệ lấp đầy (`%`) và doanh thu (VND).

---

## 6. Quy tắc tự quyết: Tăng suất sau giờ chốt bếp (Mục 4.3)

- **Câu hỏi:** Đề không quy định trường hợp tăng số suất cho đơn giao ngày mai (`deliveryDate == TODAY + 1`, đã qua giờ chốt bếp 15:00 ngày hôm trước). Hệ thống có cho tăng suất không; nếu cho thì có điều kiện hoặc phụ phí gì?
- **Quyết định:** **Không cho phép tăng số suất** đối với đơn giao ngày mai (`deliveryDate == TODAY + 1`). API trả HTTP `409 Conflict` kèm thông báo `{ "error": "Past kitchen cutoff time for tomorrow's delivery; boxes can no longer be added" }`. Như vậy, đơn chỉ được tăng suất khi `deliveryDate >= TODAY + 2`.
- **Lý do:**
  1. Hệ thống chỉ lưu ngày (`DATE`), không có giờ, nên theo quy ước nền mọi đơn giao ngày mai đều được coi là đã qua giờ chốt bếp 15:00.
  2. Sau giờ chốt bếp, bếp đã tổng hợp định lượng nguyên liệu và lịch nấu cho ngày hôm sau; cho phép tăng thêm suất dễ gây thiếu nguyên liệu hoặc làm trễ toàn bộ ca giao hàng.
  3. Giữ mô hình tính phí tăng suất ở mục 4.2 rõ ràng và nhất quán (100% / 90%), không phát sinh ngoại lệ phụ phí chồng chéo.
- **Ca kiểm (với `init.sql`, `TODAY = 2026-12-16`):**
  - Đơn `#3` (`Cong ty Sao Viet`, món 3 `Bun bo Hue`, `deliveryDate = 2026-12-17` = `TODAY + 1`, `quantity = 25`, `status = CONFIRMED`, `modifyCount = 0`; món 3 còn `40 - 25 = 15` suất).
  - Gọi `POST /api/orders/3/quantity` với body `{ "newQuantity": 30 }`.
  - **Kết quả mong đợi:** HTTP `409 Conflict`, JSON `{ "error": "Past kitchen cutoff time for tomorrow's delivery; boxes can no longer be added" }`. Kiểm tra lại đơn `#3`: `quantity` vẫn là `25`, `modifyCount` vẫn là `0`, `addedAmount` vẫn là `0`, không có bản ghi mới trong `quantity_change_logs`.

---

## 7. Bảng trường hợp biên (Edge Cases)

| Nhóm | Trường hợp biên | Kết quả mong đợi |
|---|---|---|
| 4.1 | Tạo đơn bằng đúng `remainingBoxes` | `201 Created` |
| 4.1 | Tạo đơn lớn hơn `remainingBoxes` dù chỉ 1 suất | `409 Conflict` |
| 4.1 | Đơn `CANCELLED` cùng món, cùng ngày | Không tính vào `usedBoxes` (không giữ suất) |
| 4.1 | Lọc `date=2026-13-01` hoặc `2026-02-30` | `400 Bad Request` |
| 4.1 | Lọc kết hợp `status` + `date` | Chỉ trả đơn thoả mãn cả hai điều kiện, sort `id` tăng dần |
| 4.1 | Xác nhận đơn `PENDING` có `deliveryDate == TODAY` | `200 OK`, chuyển `CONFIRMED` |
| 4.1 | Xác nhận đơn `PENDING` có `deliveryDate < TODAY` | `409 Conflict` |
| 4.1 | Xác nhận đơn `CONFIRMED` / `DELIVERED` / `CANCELLED` | `409 Conflict` |
| 4.1 | Xác nhận đơn ID không tồn tại | `404 Not Found` |
| 4.2 | Tăng suất đúng 10 suất | Toàn bộ 10 suất tính `100% unitPrice` |
| 4.2 | Tăng suất 11 suất hoặc 15 suất | 10 suất đầu `100%`, phần còn lại `90%` |
| 4.2 | Tăng suất đúng bằng `remainingBoxes` | `200 OK`, cập nhật thành công |
| 4.2 | Tăng suất vượt `remainingBoxes` | `409 Conflict`, dữ liệu đơn và lịch sử giữ nguyên |
| 4.2 | Tăng suất thêm đúng 30 suất | Hợp lệ (nếu đủ suất còn lại) |
| 4.2 | Tăng suất thêm 31 suất | `400 Bad Request` |
| 4.2 | `newQuantity <= currentQuantity` hoặc thiếu / không phải số nguyên | `400 Bad Request` |
| 4.2 | Tăng suất lần thứ 3 (`modifyCount == 2`) | `409 Conflict` |
| 4.2 | Tăng suất đơn `deliveryDate == TODAY` hoặc `< TODAY` | `409 Conflict` |
| 4.2 | Tăng suất đơn `deliveryDate == TODAY + 1` | `409 Conflict` (quy tắc tự quyết mục 6) |
| 4.2 | Tăng suất đơn `DELIVERED` / `CANCELLED` | `409 Conflict` |
| 4.3 | Giao đơn `lateMinutes = 29` | Vẫn tính phí dịch vụ 5% (làm tròn lên hàng nghìn, trần `150.000`) |
| 4.3 | Giao đơn `lateMinutes = 30` | `serviceFee = 0`, vẫn tính VAT 8% trên `subtotal` |
| 4.3 | Giao đơn thiếu `lateMinutes` | Coi như `lateMinutes = 0` |
| 4.3 | Giao đơn `lateMinutes = -1` hoặc chuỗi/số thập phân | `400 Bad Request` |
| 4.3 | Phí dịch vụ `61.200` (tạm tính `1.224.000`) | Làm tròn lên thành `62.000` |
| 4.3 | Phí dịch vụ `160.000` (tạm tính `3.200.000`) | Chạm trần `150.000` |
| 4.3 | Giao đơn `CONFIRMED` với `deliveryDate != TODAY` | `409 Conflict` |
| 4.3 | Giao đơn `PENDING` / `DELIVERED` / `CANCELLED` | `409 Conflict` |
| 4.3 | Báo cáo thiếu `date` hoặc `date` sai | `400 Bad Request` |
| 4.3 | Báo cáo ngày không có đơn `DELIVERED` | `200 OK`, tất cả chỉ số `0` (trừ `totalDailyLimit`) |
| 4.3 | Tỷ lệ lấp đầy đúng `.5` (VD `90 / 240 = 37.5%`) | Làm tròn lên `38%` |

---

## 8. Phạm vi KHÔNG LÀM (Out of Scope)
- Không xây dựng đăng nhập, phân quyền, người dùng.
- Không thêm chức năng huỷ đơn, giảm số suất, xoá đơn hoặc CRUD thực đơn.
- Không sửa `cateringbox-order/database/init.sql`, `sample-agent.diff` hoặc `CATERINGBOX_TODAY`.
- Không thay đổi cấu trúc cột đã có trong `menu_items` và `meal_orders`.
- Không thêm thông tin giờ vào ngày giao hàng.
- Không viết kiểm thử tự động phức tạp ngoài phạm vi hoặc thay đổi build tool/framework (vẫn dùng Gradle Wrapper, Spring Boot 3.3.5, React 18, Vite 5).
