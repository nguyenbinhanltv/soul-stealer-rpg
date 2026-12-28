# Hồn Kiếm · Trở lại Bến Đèn

**Thiết kế Hub MMORPG cho thế giới mở trên web** · [Mốc game 12bd892](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/12bd892b9e6955248bd00609629ae3c47be5fdfc) · [Yêu cầu](hub-master-prompt.md) · Bản mẫu cục bộ, chưa thay đổi game.

[Mở bản mẫu](../../artifacts/hub-design/index.html) · [Đối chiếu desktop](../../artifacts/hub-design/proof/compare-desktop.jpg) · [Đối chiếu mobile](../../artifacts/hub-design/proof/compare-mobile.jpg) · [Sơ đồ trên cảnh thật](../../artifacts/hub-design/proof/pc-diagram.jpg)

**Chọn ghim và đèn dẫn làm mặc định.** Khi trở lại, Minh An vẫn đứng trên vòng đồng. Bên trái là chuông ở lò, bên phải là hình nhân. Ánh lam dẫn ra thuyền. Lời mời đến khi đang xem đường. Người chơi tự nhận lời, mở đúng thành viên cần tìm, rồi xem có đáng đổi 14 HP lấy 6 lực hay không. Khi đòn đến, tên vật phẩm vẫn ở đúng chỗ đang đọc. HP, dấu hướng đòn và một nút “Về trận” luôn nằm ngoài phần cuộn.

## Mở và chơi thử

Mở `artifacts/hub-design/index.html` trong trình duyệt. Có thể giải nén cả gói rồi mở `index.html`. Không cần đăng nhập, máy chủ, mạng hay bộ cài game.

- Chọn **Máy tính · 1440** hoặc **Điện thoại · 844** phía trên. Có thêm 1280×720, 568×320 và 390×844. ⛶ ẩn hoặc hiện bàn điều khiển bản mẫu. Thiết bị cảm ứng mở thẳng cảnh theo kích thước cửa sổ.
- **Hiện tại** là ảnh game. **Kéo so sánh** cho kéo ranh giới qua cùng khung hình. **Đề xuất** nhận tương tác. Đổi sang ảnh chuẩn sẽ đặt lại tình huống mô phỏng. Ca thiếu ảnh đúng lớp hoặc cỡ được đưa về cặp đã chụp gần nhất, xem lại bộ chọn. Cặp ảnh bảng và bị đánh dùng Kiếm tu. Cảnh ít máu của đồng đội có dữ liệu giả lập riêng, đối chiếu bằng ảnh cả tổ đủ máu.
- Nút sáng phía dưới dẫn qua 11 bước. Hoặc tự bấm **Bản đồ → Ghim Vong Thuyền → lời mời → Đồng ý → Tới Vong Thuyền → Phổ → Thử cảnh báo đòn → Về trận → Lướt → Về bến → Xem nhật ký**. Đợi khoảng hai giây sau cảnh báo nếu muốn thấy cú mất máu đầu tiên. Có thể từ chối lời mời và đi một mình.
- Bấm ⚠ dưới cảnh để gây đòn thử trên bảng đang mở. Từ **Phổ → Thử đổi bùa**, thử mất mạng khi xác nhận. Từ **Trình đơn → Cài đặt**, đổi cảnh báo, giảm chuyển động, cỡ chữ và cấu hình tính năng. Chọn **Đồng đội ít máu**, chạm một tên để thử khác vùng, dữ liệu cũ, gục và rời tổ. Tại Quỷ Môn bấm thanh sự kiện để đổi pha. Tại Đôi hộ đăng bấm thanh trùm để đảo thứ tự đầu vào, bấm đánh để thử hạ từng con.
- Phím mặc định của bản mẫu gồm `R` bản đồ, `Q` phổ, `X` tổ, `C` hành động, `J` đánh, `E` chiêu lớp, `Space` lướt, `F` tự đánh, `Esc` lùi. Tab và Enter đi qua danh sách. Trong game phải lấy gán phím thật qua `src/engine/keys.ts` và gợi ý thiết bị đang dùng.
- Đây là giao diện HTML trên **ảnh tĩnh từ cảnh 3D**. Chạm cần để đi tới mốc trong tình huống thử. Không chạy mô phỏng vật lý hoặc điều khiển nhân vật qua mạng. Đường sáng, nhãn, đòn, số đồng đội, tiến độ, trao đổi vật phẩm, mất mạng và biên nhận trong phần tương tác đều là dữ liệu minh họa. Các trang mở rộng chỉ cho thử lối vào, lý do bị khóa và đường quay lại. Không có giao dịch hay thay đổi tài khoản.

## H0 · Chọn mức thông tin và cách chỉ đường

### Căn cứ

