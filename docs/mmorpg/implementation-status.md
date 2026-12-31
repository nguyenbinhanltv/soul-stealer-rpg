# Hồn Kiếm · Trạng thái triển khai thực tế

Đợt kiểm trên Mac từ 28/12/2026, nhánh `codex/world-handoff-repairs`. Đọc cùng [bàn giao](handoff.md), [tiêu chí](expansion-delivery.md) và [tám lỗi sau cờ](flag-review.md).

**Phạm vi thử nội bộ hiện tại.** Đếm 40 mã E01–34 và V01–06 ở bảng bên dưới, mỗi mã tính một lần. Có 27 mã hoàn tất, 7 mã còn thiếu bằng chứng hoặc chưa đạt, 5 mã cần điều kiện bên ngoài và 1 mã chưa làm. E09 chỉ tính đăng nhập, liên kết và bảo toàn dữ liệu. E13 dùng mốc 5 phút. Phần Nhẹ chân của E12 đã chốt, Lưỡi rộng ở bãi đông đã có luật mới và số đo. E27 đạt các tình huống mã nguồn, chưa có bốn máy thật.

**Từ 30–31/12/2026.** Nền và sáu nhóm đã mở trên trang thật, gồm `account`, `arena`, bốn chiêu, truyện, phụ bản, `arts`, thú, tự săn và ải săn ([bàn giao](handoff.md)). `ranked`, `season`, `guild`, `market` còn đóng. Chủ dự án bỏ yêu cầu sao lưu ngoài máy chủ, đã thử một điện thoại thật và chơi thử, và để việc đo sức chứa lại sau. Các số 27, 7, 5, 1 ở trên vẫn là số của đợt rà 28/12.

**Mốc đối chiếu cũ.** Bảng số dưới đây chép kết quả của `codex/world-open-criteria` trước các thay đổi phạm vi. Khi đó 375/399 tiêu chí đạt, 24 còn mở. Bảng tổng hợp không gắn từng dòng trong 399 tiêu chí với mã cụ thể. Vì vậy không cộng số nhóm vừa xử lý vào 375 hay tính phần bỏ khỏi phạm vi là một ca đã qua.

| Nhóm | Trước đợt rà | Sau đợt rà cũ | Tổng |
| --- | ---: | ---: | ---: |
| E01–08 | 51 | 63 | 69 |
| E09–14 | 52 | 60 | 64 |
| E15–22 | 69 | 78 | 80 |
| E23–34 | 61 | 77 | 85 |
| V01–06 và giao diện | 57 | 97 | 101 |

- **DONE**: mọi tiêu chí của mã đó đều có mã và bài thử.
- **PARTIAL**: chơi được, còn thiếu phần ghi bên cạnh.
- **BLOCKED**: cần người, thiết bị hoặc quyền bên ngoài.
- **MISSING**: chưa làm.

