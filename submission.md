# PHIẾU NỘP BÀI – HACKATHON 01

- **Mã đề:** 05
- **Họ và tên:** Nguyễn Lê Vũ
- **Lớp:** HCM-KS24-CNTT1
- **Link repository GitHub:** https://github.com/Coder-LVUX/HCM-KS24-CNTT1_AIDD_Hackathon01
- **Hệ điều hành:** Windows
- **Phiên bản Java, Node.js:** Java 17.0.14 (Gradle toolchain thực tế khi chạy `bootRun`) / OpenJDK 21.0.11 (PATH), Node.js v24.16.0, MySQL 8.4.13

---

## 1. Tài liệu chuẩn bị trước khi giao việc cho agent (mục 4.5)

Ghi đường dẫn các tệp quy ước dự án, đặc tả và kế hoạch trong repository (giảng viên chấm trực tiếp trên các tệp này). Ghi rõ tệp và mục chứa quyết định của bạn về trường hợp tăng suất sau giờ chốt bếp (mục 4.3):

```text
- Quy ước dự án cho agent: AGENTS.md
- Đặc tả nghiệp vụ (đầy đủ trường hợp biên & phạm vi không làm): docs/spec.md
  - Quy tắc tự quyết về tăng suất sau giờ chốt bếp (mục 4.3): docs/spec.md, mục "6. Quy tắc tự quyết: Tăng suất sau giờ chốt bếp (Mục 4.3)"
- Kế hoạch triển khai theo từng bước và cách kiểm: docs/plan.md
```

---

## 2. Bằng chứng chạy thật – mục 4.1 (Sửa lỗi tạo đơn, lọc theo ngày giao, xác nhận đơn)

Chạy thật trên `cateringbox_db` mới nạp từ `cateringbox-order/database/init.sql` (`TODAY = 2026-12-16`), Backend Spring Boot chạy bằng `.\gradlew.bat bootRun`:

```shell
curl.exe -s http://localhost:8080/api/health
curl.exe -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d "{\"companyName\":\"Vuot Suat Co\",\"menuItemId\":4,\"deliveryDate\":\"2026-12-19\",\"quantity\":10}"
curl.exe -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d "{\"companyName\":\"Vua Du Co\",\"menuItemId\":4,\"deliveryDate\":\"2026-12-19\",\"quantity\":5}"
curl.exe -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d "{\"companyName\":\"Minimum quantity test\",\"menuItemId\":6,\"deliveryDate\":\"2026-12-24\",\"quantity\":4}"
curl.exe -s "http://localhost:8080/api/orders?date=2026-12-18"
curl.exe -s "http://localhost:8080/api/orders?date=2026-12-18&status=PENDING"
curl.exe -s "http://localhost:8080/api/orders?date=2026-13-01"
curl.exe -s -X POST http://localhost:8080/api/orders/2/confirm
curl.exe -s -X POST http://localhost:8080/api/orders/1/confirm
curl.exe -s -X POST http://localhost:8080/api/orders/999/confirm
# Tạo đơn PENDING quá ngày (2026-12-15) bằng SQL -> id=24
curl.exe -s -X POST http://localhost:8080/api/orders/24/confirm
```

