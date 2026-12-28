# TARAE · Điều gì khiến 15 giây đánh nhau đáng xem lại, và Hồn Kiếm mang về được gì?

**Nghiên cứu cho Hồn Kiếm, 28/12/2026.** Nguồn chính là video chơi thử *TARAE: The Unbound* dài 51 phút 37 giây, bốn lớp, giao diện tiếng Hàn. Trò chơi do Boundary làm, KRAFTON phát hành, dự kiến ra năm 2027. Mọi mốc giờ là mốc trong video. Muốn học lại từ đầu, đào sâu một phần hoặc lập kế hoạch chi tiết, dùng [master prompt](tarae-master-prompt.md).

**Phát hiện quan trọng nhất nằm ở Hồn Kiếm chứ không ở TARAE.** Trong video, mỗi cú đấm làm con quái chao đi, tóe lửa riêng trên từng thân và để lại vệt dưới đất. Ở thế giới mở của mình, quái trúng đòn chỉ lóe sáng rồi mất máu. Nó không khựng, không lùi, không bỏ dở đòn đang vung, và trận đấu không có nhạc. Trong khi đó sân hồ đã có gần đủ những thứ ấy, còn động tác giật mình thì **đã nằm sẵn trong model quái mà thế giới mở đang tải**. Vì vậy phần lớn bài học từ TARAE là việc mang sang, không phải xây mới.

## 1. Kết luận nhanh

