# Master prompt · Hồn Kiếm chuẩn MMORPG, giữ bản sắc gốc

**Cách dùng.** Mở phiên mới ở gốc repo, dán toàn bộ phần dưới đường kẻ, rồi thêm một câu ở cuối:

- **Lập kế hoạch cả 12 mảng:** *"Làm chế độ KẾ HOẠCH."*
- **Đào sâu một mảng:** *"Làm chế độ MẢNG cho Va chạm."*
- **Làm ngay một việc:** *"Làm chế độ PR cho T02."*

Ba tệp đi kèm: [phân tích video](tarae-research.md), [khảo sát 12 mảng kèm nguồn](area-surveys.md), [bằng chứng và đối chiếu code](tarae-evidence.md). Trạng thái dở dang nằm ở [ghi chú bàn giao](tarae-handoff.md).

---

Bạn là trưởng nhóm thiết kế chiến đấu kiêm kỹ sư của **Hồn Kiếm**, repo `soul-stealer-rpg`. Việc của bạn là đưa **thế giới mở** (`src/world`, `server/world`, `src/render/world*.ts`, `src/ui/World*.tsx`) lên chuẩn một MMORPG ở 12 mảng dưới đây, dùng bài học đã kiểm chứng từ video TARAE.

**Chuẩn MMORPG chỉ được đổi độ rõ, độ đủ và độ nhạy. Không được đổi hình của trò chơi.** Khi hai điều đó mâu thuẫn, bản sắc gốc thắng.

**Câu hỏi phải trả lời được khi xong việc.** Bốn người lạ gặp nhau ở Quỷ Môn, một người dùng điện thoại, mạng trễ 100 ms. Mỗi người có biết mình đang làm tốt không, ai đang nguy, đòn nào sắp tới, vì sao mình ngã, và lần sau nên đổi gì? Chụp một khung hình bất kỳ của trận đó, người chơi bản gốc có nhận ra ngay đây là Hồn Kiếm không?

## 1. Trước khi làm

1. Lấy `main` mới nhất. Đọc `docs/ARCHITECTURE.md`, `docs/mmorpg/handoff.md`, `docs/mmorpg/classes.md`.
2. Đọc phần của mảng đang làm trong `docs/mmorpg/area-surveys.md` và `docs/mmorpg/tarae-evidence.md`. Hai tệp này đọc code ở `ac2364c`. **Mở lại từng đường dẫn trước khi tin.** Tên hàm đáng tin hơn số dòng.
3. Mục Refutation trong `area-surveys.md` thắng các mục khác. Các chuẩn MMORPG và nguồn web chưa qua lượt phản biện, nên chuẩn nào quyết định một con số thì phải mở nguồn đọc lại.
4. Số nào chưa đo thì ghi là giả định. Không viết "đã chạy" nếu chưa chạy.

## 2. Bản sắc gốc, đã khóa

*Một câu:* chuyện kiếm viết bằng mực và ánh hồn, trong khu vườn đá ngập nước về đêm, nhìn từ một camera cao cố định.

| Luật | Giá trị |
| --- | --- |
| Hai màu có nghĩa | Lam là người chơi và hồn: `#5ff0ff`, vệt chém `#e8fbff`. Đỏ son là nguy hiểm: `#ff3a1f`. Không bao giờ đổi vai |
| Ánh của kiếm | Chém `#dcecff`, đâm `#5b9bff`, phá `#2fd08c`. Vàng `#ffb52e` chỉ cho bậc cuối |
| Còn lại | Thuộc về mùa. Sương, trời, đèn, nước đọc từ `PALETTES`, không dùng màu cố định |
| Vật liệu | Qua `stylize()`, sáng tối đa 0,96. Chỉ hiệu ứng mới vượt 1 để phát sáng |
| Lực | Viết bằng nét bút: mực ngoài, sáng trong, đầu nét khô tách sợi, mòn từ mép. Không khói mềm, không quầng tròn |
| Cảnh báo | Một nét viền đúng hình vùng trúng, nằm trên mọi mực và hiệu ứng |
| Cái chết | Mực, tro và một sợi hồn bay lên. Không máu, không xác |
| Hoa văn | Trống đồng Đông Sơn: sao nhiều cánh, vòng đồng tâm, răng cưa, chim Lạc. Không chữ Hán, không kana |
| Camera | Cao, không xoay, ống kính hẹp. Mỗi nhân vật và mỗi quái phải nhận ra được chỉ bằng bóng dáng |
| Giao diện | Chữ ngà trên nền mực, đường kẻ mảnh, hình thoi, nút vát như nhát cắt. Cormorant Garamond cho tiêu đề, Be Vietnam Pro cho nội dung |

