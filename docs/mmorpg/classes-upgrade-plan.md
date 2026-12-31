# Kế hoạch nâng hiệu ứng và động tác của cả ba nhân vật

Kiểm tại `31a02f5b`, ngày 31/12/2026. Chưa sửa dòng mã game nào.

**Bản 2, cùng ngày.** Phạm vi rộng hơn bản đầu: gồm cả Kiếm Sĩ, và gồm toàn bộ hiệu ứng lẫn động tác. Mức chất lượng lấy theo video tham chiếu của chủ dự án.

| Tài liệu | Để làm gì |
|---|---|
| [classes-vfx-animation-concept.md](classes-vfx-animation-concept.md) | **Thiết kế chi tiết** từng đòn, từng khung. Đọc trước |
| Trang này | Thứ tự làm, ngưỡng đạt, câu hỏi cần quyết |
| [classes-upgrade-master-prompt.md](classes-upgrade-master-prompt.md) | Chép vào phiên triển khai |
| [plan-tong.md](../plan-tong.md) mục 5 | Luật chiêu và phong cách đã duyệt trước đây |

![Kiếm Sĩ, Võ phu, Trận sư ở cùng góc máy](../concepts/skills/so-sanh-31-12.jpg)

*Từ trên xuống: Kiếm Sĩ, Võ phu, Trận sư. Từ trái sang: nhát thường đầu tiên, chiêu R, chiêu F.*

## 1. Vì sao trông sơ sài

**Cả ba nhân vật** thiếu chiều sâu ở lúc chạm: không có lõi sáng, không có đường xuyên, không để lại dấu, và người trúng chỉ bị tô trắng. Đòn thường của Kiếm Sĩ đẹp hơn nhờ vệt chém lớn, nhưng vẫn phẳng nếu đặt cạnh video.

Hai lớp mới còn kém thêm. Chúng **không thiếu chiêu**. Cả tám nút Q/E/R/F đã có luật, khung hình, clip và test. Có bốn lý do khiến chúng trông thua:

1. **Đòn thường gần như vô hình.** Đây là thứ người chơi thấy nhiều nhất. Nhát đầu của Võ phu chỉ có 4% ánh sáng so với Kiếm Sĩ, của Trận sư 10%.
2. **Không đọc ra chất liệu.** Gió của Võ phu là vạch trắng mảnh. Mực của Trận sư trông như bánh răng kim loại xám.
3. **Đứng yên không có dấu ấn.** Kiếm Sĩ có nón, khăn đỏ và hai thanh kiếm luôn bay cạnh. Hai lớp kia chỉ có thân người.
4. **Ngoài Thế Giới Mở, phần đã làm còn đang tắt.** Mỗi lớp chỉ có một chiêu, mượn chín clip của Kiếm Sĩ, trúng đòn không có độ khựng. Trong Tháp thì đủ bốn chiêu và đủ clip.

## 2. Bảng khoảng cách

| Trục | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|
| **Hình dáng** | 33.428 tam giác. Nón, kiếm, vỏ, khăn vải bay, hai phi kiếm | 34.537 tam giác, hết chỗ thêm. Không có vật nhận diện | 31.931 tam giác. Có mũ và bút, không có vật nhận diện khi đứng yên |
| **Động tác, khung hình** | Nhát thường 24/24/31 khung, trúng ở 8/8/11 | 22/22/30, trúng ở 7/7/10. Dạng hất lên mượn clip nhát ba | 24/24/31, trúng ở 8/8/11. Dạng hất lên mượn clip nhát ba |
| **Q/E/R/F** | Đủ, thêm Vạn Kiếm 243 khung khi ý đầy | Đủ, F có ba đòn kết. R chỉ một bậc | Đủ, chiêu theo ba hệ. R chỉ một bậc |
| **Hiệu ứng** | Dùng gần như mọi pool: nét mực, bóng kiếm, mặt trống, tường | Không dùng nét mực, dấu mực, dải lụa. Lấy đà của Q và hai quyền đầu của F khó thấy | Vẽ mực nhưng **không dùng** hai pool mực `strokes`, `stamps`. Lúc đặt trận gần như trống |
| **Cảm giác đòn** | Vệt lớn trùng khung trúng, tiếng kiếm riêng | Giữ dáng đã có sau cờ `feel`. Hai tiếng riêng | Giữ dáng đã có sau cờ `feel`. **Không có tiếng riêng nào** |

