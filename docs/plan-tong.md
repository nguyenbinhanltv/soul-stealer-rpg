# Plan tổng Hồn Kiếm

Cập nhật ngày 31/12/2026. **Chủ dự án đã duyệt toàn bộ plan ngày 29/12/2026**, mọi câu ở mục 7.2 làm theo đề xuất.

**Đã làm xong cả sáu đợt, trừ hai bước:** đo sức chứa (0b, để sau) và cảnh lớn cho map (5f, chờ asset). Từ 31/12/2026 người chơi có đủ ba chế độ, ba lớp với bốn chiêu, hai ngôn ngữ, một sảnh và một tài khoản. **Đã làm nhưng còn đóng:** Võ Đài xếp hạng, mùa, bang và chợ. Việc kế tiếp là đủ 30 trận Võ Đài giữa người thật, rồi mở xếp hạng và mùa đầu tiên.

Từng bước ở mục 3.2. Từng cờ ở [STATUS.md](STATUS.md#switches). Bằng chứng để mở cờ ở [checks.md](checks.md#what-the-switches-were-opened-on).

File này gộp kế hoạch chính, concept chiêu và động tác, và phần UI Hub thành một. Đây là bản duy nhất còn hiệu lực cho chương trình này.

| Bạn muốn | Đọc |
|---|---|
| Nắm toàn bộ trong vài phút | Mục 1 |
| Biết từng chế độ có gì, luật gì | Mục 2 |
| Biết làm gì trước, làm gì sau | Mục 3 |
| Xem chi tiết kỹ thuật từng phần | Mục 4 |
| Xem chiêu, hiệu ứng, động tác từng khung hình | Mục 5 |
| Xem hiện trạng trước khi làm (29/12/2026), rủi ro, lỗi đã sửa | Mục 6 |
| Trả lời câu hỏi | Mục 7 |
| Kiểm tra khi nghiệm thu | Mục 8 |

**Từ dùng trong file**

- **Đợt**: một chặng có kết quả chơi được. **Phase**: một mảng việc. **Bước**: phần việc nhỏ nhất, có mã như `1a`, `Hb`.
- **Đo được**: đọc từ code, file GLB, số đo có sẵn trong repo, hoặc mô phỏng tôi đã chạy. **Đề xuất**: số để bắt đầu. Số nào đã chốt khác đề xuất thì file này ghi số đã chốt.
- **Đang mở**: người chơi có. **Còn đóng**: đã có trong code, chưa bật cho người chơi.
- **f**: khung hình, 60 f mỗi giây.
- **Cỡ**: S là một PR nhỏ, M là 1–2 PR, L là 3–5 PR, XL là từ 6 PR. Đây là ước lượng theo số file bị chạm, không phải cam kết thời gian.

---

## 1. Tóm tắt

### 1.1 Đích đến

Ba chế độ chính, dùng chung **một nhân vật, một tài khoản, một giao diện và một bộ chiêu**.

| Chế độ | Sức mạnh tính theo | Hiện nay | Còn lại |
|---|---|---|---|
| **Tháp Vô Hạn** | Chuẩn, như nhau cho mọi người cùng lớp | Mở với ba lớp, bảng theo lớp, tiến trình theo tài khoản | Mùa đi sau Võ Đài xếp hạng |
| **Thế Giới Mở** | Cảnh giới, chỉ số, trang bị | Mở trọn, trừ bang và chợ. Mỗi vùng 4 chỗ, tạo nhân vật cần mã mời | Đo sức chứa rồi nâng chỗ. Bang và chợ chờ người trực |
| **Võ Đài 1v1** | Lấy từ Thế Giới Mở | Mở từ sảnh, 4 trận cùng lúc, chưa tính hạng | 30 trận người thật, rồi xếp hạng |

Phần dùng chung:

- **Ngôn ngữ:** tiếng Việt và tiếng Anh, đổi ngay khi đang chơi.
- **Giao diện:** một sảnh ba thẻ, một HUD, sáu nhóm trang ở cùng vị trí. Lấy Hub II của Thế Giới Mở làm chuẩn.
- **Tài khoản:** một nguồn dữ liệu trên server. Khách vẫn chơi Tháp được khi không đăng nhập.
- **Chiêu:** Q áp sát, E đặc trưng, R chiêu lớn, F kết liễu, cho cả ba lớp. Kiếm Sĩ giữ nguyên style.
- **Động tác:** 52 clip đã dựng và đang dùng: 10 clip chiêu, 24 clip nền, và 18 clip mà Võ phu và Trận sư từng mượn của Kiếm Sĩ.
- **Đồ họa map:** năm bước đã xong. Bước thứ sáu cần asset hoặc ảnh tham chiếu.

### 1.2 Sáu đợt

Mỗi đợt dừng ở một bản dùng được.

| Đợt | Bạn nhận được gì | Trạng thái |
|---|---|---|
| **1. Nền chung** | Ba chế độ có tên, bộ khung ngôn ngữ và giao diện sẵn sàng, có số đo mốc | Xong, đang mở |
| **2. Đấu 1v1 trên máy thử** | Từ sảnh vào thẳng trận 1v1, dùng cảnh giới và đồ của mình | Xong, trừ đo sức chứa (0b) |
| **3. Một giao diện, hai ngôn ngữ, một tài khoản** | Đổi chế độ không phải học lại. Chơi được trọn bằng tiếng Anh. Đổi máy không mất tiến trình Tháp | Xong, đang mở |
| **4. Chiêu và động tác mới** | Q/E/R/F cho ba lớp, mỗi lớp có dáng riêng | Xong, đang mở |
| **5. Cày sâu và map đẹp hơn** | Có nơi khó hơn, món đáng nhớ, trùm mới, cảnh đẹp hơn | Xong, đang mở. Còn đóng: bang, chợ. Chưa làm: 5f |
| **6. Xếp hạng, mùa, ba lớp trong Tháp** | Ba lớp trong Tháp, hồ sơ, bảng, việc trong ngày. Mùa đầu tiên cho Tháp và Võ Đài, cùng ngày | Xong phần làm. Còn đóng: xếp hạng, mùa |

Ước lượng ban đầu là 120–198 PR nhỏ. Thực tế dồn thành hơn 50 PR lớn hơn, từ [#247](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/247) trở đi.

### 1.3 Cần gì từ bạn

Mọi câu hỏi ở mục 7.2 đã làm theo đề xuất. Ngày 30/12/2026 bạn chốt thêm: không cần sao lưu ngoài máy chủ, đo sức chứa để sau, đủ 30 trận người thật rồi mới mở xếp hạng.

**Việc chỉ bạn làm được**

| Việc | Để làm gì |
|---|---|
| Rủ người chơi thật vào Võ Đài, ít nhất 30 trận. `scripts/verify/world-matches.mjs` đếm số trận | Mùa đầu tiên. Từ 1/1/2027: xếp hạng mở chạy thử trước, không chờ 30 trận ([hai luồng](mmorpg/vo-dai-hai-luong.md)) |
| Tìm người trực, người kiểm duyệt và nơi nhận báo động | Mở bang và chợ |
| Asset hoặc ảnh tham chiếu cho map | Bước 5f |
| Chọn luật chia công cho tổ bốn người: ai đứng trong 12 m cũng được tính, hay giữ như nay ([số đo](mmorpg/classes.md#thu-nhập-ở-thế-giới-mở)) | Ba lớp cày đều nhau khi đi bốn |
| Thử tay cầm thật, Safari và Firefox | Phần còn lại của bước 6b |

Đã xong: bạn đã thử trên điện thoại thật và chơi thử một số buổi, ngày 30/12/2026. Không có số đo nào được ghi lại từ các buổi đó.

### 1.4 Rủi ro lớn nhất

| Rủi ro | Hiện nay |
|---|---|
| Mỗi vùng chỉ có 4 chỗ, Võ Đài 4 trận cùng lúc | **Còn.** Võ Đài có phòng riêng nên không chiếm chỗ của vùng. Chưa đo máy chủ thật chịu được bao nhiêu (0b), nên giữ giới hạn thấp |
| Một máy chủ, không có bản sao cơ sở dữ liệu ở nơi khác | **Còn, bạn đã chấp nhận** ngày 30/12/2026. Hỏng đĩa là mất nhân vật, tài khoản và phần Tháp mà trình duyệt không còn giữ |
| Chưa có số nào từ người thật | **Còn.** Mọi số cân bằng là máy đánh với máy |
| Merge vào `main` là lên production ngay | **Còn.** Phần mới nằm sau cờ, mặc định tắt. Cờ chỉ mở khi đạt checklist (mục 3.4) |
| Cảnh giới cộng sức mạnh làm lệch cân bằng. Bốn trên chín cặp lớp trong tỉ thí đã lệch sẵn | **Hết trong Võ Đài.** Trần 2.000 Lực chiến. Với bốn chiêu, cả chín cặp nằm trong 47–53% |
| Lượt vẽ ở mức thấp đã 75 trên trần 80 | **Hết.** Bước 5a giảm còn 47–52 với bốn người, trần hạ xuống 62 |
| Gộp dữ liệu làm mất save cũ | **Hết.** Có xem trước, có hoàn tác, save trên máy luôn còn |

### 1.5 Chỗ lệch đã sửa khi gộp

Khi đặt các phần cạnh nhau, tôi thấy bảy chỗ không khớp hoặc bị sót và đã chỉnh:

1. **Màu đòn của đối thủ.** Vệt chém của Kiếm Sĩ đối địch vẫn màu xanh như của mình. Lỗi này từng xếp cùng đợt làm chiêu, tức là sau khi Võ Đài đã mở. Nay sửa ngay ở bước Va.
2. **Bản mẫu Hub mới vẽ hai thẻ chế độ.** Thêm bước H0 để vẽ nốt sảnh ba thẻ, HUD 1v1 và trang kết quả trước khi viết code.
3. **Giao diện Võ Đài (Ve)** từng xếp sau khi mở. Nay làm trong đợt 3, trước khi mở. Bảng hạng đi cùng bước Vd.
4. **Sao lưu ngoài máy chủ** chưa nằm trong plan, nên được thêm làm điều kiện trước bước 2b. Bạn bỏ điều kiện này ngày 30/12/2026.
5. **Đo sức chứa** từng chỉ là một câu hỏi. Nay là bước 0b, để sau theo ý bạn ngày 30/12/2026.
6. **Phase 3 từ cỡ L thành XL.** Cộng cỡ của năm bước bên trong thì L là quá thấp.
7. **Cổng Tháp ở Bến Đèn** đã chốt ở quyết định 17 nhưng chưa có bước nào nhận. Nay nằm ở bước 6c.

---

## 2. Ba chế độ và luật chung

**Tên ba chế độ**

| Tiếng Việt | Tiếng Anh | Trước đây |
|---|---|---|
| Tháp Vô Hạn | Infinite Tower | Nút `Begin`; trong code là "pond", trong tài liệu là "sân hồ" |
| Thế Giới Mở | Open World | "Thế giới mở" |
| Võ Đài | Arena | "Tranh đèn", tỉ thí trong bãi ở Băng Hồ |

Không dùng tên "Luận Kiếm" cho PvP, vì Tháp đang dùng tên này cho phần đấu lại trùm.

### 2.1 Mỗi chế độ có một việc riêng

| | Tháp Vô Hạn | Thế Giới Mở | Võ Đài 1v1 |
|---|---|---|---|
| Người chơi muốn biết | Tôi đánh giỏi tới đâu? | Nhân vật của tôi mạnh tới đâu? | Tôi và nhân vật của tôi có thắng người khác không? |
| Sức mạnh | **Chuẩn**, như nhau cho mọi người cùng lớp | **Cảnh giới, chỉ số, trang bị** | **Lấy từ Thế Giới Mở** |
| Thứ tích lũy | Kiếm, hồn, phước lành trong lượt, hết lượt thì mất | Vĩnh viễn | Điểm hạng theo mùa |
| Thước đo | Tầng cao nhất | Võ cảnh và Lực chiến | Hạng |
| Một lần chơi | 12–24 phút | 10–40 phút | Hai hoặc ba hiệp, máy đấu đánh 30–88 giây mỗi hiệp |
| Phần thưởng | Trang trí, danh hiệu, tro có trần | Mọi thứ làm nhân vật mạnh lên | Như Tháp |
| Hiện trạng | Đang mở với ba lớp, cả Tầng Kiếp. Còn đóng: mùa | Đang mở. Còn đóng: bang, chợ | Đang mở từ sảnh. Còn đóng: xếp hạng |

**Luật quan trọng nhất:** sức mạnh vĩnh viễn chỉ kiếm được ở Thế Giới Mở. Tháp và Võ Đài không bán đường tắt, nên người chỉ thích một chế độ không bị ép chơi chế độ khác.

### 2.2 Sức mạnh nhân vật hiện nay (đo được)

- **Mỗi cảnh cộng +1% lực và +1,5% HP** từ 31/12/2026 (câu 25). Trước đó cảnh giới chỉ mở tính năng và đổi danh xưng.
- **Nhân vật đủ đồ ở cảnh cuối mạnh gấp khoảng 1,8 lần nhân vật mới**, tính bằng HP nhân lực, và 1,93 lần khi có đủ tám hồn thủ lĩnh. Trước khi cảnh giới cộng sức là khoảng 1,4 lần: công thức chế tạo cho khoảng 1,2 lần, hai món +9 cho thêm khoảng 1,14 lần.
- **Tám mốc mở sức mạnh dừng ở 12.000 tu vi**, khoảng 20 ngày nếu chơi 40 phút mỗi ngày. Từ đó tới cảnh cuối (108.000, khoảng 180 ngày) còn nâng cấp đồ, phần của mỗi cảnh, áo, ngọc và hồn thủ lĩnh.
- **Chín bãi săn chỉ có một độ khó.** Chỗ mới để dùng sức là ải săn ba cấp và ba phụ bản thủ lĩnh.

**Chênh sức mạnh bao nhiêu thì trận 1v1 còn đáng đánh?** Tôi cho người chơi giả lập có sẵn trong repo đấu khoảng 9.800 trận, một bên được tăng sức mạnh.

| Bên mạnh hơn | Thắng khi hai bên cùng tay nghề | Thắng khi tay nghề kém một bậc |
|---|---|---|
| Bằng nhau | 47–52% | 22–25% |
| Hơn 5% | 52–75% | 45–46% |
| Hơn 10% | 56–79% | 45–54% |
| Hơn 20% | 64–88% | 48–64% |
| Hơn 42% (đủ đồ gặp người mới) | **74–98%** | 62–79% |

Hơn khoảng 10% sức mạnh đã bù được một bậc tay nghề. Vì vậy Võ Đài phải ghép người có sức mạnh gần nhau, nếu không trận đấu được quyết định trước khi bắt đầu. Mỗi ô có 210–249 trận, sai số 2–7 điểm phần trăm. Hai bên luôn cùng lớp. Cột đầu gồm cả ba lớp, cột sau chỉ thử Kiếm Sĩ. Đây là máy đánh với máy, chưa phải người thật. Bảng này đo ngày 29/12/2026 theo luật tỉ thí cũ, một chiêu. Số của Võ Đài với bốn chiêu ở [classes.md](mmorpg/classes.md#cân-bằng-khi-có-đủ-bốn-chiêu): kém 10% thì còn thắng trung bình 37%.

### 2.3 Tháp Vô Hạn

**Luật cân bằng:** mọi lượt trong Tháp dùng bộ chỉ số chuẩn của lớp. Không tính cảnh giới, đồ, chỉ số hay XP của tài khoản. Lượt xếp hạng đúng luật này: máy chủ tự chạy lại lượt chơi, với chỉ số chuẩn của lớp, trước khi ghi điểm. Kiếm Đường có XP riêng nhưng chỉ dùng để tập, không vào bảng điểm.

Vũ khí khởi đầu mở bằng dấu quyết đấu (Khai Phong) được giữ, vì mỗi cách khởi đầu đều có được có mất.

| Trước đây | Thiếu gì | Nay | Bước | Trạng thái |
|---|---|---|---|---|
| Sóng vô tận, bốn mùa, năm trùm, tám phước lành, Huyết Thệ, điềm báo | Chỉ có Kiếm Sĩ | Ba lớp, mỗi lớp một bộ chỉ số chuẩn và phước lành riêng | 4e | Mở |
| Bảng điểm toàn thời gian, tuần, ngày, có kiểm chứng | Chưa phân theo lớp | Bảng chung và ba bảng theo lớp. Máy chơi thử của ba lớp lệch nhau 0–7,1% số tầng, giới hạn là 10% | 4e | Mở |
| Thử thách mỗi ngày | Không có mục tiêu dài hơn một tuần | **Mùa 8 tuần**, chung lịch với Võ Đài, thưởng danh hiệu ở tầng 10, 15, 20, 25 và 30 | 6c | Đóng, mở sau xếp hạng |
| Huyết Thệ từ sóng 9 | Người giỏi phải chơi lại 20 phút dễ mới tới đoạn khó | **Tầng Kiếp**: vượt tầng 25 thì được bật từ một đến ba luật khó khi bắt đầu, có bảng riêng theo số luật và theo lớp | 6c | Mở |
| "Wave" không có hình ảnh của một tòa tháp | Tên mới chưa khớp nội dung | Mỗi sóng gọi là một **tầng**, cứ năm tầng là tầng trùm. Chỉ đổi chữ, không đổi luật | 0 và 1b | Mở |
| Kỷ lục lưu trong trình duyệt | Đổi máy là mất phần lớn | Hồ sơ Tháp theo tài khoản | 2b | Mở |

Với Tầng Kiếp ba lớp lệch nhau nhiều: máy chơi giỏi lên tầng 27–28 khi không có luật nào, còn 13, 8 và 18 (Kiếm Sĩ, Võ phu, Trận sư) khi bật cả ba ([số đo](checks.md#rules-alone)). Vì vậy mỗi lớp có bảng riêng, mở sẵn cho người của lớp đó, còn luật chơi giữ nguyên.

### 2.4 Thế Giới Mở

Tới 30/12/2026 production chỉ bật cảnh giới và ba lớp. Từ 31/12/2026 phần còn lại mở dần từng nhóm (Wa-1, Wa-2).

| Nhóm | Đang mở | Còn đóng, chờ người trực |
|---|---|---|
| Trang bị | Bốn ô (vũ khí, bùa, áo, ngọc), rèn tới +9 luôn thành công, hai nét khắc, thẻ so sánh | |
| Nội dung | Sáu chương truyện, hai phụ bản (12 và 30 phút) với năm thủ lĩnh, ba phụ bản thủ lĩnh của Tháp, ải săn, khe nứt, ba nghề, thú, tự săn | |
| Xã hội | Tìm nhóm, thư dạy, bến nhà, lời truyền | Bang, chợ, trao tay |
| Sở trường | Ba hướng chuyên tu, mỗi bộ chọn một | |

Tất cả các dòng dưới đây đã làm và đang mở.

| Trước đây thiếu | Nay | Lấy gì từ TARAE | Bước |
|---|---|---|---|
| Cảnh giới không có trọng lượng | Mỗi cảnh cộng **+1% lực và +1,5% HP**. Tới Quy Chân là +9% và +13,5%, tức mạnh thêm khoảng 24% | Chỉ phần thưởng vĩnh viễn mới làm thanh máu dài ra | Wb |
| Sau cảnh IV không có nơi khó hơn | **Ải săn theo cảnh**: ba cấp Thường, Hiểm (từ cảnh IV), Cực (từ cảnh VII). Phòng riêng cho 1–4 người, dùng lại map và hệ phòng của phụ bản | Hai chuyến liên tiếp không giống nhau | Wc |
| Hai ô đồ, không có món đáng nhớ | Bốn ô: vũ khí, bùa, thêm **áo** và **ngọc**, mỗi loại sáu món. Hai ô mới đổi cách đánh, không cộng số. Mỗi thủ lĩnh có một **dị bảo** cố định, đổi một luật đánh bằng đúng một câu | Món đáng nhớ là món đổi luật, không phải món cộng số | Wd |
| Hạ trùm xong không có gì riêng của trùm đó | **Hồn thủ lĩnh**: lần đầu hạ mỗi thủ lĩnh được hấp thụ hồn, **+1% HP** vĩnh viễn, kèm một đoạn nghi lễ ngắn bỏ qua được. Có tám hồn | Trùm trả công hai nhịp: đồ ngay, hồn lúc nào tùy mình | Wd |
| Thẻ so sánh chỉ có ở lò rèn | Cùng thẻ đó hiện khi nhặt và khi thay đồ, luôn ghi rõ **mất gì** | TARAE giấu phần bị mất, ta làm ngược lại | Wd |
| Ít trùm so với Tháp | **Giao Long, Vạn Cốt, Cửu Vĩ Hồ** từ Tháp sang làm thủ lĩnh phụ bản ở Vực Rồng, Đồi Xương và Động Hồ Ly. Dùng lại model và động tác, luật đánh viết riêng cho server | Mỗi trùm dạy một cách nhìn khác nhau | We |
| Đường săn ít bất ngờ | **Khe nứt 60 giây**: thanh tiến độ chính là món thưởng kế tiếp, không rơi đống đồ | Sự kiện hay nhất trong video | We |
| Không có bảng xếp hạng | Bảng võ cảnh và bảng thời gian phụ bản | – | We |

**Giữ nguyên, không lấy từ TARAE:** chỉ số ngẫu nhiên trên đồ, đống đồ rơi, bình máu tự đầy, thanh chiêu cuối tự đầy theo giờ. Rèn vẫn luôn thành công và không rớt cấp.

**Giới hạn của video:** người chơi trong video không mở trang kỹ năng, lò rèn hay bản đồ lớn. Phần trang bị ở trên lấy từ các lần nhặt và so đồ. Số ô, giá và nhịp rèn là của riêng game này, dựa trên hệ đã có.

**Áo và ngọc không thêm hình khối vào model.** Võ phu chỉ còn 463 tam giác dưới trần 35.000, nên áo đổi màu và hoa văn vải, ngọc đổi ánh sáng trên vũ khí.

### 2.5 Võ Đài 1v1

Đang mở từ 31/12/2026, vào từ sảnh, cần tài khoản đã liên kết. Chỉ phần xếp hạng còn đóng.

**Dùng lại từ bản tỉ thí cũ:** phòng đấu riêng do server quyết định, đếm ngược 5 giây, lời mời, cờ mở cho người lạ, xử lý mất mạng 30 giây, bảo hộ sau trận, 12 trận gần nhất, đấu giữa ba lớp, và máy đấu giả lập để cân bằng.

**Chỉ số vào trận như thế nào**

| Từ Thế Giới Mở | Trong Võ Đài |
|---|---|
| HP tối đa | HP trận = 200 × (HP nhân vật ÷ HP gốc của lớp) |
| Lực | Sát thương gốc của lớp × lực ÷ 100 |
| Tốc | Rút ngắn phần thu đòn. **Không** rút ngắn phần báo trước, để đòn nào cũng né kịp |
| Cảnh giới, hồn thủ lĩnh | Đã nằm trong HP và lực, không cộng lần hai |
| Nét khắc | Có tác dụng, với số riêng: Lưỡi rộng xa hơn 3% và nhẹ hơn 2%, Nhẹ chân trả lại 9 khung hồi lướt |
| Áo, ngọc | Không có tác dụng trong trận. Plan từng định cho dị bảo có tác dụng |
| Tư thế | Có tác dụng: vỡ tư thế thì choáng nặng |
| Thú, phước, đồ dùng một lần | Không mang vào |

Ba lớp vào trận với cùng HP gốc, rồi mới nhân với phần nhân vật tự kiếm được. HP gốc giảm từ 300 xuống 200 để đấu được nhiều hiệp: với 300 HP, máy đấu ngang sức trung bình 79–116 giây một trận. Với 200 HP và đủ bốn chiêu, một hiệp giữa hai lớp khác nhau dài 30–39 giây ở tay mới và 86–88 giây ở tay giỏi ([bảng](mmorpg/classes.md#cân-bằng-khi-có-đủ-bốn-chiêu)).

| Trước đây thiếu | Nay | Bước | Trạng thái |
|---|---|---|---|
| Phải đi bộ tới Băng Hồ, chiếm một trong bốn chỗ của vùng | Phòng Võ Đài riêng, vào thẳng từ sảnh, không chiếm chỗ của Thế Giới Mở | Va | Mở |
| Trận bỏ qua cảnh giới và đồ | Bảng quy đổi ở trên. Hết giờ thì so **phần trăm** HP còn lại, vì hai bên không còn cùng HP | Vb | Mở |
| Không có ghép trận | Hàng chờ theo Lực chiến: lệch tối đa 5%, sau 20 giây nới tới 10%. Rộng hơn thì chỉ đấu khi cả hai đồng ý, có ghi rõ mức chênh. Đấu hạng xét điểm hạng trước | Vc | Mở |
| Một trận một hiệp | Thắng 2 trong 3 hiệp, mỗi hiệp tối đa 90 giây. Giữa hai hiệp nghỉ 8 giây và được đổi bộ | Vc | Mở |
| Bước ra khỏi vòng là thua ngay | Mép vòng giữ người lại, như trận giữ đèn | Vc | Mở |
| Không có xếp hạng | Điểm Elo, năm trận đầu tính gấp đôi, mùa 8 tuần, bảng chung và bảng theo lớp. Bên mạnh hơn thắng thì được ít điểm hơn | Vd | Đóng, chờ 30 trận người thật |
| Dễ bắt tay cày điểm | Cùng một đối thủ chỉ tính điểm ba trận mỗi ngày. Bỏ trận liên tiếp thì khóa hàng chờ tăng dần: 2, 10 rồi 60 phút. Cần tài khoản đã liên kết và từ 480 tu vi | Vd | Đóng, đi cùng xếp hạng |
| Vắng người thì không có ai để đấu | **Đấu với máy**: tìm thường quá 30 giây thì tự vào trận với máy ngang sức. **Đấu bóng**: máy điều khiển bộ đồ của một người chơi khác. Cả hai không tính hạng | Vc | Mở |
| Không xem lại được | Trang kết quả ghi đòn nào trúng, đỡ được bao nhiêu, chênh Lực chiến bao nhiêu | Ve | Mở |
| Muốn đấu vui với bạn chênh cấp | Lời mời và lượt tìm trận có lựa chọn **Cân bằng**: cả hai dùng chỉ số chuẩn. Không tính hạng | Vc | Mở |

Số của phần xếp hạng ở [ranked.md](mmorpg/ranked.md) vẫn là đề xuất, bạn duyệt trước khi mở.

**Lực chiến** là một con số gộp: 1.000 × (HP ÷ HP gốc của lớp) × (lực ÷ 100). Nhân vật mới là 1.000. Đủ đồ và cảnh cuối thì cao nhất là 1.786, thêm đủ tám hồn thủ lĩnh là 1.929. Trần cho mọi nguồn cộng lại là **2.000**; muốn thêm nguồn mới thì phải bớt nguồn cũ.

**Phần thưởng:** danh hiệu, khung chân dung theo hạng, và tro dưới trần chung 210 mỗi ngày, tất cả đi cùng phần xếp hạng. Không thưởng tu vi hoặc món đồ mạnh hơn, để người không thích PvP vẫn đạt được mọi mốc sức mạnh.

### 2.6 Đồng nhất cả dự án

| Mảng | Trước đây | Luật chung, đã làm |
|---|---|---|
| **Nhân vật** | Tháp có một lãng khách không tên. Thế Giới Mở có nhân vật ba lớp | **Một nhân vật** đi qua cả ba chế độ. Chế độ chỉ quyết định chỉ số nào được tính. Trong Tháp ai cũng chọn được cả ba lớp, và dáng vũ khí, màu nhuộm của nhân vật chưa hiện ở đó |
| **Chiêu** | Cùng một phím làm việc khác nhau | Một bộ Q/E/R/F và một bảng frame data. Mỗi chế độ chỉ có bảng sát thương riêng. Kiếm Sĩ trong Tháp giữ bộ chiêu cũ |
| **Giao diện** | Hai bộ HUD, hai ngôn ngữ | Một sảnh ba thẻ, một khung HUD, sáu nhóm trang ở cùng vị trí (Phase H) |
| **Tiến trình** | XP kiếm phái, tu vi, kỷ lục nằm rời | Ba thang riêng là Tầng, Võ cảnh, Hạng, hiện trên **một trang hồ sơ** |
| **Tiền** | Tro, tinh thạch, vật liệu, đồng chợ | Không thêm loại tiền mới. Tháp, Võ Đài và việc trong ngày chỉ trả **tro**, dưới **một trần chung 210 mỗi ngày**. **Thử thách ngày không trả tro**: mọi người chơi cùng một hạt giống, nên băng ghi của người này nộp được cho người khác, và sửa đoạn cuối là thành lượt khác |
| **Mục tiêu** | Tháp có mục tiêu tuần, Thế Giới Mở có "Việc kế" | Một danh sách ba **việc trong ngày**, việc nào cũng có cách hoàn thành ở cả ba chế độ |
| **Mùa** | Bảng tuần của Tháp | Một lịch mùa 8 tuần cho Tháp và Võ Đài, còn đóng. Thế Giới Mở **không bao giờ** xóa tiến trình |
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

**Mở** là người chơi đang có. **Đóng** là đã có trong code, chưa bật. Số ở cột PR là pull request của repo, đều merge từ 29 tới 31/12/2026.

Mở cho người chơi: chọn lớp trong Tháp #293, ngôn ngữ và Hub #297, tài khoản #298, hồ sơ Tháp #299, trang bị, nghề và chỉ số #300, áo và ngọc #301, Võ Đài #302, bốn chiêu cùng phím, động tác, cảm giác đòn và cảnh vật #304, bốn chiêu trong Võ Đài #305. Ngày 31/12/2026, từng nhóm của Thế Giới Mở ([cách mở và cách đóng](mmorpg/operations.md#mo-nhom)): truyện #306, truyền dạy và bến nhà #307, phụ bản #308, sở trường #309, thú và tự săn #310, ải săn cùng cổng Tháp #311. Sau đó là Tầng Kiếp #312, hiệu ứng mới của đòn và chiêu #313 và phần Tháp trên tài khoản #314.

**Đợt 1: Nền chung**

| Bước | Việc | Cỡ | Cần trước | Trạng thái | PR |
|---|---|---|---|---|---|
| 0 | Tên ba chế độ, bảng thuật ngữ, ảnh và số đo mốc | S | Duyệt plan, câu 29 | Mở | #252, số đo mốc #253 |
| H0 | Vẽ nốt bản mẫu: sảnh ba thẻ, HUD 1v1, trang kết quả | S | 0 | Xong | Bản mẫu ngoài repo |
| 1a | Khung EN/VI, cài đặt ngôn ngữ, kiểm tra tự động | M | 0 | Mở | #252 |
| Ha | Nền thiết kế chung: màu, chữ, biểu tượng | M | 0, câu 15 | Mở | #251 |
| Hb | Khung trang và cài đặt chung | L | Ha, 1a | Mở | #257 |
| 3a | Một bảng frame data cho mọi chiêu | M | 0 | Mở | #250 |
| 5a | Gộp lệnh vẽ, tách module bờ hồ, đo bộ nhớ GPU | M | 0 | Mở | #253 |

**Đợt 2: Đấu 1v1 trên máy thử**

| Bước | Việc | Cỡ | Cần trước | Trạng thái | PR |
|---|---|---|---|---|---|
| Hf | Sảnh ba thẻ thay màn đầu | M | Hb, H0 | Mở | #260 |
| 2a | Tách tài khoản khỏi chỗ chơi, mã khôi phục khi mất Google | L | Câu 8, 9, 31 | Mở | #254 |
| Wa-1 | Bật trang bị và nghề trên máy thử | S | 1a | Mở | #300 |
| Wb | Cảnh giới cộng chỉ số, Lực chiến | M | Wa-1, câu 25 | Mở | #249 |
| Va | Phòng Võ Đài riêng. Sửa màu đòn của đối thủ | L | Hf, 2a, đấu thử với bạn | Mở | #264 |
| Vb | Chỉ số Thế Giới Mở vào trận | M | Va, Wb, câu 26 | Mở | #264 |
| Vc | Hàng chờ, mời bạn, ba hiệp, đấu bóng, lựa chọn Cân bằng | L | Vb, câu 27 | Mở | #270 |
| 0b | Đo sức chứa máy chủ, gồm cả phòng Võ Đài | S | Va, câu 30 | **Chưa làm**, chủ dự án để sau | – |

**Đợt 3: Một giao diện, hai ngôn ngữ, một tài khoản**

| Bước | Việc | Cỡ | Cần trước | Trạng thái | PR |
|---|---|---|---|---|---|
| Hc | HUD của Tháp theo Hub chung | L | Ha, Hb | Mở | #262 |
| Hd | Các màn của Tháp | L | Hb | Mở | #269 |
| 1b | Chữ của Tháp, làm cùng Hc và Hd | L | 1a | Mở | #262, #269 |
| 1c | Chữ và nội dung Thế Giới Mở | XL | 1a, câu 11 | Mở | #285 |
| 1d | Thông báo từ server theo mã | XL | 1a | Mở | #277 |
| 1e | Chữ vẽ trên Canvas, và test | M | 1b, 1c | Mở | #285 |
| 2b | Schema v7, hồ sơ Tháp trên server | L | 2a. Điều kiện sao lưu ngoài máy chủ đã bỏ ngày 30/12/2026 | Mở | #268 |
| 2c | Phiếu kết quả có chữ ký, thưởng theo biên nhận | M | 2b, câu 10 | Mở | #268 |
| 2d | Nhập save, xem trước, xung đột, hoàn tác | M | 2b, Hb | Mở | #272 |
| 2e | Nhân vật, đồ và tiền hiện ở mọi chế độ | M | 2b, Hf | Mở | #272 |
| Ve | Giao diện Võ Đài: trang, HUD hai thanh HP, trang kết quả | L | Hc, Vc | Mở | #275 |

**Đợt 4: Chiêu và động tác mới**

| Bước | Việc | Cỡ | Cần trước | Trạng thái | PR |
|---|---|---|---|---|---|
| 3b | Mọi nhân vật dùng cùng hệ blend | L | 3a | Mở | #255 |
| 3c | 18 clip riêng thay clip mượn, `cast` làm đầu tiên | L | 3b | Mở | #258 |
| 3d | 24 clip nền mới và luật ngã, choáng ở server | L | 3b, câu 32 | Mở | #267 |
| 3e | Cảm giác đòn trong Thế Giới Mở | S | 3a, câu 16 | Mở | #289 |
| He | Phím, tay cầm, cảm ứng thống nhất. Mở cùng 4a | M | Hc, câu 12 | Mở | #266 |
| 4a | Nối Q/E/R/F: giao thức v3, dự đoán, ô chiêu | L | He, 3a | Mở | #266 |
| 4a-2 | Nền hiệu ứng cho Thế Giới Mở, sửa lỗi hình và tiếng có sẵn | L | 5a | Mở | #256 |
| 4b | Kiếm Sĩ: Q mới ở cả hai chế độ, R và F cho Thế Giới Mở | L | 4a, 4a-2, 3c | Mở | #273 |
| 4c | Võ phu trong Thế Giới Mở | L | 4a, 4a-2, 3c | Mở | #280 |
| 4d | Trận sư trong Thế Giới Mở | L | 4a, 4a-2, 3c | Mở | #282 |

**Đợt 5: Cày sâu và map đẹp hơn**

| Bước | Việc | Cỡ | Cần trước | Trạng thái | PR |
|---|---|---|---|---|---|
| Wa-2 | Mở dần phần còn lại: truyện, phụ bản, sở trường, thú, tự săn, bang, chợ | M | Wa-1. Riêng bang và chợ cần người trực | Mở. **Còn đóng:** bang, chợ | #294 |
| Wc | Ải săn theo cảnh, ba bậc | L | Wb | Mở | #265 |
| Wd | Bốn ô đồ, dị bảo, hồn trùm, thẻ so sánh ở mọi nơi | L | Wb, câu 28 | Mở | #259 |
| We | Trùm từ Tháp, khe nứt 60 giây, bảng xếp hạng | XL | Wc, Wd | Mở | #279, #281 |
| 5b | Ánh sáng | M | 5a, câu 13 | Mở | #263 |
| 5c | Vật liệu | M | 5b | Mở | #263 |
| 5d | Cây cỏ và vật trang trí | M | 5a | Mở | #271 |
| 5e | Hậu kỳ và bóng | M | 5b | Mở | #276 |

**Đợt 6: Xếp hạng, mùa, ba lớp trong Tháp**

| Bước | Việc | Cỡ | Cần trước | Trạng thái | PR |
|---|---|---|---|---|---|
| Vf | Q, R, F vào Võ Đài và chỉnh cân bằng | L | 4b, 4c, 4d, Vc | Mở | #290 |
| Vd | Điểm hạng, bảng hạng, chống gian lận, phần thưởng. Mở sau 6a và 6b | L | Vc, Ve, 2c | **Đóng**, chờ 30 trận người thật | #283 |
| 4e | Võ phu và Trận sư vào Tháp | XL | 4c, 4d | Mở | #278, #284, #286, #291, #293 |
| 5f | Mốc cảnh và texture vẽ tay | XL | 5c, asset, câu 14 | **Chưa làm**, chờ asset | – |
| 6a | Cân bằng lại PvE và PvP | M | Vf, Wd, 4e | Mở. Còn lệch: tổ bốn người cùng lớp | #296 |
| 6b | Thử điện thoại thật và người chơi thật | M | 6a | **Một phần.** Đã thử điện thoại và chơi thử. Chưa thử tay cầm thật, Safari, Firefox | – |
| 6c | Mùa đầu tiên, Tầng Kiếp, trang hồ sơ, ba việc trong ngày, cổng Tháp ở Bến Đèn | L | Vd, 4e, 6b | Mở: hồ sơ, bảng, việc trong ngày, cổng Tháp, Tầng Kiếp. **Đóng:** mùa | #288, #292, #295, #312 |
| 6d | Cập nhật tài liệu cũ đã đổi luật | S | 6a | Xong | Bản cập nhật này |

### 3.3 Điều kiện bắt đầu

Mọi điều kiện kỹ thuật đã xong trước khi bắt đầu: [#242](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/242) đến [#246](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/246) đã merge, CI của `main` xanh tại `2b65cdb`, và plan đã đối chiếu với bản đó. Plan được duyệt ngày 29/12/2026.

### 3.4 Luật mở cờ

- Phần mới nằm sau cờ và mặc định tắt. Tắt cờ thì hành vi như cũ.
- Một cờ chỉ mở khi checklist của nó đạt và các điều kiện cần con người (người trực, 30 trận người thật) đã có. Sao lưu từng là một điều kiện như vậy, chủ dự án bỏ ngày 30/12/2026.
- Thứ tự mở: ngôn ngữ → Hub → tài khoản → trang bị và cảnh giới → Võ Đài không tính hạng → Q/E/R/F → nội dung cày sâu → Võ Đài xếp hạng → mùa đầu tiên. **Đã đi tới hết nội dung cày sâu**, trừ bang và chợ.
- Võ Đài từng phải chờ kết quả đo sức chứa (0b). Từ 30/12/2026 phép đo để sau, nên Võ Đài mở với giới hạn thấp: 4 trận cùng lúc.
- Cờ của trang nằm ở `src/flags.ts`, tính năng của server ở `WORLD_FEATURES`. Cả hai kê ở [STATUS.md](STATUS.md#switches).

---

## 4. Chi tiết từng phần

Mỗi phase là một mảng việc. Thứ tự làm nằm ở mục 3, không theo thứ tự các mục dưới đây.

Mục này là bản thiết kế đã duyệt và lý do của nó. Trạng thái từng bước ở mục 3.2. Tên file ở cột "File chính" là tên lúc lập plan, vài file nay đã gộp hoặc đổi tên. Cách hệ thống chạy hiện nay ở [ARCHITECTURE.md](ARCHITECTURE.md).

### Phase 0: nền đo và tên chế độ (S)

- Thêm mã chế độ `tower`, `world` và `arena`. Nhãn hiển thị theo bảng tên ở đầu mục 2. Thẻ Võ Đài mở được khi server có `arena`.
- Lập bảng thuật ngữ chung cho cả ba chế độ (câu 29).
- Thay `Begin` và "Về sân hồ" trên màn hình. **Giữ nguyên** tên nội bộ `pond`, khóa save `hon-kiem.*` và đường dẫn API, để không làm mất dữ liệu cũ.
- Chụp ảnh chuẩn và đo FPS, draw call, tam giác, bộ nhớ texture của cả hai chế độ làm mốc so sánh.
- File: `Title.tsx`, năm file `World*.tsx` ở mục 6.2 (trong `WorldSettings.tsx` và `WorldEntry.tsx`, "sân hồ" nằm giữa câu). Chữ `Begin` còn được tìm trong `scripts/verify/{web,world-title}.mjs` và bốn script của bản Unreal ở `scripts/ue5/`.
- **Bước 0b, đo sức chứa (chưa làm, để sau):** chạy trên máy thử, không đụng production. Đo số người mỗi vùng và số phòng Võ Đài cùng lúc. Mới có một lần thử Võ Đài trên máy phát triển: giữ được nhịp với 16 trận cùng lúc ([cách đo](mmorpg/operations.md#đo-sức-chứa)).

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

Rollback: cờ ẩn mục chọn ngôn ngữ. Bản `vi` giữ đúng câu cũ nên người chơi cũ không thấy khác.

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

**Bản mẫu đã duyệt:** [Hub Tháp Vô Hạn – bản mẫu](https://claude.ai/artifact/A6XBceY8kNScXXEadS9XNK). Bước Hc, Hd và Hf dựng theo bố cục trong đó. Số liệu lượt chơi trong bản mẫu là ví dụ; chỗ nào bản mẫu khác luật của game thì theo game. Bản mẫu đầu chỉ có **hai** thẻ chế độ. Sảnh ba thẻ, HUD đấu 1v1 và trang kết quả được thêm ở bước H0, rồi dựng trong game ở #260 và #275.

**Khác biệt có chủ ý (quyết định 19):** mở bảng trong Tháp thì trận **dừng**, trong Thế Giới Mở và Võ Đài thì trận **tiếp diễn**. Cùng một nút ở cùng chỗ, nhãn là "Tiếp tục" hoặc "Về trận". Thế Giới Mở luôn hiện HP và hướng nguy hiểm khi mở bảng.

**Bảng phím thống nhất**

| Phím | Tháp trước đây | Thế Giới Mở trước đây | Nay, ở cả ba chế độ |
|---|---|---|---|
| Q | Đổi mục tiêu | Mở Kiếm phổ | **Chiêu Q** |
| E | Phi kiếm | Chiêu lớp | **Chiêu E** |
| R | Kiếm Luân | Mở bản đồ | **Chiêu R** |
| F | Tự đánh | Tự đánh | **Chiêu F**. Kiếm Sĩ trong Tháp không dùng phím này |
| B / G / H | Trống | Trống | Phổ / Bản đồ / Đồng hành. Tháp không có H |
| Z / T | Trống | Trống | Đổi mục tiêu, chỉ trong Tháp / Tự đánh |
| X | Vạn Kiếm | Đồng hành | Gọi thẳng Vạn Kiếm, chỉ của Kiếm Sĩ trong Tháp |
| C | Đổi kiếm trận | Tương tác | Giữ nguyên |
| Space, J, Esc, M | Lướt, đánh, tạm dừng, âm thanh | Như Tháp | Giữ nguyên |

Thế Giới Mở từng mượn tên lệnh của Tháp: `wheel` mở bản đồ, `cycleTarget` mở Kiếm phổ. Vì vậy đổi phím Kiếm Luân trong Tháp là đổi luôn phím bản đồ. Bước He đã tách thành các lệnh riêng `book`, `map`, `party`, `interact` và chuyển đổi phím người chơi đã tự gán ([bảng lệnh](../src/engine/commands.ts)).

Tay cầm không còn đủ nút cho từng bảng, vì phím chữ thập đang dùng để di chuyển. Nút **Select** mở Hub ở trang vừa xem, L1 và R1 chuyển nhóm khi Hub đang mở. Trong Thế Giới Mở, Select (và phím V) từng chọn việc thứ hai khi đứng gần hai đối tượng. Trên tay cầm, việc này đã chuyển sang giữ nút tương tác.

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| H0 | **Vẽ nốt bản mẫu:** sảnh ba thẻ, HUD đấu 1v1, trang kết quả. Bạn duyệt rồi mới viết code | Trang bản mẫu, ngoài repo | S |
| Ha | **Nền thiết kế:** đưa màu, khoảng cách, tốc độ chuyển động về một chỗ. Rút còn 8 cỡ chữ và 5 nhóm màn hình. Sửa phông nghiêng tiếng Việt. Gộp hai bộ biểu tượng | `base.css`, `fonts.css`, `parts/icons.tsx`, `src/styles/hub.css` mới | M |
| Hb | **Khung trang và cài đặt chung:** tách `Sheet` khỏi Thế Giới Mở, thêm chế độ dừng hoặc tiếp diễn. Một danh sách cài đặt, mỗi mục ghi rõ dùng ở chế độ nào. Đổi phím được ở cả hai nơi | `WorldSheet.tsx`, `screens/{Menu,Settings}.tsx`, `WorldSettings.tsx`, `parts/KeyList.tsx` | L |
| Hc | **HUD của Tháp:** dùng chung chân dung, HP, ô chiêu, thanh trùm, thông báo | `hud/**`, `WorldHub.tsx`, `World.tsx`, `touch/TouchControls.tsx` | L |
| Hd | **Màn của Tháp:** tạm dừng, sách hồn, bảng điểm, sân tập, kết thúc lượt, xem lại, vẽ khoảnh khắc | `screens/**`, `record.css`, `ladder.css`, `menus.css` | L |
| He | **Phím, tay cầm, cảm ứng** theo bảng trên, có nhắc một lần khi phím đổi | `keys.ts`, `input.ts`, `gamepad.ts`, `WorldApp.ts`, `ControlList.tsx` | M |
| Hf | **Sảnh chung** thay màn đầu, mở được khi không có mạng (quyết định 17): chân dung, tên, ba thẻ chế độ, sáu nhóm trang, ngôn ngữ, trạng thái đăng nhập. Phần tài khoản nối vào ở Phase 2. Cổng Tháp ở Bến Đèn là lối vào phụ, làm ở bước 6c | `Title.tsx`, `WorldEntry.tsx`, `App.tsx` | M |

**Thời điểm đổi phím:** bước He viết ở phase này và mở cùng bốn chiêu (#304), để người chơi đổi thói quen một lần và Q, F không bị trống. HUD chỉ hiện những ô đã có chiêu.

**Giữ nguyên:** phong cách chữ ngà trên nền mực, xanh lạnh cho người chơi, đỏ son cho nguy hiểm, không khung hộp, không viền trang trí kiểu MMORPG. Luật chơi, giao thức và băng ghi không đổi ở phase này.

**Rollback:** cờ `hub` chọn giao diện cũ hoặc mới cho Tháp. Giao diện cũ của Tháp vẫn còn trong code, và bản desktop đang dùng nó. Xóa khi bản mới đã chạy ổn định một đợt phát hành. Thế Giới Mở không có giao diện cũ để quay lại.

### Phase 2: tài khoản và dữ liệu chung (XL)

**Nguyên tắc**

- **Một nguồn sự thật:** PostgreSQL của Thế Giới Mở. Save trong trình duyệt trở thành bản đệm, và là hồ sơ của khách chưa đăng nhập.
- **Chỉ ghi thưởng từ lượt đã kiểm chứng.** Server bảng điểm chạy lại băng ghi, rồi ký một phiếu kết quả bằng khóa riêng. Trình duyệt mang phiếu sang server Thế Giới Mở. Server đó chỉ cần khóa công khai để kiểm tra, và dùng `tower/<mã lượt>` làm nguồn biên nhận nên nộp lại nhiều lần cũng không nhân đôi.
- **Tài khoản tách khỏi chỗ chơi.** Đăng nhập để chơi Tháp không cần mã mời và không chiếm chỗ trong vùng. Mã mời chỉ áp dụng khi vào Thế Giới Mở. Võ Đài cần nhân vật Thế Giới Mở nên cũng cần mã mời một lần, nhưng không chiếm chỗ trong vùng.
- **Không có bản sao cơ sở dữ liệu ngoài máy chủ**, theo quyết định của chủ dự án ngày 30/12/2026. Plan từng đòi có bản sao trước bước 2b, vì từ bước đó mất dữ liệu là mất cả tiến trình Tháp mà trình duyệt không còn giữ.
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
| 2a | Tách tài khoản khỏi chỗ chơi và mã mời. Giữ cách nối lại phiên mà #245 đã sửa. Lấy lại tài khoản khi mất Google bằng tám mã khôi phục, mỗi mã dùng một lần | `server/world/{main,accounts,game}.ts`, `WorldEntry.tsx`, `tests/world/gateway.test.ts` | L |
| 2b | Schema v7, đọc và ghi hồ sơ Tháp | `server/world/store.ts`, `src/engine/profile.ts` | L |
| 2c | Phiếu kết quả có chữ ký, thưởng theo biên nhận. Sổ đối soát phải biết nguồn `tower/` và `arena/`, nếu không sẽ báo lệch tro | `server/{judge,store}.ts`, `server/world/{store,goods,books}.ts` | M |
| 2d | Màn hình nhập, xem trước, xung đột, hoàn tác | `src/ui/screens/**`, `src/storage/portable.ts` | M |
| 2e | Kho đồ, nhân vật và tiền tệ chung hiển thị ở cả hai chế độ | `Title.tsx`, `WorldSheet.tsx` | M |

Rollback: tắt cờ `tower` thì Tháp quay lại đọc save trên máy. Bảng v7 để nguyên, không cần hạ schema.

### Phase 3: nền animation và frame data (XL)

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| 3a | **Một bảng frame data cho mỗi chiêu**, dùng chung cho mô phỏng, server, animation, VFX và SFX: `startup`, `active`, `recovery`, `cancelFrom`, `buffer`, và các mốc cho vệt chém, hạt, âm, rung. Test tự động so bảng này với độ dài clip | `src/world/{callings,timing,zone}.ts`, `src/audio/cues.ts` | M |
| 3b | **Mọi nhân vật dùng cùng hệ blend.** Tách phần lõi của `RoninMotion` để người chơi khác cũng có lớp thân trên và thân dưới riêng, chu kỳ chạy khớp quãng đường. Trước đó họ bị trượt chân vì chạy một lớp toàn thân theo đồng hồ | `src/render/actors/{motion,roninMotion}.ts`, `src/render/worldActor.ts` | L |
| 3c | **18 clip riêng cho Võ phu và Trận sư** thay clip mượn. `cast` làm đầu tiên, `title` làm cuối cùng | `scripts/{vophu,transu}/clips.mjs`, `scripts/assets/contract.json` | L |
| 3d | **24 clip nền mới** (mục 5.7), kèm luật ngã và choáng nặng ở server cho Thế Giới Mở và Võ Đài | `scripts/{ronin,vophu,transu}/clips.mjs`, `src/world/zone.ts` | L |
| 3e | **Cảm giác đòn trong Thế Giới Mở** (mục 5.9): giữ tư thế, đẩy camera nhẹ, vệt đậm hơn. Rung tôn trọng cài đặt giảm chuyển động. Cờ `feel` của trang, mở từ 31/12/2026, xem [classes.md](mmorpg/classes.md#cảm-giác-đòn) | `src/world/feel.ts`, `src/render/worldFeel.ts` | S |

- **Giữ dịch chuyển bằng code, không dùng root motion.** Server và mô phỏng tất định cần biết vị trí chính xác. Clip lướt được dựng khớp đường cong dịch chuyển, chân bám đất bằng bộ hiệu chỉnh đã có.
- **Trong Tháp chỉ thêm phần nhìn**, không đổi `src/game`, để ván lưu dở và bảng điểm cũ còn hiệu lực.
- **Bộ nhớ:** clip mới nằm trong gói riêng, nạp sau trang mở đầu. VFX dùng pool cố định, có trần số hiệu ứng đồng thời.

Rollback: cờ chọn bộ clip cũ hoặc mới. Luật ngã và choáng nặng có cờ riêng ở server.

### Phase 4: Q/E/R/F cho ba nhân vật (XL)

Vai trò từng phím, số khung hình và hình dáng từng chiêu nằm ở mục 5.

**Phím:** theo bảng phím thống nhất ở Phase H. Người đã tự đổi phím giữ nguyên lựa chọn của họ.

**Tay cầm và cảm ứng:** L1 = Q, R1 = E, R2 = R, nút trên = F. Cảm ứng trước đây có bốn nút và đã dùng hết. Nay có năm nút cố định là Đánh, Lướt, Q, E, R. Nút F chỉ hiện khi dùng được, còn nút Bản đồ chuyển lên vòng tròn phía trên.

**Bài học lấy từ TARAE:** thời gian lấy đà tăng theo độ lớn đòn. Không dừng hình toàn cục khi có nhiều người chơi. Chiêu lớn nạp bằng hành động thay vì tự đầy theo giờ. Khi từ chối bấm phím phải nói rõ lý do. Không sao chép tên, hình, nhạc, hoa văn. Không dùng đỏ hoặc cam cho chiêu của người chơi, vì màu đó là cảnh báo nguy hiểm.

| Bước | Nội dung | Cỡ |
|---|---|---|
| 4a | Nối Q/E/R/F vào ô chiêu và phím của Phase H: giao thức v3, dự đoán, ô chiêu HUD, cảm ứng, tay cầm | L |
| 4a-2 | Nền hiệu ứng cho Thế Giới Mở, sửa lỗi có sẵn | L |
| 4b | Kiếm Sĩ: Q mới ở cả hai chế độ, R và F cho Thế Giới Mở | L |
| 4c | Võ phu trong Thế Giới Mở | L |
| 4d | Trận sư trong Thế Giới Mở | L |
| 4e | Hai lớp vào Tháp: tách lớp nhân vật trong `src/game`, phước lành riêng, bảng điểm riêng theo lớp | XL |

Mỗi bước có cờ riêng: `skills` cho bốn ô, `skills_sword`, `skills_fist`, `skills_seal` cho từng lớp, `falls` cho ngã và choáng nặng. Tất cả mở từ 31/12/2026. Võ Đài giữ bộ một chiêu cho tới khi bước Vf cân bằng xong, rồi mở bằng `arena_skills`.

**Bước 4a-2, nền hiệu ứng, làm trước 4b:**

- Mang các loại hiệu ứng còn thiếu từ Tháp sang Thế Giới Mở, theo thứ tự chiêu cần.
- Tách lớp mực và bảng màu hệ khỏi cờ `WORLD_AREA_PREVIEW`, vì cờ này tắt trên production, tới nay vẫn tắt.
- Sửa bảy lỗi hình và tiếng có sẵn ở mục 6.6. Quan trọng nhất: mực gần như không thấy, ba lớp dùng chung một bóng lướt, và dấu trên đất của người chơi đè lên vùng cảnh báo.

Chiêu mới phải phát sự kiện riêng. Bài tập ở bến chấm điểm theo sự kiện `cast` của chiêu E, dùng chung tên là bài tập chấm sai.

### Phase 5: đồ họa map cho cả hai chế độ (L phần làm ngay, XL nếu có asset)

Giữ bản sắc hiện tại: nền mờ như tranh mực, chỉ xanh lạnh (người chơi) và đỏ son (nguy hiểm) được phép nổi bật.

Bước 5a tới 5e đã xong. Phần nhìn thấy được của 5b tới 5e nằm sau cờ `scenery`, mở từ 31/12/2026.

| Bước | Nội dung | Cần gì | Cỡ |
|---|---|---|---|
| 5a | Gộp thêm lệnh vẽ ở `low` để có chỗ cho chi tiết mới. Tách `shore.ts` thành module. Thêm phép đo bộ nhớ GPU | Làm ngay | M |
| 5b | **Ánh sáng:** Thế Giới Mở dùng chung bảng màu mùa và ánh đèn với Tháp, AO nướng vào màu đỉnh, ánh sáng gián tiếp từ trời theo mùa (SH), sương theo độ cao | Làm ngay | M |
| 5c | **Vật liệu:** đá, đất ướt, gỗ, tuyết bằng nhiễu thủ tục có pháp tuyến chi tiết. Vẫn qua `stylize()` và trần sáng 0,96 | Làm ngay | M |
| 5d | **Cây cỏ và vật trang trí:** instancing, gió, mật độ theo mức chất lượng, LOD xa, che khuất theo ô | Làm ngay | M |
| 5e | **Hậu kỳ và bóng:** GTAO nửa độ phân giải chỉ ở `high`, bóng hai tầng ở `high`, bóng tĩnh lưu sẵn ở `medium` và `low`. Sau khi đo: bóng hai tầng chỉ giữ trong Tháp, vì ở Thế Giới Mở nó không đổi gì trong ảnh. Bóng lưu sẵn giữ trong Tháp, còn ở Thế Giới Mở chỉ ở `low` và ở `medium` trên màn cảm ứng ([số đo](web-perf-report.md)) | Làm ngay, giữ lại nếu số đo cho phép | M |
| 5f | **Mốc cảnh và texture vẽ tay** cho từng khu Thế Giới Mở, atlas vật liệu 1024 | **Cần asset hoặc ảnh tham chiếu** | L–XL |

Chữ Hán trên chuông đồng đã được thay bằng bốn hình khắc: sóng, trăng khuyết, núi và sao trống đồng. Model này dùng chung với Hồng Chung của Tháp và giữ lưới sáng riêng của nó.

Không làm GI thời gian thực: quá đắt cho WebGL2 trên điện thoại, và phong cách mờ phẳng không cần.

**Ngân sách**

| | High | Medium | Low | Nguồn |
|---|---|---|---|---|
| Mục tiêu FPS | 60 | 60 | 30 | Đề xuất |
| Khung hình p95 | 20 ms | 20 ms | 33,3 ms | `scripts/verify/world-budget.mjs` |
| Draw call, Tháp | 147 | – | 105 | `scripts/verify/budgets.mjs` |
| Draw call, Thế Giới Mở, n người chơi | 80 + 4n | 80 + 4n | 52 + 2,5n | `world-budget.mjs`. Trước bước 5a là 110 + 4n và 70 + 2,5n |
| Tam giác, Tháp | 1,49 triệu | – | 955 nghìn | `budgets.mjs` |
| Bộ nhớ GPU | 450 MB | 280 MB | 150 MB | Đã chốt trong `src/render/gpuMemory.ts`. Cao nhất đo được là 443, 239 và 113 MB |

**Đo ngày 31/12/2026:** ở `low` cả ba chế độ giữ được nhịp. Ở `medium` thì vượt 20 ms khi chương trình khác chiếm hơn 70% máy. Điện thoại thật chưa có số đo.

### Phase W: cảnh giới và trang bị của Thế Giới Mở (XL)

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| Wa-1 | **Trang bị và nghề** trên máy thử, để Võ Đài có chỉ số mà tính | `src/world/workshop.ts`, cờ của máy thử | S |
| Wa-2 | **Mở dần phần còn lại**, mỗi nhóm một cờ và một buổi chơi thử: truyện và đường đi → phụ bản → sở trường → thú và tự săn → bang và chợ | `deploy/k3s/app.yaml`, `docs/mmorpg/operations.md` | M |
| Wb | **Cảnh giới cộng chỉ số** và **Lực chiến**. Một bảng duy nhất, server và giao diện cùng đọc. Chạy lại bộ cân bằng PvE | `src/world/{progression,build}.ts`, `WorldSheet.tsx` | M |
| Wc | **Ải săn theo cảnh**, ba cấp, dùng lại hệ phòng của phụ bản | `server/world/{rooms,encounter}.ts`, `src/world/runs.ts` | L |
| Wd | **Bốn ô đồ, dị bảo, hồn trùm**, thẻ so sánh ở mọi chỗ nhận đồ | `src/world/{workshop,compare}.ts`, `WorldCompare.tsx`, `server/world/goods.ts` | L |
| We | **Trùm từ Tháp, khe nứt 60 giây**, bảng xếp hạng | `server/world/encounter.ts`, `src/world/telegraph.ts`, `src/render/**` | XL |

- Chợ mở cuối cùng, vì cần người trực và cần sổ đối soát chạy ổn định.
- Mỗi cấp ải chỉ được cho tu vi mỗi giờ cao hơn cấp dưới tối đa 15%, tính với nhân vật đúng cảnh. Đo được nhiều nhất 10,8%. Vật liệu của cấp cao cũng kiếm được ở cấp thấp, chỉ chậm hơn.
- Hai bản đồ hiện có đủ cho mọi bước Wa-1 đến We. Vùng thứ ba cần asset, nên để ở bước 5f.

Rollback: mỗi bước một cờ. Tắt cờ Wb thì cảnh giới trở lại chỉ mở tính năng, không mất tu vi.

### Phase V: Võ Đài 1v1 (XL)

| Bước | Nội dung | File chính | Cỡ |
|---|---|---|---|
| Va | **Phòng Võ Đài riêng**, vào từ sảnh, có giới hạn chỗ riêng. Vòng tranh đèn ở Băng Hồ trở thành một lối vào của cùng phòng này. Sân đấu dùng lại cảnh Băng Hồ, chưa cần asset mới. **Sửa màu:** vệt chém và phi kiếm của Kiếm Sĩ đối địch đã chuyển sang màu cảnh báo | `server/world/{game,region,versus}.ts`, `src/render/worldEffects.ts` | L |
| Vb | **Chỉ số vào trận** theo bảng ở mục 2.5. Hết giờ so phần trăm HP. Hiện mức chênh trước khi đấu | `server/world/spar.ts`, `src/world/{bouts,versus}.ts` | M |
| Vc | **Hàng chờ, mời bạn, ba hiệp, đấu bóng, lựa chọn Cân bằng** | `server/world/versus.ts`, `tests/world/duels.ts` làm nền cho máy đấu | L |
| Vd | **Điểm hạng, bảng hạng, chống gian lận, phần thưởng.** Schema v9, chỉ thêm bảng | `server/world/{store,erase,goods}.ts` | L |
| Ve | **Giao diện:** trang Võ Đài, HUD hai thanh HP, trang kết quả. Xong trước khi mở cho người chơi | `src/ui/**`, `src/styles/hub.css` | L |
| Vf | **Q, R, F vào Võ Đài** và chỉnh lại cân bằng, sau bước 4b–4d. Bước Vb từng để lại một trên chín ô ngoài 45–55%: Trận sư mới gặp Kiếm Sĩ mới 44%. Với đủ bốn chiêu, cả chín ô nằm trong 47–53%. Đọc [điều đã rút ra](mmorpg/classes.md#cân-bằng-trong-võ-đài) trước khi đổi số | `src/world/bouts.ts`, `tests/world/bouts*.test.ts`, `tests/world/arenaBalance.test.ts` | L |

- Vẫn chưa có số liệu nào từ trận giữa người thật. `scripts/verify/world-matches.mjs` đọc số đó từ dữ liệu thật và báo *chưa đủ số liệu* khi dưới 30 trận.
- Bước Vb giữ bài thử cũ cho hai nhân vật bằng chỉ số, rồi thêm bài thử cho từng mức chênh.
- Kết quả trận nằm ở `world_match`, có từ trước.
- Giữ luật đã sửa ở #245: hai bên cùng chặn nhau trong một nhịp thì hủy trận, không ai được thưởng.

Rollback: cờ `arena` riêng. Tắt giữa trận thì hủy trận, không ai mất điểm.

### Phase 6: cân bằng, mùa đầu tiên (L)

| Bước | Nội dung | Cỡ |
|---|---|---|
| 6a | Chạy lại bộ cân bằng PvE và PvP, chỉnh hồi chiêu và sát thương. **Kết quả ngày 30/12/2026:** cả chín ô của Võ Đài trong 45–55%; đi một mình hoặc đi hai, ba lớp cày cách nhau dưới 10%; Trận sư giữ cự ly ở đường cổng từng kém 10,57%, nay 7,7%. **Chưa đạt:** tổ bốn người cùng một lớp, lệch 18,9–27,7%, chờ bạn quyết định luật chia công. Luật tỉ thí cũ ở Băng Hồ vẫn lệch bốn trên chín cặp và đang đóng | M |
| 6b | Thử trên điện thoại thật và với người chơi thật. **Đã thử** ngày 30/12/2026, không ghi số đo. **Còn lại:** tay cầm thật, Safari, Firefox, và các mã Thế Giới Mở cần người thật (mục 10) | M |
| 6c | Trang hồ sơ chung, ba việc trong ngày và cổng Tháp ở Bến Đèn (quyết định 17), và Tầng Kiếp: **đang mở**. **Mùa đầu tiên** cho Tháp và Võ Đài cùng ngày: đã làm, còn đóng | L |
| 6d | Cập nhật `docs/ARCHITECTURE.md`, `STATUS.md`, `README.md`, và các mục đã đổi luật nêu ở mục 10 | S |

---

## 5. Nhân vật, chiêu và động tác

**Ảnh trong mục này là gì.** Tôi dựng một bản thử bên ngoài repo: dùng đúng model, ánh sáng, shader và bộ dựng dáng của game, rồi chụp từng khung. Dáng, thời điểm và độ sáng trong ảnh là tạm, không phải ảnh chụp game. *Đã có* là phần có từ trước plan, *mới* là phần plan này thêm. **Cả hai nay đều chạy trong game.** Số khung tính từ lúc bấm phím, dùng cho Tháp và Thế Giới Mở. Võ Đài có thêm phần báo trước (mục 5.9). Luật đầy đủ của từng chiêu ở [classes.md](mmorpg/classes.md#khung-hình-của-từng-chiêu).

### 5.1 Tình trạng model và khung xương (đo được)

| | Kiếm Sĩ (`ronin`) | Võ phu (`vophu`) | Trận sư (`transu`) |
|---|---|---|---|
| Clip | 30 | 32 | 28 |
| Tam giác (trần 35.000) | 33.428 | 34.537 | 31.931 |
| Khớp | 122 | 111 | 91 |
| Dung lượng | 2,32 MB | 2,28 MB | 2,39 MB |

Tám clip nền của Kiếm Sĩ (thế chiến đấu, đi, chạy nhanh, xoay hai bên, choáng, ngã, đứng dậy) nằm trong `bearing.glb`, 0,17 MB. Trước plan, Võ phu và Trận sư mỗi lớp có 17 clip, trong đó 9 clip mượn của Kiếm Sĩ. Nay không còn clip nào mượn.

**Retarget:** cả ba dùng chung 33 xương lõi cùng tên, nên clip thân dưới chuyển trực tiếp. Cần dựng riêng phần tay: Kiếm Sĩ cầm kiếm, Võ phu nắm quyền, Trận sư bắt ấn.

**Dọn rig:** không phải dựng lại khung xương. Võ phu chỉ còn 463 tam giác dưới trần, nên không thêm chi tiết vào model này.

### 5.2 Vai trò phím và số khung hình

**Vai trò phím thống nhất, để đổi lớp không phải học lại**

| Phím | Vai trò | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|---|
| **Q** | Áp sát hoặc đổi vị trí | Xuyên Vân: lướt chém xuyên qua *(mới, dùng lại clip `thrust`)* | Song Kình *(đã có)* | Di Trận: đổi chỗ với trận đang đặt *(mới)* |
| **E** | Chiêu đặc trưng | Phi Kiếm *(đã có)* | Hộ Thể: khiên ngắn, đỡ được thì nạp lực *(mới)* | Bày Trận *(đã có)* |
| **R** | Chiêu lớn | Kiếm Luân, hoặc Vạn Kiếm Quy Tông khi ý đầy *(có trong Tháp, mới với Thế Giới Mở)* | Địa Chấn: dập đất, nổ lần hai sau 1,5 s *(mới)* | Đại Trận: mở rộng và khuếch đại trận *(mới)* |
| **F** | Kết liễu theo ngữ cảnh | Nhất Thiểm lên kẻ đang choáng hoặc sơ hở *(có trong Tháp)* | Liên Hoàn: đòn kết đổi theo chiêu vừa trúng *(mới)* | Khai Trận: kích nổ trận sớm *(mới)* |

Vai trò phím và bộ chiêu trên đã được chốt ngày 28/12/2026. Các tên này đang dùng trong game ở cả hai ngôn ngữ. Cú thả Hộ Thể có tên riêng là **Phát Kình**.

**Đòn thường và né giữ nguyên** (đo được)

| | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|
| Độ dài ba nhát | 24 / 24 / 31 f | 22 / 22 / 30 f | 24 / 24 / 31 f |
| Khung trúng | 8 / 8 / 11 | 7 / 7 / 10 | 8 / 8 / 11 |
| Lướt | 12 f, bất tử 18 f, hồi 51 f | như Kiếm Sĩ | như Kiếm Sĩ |

Clip của Trận sư dài 22 / 22 / 30 f nhưng game kéo giãn theo nhịp chung, vì lớp này chưa có nhịp riêng (`callings.ts`).

**Q/E/R/F**

Cột "Lấy đà" tính đến khung trúng đầu tiên. Đây là số đang dùng, từ [`src/world/moves.ts`](../src/world/moves.ts) cho Thế Giới Mở và `src/game/config.ts` cho Tháp. Mọi số đề xuất đều giữ, trừ bốn chỗ in đậm.

| Lớp | Phím | Lấy đà | Hiệu lực | Thu đòn | Tổng | Hủy bằng lướt từ | Hồi chiêu | Clip |
|---|---|---|---|---|---|---|---|---|
| Kiếm Sĩ | Q Xuyên Vân | 10 | 5 | 16 | 31 | 18 | 5,5 s | `thrust`, 31 f |
| | E Phi Kiếm | 17–18, Thế Giới Mở 0 | theo phi kiếm | 9 | 27, Thế Giới Mở 18 | **lúc nào cũng được** | 2,2 s, Thế Giới Mở 3,5 s | `cast`, 27 f |
| | R Kiếm Luân | bấm để mở | 42–420, bấm lại để phóng | – | tối đa 420 | lướt không làm ngắt | 50 nhiệt | tay mượn từ `cast` |
| | R Vạn Kiếm | 207 | – | 36 | 243 | không | 100 ý | `myriad`, 243 f |
| | F Nhất Thiểm | 22 | – | 9 | 31 | 26 | cần kẻ đang *sơ hở* | `issen`, 31 f |
| Võ phu | Q Song Kình | 12 | trúng ở 12 và 22 | 8 | 30 | **lúc nào cũng được** | 3,5 s | `rush`, 30 f |
| | E Hộ Thể | 8 | khiên 2–4 s, không khóa người | 16 | 24 | 12 | 10 s | `ward`, `ward_hold`, `ward_out` |
| | R Địa Chấn | 24 | 4, nổ lần hai sau 90 f | 26 | 54 | 40 | nạp bằng đòn trúng | `quake` |
| | F Liên Hoàn | 10 | 16 (ba nhịp) | 14 | 40 | 30 | cửa sổ 4 s sau khi trúng | ba clip `chain_*` |
| Trận sư | Q Di Trận | 8 | 8 | 12 | 28 | 18 | 6 s | `shift` |
| | E Bày Trận | 24 | 8 nhịp trong 8 s | 6 | 30 | **lúc nào cũng được** | 8 s, **Thế Giới Mở 7 s**, Võ Đài 4 s | `inscribe`, 30 f |
| | R Đại Trận | 32 | 6 | 22 | 60 | 46 | nạp bằng nhịp trận trúng | `grand` |
| | F Khai Trận | 14 | 4 | 16 | 34 | 22 | cần trận đang đứng | `unseal` |

- **Hủy bằng lướt:** plan đề xuất từ f18 hoặc f24 cho Phi Kiếm, Song Kình và Bày Trận. Ba chiêu này có từ trước plan và giữ luật cũ: lướt cắt được ngay từ khung đầu.
- **Bày Trận 7 giây ở Thế Giới Mở** từ ngày 30/12/2026, trước đó 8 giây, vì Trận sư giữ cự ly cày chậm hơn Kiếm Sĩ 10,57%.
- **Mười clip chiêu mới:** Võ phu 7 (Hộ Thể ba clip: dựng, giữ, thả; Địa Chấn một; Liên Hoàn ba) và Trận sư 3. Kiếm Sĩ dùng lại clip có sẵn.

"Xuyên Vân" vốn là tên trong code của dạng *đâm* ở nhát ba. Q là cùng cú đâm đó ở độ dài đầy đủ, nên giữ chung tên.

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

Trước plan, cả ba lớp dùng chung bóng hồn xanh khi lướt nên ba cú lướt trông giống nhau. Bước 4a-2 đã tách.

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
| **R** Kiếm Luân | Kiếm Luân của Tháp | Toàn bộ hiệu ứng | Dáng tay lúc mở và lúc phóng. Trước đây anh chỉ chạy tiếp |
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

Trong Tháp giữ nguyên. Ở Thế Giới Mở đã làm hai việc:

1. **Mang ba nét này sang.** Trước đó cả ba hệ hiện chung một dải mảnh.
2. **Khớp tay với kiếm.** Kiếm rời đi ngay khung đầu, trước khi tay chỉ ra, nên clip bắt đầu từ khung tay duỗi hết (f10). Phần còn lại vừa với 18 f của server nên **không thêm độ trễ**.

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

Rời chỗ f4, tới nơi f11, lặng, tra kiếm f22 rồi đường cắt mới mở. Trong Tháp giữ nguyên cách gọi cũ là lướt vào địch đang choáng, và phím F không dùng. Plan từng định cho F làm cách gọi thứ hai ở đó. Ở Thế Giới Mở và Võ Đài gọi bằng F, và bỏ màn mực toàn cảnh, khoảng lặng vẫn đủ vì chỉ có một sợi sáng.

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
| 0–11 | Lướt sát đất tối đa 5 m, thân chúi 28°, hai nắm đấm kéo phía sau, dừng cách địch 1,3 m | Hai vệt gió 15 cm, bụi mỗi mét. **Đã sửa:** bỏ bóng hồn, bụi dày hơn |
| 12 | Chưởng trái | Hệ thứ nhất. Trảm: ba nhát chéo. Xuyên: kim, hai vòng, sao. Phá: vòng 0,8 m, vết nứt gần 1 m, bụi |
| 22 | Quyền phải, hông quất 80° | Hệ thứ hai. **Đã thêm:** máy quay đẩy 0,14 m |
| 22–30 | Thu tay | – |

**Tiếng:** đòn hai từng không kêu, vì hai đòn dùng chung tiếng `cleave`, mà tiếng này chặn lặp trong 0,2 giây, trong khi hai đòn chỉ cách nhau 0,17 giây. Nay mỗi đòn một tiếng, đòn sau trầm hơn.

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

**Luật**

- Bấm E lần nữa để thả (Phát Kình). Đủ ba nấc thì tự thả.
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

**Thêm ngày 30/12/2026, chỉ ở Thế Giới Mở:** từ f19, bấm đỡ là thoát ra và bỏ đòn kết. Trước đó Võ phu không đỡ được suốt 40 f và gục hai lần mỗi chuyến ở cổng.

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

**Đã sửa:** dấu của đòn 3, và nhất là dấu khi đỡ chuẩn, từng gợi hình chữ viết. Cả hai nay là ngôi sao trống đồng có vành răng cưa. Đòn 1 và 2 thành hai nét cong.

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

Động tác giữ nguyên. Phần mực từng gần như không thấy, đã sửa (mục 6.6), và mỗi hệ có tiếng riêng.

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

**Q, R, F cần trận của mình đang đứng, trong vòng 12 m**

- Không có trận thì ô chiêu mờ. Bấm vào hiện "Chưa có trận" hoặc "Trận quá xa" và không tốn hồi chiêu.
- Khi trận tách làm hai vòng: Q đổi với vòng gần hướng nhìn nhất, R và F tác dụng lên cả hai.
- Vòng mang hai hệ thì nổ cả hai, mỗi hệ một nửa số nét.
- Server kéo chỗ đáp của Q về đất đi được. Không có chỗ thì từ chối và báo "Không tới được". Trong Võ Đài, không đổi chỗ ra ngoài vòng đấu.

### 5.7 Động tác nền

![Tám dáng nền của ba lớp](concepts/skills/dang-nen.jpg)

**Tính cách qua dáng đứng.** Kiếm Sĩ gọn và lặng, tay trái luôn có việc. Võ phu thấp, rộng, trọng lượng ở hông. Trận sư thẳng lưng, bước nhỏ, bút là phần kéo dài của tay.

In đậm ở cột đầu là trạng thái plan này thêm cho cả ba lớp. **Mới** trong ô là clip thay cho clip từng mượn của Kiếm Sĩ. Tất cả đã dựng.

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

`cast` là dáng đối thủ nhìn thấy suốt lúc lấy đà trong Võ Đài, nên được làm trước các clip mượn khác.

**Khi nào bật**

| Trạng thái | Điều kiện |
|---|---|
| Thế chiến đấu | Có địch trong 12 m, hoặc trong 3 giây sau khi đánh |
| Đi bộ | Cần điều khiển đẩy dưới 50%, hoặc đang bị làm chậm dưới 3 m/s. Trong phố vẫn chạy (chốt khi làm 3d): tốc độ ở đó là 6,4 m/s, dáng đi bộ sẽ phải bước nhanh gấp ba. Muốn đi bộ trong phố thì phải hạ tốc độ trước, đó là luật của server và chưa có bước nào làm |
| Chạy nhanh | Chạy liền 1,5 giây ngoài chiến đấu. **Chỉ đổi dáng, tốc độ vẫn 6,4 m/s**, nên không đụng tới server |
| Xoay tại chỗ | Đứng yên và đổi hướng trên 60° |

**Luật ngã và choáng ở Thế Giới Mở và Võ Đài** (cờ `falls`)

- **Ngã** chỉ do đòn nặng của trùm, hai lần nổ của Địa Chấn, đại kiếm của Vạn Kiếm và vòng phóng của Kiếm Luân. Từng nhịp của Kiếm Luân, mưa kiếm và nhịp trận chỉ gây trúng đòn nhẹ.
- **Choáng nặng** chỉ do đòn nặng của trùm hoặc bị vỡ tư thế.
- **Bất tử từ lúc chạm đất (f18 của Ngã) đến hết f40 của Đứng dậy**, để không ai bị đè tại chỗ. Lướt ra được từ f24 của Đứng dậy, khi đó hết bất tử.
- Sau khi ngã hoặc choáng nặng, người chơi miễn cả hai trong 3 giây. Võ Đài là 6 giây.

**Trong Tháp chỉ thêm phần nhìn.** Thế chiến đấu, đi bộ, xoay và dáng tay Kiếm Luân là lớp vẽ, không đổi `src/game`. Ngã và choáng nặng chưa đưa vào Tháp, vì chúng đổi luật chơi, làm ván lưu dở mất hiệu lực và khiến điểm mới không so được với điểm cũ. Đứng yên 0,5 giây vẫn tra kiếm để vào Cư Hợp như hiện nay.

**Kỹ thuật dựng**

- **Dựng bằng chính bộ dựng dáng của game**, không cần Blender hay công cụ ngoài. Tôi đã dựng thử một dáng cho mỗi động tác nền.
- **Chân không trượt.** Clip không tự di chuyển người. Bước chân khớp quãng đường bằng bộ hiệu chỉnh đã có, nay dùng cho cả người chơi khác (cờ `footwork`).
- **Vải do bộ mô phỏng lo.** Model không có xương tay áo, nên muốn tay áo có vệt thì phải vẽ bằng hiệu ứng.
- **Clip chung chủ yếu ở thân dưới.** Thân trên dựng riêng, nếu không Võ phu và Trận sư sẽ lại trông như Kiếm Sĩ cầm nhầm vũ khí.

| Cách dựng | Động tác |
|---|---|
| Riêng từng lớp | Thế chiến đấu, lướt, `cast`, dáng chào |
| Chung thân dưới, riêng thân trên | Đi bộ, đi rình, chạy nhanh, trúng đòn, đỡ và phản đòn, choáng nặng, gục |
| Chung, rồi chỉnh tay và vải | Xoay tại chỗ, ngã, đứng dậy |

**Khối lượng:** 8 clip mới (xoay tính hai bên) nhân 3 lớp là 24, cộng 9 clip mượn nhân 2 lớp là 18.

### 5.8 Bị ngắt, và khi không có ai trong tầm

Tháp giữ luật cũ cho năm chiêu có từ trước của Kiếm Sĩ. Bảng dưới là luật của Thế Giới Mở và Võ Đài.

| Chiêu | Bị ngắt | Khi không có ai trong tầm |
|---|---|---|
| Xuyên Vân | Tới f7. Từ f8 đi hết đường. Không bất tử | Lướt theo hướng đang lái, không lái thì theo hướng nhìn |
| Phi Kiếm | Kiếm đã rời tay thì vẫn bay | Ô mờ |
| Kiếm Luân | Đòn nhẹ không ngắt. Ngã hoặc choáng nặng thì tan, không phóng | Vẫn mở |
| Vạn Kiếm | Trước f45. Sau đó giảm nửa sát thương nhận vào. Không bất tử như trong Tháp | Vẫn gọi |
| Nhất Thiểm | Không. Bất tử f4–11 | Ô mờ |
| Song Kình | Như trước: còn Tư thế thì đánh nốt, hết thì mất đòn hai | Lướt hết 5 m, hướng như Xuyên Vân |
| Hộ Thể | Ngã hoặc choáng nặng thì mất khiên và mất nấc | Vẫn dựng |
| Địa Chấn | Trước f24 thì không có gì. Sau f24 lần nổ hai vẫn tới, kể cả khi anh bị choáng | Vẫn dập |
| Liên Hoàn | Mất các nhịp sau, cửa sổ 4 giây không mở lại | Vẫn ra theo hướng nhìn |
| Di Trận | Trước f8 thì không ai đổi chỗ. Từ f8 đổi trọn | Cần trận, không cần địch |
| Bày Trận | Trước khi vành khép (f24) thì không có trận | Vẫn đặt |
| Đại Trận | Trước f32 thì trận giữ 3 m | Cần trận |
| Khai Trận | Trước f14 thì trận còn nguyên | Cần trận |

Chiêu bị ngắt trước khung có tác dụng trả lại nửa hồi chiêu.

**Nhất Thiểm ở Thế Giới Mở có một cửa sổ dài hơn.** Trước đây quái nhỏ chỉ choáng 14 f, trùm thì không bao giờ, nên F sẽ gần như không dùng được. Nay kẻ bị vỡ tư thế hiện **sơ hở** 60 f, trùm 90 f, với một khe sáng dọc trên người và ô F sáng lên. Sau đó miễn sơ hở 6 giây. Trong Võ Đài, chỉ người vừa bị phản đòn mới sơ hở, 45 f.

### 5.9 Cảm giác đòn, khác biệt giữa các chế độ, máy yếu

**Cỡ đòn** (cờ `feel` cho Thế Giới Mở và Võ Đài)

| Cỡ đòn | Vệt và hạt | Giữ tư thế khi trúng | Camera | Âm |
|---|---|---|---|---|
| Nhẹ (nhát 1, 2) | Vệt đậm nhất đúng khung trúng, lệch tối đa 1 f | 2–3 f | Không | Vung ở đầu lấy đà, chạm ở khung trúng |
| Vừa (nhát 3, Q, E) | Vệt cộng dấu trên đất | 4–5 f | Đẩy nhẹ | Thêm lớp trầm |
| Nặng (R, F) | Dấu báo trên đất suốt lấy đà, nổ, mảnh vỡ | 6–8 f | Rung ngắn, tắt được | Hút hơi khi lấy đà, dập trầm khi trúng |

#### Ba chế độ

| | Tháp Vô Hạn | Thế Giới Mở | Võ Đài |
|---|---|---|---|
| Dừng hình khi trúng | Có, như trước | Không dừng đồng hồ. Hai người liên quan giữ dáng 2–8 f | Như Thế Giới Mở |
| Rung và đẩy máy quay | Như trước | Chỉ đòn của mình, dùng đúng số ghi trong bảng chiêu. Mức rung nhẹ lấy 45% | Như Thế Giới Mở |
| Màn hình đổi màu | Có ở F và Vạn Kiếm | Không | Không |
| Báo trước cho đối thủ | – | – | **Ít nhất 40 f** |

**Võ Đài.** Mọi đòn gây sát thương giữ dáng lấy đà ít nhất 40 f rồi mới chạy như bảng chiêu. Dấu cảnh báo hiện từ đầu và đầy dần tới khung trúng:

| Chiêu | Dấu đối thủ thấy |
|---|---|
| Xuyên Vân | Dải thẳng 4,6 m |
| Phi Kiếm | Vạch ngắm mảnh tới mục tiêu |
| Kiếm Luân | Vòng 3,5 m, báo một lần lúc mở |
| Nhất Thiểm | Vạch dọc đường lướt, tới f22 |
| Song Kình | Dải 5 m, cuối dải là vòng nhỏ |
| Liên Hoàn, Phát Kình | Quạt trước mặt |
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
- **Lượt vẽ từng gần chạm trần:** bốn người ở Quỷ Môn là 75 trên trần 80 ở mức thấp, 110 trên 126 ở mức vừa. Sau bước 5a trần hạ còn 62 và 96, và bốn Võ phu cùng ra chiêu dùng nhiều nhất 52 và 70. Mỗi loại hiệu ứng mới tốn một lượt khi đang dùng. Tường, mặt trống và bóng kiếm tốn hai ở mức vừa và cao vì có ảnh phản chiếu. Thêm chiêu thì đo lại bằng `world-skills.mjs --cost`.

**Việc kỹ thuật**, tất cả đã xong

1. **Bộ hiệu ứng cho Thế Giới Mở** (xong ở 4a-2): `src/render/worldKit.ts` có tường, mặt trống, mảnh vụn, bóng kiếm, đại kiếm, dấu mực, mặt vòng kiếm, sợi sáng của Nhất Thiểm; `worldFlights.ts` có ba nét mực của phi kiếm. Chiêu mới lấy từ đó.
2. **Lớp mực và màu hệ mới** (xong ở 4a-2) không còn phụ thuộc cờ `WORLD_AREA_PREVIEW`. Bảng màu là `inkFor` trong `worldInk.ts`.
3. **Mặt trống** (xong ở 4a-2) có tham số `from`: chỉ vẽ từ phần bán kính này trở ra, cho Đại Trận.
4. **Bộ phát clip** phát được từ khung a đến khung b (`part` của từng chiêu), dùng cho Phi Kiếm và Kiếm Luân. Trước đó nó luôn trải toàn clip lên thời gian của chiêu.
5. **Clip chiêu mới: 10,** xem mục 5.2.
6. **Đăng ký clip** ở `roninMotion.ts` (kiểu, thời gian chuyển, nhóm có thời lượng, nhóm lặp, nhóm thân trên, bảng sải chân cho đi bộ và chạy nhanh), `worldActor.ts` (clip thay thế, clip lặp của người chơi khác, bóng lướt theo lớp), `callings.ts` (tốc độ đi khi ra chiêu) và `contract.json`.
7. **Người chơi khác có thân trên và thân dưới tách riêng** từ bước 3b. Trước đó chân họ khựng khi ra chiêu lúc đang chạy.
8. **Sự kiện mạng** (giao thức v3) có mã chiêu, người ra chiêu, khung bắt đầu và sự kiện hủy `broken`. Trận có mã riêng `ring` và bán kính `radius`. Trước đó trận được nhận ra theo vị trí, nên đổi chỗ sẽ để lại bóng ma tới 2,4 giây.
9. **Âm thanh:** Võ phu có hai tiếng gốc của riêng mình (`fist` cho quyền chạm, `stomp` cho đất dập), còn lại đổi tông từ tiếng sẵn có, vì cả game chỉ được dùng 60 giây âm thanh.

---

## 6. Hiện trạng, rủi ro, lỗi có sẵn

Mục này ghi lại bản ngày 29/12/2026, trước khi bắt đầu, để giữ lý do của từng bước. Cột và dòng **Nay** nói điều đã đổi. Hiện trạng đầy đủ ở [STATUS.md](STATUS.md).

### 6.1 Repo và production

- **Ba chế độ đang mở** với danh sách cờ ở [STATUS.md](STATUS.md#switches). Mỗi vùng 4 chỗ, Võ Đài 4 trận, tạo nhân vật cần mã mời. Merge vào `main` là tự deploy.
- **12 mảng gameplay** của Thế Giới Mở (#242, #243) nằm sau cờ `WORLD_AREA_PREVIEW`, vẫn tắt trên production. Ví dụ là đòn quét rộng và chấn địa của Thạch Vệ ngoài đồng. Phần mực, màu hệ và cảm giác đòn đã tách khỏi cờ này.
- **Hub II** (#244) là HUD và bảng của Thế Giới Mở, không có cờ tắt. Tháp và Võ Đài nay dùng cùng khung đó.
- Ngày 29/12/2026 production mới bật `realm,classes`.

### 6.2 File liên quan

| Mảng | File chính lúc đó | Ngày 29/12/2026 | Nay |
|---|---|---|---|
| Tên "Begin" | `src/ui/screens/Title.tsx`; nhãn "Về sân hồ" trong `src/ui/World.tsx`, `WorldEntry.tsx`, `WorldCalling.tsx`, `WorldSettings.tsx`, `WorldSheet.tsx` | Chế độ này chưa có tên trên màn hình, chỉ có nút `Begin` | Tháp Vô Hạn, ở mọi màn |
| UI Hub | Thế Giới Mở: `WorldHub.tsx`, `WorldSheet.tsx`, `WorldTraining.tsx`, `worldHud.ts`, `worldHub.css`. Tháp: `src/ui/hud/**`, `src/ui/screens/**`, `hud.css`, `menus.css` | Hai bộ giao diện riêng, xem mục 6.4 | Một khung cho ba chế độ (`src/ui/hub`) |
| Ngôn ngữ | `src/ui/**`, `src/ui/format.ts`, `src/world/voice.ts`, `index.html` | Không có hệ thống i18n. Tháp dùng tiếng Anh, Thế Giới Mở dùng tiếng Việt | Hai ngôn ngữ ở mọi chế độ (`src/i18n`) |
| Save của Tháp | `src/engine/profile.ts`, `src/engine/settings.ts`, `src/storage/**` | Toàn bộ nằm trong trình duyệt (localStorage và IndexedDB) | Theo tài khoản, trình duyệt là bản đệm |
| Bảng điểm | `server/store.ts`, `server/judge.ts` (SQLite) | Server chạy lại băng ghi của từng lượt, nên kết quả đã được kiểm chứng | Thêm bảng theo lớp |
| Tài khoản Thế Giới Mở | `server/world/store.ts`, `accounts.ts`, `main.ts` (PostgreSQL, schema v5) | Đăng nhập Google, mỗi tài khoản một nhân vật, mọi thay đổi có biên nhận chống ghi trùng | Thêm tài khoản không cần nhân vật và mã khôi phục, schema v9 |
| Chiến đấu Tháp | `src/game/**`: `config.ts`, `player.ts`, `parry.ts`, `issen.ts`, `wheel.ts`, `myriad.ts`, `volley.ts` | Chỉ có Kiếm Sĩ. Mô phỏng tất định 60 Hz | Ba lớp |
| Chiến đấu Thế Giới Mở | `src/world/zone.ts`, `callings.ts`, `timing.ts`, `protocol.ts` | Ba lớp, server quyết định. Giao thức chỉ có bốn nút: `slash`, `dash`, `cast`, `auto` | Bốn ô chiêu, giao thức v3 |
| Cảnh giới, trang bị | `src/world/{progression,build,workshop,compare}.ts`, `src/game/schoolBuild.ts` | Cảnh giới không cộng chỉ số. Hai ô đồ, đang tắt cờ | Cảnh giới cộng lực và HP. Bốn ô đồ |
| PvP | `src/world/{versus,bouts}.ts`, `server/world/{versus,spar}.ts` | Chỉ đấu trong vòng ở Băng Hồ, 300 HP cho mọi người, không có hạng. Đang tắt cờ | Võ Đài, phòng riêng, vào từ sảnh |
| Phím | `src/engine/keys.ts`, `input.ts`, `src/ui/touch/TouchControls.tsx` | Cùng một phím làm hai việc khác nhau ở hai chế độ. Q, R và F đều đã có việc | Một bảng lệnh (`src/engine/commands.ts`), xem Phase H |
| Animation | `src/render/actors/motion.ts`, `roninMotion.ts`, `src/render/worldActor.ts`; clip dựng bằng code trong `scripts/{ronin,vophu,transu}` | Tháp có hệ phân lớp tốt. Trong Thế Giới Mở chỉ nhân vật của chính người chơi dùng hệ đó | Mọi nhân vật dùng chung |
| VFX, SFX | `src/render/worldFists.ts`, `worldSeals.ts`, `worldBlades.ts`, `worldEffects.ts`; `src/audio/**`; `src/engine/feel.ts` | SFX tổng hợp bằng code. Bảng rung và hitstop chỉ áp dụng cho Tháp | Một bộ hiệu ứng `worldKit.ts`, cảm giác đòn sau cờ `feel` |
| Map, ánh sáng | Tháp: `src/render/stage.ts`, `environment.ts`, `src/render/world/**`. Thế Giới Mở: `src/render/shore.ts` (833 dòng). Chung: `stylized.ts`, `post.ts`, `quality.ts`, `palette.ts` | Màu theo đỉnh cộng nhiễu thủ tục. Model môi trường không có texture ảnh | `src/render/shore/` tách thành module. Ánh sáng, vật liệu, cây cỏ sau cờ `scenery`. Vẫn không có texture ảnh |

### 6.3 Phát hiện ảnh hưởng lớn nhất

Chín điều thấy ngày 29/12/2026, giữ nguyên lời. **Nay cả chín đã xử lý**, riêng giới hạn 4 chỗ mỗi vùng ở điều 5 vẫn còn, nhưng người chỉ chơi Tháp không còn tốn chỗ hay cần mã mời.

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

**Nay** ba chế độ dùng chung một khung. HUD của Tháp khi đánh sóng còn tối đa 11% ở 1280×720 và 28% ở 667×375, có bài kiểm giữ mức đó. Bảng dưới là số ngày 29/12/2026.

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

Phần đã dùng chung khi đó: nút, ô chọn, đồng hồ đo, phông, màu gốc, cảnh báo. Phần khi đó có hai bản: khung trang, cụm sinh lực, ô chiêu, thanh trùm, thông báo, màn cài đặt, bộ biểu tượng, biến màu (`--soul`, `--companion`, `--shade` chỉ khai báo cho Thế Giới Mở).

### 6.5 Rủi ro và nợ kỹ thuật

| Rủi ro | Mức | Cách xử lý | Nay |
|---|---|---|---|
| Sửa `src/game` làm đổi phiên bản luật và mã băng ghi | Cao | Gom thay đổi theo đợt. Đưa chữ ra khỏi `src/game/config.ts` một lần, để sau đó sửa chữ không đổi luật | Chữ đã ra khỏi luật. Đổi luật Tháp vẫn phải gom và chờ đầu mùa |
| Merge vào `main` là lên production | Cao | Mọi phần mới nằm sau cờ, mặc định tắt | Còn |
| Server Thế Giới Mở gửi câu tiếng Việt hoàn chỉnh, và lưu cả câu trong biên nhận | Cao | Gửi mã và tham số. Trước đó, biên nhận phải có dữ liệu có cấu trúc để sổ đối soát thôi đọc câu chữ. Giữ đường đọc cho biên nhận cũ | Hết, #277 |
| `voice.ts` đổi lời theo lớp bằng cách thay chuỗi con ("kiếm" thành "quyền") | Cao | Cách này không dùng được cho tiếng Anh. Thay bằng khóa riêng cho từng lớp | Hết, #277 |
| Khoảng 120 file test phụ thuộc vào câu chữ | Trung bình | Chuyển test sang khóa, hoặc chạy cố định ở `vi` | Hết |
| **Chỉ có 4 chỗ mỗi vùng.** Thế Giới Mở và Võ Đài không thể là chế độ chính với sức chứa này | Cao | Đo lại sức chứa trước khi mở rộng (câu 30). Võ Đài dùng phòng riêng để không tranh chỗ | Còn, phép đo để sau |
| Cảnh giới cộng chỉ số làm lệch cân bằng PvE đã đo | Cao | Làm sau cờ, chạy lại bộ cân bằng, giữ trần Lực chiến 2.000 | Hết. Hai đường săn cách nhau tối đa 9,0% |
| Bốn trên chín cặp lớp theo tay nghề lệch ngoài 45–55% (38.880 trận giả lập của Codex) | Cao | Chỉnh trước khi mở xếp hạng ở bước Vd | Hết trong Võ Đài: 47–53% |
| Mất tài khoản Google thì chưa có cách lấy lại nhân vật. Khi Tháp cũng lưu theo tài khoản, mất Google là mất cả hai | Cao | Mã khôi phục ở bước 2a (câu 31) | Hết cho ai đã lưu mã, #254 |
| Dung lượng tải trang mở đầu chỉ còn khoảng 1,25 MB dưới trần 13,75 MB | Trung bình | Clip và texture mới nạp sau trang mở đầu | Trần vẫn giữ trong `budgets.mjs` |
| CSP không cho chạy WASM, nên không dùng được bộ giải nén KTX2 hoặc Draco thông thường | Trung bình | Dùng WebP/AVIF, hoặc bạn duyệt nới CSP (câu 14) | CSP không đổi |
| Chất lượng `low` chỉ còn 5 draw call dưới trần ở Quỷ Môn (75/80, Codex đã giảm từ 85) | Trung bình | Bước 5a gộp lệnh vẽ trước khi thêm chi tiết | Hết, #253 |
| **Chữ nghiêng tiếng Việt bị vỡ.** `fonts.css` không nạp phông nghiêng có dấu, nên "Thế giới mở · Bến Đèn" hiện dấu tách rời. 24 chỗ dùng kiểu chữ này | Trung bình | Thêm một file phông 7 KB ở bước Ha. Kiểm tra phông khi đó không bắt được lỗi này | Hết, có bài thử trong `tests/world/shell.test.ts` |
| Bản Unreal nhập thẳng `src/ui/Interface` và CSS của Tháp | Trung bình | Đổi giao diện Tháp sẽ đổi luôn bản Unreal (câu 15) | Bản desktop giữ giao diện cũ: cờ `hub` tắt ở đó |
| Bản Unreal ghim mã nguồn render của web | Trung bình | Mỗi PR sửa VFX phải cập nhật ghim, hoặc tạm ngưng đồng bộ (câu 15) | Theo câu 15 thì đồng bộ một lần ở cuối. Chưa kiểm lại |
| Chưa đo trên điện thoại thật hoặc với người chơi thật | Trung bình | Đưa vào nghiệm thu, cần thiết bị của bạn | Đã thử điện thoại, chưa có số đo. Chưa có số từ người chơi thật |
| Cơ sở dữ liệu chỉ nằm trên một máy, chưa có sao lưu định kỳ ra ngoài | Cao | Bạn đặt sao lưu trước bước 2b | Còn, bạn đã chấp nhận ngày 30/12/2026 |

### 6.6 Lỗi hình và tiếng có sẵn

Tôi gặp những lỗi này khi dựng thử chiêu. **Cả chín đã sửa:** bảy lỗi ở bước 4a-2 (#256), màu đòn của đối thủ ở bước Va (#264), và cái chuông. Số dòng trong bảng là của mã trước khi sửa.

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
| 2 | Vai trò Q/E/R/F và chiêu của ba lớp (mục 5.2) | Đúng ý. Tên chiêu dùng như ở mục 5.2. |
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

**Chốt thêm ngày 30/12/2026**

| Việc | Quyết định | Kết quả |
|---|---|---|
| Sao lưu ngoài máy chủ | Không cần | Bỏ khỏi điều kiện của bước 2b |
| Dữ liệu thật của Thế Giới Mở | Bắt đầu lại từ đầu | Đã làm ngày 30/12/2026 |
| Điện thoại thật và chơi thử | Bạn đã thử | Không ghi số đo |
| Đo sức chứa (câu 30, bước 0b) | Để sau | Tới lúc đó Võ Đài giữ 4 trận cùng lúc, mỗi vùng 4 chỗ |
| Xếp hạng và mùa | Mở xếp hạng chạy thử cho cả hai luồng, đủ 30 trận giữa người thật thì bắt đầu mùa đầu tiên tám tuần | Đang làm [hai luồng](mmorpg/vo-dai-hai-luong.md) |

Ngày 29/12/2026 chủ dự án duyệt cả plan, nên cột **Đề xuất** là quyết định. Tất cả đã làm theo, trừ chỗ ghi khác trong ô. Số câu giữ như các bản trước.

| Đợt | # | Câu hỏi | Đề xuất | Trước bước |
|---|---|---|---|---|
| 1 | 29 | Tên gọi: "Võ Đài" cho PvP, và "Kiếm Sĩ" hay "Kiếm tu"? Lúc đó game ghi Kiếm tu, bạn viết Kiếm Sĩ | Võ Đài, và Kiếm Sĩ ở mọi nơi | 0 |
| 1 | 15 | Bản Unreal có cần đồng bộ khi giao diện và VFX của web thay đổi không? | Ghim ở bản lúc đó, đồng bộ một lần ở cuối. Lần đồng bộ này chưa kiểm lại | Ha |
| 2 | 8 | Có bắt buộc đăng nhập để chơi Tháp không? | Không, khách vẫn chơi được | 2a |
| 2 | 9 | Mỗi tài khoản một nhân vật đổi được lớp, hay ba nhân vật riêng? | Giữ một nhân vật | 2a |
| 2 | 31 | Mất tài khoản Google thì lấy lại nhân vật bằng cách nào? | Mã khôi phục dùng một lần, người chơi tự lưu khi liên kết | 2a |
| 2 | 25 | Cảnh giới cộng bao nhiêu sức mạnh? | Mỗi cảnh +1% lực, +1,5% HP. Trần mọi nguồn là 2.000 Lực chiến, tức gấp đôi nhân vật mới | Wb |
| 2 | 26 | Hai người chênh sức mạnh thì xử lý thế nào? | Giữ nguyên chỉ số thật, ghép người gần nhau (5%, rồi 10%), bên mạnh hơn thắng được ít điểm hơn. Không ép chỉ số trong trận | Vb |
| 2 | 27 | Thể thức một trận? | Thắng 2 trong 3 hiệp, mỗi hiệp tối đa 90 giây, được đổi bộ giữa hai hiệp | Vc |
| 2 | 30 | Có cho đo lại sức chứa máy chủ không? 4 chỗ mỗi vùng là quá ít cho hai chế độ chính | Có, đo trên máy thử, không đụng production. **Để sau** từ 30/12/2026 | 0b |
| 3 | 10 | Tháp và Võ Đài thưởng gì, trần mỗi ngày bao nhiêu? | Tro và trang trí, **không** cho tu vi. Trần chung khoảng một giờ chơi Thế Giới Mở (210 tro). Tháp trả 3 tro mỗi tầng, việc trong ngày 20 tro mỗi việc | 2c |
| 3 | 11 | Ai duyệt bản dịch tiếng Anh của phần cốt truyện? | Tôi dịch, bạn duyệt cốt truyện và tên riêng. Đã dịch và đang mở, chưa thấy ghi lại lần duyệt nào | 1c |
| 4 | 12 | Bảng phím thống nhất ở Phase H có được không? Người chơi Thế Giới Mở sẽ phải quen lại phím mở Kiếm phổ, Bản đồ và Đồng hành. | Được | He |
| 4 | 16 | Bật 12 mảng cảm giác chiến đấu mới (`WORLD_AREA_PREVIEW`) khi nào? Bốn mặc định Codex đang giữ: không thêm thanh tài nguyên thứ hai, thua Quỷ Môn vẫn có phần nhỏ (20 XP, 4 tro), có nhạc cho Thế Giới Mở, giữ nguyên dấu không trúng đòn cũ khi Thạch Vệ khó hơn | Bật cùng đợt 4, giữ cả bốn mặc định. Chiêu lớn hiện trên ô R. **Khác khi làm:** cảm giác đòn mở bằng cờ `feel` của trang, còn `WORLD_AREA_PREVIEW` vẫn để trống trên production | 3e |
| 4 | 32 | Luật ngắt chiêu, ngã, sơ hở và báo trước 40 f ở mục 5.7–5.9 có được không? | Được. Số đã chốt ở mục 5.2 và 5.7–5.9 | 3d |
| 5 | 28 | Trang bị bốn ô, dị bảo cố định theo trùm, không có chỉ số ngẫu nhiên. Được không? | Được | Wd |
| 5 | 13 | Mục tiêu FPS và máy thấp nhất cần hỗ trợ? Bạn có điện thoại nào để thử? | 60 trên máy tính, 30 trên điện thoại tầm trung. Bạn đã thử một điện thoại, chưa có số đo | 5b |
| 6 | 14 | Có asset hoặc ảnh tham chiếu cho map không? Có cho nới CSP để dùng texture nén KTX2 không? | Làm 5a–5e trước, chưa nới CSP. 5a–5e đã xong, 5f vẫn chờ asset | 5f |

### 7.3 Còn thiếu từ video tham chiếu

Ghi chép trong repo chỉ suy ra được một phần. Những điểm dưới đây chưa được xác nhận, nên đợt 4 làm theo bảng ở mục 5.2. Nếu muốn bám sát video hơn, tôi cần bạn cho biết:

- Chiêu nào bấm một lần, chiêu nào giữ.
- Chiêu nào được phép hủy bằng lướt hoặc bằng chiêu khác.
- Có mang sang chuột phải và chiêu tích nấc không. Plan này không làm.
- Mốc thời gian của những đoạn bạn thích nhất về cảm giác đòn.
- Đoạn nào về trang bị bạn muốn giống nhất. Nếu có video khác quay phần rèn đồ hoặc bảng kỹ năng, gửi thêm cho tôi.

---

## 8. Checklist nghiệm thu

Ô có dấu là đã cho thấy, kèm bài thử hoặc lệnh cho thấy điều đó. Ô trống ghi rõ còn thiếu gì. Cách chạy từng lệnh ở [checks.md](checks.md#what-the-switches-were-opened-on). Mọi số cân bằng là máy đánh với máy. Tay cầm và cảm ứng được giả lập trong Chromium.

### Chung cho mọi PR

Ba ô này kiểm lại ở từng PR nên để trống.

- [ ] `pnpm typecheck`, `pnpm test`, build và CI xanh, gồm cả C++ nếu chạm nguồn mà bản Unreal ghim
- [ ] Phần mới nằm sau cờ. Tắt cờ thì hành vi như cũ
- [ ] Không vượt trần dung lượng trang mở đầu 13,75 MB

### Phase 0: tên chế độ

- [x] Không còn chữ `Begin` hoặc "sân hồ" trên màn hình: không còn trong `src/i18n`
- [x] Mỗi khái niệm chỉ có một tên trong bảng thuật ngữ, dùng ở cả ba chế độ: `src/i18n`, `tests/words.test.ts`
- [x] Save cũ mở được nguyên vẹn: `tests/compat.test.ts`
- [x] Có bộ ảnh và số đo mốc của cả hai chế độ: [web-perf-report.md](web-perf-report.md)

### Phase 1: EN/VI

- [x] Đổi ngôn ngữ giữa trận: mọi chữ đổi ngay, không tải lại, không mất trạng thái: `web.mjs --part language`, `world-words.mjs`
- [x] CI chặn khóa thiếu và chuỗi viết cứng mới: `tests/i18n.test.ts`, `tests/words.test.ts`, `tests/world/codes.test.ts`
- [x] Đi hết các màn ở `en` không gặp câu tiếng Việt nào, trừ tên riêng, và ngược lại: `tower-words.mjs`, `world-words.mjs`
- [x] Không tràn hoặc cắt chữ ở 375 px và 1280 px với giả ngôn ngữ dài hơn 35%: hai lệnh trên, với cờ `pseudo`
- [x] Biên nhận cũ trong cơ sở dữ liệu vẫn đọc được: `tests/world/reader.test.ts`, `voice.test.ts`, `ledger.test.ts`
- [x] Sổ đối soát cân khi một nửa biên nhận theo câu cũ, một nửa theo mã mới: `tests/world/ledger.test.ts`, `books.test.ts`
- [x] Ngôn ngữ theo tài khoản khi đăng nhập trên máy thứ hai: `tests/world/tower.test.ts`, `tests/tower-link.test.ts`. Chưa thử với hai máy thật

### Phase H: UI Hub chung

- [x] Khung trang, sinh lực, ô chiêu, thanh trùm, thông báo, cài đặt, biểu tượng: mỗi thứ chỉ còn một bản, ba chế độ cùng dùng: `tests/world/shell.test.ts`
- [x] Không còn mã màu và cỡ chữ viết cứng ngoài bộ nền. CI chặn trường hợp mới: `tests/styles.test.ts`
- [x] Mỗi nhóm trang mở bằng cùng phím và ở cùng vị trí trong ba chế độ: `world-ways.mjs`
- [x] HUD của Tháp khi đánh sóng tối đa 11% ở 1280×720 và 28% ở 667×375, khi gặp trùm 14% và 31%, đo bằng cùng cách với bảng ở mục 6.4: `tower-words.mjs --scenes fight`
- [ ] Sảnh, HUD, năm nhóm trang và bản điện thoại ngang khớp bố cục bản mẫu đã duyệt: xem bằng mắt khi làm, không có bài kiểm
- [x] Mở sảnh và vào Tháp được khi không có mạng: `world-lobby.mjs`
- [x] Không có cụm HUD nào chồng nhau ở chín cỡ màn của Hub II. Nút cảm ứng từ 44 px: `world-layout.mjs`, `world-mobile.mjs`, `tower-words.mjs`
- [x] Đi hết sáu nhóm chỉ bằng bàn phím, chỉ bằng tay cầm, chỉ bằng chạm. Esc lùi một cấp, một nút về thẳng trận: `world-ways.mjs`, `web.mjs --part gamepad,hub`
- [x] Phím đã tự gán trước đây vẫn đúng sau khi nâng cấp: `web.mjs --part keys`, `tests/keymap.test.ts`
- [x] Đổi phím ở một chế độ có hiệu lực ở chế độ kia. Hai lệnh khác nhau không còn chung một tên: `tests/keymap.test.ts`
- [x] Chữ nghiêng tiếng Việt hiện đúng dấu ở cả 24 chỗ, có test phông cho kiểu nghiêng: `tests/world/shell.test.ts`
- [x] Chữ 200%, giảm chuyển động, cảnh báo vàng hoạt động ở cả hai chế độ: `world-ways.mjs` ở 640×360, `tower-words.mjs --still --set warning=yellow`, `world-access.mjs`
- [x] Ảnh Thế Giới Mở trước và sau khi tách thành phần chung không khác, ngoài phần chủ ý: `world-compare.mjs`
- [x] Số lệnh vẽ và thời gian khung hình trong trận không tăng: `profile.mjs` với `budgets.mjs`
- [x] Từ sảnh vào một trong ba chế độ tối đa hai lần bấm: `world-lobby.mjs`, `tests/lobby.test.ts`

### Phase 2: dữ liệu chung

Các bài `tests/world/` ở đây cần CSDL thử (`WORLD_TEST_DB`). Chưa ai thử với hai máy thật và tài khoản Google thật kể từ khi mở.

- ~~Sao lưu ra ngoài máy chủ đang chạy, và đã thử phục hồi từ bản đó~~ Bỏ theo quyết định ngày 30/12/2026. Phục hồi trên cùng máy: `world-restore.mjs`
- [x] Nâng cấp schema trên dữ liệu mẫu, số nhân vật và tổng tài sản không đổi, bản đang phát hành vẫn mở được: `world-restore.mjs`
- [x] Nộp cùng một phiếu kết quả nhiều lần chỉ cộng một lần. Phiếu bị sửa hoặc của người khác bị từ chối: `tests/world/tower.test.ts`
- [x] Ngắt mạng khi nhập save: save trên máy còn nguyên, tài khoản không ở trạng thái nửa vời: `tests/tower-link.test.ts`
- [x] Hai thiết bị ghi cùng lúc: không mất kỷ lục, sách hồn hoặc đồ: `tests/world/tower.test.ts`
- [x] Hoàn tác một lần nhập trả về đúng ảnh chụp trước đó: `tests/world/tower.test.ts`, `tests/tower-saves.test.ts`
- [x] Tắt cờ `tower`: Tháp chạy được bằng save trên máy: `tests/tower-link.test.ts`
- [x] Chơi Tháp không chiếm chỗ trong vùng Thế Giới Mở: `tests/world/tower.test.ts`
- [x] Cùng một băng ghi Tháp cho cùng kết quả với mọi tài khoản, ở cả ba lớp: server chạy lại băng mà không đọc tài khoản (`server/judge.ts`)
- [x] Xóa nhân vật thì xóa cả hồ sơ Tháp và cài đặt theo tài khoản: `tests/world/tower.test.ts`
- [x] Lấy lại được nhân vật khi mất tài khoản Google, và người khác không dùng được cách đó: `tests/world/settling.test.ts`, [luật của mã khôi phục](mmorpg/operations.md#ma-khoi-phuc)

### Phase 3: animation

- [x] Chân trụ trượt dưới 2 cm khi đi, chạy, chạy nhanh, với cả người chơi khác: `world-motion.mjs`
- [x] Hướng thân lệch dưới 2° sau chuỗi 20 lần lướt và chém: `world-motion.mjs`
- [x] Không giật khớp khi chuyển trạng thái, gồm cả khi bị ngắt giữa chừng: `world-motion.mjs`
- [x] Vừa chạy vừa ra đòn: thân dưới giữ nhịp chạy: `world-motion.mjs`, `tests/figureMotion.test.ts`
- [x] Ngã, đứng dậy và choáng khớp giữa client và server. Không ai bị đánh ngã hai lần trong thời gian miễn: `tests/world/downs.test.ts`, `moveClips.test.mjs`
- [x] Ván Tháp lưu trước khi đổi vẫn mở và chơi tiếp được: `tests/compat.test.ts`, `tests/tape.test.ts`
- [x] Test tự động: mọi mốc frame data nằm trong độ dài clip: `tests/world/moveClips.test.mjs`

### Phase 4: Q/E/R/F, kiểm tra cho từng chiêu của từng lớp

- [x] Đủ bốn pha: lấy đà, hiệu lực, theo đòn, thu đòn: bảng `src/world/moves.ts`, từng khung bằng `world-skills.mjs`
- [x] Khung trúng của clip, hitbox, vệt chém, âm và rung đọc từ cùng một bảng: `tests/world/moveClips.test.mjs`. Vệt lệch tối đa 1 f khi bật `feel`: `world-feel.mjs` in ra
- [x] Hủy và đệm phím đúng bảng. Bấm lúc không dùng được thì hiện đúng lý do: `tests/world/skills.test.ts`
- [x] Bàn phím, tay cầm, cảm ứng đều dùng đủ chiêu. Phím đã tự đổi được giữ: `tests/keymap.test.ts`, `tests/world/skillButtons.test.ts`, `world-access.mjs`
- [x] Chơi được ở độ trễ 150 ms, dự đoán không làm giật vị trí: `world-arena.mjs`, `tests/world/prediction.test.ts`
- [x] VFX không che cảnh báo của địch, không dùng màu cảnh báo, và dấu trên đất nằm dưới lớp cảnh báo: `tests/world/effects.test.ts`
- [x] Bị ngắt ở từng pha thì đúng bảng ở mục 5.8, không để lại hiệu ứng treo: `tests/world/fistSkills.test.ts`, `sealSkills.test.ts`, `swordEffects.test.ts`
- [x] Trong Võ Đài, mọi đòn gây sát thương báo trước ít nhất 40 f: `tests/world/arenaSkills.test.ts`, `world-arena-skills.mjs`
- [x] Bốn người cùng ra chiêu ở Quỷ Môn: lượt vẽ dưới trần. Bốn Võ phu dùng nhiều nhất 52/62 và 70/96: `world-skills.mjs --cost`
- [ ] Đặt cạnh ảnh ở mục 5: đúng hình chính, đúng khung, đúng chất liệu của lớp. Tắt màu vẫn nhận ra lớp nào đang ra chiêu: chưa có bằng chứng ghi lại
- [ ] Kiếm Sĩ: quay song song Tháp trước và sau, năm chiêu cũ không đổi hình: chưa có bằng chứng ghi lại
- [ ] Chiêu vẫn đọc được khi tắt chớp sáng, bật giảm chuyển động và ở mức chất lượng thấp: chưa có bằng chứng ghi lại cho đủ ba điều kiện
- [x] Băng ghi Tháp chạy lại ra cùng kết quả ở server: `tests/tape.test.ts`, `tests/board-runs.test.ts`
- [ ] Bạn chơi thử và xác nhận Võ phu, Trận sư ngang chất lượng Kiếm Sĩ: bạn đã chơi thử ngày 30/12/2026, chưa có lời xác nhận về điểm này

### Phase 5: đồ họa

- [x] Ảnh trước và sau ở bốn mùa, cả hai chế độ, ba mức chất lượng: [web-perf-report.md](web-perf-report.md)
- [x] Đạt bảng ngân sách ở Phase 5, gồm cả bộ nhớ GPU: `budgets.mjs`, `world-profile.mjs`, `world-memory.mjs`. Khung hình ở `medium` chỉ đạt khi máy không bận việc khác
- [x] Cảnh báo nguy hiểm vẫn đọc rõ ở mọi mùa: đo độ nổi trên ảnh từng mùa trong [web-perf-report.md](web-perf-report.md)

### Phase W: cảnh giới và trang bị

- [ ] Mỗi nhóm cờ ở bước Wa-1 và Wa-2 có một buổi chơi thử, ghi lại lỗi và thời gian: mới có [máy chơi thử từng nhóm](mmorpg/expansion-playtest.md#tung-nhom), chưa có người
- [x] Con số trên trang Chỉ số đúng bằng con số server dùng để tính đòn: `tests/world/stature.test.ts`
- [x] Tổng mọi nguồn không vượt 2.000 Lực chiến: cao nhất 1.929, `tests/world/stature.test.ts`
- [x] Sau Wb, hai tuyến săn vẫn lệch nhau tối đa 10% tu vi mỗi giờ (đo được 9,0%), và người mới vẫn tới cảnh II ở phút 28–29 như trước: `world-balance.mjs`
- [x] Cấp ải cao hơn cho nhiều hơn cấp dưới tối đa 15% tu vi mỗi giờ: đo được 10,8%, `world-hunts.mjs`
- [x] Thẻ so sánh luôn ghi phần bị mất. Không món nào mạnh hơn mà không nói rõ cái giá: `tests/world/relics.test.ts`, `compare.test.ts`
- [ ] Sổ đối soát cân sau khi thêm ô đồ, dị bảo và hồn trùm: `tests/world/books.test.ts` không có ca riêng cho phần này
- [x] Người chỉ chơi một mình, không PvP, đạt được mọi mốc sức mạnh: `tests/world/relics.test.ts`, `world-dungeons.mjs` với một người

### Phase V: Võ Đài

- [x] Đòn của đối thủ luôn mang màu cảnh báo, kể cả vệt chém và phi kiếm của Kiếm Sĩ: `world-arena-skills.mjs`, `tests/world/arenaSight.test.ts`
- [ ] Có kết quả đo sức chứa: để sau theo quyết định ngày 30/12/2026, Võ Đài mở với 4 trận cùng lúc
- [x] Từ sảnh vào trận không cần đi bộ và không chiếm chỗ trong vùng Thế Giới Mở: `tests/world/arenaRooms.test.ts`, `world-arena.mjs`
- [x] Đổi đồ hoặc lên cảnh thì chỉ số trong trận đổi đúng bảng ở mục 2.5: `tests/world/arenaNumbers.test.ts`
- [x] Hai nhân vật bằng chỉ số: ba cặp lớp nằm trong 45–55% ở cả ba mức tay nghề. Đo được 47–53%, và 46–54% với Q mới từ ngày 2/1/2027: `world-duels.mjs --skills --strict`
- [x] Trong mức chênh 10%, bên yếu hơn vẫn thắng ít nhất 25% số trận khi cùng tay nghề. Ô thấp nhất 26%: cùng lệnh trên
- [x] Mất mạng, tắt tab, xin thua, hết giờ, hòa, server khởi động lại: mỗi trường hợp ra đúng một kết quả: `tests/world/arenaRooms.test.ts`, `arenaRounds.test.ts`
- [x] Gửi lại cùng một kết quả 10 lần chỉ đổi điểm một lần: `tests/world/ranked.test.ts`
- [x] Hai tài khoản đấu đi đấu lại không cày được điểm hoặc tro: chỉ ba trận mỗi ngày được tính, `tests/world/ranked.test.ts`
- [x] Chơi được ở độ trễ 150 ms. Phần báo trước của đòn không bao giờ dưới 40 f: `world-arena.mjs`, `tests/world/arenaSkills.test.ts`
- [x] Tìm thường quá 30 giây không có ai thì tự vào đấu với máy: `tests/world/arenaQueue.test.ts`. Tìm đấu hạng thì sau 60 giây được mời đấu bóng: `tests/world/rankedQueue.test.ts`
- [ ] Có ít nhất 30 trận giữa người thật trước mùa đầu tiên (chủ dự án đổi ngày 1/1/2027, trước đó là trước khi mở xếp hạng): đang chờ, đếm bằng `world-matches.mjs`

### Phase 6: FPS chiến đấu và cân bằng

- [ ] Đo liên tục 300 s: p95 tối đa 20 ms ở `medium`, 33,3 ms ở `low`, với lượng địch và hiệu ứng cao nhất. `low` đạt (19,4–22,7 ms). `medium` đạt 17,8–20 ms khi máy còn rảnh, vượt trong 6 trên 18 lượt ở Thế Giới Mở và Võ Đài, đều lúc việc khác chiếm hơn 70% máy
- [x] Bộ nhớ không tăng dần sau 30 phút chơi: thêm 0,6 MB ở Võ Đài và 1,6 MB ở Thế Giới Mở, từ phút 5 tới phút 30
- [ ] XP/h ba lớp lệch tối đa 10%: đạt khi đi một mình và đi hai, **chưa đạt với tổ bốn người cùng lớp** (18,9–27,7%). Số tầng trung vị của ba lớp trong Tháp lệch tối đa 10%: đạt, cao nhất 7,1%
- [x] Tháp và Võ Đài cộng lại không vượt trần tro mỗi ngày: `tests/world/tower.test.ts`, `ranked.test.ts`
- [x] Đã thử trên ít nhất một điện thoại thật: ngày 30/12/2026, không ghi số đo

---

## 9. Những gì chưa kiểm chứng

**Kế hoạch chung**

- **Người thật.** Mọi tỷ lệ thắng, thu nhập và số tầng là máy đánh với máy. Người thật có thể khác nhiều.
- **Sức chứa.** Chưa đo production chịu được bao nhiêu người và bao nhiêu trận.
- **Thiết bị.** Tay cầm thật, Safari và Firefox chưa thử. Điện thoại đã thử nhưng không có số đo khung hình, nhiệt và pin.
- **Google thật.** Từ khi mở tài khoản ngày 31/12/2026, chưa thử đăng nhập trên hai máy hay xóa nhân vật bằng tài khoản thật.
- **Số còn là đề xuất:** điểm hạng, tro của trận hạng và danh hiệu ([ranked.md](mmorpg/ranked.md)).
- Tôi chưa xem trực tiếp video tham chiếu, chỉ đọc ghi chép đã có.

**Chiêu và động tác**

- Nhịp, độ nặng và tiếng chưa có ai ghi lại nhận xét khi chơi.
- Các ô còn trống trong checklist Phase 4 ở mục 8.
- Concept chiêu và động tác không gồm quái, trùm và NPC. Việc đó nằm ở [rebuild-plan.md](rebuild-plan.md), ngoài plan này.

---

## 10. Các tài liệu cũ trong repo

Plan này không xóa tài liệu nào của repo. Các tài liệu đã được sửa theo plan ở bước 6d. Số và luật đang chạy thì đọc ở nhóm đầu.

| Tài liệu | Dùng làm gì | Phần plan này đã thay |
|---|---|---|
| [`STATUS.md`](STATUS.md), [`ARCHITECTURE.md`](ARCHITECTURE.md), [`checks.md`](checks.md), [`mmorpg/operations.md`](mmorpg/operations.md) | Hiện trạng và cờ, cách hệ thống chạy, các bài kiểm, cách mở và đóng từng nhóm | – |
| [`mmorpg/classes.md`](mmorpg/classes.md) | Luật và số của ba lớp, bốn chiêu, Võ Đài | Phần giao đấu |
| [`mmorpg/ranked.md`](mmorpg/ranked.md), [`mmorpg/seasons.md`](mmorpg/seasons.md) | Đấu hạng và mùa, đã làm, còn đóng | – |
| `mmorpg/plan.md`, `expansion-plan.md`, `expansion-delivery.md` | Thiết kế và điều kiện nghiệm thu của Thế Giới Mở | `expansion-plan.md` mục 11 (PvP chuẩn hóa) và mục 13 (không dùng chung tài khoản) |
| `mmorpg/expansion-balance.md`, `realm-progression.md` | Nhịp cày, giá rèn, mười cảnh giới, số đo cân bằng | `expansion-balance.md` mục 1–2 và `realm-progression.md` mục 1 (cảnh giới không cộng chỉ số) |
| `mmorpg/tarae-*.md`, `area-surveys.md` | 12 mảng sau cờ `WORLD_AREA_PREVIEW`, vẫn tắt trên production | – |
| `mmorpg/hub-design-v2.md`, `hub-implementation.md` | Chuẩn gốc của Phase H | Bảng phím |
| `endless-plan.md`, `leaderboard-plan.md`, `flying-blades-plan.md`, `soul-swords-plan.md` | Phần Tháp đã làm xong | – |
| `rebuild-plan.md` | Làm lại quái và trùm của Tháp. **Chưa nằm trong plan này** | – |
| `sword-school.md` | Kiếm Đường, giữ nguyên | – |

**Việc còn dở của Thế Giới Mở** (theo [`implementation-status.md`](mmorpg/implementation-status.md): 27 trên 40 mã đã xong) và chỗ của nó trong plan này:

| Mã | Còn thiếu | Làm ở |
|---|---|---|
| E02 | Sao lưu ngoài máy chủ | Bỏ theo quyết định ngày 30/12/2026 |
| E12 | Lưỡi rộng đã đạt ở cả bốn cấu hình từ 30/12/2026. Nhẹ chân vượt giới hạn 0,1 điểm máu khi không có `stature`, mà production đang bật `stature` | – |
| E08, E18, E21, E26, V04 | Cần người chơi thật | 6b, và 30 trận Võ Đài |
| E32 | Bạn đã thử một điện thoại thật, không ghi số đo | 6b |
| E23, E24, E31 | Người trực, kiểm duyệt, nơi nhận báo động | Trước khi mở bang và chợ ở Wa-2 |
| E33 | Đo sức chứa | 0b, để sau |
| E34 | Raid tám người, đấu bang 4v4 | Ngoài phạm vi lúc này |