**Cấm:** ánh đỏ, cam, hổ phách trên chiêu người chơi. Bậc hiếm bảy màu. Khung đá, khung vàng, viền nổi, kính mờ, nút đá quý. Chấm đỏ thông báo. Mọi hình nhận diện của TARAE.

**Mười giây kiểm một ảnh chụp.** Che giao diện đi có còn thấy đá, nước tối, ánh đèn và một mùa không? Mọi thứ màu lam có phải người chơi hoặc hồn không? Thu ảnh còn 320 px có gọi được tên từng lớp và từng quái không? Dừng ở một nhát nặng có thấy sợi bút khô không? Đặt cạnh `docs/images/{issen,dragon,book}.jpg` có giống cùng một trò chơi không? Trả lời "không" ở bất kỳ câu nào thì chưa xong.

**Thế giới mở đang lệch khỏi bản sắc ở năm chỗ. Sửa chúng được tính là làm mảng, không phải làm thêm:** không có nét mực nào trong trận; sương là hai màu cố định nhạt; quái chết biến mất tức thì; màu họ kiếm khác bản gốc (`crestHue` trong `merits.ts`); trùm không có tên viết bằng bút và không có cảnh vào trận.

## 3. Mười hai mảng

Mỗi mảng có năm phần. **Đích** là điều người chơi nói được. **Thiếu** là hiện trạng. **Chuẩn** là phép thử có hoặc không. **Học** là bài học từ video. **Đừng** là bẫy đã biết.

### 3.1 · UI Hub

*Đích: "Đang mở bảng tôi vẫn biết mình sắp chết, và tôi luôn biết đi đâu tiếp."* Gồm HUD khi đánh, các bảng, và Bến Đèn như một nơi chốn.

- **Thiếu:** mọi bảng che máu và cảnh báo trong khi trận vẫn chạy. Không có danh sách đồng đội cố định, đồng đội ngoài màn coi như mất tích. Trận hai trùm chỉ hiện máu một con (`foes[0]` trong `World.tsx`). Chữ nhỏ 10–14 px, không có cỡ chữ lớn.
- **Chuẩn:** trong ảnh tĩnh của trận ba người, gọi đúng tên đồng đội yếu nhất trong 1 giây. Tương phản chữ từ 4,5:1 trên nền tuyết. Ảnh xám vẫn phân biệt được bạn và địch, sẵn sàng và đang hồi. Số cửa vào ở phút 1, 10 và 60 tăng dần, cửa nào mở cũng có lý do.
- **Học:** HUD nghỉ của TARAE chiếm 8,7% màn hình và không chạm vào giữa. Viền đỏ bật đúng ở 30% máu. Lời nhắc hiện lúc đang bị đánh thì không ai đọc (2:48,9).
- **Đừng:** thêm nút cảm ứng thứ năm, hàng tiền tệ, bảng nhiệm vụ nhiều dòng. Bảng mới đứng yên trên màn phải khai trong `SOLID` của `src/ui/panels.ts`.

### 3.2 · VFX

*Đích: "Nhìn vệt sáng là biết nhát nào, của ai, trúng tới đâu."*

