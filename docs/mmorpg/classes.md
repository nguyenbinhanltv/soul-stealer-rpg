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
| 2 | Võ phu chơi thử với hoạt ảnh kiếm sĩ | Xong sau cờ, [PR 233](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/233). Có model riêng, ba quyền, Song Kình, tự săn. Chưa vào giao đấu |
| 3 | Ra mắt Võ phu: bảy hoạt ảnh, ba bộ quyền, 15 hiệu ứng, màn chọn lớp có đánh thử, lời theo lớp, tên cảnh giới Luyện khí | Xong sau cờ |
| 4 | Trận sư | Chưa làm |
| 5 | PvP khác lớp | Chưa làm |

Bật cờ trên bản công khai là một quyết định riêng, không đi kèm việc merge.

## Chọn lớp

- **Màn hình:** [`WorldCalling.tsx`](../../src/ui/WorldCalling.tsx). Hai lớp đứng cạnh nhau và tự đánh hình nhân. Chưa lớp nào được chọn sẵn.
- **Đánh thử:** [`rehearsal.ts`](../../src/world/rehearsal.ts) chạy đúng luật chiến đấu ngay trong trang. Không có gì gửi lên máy chủ và không ai được thưởng.
- **Tạo nhân vật:** `GET /world/session` trả danh sách `callings` đang mở. Khi cờ tắt, danh sách rỗng và người chơi thấy màn đặt tên như cũ. `POST` nhận thêm `calling`, mã lạ hoặc chưa mở bị từ chối.
- **Thử trọn đường:** `node scripts/verify/world-calling.mjs` đi từ chọn lớp tới phá cảnh đầu, cùng lúc trên máy tính và điện thoại.

## Lời theo lớp

[`src/world/voice.ts`](../../src/world/voice.ts) đổi lời chung sang lời của từng lớp: chém thành đấm, Kiếm phổ thành Quyền phổ, Nguyệt Đao thành Liên Kình. Tên cảnh giới cũng đổi ở đây. Võ phu dùng mười tên võ cảnh cũ. Kiếm tu và Trận sư dùng tên Luyện khí:

Cảm Khí, Dẫn Khí, Khai Khiếu, Tụ Nguyên, Ngưng Phách, Ngự Vật, Chiếu Tâm, Hợp Cảnh, Chân Nhân, Quy Nguyên.

- **Khi cờ tắt:** mọi lời giữ nguyên như trước.
- **Trong tổ đội:** mỗi người hiện lớp và số cảnh, ví dụ "Võ phu · Cảnh III", vì hai đường tu gọi cùng một cảnh bằng hai tên.
- **Viết lời mới:** cứ viết cho kiếm sĩ, rồi thêm một hàng vào bảng nếu có từ chưa đổi. Lời truyện không đi qua bảng này.

## Model Võ phu

- **Nguồn:** `scripts/vophu/figure.glb` và `figure.webp`. [`scripts/vophu/build.mjs`](../../scripts/vophu/build.mjs) đặt hình lên khớp của kiếm sĩ rồi ghi `public/assets/vophu.glb`. Dựng lại bằng `node scripts/assets/build.mjs --only vophu`.
- **Hoạt ảnh:** tám đoạn riêng nằm trong [`scripts/vophu/clips.mjs`](../../scripts/vophu/clips.mjs): đứng, chạy, ba cú đấm, thế đâm, thế quét và Song Kình. Chín đoạn còn lại mượn của kiếm sĩ.
- **Ba bộ quyền:** Quấn vải, Nhật quyền, Vũ quyền. Người chơi thấy bộ đang đeo của chính mình và của người khác.
- **Tải:** chỉ tải khi có một Võ phu ở gần, theo danh sách `ON_CALL` trong [`src/render/late.ts`](../../src/render/late.ts). Trong lúc chờ, người đó hiện bằng hình kiếm sĩ. Sân hồ không tải model này.
- **Thử bằng trình duyệt:** `pnpm build:world && pnpm build:world:web && node scripts/verify/world-fist.mjs`.
