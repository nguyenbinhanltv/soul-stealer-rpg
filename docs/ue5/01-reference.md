# U01 · Mốc đối chiếu web 09d97f4

Nguồn [09d97f40](https://github.com/nguyenbinhanltv/soul-stealer-rpg/tree/09d97f40b903b91ea73883817802f3e9f656b5d9) có cây Git `src/game` là `014c583a39b8fe9ec025e95d39946c874bea50a6`. SHA-256 của `pnpm-lock.yaml` là `740a1e2bf71475143fd943bb7fd22a6d9200f7aa44035e927f910df0a1b699d9`. Dùng Node 24.24.0 và pnpm 9.15.9 trên macOS arm64.

PR #53 chỉ công bố các mốc của lượt chơi. [Tape](ordinary-12345.tape) được tạo lại bằng `new Bot(12345)` mặc định, ghi bằng `recorded(createSim())`. [Kết quả](ordinary-12345.json) giữ seed riêng, mùa xuân, Song Kiếm, tự chém bật, SHA-256 của luật, tape và diễn biến từng tick. Lượt thường này không bật Kiếm Đường. Không gọi dịch vụ xếp hạng.

| Nhát | Sự kiện `slash` | `hit` từ katana | ID địch và sát thương từng mục tiêu |
|---|---:|---:|---|
| 1 | 247 | 255 | 9, 11, 14 cùng nhận 78 |
| 2 | 291 | 300 | 12 nhận 17 |
| 3 | 315 | 326 | 12 nhận 28 |

Ba lần đọc cùng tape cho cùng SHA-256 qua 3.600 bước 60 Hz. Lúc 60 giây mô phỏng, đợt 3, 77 mạng, 885 điểm. `replay` của gói luật Node `89316244f358ac4d` cho cùng kết quả, kể cả chi tiết trang bị. Không có tape Cloud để so từng byte.

Từ khi Tháp có chiêu ở phím Q (trước là Xuyên Vân, nay là Huyền Nguyệt), gói luật mang tên khác (`rulesToday`). Tape này không bấm phím đó nên vẫn cho đúng diễn biến cũ, chỉ trừ các trường mới của người chơi ra khỏi phép so. Bản C++ còn theo luật ở `rules` và chưa có chiêu này.

Từ khi mỗi lượt chơi ghi rõ môn phái, tape mới có thêm một byte ở đầu: 128 cộng thứ tự trong `CALLING_ORDER`. Tape ở đây ghi từ trước, bắt đầu bằng mùa, và được đọc là của Kiếm Sĩ. Phép so bỏ thêm trường `calling`. `RunTape.h` đọc được cả hai dạng và luôn ghi dạng mới.

## Chạy lại từ thư mục gốc

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm assets:check
HK_REFERENCE_RULES="$PWD/dist/rules.js" pnpm exec vitest run tests/exact.test.ts tests/tape.test.ts tests/school-*.test.ts
HK_UE5_CAPTURE=1 pnpm exec vitest run tests/ue5-assets.test.mjs tests/ue5-reference.test.ts
```

40 kiểm thử gốc đạt. Kiểm tra bổ sung so [CSV](assets-09d97f4.csv) với từng GLB, bao gồm SHA-256, số clip, khớp, tam giác và vị trí cảnh báo. Có 25 tệp, 20.873.556 byte, 135 clip, 0 lỗi và 13 cảnh báo `NODE_SKINNED_MESH_NON_ROOT`. Các node cha ở gốc không khai báo phép biến đổi và không là đích trực tiếp của clip. Giữ nguyên GLB và chờ đo bind pose sau nhập ở U03.

Khi bật `HK_UE5_CAPTURE=1`, xem `artifacts/ue5/u01/ticks.ndjson`. Mỗi dòng là một bước, từ 1 đến 3.600, gồm input đã giải mã, sự kiện theo thứ tự, trạng thái và số lần rút RNG chính lũy kế, cùng `SimState` sau bước. Map và Set thành mảng theo thứ tự duyệt. SHA-256 tính trên UTF-8 với LF cuối mỗi dòng. Đây là dữ liệu mô phỏng web trong Node. Chưa đo khung hình thực, hitstop trình bày, xương hay kết quả UE. [Checklist](05-parity-checklist.md) vẫn mở.
