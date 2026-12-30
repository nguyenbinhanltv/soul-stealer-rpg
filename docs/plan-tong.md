# Plan tổng Hồn Kiếm

Cập nhật ngày 29/12/2026, theo `main` tại `2b65cdb`. **Chủ dự án đã duyệt toàn bộ plan ngày 29/12/2026.** Mọi câu ở mục 7.2 làm theo đề xuất. Các bước được tự merge và deploy khi CI xanh.

File này gộp kế hoạch chính, concept chiêu và động tác, và phần UI Hub thành một. Đây là bản duy nhất còn hiệu lực cho chương trình này.

| Bạn muốn | Đọc |
|---|---|
| Nắm toàn bộ trong vài phút | Mục 1 |
| Biết từng chế độ có gì, luật gì | Mục 2 |
| Biết làm gì trước, làm gì sau | Mục 3 |
| Xem chi tiết kỹ thuật từng phần | Mục 4 |
| Xem chiêu, hiệu ứng, động tác từng khung hình | Mục 5 |
| Xem hiện trạng, rủi ro, lỗi có sẵn | Mục 6 |
| Trả lời câu hỏi | Mục 7 |
| Kiểm tra khi nghiệm thu | Mục 8 |

**Từ dùng trong file**

- **Đợt**: một chặng có kết quả chơi được. **Phase**: một mảng việc. **Bước**: phần việc nhỏ nhất, có mã như `1a`, `Hb`.
- **Đo được**: đọc từ code, file GLB, số đo có sẵn trong repo, hoặc mô phỏng tôi đã chạy. **Đề xuất**: số để bắt đầu, sẽ chỉnh khi chơi thử.
- **f**: khung hình, 60 f mỗi giây.
- **Cỡ**: S là một PR nhỏ, M là 1–2 PR, L là 3–5 PR, XL là từ 6 PR. Đây là ước lượng theo số file bị chạm, không phải cam kết thời gian.

---

## 1. Tóm tắt

### 1.1 Đích đến

Ba chế độ chính, dùng chung **một nhân vật, một tài khoản, một giao diện và một bộ chiêu**.

| Chế độ | Sức mạnh tính theo | Hiện nay | Việc lớn nhất |
|---|---|---|---|
| **Tháp Vô Hạn** | Chuẩn, như nhau cho mọi người cùng lớp | Đang chạy, chỉ có Kiếm Sĩ | Đưa Võ phu và Trận sư vào, thêm mùa và Tầng Kiếp |
| **Thế Giới Mở** | Cảnh giới, chỉ số, trang bị | Đang chạy, phần lớn tính năng tắt cờ | Cho cảnh giới trọng lượng thật, có nơi khó hơn và món đáng cày |
| **Võ Đài 1v1** | Lấy từ Thế Giới Mở | Có code tỉ thí, đang tắt cờ | Thành chế độ riêng, vào từ sảnh, ghép người gần sức nhau |

Phần dùng chung:

- **Ngôn ngữ:** tiếng Việt và tiếng Anh, đổi ngay khi đang chơi.
- **Giao diện:** một sảnh ba thẻ, một HUD, sáu nhóm trang ở cùng vị trí. Lấy Hub II của Thế Giới Mở làm chuẩn.
- **Tài khoản:** một nguồn dữ liệu trên server. Khách vẫn chơi Tháp được khi không đăng nhập.
- **Chiêu:** Q áp sát, E đặc trưng, R chiêu lớn, F kết liễu, cho cả ba lớp. Kiếm Sĩ giữ nguyên style hiện tại.
- **Động tác:** 52 clip cần dựng, gồm 10 clip chiêu, 24 clip nền mới, và 18 clip mà Võ phu và Trận sư đang mượn của Kiếm Sĩ.
- **Đồ họa map:** năm bước làm được ngay. Bước thứ sáu cần asset hoặc ảnh tham chiếu.

### 1.2 Sáu đợt

Mỗi đợt dừng ở một bản dùng được. Bạn duyệt xong đợt này mới sang đợt sau.

| Đợt | Bạn nhận được gì | Mở cho người chơi | Ước lượng |
|---|---|---|---|
| **1. Nền chung** | Ba chế độ có tên, bộ khung ngôn ngữ và giao diện sẵn sàng, có số đo mốc | Tên mới | 8–14 PR |
| **2. Đấu 1v1 trên máy thử** | Từ sảnh vào thẳng trận 1v1, dùng cảnh giới và đồ của mình | Chưa mở, chỉ chạy trên máy thử | 14–23 PR |
| **3. Một giao diện, hai ngôn ngữ, một tài khoản** | Đổi chế độ không phải học lại. Chơi được trọn bằng tiếng Anh. Đổi máy không mất tiến trình Tháp | Ngôn ngữ → Hub → tài khoản → trang bị và cảnh giới → Võ Đài không tính hạng | 31–51 PR |
| **4. Chiêu và động tác mới** | Q/E/R/F cho ba lớp trong Thế Giới Mở, mỗi lớp có dáng riêng | Q/E/R/F, từng lớp một | 26–43 PR |
| **5. Cày sâu và map đẹp hơn** | Có nơi khó hơn, món đáng nhớ, trùm mới, cảnh đẹp hơn | Từng nhóm một cờ, chợ cuối cùng | 17–29 PR |
| **6. Xếp hạng, mùa, ba lớp trong Tháp** | Mùa đầu tiên cho Tháp và Võ Đài, cùng ngày | Võ Đài xếp hạng, rồi mùa đầu tiên | 24–38 PR |

Tổng khoảng 120–198 PR (tính XL là 6–9 PR). Đây là chương trình lớn, nên giá trị nằm ở chỗ **dừng ở đợt nào cũng có một bản hoàn chỉnh**.

### 1.3 Cần gì từ bạn

Plan đã được duyệt và mọi câu hỏi làm theo đề xuất (mục 7.2). Bạn vẫn đổi được bất kỳ câu nào trước khi bước liên quan bắt đầu.

**Ba câu ảnh hưởng nhiều nhất** là 25, 26 và 28. Chúng quyết định cày cuốc có ý nghĩa tới đâu khi vào Võ Đài.

**Việc chỉ bạn làm được**

| Việc | Cần trước |
|---|---|
| Rủ một người bạn đấu thử bản tỉ thí hiện có trên máy thử | Bước Va |
| Đặt sao lưu cơ sở dữ liệu ra ngoài máy chủ. Hiện chỉ có một máy, hỏng đĩa là mất dữ liệu | Bước 2b, vì lúc đó Tháp cũng lưu ở đây |
| Đưa điện thoại thật để thử | Đợt 4 |
| Người chơi thử. Riêng Võ Đài cần ít nhất 30 trận người thật | Đợt 6 |
| Người trực, người kiểm duyệt và nơi nhận báo động | Mở bang và chợ, bước Wa-2 |
| Asset hoặc ảnh tham chiếu cho map | Bước 5f |

### 1.4 Rủi ro lớn nhất

| Rủi ro | Cách giữ an toàn |
|---|---|
| Mỗi vùng chỉ có 4 chỗ. Hai chế độ chính không sống được với sức chứa này | Võ Đài dùng phòng riêng. Đo sức chứa (bước 0b) trước khi mở Võ Đài cho mọi người |
| Merge vào `main` là lên production ngay | Mọi phần mới nằm sau cờ, mặc định tắt. Cờ chỉ mở khi đạt checklist (mục 3.4) |
| Cảnh giới cộng sức mạnh làm lệch cân bằng đã đo. Bốn trên chín cặp lớp trong tỉ thí đã lệch sẵn | Trần 2.000 Lực chiến, chạy lại bộ cân bằng, chỉnh xong mới mở xếp hạng |
| Lượt vẽ ở mức thấp đã 75 trên trần 80 | Bước 5a giảm trước, rồi mới thêm hiệu ứng và chi tiết map |
| Gộp dữ liệu làm mất save cũ | Chỉ thêm bảng, có xem trước, có hoàn tác, save trên máy luôn còn |

### 1.5 Chỗ lệch đã sửa khi gộp

Khi đặt các phần cạnh nhau, tôi thấy bảy chỗ không khớp hoặc bị sót và đã chỉnh:

1. **Màu đòn của đối thủ.** Vệt chém của Kiếm Sĩ đối địch vẫn màu xanh như của mình. Lỗi này từng xếp cùng đợt làm chiêu, tức là sau khi Võ Đài đã mở. Nay sửa ngay ở bước Va.
2. **Bản mẫu Hub mới vẽ hai thẻ chế độ.** Thêm bước H0 để vẽ nốt sảnh ba thẻ, HUD 1v1 và trang kết quả trước khi viết code.
3. **Giao diện Võ Đài (Ve)** từng xếp sau khi mở. Nay làm trong đợt 3, trước khi mở. Bảng hạng đi cùng bước Vd.
4. **Sao lưu ngoài máy chủ** chưa nằm trong plan. Nay là điều kiện trước bước 2b.
5. **Đo sức chứa** từng chỉ là một câu hỏi. Nay là bước 0b.
6. **Phase 3 từ cỡ L thành XL.** Cộng cỡ của năm bước bên trong thì L là quá thấp.
7. **Cổng Tháp ở Bến Đèn** đã chốt ở quyết định 17 nhưng chưa có bước nào nhận. Nay nằm ở bước 6c.

---

## 2. Ba chế độ và luật chung

**Tên ba chế độ**

| Tiếng Việt | Tiếng Anh | Trước đây |
|---|---|---|
| Tháp Vô Hạn | Infinite Tower | Nút `Begin`; trong code là "pond", trong tài liệu là "sân hồ" |
| Thế Giới Mở | Open World | "Thế giới mở" |
| Võ Đài *(tên tạm, câu 29)* | Arena | "Tranh đèn", tỉ thí trong bãi ở Băng Hồ |

Không dùng tên "Luận Kiếm" cho PvP, vì Tháp đang dùng tên này cho phần đấu lại trùm.

### 2.1 Mỗi chế độ có một việc riêng

| | Tháp Vô Hạn | Thế Giới Mở | Võ Đài 1v1 |
|---|---|---|---|
| Người chơi muốn biết | Tôi đánh giỏi tới đâu? | Nhân vật của tôi mạnh tới đâu? | Tôi và nhân vật của tôi có thắng người khác không? |
| Sức mạnh | **Chuẩn**, như nhau cho mọi người cùng lớp | **Cảnh giới, chỉ số, trang bị** | **Lấy từ Thế Giới Mở** |
| Thứ tích lũy | Kiếm, hồn, phước lành trong lượt, hết lượt thì mất | Vĩnh viễn | Điểm hạng theo mùa |
| Thước đo | Tầng cao nhất | Võ cảnh và Lực chiến | Hạng |
| Một lần chơi | 12–24 phút | 10–40 phút | 3–4 phút (đề xuất) |
| Phần thưởng | Trang trí, danh hiệu, tro có trần | Mọi thứ làm nhân vật mạnh lên | Như Tháp |
| Hiện trạng | Đang chạy công khai | Đang chạy, phần lớn tính năng tắt cờ | Có code, đang tắt cờ, phải đi tới Băng Hồ mới đấu được |

**Luật quan trọng nhất:** sức mạnh vĩnh viễn chỉ kiếm được ở Thế Giới Mở. Tháp và Võ Đài không bán đường tắt, nên người chỉ thích một chế độ không bị ép chơi chế độ khác.

### 2.2 Sức mạnh nhân vật hiện nay (đo được)

- **Cảnh giới chưa cộng HP hay sát thương.** Nó chỉ mở tính năng và đổi danh xưng. Tài liệu cũ cố ý chọn như vậy. Muốn PvP tính theo cảnh giới thì phải đổi luật này (câu 25).
- **Nhân vật đủ đồ mạnh gấp khoảng 1,4 lần nhân vật mới**, tính bằng HP nhân lực. Công thức chế tạo cho khoảng 1,2 lần. Hai món +9 cho thêm khoảng 1,14 lần.
- **Tám mốc mở sức mạnh dừng ở 12.000 tu vi**, khoảng 20 ngày nếu chơi 40 phút mỗi ngày. Từ đó tới cảnh cuối (108.000, khoảng 180 ngày) chỉ còn nâng cấp đồ.
- **Chín bãi săn chỉ có một độ khó.** Nhân vật mạnh lên không có chỗ mới để dùng sức.

**Chênh sức mạnh bao nhiêu thì trận 1v1 còn đáng đánh?** Tôi cho người chơi giả lập có sẵn trong repo đấu khoảng 9.800 trận, một bên được tăng sức mạnh.

| Bên mạnh hơn | Thắng khi hai bên cùng tay nghề | Thắng khi tay nghề kém một bậc |
|---|---|---|
| Bằng nhau | 47–52% | 22–25% |
| Hơn 5% | 52–75% | 45–46% |
| Hơn 10% | 56–79% | 45–54% |
| Hơn 20% | 64–88% | 48–64% |
| Hơn 42% (đủ đồ gặp người mới) | **74–98%** | 62–79% |

Hơn khoảng 10% sức mạnh đã bù được một bậc tay nghề. Vì vậy Võ Đài phải ghép người có sức mạnh gần nhau, nếu không trận đấu được quyết định trước khi bắt đầu. Mỗi ô có 210–249 trận, sai số 2–7 điểm phần trăm. Hai bên luôn cùng lớp. Cột đầu gồm cả ba lớp, cột sau chỉ thử Kiếm Sĩ. Đây là máy đánh với máy, chưa phải người thật.

### 2.3 Tháp Vô Hạn

**Luật cân bằng:** mọi lượt trong Tháp dùng bộ chỉ số chuẩn của lớp. Không tính cảnh giới, đồ, chỉ số hay XP của tài khoản. Lượt xếp hạng hiện nay **đã đúng luật này**; việc cần làm là khóa nó bằng test. Kiếm Đường có XP riêng nhưng chỉ dùng để tập, không vào bảng điểm.

Vũ khí khởi đầu mở bằng dấu quyết đấu (Khai Phong) được giữ, vì mỗi cách khởi đầu đều có được có mất.

| Đã có | Còn thiếu | Đề xuất | Bước |
|---|---|---|---|
| Sóng vô tận, bốn mùa, năm trùm, tám phước lành, Huyết Thệ, điềm báo | Chỉ có Kiếm Sĩ | Ba lớp, mỗi lớp một bộ chỉ số chuẩn và phước lành riêng | 4e |
| Bảng điểm toàn thời gian, tuần, ngày, có kiểm chứng | Chưa phân theo lớp | Bảng chung và ba bảng theo lớp. Máy chơi thử của ba lớp lệch nhau tối đa 10% số tầng | 4e |
| Thử thách mỗi ngày | Không có mục tiêu dài hơn một tuần | **Mùa 8 tuần**, chung lịch với Võ Đài, thưởng trang trí theo mốc tầng | 6c |
| Huyết Thệ từ sóng 9 | Người giỏi phải chơi lại 20 phút dễ mới tới đoạn khó | **Tầng Kiếp**: vượt tầng 25 thì được bật từ một đến ba luật khó khi bắt đầu, có bảng riêng | 6c |
| "Wave" không có hình ảnh của một tòa tháp | Tên mới chưa khớp nội dung | Gọi mỗi sóng là một **tầng**, cứ năm tầng là tầng trùm. Chỉ đổi chữ, không đổi luật | 0 và 1b |
| Kỷ lục lưu trong trình duyệt | Đổi máy là mất phần lớn | Hồ sơ Tháp theo tài khoản | 2b |

### 2.4 Thế Giới Mở

Phần lớn vòng cày **đã có code nhưng đang tắt**. Production chỉ bật cảnh giới và ba lớp. Phần đang tắt mở dần ở Wa-1 và Wa-2.

| Nhóm | Đã có code, đang tắt cờ |
|---|---|
| Trang bị | Hai ô (vũ khí, bùa), bốn món, rèn tới +9 luôn thành công, hai nét khắc, thẻ so sánh |
| Nội dung | Sáu chương truyện, hai phụ bản (12 và 30 phút), năm trùm phụ bản, ba nghề, thú, tự săn |
| Xã hội | Bang, tìm nhóm, chợ, trao tay, thư dạy |
| Sở trường | Ba hướng chuyên tu, mỗi bộ chọn một |

| Còn thiếu | Đề xuất | Lấy gì từ TARAE | Bước |
|---|---|---|---|
| Cảnh giới không có trọng lượng | Mỗi cảnh cộng **+1% lực và +1,5% HP**. Tới Quy Chân là +9% và +13,5%, tức mạnh thêm khoảng 24% | Chỉ phần thưởng vĩnh viễn mới làm thanh máu dài ra | Wb |
| Sau cảnh IV không có nơi khó hơn | **Ải săn theo cảnh**: ba bậc Thường, Hiểm (từ cảnh IV), Cực (từ cảnh VII). Phòng riêng cho 1–4 người, dùng lại map và hệ phòng của phụ bản | Hai chuyến liên tiếp không giống nhau | Wc |
| Hai ô đồ, không có món đáng nhớ | Bốn ô: vũ khí, bùa, thêm **áo** và **ngọc**. Hai ô mới đổi cách đánh, gần như không cộng số. Mỗi trùm có một **dị bảo** cố định, đổi một luật đánh bằng đúng một câu | Món đáng nhớ là món đổi luật, không phải món cộng số | Wd |
| Hạ trùm xong không có gì riêng của trùm đó | **Hồn trùm**: lần đầu hạ mỗi trùm được hấp thụ hồn, **+1% HP** vĩnh viễn, kèm một đoạn nghi lễ ngắn bỏ qua được | Trùm trả công hai nhịp: đồ ngay, hồn lúc nào tùy mình | Wd |
| Thẻ so sánh chỉ có ở lò rèn | Dùng cùng thẻ đó khi nhặt và khi thay đồ, luôn ghi rõ **mất gì** | TARAE giấu phần bị mất, ta làm ngược lại | Wd |
| Ít trùm so với Tháp | Đưa **Giao Long, Vạn Cốt, Cửu Vĩ Hồ** từ Tháp sang làm trùm phụ bản. Model và động tác đã có, chỉ viết lại luật đánh cho server | Mỗi trùm dạy một cách nhìn khác nhau | We |
| Đường săn ít bất ngờ | **Khe nứt 60 giây**: thanh tiến độ chính là món thưởng kế tiếp, không rơi đống đồ | Sự kiện hay nhất trong video | We |
| Không có bảng xếp hạng | Bảng võ cảnh và bảng thời gian phụ bản | – | We |

**Giữ nguyên, không lấy từ TARAE:** chỉ số ngẫu nhiên trên đồ, đống đồ rơi, bình máu tự đầy, thanh chiêu cuối tự đầy theo giờ. Rèn vẫn luôn thành công và không rớt cấp.

**Giới hạn của video:** người chơi trong video không mở trang kỹ năng, lò rèn hay bản đồ lớn. Phần trang bị ở trên lấy từ các lần nhặt và so đồ. Số ô, giá và nhịp rèn là đề xuất của tôi, dựa trên hệ đang có.

**Áo và ngọc không thêm hình khối vào model.** Võ phu chỉ còn 463 tam giác dưới trần, nên áo đổi màu và hoa văn vải, ngọc đổi ánh sáng trên vũ khí.

### 2.5 Võ Đài 1v1

**Đã có và dùng lại được:** phòng đấu riêng do server quyết định, đếm ngược 5 giây, lời mời, cờ mở cho người lạ, xử lý mất mạng 30 giây, bảo hộ sau trận, 12 trận gần nhất, đấu giữa ba lớp, và máy đấu giả lập để cân bằng.

**Chỉ số vào trận như thế nào (đề xuất)**

