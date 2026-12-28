# Lớp nhân vật

Người chơi chọn một lớp khi tạo nhân vật: Võ phu, Kiếm tu hoặc Trận sư. Được duyệt ngày 28/12/2026. Phần này thay cho quy tắc "một đường chung cho mọi người" trong [võ cảnh](realm-progression.md).

Mọi thứ nằm sau cờ `classes` trong `WORLD_FEATURES`, và cờ này cần `realm`. Tắt cờ thì ai cũng đánh như Kiếm tu, còn lớp đã chọn vẫn được giữ.

## Luật

| | Võ phu | Kiếm tu | Trận sư |
| --- | --- | --- | --- |
| Mã trong dữ liệu | `fist` | `sword` | `seal` |
| Đường tu | Võ đạo | Luyện khí | Luyện khí |
| HP gốc | 140 | 120 | 105 |
| Thế gốc | 40 | 30 | 24 |
| Đòn thường | Quyền, 2,4 m | Kiếm, 3 m | Nét phù, 7 m, một đích |
| Nút phi kiếm | Song Kình | Phóng hai kiếm | Bày Trận |

- **Bảng chung:** [`src/world/callings.ts`](../../src/world/callings.ts). Máy chủ và trình duyệt cùng đọc bảng này.
- **Người chơi cũ:** nhân vật không có trường `calling` là Kiếm tu. Không cần chuyển đổi CSDL.
- **Đổi lớp:** tại bia đá ở bến, lệnh `path:class:<mã>`. Dưới 480 tu vi thì đổi tự do. Từ 480 trở đi, mỗi 30 ngày một lần. Người chưa từng chọn lớp có một lần đổi không tính.
- **Riêng từng lớp:** ba bộ chiêu, thông thạo, món đang gắn vào từng bộ và sở trường của từng bộ. Lớp không dùng nằm trong `hero.shelves`.
- **Dùng chung:** tu vi, tro, vật liệu, món đã rèn, công thức, truyện, bạn bè, bài sở trường đã học.
- **Không đổi được** khi giao tranh, trong phụ bản, giao đấu, tập với bộ mượn hoặc đang trao đổi. Các chặn này có sẵn trong `Region.action`.

## Tiến độ

| Đợt | Nội dung | Tình trạng |
| --- | --- | --- |
| 1 | Trường lớp, cờ, luật đổi lớp, bộ chiêu riêng từng lớp | Xong, [PR 232](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/232) |
| 2 | Võ phu chơi thử với hoạt ảnh kiếm sĩ | Xong sau cờ. Có model riêng, ba quyền, Song Kình, tự săn. Chưa vào giao đấu |
| 3 | Ra mắt Võ phu: hoạt ảnh, ba bộ quyền, hiệu ứng, màn chọn lớp, tên cảnh giới Luyện khí | Chưa làm |
| 4 | Trận sư | Chưa làm |
| 5 | PvP khác lớp | Chưa làm |

Bật cờ trên bản công khai là một quyết định riêng, không đi kèm việc merge.

## Model Võ phu

- **Nguồn:** `scripts/vophu/figure.glb` và `figure.webp`. [`scripts/vophu/build.mjs`](../../scripts/vophu/build.mjs) đặt hình lên khớp của kiếm sĩ rồi ghi `public/assets/vophu.glb`. Dựng lại bằng `node scripts/assets/build.mjs --only vophu`.
- **Hoạt ảnh:** mượn 17 đoạn của kiếm sĩ. `rush` tạm dùng động tác phóng kiếm. Đợt 3 thay bằng hoạt ảnh riêng.
- **Tải:** chỉ tải khi có một Võ phu ở gần, theo danh sách `ON_CALL` trong [`src/render/late.ts`](../../src/render/late.ts). Trong lúc chờ, người đó hiện bằng hình kiếm sĩ. Sân hồ không tải model này.
- **Thử bằng trình duyệt:** `pnpm build:world && pnpm build:world:web && node scripts/verify/world-fist.mjs`.
