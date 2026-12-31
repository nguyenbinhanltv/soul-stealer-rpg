# Hồn Kiếm · Bàn giao phần mở rộng

## Tình trạng từ 31/12/2026

**Nền và cả sáu nhóm của [Mở nhóm](operations.md#mo-nhom) đã mở cho mọi người.** `WORLD_FEATURES` trên trang thật: `realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,falls,arena_skills,story,routes,teaching,home,echoes,runs,arts,body_art,sword_bond,formations,pets,auto,hunts,lords,rift,boards,daily_tasks,tower_gate`, kèm `WORLD_ARENA_LIMIT=4`, bốn chỗ mỗi vùng và mã mời khi tạo nhân vật. Cờ của trang đã mở: `languages`, `hub`, `footwork`, `scenery`, `clips`, `tower`, `keys`, `feel`, `tower_classes`.

| Còn đóng | Chờ gì |
| --- | --- |
| `ranked`, rồi `season` | Ít nhất 30 trận giữa người thật. Mùa đầu tiên dài tám tuần, đi sau đấu hạng |
| `guild`, `market` | Người trực |
| `pvp` | Đã được `arena` thay, không mở lại đấu cũ ở hồ |
| `ordeal` (Tầng Kiếp, cờ của trang) | Chốt độ khó |
| `pseudo` (cờ của trang) | Là công cụ, không mở |

Chủ dự án quyết ngày 30/12/2026: không cần sao lưu ngoài máy chủ, dữ liệu thật của thế giới mở bắt đầu lại từ đầu, chủ dự án đã thử điện thoại thật và chơi thử, đo sức chứa (bước 0b) để sau. Bước 5f (cảnh mốc và chất liệu vẽ tay) chờ tư liệu của chủ dự án.

## Sau bàn giao trên Mac

Ba gạch dưới đây đúng tới 30/12/2026. Tình trạng nay ở mục trên.

`codex/world-handoff-repairs` chứa phần tiếp theo của [#242](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/242) và [#243](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/243). Đối chiếu [trạng thái mới](implementation-status.md), [tám lỗi đã rà](flag-review.md) và [các ca thử, vận hành](handoff-checks.md) trước khi xem các mốc cũ bên dưới.

- Giữ `WORLD_FEATURES=realm,classes` và để trống `WORLD_AREA_PREVIEW`. Không tự mở bang, thú, trang bị, chợ hoặc đấu. Tạm dừng T14/E33. E34 chờ cả E21, E27 và E33.
- Thử nội bộ giữ tài khoản, dữ liệu và đường khách. Chưa trao lại nhân vật khi mất Google. Điểm nghề hồi sau 5 phút. Nhẹ chân chuyên né chuẩn, Lưỡi rộng giữ +8% ở mọi cấu hình. Dọn Bãi đông khi bật vùng thử vẫn chưa đạt.
- Giữ riêng thử người chơi, điện thoại và tay cầm thật, trực và kiểm duyệt, nơi nhận cảnh báo, sao lưu ngoài nút. Không dùng dữ liệu thật trong các bài thử.

## Lịch sử bàn giao trên Mac · 28/12/2026

Đọc [bàn giao trên nhánh gộp](gameplay-mac.md) để xem mốc `9d079a5` của 12 mảng. Nội dung từ đây trở đi ghi lại tình hình vào từng thời điểm.

Đã vào `main`: `codex/mmorpg-realms` (`7f2c70e`), `codex/mmorpg-depth` (`aad19ba`), `codex/world-accounts` (`0af573a`), ba lớp nhân vật (`e46cefa` tới `f5483cd`) và `codex/world-open-criteria` (`e4ded6d`). Làm tiếp từ `codex/world-next`. Mở [kế hoạch tổng](expansion-plan.md), [lộ trình E01–34, V01–06](expansion-delivery.md), [võ cảnh](realm-progression.md) và [cân bằng](expansion-balance.md). Ưu tiên R0–R1, cày lâu dài và giao diện đồng nhất. Giữ nguyên sân hồ, UE5, các worktree khác và game đang phục vụ. Không chạy thử tải, không dùng dữ liệu thật cho bài thử. Trang thật đang bật `WORLD_FEATURES=realm,classes`, các cờ khác vẫn tắt.

## Điểm dừng · 28/12/2026, 19:20

[PR 239](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/239) đã merge vào `main` thành `e4ded6d`. Nhánh `codex/world-next` tách từ đó và chỉ thêm bàn giao này. Không còn mã nào của phần thế giới mở nằm ngoài GitHub.

**Phát hành.** Trang thật chạy `e4ded6d` từ 19:14 với `WORLD_FEATURES=realm,classes`. CSDL đã lên phiên bản 5, nhân vật có sẵn còn đủ, lượt đối soát đầu tiên cân, trang đăng nhập Google mở được. Lượt CI đầu trên `main` dừng ở bài phục hồi, chạy lại thì qua. Bài đó mở bản cũ `f5483cd` rồi tắt ngay, trúng lỗi thoát mã 1 khi đang dọn sổ mà `e4ded6d` đã sửa. Dựng lại với CSDL trả lời chậm: bản cũ trượt 2 trong 12 lần, bản mới 0 trong 12. Từ nay bản cũ để so là `e4ded6d` nên lỗi này không lặp lại.

**Việc tiếp theo, theo thứ tự**

1. Chủ dự án chơi thử bản mới. Lỗi báo về thì sửa trước mọi việc khác.
2. Ghép với `codex/mmorpg-areas`, nhánh 12 mảng đang làm trên máy khác. Nhánh đó chưa có `e4ded6d`. Gộp thử `main` vào thì 23 tệp xung đột, trong đó có `region.ts`, `worldView.ts`, `World.tsx`, `protocol.ts`, `journey.ts`, `workshop.ts` và `zone.ts`. Gộp xong phần này rồi mới sửa tiếp các tệp đó. CSDL của `main` nay ở phiên bản 5.
3. Bảy tiêu chí chơi được nhưng còn thiếu một phần, xem [bảng trạng thái](implementation-status.md). Vài mục chờ quyết định ở mốc bên dưới.
4. Rà lại võ học, tranh đèn, công trình bang, thú và chợ trước khi bật cờ của từng phần. Đợt rà PR 239 không đọc kỹ các phần đang tắt.
5. `scripts/verify/world-restore.mjs` mở bản cũ với bộ cờ rỗng và `all`. Thêm `realm,classes`, là bộ cờ trang thật đang dùng.
6. Ba điểm hiếm [đã ghi sau đợt rà](implementation-status.md#rà-độc-lập-trước-khi-lên-bản-thật-2812).

**Quy tắc vẫn giữ.** Không chạy thử tải. Không bật thêm cờ nào khi chủ dự án chưa gọi tên cờ đó. Merge vào `main` là tự lên trang thật, nên sao lưu CSDL và đợi CI xanh trước. Không đẩy thẳng lên `main`. Kho này công khai, nên không ghi mã mời, khóa, email hay dữ liệu người chơi vào Git.

**Chia việc khi chạy hai phiên cùng lúc.** Một tệp chỉ có một phiên sửa.

| Phiên | Làm | Không đụng |
| --- | --- | --- |
| Gameplay | Mục 2, rồi 3, 5 và 6 | Mẫu nhân vật, trang phục |
| Nhân vật | Lỗi ba lớp khi chơi thử, đọc và ghi lại lỗi cho mục 4. Hiệu ứng Kiếm tu còn thiếu chỉ làm sau khi mục 2 xong | `codex/mmorpg-areas` và 23 tệp đang gộp |

### Làm tiếp trên Windows

Nhánh `codex/mmorpg-areas` đã chạy thế giới mở ngay trên Windows, xem phần Môi trường và phần những lần không đạt trong `docs/mmorpg/tarae-handoff.md` của nhánh đó. Phần của `e4ded6d` chưa chạy trên Windows.

- **Máy đã có repo:** `git fetch`, rồi `git -c core.autocrlf=false worktree add --track -b codex/world-next ../soul-stealer-rpg-next origin/codex/world-next`. Không sửa worktree đang có.
- **Công cụ:** Node 24, pnpm theo `package.json`, Git Bash. Các lệnh dạng `HK_LOAD_SECONDS=0 pnpm ...` không chạy trong PowerShell.
- **Xuống dòng:** lấy mã với `core.autocrlf=false` như hai lệnh ở đây. Bản lấy ra với CRLF làm trượt một số bài.
- **CSDL:** `pnpm world` và fixture tự tạo PostgreSQL bằng Docker. Không có Docker thì dùng PostgreSQL 18 riêng, đặt `WORLD_DB` cho `pnpm world` kèm `WORLD_FEATURES=all`, và `WORLD_TEST_DB` cho bài thử.
- **Bài thử:** chạy ở bản lấy ra không chứa worktree khác bên trong, với `VITEST_MAX_WORKERS=1`.

```sh
git clone -c core.autocrlf=false https://github.com/nguyenbinhanltv/soul-stealer-rpg.git
cd soul-stealer-rpg
git switch codex/world-next
corepack enable
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm typecheck
pnpm world
```

Mở `http://127.0.0.1:5188/?world`. Nhân vật bắt đầu mới. Phần Unreal theo [hướng dẫn riêng](../ue5/11-windows.md).

### Chỉ có trên máy Mac

| Thứ | Cần làm gì |
| --- | --- |
| Quyền vào cụm máy chủ | Chủ dự án tự chép cấu hình `kubectl`. Không có thì vẫn code, mở PR và merge được, chỉ không sao lưu và không xem được máy chủ |
| Bản sao CSDL thật | Để lại trên Mac, có dữ liệu người chơi |
| Nhân vật ở cổng 5188 và 5189 | Nằm trong container của Mac, không theo sang |
| Ghi chú riêng của Claude, tranh và mẫu nhân vật trong `artifacts/` | Phiên nhân vật đã lưu ở kho riêng tư của chủ dự án |
| 58 nhánh `ue5/*` cũ | Đã gói chung vào kho riêng tư đó. Không thuộc phần thế giới mở |

## Mốc 28/12/2026, tối

Trang thật chạy `f5483cd` với `WORLD_FEATURES=realm,classes`. Người chơi có võ cảnh, việc kế và ba lớp Kiếm tu, Võ phu, Trận sư. Chủ dự án đã đăng nhập bằng Google thật và chơi được. Nhánh `codex/world-open-criteria` làm các tiêu chí còn mở mà không cần người ngoài, đã gộp ba lớp từ `main`. Chủ dự án cho phép mở PR và merge khi CI xanh, không bật thêm cờ nào.

**Đã làm.** Xem [phần của nhánh này và 17 lỗi đã sửa sau đợt rà](implementation-status.md#nhánh-codexworld-open-criteria-2812). 375 trong 399 tiêu chí đạt, trước nhánh này là 290.

**CSDL lên phiên bản 5**, chỉ thêm bảng `world_audit`. Bản `f5483cd` mở được dữ liệu bản mới ghi, nên quay lại được.

**Đã chạy trên mã cuối.** 936 bài thế giới mở với PostgreSQL tạm và 1.246 bài còn lại, `typecheck`, `assets:check`, các bản build. `HK_LOAD_SECONDS=0 pnpm verify:world`. 36 bài trên trình duyệt, chạy lần lượt, trong đó sáu bài chạy thêm một lượt với đúng cờ `realm,classes`. So màn hình với `f5483cd`: 852 màn hình và 36 màn hình giao tranh chỉ khác năm loại thay đổi đã duyệt. Mở dữ liệu của bản mới bằng `f5483cd` không lệch dòng nào. Máy chủ trễ, dừng đột ngột, mất trả lời. Mô phỏng một năm, phụ bản, ba bộ rèn. Bài sân hồ chạy trọn một lượt thì phần bảng điểm trượt vì tự vượt giới hạn gửi từ một địa chỉ, chạy riêng `--part ladder` thì qua. CI vốn chạy theo từng phần.

**Chưa chạy.** Thử tải. Điện thoại thật, tay cầm thật, Safari thật.

**Đã chốt cho thử nội bộ** theo [bàn giao trên Mac](gameplay-mac.md).

- E13 giữ thời gian hồi 5 phút cho mỗi điểm nguyên liệu của từng người.
- E12 giữ Nhẹ chân chuyên né. Khi chọn, lò rèn ghi rõ hiệu ứng chỉ có sau né chuẩn và cái giá là giảm 5 HP tối đa.
- E09 giữ đăng nhập, liên kết và dữ liệu hiện có. Khi mất tài khoản Google, làm theo [hướng dẫn hỗ trợ](operations.md#mat-tai-khoan). Thử nội bộ không bao gồm trao lại nhân vật sang tài khoản khác.

**Còn cần chủ dự án xem.**

| Việc | Hiện nay |
| --- | --- |
| Trận sư ở Đường trúc, Lối hẹp | Lùi lại giữ khoảng cách thì mô phỏng luôn xong. Xem trước khi bật `arts` |
| Khuôn vân, dấu +9, vẻ mực và trúc | Chỉ hiện trên Kiếm tu |
| Tiến độ săn của lời kết duyên, phép so chuyến săn | Dùng chung cho ba lớp |
| Lời của Võ phu và Trận sư | Chủ dự án chưa đọc, nằm trong `src/world/voice.ts` |

**Còn chờ.** Cho phép thử tải lại (E33, rồi mới tới E34). Người chơi thử và máy thật. Sao lưu ngoài máy chủ. Nơi nhận báo động của đối soát ngày.

## Mốc 28/12/2026, chiều

[PR 230](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/230) đã merge thành `aad19ba` và đang chạy trên bản thật, mọi cờ vẫn tắt. Trước khi merge đã sao lưu CSDL thật, lúc đó chưa có nhân vật nào. Nhánh `codex/world-accounts` làm phần xóa kiếm sĩ và đăng nhập Google.

**Chủ dự án đã chốt**

| Việc | Quyết định |
| --- | --- |
| Giữ dữ liệu khi xóa tài khoản | 30 ngày. [Xóa gì, còn gì](operations.md#erase) |
| Nhà cung cấp đăng nhập | Google. Chủ dự án tự tạo client, [các bước](operations.md#google) |
| Điện thoại thật và người chơi thử | Chủ dự án tự thử |
| Sao lưu ngoài máy chủ | Chủ dự án tự cài sau |

**Đã chạy tối 28/12.** 1.684 bài không cần CSDL và 478 bài thế giới mở. Các bài `identity`, `title`, `layout`, `resume`, `boarding`, `pages`, `mobile`, `restore` trong trình duyệt. Máy cấp danh tính là giả lập, chưa thử với Google thật. Đợt rà độc lập tìm ra 11 chỗ trong phần xóa và đăng nhập, đã sửa hết.

**Còn chờ.** Client Google trong cụm. Cho phép thử tải lại (E33, rồi mới tới E34). CSDL lên phiên bản 4, chỉ thêm một cột và hai chỉ mục, nên bản `aad19ba` vẫn mở được.

## Mốc 28/12/2026, sáng

[PR 229](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/229) đã merge thành `7f2c70e` và đang chạy trên bản thật. `WORLD_FEATURES` chưa đặt nên người chơi chưa thấy phần mở rộng. Việc sau đó nằm trên nhánh `codex/mmorpg-depth`, worktree `../soul-stealer-rpg-realms`. Cổng 5188 và 5189 vẫn chạy từ thư mục gốc ở `dd5f9ff`, chưa đụng tới.

**Đã làm trên nhánh này**

- Đối chiếu từng dòng tiêu chí E01–34, V01–06 với mã và bài thử. Kết quả và phần còn thiếu ở [trạng thái triển khai](implementation-status.md).
- Cày lâu dài: trang ghi mỗi 3.000 tu vi trên đường tới Quy Chân, 56 nét khắc, mốc theo từng họ kiếm và việc cho thú. Không phần nào tăng sức mạnh. Số mô phỏng ở [kết quả thử](expansion-playtest.md#nam).
- Vai trò trong tổ, vào giúp bạn ở ải khác, bỏ điểm lưu, chia lại tu vi theo từng ải để đánh lại ải đầu không lời hơn đi săn.
- Diễn lại đúng nhịp tay của người dạy, trang trí riêng cho từng công trình bang, đèn của lựa chọn chương I, năm người của truyện đứng ở bến.
- Chợ cộng lại tổng ví tối đa mỗi phút một lần, không cộng ở mỗi lệnh. `scripts/k3s.sh rollback` dừng khi chợ còn giữ tiền hoặc hàng.
- Hỏi lại trước khi trả giá, giữ chữ đã gõ khi mất kết nối, ghim theo từng bờ hồ, trang Cài đặt trong thế giới mở, mọi trang vừa 20 khổ màn hình giả lập.

- Lệnh và phím bấm đúng lúc máy chủ ghi một lượt phá cổng, vào ải hoặc kết quả tỉ thí từng bị bỏ im lặng. Nay được làm ngay sau khi ghi xong. Bản `7f2c70e` đang chạy vẫn có lỗi này.

**Đã chạy ngày 28/12**

- 1.677 bài `vitest` không cần CSDL và 468 bài `tests/world` với PostgreSQL tạm, trong `HK_LOAD_SECONDS=0 pnpm verify:world`. `typecheck`, `assets:check`, `build`.
- 25 bài trong trình duyệt thật, chạy lần lượt trên cùng một bản build, và năm trận phụ bản, chiến bang bốn cửa sổ. Kích thước màn hình là giả lập.
- Máy chủ dừng đột ngột, trả lời mất, phục hồi dữ liệu, mở dữ liệu mới bằng bản đang chạy thật.
- Mô phỏng một năm, bảy nhịp chơi, 20 lượt mỗi nhịp. Nhịp phụ bản và so ba bộ chuyên tu.

**Luật đổi, cần biết khi chơi**

1. Tự săn để lại quái cho người vừa hạ bằng tay ở đó khoảng 150 giây, hạ từ hai con trở lên thì để lại cả bãi. Đi chung trọn tuyến với người săn tay thì chuyến tự săn gần như không được gì.
2. Khách chưa liên kết giữ nhân vật 180 ngày, trước là 30 ngày.
3. Chương II cần đỡ chuẩn hoặc né đúng hai đòn sau khi chọn điều muốn dạy.
4. Hai điểm trúc trên Băng Hồ chưa tính vào đơn thợ. Bản trước chỉ biết tám điểm, tính vào thì không quay lại bản đó được. Bỏ giới hạn `orderPoints` khi bản trước cũng đã biết mười điểm.

**Cách chạy bài thử có CSDL.** Mỗi CSDL chỉ có một chủ, nên hai tệp thử không chạy cùng lúc trên một CSDL dù khác schema. Dùng `--no-file-parallelism`, hoặc mỗi lượt một CSDL.

**Không chạy `world-drain.mjs`, `world-load.mjs`, `world-limits.mjs`.** Đó là các bài có bước thử đông người. Đêm 27/12 `world-drain.mjs` đã chạy một lần, 20 kết nối trong khoảng 6 giây trên CSDL tạm, trái với lời dặn không chạy trọn bộ `verify:world:recovery`. Từ đó không chạy lại.

**Cần người khác.** Xem các quyết định ở mốc trên.

## Mốc 27/12/2026, 23:00

Đã chạy đủ bốn mục còn nợ của mốc 22:21, đọc và sửa phần chưa audit, rồi thêm diễn mẫu và nét khắc. Xem [trạng thái từng mã việc](implementation-status.md). Làm trên worktree riêng `../soul-stealer-rpg-realms`, không đụng thư mục đang phục vụ game.

**Đã qua trên mã hiện tại**

- `pnpm typecheck`, `pnpm assets:check`, `pnpm build`, `verify:world:years`, `verify:world:dungeons`.
- 1.455 bài `vitest` không cần CSDL. 231/231 bài `tests/world` với PostgreSQL tạm, trong `HK_LOAD_SECONDS=0 pnpm verify:world`.
- 13 bài của `verify:world:expansion`, `verify:world:pages` ở 19 khổ, và các bài của `verify:world:play`, `verify:world:recovery`, `verify:world:restore`. Các bài chạy riêng từng cái, ba luồng cùng lúc.
- Năm trận phụ bản trong trình duyệt thật bằng `node scripts/verify/world-fights.mjs`. Bot nhấn phím và đọc trạng thái trận từ máy chủ, đi một mình ở độ khó thường.

**Đã nhìn ảnh chụp.** Đèn hoa đăng nổi đúng quanh bến và tắt với người khác. Nét vòng phân biệt được bằng màu, dấu họ kiếm có thêm 2, 3 hoặc 4 chấm. Chưa có người thật chơi tay năm trận hay xem trên điện thoại thật.

**Cổng 5188 và 5189** đều chạy từ thư mục gốc `soul-stealer-rpg`, đang ở `dd5f9ff`. Chưa kéo mã mới về đó. Khi kéo phải dừng và chạy lại cả hai máy chủ, vì web mới cần máy chủ mới.

**`departure` của `world-realms.mjs`.** Qua trên máy có GPU. Lỗi hết giờ trước đây chỉ gặp trên máy không GPU, chưa tìm cách sửa.

**Luật đổi, cần biết khi chơi**

1. Rời trận hoặc mất kết nối quá 30 giây sau khi trận bắt đầu là nhường trận. Tỉ thí có người nhường thì không ai được tính lượt hay huy hiệu. Tranh đèn thì chỉ người bỏ trận mất phần đó, ba người còn lại vẫn được tính.
2. Đôi hộ đăng ra đòn cách nhau ít nhất 75 nhịp khi đi một mình, 40 nhịp khi đi tổ. Đây vẫn là trận khó nhất: nhân vật mới hụt 20% số lần đỡ thì bot thua cả 12 lượt ở độ khó thường.
3. Thắng một ải làm mới điểm lưu 72 giờ.

**Bản công khai.** Merge vào `main` tự đưa bản mới lên K3s. Đã sao lưu CSDL thật ra ngoài máy chủ trước khi merge, phục hồi vào PostgreSQL tạm rồi chạy lần lượt máy chủ cũ, mới và cũ trên đó, nên có thể quay lại `7f924e3`. Lúc sao lưu chưa có nhân vật nào. `WORLD_FEATURES` chưa đặt trong `deploy/k3s/app.yaml` nên mọi phần mở rộng vẫn tắt với người chơi. Bật từng cờ là quyết định riêng. Các cờ cần liên kết tài khoản còn cần nhà cung cấp OIDC thật.

**Việc nên làm kế.** Rút chuỗi 18 buổi không có mốc mới ở nhịp 10–20 phút. Diễn lại đúng nhịp tay của người dạy. Vai trò tổ, trang trí công trình bang. Tách phép cộng ví toàn cục trong `auditMarket`. Đọc nốt `host.ts`, `interest.ts`, `zone.ts`. Sao lưu CSDL định kỳ ngoài máy chủ, hiện chưa có.

## Mốc trước của Codex · 27/12/2026

**Mốc lưu khi sắp hết quota.** Làm tiếp từ đầu nhánh `origin/codex/mmorpg-realms`. Bản kiểm tra gộp khởi chạy lúc 14:24:48 UTC đã xong lúc 14:27 UTC, qua đủ 12/12 (`artifacts/realms/handoff-suite.log`). Các bài chỉ dùng dữ liệu tạm. Chạy xong tự thu hồi, không dừng hai máy chủ trò chơi. Đã chạy lại `pnpm typecheck`, build World và bài `world-realms.mjs` qua với thay đổi cuối của nhật ký, WebKit mô phỏng qua xoay, phục hồi lại 13 bảng với sai lệch bằng 0.

**Đang chạy cục bộ.** Bản mới ở [localhost:5189](http://localhost:5189/?world), máy chủ 8093. Bản trước ở [127.0.0.1:5188](http://127.0.0.1:5188/?world), máy chủ 8092, giữ nguyên tiến trình. Dữ liệu, cookie và cổng tách riêng. Nếu bản mới chưa chạy, dùng `pnpm world:realms`. Xem [hướng dẫn và kết quả](expansion-recovery.md). Không đưa tệp `.data` hay `artifacts` lên Git. Không tự đưa bản phát triển lên main, K3s hoặc ArgoCD.

**Phần chơi được.** Các phần chính của E01–31 và V01–06 đã có trên nhánh, từng phần còn điều kiện nghiệm thu bên dưới. Mở tên nhân vật → Võ cảnh / Theo đuổi / Hồi tưởng. Thử 10 cảnh, 28 nấc, ba cửa Mượn lực, Giữ nhịp, Trả kiếm, sổ tu vi giữ dư, sáu chương, rèn +9, ba nghề, thú, ba sở trường, bài thầy trò và kỷ vật. Có hai cụm ải với năm trận, nhóm đến bốn người, bang, tỉ thí, tranh đèn và trao đổi có đối soát. Các phần yêu cầu liên kết như tự săn và chợ bị khóa cho khách. Đăng nhập thử dùng nhà cung cấp giả lập ký thật trong môi trường tạm. Không gán `linked` cho nhân vật thật.

**Ưu tiên còn lại theo thứ tự**

1. So kỹ E04–08, E12–18 với [tiêu chí](expansion-delivery.md) và [bảng chuyến đầu](expansion-recovery.md). Tổ chức T12 trên iPhone và Android thật khi có thiết bị và người tự nguyện. Đo cả lúc từ chối xoay, ảnh hưởng của bàn phím, tiếp tục sau mất mạng và khoảng cách giữa hai tuyến săn. Chưa có số liệu ngày 30, 90, 180. Chưa kết luận cân bằng.
2. Kiểm tra E09 với cấu hình OIDC riêng thật trước khi mở cho người chơi. Thử thu hồi trên thiết bị thứ hai, toàn bộ luồng người hỗ trợ đối chiếu, phân trang danh bạ/chợ và tách khóa sổ chung trước khi tăng quy mô. Giữ trò chuyện theo mẫu khi chưa có người kiểm duyệt. Chưa xác minh thanh khoản và chống lạm phát qua nhiều tuần.
3. Hoàn thiện biến thể đấu ải và vai trò tổ, trình diễn bài thầy truyền, trang trí công trình bang, thử bốn người thật, mất kết nối khi chốt và thu hồi quyền. Kiểm tra trực quan các trạng thái trên sân hồ và Bến Đèn với giao diện hiện có.
4. E32 có công cụ và kết quả máy. E33 chưa đạt. T14 dừng theo yêu cầu, không tự khởi động lại. T16 còn phục hồi ngoài nút. Giữ giới hạn bốn chỗ và bản mời. E34 raid 2 tổ × 4 và chiến bang 4v4 chưa triển khai vì phụ thuộc E33 đạt. Không đánh dấu hoàn tất toàn bộ kế hoạch.

## Nhật ký theo thứ tự triển khai

Các dòng dưới ghi trạng thái tại từng mốc. Ưu tiên thông tin ở đầu tài liệu và cập nhật mới nhất khi một việc đã được giải quyết ở mốc sau.

- Đã lưu bản thiết kế và mốc so sánh cục bộ trong `artifacts/realms/baseline` (không đưa vào Git). Máy chủ ban đầu dùng cổng 5188 và 8092. Không đưa `.data` hay thông tin đăng nhập vào Git.
- Kiểm tra bằng `pnpm typecheck`, `pnpm test`, `pnpm build:world` và `pnpm build:world:web`. Dùng PostgreSQL tạm do `scripts/verify/world-fixture.mjs` tạo. Đặt `HK_LOAD_SECONDS=0` khi chạy `pnpm verify:world`.
- Phạm vi chưa có bằng chứng chạy được vẫn là việc cần làm. Không tự bật cơ chế giao dịch hoặc tăng giới hạn người chơi của cụm.

### Võ cảnh và ba ải

- Đã làm luật 28 mốc, 3 cửa, bài từng bước tại hình nhân và ghi nhận hành động trong vùng. Mở Nhân vật → Võ cảnh. Dùng bia đá để chốt. Sổ lưu ở `hero.journey`. `world_realm_start` lưu XP lần bật đầu của cohort. Bật với `WORLD_FEATURES=realm` hoặc `all`, có thể chỉ định UUID bằng `WORLD_PREVIEW_IDS`. Server độc lập tắt mặc định. `pnpm world` dùng DB cục bộ mặc định bật. Từ 28/12, mốc đầu của cohort được ghi khi bật bất kỳ cờ nào, nên bật `realm` sau các cờ khác vẫn giữ đúng cảnh đã tới.
- Đã kiểm tra 102 bài thế giới mở kèm PostgreSQL tạm, `pnpm typecheck`, build web và server World, `node scripts/verify/world-realms.mjs` với sáu kích thước. Ảnh trong `artifacts/world-play/realm-*`. Chưa thay máy chủ cũ.
- Tiếp tục E05–08 về mục tiêu, tuyến và nội dung, E09–34 và V01–06. Cần rà lại bằng chứng nhận thực địa của ba ải khi thêm tự săn.

### Điện thoại ngang · E03 và T01b

- Đã thêm vào kế hoạch tổng và triển khai ở sân hồ, Bến Đèn. `src/engine/landscape.ts` xin toàn màn hình rồi khóa ngang từ thao tác vào chơi. Nếu không được, `RotateTip` tự ẩn, không bắt chạm. Điều khiển thả khi đổi tư thế.
- `pnpm typecheck`, hai bản build và `node scripts/verify/world-mobile.mjs` đã qua trên Chromium với API mô phỏng, cả trạng thái từ chối, thiếu API, thoát toàn màn hình, desktop, giữ bảng và phiên. Ảnh trong `artifacts/world-play/rotate-*`. Còn E32 Android Chrome và Safari trên thiết bị thật, gồm bàn phím ảo, tai thỏ và quyền xoay của hệ điều hành.

### Chuyện bến và dẫn đường

- Đã thêm Theo đuổi, 6 chương, nhánh 2 × 3 × 2, 6 việc phụ, 4 việc lặp và ghim. Tích lũy từ sự kiện thật qua cùng giao dịch diệt quái và biên nhận theo nguồn. Đi tới dùng đường đi trên máy chủ, qua luật va chạm cũ và thuyền xác nhận thủ công. Bắt đầu từ Bản đồ. Hủy bằng hướng, thao tác, ẩn tab, mất kết nối, va chạm nguy hiểm, Dừng trên HUD.
- Đã chạy 106 bài trong 20 tệp với PostgreSQL tạm. Khi dùng cùng một DB, chạy `pnpm exec vitest run --no-file-parallelism tests/world` để giữ đúng khóa một chủ. Không chạy tải. Chương V–VI cần chiến thắng Lò chìm / Điện Vọng Chuông của R4. Còn nối hiệu ứng cảnh, khóa nội dung theo điều kiện cá nhân và kiểm chứng thật E08.

### Xưởng luyện · E10–E14 cho đường solo

- Bật `WORLD_FEATURES=realm,story,routes,gear,jobs`. Trong Kiếm phổ mở Cường hóa hoặc Sổ nghề. Đã làm ID trong kho riêng từng chủ, ba bộ dùng chung, bản phụ, bảo vệ, ngăn chờ, tháo, giá +1 tới +9, hai nét theo bộ, thử rèn +8 tại hình nhân và so sánh bằng chính luật server. Lò có đồ khóa. Mười điểm hai vùng, 3 nghề và 12 đầu ra. Biên nhận có ảnh kho sau lệnh chủ động và mốc tinh thạch. Tắt gear khôi phục chỉ số gốc.
- 112 bài gồm PostgreSQL tạm, giá hai món +9, lô khóa, đầy kho, phát lại và khởi động lại. `node scripts/verify/world-craft.mjs` qua bốn kích thước. `node scripts/verify/world-realms.mjs` đã qua ghim truyện, tự đi, bia và tải lại. Ảnh `artifacts/world-play/craft-*`.
- Chưa gán nhận dạng liên thiết bị E09 hoặc chuyển tài sản giữa chủ, chưa đo cân bằng theo thời gian thực. Khi thêm E28–31 chỉ dùng vật liệu có chứng từ, không cho đổi phần khóa hoặc đồ đang đeo.

### Sở trường · V01–V03

- Nhân vật từ Nội Kình vào Kiếm phổ → Sở trường, học tại hình nhân rồi chọn ở lò. Đã nối Tá Lực, Truy Ảnh và Trấn Lộ (30 giây, 6 m) vào mô phỏng. Có bản mệnh theo họ, giữ cấu hình ba bộ, bỏ trống, ghi so sánh tại bãi và biến thể theo cảnh. Bài học dùng tình huống từng bước. Cảnh thầy Giang diễn bài đã có từ 27/12, xem điểm dừng mới nhất.
- Năm bài `tests/world/arts.test.ts` qua. Lần chạy toàn bộ trước đó có một timeout ở chế độ ngày của sân hồ, chạy riêng qua 7/7. `pnpm exec vitest run --maxWorkers=4 --testTimeout=30000` qua 1.358, bỏ qua 3 khi chưa có PG (bắt đầu trước khi thêm tệp arts).

### E09 · Nhận dạng

- Tài khoản, liên kết và thiết bị đã tích hợp qua `openid-client`. Cấu hình trong [vận hành](operations.md). Tắt đăng nhập nếu thiếu issuer, client ID hoặc secret. Không đưa khóa thật vào repo. Cột `hero.linked` cấp sau khi xác minh và chốt. Các tính năng cần tài khoản phải kiểm tra lại quyền trên máy chủ.
- `node scripts/verify/world-identity.mjs` qua callback đã ký, PKCE, nonce sai, callback lặp, xung đột, mã cũ, mã mời, thu hồi đúng socket và xác nhận trên Chromium 320/568/844. 117 bài gồm PostgreSQL tạm đã qua. Chưa dùng nhà cung cấp thật. Kiểm tra giới hạn phiên và thao tác với K3s trước khi bật ra ngoài.

### E15–17 · Thú

- Nhật ký → Thú. Đã có ngựa, hươu, cáo, chim và dáng đi trong cảnh 3D. Đi nhanh 25% trên đường rộng, tự xuống khi có nguy hiểm. Thú theo có gợi ý, mốc 3/9/18, tùy chọn ẩn thú người khác. Máy chủ ghi mốc đường riêng từng loài và công sau 5 phút hoạt động kèm hạ địch. Bộ đếm phút hiện bắt đầu lại nếu mất kết nối. Mỗi ải thắng có công cho bạn đường đang theo một chuyến, chốt cùng biên nhận. Bậc của chim đèn nới tầm gợi ý từ 18 lên 21, 24, 27 m, cáo trúc từ 50 lên 54, 58, 62 m. Cáo chưa chỉ được tới đồng đội đang gọi.
- `tests/world/companions.test.ts` qua 2 bài. `node scripts/verify/world-pets.mjs` qua cưỡi, nhận mốc và xuống thú cùng ảnh bốn cỡ Chromium. Cần đánh giá thêm hoạt ảnh từ máy thật, bóng và chi phí ở cảnh đông người.

### E18 · Tự săn

- Bản đồ hoặc Nhật ký → Tự săn. Cần tài khoản liên kết, xong chương I và từng hạ quái tay tại bãi thường. Chọn 1–3 bãi ở Bến Đèn, thời lượng, bán kính, mức rút, phi kiếm, lặp và vật liệu. Bờ chuông 1–2 có quặng, Bãi trúc 1 có trúc. Chỉ nhận lô khóa gần điểm. Bấm Dừng trên dòng chỉ đường, mở sổ, chuyển tay hoặc mất kết nối đều hủy. Phím F giữ trạng thái cũ. Mất tín hiệu ngắn thì chuyến đứng yên, không đánh và không tính giờ, quá 5 giây mới dừng với lý do *Mất liên lạc*.
- `tests/world/hunt.test.ts` có đường đi, hạ, rút, hồi, lặp, nguồn phi kiếm, khóa lô, cửa sổ 60 giây/24 giờ, phát lại khi mở lại kho. 126 bài World đã qua với PostgreSQL tạm. `node scripts/verify/world-hunt.mjs` qua trên Chromium cảm ứng 844×390 với tài khoản tạo cho bài thử. Chưa có đo thực địa nhiều người về thời gian chờ và hiệu suất, không chạy tải. Chưa thấy nhà cung cấp OIDC thật của máy chủ để mở cho người chơi.

### E19–22 · Ải riêng

- Đồng hành → Tìm nhóm hoặc ở bến sau Thạch Vệ → Vào phụ bản. Truyện hoặc Hiểm, đi một mình, đội hiện tại hoặc tìm người cùng ải. Người tìm một mình đợi tới khi có người cùng ải. Đủ hai người thì gom thêm 30 giây rồi xác nhận trong 30 giây. Nhóm gọi riêng không bao giờ mở cho người lạ. Hai boss Lò chìm và ba boss Điện Vọng Chuông, sân 3D riêng trong cùng worker, lối về giữ tại bến. Chốt thưởng từng boss và mở cờ truyện theo người đủ công. Phải vào tiếp từng ải ở bến, dùng điểm lưu trong 72 giờ. Vào mà chưa thắng ải nào thì không bị giữ độ khó. Có thể bỏ điểm lưu tại bến để đánh lại từ đầu, tu vi và tro đã nhận vẫn còn. Bạn cùng tổ ở ải khác vẫn vào giúp và được trả công, tiến độ của họ giữ nguyên trừ khi đó đúng là ải kế tiếp của họ. Hiểm thêm một luật cho mỗi thủ lĩnh: hai trụ than, ba van, thuyền trôi, đổi khiên 6 giây (5 giây khi có đội), đi ngược ba ấn ở khiên sau. Bóng lò có từ hai người: van cuối chỉ tắt khi thủ lĩnh chém trúng. Đi một mình hoặc còn một người thì chạm lần lượt. Nếu worker dừng thì thử lại boss dở từ cửa vừa lưu.
- `tests/world/runs.test.ts` qua năm trận bằng đầu vào thường với trang bị đầu tiên ở cỡ 1 và 4, cỡ 2–3 tại van nhiệt, tách hai nhóm, mất kết nối và lưu đúng một lần qua khởi động lại. 140 bài World với PG tạm đã qua. `node scripts/verify/world-runs.mjs` qua chơi đơn, thoát và ghép hai cửa sổ Chromium. Ảnh `artifacts/world-play/runs-*`. Góc máy sân được chỉnh cho 844×390.
- Chưa cân thời lượng sống ngoài thực tế. Cần tăng biến thể động của thuyền và nguyên tố, trang trí từ huy hiệu, chuyển vai trò tự động và lưu thêm chi tiết điều phối. Cần thử khởi động lại ngay giữa chốt với nhiều tab, 4 người thật và kiểm tra đường Trả kiếm riêng. Raid tám người vẫn tắt theo điều kiện E33–34.

### E23–25 · Nhà đèn

- Đồng hành → Nhà đèn. Chặn hai chiều, tắt tín hiệu, đóng lời mời, hạn mức và phiếu báo cáo. Bảng tin soạn sẵn. Lập bang sau khi mở hồ, xin vào, mời, duyệt, quyền, hai bước chuyển chủ, bầu thay, chờ giải tán 72 giờ và công trình từ phôi khóa/đèn công. `world_hall` giữ trạng thái chung dưới khóa, `world_hall_log` lưu thao tác trong cùng giao dịch với từng sổ nhân vật. `WORLD_SUPPORT_IDS` nhận UUID kiếm sĩ được phép, cần đăng nhập mới trong 10 phút. Không đặt vai trò mặc định. Từ 28/12: hạn chế 24 giờ giữ phiếu lại trong mục Hỗ trợ và bỏ được từ chính phiếu đó. Người hỗ trợ không xử lý được phiếu do mình gửi hoặc nói về mình. Quà của mỗi công trình chỉ dành cho người đã góp cho chính công trình đó. Đóng lời mời chỉ chặn lời mời mới. Mỗi công trình xong hiện ở bến cho thành viên: hàng đèn treo, cờ mang màu và dấu của bang, bia khắc có ngọn lửa nhỏ. Chặn và báo cáo dùng được ngay trong phụ bản.
- 143 bài World với PG. `node scripts/verify/world-guild.mjs` qua 844×390 và 568×320, tạo, duyệt, báo cáo và chặn bằng hai khách đã gán trạng thái liên kết trong DB tạm. Chưa có nhân sự trực, kênh chữ tự do vẫn đóng. Cần kiểm tra thêm vòng đời phiếu, thu hồi vai trò thực tế và phân trang khi danh bạ vượt 100 bang. Bảng chung chỉ cho cụm nhỏ một chủ hiện tại, cần đo khóa trước khi mở rộng.

### E28–31 · Chợ bến

- Đồng hành → Chợ bến. Ví, sáu đơn thợ mỗi bảy ngày, vật liệu để riêng khi tự thu, trao tay trong 5 m, đổi đề nghị xóa xác nhận, chốt hai bước, tin mua ngay và đấu 24 giờ, giữ và hoàn cả khi offline, lịch sử và đối soát. Xem [vận hành](operations.md). Không trao XP, tinh thạch hay lô khóa. Người được mời trao tay chỉ bị giữ trong giao dịch sau khi nhận lời. Lời mời không trả lời không ghi vào Sổ ví.
- 149 bài gồm PG tạm, kiểm tra 3 ví dụ kinh tế, tranh mua và lệch một đồng. `node scripts/verify/world-market.mjs` qua hai phiên Chromium cảm ứng. Thử giao dịch và chạy đối soát sau đó ra 180 phát, 172 trong ví, 8 phí, 0 giữ, không lệch, không thiếu biên nhận. Chưa có luồng bù hai người duyệt, đo lạm phát hay vận hành với người thật. Chợ phân trang tại máy khách, trước khi mở rộng cần truy vấn từng trang và tách sổ chung. Ràng buộc 24h và 72h đã thử bằng dữ liệu tạm.

### E26–27 · Tranh đèn

- Đồng hành → Tranh đèn. Mời trực tiếp hoặc hai cờ tự nguyện tại bãi phía tây hồ. Máy chủ dựng sân riêng với sinh lực 300, báo đòn, đỡ, lướt, chặn đòn ngoài biên, trả nhân vật cũ. Có cửa sổ nối lại 30 giây. Tách người đứng xem, không cấp tu vi, đồ hay tiền. Hai bang hẹn từ bến, mỗi bên hai người đã ở bang 72 giờ, xác nhận lúc hẹn. Đếm điểm hai đèn mỗi 10 giây, hòa thì tranh đèn giữa. Kết quả và cờ chốt đúng một lần theo mã trận trong PG. Lịch giữ đèn quá hạn ghi một dòng vào sổ của cả hai bang: chưa nhận lời, không đủ người hoặc không có kết quả.
- 155 bài World với PG, gồm thử rời đúng nhịp đòn, tắt cờ tính năng, mất kết nối, chốt hai lần, hòa, thành viên mới. Hai màn cảm ứng 844×390 và 568×320 qua `node scripts/verify/world-versus.mjs`. Sửa lỗi trang hồ khi có tính năng thú và căn lại camera để thấy cả hai. Chưa thử trận chiến bang với bốn thiết bị thật, độ trễ mạng xa hoặc cơ chế khiếu nại có nhân viên trực. Worker mất giữa trận thì không cấp thưởng. Lịch tự dọn sau 14 phút. Từ 27/12, rời trận hoặc mất kết nối quá 30 giây sau khi trận bắt đầu là nhường trận, cả tỉ thí lẫn tranh đèn.

### V04 · Truyền dạy

- Đồng hành → Truyền dạy hoặc tại Hình nhân → Mượn kiếm. Thầy Giang có hai chỉ dẫn soạn sẵn mỗi thế. Ba bài và Tam thức dùng chính đỡ, lướt, phi kiếm và nhát ba trong sân tập riêng, bộ mượn +0. Máy chủ kiểm tra nhịp và lưu kỷ lục. Tông Sư truyền bài đã giải, Quy Chân có thể truyền bài ghép. Nhận lời, tự tập sau khi người dạy thoát, tùy chọn chia sẻ thời gian, thu hồi hoặc chặn hai chiều. Mỗi bên giữ tối đa một bài đến và một bài đi, không tự nhận, không tăng tu vi, ấn hay sức mạnh.
- 161 bài World cùng PostgreSQL, bao gồm giải bốn bài bằng thao tác chơi, thu hồi giữa buổi và khởi động lại. `node scripts/verify/world-teaching.mjs` đã qua trên Chromium cảm ứng 844 và 568, người dạy rời trước khi học trò giải. Cần thử nhịp thực trên mạng chậm và tập cùng người chơi mới.

### E22 và V05–06 · Bốn hồi chuông

- Nhật ký → Hồi tưởng. Hồi trúc dùng hai cách hạ tre, đỡ chuẩn và thử lại cùng bãi bằng bộ khác. Hồi nước có hai đường thật và bài bổ sung tại hình nhân sau một lần qua hồ. Hồi lửa kiểm tra tự giải hai cơ chế trong cùng lượt với cùng bộ. Hồi đá cần đỡ hoặc né Chủ chuông và thắp đèn ở bến. Sổ lưu lượt thắng nhanh nhất của Chủ chuông theo tháng UTC, chế độ và tổ, số đòn trúng, hai họ kiếm và bến. Đã nối lựa chọn thuyền/chuông vào biên nhận ải cuối. Không tính phần tự săn. Không đặt hạn nhận kỷ vật.
- Bốn cảnh 3D cá nhân, kỷ vật trên bục, đèn miếu và tua yên. Có thể góp bản sao trong Nhà đèn và vẫn giữ bản gốc khi rời bang. Lời truyền mở khi đã kết truyện, đặt kỷ vật, qua bốn hồi và Tam thức (NPC hoặc người dạy). Tắt `home` chỉ ẩn bài trí, tắt `echoes` giữ bốn hồi. Thiếu nét khắc 3D trên vỏ kiếm, biểu diễn lại bài của người dạy, trang trí riêng cho từng công trình lớn.
- 165 bài World cùng PG. `node scripts/verify/world-heritage.mjs` qua hai cảnh khác nhau trong 2 trình duyệt, ghi sổ và trưng bày. Có thử nhiều tháng bằng mốc giả lập, chưa có dữ liệu người thật sau nhiều tháng. Ảnh `artifacts/world-play/memories-*`.

### E31 · Đối soát và bù phí

- Bổ sung chứng từ từng khoản phí, yêu cầu đối chiếu từ Sổ ví, hai người hỗ trợ độc lập xác nhận, giới hạn bằng đúng phí gốc, ghi bút toán bù không sửa lịch sử và nút dừng `refund`. Báo cáo giỏ giá theo ba tuần trọn vẹn. Xem chi tiết trong [vận hành](operations.md).
- 167 bài World có PG, gồm thiết bị hỗ trợ hết hạn, thiếu quyền, duyệt phiếu chính mình, mất ACK, khởi động lại, giao dịch vòng và ngưỡng lạm phát. Hai trình duyệt gửi yêu cầu từ hóa đơn trong kiểm tra chợ. Chưa mở hỗ trợ thật, chưa thử duyệt bằng hai tài khoản OIDC thật, không cấp bù vật phẩm hoặc tùy ý sửa đồng.

### E02, E03, E08, E32–33 · Phục hồi, màn hình và theo dõi

- Có [hướng dẫn chạy và bảng điều kiện](expansion-recovery.md). Lệnh `pnpm world:realms` dùng riêng localhost:5189, 127.0.0.1:8093 và cơ sở dữ liệu trong Docker, cả phiên gốc lẫn phiên mới đã trả HTTP 200. Không tự dùng cấu hình cụm. Lệnh chạy thử trên máy này không có OIDC.
- Hai trình duyệt Chromium và WebKit qua bài xoay dọc/ngang, từ chối, thiếu API và giữ phiên. Đã sửa trường hợp hai bộ đếm của gợi ý xoay chạy cùng lúc vì tải WebGL chậm. Dùng API mô phỏng chế độ trình duyệt và ứng dụng trang chủ, WebKit có sẵn trên máy, cần thiết bị thật.
- 169 bài World có PostgreSQL (32 tệp), chạy riêng toàn dự án 1.404 qua và 12 bỏ qua không có DB. `pnpm typecheck`, `pnpm assets:check`, `pnpm build` và hai bản build World qua. `HK_LOAD_SECONDS=0 pnpm verify:world` và `HK_LOAD_SECONDS=0 pnpm verify:world:play` qua. Phục hồi 13 bảng ở container mới trên cùng máy qua, có thử phiên cũ rồi quay lại phiên mới. Chuyển vùng qua ba sự cố và tạm dừng DB qua. T12, T14, T16 đầy đủ và E34 chưa đạt. Không khởi động lại thử tải.

### Chốt nhịp cày, tay chơi và phần thưởng

- Nhật ký ghi thay đổi cảnh trong phiên, tư vấn cửa đang chờ và tu vi dư. Ca trình duyệt thử 12.315 tu vi, cửa Mượn lực, sang Nội Kình Sơ kỳ và giữ đủ 315 tu vi dư. Lệnh `pnpm verify:world:goals` so sáu cặp lượt 10/20/40 phút, một nhân vật mô phỏng ngoại tuyến. Kết quả nằm trong [bảng E08](expansion-recovery.md). Không đổi bảng thưởng theo một mẫu.
- Đã khảm Nét trúc lên vỏ kiếm tại socket của nhân vật. Thêm đá, sen, yên sơn son và cờ hạc ở bến. Mở Chợ bến → Sổ ví để cất và dùng lại miễn phí. Dữ liệu trước đó có mẫu nhưng thiếu thuộc tính `hidden` vẫn dùng được. Phần trang trí không tăng chỉ số. Ca chợ sau khi mua mẫu có 180 đồng phát, 142 trong ví, 38 chi phí, 0 chênh và 0 thiếu. Ảnh trên máy `artifacts/world-play/market-dock.jpg` và `realm-journal.jpg`.
- 170 bài World có PostgreSQL tạm qua. Gián đoạn trả thưởng Quỷ Môn qua cả hai thời điểm. Đối chiếu riêng quái thường xuất hiện trước cổng mà nhân vật hạ thêm trên đường về sau sự cố, mỗi người có đúng một biên nhận cổng sau khi khởi động lại hai lần.
- Cả 12 kịch bản của `pnpm verify:world:expansion` đã có lần qua riêng. Lần gộp gần nhất qua 11/12, tỉ thí đọc bản ghi trước khung hình trả về hồ. Đã sửa đợi cả hai trở lại với máu tối đa ban đầu. Chạy riêng qua, đã chạy lại chợ, kỷ vật, thú, võ cảnh và xoay màn hình sau các chỉnh sửa liên quan. Khi nhận nhánh, chạy lại trọn bộ nối tiếp trên bản mới nhất. Không dùng bài thử tải để xác nhận thao tác giao diện.
