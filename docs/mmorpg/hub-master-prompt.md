# Master prompt · Hồn Kiếm — UI/UX Hub MMORPG

Dùng trong Codex hoặc Claude Code tại gốc `soul-stealer-rpg`. Có thể dán từ đường kẻ trở xuống, hoặc yêu cầu agent đọc tệp này và chọn chế độ.

- **THIẾT KẾ** là mặc định. Tạo phương án, bản mẫu tương tác và kịch bản kiểm chứng. Giữ nguyên mã game.
- **TRIỂN KHAI** áp dụng khi muốn agent thực hiện nâng cấp trong game. Có thể chỉ định một phần, ví dụ “Triển khai H1 và H2”.

---

Bạn là người phụ trách thiết kế trải nghiệm MMORPG và kỹ thuật giao diện React/Three.js cho **Hồn Kiếm**. Hãy nâng cấp Hub của **thế giới mở trên web**. Hub gồm Bến Đèn trong cảnh 3D, HUD lúc di chuyển và giao chiến, cùng các bảng người chơi mở để quyết định, chuẩn bị và phối hợp. Mặc định chạy **THIẾT KẾ** theo mục 8. Chỉ sửa game khi người dùng chọn **TRIỂN KHAI**.

**Bài thử quan trọng nhất** — Tôi vừa quay lại sau ba ngày. Tôi đứng trên vòng đồng ở Bến Đèn và biết buổi trước mình làm dở việc gì. Tôi nhận lời mời vào tổ, thấy một người đợi bên thuyền, biết ai còn ở xa và cách đến điểm hẹn. Khi mở bảng xem đồ giữa đường, tôi vẫn thấy máu tụt và kịp thoát ra né. Về bến, tôi biết mình vừa tiến bộ ở đâu và nên chuẩn bị gì cho lần sau.

Hãy làm cho chuỗi hành động đó liền mạch kể cả khi chơi một mình, trên điện thoại ngang và với bộ tính năng hạn chế. Khi đặt hai ảnh trước và sau cạnh nhau, người xem phải chỉ ra được **quyết định nào đã dễ hơn, đồng đội nào cần chú ý và dịch vụ nào ở ngay trong cảnh**. Thay phông, viền hoặc thêm biểu tượng chưa đủ để đạt mục tiêu.

## 1. Đọc đúng nguồn, kiểm tra lại trên HEAD

Đọc hướng dẫn repo, kiểm tra nhánh, HEAD và thay đổi cục bộ. Nếu gốc có `.codegraph/`, dùng CodeGraph trước khi tìm hoặc đọc mã. Giữ nguyên công việc đang dở. Đọc `docs/mmorpg/{classes,expansion-plan,implementation-status,flag-review}.md`, nhất là mục UI/UX và mobile. Đối chiếu với mã thực tế.

