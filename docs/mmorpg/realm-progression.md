# Hồn Kiếm · Một đời luyện kiếm

**Đề xuất thay hệ cấp số trong MMORPG, 27/12/2026.** Lúc viết, game đang chạy dùng cấp 1–8. Nay Thế Giới Mở đã dùng mười võ cảnh và ba lần phá cảnh (`realm`, từ 28/12/2026), và từ 31/12/2026 võ cảnh cộng lực và HP (`stature`). Tám mốc cũ vẫn là điều kiện dùng tính năng. Bài luyện và các nhánh dưới đây là thiết kế, không phải phần nào cũng đã làm.

[Nghiên cứu Kiếm Lai](kiem-lai-research.md#paths) · [Bảng ngưỡng và thời gian](expansion-balance.md#realms) · [Mười nhóm tính năng](expansion-plan.md#scope) · [Thứ tự phát triển](expansion-delivery.md#realms)

**Quyết định thiết kế** · Một nhân vật có **một võ cảnh**, có thể học **nhiều đường tu**, mỗi bộ kiếm chỉ vận dụng **một sở trường mới tại một thời điểm**. Người chơi đo công mình bỏ ra bằng tu vi, chứng minh mình hiểu thế đánh ở ba ải lớn, rồi để lại dấu vết trong thế giới bằng những việc đã làm. Không cần chọn lớp vĩnh viễn từ màn tạo nhân vật.

> Hôm qua, ta đứng ở Bãi trúc để kiếm đủ tro mua một thanh kiếm. Hôm nay, ta trở lại để học cách mượn một cú nện mà hạ cả hàng tre. Nửa năm sau, ta có thể chỉ cho người khác cách qua bãi mà không phải chặt cây nào.

**Tra nhanh** · [Đường tu](#ladder) → [Phá cảnh](#breakthrough) → [Các lớp phát triển](#layers) → [Ba lối đánh](#builds) → [Tâm cảnh và truyện](#story) → [Sau một năm](#horizon) → [UI/UX](#ui) → [Dữ liệu cũ](#save) → [Nghiệm thu](#tests)

<a id="ladder"></a>
## 1. Từ người cầm kiếm tới người truyền kiếm

Hồn Kiếm đi từ võ học giang hồ đến những năng lực kỳ ảo của kiếm. Mượn cấu trúc rèn nền, qua cửa và truyền lại từ [võ đạo trong Kiếm Lai](kiem-lai-research.md#paths). Các tên, thứ tự và luật sau là lựa chọn riêng của game. Giữ một đường võ cảnh chung để đồng đội dễ hiểu tiến độ của nhau. Luyện khí và kiếm tu bổ sung cách vận dụng, mỗi đường có điều kiện và thành tựu riêng.

| Chặng | Võ cảnh theo thứ tự | Người chơi học được gì | Dấu hiệu khi trở về |
| --- | --- | --- | --- |
| Luyện thân | I **Nhập Môn** → II **Luyện Cốt** → III **Thông Mạch** | Chọn gốc, giữ tư thế, đọc hướng nện, dùng địa hình và nhát ba | Bia ghi cách đã vượt bãi. Bắt đầu bằng việc cho chính mình |
| Luyện kình | IV **Nội Kình** → V **Hóa Kình** → VI **Ngự Khí** | Biết khi nào chịu đòn, khi nào nhường bước. Kết hợp phi kiếm với việc mở đường | Hình nhân cho thử một cách giải khác. Một việc làm được bằng nhiều bộ |
| Luyện tâm | VII **Minh Tâm** → VIII **Thông Huyền** → IX **Tông Sư** | Chọn điều cần bảo vệ, ứng biến ở địa hình khác và giải thích được cách làm cho người sau | Người quen nhắc một lời hẹn. Mở trang ghi bài cá nhân và đường truyền dạy |
| Thành tựu | X **Quy Chân** | Trở lại dùng chiêu căn bản trong thế khó. Mở rộng cách chơi và truyền thừa | Bến giữ dấu của chuyến trở về. Có thể bắt đầu chuyên tu khác trên cùng kiếm sĩ |

Từ I đến IX, mỗi cảnh có **Sơ kỳ → Trung kỳ → Hậu kỳ**. Chín cảnh có 27 tiểu cảnh, thêm một mốc Quy Chân. *Viên mãn* là lúc đầy tu vi đang chờ phá một trong ba ải, không thêm một thanh để cày. Mọi mốc thường tự chuyển khi đủ. [Bảng số duy nhất](expansion-balance.md#realms) quy định ngưỡng, ngày dự kiến và dấu sau đỉnh.

### Bốn khái niệm cần tách trên giao diện

| Khi người chơi hỏi | Trả lời bằng | Cách tiến |
| --- | --- | --- |
| “Ta đã luyện được bao lâu?” | **Tu vi**, chính là XP đã lưu | Đi săn, giữ cổng, hạ boss. Tích lũy cả lúc chờ phá, không tiêu khi rèn |
| “Ta đã tới đâu?” | **Võ cảnh** và tiểu cảnh | Đủ tu vi, thêm bài chứng minh ở ba cửa lớn. Cảnh mở cách học và ghi dấu |
| “Ta giỏi môn nào?” | **Thông thạo** của từng họ và bài đã qua | Dùng họ kiếm đúng lúc, tự chứng minh trên hình nhân. Đổi bộ vẫn giữ điều đã học |
| “Ta mạnh trong trận này ra sao?” | Bộ đang dùng, hồn tạm, tư thế, kỹ thuật và cách vận kiếm | Đọc thế đòn, chọn đồ và cách xử lý. Với `stature` (đang bật từ 31/12/2026), mỗi võ cảnh sau cảnh đầu thêm +1% lực và +1,5% HP, và cả bộ gộp thành một số [Lực chiến](expansion-balance.md#might). Với `relics` (cũng đang bật), có thêm [áo, ngọc và hồn thủ lĩnh](expansion-balance.md#relics). Trước 31/12/2026 tên cảnh không đổi sát thương hay HP |

**Hai nghĩa của đột phá.** Giữ nguyên hai công thức *Đột phá I* và *Đột phá II* tại lò vì chúng mở ô và biến thể kỹ năng. Dòng mô tả ghi rõ *Kiếm kỹ · Ô III* hoặc *Kiếm kỹ · Nhát ba*. Chỉ dùng động từ **Phá cảnh** trên bia cho sự thay đổi võ cảnh. Không dùng chung nút, nguyên liệu, bài chứng nhận hoặc biểu tượng khóa.

### Giữ đủ tám mốc đang chạy

Dựa trên [build.ts](../../src/world/build.ts), [luật nhận công](../../src/world/zone.ts), [gợi ý tuyến](../../src/world/route.ts) và [hướng dẫn bản mời](operations.md). Các số cũ tiếp tục quyết định điều kiện dùng tính năng, kể cả khi người chơi để dành ải.

| Cấp bản đang chạy | Tu vi | Trong bảng mới | Quyền và chi phí hiện hữu cần giữ |
| --- | ---: | --- | --- |
| 1 | 0 | Nhập Môn · Sơ kỳ | Bộ I và kiếm ban đầu, chưa chọn gốc |
| 2 | 40 | Nhập Môn · Trung kỳ | Chọn Phản Kiếm hoặc Lướt Kiếm. Đổi gốc miễn phí theo luật hiện hành |
| 3 | 180 | Nhập Môn · Hậu kỳ | Có gốc và 36 tro mở ô II |
| 4 | 480 | Luyện Cốt · Sơ kỳ | Nhật kiếm hoặc Vũ kiếm, 60 tro mỗi công thức khi đủ điều kiện |
| 5 | 1.200 | Luyện Cốt · Trung kỳ | Bộ II, Bùa lửa hoặc Ngọc trai với 120 tro |
| 6 | 2.880 | Luyện Cốt · Hậu kỳ | Đột phá I, 240 tro |
| 7 | 6.000 | Thông Mạch · Sơ kỳ | Bộ III, Đột phá II với 480 tro |
| 8 | 12.000 | Nội Kình · Sơ kỳ nếu đã qua cửa đầu hoặc được chuyển tiếp | Thi lễ và quyền học Mực thiên thanh với 960 tro, cả khi còn chờ phá cảnh |

Giữ nguyên mọi điều kiện phụ trong hàm `craft`. Đủ tu vi không tự mua món hoặc chọn nhánh. Mốc 48 cho học ở hình nhân, 240 cho chia mục tiêu khi ít nhất một họ đang mang đạt điều kiện, 960 và qua bài tương ứng để có nét mực. Mốc 12/36 và 24/48 **hồn tạm** của hai phi kiếm tiếp tục thay đổi trong chuyến. Gục, về bến và đổi bộ không được làm lẫn các loại tiến độ.

<a id="breakthrough"></a>
## 2. Ba lần phá cảnh trong một đời kiếm sĩ

**Luật chung.** Bài mở để luyện trước khi đủ tu vi. Máy chủ lưu từng phần đã làm đúng. Đủ cả bài và tu vi, về bia Bến Đèn ngoài giao tranh → **C → Phá cảnh → Xác nhận**. Có thể để sau. Không thu phí, không rút thăm, không rớt cảnh. Mỗi cửa chỉ xác nhận một lần. Không cần bang, PvP, tổ, giờ cố định hoặc mục tiêu hiếm.

| Cửa và thời điểm bắt đầu ghi nhận | Cách qua tại thế giới mở | Bài một người luôn có ở bến | Điều đổi sau khi qua |
| --- | --- | --- | --- |
| **Mượn lực** · III → IV ở 12.000. Bắt đầu ghi từ khi gặp bãi trúc hoặc thử ở bến | Ở Bãi trúc 6, tự chặt để một cây trúng quái, hoặc là người dẫn cú nện làm đổ cây, thoát khỏi vùng nện và để cây trúng quái. Một lần hợp lệ | Hình nhân báo hướng nện. Chọn đứng bên có cọc trúc, bước ra khỏi dải trước khi đòn chạm, để cọc đổ vào bia. Có gợi ý điểm đứng | Ghi cách đã dùng. Mở bài đảo vai để thử cách còn lại, về sau có thể chuyên luyện thân pháp |
| **Giữ nhịp** · VI → VII ở 33.000. Ghi sau khi đã vào IV | Xử lý hai cảnh báo khác nhau. Mỗi lần đỡ chuẩn hoặc né đúng, rồi tự phóng phi kiếm trúng trong 4 giây. Hai lần có thể cùng phương pháp và khác chuyến | Hình nhân chạy hai lượt tách biệt, có vệt chỉ hướng. Nếu khó canh khung đỡ, chọn bài theo vị trí ở dưới. Dùng bộ mẫu khi thiếu đồ | Ghi lại một nhịp thành công. Mở trang lời hẹn, có thể chọn theo truyện sau. Lời hẹn không chặn lên VIII |
| **Trả kiếm** · IX → X ở 108.000. Ghi sau khi đã vào VII | Hoàn thành ba đoạn lần lượt, được ngắt giữa các đoạn. Đổi hướng một cú nện khỏi điểm đánh dấu, phản kích sau một lần phòng thủ, mở đường cho một đèn về bến. Dùng điểm và đèn cá nhân trong bài, không sửa trạng thái quái chung | Ba thế tương ứng với cọc, hình nhân và đèn tập. Dùng bộ mượn +0, đồ thật giữ nguyên. Mỗi thế qua rồi được nghỉ. Đèn chỉ cần tới được đích, không chấm thời gian | Lưu bộ, cách giải và nơi hoàn thành. Mở dấu ghi công cùng trang truyền bài. Không đòi có đệ tử hay tham gia raid |

**Cách chạy bài ở bến.** Mượn hình nhân hiện tại làm điểm vào, mở bài có trạng thái theo từng người. Cọc, vạch và đòn mô phỏng chỉ dùng cho người đang tập, không chiếm một phiên phụ bản. Có lối chọn *Tập từng bước* ngay từ đầu. Xem hướng → chọn vị trí an toàn → ra hiệu cho đòn diễn ra → chọn thời điểm đáp trả khi tín hiệu đã rõ. Máy chủ giữ từng thế tới khi người chơi quyết định. Mỗi bước cần thao tác chủ động đúng, sai thì cho thấy dấu dẫn và làm lại bước đó. Cách này thay yêu cầu phản xạ 4 giây của bài thực địa, cho cùng quyền phá cảnh. Thành tích phản xạ có nhãn riêng. Không ghi XP, hồn, thông thạo chiến đấu, vật phẩm hoặc tiền từ mô phỏng.

**Phân định công cá nhân.** Trong [zone.ts](../../src/world/zone.ts), tre do Thạch quỷ nện hiện có chủ rỗng, khác với tre người chơi chặt. Cần ghi người bị nhắm lúc khóa hướng, mã đòn, cây, lần mọc và kết quả va chạm ở máy chủ. Một cây ngã vì đòn của quái chỉ xác nhận cho đúng người đã dẫn hướng hợp lệ, không gán cho người đứng gần nhất. Không sửa chủ sát thương hoặc cộng công hạ quái lần nữa. Hai kiếm sĩ cùng bãi không thể dùng một cú nện để ghi hai lần cho cùng một bài cá nhân.

**Ranh giới tự động.** [Tự săn](expansion-balance.md#automated) tích tu vi trong hạn mức. Nó không qua bài, nhận lời hay bấm bia. F vẫn tự chém theo luật cũ. Đòn do F tự phát không chứng minh một nhát chém tay. Nếu F đang bật mà người chơi tự dẫn hướng, tự né và phóng kiếm, chấm đúng hành động tay. Ghi nguồn ngay khi nhận thao tác và giữ qua lúc va chạm. Tắt tự săn sát lúc kết thúc không đổi nguồn. Không thu hồi công tay của người khác trong cùng trận.

**Bốn loại bài có kết quả khác nhau.** Bài họ kiếm 48/960, bài rèn +9, bài phá cảnh và thử thách không trúng đòn có mã, điều kiện và phần thưởng riêng. Kiểm tra đúng chế độ khi bắt đầu. Vượt một bài mô phỏng không tự mở nét mực, nhận vật phẩm hoặc cấp thành tích thực chiến. Thế đã qua ở hình nhân vẫn có thể ghi thêm dấu thực chiến ngoài bãi, theo thứ tự bất kỳ, mỗi thế một lần. Dấu này không mở cửa, không thêm sức mạnh hay tiền. Sổ cũ không có mục này vẫn đọc được, và thế đã qua ngoài bãi được tính sẵn.

### Trạng thái một cửa

| Đã đủ tu vi | Đã qua bài | Nhật ký cho người chơi biết gì | Việc tiếp theo |
| --- | --- | --- | --- |
| Chưa | Chưa | *Còn 640 tu vi · Chưa thử Mượn lực* | Ghim bãi hoặc tập ở bến |
| Chưa | Rồi | *Đã biết mượn lực · Còn 640 tu vi* | Đi săn ở bất cứ tuyến thích hợp nào |
| Rồi | Chưa | *Thông Mạch viên mãn · Đã giữ 315 tu vi* | **Ghim bãi** hoặc **Tập từng bước** |
| Rồi | Rồi | *Đủ điều kiện vào Nội Kình* | Ghim bia, tự quyết định thời điểm xác nhận |
| Đã chốt | Bất kỳ | *Đã vào Nội Kình · Xem lần phá cảnh* | Không hỏi lại, chốt lại hoặc cấp hai lần |

Đang đấu, đang chết, vừa chuyển vùng hoặc ở xa bia thì giữ nguyên quyền, chỉ nói lý do chưa chốt được. Mất mạng giữa một thế thì lặp đúng thế chưa được máy chủ chốt. Không khởi động lại từ cửa đầu. Nếu chưa có tuyến ngoài thế giới cho một bài, giữ bản ở bến. Không phát hành cửa bắt buộc khi chưa có ít nhất một cách qua đơn đã kiểm tra.

<a id="layers"></a>
## 3. Một nhân vật có nhiều thứ để trưởng thành

Mỗi lớp trả lời một câu hỏi khác nhau. Bản đầu chỉ giới thiệu võ cảnh, gốc kiếm và một việc cần làm. Mở những lớp còn lại qua người hoặc nơi có liên quan. Không bày chín thanh tiến độ cùng lúc.

| Lớp phát triển | Thứ tồn tại lâu dài | Cách người chơi tác động | Giới hạn và thời điểm dự kiến |
| --- | --- | --- | --- |
| 1 · Võ cảnh | Tu vi, ba cửa, dấu ghi công | Chọn tuyến săn và lúc phá cảnh | Một trục chung toàn nhân vật. R1 |
| 2 · Võ học | Phản Kiếm, Lướt Kiếm, nhát ba, bài thân pháp | Học đỡ, lướt và đổi hướng chém. Đi được đường võ học thuần | Gốc và biến thể theo bộ hiện có. Chuyên luyện mới ở V01 |
| 3 · Luyện khí | Bài điều khí đã hiểu, từng bài một | Học nhận ra thời điểm vận kiếm, giữ nhịp rồi điều hướng | Tự chọn, không có thanh mana hoặc XP thứ hai. V02 |
| 4 · Kiếm tu và bản mệnh | Thông thạo ba họ, các lối vận kiếm đã học, một họ đang kết duyên | Chọn một họ mình quen để luyện một cách phóng mới. Giữ cặp hai họ cũ | Thông thạo và hình nhân có sẵn. Mở sâu ở V02, không thêm phi kiếm thứ ba |
| 5 · Tâm cảnh | Việc đã nhận, lời đã giữ hoặc đổi, ký ức của NPC | Chọn giúp ai, trở về xem hệ quả, tự nhận trách nhiệm | Ghi sự kiện riêng từng người. Không có thang thiện ác. E06, E17, E22 |
| 6 · Khí cụ, nghề và trận pháp | Công thức, món, kỹ nghệ, tri thức địa hình | Tự rèn, đọc thế đất hoặc đặt dấu ở chỗ có lợi | Rèn đến +9, công nghề riêng. E11–14, V03 |
| 7 · Hành trình và bạn đồng hành | Lối tắt, cách qua bãi theo mùa, ký ức của thú | Khám phá lại cùng tuyến với một bạn đường khác | Thú giúp đi đường. Không nhân sát thương hay điểm tu vi. E15–21 |
| 8 · Sư đồ và truyền thừa | Bài làm mẫu, lời chỉ dẫn và lần học trò tự qua bài | Dạy một động tác, ghi lại giải pháp khác của học trò | Có bản NPC. Không hưởng XP thụ động từ người học. V04 |
| 9 · Quê nhà, bang và giang hồ | Chuyện ở bến, dấu nghề, công trình, kỷ niệm cộng đồng | Góp một việc để nơi quen thay đổi sau mỗi hồi truyện | Bến riêng luôn còn. Bang có quyền trang trí phần chung. E23–27, V05–06 |

### Học nhiều đường trên cùng kiếm sĩ

**Võ học thuần.** Từ Nội Kình, có thể học cách đổi hướng nhát chém kết sau một nhịp đỡ. Ba bài lần lượt là giữ vị trí trước một đòn, xoay hướng phản kích, rồi dẫn một cú nện khỏi đường đi. Làm được bằng bộ tập cho mượn. Người chỉ thích cận chiến lên được Quy Chân bằng đường này và bài thay thế theo vị trí.

**Luyện khí.** Một đường học riêng có bốn bước. *Cảm Khí* nhận ra lúc Tĩnh Thủy bắt đầu. *Dẫn Khí* phóng kiếm sau đỡ hoặc né. *Hành Khí* giải cùng một bài bằng gom và chia mục tiêu. *Dưỡng Kiếm* chọn một họ đã qua bài để luyện sở trường. Bước Hành Khí cho mượn cặp kiếm trong phòng tập nếu chưa đủ 240. Ra ngoài vẫn kiểm tra điều kiện thật. Mỗi bước lưu lần hoàn thành, không yêu cầu cộng lại hàng vạn điểm. Bài tập từng bước có cùng hiệu lực học.

**Kiếm tu.** Sau Dưỡng Kiếm, ở ít nhất Nội Kình, chọn một họ có 240 thông thạo và đã qua bài cơ bản. Kết duyên qua một chuyến dùng họ đó, sau đó xác nhận tại lò. Bản mệnh là quan hệ với **họ kiếm**, không gắn vĩnh viễn vào ID món có thể thay hoặc bán. Đạt 960 và qua bài tương ứng giữ nét mực cũ, mở một lời đề theo họ. Có thể đã học cả ba họ. Trong một bộ, chỉ một họ đang mang làm bản mệnh. Đổi ở lò ngoài giao tranh, miễn phí, không mất kỹ năng. Cất họ ấy thì sở trường liên quan ngừng hiệu lực. Không tự gán sang họ còn lại.

**Nghề và trận pháp.** Làm thợ rèn không khóa đường kiếm. Có thể học sơ đồ trận bằng một đơn cá nhân ở bến hoặc nhờ thợ hướng dẫn rồi tự làm bài. Dùng dấu tạm để thay cách chọn mục tiêu, không đặt tháp tự săn. Kỹ thuật sinh hoạt như đọc tre hay nhận ra vết băng nằm ngoài ô chiến đấu, không điều khiển thú đánh hộ.

**Mở rộng về sau.** Một đường tu mới phải chỉ ra hành động quen thuộc nào sẽ đổi, người chơi phải bỏ lợi thế gì, cách thử miễn phí, cách tự học và cách tắt mà không làm mất bộ cũ. Học hết chỉ tăng số lựa chọn. Không cộng phần trăm sức mạnh thường trực từ các môn đang cất.

### Từ giỏi một chiêu đến hiểu được lúc nào nên bỏ chiêu ấy

Sau Nội Kình, cùng một lựa chọn tiếp tục có việc để học qua nhiều cảnh. Dưới đây là mẫu nội dung dùng chung cho V01–03 và V06. Đường chuyên tu nào đã ra mắt thì nhận phần của đường đó. Không buộc học đủ ba môn để mở phần sau.

| Tới cảnh | Thử thách cá nhân | Lợi ích chỉ có khi tự làm |
| --- | --- | --- |
| IV · Nội Kình | Học một cách xử lý qua các bài ngắn ở bến, bằng đòn thật với bộ mượn hoặc từng bước. Sau đó mang sở trường đi thử trên bộ đang dùng, dùng đúng một lần ngoài đường hoặc dọn trọn một bãi bằng tay | Lưu sở trường đầu tiên vào một bộ nếu thỏa điều kiện. Có thể tập thử các môn còn lại |
| V · Hóa Kình | Qua cùng bãi một lần có sở trường và một lần tự bỏ nó. Không cần dùng thêm loại vũ khí nào | Mở so sánh hai lần trong Nhật ký, thấy thời gian và số lần trúng đòn qua trọn một bãi, tức 4 quái hạ bằng tay. Giữ lượt nhanh nhất theo bãi và sở trường. Bài Đưa đèn qua trúc cũng có hai dòng, khi dùng sở trường và khi để trống |
| VI · Ngự Khí | Tự chọn một tình huống cho sở trường, thử sai rồi sửa ở hình nhân | Ghi điều kiện ưa dùng vào bài riêng. Nút Dựng lại mở đúng thế đã lưu bằng bộ mượn và đòn thật. Không tự tung chiêu trong thế giới |
| VII · Minh Tâm | Chọn ngăn một đòn nhắm vào người khác hoặc tự mở lối trước. Có người đưa đò làm bạn tập | Đổi góc kể của bài. Người từng được giúp trở lại chỉ một cách xử lý khác, sau một chuyến săn. Không ghi đè lời hẹn chính |
| VIII · Thông Huyền | Đem một chiêu từ đường rộng sang cầu hẹp, hoàn thành lại bằng quy tắc ngược | Mở một biến thể thay thế của chính sở trường đó. Có thể tập từng bước thay cho đánh trên cầu. Tại lò chọn một trong hai cách, không hưởng cả hai |
| IX · Tông Sư | Tự vượt bằng bộ mượn, chọn một gợi ý và cho người hoặc NPC giải bằng cách khác | Truyền được một thế. Người học có thể nhận bài sớm, chỉ người đạt Tông Sư mới đứng tên dạy |
| X · Quy Chân | Giải một tuyến cũ trong ba hoàn cảnh, dùng lại động tác từng học buổi đầu | Ghép ba thế thành bài theo thứ tự tự chọn, giữ bản nhanh nhất của mỗi thứ tự và lời đáp gần nhất của học trò. Học trò rút bài hoặc chặn thì lời đáp được xóa. Không chiếm thêm bộ kiếm đang mặc |

**Biến thể ở Thông Huyền.** Tá Lực có thể đổi từ nhát hẹp lái theo hướng sang nhát quét rộng cố định theo hướng lúc đỡ, mất quyền xoay sau đó. Truy Ảnh có thể đổi từ gom hai kiếm vào kẻ vừa ra đòn sang giữ kiếm I ở đích gần, kiếm II hướng tới kẻ vừa ra đòn nếu hai đích khác nhau và đủ điều kiện chia. Trấn Lộ có thể đổi từ giữ chân cọc sang canh một đầu của lối đi. Khi đặt dấu, người chơi chọn đầu bắc hoặc đầu nam, dấu nằm cách cọc 4 m về phía ấy và không đổi được khi đang giao chiến. Tá Lực cần Đột phá II mới có nhát đâm 4 m và vòng quét trọn. Chưa có thì nhát lái giữ tầm 3 m, biến thể giữ cung quét thường. Tất cả dùng cùng số lần đánh, tầm, sát thương và hồi chiêu. Thiếu điều kiện chia thì trả về cách gom gốc. Các biến thể phải qua lại phép thử bốn hoàn cảnh ở phần sau.

<a id="builds"></a>
## 4. Cùng 20.315 tu vi, ba cách đi qua một bãi

Ba bộ minh họa cho **Hóa Kình · Trung kỳ** sau khi đã học các nhánh tự chọn. Người chơi có thể để trống sở trường và dùng đúng luật chiến đấu hiện tại. Các cách mới dưới đây là mẫu để thử sau R1.

**Bài chung** · Đưa đèn qua Bãi trúc 6 trong khi một Thạch quỷ và hai quái thường chắn đường. Người chơi chọn giữ vị trí, chọn mục tiêu, hoặc chuẩn bị đường đón địch. Cùng điều kiện thành công là đèn tới đích. Không xếp hạng theo số quái hạ. Bài diễn trong cảnh riêng, máu quái gấp đôi ngoài bãi để kịp dùng sở trường, người đưa đèn dừng khi bị chắn. Kết quả ghi theo từng môn gồm thời gian, số lần trúng và đèn có tới nơi không, không có thưởng.

| Bộ và sở trường | Quyết định trong khoảnh khắc giao chiến | Giá phải trả | Điều người chơi học được |
| --- | --- | --- | --- |
| I · Phản Kiếm, Nhật kiếm, Nguyệt Đao và Phá Sơn · **Tá Lực** | Sau đỡ chuẩn, dùng hướng di chuyển để lái nhát ba kế trong 4 giây về một thân tre, hạ quái chắn lối | Khi hưởng Tá Lực, nhát ba dùng góc đâm hẹp, bỏ quét rộng và hỗ trợ xoay tự động cho nhát đó. Không thêm đòn | Đọc hướng nện và đợi quái vào đường tre đổ |
| II · Lướt Kiếm, Vũ kiếm, Kinh Lôi và Nguyệt Đao · **Truy Ảnh** | Sau né đúng, một lần phóng trong 4 giây ưu tiên kẻ vừa ra đòn còn trong tầm. Dùng cả hai kiếm giữ chân mối nguy của đèn bằng cách hạ nó trước | Lần phóng này phải gom vào một đích, không chia, không tăng sát thương hay choáng. Khi mục tiêu đã mất dùng luật thường | Chấp nhận bỏ quái gần để dứt điểm kẻ nguy hiểm |
| III · Phản Kiếm, Vũ kiếm, Phá Sơn và Kinh Lôi · **Trấn Lộ** | Đặt một dấu ở cọc dẫn đường trước khi giao tranh. Trong 30 giây, khi đứng trong 6 m quanh dấu và có hai địch, hai kiếm tự chia dù đang chọn Gom mục tiêu. Kiếm II ưu tiên kẻ thứ hai gần dấu nhất trong tập mục tiêu hợp lệ. Cặp kiếm cần một họ đạt 240 thông thạo | Chỉ hoạt động trong 6 m quanh dấu, phải chia hai đích. Rời phạm vi thì quay về luật thường. Không có đích thứ hai thì gom như cũ | Chọn nơi đón địch trước khi chúng áp sát đèn |

**Quy tắc thử.** Giữ nguyên số kiếm, tầm và hồi phóng của [bản hiện hành](../../src/world/zone.ts), các hệ số hồn và cửa sổ Tĩnh Thủy. Không cộng dồn Tá Lực, Truy Ảnh và Trấn Lộ. Mỗi bộ chỉ được chọn một, kèm cấu hình họ nếu cần. Đổi bộ, đổi vùng, chết, bắt đầu PvP, vào phụ bản hay vào buổi tập thì hủy dấu, mục tiêu và nhịp chờ dùng. Thiếu điều kiện trả về luật thường, không ăn mất lần phóng. Không cho đổi bộ giữa giao tranh. Ghép nhóm không nhân đôi ảnh hưởng. PvP tắt sở trường cho tới khi cả hai dùng cùng danh mục chuẩn hóa.

**Đối chứng.** Thử cả bộ trống sở trường. Nếu phải học một nhánh mới đi được đường cũ, sửa lại điều kiện. So cùng người, cùng đồ, cùng độ khó, đổi thứ tự thử. Kiểm tra bãi đông, boss đơn, băng hẹp, tác vụ hộ tống. Mục tiêu thử là không bộ nào thắng cả bốn hoàn cảnh, chênh trung vị thời gian hạ boss đơn do riêng sở trường tối đa 5%. Tính cả tương tác với cường hóa và đặc tính theo [trần của cả bộ](expansion-balance.md#forge).

<a id="story"></a>
## 5. Tâm cảnh qua một bấc đèn

Đặt vào [sáu chương đã lên kế hoạch](expansion-plan.md#story). Cùng một vật đi qua ba thời điểm. Câu hỏi là người chơi chọn giữ điều gì khi hai việc đều có lý. Mỗi nhánh có một kết quả nhìn thấy và một cách tự sửa điều còn thiếu.

1. **Chương I, trước khi có danh tiếng.** Bà Tầm muốn để lại đèn ở bến cho người đi đêm. Thợ Lâm cần bấc khô để nhóm lò trước trận mưa. Chỉ có một bấc. Chọn một người. Nếu giữ ở bến, tối đó có vệt đèn chạy tới cầu. Nếu trao thợ, sáng sau có quai sắt mới trên đèn đò. Lò và cầu vẫn phục vụ cả hai. Đã dựng: ba ngọn đèn cạnh lối đá hoặc đèn đò với quai sắt mới, chỉ người đã chọn nhìn thấy, không có va chạm.
2. **Chương IV, khi đã đi xa.** Ở Miếu cổ, người giữ miếu đưa lại một dấu vết. Bấc ở bến giúp một chuyến đò tìm đường, còn quai sắt giúp giữ tiếng chuông sau rét. Đây là một tình tiết phụ bên cạnh lựa chọn về con thú. Cho chọn hẹn sẽ **đón thuyền** hoặc **giữ chuông**, hay để lúc khác. Người chưa vào Minh Tâm vẫn xem và chọn được. Vào Minh Tâm thì Nhật ký gom các lời hẹn thành một trang.
3. **Chương VI, khi trở lại.** Dùng chính lựa chọn cứu thuyền hoặc giữ chuông của tuyến chính. So với lời hẹn để thêm một câu hồi đáp. Giữ lời, đổi ý và chưa từng hẹn đều hợp lệ. Không cộng điểm đạo đức. Hoàn tất kết thúc đầu tiên nhận cùng quyền. Hồi tưởng không sửa lịch sử gốc.

| Bấc ở chương I | Việc đã làm ở VI | Thứ nhìn thấy khi về Bến Đèn | Việc phụ người chơi được chọn |
| --- | --- | --- | --- |
| Giữ cho bến | Cứu thuyền | Đèn dọc lối gỗ dẫn tới chiếc đò đã về | Mang quai thay cho chuông |
| Giữ cho bến | Giữ chuông | Đèn đầu lối và tiếng chuông đáp nhau | Chỉ cho thuyền một đường cập bến |
| Trao thợ Lâm | Cứu thuyền | Đèn đò còn nguyên quai sắt, có vết va | Đem bấc khô lên miếu |
| Trao thợ Lâm | Giữ chuông | Bên lò treo một quai chuông cũ đã sửa | Thắp hàng đèn dọc mép bến |

**Ví dụ lời đáp khi đổi ý.** Bà Tầm nhìn ra nước. *“Con từng hẹn giữ chuông. Đêm qua, người cầm lái kể con đã xuống đò.”* Sau đó mới hiện việc còn dở. Dùng một dòng phụ cho trạng thái lời hẹn, không viết lại bốn chương kết. Kiểm tra đủ 2 × 3 × 2 = 12 tổ hợp của người giữ bấc, lời hẹn và việc cuối. Đổi thứ tự mở võ cảnh và truyện không làm mất đoạn đã chọn. Thứ tự chương, việc bên đường và việc lặp mang số phiên bản `storyVersion`. Đổi thứ tự phải tăng số này và chuyển đổi bản lưu cũ.

**Người đến trước bản truyện.** Không đoán lựa chọn từ cờ qua cầu, hồ hoặc boss. Cho xem tóm tắt và chọn phần chưa từng quyết định tại bến. Nếu bỏ qua, hiển thị cảnh trung tính và vẫn mở phần chơi đã có. Đồ trang trí riêng không có va chạm. Hai người ở cùng tọa độ có thể thấy hai ánh đèn khác nhau, cùng thấy đúng lối đi và cảnh báo chiến đấu.

<a id="horizon"></a>
## 6. Chơi từ một buổi đến một năm

Đây là lịch trải nghiệm **sau khi nội dung liên quan đã phát hành** ở nhịp 40 phút săn mỗi ngày, 900 tu vi/giờ, phá ngay khi đủ. [Đổi nhịp chơi](expansion-balance.md#pace) để đọc cho người có ít hoặc nhiều thời gian hơn. Mỗi việc tự chọn có điểm dừng, nghỉ lâu không mất tiến độ.

| Khoảng | Điều khiến người chơi muốn quay lại | Chuyến ngắn cũng làm được gì |
| --- | --- | --- |
| Buổi đầu | Tự chọn đỡ hay lướt. Biết vì sao cần tre | Kiếm 40 tu vi, thử gốc ở bia. Có thể để ô II cho buổi sau |
| Ngày 2–10 | Nhìn thấy cùng một bãi đổi theo vũ khí và gốc | Thử bùa, khắc một cách dẫn nện, lưu bộ II rồi III |
| Ngày 11–20 | Biết mượn lực trước khi đủ tu vi vào Nội Kình | Tập một lần ở hình nhân, đi tuyến đang thích. Một việc đã qua sẽ còn đó |
| Ngày 21–55 | Học một sở trường, thử đường thứ hai. Đổi bộ để làm cùng việc | Qua một bước điều khí hoặc giải một cảnh báo trong bài Giữ nhịp |
| Ngày 56–90 | Quay lại xem hệ quả lời hẹn, hoàn thiện món +9 đầu tiên hoặc hai món +8 | Làm một phần đơn thợ, thử lại cảnh cũ với cách khác |
| Ngày 91–122 | Đủ điều kiện Tông Sư ở ngày 120. Có thể đủ hai món +9 từ ngày 122 theo mô hình vật liệu | Ghi một bài làm mẫu, mời bạn tập hoặc dùng hình nhân |
| Ngày 123–180 | Ghép ba thế Trả kiếm. Về Bến Đèn với bộ +0 mượn để thử lại điều từng thấy khó | Giải một thế rồi nghỉ. Chọn kỷ niệm đầu tiên của Quy Chân |
| Ngày 181–365 | Mỗi đường tu đã học mở một cách hoàn thành tuyến cũ, truyền một bài và để lại dấu ở quê nhà | Một đoạn [Bốn hồi chuông](expansion-plan.md#journey), một lời đáp của học trò hoặc thử một bộ đối lập. 219.000 tu vi cho 37 dấu nếu giữ đủ nhịp tới ngày 365 |

### Sau Quy Chân còn gì đáng cày?

- **Truyền một bài.** Từ Tông Sư có thể lưu một thế đã vượt bằng bộ mẫu. Chọn một trong các gợi ý soạn sẵn, như *Đợi dải nện khóa hướng rồi bước ngang*. Ở Quy Chân có thể ghép ba thế thành bài. Lưu mã bài, luật, bộ và gợi ý. Không tải mã thực thi, ảnh hoặc bản ghi phím của người khác.
- **Học trò tự giải.** Học trò đồng ý nhận, thử bằng bộ mượn và chọn cho thầy xem cách mình đã làm. Phiên bản đơn có bạn tập NPC đưa ra lời giải thứ hai. Lời đáp và nét đề chỉ nhận một lần theo bài. Không cần người học online cùng lúc. Hủy quan hệ không khóa kỹ thuật đã học. Không tạo nguồn ấn mới thay luật hướng dẫn tại Miếu cổ.
- **Giữ một nơi đáng về.** Người đơn hoàn thiện một góc bến của mình. Người có bang góp thêm bản trưng bày ở nhà đèn. Rời bang giữ kỷ vật cá nhân. Công trình chung không đặt trạm thu phí hoặc tăng sản lượng bắt buộc. Vắng cả mùa vẫn làm được tuyến cũ qua Hồi tưởng.
- **Thêm truyền thừa mới.** Thử một chủ đề từ bốn việc có sẵn, một biến thể địa hình, một bài giải khác và một thay đổi nhỏ ở bến. Chỉ đặt hạn cho kỷ lục cạnh tranh. Mỗi chủ đề mở lại được. Chưa cần thêm võ cảnh XI, vòng chuyển sinh hoặc đặt lại đồ. Nếu người chơi chỉ gom dấu rồi thoát, xem lại sự đa dạng của bài và lối chơi trước khi tăng trần.

<a id="ui"></a>
## 7. Dùng đúng giao diện của Hồn Kiếm

Đối chiếu [World.tsx](../../src/ui/World.tsx), [Nhật ký](../../src/ui/WorldJournal.tsx), [Kiếm phổ và hành động gần](../../src/ui/WorldPanels.tsx), [route.ts](../../src/world/route.ts) và [world.css](../../src/styles/world.css). Ảnh kiểm tra cũ ở 320×568 đã phải rút tên dài, 390×844 đã xuống dòng ở hàng mục Kiếm phổ, 568×320 đặt **Đóng** lên đầu. Giữ kết cấu này. Không thêm khung tu tiên, hàng tab, thanh khí, lưới kinh mạch hoặc nút nhận thưởng nổi.

| Vị trí đang có | Nội dung thay vào | Khi màn hình hẹp hoặc đang đánh |
| --- | --- | --- |
| Tên kiếm sĩ và `rank__meaning` | *Nguyệt Trúc · Hóa Kình*. Tên cảnh luôn ưu tiên hơn số La Mã. Toàn bộ tên người, cảnh và kỳ nằm trong tên truy cập của nút | Giữ một hàng ở 320×568, rút tên người như hiện tại. Nếu chữ lớn vẫn thiếu chỗ dùng *Cảnh V*, tên đầy đủ trong bảng. Không thu chữ toàn HUD |
| Hàng thoi `wave__marks` | Ba thoi cùng hình cũ cho sơ, trung, hậu. Viên mãn sáng đủ ba và có chữ trong bảng. Quy Chân một dấu hoàn tất | Theo luật ẩn khi có boss. Tên truy cập đọc đủ *Hóa Kình, trung kỳ, chặng 2 trên 3*. Không thêm mười thoi |
| Thanh mảnh `Meter` và số dưới hồn | Thanh tiến độ trong kỳ và số *315 / 2.000* dùng chung hai ngưỡng. Khi chờ ải hiện *Đủ tu vi*, sau đỉnh hiện tiến độ dấu | Giữ ưu tiên *Luyện đỡ*, *Tĩnh Thủy*, *Focus*. Số bị ẩn vẫn có trong Nhật ký. Không trộn số tu vi và hồn |
| Dòng đích `world-track` và lời nhắc | Nếu người chơi đã ghim thì giữ nguyên, họ kiếm hoặc việc đã ghim luôn đứng trước gợi ý phá cảnh. Khi chưa ghim và đủ điều kiện mới gợi ý *Về bia · Phá cảnh* | Cảnh báo đòn, boss, PvP và tổ ưu tiên trước. Không tự mở bảng, không đổi hướng chạy |
| Tên → **Nhật ký** → **Võ cảnh** | Một dòng tóm tắt có thể mở trong cùng Sheet. Xem tổng tu vi, mốc tới, phần đã giữ, bài có thể tập và một nút theo trạng thái | Tách lịch sử và quyền đã học xuống dưới. Một trang đang xem, trở lại đúng vị trí cuộn. **Khôi phục** giữ nguyên |
| **Q → Kiếm phổ** | Dòng đầu dùng tên cảnh chung. Trong **Kiếm kỹ** chọn sở trường đã học. Trong **Phi kiếm** xem bản mệnh ngay dưới cặp kiếm. **Trang bị** tiếp tục lo rèn | So sánh lợi và giá trước khi đổi, nêu rõ bộ bị ảnh hưởng. Chỉ chốt ở lò ngoài giao tranh. Giữ nguyên năm mục hiện có |
| **R → Bản đồ**, **C** ở bia hoặc hình nhân, **X → Đồng hành** | Ghim bài, tập, xác nhận phá cảnh, tìm người học qua các cửa vào cũ. Bàn phím, cảm ứng và tay cầm dùng cùng hành vi | Không thêm phím cứng. Có nhiều hành động thì chọn trong danh sách. Giữ C, F, Esc và phím người chơi đã gán |

**Từ ngữ nhất quán.** Trong phần MMORPG, dùng *tu vi* cho số đang tích. Ở lần đầu xem Nhật ký giải thích *Tu vi được tính từ toàn bộ XP đã kiếm*. Sửa cả gợi ý tuyến, số dưới hồn, bảng rèn, nhắc nhận thưởng và tóm tắt chuyến. Bản ghi XP cũ giữ nguyên văn, không sửa lịch sử. Không thay chữ hay thanh cấp trong sân hồ, Kiếm Đường, replay hoặc UE5.

### Một màn hình, ba tình huống

| Trạng thái trong Nhật ký | Dòng chính | Dòng phụ | Nút |
| --- | --- | --- | --- |
| Đang học | *Hóa Kình · Trung kỳ* | *20.315 tu vi · Còn 1.685 tới hậu kỳ* | **Ghim bài luyện** |
| Đủ nhưng còn thiếu | *Thông Mạch · Viên mãn* | *Đã giữ 315 tu vi · Dẫn một cú nện trúng cọc* | **Ghim hình nhân** |
| Đã ở bia, đủ cả hai | *Phá cảnh · Nội Kình* | *Giữ đủ 12.315 tu vi · Không tốn tro* | **Xác nhận** hoặc **Để sau** |

Khi đã được máy chủ xác nhận, dùng một dòng `world-message` như *Đã vào Nội Kình*. Sau trận mới hiện nét mực ngắn theo hiệu ứng sẵn có, tắt khi giảm chuyển động. Khi mất phản hồi ghi *Đang đối chiếu…*. Không tự báo thành công. Dùng [bộ thành phần và sáu khổ màn hình đã thống nhất](expansion-plan.md#ux), thêm tên dài, cảnh Thông Huyền, số sáu chữ số, thanh tròn mốc, trạng thái thiếu dữ liệu và xung đột nhắc boss.

<a id="save"></a>
## 8. Quy tắc lưu và chuyển nhân vật

### Dữ liệu nào quyết định kết quả?

| Dữ liệu | Nơi giữ đề xuất | Quy tắc |
| --- | --- | --- |
| Tu vi, bộ, họ, đồ và cờ hiện có | `world_character.hero` và các bảng gốc | `hero.xp` là tổng duy nhất. Giữ `hero.version`, công thức, số dư, tiến độ lẻ, thông thạo, cờ bến và hồ. Không ghi một tổng tu vi song song |
| Luật cảnh | Danh mục có phiên bản, mã bền vững theo từng cảnh, kỳ, cửa, bài | Tên hiển thị được sửa. Không dùng tên, vị trí hàng hoặc số thứ tự trong mảng làm mã nhận thưởng |
| Chuyển đổi và cửa đã chốt | `realm_state` theo nhân vật, `milestone` theo nhân vật và mã cửa | Lưu phiên bản, XP tại lúc chuyển, mốc tối thiểu được bảo lưu, thời điểm và nguồn *chuyển tiếp* hoặc *tự qua*. Cảnh hiện tại tính từ luật và chứng từ |
| Thế đã giải và bài đã học | `event_credit` cho nguồn, `objective` cho tiến độ, `milestone` cho kết thúc | Khóa theo nhân vật, bài, bước, lần hợp lệ. Đòn trùng không thêm tiến độ. Bài chưa xong có thứ tự, không nhận bước cuối trước |
| Sở trường và bản mệnh | Kỹ thuật đã học theo nhân vật, lựa chọn theo bộ I–III | Chỉ kiểm tra bộ đang mặc khi áp hiệu ứng. Một sở trường hoặc để trống. Hết điều kiện thì về cách đánh gốc, giữ lịch sử học |
| Lời hẹn, kết truyện, bài truyền | `quest_state`, mẫu bài có phiên bản, quan hệ tự nguyện | Hồi tưởng tách khỏi lựa chọn gốc. Bài công khai chỉ chứa mã được phép. Người nhận có thể từ chối, chặn hoặc rút chia sẻ |

**Tính cảnh.** Tìm cửa thấp nhất có ngưỡng ≤ tổng tu vi nhưng chưa được chứng nhận đã qua hoặc bảo lưu. Có cửa như vậy thì dừng ở hậu kỳ ngay trước nó, ghi viên mãn và phần dư. Nếu không, lấy mốc cao nhất đã tới. Khi dữ liệu luật đổi, giữ tối thiểu cảnh và quyền đã công nhận. Nếu mốc tương ứng của luật mới cao hơn tổng, hiển thị đúng tổng, giữ cảnh cũ và tiến độ tối thiểu bằng 0 tới khi bắt kịp, không tạo XP bù. Bản luật phải có bảng ánh xạ cho mọi mã cũ, nếu thiếu thì chưa bật.

### Trình tự phát hành

1. **Đọc trước, ghi sau.** Dùng cờ như [kế hoạch giao bản](expansion-delivery.md#realms). Thêm dữ liệu cho phép rỗng. Bản cũ vẫn đọc đủ. Chạy đối chiếu trên bản sao, gồm hồ sơ dưới mốc, đang ở hồ, đã kết thúc và đang đổi phiên. Không lấy ngày đăng nhập làm ngày tạo.
2. **Chốt ranh giới một lần.** Tại lần mở cho một nhóm, ghi tập ID và tổng XP đã chốt của nhân vật có trước mốc chuyển dưới quyền máy chủ ghi. Tạm ngăn ghi trong đoạn chốt ngắn hoặc dùng ảnh nhất quán kèm thứ tự sự kiện để phân cách. Dữ liệu của người vắng mặt cũng được tính. Không dựa vào XP ở lần đăng nhập muộn. Nhân vật mới, chuyển thiết bị, liên kết khách hay bật lại cờ không nhận suất bảo lưu mới.
3. **Bảo toàn trước.** Với mỗi cửa có ngưỡng ≤ tổng tại thời điểm chốt, ghi một lần nguồn chuyển tiếp. Không giả lập thắng, mở huy hiệu thực chiến hay gán sẵn gốc, lời hẹn, bản mệnh, đường truyện. Cho tập lại để lấy ghi nhận thực chiến, không lĩnh quà mốc lần hai. Cờ đã qua cầu, cổng và chuông tiếp tục có hiệu lực.
4. **Giao dịch khi phá.** Client gửi mã yêu cầu, cửa, phiên bản dự kiến và lựa chọn hợp lệ. Máy chủ kiểm tra quyền điều khiển, vùng, vị trí bia, giao tranh, thứ tự, tổng XP và bằng chứng. Trong cùng giao dịch khóa chủ, kiểm tra biên nhận cũ trước khi từ chối phiên bản đã đổi, ghi mốc, cập nhật phiên bản và biên nhận. Một mã lặp với nội dung khác bị từ chối. Hai mã khác cùng cửa vẫn chỉ chốt một lần. Sau đó trả lại trạng thái đã lưu.
5. **Đối soát và quay lui.** R1 dùng `world_receipt` cùng quyền mốc. Đến E10–12 mới cấp vật phẩm có giá trị qua sổ kinh tế. Phát phần chênh giữa quyền và tổng đã cấp, không tính theo số đang cầm. Bản cũ tiếp tục cộng XP. Tắt giao diện và ghi mới vẫn bảo toàn dữ liệu. Bật lại tính từ các chứng từ cũ và tổng mới. Không suy diễn thành tích của khoảng thời gian thiếu bằng chứng.

Không truyền hồ sơ tu luyện trong từng khung chiến đấu. Chỉ gửi thông tin của chính người chơi lúc vào, đổi và khôi phục, dùng mã năng lực qua [giao thức hiện có](expansion-delivery.md#data). Lịch sử chi tiết truy vấn có phân trang. Không tin số tu vi, cảnh giới, mã người bị nhắm hay kết quả bài do trình duyệt tự báo. Không cần thêm Redis để mở phần này.

<a id="tests"></a>
## 9. Các ca phải vượt trước khi bật

Kết hợp [T01–T16](expansion-delivery.md#qa) và các ca dưới đây. Đây là **tiêu chí cần thử** khi triển khai. Dùng dữ liệu thử riêng, không can thiệp người chơi thật.

| Ca | Dựng và thao tác | Kết quả phải thấy |
| --- | --- | --- |
| C01 · Ngưỡng | Với đủ quyền thử từng mốc ở ngay dưới, đúng và ngay trên, bỏ giá trị âm. Thêm một lần nhận 60 ở 11.990 | Không lệch tiểu cảnh. 12.050 chờ đầu cửa giữ 50, sau chốt là Nội Kình sơ kỳ 50/2.000 |
| C02 · Giữ công | Tạo mới, tích 110.000 tu vi nhưng chưa phá. Lần lượt chốt cả ba sau khi qua bài | Giữ lần lượt 98.000, 77.000, 2.000 ở ba cửa. Sau cùng Quy Chân 2.000/3.000 tới dấu đầu. Không vượt cửa sau chỉ bằng thao tác cửa trước |
| C03 · Chuyển tiếp | Kiếm sĩ cũ 11.999, 12.000, 20.315 và 162.000. Chuyển hai lần, đăng nhập muộn, đổi thiết bị và liên kết | Lần lượt chưa bảo lưu cửa, bảo lưu một, một, ba. Cuối cùng có 18 dấu. Không phát huy hiệu thực chiến, chọn gốc hoặc truyện hộ. 20.315 chỉ có 191 quyền tinh thạch tổng |
| C04 · Ghi một lần | Mất trả lời ngay sau chốt, hai phiên cạnh nhau, phiên cũ gửi lại, bỏ chọn tại bia, chết lúc chưa gửi | Nhiều nhất một lần chốt và một khoản thưởng. Lệnh bị bỏ hoặc sai vùng không ăn quyền. Trả về đúng trạng thái sau nối lại |
| C05 · Bãi trúc | Hai người, cây do tay chặt, do quái nện, do F, cây vừa hồi, không trúng quái và tự săn bị ngắt | Chỉ người góp đúng hành động được chứng nhận. Không sửa sát thương tre, công quái, mảnh tro hoặc bảo đảm ấn |
| C06 · Bài tập | Qua cả ba cửa bằng bài theo vị trí, nghỉ giữa từng thế. Thử bài họ kiếm, thử rèn và thử không trúng đòn trong cùng buổi | Không buộc phản xạ nhanh, đổi giờ hoặc ghép nhóm. Không có phần thưởng chéo. Hoàn tất được với bộ +0 |
| C07 · Đổi lối | Hai gốc, sáu thứ tự cặp họ, ba bộ, chưa học và đủ học. Đổi sang cặp thiếu 240, đổi vùng khi đang có dấu rồi vào PvP | Reset đúng hiệu ứng tạm, không mất họ đã học. Không kích hai sở trường, không cộng chỉ số vào bộ chuẩn |
| C08 · Chuyện cũ | Chạy 12 tổ hợp lựa chọn, thêm khách bỏ qua, khách cũ chưa từng chọn, xem lại khi đã có kết thúc | Đủ phản hồi tương ứng, không chặn cờ hồ, cùng một phần thưởng, cảnh riêng không thay va chạm chung |
| C09 · Giao diện | Sáu kích thước, phím tùy chỉnh, cảm ứng, tay cầm, đọc màn hình, giảm chuyển động, vừa qua mốc khi boss báo đòn | Không nhảy bố cục, không che đòn, cùng một tiến độ giữa HUD, Nhật ký, Kiếm phổ và hướng dẫn |
| C10 · Tắt và mở lại | Tắt từng cờ ở giữa bài, sau phá, sau đổi bộ. Nhận XP từ giao diện cũ rồi mở lại | Khớp biên nhận, khớp số dư. Không lấy giờ đăng nhập mới làm mốc bảo lưu, không mất bài đã chốt. Sân hồ vẫn như cũ |

**Đo sau bản thử.** Tách thời gian đủ tu vi khỏi thời gian tự chọn đi phá cảnh. Đếm theo từng cửa, cách qua, thiết bị, người chơi đơn hay tổ và người mới hay chuyển tiếp. Tách tự săn và thời gian chủ động. Không thu tên nhân vật, nguyên văn lời nhắn hoặc bản ghi phím.

- Trong nhóm thử ban đầu, hỏi người chơi có thể chỉ ra cảnh hiện tại, việc kế tiếp và phần tu vi đang giữ sau một lần mở Nhật ký không. Mục tiêu thử là ít nhất 10/12 trả lời đúng cả ba. Công bố số người thực có. Không suy ra tỷ lệ giữ chân từ nhóm này.
- Nếu quá 20% người **đã thử** một cửa vẫn chưa có cách hoàn thành sau hai buổi chủ động, xem riêng lý do bỏ dở, dấu chỉ hướng, độ trễ, thao tác và lối tập từng bước. Không tính người đang để dành quyền vào mẫu này. Đo riêng tỷ lệ có quyền nhưng chưa mở bài.
- So số chuyến có một việc hoàn tất, số đường giải được dùng lại, số người quay lại bến vì kết quả đã chọn và người chuyển họ mà vẫn chơi tiếp. Bất kỳ mất tu vi, cấp trùng hay khóa nhân vật cũ nào đều chặn mở rộng. Thay luật phải chạy lại C01–C10 và đối chiếu [mô hình thu nhập](expansion-balance.md#forge).
