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

## Kiểm tra lại trên bản có phản chiếu kiếm

Cùng máy và bộ công cụ ở trên. Bản Development arm64 tích hợp cục bộ `f697c96`, SHA-256 tệp thực thi `74efb57cfd9f86708eca044f43133c1ae60512af1b9940880b914f45162b611c`. Unreal đã cook 586 gói với 0 lỗi, 0 cảnh báo. Mã đo trình duyệt tại `7b82109`. Mốc web `09d97f4`, luật `89316244f358ac4d`. Các commit tích hợp cục bộ được chia lại theo PR khi đưa lên GitHub.

- Với NullRHI, năm lịch khung hình vẫn đưa lượt thường tới tick 3.600, 77 mạng, 885 điểm và trạng thái RNG 664569306. Bản ghi dừng lúc trận vẫn đang diễn ra.
- Đã thử 100 chu kỳ rút và tra kiếm qua 10.000 khung cùng 19.265 phép so tư thế LOD0. Không có mẫu vượt ngưỡng. Đã chạy 1.300 thao tác điều khiển và 400 lần chạm tổng hợp. Chưa đo độ trễ từ nút vật lý.
- Với Metal 1280 × 720, hai lần thắng ở tick 268 xen một lần thua ở 1.178. Tổng cộng 111 sự kiện. Đã so 4.400 mẫu tay, gốc và katana cùng 1.059 mẫu vệt chém. Sai số vẫn trong các giới hạn đã ghi ở trên.

### Hai kiếm bay

Khi chuyển từ tiêu đề, bộ thử web ban đầu tái sử dụng hai ID còn sống của kiếm cấp 3 và 2. Điều này làm lệch kích thước và góc của kiếm cấp 1. Đã đối chiếu ID mới với `createSim().startRun` và kiểm tra lại luồng sự kiện, vị trí kiếm cùng kết quả suốt 268 tick. Bản Mac dùng góc máy của khung trước khi vào trận và chuyển về góc nhìn gần lúc tra kiếm.

Trong 1.100 mẫu của hai trận thắng, sai số vị trí tối đa dưới 0,000001 cm và sai số góc dưới 0,000002°. Sai số tuyệt đối của cường độ ánh khảm, quầng sáng và đồng hồ hiệu ứng dưới 0,000001. Phép đo so ma trận và tham số trước khi vẽ. Ở tick 157 còn khác về viền kiếm, vệt sáng, chi tiết sàn, hạt nền và HUD. Chưa nghiệm thu hình ảnh.

Trên Chromium, chất lượng thấp, 1280 × 720, đã cộng riêng năm lượt vẽ ở cả 275 khung và đối chiếu với tổng của bộ kết xuất. Đỉnh là 210 lệnh vẽ và 2.272.451 tam giác, bao gồm 620.826 tam giác vẽ bóng. Các bộ đếm này không cho biết dung lượng VRAM.

### Tải lại bản đồ

Đã dùng `-HonKiemBenchmark -HonKiemTravel` trên Metal 1280 × 720. Mỗi lần vào Entry đều chạy tới tick 268, đợi ổn định và ghi bộ nhớ tiến trình. Hai phép thử dùng các bản khác nhau.

| Bản cục bộ | Số lần tải lại | Khoảng thời gian tải lại (giây) | Byte ở lần 5 | Byte ở lần 20 | Thay đổi |
|---|---:|---:|---:|---:|---:|
| `76d8f71` | 20 | 0,146–3,388 | 221.822.976 | 171.524.096 | −22,675% |
| `f697c96` | 20 | 0,114–1,040 | 305.577.984 | 253.198.336 | −17,141% |

Đạt riêng ngưỡng tăng không quá 5% giữa hai mốc. Chưa có kết quả 30 phút ở đợt nặng nhất.

### Thử giảm độ phân giải 3D

Bản `f697c96` với Metal 1920 × 1080, giao diện 100%, tắt VSync và giới hạn FPS. Mỗi lượt làm nóng 2 giây rồi đo 36 giây. Đã đọc lại bốn CSV gốc và kiểm tra thứ tự cùng mã băm của tệp thực thi.

| Lượt | Tỉ lệ 3D | FPS | Khung p95 / p99 (ms) | GPU p95 (ms) | Khung >100 ms |
|---|---:|---:|---:|---:|---:|
| 1 | 100% | 72,29 | 26,21 / 69,45 | 14,34 | 11 |
| 2 | 80% | 107,86 | 13,90 / 23,43 | 9,12 | 1 |
| 3 | 80% | 80,69 | 21,74 / 32,16 | 16,85 | 0 |
| 4 | 100% | 41,67 | 57,36 / 152,97 | 20,96 | 25 |

p99 của cả bốn lượt đều trên 20 ms. Cùng mức 100% nhưng kết quả hai lượt ngoài cách xa nhau. Chưa thể tách ảnh hưởng của tải nền khỏi chi phí kết xuất. Giữ nguyên mặc định và chưa coi bốn lượt ngắn là kết quả nghiệm thu.

### Tách phép đo Unreal Insights trên 5.9.0