```text
[HEALTH] GET /api/health -> HTTP 200
  {"today":"2026-12-16","ok":true}

[4.1-OVER-LIMIT] POST /api/orders -> HTTP 409
  {"error":"Not enough boxes left for this menu item on that day"}

[4.1-EXACT-LIMIT] POST /api/orders -> HTTP 201
  {"order":{"id":23,"menuItem":{"id":4,"name":"Com chay thap cam","unitPrice":40000,"dailyLimit":30},"companyName":"Vua Du Co","deliveryDate":"2026-12-19","quantity":5,"unitPrice":40000,"baseAmount":200000,"status":"PENDING","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

[4.1-BELOW-MIN-COUNT-BEFORE] SQL -> 0
[4.1-BELOW-MIN] POST /api/orders -> HTTP 400
  {"error":"quantity must be a whole number >= 5"}
[4.1-BELOW-MIN-COUNT-AFTER] SQL -> 0

[4.1-FILTER-DATE] GET /api/orders?date=2026-12-18 -> HTTP 200
  Trả về 4 đơn: #5 (PENDING), #6 (CONFIRMED), #7 (PENDING), #8 (CANCELLED)

[4.1-FILTER-DATE-STATUS] GET /api/orders?date=2026-12-18&status=PENDING -> HTTP 200
  Trả về 2 đơn: #5 (Cong ty Tan Tien, PENDING), #7 (Cong ty Nam Son, PENDING)

[4.1-FILTER-BAD-DATE] GET /api/orders?date=2026-13-01 -> HTTP 400
  {"error":"date is not a valid calendar date"}

[4.1-CONFIRM-TODAY-OK] POST /api/orders/2/confirm -> HTTP 200
  {"order":{"id":2,"menuItem":{"id":2,"name":"Com suon nuong","unitPrice":50000,"dailyLimit":50},"companyName":"Cong ty Minh Long","deliveryDate":"2026-12-16","quantity":20,"unitPrice":50000,"baseAmount":1000000,"status":"CONFIRMED","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

[4.1-CONFIRM-WRONG-STATUS] POST /api/orders/1/confirm -> HTTP 409
  {"error":"Only PENDING orders can be confirmed"}

[4.1-CONFIRM-NOT-FOUND] POST /api/orders/999/confirm -> HTTP 404
  {"error":"Order not found"}

[4.1-PAST-SQL] Inserted pending past order id=24
[4.1-CONFIRM-PAST] POST /api/orders/24/confirm -> HTTP 409
  {"error":"The delivery date has passed"}
[4.1-CONFIRM-PAST-CHECK] SQL: 24  2026-12-15  PENDING
```

---

## 3. Bằng chứng chạy thật – mục 4.2 (Tăng suất và lịch sử)

```shell
curl.exe -s -X POST http://localhost:8080/api/orders/5/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":45}"
curl.exe -s -X POST http://localhost:8080/api/orders/5/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":46}"
curl.exe -s -X POST http://localhost:8080/api/orders/10/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":35}"
curl.exe -s http://localhost:8080/api/menu-items
curl.exe -s -X POST http://localhost:8080/api/orders/9/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":20}"
curl.exe -s -X POST http://localhost:8080/api/orders/7/quantity -H "Content-Type: application/json" -d "{}"
curl.exe -s -X POST http://localhost:8080/api/orders/7/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":20}"
curl.exe -s -X POST http://localhost:8080/api/orders/7/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":51}"
curl.exe -s -X POST http://localhost:8080/api/orders/7/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":25.5}"
curl.exe -s -X POST http://localhost:8080/api/orders/1/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":35}"
curl.exe -s -X POST http://localhost:8080/api/orders/8/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":15}"
curl.exe -s -X POST http://localhost:8080/api/orders/11/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":30}"
curl.exe -s -X POST http://localhost:8080/api/orders -H "Content-Type: application/json" -d "{\"companyName\":\"Test Cancelled Free\",\"menuItemId\":2,\"deliveryDate\":\"2026-12-18\",\"quantity\":50}"
curl.exe -s http://localhost:8080/api/orders/10
# MySQL: SELECT id, order_id, old_quantity, new_quantity, added_boxes, fee, changed_date FROM quantity_change_logs ORDER BY id;
```

