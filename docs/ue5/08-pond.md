# U05 · Trận thử ở sân hồ

## Hai Husk

Chạy `python3 scripts/ue5/native.py` sau khi cài gói theo [hướng dẫn U04](07-native.md). Bài `husk.check.mjs` gọi trực tiếp `spawnEnemy`, `advanceWarnings` và `updateEnemies` của web. Bộ thử cấp cùng seed, vị trí xuất hiện, quỹ đạo của ronin và lịch địch được bước cho C++. Mỗi bên tự sinh cooldown, hướng đi vòng, mã cảnh báo và thời điểm chạm. Trận ở mùa xuân, đợt đầu, không có tinh anh hoặc Kiếm Đường.

Ba ca đã thử trên Mac arm64 gồm 3.600 tick với ronin đứng yên rồi địch bỏ đi, 1.800 tick với mục tiêu di chuyển và một đoạn chỉ cập nhật địch mỗi bốn tick, 360 tick với cả ba cùng vị trí. So trạng thái sau mỗi tick, kể cả vị trí, vận tốc, góc, hoạt ảnh, khả năng nhận đòn, đồng hồ, thứ tự tiếp xúc, vùng báo đòn và RNG. Trong ca đầu, mỗi lần chạm cách lúc bắt đầu báo đòn 34 bước địch và cách lúc chuyển sang hoạt ảnh tấn công 4 bước.

Bài này ghi lại lệnh gọi `hurtPlayer` trước khi làm mất HP. Thời gian, tọa độ và thay đổi pha do bộ thử cung cấp. Đây là đầu vào riêng cho phép thử AI, không phải lượt toàn trận U01. Cần thử tiếp các đòn qua lại, thưởng, trạng thái kết thúc và thao tác trong bản đóng gói.