| Từ Thế Giới Mở | Trong Võ Đài |
|---|---|
| HP tối đa | HP trận = 200 × (HP nhân vật ÷ HP gốc của lớp) |
| Lực | Sát thương gốc của lớp × lực ÷ 100 |
| Tốc | Rút ngắn phần thu đòn. **Không** rút ngắn phần báo trước, để đòn nào cũng né kịp |
| Cảnh giới | Đã nằm trong HP và lực, không cộng lần hai |
| Nét khắc, dị bảo | Có tác dụng. Món nào lệch quá thì có số riêng cho PvP, ghi rõ trên thẻ |
| Tư thế | Dùng khi có chiêu gây choáng, ở bước Vf |
| Thú, phước, đồ dùng một lần | Không mang vào |

Ba lớp vẫn vào trận với cùng HP gốc như hiện nay, rồi mới nhân với phần nhân vật tự kiếm được. HP gốc giảm từ 300 xuống 200 để đấu được nhiều hiệp: với 300 HP, máy đấu ngang sức trung bình 79–116 giây một trận. Bước Vb đã đo mức 200: 34–42 giây giữa hai người mới, 101–113 giây giữa hai người giỏi ([bảng](mmorpg/classes.md#cân-bằng-trong-võ-đài)).

| Còn thiếu | Đề xuất | Bước |
|---|---|---|
| Phải đi bộ tới Băng Hồ, chiếm một trong bốn chỗ của vùng | Phòng Võ Đài riêng, vào thẳng từ sảnh, không chiếm chỗ của Thế Giới Mở | Va |
| Trận bỏ qua cảnh giới và đồ | Bảng quy đổi ở trên. Hết giờ thì so **phần trăm** HP còn lại, vì hai bên không còn cùng HP | Vb |
| Không có ghép trận | Hàng chờ theo điểm hạng và Lực chiến: lệch tối đa 5%, sau 20 giây nới tới 10%. Rộng hơn thì chỉ đấu khi cả hai đồng ý, có ghi rõ mức chênh | Vc |
| Một trận một hiệp | Thắng 2 trong 3 hiệp, mỗi hiệp tối đa 90 giây. Giữa hai hiệp nghỉ 8 giây và được đổi bộ | Vc |
| Bước ra khỏi vòng là thua ngay | Mép vòng giữ người lại, như trận giữ đèn | Vc |
| Không có xếp hạng | Điểm Elo, năm trận đầu tính gấp đôi, mùa 8 tuần, bảng chung và bảng theo lớp. Bên mạnh hơn thắng thì được ít điểm hơn | Vd |
| Dễ bắt tay cày điểm | Cùng một đối thủ chỉ tính điểm ba trận mỗi ngày. Bỏ trận liên tiếp thì khóa hàng chờ tăng dần. Cần tài khoản đã liên kết và từ 480 tu vi | Vd |
| Vắng người thì không có ai để đấu | **Đấu bóng**: máy điều khiển bộ đồ của một người chơi khác. Không tính hạng | Vc |
| Không xem lại được | Trang kết quả ghi đòn nào trúng, đỡ được bao nhiêu, chênh Lực chiến bao nhiêu | Ve |
| Muốn đấu vui với bạn chênh cấp | Mời riêng có thêm lựa chọn **Cân bằng**: cả hai dùng chỉ số chuẩn như luật cũ. Không tính hạng | Vc |

**Lực chiến** là một con số gộp: 1.000 × (HP ÷ HP gốc của lớp) × (lực ÷ 100). Nhân vật mới là 1.000. Nhân vật đủ đồ hiện nay khoảng 1.400, và khoảng 1.900 nếu cộng thêm cảnh giới và hồn trùm như đề xuất. Trần đề xuất cho mọi nguồn cộng lại là **2.000**; muốn thêm nguồn mới thì phải bớt nguồn cũ.

**Phần thưởng:** trang trí, danh hiệu, khung chân dung theo hạng, và tro dưới trần chung. Không thưởng tu vi hoặc món đồ mạnh hơn, để người không thích PvP vẫn đạt được mọi mốc sức mạnh.

### 2.6 Đồng nhất cả dự án

| Mảng | Hiện nay | Luật chung |
|---|---|---|
| **Nhân vật** | Tháp có một lãng khách không tên. Thế Giới Mở có nhân vật ba lớp | **Một nhân vật** đi qua cả ba chế độ: cùng tên, lớp, dáng vũ khí, màu nhuộm. Chế độ chỉ quyết định chỉ số nào được tính |
| **Chiêu** | Cùng một phím làm việc khác nhau | Một bộ Q/E/R/F và một bảng frame data. Mỗi chế độ chỉ có bảng sát thương riêng |
| **Giao diện** | Hai bộ HUD, hai ngôn ngữ | Một sảnh ba thẻ, một khung HUD, sáu nhóm trang ở cùng vị trí (Phase H) |
| **Tiến trình** | XP kiếm phái, tu vi, kỷ lục nằm rời | Ba thang riêng là Tầng, Võ cảnh, Hạng, hiện trên **một trang hồ sơ** |
| **Tiền** | Tro, tinh thạch, vật liệu, đồng chợ | Không thêm loại tiền mới. Tháp và Võ Đài chỉ trả **tro**, dưới **một trần chung mỗi ngày**. **Thử thách ngày không trả tro**: mọi người chơi cùng một hạt giống, nên băng ghi của người này nộp được cho người khác, và sửa đoạn cuối là thành lượt khác |
| **Mục tiêu** | Tháp có mục tiêu tuần, Thế Giới Mở có "Việc kế" | Một danh sách ba **việc trong ngày**, việc nào cũng có cách hoàn thành ở cả ba chế độ |
| **Mùa** | Bảng tuần của Tháp | Một lịch mùa 8 tuần cho Tháp và Võ Đài. Thế Giới Mở **không bao giờ** xóa tiến trình |
| **Tên gọi** | Kiếm Sĩ, Kiếm tu, ronin; Phá cảnh, Đột phá; sân hồ, pond | Một bảng thuật ngữ trong từ điển i18n, mỗi khái niệm một tên |
| **Trùm và lớp** | Trùm chỉ ở Tháp, hai lớp chỉ ở Thế Giới Mở | Đưa trùm sang Thế Giới Mở, đưa lớp sang Tháp. Dùng lại model đã có |
| **Thành tích** | Ba nơi ghi khác nhau | Một trang bảng xếp hạng, đổi chế độ bằng thẻ |

**Chưa làm lúc này:** PvP hơn hai người, trận bang (giữ cờ tắt và giữ luật chuẩn hóa cũ), chơi chung trong Tháp, raid tám người.

---

## 3. Lộ trình

### 3.1 Đường đi

```mermaid
flowchart LR
  G0[Duyệt plan] --> D1[Đợt 1: Nền chung]
  D1 --> D2[Đợt 2: Đấu 1v1 trên máy thử]
  D2 --> D3[Đợt 3: Một giao diện, hai ngôn ngữ, một tài khoản]
  D3 --> D4[Đợt 4: Chiêu và động tác]
  D3 --> D5[Đợt 5: Cày sâu, map]
  D4 --> D6[Đợt 6: Xếp hạng, mùa, ba lớp trong Tháp]
  D5 --> D6
```

**Vì sao thứ tự này**

- **Khung ngôn ngữ đi trước**, vì phần nào cũng thêm chữ. Chữ của mỗi màn được dịch cùng lúc màn đó được sửa, nên mỗi file chỉ mở một lần.
- **Khung giao diện đi trước tài khoản, chiêu và Võ Đài**, vì màn nhập save, ô chiêu và sảnh ba thẻ đều đặt trên đó.
- **Võ Đài đứng ở đợt 2** vì đây là phần mới nhất và nhiều câu hỏi nhất. Thử sớm trên máy thử thì sai sớm. Nó dùng đánh thường, lướt và chiêu E đang có, không phải chờ Q/R/F.
- **Cảnh giới và đồ phải có trước Võ Đài**, vì PvP theo chỉ số cần có chỉ số để tính.

**Làm xen được, không phải chờ:** 3b, 3c và 3d chỉ cần đợt 1. 5b đến 5d chỉ cần 5a, nhưng không chạy cùng lúc với bước đang sửa VFX (4a-2 đến 4d).

### 3.2 Toàn bộ các bước

**Đợt 1: Nền chung**

| Bước | Việc | Cỡ | Cần trước |
|---|---|---|---|
| 0 | Tên ba chế độ, bảng thuật ngữ, ảnh và số đo mốc | S | Duyệt plan, câu 29 |
| H0 | Vẽ nốt bản mẫu: sảnh ba thẻ, HUD 1v1, trang kết quả | S | 0 |
| 1a | Khung EN/VI, cài đặt ngôn ngữ, kiểm tra tự động | M | 0 |
| Ha | Nền thiết kế chung: màu, chữ, biểu tượng | M | 0, câu 15 |
| Hb | Khung trang và cài đặt chung | L | Ha, 1a |
| 3a | Một bảng frame data cho mọi chiêu | M | 0 |
| 5a | Gộp lệnh vẽ, tách module bờ hồ, đo bộ nhớ GPU | M | 0 |

**Đợt 2: Đấu 1v1 trên máy thử**

| Bước | Việc | Cỡ | Cần trước |
|---|---|---|---|
| Hf | Sảnh ba thẻ thay màn đầu | M | Hb, H0 |
| 2a | Tách tài khoản khỏi chỗ chơi, mã khôi phục khi mất Google | L | Câu 8, 9, 31 |
| Wa-1 | Bật trang bị và nghề trên máy thử | S | 1a |
| Wb | Cảnh giới cộng chỉ số, Lực chiến | M | Wa-1, câu 25 |
| Va | Phòng Võ Đài riêng. Sửa màu đòn của đối thủ | L | Hf, 2a, đấu thử với bạn |
| Vb | Chỉ số Thế Giới Mở vào trận | M | Va, Wb, câu 26 |
| Vc | Hàng chờ, mời bạn, ba hiệp, đấu bóng, lựa chọn Cân bằng | L | Vb, câu 27 |
| 0b | Đo sức chứa máy chủ, gồm cả phòng Võ Đài | S | Va, câu 30 |

**Đợt 3: Một giao diện, hai ngôn ngữ, một tài khoản**

| Bước | Việc | Cỡ | Cần trước |
|---|---|---|---|
| Hc | HUD của Tháp theo Hub chung | L | Ha, Hb |
| Hd | Các màn của Tháp | L | Hb |
| 1b | Chữ của Tháp, làm cùng Hc và Hd | L | 1a |
| 1c | Chữ và nội dung Thế Giới Mở | XL | 1a, câu 11 |
| 1d | Thông báo từ server theo mã | XL | 1a |
| 1e | Chữ vẽ trên Canvas, và test | M | 1b, 1c |
| 2b | Schema v7, hồ sơ Tháp trên server | L | 2a, sao lưu ngoài máy chủ |
| 2c | Phiếu kết quả có chữ ký, thưởng theo biên nhận | M | 2b, câu 10 |
| 2d | Nhập save, xem trước, xung đột, hoàn tác | M | 2b, Hb |
| 2e | Nhân vật, đồ và tiền hiện ở mọi chế độ | M | 2b, Hf |
| Ve | Giao diện Võ Đài: trang, HUD hai thanh HP, trang kết quả | L | Hc, Vc |

**Đợt 4: Chiêu và động tác mới**

| Bước | Việc | Cỡ | Cần trước |
|---|---|---|---|
| 3b | Mọi nhân vật dùng cùng hệ blend | L | 3a |
| 3c | 18 clip riêng thay clip mượn, `cast` làm đầu tiên | L | 3b |
| 3d | 24 clip nền mới và luật ngã, choáng ở server | L | 3b, câu 32 |
| 3e | Cảm giác đòn trong Thế Giới Mở | S | 3a, câu 16 |
| He | Phím, tay cầm, cảm ứng thống nhất. Mở cùng 4a | M | Hc, câu 12 |
| 4a | Nối Q/E/R/F: giao thức v3, dự đoán, ô chiêu | L | He, 3a |
| 4a-2 | Nền hiệu ứng cho Thế Giới Mở, sửa lỗi hình và tiếng có sẵn | L | 5a |
| 4b | Kiếm Sĩ: Q mới ở cả hai chế độ, R và F cho Thế Giới Mở | L | 4a, 4a-2, 3c |
| 4c | Võ phu trong Thế Giới Mở | L | 4a, 4a-2, 3c |
| 4d | Trận sư trong Thế Giới Mở | L | 4a, 4a-2, 3c |

**Đợt 5: Cày sâu và map đẹp hơn**

| Bước | Việc | Cỡ | Cần trước |
|---|---|---|---|
| Wa-2 | Mở dần phần còn lại: truyện, phụ bản, sở trường, thú, tự săn, bang, chợ | M | Wa-1. Riêng bang và chợ cần người trực |
| Wc | Ải săn theo cảnh, ba bậc | L | Wb |
| Wd | Bốn ô đồ, dị bảo, hồn trùm, thẻ so sánh ở mọi nơi | L | Wb, câu 28 |
| We | Trùm từ Tháp, khe nứt 60 giây, bảng xếp hạng | XL | Wc, Wd |
| 5b | Ánh sáng | M | 5a, câu 13 |
| 5c | Vật liệu | M | 5b |
| 5d | Cây cỏ và vật trang trí | M | 5a |
| 5e | Hậu kỳ và bóng | M | 5b |

**Đợt 6: Xếp hạng, mùa, ba lớp trong Tháp**

| Bước | Việc | Cỡ | Cần trước |
|---|---|---|---|
| Vf | Q, R, F vào Võ Đài và chỉnh cân bằng | L | 4b, 4c, 4d, Vc |
| Vd | Điểm hạng, bảng hạng, chống gian lận, phần thưởng. Mở sau 6a và 6b | L | Vc, Ve, 2c |
| 4e | Võ phu và Trận sư vào Tháp | XL | 4c, 4d |
| 5f | Mốc cảnh và texture vẽ tay | XL | 5c, asset, câu 14 |
| 6a | Cân bằng lại PvE và PvP | M | Vf, Wd, 4e |
| 6b | Thử điện thoại thật và người chơi thật | M | 6a |
| 6c | Mùa đầu tiên, Tầng Kiếp, trang hồ sơ, ba việc trong ngày, cổng Tháp ở Bến Đèn | L | Vd, 4e, 6b |
| 6d | Cập nhật tài liệu cũ đã đổi luật | S | 6a |

### 3.3 Điều kiện bắt đầu

Mọi điều kiện kỹ thuật đã xong: [#242](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/242) đến [#246](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/246) đã merge, CI của `main` xanh tại `2b65cdb`, và plan đã đối chiếu với bản đó. Plan được duyệt ngày 29/12/2026.

### 3.4 Luật mở cờ

- Phần mới nằm sau cờ và mặc định tắt. Tắt cờ thì hành vi như cũ.
- Chủ dự án đã cho phép tự mở cờ trên production. Một cờ chỉ mở khi checklist của nó đạt và các điều kiện cần con người (sao lưu, người trực, 30 trận người thật) đã có.
- Thứ tự mở: ngôn ngữ → Hub → tài khoản → trang bị và cảnh giới → Võ Đài không tính hạng → Q/E/R/F → nội dung cày sâu → Võ Đài xếp hạng → mùa đầu tiên.
- Trước khi mở Võ Đài phải có kết quả đo sức chứa (0b).

---

## 4. Chi tiết từng phần

Mỗi phase là một mảng việc. Thứ tự làm nằm ở mục 3, không theo thứ tự các mục dưới đây.

### Phase 0: nền đo và tên chế độ (S)

- Thêm mã chế độ `tower`, `world` và `arena`. Nhãn hiển thị theo bảng tên ở đầu mục 2. Thẻ Võ Đài chỉ hiện khi bật cờ.
- Lập bảng thuật ngữ chung cho cả ba chế độ (câu 29).
- Thay `Begin` và "Về sân hồ" trên màn hình. **Giữ nguyên** tên nội bộ `pond`, khóa save `hon-kiem.*` và đường dẫn API, để không làm mất dữ liệu cũ.
- Chụp ảnh chuẩn và đo FPS, draw call, tam giác, bộ nhớ texture của cả hai chế độ làm mốc so sánh.
- File: `Title.tsx`, năm file `World*.tsx` ở mục 6.2 (trong `WorldSettings.tsx` và `WorldEntry.tsx`, "sân hồ" nằm giữa câu). Chữ `Begin` còn được tìm trong `scripts/verify/{web,world-title}.mjs` và bốn script của bản Unreal ở `scripts/ue5/`.
- **Bước 0b, đo sức chứa:** chạy trên máy thử, không đụng production. Đo số người mỗi vùng và số phòng Võ Đài cùng lúc.

### Phase 1: song ngữ EN/VI (XL)

**Kiến trúc**

- Từ điển có kiểu trong `src/i18n/{vi,en}/<mảng>.ts`. Thiếu khóa là lỗi biên dịch.
- Hàm `t(khóa, tham số)` cho code thường và hook cho React. Không thêm thư viện, vì chỉ cần hai ngôn ngữ và tham số đơn giản. Số nhiều và định dạng số, ngày dùng `Intl`.
- Đổi ngôn ngữ ngay khi đang chơi, không tải lại trang. Từ điển của ngôn ngữ đang tắt chỉ nạp khi cần.
- Trường `language: 'vi' | 'en'` trong `Settings`. Mặc định theo trình duyệt. Khi đã đăng nhập thì đồng bộ theo tài khoản.
- Server gửi `{ code, params }` thay cho câu hoàn chỉnh. Biên nhận cũ có `message` vẫn đọc được.
- Tên riêng (Kiếm Luân, Vạn Kiếm Quy Tông) giữ tiếng Việt trong bản Anh và kèm nghĩa, đúng cách Tháp đang làm.

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| 1a | Khung i18n, cài đặt ngôn ngữ, giả ngôn ngữ để dò tràn chữ, kiểm tra CI chặn chuỗi viết cứng mới | `src/i18n/**`, `settings.ts`, `format.ts`, `index.html` | M |
| 1b | Chữ của Tháp, làm cùng bước Hc và Hd, gồm việc rút chữ khỏi luật chơi. Đổi phiên bản luật một lần | `src/game/config.ts`, `GameApp.ts`, `src/ui/{hud,parts,screens,touch}` | L |
| 1c | Chữ UI Thế Giới Mở và nội dung thế giới | `src/ui/World*.tsx`, `src/world/{story,voice,arts,agenda,workshop}.ts` | XL |
| 1d | Thông báo từ server theo mã. Làm theo thứ tự: biên nhận có dữ liệu cấu trúc → sổ đối soát, xóa nhân vật và nhật ký bang đọc dữ liệu đó → mới đổi câu chữ | `server/world/{goods,books,erase,guilds,calls}.ts`, `src/world/protocol.ts`, `tests/world/books.test.ts` | XL |
| 1e | Chữ vẽ trên Canvas ("NÉ", "ĐỠ", "KHIÊN") và test | `src/render/worldFeedback.ts`, `tests/**`, `scripts/verify/**` | M |

Rollback: cờ ẩn mục chọn ngôn ngữ. Bản `vi` giữ đúng câu hiện tại nên người chơi cũ không thấy khác.

### Phase H: UI Hub chung cho toàn dự án (XL)

**Mục tiêu:** một ngôn ngữ thiết kế, một bộ thành phần và một cách bấm cho cả ba chế độ. Lấy **Hub II của Thế Giới Mở làm chuẩn**, vì nó mới, gọn hơn và đã qua kiểm tra chín cỡ màn. Tháp và Võ Đài dùng chuẩn này, và chuẩn được tách khỏi phạm vi `.world`.

**Sáu nhóm trang, giống nhau ở ba chế độ**

| Nhóm | Phím | Thế Giới Mở | Tháp Vô Hạn | Võ Đài |
|---|---|---|---|---|
| Nhân vật | Chạm chân dung | Nhân vật, Chỉ số, Tu luyện, Võ cảnh, Lớp | Bậc, sức mạnh lượt này, phước lành đã nhận | Lực chiến và từng phần tạo ra nó |
| Phổ | **B** | Trang bị, Võ kỹ, Sở trường, Cường hóa, Sổ nghề | Phi kiếm đang có, khắc chế, kiếm trận, Kiếm Đường, vũ khí khởi đầu | Bộ mang vào trận, đổi được giữa hai hiệp |
| Bản đồ | **G** | Bản đồ, Theo đuổi, Tự săn, Thú | Lộ trình sóng, mùa, trùm sắp tới | Ẩn |
| Đồng hành | **H** | Tổ đội, Nhà đèn, Chợ, Tìm nhóm | Ẩn, vì Tháp chơi một mình | Tìm trận, mời bạn, đấu bóng |
| Ghi chép | Trong Trình đơn | Nhật ký, Dấu ghi công, Hồi tưởng, Truyền dạy | Vạn Hồn Lục, Bảng điểm, Thử thách ngày, Xem lại lượt | Lịch sử trận, bảng hạng, mùa |
| Trình đơn | **Esc** | Cài đặt, trợ giúp, khôi phục, đổi chế độ | Cài đặt, chơi lại, sân tập, vẽ khoảnh khắc, đổi chế độ | Cài đặt, xin thua, đổi chế độ |

**HUD trong trận, cùng vị trí ở ba chế độ**

| Vị trí | Dùng chung | Riêng của Tháp |
|---|---|---|
| Dưới trái | Chân dung lớp, HP, vạch phụ mảnh, dấu trạng thái | Vạch phụ là hồn tới kiếm kế tiếp |
| Dưới phải | Sáu ô: Đánh, Lướt, Q, E, R, F | Nhiệt và ý hiện thành vòng quanh ô R, bỏ hai đồng hồ riêng |
| Trên phải | Vòng tròn cùng cỡ | Thế Giới Mở là bản đồ, Tháp là vòng tiến độ sóng và số địch còn lại |
| Trên giữa | Một kiểu thanh trùm, hỗ trợ hai trùm, có chỗ cho lời báo của tổ đội (từ #245, cảm ứng đặt lời báo này trong thanh trùm) | Vết nứt và giai đoạn của trùm giữ nguyên |
| Dưới giữa | Để trống cho cảnh báo dưới chân | Quạt phi kiếm thu nhỏ, vì đây là dấu riêng của Tháp (quyết định 18). Bấm vào quạt để đổi kiếm trận |
| Bỏ khỏi HUD | – | Nút chọn mùa và đồ thị hiệu năng chuyển vào Trình đơn |

Võ Đài dùng đúng cụm dưới trái và dưới phải. Trên giữa thay thanh trùm bằng hai thanh HP, đồng hồ và chấm hiệp thắng. Vòng tròn trên phải ẩn đi.

**Bản mẫu đã duyệt:** [Hub Tháp Vô Hạn – bản mẫu](https://claude.ai/artifact/A6XBceY8kNScXXEadS9XNK). Bước Hc, Hd và Hf dựng theo bố cục trong đó. Số liệu lượt chơi trong bản mẫu là ví dụ; chỗ nào bản mẫu khác luật của game thì theo game. Bản mẫu mới có **hai** thẻ chế độ. Bước H0 vẽ thêm sảnh ba thẻ, HUD đấu 1v1 và trang kết quả, trước Hf và Ve.

**Khác biệt có chủ ý (quyết định 19):** mở bảng trong Tháp thì trận **dừng**, trong Thế Giới Mở và Võ Đài thì trận **tiếp diễn**. Cùng một nút ở cùng chỗ, nhãn là "Tiếp tục" hoặc "Về trận". Thế Giới Mở luôn hiện HP và hướng nguy hiểm khi mở bảng.

**Bảng phím thống nhất**

| Phím | Tháp hiện nay | Thế Giới Mở hiện nay | Đề xuất cho cả ba |
|---|---|---|---|
| Q | Đổi mục tiêu | Mở Kiếm phổ | **Chiêu Q** |
| E | Phi kiếm | Chiêu lớp | **Chiêu E** |
| R | Kiếm Luân | Mở bản đồ | **Chiêu R** |
| F | Tự đánh | Tự đánh | **Chiêu F** |
| B / G / H | Trống | Trống | Phổ / Bản đồ / Đồng hành |
| Z / T | Trống | Trống | Đổi mục tiêu / Tự đánh |
| X | Vạn Kiếm | Đồng hành | Gọi thẳng Vạn Kiếm, chỉ trong Tháp |
| C | Đổi kiếm trận | Tương tác | Giữ nguyên |
| Space, J, Esc, M | Lướt, đánh, tạm dừng, âm thanh | Như Tháp | Giữ nguyên |

Thế Giới Mở đang mượn tên lệnh của Tháp: `wheel` mở bản đồ, `cycleTarget` mở Kiếm phổ. Vì vậy đổi phím Kiếm Luân trong Tháp sẽ đổi luôn phím bản đồ. Bước He tách thành các lệnh riêng `book`, `map`, `party`, `interact` và chuyển đổi phím người chơi đã tự gán.

Tay cầm không còn đủ nút cho từng bảng, vì phím chữ thập đang dùng để di chuyển. Nút **Select** mở Hub ở trang vừa xem, L1 và R1 chuyển nhóm khi Hub đang mở. Trong Thế Giới Mở, Select (và phím V) đang chọn việc thứ hai khi đứng gần hai đối tượng. Trên tay cầm, việc này chuyển sang giữ nút tương tác.

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| H0 | **Vẽ nốt bản mẫu:** sảnh ba thẻ, HUD đấu 1v1, trang kết quả. Bạn duyệt rồi mới viết code | Trang bản mẫu, ngoài repo | S |
| Ha | **Nền thiết kế:** đưa màu, khoảng cách, tốc độ chuyển động về một chỗ. Rút còn 8 cỡ chữ và 5 nhóm màn hình. Sửa phông nghiêng tiếng Việt. Gộp hai bộ biểu tượng | `base.css`, `fonts.css`, `parts/icons.tsx`, `src/styles/hub.css` mới | M |
| Hb | **Khung trang và cài đặt chung:** tách `Sheet` khỏi Thế Giới Mở, thêm chế độ dừng hoặc tiếp diễn. Một danh sách cài đặt, mỗi mục ghi rõ dùng ở chế độ nào. Đổi phím được ở cả hai nơi | `WorldSheet.tsx`, `screens/{Menu,Settings}.tsx`, `WorldSettings.tsx`, `parts/KeyList.tsx` | L |
| Hc | **HUD của Tháp:** dùng chung chân dung, HP, ô chiêu, thanh trùm, thông báo | `hud/**`, `WorldHub.tsx`, `World.tsx`, `touch/TouchControls.tsx` | L |
| Hd | **Màn của Tháp:** tạm dừng, sách hồn, bảng điểm, sân tập, kết thúc lượt, xem lại, vẽ khoảnh khắc | `screens/**`, `record.css`, `ladder.css`, `menus.css` | L |
| He | **Phím, tay cầm, cảm ứng** theo bảng trên, có nhắc một lần khi phím đổi | `keys.ts`, `input.ts`, `gamepad.ts`, `WorldApp.ts`, `ControlList.tsx` | M |
| Hf | **Sảnh chung** thay màn đầu, mở được khi không có mạng (quyết định 17): chân dung, tên, ba thẻ chế độ, sáu nhóm trang, ngôn ngữ, trạng thái đăng nhập. Phần tài khoản nối vào ở Phase 2. Cổng Tháp ở Bến Đèn là lối vào phụ, làm ở bước 6c | `Title.tsx`, `WorldEntry.tsx`, `App.tsx` | M |

**Thời điểm đổi phím:** bước He viết ở phase này nhưng chỉ mở cùng bước 4a, để người chơi đổi thói quen một lần và Q, F không bị trống. Trước đó, HUD chỉ hiện những ô đã có chiêu.

**Giữ nguyên:** phong cách chữ ngà trên nền mực, xanh lạnh cho người chơi, đỏ son cho nguy hiểm, không khung hộp, không viền trang trí kiểu MMORPG. Luật chơi, giao thức và băng ghi không đổi ở phase này.

**Rollback:** cờ `hub` chọn giao diện cũ hoặc mới cho Tháp. Xóa giao diện cũ khi bản mới đã chạy ổn định một đợt phát hành. Thế Giới Mở không có giao diện cũ để quay lại, nên bước Hb và Hc phải giữ ảnh của nó không đổi ngoài phần chủ ý.

### Phase 2: tài khoản và dữ liệu chung (XL)

**Nguyên tắc**

- **Một nguồn sự thật:** PostgreSQL của Thế Giới Mở. Save trong trình duyệt trở thành bản đệm, và là hồ sơ của khách chưa đăng nhập.
- **Chỉ ghi thưởng từ lượt đã kiểm chứng.** Server bảng điểm chạy lại băng ghi, rồi ký một phiếu kết quả bằng khóa riêng. Trình duyệt mang phiếu sang server Thế Giới Mở. Server đó chỉ cần khóa công khai để kiểm tra, và dùng `tower/<mã lượt>` làm nguồn biên nhận nên nộp lại nhiều lần cũng không nhân đôi.
- **Tài khoản tách khỏi chỗ chơi.** Đăng nhập để chơi Tháp không cần mã mời và không chiếm chỗ trong vùng. Mã mời chỉ áp dụng khi vào Thế Giới Mở. Võ Đài cần nhân vật Thế Giới Mở nên cũng cần mã mời một lần, nhưng không chiếm chỗ trong vùng.
- **Sao lưu cơ sở dữ liệu ra ngoài máy chủ phải chạy trước bước 2b.** Từ bước đó, mất dữ liệu là mất cả tiến trình Tháp.
- Người chơi vẫn vào Tháp được khi không đăng nhập hoặc mất mạng.

**Schema v7, chỉ thêm, không sửa bảng cũ** (v6 là các bảng tài khoản của bước 2a)

| Bảng mới | Nội dung |
|---|---|
| `world_tower` | Hồ sơ Tháp theo tài khoản: kỷ lục, sách hồn, dấu quyết đấu, kiếm phái, bản dựng, số phiên bản |
| `world_tower_link` | Liên kết một-một giữa mã người chơi trên bảng điểm và tài khoản |
| `world_tower_run` | Lượt nào thuộc tài khoản nào, để một lượt chỉ tính cho một tài khoản |
| `world_tower_import` | Ảnh chụp trước và sau mỗi lần nhập save, dùng để hoàn tác |
| `world_settings` | Ngôn ngữ, phím, trợ năng theo tài khoản |

**Luật gộp save cũ và mới**

| Dữ liệu | Luật |
|---|---|
| Kỷ lục, sóng cao nhất | Lấy giá trị lớn nhất. Lượt chưa kiểm chứng hiện nhãn riêng và không lên bảng. |
| Sách hồn, dấu quyết đấu, vũ khí đã mở | Hợp hai tập, không bao giờ bớt. Chỉ có tác dụng trong Tháp. |
| XP kiếm phái | Lấy giá trị lớn hơn, chỉ dùng trong Tháp. **Không quy đổi thành XP Thế Giới Mở**, vì trình duyệt tự ghi. |
| Bản dựng đã lưu | Thêm vào, trùng tên thì đánh số, vượt giới hạn thì người chơi chọn. |
| Tiền tệ, túi đồ, chỉ số, vị trí | Thế Giới Mở là nguồn duy nhất. Tháp hiển thị, và chỉ cộng qua biên nhận. |
| Cài đặt | Ngôn ngữ, phím, trợ năng theo tài khoản, bản mới nhất thắng. Đồ họa và âm lượng theo từng máy. |

**Luồng nhập save:** đăng nhập → xem trước hai cột "trên máy" và "trên tài khoản" → xác nhận → server ghi trong một giao dịch → lưu ảnh chụp. Lỗi ở bất kỳ bước nào thì save trên máy còn nguyên. Hai thiết bị ghi cùng lúc thì bản đến sau nhận xung đột phiên bản, tải lại rồi gộp theo bảng trên.

**Việc phải đi kèm schema v7:** luật xóa nhân vật sau 30 ngày (`erase.ts`) phải xóa cả các bảng mới, và dữ liệu mẫu của bài thử phục hồi phải xuất lại vì nó đòi đúng danh sách bảng.

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| 2a | Tách tài khoản khỏi chỗ chơi và mã mời. Giữ cách nối lại phiên mà #245 vừa sửa. Thêm quy trình lấy lại nhân vật khi mất Google | `server/world/{main,accounts,game}.ts`, `WorldEntry.tsx`, `tests/world/gateway.test.ts` | L |
| 2b | Schema v7, đọc và ghi hồ sơ Tháp | `server/world/store.ts`, `src/engine/profile.ts` | L |
| 2c | Phiếu kết quả có chữ ký, thưởng theo biên nhận. Sổ đối soát phải biết nguồn `tower/` và `arena/`, nếu không sẽ báo lệch tro | `server/{judge,store}.ts`, `server/world/{store,goods,books}.ts` | M |
| 2d | Màn hình nhập, xem trước, xung đột, hoàn tác | `src/ui/screens/**`, `src/storage/portable.ts` | M |
| 2e | Kho đồ, nhân vật và tiền tệ chung hiển thị ở cả hai chế độ | `Title.tsx`, `WorldSheet.tsx` | M |

Rollback: tắt cờ `tower` thì Tháp quay lại đọc save trên máy. Bảng v7 để nguyên, không cần hạ schema.

### Phase 3: nền animation và frame data (XL)

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| 3a | **Một bảng frame data cho mỗi chiêu**, dùng chung cho mô phỏng, server, animation, VFX và SFX: `startup`, `active`, `recovery`, `cancelFrom`, `buffer`, và các mốc cho vệt chém, hạt, âm, rung. Test tự động so bảng này với độ dài clip | `src/world/{callings,timing,zone}.ts`, `src/audio/cues.ts` | M |
| 3b | **Mọi nhân vật dùng cùng hệ blend.** Tách phần lõi của `RoninMotion` để người chơi khác cũng có lớp thân trên và thân dưới riêng, chu kỳ chạy khớp quãng đường. Hiện họ bị trượt chân vì chạy một lớp toàn thân theo đồng hồ | `src/render/actors/{motion,roninMotion}.ts`, `src/render/worldActor.ts` | L |
| 3c | **18 clip riêng cho Võ phu và Trận sư** thay clip mượn. `cast` làm đầu tiên, `title` làm cuối cùng | `scripts/{vophu,transu}/clips.mjs`, `scripts/assets/contract.json` | L |
| 3d | **24 clip nền mới** (mục 5.7), kèm luật ngã và choáng nặng ở server cho Thế Giới Mở và Võ Đài | `scripts/{ronin,vophu,transu}/clips.mjs`, `src/world/zone.ts` | L |
| 3e | **Cảm giác đòn trong Thế Giới Mở** (mục 5.9): giữ tư thế, đẩy camera nhẹ, vệt đậm hơn. Rung tôn trọng cài đặt giảm chuyển động. **Đã làm sau cờ `feel` của trang, đang tắt,** xem [classes.md](mmorpg/classes.md#cảm-giác-đòn) | `src/world/feel.ts`, `src/render/worldFeel.ts` | S |

- **Giữ dịch chuyển bằng code, không dùng root motion.** Server và mô phỏng tất định cần biết vị trí chính xác. Clip lướt được dựng khớp đường cong dịch chuyển, chân bám đất bằng bộ hiệu chỉnh đã có.
- **Trong Tháp chỉ thêm phần nhìn**, không đổi `src/game`, để ván lưu dở và bảng điểm cũ còn hiệu lực.
- **Bộ nhớ:** clip mới nằm trong gói riêng, nạp sau trang mở đầu. VFX dùng pool cố định, có trần số hiệu ứng đồng thời.

Rollback: cờ chọn bộ clip cũ hoặc mới. Luật ngã và choáng nặng có cờ riêng ở server.

### Phase 4: Q/E/R/F cho ba nhân vật (XL)

Vai trò từng phím, số khung hình và hình dáng từng chiêu nằm ở mục 5.

**Phím:** theo bảng phím thống nhất ở Phase H. Người đã tự đổi phím giữ nguyên lựa chọn của họ.

**Tay cầm và cảm ứng:** L1 = Q, R1 = E, R2 = R, nút trên = F. Cảm ứng hiện có bốn nút và đã dùng hết. Bản mới có năm nút cố định là Đánh, Lướt, Q, E, R. Nút F chỉ hiện khi dùng được, còn nút Bản đồ chuyển lên vòng tròn phía trên.

**Bài học lấy từ TARAE:** thời gian lấy đà tăng theo độ lớn đòn. Không dừng hình toàn cục khi có nhiều người chơi. Chiêu lớn nạp bằng hành động thay vì tự đầy theo giờ. Khi từ chối bấm phím phải nói rõ lý do. Không sao chép tên, hình, nhạc, hoa văn. Không dùng đỏ hoặc cam cho chiêu của người chơi, vì màu đó là cảnh báo nguy hiểm.

| Bước | Nội dung | Cỡ |
|---|---|---|
| 4a | Nối Q/E/R/F vào ô chiêu và phím của Phase H: giao thức v3, dự đoán, ô chiêu HUD, cảm ứng, tay cầm | L |
| 4a-2 | Nền hiệu ứng cho Thế Giới Mở, sửa lỗi có sẵn | L |
| 4b | Kiếm Sĩ: Q mới ở cả hai chế độ, R và F cho Thế Giới Mở | L |
| 4c | Võ phu trong Thế Giới Mở | L |
| 4d | Trận sư trong Thế Giới Mở | L |
| 4e | Hai lớp vào Tháp: tách lớp nhân vật trong `src/game`, phước lành riêng, bảng điểm riêng theo lớp | XL |

Mỗi bước bật bằng cờ riêng. Võ Đài giữ bộ chiêu cũ cho đến bước Vf, vì bốn trên chín cặp đấu hiện đã lệch ngoài khoảng 45–55%.

**Bước 4a-2, nền hiệu ứng, làm trước 4b:**

- Mang các loại hiệu ứng còn thiếu từ Tháp sang Thế Giới Mở, theo thứ tự chiêu cần.
- Tách lớp mực và bảng màu hệ khỏi cờ `WORLD_AREA_PREVIEW`, vì cờ này đang tắt.
- Sửa bảy lỗi hình và tiếng có sẵn ở mục 6.6. Quan trọng nhất: mực gần như không thấy, ba lớp dùng chung một bóng lướt, và dấu trên đất của người chơi đè lên vùng cảnh báo.

Chiêu mới phải phát sự kiện riêng. Bài tập ở bến đang chấm điểm theo sự kiện `cast` của chiêu E, dùng chung tên là bài tập chấm sai.

### Phase 5: đồ họa map cho cả hai chế độ (L phần làm ngay, XL nếu có asset)

Giữ bản sắc hiện tại: nền mờ như tranh mực, chỉ xanh lạnh (người chơi) và đỏ son (nguy hiểm) được phép nổi bật.

| Bước | Nội dung | Cần gì | Cỡ |
|---|---|---|---|
| 5a | Gộp thêm lệnh vẽ ở `low` để có chỗ cho chi tiết mới. Tách `shore.ts` thành module. Thêm phép đo bộ nhớ GPU | Làm ngay | M |
| 5b | **Ánh sáng:** Thế Giới Mở dùng chung bảng màu mùa và ánh đèn với Tháp, AO nướng vào màu đỉnh, ánh sáng gián tiếp từ trời theo mùa (SH), sương theo độ cao | Làm ngay | M |
| 5c | **Vật liệu:** đá, đất ướt, gỗ, tuyết bằng nhiễu thủ tục có pháp tuyến chi tiết. Vẫn qua `stylize()` và trần sáng 0,96 | Làm ngay | M |
| 5d | **Cây cỏ và vật trang trí:** instancing, gió, mật độ theo mức chất lượng, LOD xa, che khuất theo ô | Làm ngay | M |
| 5e | **Hậu kỳ và bóng:** GTAO nửa độ phân giải chỉ ở `high`, bóng hai tầng ở `high`, bóng tĩnh lưu sẵn ở `medium` và `low` | Làm ngay, giữ lại nếu số đo cho phép | M |
| 5f | **Mốc cảnh và texture vẽ tay** cho từng khu Thế Giới Mở, atlas vật liệu 1024 | **Cần asset hoặc ảnh tham chiếu** | L–XL |

Chữ Hán trên chuông đồng đã được thay bằng bốn hình khắc: sóng, trăng khuyết, núi và sao trống đồng. Model này dùng chung với Hồng Chung của Tháp và giữ lưới sáng riêng của nó.

Không làm GI thời gian thực: quá đắt cho WebGL2 trên điện thoại, và phong cách mờ phẳng không cần.

**Ngân sách**

| | High | Medium | Low | Nguồn |
|---|---|---|---|---|
| Mục tiêu FPS | 60 | 60 | 30 | Đề xuất |
| Khung hình p95 | 20 ms | 20 ms | 33,3 ms | Medium và Low: kiểm tra sẵn có. High: đề xuất |
| Draw call, Tháp | 147 | – | 105 | Trần sẵn có |
| Draw call, Thế Giới Mở, n đối thủ | chưa có | 110 + 4n | 70 + 2,5n | Trần sẵn có |
| Tam giác, Tháp | 1,49 triệu | – | 955 nghìn | Trần sẵn có |
| Bộ nhớ GPU | 450 MB | 280 MB | 150 MB | Đề xuất, chốt sau khi đo ở Phase 0 |

### Phase W: cảnh giới và trang bị của Thế Giới Mở (XL)

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| Wa-1 | **Trang bị và nghề** trên máy thử, để Võ Đài có chỉ số mà tính | `src/world/workshop.ts`, cờ của máy thử | S |
| Wa-2 | **Mở dần phần còn lại**, mỗi nhóm một cờ và một buổi chơi thử: truyện và đường đi → phụ bản → sở trường → thú và tự săn → bang và chợ | `deploy/k3s/app.yaml`, `docs/mmorpg/operations.md` | M |
| Wb | **Cảnh giới cộng chỉ số** và **Lực chiến**. Một bảng duy nhất, server và giao diện cùng đọc. Chạy lại bộ cân bằng PvE | `src/world/{progression,build}.ts`, `WorldSheet.tsx` | M |
| Wc | **Ải săn theo cảnh**, ba bậc, dùng lại hệ phòng của phụ bản | `server/world/{rooms,encounter}.ts`, `src/world/runs.ts` | L |
| Wd | **Bốn ô đồ, dị bảo, hồn trùm**, thẻ so sánh ở mọi chỗ nhận đồ | `src/world/{workshop,compare}.ts`, `WorldCompare.tsx`, `server/world/goods.ts` | L |
| We | **Trùm từ Tháp, khe nứt 60 giây**, bảng xếp hạng | `server/world/encounter.ts`, `src/world/telegraph.ts`, `src/render/**` | XL |

- Chợ mở cuối cùng, vì cần người trực và cần sổ đối soát chạy ổn định.
- Mỗi bậc ải chỉ được cho tu vi mỗi giờ cao hơn bậc dưới tối đa 15%, tính với nhân vật đúng cảnh. Vật liệu của bậc cao cũng kiếm được ở bậc thấp, chỉ chậm hơn.
- Hai bản đồ hiện có đủ cho Wa-1 đến Wd. Vùng thứ ba cần asset, nên để ở bước 5f.

Rollback: mỗi bước một cờ. Tắt cờ Wb thì cảnh giới trở lại chỉ mở tính năng, không mất tu vi.

### Phase V: Võ Đài 1v1 (XL)

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| Va | **Phòng Võ Đài riêng**, vào từ sảnh, có giới hạn chỗ riêng. Vòng tranh đèn ở Băng Hồ trở thành một lối vào của cùng phòng này. Sân đấu dùng lại cảnh Băng Hồ, chưa cần asset mới. **Sửa màu:** vệt chém và phi kiếm của Kiếm Sĩ đối địch chuyển sang màu cảnh báo | `server/world/{game,region,versus}.ts`, `src/render/worldEffects.ts` | L |
| Vb | **Chỉ số vào trận** theo bảng ở mục 2.5. Hết giờ so phần trăm HP. Hiện mức chênh trước khi đấu | `server/world/spar.ts`, `src/world/{bouts,versus}.ts` | M |
| Vc | **Hàng chờ, mời bạn, ba hiệp, đấu bóng, lựa chọn Cân bằng** | `server/world/versus.ts`, `tests/world/duels.ts` làm nền cho máy đấu | L |
| Vd | **Điểm hạng, bảng hạng, chống gian lận, phần thưởng.** Schema v7, chỉ thêm bảng | `server/world/{store,erase,goods}.ts` | L |
| Ve | **Giao diện:** trang Võ Đài, HUD hai thanh HP, trang kết quả. Xong trước khi mở cho người chơi | `src/ui/**`, `src/styles/hub.css` | L |
| Vf | **Q, R, F vào Võ Đài** và chỉnh lại cân bằng, sau bước 4b–4d. Bước Vb để lại một trên chín ô ngoài 45–55%: Trận sư mới gặp Kiếm Sĩ mới 44%, và Võ phu mới gặp Trận sư mới nằm sát mép 55%. Đọc [điều đã rút ra](mmorpg/classes.md#cân-bằng-trong-võ-đài) trước khi tìm số | `src/world/bouts.ts`, `tests/world/bouts*.test.ts`, `tests/world/arenaBalance.test.ts` | L |

- Trước bước Va, bạn và một người bạn nên đấu thử bản tỉ thí hiện có trên máy thử. Tài liệu chưa có số liệu nào từ trận giữa người thật.
- Bước Vb giữ bài thử cũ cho hai nhân vật bằng chỉ số, rồi thêm bài thử cho từng mức chênh.
- Kết quả trận đã có chỗ lưu (`world_match`), nên Va đến Vc dự kiến không cần đổi schema.
- Giữ luật đã sửa ở #245: hai bên cùng chặn nhau trong một nhịp thì hủy trận, không ai được thưởng.

Rollback: cờ `arena` riêng. Tắt giữa trận thì hủy trận, không ai mất điểm.

### Phase 6: cân bằng, mùa đầu tiên (L)

| Bước | Nội dung | Cỡ |
|---|---|---|
| 6a | Chạy lại bộ cân bằng PvE và PvP, chỉnh hồi chiêu và sát thương. Gồm cả các chỗ lệch đã biết: bốn trên chín cặp ở luật cũ của Băng Hồ và một trên chín ô trong Võ Đài ngoài 45–55%, và Trận sư giữ cự ly ở tuyến Chuông kém 10,57% tu vi mỗi giờ | M |
| 6b | Thử trên điện thoại thật và với người chơi thật. Gồm cả các mã Thế Giới Mở đang chờ người thật (mục 10) | M |
| 6c | **Mùa đầu tiên** cho Tháp và Võ Đài cùng ngày, Tầng Kiếp, trang hồ sơ chung, ba việc trong ngày. Thêm cổng Tháp ở Bến Đèn làm lối vào phụ (quyết định 17) | L |
| 6d | Cập nhật `docs/ARCHITECTURE.md`, `STATUS.md`, `README.md`, và các mục đã đổi luật nêu ở mục 10 | S |

---

## 5. Nhân vật, chiêu và động tác

**Ảnh trong mục này là gì.** Tôi dựng một bản thử bên ngoài repo: dùng đúng model, ánh sáng, shader và bộ dựng dáng của game, rồi chụp từng khung. Dáng, thời điểm và độ sáng là tạm. *Đã có* là hiệu ứng đang chạy trong game, *mới* là đề xuất. Số khung tính từ lúc bấm phím, dùng cho Tháp và Thế Giới Mở. Võ Đài có thêm phần báo trước (mục 5.9).

### 5.1 Tình trạng model và khung xương (đo được)

| | Kiếm Sĩ (`ronin`) | Võ phu (`vophu`) | Trận sư (`transu`) |
|---|---|---|---|
| Clip | 30 | 17, trong đó 9 mượn của Kiếm Sĩ | 17, trong đó 9 mượn của Kiếm Sĩ |
| Tam giác (trần 35.000) | 33.428 | 34.537 | 31.931 |
| Khớp | 122 | 111 | 90 |
| Dung lượng | 2,32 MB | 1,99 MB | 2,16 MB |

**Retarget:** cả ba dùng chung 33 xương lõi cùng tên, nên clip thân dưới chuyển trực tiếp. Cần dựng riêng phần tay: Kiếm Sĩ cầm kiếm, Võ phu nắm quyền, Trận sư bắt ấn.

**Dọn rig:** không cần dựng lại khung xương. Cần kiểm tra tay áo và vạt áo khi ngã, vì chưa có clip nào đưa thân chạm đất ngoài `death`. Võ phu chỉ còn 463 tam giác dưới trần, nên không thêm chi tiết vào model này.

### 5.2 Vai trò phím và số khung hình

**Vai trò phím thống nhất, để đổi lớp không phải học lại**

| Phím | Vai trò | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|---|
| **Q** | Áp sát hoặc đổi vị trí | Xuyên Vân: lướt chém xuyên qua *(mới, dùng lại clip `thrust`)* | Song Kình *(đã có)* | Di Trận: đổi chỗ với trận đang đặt *(mới)* |
| **E** | Chiêu đặc trưng | Phi Kiếm *(đã có)* | Hộ Thể: khiên ngắn, đỡ được thì nạp lực *(mới)* | Bày Trận *(đã có)* |
| **R** | Chiêu lớn | Kiếm Luân, hoặc Vạn Kiếm Quy Tông khi ý đầy *(có trong Tháp, mới với Thế Giới Mở)* | Địa Chấn: dập đất, nổ lần hai sau 1,5 s *(mới)* | Đại Trận: mở rộng và khuếch đại trận *(mới)* |
| **F** | Kết liễu theo ngữ cảnh | Nhất Thiểm lên kẻ đang choáng hoặc sơ hở *(có trong Tháp)* | Liên Hoàn: đòn kết đổi theo chiêu vừa trúng *(mới)* | Khai Trận: kích nổ trận sớm *(mới)* |

Vai trò phím và bộ chiêu trên đã được chốt ngày 28/12/2026. Tên các chiêu mới vẫn là tên tạm.

**Đòn thường và né giữ nguyên** (đo được)

| | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|
| Độ dài ba nhát | 24 / 24 / 31 f | 22 / 22 / 30 f | 24 / 24 / 31 f |
| Khung trúng | 8 / 8 / 11 | 7 / 7 / 10 | 8 / 8 / 11 |
| Lướt | 12 f, bất tử 18 f, hồi 51 f | như Kiếm Sĩ | như Kiếm Sĩ |

Clip của Trận sư dài 22 / 22 / 30 f nhưng game kéo giãn theo nhịp chung, vì lớp này chưa có nhịp riêng (`callings.ts`).

**Q/E/R/F**

Cột "Lấy đà" tính đến khung trúng đầu tiên. Dòng *đề xuất* sẽ chỉnh khi thử.

| Lớp | Phím | Lấy đà | Hiệu lực | Thu đòn | Tổng | Hủy bằng lướt từ | Hồi chiêu | Clip | Nguồn số |
|---|---|---|---|---|---|---|---|---|---|
| Kiếm Sĩ | Q Xuyên Vân | 10 | 5 | 16 | 31 | 18 | 5,5 s | Có (`thrust`, 31 f) | Đề xuất |
| | E Phi Kiếm | 17–18 | theo phi kiếm | 9 | 27, Thế Giới Mở 18 | 18 | 2,2 s | Có (`cast`, 27 f) | Đo được, trừ điểm hủy |
| | R Kiếm Luân | bấm để mở | 42–420, bấm lại để phóng | – | tối đa 420 | lướt không làm ngắt | theo nhiệt | Có trong Tháp | Đo được |
| | R Vạn Kiếm | 207 | – | 36 | 243 | không | theo ý | Có (`myriad`, 243 f) | Đo được |
| | F Nhất Thiểm | 22 | – | 9 | 31 | 26 | cần mục tiêu choáng, ở Thế Giới Mở là *sơ hở* | Có (`issen`, 31 f) | Đo được, trừ điểm hủy |
| Võ phu | Q Song Kình | 12 | trúng ở 12 và 22 | 8 | 30 | 24 | 3,5 s | Có (`rush`, 30 f) | Đo được, trừ điểm hủy |
| | E Hộ Thể | 8 | khiên 2–4 s, không khóa người | 16 | 24 | 12 | 10 s | **Thiếu** | Đề xuất |
| | R Địa Chấn | 24 | 4, nổ lần hai sau 90 f | 26 | 54 | 40 | nạp bằng đòn trúng | **Thiếu** | Đề xuất |
| | F Liên Hoàn | 10 | 16 (ba nhịp) | 14 | 40 | 30 | cửa sổ 4 s sau khi trúng | **Thiếu, tối đa 3 biến thể** | Đề xuất |
| Trận sư | Q Di Trận | 8 | 8 | 12 | 28 | 18 | 6 s | **Thiếu** | Đề xuất |
| | E Bày Trận | 24 | 8 nhịp trong 8 s | 6 | 30 | 24 | 8 s | Có (`inscribe`, 30 f) | Đo được, trừ điểm hủy |
| | R Đại Trận | 32 | 6 | 22 | 60 | 46 | nạp bằng nhịp trận trúng | **Thiếu** | Đề xuất |
| | F Khai Trận | 14 | 4 | 16 | 34 | 22 | cần trận đang đứng | **Thiếu** | Đề xuất |

Tổng clip chiêu cần dựng mới: **10**, gồm Võ phu 7 (Hộ Thể ba clip: dựng, giữ, thả; Địa Chấn một; Liên Hoàn ba) và Trận sư 3. Kiếm Sĩ dùng lại clip có sẵn.

Trong code, "Xuyên Vân" đang là tên dạng *đâm* của nhát ba. Q là cùng cú đâm đó ở độ dài đầy đủ, nên giữ chung tên. Tên này chưa hiện trên giao diện.

### 5.3 Phong cách và luật chung

1. **Kiếm Sĩ không có phong cách mới.** Mỗi nút bấm là một nét anh đã có trong Tháp, tách ra để người chơi tự gọi. Chỉ Q có hiệu ứng mới, và nó kéo dài một cú đâm sẵn có.
2. **Ba lớp, ba chất liệu.** Kiếm Sĩ là *ánh hồn trên thép*. Võ phu là *gió và đất*. Trận sư là *mực*. Nhìn chất liệu là biết ai ra đòn, không cần nhìn màu.
3. **Mọi chiêu R để lại một mặt trống đồng trên đất**, mỗi lớp bằng chất liệu của mình. Đây là dấu hiệu chung cho "chiêu lớn" trong cả ba chế độ.

| | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|
| Hình chính | Vệt cắt dài thon hai đầu, kim | Vệt ngắn, vòng tròn, vết nứt | Nét bút dày, vòng khép kín |
| Lớp dưới | Mực mỏng | Bụi `#cbb596`, riêng tường bụi màu xám `#9fa6a6` | Mực dày, che kín nền |
| Lớp sáng | Ánh hồn `#5ff0ff`, thép `#e8fbff` | Gió `#cbf8ff`, sáng ít | Ngọc `#bfe6cf`, mảnh, đến sau mực 2–3 f |
| Vệt khi lướt | Bóng hồn xanh | Bụi và hai vệt gió, **không có bóng** | Bóng mực, tan từ mép |
| Cách tắt | Mòn từ mép vào | Tan nhanh, bụi rơi | Mực khô, tro giấy bay lên |
| Thân người | Hông kéo ngực, ngực kéo tay, tay kéo kiếm | Lực đi từ đất lên, chụp – giữ – thu | Lưng thẳng, tay phải viết, tay trái ra lệnh |
| Nhịp | Lặng, rồi rất nhanh | Khô, ngắn, hai nhịp một | Viết, khép, rồi mới nổ |
| Mặt trống ở chiêu R | Ánh hồn, quay dưới chân | Vòng 12 răng cưa, vành trong, vết nứt là các tia sao | Băng hoa văn bằng mực, viền màu hệ |

Hiện cả ba lớp dùng chung bóng hồn xanh khi lướt, nên ba cú lướt trông giống nhau. Phải tách.

**Luật cho mọi chiêu**

- **Không dùng đỏ, cam hoặc hổ phách** cho chiêu của người chơi. Vàng `#ffb52e` chỉ dành cho bậc cuối.
- **Mạnh hơn là nhiều hơn và lớn hơn**, không phải đổi màu.
- **Ba bậc sáng:** lõi gần trắng, màu hệ, rồi mực. Hiệu ứng luôn che bớt nền để vẫn đọc được trên tuyết.
- **Một nét chính, thêm một hoặc hai nét mảnh** lệch 1–2 f. Không chồng nhiều lớp sáng.
- **Lặng trước khi nổ.** Chiêu R và F có ít nhất 4 f gần như không có ánh sáng trước khung trúng. Vành báo mảnh trên đất vẫn được giữ trong lúc lặng.
- **Vòng tròn có nghĩa.** Vòng nhỏ lại là gom lực, xuyên, đỡ hoặc dời chỗ. Vòng lớn ra là đẩy hoặc nổ.
- **Vùng của mình khác vùng của địch.** Của địch: vành liền, bên trong có mực đỏ, màu *đầy dần* ra tới vành. Của mình: vành có răng cưa hoặc hoa văn, *vơi dần*. Không chiêu nào của người chơi được tô đầy một vòng tròn.
- **Mọi dấu trên đất của người chơi nằm dưới lớp cảnh báo.**
- **Hoa văn chỉ lấy từ trống đồng Đông Sơn.** Không có chữ viết, kể cả nét trông giống chữ.

**Màu hệ.** Trảm `#dcecff`, Xuyên `#5b9bff`, Phá `#2fd08c`. Gió, bụi, mực và ánh hồn giữ nguyên ở mọi hệ.

| Chiêu | Hệ lấy từ đâu | Phần nhận màu hệ |
|---|---|---|
| Kiếm Sĩ Q, F, Vạn Kiếm | Không theo hệ | Luôn là ánh hồn |
| Phi Kiếm, Kiếm Luân | Hệ của từng thanh kiếm | Nét mực của kiếm đó |
| Song Kình | Mỗi đòn một hệ | Dấu trúng |
| Hộ Thể | Hệ của quyền đang dùng | Nắm đấm và ba vạch nấc |
| Địa Chấn | Hệ của quyền đang dùng | Vết nứt, răng cưa, cột đất |
| Liên Hoàn | Hệ của chiêu vừa trúng | Viền đòn kết và dấu trúng |
| Bốn chiêu trận | Hệ của trận | Vành, hình bên trong, nét nổ |

**Đọc được ở cả bốn mùa.** Tôi đã thử cả bảy chiêu mới trên nền xuân, hạ, thu và đông. Tường bụi và vành trong của Địa Chấn lúc đầu màu cát, lên tuyết và nền thu thì ngả cam, quá gần màu cảnh báo. Tôi đã đổi sang xám và màu gió.

![Bảy chiêu mới trên nền đông, thu và hạ](concepts/skills/nen-kho.jpg)

### 5.4 Kiếm Sĩ

![Bốn nút của Kiếm Sĩ và hàng so sánh ba đường thẳng](concepts/skills/kiem-si.jpg)

**Nét sẵn có nào thành nút nào**

| Nút | Nét sẵn có | Giữ nguyên | Thêm |
|---|---|---|---|
| Đánh | Ba nhát. Nhát ba có bốn dạng (Tam Thức) | Tất cả | – |
| Đánh khi kiếm trong vỏ | Cư Hợp | Tất cả | – |
| Đỡ | Kiếm chéo, vòng khép, nhát trả | Tất cả | – |
| **Q** Xuyên Vân | Dạng *đâm* của nhát ba. Trong code nó đã tên là "Xuyên Vân" | Clip `thrust`, hai kim sáng, ba vòng khí, vệt trên đất | Thân người đi xuyên qua, bóng hồn, nhát cắt mở muộn |
| **E** Phi Kiếm | Phi kiếm, gồm cả lúc thu về | Tất cả | – |
| **R** Kiếm Luân | Kiếm Luân của Tháp | Toàn bộ hiệu ứng | Dáng tay lúc mở và lúc phóng. Hiện anh chỉ chạy tiếp |
| **R** khi ý đầy | Vạn Kiếm Quy Tông | Tất cả | – |
| **F** Nhất Thiểm | Nhất Thiểm | Tất cả | – |

**Tam Thức giữ nguyên:** đứng yên là *chém bổ*, bước tới là *đâm*, bước lùi là *xoay*, bước ngang là *hất*. Q là phiên bản đủ độ dài của dạng đâm.

**Ba đường thẳng phải phân biệt được** (hàng "So sánh" trong ảnh)

| | Nhát ba, dạng đâm | Q Xuyên Vân | F Nhất Thiểm |
|---|---|---|---|
| Thân người | Dừng trước mặt địch | Đi xuyên qua, dừng phía sau, mặt vẫn hướng tới | Lướt xuyên qua trong 7 f, quay lưng, đang tra kiếm |
| Lúc gây sát thương | Khi mũi kiếm tới | Khi lướt ngang qua | Khi kiếm vào vỏ (f22) |
| Ánh sáng | Có ngay | Có ngay, rồi một vết cắt mảnh mở sau | Một sợi tóc, lặng 11 f, rồi vết cắt lớn và sao mở cùng lúc |

Vết cắt muộn của Q mảnh bằng nửa của F và không có sao trên người trúng. **Sao lớn chỉ dành cho F.**

#### Q · Xuyên Vân (31 f, mới)

*Một mũi kim kéo người đi theo nó.*

| Khung | Thân | Hiệu ứng | Âm, máy quay |
|---|---|---|---|
| 0–7 | Kéo kiếm lùi qua sườn phải, gối chùng, tay trái khép ấn | Một vòng hồn khép vào sườn, 0,55 → 0,12 m. Không gì khác | Hơi rút, rất nhỏ |
| 8–15 | Đi 4,6 m. Kiếm và chân sau thành một đường thẳng, tay trái hất ra sau | Tối đa 6 bóng hồn, hai kim ở tầm ngực (nửa bề rộng 9 và 17 cm), ba vòng khí 0,56 / 0,43 / 0,30 m | `pierce` hạ tông ×0,72. Máy quay đẩy 0,1 m theo hướng lướt |
| 10–15 | Người trúng giữ dáng 4–5 f | Mỗi người trúng một vạch ngang và giọt mực | `cut` |
| 15–17 | Giữ dáng duỗi | Nhát cắt mảnh mở dọc đường vừa đi, viền mực bên dưới | – |
| 18–31 | Hạ kiếm, hông về giữa. Lướt để hủy từ f18 | Nét mòn từ mép, vệt trên đất tan sau 0,6 s | – |

Đường lướt dừng ở mép nước, vật cản và mép vòng đấu. Nét cắt vẽ theo đường thật đã đi.

#### E · Phi Kiếm (Tháp 27 f, Thế Giới Mở 18 f, đã có)

*Mỗi hệ kiếm viết một nét khác nhau.*

| Hệ | Nét (của Tháp) |
|---|---|
| Trảm | Nét lông rộng và khô, rụng sợi dọc đường |
| Xuyên | Bậc 1–2 là một nét thẳng. Từ bậc 3 thành rồng mực nhỏ, khép hàm khi trúng |
| Phá | Bay lên rồi rơi, để lại xoáy mực trên đất |

Trong Tháp giữ nguyên. Thế Giới Mở cần hai việc:

1. **Mang ba nét này sang.** Hiện cả ba hệ hiện chung một dải mảnh.
2. **Khớp tay với kiếm.** Kiếm rời đi ngay khung đầu, trước khi tay chỉ ra. Cho clip bắt đầu từ khung tay duỗi hết (f10). Phần còn lại vừa với 18 f của server nên **không thêm độ trễ**.

#### R · Kiếm Luân (giữ 42–420 f, đã có trong Tháp)

*Mặt trống quay dưới chân, kiếm là các tia.*

| Lúc | Thân | Hiệu ứng (đã có) |
|---|---|---|
| Mở, 23 f | **Mới:** tay trái khép ấn trước trán rồi giữ (f0–6 của clip `cast`) | Vành sáng, mặt trống mở, sóng nước thấp |
| Giữ | Chạy và chém bình thường | Mỗi kiếm một vệt mực theo hệ, ướt ở đầu, khô ở đuôi |
| Phóng | **Mới:** tay trái đẩy ấn ra trước (f6–27 của clip `cast`) | Vòng lan tới 7,35 m, kiếm bắn ra mọi hướng |

Hai động tác tay chạy trên lớp thân trên nên không cần clip mới và không khóa chân. Đang chém thì nhát chém thắng, dáng tay bỏ qua.

Ở Thế Giới Mở mỗi người chỉ có 2 phi kiếm. Vòng kiếm khi đó gồm 2 kiếm thật và 4 bóng kiếm rỗng ruột. Tổng 6 là đúng số vệt mực mà shader vòng kiếm vẽ được.

#### R khi ý đầy · Vạn Kiếm Quy Tông (243 f, đã có trong Tháp)

*Vạn kiếm trở về làm một.*

| Khung | Hình |
|---|---|
| 45 | Kiếm mọc quanh mặt trống |
| 69–153 | Mưa tám nhịp |
| 165–200 | **Quy tông:** mọi kiếm rời con mồi, cuốn về một điểm và thành đại kiếm. Mặt trống thứ hai mở bên dưới |
| 200–206 | Đại kiếm treo, lặng |
| 207 | Giáng, vành mực loang ra |

Giữ nguyên trong Tháp. Ở Thế Giới Mở: không dừng đồng hồ, không hút màu màn hình, máy quay lùi tối đa 20%, mưa kiếm vẽ bằng một lô chung. Võ Đài không dùng chiêu này, R luôn là Kiếm Luân.

#### F · Nhất Thiểm (31 f, đã có trong Tháp)

Rời chỗ f4, tới nơi f11, lặng, tra kiếm f22 rồi đường cắt mới mở. Giữ nguyên trong Tháp, kể cả cách gọi cũ là lướt vào địch đang choáng. F là cách gọi thứ hai, cùng luật. Ở Thế Giới Mở bỏ màn mực toàn cảnh, khoảng lặng vẫn đủ vì chỉ có một sợi sáng.

### 5.5 Võ phu

![Bốn chiêu của Võ phu](concepts/skills/vo-phu.jpg)

*Đẩy gió và đất, không đẩy ánh sáng.* Thẳng trước, cong sau. Tay phải luôn là nắm đấm, vì bộ dựng dáng chưa xòe được tay này. Model chỉ còn 463 tam giác dưới trần nên không thêm chi tiết nào lên người.

#### Đòn thường (22 / 22 / 30 f, trúng ở 7 / 7 / 10, đã có)

| Đòn | Thân | Hiệu ứng |
|---|---|---|
| 1, quyền trái | Hông xoay 50°, chân trước trượt 12 cm, quyền phải ở nhà | Một vệt gió từ vai, vòng 0,34 m |
| 2, quyền phải | Hông quất 66°, gót phải nhấc | Như đòn 1, từ vai phải |
| 3, hai tay cùng đẩy | Sụp thấp f5, bước 0,56 m f10, giữ tới f17 | Hai vệt gió, vòng 0,72 m, bụi |
| 3, dạng hẹp | Lao dài 0,8 m, cả người một đường thẳng | Kim gió, ba vòng nhỏ dần |
| 3, dạng rộng | Xoay trọn vòng trên gót trước | Hai vành gió, vòng đất, bụi |

#### Q · Song Kình (30 f, đã có)

*Một cú lướt, hai đòn, hai hệ.*

| Khung | Thân | Hiệu ứng |
|---|---|---|
| 0–11 | Lướt sát đất tối đa 5 m, thân chúi 28°, hai nắm đấm kéo phía sau, dừng cách địch 1,3 m | Hai vệt gió 15 cm, bụi mỗi mét. **Sửa:** bỏ bóng hồn, bụi dày hơn |
| 12 | Chưởng trái | Hệ thứ nhất. Trảm: ba nhát chéo. Xuyên: kim, hai vòng, sao. Phá: vòng 0,8 m, vết nứt gần 1 m, bụi |
| 22 | Quyền phải, hông quất 80° | Hệ thứ hai. **Thêm:** máy quay đẩy 0,14 m |
| 22–30 | Thu tay | – |

**Tiếng:** đòn hai hiện không kêu. Hai đòn dùng chung tiếng `cleave`, mà tiếng này chặn lặp trong 0,2 giây, trong khi hai đòn chỉ cách nhau 0,17 giây. Cần hai tiếng riêng, đòn sau trầm hơn.

#### E · Hộ Thể (dựng 8 f, giữ 2–4 s, mới)

*Khiên không phải quả cầu. Khiên là hai cẳng tay.*

| Lúc | Thân | Hiệu ứng | Âm, máy quay |
|---|---|---|---|
| f0–4 | Hai nắm đấm kéo mạnh xuống hông | Hai vệt gió rơi theo tay | Hơi hít |
| f8 | Cẳng tay bắt chéo trước ngực, tấn thấp và rộng | Chữ thập gió, vòng dưới chân, bụi quanh người | Dập khô |
| Giữ | Thân trên giữ thế, chân vẫn đi được | Chữ thập mờ thở theo nhịp 6 f. Vòng chân rộng 14 cm, có bốn răng cưa hướng vào, **vơi dần** theo thời gian còn lại | – |
| Mỗi đòn đỡ được | Lùi nửa gang, tay rung | Vòng khép vào cẳng tay, hai vệt sáng chạy ngược lên hai tay, nắm đấm sáng thêm **một nấc**, một vạch hiện trước vòng chân. Tối đa ba nấc | `catch` trầm, cao dần theo nấc |
| Thả, trúng ở f8 | Bước dài, chưởng trái và quyền phải cùng đẩy thẳng | Tường gió ba vành khuyết xếp chồng, bụi quạt ra trước. Độ rộng theo số nấc | Dập trầm. Máy quay đẩy 0,1–0,2 m |
| Hết giờ | Tay hạ xuống | Vòng khép lại, không nổ, mất nấc | Hơi thở ra |

**Luật (đề xuất)**

- Bấm E lần nữa để thả. Đủ ba nấc thì tự thả.
- Đỡ nửa vòng phía trước. Đòn từ sau lưng vẫn trúng.
- Giữ 2 giây, mỗi đòn đỡ được thêm 0,7 giây, tối đa 4 giây. Võ Đài cố định 1,5 giây.
- Đang giữ thì đi chậm còn 60% và không đánh được. Lướt thì bỏ khiên và mất nấc.

**Khác đòn đỡ thường:** đỡ thường chỉ lóe chữ thập 0,2–0,34 giây và không có gì dưới đất. Khi Hộ Thể đang bật thì không vẽ thêm chữ thập của đòn đỡ thường và hai nắm sáng của Tá Lực.

#### R · Địa Chấn (54 f, nổ lần hai ở f114, mới)

*Anh đấm xuống đất một lần. Đất trả lời.*

| Khung | Thân | Hiệu ứng | Âm, máy quay |
|---|---|---|---|
| 0–8 | Xoay hông, gom quyền phải bên sườn | Vành mảnh 2,7 m trên đất, giữ tới f24. Vòng gió khép vào nắm đấm, bụi quanh chân bị **hút vào** | Tiếng hút trầm |
| 8–18 | Quyền giơ quá đầu, gót rời đất 15 cm | Chỉ nắm đấm sáng dần. Lặng | Im |
| 18–24 | Rơi, nắm đấm kéo thẳng xuống | Một vệt gió ngắn từ f21 | Im |
| 24 | Dập: hông thấp 0,45 m, gối phải gần chạm đất, tay trái văng ra sau | Vết nứt 2,7 m, hai vòng dày lan nhanh, tường bụi xám thấp dưới 0,5 m, 12 mảnh đá | `boom`. Rung ngắn 8 f, tắt được |
| 24–54 | Giữ 8 f, đứng dậy bằng chân trước. Lướt để hủy từ f40 | Vòng 12 răng cưa hiện quanh vết nứt, **đỉnh răng đúng bán kính nổ lần hai (3,7 m)** | – |
| 54–114 | Tự do đi và đánh | Răng cưa tắt lần lượt như kim đồng hồ. Vết nứt **đập bốn nhịp**, càng về cuối càng dồn (f56, 82, 100, 109) | Trống xa theo nhịp đập |
| 114 | – | Vết nứt sáng bừng, sáu cột đất, vòng lan 3,7 m | `boom` thấp hơn lần đầu |

Đối thủ không thấy răng cưa vơi dần, vì vơi dần nghĩa là sắp an toàn. Họ thấy một vòng cảnh báo 3,7 m *đầy dần* từ f74 đến f114.

#### F · Liên Hoàn (40 f, mới)

*Hai quyền thấp, rồi một đòn kết đã được chiêu trước quyết định.*

Hai nhịp đầu (f10 trái, f18 phải) đấm ngang bụng, người chúi, để khác đòn thường vốn đấm ngang ngực. Nhịp ba ở f26:

| Vừa trúng bằng | Đòn kết | Thân | Hiệu ứng | Dấu trên đất |
|---|---|---|---|---|
| Q | **Xuyên Tâm** | Bước dài sau một nắm đấm | Kim gió dài 4 m xuyên hết hàng địch, ba vòng nhỏ dần | Một rãnh dài |
| E | **Đẩy Sơn** | Hai tay cùng đẩy | Tường gió ba lớp tầm 3,3 m, đẩy lùi cả nhóm | Một cung bụi |
| R | **Toàn Phong** | Xoay trọn vòng trên gót trước | Vành gió 2,7 m, bụi tung quanh người | Một vành |

Ba đòn kết là ba dạng nhát ba sẵn có ở cỡ lớn, để nhìn là nhận ra Võ phu. Khác nhát ba thường ở bốn điểm: có viền màu hệ, lớn hơn khoảng 1,3 lần, để lại dấu trên đất nửa giây, và giữ dáng cuối 8 f.

Ô chiêu F trên HUD đổi hình theo đòn kết sắp ra, và mờ đi khi hết cửa sổ 4 giây.

### 5.6 Trận sư

![Bốn chiêu của Trận sư](concepts/skills/tran-su.jpg)

*Mực đi trước, ánh ngọc theo sau.* Tay phải viết, tay trái bắt ấn ra lệnh. Trận luôn qua ba bước: viết, khép vành, rồi mới có tác dụng. Mỗi hệ khác nhau ở **chuyển động**: gió thì quay, sét thì chớp, đá thì đứng yên.

#### Đòn thường (24 / 24 / 31 f, trúng ở 8 / 8 / 11, đã có)

| Đòn | Thân | Hiệu ứng |
|---|---|---|
| 1, nét ngang | Bút từ sau quét ra trước, tay trái mở làm đối trọng | Vệt ngọc từ tay tới địch, một nét mực trên người trúng |
| 2, nét dọc | Bút giơ quá đầu rồi hạ, ngực ưỡn rồi cúi | Như đòn 1, nét đứng |
| 3, chấm | Thu bút về hông, đâm thẳng, bước dài 0,56 m | Dấu mực trong một vòng 0,95 m |
| 3, dạng hẹp | Bút kéo từ sau, vạch thấp ra trước | Dải mực trên đất dài 8,5 m |
| 3, dạng rộng | Vòng bút trên đầu rồi dập xuống | Vòng mực 2,4 m, sáu tia |

**Sửa:** dấu của đòn 3, và nhất là dấu khi đỡ chuẩn, đang gợi hình chữ viết. Thay cả hai bằng ngôi sao trống đồng có vành răng cưa. Đòn 1 và 2 đổi thành hai nét cong.

#### Q · Di Trận (28 f, mới)

*Người và trận là hai đầu của cùng một nét mực.*

| Khung | Thân | Hiệu ứng | Âm |
|---|---|---|---|
| 0–6 | Kéo bút ra xa phía sau, nghiêng mình, ấn chỉ thẳng về trận | Hai vòng mực cùng khép: một dưới chân, một ở trận | Tiếng bút quệt khô |
| 6–8 | – | **Nét mực chạy trước**, nối hai chỗ | – |
| 8–16 | Lướt nghiêng trong nét, bút kéo phía sau, để lại bóng mực | Lõi ngọc mảnh từ f9. Hai vệt sáng đi ngược chiều nhau | `dash` nhẹ |
| 16 | Đáp, tay trái ấn xuống đất | Mực bắn thành giọt. Trận mở lại ở chỗ vừa rời đi | `volley` ngắn |
| 16–28 | Về thế. Lướt để hủy từ f18 | Nét mực khô dần. Trận giữ nguyên thời gian còn lại | – |

#### E · Bày Trận (30 f, đã có)

| Khung | Thân | Hiệu ứng |
|---|---|---|
| 0–14 | Hạ thấp, quét bút một vòng sát đất | Vệt ngọc và nét mực chạy tới chỗ đặt, vành 3 m khép dần |
| 14–24 | Đứng lên, tay trái đẩy ấn về trận | Vành khép kín |
| 24 | Giữ ấn | Nhịp mở. Gió: ba lưỡi. Sét: bốn tia. Đá: đất nứt, bảy cột 1,1 m |
| Mỗi giây sau đó | Tự do | Một lưỡi, một tia hoặc hai cột. Vành vơi dần theo số nhịp còn lại |
| Hết 8 nhịp | – | Vành co lại trong 0,8 s, tro giấy bay lên |

Giữ nguyên động tác. Sửa phần mực, vì hiện gần như không thấy (mục 6.6), và thêm tiếng riêng.

#### R · Đại Trận (60 f, mới)

*Viết thêm một vòng bên ngoài vòng cũ.*

| Khung | Thân | Hiệu ứng | Âm, máy quay |
|---|---|---|---|
| 0–12 | Vươn người, bút vẽ một vòng trên đầu | Một vành mực mảnh trên cao. Vành báo 5 m trên đất, giữ tới f32 | Tiếng bút dài |
| 12–24 | Sụp thấp, xoay cả người, bút quét đất | Vành thứ hai lan từ 3 lên 5 m quanh trận | Trống nhỏ, dồn |
| 24–28 | Đứng dậy, tay trái chỉ trời, hai ngón khép | Băng hoa văn trống đồng mở **giữa** hai vành: thân hình là mực, chỉ viền có màu hệ | – |
| 28–32 | Giữ ấn | Không thêm gì. Lặng | Im |
| 32 | Giữ ấn | 12 nét hệ cao 1,3 m dựng dọc vành ngoài trong nửa giây, giọt mực bắn ra | `gong` nhỏ. Máy quay lùi 8% |
| 32–60 | Hạ tay. Lướt để hủy từ f46 | Băng dịu còn 60% và đứng đó đến khi trận tắt | – |

Lòng trận **không tô**. Trận cũ bên trong vẫn chạy như trước.

#### F · Khai Trận (34 f, mới)

*Tay phải hạ bút, tay trái ra lệnh.*

| Khung | Thân | Hiệu ứng | Âm |
|---|---|---|---|
| 0–6 | Tay trái đưa ấn ra trước, bút hạ sau lưng | Trận sáng lên | – |
| 6–10 | Hai ngón khép thành **nắm đấm** | Vành sập nhanh vào tâm | Hút vào |
| 10–14 | Giữ nắm đấm | Chỉ còn một điểm sáng trên một chấm mực. Lặng | Im |
| 14–18 | Giữ nắm đấm | Nổ theo hệ. Gió: các lưỡi quét xoáy ra ngoài. Sét: các tia đánh xuống. Đá: đất nứt, các cột dựng lên | Tiếng của hệ, tông thấp |
| 18–34 | Mở tay về ấn. Lướt để hủy từ f22 | Giọt mực khô, tro giấy bay lên | – |

**Số nét bằng số nhịp trận còn lại, từ 1 đến 8**, nên nổ sớm trông mạnh hơn và đúng là mạnh hơn.

**Q, R, F cần trận của mình đang đứng, trong vòng 12 m** (đề xuất)

- Không có trận thì ô chiêu mờ. Bấm vào hiện "Chưa có trận" hoặc "Trận quá xa" và không tốn hồi chiêu.
- Khi trận tách làm hai vòng: Q đổi với vòng gần hướng nhìn nhất, R và F tác dụng lên cả hai.
- Vòng mang hai hệ thì nổ cả hai, mỗi hệ một nửa số nét.
- Server kéo chỗ đáp của Q về đất đi được. Không có chỗ thì từ chối và báo "Không tới được". Trong Võ Đài, không đổi chỗ ra ngoài vòng đấu.

### 5.7 Động tác nền

![Tám dáng nền của ba lớp](concepts/skills/dang-nen.jpg)

**Tính cách qua dáng đứng.** Kiếm Sĩ gọn và lặng, tay trái luôn có việc. Võ phu thấp, rộng, trọng lượng ở hông. Trận sư thẳng lưng, bước nhỏ, bút là phần kéo dài của tay.

In đậm ở cột đầu là trạng thái còn thiếu ở cả ba lớp. **Mới** trong ô là clip thay cho clip đang mượn của Kiếm Sĩ.

| Động tác | Nhịp chính | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|---|
| Đứng yên *(đã có)* | thở | Kiếm chúc, vai gần như không động | Nhún theo hơi thở | Đầu bút vẽ số tám nhỏ trong không khí |
| **Thế chiến đấu** 96 f lặp | hạ thấp 6 cm, thở nhanh hơn | Mũi kiếm ngang ngực địch, ấn trước ngực | Tấn rộng, quyền trước ngang vai | Đứng nghiêng, bút sau vai, ấn chìa ra |
| **Đi bộ** 60 f lặp | gót – mũi, hông đung đưa | Tay trái giữ vỏ kiếm, kiếm thả sau | Vai lăn, hai tay buông thấp | Bút sau lưng, tay trái trước bụng |
| Đi rình 34 f lặp | hạ thấp, bước chậm | *(đã có)* | **Mới:** hai nắm đấm trước bụng, vai cuộn | **Mới:** bút nằm ngang, tay trái dò trước |
| Chạy 38 f *(đã có)* | – | Kiếm kéo sau | Hai tay đánh nhịp | Bút bên hông |
| **Chạy nhanh** 30 f lặp | sải dài, chúi 30° (Trận sư 17°) | Kiếm thẳng ra sau, vai thấp | Đầu thấp, tay đánh mạnh | Lưng vẫn thẳng, vạt áo bay |
| **Xoay tại chỗ** 20 f, hai bên | đầu trước, hông sau 3 f, chân cuối | Kiếm theo sau hông | Chân trụ miết đất | Một bước nhỏ xoay trên mũi chân |
| Lướt 14 f | đổ người f0–3, bay f3–11 | *(đã có)* tay trái mở phía trước | **Mới:** vai phải dẫn, hai nắm đấm che mặt | **Mới:** nghiêng mình, bút kéo nét mực ngắn |
| Lấy đà chiêu (`cast`) 27 f | giữ tới khung trúng | *(đã có)* | **Mới:** quyền gom bên sườn, tấn thấp | **Mới:** bút kéo ra sau, ấn chìa về mục tiêu |
| Đỡ 19 f, phản đòn 24 f | chạm f3 | *(đã có)* kiếm chéo trước mặt | **Mới:** hai cẳng tay dựng, đỡ xong đấm trả nửa nhịp | **Mới:** cán bút chéo, ấn chạm vào cán |
| Trúng đòn nhẹ 18 f | giật f0–4, về f10 | *(đã có)* | **Mới:** chỉ ngực giật, chân không nhích | **Mới:** cả người lùi, tay giữ mũ khăn |
| **Choáng nặng** 36 f | khuỵu f0–10, giữ, gượng dậy | Chống kiếm xuống đất, một gối | Một gối, quyền phải chống đất | Còng người, chống bút, tay ôm ngực |
| **Ngã** 32 f | mất thăng bằng f0–12, chạm đất f18, nảy nhẹ | Ngửa, kiếm vẫn trong tay | Ngửa, hai khuỷu chống, gối co | Quỵ hai gối, một tay chống đất |
| **Đứng dậy** 40 f | co chân f0–12, đẩy f24, về thế f40 | Tay trái đẩy đất, kiếm quét thấp giữ khoảng cách | Hai quyền ép đất, bật lên | Quỳ một gối, bút vạch một nét rồi đứng |
| Gục 84 f | – | *(đã có)* | **Mới:** cố đứng một nhịp rồi đổ | **Mới:** bút rơi trước, người sau |
| Dáng chào (`title`) 240 f lặp | thở chậm | *(đã có)* | **Mới**, làm cuối: ôm quyền rồi buông | **Mới**, làm cuối: bút dựng bên vai, cúi đầu nhẹ |

`cast` là dáng đối thủ nhìn thấy suốt lúc lấy đà trong Võ Đài, nên phải làm trước các clip mượn khác. Hiện hai lớp kia vẫn chỉ tay như Kiếm Sĩ.

**Khi nào bật** (đề xuất)

| Trạng thái | Điều kiện |
|---|---|
| Thế chiến đấu | Có địch trong 12 m, hoặc trong 3 giây sau khi đánh |
| Đi bộ | Cần điều khiển đẩy dưới 50%, hoặc đang bị làm chậm dưới 3 m/s. Trong phố vẫn chạy (chốt khi làm 3d): tốc độ ở đó là 6,4 m/s, dáng đi bộ sẽ phải bước nhanh gấp ba. Muốn đi bộ trong phố thì phải hạ tốc độ trước, đó là luật của server và chưa có bước nào làm |
| Chạy nhanh | Chạy liền 1,5 giây ngoài chiến đấu. **Chỉ đổi dáng, tốc độ vẫn 6,4 m/s**, nên không đụng tới server |
| Xoay tại chỗ | Đứng yên và đổi hướng trên 60° |

**Luật ngã và choáng ở Thế Giới Mở và Võ Đài** (đề xuất)

- **Ngã** chỉ do đòn nặng của trùm, hai lần nổ của Địa Chấn, đại kiếm của Vạn Kiếm và vòng phóng của Kiếm Luân. Từng nhịp của Kiếm Luân, mưa kiếm và nhịp trận chỉ gây trúng đòn nhẹ.
- **Choáng nặng** chỉ do đòn nặng của trùm hoặc bị vỡ tư thế.
- **Bất tử từ lúc chạm đất (f18 của Ngã) đến hết f40 của Đứng dậy**, để không ai bị đè tại chỗ. Lướt ra được từ f24 của Đứng dậy, khi đó hết bất tử.
- Sau khi ngã hoặc choáng nặng, người chơi miễn cả hai trong 3 giây. Võ Đài là 6 giây.

**Trong Tháp chỉ thêm phần nhìn.** Thế chiến đấu, đi bộ, xoay và dáng tay Kiếm Luân là lớp vẽ, không đổi `src/game`. Ngã và choáng nặng chưa đưa vào Tháp, vì chúng đổi luật chơi, làm ván lưu dở mất hiệu lực và khiến điểm mới không so được với điểm cũ. Đứng yên 0,5 giây vẫn tra kiếm để vào Cư Hợp như hiện nay.

**Kỹ thuật dựng**

- **Dựng bằng chính bộ dựng dáng của game**, không cần Blender hay công cụ ngoài. Tôi đã dựng thử một dáng cho mỗi động tác nền.
- **Chân không trượt.** Clip không tự di chuyển người. Bước chân khớp quãng đường bằng bộ hiệu chỉnh đã có. Người chơi khác hiện chưa dùng bộ này, phải mang sang.
- **Vải do bộ mô phỏng lo.** Model không có xương tay áo, nên muốn tay áo có vệt thì phải vẽ bằng hiệu ứng.
- **Clip chung chủ yếu ở thân dưới.** Thân trên dựng riêng, nếu không Võ phu và Trận sư sẽ lại trông như Kiếm Sĩ cầm nhầm vũ khí.

| Cách dựng | Động tác |
|---|---|
| Riêng từng lớp | Thế chiến đấu, lướt, `cast`, dáng chào |
| Chung thân dưới, riêng thân trên | Đi bộ, đi rình, chạy nhanh, trúng đòn, đỡ và phản đòn, choáng nặng, gục |
| Chung, rồi chỉnh tay và vải | Xoay tại chỗ, ngã, đứng dậy |

**Khối lượng:** 8 clip mới (xoay tính hai bên) nhân 3 lớp là 24, cộng 9 clip mượn nhân 2 lớp là 18.

### 5.8 Bị ngắt, và khi không có ai trong tầm

Tháp giữ luật hiện nay cho năm chiêu cũ của Kiếm Sĩ. Bảng dưới là đề xuất cho Thế Giới Mở và Võ Đài.

| Chiêu | Bị ngắt | Khi không có ai trong tầm |
|---|---|---|
| Xuyên Vân | Tới f7. Từ f8 đi hết đường. Không bất tử | Lướt theo hướng nhìn |
| Phi Kiếm | Kiếm đã rời tay thì vẫn bay | Ô mờ |
| Kiếm Luân | Đòn nhẹ không ngắt. Ngã hoặc choáng nặng thì tan, không phóng | Vẫn mở |
| Vạn Kiếm | Trước f45. Sau đó giảm nửa sát thương nhận vào. Không bất tử như trong Tháp | Vẫn gọi |
| Nhất Thiểm | Không. Bất tử f4–11 | Ô mờ |
| Song Kình | Như hiện nay: còn Tư thế thì đánh nốt, hết thì mất đòn hai | Lướt theo hướng nhìn |
| Hộ Thể | Ngã hoặc choáng nặng thì mất khiên và mất nấc | Vẫn dựng |
| Địa Chấn | Trước f24 thì không có gì. Sau f24 lần nổ hai vẫn tới, kể cả khi anh bị choáng | Vẫn dập |
| Liên Hoàn | Mất các nhịp sau, cửa sổ 4 giây không mở lại | Vẫn ra theo hướng nhìn |
| Di Trận | Trước f8 thì không ai đổi chỗ. Từ f8 đổi trọn | Cần trận, không cần địch |
| Bày Trận | Trước khi vành khép (f24) thì không có trận | Vẫn đặt |
| Đại Trận | Trước f32 thì trận giữ 3 m | Cần trận |
| Khai Trận | Trước f14 thì trận còn nguyên | Cần trận |

Chiêu bị ngắt trước khung có tác dụng trả lại nửa hồi chiêu.

**Nhất Thiểm ở Thế Giới Mở cần một cửa sổ dài hơn.** Hiện quái nhỏ chỉ choáng 14 f, trùm thì không bao giờ, nên F gần như không dùng được. Đề xuất: kẻ bị vỡ tư thế hiện **sơ hở** 60 f, trùm 90 f, với một khe sáng dọc trên người và ô F sáng lên. Sau đó miễn sơ hở 6 giây. Trong Võ Đài, chỉ người vừa bị phản đòn mới sơ hở, 45 f.

### 5.9 Cảm giác đòn, khác biệt giữa các chế độ, máy yếu

**Cỡ đòn** (đề xuất)

| Cỡ đòn | Vệt và hạt | Giữ tư thế khi trúng | Camera | Âm |
|---|---|---|---|---|
| Nhẹ (nhát 1, 2) | Vệt đậm nhất đúng khung trúng, lệch tối đa 1 f | 2–3 f | Không | Vung ở đầu lấy đà, chạm ở khung trúng |
| Vừa (nhát 3, Q, E) | Vệt cộng dấu trên đất | 4–5 f | Đẩy nhẹ | Thêm lớp trầm |
| Nặng (R, F) | Dấu báo trên đất suốt lấy đà, nổ, mảnh vỡ | 6–8 f | Rung ngắn, tắt được | Hút hơi khi lấy đà, dập trầm khi trúng |

#### Ba chế độ

| | Tháp Vô Hạn | Thế Giới Mở | Võ Đài |
|---|---|---|---|
| Dừng hình khi trúng | Có, như hiện nay | Không dừng đồng hồ. Hai người liên quan giữ dáng 2–8 f | Như Thế Giới Mở |
| Rung và đẩy máy quay | Như hiện nay | Chỉ đòn của mình, dùng đúng số ghi trong bảng chiêu. Mức rung nhẹ lấy 45% | Như Thế Giới Mở |
| Màn hình đổi màu | Có ở F và Vạn Kiếm | Không | Không |
| Báo trước cho đối thủ | – | – | **Ít nhất 40 f, như hiện nay** |

**Võ Đài.** Mọi đòn gây sát thương giữ dáng lấy đà ít nhất 40 f rồi mới chạy như bảng chiêu. Dấu cảnh báo hiện từ đầu và đầy dần tới khung trúng:

| Chiêu | Dấu đối thủ thấy |
|---|---|
| Xuyên Vân | Dải thẳng 4,6 m |
| Phi Kiếm | Vạch ngắm mảnh tới mục tiêu |
| Kiếm Luân | Vòng 3,5 m, báo một lần lúc mở |
| Nhất Thiểm | Vạch dọc đường lướt, tới f22 |
| Song Kình | Dải 5 m, cuối dải là vòng nhỏ |
| Liên Hoàn, thả Hộ Thể | Quạt trước mặt |
| Địa Chấn | Vòng 2,7 m, rồi vòng 3,7 m cho lần hai |
| Bày Trận, Khai Trận | Vòng 3 m, hoặc 5 m nếu đã là Đại Trận |
| Đại Trận | Vành 3–5 m |

**Người khác nhìn thấy gì.** Theo cài đặt *Hiệu ứng bạn* đã có. **Đủ:** 32% cho mọi thứ. **Gọn:** 16%, riêng trận 28%. **Tối thiểu:** 0%, riêng trận 28%. Mặt trống của Đại Trận theo mức của trận. Đòn thù địch luôn vẽ đủ và đổi sang màu cảnh báo.

#### Máy yếu, giảm chuyển động, cảm ứng

| Cài đặt | Giữ | Bỏ hoặc thay |
|---|---|---|
| Chất lượng thấp | Hình chính, dấu trên đất, mặt trống | Tường bụi, mảnh vụn, bóng lướt từ cái thứ ba, ảnh phản chiếu |
| Giảm chuyển động | Mọi hình | Máy quay đứng yên, mặt trống không quay, vết nứt đổi độ sáng thay vì đập |
| Tắt chớp sáng | Nét màu hệ, ba vạch nấc của Hộ Thể | Sao và lõi trắng |
| Cảm ứng | Đủ năm nút | Chiêu có hướng tự nhắm mục tiêu gần nhất. Hộ Thể bấm lần hai để thả, không phải giữ ngón |

Đang cưỡi thú mà bấm chiêu thì xuống thú và ra chiêu trong cùng một lần bấm.

### 5.10 Ngân sách và việc kỹ thuật kéo theo

**Số hiệu ứng cùng lúc của một người, đo trong bản thử.** Trần của Thế Giới Mở: 18 vệt cong; nét sáng 72 cái có hạn giờ cộng 12 cái vẽ lại mỗi khung; dấu đất 36 có hạn giờ cộng 72 vẽ lại mỗi khung. Hai phần không dùng chung.

| Chiêu | Vệt cong | Nét sáng | Dấu đất | Khác |
|---|---|---|---|---|
| Kiếm Sĩ Q | 0 | 12 | 2 | bóng hồn |
| Kiếm Sĩ E / F | 0 | 5 / 6 | 1 / 2 | nét mực; F thêm 1 tường nước |
| Kiếm Luân | 0 | 4 | 1 | mặt vòng kiếm, 1 mặt trống, 1 tường |
| Vạn Kiếm | 0 | 9 | 6 | 216 bóng kiếm trong một lô, đại kiếm, 2 mặt trống, 2 tường |
| Võ phu Q / E | 0 / 6 | 10 / 15 | 3 / 10 | – |
| Võ phu R | 0 | 9 | **53** | 1 tường, 1 mặt trống |
| Võ phu F (nhiều nhất) | 7 | 12 | 2 | – |
| Trận sư Q / E | 0 / 4 | 9 / 7 | 16 / 14 | – |
| Trận sư R | 3 | 28 | 16 | 2 lớp mặt trống |
| Trận sư F: gió / sét / đá | 6 / 0 / 0 | 12 / **54** / 18 | 11 / 10 / 10 | – |

- **Địa Chấn tốn quá nhiều dấu đất** vì mỗi răng cưa là hai nét. Hai Võ phu cùng dập là vượt trần. Vẽ cả vòng răng cưa bằng một dấu trong shader thì còn khoảng 5. Đã có: `marks.teeth`.
- **Khai Trận hệ sét tốn quá nhiều nét sáng.** Hai người cùng bấm là vượt trần 72. Gộp nét mực và nét sáng thành một nét có viền mực thì còn khoảng 30, và người khác chỉ vẽ một nửa. Đã có: nét `brushed` và `WorldSeals.storm`, 9 tia là 27 nét, của người khác 15.
- **Lượt vẽ gần chạm trần.** Bốn người ở Quỷ Môn đã đo 75 trên trần 80 ở mức thấp, 110 trên 126 ở mức vừa. Mỗi loại hiệu ứng mới tốn một lượt khi đang dùng. Tường, mặt trống và bóng kiếm tốn hai ở mức vừa và cao vì có ảnh phản chiếu. Phải đo lại bằng `verify:world` trước khi nhận từng chiêu.

**Việc kỹ thuật**

1. **Bộ hiệu ứng cho Thế Giới Mở** (xong ở 4a-2): `src/render/worldKit.ts` có tường, mặt trống, mảnh vụn, bóng kiếm, đại kiếm, dấu mực, mặt vòng kiếm, sợi sáng của Nhất Thiểm; `worldFlights.ts` có ba nét mực của phi kiếm. Chiêu mới lấy từ đó.
2. **Lớp mực và màu hệ mới** (xong ở 4a-2) không còn phụ thuộc cờ `WORLD_AREA_PREVIEW`. Bảng màu là `inkFor` trong `worldInk.ts`.
3. **Mặt trống** (xong ở 4a-2) có tham số `from`: chỉ vẽ từ phần bán kính này trở ra, cho Đại Trận.
4. **Bộ phát clip** cần tham số "phát từ khung a đến khung b" cho Phi Kiếm và Kiếm Luân. Hiện nó luôn trải toàn clip lên thời gian của chiêu.
5. **Clip chiêu mới: 10.** Võ phu bảy (`ward`, `ward_hold`, `ward_out`, `quake`, và ba clip `chain_*`), Trận sư ba (`shift`, `grand`, `unseal`). Kiếm Sĩ không cần. Bộ dựng dáng hiện có làm được bản tạm của cả mười mà không phải mở rộng.
6. **Đăng ký clip** ở `roninMotion.ts` (kiểu, thời gian chuyển, nhóm có thời lượng, nhóm lặp, nhóm thân trên, bảng sải chân cho đi bộ và chạy nhanh), `worldActor.ts` (clip thay thế, clip lặp của người chơi khác, bóng lướt theo lớp), `callings.ts` (tốc độ đi khi ra chiêu) và `contract.json`.
7. **Người chơi khác chỉ có một lớp toàn thân**, nên chân họ khựng khi ra chiêu lúc đang chạy. Bước 3b tách lớp cho họ.
8. **Sự kiện mạng** phải có mã chiêu, người ra chiêu, khung bắt đầu và sự kiện hủy. Trận cần mã riêng vì hiện được nhận ra theo vị trí, đổi chỗ sẽ để lại bóng ma tới 2,4 giây. Bán kính trận đang ghi cứng 3 m ở cả client lẫn server.
9. **Âm thanh:** Võ phu chưa có tiếng nào của riêng mình. Cần hai tiếng gốc mới (quyền chạm, đất dập), còn lại đổi tông từ tiếng sẵn có.

---

## 6. Hiện trạng, rủi ro, lỗi có sẵn

### 6.1 Repo và production

- `origin/main` ở `2b65cdb`. CI xanh, không còn PR nào mở. Repo không có submodule và không dùng LFS.
- **12 mảng gameplay** của Thế Giới Mở (#242, #243) đã có trong `main` nhưng nằm sau cờ `WORLD_AREA_PREVIEW`, đang tắt.
- **Hub II** (#244) đã thay toàn bộ HUD và bảng của Thế Giới Mở. Nó không có cờ tắt và không chạm vào Tháp.
- **Production** bật `WORLD_FEATURES=realm,classes`, 4 chỗ mỗi vùng, tạo nhân vật cần mã mời. Merge vào `main` là tự deploy.

### 6.2 File liên quan

| Mảng | File chính | Hiện trạng |
|---|---|---|
| Tên "Begin" | `src/ui/screens/Title.tsx`; nhãn "Về sân hồ" trong `src/ui/World.tsx`, `WorldEntry.tsx`, `WorldCalling.tsx`, `WorldSettings.tsx`, `WorldSheet.tsx` | Chế độ này chưa có tên trên màn hình, chỉ có nút `Begin`. |
| UI Hub | Thế Giới Mở: `WorldHub.tsx`, `WorldSheet.tsx`, `WorldTraining.tsx`, `worldHud.ts`, `worldHub.css`. Tháp: `src/ui/hud/**`, `src/ui/screens/**`, `hud.css`, `menus.css` | Hai bộ giao diện riêng. Xem mục 6.4. |
| Ngôn ngữ | `src/ui/**`, `src/ui/format.ts`, `src/world/voice.ts`, `index.html` | Không có hệ thống i18n. Tháp dùng tiếng Anh, Thế Giới Mở dùng tiếng Việt. |
| Save của Tháp | `src/engine/profile.ts`, `src/engine/settings.ts`, `src/storage/**` | Toàn bộ nằm trong trình duyệt (localStorage và IndexedDB). |
| Bảng điểm | `server/store.ts`, `server/judge.ts` (SQLite) | Server chạy lại băng ghi của từng lượt, nên kết quả đã được kiểm chứng. |
| Tài khoản Thế Giới Mở | `server/world/store.ts`, `accounts.ts`, `main.ts` (PostgreSQL, schema v5) | Đăng nhập Google, mỗi tài khoản một nhân vật, mọi thay đổi có biên nhận chống ghi trùng. |
| Chiến đấu Tháp | `src/game/**`: `config.ts`, `player.ts`, `parry.ts`, `issen.ts`, `wheel.ts`, `myriad.ts`, `volley.ts` | Chỉ có Kiếm Sĩ. Mô phỏng tất định 60 Hz. |
| Chiến đấu Thế Giới Mở | `src/world/zone.ts`, `callings.ts`, `timing.ts`, `protocol.ts` | Ba lớp, server quyết định. Giao thức chỉ có bốn nút: `slash`, `dash`, `cast`, `auto`. |
| Cảnh giới, trang bị | `src/world/{progression,build,workshop,compare}.ts`, `src/game/schoolBuild.ts` | Cảnh giới không cộng chỉ số. Hai ô đồ, đang tắt cờ. |
| PvP | `src/world/{versus,bouts}.ts`, `server/world/{versus,spar}.ts` | Chỉ đấu trong vòng ở Băng Hồ, 300 HP cho mọi người, không có hạng. Đang tắt cờ. |
| Phím | `src/engine/keys.ts`, `input.ts`, `src/ui/touch/TouchControls.tsx` | Cùng một phím làm hai việc khác nhau ở hai chế độ. Q, R và F đều đã có việc. Xem bảng phím ở Phase H. |
| Animation | `src/render/actors/motion.ts`, `roninMotion.ts`, `src/render/worldActor.ts`; clip dựng bằng code trong `scripts/{ronin,vophu,transu}` | Tháp có hệ phân lớp tốt. Trong Thế Giới Mở chỉ nhân vật của chính người chơi dùng hệ đó. |
| VFX, SFX | `src/render/worldFists.ts`, `worldSeals.ts`, `worldBlades.ts`, `worldEffects.ts`; `src/audio/**`; `src/engine/feel.ts` | SFX tổng hợp bằng code. Bảng rung và hitstop chỉ áp dụng cho Tháp. |
| Map, ánh sáng | Tháp: `src/render/stage.ts`, `environment.ts`, `src/render/world/**`. Thế Giới Mở: `src/render/shore.ts` (833 dòng). Chung: `stylized.ts`, `post.ts`, `quality.ts`, `palette.ts` | Màu theo đỉnh cộng nhiễu thủ tục. Model môi trường không có texture ảnh. |

### 6.3 Phát hiện ảnh hưởng lớn nhất

1. **Võ phu và Trận sư chưa tồn tại trong Tháp.** Mô phỏng, phước lành, phi kiếm và bảng điểm của Tháp đều viết cho Kiếm Sĩ. Đưa hai lớp này vào Tháp là phần lớn nhất của kế hoạch.
2. **Thế Giới Mở chỉ có một nút chiêu cho mỗi lớp.** Kiếm Luân, Vạn Kiếm Quy Tông và Nhất Thiểm chỉ có trong Tháp. Muốn có Q/E/R/F phải đổi giao thức, luật server, dự đoán phía client, HUD và cảm ứng.
3. **Yêu cầu gộp dữ liệu đảo ngược một quyết định cũ.** `docs/mmorpg/expansion-plan.md` mục 13 ghi không dùng chung tài khoản với sân hồ và không tự gộp hai kho. Chủ dự án đã xác nhận bỏ quyết định này ngày 28/12/2026, nên mục đó sẽ được sửa ở Phase 2.
4. **Server chỉ kiểm chứng được một phần tiến trình của Tháp.** Kết quả lượt chơi trên bảng điểm đáng tin. XP kiếm phái, dấu quyết đấu và sách hồn do trình duyệt tự ghi, người chơi sửa được.
5. **Đăng nhập chung vướng hai giới hạn hiện có.** Tạo nhân vật cần mã mời, và mỗi vùng chỉ có 4 chỗ. Người chỉ chơi Tháp không được phép tốn chỗ hoặc bị chặn vì thiếu mã.
6. **Khối lượng chữ lớn.** Khoảng 3.300 câu tiếng Việt khác nhau (khoảng 18.900 từ) và khoảng 900 câu tiếng Anh (khoảng 3.900 từ).
7. **Dự án có hai giao diện.** Thế Giới Mở vừa chuyển sang Hub II, còn Tháp giữ giao diện cũ. Người chơi đổi chế độ là gặp bố cục, phím và ngôn ngữ khác.
8. **PvP và cảnh giới đang theo luật ngược với ý mới.** `expansion-plan.md` mục 11 chuẩn hóa PvP, `expansion-balance.md` mục 1 không cho cảnh giới cộng chỉ số. Hai luật này nằm trong code, tài liệu và test, nên phải đổi cả ba cùng lúc.
9. **Server đang đọc ngược câu tiếng Việt của chính nó.** Sổ đối soát hằng ngày đọc biên nhận bằng cách tìm các đoạn như `+1 Quặng ·` hoặc `Đã mở `. Dịch câu đó sang tiếng Anh là sổ báo lệch. Đây là việc phải làm đầu tiên ở bước 1d.

### 6.4 Hiện trạng giao diện

Tôi đã mở bản đang chạy công khai và xem màn đầu, cài đặt, sách hồn, bảng điểm, HUD và tạm dừng của Tháp. Hub II của Thế Giới Mở chỉ xem qua code, tài liệu và số đo của Codex.

| | Tháp Vô Hạn | Thế Giới Mở (Hub II) |
|---|---|---|
| Diện tích HUD, 1280×720 | **17,4%** (tôi đo) | **9,6%** (Codex đo) |
| Diện tích HUD, điện thoại ngang | **41,1%** ở 667×375 (tôi đo) | **23,1%** ở 844×390 (Codex đo) |
| Sinh lực | Thanh dài góc dưới trái, kèm bốn đồng hồ hồn, nhiệt, ý, lưỡi kiếm | Chân dung, HP, tư thế, tu vi gọn một cụm |
| Chiêu | Quạt phi kiếm ở giữa, chữ `Dash`, `Volley` hai bên | Sáu ô lục giác có phím và hồi chiêu |
| Góc trên phải | Nút chọn mùa, đồ thị hiệu năng, tạm dừng | Bản đồ tròn, tiện ích, mục tiêu |
| Trang | Mỗi màn một khung toàn màn hình riêng | Một khung bên, lùi từng cấp, HP luôn hiện |
| Cài đặt | 29 mục, đổi được phím | 10 mục, thêm 5 mục khi bật preview. **Không đổi phím được tại đây** |
| Ngôn ngữ | Tiếng Anh | Tiếng Việt |
| CSS | 17 file, 45 cỡ chữ, 28 điều kiện màn hình | 2 file, 23 cỡ chữ, 24 điều kiện màn hình |

Phần đã dùng chung: nút, ô chọn, đồng hồ đo, phông, màu gốc, cảnh báo. Phần đang có hai bản: khung trang, cụm sinh lực, ô chiêu, thanh trùm, thông báo, màn cài đặt, bộ biểu tượng, biến màu (`--soul`, `--companion`, `--shade` chỉ khai báo cho Thế Giới Mở).

### 6.5 Rủi ro và nợ kỹ thuật

| Rủi ro | Mức | Cách xử lý |
|---|---|---|
| Sửa `src/game` làm đổi phiên bản luật và mã băng ghi | Cao | Gom thay đổi theo đợt. Đưa chữ ra khỏi `src/game/config.ts` một lần, để sau đó sửa chữ không đổi luật. |
| Merge vào `main` là lên production | Cao | Mọi phần mới nằm sau cờ, mặc định tắt. |
| Server Thế Giới Mở gửi câu tiếng Việt hoàn chỉnh, và lưu cả câu trong biên nhận | Cao | Gửi mã và tham số. Trước đó, biên nhận phải có dữ liệu có cấu trúc để sổ đối soát thôi đọc câu chữ. Giữ đường đọc cho biên nhận cũ. |
| `voice.ts` đổi lời theo lớp bằng cách thay chuỗi con ("kiếm" thành "quyền") | Cao | Cách này không dùng được cho tiếng Anh. Thay bằng khóa riêng cho từng lớp. |
| Khoảng 120 file test phụ thuộc vào câu chữ | Trung bình | Chuyển test sang khóa, hoặc chạy cố định ở `vi`. |
| **Chỉ có 4 chỗ mỗi vùng**, và phép đo sức chứa đang dừng theo yêu cầu của bạn. Thế Giới Mở và Võ Đài không thể là chế độ chính với sức chứa này | Cao | Đo lại sức chứa trước khi mở rộng (câu 30). Võ Đài dùng phòng riêng để không tranh chỗ. |
| Cảnh giới cộng chỉ số làm lệch cân bằng PvE đã đo | Cao | Làm sau cờ, chạy lại bộ cân bằng, giữ trần Lực chiến 2.000. |
| Bốn trên chín cặp lớp theo tay nghề lệch ngoài 45–55% (38.880 trận giả lập của Codex) | Cao | Chỉnh trước khi mở xếp hạng ở bước Vd. |
| Mất tài khoản Google thì chưa có cách lấy lại nhân vật. Khi Tháp cũng lưu theo tài khoản, mất Google là mất cả hai | Cao | Mã khôi phục ở bước 2a (câu 31). |
| Dung lượng tải trang mở đầu chỉ còn khoảng 1,25 MB dưới trần 13,75 MB | Trung bình | Clip và texture mới nạp sau trang mở đầu. |
| CSP không cho chạy WASM, nên không dùng được bộ giải nén KTX2 hoặc Draco thông thường | Trung bình | Dùng WebP/AVIF, hoặc bạn duyệt nới CSP (câu 14). |
| Chất lượng `low` chỉ còn 5 draw call dưới trần ở Quỷ Môn (75/80, Codex đã giảm từ 85) | Trung bình | Bước 5a gộp lệnh vẽ trước khi thêm chi tiết. |
| **Chữ nghiêng tiếng Việt bị vỡ.** `fonts.css` không nạp phông nghiêng có dấu, nên "Thế giới mở · Bến Đèn" hiện dấu tách rời. 24 chỗ dùng kiểu chữ này | Trung bình | Thêm một file phông 7 KB ở bước Ha. Kiểm tra phông hiện có không bắt được lỗi này. |
| Bản Unreal nhập thẳng `src/ui/Interface` và CSS của Tháp | Trung bình | Đổi giao diện Tháp sẽ đổi luôn bản Unreal (câu 15). |
| Bản Unreal ghim mã nguồn render của web | Trung bình | Mỗi PR sửa VFX phải cập nhật ghim, hoặc tạm ngưng đồng bộ (câu 15). |
| Chưa đo trên điện thoại thật hoặc với người chơi thật | Trung bình | Đưa vào nghiệm thu, cần thiết bị của bạn. |
| Cơ sở dữ liệu chỉ nằm trên một máy, chưa có sao lưu định kỳ ra ngoài | Cao | Bạn đặt sao lưu trước bước 2b. |

### 6.6 Lỗi hình và tiếng có sẵn

Tôi gặp những lỗi này khi dựng thử chiêu. **Bảy lỗi của bước 4a-2 đã sửa** (nhánh `feat/ground-for-effects`), số dòng trong bảng là của mã trước khi sửa. Màu đòn của đối thủ thuộc bước Va: vệt chém và phi kiếm của họ đã đỏ theo, vì cả game nay dùng chung một bảng màu, phần còn lại vẫn làm ở Va. Cái chuông sửa ở 5f.

| Lỗi | Ở đâu | Cách sửa |
|---|---|---|
| Mực của Trận sư gần như không thấy. Shader làm lõi nét sáng lên gần trắng, kể cả khi màu là mực | `kindle()` trong `shading.ts`, dùng ở `marks.ts`, `glints.ts`, `arcs.ts` | Nét mực có độ sáng 0, vành rộng 0,42 m, che 92%. Đã thử, đọc rõ |
| Cả ba lớp để lại cùng một bóng hồn xanh khi lướt | `worldActor.ts:201, 291` | Võ phu bỏ bóng, Trận sư dùng bóng mực |
| Màu hệ chưa thống nhất. Khi cờ vùng tắt (mặc định), hai lớp mới dùng bảng màu cũ có hồng và hổ phách. Khi bật, vành đổi màu nhưng đòn trúng và tro thì không | `worldSeals.ts:226, 295, 322, 346–360, 374`; `worldFists.ts:208, 275–292, 313` | Dùng chung một bảng màu hệ, không phụ thuộc cờ |
| Mọi dấu trên đất của người chơi vẽ đè lên vùng đỏ của địch khi cờ vùng tắt | Thứ tự lớp trong `shading.ts` | Đưa xuống dưới lớp cảnh báo, hoặc bật `aboveEffects` cho mọi khu |
| Cú đâm của Kiếm Sĩ trong Thế Giới Mở vẽ thành vệt bổ dọc của nhát ba thường | `worldEffects.ts:155–170` | Thêm nhánh cho dạng đâm: hai kim, ba vòng |
| Vệt chém và phi kiếm của Kiếm Sĩ đối địch vẫn màu xanh hồn khi cờ vùng tắt | `worldEffects.ts:168, 246` | Đổi sang màu cảnh báo, trước khi mở Võ Đài |
| Đòn hai của Song Kình không kêu | `WorldApp.ts:283`, `sounds.ts` (`cleave` chặn lặp 0,2 s) | Hai tiếng riêng |
| Dấu đòn ba và dấu đỡ chuẩn của Trận sư gợi hình chữ | `SIGN` trong `worldSeals.ts:52`, dùng ở 179 và 333 | Thay bằng ngôi sao trống đồng có vành răng cưa |
| Chuông có chữ Hán, trái với luật mỹ thuật của dự án. Cùng model là Hồng Chung của Tháp | `scripts/blender/models/bell.py` | **Đã sửa:** bốn hình khắc thay chữ, lưới sáng riêng mà Tháp đang dùng vẫn giữ |

---

## 7. Quyết định và câu hỏi

### 7.1 Đã chốt

| # | Nội dung | Quyết định |
|---|---|---|
| 1 | Video tham chiếu Q/E/R/F | *TARAE: The Unbound* (YouTube `1MTbqojrRVw`) |
| 2 | Vai trò Q/E/R/F và chiêu của ba lớp (mục 5.2) | Đúng ý. Tên chiêu mới chốt sau. |
| 3 | Võ phu và Trận sư trong Tháp | Có. Làm ở bước 4e. |
| 4 | Bỏ quyết định cũ "không dùng chung tài khoản với sân hồ" | Có |
| 5 | Đồ và chỉ số Thế Giới Mở trong Tháp | Không tính, ở mọi lượt (câu 21 mở rộng từ "lượt xếp hạng"). |
| 6 | Đổi tiến trình Tháp cũ thành XP hoặc tiền Thế Giới Mở | Không đổi. Giữ nguyên giá trị trong Tháp. |
| 7 | Mã mời cho người chỉ chơi Tháp | Không cần. Mã mời chỉ áp dụng khi vào Thế Giới Mở. |
| 17 | Sảnh chung | Nâng cấp màn đầu thành sảnh: vào nhanh, không cần mạng. Sau đó thêm cổng Tháp ở Bến Đèn làm lối vào phụ. |
| 18 | Quạt phi kiếm ở giữa dưới HUD của Tháp | Giữ, thu nhỏ. |
| 19 | Mở bảng trong lúc chơi | Tháp dừng trận, Thế Giới Mở chạy tiếp. |
| 20 | Các chế độ chính | Ba chế độ: Tháp Vô Hạn, Thế Giới Mở, PvP. PvP ra khỏi Thế Giới Mở thành chế độ riêng. |
| 21 | Sức mạnh trong Tháp | Cân bằng theo lớp, không theo chỉ số tài khoản. |
| 22 | Sức mạnh trong PvP | Theo cảnh giới, chỉ số và trang bị của Thế Giới Mở. **Thay** luật chuẩn hóa cũ. |
| 23 | Phạm vi PvP | Trước mắt chỉ 1v1. |
| 24 | Hướng của Thế Giới Mở | Cày cảnh giới và trang bị, tham khảo TARAE. |
| – | Style của Kiếm Sĩ | Tách ra nhiều nút nhưng giữ style hiện tại của bộ kĩ năng. |

Câu 1–7 và 17–19 chốt ngày 28/12/2026, câu 20–24 theo ý bạn gửi sau đó. Quyết định 17–19 chốt theo [Hub Tháp Vô Hạn – bản mẫu](https://claude.ai/artifact/A6XBceY8kNScXXEadS9XNK).

### 7.2 Câu hỏi đã chốt theo đề xuất, xếp theo đợt

Ngày 29/12/2026 chủ dự án duyệt cả plan, nên cột **Đề xuất** là quyết định. Số câu giữ như các bản trước.

| Đợt | # | Câu hỏi | Đề xuất | Trước bước |
|---|---|---|---|---|
| 1 | 29 | Tên gọi: "Võ Đài" cho PvP, và "Kiếm Sĩ" hay "Kiếm tu"? Game đang ghi Kiếm tu, bạn viết Kiếm Sĩ | Võ Đài, và Kiếm Sĩ ở mọi nơi | 0 |
| 1 | 15 | Bản Unreal có cần đồng bộ khi giao diện và VFX của web thay đổi không? | Ghim ở bản hiện tại, đồng bộ một lần ở cuối | Ha |
| 2 | 8 | Có bắt buộc đăng nhập để chơi Tháp không? | Không, khách vẫn chơi được | 2a |
| 2 | 9 | Mỗi tài khoản một nhân vật đổi được lớp (như hiện nay), hay ba nhân vật riêng? | Giữ một nhân vật | 2a |
| 2 | 31 | Mất tài khoản Google thì lấy lại nhân vật bằng cách nào? | Mã khôi phục dùng một lần, người chơi tự lưu khi liên kết | 2a |
| 2 | 25 | Cảnh giới cộng bao nhiêu sức mạnh? | Mỗi cảnh +1% lực, +1,5% HP. Trần mọi nguồn là 2.000 Lực chiến, tức gấp đôi nhân vật mới | Wb |
| 2 | 26 | Hai người chênh sức mạnh thì xử lý thế nào? | Giữ nguyên chỉ số thật, ghép người gần nhau (5%, rồi 10%), bên mạnh hơn thắng được ít điểm hơn. Không ép chỉ số trong trận | Vb |
| 2 | 27 | Thể thức một trận? | Thắng 2 trong 3 hiệp, mỗi hiệp tối đa 90 giây, được đổi bộ giữa hai hiệp | Vc |
| 2 | 30 | Có cho đo lại sức chứa máy chủ không? Phép đo này đang dừng theo yêu cầu của bạn, và 4 chỗ mỗi vùng là quá ít cho hai chế độ chính | Có, đo trên máy thử, không đụng production | 0b |
| 3 | 10 | Tháp và Võ Đài thưởng gì, trần mỗi ngày bao nhiêu? | Tro và trang trí, **không** cho tu vi. Trần chung khoảng một giờ chơi Thế Giới Mở (210 tro) | 2c |
| 3 | 11 | Ai duyệt bản dịch tiếng Anh của phần cốt truyện? | Tôi dịch, bạn duyệt cốt truyện và tên riêng | 1c |
| 4 | 12 | Bảng phím thống nhất ở Phase H có được không? Người chơi Thế Giới Mở sẽ phải quen lại phím mở Kiếm phổ, Bản đồ và Đồng hành. | Được | He |
| 4 | 16 | Bật 12 mảng cảm giác chiến đấu mới (`WORLD_AREA_PREVIEW`) khi nào? Bốn mặc định Codex đang giữ: không thêm thanh tài nguyên thứ hai, thua Quỷ Môn vẫn có phần nhỏ (20 XP, 4 tro), có nhạc cho Thế Giới Mở, giữ nguyên dấu không trúng đòn cũ khi Thạch Vệ khó hơn | Bật cùng đợt 4, giữ cả bốn mặc định. Chiêu lớn hiện trên ô R | 3e |
| 4 | 32 | Luật ngắt chiêu, ngã, sơ hở và báo trước 40 f ở mục 5.7–5.9 có được không? | Được, chỉnh số khi chơi thử | 3d |
| 5 | 28 | Trang bị bốn ô, dị bảo cố định theo trùm, không có chỉ số ngẫu nhiên. Được không? | Được | Wd |
| 5 | 13 | Mục tiêu FPS và máy thấp nhất cần hỗ trợ? Bạn có điện thoại nào để thử? | 60 trên máy tính, 30 trên điện thoại tầm trung | 5b |
| 6 | 14 | Có asset hoặc ảnh tham chiếu cho map không? Có cho nới CSP để dùng texture nén KTX2 không? | Làm 5a–5e trước, chưa nới CSP | 5f |

### 7.3 Còn thiếu từ video tham chiếu

Ghi chép trong repo chỉ suy ra được một phần. Nếu bạn muốn bám sát video, tôi cần bạn xác nhận:

- Chiêu nào bấm một lần, chiêu nào giữ.
- Chiêu nào được phép hủy bằng lướt hoặc bằng chiêu khác.
- Có mang sang chuột phải và chiêu tích nấc không. Kế hoạch này chưa có.
- Mốc thời gian của những đoạn bạn thích nhất về cảm giác đòn.
- Đoạn nào về trang bị bạn muốn giống nhất. Nếu có video khác quay phần rèn đồ hoặc bảng kỹ năng, gửi thêm cho tôi.

---

## 8. Checklist nghiệm thu

Một bước chỉ xong khi các ô liên quan được đánh dấu và có bằng chứng (log, ảnh, hoặc số đo). Một đợt chỉ xong khi mọi bước của nó xong và bạn đã chơi thử.

### Chung cho mọi PR

- [ ] `pnpm typecheck`, `pnpm test`, build và CI xanh, gồm cả C++ nếu chạm nguồn mà bản Unreal ghim
- [ ] Phần mới nằm sau cờ. Tắt cờ thì hành vi như cũ
- [ ] Không vượt trần dung lượng trang mở đầu 13,75 MB

### Phase 0: tên chế độ

- [ ] Không còn chữ `Begin` hoặc "sân hồ" trên màn hình
- [ ] Mỗi khái niệm chỉ có một tên trong bảng thuật ngữ, dùng ở cả ba chế độ
- [ ] Save cũ mở được nguyên vẹn
- [ ] Có bộ ảnh và số đo mốc của cả hai chế độ

### Phase 1: EN/VI

- [ ] Đổi ngôn ngữ giữa trận: mọi chữ đổi ngay, không tải lại, không mất trạng thái
- [ ] CI chặn khóa thiếu và chuỗi viết cứng mới
- [ ] Đi hết các màn ở `en` không gặp câu tiếng Việt nào, trừ tên riêng, và ngược lại
- [ ] Không tràn hoặc cắt chữ ở 375 px và 1280 px với giả ngôn ngữ dài hơn 35%
- [ ] Biên nhận cũ trong cơ sở dữ liệu vẫn đọc được
- [ ] Sổ đối soát cân khi một nửa biên nhận theo câu cũ, một nửa theo mã mới
- [ ] Ngôn ngữ theo tài khoản khi đăng nhập trên máy thứ hai

### Phase H: UI Hub chung

- [ ] Khung trang, sinh lực, ô chiêu, thanh trùm, thông báo, cài đặt, biểu tượng: mỗi thứ chỉ còn một bản, ba chế độ cùng dùng
- [ ] Không còn mã màu và cỡ chữ viết cứng ngoài bộ nền. CI chặn trường hợp mới
- [ ] Mỗi nhóm trang mở bằng cùng phím và ở cùng vị trí trong ba chế độ
- [ ] HUD của Tháp khi đánh sóng tối đa 11% ở 1280×720 và 28% ở 667×375, đo bằng cùng cách với bảng ở mục 6.4. Bản mẫu đạt 10,9% khi đánh sóng; khi gặp trùm là 13,8%, mức trần cho lúc này chốt ở bước Hc là 14% và 31%
- [ ] Sảnh, HUD, năm nhóm trang và bản điện thoại ngang khớp bố cục bản mẫu đã duyệt
- [ ] Mở sảnh và vào Tháp được khi không có mạng
- [ ] Không có cụm HUD nào chồng nhau ở chín cỡ màn của Hub II. Nút cảm ứng từ 44 px
- [ ] Đi hết sáu nhóm chỉ bằng bàn phím, chỉ bằng tay cầm, chỉ bằng chạm. Esc lùi một cấp, một nút về thẳng trận
- [ ] Phím đã tự gán trước đây vẫn đúng sau khi nâng cấp
- [ ] Đổi phím ở một chế độ có hiệu lực ở chế độ kia. Hai lệnh khác nhau không còn chung một tên
- [ ] Chữ nghiêng tiếng Việt hiện đúng dấu ở cả 24 chỗ, có test phông cho kiểu nghiêng
- [ ] Chữ 200%, giảm chuyển động, cảnh báo vàng hoạt động ở cả hai chế độ
- [ ] Ảnh Thế Giới Mở trước và sau khi tách thành phần chung không khác, ngoài phần chủ ý
- [ ] Số lệnh vẽ và thời gian khung hình trong trận không tăng
- [ ] Từ sảnh vào một trong ba chế độ tối đa hai lần bấm

### Phase 2: dữ liệu chung

- [ ] Sao lưu ra ngoài máy chủ đang chạy, và đã thử phục hồi từ bản đó
- [ ] Nâng cấp v6 lên v7 trên bản sao dữ liệu, số nhân vật và tổng tài sản không đổi
- [ ] Nộp cùng một phiếu kết quả 10 lần chỉ cộng một lần. Phiếu sửa tay bị từ chối
- [ ] Ngắt mạng ở từng bước nhập save: save trên máy còn nguyên, tài khoản không ở trạng thái nửa vời
- [ ] Hai thiết bị ghi cùng lúc: không mất kỷ lục, sách hồn hoặc đồ
- [ ] Hoàn tác một lần nhập trả về đúng ảnh chụp trước đó
- [ ] Tắt cờ `tower`: Tháp chạy được bằng save trên máy
- [ ] Chơi Tháp không chiếm chỗ trong vùng Thế Giới Mở
- [ ] Cùng một băng ghi Tháp cho cùng kết quả với tài khoản mới và tài khoản đủ đồ, ở cả ba lớp
- [ ] Xóa nhân vật thì xóa cả hồ sơ Tháp và cài đặt theo tài khoản
- [ ] Lấy lại được nhân vật khi mất tài khoản Google, và người khác không dùng được cách đó

### Phase 3: animation

- [ ] Chân trụ trượt dưới 2 cm khi đi, chạy, chạy nhanh, với cả người chơi khác
- [ ] Hướng thân lệch dưới 2° sau chuỗi 20 lần lướt và chém
- [ ] Không giật khớp khi chuyển trạng thái, gồm cả khi bị ngắt giữa chừng
- [ ] Vừa chạy vừa ra đòn: thân dưới giữ nhịp chạy
- [ ] Ngã, đứng dậy và choáng khớp giữa client và server. Không ai bị đánh ngã hai lần trong thời gian miễn
- [ ] Ván Tháp lưu trước khi đổi vẫn mở và chơi tiếp được
- [ ] Test tự động: mọi mốc frame data nằm trong độ dài clip

### Phase 4: Q/E/R/F, kiểm tra cho từng chiêu của từng lớp

- [ ] Đủ bốn pha: lấy đà, hiệu lực, theo đòn, thu đòn
- [ ] Khung trúng của clip, hitbox, vệt chém, âm và rung lệch nhau tối đa 1 f trên máy người chơi
- [ ] Hủy và đệm phím đúng bảng. Bấm lúc không dùng được thì hiện đúng lý do
- [ ] Bàn phím, tay cầm, cảm ứng đều dùng đủ chiêu. Phím đã tự đổi được giữ
- [ ] Chơi được ở độ trễ 150 ms, dự đoán không làm giật vị trí
- [ ] VFX không che cảnh báo của địch, không dùng màu cảnh báo, và dấu trên đất nằm dưới lớp cảnh báo
- [ ] Bị ngắt ở từng pha thì đúng bảng ở mục 5.8, không để lại hiệu ứng treo
- [ ] Trong Võ Đài, mọi đòn gây sát thương báo trước ít nhất 40 f
- [ ] Bốn người cùng ra chiêu R ở Quỷ Môn: lượt vẽ và số hiệu ứng dưới trần (`verify:world`)
- [ ] Đặt cạnh ảnh ở mục 5: đúng hình chính, đúng khung, đúng chất liệu của lớp. Tắt màu vẫn nhận ra lớp nào đang ra chiêu
- [ ] Kiếm Sĩ: quay song song Tháp trước và sau, năm chiêu cũ không đổi hình
- [ ] Chiêu vẫn đọc được khi tắt chớp sáng, bật giảm chuyển động và ở mức chất lượng thấp
- [ ] Băng ghi Tháp chạy lại ra cùng kết quả ở server
- [ ] Bạn chơi thử và xác nhận Võ phu, Trận sư ngang chất lượng Kiếm Sĩ

### Phase 5: đồ họa

- [ ] Ảnh trước và sau ở bốn mùa, cả hai chế độ, ba mức chất lượng
- [ ] Đạt bảng ngân sách ở Phase 5, gồm cả bộ nhớ GPU
- [ ] Cảnh báo nguy hiểm vẫn đọc rõ ở mọi mùa

### Phase W: cảnh giới và trang bị

- [ ] Mỗi nhóm cờ ở bước Wa-1 và Wa-2 có một buổi chơi thử, ghi lại lỗi và thời gian
- [ ] Con số trên trang Chỉ số đúng bằng con số server dùng để tính đòn
- [ ] Tổng mọi nguồn không vượt 2.000 Lực chiến
- [ ] Sau Wb, hai tuyến săn vẫn lệch nhau tối đa 10% tu vi mỗi giờ, và người mới vẫn qua được cảnh I–II trong thời gian cũ
- [ ] Bậc ải cao hơn cho nhiều hơn bậc dưới tối đa 15% tu vi mỗi giờ
- [ ] Thẻ so sánh luôn ghi phần bị mất. Không món nào mạnh hơn mà không nói rõ cái giá
- [ ] Sổ đối soát cân sau khi thêm ô đồ, dị bảo và hồn trùm
- [ ] Người chỉ chơi một mình, không PvP, đạt được mọi mốc sức mạnh

### Phase V: Võ Đài

- [ ] Đòn của đối thủ luôn mang màu cảnh báo, kể cả vệt chém và phi kiếm của Kiếm Sĩ
- [ ] Có kết quả đo sức chứa trước khi mở cho người chơi
- [ ] Từ sảnh vào trận không cần đi bộ và không chiếm chỗ trong vùng Thế Giới Mở
- [ ] Đổi đồ hoặc lên cảnh thì chỉ số trong trận đổi đúng bảng ở mục 2.5
- [ ] Hai nhân vật bằng chỉ số: ba cặp lớp nằm trong 45–55% ở cả ba mức tay nghề
- [ ] Trong mức chênh 10%, bên yếu hơn vẫn thắng ít nhất 25% số trận khi cùng tay nghề (máy đấu hiện cho 21–44%, nên có cặp chưa đạt)
- [ ] Mất mạng, tắt tab, xin thua, hết giờ, hòa, server khởi động lại: mỗi trường hợp ra đúng một kết quả
- [ ] Gửi lại cùng một kết quả 10 lần chỉ đổi điểm một lần
- [ ] Hai tài khoản đấu đi đấu lại không cày được điểm hoặc tro
- [ ] Chơi được ở độ trễ 150 ms. Phần báo trước của đòn không bao giờ ngắn hơn hiện nay
- [ ] Không có ai chờ thì trong 60 giây được mời đấu bóng
- [ ] Có ít nhất 30 trận giữa người thật trước khi mở xếp hạng

### Phase 6: FPS chiến đấu và cân bằng

- [ ] Đo liên tục 300 s: p95 tối đa 20 ms ở `medium`, 33,3 ms ở `low`, với lượng địch và hiệu ứng cao nhất
- [ ] Bộ nhớ không tăng dần sau 30 phút chơi
- [ ] XP/h ba lớp lệch tối đa 10%. Số tầng trung vị của ba lớp trong Tháp lệch tối đa 10%
- [ ] Tháp và Võ Đài cộng lại không vượt trần tro mỗi ngày
- [ ] Đã thử trên ít nhất một điện thoại thật

---

## 9. Những gì chưa kiểm chứng

**Kế hoạch chung**

- Tôi đã xem giao diện Tháp trên bản công khai, chưa chơi sâu. Chưa chạy test hoặc build.
- Chưa xem trực tiếp Hub II: bản công khai cần đăng nhập, và Docker trên máy không phản hồi nên chưa dựng được Thế Giới Mở tại chỗ.
- Số về hiệu năng và cân bằng lấy từ tài liệu trong repo.
- Tôi chưa xem trực tiếp video tham chiếu, chỉ đọc ghi chép đã có.
- Tỷ lệ thắng theo mức chênh sức mạnh là máy đấu với máy, dùng luật trận hiện tại. Người thật có thể khác nhiều.
- Các con số cho cảnh giới, hồn trùm, ải săn, điểm hạng và mùa là đề xuất, chưa mô phỏng.
- Chưa đo Võ Đài tốn bao nhiêu máy chủ cho mỗi trận.
- Số câu chữ đếm bằng script nên có thể lệch vài phần trăm.
- 11% và 28% cho HUD của Tháp là mục tiêu đề xuất, suy ra từ số đo của Hub II. Bản mẫu mới đo ở 1280×720 và 844×390 (23,5%), chưa đo ở 667×375.
- Chưa bấm thử từng nút ngay trên trang bản mẫu, và chưa thử bản mẫu với bàn phím, tay cầm hoặc điện thoại thật.
- Số PR của từng đợt cộng từ cỡ S, M, L, XL, nên chỉ cho biết đợt nào lớn hơn đợt nào.

**Chiêu và động tác**

- Mới xem từng khung, chưa xem chuyển động liên tục. Nhịp và độ nặng phải chỉnh khi chơi thử.
- Dáng nền mới là một khung mỗi động tác, chưa phải clip. Các clip mượn cần thay mới có dáng của lướt và đỡ.
- Ảnh chụp ở một chỗ duy nhất (Bến Đèn). Chưa thử bãi băng và các bãi săn khác.
- Chưa chụp: rồng mực của Xuyên bậc 3, phi kiếm hệ Phá, chiêu ở 32% độ mạnh, và chiêu đổi sang màu cảnh báo trong Võ Đài.
- Chưa đo lượt vẽ và FPS của các chiêu khi có nhiều người.
- Mọi luật ghi *đề xuất* (ngắt, ngã, sơ hở, Hộ Thể, tầm 12 m) chưa mô phỏng và chưa chơi thử.
- Concept chiêu và động tác chưa gồm quái, trùm và NPC.

---

## 10. Các tài liệu cũ trong repo

Plan này không xóa tài liệu nào của repo. Chỗ nào luật khác nhau thì theo plan này.

| Tài liệu | Còn dùng làm gì | Phần bị thay |
|---|---|---|
| `mmorpg/plan.md`, `expansion-plan.md`, `expansion-delivery.md` | Thiết kế và điều kiện nghiệm thu của Thế Giới Mở | `expansion-plan.md` mục 11 (PvP chuẩn hóa) và mục 13 (không dùng chung tài khoản) |
| `mmorpg/expansion-balance.md`, `realm-progression.md` | Nhịp cày, giá rèn, mười cảnh giới | `expansion-balance.md` mục 1–2 và `realm-progression.md` mục 1 (cảnh giới không cộng chỉ số) |
| `mmorpg/classes.md` | Luật ba lớp | Phần giao đấu |
| `mmorpg/tarae-*.md`, `area-surveys.md` | 12 mảng sau cờ `WORLD_AREA_PREVIEW` | – |
| `mmorpg/hub-design-v2.md`, `hub-implementation.md` | Chuẩn gốc của Phase H | Bảng phím |
| `endless-plan.md`, `leaderboard-plan.md`, `flying-blades-plan.md`, `soul-swords-plan.md` | Phần Tháp đã làm xong. Đầu file `soul-swords-plan.md` còn ghi chưa xong, nhưng cả sáu bước đã có | – |
| `rebuild-plan.md` | Làm lại quái và trùm của Tháp. **Chưa nằm trong plan này** | – |
| `sword-school.md` | Kiếm Đường, giữ nguyên | – |

**Việc còn dở của Thế Giới Mở** (theo `implementation-status.md`: 27 trên 40 mã đã xong) và chỗ của nó trong plan này:

| Mã | Còn thiếu | Làm ở |
|---|---|---|
| E02 | Sao lưu ngoài máy chủ | Việc của bạn, trước 2b |
| E12 | Bãi đông đạt khi bật vùng thử với mọi tính năng, chưa đạt khi tắt `stature`. Tắt vùng thử cũng chưa đạt từ khi có bốn chiêu | 3e đã rút lực đẩy của nhát thứ ba. Lợi thế nhỏ hơn biên của 101 hạt giống, cần chủ dự án quyết |
| E08, E18, E21, E26, E32, V04 | Cần người chơi thật hoặc máy thật | 6b |
| E23, E24, E31 | Người trực, kiểm duyệt, nơi nhận báo động | Trước khi mở bang và chợ ở Wa-2 |
| E33 | Đo sức chứa, sao lưu ngoài máy chủ | 0b |
| E34 | Raid tám người, đấu bang 4v4 | Ngoài phạm vi lúc này |
