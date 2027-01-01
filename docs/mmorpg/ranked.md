# Đấu hạng

Có hai luồng, mỗi luồng một bậc điểm riêng. Luồng *Thế Giới Mở* nằm sau tính năng `ranked`, luồng *Cân bằng* nằm sau `ranked_even`. Cả hai đang tắt trên bản công khai. Chủ dự án duyệt các con số và tên gọi ngày 1/1/2027, và sẽ xem lại sau mùa 1. Trong mã, tất cả nằm ở một chỗ: [`src/world/ranks.ts`](../../src/world/ranks.ts). Tên hiển thị nằm ở `src/i18n/{vi,en}/ranked.ts`.

Đấu hạng mở trước ở dạng chạy thử. **Mùa 1 chỉ bắt đầu khi có ít nhất 30 trận tính được giữa người thật**, theo mục `arena` trong kết quả của `world-matches.mjs`. Chủ dự án chốt như vậy ngày 1/1/2027, cùng với [kế hoạch hai luồng](vo-dai-hai-luong.md).

## Luật của luồng Thế Giới Mở

- **Ai chơi được:** người đã liên kết tài khoản, từ 480 tu vi, và tự chọn **Đấu hạng** trước khi tìm trận. Đấu thường, mời bạn, đấu bóng, đấu với máy và trận có Lực chiến cân bằng không tính hạng.
- **Cách đấu:** ba hiệp, bằng Lực chiến của chính mình. Hàng chờ ghép người gần điểm hạng nhất trước, rồi tới Lực chiến. Đấu lại sau một trận hạng là trận thường.
- **Điểm hạng:** theo Elo. Ai cũng bắt đầu từ 1.000, một trận đổi tối đa 32 điểm, và điểm không xuống dưới 100. Năm trận đầu tính gấp đôi. Có một điểm chung và một điểm riêng cho từng lớp.
- **Lực chiến:** người mạnh hơn được coi như có thêm điểm, nên thắng thì được ít và thua thì mất nhiều. Mức cộng lấy từ [bảng đo chênh lệch](classes.md#cân-bằng-trong-võ-đài). Mức 42% lấy từ số đo cũ hơn. Xa hơn nữa chưa ai đo, nên giữ nguyên.

| Hơn Lực chiến | Coi như thêm | Thắng | Hòa | Thua | Bên yếu: thắng, hòa, thua |
| ---: | ---: | ---: | ---: | ---: | --- |
| 0% | 0 | +16 | 0 | −16 | +16, 0, −16 |
| 5% | 49 | +14 | −2 | −18 | +18, +2, −14 |
| 10% | 63 | +13 | −3 | −19 | +19, +3, −13 |
| 20% | 173 | +9 | −7 | −23 | +23, +7, −9 |
| 42% | 315 | +4 | −12 | −28 | +28, +12, −4 |

Bảng tính cho hai người cùng điểm hạng và đã qua năm trận đầu. Trong một trận, Lực chiến là trung bình của các hiệp đã đấu xong, nên đổi sang bộ mạnh hơn ở hiệp hai cũng được tính.

- **Danh hiệu** có từ trận hạng thứ năm, và đi kèm khung quanh ảnh nhân vật ở sảnh:

| Từ | Thế Giới Mở | Tiếng Anh | Cân bằng | Tiếng Anh |
| ---: | --- | --- | --- | --- |
| 0 | Hạt Mưa | Raindrop | Hòn Sỏi | Pebble |
| 1.000 | Khe Suối | Brook | Bậc Đá | Stone Step |
| 1.100 | Dòng Sông | River | Tảng Đá | Boulder |
| 1.200 | Ngọn Thác | Waterfall | Vách Đá | Cliff |
| 1.350 | Biển Cả | Open Sea | Dãy Núi | Mountain Range |
| 1.500 | Mây Trời | High Cloud | Đỉnh Tuyết | Snow Peak |

- **Tro:** thắng 20, hòa 15, thua 10. Tính chung với Tháp trong mức 210 tro mỗi ngày của một kiếm sĩ. Hết mức thì điểm hạng vẫn đổi. Không có tu vi, đồ hay thứ gì làm mạnh thêm. Ai rời trận không có tro, và trận chưa xong hiệp nào không có tro cho ai.
- **Bảng hạng:** một bảng chung và một bảng cho mỗi lớp, mỗi trang 25 người. Dòng của mình luôn hiện. Mỗi người chỉ có một danh hiệu, tính theo điểm chung, nên bảng của lớp cũng ghi danh hiệu đó. Bảng có trong trang Võ Đài và trong Ghi chép ở sảnh.

## Luồng Cân bằng khác ở đâu

Mọi luật ở trên vẫn đúng, trừ các điểm sau:

- **Ai chơi được:** bất kỳ ai có tài khoản. Không cần tu vi, không cần mã mời.
- **Cách đấu:** ba hiệp bằng chỉ số chuẩn của lớp, không có gì của nhân vật vào trận. Mỗi trận được chọn lớp. Không đổi bộ giữa hai hiệp.
- **Điểm hạng:** không cộng gì cho Lực chiến. Trận với người chưa đủ năm trận ở luồng này chỉ nặng **một nửa**, cho cả người thắng lẫn người thua. Nhờ vậy tạo nhiều tài khoản mới để nhường điểm không có lợi.
- **Ghép trận:** chỉ theo điểm hạng của luồng này. Trong lúc chờ không có bóng, vì bóng đấu bằng đồ thật.
- **Nhận cả hai luồng:** ai bật lựa chọn này thì gặp được người ở cả hai hàng chờ. Người chỉ nhận một luồng quyết định loại trận. Nếu cả hai đều nhận cả hai thì theo người chờ lâu hơn. Chưa đủ điều kiện ở một luồng thì không bật được.
- **Danh hiệu** là đá, không phải nước, nên nhìn là biết của luồng nào. Mỗi luồng có một danh hiệu riêng. Chỗ chỉ đủ cho một, như cạnh tên ở sảnh, thì hiện cái cao hơn, và nếu bằng nhau thì hiện của Thế Giới Mở. Người chơi chọn cái khác được trong Hồ sơ. Trong trận thì hiện danh hiệu của luồng đang đấu.
- **Trong lúc chờ** có thể đánh với máy mà không mất lượt tìm. Trang ghi số người đang tìm ở luồng đó. Sảnh cũng ghi, và hỏi lại mỗi 15 giây qua `GET /world/waiting`.
- **Dùng chung:** rời trận ở luồng nào cũng phải chờ ở **cả hai**. Mức 210 tro mỗi ngày là một. Mức ba trận mỗi ngày với cùng một người thì tính riêng từng luồng.

## Chống gian lận

- **Cùng một đối thủ** chỉ tính ba trận trong 24 giờ, kể cả khi người đó dùng nhân vật khác của cùng tài khoản. Các trận sau vẫn đấu được nhưng không đổi điểm, không có tro. Trang kết quả và danh sách trận ghi lý do.
- **Cùng một người:** hai nhân vật từng dùng chung một trình duyệt trong 90 ngày thì trận không tính. Máy chủ nhận ra nhờ cookie `hk_browser`, vì mỗi lần đăng nhập đã có một mã thiết bị mới.
- **Rời trận** là thua. Lần đầu trong 24 giờ phải chờ 2 phút mới tìm trận hạng tiếp được, lần hai 10 phút, từ lần ba 60 phút. Rời khi đang đếm ngược không đổi điểm nhưng cũng phải chờ, để không ai xem đối thủ rồi chọn. Đấu thường không bị khóa.
- **Chặn đối thủ** giữa trận cũng là rời trận, kể cả khi đang đếm ngược. Người kia được tìm tiếp. Nếu cả hai chặn nhau cùng lúc thì không ai bị tính.
- **Không làm gì suốt hiệp một** cũng là rời trận, dù mất kết nối hay chỉ đứng yên: thua, mất điểm và phải chờ. Đi một bước hoặc bấm một phím là đủ để hiệp đó được tính như thường. Trận thường vẫn theo luật cũ: bị hủy nếu có người chưa lướt, đỡ hay ra đòn.
- **Không tìm được trận hạng ngay sau khi rời trận:** cho tới khi kết quả được ghi xong, máy chủ chưa nhận lệnh tìm trận hạng của cả hai người.
- **Vào cùng nhóm khi cả hai đang tìm trận** thì Võ Đài biết ngay và không ghép họ với nhau.
- **Nhường nhau cả ngày:** bài thử cho hai tài khoản mới nhường nhau 30 trận. Chỉ ba trận được tính: người thắng lên 1.080 điểm và có 60 tro, người thua xuống 920 điểm và có 30 tro. Hai người đã qua năm trận đầu thì được 1.044 và 956.
- **Còn hở:** ai có nhiều tài khoản trên nhiều máy, mỗi tài khoản đủ 480 tu vi, vẫn lấy được ba trận từ mỗi tài khoản đó. Tro không quá 210 mỗi ngày, còn điểm thì chưa có mức chặn. `world-matches.mjs` liệt kê những cặp gặp nhau quá thường. Hai người vào cùng nhóm sau khi trận đã được ghép thì trận vẫn tính.

## Mùa

Đấu hạng theo cùng một lịch mùa với Tháp Vô Hạn, tám tuần mỗi mùa. Trận nào tính cho mùa nào, đồng hồ, bảng đã đóng và danh hiệu để lại đều được ghi ở [trang về mùa](seasons.md). Ở đây chỉ có phần của điểm hạng:

| Lúc nào | Điểm hạng |
| --- | --- |
| Chưa có mùa nào | Chạy thử, ghi vào mùa số 0. Trang nói rõ điều này |
| Mùa đầu tiên bắt đầu | Điểm chạy thử bị xóa trong vòng một phút, ai cũng về 1.000 |
| Giữa hai mùa | Không tìm được trận hạng. Bảng của mùa vừa xong vẫn xem được |
| Mùa sau bắt đầu | Ai cũng về 1.000. Danh hiệu cuối mùa trước được giữ cho tới khi đấu đủ năm trận |

- **Mở, dời và kết thúc một mùa** bằng [một lệnh](operations.md#mua). Không cần khởi động lại máy chủ. Người đang ở trong Võ Đài thấy mùa mới sau khoảng một phút.
- **Đúng giờ kết thúc,** ai đang tìm trận hạng thì được dừng lại và báo lý do. Trận xong sau lúc đó mà mùa sau chưa bắt đầu thì không đổi điểm, và trang nói lý do.
- Mở mùa đầu tiên là xóa điểm chạy thử, không lấy lại được. Lệnh nói trước có bao nhiêu người bị xóa điểm. Sao lưu trước.

## Dữ liệu

CSDL lên **phiên bản 9** ở lần khởi động đầu tiên sau khi phát hành, dù cờ tắt hay bật. Chỉ thêm ba bảng, không sửa bảng cũ, nên bản trước vẫn chạy trên CSDL này.

| Bảng | Giữ gì |
| --- | --- |
| `world_rank_term` | Lịch mùa, do lệnh của người vận hành ghi. Phiên bản 12 thêm cột tên |
| `world_rank` | Mỗi kiếm sĩ một dòng cho mỗi mùa và mỗi bảng: điểm, số trận, số trận thắng, số trận hòa |
| `world_rank_match` | Mỗi bên của mỗi trận hạng một dòng: điểm trước và sau, lý do không tính, ai rời trận |

**Phiên bản 13** thêm bậc điểm thứ hai, cho [luồng cân bằng](vo-dai-hai-luong.md). Cũng chỉ thêm, và cũng lên ở lần khởi động đầu tiên dù cờ tắt hay bật.

| Bảng | Giữ gì |
| --- | --- |
| `world_rank_even`, `world_rank_even_match` | Cùng cột với hai bảng trên, cho trận cân bằng. Tách riêng vì bản trước đọc và ghi `world_rank` mà không biết có hai luồng |
| `world_arena_guest` | Ai vào bằng tài khoản mà không có mã mời |
| `world_browser` | Kiếm sĩ nào từng đăng nhập trong trình duyệt nào. Chỉ giữ mã băm, xóa sau 90 ngày không dùng |
| `world_term_honour` | Nhận thêm danh hiệu của luồng cân bằng (`even`) |

`world_arena_guest` chỉ có dòng khi `arena_even` mở, và `world_browser` chỉ có dòng khi một trong hai luồng đấu hạng mở.

- **Một trận tính đúng một lần.** Điểm, thành tích và tro được ghi trong cùng giao dịch với trận trong `world_match`. Trận đã có trong bảng đó thì không gì thay đổi nữa.
- **Tro** vào sổ với nguồn `arena/<mã trận>`. Sổ đối soát và mức 210 tro mỗi ngày đọc từ đó, kể cả khi CSDL chưa có các bảng của Tháp.
- **Trận bị hủy** thì không ghi gì. Điều đó chỉ xảy ra khi máy chủ hoặc Võ Đài dừng, khi hỗ trợ khóa một trong hai người giữa trận, khi hai người chặn nhau cùng lúc, hoặc khi cả hai không làm gì suốt hiệp một.
- **Xóa kiếm sĩ** thì mất dòng trên mọi bảng hạng của cả hai luồng và các trận của người đó. Đối thủ giữ nguyên điểm và dòng của mình, với tên *Nhân vật đã rời*. Nếu bản trước đã xóa kiếm sĩ trong lúc quay lại, bản mới tự dọn phần còn sót trong vài phút, dù bản trước đã ghi là dọn xong.
- `GET /world/ranks?board=all|sword|fist|seal&page=<số>|mine` trả về một trang của bảng. Có cờ `season` thì thêm `&term=<số>` để xem một mùa trước. Thêm `&of=even` thì là bảng của luồng Cân bằng. Chỉ có tên, lớp và thành tích, không có mã nhân vật. Tắt cờ thì máy chủ trả 404.

## Mở và rút lại

1. Kiểm tra bằng `node scripts/verify/world-ranked.mjs`. Lệnh cần bản dựng web, xem [operations.md](operations.md).
2. Thêm `ranked` vào `WORLD_FEATURES`, cùng với `realm`, `account` và `arena`. Thiếu một trong ba thì `ranked` không bật. Giá trị `all` không gồm `account`, nên cũng không có đấu hạng, muốn đủ thì ghi `all,account`.
3. Muốn có luồng Cân bằng thì thêm cả `arena_even` và `ranked_even`. `ranked_even` không cần `ranked`, nhưng nên mở cùng ngày.
4. Khởi động lại. Điểm được ghi vào phần chạy thử cho tới khi có mùa đầu tiên.

**Rút lại:** bỏ `ranked`, `ranked_even` hoặc cả hai rồi khởi động lại. Từ lúc đó ở luồng vừa tắt ai cũng đấu trận thường như trước. Điểm, danh hiệu và lịch mùa ở lại CSDL, mở lại thì đi tiếp. Mùa vẫn chạy theo lịch trong lúc tắt, và nếu dời lúc kết thúc thì bảng của Tháp cũng dời theo.

## Bài thử

| Lệnh | Thử gì |
| --- | --- |
| `tests/world/ranks.test.ts` | Hàm tính điểm, Lực chiến, tro, thời gian chờ, danh hiệu |
| `tests/world/ranked.test.ts` | Cần `WORLD_TEST_DB`. Mười kết quả giống nhau cùng lúc, nhường nhau cả ngày, mức tro chung với Tháp trong cùng một phút, đổi mùa, bảng hạng, xóa kiếm sĩ, tắt cờ |
| `tests/world/ladders.test.ts` | Cần `WORLD_TEST_DB`. Hai luồng không đổi điểm của nhau, nửa điểm với người mới, chờ chung khi rời trận, xóa kiếm sĩ ở cả hai |
| `tests/world/oneBrowser.test.ts` | Cần `WORLD_TEST_DB`. Hai tài khoản trong một trình duyệt, cookie sau khi đăng xuất, hết 90 ngày |
| `tests/world/rankedQueue.test.ts` | Ai được tìm, ghép theo điểm, rời hoặc chặn trước trận, không làm gì ở hiệp một, tìm lại ngay sau khi rời, hết mùa khi đang tìm, vào nhóm khi đang tìm |
| `tests/world/rankedPage.test.ts` | Các trang bằng hai ngôn ngữ |
| `scripts/verify/world-ranked.mjs` | Hai trình duyệt thật, từ sảnh tới kết quả và bảng hạng |
| `scripts/verify/world-streams.mjs` | Hai trình duyệt thật, cả hai luồng: hai thẻ ở sảnh, tìm trận, kết quả, bảng hạng, hồ sơ |
| `scripts/verify/world-restore.mjs` | Ba bảng còn nguyên sau khi phục hồi, và bản đang phát hành mở được CSDL phiên bản 9 |

## Chưa làm

- Khung quanh ảnh nhân vật mới có ở sảnh. Trong Thế Giới Mở, thanh HP chưa có khung và người chơi khác chưa thấy danh hiệu của nhau, chỉ thấy trước và trong trận.
- Tro cho cả trận hòa 0–0, để hai người mới không trắng tay. Hai người đứng yên cũng được 15 tro mỗi trận, tối đa ba trận mỗi ngày với cùng một người.