```text
[4.2-ADD-5-EXACT] POST /api/orders/5/quantity -> HTTP 200
  {"fee":225000,"history":[{"id":1,"orderId":5,"oldQuantity":40,"newQuantity":45,"addedBoxes":5,"fee":225000,"changedDate":"2026-12-16"}],"order":{"id":5,"menuItem":{"id":1,"name":"Com ga xoi mo","unitPrice":45000,"dailyLimit":60},"companyName":"Cong ty Tan Tien","deliveryDate":"2026-12-18","quantity":45,"unitPrice":45000,"baseAmount":1800000,"status":"PENDING","modifyCount":1,"addedAmount":225000,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

[4.2-ADD-OVER-LIMIT] POST /api/orders/5/quantity -> HTTP 409
  {"error":"Not enough boxes left for this menu item on that day"}
[4.2-ORDER5-UNCHANGED] SQL: 5  45  1  225000

[4.2-ADD-15-DISCOUNT] POST /api/orders/10/quantity -> HTTP 200
  {"fee":797500,"history":[{"id":2,"orderId":10,"oldQuantity":20,"newQuantity":35,"addedBoxes":15,"fee":797500,"changedDate":"2026-12-16"}],"order":{"id":10,"menuItem":{"id":3,"name":"Bun bo Hue","unitPrice":55000,"dailyLimit":40},"companyName":"Cong ty Thanh Cong","deliveryDate":"2026-12-21","quantity":35,"unitPrice":55000,"baseAmount":1100000,"status":"CONFIRMED","modifyCount":1,"addedAmount":797500,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}
  (Kiểm tra công thức: 10 * 55000 + 5 * 49500 = 550000 + 247500 = 797500)

[4.2-MENU-LIMITS-INTACT] GET /api/menu-items -> HTTP 200
  {"menuItems":[{"id":1,"name":"Com ga xoi mo","unitPrice":45000,"dailyLimit":60},{"id":2,"name":"Com suon nuong","unitPrice":50000,"dailyLimit":50},{"id":3,"name":"Bun bo Hue","unitPrice":55000,"dailyLimit":40},{"id":4,"name":"Com chay thap cam","unitPrice":40000,"dailyLimit":30},{"id":5,"name":"Mi Quang tom thit","unitPrice":48000,"dailyLimit":40},{"id":6,"name":"Com ca kho to","unitPrice":52000,"dailyLimit":30}]}

[4.2-THIRD-MODIFY] POST /api/orders/9/quantity -> HTTP 409
  {"error":"Maximum change limit (2) reached"}

[4.2-MISSING-QTY] POST /api/orders/7/quantity -> HTTP 400
  {"error":"newQuantity must be an integer greater than current quantity"}

[4.2-NOT-GREATER-QTY] POST /api/orders/7/quantity -> HTTP 400
  {"error":"newQuantity must be an integer greater than current quantity"}

[4.2-OVER-30-QTY] POST /api/orders/7/quantity -> HTTP 400
  {"error":"One change adds at most 30 boxes"}

[4.2-DECIMAL-QTY] POST /api/orders/7/quantity -> HTTP 400
  {"error":"Invalid JSON payload"}

[4.2-DELIVERY-TODAY] POST /api/orders/1/quantity -> HTTP 409
  {"error":"The delivery day has come; boxes can no longer be added"}

[4.2-CANCELLED-ORDER] POST /api/orders/8/quantity -> HTTP 409
  {"error":"Only PENDING or CONFIRMED orders can be changed"}

[4.2-DELIVERED-ORDER] POST /api/orders/11/quantity -> HTTP 409
  {"error":"Only PENDING or CONFIRMED orders can be changed"}

[4.2-CANCELLED-FREES-LIMIT] POST /api/orders -> HTTP 201
  {"order":{"id":25,"menuItem":{"id":2,"name":"Com suon nuong","unitPrice":50000,"dailyLimit":50},"companyName":"Test Cancelled Free","deliveryDate":"2026-12-18","quantity":50,"unitPrice":50000,"baseAmount":2500000,"status":"PENDING","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

[4.2-HISTORY-API] GET /api/orders/10 -> HTTP 200
  {"order":{"id":10,"menuItem":{"id":3,"name":"Bun bo Hue","unitPrice":55000,"dailyLimit":40},"companyName":"Cong ty Thanh Cong","deliveryDate":"2026-12-21","quantity":35,"unitPrice":55000,"baseAmount":1100000,"status":"CONFIRMED","modifyCount":1,"addedAmount":797500,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null},"history":[{"id":2,"orderId":10,"oldQuantity":20,"newQuantity":35,"addedBoxes":15,"fee":797500,"changedDate":"2026-12-16"}]}

[4.2-HISTORY-MYSQL] SQL
  1  5   40  45  5   225000  2026-12-16
  2  10  20  35  15  797500  2026-12-16
```

---

