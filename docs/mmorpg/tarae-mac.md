# Hồn Kiếm · Tiếp tục trên Mac

**Nhánh `codex/mmorpg-areas`.** T00–T13 đã có mã. Máy Windows đã gộp `origin/main` đến `76550f4` (PR 241). Mốc mã game là `e4ded6d`. PR 240 và 241 chỉ thêm hồ sơ và công cụ nghiên cứu. Chưa mở cờ vùng trên bản công khai. Merge vào `main` sẽ triển khai cho người chơi. Không cần chuyển tài khoản, `.data`, `node_modules`, PostgreSQL hoặc cấu hình của máy Windows.

## Lấy đúng nhánh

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

## Việc kiểm còn lại

1. Đọc [bàn giao](tarae-handoff.md) và [kết quả T02–T13](tarae-implementation.md). Làm lại `pnpm typecheck` và `pnpm test` trên bản sạch. Chỉ dùng `WORLD_TEST_DB` trỏ tới PostgreSQL thử riêng. Thiếu biến thì một số ca lưu trữ sẽ bị bỏ qua. Trên Windows, lần đầy đủ cuối có ba ca vượt 5 giây. Cả ba ca đều qua trong lần chạy riêng cuối (10,53 giây) khi hai mô phỏng đã dừng. Chưa có lần chạy cả bộ qua hết trên mã sau PR 239.
2. Khi dừng mô phỏng, `world-walk.mjs` qua cả hai cỡ, độ trượt hình cao nhất 8,98 và 10,02 cm. Thử lại trên Mac. Với WebKit, cài trình duyệt thử bằng `pnpm exec playwright install webkit` rồi thử riêng `HK_BROWSER=webkit WORLD_AREA_PREVIEW=shore node scripts/verify/world-hub.mjs` và `HK_BROWSER=webkit WORLD_AREA_PREVIEW=shore node scripts/verify/world-mobile.mjs`. Chạy `pnpm verify:world:pages`. Nếu máy quá tải, tách bằng `HK_PARTS` như `HK_PARTS=settings pnpm verify:world:pages`. Ghi lại cả lần trượt. Giữ nguyên thời hạn, giới hạn trượt 15 cm và sai số đồng hồ 1 ms.
3. Kiểm đối chứng bằng `HK_RELEASED=e4ded6d WORLD_AREA_PREVIEW= node scripts/verify/world-compare.mjs`. Lặp với `HK_FEATURES=realm,classes HK_PARTS=released,fight`. Phiên song song ở `origin/codex/areas-merge` có ba ảnh giao tranh lệch, trong đó một cặp có HP khác nhau. Đó là nhánh riêng. Xem `git show origin/codex/areas-merge:docs/mmorpg/gameplay-mac.md` để đối chiếu khi cần. Giữ phiên này ở `codex/mmorpg-areas`. Dùng `world-calling.mjs` với `WORLD_AREA_PREVIEW=shore,lake` và lặp khi tắt. Chạy `pnpm verify:world:dungeons`, `pnpm verify:world:builds` và `pnpm verify:world:builds --preview` khi cần kiểm lại ải và bộ đồ sau PR 239.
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
WORLD_AREA_PREVIEW=shore pnpm verify:world:profile --participants=20 --seconds=300 --log=mac-party
```

## Lời nhắn để dán vào phiên mới

> Tiếp tục `codex/mmorpg-areas` tại HEAD đã push. Trả lời bằng tiếng Việt, giữ nguyên tên tệp, hàm, cờ và lệnh. Đọc `docs/mmorpg/tarae-handoff.md`, `docs/mmorpg/tarae-master-prompt.md`, `docs/ARCHITECTURE.md`, `docs/mmorpg/classes.md`, `docs/mmorpg/handoff.md` theo thứ tự. Xem `docs/mmorpg/tarae-mac.md` và `docs/mmorpg/tarae-implementation.md`. T00–T13 đã có mã. Bắt đầu bằng `node scripts/verify/world-quick.mjs`, sau đó kiểm những chỗ còn trượt hoặc chưa đo sau PR 239. Chỉ chơi ngang 568×320 và 844×390. Bản sắc Hồn Kiếm ở mục 2 thắng khi mâu thuẫn. Giữ cờ vùng mặc định tắt. Không gộp vào `main`, không push lên `main`, không bật cờ công khai, không đụng worktree khác, `src/game` hoặc Unreal. Không chạy `world-drain`, `world-load`, `world-limits` hoặc `verify:world:recovery`. Không lấy tài sản ngoài, không đổi luật hay chỉ số chỉ để qua bài. Ghi đúng những gì thực sự chạy và push riêng nhánh thử.
