# U09 · Ba bộ xương không có clip GLB

Chạy `pnpm exec vitest run --config scripts/ue5/native/vitest.config.mjs drivers.check.mjs` sau khi cài gói web. Tệp GLB phải đúng SHA-256 trong [bảng gốc](assets-09d97f4.csv). Không phát sinh clip thay thế.

| Tài sản | Khớp | Mã web | Phạm vi đã thử trên Mac |
|---|---:|---|---|
| Gate | 8 | [gate.ts](../../src/render/actors/gate.ts) | Tìm hai cánh cửa, trụ, mặt nạ, mái, gốc, socket lõi và các điểm đặt lửa theo `GATE.holds`. Kiểm tra ma trận khi nghỉ |
| Giant | 76 | [giant.ts](../../src/render/actors/giant.ts), [Colossus](../../src/render/actors/colossus.ts) | Uốn thân, xoay, điều khiển đầu, hàm, bàn tay và ngón tay |
| Dragon | 48 | [dragon.ts](../../src/render/actors/dragon.ts), [Serpent](../../src/render/actors/serpent.ts) | Đường sống lưng 30 điểm, đầu, hàm, râu và chân |

Giant và Dragon dùng đầu vào tổng hợp từ giây 0 đến 1, lấy 61 mẫu cách nhau 1/60 giây. Mỗi lượt nạp GLB mới. Hai lượt cho ma trận thế giới giống nhau ở từng xương. Kiểm tra số hữu hạn và định thức dương. Chưa chạy chuyển động cổng, trình tự đòn đánh hay hình ảnh trong UE. Cần ghi thêm chuyển động thực theo sự kiện và đối chiếu trên thiết bị trước khi nghiệm thu.