## 4. Bằng chứng chạy thật – mục 4.3 (Giao đơn và báo cáo)

```shell
curl.exe -s -X POST http://localhost:8080/api/orders/3/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":30}"
curl.exe -s -X POST http://localhost:8080/api/orders/1/deliver -H "Content-Type: application/json" -d "{}"
curl.exe -s -X POST http://localhost:8080/api/orders/1/confirm
curl.exe -s -X POST http://localhost:8080/api/orders/1/quantity -H "Content-Type: application/json" -d "{\"newQuantity\":35}"
curl.exe -s -X POST http://localhost:8080/api/orders/2/deliver -H "Content-Type: application/json" -d "{\"lateMinutes\":29}"
curl.exe -s -X POST http://localhost:8080/api/orders/20/deliver -H "Content-Type: application/json" -d "{\"lateMinutes\":30}"
curl.exe -s -X POST http://localhost:8080/api/orders/2/deliver -H "Content-Type: application/json" -d "{\"lateMinutes\":-1}"
curl.exe -s -X POST http://localhost:8080/api/orders/2/deliver -H "Content-Type: application/json" -d "{\"lateMinutes\":\"abc\"}"
curl.exe -s -X POST http://localhost:8080/api/orders/4/deliver -H "Content-Type: application/json" -d "{\"lateMinutes\":0}"
curl.exe -s -X POST http://localhost:8080/api/orders/3/deliver -H "Content-Type: application/json" -d "{\"lateMinutes\":0}"
curl.exe -s -X POST http://localhost:8080/api/orders/999/deliver -H "Content-Type: application/json" -d "{\"lateMinutes\":0}"
curl.exe -s "http://localhost:8080/api/reports/daily?date=2026-12-15"
curl.exe -s "http://localhost:8080/api/reports/daily"
curl.exe -s "http://localhost:8080/api/reports/daily?date=2026-13-01"
# Tạo món thử (80000đ, 40 suất/ngày) và đơn CONFIRMED ngày 2026-12-16 (3.200.000đ) bằng SQL -> id=26
curl.exe -s -X POST http://localhost:8080/api/orders/26/deliver -H "Content-Type: application/json" -d "{\"lateMinutes\":0}"
```

