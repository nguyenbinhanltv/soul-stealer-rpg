# Hồn Kiếm · Kế hoạch giao bản mở rộng MMORPG

[Võ cảnh](realm-progression.md) · [Việc chuyên tu](#realms) · [Phạm vi mười nhóm](expansion-plan.md#scope) · [Hợp đồng giao diện](expansion-plan.md#ux) · [Thông số dự kiến](expansion-balance.md) · [T01–T16 gốc](plan.md#tests)

**Trạng thái** · Xem [tiến độ triển khai trên nhánh riêng](handoff.md) và [cách kiểm chứng](expansion-recovery.md). E01–E34 và V01–V06 là mã công việc. Các điều kiện nghiệm thu trong bảng vẫn áp dụng. Phần game đã triển khai tại [0fc3953](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/0fc39536df894576fae4c4ea128651ef641d2414) và [manifest de342fe](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/de342fe7ee7e3d2dbaa63219dd6b02c175aeedd3) là mốc so sánh.

## 1. Thứ tự ra bản

| Đợt | Bản phải chơi được | Phạm vi | Ngày công dự kiến |
| --- | --- | --- | ---: |
| R0 | Mở lại đúng nhân vật sau sự cố, giữ giao diện cũ, tắt được phần mới | E01–03 | 16–26 |
| R1 | Nhận việc, đi săn, về bến, chuyển võ cảnh và tự phá ba ải | E04–08 | 57–86 |
| R2 | Liên kết khách, tự kiếm vật liệu, nâng món, thử và đổi bộ | E09–14 | 42–66 |
| R3 | Đi thú, nuôi bạn đồng hành, qua hồ theo truyện, tự săn một vòng | E15–18 | 32–50 |
| R4 | Tổ đội vào Lò chìm, lưu ải, hạ ba boss và xem kết truyện | E19–22 | 42–64 |
| R5 | Lập bang, xây nhà đèn, đấu tự nguyện và đánh trận 2 đấu 2 | E23–27 | 37–58 |
| R6 | Kiếm đồng, trao tay, mua ngay, đấu giá và đối soát | E28–31 | 28–44 |
| R7 | Thử với người thật, phục hồi ngoài máy, kiểm chứng quy mô và tùy chọn 8 người | E32–34 | 23–36 |

**Giả định ước lượng.** Hai lập trình viên làm web và máy chủ, có hỗ trợ thiết kế nội dung, tạo tài sản, kiểm thử và vận hành khi cần. S = 2–4, M = 5–8, L = 9–14, X = 15–22 ngày công kỹ thuật. Phạm vi chính E01–E34 cần 277–430 ngày công, đã tính võ cảnh và ba ải. Nếu hai người có tổng tám ngày công hiệu quả mỗi tuần, tương đương khoảng 35–54 tuần làm kỹ thuật. R0–R1 cần 73–112 ngày công, khoảng 10–14 tuần theo cùng giả định. Đây là ước lượng ban đầu, chưa gồm thời gian chờ người dùng, duyệt nội dung, sản xuất tài sản gốc và hạ tầng bên ngoài. Đo lại sau R1 và R4. PR lớn chia thành thay đổi dữ liệu, hành vi máy chủ, giao diện rồi bật thử, mỗi phần hợp nhất được khi cờ đang tắt.

**Phần tăng do võ cảnh.** E04, E05, E06 và E08 tăng tổng cộng 24–34 ngày công so với phương án 60 tầng. Phần này đã nằm trong R1. [Sáu phần mở rộng V01–V06](#realms) cần riêng 62–94 ngày công. Nếu làm đủ hai phạm vi, dự kiến 339–524 ngày công, khoảng 43–66 tuần theo cùng giả định. Mốc 180 ngày trong bảng tu vi là thời gian người chơi tích lũy, độc lập với lịch sản xuất.

**Đường ưu tiên.** E01 → E03 → E04 → E05 → E06 → E08 cho chuyến đầu. E02 bảo vệ dữ liệu, E07 đi đường và E09 tài khoản có thể phát triển song song khi đủ điều kiện. Nghiệm thu R1 cần cả E02 và E07. Sau đó E09 → E10 → E11 → E12, cùng E13–14 hoàn tất vòng nghề. Khi thiếu thời gian, giữ R0–R2 và một đoạn truyện hoàn chỉnh. Hoãn mở chợ, chiến bang, sự kiện cạnh tranh hoặc tăng người. Không cắt sao lưu, chống cấp trùng hoặc duyệt hình.

**Ngay khi R1 chơi được** bắt đầu thu phản hồi tự nguyện trên bản mời và lưu mốc ngày đầu cho E32. Các đợt sau có nhóm thử riêng. Không chờ tới R7 mới biết có người quay lại hay không. E32 tổng hợp bằng chứng theo phiên bản, E33 quyết định có thể nâng quy mô. Mọi đợt có thể được thử dưới giới hạn hiện tại, các tính năng cần nhiều người hơn phải tắt trên bản thật.

<a id="tickets"></a>
## 2. Danh sách PR có điều kiện giao cụ thể

Mỗi hàng ghi người phụ trách chính **web**, **server**, **nội dung**, **QA** hoặc **vận hành**, kèm cỡ ước lượng. Mọi PR có giao diện kèm cả ảnh và hành trình thao tác. PR thay dữ liệu phải có thử nâng từ dữ liệu cũ, chạy lại và quay về bản đọc tương thích. Kết quả dưới đây là điều kiện đạt, chưa phải tuyên bố đã đạt.

### R0 · Bảo toàn game

| PR | Phụ thuộc | Thay đổi và phạm vi | Bằng chứng trước khi nhận |
| --- | --- | --- | --- |
| E01 · QA · S | #199 | Ghi commit, ảnh, bản phát lại, khung hình và biên nhận của ba khách thử ở cấp 1, cấp 8 và trên 12.000 XP | Lặp T01, T04, T13. Ghi rõ môi trường, ảnh tham chiếu, chi phí vào vùng. Không dùng dữ liệu thật |
| E02 · vận hành · L | E01 | Sổ phiên bản schema, thay đổi bổ sung, bộ cờ, kiểm tra sao lưu ngoài nút, cách đọc số liệu và ngắt ghi | Phục hồi sang DB độc lập, đối chiếu năm bảng gốc, mô phỏng lỗi sau chốt. Chưa có nơi sao lưu thì chặn mở rộng nhóm |
| E03 · web · M | E01 | Tách Sheet dùng chung nếu cần, quay lại trong bảng, giữ focus, hàng báo thiếu/đang gửi/lỗi. Ưu tiên [chơi ngang trên mobile](expansion-plan.md#mobile), kiểm tra bố cục và mất quyền toàn màn hình | Tất cả màn cũ và phím cũ hoạt động, ảnh chưa mở tính năng không đổi ngoài vùng được duyệt. Đã có: trang đang mở, thẻ, chỗ cuộn và chữ đã gõ được giữ khi quay lại và khi mất kết nối, lúc chờ bảng ghi *Đang đối chiếu…*. Lệnh lưu sổ chỉ gửi một lần cho tới khi có trả lời hoặc sau 4 giây |

### R1 · Một vòng cày mới hoàn chỉnh

| PR | Phụ thuộc | Thay đổi và phạm vi | Bằng chứng trước khi nhận |
| --- | --- | --- | --- |
| E04 · server · X | E02, E03 | Luật 10 cảnh, mốc bảo lưu, chứng nhận từng ải, nguồn đòn, chốt tại bia, biên nhận và đọc song song | [C01–05](realm-progression.md#tests). Kiếm sĩ cũ 20.315 XP ở Hóa Kình trung kỳ, 315/2.000. Hai lần chuyển giữ đủ bộ và số dư |
| E05 · web · L | E04 | Võ cảnh trong HUD, Nhật ký, Kiếm phổ, gợi ý tuyến, ghim, tổng kết và bảng xác nhận ở bia. Dùng mẫu việc có phiên bản | [C09](realm-progression.md#tests). Tải lại giữa việc, gỡ ghim, đổi thiết bị, mất gói rồi nối lại đều thấy đúng số còn thiếu |
| E06 · nội dung · X | E04–05 | Bà Tầm, thợ Lâm, chương I–II, cờ bấc, việc lặp và hồi tưởng. Dựng ba bài ở bến, Tập từng bước và tuyến thực địa Mượn lực | [C05–06](realm-progression.md#tests). Hai nhân vật khác lựa chọn chung một bãi. Khách cũ giữ các đèn đã nhận và chỉ lĩnh thưởng mới một lần |
| E07 · server · L | E03, E05 | Đồ thị đường đi, chỉ đường, đi tới, tránh nguy hiểm và hủy ngay bằng thao tác tay | Chưa qua cầu, băng khép, mục tiêu di chuyển và mất kết nối đều dừng đúng. Không đi xuyên hoặc vượt vé |
| E08 · QA · L | E04–07 | Thử chuyến 10/20/40 phút, đối chiếu chuyển cảnh, ba bài bằng tay, tắt cờ, so hai tuyến với E01. Dùng hồ sơ sát ngưỡng thay cho chờ đủ ngày | Cho thấy một việc đã kết thúc, một mục tiêu kế và biên nhận. Có báo cáo riêng bot và người thật, đánh dấu chưa đủ mẫu nếu cần |

### R2 · Danh tính và trang bị

| PR | Phụ thuộc | Thay đổi và phạm vi | Bằng chứng trước khi nhận |
| --- | --- | --- | --- |
| E09 · server · L | E02, E03 | Nhà cung cấp OIDC, định danh, xác nhận gắn khách, phiên và thu hồi thiết bị. Giữ đường khách khi nhà cung cấp tắt | Hai callback, tài khoản đã có nhân vật và mã cũ không ghi đè chủ. Đối chiếu toàn bộ số dư và lịch sử. Thử nội bộ giữ đăng nhập và dữ liệu, [không chuyển chủ khi mất Google](operations.md#mat-tai-khoan) |
| E10 · server · L | E04, E09 | Lệnh có phiên bản, sổ bút toán và chuyển chủ, ngăn chờ, xác nhận sau commit. Tài khoản khách có chủ nội bộ | Phát lại yêu cầu cũ không trừ lần hai. Lỗi giữa chừng, kho đầy và hai người nhận cùng lúc vẫn cân sổ |
| E11 · server · L | E10 | Tách ID vũ khí, bùa, vật liệu khỏi quyền công thức. Đổi tham chiếu ba bộ, giữ kho vân | Mỗi công thức đã sở hữu ánh xạ một món ban đầu khi phù hợp. Ba bộ dùng một món vẫn có một chủ. Đọc được bản cũ |
| E12 · web · M | E11 | Rèn +1…+9, khắc và thử ở hình nhân, giá theo phiên bản, tính chỉ số phía server. Có vật liệu khóa từ thợ | Dừng ngay sau thanh toán rồi gửi lại. Đối chiếu hai bảng chi phí, chuyển bộ không hồi HP, ảnh xem trước đúng chỉ số thực. Nêu rõ Nhẹ chân chuyên né, không tăng khả năng đỡ đòn |
| E13 · server · M | E05, E10 | Nút nghề, mỗi điểm hồi sau 5 phút theo tài khoản, công khai thác và hai tuyến ngoài vùng tranh chấp | Hai người thu cùng lúc, cùng người đổi phiên hoặc chết giữa thao tác. Không cướp phần hay nhân tài nguyên |
| E14 · nội dung · M | E12–13 | Ba nghề, 12 kỹ thuật hoặc công thức, sản xuất theo lô, nguồn khóa, đơn luyện nghề | Tự làm một phôi, nâng món đầu tiên, thử lô đầy kho. Kiểm tra đồ thị chế tạo không có vòng lãi, kể cả vật liệu khóa |

### R3 · Di chuyển, thú và tự săn

| PR | Phụ thuộc | Thay đổi và phạm vi | Bằng chứng trước khi nhận |
| --- | --- | --- | --- |
| E15 · web · L | E07, E11 | Hệ thống cưỡi, ngựa và hươu, hoạt ảnh lên xuống, tốc độ theo địa hình và hạ chi tiết | Server và dự đoán đồng ý khi xuống, không vượt đường cấm. Kiểm tra khớp yên, bóng, hoạt ảnh ở cả hai vùng. Đã có: bóng mềm dưới chân kéo dài theo thân thú và xoay theo hướng đi, thú đổ bóng thật ở mức đồ họa vừa và cao, trên điện thoại chỉ ở mức cao |
| E16 · web · M | E05, E13, E15 | Chim đèn, cáo trúc, sổ huấn luyện, ẩn thú người khác và gợi ý theo tầm nhìn | Không thêm người chiến đấu hoặc phần thưởng. Đổi chủ, trở về, nhóm chồng hình vẫn đọc rõ cảnh báo |
| E17 · nội dung · L | E06, E14–16 | Chương III–IV, hai mùa, lời hẹn tại miếu, mở thú, việc lặp, doanh trại NPC và gợi ý thực địa Giữ nhịp | Cả hai mùa và hai đường qua cổng chơi được. Người đã gióng chuông thấy việc mới mà không mất lối tắt |
| E18 · server · L | E07, E09–10, E13, E17 | Toàn bộ vòng tự săn, hạn mức trượt, bàn giao điều khiển, ghi nguồn tự động và tổng kết | Một chuyến chọn tuyến → đánh → thu → về → lặp. Hủy tay ở mọi trạng thái. Mất tín hiệu ngắn thì chuyến đứng yên, quá 5 giây mới dừng. Không phát đồ bán được, không nhận bù ngoại tuyến |

### R4 · Tổ đội và boss

| PR | Phụ thuộc | Thay đổi và phạm vi | Bằng chứng trước khi nhận |
| --- | --- | --- | --- |
| E19 · server · L | E02, E05, E10 | Tìm nhóm, sẵn sàng, giữ chỗ vào và ra, ID run, chủ mô phỏng và điểm lưu | Hai nhóm tranh chỗ cuối, dừng trước/sau đổi chủ, người cuối rớt mạng. Một nhân vật có một nơi hoạt động |
| E20 · nội dung · L | E12, E19 | Lò chìm, hai boss, bản đơn và 2–4 người, tính công cơ chế, làm lại từ điểm lưu | Thử các cỡ nhóm, đội thiếu Phá Sơn và đội có người mới. Xóa tiến trình boss chưa thắng, giữ biên nhận đã thắng |
| E21 · server · X | E20 | Điện Vọng Chuông, ba boss, quản lý run 24 giờ, chia công, nối lại, ghép bù ở mốc, ghi thành tích | Ba điểm ngắt trước/sau thanh toán mỗi ải. Hoàn tất 4 người và bản truyện đơn, không nhận lại khi làm mới trang |
| E22 · nội dung · L | E17, E21 | Chương V–VI, [12 tổ hợp lời hẹn](realm-progression.md#story), hồi tưởng, đường khắc thay thế và tuyến thực địa Trả kiếm | Sáu chương và việc phụ đều tới đích. Không sót lời thoại cho người cũ. Không ép raid, PvP hoặc mua đồ |

### R5 · Bang hội và đối đầu

| PR | Phụ thuộc | Thay đổi và phạm vi | Bằng chứng trước khi nhận |
| --- | --- | --- | --- |
| E23 · server · M | E03, E09 | Quyền riêng tư, chặn, báo cáo, hạn mức liên lạc, vai trò hỗ trợ và nhật ký xử lý | Chặn hai chiều trong mời/nhắn, tách xử lý hành vi khỏi dùng chung mạng, thu hồi quyền có hiệu lực ngay |
| E24 · server · L | E10, E23 | Tạo, xin vào, duyệt, rời, chuyển chủ, giải tán, bảng tin, kênh bang có kiểm duyệt | Thử cuộc đua hai lệnh duyệt, chủ vắng, đủ thành viên, thu hồi quyền khi bảng đang mở, lịch sử không mất |
| E25 · nội dung · M | E14, E24 | Công trình, mục tiêu cá nhân đóng góp, dấu ghi công, quà trang trí | Hai người hoàn tất được một dự án dài. Rời ngay lúc chốt không nhân đôi quà |
| E26 · server · L | E07, E12, E18, E23 | Khu PvP tự nguyện, chốt cờ, luật đánh, chuẩn hóa sát thương, bảo hộ, bỏ cuộc và kết quả | Mọi nguồn sát thương đều tôn trọng người tắt cờ. Tắt tính năng trong trận đưa về bến, không công bố kết quả dở. Biên bản trận ghi họ kiếm và cách điều khiển, cảm ứng hay máy tính, theo thứ tự thành viên. Bản cũ không có hai mục này |
| E27 · server · L | E19, E25–26 | Lịch đấu, danh sách chốt, trận giữ đèn 2 đấu 2, xử lý hủy, chấm điểm và phần thưởng | Hết chỗ, đến muộn, hòa, trưởng bang rời, vùng gián đoạn, phát kết quả hai lần không làm lệch điểm |

### R6 · Kinh tế có đối soát

| PR | Phụ thuộc | Thay đổi và phạm vi | Bằng chứng trước khi nhận |
| --- | --- | --- | --- |
| E28 · server · M | E09–10, E14, E18, E23 | Ví đồng, đơn thủ công có chứng từ, hạn mức, phí, quy tắc chủ và nguồn khóa | Kiểm tra tuần trượt, đồ từ auto, mua nguyên liệu rồi nộp, trộn chồng và nhập lại. Không tạo tiền ngoài nguồn duyệt |
| E29 · server · L | E11, E28 | Trao trực tiếp, giữ tài sản, hai xác nhận theo phiên bản và đối soát | Bên kia sửa lô đúng lúc bấm, rời bến, mất ACK, nhận trùng. Không có tài sản treo sau hạn |
| E30 · server · L | E29 | Tin bán trọn lô, lọc giá đơn vị, mua ngay, đấu giá, hoàn tiền, hạn và nhận offline | Hai lệnh mua đồng thời, hai giá bằng nhau, đặt sát hạn rồi dịch vụ dừng. Một tin, một người mua cuối, hoàn đúng |
| E31 · vận hành · M | E28–30 | Đối chiếu sổ, cảnh báo lạm phát, khóa theo chức năng, thao tác bù, phản hồi tranh chấp | Thử ba ví dụ [đối soát](expansion-balance.md#market) và sai lệch một đơn vị. Khóa tạo mới, xử lý xong lệnh cũ và phát lại báo cáo |

### R7 · Mở rộng có điều kiện

| PR | Phụ thuộc | Thay đổi và phạm vi | Bằng chứng trước khi nhận |
| --- | --- | --- | --- |
| E32 · QA · M | E08, E22, E27, E31 | Chốt so sánh các nhóm chơi, thử thiết bị thật, truyện, rèn, quay lại, phản hồi và vấn đề hỗ trợ | Báo cáo mốc đã quan sát, phần chưa có số liệu và quyết định giữ/sửa/dừng theo từng tính năng. Không giả định ngày 180 đã trôi qua. Bản đầu là [expansion-playtest.md](expansion-playtest.md), mới có số mô phỏng, chưa có người chơi |
| E33 · vận hành · L | E02, E19, E32 | Kiểm chứng T14 và T16 trên môi trường cô lập khi được cho phép. Đo ngân sách, thử khôi phục và quay lui | Nếu thiếu kết quả hoặc trượt, giữ bốn chỗ/vùng và bản mời. Chỉ nâng tới số đo được với biên dự phòng |
| E34 · server · L | E21, E27, E33 đạt | Raid 2 tổ × 4 và chiến bang 4 đấu 4 trong phiên riêng. Quyền trưởng từng tổ và chỉ huy, điểm chung và trở về | Đủ chỗ cả chiều về, hai tổ mất liên lạc độc lập, đo từng boss và chiến bang ở quy mô thực. Tắt lại được mà không làm hỏng bản bốn người |

### Chuẩn bị ngoài mã nguồn

| Khi cần | Người chịu trách nhiệm | Đầu vào phải có |
| --- | --- | --- |
| R0–R1 | Vận hành và thiết kế | Kho sao lưu ngoài nút, tài khoản thử riêng, mốc ảnh cũ, bảng lời thoại và điểm đặt NPC |
| R2 | Vận hành và thiết kế hệ thống | Ứng dụng OIDC riêng từng môi trường, nơi hỗ trợ liên kết lỗi, danh mục vật liệu và quy tắc nâng |
| R3 | Họa sĩ và hoạt họa | Hai thú cưỡi, hai thú nhỏ, dáng chạy, chờ, chuyển tư thế, mặt yên và phương án hình nhẹ. Duyệt độ đọc đòn trên điện thoại |
| R4 | Thiết kế màn chơi và QA | Hai không gian phụ bản, năm cuộc đấu, bản đồ cảnh báo, đường đơn và điểm lưu. Dùng mẫu hình đơn giản kiểm tra đòn trước khi làm hiệu ứng |
| R5–R6 | Vận hành cộng đồng và kinh tế | Quy trình xử lý báo cáo, kháng nghị, lịch trực, bảng phí, mẫu đối soát và quyền dừng giao dịch |
| R7 | QA và vận hành | Thiết bị thật, nhóm đồng ý thử, máy thử cô lập, lịch thử khôi phục và điều kiện dừng |

Mọi tài sản phát hành phải có quyền sử dụng, tệp nguồn tách khỏi gói chạy. Kiểm kê kích thước, phiên bản, tên khớp và ngân sách dựng hình cùng [hợp đồng tài sản](../../scripts/assets/contract.json). Chỉ mở bản quy mô lớn sau khi kiểm tra E34 và duyệt sức chứa.

<a id="realms"></a>
### Cảnh giới từ R1 và sáu phần chuyên sâu về sau

**Công việc đã nằm trong R1.** Làm theo thứ tự sau, mỗi bước chạy khi cờ tắt được. [Bảng tu vi](expansion-balance.md#realms) là hợp đồng số. [Bài và trạng thái](realm-progression.md#breakthrough) là hợp đồng chơi. Các mã V ở bảng sau không chặn E08.

1. **E04** tách luật thuần, thử biên, so với tám quyền cũ. Thêm bảng và sổ chứng nhận, đối chiếu dữ liệu cũ, rồi nối việc ghi công của từng thế và chốt ở bia. Ghi nguồn của đòn tay, F, quái nện và bài mô phỏng. R1 chưa có E10 nên chỉ ghi quyền, chưa tạo vật phẩm có giá trị.
2. **E05** đổi đồng thời chữ cấp, thoi, tiến độ cạnh hồn, gợi ý, tóm tắt, bảng rèn và trang Nhật ký. Từng bước dùng ảnh E01 đối chiếu. Không cho bản có hai cách tính tiến độ khác nhau ra nhóm mời.
3. **E06–08** mở ba ải với bản hình nhân và cách tập từng bước, hai chương đầu và nhánh thực địa Mượn lực. Giữ nhịp có thể tính từ chiến đấu hợp lệ trong R1. E17 thêm phần giới thiệu ngoài hồ. E22 mới thêm tuyến thực địa đầy đủ cho Trả kiếm. Trước đó, toàn bộ mười cảnh đều đạt được tại bến với đủ tu vi. Lưu vị trí ghim ở E07 và kiểm tra [demo cuối R1](#demo).
4. **Mỗi đợt sau** chạy lại C01–06, C09–10. Chạy C07 khi có sở trường hoặc thay bộ, C08 khi thêm nhánh truyện. E18 kiểm tra nguồn tự săn, E26 kiểm tra tắt hiệu ứng trong PvP. E32 đo ngày đủ tu vi, ngày thực phá, số buổi bị kẹt và điều muốn làm sau khi đạt đỉnh.

| Phần và cỡ | Cần trước | Thay đổi thêm | Điều kiện giao và cách tắt |
| --- | --- | --- | --- |
| V01 · Võ học · L | E08, E12 | Ô sở trường theo bộ, chọn để trống, ba bài thân pháp, Tá Lực và biến thể ở Thông Huyền. Dùng Kiếm kỹ, hình nhân và luật nhát ba | Thử cả hai gốc và nhát ba ở cận chiến. Đỡ không sinh thêm đòn. Tắt `body_art` trả về đòn gốc, vẫn đọc được bộ |
| V02 · Luyện khí và kiếm tu · X | V01, E11–12 | Bốn bài điều khí, bản mệnh theo họ, Truy Ảnh, kiểm tra đổi cặp và các lựa chọn đã lưu | Đổi họ ở 239/240 và 959/960, mục tiêu chết giữa lúc phóng, bỏ bộ và nhận lại. Tắt `sword_bond` giữ quan hệ và trả chọn mục tiêu về luật cũ |
| V03 · Trận pháp · L | V01, E14, E17 | Lối học đơn qua thợ, dấu tạm Trấn Lộ, bài đèn qua trúc dùng chung cho ba bộ | So [ba bộ và bộ trống](realm-progression.md#builds). Không đặt được qua vùng, không tăng tầm, không nhớ dấu sau chết. Tắt `formations` xóa dấu tạm |
| V04 · Sư đồ · X | E08, E22–23 | Mẫu bài có phiên bản, bạn tập NPC, mời và chấp nhận, giới hạn liên hệ, giải bằng bộ mượn, quyền rút chia sẻ | Tự giải được khi thầy vắng. Không có vòng tự nhận ấn. Chặn hai chiều. Tắt `teaching` dừng mời và tải bài mới, giữ ghi nhận. Thư chỉ gửi tên bài, chỉ dẫn hoặc thời gian và vài số nguyên về nhịp, không gửi phím bấm. Nhịp không còn giải được bài thì thầy Giang diễn thay |
| V05 · Bến nhà · L | E22, E25 | Bốn cảnh kết của bến đã có ở E22. Thêm góc kỷ vật cá nhân, đóng góp bản trưng bày ở bang và quyền giữ khi rời | Hai người đứng cùng nơi thấy đúng cảnh của mình. Tắt `home` ẩn lớp trang trí, giữ cảnh truyện và sổ kỷ vật |
| V06 · Hồi tưởng dài hạn · M | E22, V04–05 | Dùng lại mẫu Bốn hồi chuông của E22 để thêm một tuyến gắn bài người dạy và dấu quê nhà. Tách kỷ lục theo đợt khỏi tiến độ vĩnh viễn | Vào muộn vẫn xem chuyện và nhận đúng một lần, kỷ lục cũ không bị viết lại. Tắt `echoes` dừng tuyến mới, giữ hồi tưởng gốc |

**Phần học sâu theo cảnh.** V01 dựng khung [luyện cùng một chiêu qua nhiều cảnh](realm-progression.md#layers), gồm so sánh hai lần, dựng lại thế, biến thể thay thế ở VIII và trả về bộ trống. V02–03 thêm bài và điều kiện tương ứng cho từng môn. Xong chương III Bờ gọi đò (E17), cả 11 bài của ba môn và bài đưa đèn đều tập được cùng người lái đò, riêng bài trên cầu hẹp thì tập một mình. V04 nối phần truyền dạy ở IX–X. V06 cung cấp tuyến ôn lại ba thế. Dùng cùng bài cho mọi người đã vượt mốc khi tính năng ra mắt. Nhân vật chuyển tiếp tự làm bài chuyên tu để học biến thể, không phải phá lại cảnh.

**Ưu tiên khi thiếu thời gian.** Hoàn tất R1 và đường rèn solo của R2. Sau đó thử V01 và V02 trước hoạt động cạnh tranh. V03 chờ đủ nghề và địa hình. V04 đi sau quyền riêng tư, V05–06 đi sau kết truyện. Có thể thử bài mẫu và ký ức riêng ở R1, không đưa vào màn hình nút của nhánh chưa phát hành. Để duyệt V01–03 cần so cùng người, cùng trang bị và cùng tuyến với bộ trống. V04–06 cần bài thử cả người đơn và người trở lại sau thời gian vắng.

<a id="tech"></a>
## 3. Ranh giới kỹ thuật

### Điểm nối với mã hiện tại

| Hệ thống hiện tại | Mở rộng đề xuất | Điều phải bảo vệ |
| --- | --- | --- |
| [build.ts](../../src/world/build.ts), [route.ts](../../src/world/route.ts) | Tách bảng võ cảnh, điều kiện ải, đặc tính, công thức, mốc nhiệm vụ thành mô-đun thuần trong `src/world`. Kết quả chỉ số dùng chung cho server và màn so sánh | Không thay tape, bộ đồ hay sát thương sân hồ. Chỉ máy chủ được cấp công và sở hữu |
| [shore.ts](../../src/world/shore.ts), [zone.ts](../../src/world/zone.ts), [hits.ts](../../src/world/hits.ts), [telegraph.ts](../../src/world/telegraph.ts) | Đồ thị, chu kỳ nút, điều kiện tấn công, bộ luật PvP, boss và cơ chế tương tác | Mọi di chuyển, phạm vi trúng, nhịp đỡ, nguy hiểm và va chạm dùng cùng đồng hồ vùng 60 Hz |
| [protocol.ts](../../src/world/protocol.ts), [wire.ts](../../src/world/wire.ts), [world.ts](../../src/net/world.ts) | Danh sách khả năng, phiên bản gói, thông báo đổi dữ liệu riêng, đồng bộ lại phần thiếu | Giữ frame chuyển động gọn. Mất thứ tự yêu cầu bản mới, không gọi lại thao tác chi tiền |
| [WorldApp](../../src/engine/WorldApp.ts), [prediction.ts](../../src/world/prediction.ts), [WorldView](../../src/render/worldView.ts) | Phân xử điều khiển tay và tự động, dự đoán khi cưỡi, hiển thị NPC, thú, phù hiệu và cảnh báo | Trình duyệt được dự đoán tư thế. Chủ thể, quyền nhận, mốc truyện, trạng thái chốt do máy chủ quyết định |
| [World.tsx](../../src/ui/World.tsx), [WorldPanels](../../src/ui/WorldPanels.tsx), [WorldJournal](../../src/ui/WorldJournal.tsx), [world.css](../../src/styles/world.css) | Bảng nội dung theo ngữ cảnh, dùng lại Sheet, nhóm lựa chọn, thanh tiến độ, thông báo, cập nhật từng phần | Bảng đóng không giữ phím. Tải chậm hoặc lỗi online vẫn về được sân hồ. Không tạo hệ giao diện thứ hai |
| [main.ts](../../server/world/main.ts), [game.ts](../../server/world/game.ts), [party.ts](../../server/world/party.ts) | Xác thực, kiểm tra lệnh, quyền nhóm, chuyển chủ, thông báo phiên và hạn mức | Một luồng ghi có thẩm quyền. Đóng đường gửi từ phiên cũ khi chuyển thiết bị |
| [host.ts](../../server/world/host.ts), [region.ts](../../server/world/region.ts), [interest.ts](../../server/world/interest.ts), [load.ts](../../server/world/load.ts) | Quản lý run, phát thông tin theo tầm nhìn, đồng bộ thay đổi trạng thái, từ chối nhận thêm khi quá hạn mức | Không ghi DB hoặc truy vấn chợ trong vòng tick. Có ngân sách riêng cho tìm đường và mô phỏng từng ải |
| [store.ts](../../server/world/store.ts) và [kiểm thử lưu trữ](../../tests/world/storage.test.ts) | Tách di trú có số phiên bản, sổ tài sản và dịch vụ nhận lệnh. Tiếp tục khóa chủ và cam kết biên nhận | Bảo toàn `world_character`, `world_receipt`, `world_gate`, `world_region` và `world_crossing`. Bảng điểm SQLite ở dịch vụ riêng |

### Kênh liên lạc và quyền ghi

- **Giữ v2 trong phần tương thích.** GET `/world/session`, POST phiên và `/world/journal` tiếp tục phục vụ khách. Hiện tại client và server kiểm tra phiên bản. Cho client nhận danh sách khả năng ngay lúc vào. Nếu cần đổi cấu trúc frame, phát hành server đọc cả kiểu cũ và mới trước, tiếp đó phát hành client mới, cuối cùng mới dừng v2. Khi thiếu khả năng thì ẩn lối vào và chặn ở server. Client cũ không được ghi đè thuộc tính mới.
- **Kênh thời gian thực.** Giữ `/world/live`, epoch, thứ tự lệnh, ping, đồng bộ lại, ảnh đầy đủ khi vào và chuyển động gọn khoảng mỗi 4 tick. Chỉ phát đòn, chuyển động, mục tiêu gần, cờ giao chiến và thay đổi cần thấy. Không đưa cả kho, lời thoại, lịch sử chợ hoặc danh sách bang vào từng frame. Giữ giới hạn thông điệp WebSocket vào hiện tại là 1.024 byte, tách yêu cầu lớn sang HTTP giới hạn và phân trang.
- **Đường API mới dự kiến.** `/world/account/*` cho danh tính, `/world/objectives` cho tiến độ, `/world/inventory` cho truy vấn kho, `/world/runs` cho hàng chờ, `/world/guild` cho quản trị, `/world/trades` và `/world/market` cho đề nghị và tin. Các thao tác thay đổi chỉ dùng đúng một đầu nhận và cùng dịch vụ xử lý lệnh, có kiểm tra chủ và phiên. Tách dữ liệu công khai, dữ liệu của chính mình và dữ liệu cán bộ theo trường. Lấy tối đa 25 dòng/trang, dùng con trỏ ổn định.
- **Kết quả có thể truy lại.** Thông điệp thay đổi gồm ID yêu cầu, phiên bản đối tượng hoặc kho, ID mục tiêu và tham số lựa chọn. Không nhận XP, số dư, tỷ lệ rơi hay tổng tiền do trình duyệt tính. Kết quả gồm ID biên nhận, phiên bản mới, số dư liên quan và trạng thái. Bỏ cập nhật cũ, khi nhảy phiên bản thì đọc lại bản đầy đủ tương ứng. Với lệnh chưa rõ kết quả, đọc theo ID cũ trước.
- **Tách phiên, vị trí và tài sản.** Epoch loại lệnh từ kết nối cũ. Số thế hệ chủ của vị trí loại lệnh từ vùng cũ. Phiên bản kho, món, đơn và tài khoản loại thao tác với ảnh dữ liệu cũ. Không để một thay đổi điểm rèn làm hủy tất cả thao tác chỉ đọc. Các hành động truyện và chiến đấu cần kiểm tra vị trí tại thời điểm xử lý.
- **Một nguồn ghi.** Khởi đầu mọi thay đổi đi qua gateway giữ khóa hiện hữu. Bộ xử lý tin hết hạn chạy dưới quyền chủ đó, có giao dịch và mã kết thúc riêng. Đo thời gian chờ rồi giới hạn hoặc tách truy vấn chợ ra một kết nối chỉ đọc. Chưa mở thêm replica ghi. Chỉ cân nhắc Redis sau khi cần chia hiện diện hoặc thông báo liên tiến trình và đã đo nút nghẽn. Mất Redis không được làm biến mất tiền, quyền nhận hay trạng thái trận.

<a id="data"></a>
## 4. Mô hình dữ liệu và chuyển đổi

Tên dưới đây là đề xuất cho migration, ngoại trừ năm bảng gốc. Dữ liệu dễ thay đổi có phiên bản. Giá trị tiền dùng số nguyên với giới hạn kiểm tra, khi truyền vượt miền số nguyên an toàn của trình duyệt thì mã hóa chuỗi thập phân.

| Nhóm bảng đề xuất | Chủ và khóa quan trọng | Quy tắc nhất quán |
| --- | --- | --- |
| `account, identity, device_session, link_intent` | ID tài khoản, duy nhất cặp nhà cung cấp và subject, phiên thu hồi được, vé liên kết một lần có hạn | Một chủ cho mỗi UUID nhân vật. Tách đăng nhập khỏi quyền điều khiển. Chỉ lưu dấu kiểm tra của bí mật phiên |
| `realm_state, realm_proof, practice_choice` | Theo nhân vật, cửa, bước, nguồn, phiên bản luật và bộ I–III. [Luật chuyển tiếp](realm-progression.md#save) | Một nguồn XP, bằng chứng qua cửa gắn với mốc đã chốt. Lưu riêng nguồn chuyển tiếp. Bằng chứng tham chiếu công sự kiện, không ghi quyền nhận thứ hai |
| `milestone, quest_state, objective, event_credit` | Nhân vật, mã nội dung, nhánh, phiên bản nội dung, nguồn hoàn thành | Quyền mốc duy nhất theo nhân vật và mốc ổn định. Bước có thể lặp phải có ID lượt riêng, tách khỏi thưởng lần đầu |
| `item, stack, loadout_slot, craft_order` | Món có ID, một chủ, một vị trí, trạng thái khóa, phiên bản. Ô theo nhân vật, bộ, loại ô | Cùng món có thể được tham chiếu từ nhiều bộ của một chủ. Không thể đồng thời ở kho và trong đơn. Lô giữ nguồn vật liệu |
| `wallet, ledger_tx, ledger_entry, command_result, inbox, outbox` | Chủ, đơn vị, phần dùng được và phần giữ. Duy nhất mã lệnh theo chủ và nguồn trả theo người nhận | Số không âm, mọi bút toán có đối ứng kể cả phát và thu hồi. Một thông báo có thể gửi lại nhưng không thể lĩnh lại |
| `profession, node_claim, pet_bond, auto_trip, auto_credit` | Tài khoản và chu kỳ nút, tiến độ nghề/thú theo nhân vật, trạng thái chuyến, lịch sử cửa sổ hạn mức | Phần lẻ và hạn mức sống qua đổi phiên. Chỉ một chuyến hoạt động. Nuôi thú theo nguồn việc duy nhất |
| `instance_run, run_member, checkpoint, encounter_credit, travel_ticket` | ID run, phiên bản, người tham gia, thế hệ chủ, pha và mốc cuối đã chốt | Điểm lưu và thưởng cùng giao dịch. Có quyền trở về dù tổ giải tán. Vé phiên riêng tách khỏi vé thuyền cũ |
| `guild, membership, guild_role, contribution, war, duel, match_result` | Duy nhất một thành viên bang hoạt động mỗi tài khoản, một chủ, phiên bản danh sách thi đấu, khóa kết quả theo trận | Chức vụ được kiểm tra khi chốt. Khóa quà theo người, mục tiêu và đợt. Không nhận hai lần do đổi bang |
| `trade, offer_line, listing, bid, hold, settlement` | Đề nghị và phiên bản, hạn theo DB, mã giữ, duy nhất một kết toán mỗi đơn | Giữ vật và tiền trước khi chấp nhận, chốt hoặc hủy là hai nhánh loại trừ nhau. Chỉ mục theo trạng thái, hạn và ID |
| `moderation_case, block, audit_event` | Người báo, đối tượng, ID trận hoặc giao dịch, quyết định, vai trò xử lý | Giới hạn truy cập và thời gian lưu. Không xuất mã mời, cookie, mã khôi phục hoặc định danh liên kết ra báo cáo |

### Bốn bước chuyển dữ liệu không mất đồ

1. **Mở rộng.** Tạo trường cho phép rỗng, bảng và chỉ mục mới trong migration riêng có khóa và phiên bản. Tách tác vụ sửa dữ liệu dài khỏi khởi động gateway. Bản đọc cũ chạy được trước khi bật ghi. Ghi lại số dòng, tổng số dư và dấu kiểm soát theo ID trên dữ liệu thử.
2. **Chuyển theo lô.** Cấp chủ khách nội bộ từ UUID cũ. Chuyển quyền đã có, từng bộ, phần dư, mốc truyện, tu vi sẵn có và nguồn bảo lưu theo khóa ổn định. Dùng một ánh xạ cho một món cũ được nhiều bộ tham chiếu. Khách chưa liên kết giữ khả năng khôi phục. Dừng và tiếp tục được ở bất kỳ lô nào.
3. **Đối chiếu rồi đổi đường đọc.** Trước khi chuyển, JSON cũ là nguồn cho trường đang chuyển, bảng mới được so ngầm. Khi chuyển, chốt mốc phiên bản và bật ghi một nguồn, tạo bản tương thích để đọc cũ trong cùng giao dịch nếu cần. Không cho hai đường ghi cạnh tranh. So số lượng, XP, mảnh, tro, ấn, thông thạo, vân, công thức, ba bộ, tọa độ và quyền trên từng nhân vật. Dữ liệu thiếu ánh xạ vào danh sách xử lý, không tự thay bằng bộ mặc định.
4. **Thu hẹp muộn.** Giữ cột và đường đọc tương thích tối thiểu hai lần phát hành ổn định, qua phục hồi, kiểm tra không còn client cũ cần ghi và duyệt kế hoạch riêng trước khi bỏ. Nếu đã có giao dịch mới, chỉ hạ về phiên bản hiểu schema và quyền sở hữu đó. Không nạp bản sao cũ đè lên các khoản vừa chốt.

### Giao dịch mẫu và thử lỗi

**Nâng vũ khí từ +5 lên +6.** Xác thực phiên và quyền truy cập, tra kết quả theo ID yêu cầu trước khi so phiên bản đồ. Nếu cùng ID, cùng nội dung thì trả lại kết quả đã có. Nếu khác nội dung thì từ chối. Khóa nhân vật và món theo thứ tự chuẩn, kiểm tra lò, trạng thái giao tranh, mức, công thức, hai phôi, 28 tinh thạch và 336 tro. Cùng giao dịch trừ vật, đổi mức, ghi biến động, tăng phiên bản và tạo biên nhận. Chỉ thông báo sau khi commit. Gửi lại ở thời điểm đã mất kết nối không tạo lần rèn thứ hai.

**Phiên mua bán.** Chọn thứ tự khóa chung cho mọi luồng chốt, hủy và hết hạn, ví dụ khóa bản ghi giao dịch, các chủ theo UUID, ví theo đơn vị rồi vật theo ID. Kiểm tra lại điều kiện sau khi khóa. Ghi người nhận mới, phí, nội dung ngăn chờ và biên nhận cùng lúc. Nếu DB yêu cầu thử lại, tiếp tục cùng ID và giới hạn số lần. Không đợi thao tác con người khi đang giữ khóa DB.

**Vào ải.** Không đổi `Area` của vé thuyền thành một chuỗi tùy ý. Bổ sung ID phiên bản đồ riêng gồm loại bản đồ, run và thế hệ chủ. Giữ chỗ đích và đường về, đóng nhận đầu vào cũ, ghi nốt thưởng, khởi tạo bản chờ tại đích, rồi commit đổi chủ cả nhóm. Đích chỉ hoạt động sau commit. Hết hạn trước commit trả tất cả về nguồn. Sau commit ưu tiên phục hồi từ chủ mới. Điểm về không còn hợp lệ thì chọn bến an toàn đã mở.

**Thử dừng tại bốn điểm.** Trước giữ chỗ, sau giữ nhưng chưa chốt, sau commit trước thông báo và sau thông báo trước khi client lưu. Kiểm tra sau khởi động lại không thừa quà, mất tiền, nhân đôi người hoặc để chỗ chờ vô hạn. Tác vụ xử lý tin hết hạn, vé cũ và ngăn chờ phải chạy lặp lại an toàn.

<a id="qa"></a>
## 5. Nghiệm thu và bằng chứng

### Ma trận nối với mục 8 trong kế hoạch gốc

| Ca | PR áp dụng | Bổ sung khi triển khai |
| --- | --- | --- |
| T01 · Luật cũ | E01, E03, E12, E26 | Cùng tape và seed cho cùng kết quả. Chơi sân hồ, ngày, duel, Sandbox, Kiếm Đường, replay và bảng điểm, không tham chiếu đồ online |
| T01b · Xoay điện thoại | E03, E32 | Chạm vào trận, chấp nhận hoặc từ chối khóa, thả tay khi xoay, thử ngang hai chiều ở cả hai chế độ. Giữ một phiên, các nút ngoài tai thỏ, không gửi lại lệnh khi đổi chiều. Thử thật và giả lập ghi riêng |
| T02 · Cùng đánh | E13, E16, E18, E20 | Tay và auto cùng bãi, thú đứng gần, đảo thứ tự nhập. Không nhận thay người khác, không tạo công từ thú |
| T03 · Phản đòn | E12, E15, E21, E26 | Thử các biên tick với chuyển trạng thái cưỡi, biến thể kiếm, khung PvP và mạng chập chờn |
| T04 · Vào bến | E03, E09, E17 | Khách cũ, có lời mời, hết hạn, nhà cung cấp bận. Có lối quay lại, bấm hai lần chỉ tạo một nhân vật |
| T05 · Khám phá | E05–07, E15, E17–18 | Đổi mùa, bỏ qua thoại, cột mốc chưa mở, định tuyến qua cầu, chết trên thú, hủy tự săn bằng tay cầm |
| T06 · Luyện kiếm | E04–08, E11–12, V01–03 | Thử sát hai phía của 28 mốc, ba ải, giữ tu vi, ba họ, hai gốc, mọi bộ và tắt từng sở trường. Xem [C01–C10](realm-progression.md#tests) |
| T07 · Cổng | E06, E20–22, E27 | Giữ luật thưởng muộn, mốc boss và quyền thành tích. Kiểm tra góp công cơ chế, không đứng chờ ăn thưởng |
| T08 · Mất mạng lúc thưởng | E04, E10, E13, E18, E20, E27–31 | Ngắt trước và sau commit của mỗi nguồn. Chỉ chốt một lần, xác nhận trễ lấy lại được trên máy khác |
| T09 · Rèn và kho | E10–14, E28–31 | Hết chỗ, chia lô, vật khóa, đổi bộ, tháo đồ, giữ tài sản, hai người mua, sai đơn vị, ngăn chờ |
| T10 · Nối lại | E09, E15–19, E24 | Mất 5 và 35 giây, tab ẩn, chuyển phiên, thu hồi quyền. Một nhân vật, một chủ và không tự săn ngoài phiên |
| T11 · Tổ đội | E19–27 | Rời tổ khi thắng, người mới được hướng dẫn, quyền trưởng nhóm, mất người trước trận bang, hai tổ chờ cùng cửa |
| T12 · Tiến trình | E04–08, E12–14, E18, E32, V01–06 | [Phiếu 12 người](operations.md#nguoi-choi), quan sát từ lần đầu, đánh giá ngày 7/30 và thêm ngày 90/180. Ghi riêng thời gian tay, tự động và thời gian đợi |
| T13 · Tắt online | E02–03 và mọi đợt | Tắt từng tính năng, chặn máy chủ hoặc dựng web không có world. Không có nút treo, không gửi điểm online sang bảng cũ |
| T14 · Dồn người | E19, E21, E27, E33–34 | Còn mở. Bổ sung vùng có thú, nhiều đường tự đi, boss nhiều pha, người xem và chợ. Chỉ chạy khi được yêu cầu lại trên máy thử |
| T15 · Chuyển vùng | E07, E15, E19–22, E34 | Thuyền đầy, hết chỗ trả về, sai thế hệ chủ, giữ chỗ hết hạn, dừng worker và khởi động lại giữa mốc |
| T16 · Phục hồi | E02, E10–11, E29–31, E33 | Phục hồi từ ngoài nút sang DB tách biệt, đối chiếu sổ và ngăn chờ, thử phiên bản tương thích trước đó và đo thời gian |

**Đường kiểm tra sẵn có.** Chạy trong môi trường tách biệt với DB dùng tạm. Đặt `HK_LOAD_SECONDS=0` để tắt phần thử tải của lệnh tổng. Không trỏ `WORLD_TEST_DB` vào dữ liệu người chơi.

| Nhóm | Lệnh hiện có và phạm vi cần mở rộng |
| --- | --- |
| Web và luật | `pnpm typecheck`, `pnpm test`, `pnpm assets:check`, `pnpm build` và `VITE_WORLD=1 pnpm build`. So cả hai cấu hình |
| Phiên, giao diện, lưu trữ | `HK_LOAD_SECONDS=0 pnpm verify:world` và `pnpm verify:world:play`. Mở rộng [kiểm tra hẹp](../../scripts/verify/world-layout.mjs) và hành trình với nội dung mới |
| Khôi phục và giao dịch | `pnpm verify:world:recovery`. Bổ sung ca nâng đồ, thanh toán hai chủ, hủy tin, gắn tài khoản và đổi run trên DB tạm |
| Cân bằng | `pnpm verify:world:balance` là mẫu cho tuyến hiện có. Viết thêm mô hình dài hạn và cửa sổ hạn mức, so từng mốc với [bảng số](expansion-balance.md#pace) |
| Vào bản phát hành | `bash scripts/k3s.sh check` với `KUBE_CONTEXT` trỏ tới đúng cluster thử và kiểm tra HTTP trên tên miền với [http.mjs](../../scripts/verify/http.mjs). Không gửi điểm giả lên bảng thật |

### Ngân sách giữ từ bản gốc

- Từ sau xác thực đến điều khiển được ở 25 Mbit/s, RTT 50 ms, p95 tối đa 8 giây lần đầu và 3 giây khi có bộ nhớ đệm. Đo 30 lần mỗi trường hợp. Không tải model raid ở Bến Đèn.
- Khung hình p95 khi đánh tối đa 20 ms trên laptop, 33,3 ms trên điện thoại. Game cũ không chậm hơn mẫu chuẩn quá 5%. Đo trên GPU và thiết bị thật. SwiftShader dùng kiểm tra chức năng và hồi quy hình.
- p95 phản hồi tư thế cục bộ tối đa 50 ms. Ở RTT 100 ms, p95 từ tick chạm tới thấy xác nhận tối đa 120 ms. Không che mất đòn báo trước khi có thú hoặc bảng.
- Tick p95 tối đa 12 ms, p99 tối đa 16,67 ms. Không tích lũy chậm quá hai tick liên tiếp. Theo dõi riêng từng vùng, từng loại run và thời gian giữ chỗ. Không suy ra sức chứa từ trung bình.
- p95 trên cửa sổ một giây tối đa 30 kB/s xuống và 4 kB/s lên mỗi người ngoài ảnh ban đầu. p95 từ chốt tới biên nhận tối đa 500 ms khi DB khỏe. Một khoản mất, trùng hoặc hai chủ cùng lúc đều chặn mở tiếp.

**Các điều kiện còn thiếu.** [Báo cáo bản thử](playtest.md#checklist) ghi T14 dừng sau 5/30 lượt, có lần chậm quá giới hạn. Chưa xác định được số người an toàn. T12 thiếu nhóm người thật. Phục hồi cơ sở dữ liệu dùng tạm thành công không thay cho T16 từ ngoài nút. Các trường hợp này tiếp tục được đánh dấu chưa nghiệm thu. Kế hoạch không khởi động lại thử tải.

### Dữ liệu để ra quyết định

Đề xuất ghi sự kiện `realm_ready, trial_attempt, trial_solved, realm_confirmed, practice_changed, vow_resolved, goal_pinned, quest_step, route_stopped, forge_preview, forge_committed, trip_closed, encounter_settled, market_settled, session_recovered` với mã thử ẩn danh, phiên bản luật và nội dung, võ cảnh, khoảng tu vi, nguồn chuyển tiếp hay tự qua, thiết bị, loại hoạt động, trạng thái, lý do và thời lượng. Không ghi tên, email, mã mời, token, lời nhắn hoặc danh sách bạn vào phân tích. Phân quyền riêng sổ kiểm toán. Đề xuất giữ sự kiện thử 30 ngày rồi tổng hợp, giữ mốc nhóm có đồng ý và khóa giả danh tối thiểu cần thiết cho lần khảo sát 180 ngày, xóa liên kết khi kết thúc hoặc khi rút đồng ý.

| Người xem | Tín hiệu | Hành động |
| --- | --- | --- |
| Thiết kế | Tỷ lệ tự tìm được việc, số phút mở ô II, tần suất đổi bộ, việc bỏ dở, thu nhập theo tuyến và mức đồ | Đo đường đi, nguồn và phần thiếu, chỉnh một biến mỗi lượt. Không gộp số liệu bot và người |
| Võ cảnh | Số đủ tu vi, số có bài, số chủ động phá, thời gian giữa ba sự kiện, cách giải theo thiết bị, nhóm chuyển tiếp tách riêng | [Tiêu chí C01–C10](realm-progression.md#tests). Một lỗi mất tu vi hoặc chốt trùng phải dừng mở rộng. Xác định lý do chờ trước khi đổi ngưỡng |
| QA | Trạng thái menu, nút bị che, kẹt hướng, giả lập chuyển tab, chênh ảnh và thời gian phản hồi | Lập ca tái hiện trên cùng cấu hình. Lỗi chặn tiến trình hoặc mất điều khiển phải sửa trước đợt kế |
| Vận hành | Mất chủ, lần worker khởi động lại, hàng ghi, tuổi lệnh, cờ giới hạn, báo động đĩa, WAL và tuổi bản sao | Ngừng nhận thêm, khóa thao tác liên quan, bảo toàn phiên đang có. Điều tra trước khi mở lại |
| Kinh tế | Bút toán không cân, mức nắm giữ, đơn hết hạn chưa trả, chủ trùng, nguồn tự săn đi vào chợ | Sai một lần thì khóa tạo giao dịch ở luồng đó, giữ cho phép đối chiếu và hoàn hợp lệ |
| Cộng đồng | Thời gian ghép đội, tỷ lệ hoàn tất khi đi đơn, báo cáo quấy rối và giao chiến sai cờ | Tắt phạm vi có lỗi độc lập. Giữ truyện, săn PvE và đường đi an toàn hoạt động |

Chốt mỗi đợt bằng commit, phiên bản dữ liệu, cấu hình cờ, mẫu thử và số người thật, số phiên, phân vị, lỗi mở, ảnh trước/sau, kết quả chạy lặp, thời gian phục hồi, quyết định mở tiếp hoặc dừng và người chịu trách nhiệm.

<a id="release"></a>
## 6. Triển khai qua Argo CD, phục hồi và quay lui

### Giữ kiến trúc nhỏ cho tới khi cần đổi

Tại lần phát hành #199, [manifest](../../deploy/k3s/app.yaml) triển khai web và board, một gateway World theo chiến lược Recreate và cụm CloudNativePG một instance dùng Longhorn 5 GiB. Web và bảng điểm vẫn chạy khi World tắt. `/world/` đi riêng tới gateway. Xác minh được kết nối PostgreSQL 18.7 bằng TLS 1.3 và hai tiến trình vùng hoạt động. Không suy ra có dự phòng ngoài nút từ việc volume đã được gắn.

Giữ thông tin đăng nhập và lời mời ở Secret, CA trong volume chỉ đọc. Không đưa giá trị thật hoặc bản sao nhân vật vào Git hay ảnh kiểm thử. Nếu có môi trường thử độc lập, dùng namespace, DB, tài khoản đăng nhập và tên miền riêng. Không mở `/metrics` và `/readyz` của World qua ingress. Dung lượng chạm 70% thì đo tốc độ tăng của biên nhận, bảng lệnh, chỉ mục và WAL, lên lịch mở rộng trước 85%. Không xóa sổ tài sản để giải phóng dung lượng.

### Cờ chức năng đề xuất

Giữ `VITE_WORLD` cho gói web. Bổ sung cờ do máy chủ công bố cho từng tài khoản hoặc nhóm thử, mặc định tắt với nội dung mới. Máy chủ kiểm tra lại quyền khi nhận lệnh. Tắt không làm mất dữ liệu đã sở hữu. Có trạng thái chờ rút phiên trước khi dừng hẳn.

| Cờ theo năng lực | Bật khi | Khi thu hồi |
| --- | --- | --- |
| `realm_view, realm_trials, realm_commit` | Phụ thuộc `progression`. Bật thử đủ bộ sau khi chốt tập chuyển tiếp, đọc ngầm khớp, bài ở bến và xác nhận đã qua C01–06, C09–10 | Dừng chốt trước, sau đó ẩn bài và trả về hiển thị cũ. Giữ tu vi, quyền đã ghi và bài dở. Không bật màn chờ ải khi không có cách chốt |
| `body_art, sword_bond, formations, teaching, home, echoes` | Theo V01–06, kiểm tra cả quyền từng người và tương thích dữ liệu | Tắt độc lập theo bảng V. Thu hồi hiệu ứng, không xóa bài đã học hoặc lời hẹn. Trong `WORLD_FEATURES`, `arts` hoặc `all` bật cả ba môn. Muốn tắt riêng một môn thì bỏ `arts` và ghi tên hai môn còn lại |
| `progression, story, navigation` | R1 có thể đọc dữ liệu cũ, thưởng một lần, ảnh được duyệt | Trả gợi ý về tuyến hiện hành. Dừng di chuyển, giữ XP và bước dở |
| `link_account, gear, professions` | R2 có thể khôi phục khách, đối chiếu vật và ví | Tắt tạo liên kết, rèn và thu mới riêng biệt. Người đã liên kết vẫn cần đường đăng nhập và khôi phục. Giữ dữ liệu nâng |
| `mounts, companions, auto_hunt` | R3 đạt kiểm tra di chuyển, hiệu năng và hạn mức | Xuống thú tại điểm an toàn, ẩn hiệu ứng, đóng chuyến và chốt phần đã nhận |
| `instances, raid, raid_eight` | R4 cho tới bốn người. Tám người cần E33 và E34 | Không tạo run mới, lưu mốc hoặc đưa về bến. Giữ quyền nhận lại, không tự hạ số người trong trận |
| `guild, guild_chat, open_pvp, guild_war` | R5 có hỗ trợ, quyền, kiểm duyệt và khu an toàn | Tắt sát thương PvP tức thì, hủy kết quả dở, trả người về. Có thể tắt nhắn tin riêng mà vẫn xem được bang |
| `trade, market_buyout, auction` | E31 đạt, khôi phục đã thử, đối soát sạch | Dừng tạo mới, bảo toàn lệnh đã chốt, hết hạn và hoàn đúng chủ. Không ngừng cả tiến trình giữa lúc chuyển tiền |

**Các bước cho mỗi lần mở bản.**

1. Với dữ liệu mới, chụp mốc và khôi phục thử trước. Dùng kho ngoài nút và lưu WAL liên tục với phương án plugin tương thích [CloudNativePG 1.31](https://cloudnative-pg.io/docs/1.31/backup/). Đề xuất bản cơ sở mỗi ngày, cửa sổ khôi phục 14 ngày, cảnh báo WAL chậm quá 5 phút. Kiểm tra thực tế mục tiêu mất không quá 5 phút dữ liệu khi mất ổ và phục vụ lại trong 60 phút. Lỗi tiến trình đơn lẻ phải giữ đủ mọi khoản đã xác nhận.
2. Trên PR, chạy kiểm tra web gốc, web bật World, hai trình duyệt, DB tạm, kiểm tra quyền, thử lỗi, ảnh và các mốc E tương ứng. Dựng ba image ứng viên, xác nhận mời đúng và sai, kiểm tra tắt sạch. Bổ sung đường dẫn mới vào bộ lọc [world.yml](../../.github/workflows/world.yml) khi tách mô-đun.
3. Hợp nhất vào main. [image.yml](../../.github/workflows/image.yml) xuất bản ba image cùng SHA. [k3s.sh](../../scripts/k3s.sh) ghi manifest vào nhánh deploy. Đối chiếu SHA đã xuất bản, SHA của nhánh deploy và revision Argo CD. Nếu có commit khác nối tiếp, xác minh quan hệ tổ tiên và thay đổi liên quan, không ghi đè nhánh bằng bản cũ.
4. Với một gateway Recreate, báo thời gian bảo trì ngắn, từ chối lệnh mới, chốt quyền, xả hàng ghi và nhường khóa chủ trước khi nhận phiên mới. Theo dõi CNPG sẵn sàng, Argo CD Synced và Healthy, rollout đầy đủ, một khóa chủ, vùng hoạt động, kết nối TLS, journal chỉ trả cho chủ, WebSocket nhận frame và game cũ còn chơi được. Không sửa trực tiếp Deployment để lách GitOps.
5. Bật cờ với thành viên thử đã chọn, có thể bắt đầu bằng một người rồi một tổ trong giới hạn. Kiểm tra sau một chuyến, 24 giờ và bảy ngày về quyền thưởng, sự cố, chờ bãi và rời game. Chỉ mở cho nhóm tiếp theo nếu số liệu và vận hành cho phép. Số tài khoản được mời khác số phiên đồng thời.
6. Nếu trượt, tắt cờ hẹp nhất, dừng tạo lệnh có rủi ro, bảo toàn sổ. Quay về manifest chứa bộ image tương thích đã kiểm chứng qua nhánh deploy và xác nhận lại qua Argo CD. Việc quay lui ứng dụng không tự hoàn tác DB. Nếu nghi mất dữ liệu, phục hồi điểm thời gian sang cụm cách ly, so sổ và xác nhận quyền nhận trước khi quyết định chuyển nguồn. Không đồng bộ ngược số dư từ trình duyệt.

<a id="changes"></a>
## 7. Phạm vi thay đổi và cách quay lui theo PR

Ghép từng dòng với [điều kiện nhận PR tương ứng](#tickets). Cột giữa là tên tệp **đề xuất** để định phạm vi, có thể điều chỉnh khi tách PR. Dữ liệu đã ghi luôn phải được giữ khi tắt một chức năng.

| Việc | Điểm vào hiện có | Tệp chính dự kiến thêm | Rủi ro và cách quay lui |
| --- | --- | --- | --- |
| E01 | `scripts/verify/world-layout.mjs` | `scripts/verify/world-baseline.mjs` | Ảnh lệch do thời điểm chụp. Giữ mẫu đã duyệt, chỉ thay bộ tạo mẫu |
| E02 | `server/world/store.ts` | `server/world/migrations.ts`, `server/world/features.ts` | Khóa bảng quá lâu. Hoãn lô tiếp theo, giữ schema bổ sung, quay về bộ đọc cũ |
| E03 | `src/ui/World.tsx`, `src/styles/world.css` | `src/ui/WorldSheet.tsx` | Thất lạc focus, chồng nút. Quay lại Sheet cũ cùng ảnh E01 |
| E04 | `src/world/build.ts`, `src/world/zone.ts`, `server/world/store.ts` | `src/world/progression.ts`, `server/world/realms.ts` | Sai cửa hoặc thưởng trùng. Dừng chốt, tiếp tục ghi XP gốc, đối chiếu từng nguồn |
| E05 | `src/world/route.ts`, `src/ui/WorldJournal.tsx`, `src/ui/World.tsx`, `src/ui/WorldPanels.tsx` | `src/world/objectives.ts`, `src/ui/WorldRealm.tsx` | Mất ghim. Giữ bước truyện, quay về gợi ý mặc định |
| E06 | `src/ui/WorldPanels.tsx`, `src/world/zone.ts` | `src/world/story/shore.ts`, `src/ui/WorldDialogue.tsx`, `src/world/realmTrials.ts` | NPC chặn đường cũ. Tắt thoại và dùng hành động địa điểm cũ |
| E07 | `src/world/shore.ts`, `src/ui/WorldAtlas.tsx` | `src/world/navigation.ts` | Tắc đường, xuyên cầu. Dừng lái, giữ ghim tĩnh |
| E08 | `scripts/verify/world-cohort.mjs` | `scripts/verify/world-goals.mjs`, `tests/world/realms.test.ts` | Lẫn dữ liệu thử. Tắt thu thập, loại nhóm lỗi khỏi kết luận |
| E09 | `server/world/main.ts`, `src/ui/WorldEntry.tsx` | `server/world/accounts.ts`, `src/ui/WorldAccount.tsx` | Gắn sai chủ. Khóa liên kết mới, giữ đăng nhập đã có, đối chiếu vé |
| E10 | `server/world/store.ts` | `server/world/ledger.ts`, `server/world/inbox.ts` | Lệch sổ. Dừng thao tác liên quan, chuyển chỉ đọc và đối chiếu |
| E11 | `src/world/build.ts`, `server/world/store.ts` | `src/world/items.ts`, `server/world/inventory.ts` | Hai bộ nhân đôi món. Khóa sửa trang bị, đọc qua ánh xạ đã xác minh |
| E12 | `src/ui/WorldPanels.tsx` | `src/world/enhance.ts`, `src/ui/WorldEnhance.tsx` | Cộng dồn chỉ số. Tắt hệ số bổ sung và thao tác trả phí, giữ lịch sử |
| E13 | `server/world/region.ts` | `src/world/harvest.ts` | Nhận lặp một nút. Ngừng tạo quyền thu mới, duy trì đường thợ khóa |
| E14 | `src/ui/WorldPanels.tsx` | `src/world/professions.ts`, `server/world/crafting.ts` | Có vòng chế tạo sinh lời. Vô hiệu công thức sai, chốt lô đã cam kết |
| E15 | `src/world/prediction.ts`, `src/render/worldActor.ts` | `src/world/mount.ts`, `src/render/worldMount.ts` | Lệch vị trí cưỡi. Xuống tại điểm an toàn và trả tốc độ đi bộ |
| E16 | `src/render/worldView.ts` | `src/world/companion.ts`, `src/render/worldPet.ts` | Che đòn hoặc lộ mục tiêu. Dừng gợi ý, ẩn thú, giữ công nuôi |
| E17 | `src/world/route.ts` | `src/world/story/lake.ts` | Kẹt theo mùa. Bật lại đường thuyền và miếu theo cờ cũ |
| E18 | `src/engine/WorldApp.ts`, `server/world/game.ts` | `server/world/autoHunt.ts`, `src/ui/WorldHunt.tsx` | Không hủy khi mất phiên. Đóng chuyến, xóa đầu vào, giữ tự chém |
| E19 | `server/world/host.ts`, `server/world/party.ts` | `server/world/instances.ts`, `server/world/matchmaking.ts` | Hai chủ hoặc kẹt chỗ. Tắt lập phiên, giải phóng vé chưa chốt, đọc chủ đã ghi |
| E20 | `src/world/zone.ts`, `src/world/telegraph.ts` | `src/world/encounters/kiln.ts` | Tắc ải. Khóa cửa mới, trả về bến tại mốc đã ghi |
| E21 | `server/world/region.ts` | `src/world/encounters/bell.ts`, `server/world/checkpoints.ts` | Lặp quà boss. Dừng chốt ải lỗi, khôi phục từ quyền theo run |
| E22 | `src/ui/WorldJournal.tsx` | `src/world/story/return.ts` | Mất kết truyện. Tắt hồi tưởng mới, giữ nhánh đã chọn |
| E23 | `server/world/main.ts` | `server/world/moderation.ts` | Lộ thông tin hoặc tự cấp quyền. Dừng kênh chữ, giữ chặn và báo cáo |
| E24 | `server/world/party.ts` | `server/world/guild.ts`, `src/ui/WorldGuild.tsx` | Sai chức vụ. Đóng thay đổi thành viên, đối soát chủ |
| E25 | `src/ui/WorldPanels.tsx` | `server/world/guildWorks.ts` | Tính điểm hai lần. Khóa đóng góp, tính lại tổng từ nguồn duy nhất |
| E26 | `src/world/hits.ts`, `src/world/zone.ts` | `src/world/pvp.ts` | Trúng người ngoài cuộc. Tắt PvP cả ở bước tạo lẫn xử lý đòn bay |
| E27 | `server/world/party.ts` | `server/world/guildWar.ts` | Chốt sai kết quả. Ngừng trận mới, hoãn xếp hạng để đối chiếu |
| E28 | `server/world/store.ts` | `server/world/wallet.ts` | Tạo đồng ngoài ngân sách. Khóa nguồn phát, giữ tra cứu |
| E29 | `src/ui/WorldPanels.tsx` | `server/world/trade.ts`, `src/ui/WorldTrade.tsx` | Đổi vật sau xác nhận. Hủy đề nghị chưa chốt, hoàn phần giữ |
| E30 | `server/world/main.ts` | `server/world/market.ts`, `src/ui/WorldMarket.tsx` | Bán hai lần. Khóa tin mới, xử lý hoàn hoặc kết toán theo trạng thái bền vững |
| E31 | `server/world/timing.ts` | `scripts/verify/world-audit.mjs` | Đối soát bỏ sót khoản giữ. Chạy lại trên ảnh đọc nhất quán, không sửa số dư tự động |
| E32 | `docs/mmorpg/playtest.md` | `docs/mmorpg/expansion-playtest.md` | Mẫu sai lệch. Tách phiên bản, giữ báo cáo cũ, hoãn kết luận |
| E33 | `deploy/k3s/app.yaml`, `scripts/verify/world-limits.mjs` | `docs/mmorpg/expansion-recovery.md` | Trượt ngân sách hoặc mất dữ liệu. Quay mức mời trước, không tăng replica ghi |
| E34 | `server/world/host.ts`, `server/world/party.ts` | `server/world/raidRoster.ts` | Không đủ chỗ về. Dừng lập tổ lớn, đưa tổ cũ về theo mốc và giữ bản bốn người |

### Ba PR đầu có thể bắt đầu ngay

**E01 · Hai đến bốn ngày công.** Dựng một bản thông thường và một bản bật World từ cùng SHA. Tạo dữ liệu ở DB dùng tạm gồm khách chưa học, khách đúng 12.000 XP, khách 20.315 XP có vân trùng và bộ liên kết. Lưu hạt giống, phiên bản Chromium/WebKit, kích thước, cấu hình đồ họa và vị trí máy ảnh. Lấy ảnh menu, Bến Đèn, nhân vật, rèn, bản đồ và tổ ở [sáu kích thước đối chiếu UI](expansion-plan.md#ux). Xác nhận cảnh động bằng vùng che có danh sách, đo vị trí nút và tên truy cập riêng. Lặp ba lần, kiểm tra không rò token trong báo cáo. Tách ảnh lớn và DB ra khỏi Git. Chấp nhận khi cùng đầu vào tái hiện được đường chơi, chỉ rõ cách phân biệt thay đổi thật với nhiễu.

**E02 · Chín đến mười bốn ngày công.** Kiểm kê cột, quyền, định danh, lưu lượng ghi và chỗ trống trên bản sao thử. Tạo sổ phiên bản và một lần chuyển bổ sung tối thiểu cho cờ. Viết thử chạy lại, dừng khi đang chuyển, hai tiến trình tranh chủ và hạ về ứng dụng cũ. Dựng kho sao lưu ngoài nút của môi trường thử, kiểm tra tải lên, khôi phục ở thời điểm chọn và so bản ghi vừa xác nhận. Thêm ca trong `tests/world/migrations.test.ts`. Tắt toàn bộ cờ khi khởi động thiếu cấu hình. Bật một cờ cho khách thử và xác nhận khách thứ hai bị chặn cả ở API. Cần biên bản chênh dữ liệu bằng 0 và thời gian khôi phục thực đo trước khi đưa dữ liệu có giá trị vào sử dụng.

**E03 · Năm đến tám ngày công.** Chuyển đúng Sheet hiện tại sang tệp dùng chung mà chưa thay hình. Giữ tên truy cập, focus, trạng thái inert và thứ tự thao tác. Tạo một trang phụ thử trong Nhân vật, điều hướng xuống, quay lại, mất mạng giữa lúc gửi và kết nối lại. Xác minh đóng bằng tay cầm, Esc, cảm ứng, xoay máy khi đang cuộn và thông báo lỗi có dấu. Mở rộng `scripts/verify/world-layout.mjs`. Khi cờ tắt, so ảnh E01 cho cả sáu kích thước, kiểm tra không phát sinh lớp chặn hoặc phím rơi xuống game. Duyệt mẫu này trước khi dùng cho rèn, bang và chợ.

### Việc đầu tiên khi bắt tay vào triển khai

Thực hiện E01 với một kiếm sĩ cũ có XP vượt trần. Rủi ro cần loại trừ trước nhất là phép chuyển đổi làm mất phần dư, tính hai lần một vật dùng chung hoặc khiến người chơi không nhận ra menu quen thuộc. Dùng dữ liệu này cho E02–E05 và cùng một kịch bản dưới đây sau mỗi thay đổi.

<a id="demo"></a>
### Demo kết thúc R1

Dùng hai hồ sơ thử và dữ liệu tạo riêng trên môi trường tách biệt. Hồ sơ A là khách mới. Hồ sơ B có 20.315 XP, đủ ba bộ và cờ đã qua hồ. Cả hai chọn một việc ở Bãi trúc 6. A nhận lời gợi ý từ bà Tầm và tự chọn gốc. B thấy ngay Hóa Kình trung kỳ, còn 1.685 tu vi tới hậu kỳ, không làm lại cầu, vẫn dùng lối tắt. Cho B rời giữa việc rồi tiếp tục bằng mã khôi phục trên trình duyệt khác. Người chơi bấm di chuyển để hủy chỉ đường. Cả hai hoàn thành bằng hai cách chặt tre khác nhau. Tạo một lần mất phản hồi khi nộp việc. Mỗi người chỉ có một biên nhận cho phần của mình.

Dùng thêm hồ sơ C tạo sau khi bật luật, 11.990 XP. Nhận 60 XP, kiểm tra Thông Mạch viên mãn và 50 tu vi đã giữ. Tập ở bến, ngắt giữa một thế, nối lại, xác nhận tại bia khi đủ. Ngắt ngay sau khi chốt rồi mở lại. Kết quả phải là Nội Kình sơ kỳ 50/2.000. Thi lễ vẫn dùng được từ 12.000. Dựng thêm hai hồ sơ sát 33.000 và 108.000 để qua hai cửa còn lại mà không chờ hàng tháng.

Người xem phải trả lời được ba câu ngay trên giao diện. **Tôi vừa nhận gì? Còn thiếu gì cho mục tiêu kế? Tôi có thể tự kiếm ở đâu?** Nếu cần mở tài liệu hoặc yêu cầu người hướng dẫn giải thích một trong ba câu, sửa luồng trước khi coi R1 hoàn tất.
