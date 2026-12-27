# Bản Mac thử đợt đầu mùa xuân · 27/12/2026

[Mac arm64 Development 5484c4c](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/5484c4c59be69d43b5d21ee7a35f0fa5b1424fcc) chạy trên Apple M4, RAM 16 GiB, macOS 15.1, Xcode 16.2 và UE 5.6.1. Cây tệp trùng với [main sau PR #135](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/1932184ffe4a944f170c15ce71d6cf5736e1483a). Đã biên dịch lại phần C++ và dùng lại nội dung cook của sân hồ. Giữ riêng kết quả của [các lần thử trước](09-mac-trial.md).

## Chơi thử

- Ở màn hình đầu, nhấn Enter để tập với hai Husk. Nhấn M hoặc bấm ô chọn chế độ phía trên rồi Enter để chơi đợt 1 với 32 Husk. Khởi đầu từ seed 12345, mùa xuân, Song Kiếm và tự chém bật.
- WASD di chuyển, J chém, Space né hoặc đỡ, Q đổi mục tiêu, E phóng hoặc thu kiếm, F bật hoặc tắt tự chém. R dùng Kiếm Luân trong đợt đầu. Esc tạm dừng.
- Khi có kết quả, Enter chơi lại hoặc M để đổi chế độ. Đợt đầu dừng khi thắng hoặc thua. Chưa mở đợt 2, quà chọn, boss hoặc chiến dịch trong màn chơi này. Cả hai chế độ đều không gửi điểm. Kiếm Đường vẫn luôn không xếp hạng.

## Gói nội bộ

Tải ZIP và SHA256SUMS.txt trong [bản nháp GitHub](https://github.com/nguyenbinhanltv/soul-stealer-rpg/releases/tag/untagged-bfd814cc8fbd51103dd9) bằng tài khoản có quyền. Gói Development ký ad hoc, có thể chứa đường dẫn máy build. Chưa có chữ ký Developer ID và chưa notarize. Không tắt bảo vệ macOS. Nếu máy khác không mở được gói thử, dùng mã nguồn và [gói nội dung](11-windows.md) để build tại máy.

| Tệp | SHA-256 |
|---|---|
| `HonKiem-Mac-arm64-Development-5484c4c.zip` | `07916e44312a94be737612a873deb787230fc57b31fb4750ca5e9be6e9985531` |
| `HonKiem.app/Contents/MacOS/HonKiem` | `c68052cd0391fc4106d846ee50c41a6f7a95a7ef0cd819d70683bc0fcd00dbbf` |

Trong thư mục mới chứa hai tệp tải xuống, dùng lệnh sau. Không ghi đè thư mục archive cũ.

```sh
shasum -a 256 -c SHA256SUMS.txt &&
  mkdir archive &&
  ditto -x -k HonKiem-Mac-arm64-Development-5484c4c.zip archive &&
  codesign --verify --deep --strict archive/HonKiem.app
```

Từ gốc repo, đặt `out` là đường dẫn tuyệt đối đến thư mục chứa `archive`. Các lệnh sau chạy riêng từng phiên. Với một lần build cục bộ bằng `package.py Mac --package`, dùng thư mục đầu ra của công cụ làm `out`.

```sh
diag="$HOME/Library/Containers/com.YourCompany.HonKiem/Data/Library/Application Support/Epic/HonKiem/Saved/Diagnostics"
python3 scripts/ue5/mac_pond.py "$out" --mode play
python3 scripts/ue5/mac_pond.py "$out" --mode capture
python3 scripts/ue5/mac_pond.py "$out" --mode wave --diagnostics "$diag"
```

Kiểm tra đường dẫn Saved trong log nếu thay đổi mã định danh ứng dụng. Chế độ wave kiểm tra SHA-256 của tape trong repo trước khi sao chép và giữ nguyên tệp cục bộ nếu khác. Chế độ capture sau #135 đo riêng camera đầu và camera chơi. Log cũ chỉ có một phép đo cần được đọc bằng công cụ cùng phiên bản.

## Kết quả trên M4

| Phép thử | Quan sát |
|---|---|
| Sân tập trên Metal | 960 × 720, 1280 × 720 và 1680 × 720. Mỗi lần khớp 111 sự kiện, 789 mẫu hình học. Thắng tick 268, thua tick 1.178, chơi lại thắng tick 268. |
| Camera 1280 × 720 | Tiêu điểm mở đầu ở (806,40 px, 360 px), khi chơi ở (640 px, 360 px). Tương ứng 153,106 và 72,624 px/m. |
| Rig và vệt chém | 19.265 mẫu đạt ở LOD 0, 100 chu kỳ rút và tra kiếm. Trong hai lượt thắng, sai số tay tối đa 0,0175 cm và 0,412°, kiếm 0,0428 cm và 0,027°. Điểm chiếu vệt chém lệch dưới 0,001 px ở 1280 × 720. |
| Đợt đầu trên Metal | 1280 × 720, tick 1.059, hạ 32, 345 điểm, 123 HP, 35 hồn, 4 kiếm. RNG 3730415965 sau 532 lần rút. Gây 2.112 sát thương, nhận 0. Tắt tự chém và đứng yên trong bài thử điều khiển thì thua tick 935. |
| Mô phỏng riêng | Cả năm lịch 30, 60, 120 Hz, khựng 150 ms và lịch thời gian thực đã ghi đều khớp 3.600 tick. [Mẫu chuẩn](01-reference.md) ghi riêng tick ra đòn và tick trúng. |
| Điều khiển mô phỏng | 1.300 lần nhấn phím và nút, 400 lần chạm, 100 chu kỳ tạm dừng, tiếp tục và đổi tự chém. Thử vùng bấm 16:9, 21:9, 4:3, 19,5:9 có phần khuyết trái hoặc phải. |
| Tài nguyên tái sử dụng | Thử 20 Husk cùng lúc và 24 lần thay địch. Thử sáu kiếm, năm cấp, ghép và đặt lại trận. |
| Âm thanh | Ở hai bản 63295da và 5484c4c, bộ trộn ảo stereo 48 kHz ghi 67 lệnh phát đúng lịch sự kiện web qua ba lượt sân tập. Chưa đo âm tới loa thật. |

## Ba lượt dài trên ứng dụng đã giải nén

Đã so toàn bộ tệp với ứng dụng gốc, kiểm tra lại chữ ký ad hoc và mã SHA-256. Ba lần khởi chạy độc lập dùng Metal 1920 × 1080, 100% độ phân giải, tắt co giãn động, VSync và giới hạn FPS trong tiến trình đo. Mỗi lượt làm nóng 120 giây rồi đo 600 giây. Bài đo lặp sân tập hai Husk, xen kẽ thắng và thua. Đây là thời gian giữa các khung do game ghi lại, chưa đo thời điểm màn hình thực sự hiển thị.

| Lượt | Số khung | FPS TB | Khung p95 / p99 (ms) | Game / GPU p95 (ms) | Khung >100 ms | Dài nhất (ms) |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 38.152 | 63,59 | 30,40 / 67,08 | 5,51 / 22,32 | 178 | 1.669,23 |
| 2 | 53.975 | 89,96 | 14,39 / 19,54 | 2,64 / 11,67 | 1 | 112,72 |
| 3 | 54.310 | 90,52 | 14,61 / 19,75 | 2,44 / 12,10 | 1 | 102,92 |

**Chưa đạt ngân sách desktop.** Lượt 1 vượt ngưỡng khung p95, p99 và GPU p95. Hai lượt sau còn khựng giữa trận tại tick 109 và 313. Đỉnh ghi nhận là 212 lệnh vẽ và 390.852 primitive. Dung lượng lấy mẫu cao nhất của Metal là 759 MiB, của tiến trình là 320 MiB. Không cộng hai số trên máy dùng chung RAM.

Log thiết bị âm thanh ảo ghi lần lượt 23, 2 và 1 cảnh báo thiếu dữ liệu trong toàn phiên, gồm lúc làm nóng. Trong phép thử bộ trộn riêng, cả 67 lệnh phát khớp lịch web, stereo 48 kHz, đỉnh 0,13148. Thử lại bằng `python3 scripts/ue5/mac_pond.py "$out" --mode mix` sau khi cài phụ thuộc web. Chưa thể kết luận nguyên nhân khựng từ các bộ đếm GPU và CPU bất đồng bộ.

### Thử thay đổi độ phân giải dựng hình

Giữ nguyên cửa sổ 1920 × 1080, HUD và tốc độ mô phỏng. Bốn lượt ngắn liên tiếp, mỗi lượt làm nóng hai giây rồi đo 36 giây.

| Mức dựng 3D | FPS TB | Khung p95 / p99 (ms) | GPU p95 (ms) | Khung >100 ms |
|---|---:|---:|---:|---:|
| 100% | 82,34 | 15,20 / 18,26 | 12,70 | 0 |
| 80% | 106,69 | 12,05 / 13,51 | 9,96 | 0 |
| 80% | 98,16 | 17,01 / 20,35 | 13,93 | 0 |
| 100% | 71,14 | 20,23 / 23,35 | 17,11 | 2 |

Lượt 80% thứ hai vẫn vượt p95 và p99. Giữ cấu hình 100% và giới hạn 80% ở phép thử ngắn. Khi thử tiếp, đối chiếu tải nền, CPU và GPU bằng Unreal Insights và công cụ Metal riêng trước khi đo lại. Chưa có số đo ở đợt nặng nhất.

### Kiểm tra bằng chứng

Tải `HonKiem-QA-5484c4c.zip` từ cùng [bản nháp](https://github.com/nguyenbinhanltv/soul-stealer-rpg/releases/tag/untagged-bfd814cc8fbd51103dd9). SHA-256 là `73ee4c724ff59729276c46290368b823a3b89c8e07371671171484ce95067920`. Xem README trong gói để tính lại hai bảng từ bảy CSV nguyên gốc và các dòng đo trích từ log, hoặc đối chiếu 12 ảnh chụp. Giữ log đầy đủ trên máy build.

Chưa đủ điều kiện phát hành theo [checklist](05-parity-checklist.md). Còn thiếu phép đo máy M1, độ trễ vật lý của màn hình, tay cầm và loa, kiểm tra đầy đủ ở mức hiệu ứng thấp, nội dung P2 và các bản cài hệ khác. [Bàn giao Win64](11-windows.md) dùng lại gói nội dung e1f1f5a.
