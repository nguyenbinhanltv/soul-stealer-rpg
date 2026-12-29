# Hồn Kiếm · 12 mảng của thế giới mở

**Mốc kiểm 28/12/2026** · `74ad9a4` trên `codex/mmorpg-areas`, ghép `b85b949` với `origin/main` ở `021be1a`, đã có PR 234. Cột “trước” dưới đây cố định tại mốc này. [Bàn giao](tarae-handoff.md) ghi những gì đã chạy sau đó. [Khảo sát](area-surveys.md) và [bằng chứng](tarae-evidence.md) là ảnh chụp ở `ac2364c`. Mở lại các hàm bằng tên, đối chiếu từng nhận định với nhánh đã ghép. Số từ video kế thừa biên bản, chưa xem hay nghe lại video.

**Điện thoại.** Theo xác nhận của chủ dự án, chỉ chơi ngang. Kiểm chiến đấu ở 568×320 và 844×390. Ảnh dọc và số đo 390×844 cũ dùng tham khảo bố cục và hiệu năng, không thay lượt ngang.

**Đích** · Bốn người xa lạ ở Quỷ Môn, trong đó có một người dùng điện thoại với RTT 100 ms. Mỗi người chỉ được đồng đội yếu nhất, phân biệt trúng, bị đánh, né, đỡ, trúng khiên, và nói được lần sau sẽ làm gì khác. Kiểm lần nữa khi tắt tiếng, chuyển ảnh xám và giảm chuyển động. Nếu làm mất mực, ánh hồn, bóng dáng hoặc viền báo nguy, bỏ thay đổi dù chỉ số tốt lên. Luật hình ở [mục 2](tarae-master-prompt.md#2-bản-sắc-gốc-đã-khóa) luôn thắng.

## Cập nhật từ main sau mốc khảo sát

**Đọc kết quả tại nhánh thử.** Xem [T00 và T01 cùng biên bản kiểm](tarae-handoff.md) và [triển khai T02–T13](tarae-implementation.md). Các mục “trước”, “đích” và “hàng đợi” bên dưới giữ mốc thiết kế để đối chiếu. Mục tiêu chưa có phép đo hoặc chưa qua thử vẫn để mở.

**Cập nhật [PR 240](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/240) ở `12bd892`.** Chỉ bổ sung [rà soát cờ chưa mở](flag-review.md). Xem riêng các mục 04–06 khi thử Hành Khí, lời hẹn và sở trường qua đổi lớp. Các phép đo T13 kiểm tư thế, thu nhập và đường chơi của từng lớp. Chúng chưa xác nhận đã khắc phục các lỗi đó.

**Cập nhật [PR 239](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/239) ở `e4ded6d`.** Dùng bản này làm mốc tắt cho các phép đo mới. Giữ nguyên cấu hình triển khai. Các kết quả đã ghi cho `f5483cd` thuộc đợt trước.

| Phần đã thay đổi trên main | Cách ghép vào thử nghiệm |
| --- | --- |
| `Pose.look` là số ở ô 15, `Marks` đã gộp nét trên kiếm, bao và huy chương. | T08 giữ số nguyên, bùa ở ô 16 và nhận được dữ liệu cũ. Dùng chung lệnh vẽ của `Marks`. |
| `shelvedBy` đã chặn tháo món đang mặc ở lớp khác. `Confirm` đưa chi phí xuống chân bảng. | T13 giữ luật đó kể cả khi tắt. Khi bật, lời từ chối nêu lớp còn dùng. T08 so cả chỉ số tăng và giảm, kiểm xoay đi rồi quay lại mà không tốn thêm tro. |
| `Zone.heroStep`, `LocalMotion.riding` và bài tập mượn bộ đã có hành vi riêng. | T03 chỉ phát lại bước đi bộ tự điều khiển. Thú cưỡi, đánh thử, tự đi, đi săn tự động, đấu và phụ bản giữ quy tắc riêng. Công tắc của vùng truyền sang phòng tập. |
| Bộ phông không có đủ mũi tên, dấu ghi công và hình thoi. | Dùng chung nét vẽ `Mark` trên bảng và mặt vẽ cảnh, ghi hướng theo 8 góc, tách dấu ấn khỏi thanh máu trên cả màn xám. |
| `WorldEffects` có nét khắc, `WorldThreats` có dấu sàn, `Notes.hold` giữ tin ít khẩn khi trùm báo đòn. | T04, T05 và T07 giữ các tín hiệu này. Thử trên điện thoại ngang với chữ lớn và khi mở bảng. |
| `world-builds.mjs` đã tách `classes` khỏi phép đo sở trường, chạy bằng worker. `world-war.mjs` đã thử người dự bị. | T13 kiểm 21 cách ghép lớp trước khi đo. Chiến bang thử ba lớp trong đội hình lẫn ghế dự bị. |

**Mốc ghép `a28bfe0`** · [PR 238](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/238) ở `f5483cd` đã sửa Phi Kiếm của Kiếm tu khi gói tin bỏ qua lớp mặc định. Dùng cách đọc đó trong `WorldView` cả khi tắt thử. T06 vẫn điều khiển hai ô kiếm bay và trở về ở HUD.

**Mốc triển khai `fc4ebff`** · Đã gộp `origin/main` ở `580dd1c` trước khi chốt T00. [PR 235](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/235) đã làm Trận sư, [PR 236](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/236) đã mở các cặp giao đấu trong mã. Các nhận định cũ về hai lớp và giới hạn giao đấu ở mốc đầu được thay thế dưới đây. Ảnh trước T00 được chụp lại trên mốc này.

**Mốc kiểm lại `71258cc`** · Gộp tiếp `origin/main` ở `eb3c980`. [PR 237](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/237) đã đặt `WORLD_FEATURES=realm,classes` trong `deploy/k3s/app.yaml`. Cấu hình đó mở mười cảnh và ba lớp. Giao đấu, tự đi, sở trường và phụ bản vẫn cần cờ riêng. Đây là thông tin đọc từ Git. Không thay đổi triển khai hay xác nhận trạng thái máy chủ thật. `WORLD_AREA_PREVIEW` tiếp tục mặc định tắt.

| Thay đổi đã có trên main | Tác động tới kế hoạch |
| --- | --- |
| `WorldChange`, `WorldAdventure` và `World.tsx` đã có trang Lớp với xác nhận tại bia đá và lệnh `path:class:`. `tests/world/public.test.ts` kiểm lối vào theo bộ cờ triển khai. | T07 giữ lối vào Lớp và lời chờ đổi. T13 thử đổi qua lại, giữ trang bị và kho chiêu, dưới và từ 480 tu vi. Phân biệt ba ca `HK_FEATURES=realm,classes`, không có cờ và đầy đủ tính năng trong máy thử. |
| `opened = callings`, `figures` chọn `transu`, `WorldCalling` có ba lựa chọn, `BLOWS` có bút và trận. `WorldSeals` đã vẽ nét, vòng và nhịp đốt. | T05 kiểm cảnh báo nằm trên **cả** vòng bạn và nét mực đang có. T07 không thiết kế lại màn chọn lớp. T08 tính cả vũ khí bút. |
| `Zone.written`, `inscribe`, `burn` và `LocalMotion` đã xử lý lớp thứ ba. `WorldApp.feedback` đã tách tiếng bút và chỉ phát tiếng trận ở nhịp đầu. | T01 giữ `pulse`, `fade` và `chained`, thử hai hệ cùng trúng khiên. T03 giữ dự đoán động tác. T06 chỉ báo thiếu đích cho Kiếm tu và Võ phu. Trận sư có thể vẽ trước. |
| `Versus.action`, `Spar`, `bouts.ts` và `telegraph` đã tách PvP ba lớp với 300 HP và hình báo quạt/dải/vòng. | T00 phòng giao đấu theo vùng mẹ. T01 giữ nguyên đỡ, miễn trúng và tính điểm. T05 vẫn cần phân vai ánh địch. T13 thử ba cặp và chiến bang. [Kết quả bot](classes.md) có cặp giỏi chênh 60/40 dù trung bình nằm trong dải. Cần thử người thật. |
| `tests/world/seal.test.ts` đo thời gian đánh bãi và vệ, `tests/world/bouts*.test.ts` đo trung bình ba mức tay nghề, `world-seal.mjs` và `world-bouts.mjs` có thử trình duyệt. | T13 chuyển thành kiểm tương tác khi ghép toàn bộ kế hoạch. Chưa có chứng cứ XP/giờ ba lớp hay cân bằng từng mức. Các luật cổng, đóng góp, trang bị, thưởng và so sánh chưa đổi ở lần ghép này. |

## Một chuyến chơi 20 phút dự kiến

Kịch bản đích cho **cùng một Kiếm tu đã mở** Hồ, lò rèn và Điện Vọng Chuông, có sẵn hai bộ, vé tới cửa song vệ và quyền gọi Thạch Vệ. Ba bạn thử đến riêng. Dàn lịch cổng sắp gọi, Thạch Vệ sẵn sàng và cùng vùng. Các phút là mốc quan sát, không phải tốc độ mở khóa hay hứa hẹn thời gian xếp hàng. Nếu chết hoặc lỡ cổng, giữ nguyên kết quả và ghi thời điểm lệch.

| Phút | Việc làm và điều người chơi phải đọc được |
| --- | --- |
| 01 | Bến Đèn. Tắt tự đánh, tìm lối đi và thử cỡ chữ lớn. Giữa màn còn trống. |
| 02 | Vào hình nhân. Chém một nhát, phân biệt vệt lam của mình với đường son sắp quét. |
| 03 | Đỡ sớm, đỡ sát nhịp rồi lướt sát nhịp. Đọc được ba kết quả riêng và cửa phản công. |
| 04 | Rời Bến. Đi tuyến rừng, thử bấm chiêu hai khi chưa có đích rồi đánh một bãi. |
| 05 | Nhìn hai ô kiếm, nói ô nào sắp lên bậc. So một đòn thường và nhát ba vào kẻ nhẹ. |
| 06 | Gặp trưởng bãi, nhận ra ai được che chở. Đánh đúng nguồn che, tránh Đèn ma ngoài màn. |
| 07 | Có lời gọi Quỷ Môn ở xa. Ước lượng đường chạy khi `routes` tắt. |
| 08 | Tới cổng, nhập nhóm với ba người kia. Tắt bớt hiệu ứng bạn, vẫn đọc được vệt báo. |
| 09 | Mở bảng trong lúc có quét. Nhận ra nguy hiểm, đóng bảng, gọi đúng người yếu nhất. |
| 10 | Đập lớp cuối. Đọc công và phần của mình, nhìn thấy hệ quả dù thắng hay thua. |
| 11 | Chạy về theo tuyến đông, gặp phục kích và chọn có ghé bia phước hay đi tiếp. |
| 12 | Gọi Thạch Vệ. Đọc tên, nhận ra thế lấy đà bằng bóng dáng và tìm mép thoát. |
| 13 | Né cú rộng, đánh vào lúc hở. Thử dưới 30% máu, vẫn nhìn rõ cảnh báo. |
| 14 | Sang pha. Nếu ngã, đọc tên đòn và một cách tránh. Kiểm dấu cũ sau trận. |
| 15 | Trở về Bến. Xem món mới ở trên người và trên bạn, phân biệt bậc trong ảnh xám. |
| 16 | Tại lò, xem thử một đổi bộ tăng Lực nhưng giảm máu. Hủy và so lại ở xưởng. |
| 17 | Rời nhóm, tiếp tục một mình tới cửa hai Hộ đăng. Đọc đúng hai tên và hai mức máu. |
| 18 | Thử đánh khi đèn chưa mở, rồi chạm đủ hai đèn. Nghe khiên và đọc mục tiêu đúng lượt. |
| 19 | Đánh nhầm bên rồi đổi bên. Khi một con ngã, thanh còn lại theo đúng tên và máu. |
| 20 | Dừng ở chỗ an toàn. Kể lại vì sao mất máu, thời điểm phản đòn và một lựa chọn sẽ đổi. |

## Trước và sau

“Số đo” là lần chạy trên mốc trên, “tính” là suy ra từ luật hoặc dữ liệu lưu, “mục tiêu” là tiêu chí đề xuất. Chưa có kết quả sau ở thời điểm viết kế hoạch. Không dùng con số của video làm ngân sách máy hay luật chiến đấu.

| Phép kiểm | Trước | Sau mong muốn và cách bác bỏ |
| --- | --- | --- |
| Số đo · Quỷ Môn 1 người, 30 s | `medium` 1.802 khung, p95 99 lệnh, 18,0 ms. `low` 1.770 khung, 53 lệnh, 17,9 ms | T00 chặn vượt ngân sách kể cả lượt ngắn. Đo cả tắt lẫn bật cùng cảnh. |
| Số đo · 4 người, 30 s | `medium` 1.797 khung, 109 lệnh, 18,0 ms. `low` 1.801 khung, 61 lệnh, 18,0 ms | T01 không thêm lượt vẽ WebGL riêng cho HUD hay đổi màu. So p95 và ảnh cùng bố cục. |
| Số đo · 20 và 30 người, 30 s | 20 người p95 157/92 lệnh, 18,0/17,9 ms. 30 người 187/112 lệnh, 17,9/18,0 ms (`medium/low`). Mốc lịch sử 20 người trên M4 trong 300 s tới 172/108 lệnh | T00 cho phép 190/120 ở 20 và 230/145 ở 30, có dự phòng cho trận dài. Kiểm lại bằng trận dài. |
| Số đo · mô phỏng `pnpm verify:world:balance` | Cặp cùng cấp 1/2/4 người có 54/113/203 mẫu. XP/giờ rừng–cổng 936–1.020 / 867–921 / 807–819. Tro/giờ 237–246 / 216–219 / 189–192. Thời gian cổng 137,3 / 127,91 / 122,22 s | T10–11 giữ chênh theo cặp ≤10% XP và ≤15% tro kể cả lỡ cổng. Chạy lại cùng hạt giống, thêm lượt bỏ cổng thật. |
| Tính · `projection.missedGate` | Chênh XP 11,43 / 17,00 / 26,29% khi trừ phần thưởng trong phép chiếu. Chưa đo hành vi chạy hụt | Tách thời gian đi, thời gian chờ và phần được chia. Không dùng phép trừ thay cho lượt chơi. |
| Số đo · `pnpm verify:world:dungeons` | 16 hàng mô phỏng, Truyện 61–137 s, Hiểm có lượt tới 201 s | T01 giữ nguyên luật và kết quả bot. T09 đo riêng Thạch Vệ ngoài trời. |
| Tính · đường chạy | Từ 9 tâm bãi tới mép gọi cổng lần lượt 18,1 / 22,0 / 25,8 / 22,9 / 17,7 / 13,5 / 9,1 / 3,5 / 2,2 s. Từ Bến 19,5 s | T10 lấy p95 thời gian **chạy thực** của từng điểm xuất phát trước khi chốt. 26 s chỉ là cận dưới làm tròn của điểm xa nhất trong mẫu. |
| Tính · `sum(soundOf(n).build().length) / RATE` | 44 công thức, tổng 59,93 s trước giới hạn 60 s | T01 dùng lại một tiếng, không tăng tổng. T04 đo số tiếng thực và độ trễ độc lập. |
| Tính · `resolveHero` trên `freshHero` | Lực/Tốc/HP/Tư thế 100/100/120/30. `sun+cord` Lực 108, `sun+coal` 120,14. `mist+pearl` Tốc 113,32, HP 134, Tư thế 33 | T08 so giá trị sau làm mềm, cả dòng giảm, với cùng hàm và cùng quy tắc làm tròn. |
| Đọc mã · chiến đấu | 1 thanh cho 2 vệ, né thành ĐỠ, đánh khiên im, ánh trúng mang màu nguy, `drain` sống bằng 0 | T01 có 2 rồi 1 thanh, NÉ khác ĐỠ, KHIÊN kèm tiếng riêng, lam cho trúng, nhạt liên tục 30% → 0%. |

Chạy `pnpm build:world` và `pnpm build:world:web` trước các bài trình duyệt. Dùng `pnpm verify:world:profile --participants=4 --seconds=30`, thay số người cho từng lượt. Máy ghi mốc dùng Windows, RTX 3060 Ti, Chromium 153, 1280×720 và 390×844 DPR 1, PostgreSQL 18 tạm trên loopback thay container trong bộ chạy cục bộ. `low` là giả lập cảm ứng. p95 mỗi cột lấy riêng, không suy ra điện thoại thật. Tái tính đường bằng `(distance(c, places.gate) - 22) / 6.4` trong `src/world/shore.ts`, bỏ va chạm, ngựa và lướt. Đối chiếu [mục tiêu cân bằng nội bộ](expansion-balance.md) và [lượt đo lịch sử](playtest.md).


## Kiểm lại 12 mảng ở mốc đầu `74ad9a4`

Các đường dẫn tính từ gốc repo. “Đã có” gồm cả việc đã xong từ trước PR 234. “Cũ” là điều cần bỏ hoặc thu hẹp. “Còn” dẫn tới việc trong hàng đợi. Chỉ tính mã đã ghép. Hai phiên về nhân vật và thử gameplay tiếp tục độc lập.

| Mảng | Đã có hoặc nhận định cũ | Còn đúng, nơi sửa và phép kiểm |
| --- | --- | --- |
| UI Hub | `src/ui/World.tsx` (`pageOf`, `ways`, `localActions`) đã lọc lối vào. `WorldEntry`, `WorldCalling` có chọn lớp và thử đòn. `WorldView.draw` hiện tên, thoi và thanh 42×4 của bạn gần trong tầm 23 m nếu đủ chỗ. `Member` mang máu. `.boss` đã thuộc `SOLID`. | `.hud[inert]` mờ hết dưới bảng. `WorldApp.release` nhả điều khiển, trận vẫn chạy, tiếng/rung còn. Thiếu danh sách cố định, phóng chữ và đổi phím trong `WorldSettings`. `foes[0]` bỏ sót vệ thứ hai. T01 kiểm 2→1, T07 mở bảng khi bị đánh. `world-pages.mjs` kiểm 20 cỡ, chỉ một tập con có phóng 1,2×. `world-compare.mjs` so kiểu, vẫn cần soi ảnh. |
| VFX | `src/render/worldEffects.ts` đã có cung, tia lửa, đường bay, hồn, dấu và `WorldFists`. Tia trúng đọc `e.hurt` đúng. `telegraph` và `threatened` cùng quạt hoặc dải 8×3. Đèn ma khóa người trong 13 m, vòng 1,25 m chỉ đánh dấu đích. Không có viên đạn bay để né dọc đường. | `WorldView.receive` chọn `HOSTILE_COLOR` cho mọi `hit` cục bộ. `setWarning` có thể đổi màu nguy. Giao đấu còn dùng ánh bạn. `crestHue` trong `merits.ts` khác `FAMILY_COLORS`. Sương `#958696` / `#b0dbe9` cố định. Chưa có bộ nét chiến đấu `Strokes`, `Inks`, `Clear`. T01 sửa ánh. T05 so đường viền với luật và tách địch trong giao đấu. |
| SFX | `src/engine/WorldApp.ts` xếp gần/xa, mình trước, lọc trùng theo tiếng mỗi gói, xa trên 12 m bị loại, người khác nhân 0,34. `Soundscape.effect` có thời gian nghỉ và `CROWD` 24, tiếng ưu tiên được miễn. Độ nhỏ của đỡ chưa đo. | `setVolumes(0, …)` hai chỗ, thiếu `sound.update`. Chưa báo từ `Pose.warn`, thiếu phân biệt hai kết quả cổng và điều chỉnh âm người khác. T01 nối tiếng kim loại có sẵn. T04 đo từ gói đến phát thực, T12 đo nhạc và khoảng nghỉ. |
| Animation | Đọc danh sách `animations` trong GLB. `vophu` 17 clip gồm 8 riêng, `ronin` 30. `Zone.shape/cut`, `thirds` và `clipOf` đã phân `slash_3n` / `slash_3w` thành `thrust` / `whirl` khi bật `classes`. Dự đoán ban đầu còn dùng nhịp chung. | `husk/wisp/brute` có `hurt/stagger/death` nhưng chưa dùng đủ. `warden` dùng thường xuyên 4/18, có `spawn/stagger/death`, thiếu `hurt`. `gate` không clip. `Zone.visible` bỏ khi HP 0, `Interest.frame` gửi xóa. `WorldActor.pose` tiết giảm cập nhật xa. T02 kiểm ngã đúng một lần. `Zone.heroStep` đệm chém 12 tick, chiêu hai 30, lướt 0. T03 kiểm hủy theo tick. |
| Lớp | `src/world/callings.ts`, `voice` và `WorldActor.wear` đã tách Kiếm tu 120/30 và Võ phu 140/40, bộ quyền, găng, lời, màn thử. `changeCalling` có lưu `shelves`, điều kiện `realm` + `classes` và luật đổi. `opened` chỉ hai lớp, giao đấu vẫn giới hạn trên mốc này. | `seal` 105/24 còn dùng `blade` ở đây. Đã có việc riêng về Trận sư và giao đấu trên các nhánh khác. Không chép đè. T13 chỉ tích hợp sau khi thống nhất `moves`, dây tin và thử hồi quy. `fist.test.ts` so tỉ lệ trung bình thời gian đánh bãi và năm vệ, không đo XP/giờ. |
| Tài nguyên | `bladeTier` cho ô I tại 12/36, II tại 24/48. `Zone.resolve`, `heroStep` xử lý hồn và về Bến. `cast` chỉ đặt hồi 3,5 s khi có đích. `ward` của Trấn Lộ đã có, khác Bày Trận. | `turn` và `chase` dài 4 s, `WorldView` chỉ chuyển một trường hợp `turn` của Võ phu sang `effects.stance`, không đọc `frame.chase`. Kiếm vẫn quay, thiếu báo hụt đích. T06 thử hiện từng ô, một gợi ý ưu tiên, kiểm mọi trạng thái khi tắt âm. |
| Va chạm | `Zone.land` đã ngắt `warn` của Đèn ma khi đâm. `guardAt` bù trễ tối đa 6 tick. `strike` dùng hết đỡ, đặt lại `lastSlash` cho lần sau. Hai đòn cùng tick vẫn nguy. `LocalMotion.receive` sửa vị trí, không phát lại toàn bộ lệnh. | Chưa tách thân, khựng và lùi, ngắt đòn chưa trả dáng. Hình vung và tiếng còn chờ gói. `Encounter.damage` gộp khiên, sai lượt và không hợp lệ vào 0. `Zone.strike` phát `parry` thiếu `amount` cho cả né và băng. `Practice` nhận né bằng chính dấu này. T01 kiểm tín hiệu đúng người, T02–03 đo với nhiều người. |
| Sự kiện | `Zone.gateStep` đếm người sống ngoài chuyến tự đi trong 22 m, gọi 15 s, đánh 240 s, nghỉ 240 s. `layerHP` chốt 2.100 × số người 1–20 mỗi lớp. `gateRank` xét đóng góp theo nhịp, thắng đủ 60/12 hoặc muộn 20/4. `quest` và bản đồ còn chỉ đường ở xa. | HUD gần 25 m, thiếu báo đúng lúc cho cả vùng. Ba lớp chung kiểu, `endGate` thua trắng, kết quả chưa để dấu. T10 thử có/mất kết nối, đến muộn, thắng/thua, không nhân đôi thưởng và không cần `routes`. |
| Tuyến | `shore.ts` có 9 bãi, 4 con/bãi. 8 bãi cùng thành phần, bãi 6 thay một `husk` bằng `brute` 220 HP. `updateCamps` có bù mật độ, hồi thường 75 s và tránh sát chân người. Quãng thẳng 1→6 là 7,7 / 6,0 / 6,5 / 6,0 / 5,2 s. 7→8→9→6 là 5,9 / 9,3 / 11,6 s. | Không thể suy mọi đoạn đều 5–8 s hay tuyến chắc chắn trống. T11 đo giây không còn đích khả dụng khi đang săn. Thiếu trưởng bãi, phục kích và bia. `aegis` cần đồng bọn, trúc không chắn tia của Đèn ma. Giữ vị trí bãi. |
| Trùm | `Zone.summon` chốt 4.600 HP, tới 20 chỗ, không giới hạn thời gian đánh, nghỉ 300 s. `Encounter` đã có năm cơ chế, HP ×(1 + 0,9 × (n−1)), khóa mốc máu, song vệ `alternate` cách 75/40 tick đơn/nhóm. Cũ khi gọi tất cả giống nhau. | Thạch Vệ chỉ một quạt bán kính 5 m, nửa góc 1,85 rad, `windup` 40 tick như đòn ngắn. Phụ bản còn dùng ít mẫu đòn. T09 đo 1/4/8/20, giữ điều kiện ghi công và `warden-clean`. Bỏ 64/17 s thiếu kịch bản tái lập. |
| Đồ | `build.ts` → `schoolBuild` có luật trang bị, cộng hưởng và làm mềm. `patterns` có 6×5, `BambooInlay` và găng đã có biểu hiện trên người. Mệnh đề mọi món đều vô hình đã cũ. | Chưa có dấu riêng cho từng món. `WorldPanels.Forge` nói “+10 tư thế” trong trường hợp cộng tỉ lệ, 30 thành 33. T08 kiểm mô tả khớp hai bộ, T11 gắn quyết định đồ với vòng săn, giữ chỉ số xác định. |
| So sánh | `WorldWorkshop.describe` đã có Lực, Tốc, HP ở bước xác nhận sau khi chọn. `resolveHero` đã tính được bộ thử. | Lò còn thiếu xem trước. Xưởng thiếu Tư thế và tác động ghép bộ. T08 dùng bản sao hai bộ, thẻ chung trước khi bấm, đọc được giảm trong ảnh xám, hủy không ghi gì. |


## Phản biện nguồn và các con số

Đã mở lại nguồn trước khi giữ ngưỡng. Chỉ các hướng dẫn được dẫn ngay cạnh số mới là khuyến nghị bên ngoài, có phạm vi cụ thể. Mọi tiêu chí còn lại trong kế hoạch là **mục tiêu nội bộ cần thử**. Loại khỏi nghiệm thu các ngưỡng khác trong `area-surveys.md` chưa có dữ liệu, kể cả khi bài cùng chủ đề có đường dẫn. Không suy ra “chuẩn MMORPG” chung từ một trò chơi.

- **UI Hub.** [XAG 101](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/101) đo chiều cao ký tự từ nét trên đến nét dưới, 18 px ở PC 1080p hoặc điện thoại 100 DPI, phóng đến 200% mà vẫn đọc đủ. Không gán cứng `font-size: 18px` cho mọi thiết bị. [XAG 102](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/102) hỗ trợ 4,5:1 cho chữ thường và thông tin quan trọng, 3:1 cho chữ lớn hoặc bất hoạt, xét nền khó nhất. [XAG 103](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103) yêu cầu thêm dấu ngoài màu. [FFXIV](https://na.finalfantasyxiv.com/uiguide/know/know-hud/hud-name.html) ẩn nhóm khi solo, [GW2](https://www.guildwars2.com/en/news/a-fresh-start-the-new-player-experience-in-guild-wars-2/) mở dần tính năng. 1 s tìm bạn yếu nhất, kiểm cửa phút 1/10/60 và số lần bấm đều là thiết kế thử. Video UI-01 đo hộp 8,7% ở 720p, không áp làm trần. Viền thấy ở 29,4%, mất ở 30,1%, không suy ra ngưỡng chính xác.
- **VFX.** [FFXIV](https://na.finalfantasyxiv.com/uiguide/faq/faq-other/setting_bteffect.html) có ba chế độ hiển thị. [Riot](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) nhấn mạnh khớp vùng trúng và thứ bậc thị giác. Thử sai lệch mép ≤10% bán kính, đỉnh sáng trong 25% đầu, so mặt nạ cảnh báo ở cùng tick qua ba mức. Không đòi toàn ảnh giống nhau. [XAG 118](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/118) xét đồng thời tần số khoảng 3 lần/s, diện tích khoảng 20%, thay đổi độ chói khoảng 10%, đỏ bão hòa và chuỗi kéo dài. Chỉ đếm số lần không chứng minh an toàn.
- **SFX.** [EVE](https://www.eveonline.com/news/view/sound-prioritization) hỗ trợ ưu tiên theo người nghe, [XAG 105](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/105) hỗ trợ điều chỉnh âm và mono. Giữ 24 tiếng như đề xuất ngân sách, phải dành chỗ cho nguy cấp. 50 ms từ `Pose.warn`, 33 ms đồng bộ và 9/10 đoạn nhạc là thử nghiệm. Bỏ việc lấy ngưỡng phát sóng [BT.1359](https://www.itu.int/rec/R-REC-BT.1359/en) làm độ trễ game. Chưa dùng số LUFS và dBTP trong khảo sát làm điều kiện duyệt khi chưa xác nhận quy trình đo đầu ra theo [H.872](https://www.itu.int/epublications/publication/itu-t-h-872-2024-10-safe-listening-for-video-gameplay-and-esports).
- **Animation.** [Phân tích đòn của địch](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3) dùng thời gian phản ứng trong ngữ cảnh riêng. [Combat Canceled](https://www.gamedeveloper.com/game-platforms/combat-canceled-i-god-of-war-i-action-game-design) giải thích hủy đòn. Thử đoán 8/10 bóng dáng, phản ứng trong 2 khung sau xác nhận, đệm 100 ms, trượt chân dưới 5 cm và còn 550 ms ở RTT 180 ms. Không dùng 240 ms làm hằng số cho mọi người.
- **Lớp.** 4/5 người nói đúng sau 5 phút, XP/giờ trong 10% so Kiếm tu là mục tiêu sản phẩm. So cùng cấp, hạt giống và chiến thuật. `0.9–1.1` trong `tests/world/fist.test.ts` chỉ kiểm trung bình thời gian, không thay phép đo XP. Không suy ra mốc mở chiêu 20 phút từ thể loại.
- **Tài nguyên.** [Monk](https://na.finalfantasyxiv.com/jobguide/monk/) tích và dùng Chakra. [Dạng gọn](https://na.finalfantasyxiv.com/blog/002175.html) là ví dụ, không ấn định 44 px hoặc 20% thời gian đầy. Thử đứng yên 10 s không được **thưởng chủ động** khi không làm gì, để hồi chiêu thường vẫn trôi. Một gợi ý tại một thời điểm. Bỏ con số tăng 13–25% chưa tái lập.
- **Va chạm.** [New World](https://www.newworld.com/en-us/game/releases/season-of-opportunity) nêu ví dụ 2–3 lần khựng cận chiến và đặt lại sau 2 s không bị đánh. [Riot](https://www.riotgames.com/en/news/peeking-valorants-netcode) mô tả dự đoán và phát lại. T02 thử thời gian đứng vững 1/1,3 s theo sân hồ, đo trên từng địch. T03 thử vung trong 1 khung tại nhịp tay, đính chính vị trí ≤0,15 m ở RTT 100 ms. Chỉ máy chủ quyết định trúng.
- **Sự kiện.** [FFXIV 4.0](https://na.finalfantasyxiv.com/lodestone/topics/detail/8937c86379b2124393409732025dac57f23839bc) có lợi ích riêng theo đóng góp kể cả khi thất bại ở một số FATE. [FFXIV 7.5](https://na.finalfantasyxiv.com/lodestone/topics/detail/07320affa7e0fcd9685afcbe54fbf55405b6d822/) xét người gần khi tính máu. [GW2](https://www.guildwars2.com/en/the-game/dynamic-events/) minh họa hệ quả. [Diablo IV](https://news.blizzard.com/en-us/article/24092662/diablo-iv-patch-notes-1-0-1-2) có lịch báo trước riêng. Phần thua 20/4 bằng 1/3 thắng đủ, dấu hiện trong 10 s kéo dài 60 s, giới hạn lệch thời lượng 35% và thời gian gọi theo đường chạy đều là giả định của Hồn Kiếm.
- **Tuyến.** [Bài trình bày của Michael Booth](https://www.readkong.com/page/the-ai-systems-of-left-4-dead-michael-booth-valve-9664541) cho nghỉ 30–45 s hoặc đến khi đi đủ xa trong một ngữ cảnh khác. Tự thử trung vị giữa trận 5–15 s, trần 45 s, trống toàn tuyến ≤10% đơn và ≤15% nhóm bốn. Không coi 22%/13% cũ là số đo lại. Bia 45–60 s là thử nghiệm. Mốc XP/tro lấy từ [thiết kế trong repo](expansion-balance.md).
- **Trùm.** [Lost Ark](https://www.playlostark.com/en-us/game/guide/guardian-raid-guide) nêu hạn 20 phút. [Phản ứng đơn giản](https://ki.infil.net/reaction.html) không cho thời gian né một quạt. Thử hạ trong 60–180 s, báo `0,5 + max(0, r − 2) / 6,4` giây nếu xuất phát cách tâm 2 m, đi thẳng ra rìa. Với 5 m là 0,969 s, làm tròn lên 59 tick. Đo lại cả né ngang, đứng sát tâm và mạng trễ. Thử lặp đòn gốc hai lần, thêm tối đa hai điều mỗi pha, lời khi ngã trong 2 s.
- **Đồ.** [Blizzard](https://news.blizzard.com/en-us/article/24077223/galvanize-your-legend-in-season-4-loot-reborn) giảm lượng đồ, không đặt 1 quyết định/10 phút. Thử mốc đó với người chơi. Theo [luật cân bằng](expansion-balance.md), tính `1 − thời gian +9 / thời gian +0` cùng mục tiêu, tối đa 12% quái, 10% trùm, 0% PvP.
- **So sánh.** [Baymard](https://baymard.com/research-articles/user-friendly-comparison-tools) ủng hộ nhấn khác biệt. [XAG 103](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103) ủng hộ dấu và hình. Đặt bộ đang mặc bên trái, hiện mọi dòng giảm, thử 5/5 người đọc đúng ảnh xám là quyết định nội bộ. Không dựa vào bài Diablo III không xác nhận được.


## Hàng đợi đề xuất

Mọi thay đổi chạy thử theo vùng, mặc định tắt. Các tên dưới đây mô tả phạm vi từng việc. #242 tập hợp gameplay, #243 bổ sung công cụ kiểm thử và tài liệu. Tách phần ảnh và phần luật ở T02 để kiểm được cái nào đổi nhịp. Giữ mã `pulse` và `fade` từ phiên nhân vật, ghi hạt giống và log để phiên thử gameplay có thể đối chiếu.

| Mã | Cỡ | Sau | Giao và điều kiện kết thúc |
| --- | --- | --- | --- |
| T00 | S | — | Công tắc từ máy chủ, giới hạn vẽ và số đo trước. |
| T01 | S | T00 | Ánh, né, hai thanh, khiên và máu yếu. Không thay sát thương, thưởng hay hồi. |
| T02 | M | T01 | Phản ứng, tách thân, ngã và tan. Khóa khống chế trên đích chung. |
| T03 | M | T01, T02 | Bảng hủy, đệm lướt, hình và tiếng tại nhịp tay. Đo RTT 0/100/180 ms, không nhân đôi khi gói về. |
| T04 | M | T01 | Báo ngoài màn, ưu tiên âm, hướng và chữ. Thử tắt từng nhóm tiếng, sống còn không bị nuốt. |
| T05 | M | T02, T04 | Dùng lại mực và sương theo mùa, họ kiếm, phân biệt giao đấu và ba mức cho bạn. Kiểm mặt nạ cảnh báo, nhấp nháy và p95. |
| T06 | M | T03, PR 235 | Hiện `turn/chase`, kiếm đi/về, rút hồi Song Kình có trần mỗi vòng. Chốt trần sau thử cân bằng. |
| T07 | M | T01, T04 | Bảng giữ máu/nguy, nhóm cố định, cỡ chữ và lối vào Bến. So 20 cỡ, ảnh xám và ca mở bảng giữa trận. |
| T08 | M | T01 | Dùng chung thẻ `resolveHero` ở lò/xưởng, sửa lời ghép bộ, thêm dấu đồ bằng tài sản sẵn có. |
| T09 | L | T02, T04, T05, T07 | Thạch Vệ đổi theo số người, báo rộng, hai pha, tên bằng bút và lời khi ngã. Chốt máu theo lượt tham gia, test phụ bản dùng chung `windup`. |
| T10 | M | T04, T07 | Gọi cổng cả vùng, lời khi lỡ, phần thua có điều kiện và dấu theo kết quả. Kiểm biên nhận lặp. |
| T11 | M | T02, T08, T10 | Một trưởng bãi, ổ phục kích, bia phước mỗi tuyến. So đường rỗng, XP và tro cả khi bỏ cổng. |
| T12 | M | T04, T09, T10 | Nhạc hiện có, khoảng nghỉ và âm lượng riêng. Thử chuyển trận, mất tiêu điểm, tắt tiếng. |
| T13 | M | T06, T08, T09, T11 | **Đã có PR 235–237.** Kiểm tương tác ba lớp, đổi lớp tại bia đá, ghép đội, giao đấu, cả khi tắt `classes` và đọc dữ liệu cũ. |

| Lớp | Giỏi nhất theo thiết kế | Kém nhất | Không làm được bằng chiêu hai |
| --- | --- | --- | --- |
| Kiếm tu | Chọn đích xa, chia hai kiếm | Bám áp sát bằng chính chiêu | Đưa thân tới đích |
| Võ phu | Lao sát, nối hai kình | Với đích quá 6,3 m | Phóng hai kiếm tới 17 m |
| Trận sư | Vẽ trước và giữ vùng, đánh từ xa bằng Nét phù | Địch rời vòng trước nhịp đốt | Lao theo đích như Song Kình |

## Ba PR đầu

**Chung cho từng PR** · Viết bài thử luật, thấy lỗi đúng lý do rồi mới sửa. Chạy `pnpm typecheck`, `pnpm test`, dựng hai bản world, chụp cùng cảnh bằng `node scripts/verify/world-scenes.mjs` và so bảng bằng `node scripts/verify/world-compare.mjs`. Lưu log và ảnh riêng trước/sau trong `artifacts/`. Kiểm màu nguy thay thế, ảnh xám, giảm chuyển động, mất tiếng, màn hẹp, bốn người và RTT 100 ms. Ghi rõ phần chưa làm. Khi quay lại, bỏ tên vùng khỏi biến môi trường và khởi động lại máy chủ thử. Không biến lượt bật cờ thành dữ liệu nhân vật.

### T00 · Phân vùng và giới hạn vẽ

1. Đọc `WORLD_AREA_PREVIEW` tại `server/world/main.ts`. Chỉ nhận danh sách `shore`, `lake` ngăn bằng dấu phẩy. Thiếu, rỗng, sai tên hoặc `all` thì tắt. Độc lập với `WORLD_FEATURES` và `WORLD_PREVIEW_IDS`. Không thêm cấu hình triển khai.
2. `WorldGame.launch(area)` tạo `Boot` cho `Region` kể cả khi khởi động lại. Vùng mới và vùng từ checkpoint đều đọc cùng cờ lúc khởi động. Phòng, luyện tập và giao đấu theo vùng quản lý, kể cả khi dùng địa hình khác. `Frame` chỉ mang dấu bật khi cần, không lưu vào ảnh chụp, hồ sơ hay nhận từ trình duyệt.
3. Test mặc định, một vùng, cả hai, lỗi gõ, hai người khác cờ nhân vật, phục hồi và rời vùng bật sang vùng tắt. Giải mã khung nhị phân, xác nhận tắt không thêm trường nào. Không dùng kịch bản phục hồi hạ tầng.
4. `scripts/verify/world-profile.mjs` đo p95 của tổng các lệnh `draw*` trên khung thực ở cổng. Với `n` người, đề xuất `110 + 4n` cho `medium` và `70 + ceil(2,5n)` cho `low`. Đây là trần hồi quy có dự phòng theo mẫu, không phải giới hạn GPU. Sát ngưỡng bằng thì qua, vượt một lệnh thì trả mã lỗi kể cả lượt ngắn. Log ngưỡng và kết quả riêng. Giữ kiểm thời gian p95 20/33,3 ms từ 300 s và lượt chỉ đo vào vùng. Test 1/4/20/30 người và hai mức. Không sửa `budgets.mjs` của sân hồ.

### T01 · Năm phản hồi, cùng luật cũ

- Tách quyết định màu và chữ khỏi vòng vẽ để thử bảng chân trị. `WorldView.receive` lấy ánh trúng từ bảng màu lạnh. `hit.hurt` vẫn dùng `HOSTILE_COLOR` hiện thời. Bỏ qua ánh cục bộ cho `remote`. Phân biệt né của người với vỡ băng tại nguồn. Giữ dấu `parry` mà bài luyện đọc. Đỡ thường, phản theo lớp và né có chữ khác nhau.
- `Encounter.damage` chỉ báo chặn với đích sống có khiên đóng hoặc sai lượt song vệ. Lọc người thật sự đánh hợp lệ như luật ghi công. Gộp nhiều nhát của cùng người trên cùng đích. Lần thử trình duyệt ghi hai kiếm tới cách nhau 4 tick do khác tốc độ, chữ chồng nhau. Chọn khoảng cách tối thiểu 10 tick giữa hai thông báo trên cặp đó để hai lần chạm của Song Kình vẫn tách riêng. Đây là lựa chọn nội bộ. Không báo nhầm cho người đứng xem, vắng mặt, đích đã chết, sát thương bị chặn bởi sàn HP hoặc giảm sát thương cổng. Nối mã mới ở cuối, thử khứ hồi `wire.ts`. Không phát chữ và tiếng hai lần vì cùng nhịp. Thử kiếm tới 17 m và tắt âm.
- `World.tsx` giữ khung `.boss`, nhãn theo tên `Pose`, khóa bằng `id`, thanh mỗi vệ độc lập. Còn một con thì giữ đúng tên/máu của nó. So với một trùm thường, Thạch Vệ, cổng và giao đấu. `WorldView.draw` dùng `feedback.drain` và làm dịu có sẵn. Mục tiêu khi sống `1,4 × max(0, 0,3 − hp/max)`, 30% → 0, 15% → 0,21, chết vẫn 0,85. So hai chiều khi hồi. Đây là lựa chọn theo sân hồ và yêu cầu 30%.
- Chạy `pnpm verify:world:dungeons`, `node scripts/verify/world-fights.mjs` ở `palace:1`, `pnpm verify:world:pages`, `pnpm verify:world:profile`, `pnpm verify:world:response` và `pnpm verify:world:weak`. Bổ sung ca thật chụp song vệ, khiên, hình nhân, đỡ/né và HP thấp. So mã lỗi, gói, chữ, tiếng và bố cục. Bài đo độ trễ hiện chỉ đánh hình nhân.

### T02 · Phản ứng của quái

- Trước tiên kiểm sự kiện theo từng đích. Đánh nhẹ phát `hurt` không đổi luật, nặng có `stagger`, trùm và cổng không bị đẩy, không xóa `warn` âm thầm. Giữ `pierce` ngắt Đèn ma. Tách một lần trúng và nhiều người cùng đánh khỏi thời gian đứng vững theo `id`. Thử 60/78 tick đứng vững sau phản ứng. Chạy 1/4/20 người cùng nhịp, so phần thời gian khóa khi luôn có đòn đủ điều kiện. Nếu chênh quá 5 điểm phần trăm, điều tra trước khi chỉnh số.
- Giải tách theo thứ tự ổn định ở `Zone`, khóa chân trùm, tránh vật chắn, không đưa đích qua biên hay vào chỗ an toàn. Khi HP về 0, nhận một dấu chết, ngừng chọn mục tiêu ngay. `WorldActor` giữ bóng cục bộ đủ cho `death`, mực, tro và hồn, rồi giải phóng. Không kéo dài thời điểm rơi thưởng. Khi về vùng hoặc đích sống lại không được thấy xác cũ.
- Trước mã phải điền lại hồ sơ dưới đây cho từng phản ứng đã chọn, nhất là thời gian giữ, đẩy và hủy. Test thứ tự cùng tick, gói trễ/lặp, đổi vùng, ra tầm, hồi sinh và giảm chuyển động. Chạy `pnpm verify:world:balance`, `pnpm verify:world:dungeons`, `tests/world/fist.test.ts` cùng profile và ảnh bãi đông. Không đưa T02 vào T01.


## Hồ sơ trước khi viết mã T01

`HZ = 60`. Các nhịp là tick máy chủ, tính với Tốc 100. T01 thay thông tin phản hồi, giữ nguyên vùng trúng, nhịp, phản ứng, hồn, `guardAt` và `halt`. Thời gian vẽ tính theo giây để máy 30/60 fps cùng đọc được. T00 không động đòn.

| Mục | Chém, quyền và chiêu hai | Đòn đến, đỡ và lướt |
| --- | --- | --- |
| Lúc dùng | Kiếm tu/Võ phu bấm chém hoặc tự tiếp cận, chọn chiêu hai khi có đích và hồi xong | Quái, hình nhân hoặc vệ đủ tầm giơ đòn. Bấm chém theo nhịp nguy để đỡ hoặc lướt |
| Nhịp và hủy | Kiếm 24/24/31 trúng +8/8/11. Quyền 22/22/30 trúng +7/7/10. Hồi là phần còn lại. Kiếm bay bắt đầu ngay, dáng 18, hết đạn sau 60. Song Kình dài 30, chạm +12/+22. Lướt khi sẵn hoặc đỡ hợp lệ có thể ngắt từ tick đầu, nhát/đấm tới hạn được xử lý trước hủy. Kiếm đã bay vẫn đi | `windup` quạt 40, Đèn ma 50, cổng 60. Đỡ khi còn ≤0,28 s, giữ 19 tick, chuẩn ≤7 hoặc 9 có chuyên tâm. Lướt 12, miễn trúng 18, né chuẩn ≤11 từ lúc đi nếu `cool` cho phép. Không đỡ cổng. Giữ hồi và chuyển dáng theo `Zone.strike` |
| Vùng | `shape`, `targets`, `strikes` từ thân, nửa góc 1,3 rad, hẹp 0,65 hoặc tròn π. Kiếm 3/4/3,24 m, quyền 2,4/3,2/2,6 m. Tầm gọi 17/6,3 m. Song Kình lao ≤5 m, xét lại đích mỗi chạm | `threatened` / `telegraph` theo tâm địch, hướng đã khóa. Tia chỉ nhắm một người. Khiên từ `Encounter` tại vệ, không suy đoán từ hình |
| Tài nguyên | Chiêu hai hồi 210 tick, không đích thì không tiêu. Không thưởng công cho khiên | Né chuẩn làm mới lướt, mở `chase` 4 s và khóa thưởng né 6 s. Không thêm thanh |
| Phản ứng và hình | Nhẹ/nặng giữ luật, chưa có trưởng bãi, trùm không lùi. Dùng tia và ánh sẵn có 0,18 s khoảng 11 khung 60 Hz, không thêm nét `brush.glb`. Ánh lam dưới cảnh báo | Giữ ánh nguy động cho mất máu. Không đổi viền/camera. Chỉ dùng `drain` hậu kỳ theo HP và `damp` sẵn có |
| Tiếng | Giữ `slash`, `volley`, `cut`, trượt chỉ có tiếng vung. Khiên dùng tiếng kim loại `pierce` hạ cao độ, không dùng chung khóa `catch` | Giữ `dash`, `catch` và `hurt`. Chưa có báo trước theo `warn`, chuyển T04 |
| HUD | KHIÊN tại đích hoặc trong vùng nhìn, cùng nhịp chữ 0,56 s khoảng 34 khung. Không hiện −0. Hai thanh khi cả hai còn sống | NÉ / ĐỠ / phản theo `voice` trong 0,32 s khoảng 19 khung. Băng không được nhận là né. Khi máu hồi qua ngưỡng, màu trở về bình thường |
| Ca khó | Bốn người, người quan sát không nghe khiên của bạn. RTT 100 ms không tự đoán kết quả. Văn bản đọc được khi tắt âm, trên màn hẹp và khi tắt chớp | Không nhầm né với đỡ ở hình nhân, không nuốt rung do trùng tiếng. Kiểm cảnh báo đỏ và vàng, hồi sinh và đổi vùng |
| Đáp đúng, sai và lời ngã dự kiến | Mở đèn, chọn đúng vệ, tránh đánh mãi bên còn chắn. Nhắc “Chạm đủ đèn rồi đánh theo tên đang gọi” | Ra khỏi quạt hoặc lướt đúng lúc, đừng lùi dọc vệt cổng. Nhắc “Quỷ Môn quét dọc · Lướt ngang qua mép”. Lời ngã để T09 |

### Bổ sung hồ sơ T01 cho Trận sư trên `fc4ebff`

- **Nét phù.** Dùng thường hoặc tự đánh, nhịp và hủy như Kiếm tu ở trên. `Zone.written` chọn một đích trong 7 m, lực ×0,8. Nét ba đâm dài 8,5 m, nửa rộng 0,8 m hoặc nở quanh đích bán kính 2,4/2,6 m. Giữ `WorldSeals` và cao độ `swing` ×1,45.
- **Bày Trận.** Thay phóng kiếm, lấy đích trong 10 m, đặt ở chân, đón trước 3,4 m hoặc vẽ trước mặt 5 m khi trống. Dáng `inscribe` 30 tick, hồi 480. Vòng bán kính 3 m đã đặt vẫn chạy sau hủy dáng. Nổ +24 tick rồi mỗi 60, tổng 8 nhịp hoặc 12 cạnh Trấn Lộ với cùng tổng lực. Bày lại hoặc chết thì tan. Đâm chỉ ngắt Đèn ma ở nhịp đầu. Không đổi phản ứng địch hay thưởng. Giữ `cast` ×0,72 và âm nhịp đầu. Chữ và ánh như bảng trên, cùng nhịp hai hệ vào một khiên chỉ báo một lần.
- **Ca kiểm.** Chơi nhóm bốn và màn hẹp ở RTT 100 ms. Tắt âm và giảm chớp vẫn biết khiên nào chặn. Trong PvP, dùng `threatened` cho vòng báo 40 tick, chỉ nổ một lần. Rời vòng đã khóa để tránh, đừng đứng lại ở tâm. Dự kiến lời ngã “Bày Trận · Bước qua mép vòng sau khi nó dừng”. Không sửa giao đấu trong T01.

## Năm quyết định của chủ dự án

| Câu hỏi | Mặc định để lập kế hoạch |
| --- | --- |
| Đưa cảm giác đánh mới ra bản đang chạy ngay? | Chỉ thử ở máy phát triển, sau công tắc mặc định tắt. |
| Tài nguyên lớp có là thanh thứ hai? | Không thêm thanh, chỉ hồi chiêu, ô kiếm và vòng trận. |
| Thua Quỷ Môn có phần nhỏ? | Có, thử 20 XP và 4 tro cho người đủ đóng góp, bằng mức tới muộn. |
| Bật nhạc thế giới mở? | Có, T12 thử âm lượng riêng. Máy chủ công khai giữ nguyên cấu hình. |
| Dấu không trúng đòn cũ khi Thạch Vệ khó hơn? | Giữ nguyên dấu cũ, ghi thêm phiên bản cho dấu mới. |
