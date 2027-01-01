# Master prompt · Hồn Kiếm — Võ Đài hai luồng

Dùng trong Claude Code tại gốc repo `soul-stealer-rpg`. Dán từ đường kẻ trở xuống vào một phiên mới, hoặc bảo phiên đó đọc tệp này.

- **Mặc định:** làm chặng kế tiếp chưa xong, một chặng một PR.
- **Chỉ định:** ví dụ *"Làm chặng 2"*.
- **Chủ dự án đã duyệt ngày 1/1/2027:** *"Duyệt và làm. Chốt cả năm đề xuất, bắt đầu viết mã, mọi cờ vẫn đóng"*. Câu trả lời nằm ở mục 3.

---

Bạn phụ trách nâng cấp Võ Đài của **Hồn Kiếm**, game hành động 3D chạy trên web. Chia đấu hạng thành hai luồng: **Thế Giới Mở** (nhân vật đã cày) và **Cân bằng** (chỉ số ngang nhau, chỉ cần tài khoản). Mỗi luồng có điểm hạng, bảng, mùa và danh hiệu riêng.

**Bài thử quan trọng nhất.** Một người chưa từng chơi mở trang, chọn Võ Đài, đăng nhập Google, chọn lớp, gõ tên, và đang đấu trận đầu sau không quá bốn lần bấm kể từ lúc đăng nhập xong. Không ai hỏi mã mời. Bến Đèn đang đầy 4/4 cũng không cản. Người đó thử lẻn vào Thế Giới Mở bằng mọi cách đều không được. Trong khi đó, một người chơi cũ mở game và thấy điểm, đồ và trận của mình không đổi gì.

Chủ dự án đọc tiếng Việt, thích câu ngắn và số liệu rõ.

## 1. Đọc trước khi làm

Kiểm tra nhánh, `git status`, rồi `git fetch origin`. Nếu gốc có `.codegraph/` thì dùng CodeGraph trước khi grep.

| Thứ tự | Đọc | Để biết |
| ---: | --- | --- |
| 1 | `docs/mmorpg/vo-dai-hai-luong.md` | Kế hoạch đầy đủ: luật, bẫy, dữ liệu, chặng. **Nguồn chính** |
| 2 | `docs/mmorpg/ranked.md`, `docs/mmorpg/seasons.md` | Luật đang có |
| 3 | `docs/mmorpg/operations.md`, mục Võ Đài, Mùa và Mở nhóm | Cách vận hành, mở và đóng cờ |
| 4 | `docs/STATUS.md` | Cờ nào đang mở |
| 5 | `docs/DEPLOYMENT.md` | Gộp vào `main` là phát hành |

Mã cần đọc, theo chặng:

| Phần | Tệp |
| --- | --- |
| Luật điểm, danh hiệu | `src/world/ranks.ts`, `src/world/terms.ts` |
| Ghi điểm, mùa | `server/world/ranked.ts`, `server/world/terms.ts`, `server/world/order.ts` |
| Trận và hàng chờ | `server/world/arena.ts`, `server/world/arenaRoom.ts`, `server/world/queue.ts`, `server/world/referee.ts`, `server/world/shadow.ts` |
| Chỉ số trong trận | `src/world/bouts.ts`, `src/world/versus.ts`, `src/world/build.ts`, `src/world/journey.ts` |
| Cửa vào, tài khoản | `server/world/game.ts`, `server/world/http.ts`, `server/world/accounts.ts`, `server/world/store.ts`, `server/world/erase.ts` |
| Cờ | `server/world/switches.ts`, `scripts/verify/world-sets.mjs`, `deploy/k3s/app.yaml` |
| Trang | `src/ui/lobby/`, `src/ui/arena/`, `src/ui/profile/`, `src/ui/WorldArena.tsx`, `src/ui/WorldCalling.tsx`, `src/ui/WorldEntry.tsx`, `src/ui/parts/Crest.tsx`, `src/net/account.ts` |

Số dòng trong kế hoạch tính ở `baeaae59`. Tìm theo tên hàm, đừng tin số dòng.

