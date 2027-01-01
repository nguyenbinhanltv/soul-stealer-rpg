# Mùa

Tháp Vô Hạn và cả hai luồng của Võ Đài có **chung một lịch mùa**. Trang này là nơi duy nhất ghi luật của mùa. Luật đấu hạng nằm ở [trang riêng](ranked.md), cách mở mùa ở [trang vận hành](operations.md#mua).

Trong mã, mùa tên là `term`, vì `season` đã là mùa của cảnh vật. Lịch và cách tính nằm ở [`server/terms.ts`](../../server/terms.ts), danh hiệu ở [`src/world/terms.ts`](../../src/world/terms.ts), chữ ở `src/i18n/{vi,en}/seasons.ts`.

Cờ `season` của máy chủ đang tắt trên bản công khai. **Chưa có mùa nào bắt đầu, và máy chủ không tự mở mùa nào.**

## Người chơi thấy gì

- **Bảng của Tháp** có thêm mục *Mùa*, cho mọi người và cho từng lớp. Trang ghi tên mùa, còn bao lâu và kết thúc lúc nào. Mũi tên dẫn về các mùa trước.
- **Bảng của Võ Đài** ghi cùng những lời đó và cũng xem lại được các mùa trước, ở từng [luồng](vo-dai-hai-luong.md).
- **Hồ sơ** ghi tầng xa nhất của mùa bên cạnh tầng xa nhất từ trước tới nay, còn mấy tầng nữa thì tới danh hiệu kế tiếp, và các danh hiệu đã có.
- **Giữa hai mùa** trang ghi mùa trước kết thúc lúc nào và mùa sau bắt đầu lúc nào, nếu đã có ngày.
- Bảng mọi thời điểm, bảng tuần và mọi thứ của Thế Giới Mở **không mất gì** khi mùa đổi. Chỉ điểm hạng của Võ Đài bắt đầu lại, như [luật đấu hạng](ranked.md) đã ghi.

## Lượt nào tính cho mùa nào

Một mùa tính từ lúc bắt đầu tới ngay trước lúc kết thúc.

| Việc | Tính cho mùa đang chạy lúc |
| --- | --- |
| Lượt Tháp | Bảng xếp hạng **nhận được** lượt, không phải lúc lượt bắt đầu. Vé có hạn 24 giờ, nên lượt gửi muộn hơn thế không được nhận |
| Trận đấu hạng | Kết quả được **ghi**, không phải lúc trận bắt đầu |

- **Bắt đầu trước lúc hết mùa, xong sau đó** thì không tính cho mùa vừa hết. Mùa sau đã chạy thì tính cho mùa sau. Chưa chạy thì chỉ còn trên bảng mọi thời điểm và bảng tuần, còn trận đấu hạng thì không đổi điểm.
- **Nhận trước, kiểm tra sau:** bảng xếp hạng chạy lại lượt để kiểm tra. Lượt nhận trước lúc hết mùa vẫn vào bảng của mùa đó, dù kiểm tra xong sau lúc hết.
- **Thử thách ngày** không tính cho mùa.
- Lượt của mùa đi qua đúng những cửa của bảng mọi thời điểm: vé, bản luật, chạy lại, tên. Không có cửa riêng.
- **Hết mùa thì bảng đóng và được giữ mãi.** Không có việc gì phải làm vào lúc đó. Bảng đã đóng chỉ còn đổi khi có người xin xóa dữ liệu, khi kết quả kiểm tra về muộn, khi hai người chơi được nhập làm một, hoặc khi người vận hành sửa.

## Đồng hồ và máy chủ nghỉ

Mùa nào đang chạy chỉ do đồng hồ của máy chủ nhận quyết định: đồng hồ của bảng xếp hạng cho Tháp, đồng hồ CSDL cho Võ Đài. Giờ trên máy người chơi không có tác dụng.

- **Đồng hồ nhảy.** Lùi một giờ qua lúc hết mùa thì mùa đó chạy lại trong một giờ. Lượt tới trong giờ đó tính cho nó. Không gì được tính hai lần, danh hiệu đã trao không trao lại và không bị lấy lại. Nhảy tới thì mùa hết sớm hơn chừng đó.
- **Máy chủ ngủ qua lúc hết mùa** thì khi dậy không phải làm bù gì. Lượt chờ trong trình duyệt tính vào lúc bảng xếp hạng nhận được.
- **Thế giới mở nghỉ, bảng xếp hạng còn chạy:** bảng đi tiếp theo lịch đã nghe lần cuối, và Hồ sơ lấy lịch của bảng. Sau năm phút không hỏi được, trang ghi rõ đã không hỏi lại được từ lúc nào. Cả hai cùng nghỉ thì Hồ sơ đi tiếp theo lịch trang đã nghe, và cũng ghi như vậy.
- **Bảng xếp hạng chưa từng nghe lịch nào** thì mọi thứ như khi chưa có mùa: mọi thời điểm, tuần, ngày.
- **Lượt tới lúc bảng chưa biết mùa** được tìm lại từ bảng của các tuần. Mỗi người mỗi tuần chỉ còn lượt tốt nhất, nên phần còn lại của khoảng đó mất. Bảng tìm khi ngày của một mùa đổi, lúc khởi động, và một giờ sau đó, vì khi phát hành có thể có một máy chủ cũ còn ghi thêm một lúc.
- **Mùa bị bỏ** thì bảng quên ở lần hỏi kế tiếp, cả khi bảng tưởng mùa đó đã bắt đầu. Lượt đã tính cho nó không hiện ở đâu nữa. Đặt lại một mùa cùng số với ngày khác thì bảng của mùa đó bắt đầu trống, chỉ có các lượt nằm trong ngày mới. Tắt cờ `season` không phải là bỏ mùa.

## Danh hiệu

Mỗi mùa để lại nhiều nhất ba danh hiệu: một của Tháp, một của luồng Thế Giới Mở và một của luồng Cân bằng. Danh hiệu là một tên và một khung quanh ảnh nhân vật. Không bán, không làm mạnh thêm.

| Tầng xa nhất trong mùa | Danh hiệu | Tiếng Anh |
| ---: | --- | --- |
| 10 | Canh Một | First Watch |
| 15 | Canh Hai | Second Watch |
| 20 | Canh Ba | Third Watch |
| 25 | Canh Tư | Fourth Watch |
| 30 | Canh Năm | Fifth Watch |

Của Võ Đài là danh hiệu cao nhất đã giữ trong mùa, tính từ trận hạng thứ năm, theo [bảng ở trang đấu hạng](ranked.md#luật). Mỗi luồng tính riêng: ba trận ở luồng này và hai trận ở luồng kia thì chưa có danh hiệu nào.

- **Cần tài khoản, và chỉ tính các lượt chơi sau khi đăng nhập.** Lượt của khách vẫn lên bảng, nhưng **đăng nhập sau đó cũng không đem lượt cũ vào danh hiệu**: trang chỉ giữ lại một lượt để đổi phiếu khi trình duyệt đã biết một tài khoản lúc gửi lượt (`wanted` trong `src/net/tower.ts`). Riêng trình duyệt đã nối với một tài khoản rồi đăng xuất thì vẫn giữ, và lượt vào tài khoản đó nếu đăng nhập lại trong bảy ngày. Trang nói điều này với khách, chỉ trong lúc một mùa đang chạy và chỉ ở nơi có thể đăng nhập. Khi bảng ghi tầng cao hơn tầng của tài khoản, Hồ sơ nói rõ tài khoản đang ở tầng nào.
- **Chỉ lượt có phiếu mới tính** cho danh hiệu của Tháp, vì thế giới mở không hỏi bảng xếp hạng ai là ai. Danh hiệu của Tháp vì vậy cần cả tính năng `tower`.
- **Trao khi người đó ghé lại** sau lúc hết mùa. Hỏi bao nhiêu lần, từ bao nhiêu máy cũng chỉ có một.
- **Chỉ lên, không xuống.** Phiếu có hạn bảy ngày, nên một phiếu tới muộn còn có thể nâng danh hiệu của mùa vừa hết.
- **Hiện cạnh tên** ở sảnh là danh hiệu đã chọn trong Hồ sơ. Chưa chọn thì là danh hiệu đấu hạng đang giữ, rồi tới danh hiệu mới nhất của các mùa. Ai đang giữ danh hiệu ở cả hai luồng thì có nút để chọn một. Lựa chọn này nằm trong trình duyệt, nên máy khác lại hiện cái cao hơn. Nút trong Hồ sơ đánh dấu đúng danh hiệu của mùa đang hiện. Bấm lại nút đó thì **không hiện** nữa, và lựa chọn này được giữ. Danh hiệu của mùa sau thì lại hiện, vì người đó chưa nói gì về nó. Người khác chưa thấy danh hiệu của mùa: bảng xếp hạng không biết tài khoản, và trước trận Võ Đài vẫn chỉ hiện danh hiệu đấu hạng.
- Hai tài khoản nhập làm một thì giữ cái cao hơn của mỗi mùa. Xóa tài khoản thì mất theo.

## Dữ liệu

| Ở đâu | Giữ gì |
| --- | --- |
| `world_rank_term` (PostgreSQL) | Lịch của cả hai chế độ, thêm cột `name` ở phiên bản 12 |
| `world_term_climb` | Lượt xa nhất có phiếu của mỗi tài khoản, mỗi mùa, mỗi lớp. Ghi cả khi cờ `season` tắt |
| `world_term_honour` | Danh hiệu đã trao, với `mode` là `tower`, `arena` (luồng Thế Giới Mở) hoặc `even` (luồng Cân bằng). Cột `worn`: đúng là đã chọn để hiện, sai là không muốn hiện, trống là chưa nói gì |
| `terms`, `calendar` (tệp SQLite của bảng xếp hạng) | Lịch đã nghe lần cuối, và nghe lúc nào |
| `bests` với `span` là `term-<số>` hoặc `<lớp>:term-<số>` | Bảng của từng mùa |

Bảng xếp hạng hỏi `GET /world/terms` mỗi phút, tại địa chỉ `WORLD_URL`. Câu trả lời chỉ có số, ngày và tên của các mùa, nên không cần khóa bí mật nào. Cờ `season` tắt thì đường này trả 404 và trang không hiện gì về mùa.

**Lịch quyết định cái gì được tính, cờ chỉ quyết định cái gì được thấy và được trao.** Vì vậy tắt rồi bật lại không mất gì.

## Bài thử

| Lệnh | Thử gì |
| --- | --- |
| `tests/boardSeasons.test.ts` | Bảng của Tháp qua hai mùa, lượt đang trên đường lúc hết mùa, đồng hồ lùi một giờ, thế giới mở hoặc bảng xếp hạng nghỉ, mùa bị bỏ, lượt do bản trước ghi |
| `tests/world/seasons.test.ts` | Cần `WORLD_TEST_DB`. Hai mùa trọn vẹn với Tháp và cả hai luồng, trận đang đấu lúc hết mùa, danh hiệu hỏi mười lần và từ hai tiến trình cùng lúc, lệnh của người vận hành |
| `tests/seasonsPage.test.ts` | Các trang bằng hai ngôn ngữ, lời nhắc khách, và Hồ sơ khi một hoặc cả hai máy chủ không trả lời |
| `scripts/verify/world-seasons.mjs` | Trình duyệt thật với cả hai máy chủ thật: trong mùa, ngày cuối, giữa hai mùa, lịch không hỏi lại được |
| `scripts/verify/board-releases.mjs` | Bản trước mở tệp của bản này và ngược lại |
| `scripts/verify/world-restore.mjs` | Bản đang phát hành mở CSDL phiên bản 13 |