Ánh sáng của nhát thường, đo ở khung sáng nhất bằng `world-feel.mjs` khi bật `feel` (đơn vị tương đối):

| | Nhát 1 | Nhát 2 | Nhát 3 |
|---|---|---|---|
| Kiếm Sĩ | 1.746 | 1.588 | 613 |
| Võ phu | 71 | 75 | 185 |
| Trận sư | 169 | 166 | 170 |

**File chính.** Bảng chiêu: `src/world/crafts/{sword,fist,seal}.ts`. Hình: `src/render/worldSword.ts`; `worldFists.ts`, `worldFistSkills.ts`; `worldSeals.ts`, `worldSealSkills.ts`. Tháp dùng lại hai cặp sau qua `src/render/vfx/{fists,circles}.ts`.

**Một lỗi thật tìm thấy khi đo.** Khi trang tự đoán nhát của người chơi, `src/world/hand.ts:18` luôn kéo nét bút của Trận sư tới hết tầm 6,8 m, kể cả khi địch đứng cách 1,45 m. Dấu mực vì thế rơi vào khoảng trống sau lưng địch. Người chơi thật chưa gặp vì cờ `feel` và khu thử đang tắt. Mở `feel` là gặp ngay.

## 3. Đích đến

Bản nháp đòn thường đã chạy thử trong engine, chỉ dùng dụng cụ vẽ sẵn có. Trên là hiện nay, dưới là nháp:

![Võ phu](../concepts/skills/don-thuong-vo-phu.jpg)

| | Câu chuyện của ba nhát | Chất liệu |
|---|---|---|
| **Kiếm Sĩ** | Chồng vết cắt: một vết, vết chéo làm vết cũ sáng lại, rồi cả hai nứt ra | Ánh hồn trên thép |
| **Võ phu** | Dồn áp lực: một vòng gió xuyên qua địch, hai vòng, rồi đất vỡ | Gió và đất |
| **Trận sư** | Ba nét vẽ thành một mặt trống đồng trên người địch | Mực, rồi ngọc |

Thêm hai **dấu ấn khi đứng yên**: ba viên đá cạnh chân Võ phu, ba lá bùa giấy sau vai Trận sư. Chúng nhấc lên hoặc sáng dần khi R nạp đầy. Đây là hiệu ứng nằm ngoài model, nên không đụng ngoại hình đã duyệt và trần tam giác.

*Sửa lỗi bản đầu:* tôi từng viết rằng chúng theo Nội Lực và Pháp Lực. Hai số đó là chỉ số trưởng thành. R của Võ phu nạp bằng đòn trúng, R của Trận sư nạp bằng nhịp trận trúng.

## 4. Ma trận nâng cấp

Số khung, tầm, sát thương và hồi chiêu **giữ nguyên toàn bộ**. Chi tiết từng khung ở concept, mục 4 đến 7.