[Video TARAE](https://www.youtube.com/watch?v=1MTbqojrRVw) dài 51 phút 37 giây. Dùng lại [bằng chứng đã hiệu chỉnh tại b85b949](https://github.com/nguyenbinhanltv/soul-stealer-rpg/blob/b85b949f96cef755ebd941319278646ea722d669/docs/mmorpg/tarae-evidence.md) và [khảo sát khu vực](https://github.com/nguyenbinhanltv/soul-stealer-rpg/blob/b85b949f96cef755ebd941319278646ea722d669/docs/mmorpg/area-surveys.md). Mã tham chiếu của nghiên cứu là `ac2364c`. Quan sát video chỉ dùng để lập giả thuyết. Tổ đội, khu bến, bang, bản đồ và hồi sinh dưới đây thuộc thiết kế Hồn Kiếm.

| Quan sát trong nghiên cứu | Quyết định thử | Cách bác bỏ |
| --- | --- | --- |
| UI-01, 5 khung từ 00:20 tới 40:00, HUD nghỉ khoảng 8,7% | Giữ giữa cảnh trống. Cất tro và ấn vào Nhân vật, chuyển tiện ích ít dùng vào Trình đơn | Vượt 10% ở 720p mặc định hoặc mất hướng đi |
| UI-03/04, 41:05 và 43:00, biểu tượng đổi theo nâng cấp | Giữ vị trí, đổi hình vũ khí và trạng thái theo lớp | Đổi lớp xong vẫn đọc tên của lớp cũ |
| UI-06, 28:09, mục tiêu đổi trong 0,2 giây | Khóa nhận diện bằng ID, tách thanh sự kiện | Chỉ đảo mảng mà thanh đổi người |
| UI-07/08, 15 lần mở túi, trung vị 3,7 giây, cảnh còn khoảng 47% chiều ngang | So trong bảng, giữ dải an toàn và chừa chân nhân vật | Đọc món thứ hai phải mở bảng phủ lên cảnh hoặc mất HP |
| c1-14, 04:45, 37:13 và 45:21 | Tách cú mất nhiều máu khỏi ngưỡng HP thấp | Mất gần nửa thanh nhưng không đọc được lượng mất |
| UI-09/13, 17:05–17:07, HP tối đa 1.101 xuống 957 | Đặt chênh lệch có dấu trước xác nhận | Người thử không thấy bất lợi |
| UI-21/22/23, 02:49, 11:56, 37:48–50:51 | Hoãn hướng dẫn, gộp lỗi lặp cạnh hành động, cho cách sửa | Lời dạy che đòn hoặc cùng lỗi nối đuôi nhau |

### Cách tạo đối chứng

Dựng web và máy chủ từ `main` bằng Node 24 trong thư mục riêng. Dùng `scripts/verify/world-browser.mjs` với PostgreSQL tạm, nhân vật thử và ba kết nối thử cho đội bốn người. Chọn góc rộng có sẵn `looks:false`, đồ họa High, tắt tự điều chỉnh ở cả hai vế để thấy chuông. Ghi ảnh Chromium, giữ khung hình và ẩn lớp giao diện ở phiên chụp để lấy nền. Không chỉnh tệp game. Với bảng mở, bản mẫu căn ảnh nền sang trái để giữ chân nhân vật trong phần cảnh còn lại. Cần kiểm tra chiếu camera thật trước khi áp dụng.

[Ảnh gốc](../../artifacts/hub-design/images/) · [Thông số và ảnh từng trạng thái](../../artifacts/hub-design/proof/) · [Cách chụp](../../artifacts/hub-design/tools/capture.mjs) · [Kiểm thử bản mẫu](../../artifacts/hub-design/tools/check.mjs).

Mỗi cặp dùng cùng lớp, cảnh, góc, thiết bị và nguồn ảnh. Thời điểm giữa hai thiết bị có thể khác nhau. Nhân vật thử thường có 8.640 tu vi, bộ I đeo Ngọc trai, 136 tro, 2 ấn. Ải đã lưu dùng nhân vật đủ tiến độ và `all`. Các cảnh là những điểm kiểm tra độc lập. Phần chơi dẫn đường ghép chúng thành một hành trình minh họa. Ví dụ ảnh thuyền đối chứng đã có đèn, còn chuyến đi thử bắt đầu khi thiếu đèn.

### Diện tích các cụm HUD

Cộng rộng × cao của các hộp bao hiện hữu, chia cho diện tích khung. Ở game lấy `.hud__status`, `.quick`, `.vitals`, `.arsenal`, `.world-actions`, `.boss`, `.touch__buttons` và `.stick__base` khi có. Ở bản mẫu dùng từng cụm `.lot` và từng nút mốc `.mark`. Không cộng thêm cha bao con, nền, bóng, lớp hiệu ứng, tên trên đầu vẽ theo cảnh hoặc thanh thử ở ngoài game. Đây là tổng hộp bao, không phải số pixel đục. Số đo tổ đội cũ không bao gồm tên trên canvas. Cột chênh lệch tính theo điểm phần trăm.

| Khung thử · Kiếm tu | Game | Bản mẫu | Giảm |
| --- | ---: | ---: | ---: |
| 1280×720 · một mình, bàn phím, nghỉ | 18,60% | 9,75% | 8,85 |
| 1440×900 · một mình | 13,23% | 8,34% | 4,89 |
| 1440×900 · bốn người | 13,23% | 10,49% | 2,74 |
| 1440×900 · Quỷ Môn | 16,07% | 8,95% | 7,12 |
| 1440×900 · Đôi hộ đăng | 16,07% | 8,86% | 7,21 |
| 844×390 · một mình, chạm | 39,95% | 23,09% | 16,86 |
| 844×390 · bốn người | 39,95% | 29,60% | 10,35 |
| 844×390 · Quỷ Môn | 46,41% | 21,93% | 24,48 |
| 844×390 · Đôi hộ đăng | 46,41% | 22,95% | 23,46 |
| 568×320 · một mình, chạm | 58,38% | 30,31% | 28,07 |

Đích 10% chỉ dành cho hàng đầu. Ở 1280×720, **sau khi chủ động ghim** tên nút dài hơn, diện tích lên 10,08%. Trên 568×320, đội bốn người chiếm 39,70%. Giữ chỗ cho ngón cái, cất nhãn lò khi có tổ và giữ lối vào qua Phổ. [Hộp đo gốc ở bến](../../artifacts/hub-design/proof/baseline-dock-sword.json) · [Hộp đo đề xuất](../../artifacts/hub-design/proof/checks.json).

### Hai cách đi từ vòng đồng ra thuyền

[Đặt cạnh nhau trên desktop](../../artifacts/hub-design/proof/route-desktop.jpg) · [Đặt cạnh nhau trên mobile](../../artifacts/hub-design/proof/route-mobile.jpg).

| Đích gợi ý Vong Thuyền · một mình | Đèn dẫn | Bản đồ nhỏ |
| --- | ---: | ---: |
| 1440×900 | 8,34% | 10,32% |
| 1280×720 | 9,75% | 12,52% |
| 844×390 | 23,09% | 24,13% |
| 568×320 | 30,31% | 31,25% |

**Chọn A để thử tiếp.** A chiếm ít diện tích trên cả bốn khung, giữ hướng trên mặt đất. B cho biết tương quan nhiều mốc, đổi lại nhãn hình nhân phải nhường chỗ trên điện thoại. Giữ B trong Cài đặt và nút Đèn dẫn của bản mẫu. Con số trên chưa cho biết cách nào giúp tìm nhanh hơn. Khi thử người thật, đảo thứ tự A/B giữa hai nhóm, cùng điểm xuất phát và đích. Đo từ lúc nhìn thấy bến đến lần chỉ đúng hướng đầu tiên, ghi riêng thời gian đi bộ, số lần đổi hướng và số lần mở bản đồ lớn. Chọn lại nếu B giúp tìm đúng rõ rệt hơn.


## H1 · Đọc đồ và rời bảng an toàn

[Máy tính](../../artifacts/hub-design/proof/pc-hit.jpg) · [Điện thoại](../../artifacts/hub-design/proof/phone-hit.jpg) · [Ngang hẹp](../../artifacts/hub-design/proof/tiny-hit.jpg) · [Chữ 200% và cảnh báo vàng](../../artifacts/hub-design/proof/phone-large.jpg).

**Hiện trạng đã kiểm.** Khi mở Trang bị trong trận tại cổng, `.hud` có opacity 0 và nền bảng là `rgba(8,9,11,0.9)`. Trong [bản ghi](../../artifacts/hub-design/proof/baseline-danger-sword.json), phần tử HP của game vẫn chứa **65/134 trên máy tính và 40/134 trên điện thoại**. Game vẫn xử lý đòn, âm thanh và rung. Việc mở bảng có thể dừng hành trình. Đừng hiển thị tiếp trạng thái đang đi nếu `Frame.walking` đã mất.

| Tình huống | Phản hồi đề xuất | Ca kiểm |
| --- | --- | --- |
| Mở và đọc | Một `Sheet` bên phải. Khóa điều khiển cảnh qua `inert`, thả phím và cần đang giữ. Dải an toàn vẫn lấy HP mới, tách khỏi phần bị khóa. Focus nằm trong bảng | 1440 còn 61% chiều ngang, 844 còn 51%, 568 còn 44%. Dọc hoặc chữ lớn trên điện thoại dùng bảng toàn ngang dưới dải an toàn. Không bấm xuyên |
| So đồ | Cùng thứ tự HP, lực, tốc, bộ bị tác động, điều kiện, giá và xác nhận. Cột rộng có dấu vật phẩm, bản hẹp dùng dòng đang đeo → dự kiến → chênh lệch | Bùa lửa đã sở hữu, vũ khí khởi đầu, chưa cộng hưởng. Bộ I Kiếm tu 134 → 120 HP, lực 100 → 106, tốc 100 → 100. Không trừ tro. Nếu đang giao tranh, đọc được nhưng khóa đổi |
| Đòn sắp tới | Dùng diện đánh từ cảnh, kèm hướng hợp lệ, chữ và hoa văn. Khi bị đánh giữ vệt lượng mất. Ngưỡng thấp đúng `hp < max × 0,3` như `HealthBar`. Đòn mạnh vẫn báo trên ngưỡng | Nút ⚠ cho mất khoảng 48% sau 1,7 giây và xuống khoảng 22% còn lại ở giây 3,75 nếu chưa né. Đây là nhịp kịch bản. Thử tắt chuyển động, vàng và tắt tiếng |
| Đang xác nhận | Đóng câu hỏi vừa mất hiệu lực, giữ món cũ. “Về trận” dọn toàn ngăn xếp. Esc lùi một tầng, khôi phục điểm cuộn và nút đã mở. Không tự đánh, lướt hoặc gửi lại lệnh | Bấm ⚠ từ câu hỏi đổi bùa, kiểm tra nút xác nhận biến mất. Về trận một lần rồi tự lướt |
| Đang gửi hoặc mất mạng | Khóa thao tác mới, HP thành “—”. Lưu trang, tab, cuộn, focus, ghim và bản nhập hợp lệ. Đối soát nhân vật, mã lệnh và biên nhận trước khi mở lại. Cờ vừa tắt thì báo lý do, giữ tiến độ, cho về trang hợp lệ | Bản mẫu minh họa một kết quả xác nhận đến muộn. Khi làm thật giữ `Pending`, `Confirm`, `useAsk`. Không suy đoán thành công từ timeout |
| Gục | Ưu tiên trạng thái gục, tách chờ đồng đội, đủ điều kiện hồi sinh và đã hồi sinh. Giữ đồ đã cất. Không cho thoát bảng để chơi khi máy chủ vẫn báo chết | Trình đơn → Thử khi gục. Bản mẫu rút ngắn điều kiện chờ, thời điểm hợp lệ thuộc máy chủ |

Nguồn cần giữ là `src/ui/World{,Sheet,Panels}.tsx`, `src/ui/parts/Confirm.tsx`, `src/ui/hud/Vitals.tsx`, `src/engine/WorldApp.ts`, `src/styles/{world,hud,settings}.css`. Khi đổi thật, lấy hai bộ chỉ số từ cùng luật `resolveHero` trong `src/world/build.ts` và `src/game/schoolBuild.ts`. Có cộng hưởng, bộ khác, trang bị nâng hoặc giảm HP thì tính lại cả hai phía. Hiệu ứng thêm 6 lực ở ví dụ trên không phải hằng số áp cho mọi bộ.

## H2 · Đọc trận và đọc người

[Đội ít máu](../../artifacts/hub-design/proof/pc-hurt.jpg) · [Ảnh xám](../../artifacts/hub-design/proof/phone-hurt-grey.jpg) · [Một người khác vùng](../../artifacts/hub-design/proof/pc-leader.jpg) · [Tập hợp ở thuyền](../../artifacts/hub-design/proof/phone-waiting.jpg) · [Quỷ Môn và hai trùm trên desktop](../../artifacts/hub-design/proof/more-desktop.jpg) · [Trên mobile](../../artifacts/hub-design/proof/more-mobile.jpg).

| Vị trí | Bến và di chuyển | Giao chiến và xung đột |
| --- | --- | --- |
| Trái trên | Chân dung, dấu lớp, tên, cảnh giới và nét tu vi. Trưởng tổ có dấu riêng | Thu phần dài hạn trước. Khi hẹp ưu tiên tên và đội |
| Mép trái | Tối đa ba thành viên, nhấn dòng mở đúng người | Giữ thứ tự theo ID. Không sắp xếp lại theo HP. Nhường khoảng cho cần chạm |
| Trên giữa | Để trống khi nghỉ | Thanh sự kiện hoặc hai thanh trùm. Gợi ý chung nằm dưới, mục tiêu thường không tranh chỗ |
| Phải trên và mép phải | Phổ, Bản đồ, Đồng hành, Trình đơn. Đích, khoảng cách và mũi tên sát mép | Rút chữ tiện ích, cất chỉ đường. Không cho lời mời hay nhặt đồ chiếm focus |
| Giữa cảnh | Nhân vật, tên đồng đội gần, nhãn mốc và vệt đèn ngắn | Vùng đánh, người bị nhắm, hướng nguy hiểm. Dừng gợi ý thường khi có đòn |
| Mép dưới | HP, hồn, tư thế, bộ, hành động tại chỗ và hình vũ khí | Giữ HP, chiêu, lướt và cửa sổ đáp trả. Tro, ấn ở bảng. Hành động có thời hạn giữ chỗ riêng |
| Hai ngón cái | Cần trái. Phải gồm bản đồ, đòn thường, chiêu lớp và lướt | Giữ cùng thứ tự. Hành động tại chỗ nằm ngoài cụm bốn nút. Nếu phụ bản hỏi thì giữ **cả** Giữ thuyền và Phá chuông |

Thứ tự ưu tiên là nguy hiểm trực tiếp và HP, nguy cơ PvP, đồng đội, việc đang làm, thưởng và hướng dẫn. Bỏ gợi ý đã hết ý nghĩa. Lỗi lặp giữ một lý do và hướng khắc phục cạnh nút. Không gửi nội dung mới vào chat.

**Đồng đội.** `src/render/worldView.ts` đã vẽ tên và thanh máu khi ở gần. Dùng dữ liệu actor mới cho người trong vùng quan sát, `Member` từ `team` để giữ hàng ở xa. Máy chủ cập nhật đội theo sự kiện và nhịp khoảng một giây. Ghi thời điểm nhận bản cập nhật cuối, coi quá hai nhịp là chưa chắc chắn trong lần thử đầu và hiệu chỉnh theo jitter. Phân biệt khác vùng, ngoài khung cùng vùng, gục, `online === false` và mất toàn kết nối. Chỉ hiện khoảng cách có căn cứ trong cùng vùng. Dữ liệu cũ chuyển nét đứt và không tham gia xếp HP thấp nhất. Nếu thiếu độ mới từng người, bổ sung mốc tick của mẫu thành viên trước khi cảnh báo theo HP từ xa. Đổi vùng, rời đội hoặc vào phụ bản phải xóa dấu cũ, không suy ra vị trí từ bản đồ trước.

“Đến đây”, “Nguy hiểm”, “Về bến” lấy `Signal.from`, vùng và tọa độ. Gắn tên đúng người, chỉ hướng khi cùng vùng, hết hiệu lực khi người gọi rời tổ hoặc tín hiệu hết hạn. Bản mẫu minh họa việc bấm gửi, tên và trạng thái đội. Chưa mô phỏng độ trễ giữa các máy. Ca Vân Hải 22/140 là dữ liệu thử, tách khỏi ảnh gốc nơi cả ba đều đầy máu.

**Quỷ Môn.** Đọc `frame.gate.phase`. `ready` cho hướng tới, `calling` cho thời gian tập hợp, `fight` tách ấn và khóa chung khỏi công của tôi, `rest` cho hồi cổng. Ví dụ “Ấn 2/3 · Khóa 3/4 · Công 2/3”. Khi `open` bật thì đổi chỉ dẫn sang đánh cửa. Chỉ hiển thị thời gian có nguồn `left` hoặc `creditLeft`. Không ghi thưởng cho tới khi có xác nhận.

**Đôi hộ đăng.** Hiện tại giao diện chọn `foes[0]`. Giữ thứ tự tây rồi đông bằng ánh xạ ID theo phiên và ải. Đảo mảng, cho một con gục, giữ nguyên tên và vị trí thanh còn lại. `run.hint` dành cho cả trận. Nếu chưa có ánh xạ đáng tin, đề xuất máy chủ gửi danh sách `{actorId, side, hp, max, down}` cho hai trùm, chỉ thêm trạng thái khiên riêng khi luật thật cung cấp. Trong lúc thiếu dữ liệu, giữ tên có căn cứ, để “—” ở HP chưa rõ và dùng chỉ dẫn chung. Không tách nghĩa câu tiếng Việt hay gán `run.shield` cho từng đối tượng. [Bản mẫu đổi thứ tự](../../artifacts/hub-design/proof/pc-two.jpg) dùng ID thử tách khỏi thứ tự mảng.

**Đòn và mục tiêu.** `Frame.aimed` hiện chỉ gồm ID của wisp đang cảnh báo và nhắm vào mình. Mục tiêu mình đánh cần ID từ sự kiện có nguồn và đích xác định, xóa khi đổi vùng, chết hoặc dữ liệu hết hạn. Nếu thiếu thì bỏ thanh mục tiêu thường. Dùng `Pose.warn` và hình học từ `src/world/telegraph.ts` cho đòn thực sự liên quan. Nếu có nguồn ngoài màn, chiếu hướng lên mép an toàn. Nếu thiếu tọa độ chỉ báo nguy hiểm. Không dựng hạng quái hay thanh đe dọa. Hình son ở bản mẫu là minh họa.

| Lớp | Tín hiệu gắn cùng vị trí | Luật cần đối chiếu |
| --- | --- | --- |
| Kiếm tu | Cặp kiếm, Chém, Phi kiếm | Cơ bản hồi 3,5 giây, cần mục tiêu |
| Võ phu | Quyền, Đấm, Song Kình | Cơ bản hồi 3,5 giây, tầm ngắn |
| Trận sư | Bút, Vẽ phù, Bày Trận | Cơ bản hồi 8 giây, có thể đặt trận trước khi địch tới |

Bản mẫu có nút và đếm hồi theo thời gian mẫu. Trong game dùng `voiceOf` cho lời dẫn, nút và tên đọc màn hình, `Frame.cast` và `dash` theo tick, không đếm lại theo đồng hồ riêng. Nét liền khi sẵn sàng, đứt và số giây khi hồi, mờ kèm lý do khi chưa đủ điều kiện. `ward.left` gắn đúng vị trí và phạm vi Trấn Lộ. Đỡ đúng nhịp có thể mở `turn` cho đòn thứ ba chủ động với sở trường `body`. Né đúng nhịp có thể mở `chase` cho đòn đáp trả theo mục tiêu và sở trường tương ứng. Cửa sổ cơ sở 4 giây. Chỉ hiện khi sở trường và điều kiện cho phép, thu ngay khi dùng, hết hạn hoặc đổi bộ. Không thêm tài nguyên.

Đối chiếu `src/world/{protocol,callings,voice,zone,runs,arts}.ts`, `src/net/world.ts` và `server/world/{game,interest,encounter}.ts`. Kiểm thêm đòn ngoài màn khi nhiều tên đè nhau, rời nhóm thật và qua cửa ải trên hai máy.


## H3 · Bến có thể đọc bằng mắt

![Mốc nhìn từ vòng đồng, hướng tới bia và thuyền, vùng dịch vụ chồng nhau](../../artifacts/hub-design/proof/pc-diagram.jpg)

Vòng trên ảnh chỉ nơi nhìn, sơ đồ nhỏ bên trái dưới thể hiện khoảng cách mặt bằng. Đơn vị mét. Điểm xuất phát `(0,78)` theo `src/world/shore.ts`. Khoảng cách hiển thị làm tròn lên. Giữ nguyên tọa độ, va chạm và quyền máy chủ.

| Mốc trong cảnh | Luật hiện hữu | Quyết định thiết kế |
| --- | --- | --- |
| Chuông phía trái, Lò rèn `(-6,74)` | Cách khoảng 8 m, tương tác khi dưới 12 m | Chuông là mốc, cạnh chân đế có thể thêm giá treo từ vật dụng hiện có. Nhấn mở đúng bộ đang mang |
| Hình nhân phía phải `(7,74)` | Cách khoảng 9 m, tập khi dưới 3 m | Dáng đỡ và vòng tập riêng. Từ vòng đồng chỉ cho xem hoặc chỉ đường, đến gần mới tập. Bản mẫu bỏ qua quãng đi |
| Bia đá phía tây bắc `(-43,13)` | 78 m, tương tác dưới 8 m | Nối hướng qua cầu bằng cùng dấu ghim. Ưu tiên phá cảnh, thắp bia, chọn nhánh hoặc đổi lớp theo tiến độ. Miếu cổ ở `(0,-78)` của Băng Hồ là mốc khác |
| Vong Thuyền phía đông `(25,79)` | 26 m, cắt đèn dưới 4 m khi đủ nhiệm vụ. Qua đò trong 6 m nếu có đèn | Dùng `Member.boat` để đếm. Dòng thiếu ghi ai ở xa, thiếu đèn, gục hoặc đang đánh. Chỉ trưởng nhóm khởi hành khi đủ điều kiện |
| Chợ và lối vào phụ bản | Dưới 14 m từ bến và đã liên kết cho chợ. Dưới 18 m và có `warden` cho lối vào phụ bản | Chỉ khi bật mới gợi bằng sạp và bảng đèn. Gộp với lò qua `near` khi chồng vùng. Phân biệt xem bảng với lệnh thực hiện |
| Kỷ vật và bang | Theo `journey`, tiến độ và quyền của chính người xem | Dùng dấu tích có thật khi bến vắng. Khi đông giữ đồng đội, người đang tương tác và đường ra trước. Không thêm khách, lời mời hay số người giả vào game |

Ở cửa bến, đèn lò, tên người đứng gần và bảng tổ có thể chồng bên trái. Phía phải, hình nhân cạnh dấu đi thuyền và cụm ngón cái. Ưu tiên dịch vụ người chơi đang theo, rút nhãn phụ rồi gộp qua Tương tác. `forPin` chỉ đưa một hành động đã hợp lệ lên trước trong phạm vi 18 m. `localActions` và kiểm tra phía máy chủ vẫn quyết định quyền. Giữ ghim thủ công theo vùng cao hơn gợi ý. Không tự sửa ghim khi nhận lời mời hoặc nhận thưởng. Khi đang đi, giữ “Dừng hành trình” và thao tác chạm hướng đi. Bản mẫu chuyển cảnh tức thời, chưa mô phỏng việc dừng giữa đường.

### Từ lần đầu đến ngày quay lại

| Lần kiểm | Nhân vật mới | Quay lại sau ba ngày |
| --- | --- | --- |
| Phút 1 | Nhận ra vòng đồng, một hướng tới bia và cách đỡ tại hình nhân | Đọc mục tiêu dở, ghim còn hợp lệ và tên người mời. Không ép mở bảng |
| Phút 10 | Nhận gợi ý đúng thứ vừa đủ điều kiện. Đặt mốc và thấy chi phí trong Phổ | Kiểm tra đội, xem ai còn thiếu đèn, ghim điểm hẹn, cân nhắc đổi bùa |
| Phút 60 | Nhật ký cho thấy tiến bộ thật, hành động tiếp theo và điều kiện còn thiếu | Đọc việc đã hoàn thành, xem bộ đã đổi và chọn chuẩn bị lần sau. Nếu bật mở rộng mới đưa hoạt động phù hợp lên trước |

Thời gian là mốc kiểm thử. Không dùng làm điều kiện mở khóa. `WorldJournal` lấy mốc đầu phiên, kết quả máy chủ và thay đổi đã xác nhận. Loại biên nhận trùng khi nối lại. Nếu thiếu mốc cũ chỉ nêu hiện trạng. Tôn trọng Việc kế đã lưu ở lần sau. [Ví dụ khi về bến](../../artifacts/hub-design/proof/pc-results.jpg) chuyển từ “Còn thiếu đèn thuyền” sang “Đã lấy đèn thuyền” và cho chọn đi Băng Hồ. Không tự đổi ghim hay buộc đọc báo cáo.

### Một bảng, sáu ý định, 23 mã trang

Đã đếm lại `Panel`, `pageOf`, `ways`, `trail` trong `src/ui/World.tsx` và `chapters` trong `WorldAdventure.tsx`. Nhóm gốc có **7** mã. `realm,classes` có thể thêm tối đa **4** mã `plan, realm, merits, calling`. `all` có tới **16** mã mở rộng. Số thực thấy phụ thuộc dữ liệu, trạng thái vào ải, tiến độ và vị trí. `deploy/k3s/app.yaml` chỉ cho biết cấu hình trong Git. Không suy ra cấu hình máy chủ đang phục vụ.

Đếm một lần mở, chọn hàng hoặc chuyển tab là một thao tác. Đếm tới chức năng, tách xác nhận cuối và quãng đi. Cột “Lùi” dùng Esc hoặc Quay lại, từ trang gốc thì đóng về cảnh. “Về trận” luôn thoát toàn bộ khi gặp nguy. Trang vào thẳng tại chỗ lùi ra cảnh.

| Mã | Lối vào hiện tại | Lối vào đề xuất | Điều kiện chính | Lùi | Bấm |
| --- | --- | --- | --- | --- | ---: |
| `journal` | Tên, Trình đơn | Chân dung → Nhân vật, giữ Khôi phục | Gốc | Cảnh | 1 |
| `plan` | Nhân vật → Việc kế | Nhân vật → Việc kế | realm, hành trình hoạt động | Nhân vật | 2 |
| `realm` | Nhân vật → Võ cảnh, gần bia | Nhân vật → Võ cảnh hoặc hành động ở bia | realm, chờ phá cảnh nếu thực hiện | Nhân vật | 2 hoặc 1 |
| `calling` | Nhân vật → Lớp, gần bia | Nhân vật → Lớp → Ghim Bia đá | classes, chỉ đổi khi hợp lệ ở bia | Nhân vật | 2, ghim 3 |
| `merits` | Võ cảnh → Dấu ghi công | Nhân vật → Dấu ghi công | realm và merits | Nhân vật | 2 |
| `memories` | Nhân vật → Hồi tưởng | Nhân vật → Hồi tưởng | story và heritage | Nhân vật | 2 |
| `forge` | Phổ → tab Trang bị, lò | Phổ hoặc chuông → Trang bị | Gốc, xét chiến đấu, bộ, sở hữu và giá trước lệnh | Cảnh | 1 |
| `arts` | Phổ → Kỹ, hình nhân | Phổ → Sở trường | arts, có sổ, xét bậc và nơi tập | Phổ | 2 |
| `workshop` | Phổ, lò | Phổ → Cường hóa | gear, bench, canWork và tầm lò cho thao tác tại lò | Phổ | 2 |
| `professions` | Phổ, lò, điểm thu | Phổ → Sổ nghề | gear, jobs, bench và điều kiện điểm thu | Phổ | 2 |
| `map` | Bản đồ, Trình đơn | Dấu đích hoặc Bản đồ → chọn địa điểm | Gốc, đúng vùng và mốc hợp lệ | Cảnh | 1, chọn 2, ghim 3 |
| `story` | Nhân vật, mốc truyện | Bản đồ → Theo đuổi, giữ đường cũ | story và bước truyện | Bản đồ | 2 |
| `hunt` | Nhân vật → Tự săn | Bản đồ → Tự săn | auto và hunt, điều kiện bãi | Bản đồ | 2 |
| `stable` | Nhân vật, nơi chăm thú | Bản đồ → Thú | pets và stable, đúng nơi khi đổi | Bản đồ | 2 |
| `party` | Đồng hành | Đồng hành hoặc tên trong tổ | Gốc, theo hạn chế đấu và ải | Cảnh | 1 |
| `runs` | Đồng hành, gần bến | Đồng hành → Tìm nhóm, xác nhận tại bến | runs, có dữ liệu, không đấu, xét sảnh và warden | Đồng hành | 2 |
| `community` | Đồng hành, Riêng tư trong Trình đơn | Đồng hành → Nhà đèn, giữ Riêng tư và chặn | friends, hành trình hoạt động, không đấu hoặc ở ải | Đồng hành | 2 |
| `teaching` | Đồng hành, hình nhân | Đồng hành → Truyền dạy | teaching, ngoài đấu, ải, thực hành | Đồng hành | 2 |
| `versus` | Đồng hành, bãi tranh đèn | Đồng hành → Tranh đèn | pvp, record, ngoài ải, kiểm tra khu vực | Đồng hành | 2 |
| `near` | Nút tương tác khi nhiều việc | Nút tại chỗ → chọn dịch vụ, có đường dự phòng từ Trình đơn | Gốc, chỉ liệt kê việc hợp lệ tại vị trí | Cảnh | 1 hoặc 2 |
| `market` | Đồng hành và chợ tại bến | Chợ bến tại chỗ, giữ Đồng hành → Chợ bến | market, wallet, ngoài đấu và ải. Giao dịch phải liên kết và đúng vùng | Đồng hành hoặc Tương tác | 1–2 |
| `help` | Trình đơn | Trình đơn, giữ hướng dẫn và Về sân hồ | Gốc | Cảnh | 1 |
| `settings` | Trình đơn → Cài đặt | Trình đơn → Cài đặt | Gốc | Trình đơn | 2 |

**15 đường dùng thường xuyên** trong thiết kế, đếm từ cảnh khi đủ điều kiện. Một thao tác để xem Nhân vật, mở Bản đồ, so đồ đang đeo, xem đúng đồng đội, mở lời mời, xem Tương tác hoặc mở Trình đơn. Hai thao tác để xem Việc kế, Võ cảnh, Lớp, Dấu ghi công, Khôi phục, Cài đặt, ghim đích gợi ý hoặc gửi tín hiệu. Chọn đích khác thêm bước chọn hàng. Đồng ý vào tổ thêm một xác nhận. Thử đổi bùa thêm bước đọc câu hỏi rồi xác nhận. Đếm theo đường thiết kế, chưa phải thống kê người chơi.

Cấu hình tắt giữ bảy đường cơ sở, cách gọi nhân vật cũ, không chừa ô trống. Với trang đang mở vừa bị tắt, báo “Đang tạm nghỉ, tiến độ được giữ” và lùi an toàn. Nếu đã bật mà chưa đủ điều kiện, đưa lý do và mốc hợp lệ như “Đến Bia đá để đổi lớp”. `all` chỉ để thử mật độ. Giữ các vấn đề quyền bang, đối soát kho và sáu ca khác trong [rà soát cờ](flag-review.md) tách khỏi quyết định giao diện.


## H4 · Dùng lâu dài và nghiệm thu

**Ngôn ngữ hình ảnh.** Đặt cạnh [Issen](../images/issen.jpg), [Rồng](../images/dragon.jpg), [Phổ](../images/book.jpg) và [Bến Đèn cùng commit](../../artifacts/hub-design/images/before-dock-sword-pc.jpg). Giữ camera cao, chất đá, sen, mặt nước, đèn, trang phục và ánh sáng theo mùa. Chân dung kết xuất từ model gốc, biểu tượng và đường vũ khí lấy từ tài sản dự án. Font Hon Kiem Display dành cho tiêu đề, Hon Kiem Text cho chữ và số. Dùng nét vát cho hành động chính, vòng đồng tâm cho HP, hình thoi rỗng và đặc cho tiến độ. Khi triển khai, dùng đúng dấu chim Lạc sẵn có ở điểm dẫn đường nếu có chỗ. Không biến hoa văn thành khung nổi.

Chữ ngà `#ede9e1`, mực cục bộ `#08090b`, lam `#a4f0fa` cho bản thân và hồn, ngọc `#a5ead3` cho tổ, son `#ff9d85` hoặc cảnh báo vàng `#ffdf7d`. Giữ vàng thức tỉnh theo cấp của game. Bổ sung số, dấu, nét đứt và hoa văn để đọc khi tắt tiếng hoặc khó phân biệt màu. Tái dùng `Button`, `Choice`, `Meter`, `Mark`, `SwordGauge`, `FanRail` khi làm thật. Bản mẫu chỉ vẽ lại cách dùng. Không đổi CSS chung hoặc màn sân hồ.

### Bằng chứng và giới hạn

- **Bố cục.** [Kết quả Chromium](../../artifacts/hub-design/proof/checks.json) quét 9 kích thước × 11 tình huống × 4 mức chữ = 396 tổ hợp. Gồm 1440×900, 1280×720, 1100×680, 932×430, 844×390, 568×320 và 430×932, 390×844, 320×568. Không phát hiện giao nhau giữa các cụm được đo, vùng nút trong cảnh cảm ứng dưới 44×44 hoặc cuộn ngang trong bảng được kiểm. Đo theo CSS pixel ở kích thước gốc. Bản thu nhỏ để xem trên desktop có thể nhỏ hơn. Chưa bao quát mọi nhãn nổi, tên dài hoặc lớp trợ năng.
- **Chữ.** Bảng hỗ trợ 100%, 120%, 150%, 200% với cuộn dọc và chân bảng cố định. HUD giữ mật độ riêng, một số nhãn cảm ứng và nút kỹ năng giới hạn ở 14 px. Chưa thể coi là phóng 200% toàn giao diện. Ở màn hẹp nên thử thêm chế độ chỉ giữ chỉ số nguy cấp và đưa chi tiết vào bảng.
- **Tương phản.** [90 vùng chữ mẫu](../../artifacts/hub-design/proof/contrast.json) trên cảnh bến, tuyết, thuyền và đòn ở cổng cho tỷ lệ thấp nhất 5,49∶1 ở 76 vùng dưới 24 px và 6,03∶1 ở 14 vùng từ 24 px. [Phép đo](../../artifacts/hub-design/tools/contrast.mjs) ẩn nét chữ và bóng trong bản mẫu, lấy nền sáng nhất trong phần trong hộp so với màu chữ CSS. Chưa kiểm toàn bộ hiệu ứng động hoặc màn hình thiết bị thật.
- **Phản hồi.** Phát đòn thử trên mỗi mã trong 23 trang, hai lượt. Lượt trễ chèn `setTimeout(100)` trước khi chuyển trạng thái, không làm chậm WebSocket thật. Từ lúc cập nhật trạng thái mô phỏng đến sau hai `requestAnimationFrame`, giá trị lớn nhất lần lượt **31,8 ms** và **32,7 ms**. Kiểm tra HP, chữ báo đòn và một lần đóng toàn bộ. Chưa chứng minh mục tiêu 200 ms trên game thật. Cần đo từ nhận frame tới lúc thực sự hiển thị khi máy đang vẽ cảnh đông.
- **Điều khiển.** Đi hết hành trình qua Chromium ở 1440 Kiếm tu, 844 Võ phu, 568 Trận sư và WebKit ở 844 Kiếm tu. Chromium thử trực tiếp cả chuột và chạm, mở đóng Phổ 20 lần mỗi kiểu chuột, phím và chạm. Đổi viewport khi kéo cần bằng con trỏ và khi mở bảng. Đã thử hủy xác nhận khi gặp nguy, đối soát giả lập khi mất mạng, tắt cờ, đồng đội khác vùng, rời tổ, đảo hai trùm. Chưa dùng tay cầm vật lý, điện thoại thật hoặc Safari thật.

### Cửa kiểm cho từng đợt nếu triển khai sau

| Đợt | Kiểm trên game thật trước khi nhận |
| --- | --- |
| H0 | Chụp lại theo cùng camera, chế độ, máy và dữ liệu. Đếm hộp bao, thử A/B đường đi và 15 lối vào. So với ảnh đã lưu |
| H1 | Phát đòn trên mọi bảng, kể cả câu hỏi lồng nhau. Đo 0/100 ms trễ mạng thực, mất kết nối giữa lệnh, thoát bằng một thao tác, xác minh không có lệnh thừa. Thử mất focus, nhập dở, bị gục và hồi sinh |
| H2 | Tổ thật ở nhiều vùng và ải. Đảo ID, dữ liệu đến trễ, người rời, mục tiêu ngoài màn, PvP và nhiều cảnh báo cùng lúc. Thử ba lớp và tên dài ở ảnh xám |
| H3 | Xác minh lò, hình nhân, bia, chợ và thuyền sát hai phía ngưỡng khoảng cách. Thử trưởng nhóm, thành viên, đổi vùng, ghim tay, dừng đi, rời rồi vào ngày sau. So lịch sử với biên nhận |
| H4 | Kiểm cờ tắt, `realm,classes` và `all`. Kiểm vùng khuyết trái phải, từ chối khóa xoay, bàn phím ảo, tay cầm, gán lại phím, giữ cần khi xoay, 20 chu kỳ mỗi thiết bị. Đối chiếu sân hồ, FPS, thời gian khung hình và số lệnh vẽ High/Low ở bến đông |

Giữ CSS trong `.world`. Kiểm lại `SOLID` tại `src/ui/panels.ts`, vùng tránh nhãn riêng của `src/render/worldView.ts`, `scripts/verify/world-inspect.mjs` và vùng bảo vệ trong `world-compare.mjs`. Không đọc bố cục mỗi khung. Khi có thay đổi chạy thật, thực hiện các bước typecheck, kiểm thử World, build và bài trình duyệt trong [mục 8 của master prompt](hub-master-prompt.md). Không thay kết quả game bằng kết quả HTML.

### Kịch bản chơi thử 5 phút

| Phút | Việc cần làm | Ghi nhận |
| --- | --- | --- |
| 0–1 | Từ vòng đồng, nói việc còn dở. Chỉ hướng lò, hình nhân, bia hoặc thuyền trước khi mở bản đồ | Phân bổ từng mốc ở lượt riêng, tối đa 20 giây/mốc. Ghi riêng thời gian đi |
| 1–2 | Ghim thuyền, nhận lời mời. Cho xem đội bị thương trong 1 giây rồi giấu ảnh, lặp với ảnh xám và người khác vùng | Ghi tên được gọi, không tính người có dữ liệu cũ. Xem đúng dòng và gửi “Đến đây” |
| 2–3 | Mở Phổ, nói điều được và mất. Thử xác nhận, gây đòn bằng ⚠, đợi HP tụt, bấm Về trận và tự lướt | Đếm lần thoát và lệnh phát sinh. Kiểm bộ cũ còn nguyên |
| 3–4 | Về bến, xem Nhật ký rồi đổi màn 844, lớp và tình trạng kết nối. Thử cỡ chữ 200% | Ghim, điểm cuộn, trạng thái chờ và nội dung còn đọc được |
| 4–5 | Mở Quỷ Môn, đọc công riêng, đổi sang Đôi hộ đăng và đảo dữ liệu. Kéo so sánh ở cảnh bị đánh | Người chơi chỉ ra đối tượng còn sống, nơi xem HP và cách thoát |

### Đã đo / chưa đo / còn vướng

| Hạng mục | Đã đo | Chưa đo | Còn vướng |
| --- | --- | --- | --- |
| Game ở 12bd892 | Ảnh, HP, độ mờ và hộp HUD qua Chromium | Thay đổi khi tích hợp, hồi quy sân hồ, tải GPU, mạng nhiều máy | Chỉ làm thiết kế |
| Bản mẫu | Bố cục và tương tác tự động, tương phản mẫu, thời gian phản hồi giả lập | Hiệu năng Three.js, va chạm, nhận và gửi thật | Cảnh tĩnh, trang mở rộng ở mức điều hướng, chữ HUD có giới hạn |
| Thiết bị | Viewport, chạm giả lập, Chromium và WebKit | Safari, Android/iOS, tay cầm, vùng khuyết, IME, từ chối khóa xoay | Cần thiết bị thật |
| Nhận biết trong 1 giây | | Tên người ít HP nhất, ảnh xám và tên dài | Chưa có người chơi thử |
| Tìm dịch vụ trong 20 giây | | Thời gian chỉ hướng từng mốc, tỷ lệ đúng A/B | Chưa có người chơi thử |
