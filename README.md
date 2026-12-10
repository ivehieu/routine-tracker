# Routine Tracker — Lía & Híu

Webapp tĩnh (HTML/CSS/JS thuần, không cần build) để ghi routine hằng ngày cho 2 người.

- **Ghi kết quả**: chọn người (Lía / Híu), chọn ngày, nhập số hoặc bấm đồng hồ ⏱ cho từng chỉ số. Mỗi người/routine/ngày có 1 bản ghi (lưu lại là cập nhật).
- **Lịch sử**: biểu đồ theo ngày, kỷ lục, trung bình, chuỗi ngày liên tiếp, bảng ghi; xem riêng hoặc so sánh cả hai.
- **Routine**: tạo/sửa/ẩn routine, mỗi routine có danh sách chỉ số (tên + đơn vị).

Routine có sẵn: **Đứng 1 chân nhắm mắt** — chỉ số *Chân trái* và *Chân phải* (giây).

## Lưu trữ

Mặc định dữ liệu lưu trong trình duyệt (localStorage) — mỗi máy một bản, có nút sao lưu/nhập file JSON.

### Bật đồng bộ chung qua Google Sheet (để 2 người xem chung)
1. Tạo Google Sheet mới → **Extensions → Apps Script**, dán nội dung `apps-script/Code.gs`, lưu.
2. **Deploy → New deployment → Web app**: Execute as *Me*, Who has access *Anyone* → Deploy → copy URL kết thúc bằng `/exec`.
3. Dán URL vào `const API = '…'` ở đầu `app.js`, commit & push.

Lưu ý: ai có link web app đều đọc/ghi được dữ liệu routine — đừng ghi thông tin nhạy cảm vào ghi chú.

## Chạy thử local
```bash
python3 -m http.server 8090
```

## Cập nhật
Chạy `./bump.sh` trước mỗi lần push để trình duyệt tải bản mới (tránh dùng file cũ trong cache).
