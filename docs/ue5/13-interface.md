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

## Đóng gói lớp hiển thị

Dùng đúng thành phần React, CSS, biểu tượng và phông chữ trong `src`. Lệnh sau chỉ tạo lớp giao diện. HTML tự chứa cả thông báo giấy phép thư viện và phông chữ. Không nạp máy chủ web, Three.js, GameApp hoặc mô phỏng JavaScript vào game.

```sh
pnpm exec tsc -p scripts/ue5/interface/tsconfig.json
node scripts/ue5/interface-test.mjs artifacts/ue5/u06/ui-web-XXXXX/layout.json
node scripts/ue5/interface.mjs --install
```

Thay `ui-web-XXXXX` bằng thư mục thực tế của lần chạy đầu. Có thể bỏ tham số để chỉ kiểm tra luồng nút và phím. Cờ `--install` đặt kết quả vào `unreal/HonKiem/Content/PondUI` cho bước đóng gói UFS. Không commit HTML và thư mục kết quả.

Trên Chromium của Mac M4, mẫu ngoại tuyến khớp 315 phần tử qua 8 ảnh, độ lệch lớn nhất 0 pixel CSS. Kiểm tra tên, lớp, phông, cỡ chữ, màu và vị trí. Lệnh gửi tới game được thu ở cầu nối giả trong thử nghiệm này. Điểm số không được gửi và các màn chưa có xử lý phía UE báo giới hạn của bản Development. Phép đo này chưa đánh giá đường đi của phím hoặc chạm trong cửa sổ UE, nội dung động của HUD, khung cảnh và tốc độ.

## Cửa sổ macOS Development

`python3 scripts/ue5/package.py Mac --package --jobs 2` tạo lại lớp hiển thị sau khi xác nhận SDK, trước khi cook. Cần Node 24 cùng các gói đã khóa bằng pnpm. Bước xác nhận SDK đơn lẻ, build Editor và các hệ khác không yêu cầu WebKit.

Bộ hiển thị dùng WKWebView có sẵn trên macOS. Chỉ nạp HTML từ gói cục bộ. Địa chỉ `https://hon-kiem.invalid/` là gốc giả để phân tách lưu trữ. Trình điều hướng chặn mọi lượt mở trang tiếp theo. CSP chặn kết nối và giới hạn mã chạy trong tài liệu. Chỉ nhận thông điệp có kích thước giới hạn từ khung chính. Thử nghiệm dùng vùng dữ liệu tạm, tách khỏi thiết lập của người chơi.

Trên macOS 15.1, đặt màu nền trong suốt vẫn để lại nền đặc của WebKit. Bộ hiển thị Development cần thuộc tính không công khai `drawsBackground` trên Mac. Nếu thiếu, giao diện này không khởi tạo. Chưa dùng đường này cho Shipping hoặc App Store. Không đổi sandbox hay quyền ký. Kiểm tra trong cửa sổ game đang hiển thị vì khi chạy nền WebKit có thể tạm dừng khung hình đầu. Ảnh chụp bên trong Unreal chỉ chứa lớp Metal.