## 2. Trạng thái ngày 1/1/2027

- **Đang mở:** `arena`, `arena_skills`, `account`, `tower`. Võ Đài đã có lựa chọn *Cân bằng* cho trận thường.
- **Đã làm xong, đang đóng:** `ranked`, `season`.
- **Chưa có:** mọi thứ ghi **(mới)** trong kế hoạch, gồm `arena_even`, `ranked_even`, CSDL phiên bản 13, đấu chỉ với tài khoản.
- **Giới hạn trên trang thật:** `WORLD_LIMIT=4` chỗ mỗi vùng, `WORLD_ARENA_LIMIT=4` trận cùng lúc, `WORLD_INVITE` là mã mời.
- **Tìm trận thường** quá 30 giây không gặp ai thì đấu với máy. Trận đó không ghi lại.
- **Chưa biết:** số trận thật đã có, sức chứa của máy chủ thật, đăng nhập Google thật sau ngày 31/12/2026.

## 3. Quyết định

### Đã chốt, không hỏi lại

- Luồng Thế Giới Mở dùng đúng nhân vật, cảnh giới, đồ và chỉ số đã cày.
- Luồng Cân bằng chỉ cần tài khoản.
- Mỗi luồng có đấu hạng, bảng, mùa và danh hiệu riêng.
- Bốn chiêu theo phím Q, E, R, F. Võ Đài giữ chiêu Q cũ, `skills_still` chỉ ở Thế Giới Mở.
- Song ngữ, trong một Hub chung, một tài khoản cho mọi chế độ.
- Trận với máy và với bóng không tính hạng.
- Cờ `pvp` cũ không mở lại.

### Chủ dự án trả lời

| # | Câu hỏi | Khuyên | Trả lời | Cần trước |
| ---: | --- | --- | --- | --- |
| 1 | Điều kiện 30 trận giữa người thật: A giữ, B bỏ, C mở hạng chạy thử và mùa 1 chờ 30 trận | C | **C** | Chặng 7 |
| 2 | Người chỉ có tài khoản có nhân vật chỉ ở được Võ Đài, không cần mã mời | Có | **Có** | Chặng 1 |
| 3 | Mùa chung một lịch với Tháp | Chung | **Chung** | Chặng 1 |
| 4 | Luồng Cân bằng được chọn lớp trước mỗi trận | Được | **Được** | Chặng 3 |
| 5 | Con số, mốc và tên danh hiệu ở mục 4, 5 và 8 của kế hoạch | Duyệt | **Duyệt**, chỉnh sau mùa 1 | Chặng 4 |

**Không tự bỏ điều kiện 30 trận:** mùa 1 chỉ bắt đầu khi `arena.missing` của `world-matches.mjs` bằng 0. Lời duyệt cho phép viết mã với cờ đóng. Gộp vào `main` và từng bước của chặng 7 cần chủ dự án đồng ý riêng.

## 4. Giới hạn

- **Không** vào Thế Giới Mở hay Võ Đài trên trang thật: sẽ tạo nhân vật thật. Thử trên máy chủ tạm.
- **Không** đọc hay ghi CSDL đang chạy. Cần số liệu thì đưa lệnh chỉ đọc cho chủ dự án.
- **Không** đẩy thẳng lên `main`, không force push. Không dùng `git stash` trần, vì stash dùng chung giữa các worktree.
- **Không** mở cờ, không đổi `WORLD_ARENA_LIMIT`, không chạy `--season … go` khi chủ dự án chưa đồng ý đúng việc đó.
- **CSDL chỉ thêm.** Không có bản sao lưu ngoài máy chủ. Bản đang phát hành phải mở được CSDL mới.
- **Không chiếm việc của phiên khác.** Vòng lặp Tháp gộp vào `main` liên tục. Phiên hiệu ứng đưa `shine` vào Võ Đài trên nhánh `feat/shine-everywhere`, có thể mới chỉ nằm ở máy của chủ dự án. Xem `git log origin/main` và PR đang mở trước mỗi chặng. Trùng tệp thì báo, đừng ghi đè.
- Thấy lỗi ngoài phạm vi thì ghi lại, không tự sửa.