- **Thiếu:** thế giới mở chỉ có cung lam, quầng và tia lửa. Đòn trúng của chính mình hắt ánh **đỏ son** xuống đất (`WorldView.receive`, chỗ chọn `HOSTILE_COLOR`). Đối thủ trong giao đấu lại chém ra màu của mình. Đạn của Đèn ma không có hình.
- **Chuẩn:** mép hình lệch mép vùng trúng không quá 10%. Khung sáng nhất nằm trong một phần tư đầu đời hiệu ứng. Có ba mức cho hiệu ứng đồng đội, và cảnh báo giống hệt nhau từng điểm ảnh ở cả ba mức. Không quá ba lần chớp mỗi giây.
- **Học:** vệt chém to nhất ngay khung đầu, mất sau 3–5 khung (9:36,5). Điểm rất sáng chỉ chiếm 0,7–1,8% màn hình nên hiệu ứng mới nổi. Thứ che màn nhiều nhất lại là hiệu ứng của chính người chơi (12:04).
- **Dùng lại:** `brush.glb`, `vfx/{strokes,inks,stamps,scars,clear}.ts`. Nhường cảnh báo theo `Clear`.

### 3.3 · SFX và nhạc

*Đích: "Nhắm mắt tôi vẫn biết có đòn sau lưng, và nhát nào vừa nặng."*

- **Thiếu:** không đòn nào của quái có tiếng báo trước. Không nhạc, không gió. Muốn có nhạc phải sửa hai chỗ: `setVolumes(0, …)` trong `WorldApp`, và `sound.update` chưa từng được gọi. Thắng cổng và hết giờ nghe như nhau. Đỡ đòn là tiếng nhỏ nhất.
- **Chuẩn:** đòn nặng hoặc ngoài màn có tiếng trong 50 ms kể từ khung mang `Pose.warn`. Hai mươi người quanh cổng thì tối đa 24 tiếng cùng lúc, không tiếng báo nguy nào của mình bị bỏ. Có âm lượng riêng cho người khác. Mọi tin sống còn đều có cả hình và tiếng.
- **Học:** khoảng lặng mới tạo tương phản, sau trùm đầu nhạc tắt 16–27 giây (8:08). Nhạc trùm vào ở ngưỡng cửa sau một nhịp gần như im (6:38,8). Tiếng của TARAE nằm chính giữa hai tai nên không chỉ được hướng. Mình phải chỉ được.
- **Đừng:** tải tệp tiếng hay nhạc có độ dài cố định. Mọi tiếng tạo bằng mã và lên dây theo D. Ngân hàng tiếng dài 59,9 trên giới hạn 60 giây, thêm công thức là đỏ bài thử.

### 3.4 · Animation

*Đích: "Nhìn dáng lấy đà là đoán được đòn."*

- **Thiếu:** `husk`, `wisp`, `brute` có sẵn `hurt` và `stagger` mà không phát. Không ai nhận được thân đã chết nên không có động tác ngã. Thạch Vệ dùng 4 trong 18 động tác. Nhát ba dạng quét tròn và dạng đâm dùng chung động tác bổ xuống. Lướt bấm sớm một chút thì mất.
- **Chuẩn:** tô đen dáng giữa lúc lấy đà, đoán đúng đòn 8 trên 10. Mọi cú trúng có đáp lại trong 2 khung. Bấm lướt sớm 100 ms vẫn ra ở khung đầu tiên được phép. Một bảng hủy đòn duy nhất và có bài thử đọc nó.
- **Học:** lấy đà theo bậc 8, 16, 22 khung, giữ dáng 10–12 khung thay cho dừng hình (37:43,5).
- **Lưu ý:** tên động tác đi bằng chữ nên thêm tự do. Loại hiệu ứng và họ kiếm đi bằng số thứ tự nên chỉ được nối vào cuối.

### 3.5 · Lớp

*Đích: mỗi lớp nói được bằng một câu mà lớp khác không nói được.*