| Mã | Trạng thái | Còn thiếu |
| --- | --- | --- |
| E01 | DONE | Số đo và ảnh của ba hồ sơ mẫu nằm ở [phục hồi và số đo](expansion-recovery.md#so-do) |
| E02 | BLOCKED | Sao lưu định kỳ ngoài nút: chủ dự án quyết ngày 30/12/2026 không cần, nên không còn ai làm. Phục hồi trên cùng máy và quay lại bản đang chạy thật đã qua |
| E03 | DONE | |
| E04 | DONE | |
| E05 | DONE | |
| E06 | DONE | |
| E07 | DONE | |
| E08 | PARTIAL | 4.254/7.300 buổi 10 phút chưa mở mốc dài hạn mới, chuỗi tối đa 12. Trong số đó 3.330 đạt mục tiêu tu vi ghi ở Việc kế. Còn 924 không đạt cả hai, chuỗi tối đa 5. Cần người thử đánh giá tiến trình và độ rõ của cảnh báo trên điện thoại |
| E09 | DONE | Trong phạm vi thử nội bộ. Đăng nhập Google thật do chủ dự án thử ngày 28/12. Giữ dữ liệu và liên kết cũ. [Mất Google](operations.md#mat-tai-khoan) chưa có quy trình trao lại nhân vật |
| E10, E11 | DONE | |
| E12 | PARTIAL | Nhẹ chân chỉ thưởng né chuẩn, đổi 5 HP. Lưỡi rộng +8% tầm quét, +3% sát thương khi trúng từ ba địch, −5% khi trúng ít hơn. Lưỡi rộng [đạt ở cả bốn cấu hình](expansion-balance.md#luoi-rong). Nhẹ chân vượt giới hạn 0,1 điểm máu khi không có `stature` |
| E13 | DONE | Hồi điểm nghề sau 300 giây theo tài khoản. Bài kiểm thử tại giây 90 và ngay sát mốc 300 |
| E14 | DONE | |
| E15 | DONE | |
| E16 | DONE | |
| E17 | DONE | |
| E18 | PARTIAL | Mô phỏng: người săn tay giữ trung bình 98–100% số quái cạnh một hoặc hai chuyến tự săn. Chưa đo với người thật |
| E19, E20 | DONE | Bot thắng cả năm trận bằng phím trong trình duyệt. Chưa có người chơi thử |
| E21 | PARTIAL | Hoàn tất với bốn người thật |
| E22 | DONE | |
| E23 | BLOCKED | Người trực thật |
| E24 | BLOCKED | Kênh chữ, chờ có người kiểm duyệt |
| E25 | DONE | |
| E26 | PARTIAL | Mẫu trận thật đủ lớn. Võ Đài mở từ 31/12/2026, `ranked` chờ 30 trận giữa người thật |
| E27 | DONE | Hiệp, người thay và giữ chỗ đã có. Chưa thử trên bốn thiết bị thật |
| E28–30 | DONE | |
| E31 | PARTIAL | Nơi nhận báo động do người vận hành chọn. Đối soát hằng ngày, cân đối từng loại hàng và bù hàng giao sai đã có |
| E32 | BLOCKED | Người tự nguyện và máy thật. Ngày 30/12/2026 chủ dự án đã thử một điện thoại thật và chơi thử, không ghi số |
| E33 | BLOCKED | T14 dừng theo yêu cầu, đo sức chứa để sau (30/12/2026). Phần sao lưu ngoài nút của T16 đã bỏ |
| E34 | MISSING | Chờ E21, E27 và E33 trước khi xét raid tám người và đấu bang 4v4 |
| V01–03 | DONE | |
| V04 | PARTIAL | Người chơi thật |
| V05 | DONE | |
| V06 | DONE | |

## Mới trong đợt này

| Phần | Vì sao | Tệp |
| --- | --- | --- |
| Nhịp phụ bản | Thủ lĩnh gục sau 10–44 giây, cho 2.600–5.600 tu vi/giờ so với săn khoảng 1.000. Nay 741–1.108 khi máy chơi chuẩn, không ải nào đứng riêng vượt 1.116. Khiên dựng lại, cơ quan đổi chỗ | `server/world/encounter.ts`, `scripts/verify/world-dungeons.mjs` |
| Điểm lưu 72 giờ | Hạn 24 giờ làm người chơi 10 phút mỗi tối mất điểm lưu và không xong chương VI. Thay con số 24 giờ trong kế hoạch | `src/world/runs.ts` |
| Mốc tùy chọn, dấu ghi công | Có trong thiết kế, chưa có mã. Mốc 12.600 tới 108.000, trang sau Quy Chân, không tăng sức mạnh | `src/world/merits.ts` |
| Việc kế | Gợi ý theo phiên 10/20/40/60 phút, dùng chung cho dòng đích sau khi đủ công thức | `src/world/agenda.ts` |
| Đèn trên nước | Mô phỏng một năm còn 45.000 tro không có chỗ tiêu ở nhịp 40 phút, nay còn khoảng 17.000 | `src/world/heritage.ts`, `src/render/shore.ts` |
| Phân trang | Danh bạ bang bị cắt ở 100, chợ gửi mọi tin, nhật ký chỉ có 25 dòng | `src/world/pages.ts` |
| Chặn khi vừa nối lại | Lệnh chặn đã lưu nhưng không tách tổ nếu phiên đổi giữa chừng | `server/world/game.ts` |

## Sửa ở đợt kế tiếp

| Phần | Lỗi hoặc thiếu | Tệp |
| --- | --- | --- |
| Đứng máy chủ | Lệnh không hợp lệ từng có thể làm dừng cả dịch vụ. Nay bỏ qua lệnh đó và đếm tin trước khi đọc | `server/world/game.ts` |
| Giới hạn chung | Một người dùng hết lượt chung thì mọi người bị từ chối. Nay tính theo từng địa chỉ | `server/world/limits.ts`, `main.ts` |
| Bỏ trận để tránh thua | Rời trận tỉ thí hoặc tranh đèn từng hủy kết quả. Nay là nhường trận | `server/world/spar.ts`, `versus.ts`, `lanternWars.ts` |
| Đôi hộ đăng | Hai đòn có thể trúng cách nhau 9 nhịp, trong khi đỡ cần 25 nhịp mới dùng lại. Nay cách ít nhất 75 nhịp khi đi một mình, 40 nhịp khi đi tổ | `server/world/encounter.ts` |
| Điểm lưu của tổ | Vé lấy hạn của thủ lĩnh, bạn cùng tổ có thể mất giờ. Nay lấy hạn dài nhất, thắng thì thêm 72 giờ | `server/world/rooms.ts` |
| Diễn mẫu | Tiêu chí V04 cần xem thầy diễn trước khi tự thử | `server/world/dojo.ts`, `src/ui/WorldTeaching.tsx` |
| Nét khắc | 40 nét cho bốn việc lặp (từ 28/12 là 56), đọc từ số lần đã làm, không cấp sức mạnh | `src/world/story.ts` |
| Trang cũ sau khi cập nhật | Tab mở sẵn tải tệp đã bị thay thì trắng màn hình. Nay có lời nhắc tải lại | `src/ui/screens/Stale.tsx` |

## Sửa và thêm ngày 28/12

| Phần | Lỗi hoặc thiếu | Tệp |
| --- | --- | --- |
| Bật cờ lẻ | Bật `story` trước `realm` làm người cũ bị đưa về trước cửa đầu. Nay mốc đầu được ghi khi bật bất kỳ cờ nào | `server/world/store.ts`, `src/world/journey.ts` |
| Trang mỗi 3.000 tu vi, 56 nét khắc | Người chơi 10–20 phút có lúc 18–20 buổi liền không có mốc mới | `src/world/merits.ts`, `src/world/story.ts` |
| Phụ bản | Bỏ điểm lưu, vào giúp bạn, vai trò có câu việc riêng. Tu vi chia lại theo từng ải vì đánh lại ải đầu từng lời hơn đi săn | `src/world/runs.ts`, `server/world/rooms.ts` |
| Tự săn | Khựng mạng ngắn từng làm mất chuyến. Người tự săn từng lấy của người săn tay tới 16% số quái, nay nhường bãi | `server/world/autoHunt.ts` |
| Trao tay | Lời mời từng khóa người được mời tới 90 giây | `server/world/exchange.ts` |
| Tổng ví | Mỗi lệnh chợ từng cộng lại toàn bộ ví. Nay tối đa mỗi phút một lần, lệch thì khóa chợ | `server/world/exchange.ts`, `store.ts` |
| Quay lại bản trước | `rollback` dừng khi chợ còn giữ tiền hoặc hàng. CI dựng đúng bản đang chạy thật rồi mở dữ liệu mới bằng bản đó | `scripts/k3s.sh`, `scripts/verify/world-restore.mjs` |
| Bến Đèn | Công trình bang, đèn của chương I, năm người của truyện, vết chân thú | `src/render/worldWorks.ts`, `worldWick.ts`, `worldFolk.ts`, `worldTracks.ts` |
| Nhịp tay người dạy | Thư mang vài số về nhịp, hình nhân diễn lại đúng nhịp đó | `src/world/teaching.ts`, `server/world/dojo.ts` |
| Lệnh bị nuốt | Khi máy chủ ghi một lượt phá cổng, vào ải hoặc kết quả tỉ thí, mọi lệnh và phím của người khác trong vùng bị bỏ im lặng. Nay được làm ngay sau khi ghi xong. Bản đang chạy thật cũng có lỗi này | `server/world/region.ts` |
| Hướng đi trên hồ | Trên bờ bảo qua hồ, qua hồ lại bảo về bến | `src/world/route.ts` |
| Tắt cờ khi trang đang mở | Bốn trang từng làm trắng cả màn hình. Nay hiện "đang tạm nghỉ" | `src/ui/WorldAdventure.tsx` |
| Trang trong thế giới mở | Chữ trên nút xác nhận trùng màu nền, giá gõ cho một lô hiện sang lô khác, bảng chỉ số che kiếm sĩ trên màn nhỏ | `src/ui/WorldSheet.tsx`, `parts/Confirm.tsx`, `src/styles/world.css` |

## Xóa kiếm sĩ và đăng nhập Google, 28/12

| Phần | Nay | Tệp |
| --- | --- | --- |
| Xóa kiếm sĩ | Đăng nhập lại đúng tài khoản, rời bến ngay, chờ 30 ngày, vào lại là giữ được. Hết hạn thì xóa dữ liệu riêng, các sổ chung giữ bút toán nhưng không còn tên | `server/world/erase.ts`, `store.ts`, `main.ts` |
| Google | Google không nhận `prompt=login` mà cổng đang gửi, nên đăng nhập thật sẽ hỏng. Nay gửi `select_account`. Có lệnh lưu client vào cụm, nút ẩn khi chưa có client | `server/world/identity.ts`, `scripts/k3s.sh`, `deploy/k3s/app.yaml` |
| Nút Start của tay cầm | Ở màn xác nhận xóa, Start bấm thẳng nút xóa. Nay phải chọn đúng nút | `src/engine/input.ts` |
| Màn xác nhận trên máy ngang | Chữ xác nhận tài khoản đè lên dòng phụ đề ở khổ 568×320 | `src/styles/world.css` |

## Nhánh `codex/world-open-criteria`, 28/12

| Phần | Nay | Tệp |
| --- | --- | --- |
| Bài học võ học | Bài học, biến thể, thế đã lưu và bài đưa đèn đều đánh bằng đòn thật với bộ mượn. Máy chủ chấm theo kết quả của luật | `server/world/scenes.ts`, `depth.ts` |
| Rèn | Thử nét khắc miễn phí 30 giây. Khuôn vân, yên thêu, chuông gió, khung đèn đổi vẻ ngoài thật | `src/world/workshop.ts`, `src/render/worldFinery.ts` |
| Đi cùng | Đi tới đồng đội đang di chuyển. Cáo trúc chỉ tới người vừa gọi | `src/world/navigation.ts`, `server/world/calls.ts` |
| Ghim, độ dài buổi chơi, việc đang làm | Lưu cùng nhân vật, theo sang máy khác | `server/world/region.ts`, `src/ui/remember.ts` |
| Nhà đèn | Tân binh, giờ thường có mặt, công dẫn đường, treo đèn bằng tro, kệ kỷ vật | `server/world/hall.ts` |
| Tranh đèn | Hai hiệp năm phút, người thay, giữ chỗ khi vùng đông | `server/world/versus.ts`, `lanternWars.ts` |
| Hầm | Hai luồng nước của Người đưa đò, nước, lửa, băng của Chủ chuông | `server/world/encounter.ts` |
| Sổ kinh tế | Tự đối soát mỗi ngày, cân từng loại hàng, bù hàng giao sai qua hai người duyệt | `server/world/books.ts`, `goods.ts`, `parcels.ts` |
| Tự săn | Để lại quái và bãi cho người vừa hạ bằng tay ở đó | `server/world/autoHunt.ts` |
| Trang | Câu hỏi có giá nằm ở chân bảng, chỉ nút vừa bấm bị khóa, điều kiện thiếu có dấu riêng | `src/ui/parts/Confirm.tsx`, `src/ui/pending.ts` |
| Ba lớp nhân vật | Mọi phần trên dùng đúng lớp, vũ khí và lời của Kiếm tu, Võ phu, Trận sư | `src/world/callings.ts`, `voice.ts` |

CSDL lên phiên bản 5, thêm bảng `world_audit`.

## Rà độc lập trước khi lên bản thật, 28/12

Sáu người rà riêng từng mặt, một người phản biện, rồi mới sửa. 17 lỗi được xác nhận, không lỗi nào chặn việc phát hành và không lỗi nào làm mất dữ liệu.

| Phần | Lỗi | Tệp |
| --- | --- | --- |
| Nối lại trên mạng yếu | Mất mạng lần hai đúng lúc đang nối lại thì bị báo "đang chơi ở tab khác" tới khoảng 15 giây. Bản `f5483cd` cũng có lỗi này | `server/world/game.ts` |
| Máy chủ khựng quá 5 giây | Cổng tự cho là hai vùng đã treo rồi khởi động lại cả hai. Bản `f5483cd` cũng có lỗi này | `server/world/host.ts` |
| Tắt máy chủ đúng lúc dọn sổ | Thoát với mã lỗi 1 dù đã lưu đủ | `server/world/store.ts` |
| PostgreSQL có JIT | Mỗi lệnh ở nhà đèn mất 70–230 ms thay vì khoảng 1–17 ms. Ảnh PostgreSQL của trang thật ghi là không kèm JIT, nay tắt hẳn ở cả hai kết nối | `server/world/store.ts`, `books.ts` |
| Đổi lớp | Nhật ký ghi thành thạo của Kiếm tu bằng tên hệ của lớp mới. Món lớp khác đang đeo có thể bị tháo mà không báo | `src/world/deeds.ts`, `workshop.ts`, `src/ui/WorldWorkshop.tsx` |
| Trận sư | Cầu hẹp không nói hai kẻ địch ở đầu nào. Ở Đường trúc và Lối hẹp, Thạch quỷ quên người đánh từ xa rồi hồi đầy máu | `server/world/depth.ts` |
| Hai lựa chọn cạnh nhau | Tay cầm chỉ chọn được nút đầu. Nay nút thứ hai có phím V và nút View | `src/ui/World.tsx`, `src/engine/input.ts` |
| Việc kế | Quên một lần độ dài buổi đã chọn. Buổi 10 phút ghi việc dài 92 phút | `src/ui/road.ts`, `WorldPlan.tsx` |
| Ba chỗ trên trang | Nút đổi lớp không nói lớp nào. Ở khổ 568×320 dòng trạng thái đè lên cần điều khiển. Máy đọc màn hình đọc nhóm cài đặt bằng từ của Kiếm tu | `src/ui/WorldChange.tsx`, `WorldSettings.tsx`, `src/styles/world.css` |
| Hai bài thử chập chờn | Bài hành trình không nhấn lại phím sau khi nối lại. Bài chọn lớp coi việc dừng chân vì sắp trúng đòn là lỗi | `scripts/verify/world-journey.mjs`, `world-calling.mjs` |
| Quay lại bản trước | Sau `rollback`, bài phục hồi so bản mới với chính nó. Nay đọc bản đang chạy từ manifest | `scripts/verify/world-fixture.mjs`, `.github/workflows/world.yml` |

### Ba lỗi hiếm của bản `f5483cd` đã có ca hồi quy

- `server/world/host.ts` và `game.ts` cho PostgreSQL và vùng một lượt trả lời khi chính vòng lặp máy chủ vừa khựng. Vẫn ngắt khi yêu cầu qua vùng quá 5 giây hoặc ghi quá 10 giây mà máy chủ tiếp tục chạy. `node scripts/verify/world-pause.mjs` chỉ tạm dừng tiến trình con của bài thử, lần lượt 10,8 và 5,6 giây. Đối chiếu biên nhận và quyền sở hữu khi qua đò.
- Nếu hai lời chào tới liền nhau, trang được nối lại bằng phiên trung gian cho tới lúc xác nhận phiên mới. Thay tab chủ động và thu hồi phiên đều xóa mã dự phòng. Có ca từ chối tab lạ trong `tests/world/gateway.test.ts`.
- `src/ui/road.ts` chỉ gắn lựa chọn thời lượng cũ cho nhân vật hợp lệ đầu tiên đọc được. Thử trình duyệt dùng chung, bộ nhớ bị chặn và đổi người trong `tests/world/road.test.ts`.

Hai con đường của Trận sư, mô phỏng 60 lượt mỗi đường và đỡ đúng 60% số đòn: vào tầm rồi đứng tại chỗ thì xong khoảng 60% ở Đường trúc và 67% ở Lối hẹp, lùi lại khi quái tới gần 3 m thì xong 100%. Chủ dự án xem lại độ khó trước khi bật `arts` (`arts` đã mở từ 31/12/2026).

## Mô phỏng một năm

Bảng đủ bảy nhịp nằm ở [kết quả thử](expansion-playtest.md#nam). Đây là kết quả máy với giả định 15 quái/phút, không phải dữ liệu người chơi. So chuỗi buổi liền dài nhất không có mốc mới, trung vị / phân vị 90 của 20 lượt:

| Nhịp mỗi ngày | Trước 27/12 | 27/12 | 28/12 sáng | Nhánh này, dài nhất trong 20 lượt | Buổi không có mốc mới |
| --- | ---: | ---: | ---: | ---: | ---: |
| 10 phút | 34 | 18 / 18 | 10 / 12 | 12 | 58% |
| 20 phút | 23 | 18 / 20 | 9 / 10 | 11 | 52% |
| 40 phút | 12 | 8 / 9 | 4 / 5 | 5 | 40% |
| 60 phút | 9 | 6 / 7 | 3 / 4 | 4 | 27% |

Tro vẫn dư nhiều vào cuối năm ở nhịp 60 phút.
