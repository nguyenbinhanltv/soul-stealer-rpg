# Hồn Kiếm · Tiếp tục trên Mac

**[PR #243](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/243) · `codex/mmorpg-areas`.** Xem [kết quả trên Mac](tarae-handoff.md#kiểm-trên-mac-sau-khi-nhận-bản-tích-hợp) và [bàn giao tích hợp #242](gameplay-mac.md). Chỉ phần công cụ kiểm thử và tài liệu nối tiếp #242 nằm trong #243. Giữ `WORLD_FEATURES=realm,classes` và không đặt `WORLD_AREA_PREVIEW` trên bản công khai. Merge vào `main` sẽ triển khai cho người chơi. Không cần chuyển tài khoản, dữ liệu hay cấu hình của máy trước.

## Phạm vi kiểm trên Mac

Để kiểm hai bộ ảnh khi ngoại tuyến, chạy `node scripts/verify/world-review.mjs` rồi `HK_BROWSER=webkit node scripts/verify/world-review.mjs`. Ảnh chụp kiểm nằm trong `artifacts/world-play/review`. Trong `world-walk.mjs`, Chromium kéo bằng cảm ứng mô phỏng qua CDP. WebKit dùng con trỏ chuột trên cần ảo, chỉ kiểm bắt và nhả con trỏ. Vẫn cần thử chạm trên thiết bị thật.

Khi chạy lại toàn bộ Vitest, dùng cây mã sạch. Các lần trích bản đối chứng mới loại tệp `*.test.*` khỏi thư mục bản cũ. Cây mã từng dùng công cụ cũ có thể chứa bản sao hai tệp kiểm thử trong `artifacts/released`. Kiểm danh sách bằng `pnpm exec vitest list --filesOnly`.

## Lấy đúng nhánh

Sau khi #243 đã gộp, dùng `main` mới trong cây sạch và tách nhánh cho lần sửa tiếp. Để tái hiện đúng mốc kiểm, dùng `git fetch origin refs/pull/243/head` rồi `git worktree add --detach ../hon-kiem-243 FETCH_HEAD` ở thư mục chưa có. Các bước dưới đây dùng khi nhánh gốc còn mở.

Nếu chưa có repo, dùng Terminal trong thư mục cha.

```sh
git clone --branch codex/mmorpg-areas https://github.com/nguyenbinhanltv/soul-stealer-rpg.git
cd soul-stealer-rpg
```

Nếu đã có repo, kiểm `git status -sb` và `git worktree list`. Dùng worktree sạch của nhánh này. Nếu nhánh đã được mở ở nơi khác, chuyển tới thư mục của nó. Giữ các thay đổi chưa commit tại chỗ. Khi chưa có nhánh cục bộ, `git switch` có thể tự tạo nhánh theo dõi từ `origin`.

```sh
git fetch origin
git switch codex/mmorpg-areas
git pull --ff-only origin codex/mmorpg-areas
git status -sb
git rev-parse HEAD origin/codex/mmorpg-areas
```

Nếu hai mã cuối khác nhau, xem `git log --left-right --oneline HEAD...origin/codex/mmorpg-areas` trước khi sửa. Nếu đã clone xong và chưa có thay đổi riêng, hai mã phải trùng.

## Xem ảnh ngay

Từ gốc repo, dùng `open docs/mmorpg/tarae-review/index.html`. Có 18 cặp ảnh của toàn nhánh và liên kết sang 11 cặp ảnh ở mốc T01. Dùng hai phím mũi tên để đổi cảnh, bấm ảnh để xem lớn, `Esc` để đóng. Các ảnh nằm trong Git. Mở được ngoại tuyến và không cần Node.

## Kiểm nhanh sau mỗi lần sửa

CI của repo dùng Node 24. `package.json` khóa `pnpm@9.15.9`. Dùng đúng môi trường của Mac và giữ nguyên lockfile.

```sh
node --version
pnpm --version
pnpm install --frozen-lockfile
node scripts/verify/world-quick.mjs
```

Bài nhanh chạy 18 tệp Vitest, 2 luồng, giới hạn ở `tests/world`. Khi thiếu `WORLD_TEST_DB`, bỏ qua đúng ca thưởng Quỷ Môn sau khi nối lại cơ sở dữ liệu. Trên Windows đã qua 117 bài trong 7,79 giây của Vitest, có cơ sở dữ liệu tạm thì qua 118 trong 7,82 giây. Tổng mỗi lệnh khoảng 9 giây. Thời gian trên Mac chưa đo. Cần chạy lại sau khi đổi nền tảng. Bài này không bao gồm phép đo WebGL, trình duyệt, đấu hàng loạt hoặc thời gian thực.

## Chơi thử 5 phút

Cần Docker đang chạy và Chromium của Playwright. `world-fixture.mjs` tự tạo PostgreSQL `postgres:18-alpine` riêng, giới hạn ở địa chỉ loopback. Lần đầu có thể cần tải trình duyệt kiểm thử và ảnh Docker. Lệnh dựng chỉ chạy lại khi mã game thay đổi.

```sh
docker info
pnpm exec playwright install chromium
pnpm build:world
pnpm build:world:web
node scripts/verify/world-tour.mjs
```

Bắt đầu ở 844×390. Thêm `--compact` để chuyển sang 568×320. Dùng `Shift+Enter` hoặc `F8` để chuyển giữa lò rèn, Hình nhân, Điện Vọng Chuông, bãi trúc, Thạch Vệ và Quỷ Môn. Đóng cửa sổ để dừng. Xem [kịch bản từng phút](tarae-handoff.md#thử-trong-5-phút). Dùng `--check` hoặc `--check --compact` để tự đi qua cả sáu cảnh. Đây là cảm ứng giả lập trên Chromium. Chỉ chơi ngang. Kiểm dọc lúc có lời nhắc xoay máy và khi trở lại trận.

Nếu muốn chơi từ đầu, mở terminal mới, dùng `env -u WORLD_DB -u WORLD_TEST_DB WORLD_HOST=127.0.0.1 WORLD_AREA_PREVIEW=shore,lake pnpm world` với cấu hình phát triển mặc định và mở địa chỉ `/?world` in ra. Lệnh này có kho nhân vật cục bộ riêng ở `.data`. Dừng bằng `Ctrl+C`. Để đối chứng, khởi động lại cùng lệnh với `WORLD_AREA_PREVIEW=`. `pnpm world:realms` xóa các biến `WORLD_*` đầu vào nên không dùng cho phép so này.

## Kiểm lại sau khi đổi mã

1. Đọc [bàn giao](tarae-handoff.md) và [kết quả T02–T13](tarae-implementation.md). Chạy `pnpm typecheck` và `VITEST_MAX_WORKERS=1 pnpm test` trên cây sạch. Chỉ dùng `WORLD_TEST_DB` trỏ tới PostgreSQL thử riêng. Thiếu biến thì một số ca lưu trữ bị bỏ qua.
2. Khi bật vùng thử, độ trượt sau khi nhả cần phải ≤15 cm. Chạy riêng `HK_BROWSER=webkit WORLD_AREA_PREVIEW=shore node scripts/verify/world-hub.mjs` và `HK_BROWSER=webkit WORLD_AREA_PREVIEW=shore node scripts/verify/world-mobile.mjs`. Trên macOS 15.1 xem lưu ý phiên bản trong [bàn giao #242](gameplay-mac.md). Kiểm `pnpm verify:world:pages` hoặc từng phần bằng `HK_PARTS`. Ghi cả lần trượt. Giữ giới hạn sai số đồng hồ 1 ms.
3. Kiểm đối chứng bằng `HK_RELEASED=12bd892 WORLD_AREA_PREVIEW= node scripts/verify/world-compare.mjs`. Lặp với `HK_FEATURES=realm,classes HK_PARTS=released,fight`. Dùng giá trị `combat` trong báo cáo để xác nhận cùng tick và cùng mức máu. Bỏ `HK_RELEASED` để so với commit hiện hành trong `origin/deploy`. Dùng `world-calling.mjs` với `WORLD_AREA_PREVIEW=shore,lake` và lặp khi tắt. Chạy `pnpm verify:world:dungeons`, `pnpm verify:world:builds` và `pnpm verify:world:builds --preview` khi cần kiểm lại ải và bộ đồ sau PR 239. Lưỡi rộng +8% khi bật vùng còn báo lỗi hiệu quả ở Bãi đông. Giữ mức này và ghi riêng kết quả.
4. Chạy riêng từng lệnh đo dưới đây lúc máy rảnh. Bài 24 đòn chỉ kiểm sớm đường truyền. Bài đủ có 8 tổ hợp, mỗi tổ hợp 200 đòn. Mẫu nhanh Windows sau PR 239 dừng vì thiếu tín hiệu đầu vào hoặc phản hồi và đã vượt sai số đồng hồ ở mẫu 20. Không có kết quả hợp lệ từ lượt này. Đừng dùng ảnh dọc làm bằng chứng cho chiến đấu trên điện thoại.
5. Còn phải thử người chơi thật, iOS Safari và loa điện thoại. Xác minh mức lệch giữa các lớp trước khi quyết định đổi chỉ số. Năm lựa chọn của chủ dự án nằm trong [bàn giao](tarae-handoff.md#chủ-dự-án-cần-quyết).

```sh
node scripts/verify/world-walk.mjs
node scripts/verify/world-walk.mjs --compact
WORLD_AREA_PREVIEW=shore pnpm verify:world:response --count=24 --rtt=100 --jitter=0 --log=mac-short
WORLD_AREA_PREVIEW=shore pnpm verify:world:response --log=mac-full
WORLD_AREA_PREVIEW= pnpm verify:world:profile --participants=4 --seconds=30 --log=mac-off
WORLD_AREA_PREVIEW=shore pnpm verify:world:profile --participants=4 --seconds=30 --log=mac-on
WORLD_AREA_PREVIEW=shore pnpm verify:world:weak
# Tạm dừng đo đông người và thử tải cho đến khi được phép.
```

## Kiểm thao tác và hình ảnh

Chạy riêng từng lệnh. Các bài dùng PostgreSQL thử và máy chủ tại máy. Lần đo độ sáng lấy mẫu từng khung trong 12 giây ở từng mức hiệu ứng. Đọc [cách hiểu kết quả](tarae-handoff.md#những-phép-đo-cần-đọc-riêng) trước khi kết luận.

```sh
node scripts/verify/world-bamboo.mjs --rejoin
WORLD_AREA_PREVIEW=shore node scripts/verify/world-bamboo.mjs --rejoin
node scripts/verify/world-stones.mjs
node scripts/verify/world-flashes.mjs
node scripts/verify/world-flashes.mjs --off
node scripts/verify/world-flashes.mjs --gate
```

## Lời nhắn để dán vào phiên mới

> Sau khi #243 gộp, tách nhánh sạch từ `main` mới. Muốn kiểm đúng mã #243, dùng cách lấy PR ở trên. Trả lời bằng tiếng Việt, giữ nguyên tên tệp, hàm, cờ và lệnh. Đọc `docs/mmorpg/tarae-handoff.md`, `docs/mmorpg/tarae-master-prompt.md`, `docs/ARCHITECTURE.md`, `docs/mmorpg/classes.md`, `docs/mmorpg/handoff.md` theo thứ tự. Xem `docs/mmorpg/tarae-mac.md` và `docs/mmorpg/tarae-implementation.md`. T00–T13 đã có mã. Bắt đầu bằng `node scripts/verify/world-quick.mjs`, sau đó kiểm những chỗ còn trượt hoặc cần người thử theo phần kết quả trên Mac. Chỉ chơi ngang 568×320 và 844×390. Bản sắc Hồn Kiếm ở mục 2 thắng khi mâu thuẫn. Giữ cờ vùng mặc định tắt. Không gộp vào `main`, không push lên `main`, không bật cờ công khai, không đụng worktree khác, `src/game` hoặc Unreal. Không chạy `world-drain`, `world-load`, `world-limits` hoặc `verify:world:recovery`. Không lấy tài sản ngoài, không đổi luật hay chỉ số chỉ để qua bài. Ghi đúng những gì thực sự chạy và push riêng nhánh thử.