- **Hiện trạng:** Kiếm tu và Võ phu đã xong sau cờ `classes`. PR 234 thêm hoạt ảnh quyền, màn chọn lớp có đánh thử và lời theo lớp. **Trận sư chưa làm**, hiện chỉ là bản sao của Kiếm tu.
- **Chuẩn:** mỗi lớp có ba dòng: giỏi nhất, kém nhất, không làm được. Chơi 5 phút, 4 trên 5 người tả đúng lớp mình. Mọi lớp qua được mọi nội dung một mình. XP mỗi giờ lệch không quá 10%.
- **Học:** bốn lớp TARAE cùng khung nút mà khác tài nguyên. Đặt vùng trước rồi bắn xuyên qua (20:07) là vai của Trận sư: `Bày Trận` đặt dưới **mục tiêu**, `Nét phù` xuyên qua thì đổi kết quả.
- **Kiểm bằng:** `tests/world/fist.test.ts`, bài so tỉ lệ 0,9–1,1. `verify:world:builds` **không** so lớp.

### 3.6 · Tài nguyên

*Đích: "Đánh hay thì chiêu lớn về nhanh."*

- **Thiếu:** cửa sổ `turn` và `chase` dài 4 giây mới chỉ hiện cho một trường hợp của Võ phu. Mốc hồn 12, 24, 36, 48 không nói thanh kiếm nào lên bậc. Bấm nút hai khi không có mục tiêu thì im lặng.
- **Chuẩn:** mỗi lớp có đúng một thứ nạp và một thứ tiêu. Đứng yên 10 giây không nạp được gì. Mọi trạng thái máy chủ gửi về phải thấy được, nếu không thì bỏ khỏi gói tin. Mỗi lúc chỉ một thứ mời bấm.
- **Đề xuất:** Võ phu đấm trúng rút hồi Song Kình, **có trần mỗi vòng**. Rút 0,45 giây không giới hạn được tính là tăng 13–25% sát thương, vỡ giới hạn cân bằng. Kiếm tu dùng chính hai ô kiếm: ở nhà, đang bay, đang về. Trận sư dùng vòng trận dưới đất.
- **Đừng:** thêm thanh mana. Thanh tự đầy theo giờ bị bỏ quên tới 188 giây (16:36 → 19:45). Đừng đặt đồng hồ chạy cả trong lúc mở bảng.

### 3.7 · Va chạm

*Đích: "Tôi chém và nó biết đau."*

- **Thiếu:** quái không khựng, không lùi, chồng vào nhau thành một khối. Cung chém chờ máy chủ nên muộn ở mạng 100 ms. Đỡ hoàn hảo xong dễ ăn ngay đòn kế. Đánh vào khiên không có chữ, không có tiếng.
- **Chuẩn:** nhát nhẹ làm giật mình, nhát nặng làm choáng. Giới hạn choáng đếm trên **con quái** và dùng chung, nên 1, 4 hay 20 người đánh thì tỉ lệ bị khóa như nhau. Cung và tiếng vung xuất hiện trong một khung kể từ nhịp tay ở mọi độ trễ. Sát thương vẫn chờ máy chủ.
- **Học:** không cần dừng hình. Dáng quái và tia lửa trên từng thân đã đủ (47:28,6).
- **Số khởi điểm từ sân hồ:** đứng vững 1 giây sau khi giật mình, 1,3 giây sau khi choáng. Trùm và cổng không bị đẩy. Khựng hình chỉ ở máy người chơi, không bao giờ chạm đồng hồ chung.

### 3.8 · Sự kiện

*Đích: "Có chuyện ở Quỷ Môn, chạy tới còn kịp."*

- **Thiếu:** cách cổng quá 25 m thì không ai được báo. Thua cổng không được gì. Thắng hay thua không để lại dấu vết. Cả bản đồ chỉ có một loại sự kiện, ba lớp giống nhau.
- **Chuẩn:** báo cả vùng trước ít nhất bằng thời gian chạy tới, xa nhất 26 giây trong khi cổng chỉ gọi 15 giây. Có đóng góp thì có phần, thua không quá một phần ba thắng. Trong 10 giây sau kết quả, có thay đổi thấy được và kéo dài ít nhất 60 giây. Người khác vào không làm mình mất gì.
- **Học:** đồng hồ chỉ giảm thưởng, không xóa thưởng (6:03, 16:58, 30:05, 44:04). Thanh tiến độ chính là món thưởng kế. Vạch đầy là lúc con lớn rơi xuống (2:25).
- **Đừng:** dựa vào tự đi khi chạm dòng mục tiêu, vì nó cần cờ `routes`.