Dùng bản Mac Development đã đóng gói, chỉ định thư mục chứa `archive/HonKiem.app` và thư mục `Saved/Diagnostics` mà chính trò chơi ghi được. Lệnh này chạy một trận tập đo ngắn 1920 × 1080 với `stat unit`, `stat RHI` và `stat SceneRendering`. Chạy riêng các lượt đo theo thời gian vì lớp thống kê có chi phí vẽ.

```sh
python3 scripts/ue5/mac_insights.py "$UE_ROOT" "$MAC_OUT" "$DIAGNOSTICS"
```

Tệp `.utrace` nằm ở Diagnostics. Thư mục `insights-*` trong bản build lưu lệnh xuất, log, CSV và `report.json`. Kiểm tra SHA-256 của tệp thực thi và tệp trace khi so sánh. Các bộ đếm có toàn số 0 trả về `null`. Cùng tên thời gian có thể chỉ nhiều phạm vi khác nhau. Không cộng thời lượng lồng nhau hay dùng số lần gọi BasePass làm số khung hình.

Trên M4, Metal, bản thử liên kết lại từ `8328efa`, đã chạy và xuất trace `5f0ea5c8d822ba92ef517899c552cb7873143f0d2eb5da18dd1b1bfb0d3ed5b9`. Giá trị cao nhất của `STAT_MeshDrawCalls` là 550. Cả 2.096 mẫu trên hàng đợi đồ họa và 4.192 mẫu RHI đều trả 0 cho số lệnh vẽ và số primitive. **Chưa xác định tổng lệnh vẽ và tam giác mỗi khung.** Metal System Trace 7 giây trên Xcode 16.2 có cảnh báo mất thông điệp, chưa xác nhận được hai giới hạn này. Giữ các tệp đo cục bộ.

## U08 · Ba lượt Metal trên UE 5.9.0

**Chưa đạt ngân sách desktop.** Bản Mac arm64 Development `f8e7d3d`, Apple M4, RAM 16 GiB, macOS 15.1. Máy này khác cấu hình M1 của [checklist](05-parity-checklist.md). Cả ba lượt dùng cùng tệp thực thi. Mỗi lượt làm nóng 120 giây, đo 600 giây ở 1920 × 1080, tỉ lệ 100%, tắt VSync và độ phân giải động, không giới hạn FPS. Bài đo lặp trận tập hai Husk, tách khỏi lượt thường 3.600 tick và bài thử Họa Quyển.

| Lượt | Khung | FPS trung bình | Khung p95 / p99 (ms) | Game / Render / GPU p95 (ms) | Khung >100 ms | FPS 120 giây cuối | Hụt âm |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 37716 | 62,86 | 20,29 / 37,26 | 2,45 / 20,39 / 17,73 | 49 | 67,35 | 4 |
| 2 | 35768 | 59,61 | 22,41 / 67,76 | 2,35 / 22,37 / 18,12 | 150 | 58,61 | 2 |
| 3 | 26375 | 43,96 | 37,00 / 91,50 | 3,18 / 37,15 / 28,82 | 233 | 41,72 | 1 |

Trong 99.859 khung sau làm nóng, có 432 khung quá 100 ms. Mục tiêu là 0. Khoảng cách giữa hai khung có thể gồm thời gian chờ. Các bộ đếm render và GPU cập nhật không đồng bộ. Không suy ra độ trễ phím hay thời gian hiển thị thực từ các cột này. Cột hụt âm đếm thông báo của bộ trộn dùng đầu ra ảo trên toàn bộ log, kể cả làm nóng.

Đỉnh bộ nhớ lấy mẫu là 2,51 GiB của tiến trình và 1,64 GiB cấp phát Metal. RHI trả về toàn số 0 cho số lệnh vẽ và primitive nên chưa xác định được hai chỉ số này. Chạy lại trận không thay cho 20 lần tải lại bản đồ. Cần tách các đoạn khựng bằng trace riêng và kiểm tra trên thiết bị đích. Không giảm độ phân giải hoặc bỏ hiệu ứng gốc trong ba lượt này.

### Tái hiện

Dùng thư mục `out` của gói tương ứng và `diag` từ [bàn giao Mac](15-mac-590.md). Lặp lệnh đo ba lần liên tiếp, chờ mỗi lượt thoát. Với ba thư mục đầu ra theo thứ tự bắt đầu, chạy lệnh tổng hợp để đọc lại log và CSV gốc.

```sh
python3 scripts/ue5/mac_pond.py "$out" --mode measure --diagnostics "$diag" --screen 100
python3 scripts/ue5/metal_review.py "$diag" "$run1" "$run2" "$run3"
```

SHA-256 của tệp thực thi là `21aa3eb5d6c24c54a454d1e50ed4286536d4424937cf0d6cdd50ce9f4651df3b`. Các mã sau khớp ba tệp CSV theo thứ tự trong bảng.

1. `5016f8c47cab9d464a1a1307c9922f3840ef59bcd1b1b7a0b8fb61b1c31847c4`
2. `254c55536b6eb2337b1246b60b792d59737cdc11af01b65b5a3d49ccdd344a6f`
3. `07fcff577ef6dd24ec0161194158818c7a41795e64c786210ce494e8769c4b48`
