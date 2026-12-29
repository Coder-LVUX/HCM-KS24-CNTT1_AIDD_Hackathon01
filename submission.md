# PHIẾU NỘP BÀI – HACKATHON 01

- **Mã đề:** 05
- **Họ và tên:** Nguyễn Lê Vũ
- **Lớp:** HCM-KS24-CNTT1
- **Link repository GitHub:** https://github.com/Coder-LVUX/HCM-KS24-CNTT1_AIDD_Hackathon01
- **Hệ điều hành:** Windows
- **Phiên bản Java, Node.js:** Java 21.0.11 (PATH) / JBR 17.0.14 (toolchain 17), Node.js v24.16.0 (chưa chạy xác nhận phiên bản Gradle chọn thực tế)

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

Ghi đầu vào và kết quả chạy thật: ca thành công và ca lỗi (VD: tạo đơn vượt số suất còn lại, tạo đơn bằng đúng số suất còn lại, lọc ngày `2026-12-18` kèm trạng thái, ngày sai, xác nhận đơn đã qua ngày giao, xác nhận đơn không tồn tại).

```shell
(Lệnh hoặc thao tác đã chạy)
```

```text
(Kết quả)
```

---

## 3. Bằng chứng chạy thật – mục 4.2 (Tăng suất và lịch sử)

Ghi các ca: thêm 1–10 suất, thêm từ 11 suất, thêm vượt số suất còn lại, tăng suất lần 3, số suất mới sai, đơn đã tới ngày giao, xem lịch sử.

```shell
(Lệnh hoặc thao tác đã chạy)
```

```text
(Kết quả)
```

---

## 4. Bằng chứng chạy thật – mục 4.3 (Giao đơn và báo cáo)

Ghi các ca: giao đúng giờ, phí dịch vụ chạm trần, giao trễ từ 30 phút, số phút trễ sai, giao đơn chưa xác nhận hoặc chưa tới ngày giao, tăng suất sau giờ chốt bếp (theo quyết định của bạn), báo cáo một ngày, báo cáo sai tham số.

```shell
(Lệnh hoặc thao tác đã chạy)
```

```text
(Kết quả)
```

---

## 5. Phản biện mã agent – mục 4.4 (`sample-agent.diff`)

| STT | Đoạn mã lỗi | Hậu quả khi chạy thật (ví dụ bằng dữ liệu mẫu) | Cách sửa đúng |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |

---

## 6. Git, phạm vi sửa và build (mục 4.5)

Dán kết quả `git log --oneline`, `git diff --stat <commit đầu> HEAD`, `git status` và `npm run build` (trong `frontend/`). Ghi 1–2 câu nhận xét: có tệp nào bị sửa ngoài phạm vi không.

```text
(Dán kết quả tại đây)
```
