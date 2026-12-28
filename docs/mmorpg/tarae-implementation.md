# Hồn Kiếm · Triển khai thế giới mở T02–T13

Cơ sở `f9aae11` sau T01. Chỉ thử trên `codex/mmorpg-areas`, sau `WORLD_AREA_PREVIEW`. Mốc dừng T01 đã được chủ dự án mở rộng cho cả hàng đợi. Trên điện thoại chỉ chơi ngang. Màn dọc phục vụ lời nhắc xoay và quay lại trận, không nghiệm thu chơi dọc. Các con số dưới đây là lựa chọn nội bộ để thử. Giữ [luật hình](tarae-master-prompt.md#2-bản-sắc-gốc-đã-khóa), [kế hoạch](tarae-plan.md) và năm mặc định trên máy thử.

## T02 · Nhận đòn và tan

| Tình huống | Tín hiệu và luật | Cách bác bỏ |
| --- | --- | --- |
| Nhẹ | Mỗi đích dùng `hurt` 10 tick, có thể bước tiếp, không hủy đòn. Nghỉ 60 tick trước phản ứng nhẹ tiếp theo, cho phép nhát nặng kết chuỗi. | Khựng làm mất đòn đã báo hoặc đổi hồi chiêu. |
| Nặng | Nhát ba, phá hoặc phản hoàn hảo cho `stagger` 14 tick. Lùi tối đa 0,36 m, quái nặng 0,18 m. Nghỉ 78 tick. Cùng tick chọn một nhát nặng theo lực và mã người. | Khóa tăng theo số người đánh, dồn qua tảng đá, vùng an toàn hoặc bờ băng. |
| Đang báo | Không khựng, không đổi tâm đòn. Giữ đâm ngắt Đèn ma theo luật có sẵn. Hình nhân, trùm, cổng và PvP không nhận đẩy. | Viền báo di chuyển hoặc mất vô cớ. |
| Ngã | Máy chủ bỏ đích và xét thưởng ngay. Máy khách giữ riêng dáng ngã, tan theo vật liệu mực và hồn trong 0,65 giây, rút ngắn khi giảm chuyển động. | Hiện lại thân cũ sau khi đổi cảnh, hồi sinh hoặc mất tầm. |

Mọi trường hợp dùng lại tiếng trúng và chữ sát thương. Không thêm nút hoặc chi phí. Ca 1/4/20 người dùng cùng đích và nhịp. Kiểm thêm bằng một Kiếm tu ở bãi, góc nhìn cố định, mức thấp và màn ngang 568×320.

## T03 · Nhịp ra tay

| Hành động | Hủy và xác nhận | Tín hiệu |
| --- | --- | --- |
| Lướt | Đệm tối đa 6 tick trước khi hết hồi hoặc hết lướt. Thi hành đúng tick được phép, ngắt nhát chưa chạm và dừng Song Kình. Không đổi thời gian bất tử hay hồi. Mất phiên, chết, đổi vùng hủy lệnh chờ. | Dáng lướt và vệt như cũ. |
| Đỡ | Giữ `guardAt` và `perfect`. Không đỡ lùi sau tick trúng. Đòn đã trúng cùng tick không bị xóa. | Chỉ báo kết quả sau xác nhận. |
| Chém, quyền, bút | Tại `SLASH.hitAt` của dáng đang phát, báo cung và tiếng vung đúng một lần. Sửa hướng theo xác nhận nếu chưa ra tay. Khi bị hủy không dự đoán số, trúng hay thưởng. | Nhát ba đã trúng nhích cả điểm nhìn và camera theo hướng đòn trong 0,14 giây. Tắt rung hoặc giảm chuyển động thì giữ yên. |

Giữ nguyên tầm và tư thế ba lớp, không dự đoán kỹ năng vùng và kết quả PvP. Kiểm gói đến trước, sau và trùng, đổi vùng, mở bảng, rời mạng, lướt sớm 6 và 7 tick.

**Gửi lần nhấn đầu.** Ở vùng thử đang kết nối, `InputController.press` báo ngay cho `WorldApp` nếu chưa có lệnh trong khung và người chơi vừa bấm chém hoặc đỡ. `sendControls` gửi kèm hướng cần lúc đó. Khung sau vẫn lấy mẫu để nhận lúc nhả, không phát đòn thứ hai khi giữ nút. Giữ cách lấy mẫu cũ trong đấu tay đôi, đánh thử, khi dùng hàng đợi chính xác, khi đã có lệnh khác hoặc tắt cờ. Hai ca tay chạm và bàn phím trong `inputEdge.test.ts` trượt trước khi sửa. Tại RTT 180 ms, dao động 0, cùng 24 đòn trên Hình nhân, số lệnh đến muộn giảm từ 12 còn 10, số lần đỡ hoàn hảo từ 0 lên 2. Đây là mẫu nhỏ. Không đổi thứ tự xét đòn hoặc cửa đỡ ở máy chủ.

## T04 · Hướng nguy và phân tiếng

Dùng `threatened` với chính người nghe, gói `aimed` và phe đấu. Một lần nghe cho từng đòn còn hiệu lực. Dùng lại `warn`, đưa nguồn sang trái hoặc phải và cho chữ cùng dấu hướng nếu ở ngoài màn. Không báo hộ người khác bị Đèn ma khóa. Lặp khung, hủy cảnh, đổi khu hoặc hết hạn không được phát bù.

Ngân sách thử 24 tiếng hiệu ứng. Dành bốn chỗ cuối cho nguy cấp, tám chỗ trước đó cho mình và tín hiệu trận. Âm lượng bạn không được tắt cảnh báo của mình. Phân biệt tiếng gọi, thắng và hết giờ ở cổng, giữ chữ khi tắt tiếng. Trên điện thoại thử ngang, loa đơn và tắt âm riêng.

## T05 · Nét mực và phe

Ở cổng, một vòng Trận sư chồng lên đòn quét. Người chơi cần thấy mép dải nguy và vẫn nhận ra vùng của đồng đội. Giữ nguyên hình do `telegraph` xác định, đưa lớp cảnh báo lên sau nét, lóe và vòng, nhưng trước chữ. Triệt bớt ánh ngay khi có nguy. Lấy nét từ `brush.glb`, dùng nét quét khi kiếm đã phóng và dấu nhỏ trên đích đã xác nhận. Không vẽ đường đạn cho Đèn ma.

Thứ tự chọn màu là nguy theo phe rồi tới họ chiêu trong `FAMILY_COLORS`. Huy hiệu trong sổ giữ màu riêng. Không suy phe từ khoảng cách hoặc coi cả đồng đội là đối thủ. Ba mức của bạn chỉ giảm trang trí. Thử hai đội đứng trùng chỗ, cảnh báo vàng, cả đường truyền nén lẫn JSON, và so số lệnh vẽ khi tắt/bật.

## T06 · Hai ô và cơ hội sau đỡ, né

Kiếm tu đọc hai ô từ chính `WorldBlades`. Kiếm có thể đang quay về khi chiêu vẫn hồi. Cửa sổ đỡ chuẩn dùng Tá Lực ở nhát tay thứ ba, né chuẩn cho Tĩnh Thủy và có thể mở Truy Ảnh nếu đích cũ còn trong tầm. Chỉ nêu một cơ hội dùng được. Hồn mở lần lượt ô I/II/I/II ở 12/24/36/48. Không thêm thanh.

Thử rút 6 tick mỗi cú đấm tay thật sự gây sát thương, tối đa 18 tick trong một lần hồi 210 tick. Một cú đánh nhiều mục tiêu được tính một lần. Không thưởng vung hụt, khiên, tự đánh, hình nhân hay chính Song Kình. Tái sử dụng hoặc hồi sinh xóa bộ đếm. Đổi bộ không làm mới trần. Không thay nhịp PvP. Kiếm và quyền báo thiếu đích trong 1,2 giây, Trận sư giữ luật đặt vòng tự do. Mẫu 3.000 HP đứng yên, tự bấm, cả hai lượt dùng 17 lần, thời gian 57 giây tắt và 54,33 giây bật. Mức này còn cần thử người thật.

Ca trình duyệt thất bại trước sửa đã phát hiện `pack` lược `calling` mặc định nhưng `WorldView` lại yêu cầu giá trị `sword` tường minh. Nhánh thử khôi phục cả hai kiếm trên mô hình và đọc trạng thái từng ô, giữ nguyên cách đóng gói.

## T07 · Bến và bảng đang mở

Giữ nút tên đích và phím tương tác cũ khi đứng ngay giữa Bến. Ghim tay, việc đang làm và giao tranh được ưu tiên. Nếu chưa có `routes`, mở bản đồ với chỉ dẫn đi tay. Lối vào Lớp vẫn ở nhật ký và bia đá. Không thêm phím chiến đấu.

Khi có nhóm, giữ thứ tự ba đồng đội dưới hàng công cụ. Tên, máu, dấu ! và vị trí dựa vào `Member`, không suy từ danh sách quái. Khi mở bảng thay HUD bằng dòng máu, mũi tên và lời cảnh báo trong đầu bảng. Dòng không nhận chạm. Khi mất kết nối không để máu cũ trông như số trực tiếp. Thử phóng chữ ở 568×320, 844×390 và 20 cỡ của bài bảng, kể cả xoay máy và đọc tên dài.

**Tên đồng đội trên nền sáng.** `world-hub.mjs` đọc hai đầu dải mực của `.world-crew`, ghép mỗi đầu lên trắng, lấy nền sáng hơn rồi đo ba màu chữ thật. Không tính bóng của chữ. Với độ đậm ban đầu 0,68, tỉ lệ ngà / đỏ son / vàng là 5,72 / 3,43 / 5,50. Đỏ son không đạt mốc thử 4,5:1. Tăng riêng đầu nhạt lên 0,78. Ở 568×320 và 844×390, Chromium 153 và WebKit 27.2 cùng cho 8,46 / 5,07 / 8,13. Phép đo này không thay cho thử toàn bộ chữ trên địa hình có tuyết.

## T08 · Xem trước ở lò và xưởng

Lò sao chép hai bản của cùng phiên bản nhân vật, áp `craft` lên bản sau. Xưởng áp `work` với nguyên giá, số phôi, nét khắc và phiên bản món. Cả hai dùng `WorldCompare`, đọc số thực từ `resolveHero`, kể cả chỉ số giảm và phần vượt ngưỡng. Đổi phiên bản, gục hoặc rời lò làm mất xác nhận cũ. Máy chủ vẫn tính lại điều kiện và trừ đúng trong giao dịch cũ.

Với 480 tu vi và 60 tro có thể lấy Nhật kiếm để tăng lực, hoặc Vũ kiếm để đánh nhanh hơn. Từ 1.200 tu vi, 120 tro mở Bùa lửa hoặc Ngọc trai. Ví dụ đổi Ngọc trai lấy Bùa lửa khi đang cầm Vũ kiếm sẽ được lực nhưng mất tốc, 14 HP và 3 tư thế ở bộ cơ bản. Có thể giữ đồ hoặc đổi lại món đã mở miễn phí. Hình tách khỏi chỉ số. Nét ở bao kiếm, dây và vòng chân dùng bảng màu cũ. Ở gần khi yên, một hoặc hai nét bên trái chỉ Nhật/Vũ, hạt bên phải chỉ Ngọc/Bùa. Không thêm vật liệu, lượt rơi hoặc cách cộng sức mạnh.

Đo Kiếm tu đánh thường trên cùng đích đứng yên, +0 → +9 cả hai món. Ba loại quái giữ số nhịp, Thạch Vệ 89,217 → 85,267 giây (−4,43%), `Spar` 27,233 giây cả hai lần. Đây là thử riêng phần đồ. Bài `world-gear.mjs` so thẻ, hủy, biên nhận, máy đồng đội, ảnh xám 568×320 và thiếu một phôi.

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

Mỗi hàng dùng 60 chuyến liên tiếp cho từng bên. Thắng và lỡ chạy với `--sizes=1,2,4`, thua và gặp ngược với `--sizes=1,4`, mỗi lượt có `--preview --trips=60`, `--routes=paired` mặc định và `--scenario` tương ứng. Đầu chuỗi dùng Kiếm tu mới ở Bến, ghép hạt `1234 + 701 × index + 13411 × trip` cho phần thưởng. Trong 1.440 cặp cùng vị trí và chuyến có 1.291 cặp cùng cấp để so XP và tro. Thời gian và đường đi dùng toàn bộ 2.880 lượt nhân vật chính, không cộng người đi ngược. Các hàng có thể trùng chuyến Trúc khi chỉ thay cách vào cổng ở Chuông.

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

**Kiếm tu, Võ phu, Trận sư.** Giữ ba lớp từ PR 235–237. PR 238 ở `f5483cd` đã sửa Phi Kiếm khi hình nhân vật không mang trường `calling`. Từ `a28bfe0` dùng cách đọc đó cả khi tắt vùng. Hai ô tiến trình bay và trở về của T06 vẫn theo công tắc.

- Trên màn ngang 568×320, `node scripts/verify/world-switch.mjs` kiểm đổi ý trước khi xác nhận, rời bia bằng luồng di chuyển, máy chủ từ chối lệnh khi đi xa và hủy xác nhận khi nhận cờ giao tranh. Phần giao tranh dùng phát lại `combat: true` ở máy khách. Đổi tự do ở 479, đúng 480 bắt đầu chờ 30 ngày, người cũ được chọn lần đầu. Thử `--realm`, `--none`, lặp ba trường hợp với `--off`. Khi tắt lớp, vẫn giữ lớp đã lưu và dùng bộ kiếm dự phòng.
- Trước sửa, Kiếm tu đeo bản khắc `r1` +1, chuyển sang Trận sư, đeo món gốc rồi vẫn có thể tháo mất bản khắc của Kiếm tu. `shelvedBy` chỉ khóa bản đang đeo trên bộ đã lưu. Tháo khỏi bộ đó thì được phép nấu như cũ. `Region` tự đặt `Site.areaPreview`. `WorldWorkshop` nói tên lớp đang dùng, `work` từ chối cả lệnh gửi thẳng. `node scripts/verify/world-shelves.mjs` kiểm nút tháo và so toàn bộ nhân vật lưu trong cơ sở dữ liệu trước và sau lệnh bị từ chối. `tests/world/areaCallings.test.ts` kiểm ô đồ, số dư, thông thạo và dữ liệu sau khi đổi lại. `--before` và `--off` vẫn cho phép hành vi cũ. Nên xem xét sửa riêng ngoài thử nghiệm trước khi dùng chung tính năng lớp và xưởng.
- `world-war.mjs --classes` đi từ đăng ký hai bang, giữ đèn, bỏ cuộc tới ghi kết quả. Bốn trình duyệt dùng Kiếm tu và Trận sư đối đầu Võ phu và Trận sư. Mỗi người 300 HP. Kiểm mã lớp trong `world_match`, chỉ ghi một trận và một bên nhận cờ. Đây là kiểm đường đi của dữ liệu và thao tác. Kết quả bỏ cuộc không đo cân bằng chiến bang.
- Khi ở cổng, giữa màn hình chỉ cách phá ấn. Người không mang hệ Phá được hướng dẫn chờ mở rồi đánh ba lần. Khung trái cho biết nhịp này đã có công hay chưa và lúc sắp hết hạn. Ở Điện, bỏ riêng lời mời xác nhận đã cũ sau khi vào phòng. Thu gọn phần chữ phụ trong trận ở điện thoại ngang thấp, giữ chỗ cho biên nhận, thanh máu và cần di chuyển.

### Bốn người ở điện thoại ngang

`node scripts/verify/world-feedback.mjs --gate` tạo bốn tài khoản, mời từng người qua Đồng hành và điều khiển bằng cảm ứng trong Chromium. Thêm 50 ms mỗi chiều vào WebSocket, không giả lập thất lạc hay dao động. Trưởng nhóm là Trận sư dùng 568×320, chất lượng thấp, tắt tiếng, ảnh xám, báo nguy vàng, giảm chớp và rung. Ba người còn lại dùng 844×390.

- Một Kiếm tu bước sang bên khỏi dải quét bằng cần di chuyển. Bốn người đi hết ba ấn, mỗi người được ghi 14 nhịp. Cả bốn nhận `full`, từ 480 lên 540 tu vi và từ 0 lên 12 tro. HP cuối của Trận sư, Kiếm tu, Võ phu, Kiếm tu lần lượt là 85, 110, 60, 120. Kiểm số nút là bốn, danh sách ba người còn lại và biên nhận không che cần, máu, trùm hay nút đánh.
- Thêm `--fall`, Kiếm tu có 12 HP đứng nguyên trong dải quét. Người gục thấy “Quỷ Môn quét dọc · Lướt ngang qua mép” sau 40 ms tính từ lúc bài thử nhận ra khung đã gục. Trưởng nhóm thấy “Gục” ở hàng đồng đội. Đây là một lần đo hiển thị.
- Với `--party`, bốn nhân vật vào ải Đôi hộ đăng qua Tìm nhóm. Hai hệ Bày Trận bị chặn cho đúng một thông báo riêng với chữ KHIÊN. Ba người khác không nhận chữ đó. Hai thanh giữ nguyên máu. Không còn lời mời sẵn sàng treo sau khi vào phòng.

### Ba lớp trong bãi và phòng riêng

`HK_SHOW=1` với `tests/world/areaCombat.test.ts` in số đo. Hai mức đồ từ `fighter`, cùng ba cặp họ chiêu, hai hướng vào mỗi bãi. Bắt đầu cách tâm 10 m. Chờ đánh hết quái phục kích mới tính sạch bãi. Năm hộ pháp ở đây là năm **ải** theo vé Truyện, trong đó ải Đôi hộ đăng có hai địch. Bảng ghi giây trung bình. Cột Bãi lấy trung bình 9 bãi, cột ải theo thứ tự `expeditions`. Kết quả dưới đây là bot một người với `areaPreview`.

| Lớp | Bộ | Bãi | Lò 1 | Lò 2 | Điện 1 | Điện 2 | Điện 3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kiếm tu | Mới | 3,26 | 79,74 | 100,43 | 77,29 | 134,23 | 110,98 |
| Võ phu | Mới | 3,18 | 84,72 | 107,39 | 83,15 | 144,00 | 118,58 |
| Trận sư | Mới | 3,13 | 81,97 | 104,29 | 80,93 | 129,18 | 114,50 |
| Kiếm tu | Đã luyện | 2,72 | 69,53 | 88,83 | 68,04 | 117,37 | 97,17 |
| Võ phu | Đã luyện | 2,61 | 75,01 | 93,37 | 73,23 | 124,02 | 103,66 |
| Trận sư | Đã luyện | 2,82 | 72,37 | 92,30 | 71,26 | 111,81 | 101,24 |

`duels.table` dùng 24 lần ở mỗi cặp cự ly 1,7 / 4,5 / 8,5 m cùng mức tay. `value` ước lượng lợi thế từ chênh điểm khi hai bên biết chọn khoảng cách. Đơn vị là % cho lớp đứng trước. Có 1.944 trận mô phỏng, không dùng tỉ lệ đếm thắng trực tiếp. Mục tiêu hiện tại của `bouts.test.ts` xét **trung bình ba mức** trong khoảng 45–55%. Hai ô ở từng mức riêng nằm ngoài khoảng.

| Cặp | Mới | Quen | Giỏi | Trung bình |
| --- | --- | --- | --- | --- |
| Võ phu / Kiếm tu | 44,67 | 47,90 | 50,02 | 47,53 |
| Trận sư / Kiếm tu | 51,47 | 57,81 | 54,24 | 54,51 |
| Võ phu / Trận sư | 50,62 | 45,45 | 48,20 | 48,09 |

### Tu vi mỗi giờ

`node scripts/verify/world-balance.mjs --classes --preview --trips=60 --sizes=1`. Thử thêm `--spacing` và `--spacing --timing`. Mỗi lượt là một nhân vật mới 480 tu vi, 96 tro dùng hết cho `focus`, `link`, `sun`, thông thạo ba hệ bằng 0, `realm,classes`. Cùng 20 phút, cùng vị trí lệch quanh Bến, hạt `1234 + 701 × index + 13411 × trip` cho từng lớp và nhịp điều khiển 4–6 tick. Khác phép đo T11, không cộng dồn giữa hai lượt. Báo trung vị XP/giờ và phần trăm tương đối so với Kiếm tu. Mốc ±10% là mục tiêu nội bộ.

| Cách chơi | Tuyến | Kiếm tu | Võ phu | Trận sư |
| --- | --- | --- | --- | --- |
| Áp sát 0,6 m | Trúc | 996 | 999 (+0,30%) | 993 (−0,30%) |
| Áp sát 0,6 m | Chuông | 1044 | 1065 (+2,01%) | 960 (−8,05%) |
| Giữ cự ly `moves.hold` | Trúc | 990 | 972 (−1,82%) | 936 (−5,45%) |
| Giữ cự ly `moves.hold` | Chuông | 1050 | 1056 (+0,57%) | 939 (−10,57%) |
| Thêm điều kiện `moves.far` và còn tối đa 30 tick trước khi hết động tác | Trúc | 990 | 984 (−0,61%) | 969 (−2,12%) |
| Như trên | Chuông | 1050 | 1071 (+2,00%) | 939 (−10,57%) |

Cả ba lớp phá cổng 60/60 lần trong mỗi hàng Chuông. Kiếm tu và Trận sư mỗi lớp có một lần gục rồi trở lại trong mỗi hàng đó. Võ phu không gục. Không ai lỡ trở về. Khi tắt vùng, chạy riêng 24 lượt mỗi ô cho chênh lệch lớn nhất 6,41%.

**Chưa đạt khi Trận sư giữ cự ly ở Chuông.** Với `--spacing`, thời gian đi từ lúc gọi tới lúc phá cổng tập trung quanh 210 giây với Trận sư và 195 giây với Kiếm tu. Trên đường săn, Trận sư cũng mất nhiều thời gian hơn khi đã có địch trong 11 m. Thử riêng ưu tiên Hộ Hồn trong góc Nét phù hoặc tính thứ tự đích theo mép cổng trên 15 lượt giữ cự ly không làm thay đổi trung vị 939. Bỏ cả hai phương án. Giữ nguyên tầm chiêu, luật nhắm, chỉ số và phần thưởng. Chưa suy ra cần tăng sát thương cho Trận sư.
