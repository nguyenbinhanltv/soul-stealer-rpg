# Hồn Kiếm · Triển khai thế giới mở T02–T13

Cơ sở `f9aae11` sau T01. Chỉ thử trên `codex/mmorpg-areas`, sau `WORLD_AREA_PREVIEW`. Mốc dừng T01 đã được chủ dự án mở rộng cho cả hàng đợi. Trên điện thoại chỉ chơi ngang. Màn dọc phục vụ lời nhắc xoay và quay lại trận, không nghiệm thu chơi dọc. Các con số dưới đây là lựa chọn nội bộ để thử. Giữ [luật hình](tarae-master-prompt.md#2-bản-sắc-gốc-đã-khóa), [kế hoạch](tarae-plan.md) và năm mặc định trên máy thử.

## T02 · Nhận đòn và tan

| Tình huống | Tín hiệu và luật | Cách bác bỏ |
| --- | --- | --- |
| Nhẹ | Mỗi đích dùng `hurt` 10 tick, có thể bước tiếp, không hủy đòn. Nghỉ 60 tick trước phản ứng nhẹ tiếp theo, cho phép nhát nặng kết chuỗi. | Khựng làm mất đòn đã báo hoặc đổi hồi chiêu. |
| Nặng | Nhát ba, phá hoặc phản hoàn hảo cho `stagger` 14 tick. Lùi tối đa 0,36 m, quái nặng 0,18 m. Nghỉ 78 tick. Cùng tick chọn một nhát nặng theo lực và mã người. | Khóa tăng theo số người đánh, dồn qua tảng đá, vùng an toàn hoặc bờ băng. |
| Đang báo | Không khựng, không đổi tâm đòn. Giữ đâm ngắt Đèn ma theo luật có sẵn. Hình nhân, trùm, cổng và PvP không nhận đẩy. | Viền báo di chuyển hoặc mất vô cớ. |
| Ngã | Máy chủ bỏ đích và xét thưởng ngay. Máy khách giữ riêng dáng ngã, tan theo vật liệu mực và hồn trong 0,65 giây, rút ngắn khi giảm chuyển động. | Hiện lại thân cũ sau khi đổi cảnh, hồi sinh hoặc mất tầm. |

Mọi trường hợp dùng lại tiếng trúng và chữ sát thương. Không thêm nút hoặc chi phí. `reactions.test.ts` dồn đòn nặng vào cùng đích trong 920 tick liên tục. Với 1, 4 và 20 nguồn, cả ba trường hợp đều khựng 140 tick, tức 15,22% thời gian. Đây là phép thử gây áp lực liên tục, không phải tỉ lệ trong một chuyến săn. Kiểm thêm bằng một Kiếm tu ở bãi, góc nhìn cố định, mức thấp và màn ngang 568×320.

## T03 · Nhịp ra tay

| Hành động | Hủy và xác nhận | Tín hiệu |
| --- | --- | --- |
| Lướt | Đệm tối đa 6 tick trước khi hết hồi hoặc hết lướt. Thi hành đúng tick được phép, ngắt nhát chưa chạm và dừng Song Kình. Không đổi thời gian bất tử hay hồi. Mất phiên, chết, đổi vùng hủy lệnh chờ. | Dáng lướt và vệt như cũ. |
| Đỡ | Giữ `guardAt` và `perfect`. Không đỡ lùi sau tick trúng. Đòn đã trúng cùng tick không bị xóa. | Chỉ báo kết quả sau xác nhận. |
| Chém, quyền, bút | Tại `SLASH.hitAt` của dáng đang phát, báo cung và tiếng vung đúng một lần. Sửa hướng theo xác nhận nếu chưa ra tay. Khi bị hủy không dự đoán số, trúng hay thưởng. | Nhát ba đã trúng nhích cả điểm nhìn và camera theo hướng đòn trong 0,14 giây. Tắt rung hoặc giảm chuyển động thì giữ yên. |

Giữ nguyên tầm và tư thế ba lớp, không dự đoán kỹ năng vùng và kết quả PvP. Kiểm gói đến trước, sau và trùng, đổi vùng, mở bảng, rời mạng, lướt sớm 6 và 7 tick.

**Gửi lần nhấn đầu.** Ở vùng thử đang kết nối, `InputController.press` báo ngay cho `WorldApp` nếu chưa có lệnh trong khung và người chơi vừa bấm chém hoặc đỡ. `sendControls` gửi kèm hướng cần lúc đó. Khung sau vẫn lấy mẫu để nhận lúc nhả, không phát đòn thứ hai khi giữ nút. Giữ cách lấy mẫu cũ trong đấu tay đôi, đánh thử, khi dùng hàng đợi chính xác, khi đã có lệnh khác hoặc tắt cờ. Hai ca tay chạm và bàn phím trong `inputEdge.test.ts` trượt trước khi sửa. Tại RTT 180 ms, dao động 0, cùng 24 đòn trên Hình nhân, số lệnh đến muộn giảm từ 12 còn 10, số lần đỡ hoàn hảo từ 0 lên 2. Đây là mẫu nhỏ. Không đổi thứ tự xét đòn hoặc cửa đỡ ở máy chủ.

**Nhả cần ở RTT 100 ms.** `WorldApp.sendControls` báo cả lúc bắt đầu và nhả cần. Khi có hướng đi, `Interest.frame` trả `walkAge` cùng số thứ tự lệnh đã nhận. `WalkReplay` dùng lại `move` và giới hạn 15 tick như máy chủ. Chỉ đi lại phần đường chưa được máy chủ tính, kể cả khi đổi hướng hoặc gặp đá. Mất tập trung, lệnh bị từ chối, khung cũ, lên thú hoặc vào động tác khác thì hủy phần chờ. Bài thử ở bốn vị trí trong chu kỳ gửi khung ghi nhận mức trượt 0,5332 m trước sửa. Không dự đoán trúng đòn, đỡ hay sát thương.

`node scripts/verify/world-walk.mjs` gửi thao tác ngón tay bằng Chromium, thêm trễ 50 ms mỗi chiều, không thêm dao động. Mỗi cỡ 12 lượt đẩy trái hoặc phải, mỗi lượt đo độ dịch xa nhất từ lúc nhả đến 800 ms sau đó. Kiểm cả hội tụ về tọa độ máy chủ với sai khác dưới 2 cm.

| Bản | Ngang | Vị trí dự đoán, cao nhất | Hình nhân vật, cao nhất |
| --- | --- | --- | --- |
| `--off` | 844×390 | 128 cm | 146,06 cm |
| Có `WalkReplay`, trước sửa làm mượt | 844×390 | 9,56 cm | 20,84 cm |
| Như trên | 568×320 | 10,15 cm | 16,59 cm |
| `56d9d0e` | 844×390 | 10,82 cm | 10,82 cm |
| `56d9d0e`, `--compact` | 568×320 | 7,73 cm | 7,73 cm |
| Mã game `e2453e0`, chạy riêng | 844×390 | 8,99 cm | 8,98 cm |
| Như trên, `--compact` | 568×320 | 10,03 cm | 10,02 cm |

Khi chạy đồng thời nhiều việc trên Windows, có lượt chưa đi đủ 2 m, chưa hội tụ về máy chủ và một lần trượt hình 25,17 cm ở cỡ nhỏ. Các hàng cuối là hai lượt riêng đủ 12 mẫu khi không còn chạy mô phỏng. Chưa kết luận nguyên nhân từ sự chênh lệch này.

Hai lượt trước sửa không qua mốc 15 cm cho hình nhân vật. `LocalMotion.receive` đã làm mượt chênh lệch. `WorldView.play` nay bỏ lần làm mượt thứ hai riêng khi còn lệnh đi bộ của mình đang chờ xác nhận. Giữ nội suy cho đồng đội, thú, hành động và vùng tắt. Mẫu nhỏ này chưa chứng minh thao tác trên điện thoại thật hoặc khi mất gói.

## T04 · Hướng nguy và phân tiếng

**Dấu hướng sau PR 239.** `aimedFrom` trả hướng tính bằng 1/8 vòng quay từ bên phải và tên hướng bằng tiếng Việt. Khi cùng vị trí, tên là “Tại chỗ” và không xoay. `Mark` và `WorldView.text` dùng chung đường nét của game trong `signs.ts`. Mặt vẽ cảnh nhớ các hình bằng `Path2D`. Khi tắt cờ, giữ nguyên cách vẽ nhãn trên cảnh của bản đối chứng.

Dùng `threatened` với chính người nghe, gói `aimed` và phe đấu. Một lần nghe cho từng đòn còn hiệu lực. Dùng lại `warn`, đưa nguồn sang trái hoặc phải và cho chữ cùng dấu hướng nếu ở ngoài màn. Không báo hộ người khác bị Đèn ma khóa. Lặp khung, hủy cảnh, đổi khu hoặc hết hạn không được phát bù.

Ngân sách thử 24 tiếng hiệu ứng. Dành bốn chỗ cuối cho nguy cấp, tám chỗ trước đó cho mình và tín hiệu trận. Âm lượng bạn không được tắt cảnh báo của mình. Phân biệt tiếng gọi, thắng và hết giờ ở cổng, giữ chữ khi tắt tiếng. Trên điện thoại thử ngang, loa đơn và tắt âm riêng.

**Đánh trong dải quét, 20 người ở 844×390.** `world-audio.mjs` mở một trình duyệt và 19 bot. Người nghe đứng ngay giữa dải. Ghi từ lúc WebSocket báo nhận đến khi gọi `AudioBufferSourceNode.start`. Đếm tiếng hiệu ứng thật đã bắt đầu, không cộng nhạc và tiếng nền. Lượt đầu nghe đủ bốn lần quét nhưng mỗi cấu hình có hai cảnh báo khác bị chặn do cùng âm `warn` nghỉ 120 ms. `WorldApp` còn lấy riêng phần tử đầu khi hai nguồn đến cùng khung.

`Warnings.read` đã lọc lặp theo người ra đòn và tick trúng. Giờ phát từng nguồn còn lại theo thứ tự sắp trúng, giảm mức từng tiếng theo căn bậc hai của số nguồn cùng khung. Chỉ `danger` bỏ hạn nghỉ chung. Giữ trần 24 cho cả cảnh báo. Bài thử hai đòn trái và phải cách 50 ms trượt trước sửa, qua sau sửa. Không đổi khoảng nghỉ của mình, của đồng đội hay của sân hồ.

| Âm người khác | Cảnh báo có tiếng | Chậm nhất | Đỉnh đồng thời | Mình | Người khác |
| --- | --- | --- | --- | --- | --- |
| 100 | 8/8, gồm 4 quét | 0,6 ms | 8 | 153 | 128 phát, 14 nghỉ |
| 0 (`--quiet`) | 9/9, gồm 4 quét | 0,8 ms | 6 | 153 | 0 gửi tới bộ trộn |

Hai lượt 30 giây không mất tiếng do trần. Bốn lần quét đối chiếu với `Pose.warn`, tín hiệu khác đếm ở đầu vào bộ trộn. Chưa đo lúc âm ra loa, độ rõ của hai hướng hay độ to cảm nhận.

## T05 · Nét mực và phe

Ở cổng, một vòng Trận sư chồng lên đòn quét. Người chơi cần thấy mép dải nguy và vẫn nhận ra vùng của đồng đội. Giữ nguyên hình do `telegraph` xác định, đưa lớp cảnh báo lên sau nét, lóe và vòng, nhưng trước chữ. Triệt bớt ánh ngay khi có nguy. Lấy nét từ `brush.glb`, dùng nét quét khi kiếm đã phóng và dấu nhỏ trên đích đã xác nhận. Không vẽ đường đạn cho Đèn ma.

Thứ tự chọn màu là nguy theo phe rồi tới họ chiêu trong `FAMILY_COLORS`. Huy hiệu trong sổ giữ màu riêng. Không suy phe từ khoảng cách hoặc coi cả đồng đội là đối thủ. Ba mức của bạn chỉ giảm trang trí. Thử hai đội đứng trùng chỗ, cảnh báo vàng, cả đường truyền nén lẫn JSON, và so số lệnh vẽ khi tắt/bật.

**Đối chiếu mặt nạ GPU.** `world-vfx.mjs` dùng lớp WebGL thật, mức `low`, giảm chớp, nguy vàng. Khởi tạo ở 568×320 rồi nhìn thẳng xuống ô 12 m rộng 384 điểm ảnh. Quạt và vòng dùng tham số tuyết, dải quét dùng nền Bến. Cho hai kiếm, vòng trận và cú lao cắt qua. Lưu ảnh chẩn đoán trước, đúng và sau khi trúng một tick. So riêng kênh alpha của lớp nguy trước một tick, kể cả viền mực từ độ phủ 5% trở lên. Lúc chạm không còn báo sắp trúng, sau 12 tick không còn điểm ảnh nào trên lớp nguy.

Trên mỗi hình, `full`, `soft` và `off` cho cùng mặt nạ từng byte. Tại mỗi điểm lệch với `threatened`, tìm điểm lấy mẫu gần nhất ở phía kia ranh giới luật. Khoảng xa nhất 0,113 m trên cả ba hình. Tương ứng khoảng 2,25% bán kính quạt, 2,82% bán kính vòng và 7,51% nửa bề rộng dải. Đây là kết quả với góc, vị trí và độ phân giải của bài, chưa gồm cảnh vật, chữ, xử lý sáng cuối khung hay đánh giá chớp bằng mắt.

## T06 · Hai ô và cơ hội sau đỡ, né

Kiếm tu đọc hai ô từ chính `WorldBlades`. Kiếm có thể đang quay về khi chiêu vẫn hồi. Cửa sổ đỡ chuẩn dùng Tá Lực ở nhát tay thứ ba, né chuẩn cho Tĩnh Thủy và có thể mở Truy Ảnh nếu đích cũ còn trong tầm. Chỉ nêu một cơ hội dùng được. Hồn mở lần lượt ô I/II/I/II ở 12/24/36/48. Không thêm thanh.

Thử rút 6 tick mỗi cú đấm tay thật sự gây sát thương, tối đa 18 tick trong một lần hồi 210 tick. Một cú đánh nhiều mục tiêu được tính một lần. Không thưởng vung hụt, khiên, tự đánh, hình nhân hay chính Song Kình. Tái sử dụng hoặc hồi sinh xóa bộ đếm. Đổi bộ không làm mới trần. Không thay nhịp PvP. Kiếm và quyền báo thiếu đích trong 1,2 giây, Trận sư giữ luật đặt vòng tự do. Mẫu 3.000 HP đứng yên, tự bấm, cả hai lượt dùng 17 lần, thời gian 57 giây tắt và 54,33 giây bật. Mức này còn cần thử người thật.

Ca trình duyệt thất bại trước sửa đã phát hiện `pack` lược `calling` mặc định nhưng `WorldView` lại yêu cầu giá trị `sword` tường minh. Nhánh thử khôi phục cả hai kiếm trên mô hình và đọc trạng thái từng ô, giữ nguyên cách đóng gói.

## T07 · Bến và bảng đang mở

**Điện thoại ngang.** Mốc chơi là 568×320 và 844×390. Với hai hộ đăng, lời nhắc lúc chuyển sang dọc nằm dưới hai tên và hai thanh HP, không đè thông báo hay máu của mình. Khi về ngang lời nhắc ẩn đi. `world-pages.mjs` vuốt danh sách bằng các điểm chạm trong khung hình ở cả hai chiều. Khi hỏi xóa nhân vật, mua lô hoặc thả đèn vẫn phải cuộn tới hai đầu, đọc được câu hỏi và chọn được phương án không tốn gì.

Giữ nút tên đích và phím tương tác cũ khi đứng ngay giữa Bến. Ghim tay, việc đang làm và giao tranh được ưu tiên. Nếu chưa có `routes`, mở bản đồ với chỉ dẫn đi tay. Lối vào Lớp vẫn ở nhật ký và bia đá. Không thêm phím chiến đấu.

Khi có nhóm, giữ thứ tự ba đồng đội dưới hàng công cụ. Tên, máu, dấu ! và vị trí dựa vào `Member`, không suy từ danh sách quái. Khi mở bảng thay HUD bằng dòng máu, mũi tên và lời cảnh báo trong đầu bảng. Dòng không nhận chạm. Khi mất kết nối không để máu cũ trông như số trực tiếp. Thử phóng chữ ở 568×320, 844×390 và 20 cỡ của bài bảng, kể cả xoay máy và đọc tên dài.

**Tên đồng đội trên nền sáng.** `world-hub.mjs` đọc hai đầu dải mực của `.world-crew`, ghép mỗi đầu lên trắng, lấy nền sáng hơn rồi đo ba màu chữ thật. Không tính bóng của chữ. Với độ đậm ban đầu 0,68, tỉ lệ ngà / đỏ son / vàng là 5,72 / 3,43 / 5,50. Đỏ son không đạt mốc thử 4,5:1. Tăng riêng đầu nhạt lên 0,78. Ở 568×320 và 844×390, Chromium 153 và WebKit 27.2 cùng cho 8,46 / 5,07 / 8,13. Phép đo này không thay cho thử toàn bộ chữ trên địa hình có tuyết.

## T08 · Xem trước ở lò và xưởng

Lò sao chép hai bản của cùng phiên bản nhân vật, áp `craft` lên bản sau. Xưởng áp `work` với nguyên giá, số phôi, nét khắc và phiên bản món. Cả hai dùng `WorldCompare`, đọc số thực từ `resolveHero`, kể cả chỉ số giảm và phần vượt ngưỡng. Đổi phiên bản, gục hoặc rời lò làm mất xác nhận cũ. Máy chủ vẫn tính lại điều kiện và trừ đúng trong giao dịch cũ.

Với 480 tu vi và 60 tro có thể lấy Nhật kiếm để tăng lực, hoặc Vũ kiếm để đánh nhanh hơn. Từ 1.200 tu vi, 120 tro mở Bùa lửa hoặc Ngọc trai. Ví dụ đổi Ngọc trai lấy Bùa lửa khi đang cầm Vũ kiếm sẽ được lực nhưng mất tốc, 14 HP và 3 tư thế ở bộ cơ bản. Có thể giữ đồ hoặc đổi lại món đã mở miễn phí. Hình tách khỏi chỉ số. Nét ở bao kiếm, dây và vòng chân dùng bảng màu cũ. Ở gần khi yên, một hoặc hai nét bên trái chỉ Nhật/Vũ, hạt bên phải chỉ Ngọc/Bùa. Không thêm vật liệu, lượt rơi hoặc cách cộng sức mạnh.

Đo Kiếm tu đánh thường trên cùng đích đứng yên, +0 → +9 cả hai món. Ba loại quái giữ số nhịp, Thạch Vệ 89,217 → 85,267 giây (−4,43%), `Spar` 27,233 giây cả hai lần. Đây là thử riêng phần đồ. Bài `world-gear.mjs` so thẻ, hủy, biên nhận, máy đồng đội, ảnh xám 568×320 và thiếu một phôi.

**Ghép PR 239.** `Compact[15]` là số biểu diễn nét khắc, dấu ải và đồ trang trí từ `lookOf`. `Compact[16]` mới là bùa. `unpack` vẫn đọc được chuỗi bùa của bản thử cũ ở ô 15. `Marks` ghép vòng và bùa với nét sẵn có. Tối đa 12 người gần nhất trong 14 m dùng chung một lệnh vẽ. Người mặc áo Võ phu hoặc Trận sư đeo bùa ở thắt lưng. Kiểm được đủ 456 chi tiết trong trường hợp nhiều nhất, không bỏ dấu huân chương. Lò và xưởng dùng `Confirm` để giữ giá và hai nút ở chân bảng khi cuộn. Xác nhận mặc định đặt tiêu điểm ở lựa chọn giữ đồ. Sau khi đã gửi, chạm lại không mở đề nghị cũ.

**Đối chứng bốn cảnh trước PR 239.** `pnpm verify:world:builds` và `pnpm verify:world:builds --preview`. Mỗi lượt dùng 101 hạt × 4 cảnh × 3 mức đồ × 7 cách lắp sở trường × 2 cách đánh, tổng 16.968 trận. Bài cũ dùng tất cả cờ rồi cố lắp `body` lên Kiếm tu. `equippedArt` từ chối ngay ở `f5483cd`. Ca mới kiểm đủ 21 kết hợp lớp và sở trường với `classes` bật. Phần đo thời gian dùng bộ tính năng chung như `arts.test.ts`, tắt riêng `classes` trong mô phỏng để thay từng sở trường trên cùng một Kiếm tu. Không dùng số này để so sức mạnh ba lớp.

So từng cặp cùng hạt, cảnh, sở trường và cách đánh. Mỗi ô là mức giảm nhiều nhất giữa hai trung vị ở +0 và +9, theo `1 − thời gian(+9) / thời gian(+0)`. Cột cuối dùng +9 có khắc so với +0 khi bật vùng.

| Cảnh | Tắt vùng | Bật vùng | Bật, +9 có khắc |
| --- | --- | --- | --- |
| Bãi đông | 4,59% | 4,45% | 4,45% |
| Thạch Vệ | 4,01% | 4,09% | 4,09% |
| Băng hẹp | 4,06% | 4,55% | 3,00% |
| Hai đầu đường | 6,27% | 4,99% | 4,99% |

Không bộ sở trường nào nhanh nhất cả bốn cảnh ở cùng mức đồ. Ở Thạch Vệ, riêng việc đổi sở trường so với ô trống làm thay đổi trung vị nhiều nhất 0,51% khi tắt vùng và 0,26% khi bật, dưới mốc 5% của bài.

## T09 · Chuông bờ tây và năm hộ pháp

| Vào trận | HP, dấu và điều kiện chuyển | Cách đáp, lúc đánh trả |
| --- | --- | --- |
| Chuông ở `places.boss` sau `lake` | 4.600 + 4.100 mỗi chỗ thêm, chốt một lần theo 1–20 người sống đang kết nối trong 24 m. Tên trên nét bút ghi I rồi II. | Học quạt 5 m hai lần, 59 tick mỗi lần. Đỡ hoặc lướt ra sau. Khi HP còn một nửa, xen kẽ Chấn địa 4 m báo 68 tick bằng vòng, động tác giơ cao và tiếng gầm. Rời vòng, đánh trả trong 198 tick đứng yên. |
| Lò chìm sau `warden` · Thợ giữ than | 5.300 × 1,4 ở Hiểm. Mốc 2/3 và 1/3 HP. | Dụ nện trúng trụ rồi đánh. Hiểm cần cả hai trụ. |
| Qua cửa đầu · Bóng lò | 6.900 × 1,52 ở Hiểm. Cùng hai mốc máu. | Dập van, dụ vào van cuối khi đi nhóm. Đánh khi lõi lộ. Hiểm cần ba van trước khi tắt. |
| Điện Vọng Chuông sau `kiln` · Người đưa đò | 5.200 × 1,55 ở Hiểm. Cùng hai mốc máu. | Chạm thuyền rồi đánh tay tại neo. Hiểm có thuyền trôi. |
| Cửa thứ hai · Đôi hộ đăng | 3.200 mỗi vệ × 1,52 ở Hiểm. Hạ một vệ thì đổi lượt. | Thắp đèn, đỡ hoặc né, nhìn tên đang gọi. Đánh đúng vệ đang mở khiên. Hiểm đổi nhanh hơn. |
| Cửa cuối · Chủ chuông | 7.700 × 1,55 ở Hiểm. Đổi pha tại 1/2 HP. | Đi theo Nước → Lửa → Băng. Hiểm đảo thứ tự sau khi dựng khiên. |

Ngoài trời, thay người giữ nguyên máu trùm. Ghế trống dành cho người sống gần nhất. Vào muộn, mất ghế hoặc bị thương thì mất điều kiện không trúng đòn. Dấu `warden-clean-v2` riêng, không ghi đè `warden-clean`. Muốn nhận phần cần ở trong 24 m, hoạt động và góp công trong 15 giây gần nhất, đỡ thành công hoặc gây ít nhất 1% HP. Đánh xong, chuông nghỉ 300 giây. Chuyển từ thử sang tắt khi khôi phục giữ tỉ lệ máu và hủy đòn báo đang dở để không đổi hình khi đòn rơi xuống.

Trong phụ bản, `Encounter` vẫn lấy 1–4 người theo vé, nhân HP cơ sở với `1 + 0,9 × (n − 1)` rồi áp hệ số Hiểm nếu chọn, làm tròn một lần. Khi hạ hết vệ, `earned()` giữ luật hai nhịp 10 giây nếu đã giải, hoặc ít nhất hai nhịp và 30% số nhịp. Chỉ tính tới khi gục, còn sống cần góp trong 45 giây gần đây. Nối lại cùng vé. Không mở thêm suất cho người vào muộn. `spoils` và `windup` cũ không đổi.

Mẫu bot 1/4/8/20 người ra 81,83/78,33/79,17/80,02 giây, số quạt 25/24/25/25, số vòng 7/7/6/7. Lượt trình duyệt 568×320 thêm 50 ms mỗi chiều, 35/35 đòn được đỡ sau 88,75 giây. Lượt gục có lời chỉ cách né khi chụp ở 0,52 giây.

## T10 · Quỷ Môn nhìn từ Bến

**Ấn ở màn hẹp.** Ảnh xám khi máu đầy cho thấy dấu trắng bị chìm vào thanh máu. `world-feedback.mjs --gate` bắt được lỗi này ở Ấn I. Đưa ba dấu sang cạnh thanh và tách lời gợi ý thành dòng thứ hai để dấu ghi công đi liền số của mình. Kiểm số dấu đặc và rỗng, biên thanh máu và chiều ngang của lời nhắc ở mỗi ấn.

Ở `ready` người sống đi tay vào 22 m mở `calling`. Từ 24 điểm quanh mỗi nơi xuất phát, `startWalk`, `steer` và `move` trên địa hình ở 60 Hz cho p95 tới mép gọi lần lượt 21,15 giây từ Bến và 18,73 / 22,62 / 26,45 / 23,47 / 18,33 / 14,28 / 10,52 / 4,10 / 2,82 giây từ chín bãi. Mô phỏng bỏ thời gian đánh giữa đường. Thử gọi 30 giây để còn ít nhất 3 giây đọc. Hướng và cự ly trên HUD dùng vị trí thực, không đổi ghim tay, không tự đi.

`fight` dài tối đa 240 giây. HP mỗi lớp chốt lúc tạo lớp theo `layerHP`. Ba ấn hiện số La Mã, số dấu và lần lượt nhắc đánh sau quét, đỡ lính, dùng Phá Sơn. Ba cách cũ vẫn hợp lệ ở cả ba lớp. `gateDamage` tính trong từng nhịp 10 giây và từng lớp. Đủ ba nhịp và lần cuối không quá 45 giây thì thắng nhận 60 XP, 12 tro. Thắng muộn 20/4. Mặc định đề xuất chỉ trong vùng thử, thua đủ công nhận 20/4 cùng nguồn biên nhận nhưng không tăng thành tích, hoàn thành nhiệm vụ, phát mảnh, thử ấn hoặc đổi chuỗi bảo đảm. Đứng gần, quá hạn hoặc thua thiếu nhịp không được phần.

`rest` giữ kết quả và phần cá nhân trong bản lưu 240 giây. Mỗi người chỉ nhận thông tin phần của mình. Cả vùng thấy lời ngắn khi kết thúc, bản đồ và sân cổng giữ dấu tới lượt tiếp theo. Cổng đã phá còn mảnh ngọc tách rời, cổng đứng vững còn vòng ấn khép. Không thay cờ triển khai.

## T11 · Hai tuyến săn ở Bến Đèn

Khi bật `shore`, giữ vị trí, số quái cơ bản, mã sinh quái và nguồn thưởng của chín bãi. `Grounds.bind` gắn vai trò theo vị trí ban đầu và dựng lại khi nạp điểm lưu. Bỏ qua quái dự bị và lính từ cổng. `Interest.frame` chỉ gửi dấu ổ còn chưa thức trong 24 m và bỏ trường rỗng.

| Điểm đi qua | Lựa chọn | Cách kiểm |
| --- | --- | --- |
| Bãi trúc 3 và Bờ chuông 1 | Hạ Hộ Hồn trước, hoặc kéo con được che ra ngoài 4,8 m. Đòn xuyên 35% khi được che. | So HP ở hai phía ranh giới. Khi thủ lĩnh gục, đồng bọn gần đó khựng 1,1 giây trừ khi đang hiện hình hoặc đã báo đòn. |
| Bãi trúc 4 và Bờ chuông 2 | Vòng ngoài 7 m nếu chưa muốn đánh. Đi vào thì hai con hiện hình trong 1,2 giây, một lần mỗi đời. | Thử người thứ hai tới đúng lúc hồi. Đứng dưới 2 m giữ chỗ sinh thêm một giây. Gỡ đúng dấu ổ sau khi hiện. |
| Gần Bãi trúc 2 và Bờ chuông 3 | Rẽ tới bia, đứng yên trong 2 m ngoài giao tranh một giây. Phước dài 50 giây. | Khi đỡ chuẩn hoặc né hoàn hảo ở bãi, được 1 hồn tạm, cách ít nhất 4 giây. Không thêm XP hay tro. Về nơi an toàn, gục, rời mạng hoặc vào Tự săn thì mất phước. |

`hunt` vẫn ưu tiên đích còn quái. Khi đường tới đích đó dài hơn 15 giây chạy thẳng, có thể chỉ sang bãi đang hồi trong 8 giây, nếu xa hơn 4,5 m và dự tính tới được sớm hơn ít nhất một giây. Nếu cả tuyến trống, cho phép chỉ sang bãi còn lâu hơn 8 giây khi riêng thời gian chạy đã đủ chờ bãi hồi. Không hướng người chơi vào chỗ đang đứng. Khoảng hồi chỉ là ước tính vì người đứng sát điểm sinh có thể khiến lượt về bị hoãn.

### Đo đường thực đi

`node scripts/verify/world-balance.mjs --preview --trips=60 --sizes=1,4 --scenario=win` mô phỏng 60 chuyến × 20 phút ở 60 Hz trên mỗi tuyến, có mang tiến trình sang chuyến kế. Đo thêm `--scenario=miss` (có người gọi, bỏ qua cổng), `--scenario=loss` (đến lúc còn 55 giây), `--scenario=cross` (thêm một người đi ngược). Bãi 1–6 so với 1, 2, 6, 7, 8, 9. Từ Bến, người chính đi theo `hunt`, người ngược đi theo thứ tự đảo. `track.camps` ghi bãi thực tới, `metres` ghi đường trong lúc săn. Lần ra ngoài đầu tính từ khi rời nơi an toàn. Có ghi cả gục, về trễ và lần đầu mua đồ. Không dùng `projection` để báo kết quả thử.

Tỉ lệ trống tính trên thời gian chủ động săn, không tính khi đi làm nhiệm vụ, vào sự kiện, đã gục hoặc về bến. Mỗi đoạn trống liên tục tính một lần cho mỗi người. Khoảng nghỉ chỉ tính đoạn dài hơn một giây giữa hai lần có địch trong 11 m. Ghép theo chuyến, vị trí trong nhóm và cùng cấp đầu chuyến. Chênh lệch bằng trị tuyệt đối của hiệu hai trung vị chia cho trung vị thấp hơn. Mỗi ô theo thứ tự Trúc / Chuông.

**Nhịp hồi bãi.** Ở bờ thử, Đèn ma đi trước đàn, hồi sau 45 giây. Phần còn lại giữ 75 giây. Khi hạ quái, nếu có người chơi khác đang săn cách chỗ sinh hơn 24 m, giảm 5 giây cho lượt hồi đó. Đây là giả định mật độ. `Zone.respawnDelay` dùng người đang kết nối, còn sống, ngoài vùng an toàn, ngoài Tự săn và có thao tác trong 15 giây qua. Quái dự phòng, quái con và vùng hồ giữ luật cũ. `defeatedAt` giữ mốc gục để `updateCamps` tính đúng lượt hạ gần đây và `Zone.resume` trả lại đủ thời gian hồi khi tắt thử.

Thử giữ cố định 45/75 giây từng khiến tuyến Trúc khi có người đi ngược trống 18,81% thời gian săn đơn và 21,39% khi đi bốn. Thử giảm cho mọi chuyến lại làm lệch XP 10,87% ở nhóm hai người thắng cổng. Vì thế chọn giảm theo khoảng cách. Lượt thăm dò cùng luật này có một khoảng nghỉ 46,58 giây tại Trúc, nhóm bốn gặp người đi ngược. Lúc đó `hunt` không có đích và người đi săn quay về bãi cũ. Bài `route.test.ts` tái hiện tình huống có một bãi kịp hồi đúng lúc tới nhưng còn hơn 8 giây. Sau khi xử lý đường chạy trên tuyến trống, đo lại cả bốn tình huống.

`node scripts/verify/world-trails.mjs` và `--compact` kiểm loại bãi, dấu trên bản đồ, ổ thức dậy, chạm bia và lời phước ở màn ngang 844×390 và 568×320. `tests/world/huntingGrounds.test.ts` kiểm thêm khi tắt vùng và phục hồi thế giới đã lưu.

### Kết quả 60 chuyến mỗi trường hợp

Sau PR 239, chạy lại toàn bộ mười hàng và kiểm riêng hai mươi trung vị mua lần đầu. Kết quả giữ nguyên. Mỗi hàng dùng 60 chuyến liên tiếp cho từng bên. Thắng và lỡ chạy với `--sizes=1,2,4`, thua và gặp ngược với `--sizes=1,4`, mỗi lượt có `--preview --trips=60`, `--routes=paired` mặc định và `--scenario` tương ứng. Đầu chuỗi dùng Kiếm tu mới ở Bến, ghép hạt `1234 + 701 × index + 13411 × trip` cho phần thưởng. Trong 1.440 cặp cùng vị trí và chuyến có 1.291 cặp cùng cấp để so XP và tro. Thời gian và đường đi dùng toàn bộ 2.880 lượt nhân vật chính, không cộng người đi ngược. Các hàng có thể trùng chuyến Trúc khi chỉ thay cách vào cổng ở Chuông.

| Ca · người | Cặp cùng cấp | XP/h | Tro/h | Lệch XP / tro % | Trống % | Nghỉ trung vị s | Dài nhất s | Lượt trống |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Thắng · 1 | 55 | 996 / 1086 | 249 / 261 | 9,04 / 4,82 | 0,32 / 0 | 5,13 / 8,3 | 17,4 / 15,42 | 29 / 0 |
| Thắng · 2 | 116 | 951 / 996 | 240 / 240 | 4,73 / 0 | 0,74 / 0,06 | 5,2 / 8 | 22 / 29,3 | 190 / 16 |
| Thắng · 4 | 186 | 885 / 888 | 213 / 211,5 | 0,34 / 0,71 | 0,81 / 0,21 | 5,2 / 7,92 | 24,08 / 33,9 | 292 / 136 |
| Lỡ · 1 | 57 | 996 / 1044 | 249 / 264 | 4,82 / 6,02 | 0,32 / 0 | 5,13 / 8,25 | 17,4 / 15,42 | 29 / 0 |
| Lỡ · 2 | 117 | 951 / 996 | 240 / 243 | 4,73 / 1,25 | 0,74 / 0 | 5,2 / 8 | 22 / 15,33 | 190 / 0 |
| Lỡ · 4 | 216 | 885 / 859,5 | 204 / 210 | 2,97 / 2,94 | 0,81 / 0,06 | 5,2 / 7,6 | 24,08 / 28,92 | 292 / 28 |
| Thua · 1 | 55 | 996 / 1068 | 249 / 267 | 7,23 / 7,23 | 0,32 / 0 | 5,13 / 8,25 | 17,4 / 15,42 | 29 / 0 |
| Thua · 4 | 212 | 885 / 864 | 207 / 208,5 | 2,43 / 0,72 | 0,81 / 0,36 | 5,2 / 8,2 | 24,08 / 32,17 | 292 / 180 |
| Gặp ngược · 1 | 60 | 768 / 780 | 192 / 183 | 1,56 / 4,92 | 9,21 / 1,62 | 6,2 / 7,2 | 32 / 27,3 | 1206 / 221 |
| Gặp ngược · 4 | 217 | 636 / 600 | 153 / 138 | 6 / 10,87 | 11,21 / 2,18 | 5,73 / 8 | 30,08 / 43,5 | 6508 / 916 |

| Ca · người | Rèn lần đầu s | XP/h thấp nhất | Quãng săn trung bình m | Tổng số lần gục |
| --- | --- | --- | --- | --- |
| Thắng · 1 | 1161,33 / 1162,92 | 945 / 972 | 6372 / 5308 | 0 / 4 |
| Thắng · 2 | 1161,53 / 1147,2 | 903 / 891 | 6706 / 5708 | 0 / 30 |
| Thắng · 4 | 1163,56 / 1149,17 | 438 / 573 | 6979 / 6042 | 0 / 79 |
| Lỡ · 1 | 1161,33 / 1155,25 | 945 / 999 | 6372 / 6187 | 0 / 0 |
| Lỡ · 2 | 1161,53 / 1155,62 | 903 / 915 | 6706 / 6649 | 0 / 0 |
| Lỡ · 4 | 1163,56 / 1160,74 | 438 / 450 | 6979 / 6929 | 0 / 0 |
| Thua · 1 | 1161,33 / 1158,92 | 945 / 999 | 6372 / 5888 | 0 / 0 |
| Thua · 4 | 1163,56 / 1151,72 | 438 / 528 | 6979 / 6583 | 0 / 1 |
| Gặp ngược · 1 | 1163,92 / 1151,58 | 720 / 726 | 6713 / 5753 | 0 / 5 |
| Gặp ngược · 4 | 1756,54 / 1758,9 | 324 / 402 | 7037 / 6115 | 0 / 71 |

**Cách đọc.** Rèn lần đầu là trung vị thời điểm mỗi người mua lần đầu, cộng 1.200 giây cho mỗi chuyến trước đó. Không lấy trung vị của mọi lần mua. Bốn người gặp ngược có thể phải qua chuyến hai. Cả 2.880 lượt về kịp. Ở Chuông, 420 lượt thắng thường và 300 lượt gặp ngược nhận đủ, 420 lượt bỏ qua không có phần, 300 lượt thua đủ công nhận phần nhỏ. Không dùng dự báo để thay lượt thực.

- **Đi một mình, thắng, chuyến đầu.** Từ Bến, Trúc đi 1 → 2 → 3 → 4 → 5 → 6 → 2 → 3 → 4 → 5 trong mười lần ghé đầu. Cả chuyến săn đi 6.316,02 m, có 815,83 giây di chuyển và 297,08 giây gần địch. Chuông đi 1 → 2 → 6 → 9 → 8 → 7 → 1 → 2 → 6 → 9. Tổng 4.798,2 m, 597,5 giây di chuyển và 284,17 giây gần địch. Hai bên mua `link` lần đầu, không gặp đoạn trống toàn tuyến.
- **Chuyến chậm nhất.** Trúc bốn người gặp ngược, chuyến số 2, người số 0 nhận 108 XP trong 20 phút, quy ra 324 XP/h. Từ Bến đi 1 → 2 → 3 → 4 → 5 hai lượt đầu, tổng 7.008,25 m, 993,35 giây di chuyển, 142,9 giây gần địch. Có 126 giây trống trong thời gian săn, không cộng thêm vào thời lượng. Về ở giây 1.149,2 của chuyến hai và mua `link`.
- **So ngưỡng.** Lệch lớn nhất 9,04% XP và 10,87% tro. Tỉ lệ trống cao nhất 9,21% khi đi một mình, 11,21% khi đi bốn. Trên 337.304 quãng nghỉ, p95 là 15,2 giây. Trung vị từng tuyến từ 5,13 đến 8,3 giây, dài nhất 43,5 giây. Đây là kết quả của các cách đi trên. Chưa có quan sát người thật về nhịp tự quyết định mỗi 30 giây.

## T12 · Nhạc thế giới và khoảng lặng

`FieldScore.read` lấy một cảnh từ góc nghe của chính người chơi. Ở Bến Đèn dùng mùa xuân, trên Băng Hồ có tuyết dùng mùa đông. `fight` theo giao tranh, `boss` theo phòng đang đánh, theo người đã nhập trận chuông hoặc theo người ở trong 22 m khi Quỷ Môn đang đánh. Dưới 30% máu dùng `faint`. Không gửi nhạc qua mạng. Dùng lại `Composer` và cùng một `Soundscape`, không thêm bản nhạc hay tệp âm thanh.

Các mốc thử tính bằng đồng hồ máy khách. Khi yên, chơi 75 giây rồi nghỉ 18 giây. Rời trận thường nghỉ ít nhất 6 giây. Nhường 1 giây đầu khi vào trận trùm, nghỉ 18 giây khi rời hoặc gục. Trong khoảng lặng, ngừng đặt lịch nốt và hạ cả hai đường nhạc. Kênh hiệu ứng vẫn hoạt động. Mất tiêu điểm hoặc mất kết nối thì ngắt nhạc, quay lại vẫn cùng bộ trộn.

`Nhạc thế giới` lưu ở `fieldMusic`, chọn 0/25/50/75/100. Lần đầu lấy mức `music` đã lưu, kể cả 0, nếu chưa chọn thì thử 50. Không đổi `music` của sân hồ. Tắt vùng thì ẩn lựa chọn và giữ nhạc thế giới ở 0. Còn chờ chủ dự án quyết định trước khi phát hành.

`node scripts/verify/world-music.mjs` trên Chromium đo đường Web Audio ở các mức 50 → 0 → 75, hệ số đo 0,375 → 0 → xấp xỉ 0,5625. Giữ nguyên thiết lập cũ 25 cho nhạc sân hồ và 75 cho hiệu ứng. Kiểm cả tắt tiếng chung, mất tiêu điểm, ngắt rồi nối mạng, một bộ trộn. `--before` và `--off` có hệ số 0. `--battle` thấy nhạc trở lại sau khoảng 19,37 giây tính từ lúc gục ở chuông trong lượt thử. Độ trễ này có tính cả chuyển cảnh và thời gian chờ lấy mẫu. Chưa nghe đối chiếu trên loa điện thoại thật.

## T13 · Chọn và giữ đúng lớp

**Ghép PR 239.** `shelvedBy` trên `e4ded6d` đã chặn tháo món trong bộ lưu của lớp khác ngay cả khi tắt vùng thử. Giữ quy tắc đó và thông báo cũ khi tắt. Khi bật, máy chủ nêu tên lớp. Thử với nhân vật tạm, đối chiếu cả bản lưu trước và sau lệnh bị từ chối. Chiến bang mới có người thứ năm chờ đổi vào sân. Các mốc thử lại sau khi ghép được ghi trong [bảng bàn giao](tarae-handoff.md).

**Kiếm tu, Võ phu, Trận sư.** Giữ ba lớp từ PR 235–237. PR 238 ở `f5483cd` đã sửa Phi Kiếm khi hình nhân vật không mang trường `calling`. Từ `a28bfe0` dùng cách đọc đó cả khi tắt vùng. Hai ô tiến trình bay và trở về của T06 vẫn theo công tắc.

- Trên màn ngang 568×320, `node scripts/verify/world-switch.mjs` kiểm đổi ý trước khi xác nhận, rời bia bằng luồng di chuyển, máy chủ từ chối lệnh khi đi xa và hủy xác nhận khi nhận cờ giao tranh. Phần giao tranh dùng phát lại `combat: true` ở máy khách. Đổi tự do ở 479, đúng 480 bắt đầu chờ 30 ngày, người cũ được chọn lần đầu. Thử `--realm`, `--none`, lặp ba trường hợp với `--off`. Khi tắt lớp, vẫn giữ lớp đã lưu và dùng bộ kiếm dự phòng.
- Trước sửa, Kiếm tu đeo bản khắc `r1` +1, chuyển sang Trận sư, đeo món gốc rồi vẫn có thể tháo mất bản khắc của Kiếm tu. `shelvedBy` chỉ khóa bản đang đeo trên bộ đã lưu. Tháo khỏi bộ đó thì được phép nấu như cũ. `Region` tự đặt `Site.areaPreview`. `WorldWorkshop` nói tên lớp đang dùng, `work` từ chối cả lệnh gửi thẳng. `node scripts/verify/world-shelves.mjs` kiểm nút tháo và so toàn bộ nhân vật lưu trong cơ sở dữ liệu trước và sau lệnh bị từ chối. `tests/world/areaCallings.test.ts` kiểm ô đồ, số dư, thông thạo và dữ liệu sau khi đổi lại. Chỉ dùng `--before` với bản cũ còn lỗ hổng. Sau PR 239, `--off` cũng phải từ chối và giữ nguyên dữ liệu của cả hai lớp.
- `world-war.mjs --classes` đi từ đăng ký hai bang, giữ đèn, bỏ cuộc tới ghi kết quả. Năm cửa sổ cảm ứng. Kiếm tu và Trận sư đối đầu Võ phu và Trận sư. Một Võ phu nữa vào thay trong giờ nghỉ. Mỗi người 300 HP. Kiểm mã lớp của cả người vào thay trong `world_match`, chỉ ghi một trận và một bên nhận cờ. Bài thử rút ngắn hiệp từ 300 còn 24 giây và nghỉ từ 30 còn 20 giây. Đây là kiểm đường đi của dữ liệu và thao tác. Kết quả bỏ cuộc không đo cân bằng chiến bang.
- Khi ở cổng, giữa màn hình chỉ cách phá ấn. Người không mang hệ Phá được hướng dẫn chờ mở rồi đánh ba lần. Khung trái cho biết nhịp này đã có công hay chưa và lúc sắp hết hạn. Ở Điện, bỏ riêng lời mời xác nhận đã cũ sau khi vào phòng. Thu gọn phần chữ phụ trong trận ở điện thoại ngang thấp, giữ chỗ cho biên nhận, thanh máu và cần di chuyển.

### Bốn người ở điện thoại ngang

`node scripts/verify/world-feedback.mjs --gate` tạo bốn tài khoản, mời từng người qua Đồng hành và điều khiển bằng cảm ứng trong Chromium. Thêm 50 ms mỗi chiều vào WebSocket, không giả lập thất lạc hay dao động. Trưởng nhóm là Trận sư dùng 568×320, chất lượng thấp, tắt tiếng, ảnh xám, báo nguy vàng, giảm chớp và rung. Ba người còn lại dùng 844×390.

- Một Kiếm tu bước sang bên khỏi dải quét bằng cần di chuyển. Bốn người đi hết ba ấn, mỗi người được ghi 14 nhịp. Cả bốn nhận `full`, từ 480 lên 540 tu vi và từ 0 lên 12 tro. HP cuối của Trận sư, Kiếm tu, Võ phu, Kiếm tu lần lượt là 95, 100, 70, 120 sau PR 239. Trước đó là 85, 110, 60, 120. Kiểm số nút là bốn, danh sách ba người còn lại và biên nhận không che cần, máu, trùm hay nút đánh.
- Thêm `--fall`, Kiếm tu có 12 HP đứng nguyên trong dải quét. Người gục thấy “Quỷ Môn quét dọc · Lướt ngang qua mép” sau 169 ms tính từ lúc bài thử nhận ra khung đã gục. Trưởng nhóm thấy “Gục” ở hàng đồng đội. Lượt trước PR 239 là 40 ms. Hai lần đo hiển thị chưa đủ để so tốc độ.
- Với `--party`, bốn nhân vật vào ải Đôi hộ đăng qua Tìm nhóm. Hai hệ Bày Trận bị chặn cho đúng một thông báo riêng với chữ KHIÊN. Ba người khác không nhận chữ đó. Hai thanh giữ nguyên máu. Không còn lời mời sẵn sàng treo sau khi vào phòng.

### Ba lớp trong bãi và phòng riêng

`HK_SHOW=1` với `tests/world/areaCombat.test.ts` in số đo. Hai mức đồ từ `fighter`, cùng ba cặp họ chiêu, hai hướng vào mỗi bãi. Bắt đầu cách tâm 10 m. Chờ đánh hết quái phục kích mới tính sạch bãi. Năm hộ pháp ở đây là năm **ải** theo vé Truyện, trong đó ải Đôi hộ đăng có hai địch. Bảng ghi giây trung bình. Cột Bãi lấy trung bình 9 bãi, cột ải theo thứ tự `expeditions`. Đo lại sau PR 239 với `areaPreview`. Một bot đi 324 lượt ở bãi và 90 lượt ở năm ải, mỗi lượt dùng nhân vật theo bộ và lớp trong bảng.

| Lớp | Bộ | Bãi | Lò 1 | Lò 2 | Điện 1 | Điện 2 | Điện 3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kiếm tu | Mới | 3,26 | 79,74 | 100,43 | 78,19 | 134,23 | 110,98 |
| Võ phu | Mới | 3,18 | 84,72 | 107,39 | 82,86 | 144,00 | 118,73 |
| Trận sư | Mới | 3,13 | 81,97 | 104,29 | 80,39 | 129,18 | 117,18 |
| Kiếm tu | Đã luyện | 2,72 | 69,53 | 88,83 | 67,83 | 117,37 | 97,17 |
| Võ phu | Đã luyện | 2,61 | 75,01 | 93,37 | 75,44 | 124,02 | 103,53 |
| Trận sư | Đã luyện | 2,82 | 72,37 | 92,30 | 75,50 | 111,81 | 103,72 |

Kết quả sau PR 239. `duels.table` dùng 24 lần ở mỗi cặp cự ly 1,7 / 4,5 / 8,5 m cùng mức tay. `value` ước lượng lợi thế từ chênh điểm khi hai bên biết chọn khoảng cách. Đơn vị là % cho lớp đứng trước. Có 1.944 trận mô phỏng, không dùng tỉ lệ đếm thắng trực tiếp. Mục tiêu hiện tại của `bouts-*.test.ts` xét **trung bình ba mức** trong khoảng 45–55%. Hai ô ở từng mức riêng nằm ngoài khoảng.

| Cặp | Mới | Quen | Giỏi | Trung bình |
| --- | --- | --- | --- | --- |
| Võ phu / Kiếm tu | 44,67 | 47,90 | 50,02 | 47,53 |
| Trận sư / Kiếm tu | 51,47 | 57,81 | 54,24 | 54,51 |
| Võ phu / Trận sư | 50,62 | 45,45 | 48,20 | 48,09 |

### Tu vi mỗi giờ

`node scripts/verify/world-balance.mjs --classes --preview --trips=60 --sizes=1`. Thử thêm `--spacing` và `--spacing --timing`. Mỗi lượt là một nhân vật mới 480 tu vi, 96 tro dùng hết cho `focus`, `link`, `sun`, thông thạo ba hệ bằng 0, `realm,classes`. Cùng 20 phút, cùng vị trí lệch quanh Bến, hạt `1234 + 701 × index + 13411 × trip` cho từng lớp và nhịp điều khiển 4–6 tick. Khác phép đo T11, không cộng dồn giữa hai lượt. Báo trung vị XP/giờ và phần trăm tương đối so với Kiếm tu. Mốc ±10% là mục tiêu nội bộ. Sau PR 239 đã lặp đủ 1.080 lượt, cả 18 ô của ba lớp giữ nguyên trung vị.

| Cách chơi | Tuyến | Kiếm tu | Võ phu | Trận sư |
| --- | --- | --- | --- | --- |
| Áp sát 0,6 m | Trúc | 996 | 999 (+0,30%) | 993 (−0,30%) |
| Áp sát 0,6 m | Chuông | 1044 | 1065 (+2,01%) | 960 (−8,05%) |
| Giữ cự ly `moves.hold` | Trúc | 990 | 972 (−1,82%) | 936 (−5,45%) |
| Giữ cự ly `moves.hold` | Chuông | 1050 | 1056 (+0,57%) | 939 (−10,57%) |
| Thêm điều kiện `moves.far` và còn tối đa 30 tick trước khi hết động tác | Trúc | 990 | 984 (−0,61%) | 969 (−2,12%) |
| Như trên | Chuông | 1050 | 1071 (+2,00%) | 939 (−10,57%) |

Cả ba lớp phá cổng 60/60 lần trong mỗi hàng Chuông. Kiếm tu và Trận sư mỗi lớp có một lần gục rồi trở lại trong mỗi hàng đó. Võ phu không gục. Không ai lỡ trở về. Khi tắt vùng, chạy riêng 24 lượt mỗi ô cho chênh lệch lớn nhất 6,41%.

**Chưa đạt khi Trận sư giữ cự ly ở Chuông.** (Đã đạt từ 30/12/2026, còn −7,71%, sau khi Bày Trận hồi 7 giây: [số đo](classes.md#thu-nhập-ở-thế-giới-mở).) Với `--spacing`, thời gian đi từ lúc gọi tới lúc phá cổng tập trung quanh 210 giây với Trận sư và 195 giây với Kiếm tu. Trên đường săn, Trận sư cũng mất nhiều thời gian hơn khi đã có địch trong 11 m. Thử riêng ưu tiên Hộ Hồn trong góc Nét phù hoặc tính thứ tự đích theo mép cổng trên 15 lượt giữ cự ly không làm thay đổi trung vị 939. Bỏ cả hai phương án. Giữ nguyên tầm chiêu, luật nhắm, chỉ số và phần thưởng. Chưa suy ra cần tăng sát thương cho Trận sư.

**Thử tìm nguyên nhân.** Giữ 12 hạt đầu, Kiếm tu và Trận sư trên tuyến Chuông, `--spacing`. Bỏ riêng nhịp hồi mới của cả tuyến cho 966/936 XP/h. Bỏ riêng vai trò thủ lĩnh cho 1.050/966. Ngắt che khi Hộ Hồn khựng hoặc khi bắt đầu lấy đà không nâng trung vị của Trận sư. Nếu chỉ tăng thời gian hồi Đèn ma từ 45 lên 50 giây, hai số còn 1.041/939. Nhưng mở rộng lên 14 hạt cùng ba lớp, Trận sư vẫn lệch −10,06% ở Chuông và −10,74% ở Trúc. Chạy 12 chuyến nối tiếp ở nhịp 50 giây, khi thua cổng một người thì hai tuyến lệch 12,34% XP. Khi gặp nhóm đi ngược, Trúc trống 11,09% ở một người và 15,76% ở bốn người. Đều vượt mục tiêu. Các thử nghiệm này thay từng điều kiện trên bản dựng tạm và không thay luật đã giao.

### Thời gian và chọn đích trên tuyến Chuông · Mac

Chạy `node scripts/verify/world-balance.mjs --classes --preview --sizes=1 --trips=60 --spacing --breakdown --log=chuong`. Thử thêm lượt bỏ `--spacing` và lượt giữ cự ly kèm `--timing`. Cả 18 trung vị của 1.080 chuyến khớp bảng trên. Ba lớp về kịp, lấy đủ 60 phần thưởng cổng trong từng nhóm 60 chuyến Chuông. Mỗi chuyến chốt đúng 1.200 giây và đếm đủ từng khoản tu vi.

Khi giữ cự ly, Trận sư nhận ít tu vi hơn Kiếm tu ở 60/60 cặp cùng hạt trên tuyến Chuông. Các số dưới đây là trung vị riêng từng cột, không cộng các trung vị để tính chênh lệch.

| Lớp | Tới cổng (s) | Gọi (s) | Đánh cổng khi sống (s) | Ở bãi (s) | Quái/phút ở bãi | Đổi đích còn hiện | Trong tầm (s) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Kiếm tu | 6,35 | 30 | 156,83 | 939,16 | 18,13 | 29,5 | 185,08 |
| Võ phu | 14,07 | 30 | 129,12 | 966,81 | 18,15 | 20 | 233,34 |
| Trận sư | 14,85 | 30 | 171,58 | 915,54 | 15,99 | 45,5 | 293,29 |

Máy chọn lại đích di chuyển mỗi 4–6 tick. “Đổi đích” chỉ tính khi mục tiêu cũ vẫn hiện và máy chọn mục tiêu khác. Đòn tự đánh và kỹ năng có thể nhắm mục tiêu khác với đường đi. “Trong tầm” so khoảng cách đến mục tiêu di chuyển với tầm bắt đầu đòn tự động của lớp. Thời gian ở bãi gồm lúc chưa có đích, mất đích giữa hai lần chọn, đi vào tầm và ở trong tầm. Ít thời gian tìm đích hơn (550,99 so với 642,65 giây) nhưng nhiều thời gian trong tầm hơn là lý do cần xem lại cách Trận sư đánh các nhóm quái.

Để tách ảnh hưởng theo từng cặp, nhân chênh lệch thời gian ở bãi với trung bình tốc độ hạ quái của hai bên và làm tương tự khi đổi vai hai đại lượng. Mỗi quái cho 1 tu vi và mỗi chuyến dài 1/3 giờ. Tính trung bình của 60 chênh lệch quy ra giờ cho Trận sư so với Kiếm tu.

| Cách chơi | Do thời gian ở bãi | Do số quái/phút | Ngoài bãi | Tổng trung bình |
| --- | ---: | ---: | ---: | ---: |
| Áp sát | −20,20 | −66,25 | +6,60 | −79,85 |
| Giữ cự ly | −28,16 | −99,49 | +10,60 | −117,05 |
| Giữ cự ly và canh chiêu | −30,61 | −96,69 | +7,65 | −119,65 |

Giữ mục tiêu ±10% trên **trung vị**. Chênh lệch ở hai cách giữ cự ly vẫn −10,57%. Phép tách theo trung bình cho thấy nhịp hạ quái ở bãi đóng góp nhiều nhất. Chưa xác định việc đổi đích gây ra chênh lệch. Khi thử với người, ghi riêng thời điểm đổi đích, số địch trúng mỗi lượt quét, thời gian né, thời điểm vỡ khiên và lúc cổng mở. Giữ nguyên chỉ số và phần thưởng.

### Đổi bên và đổi hạt khi đấu · Mac

`node scripts/verify/world-sparring.mjs --blocks=10` chạy trực tiếp luật đấu ở vùng thử. Mỗi khối dùng 24 trận cho từng ô cự ly 1,7 / 4,5 / 8,5 m, lặp lại với cùng hạt khi đổi chỗ hai lớp. Chín ô, ba cặp lớp, ba mức tay, hai bên xuất phát và mười khối cho 38.880 trận. Năm khối đầu khớp với lượt độc lập 19.440 trận. Không cộng gộp hai lượt. Cột gốc khớp đủ chín ô của bảng 1.944 trận khi dùng một khối và một bên xuất phát.

Bảng là **ước lượng lợi thế theo điểm** từ `duels.value`. Mỗi khối và mỗi bên xuất phát giải bài toán chọn cự ly riêng rồi mới lấy trung bình. Cột cuối đếm số khối có ước lượng sau đổi bên nằm ngoài 45–55%. Chưa có dữ liệu người chơi trong phép đo này.

| Cặp | Tay | Gốc (%) | Đứng trước (%) | Đổi bên (%) | Chung (%) | Ngoài dải / 10 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Võ phu / Kiếm tu | Mới | 44,67 | 45,04 | 43,88 | 44,46 | 5 |
| Võ phu / Kiếm tu | Quen | 47,90 | 52,91 | 51,64 | 52,28 | 1 |
| Võ phu / Kiếm tu | Đã luyện | 50,02 | 50,14 | 53,61 | 51,88 | 2 |
| Trận sư / Kiếm tu | Mới | 51,47 | 43,43 | 43,76 | 43,60 | 6 |
| Trận sư / Kiếm tu | Quen | 57,81 | 50,48 | 54,40 | 52,44 | 3 |
| Trận sư / Kiếm tu | Đã luyện | 54,24 | 54,52 | 56,88 | 55,70 | 5 |
| Võ phu / Trận sư | Mới | 50,62 | 54,83 | 52,29 | 53,56 | 3 |
| Võ phu / Trận sư | Quen | 45,45 | 47,80 | 46,43 | 47,11 | 3 |
| Võ phu / Trận sư | Đã luyện | 48,20 | 40,56 | 40,28 | 40,42 | 7 |

Trung bình ba mức lần lượt là 49,54%, 50,58% và 47,03%. Bốn ô riêng ngoài mục tiêu. Võ phu đã luyện gặp Trận sư thấp ở cả hai vị trí xuất phát. Ưu tiên thử cặp này với người thật, kiểm khả năng áp sát, chọn lúc dùng Song Kình và phá thế giữ cự ly. Chưa đổi luật hoặc chỉ số từ kết quả mô phỏng.
