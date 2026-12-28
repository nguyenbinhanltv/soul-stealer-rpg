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

1. Đọc `docs/mmorpg/tarae-handoff.md` và prompt này, sau đó `docs/ARCHITECTURE.md`, `docs/mmorpg/classes.md`, `docs/mmorpg/handoff.md`. Kiểm tra nhánh, mốc `origin/main` đã ghép và việc đang chạy ở các worktree khác. Không làm trên `main`.
2. Đọc phần của mảng đang làm trong `docs/mmorpg/area-surveys.md` và `docs/mmorpg/tarae-evidence.md`. Hai tệp này đọc code ở `ac2364c`. **Mở lại từng đường dẫn trước khi tin.** Tên hàm đáng tin hơn số dòng.
3. Mục Refutation sửa các nhận định cũ ở cùng mốc. Khi khác nhau, mã trên HEAD và kết quả tái lập được ưu tiên. Đọc [kế hoạch sau PR 234](tarae-plan.md) để biết số nào đến từ nguồn, số nào là mục tiêu nội bộ. Mở lại nguồn trước khi lấy một con số mới.
4. Số nào chưa đo thì ghi là giả định. Không viết "đã chạy" nếu chưa chạy.

## 2. Bản sắc gốc, đã khóa

*Một câu:* chuyện kiếm viết bằng mực và ánh hồn, trong khu vườn đá ngập nước về đêm, nhìn từ một camera cao cố định.

| Luật | Giá trị |
| --- | --- |
| Hai màu có nghĩa | Lam là người chơi và hồn `#5ff0ff`, vệt chém `#e8fbff`. Đỏ son `#ff3a1f` là nguy hiểm. `setWarning` có thể đổi riêng màu nguy thành `#ffe11f`. Đọc `HOSTILE_COLOR` lúc dùng, không đổi vai |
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

**Năm chỗ lệch trên `74ad9a4` cần theo dõi.** Thiếu các nét mực chiến đấu của sân hồ, sương dùng hai màu cố định, thân quái biến mất khi hết máu, `crestHue` ở `merits.ts` khác `FAMILY_COLORS` và trùm thiếu tên viết bằng bút cùng cảnh vào trận. Kiểm mười giây cho từng ảnh. Ghi riêng lỗi có sẵn, việc phụ trách và lỗi mới phải sửa trước khi giao.

## 3. Mười hai mảng

**Mốc hiện trạng `74ad9a4`, cập nhật lớp và giao đấu tới `fc4ebff`, trang đổi lớp và cấu hình tới `71258cc`.** Xem [bàn giao](tarae-handoff.md) để biết phần đã làm sau đó. **Đích** là điều người chơi nói được. **Chuẩn** là phép thử đề xuất của dự án, số chưa đo là giả định trừ khi có căn cứ ghi trong [kế hoạch](tarae-plan.md). **Học** là quan sát từ video, chưa phải luật của Hồn Kiếm.

### 3.1 · UI Hub

*Đích: "Đang mở bảng tôi vẫn biết mình sắp chết, và tôi luôn biết đi đâu tiếp."* Gồm HUD khi đánh, các bảng, và Bến Đèn như một nơi chốn.

- **Thiếu:** HUD bị ẩn khi mở bảng dù trận còn chạy. Âm và rung vẫn có thể báo nguy. Có thanh gần đồng đội nhưng thiếu danh sách cố định khi họ ra ngoài màn. Trận hai trùm chỉ đọc `foes[0]` trong `World.tsx`. Thiếu phóng chữ.
- **Chuẩn:** trong ảnh tĩnh của trận ba người, gọi đúng tên đồng đội yếu nhất trong 1 giây. Tương phản chữ từ 4,5:1 trên nền tuyết. Ảnh xám vẫn phân biệt được bạn và địch, sẵn sàng và đang hồi. Số cửa vào ở phút 1, 10 và 60 tăng dần, cửa nào mở cũng có lý do.
- **Học:** hộp bao HUD nghỉ chiếm 8,7% ở mẫu 720p. Thấy viền nguy tại 29,4% máu và mất tại 30,1%. Chọn 30% cho Hồn Kiếm, không thêm viền đỏ. Tránh đặt lời nhắc dài khi đang bị đánh (2:48,9).
- **Đừng:** thêm nút cảm ứng thứ năm, hàng tiền tệ, bảng nhiệm vụ nhiều dòng. Bảng mới đứng yên trên màn phải khai trong `SOLID` của `src/ui/panels.ts`.