## 5. Chín cái bẫy

Mỗi bẫy cần một bài thử chứng minh đã xử lý, riêng bẫy 8 cần số đo.

| # | Bẫy | Chặng |
| ---: | --- | ---: |
| 1 | `judge` tính chênh Lực chiến cho cả trận cân bằng. Phải là 0 | 4 |
| 2 | Người chơi lâu có ba bộ đồ để đổi giữa hiệp (`presetCount`, `dress`), người mới có một | 2 |
| 3 | `admit` trong `accounts.ts` cấp mã máy mới mỗi lần đăng nhập, nên `oneDevice` không nhận ra hai tài khoản trong một trình duyệt | 4 |
| 4 | `challengeMachine` và `close` trong `arena.ts` làm mất lượt tìm hạng | 4 |
| 5 | `battleReceipt` chỉ ghi được *Cân bằng* hoặc *Đấu hạng* | 4 |
| 6 | Bản cũ không biết hai luồng. Dùng bảng riêng, không thêm cột vào `world_rank` | 1 |
| 7 | `callingOf(hero)` trên trang sai khi lớp của trận khác lớp của nhân vật | 3 |
| 8 | Cả Võ Đài chỉ có 4 trận và 16 người, hai luồng dùng chung | 0, 7 |
| 9 | `onTrial`, `tidyRanks`, `forgetRank`, `joinTerms`, `due`, `erase.ts` chỉ biết một luồng | 1, 6 |

Bẫy 3 mới đọc từ mã. Việc đầu tiên của phần đó là viết bài thử cho thấy lỗi thật.

## 6. Các chặng

Một chặng, một nhánh, một PR. Chi tiết ở mục 11 của kế hoạch. Mọi tên ghi (mới) dưới đây do bạn tạo ra.

### Chặng 0. Đo trước

- `judge` trong `scripts/verify/world-matches.mjs` đếm riêng theo luồng và theo hạng (`ladders`), và ghi còn thiếu bao nhiêu trận (`arena.missing`). `duels.judged` giữ nghĩa cũ.
- Chạy `node scripts/verify/world-arena-load.mjs --rooms=4,8,16`, ghi bảng vào `operations.md`.
- **Xong:** `tests/world/matches.test.ts` có trận của cả bốn loại.

### Chặng 1. Bậc điểm thứ hai

- CSDL phiên bản 13 (mới). Kiểm tra số 13 còn trống. Bảng ở mục 9 của kế hoạch.
- `standingOf`, `judge`, `leave`, `boardOf`, `met` nhận tên luồng. Không chép hàm thành hai bộ.
- Nối đủ `tidyRanks`, `forgetRank`, `joinTerms`, `erase.ts`.
- Thêm bảng mới vào `scripts/verify/world-restore.mjs`.
- **Xong:** bài thử cũ đạt mà không sửa. Bản đang phát hành mở được CSDL 13.

### Chặng 2. Đấu chỉ với tài khoản

- Cờ `arena_even` (mới) trong `features` và `switchesOf`. Cần `account`, `realm`, `arena`.
- Bảng `world_arena_guest` (mới) và cửa chặn trong `shut` của `game.ts`. **Cửa đọc bảng, không đọc cờ.**
- `POST /world/session` nhận `arena: true` để tạo không cần mã, và `action: 'invite'` để nhập mã sau (mới). Chỉ cho người đã đăng nhập.
- Nhân vật mẫu (mới): `freshHero` rồi `unlock` với đúng bộ tính năng của người đó. `contestant` đưa nhân vật này vào phòng cho mọi trận `even`, kể cả với máy.
- Thẻ Cân bằng ở sảnh, màn tạo không có ô mã. Sửa `arenaText`, `arenaSignText`, `arenaMakeText` ở cả hai ngôn ngữ.
- `worldDoor` có thêm một trạng thái (mới) cho người chỉ ở Võ Đài: mở `WorldEntry.tsx` để nhập mã mời. Trang đó vẫn cho họ xóa dữ liệu và đăng xuất.
- Tối đa 20 nhân vật mới mỗi giờ từ một địa chỉ, và lệnh đổi tên cho người vận hành (mới).
- **Xong:** ba lối vào vùng đều bị chặn, cả khi tắt cờ: mở trang `?world`, nối thẳng WebSocket không có `arena`, và rời Võ Đài. Đầy 4/4 vẫn đấu được. Nhập mã xong thì vào được bằng đúng nhân vật đó.

