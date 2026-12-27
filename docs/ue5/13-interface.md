# U06 · Giữ giao diện của bản gốc

Mốc đối chiếu là [09d97f4](https://github.com/nguyenbinhanltv/soul-stealer-rpg/tree/09d97f40b903b91ea73883817802f3e9f656b5d9). Không dịch lại các nút hoặc đổi phím dựa theo ngôn ngữ của tài liệu. Giữ tên tiếng Việt, mô tả và nhãn tiếng Anh theo giao diện gốc.

## Lấy ảnh và vị trí từ web

Chạy ở thư mục gốc với Node 24 và pnpm 9.15.9. Cần Chromium của Playwright hoặc đường dẫn trình duyệt trong biến CHROMIUM. Dùng thư mục build riêng nếu cần giữ dist cũ.

```sh
pnpm install --frozen-lockfile
pnpm build
node scripts/ue5/interface-web.mjs
```

Công cụ so cây mã web với mốc gốc, kiểm tra SHA-256 bộ luật và mở bản build ở loopback trong hồ sơ trình duyệt tạm. Yêu cầu bảng điểm nhận phản hồi ngoại tuyến. Không ghi vào dịch vụ xếp hạng. Mỗi lần chạy tạo một thư mục `artifacts/ue5/u06/ui-web-*` chứa PNG và `layout.json`. Đọ vị trí bằng pixel CSS ở tỉ lệ 1. So khung cảnh động riêng với lớp giao diện, vì camera và cánh hoa thay đổi theo thời gian.

Đã chạy trên Mac M4 với Chromium. Màn hình đầu ở 960 × 720, 1280 × 720, 1680 × 720 và 1920 × 1080 có cùng thứ tự 11 nút. Ở 1280 × 720 đã chụp thêm Settings, Sandbox, lúc vào trận và khi tạm dừng.

- Bấm M hai lần phải đảo rồi trả lại trạng thái Sound. Enter tại Begin vào lượt thường. Sân tập đi qua Sandbox.
- Giữ tựa hai dòng, phụ đề, hàng Begin, Leaderboard, Book of souls và Trial of the day. Bốn mùa ở dưới, bộ phím bên phải, ba công cụ trên phải. Không thay các nút bằng bảng hướng dẫn riêng.
- Esc mở Paused. Resume, Restart, Paint this moment, Settings, Back to title là các thao tác của lượt thường. Giữ chức năng quay lại và hành vi focus.
- Mẫu trên chỉ kiểm tra bản web. Để xác nhận trên UE cần chụp và điều khiển bản đã đóng gói với đúng độ phân giải.