### 3.2 · VFX

*Đích: "Nhìn vệt sáng là biết nhát nào, của ai, trúng tới đâu."*

- **Thiếu:** đã có cung, vệt bay, dấu, hồn cùng `WorldFists` và `WorldSeals`. `WorldView.receive` hắt `HOSTILE_COLOR` cho cả đòn mình đánh trúng. Đối thủ giao đấu còn dùng màu của mình. Đèn ma khóa đích tức thời, cần chỉ hướng và đích, tránh vẽ đạn bay giả.
- **Chuẩn:** thử sai lệch mép ≤10% bán kính và đỉnh sáng trong một phần tư đầu đời hiệu ứng. So mặt nạ cảnh báo cùng tick ở ba mức hiệu ứng đồng đội. Xét cả tần số, diện tích, độ chói, màu đỏ bão hòa và thời lượng theo XAG 118.
- **Học:** vệt chém to nhất ngay khung đầu, mất sau 3–5 khung (9:36,5). Điểm rất sáng chỉ chiếm 0,7–1,8% màn hình nên hiệu ứng mới nổi. Thứ che màn nhiều nhất lại là hiệu ứng của chính người chơi (12:04).
- **Dùng lại:** `brush.glb`, `vfx/{strokes,inks,stamps,scars,clear}.ts`. Nhường cảnh báo theo `Clear`.

### 3.3 · SFX và nhạc

*Đích: "Nhắm mắt tôi vẫn biết có đòn sau lưng, và nhát nào vừa nặng."*

- **Thiếu:** chưa báo âm theo `Pose.warn`. `WorldApp` đang gọi `setVolumes(0, …)` hai nơi và chưa gọi `sound.update`. Thắng và hết giờ cổng thiếu tiếng phân biệt. Chưa đo độ to cảm nhận của tiếng đỡ.
- **Chuẩn:** đòn nặng hoặc ngoài màn có tiếng trong 50 ms kể từ khung mang `Pose.warn`. Hai mươi người quanh cổng thì tối đa 24 tiếng cùng lúc, không tiếng báo nguy nào của mình bị bỏ. Có âm lượng riêng cho người khác. Mọi tin sống còn đều có cả hình và tiếng.
- **Học:** khoảng lặng mới tạo tương phản, sau trùm đầu nhạc tắt 16–27 giây (8:08). Nhạc trùm vào ở ngưỡng cửa sau một nhịp gần như im (6:38,8). Tiếng của TARAE nằm chính giữa hai tai nên không chỉ được hướng. Mình phải chỉ được.
- **Đừng:** tải tệp âm thanh mới. Dùng lại tiếng tạo bằng mã, lên dây theo D. Ngân hàng hiện có 44 công thức dài tổng cộng 59,93 giây, bài thử giới hạn 60 giây.

### 3.4 · Animation

*Đích: "Nhìn dáng lấy đà là đoán được đòn."*

- **Thiếu:** `husk`, `wisp`, `brute` có `hurt` và `stagger` chưa phát. Thân đã chết bị loại trước khi ngã. Thạch Vệ dùng 4/18 động tác. Nhát ba đã có `thrust` và `whirl` khi bật `classes`, cần kiểm dáng dự đoán và nhánh tắt. Lướt bấm sớm bị mất.
- **Chuẩn:** tô đen dáng giữa lúc lấy đà, đoán đúng đòn 8 trên 10. Mọi cú trúng có đáp lại trong 2 khung. Bấm lướt sớm 100 ms vẫn ra ở khung đầu tiên được phép. Một bảng hủy đòn duy nhất và có bài thử đọc nó.
- **Học:** lấy đà theo bậc 8, 16, 22 khung, giữ dáng 10–12 khung thay cho dừng hình (37:43,5).
- **Lưu ý:** tên động tác phải khớp `protocol.ts`, `wire.ts` và clip hoặc có đường dự phòng. Với bảng mã theo thứ tự, chỉ nối cuối và thử khứ hồi cả mã cũ.

