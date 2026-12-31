# Hồn Kiếm · Mở rộng MMORPG sau Băng Hồ

**Kế hoạch thiết kế và triển khai, 27/12/2026.** Mốc đối chiếu là [PR #199](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/199), bản [0fc3953](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/0fc39536df894576fae4c4ea128651ef641d2414) trên web. Chạy `pnpm world:realms` để chơi bản đang phát triển. Xem [những phần đã có và còn thiếu](handoff.md) cùng [cách kiểm tra](expansion-recovery.md). Nhánh này chưa phát hành. Các mục tiêu số vẫn cần đo với người chơi thật. Dòng về nhánh là của ngày 27/12. Từ 31/12/2026 phần lớn đã mở trên bản công khai, còn đóng là đấu hạng, mùa, bang hội, chợ và bãi PvP cũ (`pvp`), xem [thứ tự mở](operations.md#mo-nhom).

[Võ cảnh và đường tu](realm-progression.md) · [Nghiên cứu Kiếm Lai](kiem-lai-research.md) · [Nhịp cày và kinh tế](expansion-balance.md) · [34 đầu việc chính và 6 phần mở rộng](expansion-delivery.md) · [Bản chơi hiện tại](operations.md) · [Kết quả đo](playtest.md#checklist)

**Đọc nhanh** · [Một chuyến săn](#journey) → [UI/UX](#ux) → [Mười hệ thống](#scope) → [Lộ trình và điều kiện giao](expansion-delivery.md#tickets) → [Tệp và ba PR đầu](expansion-delivery.md#changes)

**Một đời luyện kiếm từ Nhập Môn đến Quy Chân.** Một chuyến ngắn tích được tu vi, rèn sâu một chiêu hoặc hoàn thành lời đã hẹn. Ba ải lớn yêu cầu người chơi tự vận dụng điều đã học. Khi quay lại Bến Đèn, thấy rõ hôm nay đã làm được gì, ngày mai nên đi đâu và chuyện cũ đã ảnh hưởng đến ai.

**Thứ tự ưu tiên** · R1 giữ mọi quyền của tám mốc hiện có, thay cách hiển thị cấp bằng [mười võ cảnh](realm-progression.md#ladder), có bài solo và hai chương truyện đầu. R2 mở sâu trang bị và nghề. Các đường chuyên tu, sư đồ và quê nhà có [sáu phần có thể mở riêng](expansion-delivery.md#realms). Nhịp kể tham khảo [truyện và phim Kiếm Lai](kiem-lai-research.md#screen). Toàn bộ tên, tuyến truyện, hình ảnh và cách điều khiển khi chơi thuộc thế giới Hồn Kiếm.

<a id="scope"></a>
## 1. Phạm vi và thứ tự mở

Mục 8 trong phần mô tả quy trình chơi liệt kê mười nhóm tính năng. Cột đầu dưới đây giữ nguyên thứ tự đó. [Mục 8 của kế hoạch ban đầu](plan.md#tests) là các ca nghiệm thu T01–T16. Hai danh sách cùng được theo dõi trong [kế hoạch giao bản](expansion-delivery.md#qa).

| Mục | Những gì đã chơi được | Phần sẽ xây | PR chính |
| --- | --- | --- | --- |
| 8.1 | Nhóm bốn, tín hiệu, hướng dẫn | [Bang hội, công trình chung, chiến bang](#guild) | E23–25, E27 |
| 8.2 | Đánh quái chung, đỡ và lướt | [PvP ngoài thế giới theo lựa chọn](#pvp) | E26 |
| 8.3 | Kho bến và biên nhận cá nhân | [Trao đổi trực tiếp, giá mua ngay và đấu giá](#trade) | E28–31 |
| 8.4 | Bia, cầu, đèn, thuyền và Miếu cổ | [NPC, truyện phân nhánh và việc lặp](#story) | E05–06, E17, E22 |
| 8.5 | Quỷ Môn, Thạch Vệ và vé qua hồ | [Phụ bản có trạng thái riêng và raid ba boss](#raid) | E19–21, E34 |
| 8.6 | Công thức cố định, ba bộ kiếm, túi vân | [Phẩm chất, cường hóa, đặc tính và chuyển bộ](#gear) | E04, E10–12 |
| 8.7 | Thi lễ, vân kiếm và hình nhân | [Thú cưỡi, thú đồng hành và huấn luyện](#pets) | E15–16 |
| 8.8 | Chặt tre trong chiến đấu, rèn ở bến | [Khai thác, nghề và chế tạo](#jobs) | E13–14 |
| 8.9 | Ghim bãi, gợi ý đường và tự chém | [Tự tìm đường và tự săn trọn chuyến](#auto) | E07, E18 |
| 8.10 | Phiên khách và mã khôi phục một lần | [Tài khoản chính thức, liên kết và quản lý thiết bị](#account) | E09–10, E23 |
| Xuyên suốt | Cấp 1–8, thông thạo ba họ kiếm | [Võ cảnh và 9 lớp phát triển](realm-progression.md#layers), [mục tiêu năm đầu](realm-progression.md#horizon), [giao diện](#ux) | E01–08, E32–33, V01–06 |

**Giới hạn của bản gốc.** Hiện có một gateway, hai vùng Bến Đèn và Băng Hồ, chín bãi săn và một PostgreSQL. Bản mời trên K3s đặt bốn chỗ mỗi vùng. Chưa có kết luận về sức chứa an toàn. Giữ mức này cho đến khi có bằng chứng mới. Raid tám người, PvP đông người và mở chợ đại trà đều có điều kiện mở riêng. Sân hồ, replay, Kiếm Đường, bảng điểm và bản UE5 tiếp tục dùng luật hiện có.

<a id="journey"></a>
## 2. Người chơi sẽ làm gì sau khi đăng nhập

### Một chuyến từ 10 đến 40 phút

1. Nhấn **Open world** tại sân hồ. Đã có kiếm sĩ thì thấy **Tiếp tục**. Khi trở lại, dòng mục tiêu cũ gợi ý việc đang dở, chẳng hạn *Trúc cháy · còn 2 đốt · Bãi trúc 6*. Không ép nhận quà hoặc xem bản tin.
2. Chạm tên kiếm sĩ → **Nhật ký** → **Theo đuổi**. Chọn giữa hoàn thiện bộ kiếm, tìm manh mối và giúp tổ đội. Có thể thay việc bất cứ lúc nào. Lưu tiến độ từng việc và chỉ ghim một việc lên HUD.
3. Mở **Bản đồ**. Hiển thị nơi gần nhất làm được việc, dự kiến thời gian dựa trên chuyến trước và một đường thay thế khi bãi đông. **Ghim** chỉ dẫn hướng. **Đi tới** mới bắt đầu di chuyển.
4. Tại bãi, dùng đỡ, lướt, phi kiếm và tre đúng lúc để kết thúc nhanh. Khi nhặt đủ nguyên liệu, dòng cũ đổi thành *Đủ phôi · về lò* hoặc *Làm tiếp*. Bị ngắt sau mười phút vẫn giữ phần đã chốt. Hồn tạm tiếp tục theo luật cũ.
5. Trở về lò, xem trước mức thay đổi cho đúng bộ đang dùng, xác nhận chi phí một lần rồi thử ở hình nhân. Có thể chuyển sang bộ khác và thử lại cùng bài. Nhật ký ghi chi phí, số còn thiếu và lối đi tiếp theo.
6. Nếu còn hai mươi phút, vào phần **Đồng hành** để tham gia một phụ bản hoặc quay lại tuyến solo. Nếu rời game, khi vào lại cần thấy ngay nơi tiếp tục, vật phẩm đã nhận và giao dịch còn chờ.

| Khoảng chơi | Một đích rõ ràng | Việc phải giữ khi ngắt |
| --- | --- | --- |
| 5–10 phút | Chặt đúng đốt trúc, nộp một phần đơn nghề, thử đặc tính ở hình nhân | Từng đốt hợp lệ, lượng đã nộp, lựa chọn bản thử tách khỏi đồ thật |
| 20 phút | Hoàn tất một tuyến săn, một đoạn truyện hoặc phụ bản ngắn | Biên nhận theo từng mốc, kể cả khi chưa kịp về bến |
| 40 phút | Săn lấy phôi rồi rèn, hoặc lập nhóm qua hai chặng | Hai chuyến có thể cách nhau nhiều giờ, giữ cùng mục tiêu |
| Chơi lâu hơn | Đổi họ kiếm, dẫn người mới, đua thành tích hoặc làm đơn chợ | Không giảm XP săn tay theo ngày, không có chuỗi đăng nhập bắt buộc |

### Đường dài cho một kiếm sĩ

**Nhập Môn → Luyện Cốt → Thông Mạch → Nội Kình → Hóa Kình → Ngự Khí → Minh Tâm → Thông Huyền → Tông Sư → Quy Chân.** Mốc thường tự chuyển khi đủ tu vi. Tại ba cửa lớn, được luyện trước, giữ toàn bộ phần dư và tự chọn lúc phá. Cảnh chung đi cùng thông thạo từng họ, nhiều đường chuyên tu và một sở trường mới theo bộ. [Ba cách vượt cùng một bãi](realm-progression.md#builds) minh họa sự khác biệt.

Bảng sau giả định các phần liên quan đã ra mắt, 40 phút săn mỗi ngày, 900 tu vi/giờ và qua bài ngay khi đủ. Ngày chơi của nhân vật độc lập với lịch ra bản.

| Mốc tham khảo | Quyết định của người chơi | Thay đổi nhìn thấy được |
| --- | --- | --- |
| Chuyến đầu | Giữa Phản Kiếm và Lướt Kiếm, đổi lại miễn phí | Tích 40 tu vi chọn gốc, 180 tu vi và 36 tro mở ô II. Giữ hướng dẫn cũ |
| Tuần 1 | Đầu tư Nhật kiếm hay Vũ kiếm, thử một nghề | Về lò xem thành phẩm, mặc thử ở hình nhân, lưu bộ thứ hai |
| Tuần 2–3 | Qua hồ, mở biến thể nhát ba và bộ thứ ba | Lối tắt Miếu cổ, đánh Thạch Vệ, chọn việc riêng cho từng bộ |
| Ngày 20 | Đã tích 12.000 tu vi, chọn lúc qua **Mượn lực** | Vào Nội Kình. Chưa muốn phá vẫn mở Thi lễ, tích tiếp tu vi và giữ quyền rèn |
| Ngày 30 | Thử bộ thứ hai hoặc tập trung một món | Hóa Kình, có thể đủ hai món +6, kiếm thêm vân và huấn luyện thú |
| Ngày 55 | Tích 33.000 tu vi và tự qua **Giữ nhịp** | Minh Tâm, xem lại các lời hẹn. Điều kiện rèn +9 được tính riêng |
| Ngày 60–90 | Thử đổi lối đánh để qua ba boss, học một thế mới hoặc làm thợ | Một món +9 hoặc hai món +8 trong mô hình chuẩn. Có đường solo tương đương |
| Ngày 120–122 | Tông Sư, ghi một bài luyện, nhận đệ tử nếu muốn. Cân nhắc rèn món thứ hai | Theo mô hình vật liệu, sớm nhất đủ hai món +9 vào ngày 122 |
| Ngày 180 và sau đó | Đủ 108.000 tu vi, tự qua **Trả kiếm** vào Quy Chân | Dấu ghi công, chuyên tu khác, truyền bài, truyện phụ và công trình. Không tăng chỉ số từ dấu |

Đây là các mốc theo **thời gian đã chơi**, không chặn bằng ngày đăng ký. Kiếm sĩ cũ được tính ngay toàn bộ XP đã lưu, kể cả phần vượt 12.000. Bỏ một tháng không mất bậc, không hạ phẩm, không làm thú yếu đi. [Bảng mô hình](expansion-balance.md#pace) cho biết khi nào người chơi 10, 20 và 40 phút/ngày có thể tới từng mốc.

### Sau khi đã có hai món +9

Mỗi tháng thử một tuyến có chủ đề, dùng lại cơ chế đã học theo cách khác. Bốn tuần là lịch giới thiệu nội dung. Người vào muộn tìm lại toàn bộ trong **Nhật ký → Hồi tưởng** và làm theo nhịp riêng. Chỉ bảng thành tích theo đợt có ngày kết thúc. Mẫu đầu do E22 bàn giao, dùng việc lặp từ E05 và E17, theo dõi ở E32.

| Tuần giới thiệu | Thử thách của tuyến *Bốn hồi chuông* | Đường thay thế và phần thưởng |
| --- | --- | --- |
| 1 · Hồi trúc | Hạ tre bằng hai cách, phá một cảnh báo đúng lúc và thử cùng bãi với bộ khác | Đi đơn hoặc cùng tổ đều tính phần cá nhân. Nhận nét khắc trên vỏ kiếm |
| 2 · Hồi nước | Qua hồ, dùng cả hai đường theo mùa hoặc hoàn tất bài luyện đường còn lại trong hồi tưởng | Người có giờ chơi cố định không phải đổi lịch. Nhận mẫu đèn bên miếu |
| 3 · Hồi lửa | Hoàn thành hai cơ chế ở Lò chìm mà không đổi bộ giữa ải | Bản đơn dùng van lần lượt. Nhận phiên bản yên có tua đỏ |
| 4 · Hồi đá | Đỡ hoặc né trọn nhịp Chủ chuông, sau đó trở về thắp một đèn cho bến | Cả bản truyện và raid đều mở cùng lời đề. Kỷ lục thời gian của hai chế độ xếp riêng |

Hoàn tất tuyến mở một trang lưu bộ kiếm, thời gian, số lần trúng đòn và cảnh kết ở bến. Có thể thử lại để cải thiện kỷ lục bằng họ kiếm khác. Mỗi phần thưởng có một khóa nhận trọn đời. Nếu đa số chỉ lặp một việc nhanh nhất, xem tỷ lệ đổi bộ và số cơ chế được sử dụng trước khi thiết kế tuyến kế tiếp.

<a id="ux"></a>
## 3. UI/UX phải giữ đúng giao diện hiện tại

**Mốc duyệt hình là game đang chạy.** Lấy ảnh sân hồ → Open world → Nhân vật → Kiếm phổ → Bản đồ → Đồng hành của cùng commit ở cùng kích thước. Đặt ảnh mới cạnh ảnh cũ. Duyệt riêng thao tác bằng tay cầm và trên màn hình hẹp trước khi nhân rộng mẫu.

<a id="mobile"></a>
### Chơi ngang trên điện thoại

**Mặc định chơi ngang ở cả sân hồ và thế giới mở.** Cho phép mở màn đầu, nhập tên, đăng nhập và khôi phục ở tư thế dọc. Khi chạm **Begin**, bắt đầu một trận hoặc gửi **Vào thế giới** / **Tiếp tục**, yêu cầu toàn màn hình và khóa ngang theo cả hai chiều cầm máy nếu trình duyệt hỗ trợ. Gọi ngay khi chạm, trước khi chờ máy chủ. Không tự bật trên máy tính, khi mở trang, gõ tên hoặc chuyển bảng. Trả quyền xoay khi rời game, hủy đăng nhập hoặc thoát toàn màn hình.

- **Khi máy vẫn dựng dọc**, gợi ý ngắn “Xoay ngang để chơi” cùng nét vẽ điện thoại trên nền cảnh hiện có. Tự ẩn sau vài giây hoặc ngay khi xoay. Không chặn thao tác, tự bật lại toàn màn hình hay thay đổi cài đặt hệ thống. Người chơi vẫn làm được mọi việc nếu thiết bị khóa xoay. Xem giới hạn của [toàn màn hình](https://developer.mozilla.org/en-US/docs/Web/API/Element/requestFullscreen) và [khóa hướng](https://developer.mozilla.org/en-US/docs/Web/API/ScreenOrientation/lock).
- **Bố cục ngang** dùng vùng an toàn bốn cạnh, cần bên trái, chém, lướt, phi kiếm và bản đồ bên phải. Giữ khoảng trống nhìn kiếm sĩ và dấu báo đòn ở giữa. Tên và cảnh giới, hành động gần và nút quay lại luôn chạm được. Bảng cũ cuộn phần nội dung, dùng chung chữ, giấy, mực và phím tắt. Khi đổi chiều, thả ngay các nút đang giữ, cập nhật camera, giữ bảng, ghim, phiên, vị trí và biên nhận.
- **Nghiệm thu E03 và E32** ở 568×320, 667×375, 844×390, 932×430 và các cặp dọc tương ứng. Kiểm tra hai hướng ngang có tai thỏ, thanh địa chỉ co giãn, bàn phím ảo khi nhập tên, xoay lúc kéo cần, mở bảng Võ cảnh, chuyển vùng, mất mạng và ra vào toàn màn hình. Đo riêng Android Chrome và iPhone Safari thật trước khi mở rộng. Tách bằng chứng giả lập khỏi thiết bị thật. So ảnh desktop 1100×680 và 1440×900.

### Bản đồ điều hướng

| Cửa vào đang có | Nội dung mở thêm bên trong | Quy tắc quay lại |
| --- | --- | --- |
| [WorldEntry](../../src/ui/WorldEntry.tsx) | Dưới **Tiếp tục** có **Đổi tài khoản**. Người mới thấy lựa chọn khách và đăng nhập. Trường mời chỉ hiện đúng luồng cần mời | Quay lại sân hồ, giữ thiết lập, không xóa khách |
| Tên kiếm sĩ → [Nhân vật](../../src/ui/WorldJournal.tsx) | **Nhật ký** mở **Võ cảnh**, mục tiêu, chương truyện và tổng kết. **Khôi phục** dẫn tới liên kết và thiết bị. Một dòng **Thú** mở chuồng | Giữ dòng và vị trí cuộn trước đó, trở lại đúng mục |
| Q → Kiếm phổ | Giữ **Kiếm kỹ · Trang bị · Phi kiếm · Nét mực · Kho bến**. Vào món mới thấy **So sánh**, **Cường hóa**, **Đổi đặc tính**. Nghề mở từ thợ hoặc Kho bến | Trả về đúng món, đúng bộ, không thêm dải tab thứ hai |
| R → [Bản đồ](../../src/ui/WorldAtlas.tsx) | Chọn bãi, NPC, tài nguyên, cửa phụ bản, biên giới tranh chấp. Xem tóm tắt khi chọn điểm, có thể đổi mục tiêu hoặc đi tới | Gỡ ghim thì dùng lại gợi ý [route.ts](../../src/world/route.ts) |
| X → Đồng hành | Tổ đội hiện có đứng đầu. Các dòng phụ **Tìm nhóm**, **Bang hội**, **Chiến bang**, **Mời đấu**, **Trao đổi** mở theo điều kiện | Mời người gần, trả lời tại chỗ. Lời mời mới không tự che bảng đang đọc |
| C / hành động theo vị trí | Nói chuyện, thu hái, chợ, thợ, lên thú hoặc vào cửa. Giữ [localActions](../../src/ui/WorldPanels.tsx) và cách hiện nút theo khoảng cách | Nhiều lựa chọn ở cùng vị trí thì mở danh sách ngắn, ưu tiên mục tiêu đang ghim. C không tự mua hay chấp nhận PvP |
| F / Auto, Esc / Trình đơn | F vẫn bật tắt tự chém. Tự săn phải chọn qua bản đồ. Trình đơn chứa quyền riêng tư, danh sách chặn, hướng dẫn | Thao tác tay lập tức giành lại điều khiển. Esc lùi một cấp, sau đó đóng bảng |

### Cấu trúc màn hình và trạng thái

- Dùng [Sheet trong World.tsx](../../src/ui/World.tsx) bọc [Menu](../../src/ui/screens/Menu.tsx) với `settings world-panel`, `settings__sheet`, `settings__list` và `settings__foot`. Nếu cần tách Sheet để dùng lại, PR tách phải cho ảnh và điều khiển cũ giống hệt. Mỗi lần chỉ một bảng, lưu ngăn xếp điều hướng và vị trí con trỏ. Nội dung đổi trong cùng bảng.
- Dùng [Button](../../src/ui/parts/Button.tsx), [Choice](../../src/ui/parts/Choice.tsx), [Meter](../../src/ui/parts/Meter.tsx), [Icon](../../src/ui/parts/icons.tsx) và phím gợi ý hiện tại. Chữ Hon Kiem Display cho tiêu đề, Hon Kiem Text cho số liệu và diễn giải. Lấy `--ink`, `--paper`, `--text-soft`, `--rule`, `--divine`, `--danger-text` từ [base.css](../../src/styles/base.css). Phẩm chất phân biệt bằng chữ và nét khắc, vàng dành cho điểm đáng chú ý. Giữ đường kẻ mảnh, nền mực trong, nút vát và chuyển động của sân hồ.
- Cảnh 3D vẫn thấy được dưới bảng. Thú và NPC dùng cùng tỉ lệ, vật liệu, bóng, sương và cách giảm chi tiết của [WorldView](../../src/render/worldView.ts). Trên máy yếu ưu tiên giữ tín hiệu đòn đánh, giảm hiệu ứng thú và trang trí ở xa. Tải tài sản mới theo vùng, không tăng gói tải đầu của sân hồ. Mỗi tài sản phải có nguồn và quyền sử dụng rõ ràng.
- [Vitals](../../src/ui/hud/Vitals.tsx), [Arsenal](../../src/ui/hud/Arsenal.tsx), [QuickControls](../../src/ui/hud/QuickControls.tsx), cần di chuyển và [cụm chạm](../../src/ui/touch/TouchControls.tsx) giữ vị trí. Dùng lại `world-track` cho một mục tiêu, `world-message` cho xác nhận ngắn, thanh boss cho boss đang hoạt động. Khi cùng xuất hiện, ưu tiên cảnh báo đòn → nguy cơ PvP → tình trạng nhóm → mục tiêu → nhặt đồ. Gộp vật phẩm cùng loại vào Nhật ký.
- Giao diện chiến đấu không thêm thanh tiền, ô quà, chuỗi nút dọc mép, huy hiệu đỏ hoặc bảng nhiệm vụ nhiều hàng. Chi phí, giá, số dư nằm trong bảng tương ứng. Tên dài rút gọn trên HUD, đọc đủ trong bảng. Không truyền tin sống bằng màu đơn thuần.
- Khi tải, giữ tiêu đề và nút quay lại. Khi trống, có một lý do và lối đi. Khi thiếu, hiện điều kiện có thể thực hiện, như *Thiếu 2 đốt trúc · Ghim bãi*. Khi gửi, khóa riêng nút chốt. Khi mất kết nối, hiện *Đang đối chiếu…* rồi lấy biên nhận. Không tự gửi một đơn mới. Nếu giá, đồ hoặc chủ sở hữu đổi, trả về bước so sánh rõ trước và sau.
- Mở menu vẫn có thể trúng đòn. Chỉ cho rèn, đổi trang bị, giao dịch, đổi thiết bị và sửa vai trò ở vị trí hợp lệ, ngoài giao tranh. Chết hoặc bị đánh trong bước xác nhận thì hủy ý định chưa gửi, khớp lại giao dịch đã gửi. Không đưa lệnh di chuyển hoặc phím tắt vào game khi đang nhập tên, số lượng hay giá.

**Võ cảnh thay đúng chỗ của chữ Cấp.** Dùng lại tên, thoi, thanh mảnh, số cạnh hồn và mục tiêu hiện tại theo [từng trạng thái](realm-progression.md#ui). Tên đầy đủ, tiểu cảnh, phần dư và bài còn thiếu ở Nhật ký. Giữ kích thước cần, nút hành động và quyền ưu tiên báo đòn. Không thêm thanh tu vi thứ hai.

### Bốn mẫu để duyệt trước khi nối đủ hệ thống

| Tình huống | Phần trên của bảng | Vùng nội dung cuộn | Chân bảng và kết quả |
| --- | --- | --- | --- |
| Phá cảnh ở bia | *Võ cảnh* · Thông Mạch viên mãn | *Mượn lực · Đã qua bài · Giữ đủ 12.315 tu vi*. Hiện kết quả sẽ vào Nội Kình | **Xác nhận** hoặc **Để sau**. Một lần đối chiếu nếu đứt mạng |
| Rèn ở lò | *Kiếm phổ* · Bộ II · Nhật kiếm +5 | *Tinh → Linh* · +2,5% → +3% lực PvE từ cường hóa. *28 tinh thạch · 336 tro · 2 phôi*. Hiện số còn lại sau mua | **Rèn +6** rồi xác nhận tại chỗ. Thành công hiện *Đã lưu · Thử tại hình nhân* |
| Đến đèn thứ ba | *Bến Đèn* · Đèn thuyền | Bản đồ mực có một đường chấm. *Đủ 3/4 người · Lam còn cách 18 m*. Cho chọn gửi tín hiệu, xem lối đi an toàn | **Ghim thuyền**. Bảng đóng, người chơi giữ quyền điều khiển |
| Đặt giá | *Chợ bến* · 5 phôi | *Giá hiện tại 90 đồng · Bạn đặt 100 · Còn 60*. Hiện hết hạn theo đồng hồ máy chủ, trạng thái đang giữ tiền | **Xem lại** → **Đặt 100 đồng**. Nếu bị vượt, hiện *Đã hoàn 100 đồng* sau khi sổ đã ghi |

**Điều kiện duyệt bắt buộc cho mỗi PR có giao diện.** Chụp 320×568, 568×320, 390×844, 844×390, 1100×680 và 1440×900 ở trạng thái trống, đủ, thiếu, đang gửi và lỗi có liên quan. Kiểm tra với bàn phím ảo, chữ có dấu dài, cỡ chữ lớn, vùng khuyết màn hình và giảm chuyển động. Trên màn hình thấp đưa **Đóng** lên đầu theo CSS hiện có, chỉ cuộn thân. Vùng bấm mới trên cảm ứng tối thiểu 44×44 CSS px, không chồng lên cần hoặc nút đòn. Mỗi nút có tên truy cập, trạng thái chọn, thứ tự focus, thao tác quay lại bằng Esc hoặc tay cầm. Qua lại hai mươi lần không giữ focus ở bảng cũ, không nhân đôi âm thanh hoặc listener. So ảnh theo vùng tĩnh và tự động đo che khuất như [world-layout.mjs](../../scripts/verify/world-layout.mjs). Cảnh động và nội dung chữ thay đổi phải được duyệt bằng mắt.

<a id="story"></a>
## 4. NPC và hành trình thắp đèn · 8.4

**Mục đích.** Kể lý do phải quay lại chín bãi và cho phép người đã mở hồ tiếp tục ngay. Mỗi đoạn dài khoảng 5–12 phút, có thể bỏ qua hội thoại và xem lại sau. Tên NPC và địa điểm mới dưới đây là tên làm việc.

| Chương, người giao | Cảnh và việc cần làm | Lối rẽ và kết quả lâu dài |
| --- | --- | --- |
| I · Bấc đèn không tắt, bà Tầm ở Bến Đèn | Chạm bia, theo vết rìu tới Bãi trúc 6, dụ Thạch quỷ nện vào cây hoặc tự chặt khi quái tới. Đem bấc về lò | Giữ đèn cho bến hoặc trao thợ rèn. Thay ánh đèn và lời chào, cùng mở việc lặp *Trúc cháy* |
| II · Người gác cầu, thợ Lâm | Học gốc, luyện trên hình nhân, mở ô II rồi qua cầu lấy đèn trúc | Sau khi chọn điều muốn dạy, đỡ chuẩn hoặc né đúng hai đòn, được trộn hai cách. Đỡ chuẩn ở hình nhân cũng tính. Cầu, cổng và đò vẫn mở trong lúc này, chỉ lời kết chương III phải chờ. Ai đã xong chương II từ trước thì giữ nguyên. Học cách đọc dấu báo nguy, mở sổ nghề khi đã đủ XP |
| III · Bờ gọi đò, cô Vân | Đọc hai dấu ven Quỷ Môn. Giữ nguyên nhánh đủ công phá cổng hoặc giữ hai bãi bờ chuông, sau đó cắt đèn thuyền | Nếu thiếu người vẫn đi một mình. Người đến sau trận thấy đường thay thế. Mở bản đồ hành trình và dây cương |
| IV · Chuông dưới băng, người giữ miếu | Qua cầu đá hoặc mở khe băng theo mùa hiện hành, gióng chuông. Tìm dấu chân con thú đã dẫn đường | Lối tắt cũ còn hiệu lực. Giúp thú về bến hoặc cho nó theo lên miếu, đổi màu khăn, cùng mở huấn luyện |
| V · Lời thề của đá, người tạc tượng | Hạ Thạch Vệ rồi theo vết nứt vào Lò chìm. Điều tra hai lần lò tắt, kết thúc ở ải thứ hai | Đi bản truyện đơn hoặc đi đội đều xong chương. Mở khuôn khắc cùng một mẩu ký ức về người giữ cửa |
| VI · Đèn trở về, bà Tầm | Chọn cứu thuyền hay giữ chuông, qua ba cảnh trong điện cuối bằng bản truyện hoặc raid | Kết quả thay cảnh đèn tại bến của chính kiếm sĩ. Hồi tưởng nhánh kia để sưu tập lời kể, không lĩnh hai lần |

**Tâm cảnh.** [Một bấc đèn qua ba chương](realm-progression.md#story) nối việc giao bấc ở I, lời hẹn tùy chọn ở IV và lựa chọn cuối ở VI. Mỗi nhánh có lời đáp và dấu vết riêng trên bến. Lựa chọn ở chương I hiện ngay tại bến cho riêng người chọn: ba ngọn đèn nhỏ cạnh lối đá về phía cầu, hoặc đèn đò treo bằng quai sắt mới. Mở lại chuyện cũ không thay kết quả thật. Giữ đường chơi cho khách cũ chưa từng chọn.

**Khối lượng tối thiểu cho sáu chương.** Mỗi chương có một đường chính gồm ba việc, một việc phụ có kết thúc riêng, một thay đổi thấy được khi trở lại và một đoạn tóm tắt. Viết trước ba trạng thái NPC gồm chưa gặp, đang làm và sau khi xong. Mỗi lượt thoại tối đa hai câu, lựa chọn hiện ngay trong bảng. Lời gợi ý khi thất bại phải chỉ ra hành động khác có thể làm. Mẫu tại bờ là *Cổng đã lặng. Giữ hai đèn bên kia cầu, ta vẫn đưa con qua hồ.*

**Việc lặp để cày.** Ba loại cùng tiến khi đi săn gồm việc vùng, bài luyện theo họ kiếm và đơn thợ. Người chơi được đổi mục tiêu ghim mà không xóa số đã làm. Ví dụ *Trúc cháy* yêu cầu hai lần hạ tre hợp lệ và lấy ba đốt nhiệm vụ. Ba đốt này là tiến độ riêng, không đòi cấp nghề và không được đem rèn hoặc bán. *Bình tâm* yêu cầu đỡ chuẩn năm lần ở hai bãi. *Qua mùa* cần qua hồ và ghé miếu. Nhận dấu khắc, công thức hoặc nguyên liệu, không cộng XP lần nữa cho cùng quái. Nếu một đối tượng đang hồi, bản đồ chỉ nơi thay thế. Có đường tự làm mọi nguyên liệu thiết yếu.

**Cách làm.** Tách nội dung theo `chapterId / questId / stepId / revision`. Khai báo điều kiện, dấu hiệu hoàn thành từ máy chủ, nhánh, vị trí, nội dung Việt, hiệu ứng cảnh và quyền nhận. Kiểm tra vòng phụ thuộc, nhánh cụt, định danh bị đổi, tọa độ theo mùa và phần thưởng trùng khi dựng gói. Chuyển cờ cũ `shrine, bridge, bamboo, gate, ferry, lake, warden` thành bước đã đạt. Chỉ phát phần mới còn thiếu đúng một lần. Không buộc đánh lại boss để hợp thức hóa nhân vật cũ.

**Đạt khi** hai người cùng bãi chọn hai kết truyện khác nhau vẫn nhìn thấy cùng kẻ địch. Thử bỏ thoại, đang nói thì bị hạ, đổi mùa giữa đường, vào nhóm giữa bước, hủy rồi nhận lại, kết nối từ thiết bị khác và nâng phiên bản truyện giữa hai bước. Nhân vật cũ vẫn đi thuyền. Mỗi nguồn thưởng chỉ có một biên nhận.

<a id="gear"></a>
## 5. Trang bị, phẩm chất và cường hóa · 8.6

Giữ vũ khí và bùa của từng bộ. Tách ba ý niệm để người chơi có thể so sánh được. **Công thức** quyết định lối đánh cơ bản, **phẩm chất** mở cách chỉnh món, **mức +** thể hiện phần sức mạnh tích lũy. Bậc phi kiếm theo hồn trong một chuyến vẫn là cơ chế riêng.

| Phẩm | Mức | Điều người chơi quyết định |
| --- | --- | --- |
| Thô | +0 đến +2 | Chọn Nhật kiếm hoặc Vũ kiếm, Bùa lửa hoặc Ngọc trai. Giữ nguyên chỉ số gốc đã có |
| Tinh | +3 đến +5 | Khắc một đặc tính có lợi và có giá đánh đổi. Chọn từ danh sách đã mở, có phương án để trống |
| Linh | +6 đến +8 | Lưu thêm phương án khắc, chỉ một phương án hoạt động. Thử tại hình nhân trước khi thay cho bộ đang đeo |
| Huyền | +9 | Khóa trần chỉ số. Mở nét mực riêng của món và một bài thử không trúng đòn để thêm huy hiệu: đỡ hoặc né năm đòn liền của hình nhân trong 30 giây, trúng một đòn thì đếm lại từ đầu |

- Giữ quyền rèn theo [tổng tu vi và bài của món](expansion-balance.md#forge). Phá cảnh nhân vật tách khỏi Đột phá I và II ở lò. [Bản mệnh](realm-progression.md#layers) theo họ kiếm và lựa chọn của bộ. Bán hoặc đổi một món không truyền kỹ thuật và cảnh giới sang người mua.
- Mỗi vật có ID, chủ, phiên bản, công thức, mức, đặc tính, độ ràng buộc và vị trí. Các bộ trỏ tới ID. Một Nhật kiếm dùng ở cả ba bộ chỉ tồn tại một lần. Nếu rèn ảnh hưởng nhiều bộ, ghi rõ *Đang dùng ở I và III*. Muốn hai bản khắc đồng thời trên hai bộ phải rèn phôi thứ hai hoặc dùng hai phương án được mở ở Linh, mỗi bộ chỉ chọn một.
- Ví dụ *Lưỡi rộng* tăng 8% bề ngang nhát quét. Nhát trúng từ ba địch thì +3% sát thương, trúng ít hơn thì −5%. Lưỡi rộng chỉ đổi nhát quét của Đột phá II. Lò rèn báo *Chưa có tác dụng với bộ này* khi bộ đang dùng chưa có Đột phá II hoặc đang chọn nhát đâm. *Nhẹ chân* chuyên né, giảm 0,15 giây hồi lướt sau né chuẩn, đổi lại giảm 5 HP tối đa. Lò rèn ghi rõ nét này không tăng khả năng đỡ đòn. Giới hạn một hiệu ứng cùng nhóm. Xem trước cả cái mất, chỉ số thực sau làm tròn và ảnh hưởng tới bài đang luyện. Đo lại với Phản Kiếm, Lướt Kiếm, cả ba họ phi kiếm và hai biến thể nhát ba.
- Cho đổi đặc tính theo lựa chọn đã mở tại lò, chi phí công bố trước. Cường hóa đủ vật liệu luôn thành công, không vỡ, không tụt bậc. Mảnh dư đổi được phôi khóa. Món đang dùng, đang khóa bảo vệ, gửi chợ hay nằm trong bộ dự phòng đều không thể tháo rã. Tháo món cũ có bước xác nhận riêng, không trả lại XP hay tro.
- Khi nhặt bản trùng cho chọn lưu, quy đổi hoặc dùng cho bộ khác. Kho trang bị tách khỏi 24 ô vân hiện hữu. Túi đầy thì chuyển đầy đủ vào ngăn chờ, còn biên nhận để nhận lại. Không tự động bán đồ. Giới hạn, giá và đường nâng xem [bảng chi phí](expansion-balance.md#forge).

**Đạt khi** hồi phục sau khi máy chủ đã trừ nguyên liệu nhưng chưa trả lời hiển thị đúng món mới một lần. Hai thiết bị cùng nâng chỉ một thiết bị chốt. Đổi bộ không nhân đôi vật, đổi về bộ chưa đủ 240 thông thạo vẫn tự tắt Chia mục tiêu như hiện tại. Tắt phần cường hóa trả lại thông số gốc khi chơi và bảo toàn dữ liệu mở rộng.

<a id="jobs"></a>
## 6. Khai thác, nghề và chế tạo · 8.8

Mở sổ nghề sau ô II ở 1.200 XP. Mỗi kiếm sĩ có thể học hết các nghề. Chọn một nghề ghim để hiện nguyên liệu trên bản đồ. Chuyển nghề đang ghim miễn phí, không mất kinh nghiệm. Bản đầu có ba nghề và ít nhất bốn công thức hoặc kỹ thuật cho mỗi nghề.

| Nghề | Hoạt động và rủi ro | Đầu ra theo bậc 1 / 2 / 3 / 4 |
| --- | --- | --- |
| Tiều phu | Đánh dấu thân trúc ngoài lối đi, chặt có hướng, tránh dải nện | Đốt trúc → dây cương → khung đèn → yên trang trí |
| Thợ mỏ | Chọn mạch ở bờ chuông hoặc ven hồ, tránh nện và băng đóng | Quặng → tinh quặng trang trí → đá khắc vân → chuông gió |
| Thợ rèn | Nấu quặng ở lò, chọn số lượng, so phí trước khi xác nhận | Phôi → phôi dự phòng → khắc đặc tính → khuôn Huyền trang trí |

**Vòng nghề.** Mở một kỹ thuật khi đạt 0, 20, 80, 200 công nghề và hoàn tất bài thực hành tương ứng. Mỗi lần thu hoạch hợp lệ cho một công nghề liên quan. Mỗi sản phẩm hợp lệ cho một công chế tạo tương ứng với số bộ nguyên liệu đã tiêu, kể cả khi làm theo lô. Mỗi đơn luyện nhận ba sản phẩm cơ bản và cho ba công của nghề đó. Không cho công khi tháo rã, đổi qua đổi lại hoặc tập trên hình nhân. Công thức cơ bản luôn có đường học solo. Khuôn Huyền chỉ đổi bề ngoài, không chặn rèn +9.

**Quyền khai thác.** Địa hình và cú đổ tre vẫn dùng mô phỏng chung. Mỗi nút nghề có chu kỳ riêng và một quyền nhặt cá nhân theo lần xuất hiện. Kiểm tra khoảng cách, đường thông, trạng thái sống, nghề và thời điểm theo đồng hồ vùng. Bị đánh khi đang lấy thì dừng trước khi ghi. Quay lại ngay sau khi đổi vùng, đổi nhân vật hoặc khởi động lại vẫn còn thời gian chờ của cùng tài khoản. Mỗi điểm hồi sau năm phút cho từng người. Mỗi nghề thu hoạch có ít nhất hai điểm ở mỗi vùng. Hiển thị thời gian còn lại ngay tại điểm ghim. Đường thông được kiểm tra bằng đúng phần chỉ đường của bản đồ, nên không thu được điểm nằm sau khe băng đã khép.

**Chế tạo.** Chọn công thức → đi tìm nguyên liệu còn thiếu → xem nguồn từng chồng và phần khóa → xem số dư sau rèn → xác nhận. Đồ làm từ bất kỳ nguyên liệu khóa nào tiếp tục bị khóa. Nguyên liệu cốt truyện luôn tách riêng. Hết chỗ cho kết quả phải báo trước và cho chuyển tới ngăn chờ. Tính lại toàn bộ công thức tại máy chủ, từ chối nếu phiên bản đã thay đổi.

**Đạt khi** hai kiếm sĩ cùng bãi đều dùng được nút đến lượt mình. Một người bị ngắt kết nối ngay lúc thu được tối đa một phần. Chế tạo một lô mười phôi cho kết quả giống mười lần một phôi với cùng đầu vào. Mọi chuỗi chế tạo, tháo rã, đổi ở thợ đều tiêu hao ròng, không tạo vòng lãi vô hạn.

<a id="pets"></a>
## 7. Thú cưỡi và thú đồng hành · 8.7

Hai vai trò có nút và trạng thái riêng trong **Nhân vật → Thú**. Mỗi lúc chỉ một thú cưỡi được chọn, một thú nhỏ theo bên. Thu nhỏ hoặc ẩn thú của người khác bằng thiết lập hiện có. Tên thú mặc định đến từ danh mục, tên tùy chỉnh đi qua quy trình kiểm duyệt chung.

| Tuyến | Mở khóa và luyện | Lợi ích và giới hạn |
| --- | --- | --- |
| Ngựa đường trúc | Xong chương III, giúp cô Vân tìm dấu chân và nhận dây cương đầu tiên miễn phí. Đi qua 3, 9, 18 cột mốc khác nhau | Tăng 25% tốc độ đi trên đường cho phép. Mở dáng chờ, khăn yên và màu yên. Không tăng tốc độ đánh hoặc né |
| Hươu tuyết | Hoàn tất việc phụ ở Miếu cổ, nhận công thức yên từ tiều phu hoặc tự làm | Cùng tốc độ, có vệt chân và dáng chạy khác. Mở bằng chơi solo |
| Chim đèn | Cứu tại miếu, đi cùng trong 5, 20 và 60 chuyến có đóng góp | Đánh dấu một nguyên liệu phù hợp trong tầm nhìn, sau đó chọn dấu thường hoặc dấu hiếm đã khám phá. Không tự cấp nguyên liệu |
| Cáo trúc | Hoàn tất chuỗi việc ở cầu, luyện bằng cả tuyến săn và phụ bản | Gợi ý đường vòng tới bãi còn quái hoặc người cùng nhóm đang gọi. Không báo vị trí người lạ, mục tiêu PvP hoặc tài nguyên chưa hiện |

- Một chuyến luyện được tính khi hoàn thành một việc riêng có biên nhận và ít nhất 5 phút tham gia. Chỉ một thú nhận công từ một lần hoàn thành. Có thể đổi bạn đồng hành ở bến, không mất bậc. Không có đói, suy giảm hay bỏ đi khi chủ nghỉ chơi.
- Chỉ lên thú khi còn sống, ngoài giao tranh và trên đoạn đường hợp lệ. Chạm lần nữa để xuống. Máy chủ tự cho xuống khi ra đòn, bị đánh, tới cửa hẹp, lên thuyền, vào phụ bản, khu PvP hoặc rời đường. Đặt lại tại điểm đi bộ hợp lệ gần nhất. Đang cưỡi không vượt cầu chưa mở, né điều kiện băng hoặc giữ tốc độ sau khi xuống.
- Vị trí, tốc độ và hiệu lực gợi ý do vùng quyết định. Thú nhỏ dùng vị trí chủ và hoạt ảnh cục bộ, không có va chạm, không đỡ đòn, kéo quái hoặc lấy công. Cần mô hình, khớp yên, tư thế lên xuống và dáng chạy gốc. Kiểm tra chân chạm nền, tay giữ cương, độ nghiêng dốc, bóng và chuyển cảnh ở cả hai hướng. Khi thiếu tài sản vẫn cho chơi và hiện đúng trạng thái.

**Đạt khi** rớt mạng trên thú, ghép lại phiên, chạm biên vùng và bị đánh cùng tick đều kết thúc ở một trạng thái hợp lệ. Thử chụp đòn phủ đất qua đuôi và thân thú, người chơi vẫn đọc được mép vùng nguy hiểm. Ẩn thú người khác không thay đổi kết quả.

<a id="auto"></a>
## 8. Tự tìm đường và tự săn trọn chuyến · 8.9

### Đi tới một điểm

Chọn NPC, điểm lấy nguyên liệu hoặc bãi → **Đi tới** → xem lối đi và điều kiện còn thiếu → **Dừng** bất cứ lúc nào. Tạo đồ thị đường đi theo từng vùng từ [shore.ts](../../src/world/shore.ts). Cạnh ghi độ rộng, hướng, cầu, mùa, hạn mở khe băng, lối tắt, vùng nguy hiểm và điều kiện truyện. Dùng A* trên đồ thị, kiểm tra đoạn đi bằng va chạm thật của [zone.ts](../../src/world/zone.ts). Máy chủ phát hướng di chuyển hợp lệ qua cùng bộ xử lý đầu vào hiện có.

Khi trạng thái cầu, mùa hoặc mục tiêu thay đổi thì tính lại phần đường còn lại. Nếu sau 3 giây không tiến được 0,5 m, thử tìm đường lại tối đa hai lần, sau đó dừng với lý do và lối thay thế. Không dịch chuyển tức thời. Nếu mục tiêu ở vùng khác thì đi tới thuyền, đợi xác nhận đi cùng nhóm và vé đổi chủ thành công rồi mới tiếp tục. Mặc định tránh vùng tranh chấp, đường cụt và dải báo đòn. Không tự nhận lời thách đấu.

### Tự săn toàn phần trong vùng được phép

Cấu hình ở **Bản đồ → Chọn bãi săn → Tự săn**. Chọn tuyến tối đa ba bãi thường đã khám phá, bán kính, mục tiêu vật liệu, mức HP để rút, dùng phi kiếm hay chỉ chém, thời lượng 10/20/40 phút hoặc tới khi đạt mục tiêu trong hạn mức. Xem quy tắc thưởng và điều kiện dừng trước khi bấm **Bắt đầu**. Đang chạy, dòng chỉ đường đổi thành *Tự săn · Trúc 3 · 8 phút · Dừng*. Phím F vẫn là tự chém độc lập khi tự săn tắt.

| Trạng thái do máy chủ giữ | Việc tự làm | Điều kiện chuyển hoặc dừng |
| --- | --- | --- |
| Chuẩn bị | Kiểm tra phiên, hạn mức chung tài khoản, túi, tuyến và trạng thái chiến đấu | Không hợp lệ thì chỉ rõ điều kiện. Đồng ý mới bắt đầu |
| Đi và chọn | Chọn bãi còn quái, đi theo lối hợp lệ, ưu tiên mục tiêu chưa có người giữ | Hết quái chuyển bãi. Cả tuyến trống thì chờ tối đa 30 giây rồi về |
| Đánh | Chọn địch, tiến sát, chém, lùi khỏi cảnh báo, phóng kiếm theo hồi chiêu | Dùng cùng tầm đánh và tốc độ. Không đọc trước đòn chưa lộ, không đỡ hoàn hảo |
| Nhặt và kiểm tra | Nhận đúng công, thu thập vật liệu thường đã chọn nếu gần, ghi tiến độ | Đầy túi, đạt mục tiêu, hết giờ hoặc chạm ngưỡng HP thì rút, không tự tiêu tro |
| Trở về | Rời giao tranh bằng đi bộ, về bến hoặc bia an toàn đã mở, cất đồ thường phù hợp vào kho | Nếu vẫn còn thời lượng và chọn lặp, hồi phục theo luật thường rồi tiếp tục. Không tự bán, rèn, mua thuốc hoặc trả phí hồi sinh |
| Kết thúc | Lưu tổng kết XP, tro, vật liệu, số phút và lý do dừng vào Nhật ký | Chết, bị mất đường, chủ tài khoản đổi phiên, bị thu hồi phiên, vào khu cấm, mất mạng hoặc người chơi giành quyền thì dừng ngay |

**Giới hạn tu luyện.** Tự săn tích tu vi theo hạn mức, kể cả phần vượt cửa. Không tự qua bài, phá cảnh, chọn lời hẹn hoặc truyền dạy. F vẫn trợ giúp chém. Máy chủ phân biệt [hành động chủ động và công tự động](realm-progression.md#breakthrough).

**Quyền chủ động.** Bàn phím, cần ảo, tay cầm, tấn công, né, bấm dừng hay tự đổi ghim đều hủy đường tại tick xử lý đầu vào tiếp theo. Hủy lệnh đã xếp, trả lại cài đặt tự chém trước chuyến. Không giành lại quyền sau khi người chơi đã dừng. Tạm dừng khi tab ẩn hoặc mất xác nhận từ trình duyệt, quá 5 giây thì kết thúc chuyến. Cửa sổ còn hiện mà chỉ mất focus thì chuyến đi tiếp, còn đi bộ tự động thì dừng. Hết phiên, mất kết nối hoặc đổi chủ phải bắt đầu lại bằng tay. Không cộng theo thời gian ngoại tuyến. Nếu đã có đòn tự động trong lượt đánh, phần thưởng đó vẫn theo luật tự động kể cả khi đổi sang tay ngay trước khi quái chết.

**Ranh giới.** Chạy đủ vòng ở bãi PvE thường. Tắt trong truyện có lựa chọn, phụ bản, raid, PvP, chiến bang, boss thế giới, giao dịch và trao đổi vật phẩm. Tự săn không lấy vật liệu bán được, công bang, chiến tích, đồng chợ hoặc nhiệm vụ yêu cầu chơi tay. [Quy tắc tốc độ và hạn mức](expansion-balance.md#automated) áp dụng phía máy chủ, kể cả khi đổi thiết bị.

**Đạt khi** kẹt cây, khe băng khép trước mặt, thuyền đầy, mục tiêu bị người khác hạ, rớt mạng khi sắp nhận thưởng và đổi chế độ liên tục đều an toàn. Cùng hạt giống, tuyến và võ cảnh, chơi chủ động có lợi rõ. Dùng F tại chỗ vẫn cho kết quả như bản gốc.

<a id="raid"></a>
## 9. Phụ bản tổ đội và raid nhiều boss · 8.5

**Luồng chung.** X → **Tìm nhóm** → chọn ải, độ khó, vai trò khuyến nghị và ngôn ngữ tín hiệu → lập nhóm riêng hoặc tìm người cùng mục tiêu → mọi người xem chi phí và xác nhận sẵn sàng trong 30 giây. Hết giờ trả người sẵn sàng về đầu hàng chờ. Đi lẻ được vào bản truyện ngay. Không buộc chọn lớp hồi máu hoặc có đủ cả ba họ kiếm.

| Ải | Cơ chế và cơ hội phối hợp | Đường solo và điểm lưu |
| --- | --- | --- |
| Lò chìm · 1–4 người · 12 phút | **Thợ giữ than** nện vào trụ làm lộ lõi. **Bóng lò** mở hai van nhiệt, một người dụ, người khác dập | Đổi hai van cùng lúc thành lần lượt. Lưu sau từng boss, mở mẫu khắc phụ. Bài khắc +3 tại lò luôn có sẵn |
| Điện Vọng Chuông · ải I | **Người đưa đò** vạch luồng nước. Dẫn thuyền qua bãi nện, phá neo khi chuông sáng. Hai luồng ngược chiều nằm cạnh nhau giữa thuyền và neo, mũi tên hiện 1,5 giây trước khi nước chảy, chảy 8 giây rồi đổi chỗ. Thuyền theo người đã chạm nó và phải ở sát neo mới phá được neo | Một neo mỗi lượt, gọi lại thuyền khi thất bại. Lưu thuyền ở bờ |
| Điện Vọng Chuông · ải II | **Đôi hộ đăng** đổi lá chắn. Tách hướng để lộ đèn rồi đỡ hoặc né theo tín hiệu | Đèn sáng lần lượt, thời gian chuyển hướng dài hơn. Lưu số đèn đã thắp khi thắng |
| Điện Vọng Chuông · ải III | **Chủ chuông** tái hiện đòn nước, lửa rồi đóng băng. Đội chọn phá chuông hoặc giữ thuyền. Cứ hai đòn, chuông gọi lại một thế theo thứ tự nước, lửa, băng, dấu hiện trước một giây. Nước đẩy lùi khoảng 3 m, lửa cháy 2,5 giây và không hạ gục ai, băng làm trượt chân 4 giây. Giữ thuyền thì nước và băng yếu một nửa, phá chuông thì lửa tắt sớm một nửa | Lặp từng dấu hiệu thay cho chia hai đội. Lưu kết truyện, mở nét mực theo thành tích |

**Quy mô.** Raid đầu 4 người, ba ải khoảng 20–30 phút, có bản truyện đơn. Bản mở rộng 8 người gồm hai tổ 4, mỗi tổ giữ một bờ, gọi nhau bằng tín hiệu và chia sẻ mốc boss. Chỉ mở sau E33–34, khi có chỗ vào, chỗ trở về và ngân sách mô phỏng riêng. Giữ nguyên giới hạn nhóm ngoài thế giới.

**Công bằng và khôi phục.** Nước và băng không bao giờ đưa ai vào đòn đang báo, vào lửa hay ra khỏi sân. Chốt số thành viên và thang HP khi bắt đầu từng boss. Người vào giữa ải chờ điểm lưu sau. Bạn cùng tổ ở ải khác được vào giúp từ đầu ải, nhận công như thường, không nhận cờ truyện, lượt vượt hay thành tích của ải chưa tới. Câu hỏi cuối ở Chủ chuông do người giữ điểm lưu trả lời. Ghi nhận công theo cửa sổ tham gia, gồm gây sát thương, chặn đúng đòn, giải cơ chế và hỗ trợ. Một người đã góp công rồi bị hạ vẫn được xét. Không dùng sát thương cuối hoặc một ngưỡng sát thương duy nhất. Mỗi người nhận đồ riêng. Cả đội gục thì quay lại đầu boss đang đánh, không mất vật phẩm đã chốt và không nhận lại quà ải cũ.

Mỗi run có ID, phiên bản nội dung, thành viên, hạt giống, điểm lưu, quyền nhận và chỗ trở về. Rớt mạng giữ quyền theo cơ chế nối lại 30 giây. Sau đó cho nhập lại từ điểm lưu trong 72 giờ nếu còn quyền, kiểm tra lại chỗ. Người chơi có thể tự bỏ điểm lưu tại bến, ngoài hàng chờ và giao tranh. Trưởng nhóm rời thì chuyển quyền, không xóa run. Không đuổi người trong giao tranh hay lúc chốt thưởng. Khi hết hạn, đóng run và đưa người về bến hợp lệ, giữ đồ trong ngăn chờ.

**Đạt khi** dừng tiến trình trước và sau lúc ghi từng boss, hai nhóm cùng vào cửa, người cuối rớt khi đánh đòn kết thúc, cả đội thoát và trở về khác thiết bị đều cho đúng một bản nhân vật và một lần thưởng. Người đi một mình có thể qua từng ải bằng trang bị tự kiếm. Thử lại cùng một boss chưa thắng không làm phát sinh thu nhập.

<a id="guild"></a>
## 10. Bang hội và chiến bang · 8.1

### Bang hội sống được cả khi ít người online

- Kiếm sĩ có tài khoản liên kết và đã mở hồ được lập bang tại nhà đèn. Chuẩn hóa tên tiếng Việt, kiểm tra trùng, hiển thị tên chính và mã phân biệt. Chọn biểu trưng từ bộ nét có sẵn. Một tài khoản thuộc tối đa một bang, ban đầu 24 thành viên trong sổ. Đây là số thành viên theo thời gian, giới hạn đồng thời của máy chủ vẫn giữ nguyên.
- **Bang chủ** sửa quyền, chuyển chức và xác nhận giải tán. **Phó bang** duyệt đơn, đăng việc và lập tổ chiến. **Thành viên** tham gia việc, mời vào đội. **Tân binh** xem bảng tin và đóng góp. Không tự nâng quyền, không loại người ngang hoặc cao hơn. Chuyển chủ cần hai bên xác nhận và xác thực lại. Chủ vắng 30 ngày thì cho phó đề cử, mở bỏ phiếu bảy ngày và ghi nhật ký.
- Gặp người gần → xem bang → xin gia nhập, hoặc nhận lời mời qua Đồng hành. Xem thành viên, giờ hoạt động tùy chọn và sổ thay đổi. Ban đầu dùng lời nhắn soạn sẵn và tín hiệu hiện có. Bật kênh chữ nội bang khi có chặn, tắt tiếng, giới hạn tốc độ, báo cáo và người trực xử lý. Mặc định ẩn vị trí chi tiết với người ngoài tổ.
- Mỗi công trình dùng điểm đóng góp gắn với bang. Không nhận ký gửi trang bị hoặc đồng từ thành viên ở đợt đầu. Ví dụ thắp 30 đèn cho nhà hội, đóng 12 phôi khóa hoặc giúp ba người khác nhau tới miếu. Mỗi người được chọn tuyến săn, nghề hoặc hướng dẫn. Tính tiến độ theo nguồn đã xác nhận, có đường chậm cho bang nhỏ. Công trình mở cờ, câu chào, màu lồng đèn, bia ghi công. Không cộng sát thương.
- Khi rời hoặc bị mời ra, giữ mọi đồ cá nhân, mất quyền mới ngay, ghi rõ mốc phần thưởng đã kiếm. Giải tán có 72 giờ chờ, thông báo toàn bang và cho hủy. Không nhận thành viên mới khi chờ. Quyền lợi đã chốt vào ngăn chờ theo chủ, không trả lại nguyên liệu đã hiến. Xử lý danh sách chiến bang đang khóa trước khi chuyển trạng thái.

### Chiến bang không chiếm đường cày

1. Hai bang đồng ý khung giờ tại bia hiệu, chọn sân tách biệt và chốt hai người mỗi bên cho bản đầu. Một trận có thể bị hoãn nếu không giữ đủ chỗ. Không trừ điểm vì lỗi chỗ hoặc lỗi máy chủ.
2. Tại thời điểm chốt, kiểm tra tư cách thành viên, thời gian trong bang tối thiểu 72 giờ, trùng tài khoản và quyền nhập trận. Khóa danh sách, chuẩn hóa trang bị như PvP. Người thay chỉ vào giữa hiệp.
3. Trận 10 phút, giữ hai đèn. Mỗi 10 giây tính một điểm cho từng đèn có người giữ mà không bị tranh. Điểm bằng nhau thì một phút tranh đèn giữa, còn bằng thì hòa. Người bị hạ trở về đầu sân với bảo hộ ngắn tự mất khi ra đòn. Không có điểm chỉ vì hạ người.
4. Kết quả chốt một lần theo trận. Công bố nhật ký mục tiêu, cờ và huy hiệu. Không chuyển quyền sở hữu bãi săn, thu thuế, cấm qua cầu hoặc lấy đồ bên thua. Hết đợt xếp hạng chỉ làm mới bảng của đợt, giữ lịch sử và thành tựu.
5. Sau E34 mới thử 4 đấu 4. Tạm dừng đồng hồ khi vùng lỗi, tiếp tục từ điểm đã lưu nếu hai bên cùng trở lại. Nếu không phục hồi được thì hủy kết quả chưa chốt, hoàn chi phí đăng ký nếu có.

**Đạt khi** duyệt trùng đơn vào hai bang, đổi chủ đồng thời, rời bang lúc nhận quà, thành viên bị khóa giữa hiệp, đăng ký hai đội và phát lại kết quả đều không tạo quyền, điểm hoặc quà trùng. Bang hai người hoàn thiện được công trình theo đường thay thế.

<a id="pvp"></a>
## 11. PvP thế giới mở theo lựa chọn · 8.2

**Đã đổi.** Đấu giữa người chơi nay là [Võ Đài](classes.md#võ-đài) (`arena`, mở từ 31/12/2026), còn cờ `pvp` của cách đấu cũ ở Băng Hồ đóng hẳn. Mỗi người đấu bằng số của Thế Giới Mở, và có lựa chọn `Cân bằng` cho số bằng nhau. Trước đó mục này định một bộ số PvP chuẩn hóa. Phần dưới giữ lại làm thiết kế của bãi tranh đèn ngoài thế giới, chưa mở.

**Khu đầu tiên** là một nhánh bờ ngoài Băng Hồ, có lối vòng an toàn. Bến, miếu, thuyền, điểm hồi sinh, vùng NPC, đường nhiệm vụ chính, cổng và chỗ gọi Thạch Vệ luôn an toàn. Tại nhánh bờ có thể thấy người khác đang giao đấu. Chỉ gây sát thương khi cả hai bên đã đăng ký hợp lệ với máy chủ. Tách khỏi chế độ duel của sân hồ.

| Bước | Quy tắc máy chủ | Dấu hiệu trên màn hình |
| --- | --- | --- |
| Tiến gần | Kiểm tra khu vực, tài khoản, có đang tự săn, trên thú, đổi vùng hoặc trong giao dịch | Nét gạch ở mép bản đồ, *Bãi tranh đèn · Có đường vòng* |
| Vào cuộc | Chọn thách đấu có đồng ý hoặc tự nguyện đối đầu người đã bật cờ trong bãi. Đếm 5 giây, cho hủy trước khi có hiệu lực | Tên đối thủ, ký hiệu cờ và trạng thái bằng chữ. Chưa đồng ý thì vẫn đi lại an toàn |
| Giao chiến | Kiểm tra cả người đánh và mục tiêu ở tick ra đòn lẫn tick trúng. Không xuyên vùng an toàn, không đánh người cùng tổ. Bản đầu 1 đấu 1, một đối thủ hoạt động mỗi người | Dùng lại chỉ thị máu và cảnh báo đòn. Phát tín hiệu hướng đòn, không dùng màu làm dấu hiệu duy nhất |
| Hạ hoặc rút | Gục về điểm an toàn, 10 giây bảo hộ hoặc đến khi ra đòn. Muốn tắt cờ cần thoát giao tranh 15 giây. Vào vùng an toàn luôn chặn sát thương, bỏ cuộc giữa trận không nhận thưởng | Hiện kết quả, bảo hộ, thời điểm có thể vào lại. Không rơi XP, tro, hồn đã chốt hoặc đồ |
| Lỗi hoặc mất mạng | Giữ thực thể theo quy tắc trận trong bãi, không tự bật lại cờ ở bến. Nếu cả vùng lỗi thì vô hiệu kết quả chưa chốt | Trở lại đúng trạng thái đã xác nhận. Có nút chặn và báo cáo theo ID trận |

Thiết kế cũ (27/12/2026), đã thay như ghi ở đầu mục: dùng bộ thông số PvP riêng, chuẩn hóa HP, lực, tốc độ, số ô kỹ năng, tắt thưởng phẩm chất, thú, vật phẩm tiêu hao và các sở trường chuyên tu. Võ cảnh và danh hiệu không thêm sức mạnh PvP. Cho cả hai chọn từ cùng bộ kỹ năng mẫu và họ kiếm. Đo riêng độ trễ, cửa sổ đỡ, thời gian hạ, tỷ lệ ưu thế theo gốc và thiết bị. Mục tiêu thử là trung vị 25–60 giây/trận và 45–55% thắng mỗi nhánh trong các cặp ngang trình khi mẫu đủ lớn. Chưa đủ mẫu thì công bố số trận và khoảng bất định, không chỉnh theo một trận.

Công dành cho giữ đèn và hoàn thành trận hợp lệ. Cùng cặp tài khoản chỉ có thưởng trang trí lần đầu trong 24 giờ, đấu lại vẫn được. Truy vết tự nhường, cặp thắng đổi lượt, bỏ cuộc liên tiếp và cắm chốt hồi sinh để người vận hành xem. Không tự khóa tài khoản dựa trên IP chung.

**Đạt khi** người tắt cờ không mất máu hoặc bị kéo bởi đòn, va chạm, phi kiếm, vật thể, thú hay hiệu ứng gián tiếp của PvP. Thử sang biên đúng tick va chạm, bắn trước khi bật cờ, mất mạng ở giây chót, chặn đối thủ, chuyển tổ và gọi lại kết quả. Nhân vật chỉ chơi PvE vẫn hoàn thành mọi mốc sức mạnh.

<a id="trade"></a>
## 12. Giao dịch trực tiếp và chợ đấu giá · 8.3

**Mở theo thứ tự.** Xây sổ cái và kiểm tra đối soát trước. Thử trao đổi vật liệu giữa hai tài khoản đã liên kết, kế đến mua ngay, cuối cùng mới thêm đặt giá và gia hạn. Chỉ mở cho người đã qua mốc E28. Không bán XP, tro, ấn, tinh thạch, nhiệm vụ, quyền nhân vật, thú đã gắn hoặc trang bị đã mặc. [Chính sách tiền và phí](expansion-balance.md#market) định nghĩa nguồn đồng, phí và giới hạn.

### Trao tay ở bến

1. Xem kiếm sĩ cùng bến trong phạm vi 5 m → **Trao đổi**. Kiểm tra mã phân biệt nếu trùng tên. Có thể từ chối mọi lời mời trong thiết lập.
2. Mỗi bên chọn tối đa sáu dòng vật phẩm hoặc số lượng đồng. Tạm giữ tài sản ngay khi thêm vào đề nghị. Tóm tắt rõ *Bạn đưa*, *Bạn nhận*, phí và dung lượng còn lại. Chặn giá âm, phần lẻ, chuyển cho chính mình và dùng cùng món qua lệnh khác.
3. Bất kỳ thay đổi nào cũng tăng phiên bản đề nghị, xóa xác nhận của **cả hai bên**. Khi cả hai khóa đề nghị mới hiện nút chốt trên cùng nội dung. Mỗi người xác nhận lần cuối. Không đổi vật khi đang chốt.
4. Máy chủ khóa hai chủ theo thứ tự ổn định, kiểm tra phiên bản, vị trí, sức chứa và cả hai xác nhận, chuyển đồ và phí trong một giao dịch. Một bên mất mạng, rời bến, bị thu hồi quyền hoặc chờ quá 90 giây trước khi chốt thì trả tài sản cho đúng chủ. Sau khi chốt, kết nối lại đọc hai biên nhận cùng mã.
5. Khi có tranh chấp, đối chiếu ID giao dịch và sổ từng bên. Người hỗ trợ chỉ có thể lập bút toán bù có lý do và phê duyệt, không sửa lịch sử.

### Chợ tại bến

- **Mua.** Chọn nhóm vật liệu hoặc phôi → lọc phẩm, số lượng, giá đơn vị, tổng tiền và hạn còn lại → xem lại → xác nhận. Mỗi tin bán trọn lô, có phân trang và thứ tự giá ổn định. Không gửi danh sách chợ trong khung chiến đấu.
- **Bán.** Chọn đúng vật ở kho → đặt giá mua ngay hoặc giá mở → xem phí và số thực nhận → gửi giữ vật. Không được mặc, sửa hoặc gửi tiếp. Thời hạn đầu là 24 giờ. Chỉ hủy khi chưa ai đặt giá.
- **Đấu.** Mỗi giá mới phải đủ bước tối thiểu. Giữ tiền người dẫn đầu, hoàn người trước trong cùng giao dịch. Nâng giá của chính mình chỉ giữ phần chênh. Đặt trong 60 giây cuối thì kéo tới ít nhất 60 giây kể từ lúc đặt, tối đa thêm năm phút cho cả tin. Dùng đồng hồ PostgreSQL.
- **Kết thúc.** Bán thành công ghi chủ mới, tiền ròng, phí và quyền nhận vật cùng lúc. Không người mua thì hoàn vật. Khi chủ offline, để quyền nhận trong kho chờ, không phát lại theo lần mở thư. Sau sự cố, tiến trình xử lý nốt tin quá hạn theo thứ tự hạn và ID.
- **Khi gặp lỗi.** Có công tắc riêng dừng đăng bán, đặt giá và trao trực tiếp. Dừng tạo mới vẫn cho đọc biên nhận, trả phần giữ và xử lý tin đã chốt. Nếu sổ sai, đóng luồng bị ảnh hưởng, bảo toàn bằng chứng, đối soát trước khi tiếp tục.

**Đạt khi** hai người mua cùng một tin, đặt trùng thời điểm hết hạn, hủy sát lúc có người đấu, nhận hàng khi đầy túi, phiên cũ gửi lại và khởi động lại lúc trả tiền đều chỉ có một chủ cuối. Tính tổng trước và sau bao gồm cả ngăn chờ, phần giữ và phí bằng số nguyên. Sai một đơn vị cũng chặn mở rộng.

<a id="account"></a>
## 13. Tài khoản chính thức và bảo toàn kiếm sĩ · 8.10

Thứ tự làm ở E09, trước kho đồ có giá trị và giao dịch. Đề xuất một nhà cung cấp OpenID Connect ở đợt đầu, hỗ trợ khách song song. Tên kiếm sĩ vẫn được trùng, mã định danh dùng khi giao dịch và mời. Bản đầu một kiếm sĩ chính mỗi tài khoản. Không tự gộp hai kho hoặc xóa nhân vật để xử lý xung đột.

| Tình huống | Luồng và kết quả |
| --- | --- |
| Người mới | Chọn khách hoặc đăng nhập. Với bản thử kín, cả hai cách tạo nhân vật mới đều phải qua kiểm tra lời mời. Tạo một lần dù nhấn lại |
| Khách đang ở bến | Nhân vật → Khôi phục → **Liên kết tài khoản**. Hiện tên, võ cảnh, tu vi, điểm lưu và nhà cung cấp. Xác nhận lại, đăng nhập, về đúng game và xác nhận nhân vật đích |
| Đã có kiếm sĩ ở tài khoản đích | Hiện hai bản tóm tắt. Trở về khách hoặc đăng nhập kiếm sĩ đã có sau khi bảo đảm khách có cách khôi phục. Hủy thao tác vẫn giữ nguyên cả hai |
| Chỉ còn mã cũ | Dùng quy trình khôi phục khách một lần trước rồi mới liên kết. Nếu đã liên kết, mã khách cũ vô hiệu, sử dụng khôi phục từ nhà cung cấp |
| Máy khác đang chơi | Xem thiết bị và lần dùng gần nhất. **Tiếp quản phiên** thay đổi chủ có xác nhận. **Đăng xuất thiết bị** thu hồi phiên đó. Phiên bị thu hồi không thể đặt giá hoặc đổi bộ |
| Mất thiết bị hoặc nhà cung cấp lỗi | Tự quản lý thiết bị đã liên kết, khôi phục qua nhà cung cấp hoặc quy trình hỗ trợ có kiểm toán. Không xác lập chủ sở hữu chỉ từ tên, ảnh chụp hay email trùng. Lỗi đăng nhập không ghi đè nhân vật khách |
| Yêu cầu xóa | Xác thực lại, thông báo phần dữ liệu bị ảnh hưởng, chờ thanh toán và bàn giao quyền bang, cho hủy trong thời gian chờ. Ẩn định danh ở các sổ cần giữ. Chờ 30 ngày, chốt ngày 28/12/2026. [Cách làm và phần còn lại](operations.md#erase) |

**Ràng buộc kỹ thuật.** Dùng thư viện OIDC duy trì tích cực với Authorization Code và PKCE S256. Cặp `issuer + subject` là định danh ngoài, tách khỏi tên hiển thị. Kiểm tra issuer, audience, chữ ký, hạn, state, nonce và URL trả về cố định. Vé liên kết một lần gắn phiên khách và đích ban đầu. Lưu trạng thái chuyển hướng riêng ở máy chủ để xử lý trình duyệt quay về từ nhà cung cấp khi cookie chơi có `SameSite=Strict`. Kết thúc liên kết bằng xác nhận cùng nguồn, kiểm tra lại cookie khách ban đầu và khóa định danh. Xem [OpenID Connect Core, mục 5.7](https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability) và [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1).

Sau khi giao dịch thành công, giữ UUID nhân vật, xoay phiên, đóng socket cũ và vô hiệu mã khôi phục khách. Một thiết bị đang điều khiển cho mỗi kiếm sĩ. Thông tin nhạy cảm chỉ ở phía máy chủ và cookie HttpOnly phù hợp phạm vi. Không lưu token ở localStorage, log, URL phân tích hoặc gói web. Kiểm tra Origin cho lệnh thay đổi, hạn mức theo phiên và tài khoản, xác thực lại khi đổi liên kết hoặc quyền quan trọng. Một tài khoản dùng chung cho mọi chế độ, theo quyết định ngày 28/12/2026: [tiến trình Tháp nằm trên tài khoản](operations.md#thap) (`tower`, mở từ 31/12/2026), chơi Tháp không cần kiếm sĩ và không chiếm chỗ. Trước ngày đó mục này cấm dùng chung cookie, tài khoản và bảng điểm với sân hồ.

**Đạt khi** khách cũ có hoặc không có mã, hai callback đến một lúc, hai khách cùng liên kết một danh tính, đổi trình duyệt giữa chừng, đăng xuất thiết bị cũ, hết hạn giữa trận và mất dịch vụ đăng nhập đều không tạo hai chủ. So sánh trước và sau từng mục XP, phần dư, thông thạo, ba bộ, túi vân, cơ chế bảo đảm ấn, điểm đến, quyền nhận và lịch sử biên nhận.

## 14. Quyết định để bắt đầu

Ưu tiên [R0 và R1](expansion-delivery.md#tickets) ngay khi chuyển sang làm sản phẩm. Demo đầu phải cho một khách mới và một kiếm sĩ cũ đã vượt 12.000 XP chọn việc, tìm bãi, trở lại lò, nhận đúng một phần thưởng và tiếp tục trên thiết bị khác. Đo xem người chơi có tự chỉ ra việc kế tiếp sau khi quay về không. Nếu chưa rõ, sửa dòng mục tiêu trước khi mở thêm hệ thống.

| Quyết định còn mở | Mặc định lập kế hoạch | Khi nào cần đổi |
| --- | --- | --- |
| Nhà cung cấp tài khoản và hỗ trợ | Google, chốt ngày 28/12/2026. Giữ đường khách | Trước E09 kiểm tra trả về trên thiết bị thật, thu hồi phiên và khôi phục tài khoản. Chưa đạt thì chưa cho liên kết thật |
| Thời gian tự săn | Chuyến mặc định 20 phút, 360 XP tối đa trong 24 giờ trượt | E18 so lợi ích, tỷ lệ giành quái và thời gian chờ bãi. Giảm hạn mức nếu chơi tay bị thiệt |
| Tiến bộ dài hạn | Giữ một võ cảnh và nhiều lối học. Ải ở 12.000, 33.000 và 108.000 tu vi | E08, E32 và [C01–C10](realm-progression.md#tests) phân biệt đủ tu vi với đã qua bài, chủ động hoãn với mắc kẹt |
| Tốc độ rèn | Đủ vật liệu thì thành công, trần +9, tự làm đủ hai món | E12–14 so số chuyến và mức thiếu với mô hình. Chỉnh giá về sau theo phiên bản, giữ quyền đã chốt |
| Chỗ và thời gian giữ trong phụ bản | Giữ kết nối lại 30 giây, điểm lưu 72 giờ. Phân biệt quyền vào lại với một chỗ đang chiếm | E19 đo thời gian chờ, tỷ lệ bỏ ải và chỗ chiều về. Không găm một chỗ đang chạy suốt thời hạn điểm lưu |
| Hình thức chiến bang | Hai đấu hai theo hẹn, giữ đèn | Chỉ thêm 4 đấu 4 khi E33–34 đạt và có đủ bang hoạt động |
| Cấu hình hạ tầng | Một gateway, PostgreSQL, không cần Redis trong vòng đầu | Đổi khi có số liệu về hàng ghi, sức chứa, liên lạc liên vùng và thử mất dịch vụ phụ |

Giữ phiên bản cho cấu hình và quy tắc thưởng. Bảo toàn nhân vật, quyền lựa chọn PvP, đường tiến bộ solo và tính nhất quán của UI là điều kiện xuyên suốt.