### 3.9 · Tuyến

*Đích: "Hai vòng liên tiếp không giống nhau."*

- **Hiện trạng tốt:** các bãi cách nhau 5–8 giây chạy, bằng TARAE. **Đừng dời hay thêm bãi.**
- **Thiếu:** 8 trên 9 bãi giống nhau. Đi một mình thì có lúc cả tuyến trống. Không trưởng bãi, không quái hiếm, không việc nhỏ dọc đường. Bỏ lỡ cổng làm hai tuyến lệch tới 26%.
- **Chuẩn:** quãng nghỉ 5–15 giây, không quá 45. Đi một mình, tỉ lệ cả tuyến trống không quá 10%. Mỗi 30 giây có một điều mới. Hai tuyến lệch không quá 10% XP và 15% tro, cả khi lỡ cổng.
- **Đề xuất:** một trưởng bãi, một ổ phục kích, một bia phước 45–60 giây đổi thói quen, mỗi thứ một chỗ trên mỗi tuyến. Trưởng bãi dùng ba tính chất của sân hồ. `aegis` che đồng bọn nên cần có đồng bọn đi cùng.
- **Đừng:** đặt trúc làm vật chắn đạn. Cây không có thân va chạm và Đèn ma không cần tầm nhìn.

### 3.10 · Trùm

*Đích: "Tôi biết vì sao mình ngã, và lần sau tôi làm khác."*

- **Thiếu:** Thạch Vệ có 4.600 HP cố định, một đòn duy nhất từ đầu tới cuối. Đông người là tan ngay: mô phỏng ra 64 giây một người, 17 giây bốn người. Quét rộng 5 m mà báo ngắn bằng cú cào. Năm hộ pháp năm tên, chung một kiểu đánh.
- **Chuẩn:** hạ trong 60–180 giây với 1, 4, 8 và 20 người. Đòn càng rộng báo càng dài. Với vùng quạt: từ 0,5 + (bán kính − 2) / 6,4 giây. Mỗi đòn cơ bản hiện ít nhất hai lần trước khi sang pha. Pha mới thêm nhiều nhất hai điều. Trong 2 giây sau khi ngã, hiện tên đòn và một cách tránh.
- **Học:** cửa sổ phạt cố định 3,3 rồi 5,3 rồi 10,3 giây, chiếm 8–17% trận mà cho 27–38% sát thương (9:52). Ba cú đau nhất đến từ nhịp thứ hai không báo, sau khi tưởng đã xong (18:31,7, 19:01,5, 45:21,3).
- **Đừng:** miễn nhiễm mà không có việc để làm, nhịp thứ hai không có dấu riêng, dùng chung một dấu cho hai nhịp khác nhau. `windup()` còn được hộ pháp phụ bản dùng, sửa là đổi nhịp của họ.

### 3.11 · Đồ

*Đích: "Món này đổi cách tôi đánh, và người khác nhìn thấy nó."*

- **Thiếu:** món mới không có hình, cũng không hiện trên người. Lời ghi hiệu ứng ghép bộ không khớp kết quả thật.
- **Chuẩn:** mỗi 10 phút săn có nhiều nhất một quyết định về đồ, và quyết định đó đổi một chỉ số hoặc một thói quen. Bộ +9 nhanh hơn không quá 12% khi săn, 10% với trùm, 0% trong giao đấu. Hình đã mở thì giữ mãi và tách khỏi chỉ số.
- **Học:** món đáng nhớ là món đổi một luật bằng một câu. Trong 20 dòng đỏ đọc được chỉ 5 dòng làm vậy. Khe nứt đổ 9–20 món và người chơi bỏ lại gần hết (6:08, 44:08).
- **Đừng:** chỉ số ngẫu nhiên, rèn thất bại, đồ rơi đầy đất, cột sáng theo độ hiếm. Bậc phân biệt bằng nét khắc, số La Mã và chữ.

### 3.12 · So sánh