### 3.5 · Lớp

*Đích: mỗi lớp nói được bằng một câu mà lớp khác không nói được.*

- **Hiện trạng:** sau PR 234–237, `opened` gồm Kiếm tu, Võ phu, Trận sư. Đã có hoạt ảnh, lời, màn chọn có đánh thử, đổi lớp ở bia đá và giao đấu khác lớp trong mã. `deploy/k3s/app.yaml` có `realm,classes`, chưa có `pvp`. Kiểm đúng bộ cờ đó, cả khi tắt `classes` và khi thử đầy đủ trên máy phát triển.
- **Chuẩn:** mỗi lớp có ba dòng: giỏi nhất, kém nhất, không làm được. Chơi 5 phút, 4 trên 5 người tả đúng lớp mình. Mọi lớp qua được mọi nội dung một mình. XP mỗi giờ lệch không quá 10%.
- **Học:** các lớp dùng chung khung nút nhưng có cách nạp và dùng riêng. Trận sư đã có Nét phù và Bày Trận. `Zone.inscribe` đặt dưới mục tiêu, đón trước kẻ đang đến hoặc vẽ trước mặt khi chưa có đích. Không mặc định rằng Nét phù xuyên vòng làm đổi kết quả.
- **Kiểm bằng:** `tests/world/fist.test.ts` và `tests/world/seal.test.ts` so thời gian đánh, `tests/world/bouts.test.ts` so giao đấu bằng bot. Cần đo XP/giờ riêng. `verify:world:builds` không so lớp.

### 3.6 · Tài nguyên

*Đích: "Đánh hay thì chiêu lớn về nhanh."*

- **Thiếu:** cửa sổ `turn` và `chase` dài 4 giây, chỉ một trường hợp `turn` của Võ phu có dấu. Chưa chỉ ra ô I lên bậc tại 12/36 hồn và ô II tại 24/48. Chiêu hai của Kiếm tu và Võ phu khi không có đích thiếu phản hồi. Trận sư vẫn đặt được vòng.
- **Chuẩn:** mỗi lớp có cách nạp và cách dùng. Đứng yên 10 giây không nhận phần thưởng chủ động. Hồi chiêu bình thường vẫn chạy. Hiện trạng thái cần để ra quyết định và chỉ gợi ý một hành động mỗi lúc.
- **Đề xuất:** thử đấm trúng rút hồi Song Kình có trần mỗi vòng, đo lại trước khi chốt. Kiếm tu dùng chính hai ô kiếm cho ở nhà, đang bay, đang về. Trận sư dùng vòng trận dưới đất.
- **Đừng:** thêm thanh mana. Thanh tự đầy theo giờ bị bỏ quên tới 188 giây (16:36 → 19:45). Đừng đặt đồng hồ chạy cả trong lúc mở bảng.

### 3.7 · Va chạm

*Đích: "Tôi chém và nó biết đau."*

- **Thiếu:** chưa có khựng, lùi và tách thân dù đâm đã ngắt Đèn ma. Cung chém chờ gói, cần đo ở RTT 100 ms. Đỡ không che hai đòn cùng tick. `WorldView.drawFx` hiện ĐỠ cho né hoàn hảo. Băng vỡ cũng gửi `parry` thiếu `amount`. Đánh khiên chưa có chữ và tiếng.
- **Chuẩn:** nhát nhẹ làm giật mình, nhát nặng làm choáng. Giới hạn choáng đếm trên **con quái** và dùng chung, nên 1, 4 hay 20 người đánh thì tỉ lệ bị khóa như nhau. Cung và tiếng vung xuất hiện trong một khung kể từ nhịp tay ở mọi độ trễ. Sát thương vẫn chờ máy chủ.
- **Học:** không cần dừng hình. Dáng quái và tia lửa trên từng thân đã đủ (47:28,6).
- **Số khởi điểm từ sân hồ:** đứng vững 1 giây sau khi giật mình, 1,3 giây sau khi choáng. Trùm và cổng không bị đẩy. Khựng hình chỉ ở máy người chơi, không bao giờ chạm đồng hồ chung.

