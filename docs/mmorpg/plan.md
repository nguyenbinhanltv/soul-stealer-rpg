# Hồn Kiếm · Kế hoạch thế giới mở MMORPG

**Giai đoạn tiếp theo sau bản mời trên K3s** · [Thiết kế đầy đủ 10 nhóm tính năng](expansion-plan.md#scope) · [Nhịp cày năm đầu và giá rèn](expansion-balance.md#pace) · [Lộ trình E01–E34 và V01–V06](expansion-delivery.md#realms). Các đề xuất này chưa được triển khai.

**Chơi trên điện thoại** · [Ưu tiên ngang ở sân hồ và thế giới mở](expansion-plan.md#mobile). Yêu cầu xoay khi bắt đầu chơi, giữ điều khiển cảm ứng và cho phép xoay thủ công khi trình duyệt giới hạn.

**Bổ sung về cấp nhân vật** · Đề xuất mới dùng [10 võ cảnh, 3 lần phá cảnh và 9 lớp phát triển](realm-progression.md) từ Nhập Môn đến Quy Chân, giữ tu vi và quyền của kiếm sĩ cũ. [Nghiên cứu truyện và các bản phim Kiếm Lai](kiem-lai-research.md) giải thích các lựa chọn. Khi triển khai phần mở rộng, dùng [bảng tu vi mới](expansion-balance.md#realms) thay cho mốc cấp số trong kế hoạch lịch sử bên dưới.

> **Đã có bản thử trên web.** [Vào Bến Đèn và xem điều khiển](operations.md) · [Đối chiếu M01–M23, kết quả và phần chưa kiểm chứng](playtest.md#checklist). Các mốc thời gian và công thức dưới đây là giả thuyết lúc lập kế hoạch. Bản chơi hiện tại cho 1 XP mỗi quái thường và ít nhất 1 tro mỗi 5 quái. Để học gốc cần 40 XP, để nối chiêu cần 180 XP và 36 tro. Quỷ Môn vẫn cho 60 XP và 12 tro khi đủ công.

**Tối nay có 20 phút để luyện phản đòn?** Chọn Phản Kiếm ở Bến Đèn, theo lối tre đánh tám xác chết đuối để mở `focus`. Nếu nghe chuông, sang Quỷ Môn đỡ đòn cho người đang phá cửa. Nếu cổng vừa vỡ, tiếp tục săn trong rừng. Cả hai đường đều đủ để về bến học `riposte` ngay tối nay. Ngày mai, thử giữ máu bằng phản đòn thay vì lùi ra chờ hồi phục, rồi quyết định có đổi sang lối lướt kết liễu hay không.

**Đề xuất đầu tư** — Làm một vùng chung có hai đường săn trước. Chỉ mở vùng thứ hai sau khi đo được người chơi sử dụng chiêu vừa học, chủ động đổi tuyến và giữ được tiến trình qua mất kết nối. Bản đầu ưu tiên PvE trên web, chơi đơn được, gặp người lạ ngay trong vùng. Các địa danh mới, phần thưởng, thời gian, sức chứa và chi phí bên dưới là giả thuyết thiết kế, trừ phần ghi rõ lấy từ mã hiện tại.

[Chuyến săn](#hunt) · [Bản đồ](#map) · [Nhân vật](#build) · [Kinh tế](#economy) · [Kiến trúc](#architecture) · [Dữ liệu](#data) · [Lộ trình](#roadmap) · [Nghiệm thu](#tests) · [Quyết định](#decisions)

<a id="hunt"></a>
## 1. Một chuyến săn từ lúc vào game đến khi đăng nhập lại

Mẫu cho một kiếm sĩ mới, chỉ có trang bị khởi đầu, đã vào được tài khoản thử nghiệm. Mỗi mốc dùng đồng hồ của người chơi. Người chơi có thể quay về bất cứ lúc nào, không có đồng hồ đếm ngược kết thúc lượt.

| Phút | Người chơi làm gì | Phản hồi cần thấy |
| --- | --- | --- |
| 0–1 | Từ màn hình chính chọn **Thế giới mở**, tạo kiếm sĩ, chọn mục tiêu Phản Kiếm tại lò rèn. | Thấy bóng người khác ở bến, hai đường trên bản đồ và dự báo “8 quái để học Focus · 36 tro để rèn Riposte”. |
| 1–2 | Đi qua đèn đá tới cửa rừng. Thử chém một cây tre, quan sát dải báo hướng đổ. | Kiếm vẽ một vệt mực hướng ra khỏi bến. Có thể đổi mục tiêu sang Lướt Kiếm mà không tạo lại nhân vật. |
| 2–5 | Đánh hai cụm bốn con trong hai phút, dành một phút chuyển bãi, thử đỡ đúng lúc và chạm bia đá. | Đủ 40 XP và ít nhất 8 tro. Chọn `focus` tại bia khi đã thoát giao tranh. Vòng đỡ tiếp theo rộng hơn sau một lần đỡ chuẩn. |
| 5–13 | Săn thêm 28 quái trong bảy phút, dành một phút di chuyển giữa các bụi tre. Dụ quái vào đường tre đổ, dùng phi kiếm kết liễu. | Tổng 180 XP, ít nhất 36 tro. Lò rèn sáng trên bản đồ. Người bận đã có thể về ngay. |
| 13–14 | Nghe chuông, nhìn trạng thái Quỷ Môn rồi rẽ qua bờ đông. Nếu không kịp, ở lại Trúc Lâm. | Thấy thời gian cổng còn mở, số người đang đánh, đường về ngắn nhất. Không phải đứng chờ. |
| 14–17 | Một người lạ dùng Phá Sơn đánh cửa. Ta chặn xác chết đuối, phản đòn và đánh vào cửa lúc hở. Hoặc săn thêm 12 quái nếu đi đường rừng. | Cổng vỡ cho 60 XP và 12 tro mỗi người đủ điều kiện. Đường rừng cũng kết thúc ở 240 XP. Bảng thưởng giải thích từng khoản. |
| 17–18 | Hạ cầu trúc từ đầu xa, về bến, chạm đèn để hồi đầy máu. | Đường tắt đã lưu. Hồn chiến đấu tan, XP và nguyên liệu vẫn còn. |
| 18–19 | Dùng 36 tro mở ô kỹ năng thứ hai, ghép `focus → riposte`. | Tại lò có bản xem trước “Đỡ chuẩn hồi 2 HP”, số dư sau rèn và nút thử lại. |
| 19–20 | Thử trên hình nhân mô phỏng cùng đòn cào, thoát và vào lại. | Thấy HP tăng sau đỡ chuẩn, hai ô kỹ năng và số tro còn lại đúng như trước khi thoát. Hình nhân không cho thưởng. |

**Điều cần học từ bản thử** — Nếu người chơi chỉ nhìn số XP, hãy sửa phản hồi của chiêu. Nếu họ nhận ra mình có thể đứng lại đỡ thêm một đòn thay vì bỏ chạy, mới tăng chiều dài hành trình.

<a id="map"></a>
## 2. Một vùng chung quanh Bến Đèn

### 2.1. Địa hình và nhịp xuất hiện

Sơ đồ chỉ thể hiện kết nối. Vùng đầu trải trên mặt XZ khoảng 320 × 240 m. Từ bến nhìn thấy tán tre và mái cổng. Có thể đi ngang hai bãi, không qua menu chọn phòng, không tải lại cảnh khi rẽ nhánh.

```text
               Bia đá ─── Trúc Lâm phía bắc (A) ──┐
                │              │                   │
Bến Đèn ─── Cửa rừng           Lạch cạn             ├── Đầu cầu xa
   │            └──── Bờ chuông ─── Quỷ Môn (B) ───┘        │
   └────────────────── Cầu trúc mở từ đầu xa ──────────────┘
   └── Bến Vong Thuyền → Băng Hồ (P3)
```

| Nơi | Bố trí và thời gian mục tiêu | Luật |
| --- | --- | --- |
| Bến Đèn | Vùng an toàn bán kính 24 m. Chạy 180 m đường mòn tới cửa rừng mất khoảng 30 giây ở 6,4 m/s, dự trù thêm 30 giây xem hướng và thử tre. | Cấm quái, đạn và sát thương xuyên ranh. Đèn, lò rèn, kho và hình nhân ở gần nhau. |
| Cửa rừng và Trúc Lâm | 6 cụm cách nhau 28–45 m, mỗi cụm 3 Husk và 1 Wisp. Có thể vòng lại. Hồi từng con sau 75 giây, báo trước 2 giây. | Phát hiện trong 10 m, đuổi tối đa 23 m từ ổ. Mất mục tiêu 5 giây thì về, hồi máu và xóa đóng góp cũ. |
| Bờ chuông | 3 cụm bốn quái như trên, đi qua lạch mất 20–35 giây. | Có thể săn khi chờ cổng. Cụm thường tách khỏi đám do cổng gọi. Khi từ 6 người hoạt động quanh một bãi suốt 30 giây, mở thêm hai vị trí dự phòng, mỗi vị trí bốn con. |
| Quỷ Môn | Sân bán kính 22 m, trụ đèn ở rìa. Tối đa 6 xác chết đuối do cổng gọi cùng lúc. | Quái cổng chỉ ở trong sân. Khi số người giảm, ngừng bổ sung quái dự phòng, không xóa quái đang đánh. |
| Cầu trúc | Mở từ phía ngoài cho từng nhân vật. Đường về 140 m thay cho 300 m vòng bờ, tiết kiệm khoảng 25 giây chạy thẳng. | Lần đầu cho 60 giây gồm hạ cầu và về bến. Không được dịch chuyển thoát giao tranh qua bản đồ. |

Quái thường có tên và đòn quen thuộc. Điểm xuất hiện đặt ngoài vùng đứng của người chơi, không hồi đè lên chân. Khi chết, chờ 8 giây rồi chọn bến hoặc bia đã chạm, hồi 70% HP tại bia, miễn sát thương 3 giây hoặc tới khi đánh. Không trừ XP, không rơi đồ. Chạm đèn bến hồi đầy. Rời bãi không đặt lại cổng, cây hay giờ hồi quái. Khi vùng trống, lưu các hạn theo giờ máy chủ và bỏ qua mô phỏng không cần thiết. Không sinh thưởng trong lúc ngủ.

### 2.2. Hai cơ chế làm đường đi khác nhau

**Tre là vũ khí dùng chung.** Mỗi bụi có 3 thân. Đòn chém đầu tiên hợp lệ đặt hướng đổ, chủ đòn và thời điểm chạm sau 0,8 giây. Người chơi chặt chỉ gây sát thương lên quái. Từ P2, tre bị Brute xô có dải sọc cảnh báo 1,2 giây và có thể trúng cả hai phía. Hai nhát cùng tick chỉ đốn một lần theo thứ tự ID. Tre mọc lại sau 45 giây. Lướt sát thân còn đứng giúp đổi hướng, không tự sinh XP. Kiểm tra thao tác này trước khi thêm thưởng tốc độ.

**Cổng là điểm hẹn.** Sau khi nghỉ đủ 4 phút, cổng chờ người đầu tiên tới sân. Chuông vang 15 giây rồi trận bắt đầu. Bản đồ báo “sẵn sàng”, “đang gọi”, “đang đánh” hoặc giờ trở lại. Trong giao tranh, cửa hé sau cảnh báo 1 giây, mở 3,8 giây, khép 0,7 giây, nghỉ 3 giây. Khi đóng chỉ nhận 20% sát thương. Bốn lần Phá Sơn đánh trúng khi đóng phá khóa, không tự kết thúc sự kiện. Đây là biến thể của `GATE` và `updateGate`.

- Mục tiêu trận thường 150–180 giây, thất bại ở 240 giây, hết giờ cũng nghỉ 4 phút. Nếu mọi người rời sân, đồng hồ vẫn chạy. Không thưởng khi hết giờ. Hồn từ lính cổng được giữ tới khi thắng, tối đa 12 hồn tạm cho mỗi người đủ điều kiện.
- Mẫu P1 dùng 3 lớp phong ấn. Mỗi lớp cần ít nhất một lần phá thế bằng phản đòn, phá khóa hoặc đánh trúng cửa mở đủ ba lần. Một người hoàn thành được cả ba. Dựng HP thử theo `HP = D × 150 × (1 + 0,65 × (n − 1))`, với `D` là sát thương/giây thực lên cổng của người chơi đơn, đã tính lúc né và cửa đóng. Đo D ở P0/P1, ví dụ 20 cho 3.000 HP khi solo. Mỗi lớp sở hữu một phần ba ngân sách HP. Muốn hạ lớp phải vừa đủ sát thương vừa thỏa điều kiện phá thế. `n` là số người hoạt động, từ 1 đến 20. Chốt lại ở đầu mỗi lớp, chỉ đổi HP lớp chưa đánh, không hồi máu lớp đang đánh.
- Người đến muộn thấy lớp còn lại, đòn sắp tới và phần đóng góp còn thiếu. Không ép chờ một lượt mới. Cho phép đỡ giúp bằng cách chặn quái đang đuổi người khác. Khi đông, giữ trần lính, giãn thời điểm tung đòn, không nhân số vùng sát thương theo số người.

**HUD và điều khiển.** Dải trên cùng chỉ hướng, chuông và khoảng cách. Một dòng cạnh lò ghim mục tiêu như “28/36 tro · còn 8”. Trong sân thay bằng “2/3 nhịp hỗ trợ · còn 52 giây”. Vòng đỡ của bản thân luôn hiện trên hiệu ứng, dùng hình và nhịp chớp kèm màu. Giảm sáng kiếm đồng đội, ẩn số sát thương của người khác. Giữ vùng ngón cái cho lướt, chém, phóng kiếm. Chạm đèn hoặc giữ nút tương tác 0,4 giây để xác nhận, tay cầm và bàn phím dùng cùng lệnh. Mở bản đồ không dừng cuộc đánh.

### 2.3. Đường dài sau chuyến đầu

- **P2 · Tổ đội 2–4 người.** Chạm tên để mời, chấp nhận rõ ràng. Đánh dấu bằng ba tín hiệu “đến đây”, “nguy hiểm”, “về bến”, không cần chat tự do. Cả nhóm thấy mục tiêu ghim và tiến độ riêng từng người. Người rời nhóm giữ phần đã kiếm, quyền dẫn đường chuyển cho người vào sớm nhất. Hỗ trợ người lạ dùng cùng luật thưởng với người trong nhóm.
- **P3 · Ba đèn dẫn lối.** Sau khi mở cầu, người giữ bến giao tìm đèn trong bụi tre, cứu đèn thứ hai ở Quỷ Môn và cắt đèn cuối bên Vong Thuyền. Mỗi bước lưu riêng. Có thể thay bước cổng bằng bảo vệ hai đoàn đèn đơn trên bờ khi vắng người. Thuyền đưa tới Băng Hồ. Mùa đông phải dụ cú nện làm nứt mặt băng, mùa khác dùng cầu đá nổi để tới cùng miếu.
- **P3 · Trở về gọi bạn.** Kích chuông ở miếu mở đường tắt hai chiều và mở cuộc săn Thạch Vệ tại bến cũ. Người kỳ cựu giúp một kiếm sĩ lần đầu qua miếu nhận nét mực trang trí, tối đa một lần mỗi tuần cho tài khoản hướng dẫn. Có đường tự luyện lấy cùng trang trí. Không cộng sức mạnh, không giới hạn số chuyến săn mỗi ngày.


<a id="build"></a>
## 3. Nuôi một kiếm sĩ trong 30 ngày

### 3.1. Thứ gì theo nhân vật về nhà?

| Phạm vi | Trong khi chơi | Chết, đổi vùng, thoát |
| --- | --- | --- |
| Giao tranh | HP, trạng thái đỡ, nhịp combo, nhiệt huyết, hồn bay, hồi chiêu | Chết xóa trạng thái ngắn. Chuyển vùng chỉ ngoài giao tranh, giữ HP và hạn hồi chiêu. Đăng nhập lại đọc HP đã lưu hoặc hồi sinh tại bia nếu đã chết. |
| Chuyến săn | Hồn hồi máu và nuôi phi kiếm. P1 khởi đầu bằng hai kiếm bậc I, mỗi 12 hồn nâng một kiếm đang có, ưu tiên bậc thấp, tối đa III. | Về bến, chết, chuyển vùng hay kết thúc phiên sẽ đặt lại bậc tạm. Mất mạng ngắn giữ nhân vật và bậc ở vùng tối đa 30 giây. |
| Nhân vật trên máy chủ | XP tích lũy, cấp và cảnh giới, thông thạo từng họ kiếm, kỹ năng đã mở, tro, ấn, vũ khí, bùa, bộ đã chọn, cầu và nhiệm vụ | Ghi ngay theo giao dịch. Không mất khi chết, chuyển vùng hoặc đăng xuất. Cộng hưởng tính lại từ hai món đang đeo. Không lưu hệ số đã nhân. |
| Lượt cũ và hồ sơ cục bộ | `rank`, `tempered`, sen, lời thề theo lượt gốc. Kiếm Đường, sổ quái, preset, bản ghi và điểm cũ theo luật riêng. | Giữ nguyên. Trải nghiệm online không gọi `finishSchool`, không cộng điểm bảng xếp hạng, không đọc vật phẩm từ bản sao lưu. |

**Hai loại phần thưởng phải nhìn khác nhau.** Hồn bay màu lam hồi máu và nuôi kiếm trong chuyến. Khởi điểm thử một hồn cho Husk, hai cho Wisp như thông số trong `src/game/config.ts`. Mỗi người có công nhận hồn riêng, không tranh nhặt. Tro rèn có biểu tượng túi và số dư đã xác nhận, không cần chạy nhặt. Khi qua ranh bến, báo “Bậc kiếm tạm sẽ tan · đã cất 57 tro”. P1 cho chọn hai trong ba họ Nguyệt Đao, Kinh Lôi và Phá Sơn ở lò. Giữ chém tự động, chém chủ động, lướt, đỡ và phóng kiếm. Để hợp nhất sáu kiếm, đại chiêu diện rộng, quà giữa đợt và hiệu ứng làm chậm toàn sân ở chế độ cũ trong P1.

**Vì sao tách đường cong XP?** `src/storage/school.ts` tính `schoolResult = min(100, kills + 2 × perfects + 5 × bossKills)` theo mỗi lượt rồi `finishSchool` ghi cục bộ. `src/game/schoolBuild.ts` cho `mastery = min(4, floor(xp/25))` và `points = 2 + mastery`. Với 48 quái, 6 lần phòng thủ chuẩn, 0 boss mỗi 20 phút, một lượt cho 60 XP. Trần 100 XP đến sau khoảng 33 phút 20 giây nếu cộng đều, hoặc cuối lượt thứ hai ở phút 40 nếu chỉ chốt khi rời lượt. Sáu điểm đủ mua cả sáu kỹ năng giá một điểm. Đây là phép thế số theo nhịp săn giả định, không phải số đo người chơi Kiếm Đường.

### 3.2. Cấp mở lựa chọn, luyện kiếm mở cách dùng

Bảng sau là mục tiêu P2 khi có đủ hệ thống. Giả định 40 phút/ngày, 2 chuyến/ngày, mỗi chuyến 240 XP. XP cộng dồn, chỉ tiêu tro một lần cho từng công thức. Không khóa theo ngày, không giảm tiến trình nếu nghỉ. P1 chơi được đến cấp 3, tiếp tục tích XP và vật liệu cho lần mở nội dung kế tiếp.

| Mốc | XP dự kiến | Cấp và ngưỡng XP tối thiểu | Việc mới làm được | Tro cần chi thêm |
| --- | ---: | --- | --- | ---: |
| 5 phút | 40 | 2 · 40 | Chọn `focus` hoặc `pursuit`. Cấp 1 bắt đầu ở 0 XP. | 0 |
| 20 phút | 240 | 3 · 180 | Mở ô thứ hai, nối `riposte` hoặc `flow`. | 36 |
| 40 phút | 480 | 4 · 480 | Chọn rèn vũ khí Sun để đánh mạnh hoặc Rain để ra chiêu nhanh. | 60 |
| 2 giờ, 6 chuyến | 1.440 | 5 · 1.200 | Ghép bùa cùng bộ để cộng hưởng hoặc khác bộ để đổi ưu tiên. Mở preset thứ hai. | 120 |
| 7 ngày, 14 chuyến | 3.360 | 6 · 2.880 | Đột phá lần một. Mở ô thứ ba, có thể lấy `anchor` để chịu đòn hoặc học gốc nhánh kia. | 240 |
| 14 ngày, 28 chuyến | 6.720 | 7 · 6.000 | Đột phá lần hai. Đổi biến thể đường kiếm, thử lối phá thế hoặc khống chế. Mở preset thứ ba. | 480 |
| 30 ngày, 60 chuyến | 14.400 | 8 · 12.000 | Đạt trần sức mạnh cơ bản, chọn thử thách thuần thục từng họ kiếm, mở nét mực và tư thế chào riêng. | 960 cho bộ trang trí đầu tiên, tùy chọn |

Ở nhịp chuẩn, cấp 8 có thể đến ở chuyến 50, tức ngày 25. Còn năm ngày trong mẫu để hoàn thành thử thách. Hết cấp vẫn có thể đổi vũ khí, luyện họ kiếm khác, săn thành tích không trúng đòn và giúp người mới. Không đặt lại trang bị theo mùa. Ngưỡng mua trọn các dòng đến ngày 7 là 456 tro, thấp hơn mức sàn 672 tro của 14 chuyến chuẩn. Nếu chơi 20 phút/ngày thì các mốc theo số chuyến tới muộn gần gấp đôi.

**Thông thạo phi kiếm P2.** Mỗi quái thường đủ điều kiện cho tối đa một điểm họ kiếm nếu phi kiếm đó trúng đích hoặc khắc chế thành công. Chỉ tính họ đầu tiên có tác dụng, không cộng theo số hit. Phá cổng đủ công cho 12 điểm vào họ kiếm đóng góp nhiều nhất nếu có. Với 24 điểm/chuyến, mốc 48, 240 và 960 điểm đến sau 2, 10 và 40 chuyến chuyên luyện. Mốc đầu mở bài tập riêng. Mốc hai mở lựa chọn phân phối kiếm tập trung hoặc chia mục tiêu. Mốc ba cho hiệu ứng nét mực sau khi vượt bài tập, không nhân sát thương. Ví dụ Nguyệt Đao chặn đường xác chết đuối, Kinh Lôi ngắt Wisp, Phá Sơn đánh khóa cổng. HUD báo riêng XP nhân vật và thông thạo, tránh để người đổi kiếm tưởng bị mất XP.

### 3.3. Cùng một Husk, hai cách thắng

Dùng hình nhân bắt chước Husk 66 HP, kiếm sĩ 90/120 HP, không cộng hưởng, không bùa, không đánh sườn, không tăng nhiệt huyết giữa các lần thử. Đặt lại trạng thái trước mỗi ca. Tên kỹ năng và các biên tick lấy từ `src/game/schoolBuild.ts`, `src/game/schoolCombat.ts`, `src/game/player.ts` và `src/game/parry.ts`.

| Nhánh | Trước khi học | Sau khi học | Cái giá của lựa chọn |
| --- | --- | --- | --- |
| `focus → riposte` | Đỡ ở tuổi 8 tick, trong cửa đỡ thường nhưng ngoài ngưỡng chuẩn 7 tick. Sát thương `15 × 2 × 1,2 = 36`, Husk còn 30 HP. | Sau một lần đỡ chuẩn đã kích Focus, tuổi 8 nằm trong ngưỡng 9. Gây `round(36 × 1,35) = 49`, Husk còn 17 HP. Riposte nâng HP từ 90 lên 92. | Đòi hỏi đọc đòn, lần đầu vẫn phải đạt 7 tick. Đứng sai hướng tiếp cận hoặc bấm liên tục có thể lỡ nhịp. Không tự hồi khi đánh cửa. |
| `pursuit → flow` | Kiếm đã tuốt, không có combo. Nhấn sau khi lướt kết thúc 8 tick, quá hạn 6, ra nhát đầu. | Hạn nối là 12 tick nên vào nhát thứ ba. Trúng đích hoàn 0,4 giây hồi lướt, nếu còn 0,3 giây thì lướt lại được ngay. Trượt mục tiêu thì không hoàn. | Áp sát tốt, phải chọn hướng để tránh lướt vào dải gió. Không có hồi máu từ đỡ chuẩn. |

Giới hạn ba ô hoạt động, mỗi kỹ năng chiếm một ô. Phải mang kỹ năng gốc mới gắn được nhánh sau. Mở ô vĩnh viễn, đổi nhánh và hoàn điểm miễn phí tại bến, không hoàn tro đã rèn đồ. Bia đầu cho chọn gốc miễn phí lần đầu. Thử miễn phí trên hình nhân trước khi rèn. Đổi preset khi ngoài giao tranh tại bến, không xóa hồi chiêu.

**Thứ tự tính chỉ số.** Dùng phép tính thuần `stat` và `resolveBuild` sau khi kiểm tra danh mục và quyền sở hữu. Ví dụ Sun + Coal của bộ Dawn cho `108 × 1,16 = 125,28`, qua ngưỡng mềm 115 còn 120,14, dưới trần 125. Rain (ID `mist`) + Pearl của Mist cho tốc độ `108 × 1,08 = 116,64`, còn 113,32 sau ngưỡng mềm 110, cộng 14 HP. Giữ một lần nhân chỉ số vũ khí lên katana, chốt khi ra đòn. Phi kiếm chốt bậc và hiệu ứng riêng lúc phóng. Không nhân tiếp `lastingPower` của lượt thường hoặc cộng hưởng từ tổng bậc tạm. Cấp và cảnh giới chỉ mở ô, không thêm một hệ số sát thương nữa.


<a id="economy"></a>
## 4. Tính nhịp cày và chia thưởng

### 4.1. Mô hình một chuyến

Tất cả tham số ở đây là giá trị khởi điểm để thử. Đơn vị đếm là quái **đủ điều kiện nhận thưởng**. Một quái thường cho 5 XP, 1 tro chắc chắn, 25% thêm 1 tro. Mỗi 12 quái tích lũy qua các chuyến cho một lần thử ấn hiếm với xác suất 10%. Một cổng thành công cho 60 XP, 12 tro và một lần thử ấn với xác suất 25%. Không tính lính cổng vào 12 quái.

| Thành phần, phút | A · Trúc Lâm | B · Quỷ Môn |
| --- | ---: | ---: |
| Chọn mục tiêu, ra bãi | 2 | 2 |
| Đi giữa các cụm và dừng ở bia | 2 | 2 |
| Đánh quái thường, trung bình 4 con/phút | 12 | 9 |
| Tìm cụm tiếp theo hoặc xem chuông, đi tới cổng và chờ | 1 | 1 |
| Đánh cổng | 0 | 3 |
| Về bến, rèn, thử chiêu và vào lại | 3 | 3 |
| **Tổng** | **20** | **20** |

Gọi `K = floor(phút đánh thường × tốc độ hạ quái × hệ số tiếp cận bãi)`, `G` là số lần phá cổng đủ điều kiện. Khi đó `XP = 5K + 60G`, `tro tối thiểu = K + 12G`, `tro kỳ vọng = 1,25K + 12G`. XP/giờ trong bảng là ba chuyến cùng mẫu, đã tính thời gian về bến.

| Tình huống | K, G | XP/chuyến | XP/giờ | Tro sàn / kỳ vọng | Chuyến đủ ô thứ hai ở mức sàn |
| --- | --- | ---: | ---: | ---: | ---: |
| A bình thường | 48, 0 | 240 | 720 | 48 / 60 | 1 |
| B bình thường | 36, 1 | 240 | 720 | 48 / 57 | 1 |
| A hạ nhanh hơn 30% | 62, 0 | 310 | 930 | 62 / 77,5 | 1 |
| B hạ nhanh hơn 30% | 46, 1 | 290 | 870 | 58 / 69,5 | 1 |
| A đông gấp đôi | 36, 0 | 180 | 540 | 36 / 45 | 1 |
| B đông gấp đôi | 27, 1 | 195 | 585 | 39 / 45,75 | 1 |
| B thất bại, đủ 36 quái | 36, 0 | 180 | 540 | 36 / 45 | 1 |
| B vừa đông vừa thất bại | 27, 0 | 135 | 405 | 27 / 33,75 | 2 |

Hai hàng cổng thất bại giả định hết khung 20 phút mà chưa nhận công, chẳng hạn đến khi cổng gần hết hạn. Không kéo dài thời lượng mẫu. Thử độ nhạy một biến mỗi lần. Tốc độ tăng chỉ áp cho quái thường. Giữ ba phút đánh cổng. Khi đông gấp đôi giả định chỉ còn 75% lượt tiếp cận quái nhờ chia công và mở cụm phụ. Nếu thực đo chỉ còn 50%, A còn 120 XP, B còn 150 XP. Ưu tiên thêm điểm sinh hoặc sửa cách ghi nhận hỗ trợ trước khi tăng thưởng chung. Cổng có thể kéo dài quá ba phút. HUD cho đường rút lui ngay khi đủ 180 XP và 36 tro.

**Giả định dễ sai nhất là 4 quái/phút.** Husk có 66 HP, nhát chém đầu có sát thương cơ bản 15 và kéo dài 0,4 giây theo `SLASH`. Một mục tiêu đứng yên có thể chết nhanh hơn nhiều so với 15 giây. Nhịp ở trên đã tính thời gian dụ quái, đọc đòn và chuyển mục tiêu trong cụm. M01 ghi riêng thời gian hạ cụm, M15 đo cả đường chạy tự do, bỏ qua về bến và rèn để tìm tốc độ cao nhất có thể duy trì. Nếu đạt 8 quái/phút trong 12 phút, A cho 480 XP và trung bình 120 tro. Khi đó không được dùng dự báo ngày 30 ở trên để quyết định phát hành.

Nếu nhịp thực sự nhanh gấp đôi trên cả hai tuyến, thử quy đổi mỗi 2 quái thành 1 công kinh tế, giữ phần dư khi thoát, không giảm hồn chiến đấu. Đổi mốc hiển thị, công thức ấn và bài thử 8/36 quái theo cùng một tỷ lệ. Nếu chỉ một tuyến lệch, chỉnh bố trí và thời gian trống của tuyến đó trước. Tránh tăng HP đồng loạt khiến cảm giác chém thay đổi.

**Kiểm tra dòng tiền.** Với B, một người có 36 quái và 9 lần thêm tro, cộng 12 từ cổng, thu được 57 tro. Mua ô thứ hai còn 21, XP vẫn 240. Chuyến B kế tiếp đủ 48 tro ở sàn thì có 69, mua Rain giá 60 còn 9. Số chuyến để mua từ số dư 0 là số lớn hơn giữa `ceil(ngưỡng XP / XP mỗi chuyến)` và `ceil(tổng chi phí / tro mỗi chuyến)`. Ví dụ bộ vũ khí và bùa đầu cần tổng 216 tro, 1.200 XP, tối đa 5 chuyến chuẩn cả hai tuyến. Dùng mức sàn để cam kết, không hứa chắc kết quả từ giá trị kỳ vọng.

### 4.2. Đồ hiếm có điểm dừng

Ấn dùng để khắc một hiệu ứng nét mực tự chọn, không bắt buộc để học kỹ năng. Theo dõi số lần trượt riêng từng nhân vật, dùng chung cả hai đường. Sau 11 lần trượt liên tục, lần thứ 12 chắc chắn có ấn. Trúng thì về 0. Lưu cả phần dư của 12 quái, chuyển vùng hoặc đổi tuyến không mất lượt. Máy chủ ghi kết quả trước khi phát hiệu ứng.

| Từ 0 lượt tích lũy | A | B |
| --- | ---: | ---: |
| Cơ hội trong một chuyến chuẩn | 4 × 10% | 3 × 10% và 1 × 25% |
| Xác suất trượt cả chuyến `q` | `0,9⁴ = 65,61%` | `0,9³ × 0,75 = 54,675%` |
| Có ít nhất một ấn sau một / hai chuyến | 34,39% / 56,95% | 45,325% / 70,11% |
| Số chuyến trung bình đến chuyến có ấn đầu, `1 + q + q²` | 2,09 | 1,85 |
| Muộn nhất nếu luôn trượt | Chuyến 3, tối đa 60 phút | Chuyến 3, tối đa 60 phút |

Giới hạn thời gian chỉ đúng khi đủ bốn lần thử mỗi chuyến. Nếu B đông và không thắng cổng, 27 quái/chuyến cần tối đa `ceil(144/27) = 6` chuyến để đủ 12 lần. Luôn hiển thị số lượt còn lại. Ở cấp tối đa, cho đổi 120 tro lấy màu kiếm, 300 tro lấy trang trí bến cá nhân. Đồ trùng đổi mảnh trang trí, không hoàn tro nhiều hơn giá rèn. Ví nguyên liệu riêng, 24 ô đồ, đồ vượt chỗ vào kho nhận ở bến theo ID phần thưởng, không biến mất, không nhân đôi. Theo dõi tro tạo ra, tiêu đi và tồn theo nhóm cấp hằng tuần. Nếu trung vị tồn cao hơn ba lần giá mục tiêu kế tiếp suốt hai tuần, thử thêm lựa chọn trang trí trước khi chỉnh giá.

### 4.3. Ai được thưởng?

**Quái thường.** Máy chủ chốt theo từng lần sinh quái. Trong 15 giây cuối và cách điểm hạ tối đa 24 m, đủ một trong ba điều kiện là gây ít nhất 10% HP, đỡ một đòn của quái đó, hoặc dùng tre/khống chế làm gián đoạn đòn của nó. Trong 15 giây đó cần có hành động chủ động như di chuyển có ích, ngắm, phóng kiếm, lướt hoặc đỡ. Tự chém vẫn có giá trị khi người chơi chọn vị trí. Giữ nguyên một phím hoặc chỉ đứng trong phạm vi không tạo đóng góp. Không có thưởng riêng cho nhát cuối.

**Quỷ Môn.** Chia thời gian thành nhịp 10 giây theo đồng hồ sự kiện. Mỗi nhịp được tối đa một dấu nếu có một trong các việc sau và có thao tác chủ động như trên.

- Gây sát thương thực lên cửa ít nhất 0,5% HP lớp hiện tại hoặc phá một chốt.
- Đỡ chuẩn một đòn từ lính cổng, chặn hoặc ngắt đòn nhắm người khác.
- Giải cứu người bị giữ khi cơ chế này xuất hiện ở P2. Mỗi lần cứu chỉ ghi cho một người.

Từ ba nhịp khác nhau và có ít nhất một nhịp trong 45 giây cuối thì nhận đủ. Người tới muộn có một hoặc hai nhịp trong khoảng đó nhận 20 XP và 4 tro, không có lượt ấn. Đã rời sân quá 45 giây hoặc không có dấu thì không nhận. Giữ công khi chết hay mất kết nối trong khoảng ân hạn này. Không có thưởng thụ động vì cùng tổ đội.

| Người cùng một cổng | Bằng chứng máy chủ | Kết quả riêng |
| --- | --- | --- |
| An, kiếm sĩ cao cấp | 8 nhịp phá cửa, có nhát cuối | 60 XP, 12 tro, 1 lượt ấn |
| Bình, mới vào | 2 nhịp phản đòn, 1 nhịp chặn quái cho An, chỉ gây 2% tổng sát thương | 60 XP, 12 tro, 1 lượt ấn |
| Chi, đến khi còn 16 giây | 1 nhịp phá chốt | 20 XP, 4 tro |

Ghi mỗi quyền lợi một lần. Công thức ở trên dùng `G` cho phần đầy đủ, cộng riêng `20 XP + 4 tro` mỗi phần muộn. Lính có `bornOf` thuộc cổng không cho XP, tro, ấn hay thông thạo riêng. Không mua bán giữa người chơi ở giai đoạn đầu. Khi người cấp cao trở lại, giới hạn chỉ số trang bị theo trần vùng, vẫn giữ cách dùng chiêu. Kiểm tra thời gian sống của quái trước khi hạ trần tiếp để người mới còn cơ hội ra tay.


<a id="architecture"></a>
## 5. Từ sân hồ một người đến thế giới chung

### 5.1. Kiểm kê theo mã nguồn

Cơ sở là HEAD cục bộ `754068664ba9efc34bef8ec5505d1a0f22ccafe3`. Khi khảo sát, `origin/main` phía trước hai commit về mẫu đối chiếu UE5. Đối chiếu lại trước M01. Phạm vi theo [master prompt](master-prompt.md), [kiến trúc web](../ARCHITECTURE.md), [Kiếm Đường](../sword-school.md) và [lộ trình UE5](../ue5/README.md). Các tên tệp trong bảng này là mã hiện có tại mốc khảo sát.

| Đã có và nơi kiểm tra | Cần tách hoặc điều chỉnh | Cần xây mới |
| --- | --- | --- |
| `src/game/config.ts` có `TICK = 1/60` và `ARENA.radius = 15`. `src/game/types.ts` có một `SimState.player`. `src/game/world.ts` giữ `World`, `nextId`. `src/game/sim.ts` điều phối `step` và `play`. | Giữ bước thời gian và phép toán, đưa người tấn công và mục tiêu vào tham số luật online. | Kho thực thể nhiều người, hàng lệnh và đồng hồ duy nhất mỗi vùng. |
| `src/game/arena.ts` có `constrain`, `src/game/waves.ts` có `composeWave` và `updateWaves`. `src/game/grove.ts` gọi `tendGrove` theo đợt. `src/game/enemies/gate.ts` đặt hướng qua `plantGate`, `letOut` đọc số đợt. | Tách phép trượt va chạm, hướng cửa, giờ mọc tre và ngân sách sinh quái khỏi tâm hồ và số đợt. | Dữ liệu địa hình, ổ quái, cầu, chu kỳ cổng, trạng thái bền khi vắng người. |
| `src/game/forms.ts` có `within`. `src/game/player.ts` có `finishAction`, `landSlash`. `src/game/parry.ts` có `tryGuard`, `turnsAside`. `src/game/combat.ts` gọi `defeat` từ `strikeEnemy`. | Dùng lại hình chạm, thời điểm và công thức thuần. `src/game/enemies/common.ts` có `distanceToPlayer`, `hurtPlayer` gắn với một người. | Mục tiêu theo ID, xử lý hai đòn cùng tick, quan hệ giữa người ra đòn và phần thưởng. |
| `src/game/blade.ts` tạo kiếm qua `createBlade`. `src/game/orbs.ts` có `move` chặn theo bán kính sân, `flyHome` tìm một người. `src/game/arsenal.ts` có `devour`. `src/game/progression.ts` có `powerOf` và `refreshMultipliers`. | Giữ họ kiếm và quy tắc khắc chế. Bỏ ràng buộc hồn về tâm hồ, tách thanh hồn và hệ số theo người. | Kiếm và hồn có chủ sở hữu. Tính thông thạo và vật liệu sau xác nhận. |
| `src/game/schoolCombat.ts` có `justGuard`, `src/game/schoolBuild.ts` có `resolveBuild`, `validBuild`. `src/storage/school.ts` lưu ba preset dưới `hon-kiem.school`. `src/storage/portable.ts` dùng `portable` và `importProfile`. | Dùng lại phép tính thuần và tên vật phẩm. `validBuild` hiện kiểm tra theo XP cục bộ. | Quyền sở hữu, điểm và công thức online theo phiên bản riêng. Không nhập preset ở P1. |
| `src/ui/App.tsx` dùng `launch`. `src/engine/GameApp.ts` dùng `frame`, `nextInput`, `captureStep` và `publish`. `src/engine/input.ts` có `InputController`. `src/ui/store.ts` có `HudState`, `GameCommands`. | Chọn chế độ từ màn hình chính. Tách vòng đời, trạng thái chờ, thao tác giữ phím, mất focus, HUD mạng. | Bộ điều khiển phiên online và HUD riêng, thoát dọn sạch kết nối, bộ đệm và tài nguyên. |
| `src/render/contracts.ts` có `SceneSystem`, `RenderContext`. `src/render/camera.ts` có `CameraRig`. `src/engine/AssetScheduler.ts` chọn nhóm bằng `needed` và `next`. `src/render/quality.ts` có `Governor`. | Tái dùng GLB và mức chất lượng. Tải theo vùng nhìn thấy thay cho boss kế tiếp. | Camera theo người cục bộ, diễn hoạt người ở xa, chính sách giảm hiệu ứng và giải phóng mảnh bản đồ. |
| `src/game/tape.ts` có `recorded` và `playTape`. `src/game/replay.ts` xuất `replay(tape, seed, mostTicks)`. `scripts/rules.ts` đóng gói `bundleRules`. `src/net/ladder.ts` có `Ladder`. | Giữ nguyên luồng lượt thường, byte tape, seed, ngữ nghĩa các phiên bản luật và chữ ký replay. Không thêm lệnh MMO vào tape. | Đối chiếu kết quả trên mẫu cũ, giao thức online tách hẳn. |
| `server/main.ts` mở dịch vụ HTTP, `server/protocol.ts` mô tả vé, `server/judge.ts` có `Judge`, `server/store.ts` dùng SQLite. `vite.config.ts` gắn `board()` vào `/api/`. | Giữ dịch vụ này xác minh lượt xếp hạng. Không dùng vé lượt hoặc khóa `hon-kiem.player` để chứng minh quyền sở hữu nhân vật. | Dịch vụ thế giới, định danh, kết nối liên tục và kho giao dịch riêng. |

### 5.2. Chọn kiến trúc cho nhóm nhỏ

```text
Web React + Three.js
  ├── Chế độ cũ → GameApp → mô phỏng cũ → /api/ → Judge → board.sqlite
  └── Thế giới mở → HTTPS /world/ + WSS /world/live
                       │
                Dịch vụ Node riêng, P1 một tiến trình
                  ├── xác thực, phiên, giới hạn lệnh
                  ├── mô phỏng vùng 60 Hz → cập nhật theo tầm nhìn
                  └── hàng ghi có giới hạn → PostgreSQL riêng
                                             ├── nhân vật, kho, sổ thưởng
                                             └── sự kiện, điểm lưu và thông báo
```

| Phương án | Công sức và chi phí | Độ trễ và phục hồi |
| --- | --- | --- |
| A · Một tiến trình vùng và SQLite riêng | Ít hạ tầng, hợp thử cục bộ. Phải tách thao tác ghi khỏi vòng tick, quản lý ổ lưu và đổi mô hình khi nhiều vùng cùng sửa nhân vật. | Không có bước mạng tới DB. Phải đo lúc ghi dồn, phục hồi từ tệp và thử mất ổ. |
| B · Một tiến trình vùng và PostgreSQL riêng | Thêm ước tính 3–5 ngày công trong M04 và M13 để dựng schema, vận hành và thử khôi phục. Phải bố trí một dịch vụ DB, không dùng volume bảng điểm. | Thêm một lượt mạng khi ghi, đặt cùng vùng triển khai, không chờ DB trong tick. Cho phép dùng giao dịch và quyền sở hữu nhân vật khi chuyển vùng. |

**Chọn B từ P1**, P0 chỉ thử trong bộ nhớ. Lý do là sổ thưởng và quyền sở hữu qua hai tab cần được kiểm tra sớm bằng cùng kho sẽ dùng khi có nhiều vùng. Nếu hạ tầng chỉ đủ một tiến trình và ổ cục bộ thì dùng A cho bản nội bộ, giữ cùng phép thử giao dịch, hoãn mở nhiều vùng tới khi đổi kho. Chưa cần dịch vụ riêng cho từng tính năng. UE5 sau này có thể đọc cùng danh mục ID, bảng tham số, sơ đồ thông điệp và mẫu diễn biến theo tick. Không buộc web đợi bản port.

### 5.3. Quy tắc mô phỏng vùng

1. **Một nơi ra quyết định.** Mỗi vùng có một tiến trình đang giữ quyền ghi. Khóa thực thể gồm `zoneInstanceId` và số thứ tự không tái sử dụng trong phiên vùng. Người chơi còn có `characterId` bền. Kiếm, đạn, tre đổ và hồn có `ownerId`, ID đòn, danh sách mục tiêu đã trúng. Phần thưởng dùng ID lần sinh bền riêng. Không tạo một bản sao thế giới đầy đủ cho từng người.
2. **Một tick.** Chốt lệnh hợp lệ theo người và số thứ tự, cập nhật di chuyển, chọn mục tiêu, khởi động đòn và đỡ, thu các va chạm, xử lý theo thứ tự ổn định, chốt chết và đóng góp một lần, rồi xuất sự kiện. Khi hai đòn cùng tick trúng quái còn 1 HP, xét công của cả hai trên ảnh trạng thái trước sát thương, giới hạn sát thương thực bằng HP còn lại, tạo đúng một lần chết. Không đổi thứ tự `play` của game cũ.
3. **AI dễ đọc.** Ưu tiên người vừa gây nguy hiểm hoặc chặn đòn, giữ mục tiêu ít nhất 1 giây trừ khi chết hoặc rời tầm. Khi đã báo đòn, khóa hướng và điểm đánh. Dùng giới hạn riêng mỗi mục tiêu, khởi điểm ba đòn gần và hai đòn xa như `mayWindUp` và `mayShoot` trong `src/game/enemies/director.ts`. Quái không đẩy người ra ngoài bản đồ, người chơi đi xuyên nhau ở bến.
4. **Không gian.** Máy chủ xét vật cản theo ô 16 m, bờ nước và lối đi bằng dữ liệu XZ cùng phiên bản với client. Chia cảnh thành mảnh 32 m. Tải trước một vành xung quanh, bỏ mảnh ngoài hai vành sau 10 giây. Cập nhật đầy đủ trong 32 m, giảm tần suất đến 64 m, ngoài đó chỉ gửi mục tiêu nhóm và trạng thái cổng. Luôn gửi đòn có thể chạm người cục bộ kể cả khi chủ đòn ngoài vùng nhìn. Thiếu mesh thì hiện hình thay thế kèm vùng báo đòn chính xác.
5. **Vòng đời.** Tải module online khi chọn chế độ, chỉ một vòng vẽ và một bộ điều khiển nhận phím. Trên đường về màn hình chính, đóng kết nối, hủy tác vụ tải, trả đối tượng và dừng hiệu ứng. Khi tắt cờ, vào game cũ trực tiếp. Không gọi `startRun`, `Ladder.begin` hay `Ladder.finish` để đại diện một phiên online.

### 5.4. Đỡ đòn khi mạng trễ

Máy chủ mô phỏng 60 Hz, tức 16,67 ms/tick. Client lấy mẫu ở 60 Hz, gửi chuyển động 20 lần/giây, gộp tối đa ba mẫu, gửi ngay cạnh nhấn hoặc nhả. Trạng thái gần 15 lần/giây, xa 5 lần/giây. Sự kiện cảnh báo và kết quả quan trọng gửi ngay. Client dự đoán di chuyển và tư thế của mình. Khi nhận xác nhận, đặt lại tại vị trí đã duyệt, chạy lại lệnh chưa xác nhận. Làm mượt sai số nhỏ trong 100 ms, sửa ngay nếu lệch trên 1 m hoặc xuyên tường. Nội suy nhân vật khác sau 100 ms, riêng cảnh báo hướng vào mình theo giờ máy chủ.

**Ví dụ RTT 100 ms**, đường đi và về đều 50 ms. Mốc tiếp xúc là tick 600. Giả định người chơi rảnh tay, không vi phạm thời gian giữa hai lần bấm. `PARRY.shows` là 0,5 giây, `PARRY.notice` là 0,28 giây, `PARRY.calm` là 0,4 giây trong `src/game/config.ts`.

| Tick máy chủ ước tính | Diễn biến |
| --- | --- |
| 570 → 573 | Máy chủ phát cảnh báo kèm tick chạm. Client thấy vòng trước va chạm khoảng 450 ms. |
| 594 | Người chơi bấm chém để đỡ, thấy ngay tư thế thủ. Gửi cạnh nhấn kèm dấu thời gian đồng bộ. |
| 597 | Máy chủ nhận, ước tính trễ một chiều 3 tick. Kiểm tra lịch sử tư thế từ 594, thứ tự lệnh và đòn thực sự đe dọa. |
| 600 | Đỡ đã giữ 6 tick, đạt ngưỡng chuẩn 7. Máy chủ chốt trúng, hồi HP nếu có Riposte, ghi công rồi gửi ID sự kiện. |
| 603 | Client nhận kết quả. Chỉ phát âm và hiệu ứng một lần cho ID này. |

P1 chỉ cho lùi mốc bắt đầu đỡ tối đa bằng ước lượng trễ một chiều của server, chặn ở 6 tick, yêu cầu trạng thái hợp lệ suốt đoạn đó. Không tin thời gian tự khai, không mở thêm tick sau va chạm, không sửa HP đã chốt. Lệnh đến sau tick 600 không cứu được đòn ở 600. Kiểm tra riêng tuổi 7/8 và 9/10 tick, lấy số đòn bị từ chối do trễ để quyết định có cần đổi mô hình.

**Hai người, một đồng hồ.** Khi An né sát nút, `flow` trong `src/game/still.ts` của lượt cũ có thể giãn bước quái. Online cho An lấy lại lướt và có 1,7 giây nhấn sáng điểm yếu riêng, nghỉ 6 giây. Không giãn bước quái, không tăng sát thương cho Bình. Hitstop chỉ tác động hình và âm cục bộ. An mở menu thì ngừng gửi thao tác chiến đấu, Bình vẫn đánh được. Nếu tab ẩn hay rớt mạng, sau 250 ms không có lệnh mới thì hủy giữ phím và tự chém. An còn chịu sát thương, tối đa 30 giây để nối lại cùng thực thể, sau đó lưu trạng thái rời sân. Phiên trở lại sau hạn vào bến, không tạo thêm bản sao.

### 5.5. Giao thức dự kiến

Dùng HTTPS cho mở phiên và WebSocket bảo mật cho chơi. Gói tin có `v`, `sessionEpoch`, `seq` theo chiều gửi. Gói trạng thái thêm `serverTick`, `ackInput`, `baselineId`. So sánh cả `rulesVersion` và `mapVersion` khi vào. Các tên dưới đây là đề xuất. C là trình duyệt, S là máy chủ.

| Thông điệp | Chiều và giới hạn ban đầu | Nội dung và xử lý lỗi |
| --- | --- | --- |
| `OpenSession / Join / Welcome` | C→S→C, 5 lần/phút/tài khoản | Chọn nhân vật, vùng, phiên bản. Xác minh quyền, trả mã phiên và ảnh đầy đủ. Khác phiên bản chính thì mời tải lại trước khi tạo thực thể. |
| `InputBatch` | C→S, thường 20, tối đa 40 gói/giây, mỗi gói ≤ 1 KiB | Trục di chuyển, cạnh nhấn, trạng thái giữ, hướng ngắm. Lọc trùng theo thứ tự mẫu, kiểm tra tốc độ, hồi chiêu và phạm vi. Bỏ mẫu cũ, không nhận tọa độ hoặc sát thương do client quyết định. |
| `Snapshot / Delta / Resync` | S→C 15 hoặc 5 Hz, C→S xin đồng bộ tối đa 1 lần/giây | Danh sách ID thêm, đổi, xóa, trạng thái cây, cổng và thời hạn. Thiếu bản gốc thì xin ảnh đầy đủ. Khi hàng gửi dài, gộp trạng thái chưa gửi và đổi bản gốc, không bỏ kết quả thưởng. |
| `Windup / Hit / Defeat` | S→C theo sự kiện, gộp theo tick | ID đòn, chủ, mục tiêu, hướng, tick tiếp xúc và kết quả. Loại hiệu ứng trùng, không phát lại đòn đã hết khi đồng bộ. |
| `Reward / Balance / Receipt` | S→C sau khi ghi, C→S xác nhận mốc nhận | ID giao dịch, lý do, XP, tro, ấn, phiên bản số dư. Bỏ phiên bản cũ, yêu cầu trạng thái mới nếu nhảy phiên bản. Xác nhận không kích hoạt trao thưởng. |
| `Forge / Equip / Result` | C→S→C, tối đa 3 lệnh/giây | ID yêu cầu, công thức, phiên bản kho dự kiến. Trùng ID trả lại biên nhận. Cũ thì lấy lại số dư, không tự thực hiện lần nữa. |
| `Party / Ping / Objective` | Hai chiều từ P2, 2 tín hiệu/giây | Quyền mời, đánh dấu, rời nhóm và thay trưởng nhóm do máy chủ kiểm tra. Không kèm dữ liệu kho của đồng đội. |
| `Heartbeat / Resume / Leave` | Hai chiều mỗi 5 giây hoặc khi kết nối đổi | Phát hiện mất kết nối sau 3 nhịp, giữ mốc 30 giây từ lần cuối thấy client. Nối lại gửi phiên mới, trạng thái đầy đủ và các biên nhận còn thiếu. |

Khi socket tắc, cảnh báo độ trễ, ngừng gửi delta thừa. Nếu sau 2 giây vẫn không thể gửi trạng thái cần thiết, yêu cầu nối lại. Khi kết nối cũ gửi trễ sau khi đổi phiên, bỏ theo `sessionEpoch` trước bước mô phỏng.


<a id="data"></a>
## 6. Lưu nhân vật, trao thưởng và vận hành

### 6.1. Hợp đồng dữ liệu

P1 dùng danh sách tài khoản thử nghiệm riêng cho hai trình duyệt. Ưu tiên liên kết định danh qua nhà cung cấp đăng nhập có sẵn của nhóm nếu có, với cặp định danh nhà cung cấp và người dùng. Nếu chưa chọn được nhà cung cấp, chỉ chạy với tài khoản thử cục bộ, không mở đăng ký công khai. Chế độ cũ vẫn chơi không cần tài khoản.

| Nhóm bảng đề xuất | Khóa và điều kiện bắt buộc | Thời điểm ghi |
| --- | --- | --- |
| `account`, `session` | `accountId`, duy nhất theo nhà cung cấp và định danh ngoài. Phiên có hạn, trạng thái thu hồi, `sessionEpoch`. | Đăng nhập, nối lại, chuyển tab có xác nhận và đăng xuất. |
| `character`, `presence` | `characterId` thuộc một tài khoản. XP không âm, phiên bản dữ liệu, HP, bia. Một hàng quyền điều khiển theo nhân vật, có vùng, hạn, `ownerEpoch` tăng dần. | Khi tạo, mỗi thay đổi XP, chết, chạm bia, thoát. Vị trí an toàn mỗi 10 giây. |
| `technique`, `mastery`, `loadout` | Duy nhất theo nhân vật và ID kỹ năng, họ kiếm hay số preset. Kiểm tra số ô, điều kiện gốc và phiên bản danh mục. | Học, đổi bộ, chốt công. Hệ số được tính từ ID, không nhận giá trị từ trình duyệt. |
| `wallet`, `inventory`, `equipment`, `inbox` | Một số dư mỗi loại, không âm. Mỗi món có ID riêng, đúng chủ và ô hợp lệ. Mỗi ô chỉ đeo một món. Kho nhận có khóa theo dòng thưởng. | Cùng giao dịch với thu, chi, rèn, nhận đồ hoặc đổi trang bị. |
| `huntProgress`, `quest` | Số quái dư 0–11, số lần trượt 0–11, cầu, bia, bước nhiệm vụ theo nhân vật. | Ghi cùng phần thưởng hoặc ngay khi tương tác đủ điều kiện. |
| `spawn`, `encounter`, `settlement` | Khóa sự kiện gồm vùng bền, điểm sinh, thế hệ tăng mỗi lần sinh. Lưu trạng thái, phiên bản luật, người đủ công, kết quả từng người và thời hạn hồi. | Trước khi cho tiến vào lần sinh mới, tại mỗi lớp cổng, mỗi nhịp đóng góp và lúc chốt. |
| `ledger`, `command`, `outbox` | Duy nhất `(sourceId, characterId, rewardKind)` và `(characterId, requestId)`. Biên nhận ghi số dư sau giao dịch. Thông báo có ID và mốc đọc. | Cùng giao dịch với thay đổi tài sản. Lưu được biên nhận qua đăng nhập lại. |
| `party`, `transfer` | Một nhóm hiện hành mỗi nhân vật. Một lần chuyển đang xử lý, có vùng nguồn, đích, hạn và thế hệ quyền ghi. | P2 khi đổi nhóm. P3 khi giữ chỗ, chuyển quyền hoặc hủy. |

`sessionEpoch` chặn socket cũ, `ownerEpoch` chặn tiến trình vùng cũ. Cả hai được kiểm tra ở đúng điểm nhận lệnh và ghi. Tab thứ hai chỉ xem thông báo “đang chơi ở nơi khác”. Nếu chủ tài khoản chọn tiếp quản, tăng thế hệ phiên, thu hồi đầu vào cũ và gắn vào nhân vật đang có. Không nhận hồ sơ từ `localStorage`, bản backup, tên trên bảng điểm hay ID nhân vật do người lạ gửi.

### 6.2. Một cổng, một lần thưởng

Ví dụ `ben-den/gate-east/42`. Sau khi hồi sinh là `/43` kể cả khi khởi động lại hoặc đổi tiến trình. Không dùng ID phiên chơi làm ID thưởng.

1. Vùng giữ quyền ghi chốt đòn cuối, đóng băng danh sách đóng góp, phân hạng, khóa cổng ở trạng thái đang xử lý. Lưu bản chốt duy nhất theo ID sự kiện và danh sách quyền lợi. Gói ghi này kèm dấu đóng góp cuối chưa lưu. Chưa hiện số dư mới.
2. Nếu máy chủ dừng **trước khi bản chốt được ghi**, khôi phục đúng lần `/42` tại lớp và nhịp gần nhất đã lưu, chưa công bố thắng. Có thể phải đánh lại phần chưa lưu. Nếu DB chưa sẵn sàng, báo đang lưu, tạm dừng trao công mới, không cho sinh `/43`. Quái thường dùng cùng khóa theo lần sinh, gộp bản chốt và trao vào một giao dịch nhỏ.
3. Với mỗi quyền lợi đã lưu, khóa hàng tiến trình nhân vật theo thứ tự nguồn, kiểm tra sổ thưởng. Trong một giao dịch ghi khóa duy nhất, cộng XP và tro, xử lý lần thử ấn theo thứ tự, cập nhật kho và phiên bản, thêm thông báo và đánh dấu đã chi. Kết quả ngẫu nhiên gắn với nguồn và người nhận, không quay lại khi gửi lại. Nếu mất tiến trình ở giữa, giao dịch hoặc hoàn tất hoặc được thử lại từ bản chốt.
4. Khi mọi quyền lợi đã ghi, cho cổng nghỉ. Nếu An đã nhận và Bình chưa nhận, chỉ tiếp tục phần của Bình. Nếu phản hồi mất **sau khi ghi**, gửi lại biên nhận và số dư theo phiên bản. HUD phân biệt “đang lưu” và “đã cất”. Không cộng thêm theo số lần nhận gói.
5. Khi rèn, tra biên nhận theo ID yêu cầu trước khi kiểm tra phiên bản kho. Cùng ID khác nội dung thì từ chối. Nếu chưa có, kiểm tra trạng thái ở bến, phiên, cấp, quyền sở hữu và số dư dưới khóa, trừ tro và mở ô trong cùng giao dịch. Ràng buộc duy nhất cho ô đã mở ngăn hai ID khác nhau cùng mua. Ví dụ hai lần nhấn từ 57 tro chỉ còn 21.

Khi hàng ghi tồn quá 2 giây, ngừng bắt đầu sự kiện mới, hiển thị tình trạng lưu. Quá 10 giây thì đưa vùng vào bảo trì, lưu lại những phần có thể hoàn tất, yêu cầu đồng bộ lại. Đo riêng dữ liệu đã cam kết và phần chiến đấu có thể phải chơi lại. Không hứa phục hồi mọi thứ khi mất cả ổ lưu.

### 6.3. Tải, chuyển vùng và khôi phục

| Khoản dự trù | Giả định để đặt bài thử |
| --- | --- |
| Tiến trình thế giới | Thử 1 vCPU, 512 MiB cho một vùng. 8 ms CPU trung bình/tick × 60 tương đương 0,48 lõi cho mô phỏng. Dành khoảng 0,22 lõi cho mạng và xử lý khác, còn 30% dự phòng. Đo bộ nhớ thường trú với mục tiêu dưới 384 MiB. |
| Băng thông | 1.200 byte mỗi bản cập nhật gần × 15 + 2.000 byte sự kiện mỗi giây ≈ 20 kB/s xuống mỗi người. Đầu vào 100 byte × 20 ≈ 2 kB/s lên. 20 người cần khoảng 400 kB/s ra, 40 kB/s vào trước chi phí đường truyền. Dự trù 30% thêm, khoảng 4,16 Mbit/s ra. Đo lại khi cả 20 đứng quanh cổng. |
| Kho dữ liệu | Thử DB riêng 1 vCPU, 1 GiB RAM. 20 người × 4 công quái/phút ≈ 1,33 lượt thưởng/giây trong giai đoạn đang đánh, cộng 2 lần lưu vị trí/giây. Tạo thêm đợt 20 quyền lợi cùng lúc khi cổng vỡ. Đặt bài thử 30 giao dịch/giây trong 5 phút. |
| Dung lượng | Nếu một lượt thưởng kèm chỉ mục và thông báo tốn 1,5 kB, ở mức 1,33 lượt/giây liên tục là khoảng 173 MB/ngày. Dự trù tối thiểu 10 GB cho thử nghiệm 30 ngày và đo thêm nhật ký DB, điểm lưu và bản sao. Giữ khóa chống trùng khi lưu trữ lịch sử cũ. |

**Quy tắc tăng tải.** Thử 2 → 5 → 10 → 20 → 30 người, mỗi mức 30 phút, cả phân tán và tụ tại một cổng. Hai mươi là mục tiêu thử, không phải cam kết dịch vụ. Giới hạn mở thử bằng 80% mức cao nhất vượt tất cả ngưỡng trong ba lần liên tiếp, làm tròn xuống. Ví dụ đạt 20 nhưng trượt 30 thì mở 16. Nếu hơn 70% CPU, tick p95 quá 12 ms hoặc hàng gửi trễ quá 200 ms liên tục 5 phút, ngừng nhận thêm người, giảm gửi xa rồi tách vùng khi phép đo mới vẫn vượt. Ví dụ 5 vùng × 16 chỗ là 80 chỗ phân tán, một boss vẫn chỉ nhận tối đa 16. Không chia đôi trận đang diễn ra.

**P3 chuyển vùng.** Giữ đủ chỗ cho cả nhóm ở đích trong 15 giây. Nếu thiếu, cho cả nhóm chờ tại nguồn hoặc cùng chọn vùng khác. Nguồn ngừng lệnh, hoàn tất thưởng và ghi điểm an toàn. Đích đọc bản lưu ở trạng thái chưa được điều khiển. Một giao dịch có điều kiện đổi `ownerEpoch` và chủ vùng nếu nguồn, thế hệ và đặt chỗ vẫn hợp lệ. Đích chỉ kích hoạt sau khi đọc lại quyền mới, nguồn dọn bản cũ. Đích hỏng trước khi đổi thì bỏ giữ chỗ và mở nguồn. Hỏng sau khi đổi thì tiến trình thay thế lấy quyền với thế hệ mới và khôi phục ở bia đích. Không khởi động đồng thời hai bên. Thử cả khi đứt phản hồi sau giao dịch.

**Đóng gói.** `Dockerfile` hiện chỉ xây ảnh web và board. Board chạy trực tiếp `server/main.ts` với luật đã đóng gói riêng. Dịch vụ thế giới cần mục build Node 24 riêng để gom các import TypeScript từ `src/world/` và phần luật thuần trong `src/game/`. Tách gói web khỏi mã DB, chỉ cài phụ thuộc máy chủ cần thiết vào ảnh mới. Thử khởi động ảnh độc lập và kiểm tra danh sách module của `bundleRules` không kéo dịch vụ mới vào replay.

**Triển khai tách biệt.** `deploy/k3s/app.yaml` hiện có một replica, web giới hạn 96 MiB, board 192 MiB, volume board 1 GiB. Dựng Deployment và Service thế giới riêng, quyền sở hữu có hạn để hai pod lúc cập nhật không cùng ghi. `deploy/nginx/site.conf` hiện chuyển `/api/` với thời gian đọc 10 giây. Dành `/world/` riêng, hỗ trợ nâng cấp WebSocket, kiểm tra timeout 60 giây với heartbeat 5 giây qua toàn tuyến. Không để thiếu dịch vụ thế giới khiến nginx không khởi động. Kiểm tra `connect-src 'self'` ở `deploy/nginx/security-headers.conf` và cấu hình Vite đọc cùng tệp. Chỉ thêm đích WSS chính xác nếu trình duyệt thử nghiệm cần.

Phát hành sau cờ tắt mặc định. Kiểm tra phiên bản, ngừng nhận người mới, chờ ghi hết, lưu vị trí, gợi ý nối lại, rồi thay tiến trình. Thay schema theo thứ tự thêm trường, chuyển dữ liệu, xác minh, đợi hết cửa sổ quay lui mới bỏ trường cũ. Khi lỗi, khóa ghi và cổng vào online, giữ dữ liệu, chuyển về bản tương thích trước. Không hạ schema đang có dữ liệu mới.

**Sao lưu.** [Quy trình triển khai hiện tại](../DEPLOYMENT.md) sao lưu bảng điểm riêng. Với thế giới mới, đề xuất bản đầy đủ mỗi ngày và lưu nhật ký phục hồi xa nút chạy, mục tiêu mất tối đa 5 phút dữ liệu nếu mất ổ, mở lại trong 60 phút. Trước P2 và mỗi lần đổi schema, phục hồi sang DB cô lập, so số dư với sổ, xử lý bản chốt dở, thử đăng nhập và mua lại bằng cùng ID. Nếu không đạt, chưa mở rộng nhóm thử. Khi chỉ hỏng tiến trình, mọi giao dịch đã xác nhận phải còn đủ.


<a id="roadmap"></a>
## 7. Lộ trình giao theo PR

### 7.1. Phạm vi, nhân lực và chi phí

Giả định hai lập trình viên, một thiên về mô phỏng và máy chủ, một thiên về client và trải nghiệm. Dùng lại rig, GLB, hiệu ứng và âm thanh có sẵn, dựng địa hình thử bằng vật liệu hiện có. Ngày công gồm viết, review và kiểm thử của PR. Không gồm tạo bộ mỹ thuật mới, thời gian chờ người chơi quay lại, mua hạ tầng hay công việc UE5.

| Mốc | Khối lượng | Thứ thử được và điều kiện đi tiếp | Chủ động hoãn |
| --- | ---: | --- | --- |
| P0 · M01–M03 | 8–13 ngày công | Hai người mô phỏng đánh cùng mục tiêu, thử đỡ ở RTT 100 ms, so với mẫu cũ. Đi tiếp khi T01–T03 đạt. | Đăng nhập thật, đồ họa vùng, dữ liệu bền. |
| P1 · M04–M15 | 50–77 | Hai trình duyệt độc lập hoàn thành cả hai tuyến, solo được, có chiêu mới và đăng nhập lại. T01–T10 và T13 đạt ở 2 người. | Tổ đội chính thức, bộ đồ dài hạn, nhiều vùng. |
| P2 · M16–M19 | 16–25 | Hai nhánh kỹ năng, bộ trang bị, tổ đội và thử tải. Đạt T11, T12, T14 và có người thử quay lại. | Di chuyển giữa máy chủ, bang hội, chợ, PvP. |
| P3 · M20–M23 | 20–31 | Sang Băng Hồ, trở về gọi nhóm, thử khôi phục và triển khai giới hạn. T15, T16 đạt và các mốc trước vẫn xanh. | Liên máy chủ quy mô lớn, giao dịch người chơi và nội dung cần bộ tài sản mới. |

**Tổng 94–146 ngày công**, trong đó 58–90 để đi hết P1. Chuỗi phụ thuộc dài nhất là M01 → M02 → M03 → M04 → M05 → M07 → M08 → M09 hoặc M10 → M11 → M12 → M13 → M15 → M17 → M19 → M20 → M22 → M23. Cả M09 và M10 đều phải xong. Cận dưới theo phụ thuộc là 47–73 ngày làm việc tới P1 và 70–109 tới P3 nếu nhánh song song có đủ người theo từng kịch bản ước lượng. Đây chưa phải lịch cam kết. Để đo ngày 7 và 30, tính thêm thời gian lịch từ lúc mời nhóm thử. P3 chỉ mở rộng sau khi có kết quả tương ứng.

**Nếu chỉ còn một người hoặc nửa ngân sách**, ưu tiên bàn giao P0 rồi P1. Dùng địa hình đơn giản, một hình nhân, một vùng, tài khoản thử và tín hiệu có sẵn. Cắt trang trí, trợ giúp theo tuần, tổ đội chính thức, Băng Hồ và chuyển máy chủ trước. Nếu chỉ đủ dưới 58 ngày công, giữ bản thử nội bộ, báo lại phạm vi sau M03. Không bỏ kiểm tra quyền sở hữu, giao dịch, phục hồi và chế độ cũ để kịp lịch.

### 7.2. Ba PR có thể khởi động ngay

#### M01 · Ghi mẫu đối chiếu trước khi tách luật · 2–3 ngày công

- **Phụ thuộc** — Không có. Ghi lại HEAD, phiên bản Node, pnpm và các test hiện tại. Đọc `tests/determinism.test.ts`, `tests/tape.test.ts`, `tests/school-defense.test.ts`, `tests/gate.test.ts`, `scripts/rules.ts`. Nếu đã có mẫu UE5 tại mốc mới, đối chiếu nguồn, dùng lại phần tương thích.
- **Tạo** `tests/world/baseline.test.ts` và `tests/fixtures/world/ordinary.json`. Đo cả thời gian hạ cụm Husk/Wisp theo thủ công và tự chém để đối chiếu mục 4.1. Tạo mẫu lượt thường độc lập bằng `recorded(createSim())`, seed cố định, lệnh đã lưu, chạy đến kết thúc hợp lệ. Ghi phiên bản luật, số tick, kết quả replay và dấu mốc chạm. Tạo bộ tình huống ngắn riêng cho đỡ 7/8/9/10 tick, nối lướt 6/7/12/13 tick, cổng đóng/mở và một hồn về chủ.
- **Nghiệm thu T01** — Ba lần chạy cùng đầu vào cho cùng kết quả, so Node và Chromium, ghi sai khác nếu có. Ghi khung hình, thời gian vào game, tài nguyên ở Low/Medium cùng máy để làm chuẩn. Không dùng kết quả debug làm tape xếp hạng.
- **Rủi ro và lui** — Nếu khác seed, phiên bản luật hoặc trình duyệt, cô lập trước khi tách. Chỉ bỏ tệp mẫu sai, không cập nhật kỳ vọng để che sai lệch.

#### M02 · Hai kiếm sĩ, một Husk, một lần chết · 3–5 ngày công

- **Phụ thuộc** — M01. Đọc `src/game/world.ts`, `src/game/forms.ts`, `src/game/combat.ts`, `src/game/enemies/common.ts`. Tạo `src/world/zone.ts`, `src/world/hits.ts` và `tests/world/shared-hit.test.ts`. Mã thử dùng dữ liệu thuần, không chạm DOM, mạng hay DB.
- **Việc cụ thể** — Tạo người A/B có kiếm riêng, một Husk 1 HP, hai đòn hợp lệ cùng tick. Ghi ứng viên trúng trước, sau đó xử lý HP và xuất một sự kiện chết, hai người có công nếu mỗi đòn riêng đủ hạ quái. Đảo thứ tự thêm A/B, cho một kiếm đi qua hai lần, sau đó sinh Husk mới tại cùng vị trí.
- **Nghiệm thu T02** — Cùng kết quả sau 100 lần đổi thứ tự, không có ID kiếm dùng chung, tổng HP bị trừ là 1. Mỗi người có tối đa một quyền thưởng theo lần sinh, lần sinh mới có ID khác. T01 giữ nguyên.
- **Rủi ro và lui** — Hàm cũ có thể đọc ngầm `w.state.player`. Chỉ gọi phép tính thuần. Bỏ module thử nếu phải tráo người chơi toàn cục để chạy.

#### M03 · Thử cảm giác đỡ và lướt trên đường truyền có trễ · 3–5 ngày công

- **Phụ thuộc** — M02. Đọc `src/game/parry.ts`, `src/game/still.ts`, `src/game/schoolCombat.ts` và `src/engine/input.ts`. Tạo `src/world/timing.ts`, `tests/world/timing.test.ts` và `tests/world/link.ts` để mô phỏng hai đầu bằng đồng hồ điều khiển được.
- **Việc cụ thể** — Dùng cùng chuỗi thao tác ở RTT 0/50/100/180 ms, độ dao động 0 và ±20 ms, thử lệnh trùng, lệnh tới sau tiếp xúc và người mở menu. Ghi riêng tick bấm, nhận, xét và trúng. Cho A né chuẩn khi B đang chờ đỡ.
- **Nghiệm thu T03** — Ví dụ tick 600 ở mục 5.4 đúng, đỡ sau va chạm không sửa kết quả. Không có hiệu ứng hay sát thương lặp, đồng hồ của B và quái không đổi. Nếu lệch trên 5 điểm phần trăm ở RTT 100 ms so với mẫu không trễ trên nhóm thao tác hợp lệ đã tới trước va chạm, điều chỉnh chính sách thời gian trước M04.
- **Rủi ro và lui** — Đồng hồ giả không chứng minh cảm giác trên máy thật. Giữ số liệu đối chiếu, tắt bù trễ để phân biệt lỗi mô phỏng với lỗi đường truyền, thử lại trên hai máy ở M15.

### 7.3. Backlog còn lại

Đường dẫn tương đối với gốc repo. Dấu `+` là tệp dự kiến tạo ở PR đó. Những tệp dự kiến được nhắc ở PR sau đã được tạo trong bước phụ thuộc. Mỗi PR thêm kiểm thử cho ca T tương ứng trong `tests/world/` hoặc trình chạy trình duyệt.

| PR · cần · ngày công | Kết quả và tệp chính | Kiểm tra, rủi ro và cách lui |
| --- | --- | --- |
| M04 · M03 · 4–6 | Tạo nhân vật và lưu riêng. `package.json`, `pnpm-lock.yaml`, `+server/world/store.ts`, `+server/world/migrations/001.sql`. | T04, T09. Thử hai chủ cùng sửa kho. Nếu xung đột, khóa ghi và giữ schema bổ sung. |
| M05 · M04 · 4–6 | Mở dịch vụ và phiên liên tục. `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `+server/world/main.ts`, `+server/world/session.ts`, `+src/world/protocol.ts`. | T04, T10. Sai quyền hoặc phiên cũ còn gửi được lệnh thì đóng tuyến online, giữ `/api/` cũ. |
| M06 · M03 · 4–6 | Dựng bến, bãi, đường tắt và ổ quái. `src/world/zone.ts`, `+src/world/shore.ts`, `+src/world/collision.ts`. | T05. Chạy vòng hai hướng, thử kéo quái vào bến. Nếu kẹt, trả về bia và dùng bản đồ trước. |
| M07 · M05, M06 · 5–8 | Hai trình duyệt vào bến, thấy nhau di chuyển. `src/ui/App.tsx`, `src/ui/screens/Title.tsx`, `+src/engine/WorldApp.ts`, `+src/net/world.ts`, `+src/render/shore.ts`. | T04, T05, T13. Đổi chế độ 20 lần, kiểm tra phím và khung hình. Nếu rò tài nguyên, ẩn nút vào. |
| M08 · M07 · 6–9 | Đánh, đỡ, lướt, phi kiếm, AI, hồn riêng và hồi sinh. `src/world/hits.ts`, `src/world/timing.ts`, `+src/world/combat.ts`, `+src/render/actors/worldPlayers.ts`. | T02, T03, T06. Nếu trùng hit hoặc lệch cảnh báo, khóa giao tranh và giữ chỉ di chuyển. |
| M09 · M08 · 4–6 | Trúc Lâm chơi được, chọn gốc tại bia, ghi nhận đóng góp bãi. `src/world/shore.ts`, `+src/world/grove.ts`, `+src/world/credit.ts`. | T05, T06. Thử đồng thời chặt một cây. Tắt sát thương tre khi phát hiện đổ hai lần. |
| M10 · M08 · 4–6 | Cổng có ba lớp, chuông và công theo nhịp. `src/world/zone.ts`, `+src/world/gate.ts`, `+src/render/worldGate.ts`. | T07. Thử solo, đến muộn và quái sinh vô hạn. Nếu sai, tạm đóng cổng, chỉ đường A. |
| M11 · M04, M09, M10 · 5–8 | Chốt thưởng, sổ, lần thử ấn và phát lại biên nhận. `server/world/store.ts`, `+server/world/settle.ts`, `+server/world/migrations/002.sql`. | T07, T08. Dừng trước và sau ghi. Nếu lệch số dư, ngừng chốt mới, đối chiếu từng ID. |
| M12 · M11 · 4–6 | Mở hai ô, đổi nhánh, rèn và hình nhân. `server/world/store.ts`, `+src/world/build.ts`, `+server/world/forge.ts`, `+src/ui/parts/WorldForge.tsx`. | T06, T09. Bấm kép và thử số dư âm. Khóa công thức lỗi, không xóa đồ đã mua. |
| M13 · M12 · 4–6 | Hoàn thiện HUD chỉ đường, mô tả phần thưởng và cảm ứng. `src/engine/WorldApp.ts`, `+src/ui/hud/WorldHud.tsx`, `+src/ui/worldStore.ts`. | T05–T07, T13. Nếu hiệu ứng che đòn, giảm hiển thị đồng đội, giữ vòng báo nguy. |
| M14 · M05 · 3–5 | Môi trường thử tách biệt, cờ tắt, sao lưu và chỉ số. `Dockerfile`, `+scripts/world-build.ts`, `deploy/nginx/site.conf`, `+deploy/k3s/world.yaml`, `+scripts/verify/world-restore.mjs`. | T10, T16. Khi thiếu backend phải vào game cũ được. Nếu khôi phục lỗi, dừng triển khai. |
| M15 · M13, M14 · 3–5 | Tự động chạy chuyến săn hai trình duyệt và game cũ. `.github/workflows/image.yml`, `+scripts/verify/world.mjs`. | T01–T10, T13. Ghi hình ca thất bại, đóng mời thử nếu lỗi lặp, giữ bằng chứng. |
| M16 · M15 · 4–6 | Tổ đội, tín hiệu và người chơi rời nhóm. `src/world/protocol.ts`, `+server/world/party.ts`, `+src/ui/parts/Party.tsx`. | T11. Thử thoát khi cổng vỡ. Tắt mời nhóm nếu mất công cá nhân. |
| M17 · M15 · 5–8 | Cấp 4–8, bộ vũ khí/bùa, luyện từng họ, đồ đầy kho. `src/world/build.ts`, `server/world/forge.ts`, `+src/world/mastery.ts`. | T09, T12. Nếu tăng sức mạnh lặp, vô hiệu hệ số sai theo phiên bản, giữ quyền sở hữu. |
| M18 · M15 · 4–6 | Đo tải, tầm nhìn và ngân sách hình ảnh. `src/engine/WorldApp.ts`, `+server/world/interest.ts`, `+scripts/verify/world-load.mjs`. | T14. Nếu đòn ngoài màn hình bị mất, mở rộng vùng cảnh báo, giảm sức chứa. |
| M19 · M16, M17, M18 · 3–5 | Đo và cân lại hai đường, kiểm tra ngày 7/30. `src/world/build.ts`, `+scripts/verify/world-balance.mjs`, `+docs/mmorpg/playtest.md`. | T12, T14. Nếu một tuyến lấn át, quay lại bảng cũ, đổi một biến mỗi lần thử. |
| M20 · M19 · 5–8 | Tách tiến trình vùng, giữ chỗ và chuyển chủ. `server/world/session.ts`, `+server/world/transfer.ts`, `+server/world/migrations/003.sql`. | T15. Thử hỏng ở hai phía. Tắt chuyển mới, phục hồi theo chủ cuối đã ghi. |
| M21 · M20 · 5–8 | Nhiệm vụ đèn, thuyền và bản đồ Băng Hồ. `src/world/shore.ts`, `+src/world/lake.ts`, `+src/render/lake.ts`. | T05, T15. Nếu lối đi theo mùa kẹt, mở cầu đá và dừng chuyến thuyền mới. |
| M22 · M20 · 6–9 | Thạch Vệ ở bến, nhiệm vụ hướng dẫn và giới hạn người cùng boss. `server/world/party.ts`, `+src/world/warden.ts`, `+src/world/mentor.ts`. | T07, T11, T14. Nếu dồn tải hoặc thưởng lặp, ngừng gọi boss và tắt thưởng hướng dẫn. |
| M23 · M21, M22 · 4–6 | Phục hồi, cập nhật phiên bản và mở theo nhóm. `deploy/k3s/world.yaml`, `scripts/verify/world-restore.mjs`, `+docs/mmorpg/operations.md`. | T01–T16. Mở nội bộ → 10% → 50% → toàn nhóm mời trong giới hạn tải. Sai dữ liệu thì đóng ghi ngay và phục hồi. |


<a id="tests"></a>
## 8. Nghiệm thu và đo tác động lên lối chơi

Xem [ma trận áp dụng lại T01–T16 cho phần mở rộng](expansion-delivery.md#qa) và [những gì đã đo trong bản chơi](playtest.md#checklist).

### 8.1. Ngưỡng đề xuất, chưa phải kết quả chạy

Dùng bản build phát hành với WebGL 2 trên máy có GPU thật. Mốc so sánh đầu là laptop Apple M1, Chromium ở 1280 × 720 Medium và một điện thoại Android tầm trung ở Low. Ghi model, trình duyệt, DPR, mức pin và tình trạng giảm xung. Kiểm tra riêng WebKit, cảm ứng và tay cầm. Chạy 3 lần mỗi kịch bản. Dùng hai tài khoản, hai hồ sơ trình duyệt độc lập. Máy phát tải tách khỏi máy chủ vùng. Đo khi người chơi chạy rải rác quanh bến và khi cả nhóm đánh cổng.

| Chỉ số | Tiêu chí nhận bản thử | Cách đo và việc làm nếu trượt |
| --- | --- | --- |
| Vào vùng | p95 ≤ 8 giây lần đầu, ≤ 3 giây khi có cache ở 25 Mbit/s, RTT 50 ms | Từ nhấn vào sau xác thực tới điều khiển được và thấy ảnh máy chủ. 30 lượt mỗi trường hợp. Hoãn tải boss và vùng xa. |
| Khung hình | Trong 5 phút đánh cổng, p95 thời gian khung ≤ 20 ms laptop và ≤ 33,3 ms điện thoại. Chế độ cũ không chậm hơn mẫu M01 quá 5% trên cùng máy. | Đo khoảng cách giữa các khung thực, số lệnh vẽ, bộ nhớ sau 20 lần ra vào. Giảm hiệu ứng người ở xa trước. SwiftShader chỉ dùng phát hiện hồi quy hình. |
| Cảm giác | p95 từ bấm tới tư thế cục bộ ≤ 50 ms. Từ tick chạm tới thấy xác nhận ≤ 120 ms ở RTT 100 ms. | Ghép ID đòn và mốc máy chủ đã hiệu chỉnh. Thử 200 lần mỗi mức trễ, cả đỡ đúng lẫn sai. Báo riêng số lần cảnh báo tới muộn. |
| Mô phỏng | p95 ≤ 12 ms, p99 ≤ 16,67 ms mỗi tick ở mức tải công bố. Không tích lũy chậm quá 2 tick liên tiếp. | Đo bằng đồng hồ đơn điệu phía server, gồm AI và đóng gói. Ghi riêng độ trễ hàng ghi. Nếu trượt thì giảm số người được nhận. |
| Mạng và lưu | p95 theo cửa sổ 1 giây ≤ 30 kB/s xuống và 4 kB/s lên mỗi người, trừ ảnh vào vùng. p95 từ chốt thưởng tới biên nhận ≤ 500 ms khi DB khỏe. | Đếm byte thực qua socket, thời gian ghi và ID trùng. Bất kỳ nhân đôi hay mất thưởng đã xác nhận đều chặn mở thử. |
| Lên chiêu | Trung vị chọn gốc ≤ 5 phút, nâng cấp lần đầu ở phút 15–20. Ít nhất 80% người mới hoàn tất trong 20 phút. | Đo từ bước điều khiển đầu tiên tới giao dịch mở ô thứ hai. Ghi cả người bỏ dở và lý do. Phân biệt thiếu nguyên liệu, đi lạc và không hiểu lò. |
| Hai tuyến | Chênh lệch trung vị XP/giờ ≤ 10%, tro/giờ ≤ 15% ở cùng mức tải, cùng cấp. | Tính `(cao − thấp)/thấp`. Đổi thứ tự chơi A/B giữa hai nửa nhóm. Ghi số trận cổng trượt, thời gian chờ, phần muộn và thời gian rèn. Không loại chuyến thất bại. |

**Kiểm chứng có đổi lối đánh.** Mời thử 12 người mới, chia đều thứ tự thử hai nhánh. Dùng cùng mô hình Husk, 10 cơ hội mỗi kỹ năng trước và sau mở ô, trang bị cố định, không gợi ý trong bài sau. Đếm số lần chủ động đỡ trên 10 đòn có thể đỡ, số lần chủ động nối chém trên 10 cơ hội lướt và số lần chúng thành công. Đo riêng ý định và kết quả vì cửa sổ rộng hơn có thể làm tăng số lần thành công ngay cả khi người chơi không đổi hành vi. Đích ban đầu là ít nhất 8/12 người tăng từ hai lần chủ động trở lên trong nhánh đã chọn, mô tả được tác dụng và dùng lại trong trận tự do. Đây là tín hiệu định tính để chỉnh thiết kế, chưa đủ suy rộng toàn bộ người chơi.

Ngày 7 và 30, ghi số người trở lại trên tổng nhóm ban đầu, số chuyến mỗi người, mục tiêu ghim, số lần đổi nhánh, số lần hỗ trợ người lạ và số dư chưa tiêu. Hỏi “Lần sau bạn sẽ đi đâu và vì sao?”. Nếu phần lớn chỉ tiếp tục vì còn thiếu XP, ưu tiên thêm tình huống cần dùng chiêu hơn là kéo dài ngưỡng cấp. Chỉ thu số đếm cần thiết cho thử nghiệm, không ghi khóa phiên hoặc thông tin đăng nhập vào báo cáo.

### 8.2. Ma trận kiểm thử và đối chiếu PR

| Ca | PR liên quan | Thao tác và điều kiện đạt |
| --- | --- | --- |
| T01 · Luật cũ | M01, M15 | Mẫu cố định lặp lại, tape cũ vẫn đúng kết quả. Vào lượt thường, ngày, duel, Sandbox, Kiếm Đường, replay, bảng điểm trước và sau khi chơi online. |
| T02 · Cùng đánh | M02, M08 | A/B cùng hạ một quái, đảo thứ tự, lặp đòn, kiểm tra một chết và đúng chủ hồn. Người không tham gia không nhận. |
| T03 · Phản đòn | M03, M08 | Chạy biên tick và RTT ở M03, thêm đường truyền gián đoạn 2 giây, mở menu và Tĩnh Thủy. Không dừng người khác, không nhân đòn khi đồng bộ. |
| T04 · Vào bến | M04, M05, M07 | Hai trình duyệt từ màn hình chính thấy nhau mà không cần tạo phòng. Thử tài khoản không có quyền và phiên bản cũ, không đọc được nhân vật khác. |
| T05 · Khám phá | M06, M07, M09, M13 | Đi A sang B và ngược lại, đốn cùng một cây, quay lại đúng lúc hồi, chết và hồi sinh, mở cầu, thoát và vào lại vẫn qua cầu được. |
| T06 · Luyện kiếm | M08, M09, M12, M13 | Từ số dư 0, hạ 8 quái, chọn gốc, đủ 36 quái khi không rơi thêm tro vẫn rèn được. Hình nhân cho đúng HP và hồi chiêu, không cho XP. |
| T07 · Cổng | M10, M11, M13, M22 | Một người phá được cả ba lớp. Thử bảng An/Bình/Chi, người đứng yên, quái `bornOf` và người rời sân. Cổng vẫn tiếp diễn, hồi với ID mới. |
| T08 · Mất mạng lúc thưởng | M11, M15 | Cắt kết nối sau khi ghi trước khi HUD nhận. Khởi động lại, đăng nhập và phát lại hai lần. Đúng một khoản 60 XP và 12 tro cho công đủ, đúng một lần thử ấn, XP Kiếm Đường không đổi và không gửi điểm. Lặp ở trước bản chốt và sau khi chỉ một người đã nhận. |
| T09 · Rèn và kho | M04, M12, M17 | Hai tab mua cùng ô bằng ID giống và khác nhau. Từ 57 chỉ trừ còn 21. Thử đồ trùng, kho đầy, preset sai, import backup cục bộ, ép 11 lần trượt rồi kiểm tra lần 12. |
| T10 · Nối lại | M05, M14, M15 | Rớt 5 giây và 35 giây, tab ẩn, lấy lại phiên, khởi động lại tiến trình vùng. Luôn chỉ có một thực thể hoạt động. Lệnh từ tab cũ bị loại. |
| T11 · Tổ đội | M16, M22 | Mời, từ chối, đổi trưởng nhóm, rời ngay trước khi cổng vỡ. Kiểm tra công cá nhân, tiến độ nhiệm vụ và người cao cấp giúp người mới. |
| T12 · Tiến trình | M17, M19 | Chạy mô hình 60 chuyến, đối chiếu từng ngưỡng, ca đông và nhanh hơn 30%. Chạy thử người thật ở mục 8.1, ghi kết quả thực tế và chỗ cần chỉnh. |
| T13 · Tắt online | M07, M13–M15 | Chặn dịch vụ mới, đặt cờ tắt, chạy lại game cũ. Không để nút treo, không lỗi tải trang, không gọi `/api/scores` cho online, bản lưu cục bộ và bảng điểm cũ không đổi. |
| T14 · Dồn người | M18, M19, M22 | Thang tải mục 6.3, cả nhóm đứng cùng cổng và phân tán. Xác nhận ngưỡng mạng, tick, số người tối đa, hình và vùng cảnh báo trên GPU thật. |
| T15 · Chuyển vùng | M20, M21 | Đích đầy, giữ chỗ hết hạn, đích dừng trước/sau đổi chủ. Cả nhóm đi cùng hoặc còn ở nguồn, không có hai quyền ghi. Thử cả hai đường qua hồ. |
| T16 · Phục hồi | M14, M23 | Phục hồi bản sao xa nút, đối chiếu sổ, phát lại yêu cầu còn dở, đo thời gian khôi phục và thử hạ phiên bản ứng dụng. |

### 8.3. Bằng chứng tại thời điểm lập kế hoạch

- **Đã có trong repo.** `package.json` và `.github/workflows/image.yml` dùng `pnpm typecheck`, `pnpm test`, `pnpm assets:check` và `pnpm build`. Kiểm tra trình duyệt hiện có `pnpm verify:web --software --part fight` và `pnpm verify:web --software --part screens`. Nhánh `regression` chạy `scripts/verify/profile.mjs` với visual và timing, `scripts/verify/budgets.mjs` và `scripts/verify/journal.mjs`.
- **Có thể dùng làm mẫu.** `tests/determinism.test.ts`, `tests/tape.test.ts`, `tests/board.test.ts` và `tests/ladder.test.ts` bảo vệ luật và bảng điểm. `tests/gate.test.ts`, `tests/grove.test.ts`, `tests/parry.test.ts`, `tests/school-build.test.ts`, `tests/school-combat.test.ts`, `tests/school-defense.test.ts` và `tests/school-progression.test.ts` cho các hành vi cục bộ cần so sánh.
- **Cần viết.** M01–M03 cho mẫu và thời gian, M04–M12 cho giao dịch và quyền sở hữu, M15 cho hai trình duyệt, M18 cho thử tải, M19 cho bảng cân bằng và M23 cho phục hồi qua phiên bản. Dùng DB thử riêng, lưu báo cáo kèm SHA, cấu hình, seed, ID sự kiện, số liệu p50/p95/p99 và ảnh khi thất bại.
- **Theo dõi sau triển khai.** Các ca T01–T16 giữ nguyên tiêu chí đề xuất để đối chiếu. Xem [báo cáo bản thử](playtest.md) để phân biệt số liệu của bản dựng, kết quả mô phỏng và phần cần người chơi thực hiện.

<a id="decisions"></a>
## 9. Quyết định còn mở

| Cần xác nhận bằng gì | Mặc định và khi nào đổi |
| --- | --- |
| Nền tảng và nhân lực | Web trước, hai người. Nếu UE5 trở thành đích chính, giữ dữ liệu và giao thức, ước lượng lại client, renderer, thao tác và bộ kiểm thử. |
| Thời lượng người thật có thể chơi | 40 phút/ngày chia 2 chuyến. Nếu đa số chỉ có 10 phút, cho quay về qua bia sau khi hết giao tranh và giữ nguyên tiến độ qua các chuyến ngắn. |
| Định danh và kho lưu | Thử riêng, PostgreSQL riêng. Chọn nhà cung cấp đăng nhập và nơi đặt bản sao trước khi mời người ngoài. Nếu thiếu tài nguyên, giới hạn nội bộ như mục 5.2. |
| Số người cùng chơi | Thử 20 người/vùng rồi quyết định bằng T14. Nếu nhóm cần nhiều người chung một trận, đo nguyên trận mới trước khi mở thêm vùng. |
| Phần thưởng nào khiến người chơi quay lại | Mở chiêu chắc chắn, ấn cho trang trí. Nếu người chơi bỏ đường A hoặc B, đo thời gian chờ và tỷ lệ thành công trước khi đổi giá trị rơi. |

## 10. Việc đầu tiên và bản demo để quyết định đầu tư

**Bắt đầu bằng M01.** Khóa một lượt thường và các tình huống đỡ đòn làm chuẩn. Rủi ro lớn nhất là khi chuyển từ `World` một người sang vùng chung, một nhát chém có thể bị tính hai lần hoặc một lần né làm thay đổi nhịp đánh của người khác. M02 và M03 phải chứng minh xử lý được cả hai mà vẫn giữ mẫu cũ.

**Demo P1 trong năm phút.** Cho người xem thấy hai kiếm sĩ đã đứng sẵn trước cổng. Mỗi nhân vật thử có 120 XP, 24 tro và đã mở Focus. Cho người thứ nhất phá khóa, người thứ hai phản đòn bảo vệ. Cả hai đạt ba nhịp. Ngắt mạng người thứ hai ngay sau khi chốt. Đăng nhập lại, chỉ một lần thưởng đưa số dư lên 180 XP và 36 tro. Về bến mở Riposte, số tro về 0, đỡ chuẩn thấy HP tăng 2. Cuối cùng tắt dịch vụ thế giới và bắt đầu lượt thường. Chỉ đầu tư tiếp khi có cả demo này và chuyến 20 phút từ số dư 0 trong T06.