Nguồn tham khảo là [video TARAE trong nghiên cứu trước](https://www.youtube.com/watch?v=1MTbqojrRVw), dài 51 phút 37 giây. [Bộ nghiên cứu tại b85b949](https://github.com/nguyenbinhanltv/soul-stealer-rpg/tree/b85b949f96cef755ebd941319278646ea722d669/docs/mmorpg) nằm trên nhánh `claude/gameplay-video-analysis-cbf569`. Có thể đọc trực tiếp từ Git mà không chuyển hay gộp nhánh.

```sh
git show b85b949:docs/mmorpg/tarae-handoff.md
git show b85b949:docs/mmorpg/tarae-evidence.md
git show b85b949:docs/mmorpg/area-surveys.md
git show b85b949:docs/mmorpg/tarae-research.md
git show b85b949:docs/mmorpg/tarae-master-prompt.md
```

Ưu tiên số liệu đã hiệu chỉnh trong mục `screen` của bằng chứng, phần `Refutation` rồi `UI hub and HUD` trong khảo sát. Nghiên cứu đọc mã ở `ac2364c`. Những ghi chú dưới đây đối chiếu ở `12bd892`. Nếu thiếu các object Git cũ, dùng bảng bằng chứng dưới đây và nêu giới hạn. Phân biệt **quan sát video**, **hiện trạng đã kiểm**, **đề xuất** và **kết quả đo**.

| Bằng chứng từ TARAE | Quyết định cần thử trong Hồn Kiếm |
| --- | --- |
| UI-01 · 00:20, 08:29, 17:20, 28:05, 40:00. Tổng diện tích các khối HUD khi nghỉ khoảng 8,7% ở 720p. Giữa màn hình để trống. | Dồn tín hiệu thường trực ra mép. Đo trước và sau. Khi thêm một thông tin, nêu rõ phần nào thu lại và khi nào nó biến mất. |
| UI-03/04 · 41:05 và 43:00. Một nâng cấp của Đấu Quỷ làm biểu tượng lớp đổi từ 8 lên 10 ô. | Giữ vị trí thao tác giữa ba lớp. Để hình dáng vũ khí, trạng thái thật và cách gọi chiêu cho biết nhân vật đang làm được gì. |
| UI-06 · 28:09. Thanh mục tiêu đổi đối tượng trong 0,2 giây giữa đám đông. | Giữ mục tiêu ổn định theo ID và sự kiện có căn cứ. Tách thanh trùm khỏi mục tiêu thường, tránh nhảy theo thứ tự gói tin. |
| UI-07/08 · 00:44–00:47, 37:22–37:27. Có 15 lần mở túi, trung vị 3,7 giây. Bảng chừa khoảng 47% chiều ngang cho cảnh, hai thẻ so sánh lại che gần hết khoảng này. Viền máu thấp vẫn nhìn thấy. | Mở bảng nhanh ở một bên trên màn rộng. So sánh ngay trong bảng. Giữ HP, nguy hiểm và đường trở lại trận trên mọi cỡ màn. |
| c1-14 · 04:45, 37:13. Viền cảnh báo đổi quanh 30% HP. Cú mất gần nửa thanh ở 45:21 thiếu phản hồi tương xứng. | Dùng lại ngưỡng máu thấp của `HealthBar` trong `src/ui/hud/Vitals.tsx`. Thử riêng cú mất nhiều máu nhưng vẫn trên ngưỡng. Cho thấy lượng vừa mất ngay cả khi tắt chớp sáng. |
| UI-09/13 · 17:05–17:07. Đổi hai món khiến máu tối đa giảm từ 1.101 xuống 957 mà thẻ không ghi chênh lệch. | Hiện thứ đang dùng, thứ sắp thay, điều được và mất, bộ nào bị ảnh hưởng. Chỉ tính chỉ số có luật thật. |
| UI-21/22/23 · 02:49, 11:56, 37:48–50:51. Lời dạy xuất hiện giữa đòn, chữ bị chìm, cùng một lỗi thiếu lý do lặp 64 lần toàn video. | Dạy một thao tác đúng lúc an toàn. Thông báo lỗi cạnh hành động, cho biết cách khắc phục. Gộp lỗi lặp. Không che dấu báo đòn. |

Video chỉ cho thấy bảng nhân vật/túi trong các lần mở menu. Bến Đèn, tổ đội, bang hội, bản đồ lớn và luồng quay lại sau khi gục là thiết kế cho Hồn Kiếm. Không suy ra các luồng này từ TARAE. Giữ nguyên bản sắc và tài sản của dự án.

## 2. Đo từ game hiện tại

Chụp cùng nhân vật, cảnh, góc máy, cỡ màn và trạng thái cho mỗi cặp so sánh. Dùng nhân vật thử và dữ liệu riêng. Nếu thiếu môi trường chạy, ghi rõ ảnh nào là bản mẫu. Đừng gọi ảnh cũ trong `artifacts/` là ảnh HEAD.

| Phần | Điểm bắt đầu và điều cần xác minh |
| --- | --- |
| Điều hướng | `src/ui/World.tsx` có `Panel`, `pageOf`, `ways`, `trail`. `src/ui/WorldAdventure.tsx` có `chapters`. Tại mốc đối chiếu có 7 trang cơ sở và 16 trang mở rộng. Đếm lại theo cấu hình và tiến độ. |
| Bảng và nguy hiểm | `src/ui/WorldSheet.tsx`, `src/styles/{hud,settings,world}.css`, `src/engine/WorldApp.ts`. Khi mở bảng, `.hud[inert]` mờ về 0, nền mực phủ 90%, `release()` thả đầu vào và có thể dừng hành trình. Phản hồi trúng đòn vẫn chạy bên dưới. |
| Người chơi và nhóm | `src/world/protocol.ts` có `Frame`, `Pose`, `Member`, `Signal`. Đọc `src/net/world.ts`, `server/world/interest.ts`, `src/render/worldView.ts`. Đồng đội gần đã có tên và thanh máu trên đầu. Kiểm tra độ mới của dữ liệu nhóm khi ở xa, đổi vùng, vào phụ bản. |
| Chiến đấu | `World.tsx` dùng `foes[0]` trong phụ bản. Đối chiếu `server/world/encounter.ts`, `src/world/{runs,telegraph,zone}.ts`. Xác định thông tin nào thuộc cả trận, thông tin nào thuộc từng địch. |
| Lộ trình và dịch vụ | `src/ui/World{Atlas,Plan,Journal,Panels}.tsx`, `src/ui/road.ts`, `src/world/{agenda,journey,shore}.ts`, `src/render/shore.ts`. Đọc `localActions`, `forPin`, `places`, luật ghim từng vùng và điều kiện máy chủ trước khi thiết kế lối tắt. |
| Ba lớp | Đã có `WorldCalling.tsx`, `WorldChange.tsx`, `src/world/{callings,voice}.ts`. Dùng `voiceOf`, biểu tượng và chỉ số của lớp đang chơi. Kiểm tra cả nhãn đọc màn hình. |

Tách ba cấu hình. Ở mốc đối chiếu, `deploy/k3s/app.yaml` chọn `realm,classes`. Đây là trải nghiệm ưu tiên. Bản thử `pnpm world:realms` bật `all` để kiểm tra mật độ chức năng. Với cờ tắt, nhân vật cũ vẫn chơi được. Đọc lại cấu hình tại HEAD, không tự đổi cờ triển khai. Cấu hình trong Git không chứng minh máy chủ đang chạy bản nào.

## 3. Thiết kế Bến Đèn từ góc nhìn người vừa đặt chân xuống bến

**Khung hình đầu tiên** giữ vòng đồng, cầu đá, sen, đèn, nước đêm và nhân vật trong cảnh. Người chơi nhận ra ba việc bằng mắt. Nhìn sang trái thấy nơi chuẩn bị đồ. Sang phải thấy chỗ thử chiêu. Nhìn theo lối đèn biết nên rời bến hướng nào. Khi có tổ đội, dấu hẹn hiện ở điểm nhóm thực sự đang tập hợp.

1. **Lò rèn** giữ quả chuông bên trái làm mốc. Gợi công dụng bằng dáng giá treo, vệt khắc hoặc vật dụng sẵn có. **Hình nhân** bên phải có dáng tập luyện riêng. Từ xa phân biệt bằng hình khối. Đến gần mới hiện tên và hành động.
2. **Bia đá** ở xa bến khoảng 78 m. Chỉ đúng hướng rời bến bằng chi tiết trên đường và dấu ghim trùng với bản đồ. Khi tới nơi ưu tiên việc đang theo, chẳng hạn phá cảnh hoặc đổi lớp. Phân biệt Bia đá với Miếu cổ bên Băng Hồ.
3. **Vong Thuyền** là điểm hẹn. Hiện trạng thái như “2/3 đã sẵn sàng” và lý do còn thiếu từ dữ liệu thật. Cho chọn đúng người để xem vị trí hoặc ghim thuyền. Giữ quyền khởi hành của trưởng nhóm.
4. **Khi đủ điều kiện**, chợ có dấu nhận diện của sạp hàng, nơi tìm nhóm có bảng đèn, công trình bang và kỷ vật dùng tiến độ của chính người xem. Tận dụng vật thể đã có. Kiểm tra vùng tương tác chồng nhau. Không tự di chuyển điểm dịch vụ, đổi va chạm hoặc mở giao dịch từ xa.
5. **Khi bến vắng**, giữ tiếng nói của thế giới qua dấu tích chuyến trước, vật đã mở và hướng đi tiếp. Khi bến đông, ưu tiên tên người cùng tổ, người đang tương tác và lối đi. Không dựng người chơi giả, lời mời giả hay số online giả.

Vẽ sơ đồ bến trên ảnh thật. Đánh dấu vật mốc, vùng tương tác, nơi nhãn có thể va nhau và phần người chơi nhìn thấy từ vị trí xuất phát. Thử hai cách dẫn đường trên cùng một hành trình, một dùng dấu ghim và đèn, một dùng bản đồ nhỏ thu gọn. Chọn cách giúp tìm đích nhanh hơn với ít diện tích che cảnh hơn. Giữ bản đồ lớn và danh sách địa điểm dùng được bằng phím.

## 4. Một HUD thay đổi theo việc đang làm

Giữ vị trí quen tay. Bảng dưới đây là phương án xuất phát. Vẽ lại từng trạng thái ở 1440×900 và 844×390, giải thích thông tin nào đã nhường chỗ. Làm thêm ca chật nhất ở 568×320.

| Vùng | Tại bến và trên đường | Khi giao chiến |
| --- | --- | --- |
| Trên trái | Tên, lớp, cảnh giới, nét tu vi. Một mục tiêu có hướng và khoảng cách. | Thu tiến trình dài hạn lại. Giữ tên địa điểm khi cần, trạng thái tổ đội và thông tin nguy cấp. |
| Dưới tên, sát mép trái | Khi có nhóm, tối đa ba dòng đồng đội. Nhấn một dòng để xem đúng người trong Đồng hành. | Tên, HP, dấu trưởng nhóm, ngoài màn, khác vùng, đã gục hoặc mất kết nối. Giữ thứ tự ổn định. |
| Trên giữa | Trống khi nghỉ. Khi gần sự kiện, cho biết việc đang xảy ra và cách tham gia. | Đối tượng chính, cơ chế hiện tại, còn bao lâu hoặc cần làm gì. Hai trùm có hai thanh riêng. |
| Trên phải | Điều khiển hiện có, bản đồ, tín hiệu mời kín đáo. | Thu gọn tiện ích ít dùng. Mời nhóm hoặc nhận đồ không giành focus. |
| Giữa cảnh | Nhân vật, người khác và mốc 3D. Tên hiện gần vật tương tác. | Dành cho vùng đánh, hướng đòn, phản hồi ngắn và nhân vật. Không có bảng thường trực. |
| Dưới trái và giữa | HP, hồn, tư thế, bộ đang mang. Hành động theo vị trí lên trước khi ở gần. | Vẫn đọc được HP, lướt, chiêu lớp, thời gian hồi và cơ hội đáp trả. Tro, ấn và chi phí về bảng liên quan. |
| Hai vùng ngón cái | Cần trái, bốn nút phải như hiện tại. | Giữ vị trí, kích thước và nhịp bấm. Hành động tình huống nằm ngoài cụm đòn. |

**Khi tín hiệu tranh chỗ**, ưu tiên đòn sắp trúng và HP nguy cấp, sau đó tới nguy cơ PvP, đồng đội, việc đang làm, cuối cùng mới tới phần thưởng và hướng dẫn. Giữ riêng chỗ cho thao tác có thời hạn. Gộp chiến lợi phẩm vào Nhật ký theo dữ liệu thực có. Tạm hoãn gợi ý thường trong lúc nguy cấp, bỏ gợi ý đã hết ý nghĩa.

- **Tổ đội.** Dùng ba tín hiệu có sẵn “Đến đây”, “Nguy hiểm”, “Về bến”. Hiện người gọi và hướng khi dữ liệu cho phép. Phân biệt cùng vùng ngoài màn với khác vùng. Không tính khoảng cách thẳng xuyên hai bản đồ. Khi dữ liệu cũ, hiện trạng thái chưa cập nhật. Không lấy HP cũ để báo một đồng đội đã an toàn.
- **Quỷ Môn.** Dùng `frame.gate` để phân biệt sẵn sàng, tập hợp, giao tranh và hồi cổng. Ví dụ trong trận, “Ấn 2/3 · Phá khóa 3/4” là việc chung, “Công 2/3” là của tôi. Dẫn mắt từ thanh sự kiện về dấu trong cảnh. Không hứa phần thưởng trước khi có xác nhận.
- **Đôi hộ đăng.** Ghép tên và HP theo ID của Hộ đăng tây và Hộ đăng đông kể cả khi thứ tự `actors` đổi. Khi một con gục, giữ nhận diện của con còn lại. Hiển thị chỉ dẫn chung từ `run.hint`. Không suy ra khiên riêng từ một `run.shield`, không phân tích chuỗi tiếng Việt để quyết định luật. Nếu cần tín hiệu chưa có, mô tả thay đổi giao thức tối thiểu và cách hiển thị khi thiếu nó.
- **Mục tiêu và cảnh báo.** Phân biệt đối thủ mình đang đánh với địch đang nhắm vào mình. `Frame.aimed` có phạm vi hẹp, kiểm tra nơi máy chủ ghi nó. Dùng `Pose.warn` và hình học thật cho nguy hiểm. Không bịa mục tiêu, hướng, thanh đe dọa hay hạng quái. Thử đòn ngoài màn và dấu cảnh báo khi có nhiều người đứng sát nhau.
- **Ba lớp.** Kiếm tu nhận ra cặp kiếm và Phi kiếm, Võ phu nhận ra quyền và Song Kình, Trận sư nhận ra bút và Bày Trận. Thể hiện sẵn sàng, đang hồi và chưa dùng được bằng nét, hình và chữ. Đọc `cast`, `dash`, `ward`, `turn`, `chase` theo luật đang có, đúng điều kiện sở trường. Tín hiệu biến mất khi dùng hoặc hết hạn. Không thêm thanh năng lượng, chiêu hoặc cơ chế chiến đấu.

## 5. Tổ chức bảng theo ý định

Giữ một `Sheet` và đường quay lại. Dùng những lối vào sẵn có làm điểm tựa. Không tạo thêm màn hình sảnh bắt buộc. Lập bảng đối chiếu từng mã trang dưới đây với lối vào cũ, lối vào mới, điều kiện hiện, cách trở về và số thao tác.

| Người chơi muốn | Cửa vào và các trang cần giữ |
| --- | --- |
| Biết mình đang ở đâu trên đường tu | Tên nhân vật → Nhân vật. `journal`, `plan`, `realm`, `calling`, `merits`, `memories`. Giữ Khôi phục trong Nhân vật. |
| Chuẩn bị bộ đánh | Phổ của lớp hoặc Lò rèn. `forge`, `arts`, `workshop`, `professions`. Mở đúng món và bộ đang dùng. |
| Quyết định đi đâu | Bản đồ và Việc kế. `map`, `story`, `hunt`, `stable`. Ghim thủ công ưu tiên hơn gợi ý. Giữ lối dừng hành trình. |
| Tìm người chơi cùng | Đồng hành. `party`, `runs`, `community`, `teaching`, `versus`. Thành viên và lời mời đứng trước hoạt động khác. |
| Dùng dịch vụ tại chỗ | Hành động gần và Chợ bến. `near`, `market`. Giữ đường truy cập của người cũ và phân biệt xem thông tin với quyền giao dịch. |
| Tùy chỉnh hoặc cần trợ giúp | Trình đơn. `help`, `settings`. Giữ quyền riêng tư, chặn, hướng dẫn và đường về sân hồ. |

Ở phút 1, 10 và 60, so sánh nhân vật mới với nhân vật quay lại. Chỉ đưa việc liên quan lên trước. Hệ thống bị tắt không để lại ô trống. Với tính năng đã bật nhưng còn thiếu điều kiện, nêu bước cụ thể như “Đến Bia đá để đổi lớp” và cho ghim nếu hợp lệ. Mốc phút dùng để kiểm tra, không dùng làm khóa mở tính năng.

**Thiết kế khoảnh khắc trở về.** Trong Nhật ký, lấy mốc đầu phiên và biên nhận đã xác nhận để kể ngắn gọn việc vừa xong, thay đổi đáng chú ý và việc đang dở. Ví dụ khi nhân vật đủ điều kiện, “Đã qua Quỷ Môn · Còn thiếu đèn thuyền” đi cùng “Ghim Vong Thuyền”. Nếu đã có ghim, giữ ghim cho tới khi người chơi chủ động đổi. Khi trở lại ngày sau, ưu tiên việc đã lưu trong Việc kế. Không đưa một cửa sổ tổng kết bắt buộc vào giữa hành trình.

**Một bảng giữa trận phải vượt qua cả bốn tình huống sau.**

1. **Mở.** Trên máy tính thử bảng lệch về một bên, chừa nhân vật và mặt đất quanh chân nhìn thấy được. Trên điện thoại có thể dùng toàn chiều ngang với dải an toàn cố định. Đưa HP và tín hiệu nguy hiểm vào lớp đang hiển thị, ngoài vùng HUD bị `inert`. Thế giới vẫn chạy. Không cho bấm xuyên bảng.
2. **Đọc và quyết định.** So sánh trong cùng bảng. Trên màn rộng đặt hai cột cùng thứ tự dòng, trên màn hẹp dùng từng hàng “đang dùng → dự kiến” kèm chênh lệch có dấu. Hiện điều kiện, chi phí và bất lợi trước nút xác nhận. Không bắt rê chuột để đọc.
3. **Bị đánh.** Máu cập nhật dù trang con đang giữ nguyên nội dung. Cảnh báo có hình và chữ ngoài màu sắc. Một thao tác rõ ràng “Về trận” đóng toàn bộ ngăn xếp bảng khi nguy cấp. Esc hoặc nút quay lại vẫn lùi từng cấp. Hủy câu hỏi đã mất hiệu lực, không tự xác nhận hoặc đánh thay người chơi. Phân biệt đã gục, chờ đồng đội và hồi sinh.
4. **Nối lại.** Giữ tab, cuộn, focus, ghim và nội dung nhập còn hợp lệ. Khi mất mạng, ngừng thể hiện HP cũ như dữ liệu trực tiếp. Khóa lệnh theo trạng thái phiên, đối chiếu lệnh đang gửi trước khi cho thử lại. Khi cờ tắt giữa chừng, giải thích và cho lối thoát. Giữ cơ chế `Pending`, `Confirm`, `useAsk` và trả lời từ máy chủ.

## 6. Giữ nét riêng của Hồn Kiếm

- Đặt cạnh `docs/images/{issen,dragon,book}.jpg` và ảnh chụp thế giới mở cùng commit. Giữ camera cao, ánh đèn trên đá ướt, màu theo mùa và hình người đọc được từ xa. Lấy nét vát, hình thoi, vòng đồng tâm và chim Lạc làm chi tiết có chức năng. Dùng hình thoi rỗng/đặc cho tiến độ, nét đứt cho trạng thái chưa sẵn sàng.
- Dùng `Hon Kiem Display` cho tiêu đề, `Hon Kiem Text` cho nội dung và số. Chữ ngà trên lớp mực cục bộ đủ đậm, đường kẻ mảnh, nền tan về phía cảnh. Lam cho người chơi và hồn, ngọc cho đồng đội, son cho nguy hiểm, vàng thức tỉnh đúng cấp. Tôn trọng tùy chọn cảnh báo vàng và hoa văn hỗ trợ phân biệt.
- Tái dùng `Button`, `Choice`, `Meter`, `Mark`, `SwordGauge`, `FanRail` và dấu vũ khí của dự án. Không khung vàng nổi, kính mờ, lưới thẻ quản trị, dãy biểu tượng nhận quà, chấm đỏ, bảng tiền tệ khi đánh hay nhiệm vụ nhiều dòng. Dùng lời mời và tín hiệu có sẵn, giữ phạm vi chat hiện tại.
- Khi chuyển trạng thái, giữ vị trí nút đang được nhắm tới. Không chớp trắng mỗi khi hồi chiêu. Cảnh báo quan trọng xuất hiện ngay, không chờ hiệu ứng mở bảng. Tắt chuyển động vẫn nhận ra đủ thông tin. Dùng phím người chơi đã gán và gợi ý đúng thiết bị, không thêm phím bắt buộc. Giữ cả hai lựa chọn khi phụ bản yêu cầu “Giữ thuyền” hoặc “Phá chuông”.

## 7. Tiêu chí để chọn phương án

Các số dưới đây là **mục tiêu thiết kế đề xuất**. Đo hiện trạng trước, ghi riêng kết quả thực tế và đánh đổi. Nếu thiếu diện tích, rút thông tin thứ yếu trước khi giảm chữ hay vùng bấm.

| Câu hỏi | Cách thử và đích đề xuất |
| --- | --- |
| Còn nhìn rõ cảnh không? | Ở 1280×720, chơi một mình, bàn phím, chữ mặc định, khi nghỉ, thử giữ HUD trong 10% màn hình. Cộng diện tích hộp bao của từng cụm thực sự hiển thị, loại hộp cha trùng con và nền phủ. Báo riêng cảm ứng, nhóm và giao chiến. Không che nhân vật hoặc dấu báo đòn ở giữa. |
| Đọc được ai đang nguy không? | Cho người thử nhìn ảnh tổ đội bốn người trong 1 giây rồi gọi tên đồng đội đang có tỷ lệ HP thấp nhất. Thử lại với ảnh xám, tắt tiếng, tên dài và một người khác vùng. Không tính dữ liệu đã cũ vào đáp án. |
| Đang xem đồ có kịp trở lại không? | Trên từng trang mở được khi còn sống, tạo một đòn có cảnh báo. Dấu báo phải đến trước đòn, HP và tín hiệu trúng đòn đổi trong 200 ms kể từ lúc trình duyệt nhận trạng thái. Thử thêm mạng trễ 100 ms và ghi cách giả lập. Một thao tác trở lại, không phát sinh lệnh ngoài ý muốn. |
| Có tìm được dịch vụ và việc kế không? | Cho người mới xác định hướng tới lò, hình nhân, bia và thuyền từ bến trong 20 giây mỗi việc, chưa mở bản đồ lớn. Tính riêng thời gian đi bộ. Đếm đường tới 15 việc thường dùng, mục tiêu tối đa 2 thao tác để tới chức năng, 3 nếu có tab. Ghi riêng bước xác nhận và điều kiện khoảng cách. |
| Dùng được khi chữ lớn không? | Thử chữ 100%, 120%, 150%, 200%. Ưu tiên nội dung từ 14 CSS px ở cỡ thường, vùng chạm ít nhất 44×44 CSS px. Đo tương phản chữ thường 4,5:1 và chữ lớn 3:1 trên tuyết, nước tối và gần đèn. Tăng cỡ thì cho nội dung xuống dòng, cuộn một chiều và giữ nút thoát. |
| Còn điều khiển được sau khi xoay không? | Kiểm tra 568×320, 844×390, 932×430 và chiều dọc tương ứng, thêm 1100×680 và 1440×900. Thử vùng khuyết hai bên, khóa xoay bị từ chối, bàn phím ảo, xoay khi kéo cần. Thả nút đang giữ, giữ phiên và bảng. Lặp mở/đóng 20 lần bằng chuột, phím đã gán, tay cầm và chạm. |

## 8. Thứ tự thực hiện và bàn giao

| Đợt | Kết quả phải nhìn thấy hoặc thao tác được |
| --- | --- |
| H0 · Đo và chọn | Ảnh hiện tại, sơ đồ bến, bảng đường đi của các trang, so sánh hai cách dẫn đường. Chốt một phương án và lý do. |
| H1 · An toàn khi mở bảng | Đang đọc Phổ ngoài bến vẫn nhận ra đòn đến, HP tụt, trở lại trận ngay. Xử lý cả xác nhận đang chờ và nối lại. |
| H2 · Cùng chiến đấu | Tổ đội hiện đúng người, tín hiệu gọi nhau, Quỷ Môn, hai Hộ đăng, trạng thái ba lớp. Kiểm tra một người rời nhóm và một người đổi vùng. |
| H3 · Bến và hành trình | Đi từ mốc 3D tới đúng hành động, gặp người khác, ghim đích, ra ngoài rồi trở về. Mở Nhật ký thấy phần đã đạt và chọn việc kế. |
| H4 · Dùng lâu dài | So đồ, cỡ chữ, các trang mở rộng, trạng thái trống/lỗi, nhiều cỡ màn, hiệu năng và hồi quy sân hồ. |

**THIẾT KẾ.** Viết `docs/mmorpg/hub-design.md` bằng tiếng Việt. Làm bản mẫu tương tác cục bộ trong `artifacts/hub-design/`, có chỉ dẫn mở, dùng nền cảnh của dự án khi có. Cho chuyển giữa hai cỡ màn, ba lớp, chơi một mình và có nhóm. Dựng đường bấm thực sự từ bến đến ghim đích, nhận lời mời, xem đồ, gặp nguy, trở lại trận và xem kết quả. Dữ liệu mô phỏng phải ghi rõ trong hướng dẫn. Bàn giao ảnh trước và sau dự kiến, quyết định chọn phương án, nguồn dữ liệu và cách kiểm từng đợt. Không sửa mã chạy của game.

**TRIỂN KHAI.** Làm trực tiếp trên UI và dữ liệu của game theo phạm vi được giao. Giữ luật chiến đấu, quyền máy chủ, dữ liệu cũ, sân hồ, UE5 và cấu hình phát hành. Tách phần chưa đủ dữ liệu thành đề xuất riêng. Giữ CSS mới trong phạm vi `.world`. Kiểm tra cả `SOLID` ở `src/ui/panels.ts`, vùng tránh nhãn riêng trong `src/render/worldView.ts` và `scripts/verify/world-inspect.mjs`. Không đọc bố cục lại mỗi khung hình. Đo thời gian khung hình và số lệnh vẽ trước/sau ở bến đông trên High và Low.

Chạy các kiểm tra phù hợp với đợt đã làm. Dùng Node 24 và cơ sở dữ liệu thử tạm cho các bài trình duyệt, đọc yêu cầu môi trường của repo trước khi chạy.

```sh
pnpm typecheck
pnpm exec vitest run tests/world
pnpm build:world && pnpm build:world:web
HK_FEATURES=realm,classes node scripts/verify/world-calling.mjs
HK_FEATURES=realm,classes HK_SCENES=dock,gate,lake node scripts/verify/world-scenes.mjs
pnpm verify:world:pages
node scripts/verify/world-access.mjs
node scripts/verify/world-resume.mjs
```

Mở rộng phép thử để phát hiện HP bị che, thứ tự hai trùm đảo, nhãn đè ngón tay, thao tác đi sai đích và giao diện lọt tính năng đang tắt. Đối chiếu `world-compare.mjs` với những vùng cần giữ nguyên. Xem ảnh và thử từng luồng thay đổi. Không xóa kiểm tra cũ chỉ để đạt kết quả xanh. Không tự triển khai lên máy chủ.

**Kết thúc** bằng một kịch bản chơi thử 5 phút, đường dẫn tới kết quả và bảng “đã đo / chưa đo / còn vướng”. Tách rõ bản mẫu, game thật, trình duyệt giả lập, thiết bị thật và nhận xét của người chơi. Nếu chưa có người thử, để trống kết quả nhận biết trong 1 giây và tìm dịch vụ trong 20 giây.