### 3.8 · Sự kiện

*Đích: "Có chuyện ở Quỷ Môn, chạy tới còn kịp."*

- **Thiếu:** ngoài 25 m vẫn có chỉ dẫn qua mục tiêu và bản đồ, thiếu thông báo gọi đúng lúc cho cả vùng. Thua cổng không được gì. Thiếu dấu sau kết quả, ba lớp còn giống nhau.
- **Chuẩn:** báo trước đủ thời gian chạy thực từ các bãi và Bến. 26 giây là cận dưới làm tròn khi chạy thẳng từ bãi xa nhất tới mép 22 m, cổng hiện gọi 15 giây. Thử phần thua cho người đủ đóng góp, tối đa một phần ba thắng đủ. Dấu kết quả hiện trong 10 giây, kéo dài ít nhất 60 giây. Không làm mất phần của người khác.
- **Học:** đồng hồ chỉ giảm thưởng, không xóa thưởng (6:03, 16:58, 30:05, 44:04). Thanh tiến độ chính là món thưởng kế. Vạch đầy là lúc con lớn rơi xuống (2:25).
- **Đừng:** dựa vào tự đi khi chạm dòng mục tiêu, vì nó cần cờ `routes`.

### 3.9 · Tuyến

*Đích: "Hai vòng liên tiếp không giống nhau."*

- **Hiện trạng:** thời gian thẳng giữa các bãi mẫu từ 5,2 đến 11,6 giây. Giữ nguyên vị trí và số bãi khi thử.
- **Thiếu:** 8/9 bãi cùng thành phần. Cần đo lại thời gian trống. Không trưởng bãi, quái hiếm hay việc nhỏ dọc đường. `projection.missedGate` cho chênh XP tới 26,29% ở nhóm bốn, cần chạy thử bỏ cổng thật.
- **Chuẩn:** quãng nghỉ 5–15 giây, không quá 45. Đi một mình, tỉ lệ cả tuyến trống không quá 10%. Mỗi 30 giây có một điều mới. Hai tuyến lệch không quá 10% XP và 15% tro, cả khi lỡ cổng.
- **Đề xuất:** một trưởng bãi, một ổ phục kích, một bia phước 45–60 giây đổi thói quen, mỗi thứ một chỗ trên mỗi tuyến. Trưởng bãi dùng ba tính chất của sân hồ. `aegis` che đồng bọn nên cần có đồng bọn đi cùng.
- **Đừng:** đặt trúc làm vật chắn đạn. Cây không có thân va chạm và Đèn ma không cần tầm nhìn.

### 3.10 · Trùm

*Đích: "Tôi biết vì sao mình ngã, và lần sau tôi làm khác."*

- **Thiếu:** Thạch Vệ 4.600 HP cố định, một đòn quét rộng 5 m báo trong 40 tick như cú cào. Đo lại thời gian khi đông người. Năm hộ pháp đã có cơ chế riêng, còn dùng ít mẫu đòn.
- **Chuẩn:** hạ trong 60–180 giây với 1, 4, 8 và 20 người. Đòn càng rộng báo càng dài. Với vùng quạt: từ 0,5 + max(0, bán kính − 2) / 6,4 giây. Mỗi đòn cơ bản hiện ít nhất hai lần trước khi sang pha. Pha mới thêm nhiều nhất hai điều. Trong 2 giây sau khi ngã, hiện tên đòn và một cách tránh.
- **Học:** cửa sổ phạt cố định 3,3 rồi 5,3 rồi 10,3 giây, chiếm 8–17% trận mà cho 27–38% sát thương (9:52). Ba cú đau nhất đến từ nhịp thứ hai không báo, sau khi tưởng đã xong (18:31,7, 19:01,5, 45:21,3).
- **Đừng:** miễn nhiễm mà không có việc để làm, nhịp thứ hai không có dấu riêng, dùng chung một dấu cho hai nhịp khác nhau. `windup()` còn được hộ pháp phụ bản dùng, sửa là đổi nhịp của họ.

### 3.11 · Đồ

*Đích: "Món này đổi cách tôi đánh, và người khác nhìn thấy nó."*

