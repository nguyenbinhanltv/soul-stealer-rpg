# Lần thử cục bộ trên Mac · 27/12/2026

Bản Development tích hợp trên Apple M4, RAM 16 GiB, macOS 15.1, UE 5.6.1 và Xcode 16.2. Mã tích hợp tại máy là `46f7998`. SHA-256 của tệp thực thi arm64 là `088405eeac63dd01a5590840d71faede96636fe7790a7ddfa674d90f7d38a35f`. Các phần của bản này được xét riêng theo PR. Tệp sinh từ GLB và ứng dụng không đưa lên Git.

## Đoạn lượt thường

Dùng [mẫu web](01-reference.md) 09d97f4, luật `89316244f358ac4d`, seed 12345. Trong ba lần chạy độc lập trên Mac, mỗi lần đối chiếu 1.748.092 giá trị số với web, 869 sự kiện và 1.405 lần rút RNG. Ở tick 3.600 vẫn đang chơi đợt ba, đã hạ 77 địch, 885 điểm và còn 130 HP.

Trong ứng dụng đã đóng gói, chạy `-HonKiemReplayCapture -NullRHI -NoSound`. Cả năm lịch đều đến tick 3.600 với cùng số địch bị hạ, điểm và trạng thái RNG 664569306. So lịch bằng bộ kiểm tra khung hình cho 30, 60, 120 Hz, khựng 150 ms và thời gian thực thu từ Chromium. Số khung tương ứng là 1.945, 3.880, 7.723, 3.876 và 3.864. Phép thử này tắt kết xuất. Chưa kiểm chứng hết lượt, gửi điểm vẫn tắt. Kiếm Đường luôn không xếp hạng.

## Trận tập riêng ở sân hồ

Chạy Metal 1280 × 720, bật `-HonKiemRoundCapture` và các cờ đo Ink, Stroke, Color, Live. Hai trận thắng cùng kết thúc ở tick 268 với 120 HP, hai mạng, ba hồn và cùng 31 sự kiện. Trận đứng yên ở giữa nhận 12 đòn và thua ở tick 1.178.

| Đối chiếu với web | Mẫu | Sai lệch lớn nhất |
|---|---:|---:|
| Tay | 3.300 | 0,017455 cm và 0,411980° |
| Kiếm | 1.100 | 0,042747 cm và 0,026916° |
| Điểm chiếu trên vệt chém | 1.059 | dưới 0,000151 px |

Hai trận thắng dùng cùng 275 khung tham chiếu. Vệt chém đo từ hình học phía CPU. Còn cần xem ảnh hiển thị, ánh sáng, nét mực và cảnh báo ở chất lượng thấp nhất. Chưa đo độ trễ của loa và nút bấm vật lý.

## Hiệu năng sơ bộ

Lần chạy ngắn Metal 1920 × 1080 ở 100%, không giới hạn FPS, tắt VSync, đầu ra âm thanh ảo. Sau hai giây làm nóng, 2.677 khung trong 36 giây đạt trung bình 74,38 FPS. Thời gian khung p95 là 20,51 ms, p99 là 55,10 ms và có chín khung trên 100 ms. **Chưa đạt** mục tiêu desktop. Máy còn chạy tác vụ khác. Chưa cô lập nguyên nhân. Lần đo ngắn không thay thế ba lượt mười phút trên máy mục tiêu trong [checklist](05-parity-checklist.md).

## Ba lượt đo kéo dài trên cùng bản Mac

Mỗi lượt làm nóng 120 giây, sau đó đo 600 giây trong trận tập hai Husk, Metal 1920 × 1080 ở 100%, tắt độ phân giải động và VSync, không giới hạn FPS. Dùng đầu ra âm thanh ảo. Cả ba lượt dùng cùng tệp thực thi nêu trên. Đã loại một lượt khác vì cửa sổ đổi kích thước giữa chừng.

| Lượt | Khung | FPS | Khung p95 / p99 (ms) | Game / Render / GPU p95 (ms) | Khung >100 ms | FPS 120 giây cuối |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 27271 | 45,45 | 49,80 / 137,83 | 12,35 / 49,23 / 22,59 | 448 | 36,51 |
| 2 | 23775 | 39,62 | 60,56 / 178,95 | 14,46 / 59,19 / 25,44 | 585 | 72,12 |
| 3 | 43721 | 72,87 | 23,60 / 50,20 | 5,11 / 23,48 / 14,34 | 112 | 76,26 |

Cả ba lượt **chưa đạt** ngưỡng desktop. Thời gian khung là khoảng cách giữa các khung, có thể gồm thời gian chờ. Chưa tách riêng thời gian xử lý bằng Insights. Số lần báo thiếu dữ liệu cho đầu ra âm thanh ảo lần lượt là 41, 51, 27. Chưa kết luận về âm thanh trên loa. Máy còn chạy ứng dụng khác trong lúc đo.

Đỉnh ghi nhận là 211 lệnh vẽ và 399802 primitive. Chưa có số tam giác chính xác. Chơi lại trận tại chỗ chưa kiểm tra được việc giải phóng tài nguyên khi tải lại bản đồ. Cần kiểm tra riêng đợt nặng nhất và các máy mục tiêu theo [checklist](05-parity-checklist.md).