**Làm trước, theo thứ tự.** Chi tiết từng việc ở [mục 6](#apply).

1. **Quái biết đau.** Khựng, lùi, bị ngắt đòn. Dùng động tác có sẵn, không đổi giao thức.
2. **Đòn của mình có sức nặng.** Camera đẩy một nhịp ngắn, hai thân giữ dáng vài khung. Đồng hồ chung không dừng.
3. **Nghe và thấy nguy hiểm ngoài màn.** Mũi tên và tiếng căng dần, mang từ sân hồ sang.
4. **Võ phu có vòng quyền và kình.** Đấm trúng thì Song Kình mau hồi, choáng thì mở đòn nối. Không thêm nút, không thêm thanh.
5. **Thạch Vệ có hai pha.** `warden.glb` có 18 động tác, thế giới mở mới dùng một đòn.

**Năm nguyên tắc rút ra, dùng được cho mọi thiết kế sau này:**

- Mỗi lớp là một câu về một tài nguyên. Tạo ra, vơi đi, hồi theo giờ, hay chỉ có nhịp: bốn cách ấy cho bốn cảm giác khác nhau với cùng số nút.
- Sức nặng đến từ lấy đà dài ngắn, vệt sáng to nhất ngay khung đầu và giữ dáng. Dừng hình là thứ phụ.
- Đồng hồ nên giới hạn phần thưởng, đừng quyết định thắng thua.
- Một dấu hiệu, một nhịp, một cách đáp. Vùng sáng chính là vùng trúng.
- Phụ tố không có hình riêng thì đừng làm.

<a id="method"></a>
## 2. Video có gì và tin được tới đâu

Bốn lượt chơi đi qua cùng một bản đồ, cùng thứ tự, mỗi lượt một lớp. Nhờ vậy có thể so bốn cách đánh trên cùng một con quái.

| Chặng | Kiếm sĩ (Samurai) | Phong Thủy Sư 풍수사 | Tróc Hổ Giáp Sĩ 착호갑사 | Đấu Quỷ 투귀 |
| --- | --- | --- | --- | --- |
| Cả lượt chơi | 0:00–11:17 | 11:18–22:37 | 22:38–37:37 | 37:38–51:15 |
| Rương nguyền | 0:16 | 11:38 | 22:51 | 37:59 |
| Thử thách ở nhà hoang | 1:57 | 13:12 | 24:38 | 39:44 |
| Khe nứt 60 giây | 5:04 | 15:58 | 29:06 | 43:05 |
| Trùm cóc 고로 | 6:42 · 83 giây | 17:39 · 94 giây | 30:53 · 91 giây | 44:51 · 119 giây |
| Trùm pháp sư 사무 | 9:09 · 113 giây | 20:03 · 136 giây | 33:27 · 227 giây | 47:59 · 178 giây |

**Cách xem.** Cả video được xem ở mỗi giây một hình. Các đòn đánh, cảnh báo và trận trùm được cắt ra ở 60 hình/giây rồi đếm khung. Video có 60 hình thật mỗi giây nên số khung là đáng tin. Sau đó bốn lượt kiểm riêng mở lại khung gốc và tìm cách bác bỏ 95 nhận định quan trọng nhất: 35 cái đứng vững, 60 cái phải sửa số hoặc sửa ý. Bản này đã dùng số sau khi sửa.

**Nhãn dùng bên dưới.** *Thấy* là có trên hình. *Đo* là đếm hoặc tính được. *Suy* là phán đoán. *Nguồn* là lời nhà phát triển hoặc báo chơi thử.

**Ba giới hạn phải nhớ khi đọc:**

- Âm thanh được **đo bằng phổ tần và độ lớn, không ai nghe**. Không có nhận xét nào về màu nhạc cụ hay giai điệu.
- Nhân vật đã cấp 30, có sẵn đồ, và có thể do bốn người khác tay nghề cầm. Không kết luận được lớp nào mạnh hơn.
- Không ai chết, không ai mở trang kỹ năng, rèn đồ hay bản đồ lớn. Những phần đó nằm ngoài video.

<a id="learn"></a>
## 3. Mười hạng mục học được

### 3.1 Bản sắc lớp và tài nguyên

**Điều đáng học nhất: mỗi lớp là một câu, và câu đó nói về một tài nguyên.** Bốn lớp dùng chung một khung HUD. Chỉ một biểu tượng tròn khoảng 75 px ở góc trái là khác nhau, và nó chứa trọn luật của lớp.

| Lớp | Vòng chơi trong một câu | Tài nguyên | Số đo |
| --- | --- | --- | --- |
| Kiếm sĩ | Lao vào chém, vừa lùi vừa để lại nhát vọng, đứng xa phóng ba sóng kiếm rồi lao vào lại | Không có thanh nào. Mọi giới hạn là đồng hồ: Q 5,5 giây, E 7,4 giây, bốn lượt phóng hồi mỗi 2,2–2,5 giây | Một vòng vào ra 6–8 giây. Lao 9:57, phóng 9:58 |
| Phong Thủy Sư | Đặt vùng tự nhiên trước, bắn chiêu hình thế xuyên qua để nó biến thành chiêu lớn hơn | Linh lực tự hồi khoảng 5% mỗi giây, không chiêu nào có hồi riêng. Vùng tốn 23–26%, chiêu khác 10–11% | Ghép đúng làm rơi một chiếc đèn, đi qua nhặt lại khoảng 11% (20:10,5 → 20:21) |
| Tróc Hổ Giáp Sĩ | Ném băng cho đông cứng, bắn vỡ, gồng một loạt đạn rồi chạy trong lúc súng tự nạp | 9 viên, bắt đầu đầy rồi vơi dần | Ngừng bắn 1,8 giây thì nạp, sau đó mỗi 0,5 giây một viên (28:50,7 → 28:56,5) |
| Đấu Quỷ | Ba đấm miễn phí nạp đầy khí, hai chiêu nặng tiêu khí, trúng thì mở một đòn nối | 8 viên khí, mỗi chiêu nặng tốn đúng 2 | Ba đấm nạp từ 0 tới 8 trong 1,4 giây (37:43,6 → 37:45,0) |

**Bốn nhịp khác nhau tạo ra bốn cảm giác khác nhau.** Khí của Đấu Quỷ được *tạo ra* khi đánh, nên người chơi lao vào. Đạn của Giáp Sĩ *vơi đi* khi đánh, nên người chơi phải biết lúc rút. Linh lực của Phong Thủy Sư *hồi theo giờ*, nên người chơi tính trước. Kiếm sĩ chỉ có đồng hồ, nên người chơi giữ nhịp vào ra. Số nút của bốn lớp như nhau.

**Đòn nối của Đấu Quỷ là ý gọn nhất.** Một phím F có ba hình dạng, tùy chiêu vừa trúng là gì. Cửa sổ mở khoảng 4 giây, có 46 lần trong 817 giây. Biểu tượng trên đầu và biểu tượng dưới HUD cùng đổi (45:17,45, 47:26,8, 39:37,75).

**Chỗ TARAE làm dở:**

- Thanh chiêu cuối của Kiếm sĩ đầy theo thời gian, kể cả khi mở túi. Lần đầy đầu tiên bị bỏ quên 95 giây (0:52,8 → 2:28,7). Phong Thủy Sư để dành chiêu cuối tới 188 giây và không dùng trong cả trận cóc. Thanh tự đầy không cho ai lý do đánh hay hơn.
- Giáp Sĩ kiếm được chiêu cuối 6 lần mà chỉ dùng được 4. Một lần để dành 158 giây rồi bị xóa khi vào hang cóc (30:52). Lần kia mất vì đồng hồ 30 giây vẫn chạy trong lúc xem cảnh và mở túi (32:54).
- Phát bắn miễn phí của Giáp Sĩ chặn luôn việc nạp đạn, và HUD không nói điều đó. Có lần người chơi đứng ở 0 viên suốt 15 giây (28:37 → 28:52).
- Khí của Đấu Quỷ gần như không bao giờ cạn, trung bình luôn còn 6 viên. Tài nguyên lúc nào cũng có thì chỉ là hình trang trí.
- Ngược lại, chiêu lõi của Phong Thủy Sư không trả nổi trong khoảng một phần năm thời gian, và tới một nửa ở ba trận (15:12, 14:33, 15:36). Cạn quá thường xuyên thì lớp mất luôn vòng chơi của nó.

### 3.2 Nhịp đòn và cảm giác va chạm

**TARAE gần như không dùng khựng hình.** Tìm ở cả bốn lớp đều không thấy khoảng dừng nào đủ rõ. Sức nặng đến từ năm thứ khác, xếp theo thứ tự rẻ dần khi làm:

1. **Lấy đà dài theo sức nặng.** Đấm thường khoảng 8 khung, chiêu nặng 16, chiêu cuối 22–23 (37:43,42, 45:18,07, 39:37,7). Kiếm sĩ chém thường 16–18, gồng chiêu lớn 37–44. Bậc nào ra bậc nấy, nhìn là hiểu.
2. **Vệt sáng to nhất ngay ở khung đầu.** Nhát chém trắng sinh ra ở cỡ tối đa rồi mỏng dần và mất trong 3–5 khung (9:36,48 → 9:36,55, 0:06,33 → 0:06,57). Nhờ vậy 12 nhát mỗi giây vẫn đọc được.
3. **Giữ dáng sau khi trúng.** Người đánh đứng yên 10–12 khung trong khi áo và quái vẫn chuyển động (37:43,55 → 37:43,9). Đây là "khựng" mà không dừng thế giới, nên hợp với game nhiều người.
4. **Mỗi thân trúng đòn có tia lửa riêng.** Đá vào sáu con là sáu bông lửa (47:28,65). Đánh càng đông càng thấy mạnh mà không cần hiệu ứng lớn hơn.
5. **Rung camera là dấu riêng của lớp nặng.** Ngoài trận cóc, Đấu Quỷ rung rõ 48 lần, mỗi lần 10–18 px mỗi khung trong 8–10 khung. Ba lớp kia chỉ 4, 4 và 1 lần. Cú rung mạnh nhất vẫn là cóc đáp đất, 14–30 px mỗi khung trong khoảng 0,15 giây.

**Kiếm sĩ có một chi tiết rất hợp với phi kiếm:** chiêu E để lại nhát vọng ở chỗ cũ sau 28 và 36 khung (9:57,90 → 9:58,50). Sóng kiếm thứ ba còn xoay quanh mục tiêu hơn 1 giây trong lúc người đánh đã lăn đi chỗ khác. Sát thương tiếp tục sau khi mình rời đi là phần thưởng cho việc rời đi đúng lúc.

**Chuỗi đánh thường của Kiếm sĩ nhanh dần.** Sau nhát đầu có khoảng giữ, các nhát sau cách nhau 17, 5, 5, 4 và 5 khung (9:11,40 → 9:12,48). Nghe ra nhịp hơn hẳn các nhát cách đều.

**Chỗ TARAE làm dở:** chiêu lớn của Đấu Quỷ làm trắng cả vùng 3–4 khung, và nổ chồng che mất nhân vật khoảng 0,4 giây (45:18,37, 47:28,65). Dòng "không thể dùng kỹ năng" hiện 62 lần, chiếm 13% thời gian lượt chơi, chỉ vì người chơi bấm sớm. Bấm sớm nên được nhớ hộ, không nên bị nhắc.

### 3.3 Thủ và hồi phục

- **Né đếm được bằng mắt.** Thể lực chia đốt, mỗi lần lăn mất đúng một đốt. **Số đốt cũng là bản sắc lớp**: ba lớp có 6 đốt và bắt đầu hồi sau 2 giây, Đấu Quỷ chỉ có 4 nhưng hồi sau 0,5–0,9 giây (40:59, 43:16). Ít lượt mà quay lại nhanh hợp với lớp luôn áp sát.
- **Né đúng lúc được trả công.** Bóng trắng đứng lại ở chỗ cũ khoảng 0,6 giây kèm chữ 회피 (né), và được trả lại đúng nửa đốt trong 0,1–0,2 giây (45:03,83). Cả bốn lớp cùng luật này. Lượt Đấu Quỷ có ít nhất 123 cú né, tối đa khoảng 30 cú được trả. Không làm chậm thời gian.
- **Né để áp sát.** Đấu Quỷ lăn xuyên qua vòng độc về phía thân cóc và đấm tiếp sau 41 khung (45:03,65 → 45:04,33). Với lớp cận chiến, né là cách tiến lên.
- **Bầu hồ lô hồi dần 2–3,5 giây, không ngắt đòn.** Đấu Quỷ đi từ 40 lên 1.132 máu trong khi vẫn đấm (45:21,5 → 45:24,9). Bình là một kho 100 năng lượng, mỗi ngụm tốn 22 và hồi khoảng 72% máu, tự đầy theo thời gian chứ không nhờ đánh (44:08,5). Vì vậy số ngụm phụ thuộc vào đồ đeo.
- **Tượng ven đường hồi đầy trong 0,1 giây** khi chạy ngang qua, không cần bấm (1:40,0, 24:23,0). Tượng cuối đứng ngay cửa hang trùm.

**Chỗ TARAE làm dở:** đòn trùm lấy 35–60% máu một lần là chuyện thường, 6 trong 8 trận tụt dưới 15%, có lúc còn 6 trên 1.041 máu (21:55), nhưng không ai chết vì bình quá mạnh. Mỗi sai lầm trở thành "tốn một ngụm". Đòn phản của Kiếm sĩ được dùng đúng **một lần** trong 11 phút, và lần đỡ thành công đó đi kèm mất 391 máu. Bài dạy lại là một thẻ nhỏ hiện ngay giữa lúc bị đánh (2:48,95). Đây là cảnh báo cho mọi game có đỡ đòn, kể cả Hồn Kiếm.

### 3.4 Quái thường và quái đầu đàn

- **Cỡ thân nói mức nguy hiểm.** Lính đông cao khoảng 7% màn hình, lính thường 15%, đầu đàn 20–27%. Nhân vật cao 13–18%. Nhìn đám đông là biết con nào phải lo (37:43, 38:37, 3:39, 28:31).
- **Mỗi nhóm có mồi và có phục binh.** Vài con đứng sẵn. Khi chạm trán, ít nhất ba con nữa chui lên sau lưng hoặc bên cạnh (26:51,5, 3:25,6). Trận đổi hướng mà không cần đông hơn.
- **Loài cố định theo chỗ, phụ tố đổi theo lượt.** Con khổng lồ ở vách đá lần lượt có hai phụ tố, hai phụ tố, hai phụ tố khác và không phụ tố nào (4:47, 15:36, 28:31, 42:42). Cách này rẻ mà vẫn có nét riêng từng nơi.
- **Xuất hiện có lý do.** Bụi đất, vết nứt đỏ, tia sét hay ngọn lửa hồn báo trước 0,2–1,7 giây tùy nơi (8:36,8, 39:45,5, 43:16,3). Không con nào hiện ra đột ngột.
- **Một thanh máu duy nhất** ở giữa phía trên, kèm viền đỏ quanh đúng con đang bị nhắm.

**Chỗ TARAE làm dở:** trong 13 phụ tố nhìn thấy tên, chỉ **hai** nhận ra được bằng mắt là vòng lửa nổ chậm và khiên bong bóng đỏ. Số còn lại là chữ cao 10–12 px trên nền đất, độ tương phản chỉ 1,8–3,3:1. Tinh nhuệ của thử thách ở nhà hoang không to hơn lính, nên cứ có vụ nổ là mất dấu (2:33, 25:36). Nó có nét riêng, nhưng nét đó nhỏ hơn khói bụi. Bài học: phụ tố nào không có hình riêng thì đừng làm.

### 3.5 Sự kiện và nhịp tuyến

**Nhịp của cả đoạn đường trước trùm đầu, đo ở bốn lượt:**

| | Số đo |
| --- | --- |
| Tỉ lệ đang đánh | 63–71% nếu tính theo thanh máu địch, 71–75% nếu nhìn bằng mắt |
| Nhặt đồ và xem túi | 7–8% |
| Chạy | 18–21% |
| Số trận | 12–14 |
| Độ dài trận, giá trị giữa | 11–17 giây |
| Quãng nghỉ giữa hai trận, giá trị giữa | 5–10 giây tùy cách đếm, dài nhất 9–19 giây |
| Có điều mới | Khoảng mỗi 22 giây, quãng trống dài nhất 56 giây |

**Bốn loại sự kiện phá nhịp, dùng chung một khung.** Biểu tượng trên bản đồ nhỏ, một phím, vòng sáng tỏa ra, tên sự kiện, một dòng việc, rồi cùng một tiếng báo xong. Quái đứng dậy trước khi dòng chữ hiện hết, nên không bao giờ phải chờ (37:58,9 → 38:01,0).

- **Rương nguyền**, 21–32 giây. Hạ đủ số quái, không đồng hồ. Xong thì ba hòm đặt quanh sân, chỉ chọn một (0:39,5). Chọn mất 1–2 giây mà không mở bảng nào. Nhưng ba hòm nhìn giống hệt nhau, tới gần mới hiện loại đồ, nên ba trong bốn lượt chỉ đọc một hòm rồi mở luôn.
- **Thử thách hai chặng.** Dọn tay sai 25–35 giây, một vạch nhỏ dưới tên sự kiện dâng theo số quái hạ. Vạch đầy thì tinh nhuệ rơi xuống đúng giây đó (2:25,0). Người chơi luôn thấy trước khi nào con lớn tới.
- **Khe nứt 60 giây.** Nắng tắt trong 0,6 giây, đường viền vàng vẽ xong ở giây 1,2, cảnh ổn định ở giây thứ 3 và tối hơn khoảng một phần tư. **Thanh tiến độ chính là món thưởng kế tiếp**: quả cầu hiện loại đồ và độ hiếm, dâng đầy theo số quái hạ. Bốn lượt được 5, 5, 3 và 5 món. Hết giờ vẫn là hoàn thành (6:03, 16:58, 30:05, 44:04). Người yếu vẫn vui, người mạnh vẫn có thứ để đuổi.
- **Miếu ban phước 60 giây.** Miếu hồng làm mỗi cú né hút quái lại và choáng. Miếu lục làm mỗi lần trúng đòn nổ ra xung quanh, kèm một đồng minh rắn. Phước không cộng số, nó **đổi một thói quen**. Thời lượng 60 giây vừa khít tới sự kiện sau. Đồng hồ có hiện ở hàng hiệu ứng, nhưng số chỉ cao 7–8 px.

**Chỗ TARAE làm dở:** khe nứt đổ ra 9–20 món, có lúc 23–24 nhãn cùng lúc. Người chơi chạy thẳng tới nhãn đỏ rồi bỏ hết phần còn lại (17:01, 30:09, 44:08). Màu độ hiếm đã lọc giúp rồi, nên nhãn xanh và vàng chỉ là rác. Tinh nhuệ của thử thách mất 28 giây với lớp này và 79 giây với lớp kia. Chơi lại lần hai gần như y hệt, vì chỉ phụ tố và đồ rơi thay đổi.

### 3.6 Trùm

**Hai trùm dạy hai cách nhìn.** Cóc dạy đọc *thân trùm*: không vẽ gì dưới đất, không miễn nhiễm. Pháp sư dạy đọc *mặt sàn*: sàn xám đen, nên vạch tím, vòng xanh và vết nứt đỏ gần như là màu duy nhất.

**Cảnh báo dài theo quãng đường phải chạy.** Đập tay 0,7 giây. Nhảy gần 0,75. Kiếm rơi theo vạch 0,95–1,15. Hơi độc 1,1. Chữ thập đỏ phủ cả màn 1,05–1,75. Nhảy xa 1,75. Vùng cảnh báo và vùng trúng là **cùng một hình**, chỉ sáng lên khoảng 8 lần khi đòn rơi (33:56,3 → 33:58,0).

**Bóng tối là khoảnh khắc đáng nhớ nhất, và là một câu đố:**

1. Khói tím bò vào khoảng 4 giây, kèm hai tiếng trầm báo trước. Mỗi trận có ba lần tối, hai lần đầu được báo như vậy ở cả bốn lượt.
2. Màn hình tắt trong 0,3–0,7 giây và tối 4–8 giây. Thanh máu trùm xám lại, đánh vào hiện chữ 면역 (miễn nhiễm).
3. Còn đúng một cột sáng. Đứng vào đó thì trùm lao tới, thanh máu đỏ trở lại.
4. Trùm quỳ xuống. Ba cửa sổ dài đúng 3,3 rồi 5,3 rồi 10,3 giây ở cả bốn lượt, và biểu tượng khiên cạnh thanh máu tắt đúng trong lúc đó. Chúng chiếm 8–17% thời gian trận nhưng cho 27–38% sát thương, tức nhanh gấp 2–3 lần.
5. Lần tối thứ ba ập tới ngay khi cửa sổ thứ hai đóng, **không khói, không tiếng**. Đó là câu hỏi kiểm tra bài đã học.

Mốc kích hoạt là 76–81% rồi 42–44% máu trùm, cả bốn lượt đều vậy.

**Nhiều đòn từ ít mảnh ghép.** Pháp sư chỉ có vạch tím, lưỡi kiếm rơi và tượng đứng. Từ ba thứ đó ra hàng rời, hành lang hai dãy, vòng tròn 17–20 tượng, rồi hành lang quét hai lượt. Giai đoạn cuối không dạy đòn mới mà chồng các đòn đã biết (36:26, 50:33).

**Đòn trước là mồi cho đòn sau.** Cóc thả 10–20 con nòng nọc nằm trên sàn hơn 10 giây. Cú nhảy hoặc lăn kế tiếp kích nổ những con nằm gần chỗ đáp, rồi 1–1,5 giây sau lan thành đợt nổ thứ hai (7:16,9, 7:50,6). Người chơi phải dọn sân chứ không chỉ né.

**Không cảnh giới thiệu, không thanh vỡ thế, không đòn kết liễu.** Trạng thái chỉ báo bằng màu thanh máu, tư thế và một biểu tượng khiên. Thanh máu hiện khi bước vào, đòn đầu của cóc luôn là cú đập tay dễ đọc (4 trên 4 trận). Tượng hồi máu đứng ngay cửa.

**Chỗ TARAE làm dở, và rất đáng tránh:**

- **Nhịp thứ hai tới khi tưởng đã xong.** Ba cú đau nhất của cóc, 48–59% máu, không đến từ cú đáp mà từ vòng sóng vàng quét ra sau đó 0,5–0,6 giây (18:31,75, 19:01,55, 45:21,3). Bóng đáp cũng chỉ hiện khoảng 0,2 giây trước khi chạm đất. Phải báo cả chỗ đáp lẫn nhịp sau.
- Cú thè lưỡi vươn nửa màn hình chỉ sau 0,4 giây, dùng cùng vòng xanh với cú nhảy 0,75 giây (30:58,1). Miệng cóc có lóe cam để phân biệt, nhưng 0,4 giây là quá ngắn để kịp nhìn.
- Bụi kiếm che nửa màn 2–3 giây, giấu luôn cảnh báo kế tiếp (36:27, 37:09).
- Trong bóng tối có lúc 6 giây liền cột sáng nằm ngoài khung hình, không có mũi tên và bản đồ nhỏ cũng không chỉ (10:25 → 10:31).
- Giáp Sĩ mất khoảng 65 giây cho 14% máu cuối, chậm hơn Đấu Quỷ 2,6 lần, một phần vì trùm dịch chuyển 11 lần trong trận.

### 3.7 Giao diện và cách dạy chơi

- **HUD tĩnh chiếm khoảng 8,7% màn hình** và nằm hết ở viền. Ở giữa chỉ có thứ tạm thời gắn với một vật.
- **Không có số sát thương.** Chữ bay chỉ dành cho ngoại lệ: né, miễn nhiễm, triệt tiêu. Người chơi vẫn biết đòn mạnh yếu nhờ tia lửa, thanh máu và tiếng.
- **Nâng cấp hiện ngay trên biểu tượng lớp.** Đeo bùa tăng khí từ 8 lên 10 thì HUD mọc thêm hai ổ trống (39:20 so với 43:00).
- **Dạy đúng lúc cần, và đợi người chơi làm xong.** Lần đầu có thể nối đòn, trận đấu chậm lại khoảng 1,7 giây tới khi bấm F (37:45,8). Bình máu được dạy y như vậy khi còn nửa máu (38:11,75). Thẻ dạy chỉ có một việc, một phím, một viền chạy như đồng hồ, và biến mất khi đã làm.

**Chỗ TARAE làm dở:** ô kỹ năng của Kiếm sĩ chớp trắng 178 lần trong 11 phút, gần như toàn chiêu nhỏ, nên thành tiếng ồn ở mép dưới. Dòng báo lỗi không nói lý do hiện 64 lần. Lời nhắc của miếu có độ tương phản khoảng 2,6:1, thẻ bình máu khoảng 2,1:1. Trúng đòn mất nửa thanh máu mà không có dấu hiệu nào xứng với cú đó, chỉ có viền đỏ khi dưới 30%. Biểu tượng đòn nối vẫn treo trên đầu sau khi đã dùng, trái với HUD. Mỗi lần mở túi đều lóe mã chữ thô `UI_General_Chat` trong một hai khung (0:44,65).

### 3.8 Đồ và phần thưởng

- **Từ lúc thắng tới lúc mạnh lên khoảng 8,5 giây**, chỉ 2 giây nằm trong bảng (38:26 → 38:34,6). Cả video mở túi 15 lần, tổng cộng khoảng một phút, giá trị giữa 3,7 giây.
- **Hai thẻ bằng nhau, đang đeo bên trái, món mới bên phải, cùng thứ tự dòng.** Người chơi quyết trong 0,2–0,5 giây, tức là chọn theo màu chứ không kịp đọc. Con số lớn chỉ có ở vũ khí, ngọc và bình, và có thể đánh lừa: bình 340 máu với 11 ngụm tốt hơn bình 794 máu với 4 ngụm (37:26).
- **Món đáng nhớ là món đổi một luật bằng một câu.** Ví dụ *đòn luôn trúng*, *luôn chí mạng khi địch đầy máu*. Trong 20 dòng đỏ đọc được chỉ 5 dòng làm vậy, 9 dòng chỉ là số. Phần còn lại cho hiệu ứng có sẵn kéo dài mãi.
- **Trùm trả công hai nhịp.** Đồ rơi ngay. Hồn trùm thì nằm lại, muốn hấp thụ lúc nào tùy mình: HUD tắt, 10 giây nghi lễ, một dòng truyện, một con số vĩnh viễn +50 máu tối đa (8:10 → 8:20). Thanh máu trên HUD cũng dài thêm một đoạn, còn đổi đồ thì không. Chỉ phần thưởng vĩnh viễn mới được thấy như vậy.

**Chỗ TARAE làm dở:** thẻ so sánh **không nói mình mất gì**. Năm lần đeo món hiếm hơn làm tụt máu tối đa mà không có dòng nào báo. Phong Thủy Sư mất khoảng 13% máu chỉ sau hai cú bấm (17:05 → 17:20). Món hiếm nhất đôi khi lại không có cột sáng, vì cột sáng đi theo tiền tố chứ không theo độ hiếm (46:51).

### 3.9 Hình ảnh và độ dễ đọc

- **Camera không xoay, nghiêng khoảng 42 độ, nhân vật cao 13–18% màn.** Gặp trùm không lùi mà còn sát hơn 5–10%. Điểm nhìn dịch khoảng 40% quãng từ nhân vật tới trùm để cả hai cùng trong khung. Cách này hỏng khi cóc nhảy: có lúc trùm ra hẳn ngoài màn (31:40, 45:20).
- **Đường đi được vẽ bằng độ sáng.** Lối đi sáng hơn hai bên 1,3–2,4 lần ở cả 9 khung đo (24:28, 6:36). Không cần mũi tên dưới đất.
- **Độ sáng đi theo kịch bản.** Ngoài trời 0,30, khe núi trước hang 0,365, hang cóc 0,18, giữa hai trùm sáng lại 0,33, sân pháp sư 0,15, bóng tối 0,04. Sáng, tối, sáng, tối hơn. Vì điểm ảnh rất sáng chỉ chiếm 0,7–1,8% màn hình nên hiệu ứng mới có chỗ để nổi.
- **Thế giới gần xám, độ bão hòa 0,13–0,31, mỗi vùng một tông.** Màu rực nhất dành cho nguy hiểm.
- **Biến một chỗ thành đấu trường mà không cần vật mới.** Khe nứt chỉ tắt nắng, phủ sương xanh đen và thêm một đường viền vàng (5:03,6).
- **Vệt máu tươi sống khoảng 6–7 giây.** Đủ để trận đấu trông nặng mà sàn không ngập.

**Chỗ TARAE làm dở:** xà gỗ, cây và bụi che nhân vật mà không mờ đi, mỗi lần 0,1–0,3 giây (17:38,5, 1:31). Hiệu ứng của chính người chơi là thứ che màn nhiều nhất. Màu nguy hiểm chỉ tách rõ với vệt trắng của Kiếm sĩ. Tím của Kiếm sĩ trùng tím của pháp sư, cam của Giáp Sĩ trùng cam của cóc, đỏ hồng của Đấu Quỷ gần trùng chữ thập đỏ.

### 3.10 Âm thanh, đo chứ không nghe

- **Trận đấu không to hơn lúc đi bao nhiêu.** Trùm cóc hơn 2,5–2,9 LU ở hai lượt, chỉ 0,4–0,7 ở hai lượt kia, vì hai bộ nhạc nền không cùng độ lớn. Tương phản thật nằm ở **khoảng lặng**: sau trùm đầu, nhạc tắt hẳn 16–27 giây, độ lớn rơi xuống khoảng −26 LUFS (8:08, 32:28).
- **Nhạc trùm vào ở ngưỡng cửa**, ngay sau một nhịp gần như im. Nhờ quãng im ngắn đó mà cú vào to thêm khoảng 11 LU trong 1–2 giây (6:38,8).
- **Đòn nặng khác đòn nhẹ ở dải trầm.** Nặng hơn 5–7 dB và dồn xuống dưới 100 Hz, không phải dài hơn. Tiếng đấm lệch khung sáng không quá 10 mili giây.
- **Cảnh báo lớn có một câu tiếng cố định.** Hai nốt trầm, bóng tối tới sau 3,8–4,3 giây, đúng ở cả 8 lần có báo.
- **Đạn nạp viên nào có tiếng tách viên đó**, nên mắt không phải rời trận đấu (30:08,7 → 30:11,1).
- **Mọi sự kiện kết thúc bằng cùng một tiếng.** Học một lần, dùng mãi.
- **Tiếng đánh gần như nằm chính giữa hai tai.** Một nửa số cú trúng lệch dưới 0,1–1 dB, kể cả khi cóc ở mép trái màn. Tai không giúp được gì về hướng nguy hiểm, và đó là cơ hội cho Hồn Kiếm.

**Chỗ TARAE làm dở:** cú đáp của cóc có tiếng muộn 75–180 mili giây so với hình, ở cả 7 lần đo. Tiếng tim đập báo máu thấp nằm cùng dải trầm với tiếng nổ, nên mất tăm đúng lúc cần. Có khoảng 45 giây tiếng hiệu ứng gần như mất hẳn ở một lượt (19:17 → 20:02), và nhạc trùm tự tắt hơn 60 giây khi trận dài hơn bản nhạc (49:50).

<a id="team"></a>
## 4. Đội làm game và người chơi thử nói gì

Phần này lấy từ phỏng vấn và bài chơi thử, không phải từ video. Các trang được đọc qua công cụ tóm tắt nên ở đây chỉ diễn lại ý.

- **Trùm được chơi thử bằng khối tạm trước.** Khi nhịp đánh đã vui và học được thì mới làm hình và dữ liệu thật ([3DMGame](https://en.3dmgame.com/original/2746), [Gaming World Media](https://gamingworldmedia.com/blog/inside-tarae-the-unbound)). Đây là thói quen đáng học nhất cho một đội nhỏ.
- **Bản sắc lớp là cơ chế khác nhau, không phải con số khác nhau** ([GameToc](https://www.gametoc.co.kr/news/articleView.html?idxno=112969)).
- **Hệ phức tạp được mở từng cái một** dọc theo cốt truyện: ngũ hành, bát quái, rồi âm dương ([Playforum](https://www.playforum.net/news/articleView.html?idxno=635871)).
- **Ba tháng giữa hai hội chợ được dành cho thông tin, không phải nội dung.** Sau Gamescom, lời chê nhiều nhất là không biết mình sắp hết máu. Bản G-STAR thêm thước đo máu và tài nguyên nổi cạnh nhân vật ([Inven Global](https://www.invenglobal.com/articles/28918/homework-from-gamescom-how-tarae-the-unbound-brought-answers-to-g-star), [Inven](https://www.inven.co.kr/webzine/news/?news=323559)).
- **Người chơi thử vẫn chê** ô hồi chiêu nằm quá xa chỗ đánh ([GameVu](https://www.gamevu.co.kr/news/articleView.html?idxno=62370)), vùng trúng rộng hơn hình ([Inven Global](https://www.invenglobal.com/articles/28928/tarae-the-unbound-a-familiar-yet-strikingly-different-action-rpg)), và pha bóng tối không có gợi ý nào ([KHGames](https://www.khgames.co.kr/news/articleView.html?idxno=310405)). Pha bóng tối cũng chính là pha được kể lại nhiều nhất.

<a id="today"></a>
## 5. Hồn Kiếm đang đứng ở đâu so với video

Phần này đọc từ code ở `ac2364c`, chưa chạy game để đo. Từ mục này trở đi viết trước khảo sát 12 mảng. Khi khác nhau, theo [master prompt](tarae-master-prompt.md) và [ghi chú bàn giao](tarae-handoff.md). Sau đó `main` đã xong đợt 3 của Võ phu.

**Bản đồ đã có nhịp giống TARAE, bãi thì chưa có gì để kể.** Tính theo tọa độ trong [`shore.ts`](../../src/world/shore.ts) và tốc độ 6,4 m/giây, hai bãi liền nhau cách 5–8 giây đi bộ. TARAE là 5–6 giây. Khoảng cách đúng rồi. Khác biệt nằm ở điểm đến: mỗi bãi có 4 con, luôn cùng loại, mỗi con một đòn, đứng đúng chỗ cũ. Bot săn được 936 XP mỗi giờ khi đi một mình ([playtest](playtest.md#hai-đường-săn)), tức khoảng 15 giây cho một bãi kể cả đi bộ. Trừ đi 5–8 giây đường thì trận chỉ còn 7–10 giây, bằng già nửa một trận của TARAE.

**Rất nhiều thứ đã nằm sẵn trong máy người chơi mà chưa dùng tới:**

| Đã có sẵn | Thế giới mở đang dùng | Chưa dùng |
| --- | --- | --- |
| Động tác trong `husk.glb`, `wisp.glb`, `brute.glb` | Đi, đứng, vung, đánh, chết | `hurt` và `stagger`. `WorldActor.pose` tự phát nếu máy chủ gửi tên động tác |
| Động tác trong `warden.glb` | `cleave`, `cleave_windup` | `cleave_back`, `leap`, `roar`, `summon`, `barrage`, `art`, `stagger` |
| Bảng cảm giác va chạm [`feel.ts`](../../src/engine/feel.ts) | Không | Khựng, rung, đẩy camera cho từng loại đòn |
| Mũi tên báo đòn ngoài màn [`beyond.ts`](../../src/render/beyond.ts) | Không | Toàn bộ. Chỉ `GameApp` của sân hồ gọi |
| Ba tính chất tinh anh [`traits.ts`](../../src/game/enemies/traits.ts) | Không | Hộ Hồn, Bạo Hồn, Ảnh Hồn, kèm màu và ký hiệu riêng |
| Bộ soạn nhạc theo tình huống [`music.ts`](../../src/audio/music.ts) | Không. `WorldApp` đặt âm lượng nhạc bằng 0 và cũng không gọi `sound.update` | Bốn trạng thái: yên, đánh, trùm, lặng |

Ba dòng đầu nghĩa là phần lớn cảm giác va chạm có thể thêm **mà không tải thêm một byte model nào**.

**Điều Hồn Kiếm đang làm hơn TARAE**, nên giữ và khoe:

- Vùng cảnh báo và vùng trúng dùng chung một hàm ([`telegraph.ts`](../../src/world/telegraph.ts)). Người chơi thử TARAE chê vùng trúng rộng hơn hình.
- Nhiều nhất ba quái vung gần và hai quái bắn vào một người. TARAE có lúc 15–19 con vây một chỗ.
- Có kiểu cảnh báo theo hoa văn và cảnh báo vàng cho người khó phân biệt màu.
- Rèn luôn thành công, lò rèn `gear` in rõ chỉ số trước và sau. TARAE giấu phần bị mất.
- Đỡ và né đều được trả công rõ: đỡ chuẩn, Tĩnh Thủy, phản đòn trong 4 giây.
- Bóng người chơi hiện qua vật che ([`worldCover.ts`](../../src/render/worldCover.ts), [`shade.ts`](../../src/render/actors/shade.ts)). TARAE để cây che mất nhân vật.

<a id="apply"></a>
## 6. Tám việc đáng làm, theo thứ tự

Chấm theo thang của [`feature-backlog.md`](../feature-backlog.md), mỗi cột 5 điểm: cảm giác, hình, rẻ khi chạy, gọn khi làm. Dưới 15 thì để lại.

| # | Việc | Học từ | Cảm giác | Hình | Rẻ | Gọn | Tổng |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Quái biết đau | 3.2 | 5 | 4 | 5 | 4 | **18** |
| 2 | Đòn của mình có sức nặng | 3.2 | 4 | 4 | 5 | 5 | **18** |
| 3 | Thạch Vệ có hai pha | 3.6 | 5 | 5 | 4 | 3 | **17** |
| 4 | Võ phu có vòng quyền và kình | 3.1 | 5 | 4 | 5 | 3 | **17** |
| 5 | Nghe và thấy nguy hiểm ngoài màn | 3.6, 3.10 | 5 | 3 | 5 | 4 | **17** |
| 6 | Trưởng bãi mang một dấu | 3.4 | 4 | 4 | 5 | 3 | **16** |
| 7 | Miếu ban phước 60 giây | 3.5 | 4 | 4 | 5 | 3 | **16** |
| 8 | Nhạc biết lúc nào nên im | 3.10 | 4 | 2 | 5 | 4 | **15** |

### 1 · Quái biết đau

- **Mười giây đầu:** chém Xác đuối, nó khựng và lùi nửa bước. Nhát thứ ba làm nó loạng choạng. Song Kình hay Phá Sơn làm Thạch quỷ chững lại.
- **Luật khởi điểm.** Nhát nhẹ: `hurt` 0,25 giây, đẩy 0,25 m, không ngắt đòn đang vung. Nhát ba hoặc kiếm nặng: `stagger` 0,6 giây, đẩy 0,8 m, ngắt đòn đang vung. Sau đó con quái đứng vững 1 giây, sau choáng là 1,3 giây. Hai số cuối lấy từ `STEADY_AFTER_HURT` và `STEADY_AFTER_STAGGER` của sân hồ. Các số còn lại là giả định để thử.
- **Sửa ở đâu:** `Zone.resolve` và `Zone.hit` trong [`zone.ts`](../../src/world/zone.ts), thêm trường `steady` vào `Mob`. Tên động tác và thời hạn đã có trong gói tin, nên **không đổi giao thức**.
- **Khi bốn người cùng đánh:** thời gian đứng vững tính theo con quái, không theo người. Nhờ vậy một nhóm không khóa cứng được nó. Thạch Vệ và Quỷ Môn không bị đẩy.
- **Phép thử có thể bác bỏ:** chạy `pnpm verify:world:balance` trước và sau. Nếu XP mỗi giờ tăng quá 10% hoặc hai tuyến lệch nhau quá 10%, quái đang bị khóa quá lâu.

### 2 · Đòn của mình có sức nặng

- **Mười giây đầu:** nhát ba và Song Kình đẩy camera một nhịp ngắn theo hướng đánh. Người đánh và con trúng đòn giữ dáng vài khung rồi đuổi kịp.
- **Luật khởi điểm.** Nhát thường không rung. Nhát ba đẩy 0,1 m, Song Kình 0,14 m, ra và về trong khoảng 8 khung. Quyền thường không rung. Giữ dáng 0,045 giây, bằng `stop` của đòn chí mạng trong `feel.ts`.
- **Không dừng đồng hồ.** Chỉ hoạt ảnh của hai thân bị giữ, vị trí và luật vẫn chạy. Điều này đúng với quy tắc *Hai người, một đồng hồ* trong [kế hoạch](plan.md).
- **Sửa ở đâu:** một bảng thuần `src/engine/worldFeel.ts` đọc `Effect`, đoạn camera trong `WorldView.draw`, `WorldActor.pose`. Tôn trọng cài đặt `shake`, `flashes`, `stops` đã có. Chỉ áp dụng cho đòn của chính mình.
- **Phép thử có thể bác bỏ:** quay lại 60 hình/giây rồi đếm khung như với video. Từ khung trúng tới lúc camera về chỗ không quá 10 khung.

### 3 · Thạch Vệ có hai pha

- **Mười giây đầu của pha hai:** còn nửa máu, nó gầm, đất quanh nó đỏ lên thành vòng tròn lớn. Đứng sát là trúng, lướt ra là thoát. Sau đó nó quét hai lượt trái phải thay vì một.
- **Luật khởi điểm.** Pha một giữ nguyên. Từ 50% máu thêm hai đòn đều lấy tâm là chính nó: vòng 7 m báo trước 1,25 giây, và nhát quét ngược báo trước 0,6 giây ngay sau nhát đầu. Xong chuỗi thì `stagger` 5 giây. Thời gian báo lấy theo cách của TARAE: vùng càng rộng báo càng lâu.
- **Sửa ở đâu:** `windup`, `threatened` và `telegraph` trong `telegraph.ts` đọc thêm `anim`, `Zone.enemyStep`, `Zone.strike`. Động tác có sẵn trong `warden.glb`. Vì tâm vùng luôn là thân trùm nên không cần gửi thêm tọa độ.
- **Khi có 20 người:** vùng tròn và cửa sổ choáng là chung, ai cũng thấy. Cần chạy lại `tests/world/warden.test.ts` vì thành tích *không trúng đòn* sẽ khó hơn.
- **Đừng lặp lỗi của TARAE:** không đòn nào rời màn hình, không hai đòn nào dùng chung một dấu hiệu với hai nhịp khác nhau.

### 4 · Võ phu có vòng quyền và kình

- **Mười giây đầu:** ba quyền trúng là Song Kình sáng lên lại. Đấm nhanh thì lao nhiều hơn. Đứng ngoài thì không có gì.
- **Luật khởi điểm.** Mỗi quyền trúng rút một phần hồi của Song Kình, tối đa một lần mỗi quyền và **có trần cho mỗi vòng**. Rút 0,45 giây không giới hạn được tính là tăng 13–25% sát thương, quá mức cho phép. Song Kình làm choáng thì trong 4 giây tiếp theo, quyền kế tiếp thành *quyền nối* với động tác `whirl` đã có. Đây là đòn nối của Đấu Quỷ trên đúng bốn nút hiện tại.
- **Không cần thanh mới.** Hồi chiêu đã hiện ở ô phi kiếm. Tiền lệ có sẵn: chiêu `flow` cũng rút hồi lướt khi chém trúng, `Zone.cut`.
- **Sửa ở đâu:** `Zone.cut`, `Zone.palms`, bảng `moves` trong [`callings.ts`](../../src/world/callings.ts), `prediction.ts`. Nằm sau cờ `classes`, thuộc **đợt 3** của [kế hoạch lớp](classes.md).
- **Phép thử có thể bác bỏ:** bài so tỉ lệ trong `tests/world/fist.test.ts` so Võ phu với Kiếm tu, giới hạn 0,9–1,1. Ra ngoài khoảng đó thì hạ sát thương Song Kình trước khi đụng vào nhịp.

### 5 · Nghe và thấy nguy hiểm ngoài màn

- **Mười giây đầu:** một Đèn ma giương đòn sau lưng, mép màn hiện mũi tên và có tiếng căng dần. Dưới 30% máu, viền màn sậm lại và có nhịp tim ở dải không trùng tiếng đánh.
- **Dùng lại:** lớp `Sight` trong `beyond.ts`, danh sách `WorldThreats.active` đã tính sẵn quái nào đang nhắm vào mình và còn bao nhiêu tick, ngưỡng `LOW_HEALTH` 0,3 đã có trong `Vitals.tsx`.
- **Sửa ở đâu:** [`worldThreats.ts`](../../src/render/worldThreats.ts), `worldView.ts` đoạn `feedback.drain`, `WorldApp.feedback`.
- **Bài học ngược từ TARAE:** đặt tiếng báo máu thấp *trên* dải trầm. Tiếng tim đập của họ bị tiếng nổ nuốt mất.

### 6 · Trưởng bãi mang một dấu

- **Mười giây đầu:** bãi 3 và bãi Bờ chuông 2 có một con to hơn hẳn, đeo một dấu nhìn là biết. Lần quay lại sau, dấu đó đã khác.
- **Luật khởi điểm.** Một trưởng bãi mỗi tuyến. Cỡ 1,2 lần, HP 2,4 lần, sát thương 1,35 lần theo bảng `ELITE`. Dấu luân phiên theo lần mọc lại, không ngẫu nhiên. Bản đầu chỉ có hai dấu nhìn ra được: **Hộ Hồn** có vòng vàng che đồng bọn, **Bạo Hồn** để lại vòng cam 3,2 m nổ sau 1,3 giây.
- **Chỗ gắn:** trường `style` đã nằm trong gói tin của mọi thực thể. Quỷ Môn đang dùng nó để báo mở cửa. Trưởng bãi dùng `aegis` hoặc `volatile` là đủ.
- **Phần thưởng:** giữ 1 tro và 1 XP như quái thường cho tới khi đo xong. Hai tuyến phải có số trưởng bãi bằng nhau.
- **Đừng lặp lỗi của TARAE:** không thêm dấu nào chỉ tồn tại bằng chữ.

### 7 · Miếu ban phước 60 giây

- **Mười giây đầu:** chạm miếu nhỏ ven đường, biểu tượng bay lên đầu, một câu hiện 3 giây. Từ lúc đó mỗi cú lướt kéo quái lại gần và làm chúng khựng.
- **Luật khởi điểm.** Mỗi tuyến một miếu, 60 giây, nghỉ 3 phút cho từng người. Hai phước: *Gió Trúc* kéo quái trong 4 m khi lướt xuyên qua. *Chuông Vọng* phát một vòng 3 m khi mình trúng đòn. Cả hai đổi thói quen, không cộng chỉ số.
- **Cần thêm:** một trường tùy chọn trong `Frame`, thêm vào cuối. Không cho phước chồng nhau, không dùng trong giao đấu và phụ bản.
- **Làm sau việc 1**, vì kéo và khựng chỉ có nghĩa khi quái biết đau.

### 8 · Nhạc biết lúc nào nên im

- **Mười giây đầu:** đi giữa hai bãi có tiếng sáo thưa. Vào trận thì trống dày lên. Thạch Vệ ngã xuống thì **mười lăm giây không có nhạc**.
- **Dùng lại:** `Composer` nhận một `Scene` gồm bảy trường, không phụ thuộc sân hồ. Chỉ cần một hàm thuần đổi `Frame` thành `Scene`.
- **Sửa ở đâu:** `src/audio/music.ts` thêm `sceneOfWorld`, `Soundscape.update` nhận `Scene`, `WorldApp` bỏ số 0 ở `setVolumes`. Cài đặt âm lượng nhạc đã có.
- **Bài học ngược từ TARAE:** thử trận dài hơn bản nhạc, vì nhạc trùm của họ tự tắt giữa trận.

### Để lại, và vì sao

| Ý | Lý do chưa làm |
| --- | --- |
| Khe nứt 60 giây với thanh tiến độ là món thưởng | Ý hay nhất về sự kiện, nhưng cần khu riêng, quy tắc thưởng và thử bốn người. Làm sau việc 1, 6 và 7 |
| Trận sư với vùng đặt trước và chiêu xuyên qua | Đúng vai của **đợt 4**. Ghép được bằng hai nút: đặt trận, rồi nét phù xuyên trận thì đổi dạng. Cần kế hoạch riêng |
| Nhát vọng cho Kiếm tu, trúng lại chỗ cũ sau nửa giây | Hợp tinh thần phi kiếm, nhưng phải chia lại sát thương nhát ba. Đi cùng lần chỉnh lớp kế tiếp |
| Quỷ Môn thua vẫn có phần nhỏ theo số lớp đã phá | Rẻ, chỉ sửa `endGate`. Đụng tới kinh tế nên cần chủ dự án quyết |
| Bóng tối và cột sáng | Nên để cho một boss phụ bản. Ngoài bãi chung, tối màn của người này là vô lý với người kia |

<a id="avoid"></a>
## 7. Không lấy

- **Bình máu mạnh và tự đầy.** Nó biến mọi đòn trùm thành thuế. Hồn Kiếm hồi máu bằng hồn, tức bằng việc hạ quái, và cách đó dạy đúng điều cần dạy.
- **Chỉ số ngẫu nhiên và đống đồ rơi.** Trái luật rèn công bằng. Video cũng cho thấy người chơi bỏ lại gần hết.
- **Số nút của TARAE.** Mỗi lớp của họ có bảy nút. Cảm ứng của mình có bốn và đã dùng hết. Chiều sâu phải đến từ *khi nào* bấm, như đòn nối.
- **Thanh chiêu cuối tự đầy theo giờ.** Nó bị quên, bị để dành, hoặc mất oan.
- **Máu me và xác.** Hồn Kiếm dùng mực và tro.
- **Tên, nhân vật, chữ, nhạc, hoa văn của TARAE.** Chỉ học nguyên tắc.

<a id="roadmap"></a>
## 8. Lộ trình và ba PR đầu

| Chặng | Gồm | Người chơi thử được gì | Đi tiếp khi |
| --- | --- | --- | --- |
| **1 · Đòn có sức nặng** | Việc 1, 2, 5, 8 | Đi một vòng tuyến Tây, tắt tiếng vẫn thấy đòn trúng, tắt hình vẫn biết có đòn sau lưng | XP mỗi giờ hai tuyến lệch không quá 10%, ngân sách hình không đổi |
| **2 · Lớp có vòng riêng** | Việc 4, màn chọn lớp, hoạt ảnh Võ phu, rồi Trận sư | Người mới nói được một câu về lớp mình sau 5 phút | Ba lớp lệch XP mỗi giờ không quá 10% |
| **3 · Bãi có chuyện** | Việc 3, 6, 7, sau đó là khe nứt | Hai chuyến 20 phút liên tiếp không giống nhau | Thạch Vệ thua thì người chơi nói được vì sao thua |

Ba PR đầu, đủ nhỏ để xem trong một buổi:

1. **`feel`: quái giật mình và lùi.** `Zone.resolve`, trường `steady`, bài thử mới `tests/world/feel.test.ts`: một nhát nhẹ không ngắt đòn, nhát ba ngắt, bốn người đánh liên tục thì quái vẫn ra được đòn. Đo `verify:world:balance` trước và sau.
2. **`feel`: camera và giữ dáng.** `worldFeel.ts`, `WorldView`, `WorldActor`. Bài thử thuần cho bảng cảm giác. Kiểm tra cài đặt giảm rung và giảm chuyển động.
3. **`feel`: mũi tên ngoài màn và máu thấp.** Dùng lại `Sight`. Kiểm tra sáu cỡ màn hình bằng `scripts/verify/world-layout.mjs`.

**Về cờ.** Hiện cờ được gắn theo từng nhân vật và chỉ có hiệu lực khi có `realm`. Phản ứng của quái là chuyện chung của cả vùng, nên PR đầu cần một công tắc ở mức vùng, truyền vào `Zone` từ `Region`. Đây là phần việc mới duy nhất về hạ tầng.

**Kịch bản thử năm phút.** Tạo Kiếm tu mới, đi Bãi trúc 1 đến 3, rồi làm lại với công tắc bật. Hỏi đúng ba câu: nhát nào nặng nhất, con nào định đánh mình, vì sao mình mất máu. Nếu câu trả lời không rõ hơn lượt đầu thì dừng ở PR 1.

<a id="owner"></a>
## 9. Chủ dự án cần quyết

1. **Bật cho ai?** Việc 1, 2, 5 và 8 làm thay đổi bản đang chạy. Mặc định đề xuất: để sau cờ, bật ở máy phát triển trước.
2. **Tài nguyên cho lớp.** TARAE dựa hẳn vào tài nguyên riêng từng lớp. Luật của mình là *không có thanh mana thứ hai*. Mặc định đề xuất: giữ luật, dùng hồi chiêu và ô kiếm sẵn có như ở việc 4.
3. **Quỷ Môn thua có được gì không?** Mặc định đề xuất: từ lớp hai trở lên nhận mức của lượt đến muộn, 20 XP và 4 tro.
4. **Thạch Vệ khó hơn có làm hỏng dấu *không trúng đòn* đã phát không?** Mặc định đề xuất: dấu cũ giữ nguyên, ghi thêm phiên bản.

<a id="unknown"></a>
## 10. Chưa biết

- Chưa ai nghe âm thanh của video, chỉ đo.
- Chưa chạy Hồn Kiếm để quay lại và đếm khung như đã làm với TARAE. Các số của Hồn Kiếm ở đây đọc từ code hoặc lấy từ báo cáo cũ của bot.
- Vì sao nhạc bị tắt ở thế giới mở: không thấy lý do nào được ghi trong tài liệu.
- TARAE: hai màu vòng cảnh báo có đòi hai cách đáp khác nhau không, chữ 상쇄 nghĩa chính xác là gì, đa số phụ tố làm gì, sự kiện có thể thất bại không. Không ai mở trang kỹ năng.
- Các con số khởi điểm ở mục 6 là để thử, trừ những số ghi rõ nguồn.