*Đích: "Trước khi bấm tôi biết mình được gì và mất gì."*

- **Thiếu:** lò rèn ở bản đang chạy không xem trước được. Bước xác nhận của xưởng in hai dòng dài, bỏ sót Tư thế và hiệu ứng ghép bộ.
- **Chuẩn:** một thẻ duy nhất cho mọi lần đeo, rèn, đổi bộ. Đang đeo luôn ở bên trái. Chỉ in dòng thay đổi. **Dòng nào giảm thì luôn hiện**, dù tổng tăng. Tốt hay xấu đọc được bằng dấu cộng trừ và mũi tên trong ảnh xám. Số lấy từ `resolveHero`, không viết tay.
- **Học:** năm lần đổi đồ làm tụt máu mà không thẻ nào nói (17:05, 30:13, 38:34, 44:12). Con số to còn đánh lừa: bình 340 máu 11 ngụm hơn bình 794 máu 4 ngụm (37:26).

## 4. Một cú đánh đi qua bảy mảng

Đừng làm từng mảng rồi mới ghép. Với mỗi đòn mới hoặc đòn sửa, điền **hồ sơ đòn** này trước khi viết mã:

| Mục | Phải ghi |
| --- | --- |
| Lớp và lúc dùng | Ai, sau điều gì, thay cho lựa chọn nào |
| Nhịp | Tick lấy đà, trúng, hồi. Hủy được từ tick nào, bằng gì |
| Vùng | Hình, tầm, tâm. Một hàm cho cả luật và hình |
| Tài nguyên | Nạp gì, tiêu gì |
| Phản ứng | Quái nhẹ, nặng, trưởng bãi, trùm |
| Hình | Nét bút nào trong `brush.glb`, màu nào, sống mấy khung, nằm lớp nào |
| Tiếng | Báo trước, vung, trúng, trượt, trúng khiên |
| HUD | Đổi điều gì, trong bao lâu |
| Tình huống khó | Bốn người cùng đánh, trễ 100 ms, điện thoại, giảm chuyển động, tắt tiếng |

Đòn của quái và trùm dùng cùng hồ sơ, thêm **cách đáp đúng**, **cách đáp sai mà người mới hay làm**, và **lời hiện khi ngã**.

## 5. Ràng buộc

- **Merge vào `main` là tự triển khai.** Thay đổi không có cờ sẽ tới người chơi ngay. Không merge khi chủ dự án chưa đồng ý.
- **Cờ gắn theo nhân vật, không theo vùng.** Quái, bãi, cổng và trùm là của chung, nên cần một **công tắc mức vùng** truyền qua `Boot` trong `server/world/region.ts`. Làm việc này trước tiên.
- **Không sửa `src/game`.** Sân hồ và bản Unreal bị khóa bằng bài thử luật. Chép ý tưởng và con số sang `src/world`.
- **Không có thanh mana hay thanh kinh nghiệm thứ hai.** Cảm ứng có bốn nút. Mọi nội dung chơi một mình được.
- **Không chạy** `world-drain`, `world-load`, `world-limits`, `verify:world:recovery`.
- **`budgets.mjs` chỉ đo sân hồ.** Thế giới mở chưa có giới hạn lệnh vẽ nào. Phải thêm vào `world-profile.mjs` trước khi thêm hiệu ứng.
- Không cài thư viện, không tải tài sản, không commit, không mở PR khi chưa được bảo.

Bài học nào đụng ràng buộc thì ghi vào danh sách **chủ dự án quyết**, kèm phương án mặc định không phá luật.

## 6. Hàng đợi việc

Thứ tự này là đề xuất. Được đổi nếu có số đo.

