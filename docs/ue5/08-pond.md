# U05 · Trận thử ở sân hồ

## Hai Husk

Chạy `python3 scripts/ue5/native.py` sau khi cài gói theo [hướng dẫn U04](07-native.md). Bài `husk.check.mjs` gọi trực tiếp `spawnEnemy`, `advanceWarnings` và `updateEnemies` của web. Bộ thử cấp cùng seed, vị trí xuất hiện, quỹ đạo của ronin và lịch địch được bước cho C++. Mỗi bên tự sinh cooldown, hướng đi vòng, mã cảnh báo và thời điểm chạm. Trận ở mùa xuân, đợt đầu, không có tinh anh hoặc Kiếm Đường.

Ba ca đã thử trên Mac arm64 gồm 3.600 tick với ronin đứng yên rồi địch bỏ đi, 1.800 tick với mục tiêu di chuyển và một đoạn chỉ cập nhật địch mỗi bốn tick, 360 tick với cả ba cùng vị trí. So trạng thái sau mỗi tick, kể cả vị trí, vận tốc, góc, hoạt ảnh, khả năng nhận đòn, đồng hồ, thứ tự tiếp xúc, vùng báo đòn và RNG. Trong ca đầu, mỗi lần chạm cách lúc bắt đầu báo đòn 34 bước địch và cách lúc chuyển sang hoạt ảnh tấn công 4 bước.

Bài này ghi lại lệnh gọi `hurtPlayer` trước khi làm mất HP. Thời gian, tọa độ và thay đổi pha do bộ thử cung cấp. Đây là đầu vào riêng cho phép thử AI, không phải lượt toàn trận U01. Cần thử tiếp các đòn qua lại, thưởng, trạng thái kết thúc và thao tác trong bản đóng gói.

## Trận cận chiến

`PondRound` thử hai Husk ở (-1,8 m, 5 m) và (2,4 m, 6,5 m). Seed mặc định là 12345. Trận riêng này dùng đợt đầu mùa xuân, chưa có kiếm bay, hệ phước lành, chuông phát sóng hay bộ điều phối đợt. Tự chém và trạng thái thu kiếm đi theo luật của ronin. Khi địch cuối hết hoạt ảnh chết và không còn hồn đang bay thì kết thúc thắng. Khi chết thì dừng ngay. Không gửi điểm.

`pond.check.mjs` chạy riêng các hàm web tương ứng, gửi cho C++ vị trí ban đầu, tùy chọn, seed và đầu vào. Sau mỗi bước so HP, đẩy lùi, hành động, địch, hồn, sát thương, Tĩnh Thủy, RNG, thứ tự các tín hiệu giao tranh và kết quả. Chạy lại trên cùng đối tượng và thử thêm 100 bước sau khi kết thúc để phát hiện nhận thưởng hai lần.

| Ca đã chạy trên Mac arm64 | Quan sát |
|---|---|
| Đứng yên, tự chém | Hạ địch ở 290 và 320. Thu hồn ở 358 và 386, thắng ở 386 |
| Tắt tự chém và không ra lệnh | Trúng đòn 12 lần rồi chết ở 1.178, không nhận hồn |
| Địch ở (0, 2) và (3, −5), chủ động đỡ | Giơ kiếm ở 146. Phản đòn ở 157 và 162 rồi nối nhát thứ ba |
| Seed 67, địch ở (0, 2) và (6, −5) | Né đúng lúc ở 157, kích hoạt Tĩnh Thủy một lần |

Các mốc này chỉ dùng để thử trận cận chiến, tách khỏi lượt thường 3.600 tick. Chưa xác minh điều khiển, âm hình hoặc hiệu năng trong game UE.

## Khóa mục tiêu cho kiếm bay

Tự khóa địch gần nhất trong 13 m, đổi địch khi gần hơn quá 1,2 m. Nút đổi mục tiêu chọn theo góc quanh ronin, kể cả ở đúng 13 m, và giữ khóa thủ công đến 14,5 m. Địch chết hoặc qua biên thì tự chọn lại. Trong trận thường, đích chém tay do luật cận chiến chọn riêng. Đã thử đổi đích mỗi 20 tick và kiểm tra thêm ở biên cùng độ lệch 1 mm. Vẫn nhận đủ hai hồn ở tick 386.

## Song Kiếm xuất phát

Đã đối chiếu 3.600 tick bay theo đội hình Khổng Tước, bao gồm đổi hướng và thu cánh khi lướt. Thử riêng 48 tình huống cho Nguyệt Đao và Kinh Lôi cấp 1, hai phía và ba làn. So từng tick vị trí, hướng, vận tốc, góc cuộn, độ xoay, mốc chạm, dừng và trở lại với các hàm trong `src/game/flight.ts`. Đích đổi vị trí khi kiếm đang bay và người chơi di chuyển khi gọi về. Đã kiểm tra thu sớm và chạm biên. Đây là phép thử quỹ đạo, chưa xác minh sát thương của kiếm bay trong trận.

## Phóng và thu Song Kiếm

Mặc định `PondRound` dành ID 1 và 2 cho cặp kiếm trước khi tạo hai Husk. Phép thử cận chiến trước đó vẫn dùng `WithPair=false`. Đã so thêm bốn trận theo từng tick, cả hai lượt chạy sau đặt lại. Mỗi trận chạy riêng thuật toán web và C++ với cùng seed và cùng lệnh.

- Phóng ở 42 và yêu cầu thu ở 49. Kiếm chờ cả hai đáp xong mới về ở 101, Tương Khắc cho thêm hồn và thắng ở 268.
- Phóng chưa khóa ở 1. Tự thu ở 158, phóng lại ở 350 và thắng ở 440. Thu được bốn hồn.
- Lưu lệnh phóng trong khi lướt, đổi khóa khi kiếm bay. Thắng ở 220.
- Phóng trước khi có đích rồi chạy khỏi hai địch. Cả hai kiếm trở về đủ hai lần. Ronin chết ở tick 1.999.

Các thử nghiệm dùng thao tác nhấn ngắn trong Khổng Tước, chưa bao gồm giữ nút để chỉ đích, kiếm cấp cao, đội hình khác, kỹ năng đặc biệt hoặc vật phẩm.

## Hiệu ứng âm thanh của trận tập

Chạy `python3 scripts/ue5/effects.py --install` với `UE_ROOT` như bước nhập GLB và `pnpm install --frozen-lockfile`. Bỏ `--install` để chỉ thử trong dự án tạm. Công cụ từ chối đích có sẵn. Không đưa tệp WAV, uasset hay khóa ký vào Git.

Vitest gọi trực tiếp `cueFor`, `pitchOf` và `soundOf` của bản web, dựng hai lần mỗi hiệu ứng rồi so từng mẫu. Mỗi nguồn đơn kênh, 44.100 Hz, sai số lượng tử ≤ 0,5 đơn vị PCM16. Không tạo nhạc. Kiểm tra tham chiếu, SHA-256, độ dài và kiểu tài sản trước khi dùng. Cần cho phép bộ giải mã âm thanh trong commandlet riêng, các lần nhập GLB vẫn tắt âm.

Đã nhập 20 SoundWave, 39 ánh xạ và 639.450 mẫu trên Unreal 5.6.1 Mac. Lần chạy với đầu ra ảo có một cảnh báo AudioUnit khi hỏi tần số thiết bị. Phép thử riêng đã từ chối tham chiếu sai, sai số mẫu và thay digest. Nhập nguồn chưa đo độ trễ loa.