```text
[4.3-CUTOFF-TOMORROW] POST /api/orders/3/quantity -> HTTP 409
  {"error":"Past kitchen cutoff time for tomorrow's delivery; boxes can no longer be added"}
[4.3-ORDER3-UNCHANGED] SQL: 3  2026-12-17  25  0  0

[4.3-DELIVER-ONTIME] POST /api/orders/1/deliver -> HTTP 200
  {"order":{"id":1,"menuItem":{"id":1,"name":"Com ga xoi mo","unitPrice":45000,"dailyLimit":60},"companyName":"Cong ty An Phat","deliveryDate":"2026-12-16","quantity":30,"unitPrice":45000,"baseAmount":1350000,"status":"DELIVERED","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":68000,"vatAmount":113000,"totalAmount":1531000,"deliveredDate":"2026-12-16"}}

[4.3-CONFIRM-AFTER-DELIVERED] POST /api/orders/1/confirm -> HTTP 409
  {"error":"Only PENDING orders can be confirmed"}

[4.3-QTY-AFTER-DELIVERED] POST /api/orders/1/quantity -> HTTP 409
  {"error":"Only PENDING or CONFIRMED orders can be changed"}

[4.3-DELIVER-LATE-29] POST /api/orders/2/deliver -> HTTP 200
  {"order":{"id":2,"menuItem":{"id":2,"name":"Com suon nuong","unitPrice":50000,"dailyLimit":50},"companyName":"Cong ty Minh Long","deliveryDate":"2026-12-16","quantity":20,"unitPrice":50000,"baseAmount":1000000,"status":"DELIVERED","modifyCount":0,"addedAmount":0,"lateMinutes":29,"serviceFee":50000,"vatAmount":84000,"totalAmount":1134000,"deliveredDate":"2026-12-16"}}

[4.3-DELIVER-LATE-30] POST /api/orders/20/deliver -> HTTP 200
  {"order":{"id":20,"menuItem":{"id":3,"name":"Bun bo Hue","unitPrice":55000,"dailyLimit":40},"companyName":"Cong ty Duc Thanh","deliveryDate":"2026-12-16","quantity":20,"unitPrice":55000,"baseAmount":1100000,"status":"DELIVERED","modifyCount":0,"addedAmount":0,"lateMinutes":30,"serviceFee":0,"vatAmount":88000,"totalAmount":1188000,"deliveredDate":"2026-12-16"}}

[4.3-LATE-NEGATIVE] POST /api/orders/2/deliver -> HTTP 400
  {"error":"lateMinutes must be a whole number >= 0"}

[4.3-LATE-STRING] POST /api/orders/2/deliver -> HTTP 400
  {"error":"Invalid JSON payload"}

[4.3-DELIVER-PENDING] POST /api/orders/4/deliver -> HTTP 409
  {"error":"Only CONFIRMED orders can be delivered"}

[4.3-DELIVER-WRONG-DATE] POST /api/orders/3/deliver -> HTTP 409
  {"error":"Order can only be delivered on its delivery date"}

[4.3-DELIVER-NOT-FOUND] POST /api/orders/999/deliver -> HTTP 404
  {"error":"Order not found"}

[4.3-REPORT-2026-12-15] GET /api/reports/daily?date=2026-12-15 -> HTTP 200
  {"date":"2026-12-15","deliveredOrders":4,"deliveredBoxes":100,"totalDailyLimit":250,"occupancyRate":40,"revenue":5338000}

[4.3-REPORT-MISSING-DATE] GET /api/reports/daily -> HTTP 400
  {"error":"date must be a valid YYYY-MM-DD date"}

[4.3-REPORT-BAD-DATE] GET /api/reports/daily?date=2026-13-01 -> HTTP 400
  {"error":"date is not a valid calendar date"}

[4.3-CAP-SQL] Inserted cap test order id=26
[4.3-DELIVER-CAP] POST /api/orders/26/deliver -> HTTP 200
  {"order":{"id":26,"menuItem":{"id":7,"name":"Service fee cap test","unitPrice":80000,"dailyLimit":40},"companyName":"Fee cap test","deliveryDate":"2026-12-16","quantity":40,"unitPrice":80000,"baseAmount":3200000,"status":"DELIVERED","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":150000,"vatAmount":268000,"totalAmount":3618000,"deliveredDate":"2026-12-16"}}
[4.3-DELIVER-CAP-CHECK] SQL: 26  3200000  0  0  150000  268000  3618000  DELIVERED  2026-12-16
```

---

## 5. Phản biện mã agent – mục 4.4 (`sample-agent.diff`)

