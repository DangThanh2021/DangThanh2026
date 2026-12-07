# Thiệp cưới online

Bộ công cụ làm và bán thiệp cưới online cho thị trường Việt Nam: 13 mẫu, trang bán hàng, bảng điều khiển (`/quan-tri/`: tạo thiệp,
chọn mẫu, tải ảnh và nhạc, xem trước, tự lưu), trang quản lý cho cô dâu chú rể. Trang tĩnh, chi phí vận hành 0 đồng.

```bash
npm run dev        # chạy ở máy: http://localhost:8686 — bảng điều khiển: /quan-tri/
npm run build      # dựng thư mục public/ để đưa lên mạng
```

Hướng dẫn đầy đủ (khách tự làm thiệp online, tạo thiệp cho khách trong 15 phút, deploy, xác nhận tham dự): **[HUONG-DAN.md](HUONG-DAN.md)**.

Trang cho khách tự làm thiệp: `/tao-thiep/?id=…&khoa=…` (dữ liệu lưu qua Google Apps Script + Google Drive, xem `apps-script/Code.gs`).

## Tính năng của mỗi thiệp

Bìa thiệp có tên từng khách (`?khach=Tên`), thông tin hai họ, lễ vu quy / thành hôn / tiệc cưới với ngày âm lịch tự tính,
lịch tháng, nút chỉ đường Google Maps và lưu vào lịch, đếm ngược, chuyện tình yêu, album xem toàn màn hình, nhạc nền
bật/tắt, xác nhận tham dự, sổ lưu bút, hộp mừng cưới mã QR, ảnh xem trước khi gửi qua Zalo/Facebook.

## Cấu trúc

```
du-lieu/cau-hinh.json      tên cửa hàng, số Zalo, địa chỉ web, URL Apps Script
du-lieu/thiep/<mã>.json    mỗi file là một thiệp → /t/<mã>/   (demo.json là thiệp thử)
du-lieu/mau-trinh-bay.json  dữ liệu cố định cho trang xem mẫu /mau/<mẫu>/ và trang bán hàng
src/                       trang bán hàng, quản lý, giao diện thiệp (assets/thiep.js, thiep.css)
src/quan-tri/              bảng điều khiển của người bán (chỉ chạy ở máy; API trong scripts/serve.mjs)
src/tao-thiep/             trang khách tự làm thiệp online (dùng chung assets/quan-tri.js, lưu qua Apps Script)
src/anh/<mã>/              ảnh, mã QR của từng thiệp (tải lên từ bảng điều khiển)
src/nhac/                  thư viện nhạc dùng chung
apps-script/Code.gs        máy chủ miễn phí cho xác nhận tham dự + lưu bút (Google Sheets)
scripts/                   build, server chạy thử, nén ảnh, chụp ảnh mẫu, tạo ảnh/nhạc demo
public/                    kết quả build (không sửa tay)
```

Thêm mẫu mới: thêm một dòng vào `MAU` trong `src/assets/thiep.js` và một khối `[data-mau=…]` trong `src/assets/thiep.css`.