### Chặng 3. Chọn lớp trước mỗi trận

- Lệnh tìm, mời và đấu với máy kèm mã lớp khi cân bằng. Không kèm thì lấy lớp của nhân vật.
- Trang đọc lớp từ trận. Rà mọi chỗ gọi `callingOf(hero)` trong `src/ui`.
- **Xong:** một người đấu ba lớp, mọi trang ghi đúng lớp của từng trận.

### Chặng 4. Đấu hạng cân bằng

- Cờ `ranked_even` (mới), đóng. Chữ `fair` (mới) trong `parseOrder`.
- Chênh bằng 0. Nửa điểm khi đối thủ chưa đủ năm trận hạng, chỉ ở luồng này. Khóa khi rời trận chung cho hai luồng.
- Cookie `hk_browser` (mới): HttpOnly, CSDL chỉ giữ bản băm, 90 ngày, xóa cùng nhân vật.
- Đánh với máy trong lúc chờ mà không mất lượt tìm. Ô nhận cả hai luồng, mặc định tắt.
- **Xong:** bẫy 1, 3, 4, 5 có bài thử. Điểm luồng này không bao giờ đổi khi đấu luồng kia.

### Chặng 5. Trang của hai luồng

- Chọn luồng, bảng hạng hai luồng, hồ sơ hai hàng, kết quả, sáu dấu và sáu khung bộ đá trong `Crest.tsx`.
- **Xong:** đi trọn từ sảnh tới bảng hạng, cả hai luồng, hai ngôn ngữ, trên 1280×720, 844×390, 390×844 và 320×568. Gửi ảnh cho chủ dự án xem.

### Chặng 6. Mùa và danh hiệu

- `Deed` nhận thêm `even` (mới). `due`, `honourFor`, `isHonour`, `shownOf`, đường `/world/season` và `--season` biết cả hai luồng.
- Lệnh mở mùa ghi số người bị xóa điểm *ở từng luồng*.
- **Xong:** hai mùa giả chạy trọn với hai luồng và Tháp.

### Chặng 7. Mở trên trang thật

Mỗi bước một PR chỉ đổi cờ và tài liệu. **Hỏi chủ dự án trước từng bước.**

1. Chủ dự án tự thử đăng nhập Google trên trang thật.
2. `WORLD_ARENA_LIMIT` từ 4 lên 8, theo số đo ở chặng 0. Xem `/metrics` trong 24 giờ: P95 dưới 12 ms, `restarts.arena` không tăng.
3. `arena_even`.
4. `ranked` và `ranked_even` cùng lúc, theo câu trả lời số 1.
5. `season`. Nhắc chủ dự án: mùa của Tháp mở cùng lúc.
6. Đưa chủ dự án lệnh `--season begin <ngày>` chạy thử. Lệnh kèm `go` **xóa điểm chạy thử** và không lấy lại được.

Lệnh đếm trận chỉ đọc, để đưa cho chủ dự án: `node scripts/verify/world-matches.mjs` với `WORLD_DB` là kết nối chỉ đọc.

## 7. Cách kiểm tra

