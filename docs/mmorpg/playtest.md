# Hồn Kiếm · Kết quả thử thế giới mở

[Hướng dẫn chơi và chạy thử](operations.md) · [Kế hoạch và tiêu chí](plan.md#tests)

Bản thử chạy cục bộ với một dịch vụ điều phối và hai tiến trình mô phỏng Bến Đèn, Băng Hồ. Web mặc định vẫn vào sân hồ. Để chơi thế giới mở, chạy `pnpm world` rồi chọn **Open world**.

<a id="checklist"></a>
## Đối chiếu với kế hoạch

Đã có bản chơi trên web cho các mốc tính năng P0–P3. **Chưa nghiệm thu để mở cho cả nhóm.** Mỗi hàng dưới đây cho biết phần có thể thử tại máy phát triển và bài kiểm tra liên quan. Những mốc cần người chơi thật hoặc hạ tầng độc lập vẫn để mở.

| Mốc trong [lộ trình](plan.md#roadmap) | Nội dung có thể kiểm tra | Ca nghiệm thu |
| --- | --- | --- |
| M01–M03 | Phát lại lượt sân hồ cũ, hai người đánh cùng một quái, đỡ và lướt trên cùng đồng hồ 60 Hz. | T01–T03 |
| M04–M05 | Tạo nhân vật, phiên chơi, mã khôi phục dùng một lần, PostgreSQL riêng, chống điều khiển từ hai tab. | T04, T09, T10 |
| M06–M09 | Bến Đèn, chín bãi săn, tre đổ, bia, cầu, hồi sinh, mục tiêu cá nhân, chọn nhánh. | T02–T06 |
| M10–M12 | Quỷ Môn ba lớp, công riêng, thưởng đến muộn, biên nhận, rèn, đổi nhánh và thử ở hình nhân. | T06–T09 |
| M13–M15 | HUD, bảng chọn và điều khiển dùng chung với sân hồ. Cờ dựng web, đóng gói, thử hai trình duyệt, phát lại và tắt dịch vụ. | T01, T04, T10, T13 |
| M16–M17 | Nhóm bốn người, ba tín hiệu, chuyển trưởng nhóm, tám cấp, hai hướng tu luyện, ba bộ kiếm, thông thạo, vân kiếm và kho bến. | T09, T11, T12 |
| M18–M19 | Đã đo khung hình và so hai tuyến săn. Dừng thử tải sau 5/30 lượt hoàn tất. Chưa xác định sức chứa an toàn. Bảng 14 và 60 chuyến bên dưới là mô phỏng. Chưa có nhóm người mới và số liệu trở lại sau 7 hay 30 ngày. | T12, T14 |
| M20–M21 | Vé đi thuyền cho cả nhóm, hai tiến trình vùng, ba đèn, hai mùa qua hồ, lối tắt Miếu cổ. | T05, T15 |
| M22 | Thạch Vệ, chỗ chiến đấu giới hạn, thành tích không trúng đòn, ấn hướng dẫn theo tuần và Thi lễ cấp 8. | T07, T11, T14 |
| M23 | Có cách dựng bản mời thử, phục hồi và kiểm tra hạ phiên bản trên máy phát triển. Chưa phục hồi từ bản sao ngoài máy hoặc mở dần cho người chơi thật. | T16 và kiểm tra lại T01–T15 |

**Khác biệt so với giả định ban đầu** gồm mức XP mỗi quái, lịch mở quái dự phòng, HP của cổng và phần thưởng hướng dẫn. Người hướng dẫn nhận một ấn để tự chọn nét mực. Xem [cách tính trong bản chơi](operations.md#công-phần-thưởng-và-trang-bị) trước khi dùng các con số của kế hoạch.

Để ghi nhận người thử thật, dùng [phiếu 12 người và cách tính T12](operations.md#nguoi-choi). Chưa có phiếu hoàn tất.

## Hành trình đã thử trong trình duyệt

| Hành trình | Điều kiện thử | Kết quả |
| --- | --- | --- |
| Bắt đầu ở Bến Đèn | Sáu nhân vật mới trong Chromium, bàn phím, không cấp trước XP hay đồ | Thắp bia sau 14–16 giây. Chọn Phản Kiếm sau 105–170 giây. Mở ô II khi đủ 180 XP, tiêu 36 tro. Sáu lượt đều giữ đúng nhân vật, chiêu và số dư khi vào lại. |
| Phá Quỷ Môn | Hai hồ sơ trình duyệt. Mỗi người khởi đầu với 120 XP, 24 tro và đã học nhánh gốc. Một người mất kết nối lúc phát thưởng. | Cổng vỡ ở giây 157, 154, 154 và 154 trong bốn lượt đo. Cả hai có 180 XP và 36 tro sau khi nối lại. Hai biên nhận cùng nguồn, mỗi kiếm sĩ có một lần thử ấn và một vân kiếm. Một người về lò nối chiêu rồi đỡ ở hình nhân, HP tăng từ 90 lên 92. |
| Hướng dẫn qua hồ | Hai nhân vật mới cùng gióng chuông, một người hướng dẫn tại miếu, một đồng đội ngoài 8 m, một khách ở gần | Hai lượt chuông, một khoản thưởng hướng dẫn. Người hướng dẫn nhận đúng 1 ấn, XP và tro giữ nguyên. Thử phát lại lệnh sau khi đổi nhóm và kiểm tra giới hạn tuần trong PostgreSQL. |
| Đi thuyền cùng nhóm | Hai hồ sơ trình duyệt, một màn cảm ứng 390 × 844. Trưởng nhóm đứng cạnh thuyền, đồng đội ở bến còn thiếu đèn cuối. | Đồng hành báo 1/2 người sẵn sàng và chỉ đúng điểm lên thuyền. Chạm ghim, tới nơi, cắt đèn thì chuyển thành 2/2. Cả hai tới Băng Hồ và trở về với cùng phiên bản quyền sở hữu 2 rồi 3. Đúng hai vé đã chốt. |
| Ba đèn, hồ và Thạch Vệ | Bắt đầu từ 180 XP, 36 tro, đã học gốc và thắp bia | Rèn, hạ cầu, nhặt đèn trúc, giữ hai bãi đèn, đi thuyền, qua miếu và trở về hạ Thạch Vệ. Đã đi qua cả khe băng mùa đông và cầu đá mùa khác. Cả hai tuyến đều dùng được lối tắt hai chiều sau khi gióng chuông. Lượt mùa đông mới nhất dùng lối tắt đi và về ngay giây 142, giữ 196 XP và 4 tro. Sau đó đi bộ ngược qua khe băng, về bến, hạ Thạch Vệ với 120/120 HP. Vào lại ở giây 260 với 259 XP, 16 tro, thành tích và đồng hồ hồi boss. Lượt qua cầu đá dùng lối tắt hai chiều ở giây 141, vào lại ở giây 258 với 257 XP và 15 tro. |
| Né tre đổ | Đứng ở Bãi trúc 6 với tự chém tắt. Thử phím D + Space và hai ngón tay mô phỏng ở 390 × 844. | Chromium ở cả hai kích thước ghi nhận đủ 72 tick cảnh báo. Khi vào thẳng bãi trên WebKit, bài thử bàn phím còn 37 tick cảnh báo sau khi HUD hiện ra. Lời nhắc xuất hiện, lướt được hơn 3 m, thoát dải trước khi cây chạm đất. Không nhận XP. |
| Thi lễ | Một nhân vật thử cấp 8, một người quan sát cấp 1 bằng cảm ứng | Cả hai thấy người cấp 8 cúi chào và đứng thẳng trở lại. Cấp 1 chưa có nút. Đi lại được sau khi chào, không thay số dư và không tạo biên nhận. |
| Ba bộ kiếm và kho bến | Cấp 8 được cấp sẵn 3.000 tro, 1 ấn, 240 điểm Nguyệt Đao, túi 24/24, một mẫu chờ và 5 cánh hoa. | Đổi nhánh, mở ô II, hai lần đột phá, chọn quét, bật chia mục tiêu. Mang bộ Bình Minh, Sương Mai và bộ ghép. Khắc, cất, lấy và in mẫu. Đủ 29 biên nhận liên tiếp, còn 504 tro. Vào lại bằng cảm ứng giữ nguyên ba bộ kiếm, vân Tuyết lục, túi đầy và hai mẫu chờ. |

Các ca trình duyệt dùng đầu vào tự động và máy chủ thật trên máy phát triển. Sáu lượt từ 0 XP chạy trên những bản dựng khác nhau trong quá trình hoàn thiện giao diện. Lượt 6 dùng bản có Thạch quỷ ở Bãi trúc 6. Kiếm sĩ về lò với 44 tro, không gục lần nào, vào lại ở giây 465 tại phiên bản nhân vật 183. Các mốc dưới đây tính bằng giây từ lúc nhận điều khiển, gồm thời gian đi lại.

| Lượt | Thắp bia | Học Phản Kiếm | Mở ô II | Tro còn lại |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 16 | 170 | 805 | 7 |
| 2 | 15 | 113 | 459 | 10 |
| 3 | 15 | 113 | 460 | 10 |
| 4 | 15 | 113 | 459 | 5 |
| 5 | 15 | 113 | 465 | 13 |
| 6 | 14 | 105 | 461 | 8 |

Chương trình thử biết vị trí và trạng thái quái. Các mốc trên chưa cho biết người mới cần bao lâu để tự tìm đường và học chiêu.

**Lối tắt Miếu cổ.** Ở lượt mùa đông đầu tiên, bản đồ tự đổi mục tiêu sau khi gióng chuông làm lượt dịch chuyển thứ hai vượt giới hạn lệnh trong cùng giây. Đã tách cập nhật mục tiêu và đồng bộ khung khỏi hạn mức ba thao tác người chơi mỗi giây. Giữ nguyên bài thử và chạy lại toàn tuyến thành công.

**Kiểm tra hai mục tiêu.** Nếu chỉ kiếm ở ô I đủ 240 điểm, bản trước vẫn dồn cả hai kiếm vào mục tiêu đầu. Đã sửa để khi bật chia mục tiêu, hai kiếm đánh hai địch gần nhất dù kiếm đã luyện ở ô I hay II. Khi chỉ còn một địch, cả hai cùng đánh địch đó. Tháo họ đủ điểm cuối cùng sẽ tắt chế độ chia.

## Hai đường săn

Lệnh `pnpm verify:world:balance --sizes=1,2,4,8` chạy mô phỏng 60 Hz của game, với 60 chuyến × 20 phút trên mỗi tuyến, riêng cho 1, 2, 4 và 8 kiếm sĩ. Tám người cùng săn là bài thử tranh bãi. Giới hạn tổ đội vẫn là bốn. Mỗi chuyến khởi tạo bãi mới, giữ nhân vật và trang bị của chuyến trước. Kiếm sĩ đi bộ, chọn bãi còn quái theo thông tin trên HUD, tự chém, dùng phi kiếm, đỡ, hồi sinh và quay về trong phút cuối. Lượt rơi đồ dùng hạt giống cố định. Mô hình bỏ qua thời gian tải trang, suy nghĩ và thao tác trình đơn.

- **A** săn sáu bãi trúc phía tây.
- **B** săn ba bãi trúc và ba bãi bờ chuông, đi đánh một lượt Quỷ Môn từ phút thứ sáu. Không cấp trước công cổng.
- Mỗi cặp gồm cùng vị trí trong đội, cùng chuyến và cùng cấp lúc xuất phát. Cột thu nhập dùng trung vị trên các cặp đó, kể cả chết và hồi sinh. Chênh lệch tính theo `(cao − thấp) / thấp`. Tro tính trước khi mua đồ. Mục tiêu là tối đa 10% XP và 15% tro.

| Người | Số cặp cùng cấp | XP/giờ A | XP/giờ B | Chênh XP | Tro/giờ A | Tro/giờ B | Chênh tro |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 54/60 | 936 | 1.020 | 8,97% | 237 | 246 | 3,8% |
| 2 | 113/120 | 867 | 921 | 6,23% | 216 | 219 | 1,39% |
| 4 | 203/240 | 807 | 819 | 1,49% | 189 | 192 | 1,59% |
| 8 | 451/480 | 975 | 1.023 | 4,92% | 246 | 243 | 1,23% |

Trong mẫu ban đầu ba chuyến ở mức 1.000 HP cơ bản mỗi lớp, B vượt A khoảng 21% XP khi bốn người cùng săn. Bản thử tăng lên 2.100 HP mỗi người cho mỗi lớp, tối đa 20 suất, giữ 60 XP và 12 tro cho đủ công. Thời gian trung vị từ lúc gọi đến khi phá xong cổng lần lượt là 137,30, 127,91, 122,22 và 124,40 giây. Cả 900 lượt tham gia của kiếm sĩ đều được đủ công cổng. Đây là nhóm phối hợp tốt. Còn cần đo nhóm đến muộn, thua cổng hoặc không mang Phá Sơn. Bộ kiểm thử riêng có các ca hụt công, công muộn, đứng ngoài và hết giờ.

**Khi bãi đông.** Ban đầu chỉ 4/8 kiếm sĩ tuyến A và 6/8 tuyến B rèn được ô II ở chuyến đầu. Chênh lệch XP là 21,51%, tro là 17,39%. Thử chuyển người đi sau sang bãi khác khiến họ ít có cơ hội góp công. Thay đổi được giữ lại là mở thêm một cụm bốn quái khi có ít nhất sáu người hoạt động trong bán kính 16 m ở hai lần kiểm tra liên tiếp cách nhau một giây và một quái thường vừa bị hạ trong năm giây gần nhất. Sau 30 giây đủ người, cả hai cụm dự phòng đều có thể xuất hiện. Giữ 75 giây hồi từng con, tránh sinh ngay dưới chân nhân vật. Việc mở thêm quái dự phòng chỉ tác động tới nhóm từ sáu người. Ở bài tám người, 8/8 rèn được trên cả hai tuyến.

**Thạch quỷ ở Bãi trúc 6.** Cả hai tuyến đều đi qua bãi này trước cầu. Một Thạch quỷ thay thế một trong ba Husk. Khi dùng cùng 330 HP như ở hồ, nhóm bốn người lệch 10,20% XP giữa hai tuyến. Một người trên tuyến A về lò với 174 XP, 38 tro. Giữ nguyên phần thưởng, giảm riêng Thạch quỷ ở rừng xuống 220 HP. Chênh lệch còn 1,49% và cả bốn người đều rèn được trên từng tuyến. Chạy lại bằng mã game cho kết quả trùng khớp từng chuyến với lượt thử 220 HP ở cả bốn quy mô. Bảng trên và các dự báo phía dưới dùng kết quả này.

### Tiến trình tích lũy

Bảng sau dùng **tất cả** các chuyến. Mốc 14 và 60 chuyến tương ứng giả định chơi hai chuyến mỗi ngày, chỉ dự báo số dư của bot. Mọi nhân vật đã rèn ô II ở chuyến đầu. Bot về lò theo lịch nên thời điểm đủ nguyên liệu và thời điểm bấm rèn khác nhau.

| Người | XP ở chuyến 14 A / B | XP ở chuyến 60 A / B | Khoảng thời gian đủ mở ô II ở chuyến đầu |
| ---: | ---: | ---: | --- |
| 1 | 4.400 / 4.675 | 18.752 / 20.315 | 9 phút 57 – 10 phút 34 |
| 2 | 4.079,5 / 4.248 | 17.262 / 18.367 | 10 phút 23 – 11 phút 13 |
| 4 | 3.276 / 3.645,5 | 14.310,5 / 15.702,5 | 12 phút 14 – 18 phút 48 |
| 8 | 4.941,5 / 4.895 | 20.664,5 / 20.911 | 8 phút 11 – 15 phút 29 |

Mỗi quái thường cho 1 XP. Tích đủ 5 mảnh sẽ nhận 1 tro và có 25% cơ hội được thêm 1 tro. Sau 12 lần nhận tro cơ bản có một lần thử ấn. Tốc độ này khác giả định 5 XP mỗi quái trong kế hoạch ban đầu. Bot thành thạo có thể mở chiêu sớm hơn mốc 15–20 phút dự kiến. Cần đo thời gian người mới tìm đến bia, quay về lò và hiểu hai nhánh trước khi tăng giá rèn.

Dùng `--routes=roam` để thử hai nhóm cùng chọn giữa chín bãi, hoặc `--routes=trails` để giới hạn B ở ba bãi phía đông. Trong lượt khảo sát ngắn, khả năng tiếp cận bãi thay đổi kết quả rõ rệt. Không suy rộng bảng sáu bãi cho mọi tuyến đi tự do.

### Khi nhịp săn thay đổi hoặc bỏ lỡ cổng

Phần `projection` tính lại thu nhập trên các cặp cùng cấp đã đo, giữ nguyên thời lượng, cấp và trang bị. Giả định hạ nhanh thêm 30% chỉ thay số quái thường. Giả định cạnh tranh làm giảm 25% lượt được công. Khi hụt cổng, bỏ phần thưởng cổng mà vẫn tính thời gian đã đánh. Tro dùng mức sàn, bỏ qua phần dư mang từ chuyến trước. Đây là ước tính bổ sung cho mô phỏng ở trên.

| Người | Chênh XP khi nhanh hơn 30% | Chênh XP khi giảm 25% công quái | Chênh XP khi hụt cổng | Đủ rèn ngay nếu vừa giảm công vừa hụt cổng A / B |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 4,69% | 15,38% | 11,43% | 1/1 · 1/1 |
| 2 | 1,6% | 13,43% | 17% | 2/2 · 2/2 |
| 4 | 3,87% | 8,96% | 26,29% | 2/4 · 0/4 |
| 8 | 0,71% | 11,11% | 15,66% | 6/8 · 4/8 |

**Điểm cần theo dõi khi mời người thử** là tỷ lệ bỏ dở cổng. Nhóm bốn người trượt cổng có thể hụt nhiều nhất. Nếu mục tiêu là ô II, người đã có 180 XP và 36 tro có thể về lò ngay. Bảo vệ hai bãi đèn ở bờ đông vẫn mở đường sang hồ cho người bỏ qua cổng.

## Giao diện và thao tác

Bản thử đi từ màn hình Hồn Kiếm vào Bến Đèn. Tên vùng và cấp dùng vị trí của đợt quái và cảnh giới. Thanh máu, thanh tư thế, quạt phi kiếm, phím tắt, cần di chuyển, nút chạm và các bảng dùng thành phần của sân hồ. Mở **Kiếm phổ** để xem đường tu luyện, **Đồng hành** để tập hợp nhóm, nhấn tên kiếm sĩ để xem nhật ký hoặc tạo mã khôi phục. Mọi bảng đều để thế giới tiếp tục chạy.

| Tình huống | Kiểm tra và kết quả |
| --- | --- |
| Quay về sân hồ | Giả lập dịch vụ tắt và phiên bản cũ, kết nối lại, vào và thoát 20 lần. Không đổi năm khóa lưu cục bộ đã theo dõi, không gửi điểm thế giới lên bảng xếp hạng. Chơi được lượt thường sau khi thoát. |
| Tài nguyên | 25 đường dẫn mô hình GLB khác nhau trong mỗi lượt vào từ màn hình chính, không lặp yêu cầu cùng đường dẫn. Sau thu gom rác, heap JavaScript 23–24 MiB và vùng nhớ phụ khoảng 62 MiB. Phép đo không bao gồm toàn bộ bộ nhớ GPU. |
| Luật cũ | Tệp `rules.js` giống từng byte giữa bản từ `7540686`, bản mặc định và bản bật thế giới. Mẫu `tests/fixtures/world/ordinary.json` ghi 2.963 tick tới lúc gục, 31 quái, 310 điểm, 49,4 giây, mã luật `89316244f358ac4d`. Phát lại trên Node và Chromium, mỗi bên 3 lần. Node đối chiếu thêm 9 mốc, gồm chém, lướt, nhận hồn và đỡ chuẩn. |
| Cụm quái ở sân hồ | Mẫu `tests/world/baseline.test.ts` trên mã gốc `7540686` và bản hiện tại. Ba Husk và một Wisp đã xuất hiện, cùng seed 12345, luôn áp sát con gần nhất. Bấm chém mỗi 12 tick hạ từng con ở tick 54, 56, 97 và 119. Tự chém hạ ở tick 60, 63, 159 và 208. Ba lần mỗi cách đều trùng kết quả. Mẫu này bỏ qua thời gian tìm bãi và chờ hồi. |
| Kích cỡ | Chromium và WebKit trên macOS ở 320 × 568, 568 × 320, 390 × 844 và 844 × 390. Kiểm tra vùng chạm và tràn ngang ở trang vào, HUD, bản đồ, phi kiếm, chọn bãi và khôi phục. Mã mời sai không tạo nhân vật. Đã sửa lỗi chạm trượt kiếm II khi đổi kiếm I trên WebKit. |
| Phiên và dữ liệu cục bộ | Mở tab thứ hai, xác nhận tiếp quản, kiểm tra tab cũ dừng điều khiển. Đổi thiết bị bằng mã một lần rồi thử dùng lại, nhận HTTP 403. Trong một thư mục tạm, Vite phục vụ tệp công khai và từ chối tệp mẫu dưới `.data/`. |
| Tay cầm và đồ họa | Mô phỏng tay cầm chuẩn, đi bộ, mở bản đồ và Kiếm phổ. Nhả phím khi cửa sổ mất tiêu điểm. Gây mất rồi khôi phục ngữ cảnh WebGL 2. Giả lập ẩn tab và nhấn lướt trong lúc ẩn. Vùng vẫn chạy, không có lệnh lướt ngoài ý muốn khi hiện lại. |
| Mất kết nối | Chặn dữ liệu về trong 2 giây khi socket vẫn mở, giữ nguyên phiên. Khi chặn lâu hơn, trình duyệt tự nối lại tại chỗ. Ngắt mạng 5 giây vẫn giữ vị trí, 35 giây trở về bến và có 0 hồn. Mỗi lần đều điều khiển được ngay khi HUD hiện lại và chỉ có một nhân vật. Khi phiên hết hạn, trình duyệt hiện cách khôi phục, số nhân vật trong kho vẫn là một. |

Đối chiếu hình sau khi chạy các lệnh trong [hướng dẫn kiểm thử](operations.md#kiểm-thử-tách-biệt). Các ảnh được sinh cục bộ trong `artifacts/world-play/`. Cặp `title-classic.jpg` và `title-joined.jpg` dùng cùng khung 1280 × 720. Xem `bamboo.jpg` và `bamboo-touch.jpg` cho cảnh né tre, `layout-390-map.jpg` cho bản đồ dọc, `boat-touch.jpg` và `boat-ready.jpg` cho trạng thái trước và sau khi đủ đèn.

## So với sân hồ gốc

Máy đo dùng Apple M4, macOS, Chromium chạy WebGL qua Metal và Node 24.24.0. Đối chiếu với bản dựng sạch từ `7540686`. Dựng riêng cả hai bản trong cùng môi trường. Lượt đo này dùng GPU của máy phát triển.

- `pnpm typecheck`, `pnpm assets:check` và hai bản dựng web đều đạt. Vitest chạy 1.327 kiểm thử thành công, bỏ qua một ca cần PostgreSQL. Lần chạy `pnpm verify:world` có PostgreSQL riêng đạt cả 97 ca thế giới, bao gồm ca vừa bỏ qua. Hai bộ có phần trùng nhau.
- Chạy lần lượt 55 phần kịch bản sân hồ và hai phần đo `speed`, `sharp`. Lượt xác nhận cuối đạt **57/57 phần, 419 phép kiểm tra** ngay từ lần đầu. Không có lỗi trình duyệt hoặc yêu cầu tải thất bại. Xem `artifacts/arena-current/matrix.json` và tệp `report.json` của mỗi phần.
- Trong lượt khảo sát trước đó, năm phần cần sửa kịch bản. Bốn lỗi tái hiện trên mã gốc. Đã giới hạn thông báo đổi phím vào đúng bảng, đợi con dấu chụp ảnh mờ hết, phân biệt sáu vết chém với 48 chỗ trong bộ đệm, xếp hai quái nhẹ cạnh nhau để đo lốc mà không bị va ngã trước. Ở phần thứ năm, đã để camera tiến lại gần trước khi dừng hình cuối đợt. Giữ ngưỡng cũ cho khoảng cách và tốc độ.
- Ở 1600 × 900, tỉ lệ điểm ảnh 1, chín cảnh ghi 60 FPS, nhiều nhất 187 lệnh vẽ mỗi khung tính cả bóng, phản chiếu và xử lý ảnh.

Ở tỉ lệ điểm ảnh 2, mỗi cảnh gồm 12 cặp chạy xen kẽ, đổi thứ tự sau mỗi cặp. Hai cột thời gian là trung vị riêng của mỗi bản. Cột chênh là trung vị tỉ số **trong từng cặp** trừ 1. Cả bốn đạt mức chậm thêm tối đa 5% theo T01.

| Cảnh | Bản gốc (ms) | Bản hiện tại (ms) | Chênh |
| --- | ---: | ---: | ---: |
| Đánh thường | 14,95 | 14,97 | +0,70% |
| Thủ lĩnh | 14,00 | 13,90 | −0,90% |
| Rồng | 14,54 | 14,52 | +0,28% |
| Bão | 17,33 | 16,06 | −1,57% |

Khi cố định mức đồ họa từ lúc tải trang, tắt tự điều chỉnh, kết quả so sánh 12 cặp mỗi cảnh như sau. Mức Medium chậm thêm nhiều nhất 3,87%. Số đo thời gian vào màn hình chính dưới đây ở máy cục bộ, một lượt mỗi mức. Thời điểm trình duyệt tải xong mô hình có thể khác nhau vì trang tiếp tục nạp tài nguyên sau khi đã hiện tiêu đề.

| Chất lượng | Vào tiêu đề ở tỉ lệ 1 | FPS trong 9 cảnh | Lệnh vẽ cao nhất | Đánh thường | Thủ lĩnh | Rồng | Bão |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Medium | 1.149 ms | 53–60 | 187 | +3,45% | +1,10% | +3,87% | +3,61% |
| Low | 1.540 ms | 59–60 | 132 | −6,65% | −1,52% | −1,92% | −4,80% |

Ở lượt đánh thường, Medium vẽ 1.473.272 tam giác với 84 texture, Low vẽ 983.567 tam giác với 83 texture. Mốc 53 FPS xuất hiện khi chuyển mùa. Xem `report.json` trong hai thư mục `artifacts/arena-quality-medium/` và `artifacts/arena-quality-low/` để đối chiếu từng cặp, số mô hình và byte tải lúc vào trang.

## Thời gian vào Bến Đèn

Dùng Chromium ở 1280 × 720 Medium, giới hạn 25 Mbit/s mỗi chiều và đặt độ trễ 50 ms trong DevTools. Với mỗi bản, mở 30 hồ sơ tạm khác nhau, mỗi hồ sơ vào hai lần với cùng nhân vật đã có phiên. Đồng hồ dừng ở khung có giao diện điều khiển và cảnh WebGL đã vẽ. Đo từ khi gửi biểu mẫu vào vùng theo mục 8.1 của kế hoạch, đồng thời đo riêng từ lúc trình duyệt bắt đầu mở `/?world`.

| Bản web | Tài nguyên | Từ nút vào, p50 | Từ nút vào, p95 | Từ mở trang, p95 |
| --- | --- | ---: | ---: | ---: |
| Docker và Nginx | Lần đầu | 1.382 ms | 1.505 ms | 5.201 ms |
| Docker và Nginx | Có bộ nhớ đệm | 703 ms | 764 ms | 2.419 ms |
| Vite Preview | Lần đầu | 2.194 ms | 2.552 ms | 8.336 ms |
| Vite Preview | Có bộ nhớ đệm | 992 ms | 1.291 ms | 3.509 ms |

Hai bản đều đạt mốc p95 sau khi bấm vào vùng là 8 giây lần đầu và 3 giây khi có bộ nhớ đệm. Nếu tính từ khi mở trang, chỉ bản đóng gói đạt cả hai mốc. Có 16 đường dẫn GLB riêng biệt khi vào thẳng Bến Đèn. Tổng `transferSize` của các mô hình ở lần đầu là 7.534.935 byte trên bản Nginx có nén và 15.628.100 byte trên Vite Preview. Khi có bộ nhớ đệm, cả hai bản đều ghi nhận 4.800 byte. Xem `entry-nginx.jsonl` và `profile-entry.jsonl` trong `artifacts/world-play/`.

## Hiệu năng trình duyệt ở Quỷ Môn

Chromium 161.0.8219.4 chạy trên GPU Apple M4 qua Metal, Node 24.24.0. Đặt tỉ lệ điểm ảnh 1, bật tự điều chỉnh đồ họa. Mỗi phòng có một trình duyệt đang điều khiển nhân vật và 19 máy khách WebSocket tự đánh. Mỗi lượt tích đủ 300 giây chiến đấu qua ba trận mới, gồm hai trận thắng và một trận đo tới khi đủ thời gian. Không tính lúc chờ hồi cổng. Tính thời gian giữa hai lần vẽ liên tiếp, kể cả khoảng trống khi trình duyệt chậm. Đã thu 107.821 khung hình.

| Mức và lượt | FPS trung bình | p50 (ms) | p95 (ms) | p99 (ms) | Lâu nhất (ms) | Lệnh vẽ p95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Medium 1 | 59,59 | 16,7 | 17,6 | 21,1 | 163,9 | 159 |
| Medium 2 | 59,99 | 16,7 | 18,0 | 18,4 | 63,2 | 171 |
| Medium 3 | 59,98 | 16,7 | 18,0 | 18,5 | 84,7 | 172 |
| Low 1 | 59,76 | 16,7 | 17,5 | 18,2 | 1.058,7 | 100 |
| Low 2 | 59,97 | 16,7 | 17,9 | 18,4 | 69,9 | 94 |
| Low 3 | 59,98 | 16,7 | 17,8 | 18,4 | 57,9 | 108 |

Ở 1280 × 720 Medium, cả ba lượt đạt p95 dưới 20 ms. Ở 390 × 844 Low, cả ba đạt dưới 33,3 ms. Lượt Low đầu có một khoảng khựng hơn một giây. Hai lượt còn lại không lặp lại độ trễ này. Xem `artifacts/world-play/profile-final.jsonl`. Đây là phép đo trên máy phát triển, vẫn cần kiểm chứng với M1 và Android thật.

**Kiểm tra lại khoảng khựng.** Đo thêm 300 giây ở Low với 20 người. Trong 17.968 khung hình có sáu khoảng từ 50 ms trở lên, p95 là 18,0 ms. Hai khung chậm nhất liền nhau, kéo dài 165,3 và 171,6 ms. Cả hai xảy ra khi trang đang hiện và không có tác vụ dài trên luồng chính trùng thời điểm theo `PerformanceObserver`. Chưa xác định được nguyên nhân khoảng khựng ban đầu. Xem `artifacts/world-play/profile-review.jsonl`.

## Độ trễ khi đỡ đòn

Trong Chromium, một kiếm sĩ cấp 1 tập với hình nhân, tắt tự chém. Mỗi nhóm có 200 lần bấm phím J, xen kẽ các mốc dự kiến trước va chạm 6, 12, 23 và 2 tick. Mốc 23 là cố ý quá sớm. Mốc 2 thử sát hạn nhận lệnh. Độ trễ khứ hồi (RTT) và dao động trong bảng tính bằng ms. Mức ±20 ms dùng dao động tối đa 10 ms mỗi chiều, thời gian một chiều tối thiểu bằng 0 và giữ thứ tự gói. Đây là mạng mô phỏng trên cùng máy.

Đo từ lúc phát phím tới khung đầu có tư thế cục bộ, rồi từ lúc máy chủ xét va chạm tới khung vẽ hiệu ứng. Cột báo trước lấy p5 của thời gian từ lúc thấy cảnh báo tới khi trúng đòn. Cột tới muộn đếm lệnh máy chủ nhận sau tick va chạm. Cột đỡ chuẩn so số lần thực tế và số lần dự kiến ở mạng không trễ trên **cùng những lệnh** bấm trong cửa sổ đỡ và tới kịp.

| RTT | Dao động | Tư thế p95 | Xác nhận p50 | Xác nhận p95 | Xác nhận p99 | Báo trước p5 | Tới muộn | Hợp lệ | Đỡ chuẩn thực tế / dự kiến |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 0 | 17,1 | 10,53 | 18,85 | 23,32 | 646,82 | 0 | 150 | 100 / 100 |
| 0 | ±20 | 17,0 | 14,04 | 24,51 | 27,92 | 641,87 | 0 | 150 | 100 / 100 |
| 50 | 0 | 17,1 | 37,99 | 46,12 | 47,86 | 620,06 | 39 | 111 | 60 / 61 |
| 50 | ±20 | 16,8 | 36,44 | 50,48 | 53,08 | 616,32 | 30 | 120 | 69 / 70 |
| 100 | 0 | 17,2 | 63,47 | 71,04 | 76,29 | 595,67 | 50 | 100 | 50 / 50 |
| 100 | ±20 | 17,1 | 62,34 | 74,93 | 79,33 | 590,84 | 50 | 100 | 50 / 50 |
| 180 | 0 | 16,9 | 102,46 | 111,13 | 113,39 | 555,43 | 79 | 71 | 21 / 21 |
| 180 | ±20 | 17,1 | 102,51 | 116,33 | 118,58 | 552,04 | 77 | 73 | 23 / 23 |

**Cả 8 nhóm đạt tiêu chí T03 trên máy thử.** Đủ 1.600 tư thế và kết quả, không lặp hiệu ứng, không cảnh báo nào còn 280 ms trở xuống khi xuất hiện. Cả 325 lệnh muộn đều không thay đổi kết quả đã xử lý. Ở 100 ms, số lần đỡ chuẩn lệch 0 điểm phần trăm so với mẫu đối chiếu. Mức p95 cao nhất của tư thế là 17,2 ms so với ngưỡng 50 ms. Mức p95 cao nhất của xác nhận ở RTT 100 ms là 74,93 ms so với ngưỡng 120 ms.

Đã bỏ lượt đo dùng giờ hệ thống vì hai đồng hồ trôi khác nhau. Bảng chỉ dùng phép đo [đồng hồ đơn điệu đã hiệu chỉnh](operations.md#kiểm-thử-tách-biệt). Độ trôi lớn nhất 0,14 ms, biên sai số ước tính lớn nhất 0,42 ms. Sau ba nhóm đầu, bài thử 50 ms có dao động dừng trước khi vào trận. Đã đổi bước mở buổi tập sang đợi nút **Luyện đỡ đòn** rồi bấm và đo lại đủ nhóm đó. Xem `response-clock.jsonl`, `response-swing.jsonl` và `response-slow.jsonl` trong `artifacts/world-play/`.

## Bản đóng gói và dữ liệu

Đã dựng hai image tại máy phát triển. Mã dưới đây là phần đầu SHA-256. Máy chủ được đóng gói từ cùng tệp JavaScript với bản chạy trực tiếp. Bản web thông thường vẫn dành riêng cho sân hồ.

| Thành phần | Mã | Phạm vi kiểm tra |
| --- | --- | --- |
| Dịch vụ | `1b47e18fae34`, tệp `world.mjs` là `0f625caab92c86b1` | Một tiến trình điều phối và hai tiến trình vùng chạy trong container giới hạn chung một lõi CPU, 512 MiB, hệ thống tệp chỉ đọc. PostgreSQL 18 chạy ở container riêng, một lõi CPU và 1 GiB. |
| Web bật thế giới | `08fd27c7a5c1` | nginx chỉ đọc, Chromium qua cùng địa chỉ cục bộ với dịch vụ. Kiểm tra tiêu đề, chính sách tải nội dung, mã mời, bố cục, bật tắt Auto, đổi họ kiếm, né tre bằng hai ngón, thuyền, kho bến và đăng nhập lại từ màn hình nhỏ. |

Sau khi dừng container với 20 kết nối tạm ngừng đọc, dịch vụ thoát thành công trong 2.160 ms. Khởi động lại với cùng dữ liệu, nhân vật kiểm chứng giữ nguyên danh tính và trở về đúng vị trí đã lưu. Đây là phép thử ngừng dịch vụ có kiểm soát. Khi đóng nhanh trang lúc thử đổi phiên, proxy Vite có ghi `EPIPE`. Lần vào lại và kiểm tra số dư đều thành công.

### Sức chứa và đối soát khi nhiều người cùng chơi

Dùng [bài thử tải](operations.md#đo-sức-chứa) với hai container giới hạn tài nguyên như trên. Chương trình phát tải chạy ngoài container trên cùng máy M4. Mỗi người có một phiên WebSocket riêng, gửi thao tác 20 lần/giây. Ở bãi, người chơi di chuyển từ bãi hết quái tới bãi kế tiếp. Ở cổng, mọi người tập trung đánh, tự hồi sinh và trở lại. Mỗi lượt khởi tạo riêng dữ liệu, tiến trình và nhân vật. Dịch vụ dừng hẳn trước khi so phiên bản, XP và tro với sổ PostgreSQL.

**Khảo sát bốn phút mỗi lượt.** Cả hai lượt 20 người và lượt 30 người ở cổng đạt các ngưỡng ngắn hạn. Lượt 30 người ở bãi trượt vì chậm tối đa 20 tick, vượt giới hạn 2. Tick dài nhất 352,26 ms dù p95 chỉ 2,63 ms. Vùng hồ trống cũng có lúc chậm tới 8 tick. Đây là dấu hiệu cần kiểm tra lịch cấp tài nguyên trên máy dùng chung. Chưa thể kết luận nguyên nhân. Toàn bộ 771 xác nhận ở bốn lượt khớp với sổ. Khi dừng có 784 biên nhận, 734 từ quái và 50 từ hai cổng. Không có khoản tăng sai hoặc số dư cuối lệch. Các lượt này dùng để kiểm tra công cụ, không tính vào giới hạn mở thử. Xem `artifacts/world-load/docker-quick.jsonl`.

**Năm lượt đầu, mỗi lượt 30 phút.** Các lượt này dùng cùng bản dịch vụ `1b47e18fae34`. Ở cả năm lượt, thời gian xử lý mỗi tick, băng thông và độ trễ ghi ở p95 đều trong ngân sách. Tuy nhiên, cả năm đều có thời điểm mô phỏng bị trễ hơn 2 tick. Cột trễ nhất là số tick tồn đọng cao nhất trong một lượt. Cột bỏ qua là tổng số tick máy chủ không chạy bù sau những lần chậm quá 500 ms.

| Người | Nơi thử | Tick p95 (ms) | Tick p99 (ms) | Trễ nhất (tick) | Bỏ qua (tick) | Ghi thưởng p95 (ms) |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 2 | Bãi | 0,537 | 0,914 | 3 | 0 | 16,38 |
| 2 | Cổng | 0,539 | 0,907 | 11 | 0 | 11,14 |
| 5 | Bãi | 0,831 | 1,976 | 75 | 207 | 30,82 |
| 5 | Cổng | 0,784 | 1,532 | 29 | 0 | 19,14 |
| 10 | Bãi | 1,115 | 2,953 | 46 | 46 | 44,10 |

Cả 5.369 xác nhận đều khớp sổ. Sau khi máy chủ dừng có 5.371 biên nhận và không có số dư sai. Cổng vỡ 9 lần. Số liệu nằm ở `artifacts/world-load/budget-full.jsonl`.

**Đã dừng bài thử tải.** Chỉ tính 5 lượt hoàn tất trong 30 lượt dự kiến. Lượt thứ sáu với 10 người ở cổng đã dừng giữa chừng. Công cụ `verify:world:limits` trả về 0 vì chưa có mức nào đạt tiêu chí mở thử. Con số này không thay đổi cấu hình chơi cục bộ. Cần đo lại trên hạ tầng dự định dùng trước khi mời đông người.

### Sổ thưởng và khôi phục

Chạy `world-storage.mjs` với 20 nhân vật, PostgreSQL riêng và bản dịch vụ đã lưu từ trước khi tách tiến trình. Gửi 30 giao dịch/giây trong 5 phút. Cứ 1.800 giao dịch có một giao dịch trả cho cả nhóm. Vì vậy có 8.995 khoản cá nhân và 5 × 20 khoản đánh cổng.

| Phép đo | Kết quả |
| --- | --- |
| Giao dịch và biên nhận | 9.000 giao dịch trong 300 giây, 9.095 biên nhận. Hàng chờ lớn nhất 11 giao dịch. |
| Độ trễ từ gửi ghi đến khi hoàn tất | p50 7,20 ms · p95 10,90 ms · p99 32,38 ms · lớn nhất 345,14 ms |
| Chép và phục hồi | `pg_dump` truyền sang `pg_restore` ở container PostgreSQL khác mất 184 ms. Kiểm tra tiếp số hàng và nội dung năm bảng trên hai bản. |
| Đổi phiên bản | Đăng nhập và nhận khung thế giới bằng bản dịch vụ cũ trên dữ liệu đã phục hồi. Mở lại bản hiện tại, gửi lại khoản cuối, đối chiếu XP và phiên bản từng người, tổng số biên nhận không đổi. |

Thời gian 184 ms chỉ tính bước chép và phục hồi tập dữ liệu thử trên **cùng máy**. Chưa có kết quả ngoài máy chủ, thời gian chuyển kết nối khi vận hành hoặc khả năng phục hồi dữ liệu thật sau 30 ngày.

### Dừng giữa giao dịch

Chạy `pnpm verify:world:recovery` với tài khoản và PostgreSQL tạm riêng cho từng ca. Dịch vụ dùng cùng bản dựng `0f625caab92c86b1`.

| Sự cố chủ động gây ra | Kết quả kiểm tra |
| --- | --- |
| Giữ khóa sổ khi một người mở ô II | Sau 2.121 ms, cả hai vùng đã dừng mô phỏng. Dịch vụ vẫn hoạt động, từ chối phiên mới với HTTP 503. Nhả khóa, chỉ có một giao dịch rèn. Lệnh lướt lúc tạm dừng không thực hiện bù. |
| Tắt đột ngột khi sắp ghi thưởng Quỷ Môn | Giao dịch chưa hoàn tất. So sánh toàn bộ nhân vật và sổ trước và sau khi dừng cho kết quả giống nhau. Khôi phục ở lớp 3 với 9 HP. Khi đánh tiếp, mỗi người nhận đúng 60 XP, 12 tro, một lần thử ấn và một mẫu mang mã của cổng. |
| Tắt thêm hai lần sau khi trả thưởng | An từ 12 XP, 3 tro lên 72 XP, 15 tro. Bình từ 1 XP, 0 tro lên 61 XP, 12 tro. Hai lần đăng nhập lại đều giữ đúng nhân vật và toàn bộ lịch sử giao dịch. |
| Tắt tiến trình Băng Hồ lúc giữ chỗ, đang ghi chủ mới và sau khi cả đội tới đích | Lần đầu hủy vé, cả đội ở bến. Hai lần sau phục hồi đúng hai người ở hồ. Chuyến về thành công. Mỗi người lần lượt có phiên bản chủ 1, 2 và 3. Người ngoài nhóm ở bến vẫn giữ phiên. |
| Dừng dịch vụ khi 20 máy khách tạm ngừng đọc | Thoát thành công sau 2.017 ms. Mở lại đúng nhân vật và tọa độ đã lưu. |

Bài thử ban đầu giả định cả hai nhân vật đều ở 0 XP cho tới khi cổng vỡ. Kiếm sĩ hồi sinh có thể hạ quái trên đường trở lại. Bài thử đã sửa để đối chiếu từng biên nhận với quái ở bãi, loại trừ quái do cổng gọi và kiểm tra phần tăng thêm từ cổng. Trong lượt trên, 12 XP ban đầu của An và 1 XP của Bình khớp với 13 biên nhận quái thường. Ở lượt trước trên bản `a9dc14b1ca3ee94b`, số dư ban đầu lần lượt là 16 và 0 XP. Khôi phục ở 139 HP, phần tăng thêm và số lần trao thưởng vẫn đúng.