| STT | Đoạn mã lỗi | Hậu quả khi chạy thật (ví dụ bằng dữ liệu mẫu) | Cách sửa đúng |
|---|---|---|---|
| 1 | `MealOrderService.listOrders`: khối `if (status != null)` bị đặt bên trong nhánh `else` của `if (date != null)` (`sample-agent.diff`, hàm `listOrders`). | Khi lọc đồng thời theo ngày và trạng thái, tham số `status` bị bỏ qua hoàn toàn. Ví dụ với `init.sql`: gọi `GET /api/orders?date=2026-12-18&status=PENDING` trả cả 4 đơn `#5, #6, #7, #8` (gồm cả `CONFIRMED` `#6` và `CANCELLED` `#8`) thay vì chỉ trả `#5, #7`. | Đưa khối `if (status != null)` ra bên ngoài `else` để luôn lọc theo `status` sau khi đã lọc theo `date` (nếu có). |
| 2 | `MealOrderService.remainingBoxes`: gọi `menuItem.setDailyLimit(menuItem.getDailyLimit() - usedBoxes); return menuItem.getDailyLimit();` (`sample-agent.diff`, hàm `remainingBoxes`). | Làm thay đổi trực tiếp entity `MenuItem` đang được JPA/Hibernate quản lý. Khi gọi trong phương thức `@Transactional changeQuantity` — ví dụ tăng suất đơn `#5` (món 1 `Com ga xoi mo`, `daily_limit = 60`, `#5` và `#6` đã giữ `55` suất) — Hibernate tự động flush câu `UPDATE menu_items SET daily_limit = 5 WHERE id = 1` vào MySQL, làm hỏng giới hạn suất của món 1 cho mọi ngày khác và làm sai tỷ lệ lấp đầy trong báo cáo. | Không gọi `setDailyLimit(...)`; tính và trả về biến cục bộ `return Math.max(0, menuItem.getDailyLimit() - usedBoxes);` để không ghi đè dữ liệu gốc và không bao giờ trả số âm. |
| 3 | `MealOrderService.changeQuantity`: kiểm tra `if (order.getDeliveryDate().isBefore(today))` (`sample-agent.diff`, hàm `changeQuantity`). | Chỉ chặn ngày giao **trước** hôm nay (`deliveryDate < TODAY`) thay vì chặn cả ngày giao **đúng bằng** hôm nay (`deliveryDate <= TODAY`). Ví dụ với `TODAY = 2026-12-16`: đơn `#1` (`CONFIRMED`, `2026-12-16`) hoặc `#2` (`PENDING`, `2026-12-16`) vẫn gọi tăng suất thành công (`200 OK`) dù đã tới ngày giao, vi phạm quy tắc `409 Conflict` ở mục 4.2. | Sửa điều kiện thành `if (!order.getDeliveryDate().isAfter(today))` để chặn cả ngày giao đã qua lẫn đúng ngày hôm nay (đồng thời áp dụng thêm chặn `deliveryDate.equals(today.plusDays(1))` theo quy tắc tự quyết tại `docs/spec.md` mục 6). |

---

## 6. Git, phạm vi sửa và build (mục 4.5)

Các lệnh Git dưới đây được chạy tại commit giao diện `e3dc8a3`, trước khi cập nhật mục 6 của phiếu nộp. Lệnh `npm run build` được chạy trong `cateringbox-order/frontend/` trên cùng phiên bản mã nguồn.