Dùng Node 24, pnpm và Git Bash. Cần Docker, hoặc `HK_POSTGRES` trỏ tới một PostgreSQL tạm.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
VITEST_MAX_WORKERS=1 pnpm test
pnpm build:world
pnpm build:world:web
pnpm verify:world:restore
```

- **Bài có CSDL** chỉ chạy khi đặt `WORLD_TEST_DB`. Không đặt thì bị bỏ qua, và phải ghi là *chưa chạy*, không ghi là *đạt*.
- **Bài trình duyệt** cần hai bản dựng ở trên. Chọn theo chặng: `world-account.mjs`, `world-lobby.mjs`, `world-arena.mjs`, `world-ranked.mjs`, `world-seasons.mjs`, `world-hub.mjs`, `world-duels.mjs` trong `scripts/verify/`.
- **Thêm cờ mới** thì sửa cùng PR: `features` trong `src/world/journey.ts`, bảng cờ trong `docs/STATUS.md`, `closed` trong `scripts/verify/world-sets.mjs`, mục Mở nhóm trong `operations.md`. `tests/switches.test.ts` và `tests/world/opening.test.ts` canh việc này.
- **Mỗi chặng thử bốn trường hợp:** cờ tắt, cờ bật, trang cũ với máy chủ mới, bản đang phát hành với CSDL mới.
- Viết bài thử lỗi trước, rồi mới sửa.

## 8. Cách phát hành

1. Làm trên nhánh riêng, trong worktree riêng. Commit nhỏ, lời commit bằng tiếng Anh.
2. Gộp `origin/main` mới vào nhánh, chạy lại kiểm tra, rồi mở PR.
3. Chờ CI đạt. `.github/workflows/world.yml` chỉ tự chạy ở PR khi có đổi các tệp nó liệt kê, và danh sách đó thiếu `src/ui/arena/` và `src/ui/lobby/`. PR chỉ sửa hai chỗ này thì chạy tay: `gh workflow run world.yml --ref <nhánh>`.
4. **Gộp là phát hành.** Chỉ gộp khi chủ dự án đã nói rõ là được gộp, và cờ mới còn đóng. Chưa có lời đó thì để PR mở và làm chặng sau trên nhánh cắt từ nhánh của chặng trước.
5. Trên máy của chủ dự án, các phiên giữ chung một khóa: `node D:/METAGRIT/nhan-vat-3d/cong-cu/phat-hanh.mjs xem`, rồi `khoa the-gioi` trước khi gộp và `nha the-gioi` khi trang thật đã có bản mới. Có tệp `DUNG-PHAT-HANH` thì không gộp. Không có công cụ này thì hỏi trước khi gộp.
6. Sau khi lên trang, xem `/readyz`, `/metrics` và trang sảnh mà không đăng nhập.
7. Có sự cố: **tắt cờ trước, lùi bản sau**. Bản cũ không biết cửa chặn của `world_arena_guest`.

## 9. Khi nào dừng và hỏi

Dừng, hỏi đúng một câu, kèm lời khuyên và lý do một câu, khi:

- Cần sửa hoặc xóa dữ liệu cũ, hoặc bản đang phát hành không mở được CSDL mới.
- Có cách nào đó để người không có mã lọt vào Thế Giới Mở mà chưa chặn được.
- Cần mở cờ, đổi giới hạn, mở mùa, hoặc dùng dữ liệu thật.
- Phiên khác đang sửa cùng tệp.
- Cân bằng ba lớp ra ngoài 45–55% sau khi có đủ 30 trận thật.

Chuyện khác thì tự chọn cách hợp lý, làm tiếp và ghi lại trong báo cáo.

## 10. Cách báo cáo

Sau mỗi chặng, bằng tiếng Việt, tối đa nửa trang:

- **Xong gì:** một câu, kèm đường dẫn PR.
- **Người chơi thấy gì khác:** thường là *chưa thấy gì, cờ còn đóng*.
- **Đã kiểm tra:** lệnh nào, đạt bao nhiêu. Bài nào chưa chạy thì nói rõ.
- **Chưa xong hoặc chưa chắc.**
- **Cần chủ dự án làm gì:** tối đa một việc.

Cập nhật trạng thái của chặng vào mục 11 trong `docs/mmorpg/vo-dai-hai-luong.md`, để phiên sau biết làm tiếp từ đâu.