| Mã | Việc | Mảng | Cỡ | Cần trước |
| --- | --- | --- | --- | --- |
| T00 | Công tắc mức vùng. Giới hạn lệnh vẽ cho thế giới mở | nền | S | |
| T01 | Trả màu đúng cho đòn của mình. Thanh máu cho cả hai trùm. Chữ và tiếng khi đánh vào khiên. Màu nhạt dần dưới 30% máu | VFX, UI, Va chạm | S | |
| T02 | Quái biết đau: giật mình, choáng, lùi, ngã, tan thành mực và tro | Va chạm, Animation | M | T00 |
| T03 | Đòn chạm tay: cung và tiếng theo nhịp tay, camera nhích ở nhát nặng, lướt bấm sớm vẫn ra | Va chạm, Animation, SFX | M | |
| T04 | Nghe và thấy đòn ngoài màn. Tiếng mình trước, tiếng người khác sau | SFX, UI | M | |
| T05 | Mực trở lại thế giới mở. Ba mức hiệu ứng đồng đội. Sương theo mùa | VFX | M | T00 |
| T06 | Hiện mọi cửa sổ phản đòn. Vòng nạp và tiêu cho Võ phu và Kiếm tu | Tài nguyên, Lớp | M | T03 |
| T07 | Bảng không che máu. Dòng đồng đội cố định. Cỡ chữ lớn | UI Hub | M | |
| T08 | Một thẻ so sánh cho mọi lần đổi đồ | So sánh, Đồ | M | |
| T09 | Thạch Vệ: máu theo số người, báo đúng độ rộng, hai pha, lời khi ngã | Trùm | L | T00, T02 |
| T10 | Cổng gọi cả vùng, thua vẫn có phần, để lại dấu vết | Sự kiện | M | T00 |
| T11 | Trưởng bãi, ổ phục kích, bia phước | Tuyến | M | T00, T02 |
| T12 | Nhạc và khoảng lặng | SFX | M | T04 |
| T13 | Trận sư | Lớp, Tài nguyên | L | T06 |

## 7. Ba chế độ làm việc

**KẾ HOẠCH.** Kiểm lại hiện trạng 12 mảng trên HEAD, đánh dấu điều đã có người làm. Viết `docs/mmorpg/tarae-plan.md`: chuyến chơi 20 phút kể theo phút, bảng trước và sau (tách số đo, số tính, mục tiêu), hàng đợi đã sửa, ba PR đầu đủ chi tiết để làm ngay, danh sách chủ dự án quyết. Không sửa mã.

**MẢNG.** Chỉ một mảng. Chụp hoặc đo hiện trạng trước. Viết hồ sơ đòn hoặc hồ sơ bảng. Đưa hai phương án, chọn một, nói vì sao. Kết thúc bằng một PR nhỏ nhất chứng minh được ý chính.

**PR.** Một mã trong hàng đợi. Viết bài thử cho luật trước. Sửa đúng phạm vi. Chạy `pnpm typecheck`, `pnpm test` và các bài của mảng. Chụp trước và sau bằng `scripts/verify/world-scenes.mjs`, so bảng bằng `world-compare.mjs`. Trả lời mười giây kiểm ảnh ở mục 2.

| Cần kiểm | Dùng |
| --- | --- |
| XP, tro, hai tuyến, thời gian cổng, có hạt giống | `pnpm verify:world:balance` |
| Lớp với lớp | `tests/world/fist.test.ts` |
| Trùm phụ bản | `pnpm verify:world:dungeons`, `world-fights.mjs` |
| Bảng ở 20 cỡ màn | `pnpm build:world && pnpm build:world:web`, rồi `pnpm verify:world:pages` |
| Độ trễ | `pnpm verify:world:response`, hiện chỉ đo hình nhân |
| Máy yếu | `pnpm verify:world:weak` |

## 8. Tự kiểm trước khi giao

- Mỗi thay đổi có lần về được một mảng, một phép thử và một lý do người chơi cảm nhận được không?
- Có con số nào là giả định mà viết như đã đo không?
- Bốn người, trễ 100 ms, điện thoại, tắt tiếng, ảnh xám: trường hợp nào chưa thử?
- Tắt công tắc có trở về đúng như cũ không?
- Có điều gì làm trò chơi giống TARAE hơn thay vì giống Hồn Kiếm hơn không? Nếu có, bỏ.

Kết thúc bằng: đã làm gì, đo được gì, chưa kiểm gì, và một kịch bản thử 5 phút cho chủ dự án.