| Hạng mục | Kiếm Sĩ | Võ phu | Trận sư | Đợt |
|---|---|---|---|---|
| **Công thức chạm** (lõi, quầng, đường xuyên, mảnh, dấu, viền người trúng) | Có | Có, lõi nhỏ | Có, mực trước | **P0** |
| **Đánh 1–2–3: hiệu ứng** | Nét tơ, vết cũ sáng lại | Vòng gió dựng đứng, bụi có mép sáng | Nét mực dày, sửa điểm rơi | **P0** |
| **Đánh 1–2–3: động tác** | Nhát ba nhanh tay hơn | Hông 26–32 cm, hạ 14–28 cm | Viết bằng cả thân | **P0** |
| **Dạng nhát ba** (hẹp, rộng, hất) | Thêm lớp | Thêm lớp, clip `rise` riêng | Thêm lớp, clip `rise` riêng | P0 |
| **Tiếng** | Dùng tiếng có sẵn | Gió quyền | Bút quệt, mực nổ, đóng dấu | P0 |
| **Q** | Xuyên Vân: nón khí, vết mở muộn | Song Kình: hai lõi khác cỡ | Di Trận: thân tan thành mực | P1 |
| **E** | Phi Kiếm: ba nét theo hệ | Hộ Thể: đá quấn tay. Phát Kình: tường gió | Bày Trận: vành bút thật, răng lông chim | P1 |
| **R** | Kiếm Luân, Vạn Kiếm: đất nứt, dấu trống | Địa Chấn: sáng từ dưới lên, tám cột đất | Đại Trận: nét màu hệ, băng trống bằng mực | P1 |
| **F** | Nhất Thiểm: giữ nhịp, thêm dấu | Liên Hoàn: ba đòn kết tách hẳn | Khai Trận: lõi lớn, vũng mực | P1 |
| **Động tác nền** (đứng, chạy, lướt, đỡ, trúng, ngã) | Xung lực vải | Bước nặng, đá | Tà áo, bùa | P1 |
| **Lớn lên theo bậc** | Thêm lớp | Thêm lớp | Thêm lớp | P1 |
| **Máy yếu, giảm chuyển động, bốn mùa, bốn người, Võ Đài** | Chung | Chung | Chung | P2 |
| **Mở cờ** `clips`, `feel`, `footwork`, `skills*` | Chung | Chung | Chung | P2 |

## 5. Các PR

| PR | Nội dung | File chính | Cỡ |
|---|---|---|---|
| **1. Lát cắt mẫu: hiệu ứng** | Đánh 1 của cả ba nhân vật, đủ tám lớp, giữ dáng cũ. Hàm chạm dùng chung, viền người trúng, sửa điểm rơi của bút, phép đo nhịp sáng. Nằm sau cờ `layers`, tắt sẵn. **Dừng cho bạn xem** | `src/render` (hàm mới), `worldEffects.ts`, `worldFists.ts`, `worldSeals.ts`, `worldActor.ts`, `src/world/hand.ts`, `world-feel.mjs` | L |
| 2. Trọn chuỗi đòn thường | Đánh 2, 3 và ba dạng của nhát ba, vết giữ qua nhiều đòn, bốn tiếng mới. Mở trong Tháp | Như PR 1, thêm `vfx/fists.ts`, `vfx/circles.ts`, `src/audio` | L |
| 3. Chiêu Võ phu | Q, E, Phát Kình, R, F | `worldFistSkills.ts`, `vfx/walls.ts`, `vfx/fists.ts` | L |
| 4. Chiêu Trận sư | E, Q, R, F | `worldSeals.ts`, `worldSealSkills.ts`, `vfx/circles.ts` | L |
| 5. Chiêu Kiếm Sĩ | Q, E, R, Vạn Kiếm, F | `worldSword.ts`, `worldFlights.ts`, `vfx/slashes.ts`, `vfx/impacts.ts` | M |
| 6. Động tác và dấu ấn | Biên độ mới của chín clip đòn thường, hai clip `rise`. Đứng, chạy, lướt, đỡ, trúng, ngã. Đá, bùa, xung lực vải | `actors/*`, `scripts/*/{clips,bearing}.mjs`, `worldKit.ts` | L |
| 7. Bậc và hoàn thiện | Lớp theo bậc, máy yếu, bốn mùa, bốn người, kiểm rò rỉ, chuẩn bị mở cờ | `scripts/verify`, `docs/mmorpg/classes.md` | M |

