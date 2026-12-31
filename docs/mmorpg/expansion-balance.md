# Hồn Kiếm · Nhịp cày, cường hóa và kinh tế năm đầu

[Kế hoạch mở rộng](expansion-plan.md#journey) · [Võ cảnh và đường tu](realm-progression.md) · [Các PR và kiểm thử](expansion-delivery.md#tickets) · [Luật bản đang chơi](operations.md#công-phần-thưởng-và-trang-bị)

**Câu hỏi để cân bằng.** Chơi 20 phút có thể hoàn thành một việc không? Một người chơi đều 40 phút mỗi ngày còn lựa chọn nào sau ba tháng? Nếu bỏ chợ và PvP, kiếm sĩ có đạt trần sức mạnh được không? Mọi giá trị dưới đây, trừ cột ghi rõ nguồn hiện có, là thông số khởi điểm cần thử. Không có dữ liệu giữ chân người thật để suy ra doanh thu hoặc tỷ lệ quay lại.

<a id="pace"></a>
## 1. Điểm xuất phát và mốc tăng trưởng

### Dữ liệu gốc

- [build.ts](../../src/world/build.ts) có tám mốc XP tích lũy **0 · 40 · 180 · 480 · 1.200 · 2.880 · 6.000 · 12.000**. Ô II cần gốc, 180 XP và 36 tro. Bộ thứ hai ở 1.200 XP, bộ thứ ba ở 6.000 XP. Giữ ba mốc thông thạo 48, 240 và 960 của từng họ.
- Quái thường cho 1 XP khi đủ công. Năm quái trả 1 tro và có 25% cơ hội thêm 1. Quỷ Môn đủ công hoặc Thạch Vệ đủ công cho 60 XP và 12 tro, lượt cổng muộn cho 20 XP và 4 tro. Giữ số lẻ, bộ đếm bảo đảm ấn, vân và ngăn chờ cũ. Không chuyển hồn tạm thành tài sản vĩnh viễn.
- [Mô phỏng trước đây](playtest.md#hai-đường-săn) đo tuyến trúc và tuyến qua cổng. Khi đi một mình, trung vị lần lượt là 936 và 1.020 XP/giờ, 237 và 246 tro/giờ. Khi đi bốn người là 807 và 819 XP/giờ, 189 và 192 tro/giờ. Sau 60 chuyến 20 phút, một kiếm sĩ solo đã tích 18.752 hoặc 20.315 XP. Con số này đến từ mô phỏng có hạt giống cố định, không đo thời gian đọc truyện hoặc dò menu.

<a id="realms"></a>
### Bảng tu vi của mười võ cảnh

Đây là **bảng ngưỡng duy nhất** cho thiết kế mới. [Tên cảnh và ba ải](realm-progression.md#breakthrough) thay cho cách hiển thị cấp số và 60 tầng nối đuôi. Chỉ có một tổng tu vi `x = hero.xp`. Tên cảnh không đổi tốc độ. Lực và HP tăng theo cảnh nhờ [cờ `stature`](#might), mở trên bản công khai từ 31/12/2026. Trước đó tên cảnh không đổi con số nào. XP trong công thức cũ và tu vi trên màn hình có cùng giá trị.

| Võ cảnh | Sơ kỳ | Trung kỳ | Hậu kỳ | Ngày đủ tu vi vào sơ kỳ ở 40 phút/ngày | Đích luyện gợi ý |
| --- | ---: | ---: | ---: | ---: | --- |
| I · Nhập Môn | 0 | 40 | 180 | 1 | Biết đứng đâu, chọn gốc, mở ô II |
| II · Luyện Cốt | 480 | 1.200 | 2.880 | 1 | Thử vũ khí, bùa, bộ II rồi ô III |
| III · Thông Mạch | 6.000 | 8.000 | 10.000 | 10 | Bộ III và nhát ba. Tập mượn lực ở bãi trúc |
| IV · Nội Kình | 12.000 | 14.000 | 16.000 | 20 | Qua ải Mượn lực. Lưu một lần xử lý thế nện |
| V · Hóa Kình | 18.000 | 20.000 | 22.000 | 30 | Thử cùng bãi bằng hai cách. So bộ cũ và mới |
| VI · Ngự Khí | 24.000 | 27.000 | 30.000 | 40 | Phối nhịp thân pháp và kiếm. Ghi bài luyện riêng |
| VII · Minh Tâm | 33.000 | 38.000 | 43.000 | 55 | Qua ải Giữ nhịp. Đặt lời hẹn trở về bến |
| VIII · Thông Huyền | 48.000 | 56.000 | 64.000 | 80 | Đem sở trường sang địa hình khác. Ghi mẫu theo họ |
| IX · Tông Sư | 72.000 | 84.000 | 96.000 | 120 | Soạn bài cho bạn tập. Mở một cách giải thứ hai |
| X · Quy Chân | 108.000 | — | — | 180 | Qua ải Trả kiếm. Khép một đường tu và truyền lại bài |

I–III luyện thân, IV–VI luyện kình, VII–IX luyện tâm, X là cảnh cuối trong bản này. I bắt đầu ngay khi tạo nhân vật. IX hậu kỳ là mốc cuối trước X. Các đích luyện mô tả hướng chơi khi đủ nội dung. Chỉ **12.000, 33.000 và 108.000** cần thêm thao tác phá cảnh. Các đích như soạn bài hoặc lời hẹn chưa phát hành không được dùng làm điều kiện chặn.

- **Đang luyện.** Lấy mốc cao nhất không vượt `x` và chưa bị ải chặn. Với mốc đó là `a`, mốc kế là `b`, thanh hiện `(x − a) / (b − a)`. Đúng mốc tự vào tiểu cảnh mới. Khi viên mãn chờ phá, thanh đầy, ghi riêng `x − b` đang giữ. Sau khi qua ải tính lại từ toàn bộ `x`, dừng tại ải kế nếu còn thiếu. Thông thạo, thử thách và phần thưởng dùng sổ riêng theo [luật đối chiếu](realm-progression.md#save).
- **Đã Quy Chân.** Mỗi 3.000 tu vi sau 108.000 thêm một dấu ghi công. Số dấu bằng phần nguyên của `(x − 108.000) / 3.000`, phần dư là tiến độ đến dấu sau. Dấu mở trang lưu bộ, nét khắc, lời đề hoặc kỷ lục. Dấu không cộng lực hay HP, nên không có chỉ số vô hạn. Nếu đủ tu vi nhưng chưa qua ải cuối, ghi nhận tổng trước, chỉ hiện số dấu khi qua.
- **Phần thưởng phụ.** Giữ quyền ghim bài họ kiếm ở 12.600, lưu một phương án chiêu dự phòng ở 15.000, ghi thử thách cá nhân ở 25.500, lấy mẫu dấu theo họ đã qua bài ở 48.000. Sau đó có sáu mục tiêu tùy chọn tại 58.000, 68.000, 78.000, 88.000, 98.000 và 108.000. Cho chọn săn, nghề hoặc hướng dẫn, có bản đơn tương đương. Nếu một nhánh chưa mở, lưu quyền nhận. Phương án dự phòng không tạo bộ thứ tư hoặc thêm ô kích hoạt.
- **Đồ và công thức.** Điều kiện rèn đọc tổng tu vi, số dư và bài học của món. Cửa ải nhân vật chỉ xác lập cảnh giới, mở trang ghi dấu và đường tu gắn với cảnh. Không bắt phá cảnh để nhận Thi lễ, chọn bộ hoặc tiêu quyền rèn đã tích. Xem [bảng giá](#forge).
- **Hai nhân vật cùng 20.315 XP.** Kiếm sĩ đã có trước chuyển đổi vào **Hóa Kình · Trung kỳ**, thanh 315/2.000, còn 1.685 tới hậu kỳ. Kiếm sĩ mới chưa qua ải đầu vẫn là **Thông Mạch · Viên mãn**, đã giữ 8.315. Làm xong ải sẽ tới cùng kết quả ngay. Cả hai đạt tổng quyền 191 tinh thạch khi hệ rèn mở. Không phát lại số đã lĩnh và không tặng chứng nhận thực chiến cho nhân vật cũ.

### Bảng dự báo cho từng nhịp chơi

Giả định 900 XP và 210 tro mỗi giờ săn. Một chuyến 20 phút trung bình 300 XP, 70 tro. Bảng ghi **tu vi tích lũy và cảnh có thể đạt nếu qua ải ngay**. Số La Mã và chữ viết ngắn chỉ dùng để đọc bảng. Ngày là số ngày đã chơi đủ số phút, không dùng làm điều kiện mở. Chưa trừ thời gian đọc truyện, chờ, rèn, luyện bài, chết hay nghỉ ngày.

| Ngày có chơi | 10 phút/ngày | 20 phút/ngày | 40 phút/ngày | 60 phút/ngày |
| ---: | --- | --- | --- | --- |
| 1 | 150 · I trung | 300 · I hậu | 600 · II sơ | 900 · II sơ |
| 7 | 1.050 · II sơ | 2.100 · II trung | 4.200 · II hậu | 6.300 · III sơ |
| 30 | 4.500 · II hậu | 9.000 · III trung | 18.000 · V sơ | 27.000 · VI trung |
| 60 | 9.000 · III trung | 18.000 · V sơ | 36.000 · VII sơ | 54.000 · VIII sơ |
| 90 | 13.500 · IV sơ | 27.000 · VI trung | 54.000 · VIII sơ | 81.000 · IX sơ |
| 180 | 27.000 · VI trung | 54.000 · VIII sơ | 108.000 · X | 162.000 · X + 18 dấu |
| 365 | 54.750 · VIII sơ | 109.500 · X | 219.000 · X + 37 dấu | 328.500 · X + 73 dấu |

Ở nhịp 40 phút/ngày, lấy ngưỡng chia cho XP mỗi ngày rồi làm tròn lên. Đây là ngày **đủ tu vi**, chưa cộng thời gian chờ người chơi chọn vượt ải.

| Tốc độ | IV · 12.000 | V · 18.000 | VII · 33.000 | VIII · 48.000 | IX · 72.000 | X · 108.000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 675 XP/giờ, giảm 25% | 27 | 40 | 74 | 107 | 160 | 240 |
| 900 XP/giờ | 20 | 30 | 55 | 80 | 120 | 180 |
| 1.170 XP/giờ, tăng 30% | 16 | 24 | 43 | 62 | 93 | 139 |

Nếu 40 phút có 10 phút làm nghề và đọc truyện, còn 30 phút săn ở 900 XP/giờ thì thu 450 XP/ngày, bằng hàng đầu bảng. Với 5 ngày chơi/tuần, 180 ngày có chơi tương đương 36 tuần. Người nghỉ lâu nối đúng việc còn dở. Không tăng giá ô II chỉ vì bot đi nhanh. Kiểm tra mốc gốc trong 5 phút và ô II khoảng 15–20 phút với người mới.

**Chống khoảng trống cuối đường.** Từ 72.000 tới 84.000 cần 20 ngày chơi 40 phút hoặc 80 ngày chơi 10 phút. Mỗi chặng dài vẫn chia được thành bài 5–10 phút, việc 300 tu vi và thử bộ khoảng 3.000 tu vi. Đây là nhắc tiến độ của cùng một tổng. Không nhân thưởng, không thêm thanh hay chuỗi ngày. Theo dõi tỷ lệ chuyến có một việc xong và tỷ lệ đổi cách đánh. Nếu giảm kéo dài, bổ sung bài và tuyến thay thế trước khi kéo dài ngưỡng.

### Một ngày chơi thực tế ảnh hưởng tới lúc đủ tu vi ra sao?

Giữ cùng 40 phút có mặt trong game. Với tự săn, tính từ ngày đã đủ điều kiện mở và giả sử luôn có bãi, đạt tối đa 9 XP/phút, chưa dùng hạn mức trong 24 giờ trượt. Số ngày ở hai hàng có tự săn chỉ là phép chia từ 0 để so tốc độ. Khi đã có tiến độ, dùng phần còn thiếu chia thu nhập mỗi buổi rồi làm tròn lên.

| Phân bổ 40 phút | Tu vi mỗi buổi | Đủ 12.000 | Đủ 33.000 | Đủ 108.000 |
| --- | ---: | ---: | ---: | ---: |
| 40 phút săn tay | 600 | 20 | 55 | 180 |
| 30 phút săn tay, 10 phút làm nghề | 450 | 27 | 74 | 240 |
| 20 phút săn tay, 20 phút tự săn | 480 | 25 | 69 | 225 |
| 40 phút tự săn | 360 | 34 | 92 | 300 |

Tự săn trọn buổi vẫn cần có lúc người chơi tự qua bài và chủ động xác nhận tại bia. Đủ tu vi ở hàng cuối không tự thành Quy Chân. Để tránh người bận phải chọn giữa nghề và võ học mỗi tối, thiết kế đơn thợ đi qua bãi đã ghim. Trả XP từ công quái, công nghề từ việc làm thực, không trả XP chiến đấu lần hai.

<a id="might"></a>
### Võ cảnh cộng lực và HP, gộp vào Lực chiến

Cờ `stature` bật phần này, mặc định tắt trong mã và đang bật trên bản công khai từ 31/12/2026. Khi tắt, mọi con số giữ như trước.

| Võ cảnh | I | II | III | IV | V | VI | VII | VIII | IX | X |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lực | 0 | +1% | +2% | +3% | +4% | +5% | +6% | +7% | +8% | +9% |
| HP tối đa | 0 | +1,5% | +3% | +4,5% | +6% | +7,5% | +9% | +10,5% | +12% | +13,5% |

- **Theo cảnh đã vào, không theo tu vi.** Người có 40.000 tu vi nhưng chưa qua Mượn lực vẫn ở Thông Mạch và nhận +2% lực. Ba lớp nhận như nhau. Bảng nằm một chỗ, `weights` trong [progression.ts](../../src/world/progression.ts), máy chủ và giao diện cùng đọc.
- **Lực chiến** = 1.000 × (HP tối đa ÷ HP gốc của lớp) × (lực ÷ 100), làm tròn. Nhân vật mới là 1.000 ở cả ba lớp. Hàm `strength` trong [build.ts](../../src/world/build.ts) tính số này cùng từng phần của nó, từ đúng lực và HP mà máy chủ dùng cho mỗi đòn. Tốc và Tư thế không nằm trong công thức, nên Vũ kiếm +0 không làm Lực chiến tăng.
- **Trần 2.000 cho mọi nguồn cộng lại.** Đồ, rèn, kỹ năng, nét khắc và võ cảnh hiện có đạt cao nhất **1.786**: Trận sư ở Quy Chân, Nhật kiếm +9, Bùa lửa +9. Kiếm tu đạt 1.779, Võ phu 1.769. Thêm đủ tám [hồn thủ lĩnh](#relics) thì cao nhất là **1.929**, còn 71 cho nguồn về sau. Khi chưa bật `lords` chỉ có năm hồn và cao nhất là 1.877. Áo và ngọc không cho số nào. Nếu một nguồn mới vượt trần, HP và lực cùng bị thu lại cho vừa 2.000. [Bài kiểm](../../tests/world/stature.test.ts) đi qua mọi tổ hợp đồ và cảnh.
- **Đòn đánh là số nguyên.** Đòn khi chưa có phần của võ cảnh làm tròn như trước. Phần võ cảnh cộng thêm thường dưới 1 sát thương, nên số lẻ được giữ sang đòn sau của cùng người. Thiếu bước này, +1% đến +4% mất hẳn khi làm tròn. Nhờ vậy không đòn nào yếu hơn lúc tắt cờ, và một chuỗi đòn không yếu đi khi lên cảnh hoặc rèn thêm. [Bài kiểm](../../tests/world/stature.test.ts) thử mọi cảnh và mọi mức rèn vũ khí.
- **Không đổi.** Chiêu ở nút thứ hai vốn không dùng lực, nên cũng không mạnh lên theo cảnh. Luật tỉ thí vẫn dùng chỉ số chuẩn.

**Đo bằng bot ngày 29/12/2026**, `pnpm verify:world:balance`, 60 chuyến 20 phút, tu vi mỗi giờ:

| Số người | Tuyến | Tắt | Bật | Chênh hai tuyến, tắt → bật |
| ---: | --- | ---: | ---: | --- |
| 1 | Rừng trúc | 936 | 936 | 9,0% → 9,0% |
| 1 | Qua cổng | 1.020 | 1.020 | |
| 2 | Rừng trúc | 867 | 867 | 6,2% → 4,7% |
| 2 | Qua cổng | 927 | 916,5 | |
| 4 | Rừng trúc | 676,5 | 690 | 1,5% → 0,4% |
| 4 | Qua cổng | 774 | 777 | |

Chênh hai tuyến so các cặp xuất phát cùng cấp, nên không bằng phép chia hai số bên cạnh. Người mới đi một mình tới Luyện Cốt ở phút 28 hoặc 29 tùy tuyến, cả khi tắt lẫn khi bật. Họ tới Thông Mạch sau 382 phút theo rừng trúc, 357 phút (tắt) và 359 phút (bật) theo cổng. Với nhân vật đã Quy Chân, chạy thêm 20 chuyến từ 108.000 tu vi: đi một mình vẫn 936 và 1.020. Nhóm bốn từ 706,5 và 778,5 thành 724,5 và 759, hạ cổng trung vị trong 109,7 giây thay vì 122,2. Không ai gục trong các chuyến đó.

**Người gác phụ bản đáp lại bằng HP.** Khi chưa chỉnh, nhóm đủ đồ ở Quy Chân qua Lò Than nhanh tới mức một ải trả 1.145 đến 1.200 tu vi mỗi giờ, quá mức 1.122 cho phép. Vì vậy người gác nhận thêm HP bằng 0,8 lần phần lực trung bình mà võ cảnh cho cả nhóm, tính một lần khi cả nhóm bước vào. Nhóm toàn người ở Quy Chân gặp người gác dày hơn 7,2%. Lấy 0,8 vì chiêu ở nút thứ hai không mạnh lên theo cảnh. Con số này nằm trong `answered`, chỉ có tác dụng khi bật cờ. Thời gian qua ải trở lại gần như lúc tắt, ải cao nhất trả 1.116.

**Nét Lưỡi rộng khi bật cờ.** Cùng một mức rèn, lợi thế của nét này nhỏ dần khi cảnh cao lên. `pnpm verify:world:builds` vì thế đo mỗi mức rèn ở cảnh đạt được mức đó cho cả hai món: +3 tại 6.000 tu vi, là lúc mở Đột phá II, +6 tại 15.600 và +9 tại Quy Chân. Trên 404 hạt giống, bãi thường nhanh hơn 0,5% ±0,2 với Phản Kiếm và 0,6% ±0,2 với Lướt Kiếm. Các số này đo với luật cũ của nét, [luật từ ngày 30/12](#luoi-rong) mạnh hơn ở bãi đông. Người đã Quy Chân mà đồ mới +3 hoặc +6 không có lợi đo được (chậm hơn 0,1–0,5%, biên ±0,6). Lệnh này mặc định bật `stature`, thêm `--without=stature` để đo như bản trước. Điều kiện đặt ra khi đó là cả hai lần chạy đều đạt trước khi mở `stature` cùng `gear`. Hai cờ đã mở từ 31/12/2026, số của lần chạy không có `stature` ghi ở [luật Lưỡi rộng](#luoi-rong).

<a id="relics"></a>
### Áo, ngọc, dị bảo và hồn thủ lĩnh

Cờ `relics` bật phần này, mặc định tắt trong mã và đang bật trên bản công khai từ 31/12/2026. Khi tắt, mọi con số và mọi trang giữ như trước. Mã ở [relics.ts](../../src/world/relics.ts).

- **Áo và ngọc đổi luật đánh, không cho số.** Không có chỉ số ngẫu nhiên. Mỗi món một câu, câu đó nói hết điều món ấy làm.
- **Bốn món tự chọn.** Mỗi việc sau cho một lượt chọn miễn phí: tự tay hạ 200 quái ở rừng trúc, giữ được cổng, qua Lò Than Chìm, qua Điện Vọng Chuông. Bốn việc cho đủ bốn món, đi một mình làm được hết. Biên nhận của việc ấy báo có lượt chọn, và Kiếm phổ nhắc cho tới khi chọn xong.
- **Mỗi thủ lĩnh phụ bản để lại một dị bảo và một hồn ở lần thắng đầu.** Ai đã thắng trước khi mở cờ thì có sẵn. Dị bảo và hồn suy ra từ danh sách đã thắng, nên không thể có hai lần dù mở hai tab, mất kết nối hay đổi lớp.
- **Hồn thủ lĩnh** cho +1% HP tối đa, mãi mãi, khi người chơi bấm hấp thụ.
- **Khóa theo người.** Không bán, gửi, trao đổi hay tháo lấy phôi. Máy chủ từ chối và nói lý do.
- **Một thẻ so sánh ở mọi nơi nhận hoặc đổi đồ.** Thẻ nói luật nào mất đi, hai bộ khác nhau ở gốc kiếm, cặp kiếm, ô III, nhát ba, phi kiếm và sở trường nào, món nào bị tháo vĩnh viễn. Chỉ ghi “Không mất gì” khi không có gì trong số đó.

| Món | Có từ | Luật |
| --- | --- | --- |
| Áo Lá Trúc | Tự chọn | Quái ngoài bãi chỉ để ý tới bạn sau khi bạn ra tay. |
| Áo Mây Trôi | Tự chọn | Đỡ chuẩn xong là lướt lại được ngay. |
| Ngọc Giọt Sương | Tự chọn | Nhặt hồn là lướt lại được ngay. |
| Ngọc Lặng | Tự chọn | Tĩnh Thủy không tự tắt, nhưng chỉ dùng được cho một đòn. |
| Áo Giữ Than | Thợ giữ than | Nửa phút một lần, trúng đòn khi còn tư thế thì đòn bạn đang ra không bị ngắt. |
| Áo Bóng Lò | Bóng lò | Lướt được hai lần liền, lần thứ hai chỉ để né. |
| Áo Đưa Đò | Người đưa đò | Ngoài bãi, mỗi lúc nhiều nhất hai con quái ra đòn vào bạn. |
| Ngọc Song Đăng | Đôi hộ đăng | Trong một giây rưỡi sau khi đỡ chuẩn, trúng đòn khác cũng không mất máu. |
| Ngọc Vọng Chuông | Chủ chuông | Trong hai giây sau khi mất máu, đánh trúng kẻ gây ra là lấy lại một phần ba. |
| Ngọc Giao Long | Giao Long, cần cờ `lords` | Nước không cuốn được bạn và băng không làm bạn trượt chân. |
| Áo Vạn Cốt | Vạn Cốt, cần cờ `lords` | Đòn của quái đáng lẽ hạ bạn chỉ để bạn còn 1 HP, hồi đầy rồi mới được thêm lần nữa. |
| Ngọc Hồ Ly | Cửu Vĩ Hồ, cần cờ `lords` | Ngoài bãi, bốn giây không đánh trúng ai thì bạn lướt là quái đang đuổi mất dấu bạn. |

**Đo bằng bot ngày 30/12/2026**, `node scripts/verify/world-relics.mjs --lords=0,1,2,3,4,5,6,7 --seeds=12 --hunts=24 --pairs=0`, mọi tính năng bật: ba lớp với bốn chiêu, bảy lối đánh, 12 trận với mỗi thủ lĩnh, 24 lượt săn trong rừng trúc cho mỗi món, máy i5-12400F, node v24.22.3, 51 phút. Mỗi món so với chính lối đánh ấy khi không mặc gì. Tổng các thủ lĩnh, từng thủ lĩnh và rừng trúc đều không được nhanh hơn 5%, vượt là lệnh báo lỗi. Trước một thủ lĩnh, 12 hạt giống còn lệch khoảng 3%, người hay lỡ nhịp còn lệch nhiều hơn, mà có hơn một nghìn ô nên vài ô vượt 5% chỉ vì may. Ô nào vượt thì đánh lại với 192 hạt giống khác và lấy số ấy. Đo trên luật cuối, sau khi Bày Trận hồi 7 giây, có bốn ô, đều của Trận sư:

| Ô vượt 5% ở 12 hạt giống | Lúc đầu | Đánh lại |
| --- | ---: | ---: |
| Hay lỡ nhịp, Ngọc Giao Long, Người đưa đò | 9,7% | 4,0% |
| Lướt giỏi mà đỡ kém, Ngọc Giao Long, Người đưa đò | 6,4% | 2,3% |
| Lướt giỏi mà đỡ kém, Áo Giữ Than, Đôi hộ đăng | 6,0% | 1,2% |
| Hay lỡ nhịp, Ngọc Song Đăng, Đôi hộ đăng | 5,6% | 2,8% |

Lượt đo trọn vẹn đánh lại bằng 48 hạt giống, trong đó có cả 12 hạt cũ, và báo lỗi ở ô đầu tiên với 6,0%. Đo riêng ô ấy với 600 hạt giống chỉ còn 2,0%, nên cách đánh lại được sửa thành 192 hạt khác, còn giới hạn 5% giữ nguyên. Sau đó chỉ đo lại hai thủ lĩnh có bốn ô này (`--lords=2,3 --hunts=1`) và đạt.

Ba món từng vượt 5% khi có ngã và bốn chiêu. Đổi lúc luật có tác dụng, không đổi số nào của đòn đánh:

| Món | Trước | Sau | Nhanh nhất trước | Nhanh nhất sau |
| --- | --- | --- | ---: | ---: |
| Áo Giữ Than | Còn tư thế thì không đòn nào bị ngắt | Nửa phút một lần | 9,4% (Trận sư, Đôi hộ đăng) | 4,4% (Trận sư, Người đưa đò) |
| Ngọc Song Đăng | Sau khi đỡ chuẩn, không đòn nào chạm được trong 1,5 giây | Đòn vẫn chạm và vẫn ngắt, chỉ không mất máu | 10,2% (Kiếm Sĩ, Đôi hộ đăng) | 2,8% (Trận sư, Đôi hộ đăng) |
| Áo Đưa Đò | Mỗi lúc một con quái ra đòn | Mỗi lúc nhiều nhất hai con | 7,2% (Võ phu, rừng trúc) | 3,1% (Kiếm Sĩ, rừng trúc) |

- **Áo Giữ Than, đã thử:** để đòn nặng ngắt được thì món này không còn tác dụng ở thủ lĩnh nào. Chỉ khi còn trên nửa tư thế: 6,2%. Chỉ khi đầy tư thế: 9,6%. Có lại sau mỗi lần đỡ chuẩn: 8,4%. Mỗi 10, 15, 20, 25, 30 giây: 6,3%, 7,5%, 5,8%, 4,8%, 4,8% với 12 hạt giống. Với 48 hạt giống ở hai thủ lĩnh có số cao nhất, mỗi 10, 15, 20 giây còn 4,7%, 3,8%, 3,4%. Chọn 30 giây vì khi ấy 12 hạt giống không cho ô nào quá 5%.
- **Áo Đưa Đò, đã thử:** chỉ khi còn dưới nửa máu thì không đỡ được gì. Chỉ tính quái chưa bị đánh: 5,2%. Hai con mỗi lúc vẫn giữ được việc chính của áo là đỡ mất máu.
- Cộng cả tám thủ lĩnh, nhanh nhất là Trận sư hay lỡ nhịp với Áo Giữ Than, 1,4%. Săn rừng trúc, nhanh nhất là Kiếm Sĩ vừa đỡ vừa đuổi với Áo Đưa Đò, 3,1%.
- Áo Đưa Đò giảm máu mất trong rừng trúc của người hay lỡ nhịp: Kiếm Sĩ từ 39 xuống 19 mỗi phút, Võ phu từ 53 xuống 30, Trận sư từ 7 xuống 3. Không đổi gì trong phụ bản.
- Ngọc Song Đăng giảm máu mất trước thủ lĩnh của người đỡ tốt từ 24 xuống 18–19 mỗi phút, và thắng Đôi hộ đăng 12 trong 12 trận thay vì 4 tới 9.
- Ngọc Vọng Chuông giúp nhiều nhất về máu: người đỡ tốt mất 12 tới 15 thay vì 24 máu mỗi phút trước thủ lĩnh. Đỡ tốt mà không mặc gì vẫn thắng 88 tới 93 trong 96 trận, nên không món nào là bắt buộc.

Cặp áo và ngọc với bốn chiêu: ngày 31/12/2026, lệnh không thêm tham số (4 trận mỗi thủ lĩnh, 2 lượt săn) đạt. Ít lượt như vậy thì chỉ phần chắc chắn vượt 5% mới bị tính, nên nó chỉ loại được cặp mạnh hơn hẳn.

Lượt trước đó, ngày 29/12/2026 với một chiêu (`--seeds=16 --hunts=12`), đo cả cặp áo và ngọc. Cặp nhanh nhất là Võ phu với Ngọc Song Đăng ở Đôi hộ đăng, 2,8%, áo nào cũng vậy. Áo Bóng Lò không làm ai nhanh hơn chính mình quá 1,8% ở một thủ lĩnh hay 1,7% trong rừng trúc. Người lướt giỏi mà đỡ kém mất ít máu hơn 2% tới 12% trước thủ lĩnh và 16% tới 46% trong rừng trúc. Người đỡ giỏi không được gì thêm.

`node scripts/verify/world-dungeons.mjs --worn=<áo>,<ngọc>` đo thu nhập phụ bản khi cả nhóm mặc cùng bộ và có đủ năm hồn. Cả 29 bộ, đơn và đôi, cho cao nhất 1.116 tu vi mỗi giờ, dưới mức 1.122 cho phép.

Hai luật đã bỏ. Áo Đưa Đò từng cho đi nhanh khi đang đánh, nhóm bốn người đạt 1.132 ở Lò Than Chìm, quá mức. Áo Bóng Lò từng cho hai lần lướt trọn vẹn rồi bắt chờ gấp đôi hoặc gấp ba: ai vừa né vừa đuổi hạ thủ lĩnh nhanh hơn chính mình 9% tới 20%, vì trong lúc chờ họ phải đỡ, mà đỡ thì nhanh hơn né. Lần lướt thứ hai bây giờ không kéo dài thời gian chờ, không nối nhát ba và không cho Tĩnh Thủy.

<a id="lords"></a>
### Ba thủ lĩnh của Tháp

Cờ `lords` mở thêm ba phụ bản, mỗi nơi một trận, cho 1–4 người. Mặc định tắt trong mã, mở trên bản công khai từ 31/12/2026. Phòng ở [lordRoom.ts](../../server/world/lordRoom.ts), mỗi thủ lĩnh một tệp bên cạnh. Luật viết riêng cho máy chủ, luật và mã băm của Tháp không đổi.

| Phụ bản | Mở khi | Bài học | Bản Hiểm thêm |
| --- | --- | --- | --- |
| Vực Rồng, **Giao Long** | Vượt Điện Vọng Chuông | Nhìn mặt nước. Vệt nước cho biết nó trồi lên ở đâu. Lũ là bức tường chỉ có một khe | Lũ dồn thêm đợt hai, khe hở nằm chỗ khác |
| Đồi Xương, **Vạn Cốt** | Vượt Vực Rồng | Nó không rời chỗ. Chỉ bàn tay vừa đánh xuống mới đánh được | Bàn tay đang xòe khép lại thêm một lần |
| Động Hồ Ly, **Cửu Vĩ Hồ** | Vượt Đồi Xương | Chỉ con thật soi bóng dưới nước. Đuôi nào sáng trước thì quất trước | Giữa mê trận sương phủ thêm lần nữa, chúng đổi chỗ |

- **Mỗi đòn hiện trên sàn trước khi đánh:** 40 khung với đòn đỡ được, 60 khung với nước, xương và lửa, thứ không đỡ được. Hình vẽ, vùng trúng và lúc đỡ đọc từ một phép tính trong [lords.ts](../../src/world/lords.ts).
- **Mê trận của Cửu Vĩ Hồ chỉ tính đòn có chủ ý.** Tự đánh dừng lại, vòng Bày Trận, Kiếm Luân và Vạn Kiếm Quy Tông bắt đầu từ trước lúc sương tan không tính. Tự tay đánh trúng con thật thì nó choáng 3 giây. Không ai tìm ra thì cả bầy lao tới, rồi nó chỉ thở dốc 1,5 giây. Đỡ cú lao của bóng không làm nó đau. Đỡ đúng cú lao của nó thì nó mất máu, nhưng không tính là đã tìm ra.
- **Thắng lần đầu** được dị bảo và hồn của thủ lĩnh ấy. Từ đó về sau mỗi trận trả 26 tu vi, 5 tro, bản Hiểm 40 tu vi, 7 tro.

**Đo bằng bot ngày 30/12/2026**, `node scripts/verify/world-dungeons.mjs`: ba lớp, 1 tới 4 người, đồ khởi đầu và đồ Quy Chân, mỗi ô bốn trận. Máy đấu né mọi đòn không đỡ được, đỡ mọi đòn còn lại, nghỉ 8 giây giữa hai trận. Trong mê trận nó biết ngay con thật, như người nhìn mặt nước. Dòng cuối là máy đấu chỉ đoán (`--blind`). Thắng hết mọi trận.

| | Truyện, giây | Hiểm, giây | Tu vi mỗi giờ, cao nhất |
| --- | ---: | ---: | ---: |
| Giao Long | 119–184 | 179–270 | 770 |
| Vạn Cốt | 134–196 | 181–253 | 762 |
| Cửu Vĩ Hồ | 117–162 | 175–256 | 787 |
| Cửu Vĩ Hồ, chỉ đoán | 120–184 | 184–302 | 750 |

Mức cho phép là 1.122. Thêm `--each` thì đo lần lượt cả mười hai áo và ngọc: ở Vực Rồng cao nhất vẫn 770, ở Động Hồ Ly 783. Ở hai phụ bản cũ, mặc món mới vẫn cao nhất 1.116.

Ngọc Hồ Ly từng làm mọi quái mất dấu mỗi khi lướt: Kiếm tu hay né săn nhanh hơn 7,2%, người vừa lướt vừa đuổi lại chậm đi tới 17% vì quái bỏ về chỗ. Luật thứ hai chỉ tính con chưa bị đánh, và đạt mức 5% cho tới khi Kiếm tu có bốn chiêu (`skills_sword`): khi đó lại nhanh hơn 7,2%. Luật bây giờ chờ người chơi bốn giây không đánh trúng ai, nên ngọc giúp người muốn thoát chứ không giúp người đang săn. Đo 24 lượt săn cho mỗi lối đánh của cả ba lớp: từ −0,1% tới 0,8%.

<a id="forge"></a>
## 2. Giá rèn, phẩm chất và khả năng tự kiếm

**Nguồn tinh thạch.** Quyền đã tích lũy bằng phần nguyên của `max(0, XP − 1.200) / 100`. Cấp thêm đúng phần vượt tổng đã cấp, kể cả khi vượt nhiều mốc cùng lúc. Đã tiêu vẫn nằm trong tổng đã cấp. Lưu sổ theo nhân vật và số mốc, xử lý cả XP trước ngày mở tính năng. Người đang có 20.315 XP được tính 191 viên tổng cộng. Tinh thạch khóa, không mua bán.

**Nguồn phôi.** Một phôi từ hai quặng và một đốt trúc. Mỗi quyền thu cho một đơn vị. Mục tiêu tìm đủ một phôi trong 8–12 phút nếu chuyên đi nghề. Cửa hàng bán vật liệu khóa giá 5 tro/đơn vị hoặc phôi khóa giá 15 tro, để người chơi solo vẫn rèn được nếu bãi quá đông. Chỉ lưu một lần cho cả lô. Khóa đầu vào phải truyền xuyên mọi bước tinh chế.

| Nâng tới | Phẩm sau nâng | Tinh thạch bước này | Tro bước này | Phôi bước này | Tổng tinh thạch / tro / phôi tới mốc | Điều kiện |
| --- | --- | ---: | ---: | ---: | --- | --- |
| +1 | Thô | 2 | 24 | 1 | 2 / 24 / 1 | 1.200 XP, đã có món và ô II |
| +2 | Thô | 4 | 48 | 1 | 6 / 72 / 2 | Như trên |
| +3 | Tinh | 6 | 72 | 1 | 12 / 144 / 3 | Hoàn thành bài học khắc tại lò, có bản đơn |
| +4 | Tinh | 12 | 144 | 2 | 24 / 288 / 5 | 12.000 tu vi |
| +5 | Tinh | 20 | 240 | 2 | 44 / 528 / 7 | 12.000 tu vi |
| +6 | Linh | 28 | 336 | 2 | 72 / 864 / 9 | 12.000 tu vi |
| +7 | Linh | 48 | 576 | 4 | 120 / 1.440 / 13 | 18.000 tu vi |
| +8 | Linh | 96 | 1.152 | 4 | 216 / 2.592 / 17 | 18.000 tu vi |
| +9 | Huyền | 144 | 1.728 | 4 | 360 / 4.320 / 21 | 33.000 tu vi, hoàn thành bài thử rèn tại hình nhân |

Lấy giá tro mỗi bước bằng 12 lần số tinh thạch. Mỗi mức vũ khí tăng 0,5% lực PvE, bùa tăng 1% HP tối đa từ chỉ số nền của bộ trước cường hóa. Tính trên nền một lần rồi làm tròn ở đầu ra theo luật chiến đấu hiện có. Trần +9 lần lượt là 4,5% và 9%. Không cộng thêm hệ số theo phẩm. Giữ nguyên lực cơ bản của Nhật kiếm, tốc của Vũ kiếm, Bùa lửa, Ngọc trai và tương tác bộ. Hiệu ứng tạm không trở thành nền cho lần tính sau. Khi giảm HP tối đa, chặn HP hiện còn ở trần mới. Không hồi máu bằng đổi bộ.

**Ngưỡng cân bằng.** Cùng người, cùng bộ gốc và tuyến, nâng từ +0 lên +9 cả hai món đặt mục tiêu giảm thời gian hạ quái thường tối đa 12%, thời gian hạ boss tối đa 10%. Không áp hệ số này trong PvP. Lệch ngưỡng thì giảm hệ số hoặc sửa đặc tính tương tác trước khi tăng HP toàn bản đồ. Mỗi nét khắc chỉ được đổi thời gian hoặc máu mất tối đa một nửa ngưỡng chung, tức 6 điểm ở bãi thường và 5 điểm ở Thạch Vệ, và phải trả giá ở Thạch Vệ. `node scripts/verify/world-builds.mjs` báo lỗi khi vượt. Mỗi đặc tính có đánh đổi và nhóm loại trừ. Nét chưa khắc trên món đang đeo từ +3 được thử miễn phí 30 giây ở hình nhân, không lưu gì và dừng khi vào giao tranh, đổi bộ hoặc rời chỗ. Lần khắc đầu trên mỗi ô của một món đi kèm mốc, không tốn gì. Mỗi lần khắc lại sau đó tốn một bản khắc, hoặc 30 tro nếu không có bản khắc. Bỏ nét miễn phí. Chuyển giữa hai phương án đã lưu ở Linh miễn phí tại lò.

Đo bằng bot ngày 28/12/2026 với Kiếm tu, hai gốc, bốn cặp kiếm và bùa, ở +3, +6, +9, khi tắt `stature`. Số khi bật nằm ở [phần Lực chiến](#might):

| Nét khắc | Bãi thường | Thạch Vệ |
| --- | --- | --- |
| Lưỡi rộng | nhanh hơn 0,1–1,9% | chậm hơn 0,8–1,7% |
| Nhẹ chân, người hay lướt, Phản Kiếm | đỡ mất 1,7–2,7 điểm máu | mất thêm 1,5–1,7 điểm |
| Nhẹ chân, người hay lướt, Lướt Kiếm | đỡ mất 0,5–0,6 điểm máu | mất thêm 1,5–1,7 điểm |
| Nhẹ chân, người chủ yếu đỡ đòn | mất thêm khoảng 0,7 điểm | mất thêm khoảng 1,3 điểm |

Nhẹ chân không có lợi cho người chủ yếu đỡ đòn, dù theo nhánh nào. Theo [bàn giao](gameplay-mac.md), giữ nét này chuyên né và ghi rõ khi chọn tại lò. Chưa đo với Võ phu và Trận sư.

<a id="luoi-rong"></a>
**Khi bật vùng thử.** Nhát chém thứ ba từng đẩy kẻ nhẹ lùi 0,36 m. Vòng quét rộng bắt thêm kẻ đứng ở rìa rồi đẩy họ ra khỏi tầm của nhát sau, nên người quét phải đi theo. Bỏ lực đẩy thì Lưỡi rộng nhanh hơn 0,42% và 0,32% (200 hạt giống, biên ±0,23), còn đổi khoảng cách giữa các quái thì không có gì khác. Vì vậy lực đẩy nay chỉ kéo dài 2 khung, tức 0,12 m (`SHOVE` trong `reactions.ts`).

| Bãi đông, Lưỡi rộng, vùng thử bật | Phản Kiếm | Lướt Kiếm | `verify:world:builds` |
| --- | --- | --- | --- |
| `--preview`, mọi tính năng hiện có, 101 hạt giống | nhanh hơn 0,59% ±0,37 | nhanh hơn 0,44% ±0,37 | đạt |
| Như trên, 400 hạt giống | nhanh hơn 0,38% ±0,18 | nhanh hơn 0,34% ±0,18 | |
| `--preview --without=stature`, 101 hạt giống | nhanh hơn 0,35% ±0,35 | nhanh hơn 0,18% ±0,35 | **chưa đạt** ở Lướt Kiếm |
| Như trên, 400 hạt giống | nhanh hơn 0,24% ±0,18 | nhanh hơn 0,19% ±0,18 | |
| Tắt thêm bốn cờ `skills`, 400 hạt giống | nhanh hơn 0,04% ±0,16 | nhanh hơn 0,09% ±0,15 | |

Bảng trên đo với luật cũ: tầm quét +8%, sát thương quét −5% ở mọi nhát. Lợi thế thật khi ấy chỉ khoảng 0,2–0,4%, nhỏ hơn biên của bài kiểm, nên bài kiểm lúc đạt lúc không. 16 bộ số của vùng thử (khoảng cách giữa các quái, khoảng cách quái với người, thời gian choáng) không sửa được.

**Luật từ ngày 30/12/2026: Lưỡi rộng có chỗ của nó ở bãi đông.** Tầm quét vẫn +8%. Nhát quét trúng từ ba địch thì mỗi địch chịu +3%, trúng một hoặc hai thì −5% như cũ. Số nằm ở `edge` trong [`callings.ts`](../../src/world/callings.ts). Võ Đài có số riêng (`engraved` trong `bouts.ts`), không đổi. Nét khắc nằm sau cờ `gear`, mở trên bản công khai từ 31/12/2026.

Đo bãi đông và Thạch Vệ với luật mới, 400 hạt giống, cả ba mức rèn, máy i5-12400F, node v24.22.3:

| Cấu hình | Bãi đông, Phản Kiếm | Bãi đông, Lướt Kiếm | Thạch Vệ |
| --- | --- | --- | --- |
| Mặc định | nhanh hơn 1,09% ±0,17 | nhanh hơn 1,29% ±0,18 | chậm hơn 1,3% ±0,1 |
| `--preview` | nhanh hơn 1,21% ±0,18 | nhanh hơn 1,26% ±0,18 | chậm hơn 1,4% ±0,1 |
| `--preview --without=stature` | nhanh hơn 1,00% ±0,18 | nhanh hơn 1,02% ±0,18 | chậm hơn 1,4% ±0,1 |
| `--without=stature` | nhanh hơn 1,01% ±0,18 | nhanh hơn 1,13% ±0,18 | chậm hơn 1,2% ±0,1 |

- **Vì sao không chỉ bỏ phần −5%:** khi trúng từ ba địch mà không cộng gì, 60 hạt giống cho 0,4–1,2% ±0,4. Ở cấu hình mặc định con số thấp nhất chỉ vừa qua biên.
- **Vì sao không +5%:** 60 hạt giống cho 1,0–2,0% ±0,5, có ô tới 5,7%, sát trần 6 điểm của một nét khắc. +3% đủ rõ mà ô cao nhất là 2,5%.
- **Trần giữ nguyên:** 6 điểm ở bãi thường, 5 điểm ở Thạch Vệ, và vẫn phải trả giá ở Thạch Vệ.

**Lệnh kiểm trọn bộ** (`node scripts/verify/world-builds.mjs`, 101 hạt giống) nay đạt ở cấu hình mặc định và `--preview`. Với `--without=stature` thì vẫn đỏ, không phải vì Lưỡi rộng mà vì **Nhẹ chân**: người chủ yếu đỡ đòn mất thêm 1,0 điểm máu ở bãi đông, `--preview --without=stature` thì 1,1, trong khi giới hạn là 1. Trước ngày 30/12 con số cũng là 1,1, nhưng lệnh dừng ở Lưỡi rộng nên không ai thấy. Nguyên nhân: không có `stature` thì HP thấp hơn nên 5 HP là phần lớn hơn của thanh máu, và từ khi có bốn chiêu thì một lượt dọn bãi đông mất nhiều máu hơn.

**Đề xuất, chưa làm:** Nhẹ chân đổi 4 HP thay vì 5. Đo cả bốn cấu hình: mất thêm 0,6–0,9 điểm ở bãi đông, 0,6–1,0 ở Thạch Vệ, đều dưới giới hạn. Mức 5 HP là quyết định ngày 28/12 ([bàn giao](handoff.md)), nên chờ chủ dự án.

**Tận dụng đồ cũ.** Bộ cơ bản cũ vẫn giữ đủ chỉ số ở +0. Món phụ cùng loại cần ba phôi và 90 tro sau khi sở hữu công thức. Tháo đồ dự phòng trả một phôi khóa nếu đã dùng ít nhất ba phôi, không trả nguyên liệu cao cấp. Đổi 10 tinh thạch dư lấy một phôi khóa sau khi đã có một món +9. Hiển thị cảnh báo chi phí cơ hội, không tự đổi. Không có vòng tháo rồi rèn tạo lãi hoặc cho điểm nghề vượt nguyên liệu đã thực tiêu.

**Đồ bày và khuôn vân.** Bày yên thêu, chuông gió, khung đèn hoặc khuôn Huyền dùng hết đúng một sản phẩm, lấy phần khóa trước. Cất đi rồi bày lại không tốn gì. Khuôn vân thứ hai của chương V giá 120 tro, trả một lần. Cả hai chỉ đổi vẻ ngoài, không cộng chỉ số.

### Kiểm tra có đủ tiền ngay tại mốc

Giả sử mở một nhánh hoàn chỉnh cũ, gồm ô II 36, một vũ khí 60, một bùa 120, đột phá I 240 và II 480, tổng **936 tro**. Cả hai món dùng phôi từ thợ với giá tối đa trong kịch bản solo. Không mua mỹ phẩm, không khắc lại và không dùng chợ. Số dư trong bảng tính từ lúc tạo nhân vật, không cộng dồn các hàng.

| Mốc chơi 40 phút/ngày | Tinh thạch có / dùng | Tro kiếm | Tro cho rèn và phôi | Tro còn sau cả 936 tro cũ | Lựa chọn |
| --- | ---: | ---: | ---: | ---: | --- |
| Ngày 30 | 168 / 144 | 4.200 | 1.728 + 270 | 1.266 | Hai món +6 |
| Ngày 90 | 528 / 432 | 12.600 | 5.184 + 510 | 5.970 | Hai món +8 |
| Ngày 90, ưu tiên vũ khí | 528 / 432 | 12.600 | 5.184 + 450 | 6.030 | Một món +9, một món +6 |
| Ngày 180 | 1.068 / 720 | 25.200 | 8.640 + 630 | 14.994 | Hai món +9, còn 348 tinh thạch cho bộ thứ hai |

Hai món +9 cần ít nhất 73.200 XP nếu không tiêu tinh thạch vào việc khác. Ở tốc độ chuẩn là ngày chơi thứ 122. Từ đây đến ngày 180 ưu tiên bộ thứ hai, thử họ kiếm khác, ấn trang trí và thành tích thay cho nâng trần liên tục. Nếu người chơi đạt mọi lựa chọn quá sớm, thêm bài luyện có điều kiện và mẫu trang trí, không tịch thu số dư hoặc làm mất giá đồ đã rèn.

**Giảm tồn tro có chủ đích.** Cho mua bộ vân 300–960 tro, nhuộm yên 240, bố trí đèn tại nhà bang 120–480 và khắc lại có chủ đích. Không áp phí sửa đồ định kỳ. Theo dõi số ngày để đủ món kế tiếp và tỷ lệ tiêu tro theo võ cảnh. Phần tồn của nhân vật đã đủ bộ không đi vào chợ vì tro luôn khóa.

## 3. Mỗi hoạt động có lý do để quay lại

| Hoạt động | Giá trị đề xuất | Giới hạn và cách tránh trả trùng |
| --- | --- | --- |
| Hai tuyến săn cũ | Theo công quái hoặc cổng thật, không cộng thêm vì vào tổ | Chênh trung vị cùng võ cảnh, cùng khoảng tu vi ≤10% XP và ≤15% tro. Lưu người chết, thời gian chờ và lượt hụt cổng vào mẫu |
| Việc lặp, truyện và thăm miếu | Công thức, ký ức, dấu khắc, nguyên liệu khóa hoặc ngoại hình | Quái đã cho XP thì nhiệm vụ không trả lần nữa. Thưởng lần đầu gắn bước truyện, việc lặp gắn ID lần nhận |
| Phụ bản 12 phút | Hai mốc, mỗi mốc 90 XP và 21 tro. Tổng 180 XP, 42 tro | Đã gồm công quái và boss trong ải. Không gọi lại thưởng boss ngoài thế giới. Mỗi mốc cần công cá nhân |
| Raid chuẩn 20 phút | 100 XP và 23 tro mỗi boss. Tổng 300 XP, 69 tro | Vật liệu hiếm đổi sang kiểu khắc, huy hiệu theo thử thách. Có thể kiếm hiệu quả chiến đấu tương đương bằng tuyến solo |
| Thu hoạch và chế tạo | Vật liệu, kinh nghiệm nghề, ngọc khắc trang trí và quyền nhận đơn | Không tăng XP chiến đấu chỉ bằng mua rồi chế tạo. Nút do vùng cấp, đơn thợ có mã nguồn riêng |
| Hướng dẫn, bang và PvP | Giữ ấn hướng dẫn theo tuần. Công trình, cờ, màu và danh hiệu | Không bán lợi thế, không nhân thưởng bằng cùng một cặp gặp lại, không nhân số phần nhờ thú |

**Chống cày lại ải đầu.** Xét công bằng các khoảng 10 giây có sát thương hợp lệ, đỡ đúng, tín hiệu cơ chế được hoàn tất hoặc cứu trợ hợp lệ. Mục tiêu đầu là tham gia ít nhất 30% khoảng có thể góp công và hai khoảng riêng biệt, hoặc hoàn thành một cơ chế bắt buộc cùng ít nhất một khoảng khác. Trận ngắn hơn hai khoảng yêu cầu góp công ở mọi khoảng có thể. Người chết giữ phần đã ghi. Đứng cạnh, tự gây sát thương hoặc lặp tín hiệu không tính. Luật hiện có thêm ba điều: phần góp cuối phải trong 45 giây trước khi thắng, quá 15 giây không thao tác thì không tính, người gục được xét tới lúc gục.

Chốt bảng thưởng theo phiên bản lúc lập run. Không lấy lại thưởng boss đã thắng cùng run. Theo dõi riêng người tạo run mới rồi bỏ sau ải đầu. Nếu ải đầu lặp lại vượt tuyến chuẩn trên 10%, điều chuyển một phần thưởng sang các ải sau cho run mới, giữ nguyên quyền đã hứa trong run đang chơi. Nếu đội thua quá thường xuyên, sửa dấu hiệu đòn hoặc đường quay lại trước khi tăng thưởng. Bảng đang dùng theo từng ải: Lò chìm 20 · 28 tu vi ở Truyện và 32 · 40 ở Hiểm, Điện Vọng Chuông 20 · 26 · 26 và 30 · 38 · 40. Mỗi ải cho 5 tro ở Truyện, 7 tro ở Hiểm. Trước đó mọi ải trả bằng nhau, nên bỏ điểm lưu để đánh lại ải đầu cho tới 1.309 tu vi/giờ. Nay không ải nào đứng riêng vượt 1.116, và `world-dungeons.mjs` kiểm từng ải.

### Ải săn ba cấp

Cờ `hunts` (đang bật từ 31/12/2026) mở ải săn: phòng riêng cho 1–4 người trên bản đồ có sẵn. Luật nằm ở [hunts.ts](../../src/world/hunts.ts), phòng ở [huntRoom.ts](../../server/world/huntRoom.ts). Một ải có năm chặng: hai bãi quái, một biến cố, bãi thứ ba, thủ lĩnh. Máy chủ rút số của ải, sổ của nhân vật giữ số đó. Từ một số luôn ra cùng một ải: thứ tự bốn chỗ, loại quái ở từng bãi, biến cố (phục kích, giữ đèn, ba ấn) và thủ lĩnh (Thạch tướng, Tướng giữ chuông, Đôi quỷ canh, Chủ đèn ma). Ải mới khác ải trước ở cả bốn điểm. Tổ bốn người đến từ bốn ải khác nhau thì nhận ải ít trùng nhất.

| Cấp | Mở từ | Quái làm gì | Trọn ải | Dấu săn |
| --- | --- | --- | --- | ---: |
| Thường | Đầu game | Hai loại một lúc, nghỉ 100 tick giữa hai đòn, bầy sau chỉ ra khi bầy trước đã hết. Thủ lĩnh gọi quái một lần | 35 tu vi, 8 tro | 1 |
| Hiểm | Nội Kình (IV) | Ba loại một lúc, nghỉ 65 tick. **Luật mới:** con đầu đàn che cả bầy, đòn đánh vào con được che chỉ còn 35%. Có thêm Băng Hồ. Gọi quái hai lần | 42 tu vi, 9 tro | 2 |
| Cực | Minh Tâm (VII) | Như Hiểm, nghỉ 45 tick, bầy cuối có Thạch Vệ dẫn. **Luật mới:** quái gục để lại lửa, báo trước một giây, làm mất máu nhưng không làm gục. Gọi quái ba lần | 48 tu vi, 10 tro | 4 |

Máu quái chỉ tăng 1,3 · 1,4 · 1,5 lần và máu thủ lĩnh 1 · 1,1 · 1,2 lần qua ba cấp, phần còn lại của độ khó nằm ở cột giữa. Máu còn nhân theo lực cộng thêm của võ cảnh, nên qua cảnh không làm ải ngắn đi. Mỗi người thêm vào tổ làm bầy đông thêm 15% và máu cả bầy tăng 75%, thủ lĩnh tăng 90%.

**Trả công.** Mỗi chặng trả ngay khi xong, thủ lĩnh giữ khoảng một nửa. Rời, gục, hết giờ, mất mạng quá 30 giây hoặc máy chủ dừng đều kết thúc như nhau: giữ phần đã trả, chặng dở không trả. Mỗi phần có một biên nhận riêng theo mã ải và số chặng, nên gửi lại không trả hai lần.

**Nguyên liệu.** Khi có cờ `gear`, thủ lĩnh để lại một Đốt trúc hoặc Quặng. Trọn ải được dấu săn, cứ 8 dấu thành một Phôi, 32 dấu thành một Bản khắc. Người chỉ đánh Thường vẫn có đủ hai thứ đó, chậm hơn Cực bốn lần. Mọi thứ đều khóa, không vào chợ. Khi `gear` còn tắt thì dấu săn cũng không được đếm, vì chưa có gì để đổi.

**Đã đo** ngày 30/12/2026 bằng `node scripts/verify/world-hunts.mjs`: sáu số ải liền nhau có đủ mọi thủ lĩnh, biến cố và cả hai bản đồ, ba lớp, tổ 1, 2 và 4. Máy đấu đỡ đúng mọi đòn, nghỉ 8 giây giữa hai ải.

| Tu vi/giờ | Thường | Hiểm | Cực |
| --- | ---: | ---: | ---: |
| Một mình | 799–917 | 872–974 | 898–1.030 |
| Tổ hai | 857–952 | 916–1.034 | 931–1.046 |
| Tổ bốn | 880–971 | 949–1.026 | 903–998 |

So các ải đã thắng, cấp trên hơn cấp ngay dưới nhiều nhất 10,5%, giới hạn đặt ra là 15%. Không ô nào vượt 1.122, bằng mức của phụ bản. Quay đầu ở bất kỳ chặng nào cũng không lợi hơn đi hết.

**Khi mặc áo và ngọc**, ngày 29/12/2026, `--worn=<áo>,<ngọc>` với đủ năm hồn: thử ba áo Mây Trôi, Giữ Than, Bóng Lò với cả bốn ngọc, tổ hai, kiếm và quyền. Cao nhất là Áo Giữ Than với Ngọc Song Đăng, đo lại bằng 24 số ải cho tổ 1, 2 và 4: 1.110 tu vi mỗi giờ, hơn cấp dưới nhiều nhất 11,3%. Từ khi hai món này yếu đi, ngày 30/12/2026, cặp ấy còn 1.064 và 10,8% với sáu số ải. Trước đó Cực trả 49 tu vi và cặp này vượt 1.122, nên thủ lĩnh cấp Cực giờ trả ít hơn một. Máy đấu không biết lướt, nên phần lợi của Ngọc Giọt Sương, Áo Mây Trôi và Áo Bóng Lò chưa nằm trong số đo.

Khi cho máy đấu bỏ lỡ ba phần mười số lần đỡ mà không biết né, Thường còn thắng khoảng một nửa, Cực gần như thua hết: đó là chỗ cần tay nghề. Người thật chưa thử. Chạy lại lệnh trên khi đổi số trong `hunts.ts` hoặc `huntRoom.ts`, thêm `--worn=ember,twin` để đo cặp mạnh nhất và `--miss=0.3 --novice` để xem người mới.

<a id="rift"></a>
### Khe nứt 60 giây

Cờ `rift` (đang bật từ 31/12/2026) mở khe nứt ngoài bãi, cho ai đang ở đó, không cửa và không cần tổ đội. Luật nằm ở [rift.ts](../../src/world/rift.ts). Mười phút một lần, máy chủ rút một bãi đang có người tự tay đánh. Trong 60 giây quái ở đó đứng lên lại sau 1,5 giây, và mỗi con ngã làm đầy một thanh. Thanh đầy thì mọi người có công trong thanh đó nhận thưởng ngay vào túi, rồi thanh hiện phần kế tiếp.

| Thanh | 1 | 2 | 3 | 4 | 5 | Cả khe |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Quái cho một người | 8 | 10 | 12 | 14 | 16 | 60 |
| Quái cho bốn người | 25 | 31 | 37 | 43 | 50 | 186 |
| Thưởng mỗi người | 4 tu vi | 2 tro | 6 tu vi | 3 tro | 8 tu vi | 18 tu vi, 5 tro |

Ai có công ở một phần mười số quái của thanh thì được trả, nhiều nhất là hai con. Có công ở một con nghĩa là gây ít nhất một phần mười máu của nó hoặc đỡ được đòn của nó trong 15 giây cuối, đúng như ngoài bãi (`Zone.earned`). Một nhát sượt không được gì. Chạy thử 60 giây với máy đấu ở 1, 2, 4, 6, 8 và 12 người thì ai cũng nhận mọi thanh đã đầy. Với 40 người, mỗi thanh trả cho 96% số người khi tất cả còn mới, 89% khi đòn mạnh gấp 1,8 lần; mỗi người lỡ nhiều nhất ba trong năm thanh.

Mỗi người thêm vào làm thanh dài thêm 70%, tới bốn người. Con quái chỉ có mặt vì khe nứt thì không trả gì riêng. Quái có sẵn trong bãi vẫn trả như thường. Tự săn không gọi khe nứt, không tới đó và không được gì.

**Đã đo** ngày 30/12/2026 bằng `node scripts/verify/world-balance.mjs --rifts`: 20 chuyến, mỗi chuyến 20 phút với hai khe nứt, không phải 60 chuyến như bảng gốc. Số trong bảng là trung bình tu vi mỗi giờ.

| | Rừng, không có | Rừng, có | Chuông, không có | Chuông, có | Chuông hơn Rừng |
| --- | ---: | ---: | ---: | ---: | ---: |
| Một mình | 941 | 1.004 (+6,7%) | 1.007 | 1.017 (+1,0%) | 7,1% → 1,3% |
| Tổ hai | 871 | 926 (+6,4%) | 911 | 936 (+2,7%) | 4,6% → 1,0% |
| Tổ bốn | 712 | 764 (+7,3%) | 786 | 823 (+4,6%) | 10,4% → 7,7% |
| Kiếm tu | 936 | 992 (+5,9%) | 968 | 983 (+1,5%) | 3,4% → −0,9% |
| Võ phu | 992 | 1.021 (+2,9%) | 994 | 1.053 (+5,9%) | 0,2% → 3,1% |
| Trận sư | 989 | 1.017 (+2,8%) | 959 | 1.011 (+5,3%) | −3,0% → −0,6% |

Giới hạn đặt ra là thêm nhiều nhất 10%. Người mới tới võ cảnh II sau 1.660 giây thay vì 1.679 ở đường Rừng, 1.760 thay vì 1.764 ở đường Chuông. Máy đấu đỡ đúng mọi đòn và làm đầy cả năm thanh trong 50 giây khi đi một mình, 59 giây khi có bốn người. Người thật sẽ được ít hơn và chưa thử. Khi thanh chỉ dài thêm 45% mỗi người, tổ bốn ở đường Rừng được thêm 13,8%, nên số đó đã tăng lên 70%.

<a id="automated"></a>
## 4. Tự săn có ích cho người bận

Giữ tự chém F là hỗ trợ chiến đấu hiện có. Phân biệt với chuyến tự săn do máy chủ điều phối, có mã chuyến, thời điểm bắt đầu, mục tiêu, ngân sách và tổng kết. Chỉ mở chuyến tự săn sau khi đã có tài khoản và hoàn tất bài hướng dẫn đi tay. Hệ thống không tự chơi khi đã thoát game.

- Mỗi quái đủ công có tham gia của chế độ tự săn cộng 3 vào bộ đếm. Mỗi khi đủ 5 trừ 5 và tạo một lượt công quái thường nếu còn ngân sách. Số dư 0–4 được lưu qua phiên. Không cấp thưởng cơ bản trước rồi cộng thêm 60%. Quái không đủ công không đóng góp.
- Một lượt công tự động cấp 1 XP trong ngân sách chung 9 XP/60 giây và 360 XP/24 giờ trượt mỗi tài khoản. Kiểm tra bằng thời gian máy chủ, không tích trữ lượt vượt trần để xả về sau. Giữ phần lẻ hợp lệ, bỏ lượt nguyên vượt hạn mức, khi hết hạn mức ngày thì về bến và thông báo thời điểm có thể kiếm tiếp. Chơi tay vẫn tiếp tục bình thường.
- Tự săn tích tu vi theo giới hạn trên. Không tự hoàn thành nhịp phá cảnh, lập lời hẹn, chọn truyền thừa, chứng nhận bài hoặc đổi cảnh ở bia. Phần vượt ải được giữ nguyên. F chỉ giúp chém, giữ nguyên luật cũ. [Điều kiện của đòn tay](realm-progression.md#breakthrough) phân biệt hai nguồn này.
- Chỉ lượt đã cấp XP mới đi qua bộ đếm tro, thông thạo và bảo đảm ấn thông thường. Tinh thạch tính từ XP thực nhận. Đồ từ chuyến tự săn luôn khóa. Tối đa một đơn vị nguyên liệu thường mỗi 5 phút hoạt động, tối đa tám đơn vị trong 24 giờ. Lưu nguồn ở từng chồng. Không cộng công nghề, công hướng dẫn, công chiến, đồng hoặc doanh số đơn hàng.
- Từ lúc phát đòn đến khi cấp công, lưu cờ tự động vào phần tham gia của từng người trên từng mục tiêu. Chuyển tay phút cuối, ngắt mạng, đổi phiên hay lập tổ không rửa nguồn của phần thưởng cá nhân. Quyền thưởng người chơi tay khác không bị giảm vì có người auto ở gần.
- Tự săn ưu tiên bãi trống. Khi người chơi tay đến, không giành mục tiêu chưa đánh, chọn bãi khác nếu không còn mục tiêu hợp lệ. Không chiếm chỗ qua lúc mất liên lạc vượt thời gian nối lại. Ghi thời gian chờ, số lần bỏ bãi và tỷ lệ giành quái, giảm số phiên tự săn đồng thời nếu ảnh hưởng người chơi tay. Con quái một người vừa hạ bằng tay được để lại cho họ thêm 75 giây sau khi nó hồi, tức khoảng 150 giây sau lúc ngã. Hạ từ hai con trở lên ở một bãi thì cả bãi được để lại. Chỉ ai gây ít nhất một phần mười máu của con quái mới được tính, nên đi ngang hoặc đánh một đòn rồi bỏ không khóa được bãi. Quái do chính mình hạ không cản chuyến tự săn của mình. Chuyến về vì nhường bãi ghi lý do *Nhường bãi cho người khác*.

| Cùng giả định 15 quái có công/phút, chỉ quái thường | XP | Tro kỳ vọng khi bắt đầu từ 0 mảnh | Điều cần đo |
| --- | ---: | ---: | --- |
| 20 phút tay, 300 quái | 300 | 75 | 60 lượt tro cơ bản × 1,25 |
| 20 phút tự săn, 300 quái | 180 | 45 | 36 lượt tro cơ bản × 1,25 |
| 40 phút tự săn, 600 quái | 360 | 90 | Chạm hạn mức 24 giờ nếu liên tục đủ công |
| 40 phút tay và một chuyến tự săn 20 phút | 780 | 195 | Đây là 60 phút chơi, chỉ 180 XP tính vào hạn mức |

Bảng này chỉ tính quái thường nên số tro khác mô hình hỗn hợp ở mục 1. Mục tiêu là 45–65% XP/giờ so với tay ở cùng bãi, cùng võ cảnh, cùng ngày. Nếu tự săn trở thành việc bắt buộc mỗi ngày trong phản hồi người chơi, hạ phần thưởng tương lai hoặc điều chỉnh mục tiêu theo thời gian thực chơi. Nếu tự săn làm tăng thời gian chờ bãi của người chơi tay trên 10%, dừng mở thêm phiên. Không tự động cân bằng bằng cách giảm phần đã kiếm. Đo bằng bot trong vùng mô phỏng, 20 phút mỗi tuyến: tự săn đạt 52–59% tu vi so với tay ở năm tuyến, riêng Bãi trúc 4 và 5 đạt 44,5%. Cạnh một hoặc hai chuyến tự săn cùng tuyến, tay giữ trung bình 98–100% số quái trên năm tuyến, lượt mô phỏng thấp nhất 92%. Chưa đo với người chơi thật.

<a id="market"></a>
## 5. Kinh tế giữa người chơi

### Tách nguồn và quyền sử dụng

| Tài sản | Nguồn | Nơi tiêu | Có chuyển chủ không |
| --- | --- | --- | --- |
| Tu vi, võ cảnh, thông thạo, nghề | Chơi, thực hành và hoàn tất việc | Điều kiện mở, không chi tiêu | Không |
| Hồn tạm | Hạ mục tiêu trong chuyến | Lên bậc phi kiếm trong chuyến | Không |
| Tro, ấn, tinh thạch, vân cũ | Sổ thưởng cá nhân | Rèn, khắc, trang trí | Không |
| Quặng, tre, phôi mới | Thu hoạch hoặc chế tạo có đủ chứng từ | Nghề, cường hóa, trao đổi | Chỉ phần thủ công có nguồn rõ, chưa gắn và không pha nguyên liệu khóa |
| Đồng | Đơn hàng hệ thống do người có tài khoản thực hiện bằng tay | Dịch vụ thợ, trang trí, giá mua, phí | Qua trao đổi hoặc chợ có ghi sổ |
| Điểm bang và huy hiệu | Mục tiêu chung hoặc chiến tích | Mở ngoại hình, lịch sử | Không |

**Đồng ban đầu.** Yêu cầu tài khoản đã liên kết ít nhất 72 giờ, đã qua hồ, không có tranh chấp hoặc hạn chế giao dịch. Khách vẫn luyện đủ sức mạnh. Một đơn thủ công tiêu ba nguyên liệu hợp lệ từ ít nhất hai nút sau lúc nhận đơn, cho 50 đồng. Tối đa sáu đơn/7 ngày trượt mỗi tài khoản. Không cấp đồng chỉ vì đăng ký, liên kết, chuyển nhân vật, nhận quà, mua nguyên liệu hoặc vào bang. Chỉ quyền thu trực tiếp được dùng cho đơn hệ thống. Cửa hàng bán dấu khắc và màu yên 30–150 đồng để hút tiền. Không có đường đổi đồng thành XP, tro hoặc tinh thạch.

**Ràng buộc thị trường.** Mỗi tài khoản tối đa năm tin đang mở, mỗi lô 1–99 đơn vị cùng loại và cùng trạng thái, giá nguyên từ 2 đến 1.000.000 đồng/lô. Thu phí đăng 2 đồng khi đăng thành công, không trả lại khi hủy. Phí bán thành công bằng 5% giá chốt làm tròn lên, người bán trả. Hiển thị số ròng trước khi xác nhận, từ chối nếu phí bán làm số thực nhận bằng 0. Bước đấu giá là số lớn hơn giữa 1 đồng và 5% giá đang dẫn làm tròn lên.

Trao trực tiếp có tiền thì chỉ cho tiền đi một chiều, phía còn lại có hàng. Cùng mức phí bán 5%, không có phí đăng. Đổi vật lấy vật thì mỗi bên trả 1 đồng. Không có tặng đồng trống hoặc đặt giá cho tin cùng tài khoản. Thêm hạn mức giá trị theo tuổi tài khoản nếu dữ liệu thử cho thấy lạm dụng. Chặn tự động chỉ với vi phạm quy tắc xác định được. Mẫu giá bất thường cần điều tra riêng.

### Ba ví dụ phải đối soát được

1. **Bán lô 100 đồng.** Bên bán có 20, trả phí đăng còn 18. Người mua có 160, thanh toán 100 còn 60. Bên bán nhận 95 thành 113. Hai ví còn 173, phí hệ thống 7, bằng tổng 180 lúc đầu. Người mua sở hữu đúng một lô trong kho hoặc ngăn chờ.
2. **Giá bị vượt.** A có 150, dẫn 100 nên khả dụng 50. B có 200 đặt 110, B còn 90 khả dụng, giữ 110. A được trả đủ 100 và có 150 khả dụng. Khi chốt, 110 tách thành 104 cho người bán và 6 phí. Không thu phí hai lần nếu xử lý lại.
3. **Đổi ngang bị hủy.** A và B mỗi bên có ba phôi và 10 đồng. Giữ hai phôi mỗi bên và tiền phí khi lập đề nghị. Một bên rời bến trước khi xác nhận lần cuối. Mỗi bên lại có ba phôi và 10 đồng. Không còn khoản giữ hoặc vật phẩm mới trong ngăn chờ.

**Đối chiếu mỗi ngày.** Tổng đồng khả dụng, đang giữ và chưa nhận cuối kỳ bằng tổng đầu kỳ cộng phát qua đơn, trừ phí và chi tại NPC, cộng hoặc trừ bút toán bù đã duyệt. Trao giữa hai người làm thay đổi chủ, tổng bằng 0. Với từng vật, tổng đầu cộng nguồn hợp lệ trừ lượng tiêu phải bằng tổng ở mọi vị trí. Một ID không thể vừa ở kho vừa đang giữ. Với lô tách hoặc nhập, lưu quan hệ nguồn và giữ nguyên tổng lượng cùng trạng thái khóa.

Ví dụ 100 tài khoản làm đủ sáu đơn phát 30.000 đồng/tuần. Nếu có 200 tin giá 100 đều bán được thì phí thu 1.400, còn 28.600 trước chi NPC. Nếu chỉ tiêu thêm 6.000 thì cung ròng tăng 22.600. Đây là tình huống cảnh báo lạm phát. Thử giảm phát, thêm mẫu trang trí tự chọn và đo lại, không lấy giá đấu thành bằng chứng duy nhất.

## 6. Cách kiểm chứng trước khi chốt thông số

| Thí nghiệm đề xuất | Cách làm | Ngưỡng quyết định |
| --- | --- | --- |
| Tăng trưởng và công thức | Bảng tính theo từng phần thưởng, qua các mốc −1, đúng mốc, +1, nhân vật cũ, số dư rất lớn, cùng giao dịch gửi lại | Không cấp trùng mốc, không âm, không tràn số. Đủ tiền và đường solo cho mọi mốc sức mạnh |
| Phá cảnh và phần dư | [Bộ ca C01–C10](realm-progression.md#tests), ba ải ở cả chế độ hoãn và qua ngay, mở lại sau chuyển đổi | Mọi XP đã kiếm được giữ nguyên. Quyền rèn không mất vì hoãn phá. Không chứng nhận chiến thắng từ dữ liệu chuyển tiếp |
| Chuyến dài | Mở rộng mô phỏng hiện hữu tới tương đương 180 ngày và kiểm tra thêm mốc 365. Có người nghỉ, chỉ đi nghề, kẹt hồ, hụt cổng, thắng nhanh, chết nhiều và đổi đồ giữa chừng | Báo phân vị 10/50/90 cho số phút tới mỗi mốc, số chuyến chưa nhận gì hữu ích và số dư. Cảnh báo khi trung vị lệch mô hình trên 20% |
| Chọn lối chơi | Ghép cặp cùng võ cảnh, khoảng tu vi, bộ và thời gian, đổi thứ tự tuyến. Tách solo, tổ, phụ bản và tự săn. Tính cả thời gian di chuyển và chuẩn bị | Lệch XP trên 10% hoặc tro trên 15% giữa hai tuyến chủ động thì phân tích thời gian chờ, công hụt và nguồn thưởng |
| Giá trị một phiên | Quan sát người mới và người đã đạt trần. Hỏi cần làm gì tiếp, hiện thiếu gì và có thể làm solo ở đâu | Mục tiêu 10/12 người tự tìm được việc tiếp theo trong 30 giây. Nếu trượt, chỉnh ghim và văn bản trước khi thêm việc |
| Lạm phát | Mô phỏng thị trường tách biệt với hoạt động thấp, bình thường, người tích trữ và giao dịch vòng. Tính cung ròng trên tài khoản hoạt động, giá giỏ hàng và tỷ lệ bán | Đối soát tuyệt đối. Khi mỗi mặt hàng đủ 30 giao dịch độc lập/tuần, giá giỏ tăng trên 15% hai tuần liên tiếp là tín hiệu điều tra, không tự sửa giá |
| Quay lại | Theo dõi nhóm có đồng ý đo ở ngày 1/7/30/90/180. Tách người mới, người quay lại, solo, nhóm và thiết bị | Báo cả tử số và mẫu ban đầu. Loại nhân vật kiểm thử, phân biệt thời gian tự động. Không suy từ 12 người ra tỷ lệ giữ chân toàn game |

### Các giới hạn, đo lại ngày 30/12/2026

Máy i5-12400F, 12 luồng, node v24.22.3. "Trước" là bản `773afe0f`, "sau" là bản đã đổi [Bày Trận, Liên Hoàn](classes.md#thu-nhập-ở-thế-giới-mở), [Lưỡi rộng](#luoi-rong) và [ba món của thủ lĩnh](#relics). Kết quả của máy đấu lặp lại đúng từng số khi chạy cùng hạt giống. Chưa có người thật đo.

| Giới hạn | Trước | Sau | Lệnh trong `scripts/verify` và số lượt |
| --- | --- | --- | --- |
| Ba lớp cách nhau tối đa 10% tu vi mỗi giờ | Một mình 12,3%, nhóm hai 11,7% | Một mình 9,5%, nhóm hai 5,4%. **Nhóm bốn cùng lớp chưa đạt: 18,9–27,7%** | `world-balance.mjs --classes`, 60 chuyến mỗi ô. [Bảng và đề xuất](classes.md#thu-nhập-ở-thế-giới-mở) |
| Hai đường của Kiếm Sĩ, mọi cờ hành trình bật, cách nhau tối đa 10% | Tu vi 9,0% một mình, 6,2% nhóm hai, 1,5% nhóm bốn. Tro 3,8%, 1,4%, 1,6% | Như trước | `world-balance.mjs`, 60 chuyến mỗi nhóm |
| Như trên, chỉ mở `realm,gear,jobs,stature` | | Tu vi 9,0%, 4,7%, 0,4%. Tro 3,8%, 1,4%, 1,6% | Thêm `--features=realm,gear,jobs,stature` |
| Người mới qua cảnh I và II như cũ | Vào II sau 28 phút (rừng) và 29 phút (cổng). Vào III sau 382 và 357 phút | Như trước | Như hai dòng trên, đi một mình |
| Ải săn trên hơn ải dưới tối đa 15% | 10,5%, cao nhất 1.046 tu vi mỗi giờ | 10,5%, cao nhất 1.046. Mặc Giữ Than và Song Đăng: 10,8% và 1.064 | `world-hunts.mjs`, 6 số ải, ba lớp, tổ 1, 2, 4 |
| Phụ bản tối đa 1.122 tu vi mỗi giờ | 1.120 | 1.120. Lò 1.120, Điện 1.102, Hồ ly 787, Rồng 770, Vạn Cốt 762 | `world-dungeons.mjs`, có và không có hai bộ `ember,twin`, `ferry,bell` |
| Mọi nguồn cộng lại tối đa 2.000 lực chiến | 1.929 | 1.929 | `tests/world/stature.test.ts` |
| Chín ô của Võ Đài trong 45–55%, yếu hơn 10% vẫn thắng ít nhất 25% | 47–53%, ít nhất 26% | Như trước | `world-duels.mjs --skills --games=4500 --gaps=2000 --strict`, 44 phút |
| Tầng trung vị của ba lớp trong Tháp cách nhau tối đa 10% | | Người mới 7,1%, người khá 0%, người giỏi 3,7% | Trên `main` `50a3fc63`: `tower-balance.mjs --runs=192 --from=80000`, riêng người giỏi `--runs=768` |
| Tro của Tháp và Võ Đài cộng lại tối đa 210 mỗi ngày | 210 | 210 | `DAILY_ASH` trong `src/tower/rewards.ts`, máy chủ cắt phần vượt. `tests/world/books.test.ts` |
| 300 giây đánh liên tục: 95% khung hình tối đa 20 ms ở mức vừa, 33,3 ms ở mức thấp. Bộ nhớ không phình sau 30 phút | | Mức thấp đạt cả ba chế độ, 19,4–22,7 ms. Mức vừa đạt khi máy còn rảnh một nửa: 17,9 ở Thế Giới Mở, 17,8 ở Võ Đài, 18,5 ở Tháp. **Vượt khi việc khác chiếm hơn 70% máy**, tới 36,3 ms. Từ phút 5 tới phút 30 trang giữ thêm 0,6 MB ở Võ Đài và 1,6 MB ở Thế Giới Mở | [Số đo từng lượt](../web-perf-report.md) |
| Người chơi theo “Việc kế” không quá 14, 13, 7, 6 buổi liền mà không có gì mới, khi chơi 10, 20, 40, 60 phút mỗi ngày | 28, 9, 5, 4 | 10, 10, 5, 4 | `world-years.mjs`, 5 hạt giống mỗi nhịp, 365 ngày. Máy đấu trong lệnh này không biết cửa của ba thủ lĩnh Tháp nên cứ vào lại Điện Vọng Chuông. Sửa lệnh, không đổi luật chơi |
| Áo, ngọc không làm ai nhanh hơn 5% | 10,2% | 4,4% trước một thủ lĩnh, 3,1% trong rừng trúc | `world-relics.mjs`, xem [mục áo và ngọc](#relics) |

- **Tháp, người giỏi:** 192 lượt đầu cho 12,0%, vì tầng trung vị của Võ phu rơi vào 25. Thêm 576 lượt nữa thì thành 27, 28 và 28. Trung bình Võ phu thấp hơn Kiếm Sĩ 6%. Không số nào của Tháp bị đổi ở đây.
- **Phụ bản và ải săn** đi sát trần 1.122 từ trước. Số nào của đòn đánh tăng thêm thì chạy lại hai lệnh đó.

### Đối chiếu số học của đề xuất ngày 27/12/2026

Đã kiểm tra riêng bảng số, ngoài game. Quét từng số nguyên từ 0 tới 328.500 tu vi, tương ứng tối đa 365 buổi săn một giờ theo tốc độ chuẩn. Ở mỗi giá trị, xét mọi số cửa đã chốt hợp lệ theo thứ tự, từ 0 đến số cửa đã đủ tu vi. Cả **1.161.004** tổ hợp đều khôi phục đúng tổng ban đầu từ mốc và tiến độ, từ ngưỡng cửa và phần giữ, hoặc từ 108.000 cộng số dấu nhân 3.000 và phần dư. Khi tăng số cửa đã chốt tại cùng tổng, kết quả không lùi cảnh. Đã đối chiếu cả tám mốc cũ với [build.ts](../../src/world/build.ts).

Những ca trên bảng kiểm thử vẫn cần làm khi triển khai. Kết quả mô phỏng số học không thay thế thử nghiệm người thật, kiểm thử giao dịch hoặc đo tải. Mọi lần chỉnh giá ghi phiên bản, ngày hiệu lực, lý do và cách trả về cấu hình trước. Giữ nguyên đơn và giao dịch đã chốt theo giá của phiên bản cũ.
