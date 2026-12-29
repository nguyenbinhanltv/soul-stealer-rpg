# Đấu hạng

Nằm sau tính năng `ranked` của máy chủ, đang tắt trên bản công khai. **Mọi con số và tên gọi ở trang này là đề nghị**, chủ dự án chưa duyệt. Trong mã, tất cả nằm ở một chỗ: [`src/world/ranks.ts`](../../src/world/ranks.ts). Tên hiển thị nằm ở `src/i18n/{vi,en}/ranked.ts`.

Điều kiện để mở: cân bằng của Võ Đài (bước 6a và 6b) đã xong, và `world-matches.mjs` đã có ít nhất 30 trận tính được giữa người thật. Dưới 30 trận, lệnh báo *chưa đủ số liệu*.

## Luật

- **Ai chơi được:** người đã liên kết tài khoản, từ 480 tu vi, và tự chọn **Đấu hạng** trước khi tìm trận. Đấu thường, mời bạn, đấu bóng và trận có Lực chiến cân bằng không tính hạng.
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

| Danh hiệu | Tiếng Anh | Từ |
| --- | --- | ---: |
| Hạt Mưa | Raindrop | 0 |
| Khe Suối | Brook | 1.000 |
| Dòng Sông | River | 1.100 |
| Ngọn Thác | Waterfall | 1.200 |
| Biển Cả | Open Sea | 1.350 |
| Mây Trời | High Cloud | 1.500 |

- **Tro:** thắng 20, hòa 15, thua 10. Tính chung với Tháp trong mức 210 tro mỗi ngày của một kiếm sĩ. Hết mức thì điểm hạng vẫn đổi. Không có tu vi, đồ hay thứ gì làm mạnh thêm. Ai rời trận không có tro, và trận chưa xong hiệp nào không có tro cho ai.
- **Bảng hạng:** một bảng chung và một bảng cho mỗi lớp, mỗi trang 25 người. Dòng của mình luôn hiện. Mỗi người chỉ có một danh hiệu, tính theo điểm chung, nên bảng của lớp cũng ghi danh hiệu đó. Bảng có trong trang Võ Đài và trong Ghi chép ở sảnh.

## Chống gian lận

- **Cùng một đối thủ** chỉ tính ba trận trong 24 giờ, kể cả khi người đó dùng nhân vật khác của cùng tài khoản. Các trận sau vẫn đấu được nhưng không đổi điểm, không có tro. Trang kết quả và danh sách trận ghi lý do.
- **Cùng một người:** hai nhân vật từng dùng chung một trình duyệt thì trận không tính.
- **Rời trận** là thua. Lần đầu trong 24 giờ phải chờ 2 phút mới tìm trận hạng tiếp được, lần hai 10 phút, từ lần ba 60 phút. Rời khi đang đếm ngược không đổi điểm nhưng cũng phải chờ, để không ai xem đối thủ rồi chọn. Đấu thường không bị khóa.
- **Chặn đối thủ** giữa trận cũng là rời trận, kể cả khi đang đếm ngược. Người kia được tìm tiếp. Nếu cả hai chặn nhau cùng lúc thì không ai bị tính.
- **Không làm gì suốt hiệp một** cũng là rời trận, dù mất kết nối hay chỉ đứng yên: thua, mất điểm và phải chờ. Đi một bước hoặc bấm một phím là đủ để hiệp đó được tính như thường. Trận thường vẫn theo luật cũ: bị hủy nếu có người chưa lướt, đỡ hay ra đòn.
- **Không tìm được trận hạng ngay sau khi rời trận:** cho tới khi kết quả được ghi xong, máy chủ chưa nhận lệnh tìm trận hạng của cả hai người.
- **Vào cùng nhóm khi cả hai đang tìm trận** thì Võ Đài biết ngay và không ghép họ với nhau.
- **Nhường nhau cả ngày:** bài thử cho hai tài khoản mới nhường nhau 30 trận. Chỉ ba trận được tính: người thắng lên 1.080 điểm và có 60 tro, người thua xuống 920 điểm và có 30 tro. Hai người đã qua năm trận đầu thì được 1.044 và 956.
- **Còn hở:** ai có nhiều tài khoản trên nhiều máy, mỗi tài khoản đủ 480 tu vi, vẫn lấy được ba trận từ mỗi tài khoản đó. Tro không quá 210 mỗi ngày, còn điểm thì chưa có mức chặn. `world-matches.mjs` liệt kê những cặp gặp nhau quá thường. Hai người vào cùng nhóm sau khi trận đã được ghép thì trận vẫn tính.

## Kỳ đấu

Một kỳ dài tám tuần. Số, ngày bắt đầu và ngày kết thúc nằm trong bảng `world_rank_term`, không nằm trong mã. Máy chủ không tự mở kỳ nào. Trong mã, kỳ đấu tên là `term`, vì `season` đã là mùa của cảnh vật.

| Lúc nào | Điểm hạng |
| --- | --- |
| Chưa có kỳ nào | Chạy thử, ghi vào kỳ số 0. Trang nói rõ điều này |
| Kỳ đầu tiên bắt đầu | Điểm chạy thử bị xóa trong vòng một phút, ai cũng về 1.000 |
| Giữa hai kỳ | Không tìm được trận hạng. Bảng của kỳ vừa xong vẫn xem được |
| Kỳ sau bắt đầu | Ai cũng về 1.000. Danh hiệu cuối kỳ trước được giữ cho tới khi đấu đủ năm trận |

Mở một kỳ (bước 6c), bằng tài khoản được ghi vào CSDL:

```sql
INSERT INTO world_rank_term(number, begins, ends)
VALUES (1, '2027-03-01 00:00+07', '2027-03-01 00:00+07'::timestamptz + interval '56 days');
```

- CSDL từ chối hai kỳ chồng lên nhau. Kỳ sau được phép bắt đầu đúng lúc kỳ trước kết thúc.
- Không cần khởi động lại máy chủ. Người đang ở trong Võ Đài thấy kỳ mới sau khoảng một phút.
- **Đúng giờ kết thúc,** ai đang tìm trận hạng thì được dừng lại và báo lý do.
- **Kết thúc sớm:** `UPDATE world_rank_term SET ends=now() WHERE number=1`. Khoảng một phút sau thì không tìm được trận hạng nữa. Trận nào xong sau lúc kết thúc thì không tính, và trang nói lý do.
- Mở kỳ đầu tiên là xóa điểm chạy thử, không lấy lại được. Sao lưu trước.

## Dữ liệu

CSDL lên **phiên bản 9** ở lần khởi động đầu tiên sau khi phát hành, dù cờ tắt hay bật. Chỉ thêm ba bảng, không sửa bảng cũ, nên bản trước vẫn chạy trên CSDL này.

| Bảng | Giữ gì |
| --- | --- |
| `world_rank_term` | Các kỳ đấu, do người vận hành ghi |
| `world_rank` | Mỗi kiếm sĩ một dòng cho mỗi kỳ và mỗi bảng: điểm, số trận, số trận thắng, số trận hòa |
| `world_rank_match` | Mỗi bên của mỗi trận hạng một dòng: điểm trước và sau, lý do không tính, ai rời trận |

- **Một trận tính đúng một lần.** Điểm, thành tích và tro được ghi trong cùng giao dịch với trận trong `world_match`. Trận đã có trong bảng đó thì không gì thay đổi nữa.
- **Tro** vào sổ với nguồn `arena/<mã trận>`. Sổ đối soát và mức 210 tro mỗi ngày đọc từ đó, kể cả khi CSDL chưa có các bảng của Tháp.
- **Trận bị hủy** thì không ghi gì. Điều đó chỉ xảy ra khi máy chủ hoặc Võ Đài dừng, khi hỗ trợ khóa một trong hai người giữa trận, khi hai người chặn nhau cùng lúc, hoặc khi cả hai không làm gì suốt hiệp một.
- **Xóa kiếm sĩ** thì mất dòng trên mọi bảng hạng và các trận của người đó. Đối thủ giữ nguyên điểm và dòng của mình, với tên *Nhân vật đã rời*. Nếu bản trước đã xóa kiếm sĩ trong lúc quay lại, bản mới tự dọn phần còn sót trong vài phút, dù bản trước đã ghi là dọn xong.
- `GET /world/ranks?board=all|sword|fist|seal&page=<số>|mine` trả về một trang của bảng. Chỉ có tên, lớp và thành tích, không có mã nhân vật. Tắt cờ thì máy chủ trả 404.

## Mở và rút lại

1. Kiểm tra bằng `node scripts/verify/world-ranked.mjs`. Lệnh cần bản dựng web, xem [operations.md](operations.md).
2. Thêm `ranked` vào `WORLD_FEATURES`, cùng với `realm`, `account` và `arena`. Thiếu một trong ba thì `ranked` không bật. Giá trị `all` không gồm `account`, nên cũng không có đấu hạng, muốn đủ thì ghi `all,account`.
3. Khởi động lại. Điểm được ghi vào phần chạy thử cho tới khi có kỳ đầu tiên.

**Rút lại:** bỏ `ranked` rồi khởi động lại. Từ lúc đó ai cũng đấu trận thường như trước. Điểm, danh hiệu và kỳ đấu ở lại CSDL, mở lại thì đi tiếp. Kỳ đấu vẫn chạy theo lịch trong lúc tắt, nên nếu tắt lâu thì dời `ends`.

## Bài thử

| Lệnh | Thử gì |
| --- | --- |
| `tests/world/ranks.test.ts` | Hàm tính điểm, Lực chiến, tro, thời gian chờ, danh hiệu |
| `tests/world/ranked.test.ts` | Cần `WORLD_TEST_DB`. Mười kết quả giống nhau cùng lúc, nhường nhau cả ngày, mức tro chung với Tháp trong cùng một phút, kỳ đấu, bảng hạng, xóa kiếm sĩ, tắt cờ |
| `tests/world/rankedQueue.test.ts` | Ai được tìm, ghép theo điểm, rời hoặc chặn trước trận, không làm gì ở hiệp một, tìm lại ngay sau khi rời, hết kỳ khi đang tìm, vào nhóm khi đang tìm |
| `tests/world/rankedPage.test.ts` | Các trang bằng hai ngôn ngữ |
| `scripts/verify/world-ranked.mjs` | Hai trình duyệt thật, từ sảnh tới kết quả và bảng hạng |
| `scripts/verify/world-restore.mjs` | Ba bảng còn nguyên sau khi phục hồi, và bản đang phát hành mở được CSDL phiên bản 9 |

## Chưa làm

- Khung quanh ảnh nhân vật mới có ở sảnh. Trong Thế Giới Mở, thanh HP chưa có khung và người chơi khác chưa thấy danh hiệu của nhau, chỉ thấy trước và trong trận.
- Tro cho cả trận hòa 0–0, để hai người mới không trắng tay. Hai người đứng yên cũng được 15 tro mỗi trận, tối đa ba trận mỗi ngày với cùng một người.