- **Hiệu ứng trước, động tác sau**, theo thứ tự bạn chọn ngày 31/12/2026.
- **PR 1 quyết định tất cả.** Nếu bạn chưa thích một nhát, ta sửa công thức ở đó, chưa tốn công cho hơn mười chiêu còn lại.
- PR 3, 4, 5 làm song song được sau PR 2.
- Gộp vào `main` là lên cho người chơi thật. Vì vậy hiệu ứng mới nằm sau cờ `layers`. Người chơi không thấy gì khác, còn bạn thử được trên mọi máy bằng cách thêm `?try=layers` vào địa chỉ.

## 6. Thế nào là đạt

| Kiểm | Ngưỡng đề xuất |
|---|---|
| Nhịp sáng | Lên đỉnh trong 1–2 khung, giữ trên nửa đỉnh 4–8 khung, dưới 1% trước +14 ở đòn thường |
| Độ sáng ở đỉnh, ô cắt quanh nhân vật | Đòn 1–2: 3–4%. Đòn 3: 4–6%. Trận sư bằng một nửa, thêm diện tích mực |
| Lóe lớn | Không quá ba lần mỗi giây, kể cả chiêu nhiều nhịp |
| Đủ lớp | Ảnh ở +2, +6, +14 cho thấy lõi, đường xuyên, rồi dấu |
| Động tác | Hông, ngực, tốc độ tay đạt bảng 3.3 của concept. Bóng đen ở khung gom và khung chạm khác hẳn dáng đứng |
| Nhận diện | Ảnh đen trắng vẫn phân biệt được ba nhân vật |
| Điểm rơi | Dấu của Trận sư nằm trên địch từ 1 đến 6,8 m, có test |
| Đọc trận | Không nét nào che cảnh báo của địch quá 4 khung |
| Lượt vẽ, bốn người | Không quá 62 ở mức thấp, 96 ở mức vừa |
| Thời gian khung | Không quá 33,3 ms ở mức thấp, 20 ms ở mức khác |
| Tháp | Băng ghi chạy lại ra cùng kết quả. Trận 30 phút không có gì phình ra |
| Cuối cùng | Bạn chơi thử và xác nhận |

## 7. Cần bạn quyết

| Câu hỏi | Tôi đề xuất | Cần trước |
|---|---|---|
| Đổi ba luật phong cách (concept mục 12), gồm cả việc nâng Kiếm Sĩ? | Có. Không đổi thì không đạt chiều sâu như video | PR 1 |
| Động tác mới lấy từ đâu: bộ dựng dáng `clips.mjs` hay video Niji qua Blender? | Thử `clips.mjs` trước, video Niji làm mẫu để nhìn. Game chưa có đường nhập clip từ Blender, nên chỉ xây khi cách cũ không đủ | PR 6 |
| Thêm ba viên đá và ba lá bùa làm dấu ấn? | Có | PR 6 |
| Nâng trần âm thanh từ 60 lên 62 giây, tốn thêm khoảng 0,35 MB bộ nhớ? | Có. Nếu không, tôi rút đuôi tiếng cũ | PR 2 |
| Mở `clips`, `feel`, `footwork`, `skills*` cho người chơi thật? | Có, sau PR 7 và sau khi bạn chơi thử | Sau PR 7 |
| Thêm bậc hai cho R của hai lớp mới, tương đương Vạn Kiếm? | Chưa. Việc này đổi luật Tháp, bảng xếp hạng và cân bằng | Đợt sau |

## 8. Chưa kiểm chứng

- Tôi xem ảnh từng khung và số đo, chưa cầm tay chơi thử. Cảm giác nặng nhẹ cần người chơi xác nhận.
- Kích thước trong concept và ngưỡng ở mục 6 là đề xuất, sẽ chỉnh theo ảnh.
- Bản nháp mới làm đòn thường, một người đánh, một mùa, mức cao. Nó thêm 3 đến 5 lượt vẽ. Chưa đo cảnh bốn người và thời gian khung trên điện thoại.
- Bản nháp chưa đụng động tác. Biên độ mới chưa được thử.
- Chưa so với UE5 và chưa xem trên điện thoại.