- **Thiếu:** đã có găng và khảm, chưa có dấu riêng cho từng món. Lời ghép bộ ở lò rèn có chỗ ghi số cộng thẳng thay cho tỉ lệ.
- **Chuẩn:** mỗi 10 phút săn có nhiều nhất một quyết định về đồ, và quyết định đó đổi một chỉ số hoặc một thói quen. So với +0, bộ +9 giảm thời gian hạ mục tiêu không quá 12% khi săn, 10% với trùm, 0% trong giao đấu. Hình đã mở thì giữ mãi và tách khỏi chỉ số.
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
- **`WORLD_FEATURES` gắn theo nhân vật.** Quái, bãi, cổng và trùm là của chung. T00 truyền `WORLD_AREA_PREVIEW` theo vùng qua `Boot` trong `server/world/region.ts`, mặc định tắt. Mọi việc sau T00 phải thử cả hai nhánh. Giữ cấu hình từ `main`, không thay cờ trên bản công khai.
- **Không sửa `src/game`.** Sân hồ và bản Unreal bị khóa bằng bài thử luật. Chép ý tưởng và con số sang `src/world`.
- **Không có thanh mana hay thanh kinh nghiệm thứ hai.** Cảm ứng có bốn nút. Mọi nội dung chơi một mình được.
- **Không chạy** `world-drain`, `world-load`, `world-limits`, `verify:world:recovery`.
- **`budgets.mjs` chỉ đo sân hồ.** T00 đặt trần lệnh vẽ riêng trong `world-profile.mjs`. Chạy cả `medium` và `low` trước và sau thay đổi.
- Không cài thư viện, không tải tài sản, không commit, không mở PR khi chưa được bảo.

Bài học nào đụng ràng buộc thì ghi vào danh sách **chủ dự án quyết**, kèm phương án mặc định không phá luật.

## 6. Hàng đợi việc

Thứ tự này là đề xuất. Được đổi nếu có số đo.

| Mã | Việc | Mảng | Cỡ | Cần trước |
| --- | --- | --- | --- | --- |
| T00 | Công tắc mức vùng. Giới hạn lệnh vẽ cho thế giới mở | nền | S | |
| T01 | Ánh đòn trúng, chữ né hoàn hảo, hai thanh máu song vệ, chữ và tiếng khiên, nhạt màu dưới 30% máu | VFX, UI, SFX, Va chạm | S | T00 |
| T02 | Quái biết đau: giật mình, choáng, lùi, ngã, tan thành mực và tro | Va chạm, Animation | M | T01 |
| T03 | Đòn chạm tay: cung và tiếng theo nhịp tay, camera nhích ở nhát nặng, lướt bấm sớm vẫn ra | Va chạm, Animation, SFX | M | T01, T02 |
| T04 | Nghe và thấy đòn ngoài màn. Tiếng mình trước, tiếng người khác sau | SFX, UI | M | T01 |
| T05 | Mực trở lại thế giới mở. Ba mức hiệu ứng đồng đội. Sương theo mùa | VFX | M | T02, T04 |
| T06 | Hiện mọi cửa sổ phản đòn. Vòng nạp và tiêu cho Võ phu và Kiếm tu | Tài nguyên, Lớp | M | T03, PR 235 |
| T07 | Bảng không che máu. Dòng đồng đội cố định. Cỡ chữ lớn | UI Hub | M | T01, T04 |
| T08 | Một thẻ so sánh cho mọi lần đổi đồ | So sánh, Đồ | M | T01 |
| T09 | Thạch Vệ: máu theo số người, báo đúng độ rộng, hai pha, lời khi ngã | Trùm | L | T02, T04, T05, T07 |
| T10 | Cổng gọi cả vùng, thua vẫn có phần, để lại dấu vết | Sự kiện | M | T04, T07 |
| T11 | Trưởng bãi, ổ phục kích, bia phước | Tuyến | M | T02, T08, T10 |
| T12 | Nhạc và khoảng lặng | SFX | M | T04, T09, T10 |
| T13 | Kiểm tương tác ba lớp sau PR 235 và 236, kể cả chiến bang | Lớp, Tài nguyên | M | T06, T08, T09, T11 |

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
