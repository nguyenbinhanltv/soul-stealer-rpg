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
| Âm thanh | Ở bản 63295da, bộ trộn ảo stereo 48 kHz ghi 67 lệnh phát đúng lịch sự kiện web qua ba lượt sân tập. Chưa đo âm tới loa thật. |

Chưa đủ điều kiện phát hành theo [checklist](05-parity-checklist.md). Còn thiếu phép đo máy M1, độ trễ vật lý của màn hình, tay cầm và loa, kiểm tra đầy đủ ở mức hiệu ứng thấp, nội dung P2 và các bản cài hệ khác. [Bàn giao Win64](11-windows.md) dùng lại gói nội dung e1f1f5a.
