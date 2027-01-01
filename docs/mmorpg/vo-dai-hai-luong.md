# Võ Đài hai luồng

**Bản kế hoạch, ngày 1/1/2027. Chủ dự án đã duyệt cùng ngày: làm chặng 0 tới 6, mọi cờ còn đóng.** Đối chiếu với mã ở `baeaae59`, số dòng cũng tính ở đó. Chỗ nào ghi **(mới)** là đề xuất, chưa có trong game.

Người làm dùng [master prompt](../concepts/prompts/vo-dai-hai-luong.md). Trang này giữ luật và lý do. Năm quyết định đã chốt ở [mục 14](#14-quyết-định-của-chủ-dự-án). Việc đã làm tới đâu nằm ở [mục 11](#11-các-chặng).

## 1. Tóm tắt

Lời chủ dự án: *"đấu hạng chia ra thành 2 luồng sử dụng nhân vật ở thế giới mở và nhân vật cân bằng (Chỉ cần có tài khoản là chơi được). Mùa giải và danh hiệu cũng mở và chia ra cho 2 luồng luôn."*

| | Luồng Thế Giới Mở | Luồng Cân bằng |
| --- | --- | --- |
| Đấu bằng | Nhân vật đã cày: cảnh giới, đồ, chỉ số | Nhân vật mẫu, ai cũng 200 HP, không đồ |
| Cần có | Tài khoản, nhân vật Thế Giới Mở, 480 tu vi | Chỉ cần tài khoản |
| Mã mời | Cần, như hiện nay | Không cần |
| Điểm, bảng, danh hiệu | Riêng, danh hiệu nước | Riêng, danh hiệu đá |
| Mùa | Chung một lịch, tám tuần | Chung một lịch, tám tuần |

Ba điều nên biết trước:

1. **Phần lớn đã có.** Luật đấu hạng, mùa, danh hiệu và lựa chọn Cân bằng đã nằm trong mã. Phần thiếu lớn nhất là *chỉ có tài khoản cũng vào đấu được*.
2. **Làm trong bảy PR nhỏ rồi mới mở.** Mỗi PR phát hành được, có cờ và cách tắt.
3. **Điều kiện 30 trận giữa người thật vẫn còn nguyên.** Kế hoạch không tự bỏ. [Mục 13](#13-điều-kiện-30-trận) ghi ba cách và cách đã chọn.

## 2. Hiện trạng

### Dùng lại được

| Phần | Ở đâu | Ghi chú |
| --- | --- | --- |
| Luật điểm, danh hiệu, khóa khi rời trận | `src/world/ranks.ts` | Mọi con số ở một chỗ |
| Ghi điểm trong cùng giao dịch với trận | `judge` ở `server/world/ranked.ts:152` | Một trận tính đúng một lần |
| Bảng hạng chung và theo lớp | `boardOf` ở `server/world/ranked.ts:238` | 25 người một trang |
| Lịch mùa, danh hiệu cuối mùa | `server/world/terms.ts`, `src/world/terms.ts` | Chung với Tháp |
| Lệnh mở mùa | `server/world/order.ts` | Chạy thử trước, thêm `go` mới ghi |
| Ghép trận | `server/world/queue.ts` | `suits` (dòng 98) chỉ ghép hai người cùng `even` và cùng `ranked`, nên hai luồng tự tách nhau |
| Trận cân bằng | `numbersOf` ở `src/world/bouts.ts:89` | 200 HP, bỏ đồ, cảnh giới và nét khắc. Đang mở, chưa tính hạng |
| Ba hiệp, máy đấu, bóng | `server/world/arena.ts`, `server/world/arenaRoom.ts`, `server/world/shadow.ts` | Phòng đấu đã nhận được cả `even` lẫn `ranked` cùng lúc |
| Vào thẳng Võ Đài, không qua vùng nào | `join` ở `server/world/game.ts:590` | Không tốn chỗ của Thế Giới Mở |
| Tài khoản chưa có nhân vật | `signUp`, `enlist` ở `server/world/accounts.ts` | Đã chơi được Tháp như vậy |
| Trang đấu hạng, bảng, danh hiệu | `src/ui/arena/Ranked.tsx`, `src/ui/arena/Board.tsx`, `src/ui/parts/Crest.tsx` | Song ngữ, đã thử 844×390 |

### Còn thiếu

| Thiếu | Hiện nay |
| --- | --- |
| Vào đấu chỉ với tài khoản | `arenaDoor` ở `src/ui/lobby/doors.ts:34` đòi nhân vật Thế Giới Mở. Tạo nhân vật đòi mã mời (`server/world/http.ts:354` và `:496`) |
| Trận cân bằng có tính hạng | `parseOrder` ở `server/world/referee.ts` chỉ nhận một trong hai chữ `even` hoặc `ranked` |
| Hai bậc điểm | `world_rank`, `Standing`, `/world/ranks` và trang bảng hạng chỉ biết một bậc |
| Danh hiệu riêng | `Deed` ở `src/world/terms.ts:20` chỉ có `tower` và `arena`. CSDL cũng chặn giá trị khác |
| Đổi lớp mà không vào Thế Giới Mở | Chỉ đổi được tại bia đá ở bến (`src/ui/WorldChange.tsx`) |
| Đếm trận theo luồng | `scripts/verify/world-matches.mjs` gộp mọi trận đơn làm một. Chặng 0 đã sửa |

### Chín cái bẫy trong mã

Người làm phải xử lý từng cái. Đây là lý do không thể chỉ bật thêm một cờ.

1. **Chênh Lực chiến vẫn bị tính.** `judge` lấy Lực chiến thật qua `mightIn`. Trận cân bằng có hạng phải đặt mức chênh bằng 0, nếu không người có đồ tốt bị trừ oan.
2. **Người chơi lâu có ba bộ, người mới có một.** `presetCount` ở `src/world/build.ts:293` cho thêm bộ ở 1.200 và 6.000 tu vi. Đổi bộ giữa hai hiệp làm trận cân bằng hết cân bằng.
3. **Nhận ra một người có hai tài khoản yếu hơn tài liệu viết.** `oneDevice` ở `server/world/ranked.ts:116` so mã máy, nhưng `admit` ở `server/world/accounts.ts:252` cấp mã mới ở *mỗi lần đăng nhập*. Hai tài khoản Google đăng nhập lần lượt trong một trình duyệt thì không bị nhận ra. Chỉ trường hợp khách chuyển sang tài khoản mới bị. Điều này đọc từ mã, chưa chạy thử.
4. **Đánh với máy làm mất lượt tìm hạng.** `challengeMachine` ở `server/world/arena.ts:467` tìm lại từ đầu mà không kèm `ranked`. `close` cũng dừng tìm sau trận với máy.
5. **Biên nhận chỉ ghi được một tên.** `battleReceipt` ở `src/world/versus.ts:255` xét `even` trước, nên trận cân bằng có hạng chỉ hiện là "Cân bằng".
6. **Bản cũ không hiểu bậc điểm thứ hai.** Thêm cột hoặc thêm giá trị vào `world_rank` thì khi lùi bản, bản cũ trộn hai luồng. Phải dùng bảng riêng.
7. **Trang đoán lớp từ nhân vật.** `callingOf(hero)` ở `src/ui/arena/Ranked.tsx:46` và `src/ui/WorldRivals.tsx:127` sai khi luồng Cân bằng cho chọn lớp khác.
8. **Sức chứa chung.** Cả Võ Đài có 4 trận và 16 người (`WORLD_ARENA_LIMIT=4`, `crowd` ở `server/world/game.ts:144`). Bóng và máy được chiếm một nửa.
9. **Các hàm dọn dẹp chỉ biết một luồng.** `tidyRanks`, `forgetRank`, `joinTerms`, `onTrial`, câu lệnh `due` trong `server/world/terms.ts` và `server/world/erase.ts`. Sót một chỗ thì còn dữ liệu của người đã xin xóa, hoặc mất danh hiệu.

## 3. Đường đi của người chơi

### Luồng Cân bằng, người mới chỉ có tài khoản (mới)

1. **Sảnh → Võ Đài.** Hai thẻ cạnh nhau: *Cân bằng* và *Thế Giới Mở*. Ai chưa có nhân vật thì Cân bằng được chọn sẵn.
2. **Đăng nhập Google.** Xong thì về đúng thẻ Võ Đài, không về đầu trang.
3. **Một màn duy nhất:** chọn lớp, dáng và tên. Không có ô mã mời. Dùng lại `Choosing` ở `src/ui/WorldCalling.tsx`.
4. **Vào thẳng Võ Đài.** Nút chính là *Tìm trận*, nút phụ là *Tập với máy*.
5. **Trận đầu.** Gặp người thật, hoặc gặp máy sau 30 giây.

Đích cần đo: từ lúc đăng nhập xong tới lúc vào trận không quá **bốn lần bấm**, cộng với gõ tên.

Ai đã có nhân vật và tài khoản thì bỏ qua bước 2 và 3.

### Luồng Thế Giới Mở

Giữ như hiện nay: có mã mời, có nhân vật, đã liên kết tài khoản. Đủ 480 tu vi thì nút *Đấu hạng* sáng lên. Chưa đủ thì trang ghi còn thiếu bao nhiêu và mời sang luồng Cân bằng trong lúc đó.

### Mã mời và bốn chỗ của Thế Giới Mở

Cách đề xuất **(mới)**: người mới được tạo một nhân vật bình thường, nhưng **chỉ ở được trong Võ Đài**.

- Bảng `world_arena_guest` **(mới)** ghi ai được tạo mà không có mã mời. Không có dòng trong bảng nghĩa là được vào như trước, nên người chơi cũ không phải chuyển đổi gì.
- Cửa vào vùng nằm ở một chỗ: `shut` ở `server/world/game.ts:767`. Ai có tên trong bảng thì bị từ chối mọi vùng, kèm lời *"Nhập mã mời để vào Thế Giới Mở"*. `join` và `exit` đều đi qua `shut`.
- **Cửa này không phụ thuộc cờ.** Tắt `arena_even` thì người đó vẫn không vào được Thế Giới Mở.
- Nhập mã mời sau này thì dòng bị xóa. Cùng nhân vật đó, cùng tên và danh hiệu, bước vào Thế Giới Mở.
- Họ không chiếm chỗ nào trong bốn chỗ của mỗi vùng. Ngược lại, bến đầy cũng không chặn họ.
- Khách không có tài khoản vẫn cần mã mời như cũ.
- Tro kiếm được trong Võ Đài và Tháp nằm trên nhân vật đó, dùng được khi vào Thế Giới Mở.
- Trang xóa dữ liệu nằm trong lối vào Thế Giới Mở (`src/ui/WorldEntry.tsx`). Người chỉ ở Võ Đài vẫn phải mở được trang này, và ô nhập mã mời cũng đặt ở đó.

Cách khác là xếp hạng theo tài khoản, không có nhân vật nào. **Không khuyên:** chỗ ngồi trong trận, kết quả, bảng hạng và nút xóa dữ liệu đều gắn với mã nhân vật, nên phải viết lại nhiều mà người chơi không thấy khác.

## 4. Luật từng luồng

| | Thế Giới Mở | Cân bằng |
| --- | --- | --- |
| Chỉ số | HP, lực, tốc của nhân vật | Nhân vật mẫu 0 tu vi, 200 HP |
| Trang bị, cảnh giới, nét khắc | Có | Không |
| Thú, phước, đồ dùng một lần | Không | Không |
| Bốn chiêu Q, E, R, F | Có, giữ chiêu Q cũ của Võ Đài | Như bên |
| Lớp | Lớp của nhân vật | **Chọn lại trước mỗi lần tìm (mới)** |
| Vũ khí | Như đang mang | Đồ mẫu, chọn kiểu đánh trước trận |
| Đổi bộ giữa hai hiệp | Có, tối đa ba bộ | **Không, ai cũng một bộ (mới)** |
| Số ván | Thắng hai trong ba hiệp, 90 giây, nghỉ 8 giây | Như bên |
| Điều kiện đấu hạng | 480 tu vi | **Không có ngưỡng (mới)** |
| Điểm đầu, sàn | 1.000 và 100 | Như bên |
| Một trận đổi tối đa | 32 điểm, năm trận đầu gấp đôi | Như bên |
| Chênh Lực chiến | Người mạnh thắng được ít, thua mất nhiều | Luôn là 0 |
| Tro | Thắng 20, hòa 15, thua 10 | Như bên, **chung mức 210 tro mỗi ngày** |
| Lớp mạnh yếu | Bảng đo ở [classes.md](classes.md) | Như bên |

**Nhân vật mẫu (mới).** Máy chủ tự dựng bằng `freshHero` (`src/world/build.ts:82`) và `unlock` (`src/world/journey.ts:103`), lấy tên và dáng của người chơi. Trận cân bằng không đọc đồ thật nữa. Một cách làm sửa được bẫy 1 và 2, và áp dụng cho cả trận cân bằng không tính hạng.

**Cân bằng ba lớp** mới chỉ đo bằng người chơi giả lập: cả chín ô nằm trong 46–54% với Q mới, 47–53% với Q cũ. Chưa có số nào từ người thật.

## 5. Chống gian lận

Luồng Cân bằng không có ngưỡng tu vi, nên tạo tài khoản phụ dễ hơn nhiều. Phần này phải xong trước khi mở đấu hạng.

| Trò gian | Cách chặn | Tình trạng |
| --- | --- | --- |
| Bỏ trận | Thua, mất điểm. Chờ 2, 10 rồi 60 phút | Đã có. **Mới:** khóa chung cho cả hai luồng |
| Xem đối thủ rồi chạy khi đếm ngược | Không đổi điểm nhưng vẫn bị khóa | Đã có |
| Đứng yên cho thua | Bị tính là rời trận | Đã có |
| Dàn xếp với bạn | Cùng một cặp chỉ tính 3 trận trong 24 giờ, mỗi luồng | Đã có, tách theo luồng là **mới** |
| Cùng nhóm rồi tìm trận | Không bao giờ được ghép | Đã có |
| Hai tài khoản, một trình duyệt | Cookie riêng của trình duyệt, sống lâu. Trận đó không tính điểm | **Mới**, sửa bẫy 3 |
| Nhiều tài khoản mới làm bia | Thắng người chưa đủ năm trận hạng chỉ được nửa điểm | **Mới**, chỉ ở luồng Cân bằng |
| Hai người ở hai máy gặp nhau quá thường | `world-matches.mjs` liệt kê cặp, người vận hành xem | Đã có, tách theo luồng là **mới** |
| Tạo hàng loạt nhân vật không mã mời | Mỗi tài khoản Google một nhân vật. Tối đa 20 nhân vật mới mỗi giờ từ một địa chỉ, vì nhiều điện thoại dùng chung một địa chỉ mạng | Vế đầu đã có, vế sau **mới** |

**Nửa điểm hoạt động ra sao.** Cả trận chỉ nặng một nửa, nên *thua* người chưa đủ năm trận cũng chỉ mất một nửa. Hai người cùng điểm hạng, người thắng được:

| Mình đã đấu | Đối thủ đã đấu | Thắng |
| --- | --- | ---: |
| Dưới 5 trận | Dưới 5 trận | +16 |
| Dưới 5 trận | Từ 5 trận | +32 |
| Từ 5 trận | Dưới 5 trận | +8 |
| Từ 5 trận | Từ 5 trận | +16 |

**Còn hở:** một người có nhiều tài khoản trên nhiều máy. Game chỉ làm chậm lại và ghi dấu, không chặn hết.

**Cookie trình duyệt** tên `hk_browser` **(mới)** là một mã ngẫu nhiên. CSDL chỉ giữ bản băm, tối đa 90 ngày, và xóa cùng nhân vật. Anh em dùng chung một máy đấu với nhau thì trận không tính điểm, đúng như luật đang viết trong [ranked.md](ranked.md).

**Tên xấu trên bảng.** Bỏ mã mời thì ai cũng đặt được tên. Bảng xếp hạng Tháp đã có lệnh đổi tên, Thế Giới Mở thì chưa. Cần một lệnh đổi tên cho người vận hành **(mới)** trước khi mở luồng này.

## 6. Ghép trận khi ít người

Bốn hàng chờ (hai luồng, mỗi luồng có và không tính hạng) là quá nhiều khi chỉ có vài người. Cách xử lý, theo thứ tự:

1. **Cho thấy chỗ đang có người (mới).** Mỗi thẻ ghi số người đang tìm: *"Cân bằng · 3 người đang tìm"*.
2. **Đánh với máy trong lúc chờ trận hạng (mới).** Gặp người thật thì bỏ trận với máy, vào trận hạng ngay. Lượt tìm không mất. Sửa bẫy 4.
3. **Nhận cả hai luồng (mới).** Người đủ điều kiện đánh dấu một ô, mặc định tắt. Hai hàng chờ thành một với họ. Trận theo luật của luồng mà người chờ lâu hơn đã chọn đầu tiên.
4. **Không giới hạn khoảng cách điểm trong mùa đầu.** Hàng chờ vẫn chọn người gần điểm nhất trước. Điểm Elo tự bù: thắng người thấp hơn nhiều thì được rất ít.
5. **Giờ hẹn.** Một khung giờ tối cố định, chủ dự án tự báo trong nhóm chơi. Không cần mã.

**Giữ nguyên:** trận với máy và với bóng không ghi vào CSDL, không tính hạng, không tính vào 30 trận. Trận hạng không bao giờ tự đổi thành trận với máy.

## 7. Mùa

- **Chung một lịch cho cả hai luồng và Tháp.** Bảng `world_rank_term` đã giữ lịch này. Một ngày bắt đầu, một ngày kết thúc, dễ nhớ.
- **Dài tám tuần** (`termDays = 56`). Bắt đầu thứ hai, 0 giờ UTC, tức 7 giờ sáng Việt Nam.
- **Đầu mùa:** ai cũng về 1.000 điểm ở cả hai luồng.
- **Cuối mùa:** bảng đóng và giữ lại. Ai có từ năm trận hạng trong mùa thì nhận danh hiệu cao nhất đã đạt, khi ghé lại.
- **Giữa hai mùa:** không tìm được trận hạng, đấu thường vẫn được.
- **Trước mùa đầu:** điểm ghi vào phần chạy thử. Mùa 1 bắt đầu thì phần này bị xóa, không lấy lại được.

**Hệ quả cần biết:** mở cờ `season` là mở luôn mùa và danh hiệu của Tháp, vì chung một lịch. Muốn tách thì phải làm lịch thứ hai. Không khuyên.

## 8. Danh hiệu

Luồng Thế Giới Mở giữ sáu tên về nước đã có. Luồng Cân bằng thêm sáu tên về đá **(mới)**, cùng mốc điểm:

| Điểm | Thế Giới Mở | Cân bằng (mới) | Tiếng Anh (mới) |
| ---: | --- | --- | --- |
| 0 | Hạt Mưa | Hòn Sỏi | Pebble |
| 1.000 | Khe Suối | Bậc Đá | Stone Step |
| 1.100 | Dòng Sông | Tảng Đá | Boulder |
| 1.200 | Ngọn Thác | Vách Đá | Cliff |
| 1.350 | Biển Cả | Dãy Núi | Mountain Range |
| 1.500 | Mây Trời | Đỉnh Tuyết | Snow Peak |

- **Điều kiện:** đủ năm trận hạng ở luồng đó trong mùa. Chỉ là tên và khung ảnh, không làm mạnh thêm, không bán.
- **Có ở cả hai luồng:** Hồ sơ hiện cả hai. Cạnh tên chỉ một cái, người chơi tự chọn. Chưa chọn thì lấy bậc cao hơn, bằng nhau thì lấy của luồng Thế Giới Mở.
- **Trong Võ Đài:** luôn hiện danh hiệu của luồng đang đấu, để không ai hiểu nhầm sức của đối thủ.
- **Sau mùa:** ghi kèm số mùa, ví dụ *"Vách Đá · Mùa 1"*.
- **Chưa làm danh hiệu hạng nhất** ở mùa đầu. Ít người thì hạng nhất chưa nói lên gì.

## 9. Dữ liệu và giao thức

### CSDL phiên bản 13 (mới)

Đang dùng: 9 đấu hạng, 7 Tháp, 10 bảng xếp hạng, 11 việc trong ngày, 12 mùa. Số trống kế tiếp là 13. Người làm kiểm tra lại, vì phiên khác có thể đã lấy.

| Thay đổi | Để làm gì |
| --- | --- |
| `world_arena_guest(fighter, at)` | Ai được tạo không cần mã mời |
| `world_rank_even` | Cùng cột với `world_rank`, cho luồng Cân bằng |
| `world_rank_even_match` | Cùng cột với `world_rank_match` |
| `world_browser(fighter, browser, at)` | Trình duyệt nào từng đăng nhập nhân vật nào |
| `world_term_honour.mode` nhận thêm `even` | Danh hiệu cuối mùa của luồng Cân bằng |

- **Chỉ thêm, không sửa và không xóa dữ liệu cũ.** Thế Giới Mở không có bản sao lưu ngoài máy chủ.
- **Vì sao bảng riêng:** bản cũ ghi và đọc `world_rank` mà không biết có hai luồng. Thêm cột vào đó thì khi lùi bản, điểm hai luồng lẫn vào nhau và không tách lại được.
- **Các hàm trong `ranked.ts` nhận thêm tên luồng**, không chép thành hai bộ.
- **Phải nối đủ các chỗ dọn dẹp:** `tidyRanks`, `forgetRank`, `joinTerms`, `onTrial` ở `server/world/order.ts:53`, và `server/world/erase.ts`.

### Giao thức

| Chỗ | Hiện nay | Thêm (mới) |
| --- | --- | --- |
| Lệnh tìm trận | `vs:open:<kiểu>:even` hoặc `:ranked` | `vs:open:<kiểu>:fair` là cân bằng có hạng. Thêm `:both` sau `fair` hoặc `ranked` để nhận cả hai luồng. Trận cân bằng kèm thêm mã lớp: `vs:open:slash:even:seal`. Mời, nhận lời, đấu máy và mời bạn từ xa cũng vậy. Không ghi lớp thì theo nhân vật |
| Danh sách trận | `summary`, `opponent` | `callings`: lớp của mình rồi tới lớp đối thủ, chỉ ở trận cân bằng |
| Trạng thái Võ Đài | `standing`, `others` | `fair`: thứ hạng ở luồng Cân bằng. `waiting`: số người đang tìm từng loại trận |
| `GET /world/session` | `arena`, `ranked`, `season`, `invite` | `even`: luồng Cân bằng có mở không. `arenaOnly`: chỉ được ở Võ Đài. `fair`: thứ hạng ở luồng này, cùng dạng với `ranked` |
| `POST /world/session` | `name`, `invite`, `calling`, `body` | `arena: true` để tạo không cần mã. `action: 'invite'` để nhập mã sau |
| `GET /world/ranks` | `board`, `page`, `term` | `of=even`. Không ghi thì là luồng Thế Giới Mở |
| `GET /world/waiting` | | Số người đang tìm trận ở mỗi luồng, cho sảnh. Ai nhận cả hai luồng thì tính ở cả hai. Không cần đăng nhập. `arena_even` tắt thì trả 404 |
| `POST /world/season` | `tower-1`, `arena-1` | `even-1` |

Trang cũ gặp máy chủ mới vẫn chạy, vì chỉ thêm chữ và trường. Trang mới gặp máy chủ cũ thì không thấy trường `even`, nên không hiện thẻ Cân bằng có hạng.

### Lùi lại

| Cách | Mất gì |
| --- | --- |
| Bỏ cờ, khởi động lại | Không mất gì. Điểm và danh hiệu ở lại |
| Lùi về bản trước | Bản cũ mở được CSDL 13. Điểm luồng Cân bằng nằm yên |
| **Chỗ hở khi lùi bản** | Bản cũ không biết `world_arena_guest`, nên người chưa có mã mời vào được Thế Giới Mở trong lúc đó. Giới hạn bốn chỗ mỗi vùng vẫn giữ |

Vì chỗ hở đó, khi có sự cố thì **tắt cờ trước, lùi bản sau**.

## 10. Giao diện

Mọi thứ nằm trong Hub đang có. Không thêm trang riêng ngoài Hub.

| Màn hình | Thay đổi (mới) | Tệp chính |
| --- | --- | --- |
| Sảnh, mục Võ Đài | Hai thẻ luồng: điều kiện, danh hiệu, số người đang tìm, một nút chính | `src/ui/lobby/Details.tsx`, `src/ui/lobby/doors.ts` |
| Tạo nhân vật Võ Đài | Lớp, dáng, tên trên một màn, không có ô mã | `src/ui/WorldCalling.tsx`, `src/ui/WorldEntry.tsx` |
| Tìm trận | Chọn luồng trước, rồi *Đấu thường* hoặc *Đấu hạng*. Luồng Cân bằng có hàng chọn lớp | `src/ui/WorldArena.tsx`, `src/ui/arena/Ranked.tsx` |
| Trước và trong trận | Ghi rõ *Cân bằng · Đấu hạng*. Không hiện bảng Lực chiến | `src/ui/arena/Plate.tsx`, `src/ui/WorldArena.tsx` |
| Kết quả | Điểm của đúng luồng, lý do nếu không tính | `src/ui/arena/Result.tsx` |
| Bảng hạng | Hai nút luồng phía trên bảng lớp | `src/ui/arena/Board.tsx` |
| Hồ sơ | Hai hàng hạng, hai danh hiệu, chọn cái nào đứng cạnh tên | `src/ui/profile/Ladders.tsx`, `src/ui/profile/Season.tsx` |
| Dấu và khung danh hiệu đá | Sáu dấu, sáu khung, cùng nét với bộ nước | `src/ui/parts/Crest.tsx` |

- **Song ngữ:** chữ mới nằm trong `src/i18n/vi` và `src/i18n/en`. Tên luồng tiếng Anh là *Open World* và *Balanced*.
- **Sửa câu cũ:** `arenaText`, `arenaSignText` và `arenaMakeText` trong `src/i18n/vi/lobby.ts` đang nói Võ Đài phải có nhân vật Thế Giới Mở. Câu đó sẽ sai.
- **Máy tính:** hai thẻ cạnh nhau. **Điện thoại ngang 844×390:** hai thẻ vẫn cạnh nhau, chữ phụ thu lại, nút chính luôn trong tầm ngón cái. **Dọc 390×844 và nhỏ nhất 320×568:** thẻ xếp chồng, không cuộn ngang.

## 11. Các chặng

Mỗi chặng là một PR, phát hành được ngay cả khi chưa mở cờ. Hai cờ mới của máy chủ **(mới)**:

- `arena_even`: vào Võ Đài chỉ với tài khoản, và trận cân bằng dùng nhân vật mẫu. Cần `account`, `realm`, `arena`.
- `ranked_even`: đấu hạng ở luồng Cân bằng. Cần thêm `arena_even`.

`ranked` và `season` giữ tên và nghĩa cũ.

### Chặng 0. Đo trước

- **Làm:** `world-matches.mjs` đếm riêng từng luồng, có và không tính hạng. Đo lại sức chứa với 4, 8 và 16 trận.
- **Xong khi:** lệnh in số trận của từng luồng và tổng. Có bảng đo mới trong [operations.md](operations.md).
- **Kiểm tra:** `tests/world/matches.test.ts`, `node scripts/verify/world-arena-load.mjs --rooms=4,8,16`.
- **Rủi ro:** thấp, không đụng game. **Tắt:** không cần.
- **Trạng thái, 1/1/2027:** lệnh đếm xong. Sức chứa đo được một lượt lúc máy kín CPU, xem [operations.md](operations.md#võ-đài). Còn thiếu một lượt lúc máy rảnh.

### Chặng 1. Bảng và bậc điểm thứ hai

- **Làm:** CSDL phiên bản 13. Các hàm của `ranked.ts` và `terms.ts` nhận tên luồng. Người chơi không thấy gì.
- **Xong khi:** mọi bài thử cũ vẫn đạt mà không sửa. Bản đang phát hành mở được CSDL 13. Xóa nhân vật thì bảng mới cũng sạch.
- **Kiểm tra:** `tests/world/ranked.test.ts`, `tests/world/seasons.test.ts`, `tests/world/erase.test.ts` với `WORLD_TEST_DB`. `pnpm verify:world:restore`.
- **Rủi ro:** cao nhất về dữ liệu. **Tắt:** lùi bản, bảng mới nằm yên.
- **Trạng thái, 1/1/2027:** xong. Ba bài thử cũ có danh sách số phiên bản viết tay, nên phải thêm số 13 vào đó, ngoài ra không sửa gì. Khóa chung khi rời trận (mục 5) làm luôn ở đây, vì cùng một câu hỏi.

### Chặng 2. Vào Võ Đài chỉ với tài khoản

- **Cờ:** `arena_even`.
- **Làm:** tạo nhân vật không cần mã, cửa chặn ở `shut`, nhập mã sau, nhân vật mẫu cho mọi trận cân bằng, một bộ đồ, thẻ Cân bằng ở sảnh, mức tạo mới theo địa chỉ, lệnh đổi tên cho người vận hành. Lớp lấy theo nhân vật.
- **Xong khi:** tài khoản mới đấu được mà không có mã. Người đó thử vào vùng bằng trang, bằng kết nối trực tiếp và bằng lệnh rời Võ Đài thì đều bị từ chối, *cả khi cờ tắt*. Bến đầy 4/4 vẫn vào đấu được.
- **Kiểm tra:** bài thử mới cho cửa chặn, `tests/world/account.test.ts`, `tests/world/arenaRooms.test.ts`, `tests/world/arenaNumbers.test.ts`, `scripts/verify/world-account.mjs`, `scripts/verify/world-lobby.mjs`.
- **Rủi ro:** người không có mã lọt vào Thế Giới Mở. **Tắt:** bỏ `arena_even`. Nhân vật đã tạo vẫn đấu thường được.
- **Trạng thái, 1/1/2027:** xong, cờ đóng. Đi trọn đường trên Chromium bằng hai ngôn ngữ: `scripts/verify/world-even.mjs`. Sảnh mới có một lối vào Võ Đài, hai thẻ cạnh nhau làm ở chặng 5.

### Chặng 3. Chọn lớp trước mỗi trận

- **Cờ:** chung `arena_even`.
- **Làm:** lệnh tìm trận kèm mã lớp. Trang dùng lớp *của trận*, không dùng `callingOf(hero)`.
- **Xong khi:** một người đấu ba trận bằng ba lớp. Cảnh trước trận, trong trận, kết quả và danh sách trận đều ghi đúng lớp.
- **Kiểm tra:** `tests/world/arenaPage.test.ts`, `tests/world/arenaBalance.test.ts`, `scripts/verify/world-arena.mjs`, `scripts/verify/world-duels.mjs`.
- **Rủi ro:** sót một chỗ ghi sai lớp. **Tắt:** ẩn hàng chọn, lớp về theo nhân vật.
- **Trạng thái, 1/1/2027:** xong, cờ đóng. Ba trận bằng ba lớp có trong `tests/world/arenaClass.test.ts` và `scripts/verify/world-even.mjs`. Đấu với bóng vẫn theo sức và lớp của mình.

### Chặng 4. Luật đấu hạng cân bằng

- **Cờ:** `ranked_even`, vẫn đóng.
- **Làm:** lệnh `fair`, mức chênh bằng 0, nửa điểm với người mới, khóa chung khi rời trận, cookie trình duyệt, biên nhận ghi đúng tên, đánh với máy mà không mất lượt tìm hạng, ô nhận cả hai luồng.
- **Xong khi:** hai luồng không bao giờ đổi điểm của nhau. Hai tài khoản trong một trình duyệt thật không tính điểm.
- **Kiểm tra:** `tests/world/ranks.test.ts`, `tests/world/ranked.test.ts`, `tests/world/rankedQueue.test.ts`, `tests/world/queue.test.ts`.
- **Rủi ro:** điểm sai thì phải xóa cả bảng. **Tắt:** bỏ `ranked_even`.
- **Trạng thái, 1/1/2027:** luật xong, cờ đóng. Trang của luồng này làm ở chặng 5. Lỗ hổng hai tài khoản trong một trình duyệt là thật: trước khi vá, người thua mất 32 điểm ở cả hai luồng. Bài thử nằm ở `tests/world/oneBrowser.test.ts`.

### Chặng 5. Trang của hai luồng

- **Cờ:** `ranked_even`, vẫn đóng.
- **Làm:** chọn luồng, bảng hạng, hồ sơ, kết quả, danh hiệu đá, hai ngôn ngữ, mọi cỡ màn hình.
- **Xong khi:** đi trọn đường từ sảnh tới bảng hạng ở cả hai luồng, bằng hai ngôn ngữ, trên 1280×720 và 844×390.
- **Kiểm tra:** `tests/world/rankedPage.test.ts`, `scripts/verify/world-streams.mjs`, `scripts/verify/world-ranked.mjs`, `scripts/verify/world-hub.mjs`.
- **Rủi ro:** hai luồng làm rối người mới. **Tắt:** bỏ `ranked_even`.
- **Trạng thái, 1/1/2027:** xong, cờ đóng. `scripts/verify/world-streams.mjs` đi trọn đường ở cả hai luồng, bằng hai ngôn ngữ. Cạnh tên hiện danh hiệu cao hơn trong hai luồng, bằng nhau thì lấy của Thế Giới Mở. Trong trận thì hiện danh hiệu của luồng đó. Tự chọn danh hiệu cạnh tên làm ở chặng 6. Tiếng Anh gọi luồng này là *Balanced*, nên chữ *Equal* ở phần chọn sức cũng đổi theo.

### Chặng 6. Mùa và danh hiệu của hai luồng

- **Cờ:** `season`, vẫn đóng.
- **Làm:** danh hiệu `even` cuối mùa, chọn danh hiệu cạnh tên, xem mùa trước ở từng luồng, lệnh mở mùa nói rõ sẽ xóa bao nhiêu người *ở mỗi luồng*.
- **Xong khi:** hai mùa giả chạy trọn với cả hai luồng và Tháp. Hỏi mười lần vẫn chỉ nhận một danh hiệu.
- **Kiểm tra:** `tests/world/seasons.test.ts`, `tests/seasonsPage.test.ts`, `scripts/verify/world-seasons.mjs`.
- **Rủi ro:** trao nhầm danh hiệu. **Tắt:** bỏ `season`.
- **Trạng thái, 1/1/2027:** xong, cờ đóng, chưa mùa nào bắt đầu. Mỗi mùa để lại tối đa ba danh hiệu, luồng nào tính luồng đó. Lệnh mở mùa ghi số người mất điểm ở từng luồng. Lựa chọn danh hiệu đang giữ nằm trong trình duyệt, không theo tài khoản: chỉ chính người đó thấy nó, và làm vậy thì không phải thêm cột nào vào CSDL.

### Chặng 7. Mở trên trang thật

Nhiều PR nhỏ, mỗi PR chỉ đổi cờ. Xem mục 12.

## 12. Thứ tự mở

| Bước | Mở gì | Điều kiện để đi tiếp |
| ---: | --- | --- |
| 1 | Đăng nhập Google thật, thử lại trên trang thật | **Chủ dự án tự thử.** Chưa ai thử lại từ 31/12/2026 |
| 2 | `WORLD_ARENA_LIMIT` từ 4 lên 8 | P95 một tick dưới 12 ms, `restarts.arena` không tăng, trong 24 giờ có người chơi |
| 3 | `arena_even` | Có người mới vào đấu mà không có mã. Không ai lọt vào vùng |
| 4 | `ranked` và `ranked_even` | Tùy cách chọn ở mục 13 |
| 5 | `season` | Cờ mở, chưa có mùa nào |
| 6 | Lệnh bắt đầu mùa 1 | Chủ dự án đồng ý ngày. Việc này **xóa điểm chạy thử** |

Mỗi bước là một lần phát hành riêng. Bước 4 mở cả hai luồng cùng lúc, để không luồng nào có trước bảng hạng.

Cập nhật cùng lúc mỗi khi đổi cờ: `deploy/k3s/app.yaml`, `docs/STATUS.md`, `scripts/verify/world-sets.mjs` và [operations.md](operations.md#mo-nhom). `tests/switches.test.ts` và `tests/world/opening.test.ts` báo lỗi nếu thiếu.

## 13. Điều kiện 30 trận

Điều kiện cũ: đủ 30 trận giữa người thật rồi mới mở `ranked`, sau đó mới tới `season`. Lời mới nói mở luôn, nhưng không nhắc tới điều kiện này.

| Cách | Được gì | Mất gì |
| --- | --- | --- |
| **A. Giữ nguyên** | Biết ba lớp có cân bằng thật không trước khi tính điểm | Mở chậm. Không có hạng thì ít người đấu, nên 30 trận tới lâu |
| **B. Bỏ hẳn** | Có hạng, mùa và danh hiệu ngay | Cân bằng mới chỉ thử bằng máy. Bảng gần như trống. Lớp nào quá mạnh thì phải sửa giữa mùa, điểm cũ mất nghĩa |
| **C. Mở hạng chạy thử, mùa 1 chờ 30 trận** | Có hạng và danh hiệu ngay. Người chơi có lý do để đấu, nên đủ 30 trận nhanh hơn | Điểm chạy thử bị xóa khi mùa 1 bắt đầu. Trang phải nói rõ |

**Đã chọn C** (chủ dự án, 1/1/2027). Mã đã có sẵn phần chạy thử (mùa số 0), nên không phải làm thêm.

30 trận tính tổng cả hai luồng, theo `arena` trong kết quả của `world-matches.mjs`. Lệnh ghi luôn còn thiếu bao nhiêu (`missing`): không tính trận có người bỏ, và mỗi cặp một trận mỗi ngày. Hiện chưa ai biết đã có bao nhiêu, vì chưa chạy lệnh đếm trên dữ liệu thật.

## 14. Quyết định của chủ dự án

Chốt ngày 1/1/2027, nguyên văn: *"Duyệt và làm. Chốt cả năm đề xuất, bắt đầu viết mã, mọi cờ vẫn đóng"*.

| # | Câu hỏi | Đã chốt | Vì sao |
| ---: | --- | --- | --- |
| 1 | Điều kiện 30 trận: giữ, bỏ, hay mở chạy thử? | **Mở chạy thử (C)** | Có hạng ngay mà mùa 1 vẫn dựa trên số liệu thật |
| 2 | Người chỉ có tài khoản: tạo nhân vật chỉ ở được Võ Đài, không cần mã? | **Có** | Sau này có mã thì dùng tiếp đúng nhân vật đó, và Thế Giới Mở vẫn giữ mã mời |
| 3 | Mùa: chung lịch với Tháp? | **Chung** | Đã có sẵn, và một ngày bắt đầu dễ nhớ hơn. Đổi lại, mùa của Tháp mở cùng lúc |
| 4 | Luồng Cân bằng: được chọn lớp trước mỗi trận? | **Được** | Không có gì để cày thì đổi lớp là phần vui nhất |
| 5 | Duyệt số điểm, mốc và tên danh hiệu ở mục 4, 5 và 8? | **Duyệt, chỉnh sau mùa 1** | Các con số trong `ranked.md` cũng chưa từng được duyệt |

Nâng sức chứa từ 4 lên 8 trận chỉ làm sau khi đo đạt, nên chưa quyết. Gộp vào `main` và từng bước ở mục 12 cũng cần đồng ý riêng.

## 15. Chưa biết

- Số trận thật đã có. Lệnh đếm chưa chạy trên dữ liệu thật.
- Sức chứa của máy chủ thật. Số đo cũ là trên máy i5-12400F, giữ nhịp với 16 trận.
- Đăng nhập Google thật trên trang thật.
- Cân bằng ba lớp giữa người thật.
- Bẫy số 3 đọc từ mã, chưa chạy thử bằng hai tài khoản.