```text
=== git log --oneline ===
e3dc8a3 feat(frontend): cải tiến giao diện đơn hàng, báo cáo và lọc theo ngày, trạng thái qua API
3e75aa4 fix(frontend): thêm favicon trong index.html để tránh lỗi 404 trên Console
9358ba8 docs: hoàn thiện phiếu nộp bài, bằng chứng chạy thật và phản biện sample-agent.diff (4.4, 4.5)
00b32cd feat(orders): thêm giao đơn tính phí dịch vụ, VAT và báo cáo theo ngày (4.3)
7a896ba feat(orders): thêm tăng số suất tính phí theo bậc và lưu lịch sử MySQL (4.2)
a83096f feat(orders): sửa lỗi kiểm tra số suất còn lại, thêm lọc ngày giao và xác nhận đơn (4.1)
c122aa3 docs: cập nhật thông tin nộp bài và bổ sung ca kiểm trong kế hoạch
5cfc286 docs: add project rules, specification, and implementation plan
e7469cf chore: initial unmodified starter-kit

=== git diff --stat e7469cf HEAD ===
 AGENTS.md                                          |  57 +++
 .../controller/MealOrderController.java            |  34 +-
 .../cateringbox/controller/ReportController.java   |  23 ++
 .../com/cateringbox/dto/ChangeQuantityRequest.java |   8 +
 .../com/cateringbox/dto/DeliverOrderRequest.java   |   8 +
 .../exception/GlobalExceptionHandler.java          |   6 +
 .../com/cateringbox/model/QuantityChangeLog.java   |  51 +++
 .../repository/MealOrderRepository.java            |   9 +
 .../repository/QuantityChangeLogRepository.java    |   9 +
 .../com/cateringbox/service/MealOrderService.java  | 193 ++++++++-
 .../src/main/resources/application.properties      |   1 +
 cateringbox-order/frontend/index.html              |   1 +
 cateringbox-order/frontend/package-lock.json       |  20 +
 cateringbox-order/frontend/package.json            |   2 +
 cateringbox-order/frontend/src/App.jsx             | 408 ++++++++++++++-----
 cateringbox-order/frontend/src/OrderDialog.jsx     | 177 +++++++++
 cateringbox-order/frontend/src/api/ordersApi.js    |  45 ++-
 cateringbox-order/frontend/src/main.jsx            |   4 +
 cateringbox-order/frontend/src/orderFormat.js      |  20 +
 cateringbox-order/frontend/src/styles.css          | 439 +++++++++++++++++++--
 docs/plan.md                                       |  98 +++++
 docs/spec.md                                       | 222 +++++++++++
 submission.md                                      | 259 ++++++++++--
 23 files changed, 1922 insertions(+), 172 deletions(-)

=== git status ===
On branch main
Your branch is ahead of 'origin/main' by 2 commits.
  (use "git push" to publish your local commits)

nothing to commit, working tree clean

=== npm run build ===
> cateringbox-frontend@1.0.0 build
> vite build

vite v5.4.21 building for production...
transforming...
✓ 1588 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                                    0.76 kB │ gzip:  0.49 kB
dist/assets/be-vietnam-pro-extra-400-normal-BZdcjX5G.woff2         5.73 kB
dist/assets/be-vietnam-pro-extra-500-normal-CtuQiq0x.woff2         5.85 kB
dist/assets/be-vietnam-pro-extra-600-normal-l00ehDUv.woff2         5.90 kB
dist/assets/be-vietnam-pro-extra-700-normal-BoKP5WKz.woff2         5.94 kB
dist/assets/be-vietnam-pro-vietnamese-400-normal-DWgKsoyz.woff2   11.42 kB
dist/assets/be-vietnam-pro-vietnamese-500-normal-OvNia1WD.woff2   12.14 kB
dist/assets/be-vietnam-pro-vietnamese-600-normal-B3OVNhyf.woff2   12.16 kB
dist/assets/be-vietnam-pro-latin-ext-400-normal-D9tec7IF.woff2    12.44 kB
dist/assets/be-vietnam-pro-vietnamese-700-normal-C1BG9BsE.woff2   12.48 kB
dist/assets/be-vietnam-pro-latin-ext-500-normal-CX8GRyty.woff2    12.91 kB
dist/assets/be-vietnam-pro-latin-ext-600-normal-DO8iRZIy.woff2    13.01 kB
dist/assets/be-vietnam-pro-latin-ext-700-normal--lFok7e8.woff2    13.24 kB
dist/assets/be-vietnam-pro-latin-400-normal-C4cwcUh7.woff2        23.07 kB
dist/assets/be-vietnam-pro-latin-500-normal-Dw5FC5br.woff2        24.06 kB
dist/assets/be-vietnam-pro-latin-600-normal-DNK2RG-3.woff2        24.28 kB
dist/assets/be-vietnam-pro-latin-700-normal-D_gegr5N.woff2        24.51 kB
dist/assets/index-CY488bw4.css                                    18.35 kB │ gzip:  4.31 kB
dist/assets/index-Bcj7JFBh.js                                    164.88 kB │ gzip: 52.46 kB
✓ built in 1.91s
```

**Kiểm tra giao diện trên Chrome.** Với dữ liệu mẫu trên MySQL 8.4 tạm, chọn ngày giao `2026-12-18` và thẻ **Chờ xác nhận**. Trình duyệt gửi `GET /api/orders?status=PENDING&date=2026-12-18`. Bảng hiển thị đơn #5 và #7 trong tổng số 4 đơn của ngày này. Khi xoá ngày và giữ trạng thái, bảng hiển thị 7 đơn chờ xác nhận.

**Nhận xét phạm vi sửa.** Thay đổi tập trung vào các mục 4.1–4.3 và tài liệu nộp bài. Frontend dùng `@fontsource/be-vietnam-pro` để hiển thị tiếng Việt khi chạy ngoại tuyến và `lucide-react` cho biểu tượng thao tác, với các phiên bản được ghi trong `package-lock.json`.

`sample-agent.diff`, `cateringbox-order/database/init.sql` và `cateringbox-order/.env.example` khớp với commit gốc `e7469cf`. Git bỏ qua `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/` và `frontend/dist/`.
