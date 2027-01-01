# Lớp nhân vật

Người chơi chọn một lớp khi tạo nhân vật: Võ phu, Kiếm Sĩ hoặc Trận sư. Được duyệt ngày 28/12/2026. Phần này thay cho quy tắc "một đường chung cho mọi người" trong [võ cảnh](realm-progression.md).

Mọi thứ nằm sau cờ `classes` trong `WORLD_FEATURES`, và cờ này cần `realm`. Tắt cờ thì ai cũng đánh như Kiếm Sĩ, còn lớp đã chọn vẫn được giữ.

## Luật

| | Võ phu | Kiếm Sĩ | Trận sư |
| --- | --- | --- | --- |
| Mã trong dữ liệu | `fist` | `sword` | `seal` |
| Đường tu | Võ đạo | Luyện khí | Luyện khí |
| HP gốc | 140 | 120 | 105 |
| Thế gốc | 40 | 30 | 24 |
| Đòn thường | Quyền, 2,4 m | Kiếm, 3 m | Nét phù, 7 m, một đích |
| Nút phi kiếm | Song Kình | Phóng hai kiếm | Bày Trận |

- **Bảng chung:** [`src/world/callings.ts`](../../src/world/callings.ts). Máy chủ và trình duyệt cùng đọc bảng này.
- **Người chơi cũ:** nhân vật không có trường `calling` là Kiếm Sĩ. Không cần chuyển đổi CSDL.
- **Đổi lớp:** tại bia đá ở bến, trong trang Lớp ([`WorldChange.tsx`](../../src/ui/WorldChange.tsx)), lệnh `path:class:<mã>`. Dưới 480 tu vi thì đổi tự do. Từ 480 trở đi, mỗi 30 ngày một lần. Người chưa từng chọn lớp có một lần đổi không tính.
- **Riêng từng lớp:** ba bộ chiêu, thông thạo, món đang gắn vào từng bộ và sở trường của từng bộ. Lớp không dùng nằm trong `hero.shelves`.
- **Dùng chung:** tu vi, tro, vật liệu, món đã rèn, công thức, truyện, bạn bè, bài sở trường đã học.
- **Không đổi được** khi giao tranh, trong phụ bản, giao đấu, tập với bộ mượn hoặc đang trao đổi. Các chặn này có sẵn trong `Region.action`.

## Tiến độ

| Đợt | Nội dung | Tình trạng |
| --- | --- | --- |
| 1 | Trường lớp, cờ, luật đổi lớp, bộ chiêu riêng từng lớp | Xong, [PR 232](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/232) |
| 2 | Võ phu chơi thử với hoạt ảnh kiếm sĩ | Xong sau cờ, [PR 233](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/233). Có model riêng, ba quyền, Song Kình, tự săn |
| 3 | Ra mắt Võ phu: bảy hoạt ảnh, ba bộ quyền, 15 hiệu ứng, màn chọn lớp có đánh thử, lời theo lớp, tên cảnh giới Luyện khí | Xong sau cờ, [PR 234](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/234) |
| 4 | Trận sư: nét phù, Bày Trận, model riêng, ba cây bút, bảy hoạt ảnh, 17 hiệu ứng | Xong sau cờ, [PR 235](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/235) |
| 5 | PvP khác lớp: đấu tay đôi, cờ PvP, chiến bang | Xong sau cờ, [PR 236](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/236). Tỉ lệ thắng mới đo bằng người chơi giả lập |

"Sau cờ" là tình trạng lúc làm xong. Nay `classes` và `arena` đang mở trên bản công khai, còn `pvp` và chiến bang thì đóng, xem [Trên bản công khai](#trên-bản-công-khai).

## Khung hình của từng chiêu

[`src/world/moves.ts`](../../src/world/moves.ts) ghi các mốc thời gian của ba nhát, lướt và nút phi kiếm ở Thế Giới Mở. Máy chủ, phần đoán trước của trang và clip đọc số từ bảng này. Một khung là 1/60 giây, tính từ nhịp nhận lệnh. Tầm đánh vẫn nằm ở `callings.ts`, sức đòn trong giao đấu ở `bouts.ts`.

- **Các chiêu của bốn ô đọc mọi số từ bảng:** luật, máy chủ, clip, hiệu ứng, tiếng, rung và phần đoán trước của trang. Các chiêu có từ trước thì **vệt, hạt và rung mới chỉ là ghi chép:** game chưa đọc `trail`, `sparks`, `shake`, `cancelFrom` và khung của tiếng (`at`). Hiệu ứng chạy theo sự kiện máy chủ gửi, với số riêng trong `worldEffects.ts`, `worldFists.ts`, `worldSeals.ts` và `worldView.ts`. Đổi số trong bảng thì phải đổi cả ở nơi vẽ. Riêng tên và tông của tiếng thì game đọc từ bảng.
- **Bật cờ `feel` của trang** thì ba nhát, Song Kình, Phi Kiếm và Bày Trận cũng rung hoặc đẩy theo `shake` và `feel` trong bảng, xem [Cảm giác đòn](#cảm-giác-đòn).
- **Chiêu chưa có trong game** mang dấu `planned`. Số khung lấy từ [plan tổng](../plan-tong.md), mục 5.2 đến 5.6. Không hàm nào trả về chiêu có dấu này.
- **Số chưa được duyệt:** plan không ghi `buffer` (bấm sớm thì được nhớ bao lâu) cho chiêu nào, nên 30 khung của mọi chiêu `planned` là đề xuất. Tông của những tiếng plan chỉ tả bằng lời cũng vậy. Phải chốt khi làm từng chiêu.
- **Tiếng chưa có** được ghi trong chú thích của từng chiêu, kèm khung phát.
- **Tháp giữ số riêng** trong `src/game`, vì số đó nằm trong luật của bảng xếp hạng. Bài thử so hai bên ở những chiêu giống nhau.
- **Giao đấu có vài số riêng,** nằm ở `terms` trong `bouts.ts`: lướt 11 khung, bất tử 15 khung, hồi 3 giây, nút phi kiếm hồi 4 giây, thu đòn 19 khung. Đổi các số tương ứng trong `moves.ts` không làm đổi giao đấu. Hàm `warning` giữ luật báo trước ít nhất 40 khung cho mọi đòn gây sát thương.
- **Khác với plan:** hiện lướt cắt được mọi chiêu ngay từ khung đầu, còn plan đề xuất từ khung 18 hoặc 24. Phi kiếm của Thế Giới Mở vẫn hồi 3,5 giây.

### Ngã và choáng nặng

Cờ `falls` trong `WORLD_FEATURES` bật phần này, mặc định tắt trong mã và đang bật trên bản công khai từ 31/12/2026. Khi tắt, mọi đòn chỉ gây trúng đòn như trước. Mọi số nằm ở cuối `moves.ts` (`downs`, `posture`, `steadied`, `heavies`, `lordly`), cách xử lý ở [`downs.ts`](../../src/world/downs.ts), dùng chung cho Thế Giới Mở và Võ Đài. Tháp không có luật này.

| | Do đâu | Kéo dài | Khi nào bất tử | Lướt ra được từ |
| --- | --- | --- | --- | --- |
| **Ngã** | Chấn địa của Thạch Vệ ngoài đồng, cú nện của trùm phụ bản và thủ lĩnh ải săn. Sau này thêm Địa Chấn, đại kiếm của Vạn Kiếm, vòng phóng của Kiếm Luân (`fells`) | 32 khung ngã, rồi 40 khung đứng dậy | Từ khung 18 của ngã tới khi đứng hẳn | Khung 24 của đứng dậy. Khi đó chỉ còn bất tử của cú lướt |
| **Choáng nặng** | Quét rộng của Thạch Vệ ngoài đồng, cú quét của Quỷ Môn, nhát chém của trùm phụ bản và thủ lĩnh ải săn, hoặc đòn vừa làm Tư thế về 0 | 36 khung | Như sau mọi đòn trúng | Hết choáng |

- **Thạch Vệ ngoài đồng chỉ quét rộng và chấn địa khi vùng bật `WORLD_AREA_PREVIEW`.** Bản công khai để trống biến này, nên ở đó ông chỉ có nhát chém thường, không làm ai ngã. Khi ấy ngoài đồng chỉ còn choáng nặng, do Quỷ Môn hoặc do vỡ Tư thế.
- **Ở phụ bản và ải săn chỉ trùm mới có đòn nặng.** Quái thường cùng loại, kể cả con Hộ Hồn dẫn đàn, chỉ gây trúng đòn. Phòng nào có trùm thì trả lời qua `chief` của `Challenge`.

  | Trùm | Đòn thường gây |
  | --- | --- |
  | Thợ giữ than, Hộ đăng đông (phụ bản), Thạch tướng (ải săn) | Ngã |
  | Bóng lò, Người đưa đò, Hộ đăng tây, Chủ chuông (phụ bản) | Choáng nặng |
  | Tướng giữ chuông (ải săn) | Quét rộng thì choáng nặng, Chấn địa thì ngã |
  | Đôi quỷ canh (ải săn) | Nhát chém gây choáng nặng, cú nện gây ngã |
  | Chủ đèn ma (ải săn) | Chỉ trúng đòn, vì đạn hồn không phải đòn nặng |
  | Giao Long (cờ `lords`) | Trồi lên từ dưới nước, cả thân lẫn đuôi, thì ngã. Lăn thân thì choáng nặng. Cú đớp và cơn lũ chỉ trúng đòn |
  | Vạn Cốt (cờ `lords`) | Vỗ hai tay thì ngã. Quét cánh tay thì choáng nặng. Tay giáng, tay đào, cú gặm và lồng xương chỉ trúng đòn |
  | Cửu Vĩ Hồ (cờ `lords`) | Cú vồ và cú lao từ trong sương thì ngã. Đuôi quất thì choáng nặng. Lửa chỉ trúng đòn |

- **Đang ngã hay choáng thì không đi, không đánh, không đỡ được.** Bấm sớm chém và phi kiếm vẫn được nhớ như thường. Bấm sớm lướt chỉ được nhớ khi vùng bật `WORLD_AREA_PREVIEW`, bản công khai đang tắt. Vì vậy nút Lướt đếm ngược tới đúng lúc lướt ra được (`dashIn`).
- **Đứng dậy rồi thì miễn cả hai** trong 3 giây, ở Võ Đài là 6 giây. Đòn vẫn gây sát thương và trúng đòn nhẹ. `tests/world/downs.test.ts` cho đối thủ ra đòn ở mọi nhịp để thử giữ một người dưới đất.
- **Còn Tư thế thì không ngã** khi đang vung nhát ba hoặc đang Song Kình, giống luật với mọi đòn khác.
- **Trận chưa khép** (trước khung 24 của Bày Trận) thì mất, trả lại nửa hồi chiêu, dù cờ `skills` bật hay tắt. Kiếm đã rời tay vẫn bay.
- **Trong Võ Đài** cờ này cũng mở Tư thế: mỗi đòn trúng trừ bằng sát thương, hồi lại như ngoài đồng. Đã về 0 thì phải hồi lại rồi mới vỡ được lần nữa. Khi tắt cờ `arena_skills` thì không chiêu nào làm ngã người, chỉ có choáng vì vỡ Tư thế. Trận đấu bật luật khi mọi người trong trận đều có cờ, ở phòng Võ Đài, ở sàn Băng Hồ và trong chiến bang. Người thay vào giữa hiệp mà chưa có cờ thì hiệp hai tắt luật cho cả hai đội.
- **Chạm đất** ở khung 18 (`downs.fall.touches`): một lớp bụi thấp quanh người và một tiếng trầm (`thud`). Trên tuyết thì bụi trắng. Người khác và quái nhỏ thì ít bụi và nhỏ tiếng hơn. Bụi gần như không phát sáng, để không ai nhầm với dấu báo đòn.
- **Quái nhỏ bị quật ngã thì nằm xuống,** không còn đứng ở dáng trúng đòn. Chúng không có clip ngã riêng: trang chạy clip gục của chúng tới lúc nằm xuống (`LYING` trong `worldActor.ts`), giữ ở đó, rồi chạy ngược lại để đứng dậy.
- **Trang tự đoán trước** đọc cùng bảng: khi máy chủ báo ngã, trang bỏ mọi dáng đang đoán và chỉ cho lướt đúng khung.

### Cảm giác đòn

Cờ `feel` của trang (`?try=feel`), đã mở cho mọi người từ 31/12/2026. Máy chủ không biết gì về cờ này: bật hay tắt thì ai trúng, lúc nào và đứng ở đâu đều như nhau, `tests/world/feel.test.ts` giữ điều đó. Số nằm ở `feel` cạnh từng chiêu trong bảng, cách tính ở [`src/world/feel.ts`](../../src/world/feel.ts), phần vẽ ở [`worldFeel.ts`](../../src/render/worldFeel.ts) và [`worldTraces.ts`](../../src/render/worldTraces.ts).

- **Giữ dáng, không dừng đồng hồ:** người đánh và người trúng giữ dáng từ khung trúng, `holds` ghi mỗi nhịp mấy khung. Nhẹ 2–3, vừa 4–5, nặng 6–8. Ngay sau đó người đánh diễn nhanh hơn cho kịp. Người trúng thì ngả ra với tốc độ như thường, vì dồn vào phần còn lại thì xương quay tới 109° trong một khung. Chân vẫn đi, chỗ đứng không đổi.
- **Ai sắp ra đòn thì không giữ dáng,** để dấu báo không trễ. Trên trang của người bị đánh, chính người đó không giữ dáng và màn hình không rung thêm.
- **Vệt đậm nhất đúng khung trúng,** lệch tối đa một khung. Vệt của ba nhát ra trước 4 khung (`TRACE`). Máy chủ báo trúng sớm hay muộn hơn thì vệt dời theo, nhát bị ngắt thì vệt biến mất. Các chiêu của bốn ô giữ vệt cũ, vì plan chỉ đòi điều này ở đòn nhẹ.
- **Mỗi nhát chỉ hiện và nghe một lần,** dù máy chậm, mạng giật hay trễ 460 ms cả đi lẫn về. Máy chủ báo trúng trước khi trang vẽ tới thì vệt ra ngay lúc đó.
- **Trong trận,** máy chủ báo đòn trước khi trúng ít nhất 40 khung. Lấy đà, vệt, tiếng vung và giữ dáng đều theo khung đã báo. Đòn trang mới đoán thì chưa có vệt và chưa có tiếng.
- **Tiếng:** tiếng vung ở đầu lấy đà (`swing`), tiếng chạm cùng lúc máy chủ báo trúng. Nhát ba của mình trúng ai đó thì thêm một lớp trầm (`low`).
- **Máy quay** chỉ đáp lại đòn của mình: đòn vừa đẩy nhẹ (`push`), đòn nặng rung ngắn theo `shake`. Mức rung nhẹ lấy 45%. Tắt rung hoặc xin giảm chuyển động thì không có gì.
- **Nhát ba có hai dạng khác** từ Đột phá II. Khi bật cờ, trang đọc dạng đó từ nhân vật (`formOf`) để vệt và dáng đúng ngay từ đầu.
- **Thêm chiêu mới** thì ghi `feel` cạnh `marks`, `holds` đủ một số cho mỗi khung trong `hits`. Chiêu đánh bằng tay thì thêm tầm vào `reaches`, chiêu máy chủ chọn chỗ thì thêm vào `aimOf`, và lời báo trúng vào `told`.
- **Xem hình:** `node scripts/verify/world-feel.mjs --calling sword --moves slash_1,slash_3 --who own,other` quay cùng một đòn khi tắt và bật cờ, ghép từng khung vào `artifacts/world-feel`, in vệt đậm nhất ở khung nào, ai giữ dáng bao lâu và máy quay đi bao xa. Thêm `--set shake=soft`, `--still`, `--foe wisp` hoặc `--size 844x390`.

### Bốn ô chiêu

Cờ `skills` của máy chủ (đang bật từ 31/12/2026, cùng cờ của cả ba lớp) mở bốn ô Q, E, R, F. Mỗi lớp còn cần cờ riêng: `skills_sword`, `skills_fist`, `skills_seal`. [`src/world/skills.ts`](../../src/world/skills.ts) cho biết ô nào của lớp nào có chiêu, đọc từ `button` trong bảng của lớp. Cả hai phía cùng dùng tệp này. Có cờ của lớp mình thì đủ bốn chiêu. Chưa có thì vẫn một chiêu: Kiếm Sĩ E, Võ phu Q, Trận sư E. Ô trống không hiện và bấm vào không có gì xảy ra.

- **Sự kiện của chiêu** ghi tên chiêu (`skill`), ai dùng (`who`) và nhịp bắt đầu (`began`). Sự kiện của trận có thêm số riêng của trận (`ring`) và bán kính (`radius`). Trang tìm trận theo số này, không theo chỗ đứng nữa.
- **Chiêu bị ngắt** trước khung có tác dụng thì được trả nửa thời gian hồi, và phát sự kiện `broken`. Bày Trận bị ngắt trước khi vòng khép thì không có trận. Song Kình không bị ngắt khi còn thế. Phi Kiếm rời tay ngay nên không có lúc nào để ngắt.
- **Bấm mà không ra chiêu** thì có lý do: `far` là không có địch trong tầm, `rest` là đang hồi, `circle` là chưa có trận. `refusal` trong `skills.ts` quyết định, trang hiện ngay rồi máy chủ xác nhận bằng `refused`. Bấm sớm trong khoảng `buffer` thì được nhớ, không phải từ chối. Bốn chiêu của Kiếm Sĩ thêm `heat` (nhiệt chưa đủ), `intent`, `opening` (chưa ai sơ hở) và `blades` (kiếm đang xoay trong Kiếm Luân). Của Võ phu thêm `blows` (chưa đủ đòn trúng), `hit` (chưa chiêu nào trúng), `ward` (chưa dựng thế) và `held` (hai tay đang dựng Hộ Thể). Của Trận sư thêm `beats` (trận chưa đánh trúng đủ), `away` (trận cách quá 12 m) và `shut` (không có đường tới trận).
- **Giữ và thả:** gói `input` có thêm `held`. Trang gửi ngay khi thả tay. Chưa chiêu nào đọc trường này.
- **Võ Đài** giữ bộ chiêu cũ, không báo lý do và không có số trận, khi tắt cờ [`arena_skills`](#bốn-chiêu-trong-võ-đài).
- **Cân bằng:** Trận sư mất trận khi đỡ, lướt hoặc trúng đòn lúc đang vẽ. Người chơi giả lập luôn đỡ nên hạ trùm chậm hơn khoảng 10% khi chỉ có cờ `skills`. Có thêm `skills_seal` thì còn khoảng 6%. `seal.test.ts` đo cả hai trường hợp.

### Q đứng yên

Cờ `skills_still` (đang bật từ 1/1/2027) thay Q của cả ba lớp ở Thế Giới Mở và trong Võ Đài, vì lướt đã lo việc áp sát. Q mới không dời chân người đánh, mà để lại một thứ ở chỗ đánh. E, R, F giữ nguyên. Một trận Võ Đài dùng Q mới khi cả hai bên đều có cờ này. Tháp dùng Q mới mà không cần cờ. Q cũ ghi trong bảng của từng lớp ở dưới, chỉ còn khi cờ tắt.

| Lớp | Q | Hồi | Bị ngắt |
| --- | --- | --- | --- |
| Kiếm Sĩ | **Huyền Nguyệt** (`moon`): chém một vệt trăng rộng 4,2 m vào địch trong 6 m, hoặc cách 4 m khi không có ai. Trăng treo 4 giây. Bấm lần nữa thì trăng **khép** (`moon_shut`), đánh trong 1,65 m và làm tư thế lung lay thêm nhiều | 5,5 giây | Trước khung 16 |
| Võ phu | **Thốn Lôi** (`thunder`): kình đi thẳng 4 m, rồi sấm nổ sau 30 khung ở chỗ kẻ trúng đầu tiên đang đứng, hoặc ở cuối đường. Mở Liên Hoàn như Song Kình | 3,5 giây | Trước khung 12 |
| Trận sư | **Điểm Tinh** (`star`): chấm một ngôi sao trong 9 m, ưu tiên địch đứng ngoài trận. Sao ở lại 8 giây, mỗi nhịp của trận trong 12 m đánh cả đường nối tới sao. Có địch sát người thì sao rơi dưới chân và đẩy kẻ nhẹ ra 1,2 m | 6 giây | Trước khung 18 |

- **Mã:** chiêu có `stays` trong bảng của lớp, luật ở tệp `*Rules.ts` của lớp, hình ở [`worldStills.ts`](../../src/render/worldStills.ts).
- **Thốn Lôi** quay theo kẻ đã nhắm cho tới lúc đánh. Kẻ bị sấm bám mà chết thì sấm nổ ở chỗ người đó ngã.
- **Cân bằng:** `node scripts/verify/world-balance.mjs --skills=fist --still --trips=60`, đủ bốn chiêu so với một chiêu, cả ba lớp dưới mức 8%. Võ phu đi nhóm hai săn chậm hơn Q cũ khoảng 3–6%, Trận sư đi nhóm bốn nhanh hơn khoảng 8–12%.
- **Chơi thử qua máy chủ thật:** `node scripts/verify/world-still.mjs`, không cần CSDL.
- **Hoạt ảnh** đang mượn clip có sẵn (`thrust`, `inscribe`), chưa có clip riêng.
- **Trong Võ Đài** mọi đòn báo trước 40 khung, kể cả lúc trăng khép và lúc sấm nổ. Dấu trên sàn đi theo người bị nhắm, rồi nằm yên trước khi đánh: 7 khung với trăng, 16 khung với sao, 24 khung với sấm. Đỡ được quyền đầu của Thốn Lôi thì Võ phu hở, đỡ sấm thì không.
- **Đóng lại:** bỏ `skills_still` khỏi `WORLD_FEATURES`, Q cũ trở lại ngay ở Thế Giới Mở và Võ Đài. Tháp giữ Q mới, vì luật của Tháp nằm trong gói của trang.

### Bốn chiêu của Kiếm Sĩ

Số nằm ở [`crafts/sword.ts`](../../src/world/crafts/sword.ts), luật ở [`crafts/swordRules.ts`](../../src/world/crafts/swordRules.ts), hình ở [`worldSword.ts`](../../src/render/worldSword.ts). Tắt `skills_sword` thì không có gì đổi. Trong Võ Đài chỉ dùng khi có thêm cờ `arena_skills`, xem [bốn chiêu trong Võ Đài](#bốn-chiêu-trong-võ-đài).

| Ô | Chiêu | Cần | Bị ngắt | Không có ai trong tầm |
| --- | --- | --- | --- | --- |
| Q | **Xuyên Vân:** lao 4,6 m xuyên mọi kẻ trên đường | Hồi 5,5 giây | Trước khung 8, trả nửa hồi chiêu. Từ khung 8 đi hết đường, không bất tử | Đi theo hướng đang lái, không lái thì theo hướng nhìn |
| E | **Phi Kiếm** như cũ | Hồi như cũ. Không phóng được khi Kiếm Luân đang xoay | Kiếm đã rời tay thì vẫn bay | Ô mờ |
| R | **Kiếm Luân:** kiếm xoay quanh người, bấm lần hai để phóng | 50 nhiệt. Nhiệt đến từ đòn trúng, hết trận thì nguội | Đòn nhẹ không ngắt. Ngã hoặc choáng nặng thì tan, không phóng | Vẫn mở |
| R | **Vạn Kiếm Quy Tông,** thay Kiếm Luân khi kiếm ý đầy | 100 kiếm ý, từ đỡ, né, hạ quái, Nhất Thiểm | Trước khung 45, mất nửa kiếm ý. Sau đó đòn vào giảm nửa | Vẫn gọi, trước mặt 4 m |
| F | **Nhất Thiểm:** lướt qua kẻ đang sơ hở, 11 khung sau vết chém mới mở | Có kẻ **sơ hở** trong tầm | Không. Bất tử khung 4 đến 11 | Ô mờ. Cảm ứng thì ẩn hẳn |

- **Sơ hở** ([`stances.ts`](../../src/world/stances.ts)): đánh đủ thì tư thế quái vỡ, hở 60 khung, trùm 90 khung, rồi 6 giây không vỡ nữa. Đỡ chuẩn thì vỡ ngay, trừ trùm. Quái nhỏ choáng suốt lúc hở. Trùm đánh nốt đòn đang ra rồi đứng yên cho tới khi hết hở, cả trong ải săn. Lực của trang bị không làm tư thế vỡ nhanh hơn hay chậm hơn.
- **Quật ngã** dùng `goDown` của bước 3c: vòng phóng của Kiếm Luân và thanh kiếm lớn cuối Vạn Kiếm.
- **Đang cưỡi thú** mà bấm chiêu thì xuống thú và ra chiêu trong cùng một lần bấm.
- **Trang vẽ trước** những nhịp nó tự biết chắc (`led`). Ai bị trúng và lúc thanh kiếm lớn rơi thì chờ máy chủ. Trang nhận ra tin của máy chủ theo nhịp bắt đầu (`began`), nên mỗi lần dùng chiêu được vẽ và nghe đúng một lần.
- **Tay mở và thả Kiếm Luân:** trang của mình đọc từ `craft` (`handOf`), người khác thì máy chủ gửi dáng `wheel`. Chân vẫn đi như thường. Người khác vẽ bằng một clip cho cả thân khi tắt cờ `footwork`, nên lúc họ chạy thì không thấy tay.
- **Máy quay** đáp lại chiêu theo `shake` trong bảng, ở mọi vùng. Nhát chém thứ ba thì chỉ khi vùng bật `WORLD_AREA_PREVIEW` hoặc trang bật cờ `feel`.
- **Nút:** đang hồi thì viền sáng và có số giây. Còn thiếu thứ khác (nhiệt, địch sơ hở, kiếm) thì viền thường và ký hiệu mờ. Trang Võ kỹ liệt kê đủ các chiêu với phím, thời gian hồi hoặc điều kiện, và một lời giải thích.
- **Cân bằng:** `node scripts/verify/world-balance.mjs --skills=sword --trips=60` cho người chơi giả lập đi săn 20 phút, một chiêu rồi bốn chiêu, cùng trang bị và cùng hạt ngẫu nhiên. Tu vi hoặc tro mỗi giờ tăng quá 8% là lỗi.
- **Xem hình:** `node scripts/verify/world-skills.mjs` ghi các khung chính của từng chiêu vào `artifacts/world-skills`. Thêm `--cost` để đo lượt vẽ của bốn người cùng lớp ở Quỷ Môn.

**Trong Tháp,** Q là Huyền Nguyệt. Luật nằm ở [`src/game/moon.ts`](../../src/game/moon.ts), số ở `HUYEN_NGUYET` trong `config.ts`. Khung và tầm giống Thế Giới Mở, sức đòn là của Tháp. Năm chiêu cũ của Tháp giữ nguyên luật.

### Bốn chiêu của Võ phu

Số nằm ở [`crafts/fist.ts`](../../src/world/crafts/fist.ts), luật ở [`crafts/fistRules.ts`](../../src/world/crafts/fistRules.ts), hình ở [`worldFistSkills.ts`](../../src/render/worldFistSkills.ts), Song Kình vẫn ở [`worldFists.ts`](../../src/render/worldFists.ts). Tắt `skills_fist` thì không có gì đổi. Trong Võ Đài chỉ dùng khi có thêm cờ `arena_skills`, xem [bốn chiêu trong Võ Đài](#bốn-chiêu-trong-võ-đài).

| Ô | Chiêu | Cần | Bị ngắt | Không có ai trong tầm |
| --- | --- | --- | --- | --- |
| Q | **Song Kình** như cũ, máy quay đẩy ở đòn hai | Hồi như cũ | Như cũ | Lao hết 5 m theo hướng đang lái, không lái thì theo hướng nhìn |
| E | **Hộ Thể:** chặn mọi đòn từ nửa vòng trước mặt, đi 60% tốc độ | Hồi 10 giây | Lướt, ngã hoặc choáng nặng thì mất thế và mất nấc | Vẫn dựng |
| E | **Phát Kình,** thay Hộ Thể khi đang dựng thế. Đủ ba nấc thì tự ra | Đang Hộ Thể | Trước khung 8 | Vẫn ra |
| R | **Địa Chấn:** dập đất, nổ lần hai 90 khung sau ở đúng chỗ cũ, cả hai lần làm ngã địch nhỏ | Vòng quanh nút đầy nhờ đòn trúng | Trước khung 24, mất nửa vòng. Sau đó lần nổ hai vẫn tới, trừ khi người dùng chết | Vẫn dập |
| F | **Liên Hoàn:** hai quyền thấp, rồi đòn kết theo chiêu vừa trúng, mang hệ của chiêu đó | Một chiêu vừa trúng trong 4 giây | Mất các nhịp sau, cửa sổ không mở lại. Ở Thế Giới Mở, từ khung 19 đỡ được và bỏ đòn kết | Vẫn ra theo hướng nhìn |

| Vừa trúng bằng | Đòn kết | Chạm ai |
| --- | --- | --- |
| Song Kình | **Xuyên Tâm** (`chain_thrust`) | Cả hàng dài 4 m |
| Phát Kình | **Đẩy Sơn** (`chain_push`) | Quạt 3,3 m, kẻ nhẹ bị đẩy lùi 1,8 m |
| Địa Chấn | **Toàn Phong** (`chain_whirl`) | Vòng 2,7 m |

- **Tên Phát Kình** là đề xuất. Plan gọi đó là *thả Hộ Thể*, nhưng nút và trang Võ kỹ cần một tên.
- **Giữ thế** 2 giây, mỗi đòn chặn thêm 0,7 giây, tối đa 4 giây. Hết giờ thì hạ tay, không nổ. Không chặn được những đòn mà đỡ cũng không được: đòn của Quỷ Môn, và nước, xương, lửa của ba thủ lĩnh có cờ `lords`. Đủ nấc rồi tự nổ thì không đánh trúng bóng nào trong mê trận của Cửu Vĩ Hồ, vì ở đó chỉ đòn người chơi tự ra mới tính. Nấc càng nhiều thì Phát Kình càng xa, rộng và mạnh.
- **Vòng của Địa Chấn** đầy ở 100: đòn thường 3, đòn thứ ba 5, chiêu 5. Một đòn trúng nhiều kẻ thì mỗi kẻ sau chỉ tính 35%. Địa Chấn không tự nạp cho mình. Vòng không nguội, chết thì mất.
- **Hai lần Địa Chấn** có thể chờ nổ cùng lúc, mỗi lần nhớ chỗ của mình.
- **Dáng khi dựng thế:** `ward_hold` chỉ giữ tay, chân vẫn đi. Trang của mình đọc từ `craft` (`handOf`), người khác thì máy chủ gửi dáng.
- **Mỗi nửa giây** máy chủ nhắc lại Hộ Thể còn đứng, cho người vừa tới gần. Trang tự khép thế nếu quá hai lần không nghe gì.
- **Màu:** gió `#cbf8ff` và bụi. Màu hệ chỉ ở nắm đấm, vạch nấc, vết nứt, răng cưa và viền đòn kết. Tường bụi màu xám để không lẫn với màu cảnh báo.
- **Không có tiếng gốc mới:** mọi tiếng là tiếng có sẵn đổi tông, vì cả game chỉ được dùng 60 giây âm thanh.
- **Đỡ sau quyền thứ hai** (`chain.guards`, từ ngày 30/12/2026, chỉ ở Thế Giới Mở). Trước đây đang Liên Hoàn thì 40 khung không đỡ được. Trong khoảng 100 đòn quái ra mỗi chuyến qua cổng, 75 đòn rơi vào lúc đó: Võ phu mất 1.015 HP mỗi chuyến thay vì 156 khi chỉ có Song Kình, và trung vị là hai lần gục. Nay từ khung 19, ngay sau quyền thấp thứ hai, bấm đỡ là thoát ra và mất đòn kết. Lướt vẫn phải chờ `cancelFrom`. Không khung nào của chiêu đổi, trong trận đấu không có gì đổi.

  | 60 chuyến qua cổng, một mình | Trước | Sau |
  | --- | ---: | ---: |
  | Số lần gục, trung vị một chuyến | 2 | 0 |
  | Tu vi mỗi giờ | 984 | 1.008 |
  | So với chỉ dùng Song Kình | −1,8% | +1,5% |

  Đã thử: chỉ nhận nửa sát thương khi đang Liên Hoàn (còn 1 lần gục), không ai ngắt được (còn 2). Đỡ được từ khung 10 hoặc 18 thì không gục, mất khoảng 510 và 521 HP mỗi chuyến. Từ khung 24 thì mất 743 HP và ở rừng có 3 lần gục trong 60 chuyến. Từ khung 26, đúng lúc đòn kết trúng, thì trung vị ở cổng lại là 2 lần gục. Chọn 19 vì hai quyền thấp vẫn đánh trọn và không ai gục trong 120 chuyến.

  Cái giá nằm ở nhóm đông. Máy chơi giả lập đỡ mọi đòn đỡ được, nên trong nhóm nó bỏ đòn kết cả khi không nguy hiểm: nhóm bốn toàn Võ phu trước đây chỉ kém 1–3% so với một chiêu, nay kém 9–13%. Người thật được chọn giữa đỡ và đánh nốt. Đòn kết mất đi đắt như vậy vì cách chia thưởng trong nhóm, xem [Thu nhập ở Thế Giới Mở](#thu-nhập-ở-thế-giới-mở).
- **Cân bằng:** `node scripts/verify/world-balance.mjs --skills=fist --trips=60`. So với chỉ dùng Song Kình, 60 chuyến: đi một mình tu vi mỗi giờ +2,5% (rừng) và +1,5% (cổng), nhóm hai −5,4% và −3,1%, nhóm bốn toàn Võ phu −13,2% và −8,7%. Máy chơi giả lập đỡ chuẩn mọi đòn, nên Hộ Thể không lợi cho nó bằng cho người thật. Dựng thế và dập đất mỗi khi có thể thì nhóm bốn đi săn chậm hơn 16%, vì quái chết trước khi đòn ra.
- **Xem hình:** `node scripts/verify/world-skills.mjs --calling fist`. Bốn Võ phu ở Quỷ Môn dùng nhiều nhất 52 lượt vẽ trên `low` (trần 62) và 70 trên `medium` (trần 96).

### Bốn chiêu của Trận sư

Số nằm ở [`crafts/seal.ts`](../../src/world/crafts/seal.ts), luật ở [`crafts/sealRules.ts`](../../src/world/crafts/sealRules.ts), hình ở [`worldSealSkills.ts`](../../src/render/worldSealSkills.ts), vòng trận vẫn ở [`worldSeals.ts`](../../src/render/worldSeals.ts). Tắt `skills_seal` thì không có gì đổi. Trong Võ Đài chỉ dùng khi có thêm cờ `arena_skills`, xem [bốn chiêu trong Võ Đài](#bốn-chiêu-trong-võ-đài).

| Ô | Chiêu | Cần | Bị ngắt | Không có ai trong tầm |
| --- | --- | --- | --- | --- |
| Q | **Di Trận:** người và trận đổi chỗ, trận mở lại ở chỗ vừa đứng | Hồi 6 giây, có trận trong 12 m và có đường tới | Trước khung 8 thì không ai đổi chỗ. Từ khung 8 đi hết đường, không bất tử | Vẫn đổi |
| E | **Bày Trận** như cũ | Hồi như cũ | Trước khung 24 thì không có trận | Vẫn đặt |
| R | **Đại Trận:** trận nở từ 3 m ra 5 m, đánh mọi kẻ bên trong, các nhịp sau mạnh hơn 25% | Vòng quanh nút đầy nhờ nhịp trận trúng, có trận trong 12 m | Trước khung 32 thì trận giữ 3 m, mất nửa vòng | Vẫn mở |
| F | **Khai Trận:** mọi nhịp còn lại đánh cùng lúc, mạnh hơn 30%, rồi trận tan | Có trận trong 12 m | Trước khung 14 thì trận còn nguyên | Vẫn nổ |

- **Vòng của Đại Trận** đầy ở 100, mỗi nhịp trúng được 5. Một nhịp trúng nhiều kẻ thì mỗi kẻ sau chỉ tính 35%. Đòn của Đại Trận và Khai Trận, và nhịp của trận đã nở, không nạp. Vòng không nguội, chết thì mất.
- **Hai trận:** Di Trận chọn trận gần hướng đang lái nhất, không lái thì theo hướng nhìn. Đại Trận và Khai Trận dùng cho cả hai.
- **Trận chờ chiêu:** đã bấm thì trận không tắt trước khi chiêu có tác dụng, nhưng cũng không đánh thêm nhịp nào. Đại Trận bấm muộn vẫn còn hai nhịp.
- **Di Trận không đi qua** băng kín và nước. Chỗ ra bị đá chắn thì lệch sang bên, miễn còn trong vòng trận.
- **Lực** của Đại Trận và Khai Trận tính từ lực lúc bày trận. Sức làm vỡ tư thế không đổi theo trang bị. Khai Trận chỉ phá khóa Quỷ Môn nếu một trong các nhịp nó gom phá được.
- **Trang vẽ trước** mọi nhịp của ba chiêu, cả lúc trận đổi chỗ, nở và nổ. Máy chủ không xác nhận trong 0,6 giây, hoặc báo `broken`, thì trận trở lại như cũ. Ai bị trúng thì chờ máy chủ.
- **Trong mê trận của Cửu Vĩ Hồ** (cờ `lords`), Đại Trận và Khai Trận bấm sau khi sương tan được tính là đòn tự ra, kể cả với trận đặt từ trước. Bấm trước khi sương tan, hoặc nhịp của trận đặt từ trước, thì không tính.
- **Lặng trước khi nổ:** vành thứ hai của Đại Trận ra hết ở khung 24, băng hoa văn mở xong ở khung 28, rồi không gì động cho tới khung 32.
- **Màu:** mực, ngọc và màu hệ của trận. Không chiêu nào tô kín vòng: Đại Trận chỉ vẽ mặt trống ở vành từ 3 m tới 5 m, dưới mọi dấu cảnh báo.
- **Không có tiếng gốc mới,** như Võ phu.
- **Cân bằng và xem hình:** như Kiếm Sĩ, với `--skills=seal` và `--calling seal`. Hai cảnh `shift_wide` và `unseal_wide` chụp Di Trận và Khai Trận với trận đã nở 5 m. `node scripts/verify/world-seal.mjs` chơi thử ba chiêu qua máy chủ thật, có người thứ hai đứng nhìn.

### Chỗ dành cho từng lớp

Mỗi lớp có tệp riêng, tệp chung chỉ nối chúng lại. Làm chiêu cho một lớp thì không phải sửa dòng nào của lớp khác.

| Việc | Tệp của lớp | Nơi nối |
| --- | --- | --- |
| Bảng chiêu, điều kiện, tiếng, nhịp trang tự vẽ, dáng tay khi rảnh | `src/world/crafts/<lớp>.ts` | `crafts/craft.ts` |
| Luật ở máy chủ | `src/world/crafts/<lớp>Rules.ts` | `crafts/rules.ts` |
| Hình | `src/render/world{Sword,Fists,FistSkills,Seals,SealSkills}.ts`, có `act`, `broken`, `draw`, `clear` | `crafts` trong `worldEffects.ts` |
| Tên, ký hiệu, lời giải thích, vòng đo quanh nút | `src/ui/crafts/<lớp>` | `src/ui/crafts/index.ts` |
| Cảnh để chụp và đo | `scripts/verify/skills/<lớp>.mjs` | `world-skills.mjs --calling` |

### Thêm một chiêu

| Bước | Nơi sửa | Việc |
| ---: | --- | --- |
| 1 | `src/world/crafts/<lớp>.ts` | Thêm một mục vào `skills`. Tên mục là tên dáng gửi qua mạng. Ghi `phases(lấy đà, hiệu lực, thu đòn)`, `cancelFrom`, `buffer`, `cooldown`, `clip`, `marks`. Chỉ dùng một đoạn của clip thì ghi `part` (từ khung nào, tới khung nào, trong bao nhiêu khung), chân không tham gia thì ghi `aloft`. Làm ngã người thì ghi `fells`. Bị ngắt mà từ một khung khác `startup` đã chắc có tác dụng thì ghi `sure`. Giữ `planned: true` cho tới bước 7 |
| 2 | `scripts/<model>/clips.mjs`, `scripts/assets/contract.json` | Dựng clip và ghi độ dài. Mọi mốc phải nằm trong clip |
| 3 | `src/world/crafts/<lớp>Rules.ts`, `lacks` trong bảng của lớp | Viết luật, số đọc từ bảng. Mỗi mục của `Rules` đều tùy chọn. Chiêu còn thiếu gì thì `lacks` trả về lý do. Chặn lướt tới `cancelFrom` thì đặt `p.free`, như `begin` trong `crafts/common.ts`. Buổi tập, cõi hay trận đấu có thể đưa người chơi ra khỏi vùng giữa chiêu rồi trả về sau nhiều giây, nên `step` phải bỏ những gì còn dở, như trong `sealRules.ts` |
| 4 | `src/world/protocol.ts`, `src/world/wire.ts` | Thường không cần: `z.act` báo chiêu đang ở nhịp nào bằng sự kiện `act`. Chiêu phát loại sự kiện mới thì thêm tên vào `Effect` và vào **cuối** danh sách `kinds`, tối đa 32 loại. Thiếu trong `kinds` thì trang không vẽ gì, và tiếng bị phát sai |
| 5 | `led` trong bảng của lớp, `src/world/prediction.ts`, `src/world/telegraph.ts` | Nhịp nào trang vẽ trước, dáng hiện ngay khi bấm, và dấu báo cho đối thủ |
| 6 | `actors/manners.ts`, `worldActor.ts`, `stride` trong `callings.ts`, tệp hình của lớp | Thêm một dòng cho clip vào bảng của lớp: chuyển dáng trong bao lâu, chân có được chạy tiếp hay không, dáng nào thay khi chưa có clip. Sau đó là tốc độ đi, vệt và hạt. Rung và tiếng đọc từ `marks`. Khung phải khớp với `marks` trong bảng |
| 7 | `src/world/crafts/<lớp>.ts`, `src/ui/crafts/<lớp>` | Bỏ `planned`, đặt tên và ký hiệu cho nút, viết lời giải thích cho trang Võ kỹ (`says`) và điều kiện nếu chiêu không có hồi (`takes`) |
| 8 | `tests/world/{moves,moveTimings,wire}.test.ts`, `tests/world/moveClips.test.mjs` | Thêm số của chiêu mới và loại sự kiện mới. Số của chiêu cũ không được đổi |

## Thu nhập ở Thế Giới Mở

Đo ngày 30/12/2026 bằng `node scripts/verify/world-balance.mjs --classes --trips=60 --sizes=1,2,4`: mỗi lớp 60 chuyến 20 phút trên mỗi đường, người mới 480 tu vi, cờ `realm,classes` như bản công khai, cùng hạt ngẫu nhiên cho ba lớp, máy i5-12400F, node v24.22.3. `--skilled` thêm `skills` và cờ chiêu của từng lớp, nên cả ba có bốn chiêu. "Giữ cự ly" là `--preview --spacing`: máy chơi đứng ở khoảng cách tốt nhất của lớp mình. Mỗi ô là trung vị tu vi mỗi giờ của Võ phu / Kiếm Sĩ / Trận sư, rồi lớp thấp nhất kém lớp cao nhất bao nhiêu. "Trước" là bản trước khi đổi Bày Trận và Liên Hoàn (`773afe0f`).

| Cách chơi | Đường | Trước | | Sau | |
| --- | --- | --- | ---: | --- | ---: |
| Một mình, một chiêu | Rừng trúc | 996 / 936 / 984 | 6,0% | 996 / 936 / 1.008 | 7,1% |
| Một mình, một chiêu | Qua cổng | 984 / 960 / 960 | 2,4% | 984 / 960 / 1.008 | 4,8% |
| Một mình, bốn chiêu | Rừng trúc | 1.020 / 1.008 / 958,5 | 6,0% | 1.011 / 1.008 / 984 | 2,7% |
| Một mình, bốn chiêu | Qua cổng | 984 / 1.008 / 993 | 2,4% | 1.008 / 1.008 / 1.002 | 0,6% |
| Giữ cự ly, một chiêu | Rừng trúc | 990 / 981 / 930 | 6,1% | 990 / 981 / 925,5 | 6,5% |
| Giữ cự ly, một chiêu | Qua cổng | 1.071 / 1.050 / 939 | **12,3%** | 1.071 / 1.050 / 969 | 9,5% |
| Giữ cự ly, bốn chiêu | Rừng trúc | 996 / 973,5 / 916,5 | 8,0% | 978 / 973,5 / 933 | 4,6% |
| Giữ cự ly, bốn chiêu | Qua cổng | 1.032 / 1.080 / 969 | **10,3%** | 1.074 / 1.080 / 981 | 9,2% |
| Nhóm hai, một chiêu | Rừng trúc | 894 / 900 / 808,5 | **10,2%** | 894 / 900 / 874,5 | 2,8% |
| Nhóm hai, một chiêu | Qua cổng | 906 / 886,5 / 901,5 | 2,2% | 906 / 886,5 / 937,5 | 5,4% |
| Nhóm hai, bốn chiêu | Rừng trúc | 897 / 840 / 792 | **11,7%** | 840 / 840 / 825 | 1,8% |
| Nhóm hai, bốn chiêu | Qua cổng | 948 / 888 / 903 | 6,3% | 903 / 888 / 931,5 | 4,7% |
| Nhóm bốn, một chiêu | Rừng trúc | 645 / 663 / 843 | **23,5%** | 645 / 663 / 795 | **18,9%** |
| Nhóm bốn, một chiêu | Qua cổng | 696 / 735 / 886,5 | **21,5%** | 696 / 735 / 922,5 | **24,6%** |
| Nhóm bốn, bốn chiêu | Rừng trúc | 600 / 687 / 798 | **24,8%** | 555 / 687 / 768 | **27,7%** |
| Nhóm bốn, bốn chiêu | Qua cổng | 721,5 / 792 / 874,5 | **17,5%** | 666 / 792 / 889,5 | **25,1%** |

- **Đạt:** đi một mình hoặc nhóm hai, ở mọi cách chơi, ba lớp cách nhau không quá 10%. Trước đây bốn hàng vượt.
- **Hai đường của cùng một lớp** cách nhau không quá 10% khi đi một mình. Riêng Trận sư nhóm hai có bốn chiêu thì rừng kém cổng 11,4% (trước 12,3%), và nhóm bốn thì cách nhau 7–17%.
- **Tro** đi cùng tu vi: một mình 231–261 mỗi giờ, nhóm hai 204–224, nhóm bốn 135–219.
- **Chưa đạt: nhóm bốn người cùng một lớp.** Ba trong bốn hàng nay cách nhau xa hơn trước, chỉ rừng trúc một chiêu là gần lại. Trận sư đánh từ xa và trận trúng mọi kẻ bên trong, nên gần như con nào cô cũng góp đòn. Kiếm Sĩ và Võ phu phải chạy tới, quái thường chết trước khi cả bốn kịp đánh trúng, mà ai không đánh trúng thì không được tính. Hạ ngưỡng góp sức từ 10% xuống 2% máu của quái không đổi gì (lệch vẫn 21–24%). Đổi số đòn của Trận sư cũng không sửa được, vì đi một mình cô không hơn ai.

  **Đề xuất, chờ chủ dự án quyết định vì là luật chia thưởng của bản đang chạy:** quái thường chết thì mọi người trong nhóm còn sống ở trong 12 m đều được tính. Thử 20 chuyến: lệch còn 1,0% với một chiêu, 4,9% với bốn chiêu, và nhóm bốn kiếm 910–1.010 tu vi mỗi giờ thay vì 560–920, tức bằng đi một mình. Nếu làm thì cần lời báo cho người chơi, và đo lại 60 chuyến với `--sizes=4`, có và không có `--skilled`.

### Các số đã đổi ngày 30/12/2026

| Số | Trước | Sau | Vì sao | Đo được |
| --- | ---: | ---: | --- | --- |
| Hồi chiêu Bày Trận, `inscribe.cooldown` | 480 khung (8 giây) | 420 khung (7 giây) | Trận sư giữ cự ly ở đường cổng kiếm ít hơn Kiếm Sĩ 10,57%, nhóm hai trong rừng kém 10,2% | Còn kém 7,7% và 2,8% |
| Đỡ khi đang Liên Hoàn, `chain.guards` | Không đỡ được | Từ khung 19 | Võ phu gục hai lần mỗi chuyến ở cổng | Không gục, xem [bốn chiêu của Võ phu](#bốn-chiêu-của-võ-phu) |

- **Bày Trận, đã thử:** lực trận tăng 5% hoặc 10% (`force` 0,84 và 0,88) thì đường cổng vẫn lệch 13,2% và 11,5%. Hồi 6 giây (360 khung) thì lệch 9,4% ở rừng và 9,0% ở cổng, không hơn 7 giây. Nhịp nổ của nét thứ ba rộng hơn không đổi gì.
- **Trận sống 8 giây, hồi 7 giây:** bày ngay khi vừa hồi thì trận cũ tan sớm và mất nhịp cuối. Sức của riêng Bày Trận khi chỉ bày rồi đứng yên vẫn dưới 80% so với chỉ vẽ nét thường (`tests/world/sealSkills.test.ts`).
- **Võ Đài không đổi:** trong trận nút này hồi 4 giây cho mọi lớp (`terms.rest`), lực lấy từ `bouts.ts`. Chạy `world-duels.mjs` 400 trận mỗi ô ở bản trước và bản sau, có và không có bốn chiêu, ra đúng từng con số như nhau.
- **Bày Trận đang mở trên bản công khai.** Lời báo cho người chơi khi mở bản này:
  - Tiếng Việt: *Trận sư: Bày Trận hồi 7 giây, trước đây 8 giây. Áp dụng ở Thế Giới Mở.*
  - English: *Trận sư: Bày Trận (Formation) is ready again after 7 seconds instead of 8, in the Open World.*

### Đề xuất, chưa làm

- **Tháp:** Bày Trận trong Tháp vẫn hồi 8 giây (`circle.rests` trong `src/game/sealTable.ts`). Đổi sang 420 cho giống Thế Giới Mở là đổi luật của Tháp, cần tên luật mới và chờ đầu mùa. Để cân bằng thì không cần: tầng trung vị của ba lớp trong Tháp đang cách nhau 0–7,1% ([số đo](expansion-balance.md#các-giới-hạn-đo-lại-ngày-30122026)). Chưa đo Tháp với 420.
- **Bốn cặp lệch ở luật cũ của Băng Hồ** (luật dùng khi tắt `arena`, nay chỉ còn chiến bang, đang đóng): số đo và đề xuất ở mục [Cân bằng](#cân-bằng) của giao đấu khác lớp.

## Trên bản công khai

`WORLD_FEATURES` trong `deploy/k3s/app.yaml` có `realm,classes` từ ngày 28/12/2026, theo quyết định của chủ dự án. Lúc đó chưa có người thật nào thử cả ba lớp. Từ ngày 31/12/2026 có thêm [nền](operations.md#mo-nen) và các phần mở rộng. Trước đó chỉ có chọn lớp và võ cảnh.

- **Đang mở:** chọn lớp, đổi lớp, mười cảnh và ba lần phá cảnh, bốn chiêu của cả ba lớp, ngã và choáng nặng, Võ Đài (cả bốn chiêu trong trận), tự đi trên bản đồ (`routes`), sở trường (`arts`) và phần lớn nội dung khác.
- **Vẫn đóng:** đấu hạng (`ranked`, sẽ mở chạy thử cùng [luồng cân bằng](vo-dai-hai-luong.md)), mùa (`season`, chờ 30 trận giữa người thật, tám tuần), bang hội và chợ (`guild`, `market`, cần người trực), và `pvp`, cách đấu cũ ở Băng Hồ mà Võ Đài đã thay. Giao đấu khác lớp chơi ở Võ Đài.
- **Đóng lại:** bỏ `classes` khỏi dòng đó rồi merge. Lớp đã chọn được giữ, ai cũng đánh như Kiếm Sĩ cho tới khi mở lại.
- **Thử riêng phần chọn lớp:** `HK_FEATURES=realm,classes node scripts/verify/world-calling.mjs`. `tests/world/public.test.ts` đọc thẳng tệp triển khai.

## Chọn lớp

- **Màn hình:** [`WorldCalling.tsx`](../../src/ui/WorldCalling.tsx). Ba lớp đứng cạnh nhau và tự đánh hình nhân. Chưa lớp nào được chọn sẵn.
- **Đánh thử:** [`rehearsal.ts`](../../src/world/rehearsal.ts) chạy đúng luật chiến đấu ngay trong trang. Không có gì gửi lên máy chủ và không ai được thưởng.
- **Tạo nhân vật:** `GET /world/session` trả danh sách `callings` đang mở. Khi cờ tắt, danh sách rỗng và người chơi thấy màn đặt tên như cũ. `POST` nhận thêm `calling`, mã lạ hoặc chưa mở bị từ chối.
- **Thử trọn đường:** `node scripts/verify/world-calling.mjs` đi từ chọn lớp tới phá cảnh đầu rồi đổi lớp, cùng lúc trên máy tính và điện thoại.

## Lời theo lớp

Mỗi lớp có câu riêng trong từ điển, đặt cạnh câu chung: `cut` là *Chém*, `cut_fist` là *Đấm*, `cut_seal` là *Vẽ phù*. Phần lớn nằm ở [`src/i18n/vi/craft.ts`](../../src/i18n/vi/craft.ts), tên vật và cảnh giới ở [`things.ts`](../../src/i18n/vi/things.ts), kèm bản tiếng Anh. [`src/world/voice.ts`](../../src/world/voice.ts) tìm **cả câu**, không thay từng chữ bên trong, nên tên người chơi có chữ *Kiếm* vẫn giữ nguyên. Võ phu dùng mười tên võ cảnh cũ. Kiếm Sĩ và Trận sư dùng tên Luyện khí:

Cảm Khí, Dẫn Khí, Khai Khiếu, Tụ Nguyên, Ngưng Phách, Ngự Vật, Chiếu Tâm, Hợp Cảnh, Chân Nhân, Quy Nguyên.

- **Khi cờ tắt:** mọi lời giữ nguyên như trước.
- **Trong tổ đội:** mỗi người hiện lớp và số cảnh, ví dụ "Võ phu · Cảnh III", vì hai đường tu gọi cùng một cảnh bằng hai tên.
- **Viết lời mới:** viết câu chung cho Kiếm Sĩ, rồi thêm câu `_fist` và `_seal` ở cả hai ngôn ngữ nếu có chữ của kiếm. Câu ghép từ nhiều phần thì đổi từng phần trước khi ghép. `tests/world/voicePages.test.ts` mở mọi trang bằng Võ phu và Trận sư, còn sót chữ của kiếm thì báo lỗi. Lời truyện giữ nguyên cho cả ba lớp.
- **Gọi người chơi:** mọi trang dùng *nhân vật*, dù cờ bật hay tắt. *Kiếm Sĩ* chỉ còn là tên lớp.

## Model Võ phu

- **Nguồn:** `scripts/vophu/figure.glb` và `figure.webp`. [`scripts/vophu/build.mjs`](../../scripts/vophu/build.mjs) đặt hình lên khớp của kiếm sĩ rồi ghi `public/assets/vophu.glb`. Dựng lại bằng `node scripts/assets/build.mjs --only vophu`.
- **Hoạt ảnh:** cả mười bảy đoạn nằm trong [`scripts/vophu/clips.mjs`](../../scripts/vophu/clips.mjs). Tám đoạn luôn dùng: đứng, chạy, ba cú đấm, thế đâm, thế quét và Song Kình. Chín đoạn sau cờ `clips` của trang: vận chiêu, lướt, đỡ, hai thế gạt, trúng đòn, đi rình, gục và Thi lễ. Cờ này đã mở cho mọi người từ 31/12/2026. Khi tắt, chín đoạn đó lấy từ kiếm sĩ.
- **Tám đoạn nền** nằm trong [`scripts/vophu/bearing.mjs`](../../scripts/vophu/bearing.mjs): thế chiến đấu, đi bộ, chạy nhanh, xoay hai bên sau cờ `clips`; ngã, đứng dậy, choáng nặng hiện khi máy chủ bật `falls`.
- **Ba bộ quyền:** Quấn vải, Nhật quyền, Vũ quyền. Người chơi thấy bộ đang đeo của chính mình và của người khác.
- **Tải:** chỉ tải khi có một Võ phu ở gần, theo danh sách `ON_CALL` trong [`src/render/late.ts`](../../src/render/late.ts). Trong lúc chờ, người đó hiện bằng hình kiếm sĩ. Sân hồ không tải model này.
- **Thử bằng trình duyệt:** `pnpm build:world && pnpm build:world:web && node scripts/verify/world-fist.mjs`.

## Trận sư

- **Nét phù:** đánh từ 7 m, mỗi nét một đích, lực bằng 80% nhát kiếm. Nét thứ ba chạy theo đường thẳng khi có thế đâm, hoặc nở quanh kẻ trúng khi có thế quét.
- **Bày Trận:** vòng 3 m trên đất, sống 8 giây, hồi 7 giây ở Thế Giới Mở. Hai hệ đang mang chung một vòng khi có một địch, hoặc chia hai vòng khi có hai địch. Vòng nổ một nhịp rồi đốt mỗi giây. Bày lần nữa thì trận cũ tan.
- **Lực của trận:** nhịp đầu 115%, bảy nhịp sau mỗi nhịp khoảng 24%, cả tám nhịp cộng lại 280% một lần phóng kiếm. Bản thiết kế đầu tiên chia đều 35% mỗi giây. Tổng không đổi, nhưng nhịp đầu nặng hơn để người chơi thấy trận có tác dụng ngay.
- **Đặt ở đâu:** kẻ đang lao tới thì vòng nằm trước mặt Trận sư 3,4 m, đúng chỗ kẻ đó sẽ dừng. Kẻ đứng xa hoặc đang đuổi người khác thì vòng nằm ngay dưới chân.
- **Ba hệ:** Phong Trận mạnh với Xác đuối, Lôi Trận ngắt phép Ma đèn, Thạch Trận phá khóa Quỷ Môn. Chỉ nhịp đầu ngắt được phép.
- **Trấn Lộ:** vòng nằm gần dấu trấn thì cháy 12 nhịp với cùng tổng lực.
- **Số liệu:** mục `array` và `stroke` trong [`src/world/callings.ts`](../../src/world/callings.ts). Bài thử: `tests/world/seal.test.ts`.

### Model Trận sư

- **Nguồn:** `scripts/transu/figure.glb` và `figure.webp`. [`scripts/transu/build.mjs`](../../scripts/transu/build.mjs) dùng chung các bước với Võ phu trong [`scripts/ronin/fit.mjs`](../../scripts/ronin/fit.mjs). Dựng lại bằng `node scripts/assets/build.mjs --only transu`.
- **Ba cây bút:** Bút trúc, Nhật bút, Vũ bút, tiện bằng mã trong [`scripts/transu/brushes.mjs`](../../scripts/transu/brushes.mjs).
- **Hoạt ảnh:** cả hai mươi đoạn nằm trong [`scripts/transu/clips.mjs`](../../scripts/transu/clips.mjs). Ba đoạn `shift`, `grand`, `unseal` chỉ hiện khi có `skills_seal`. Tám đoạn luôn dùng: đứng, chạy, ba nét, thế đâm, thế quét và Bày Trận. Chín đoạn sau cờ `clips` (đã mở), giống Võ phu. Khi gục, bút rời tay: [`drop.mjs`](../../scripts/transu/drop.mjs) tính đường rơi, và bút có khớp riêng tên `brush`. Tám đoạn nền, như của Võ phu, nằm trong [`scripts/transu/bearing.mjs`](../../scripts/transu/bearing.mjs).
- **Vải:** tà trước đi theo hai đùi. Tà sau, dải giấy phía sau và đuôi tóc mới đung đưa.
- **Tải:** chỉ tải khi có một Trận sư ở gần, như Võ phu.
- **Thử bằng trình duyệt:** `pnpm build:world && pnpm build:world:web && node scripts/verify/world-seal.mjs`.

## Giao đấu khác lớp

Mọi lớp vào được đấu tay đôi, cờ PvP và chiến bang. Ai cũng có 300 HP. Trang bị, võ cảnh và sở trường không cộng lực, như trước. Phần này nói về bãi ở Băng Hồ khi cờ `arena` tắt, và về chiến bang. Trên bản công khai cả `pvp` và chiến bang đều đóng. Trận trong [Võ Đài](#võ-đài) có số liệu riêng.

| | Võ phu | Kiếm Sĩ | Trận sư |
| --- | --- | --- | --- |
| Đòn thường | 14 HP, tầm 2,4 m | 11 HP, tầm 3,1 m | 9 HP, tầm 4,5 m |
| Nút phi kiếm | Lao tới đích trong 8 m | Phóng kiếm, tầm 11 m | Vòng 3 m, đặt trong 7,5 m |
| HP mất vì nút phi kiếm | 24, 26 hoặc 29 | 22, 24 hoặc 27 | 22, 24 hoặc 27 |
| Tốc độ đi khi đang ra đòn | 50% | 35% | 35% |

- **Báo trước:** đòn nào cũng báo 40 nhịp (0,67 giây) rồi mới trúng. Cú lao hiện thành dải thẳng, trận hiện thành vòng tròn.
- **Song Kình:** bám theo đích cho tới 12 nhịp cuối, rồi lao thẳng. Sau lúc đó đi bộ không kịp thoát, phải đỡ hoặc lướt.
- **Bày Trận:** vòng bám theo đích cho tới 26 nhịp cuối, rồi nằm yên. Đi bộ cũng không kịp ra khỏi vòng. Vòng chỉ nổ một nhịp và trúng mọi địch đứng trong. Trận sư đỡ hoặc lướt trước khi vòng nổ thì vòng tan.
- **Kết quả trận:** có thêm trường `callings` khi có người không phải Kiếm Sĩ. Trận giữa hai Kiếm Sĩ ghi như cũ.
- **Số liệu:** [`src/world/bouts.ts`](../../src/world/bouts.ts), tách khỏi số liệu đánh quái. Bài thử: `tests/world/bouts.test.ts` (luật), `tests/world/bouts-{fist,seal,both}.test.ts` (cân bằng từng cặp) và `node scripts/verify/world-bouts.mjs`.

### Cân bằng

Số liệu ở trên do máy tìm: người chơi giả lập trong `tests/world/duels.ts` tự đấu với nhau. Họ có ba mức tay nghề (mới, quen, giỏi) khác nhau về phản xạ, tỉ lệ đỡ và lướt. Mỗi bên chọn khoảng cách có lợi nhất cho mình. Tỉ lệ được ước từ chênh lệch HP cuối trận, 60 trận cho mỗi cặp khoảng cách:

| Bên thứ nhất gặp bên thứ hai | Mới | Quen | Giỏi | Trung bình |
| --- | ---: | ---: | ---: | ---: |
| Võ phu gặp Kiếm Sĩ | 44% | 53% | 60% | 52% |
| Trận sư gặp Kiếm Sĩ | 45% | 47% | 52% | 48% |
| Võ phu gặp Trận sư | 55% | 47% | 43% | 48% |

- **Đạt:** tính trung bình ba mức tay nghề, không bên nào thắng quá 55%. Bài thử giữ điều này.
- **Chưa đạt ở từng mức:** Võ phu giỏi thắng Kiếm Sĩ giỏi 60%, Trận sư giỏi thắng Võ phu giỏi 57%.
- **Chưa đo:** người thật, trận hai người mỗi bên trong chiến bang, hai bên khác tay nghề. Trận sư có thể mạnh hơn trong chiến bang vì vòng trúng nhiều người.
- **Trước khi bật cờ:** đề nghị khi đó là cho người thật đấu thử rồi chỉnh lại `bouts.ts`. Cờ `pvp` nay không mở nữa, `arena` thay nó.
- **Mẫu lớn hơn, đo lại ngày 30/12/2026:** `node scripts/verify/world-sparring.mjs --blocks=10`, 38.880 trận, đảo hai bên. Bốn trong chín ô nằm ngoài 45–55%: Võ phu mới gặp Kiếm Sĩ mới 44,5%, Trận sư mới gặp Kiếm Sĩ mới 43,6%, Trận sư giỏi gặp Kiếm Sĩ giỏi 55,7%, Võ phu giỏi gặp Trận sư giỏi 40,4%. Năm ô còn lại từ 47,1 đến 53,6%.
- **Đề xuất cho bốn ô đó, đã theo từ 31/12/2026:** không chỉnh thêm bảng `bouts`, mà mở `arena` để giao đấu dùng số của Võ Đài. Có đủ bốn chiêu thì cả chín ô ở đó nằm trong 47–53%. Luật cũ khi ấy chỉ còn dùng trong chiến bang. Đã thử trên luật cũ, 11.664 trận mỗi lần, không cách nào sửa được cả bốn:
  - Trận sư đặt trận trong 7 m thay vì 7,5 m: vẫn bốn ô lệch.
  - Lực Bày Trận giảm 6%: Trận sư mới chỉ còn thắng Kiếm Sĩ mới 33%.
  - Cả hai cùng lúc: 33%, và Võ phu giỏi gặp Trận sư giỏi vẫn 44%.
  - Lấy nguyên bảng một chiêu của Võ Đài với 200 HP: còn hai ô lệch, Võ phu gặp Trận sư 61% ở mức mới và 60% ở mức quen.

## Võ Đài

Nằm sau cờ `arena`, mở trên bản công khai từ 31/12/2026, lúc đầu với số trận cùng lúc thấp (`WORLD_ARENA_LIMIT=4`) vì sức chứa chưa đo. Cách bật, giới hạn và cách rút lại ở [operations.md](operations.md#võ-đài). Mỗi người đấu bằng sức của chính mình, theo hàm `numbers` trong [`src/world/bouts.ts`](../../src/world/bouts.ts). Máy chủ, trang và máy đấu giả lập cùng gọi hàm này.

| Từ Thế Giới Mở | Trong trận |
| --- | --- |
| HP tối đa | 200 × HP nhân vật ÷ HP gốc của lớp |
| Lực | Sức đòn của lớp × lực ÷ 100 |
| Tốc | Rút ngắn phần thu đòn, 19 khung ở tốc 100. Phần báo trước vẫn là 40 khung |
| Cảnh giới | Đã nằm trong HP và lực, không cộng thêm lần nữa |
| Nét Lưỡi rộng | Mọi đòn thường xa hơn 3% và nhẹ hơn 2% |
| Nét Nhẹ chân | Lướt thoát một đòn thì được trả lại 9 khung hồi lướt |
| Thú, phước, đồ dùng một lần | Không mang vào |

- **Trước trận:** hai bên thấy Lực chiến của nhau và từng phần tạo nên nó.
- **Ba hiệp:** ai thắng hai hiệp trước thì thắng trận. Mỗi hiệp tối đa 90 giây, hết giờ thì so phần trăm HP còn lại. Hiệp hòa không tính cho ai.
- **Giữa hai hiệp:** nghỉ 8 giây, HP đầy lại, và mỗi bên được chọn bộ khác. Đối thủ chỉ biết khi hiệp mới bắt đầu.
- **Mép sàn:** giữ người lại chứ không xử thua. Đòn nào trúng ở giữa sàn cũng trúng ở mép với cùng số HP. Mép chặn cú lướt lao ra ngoài, và lúc không trúng đòn hết ngay ở đó. Lướt dọc theo mép vẫn như ở giữa sàn.

  Đo bằng máy đấu ngày 29/12/2026, 400 trận mỗi ô (`node scripts/verify/world-duels.mjs --edge --games=400`). So người luôn dựa mép với chính người đó ở giữa sàn, theo cách nào thắng nhiều nhất: đánh như thường, đứng yên, hoặc dựa y như vậy vào một vạch không chặn ai. Sai số khoảng 5 điểm.

  - Kiếm Sĩ dựa mép không hơn ở giữa sàn: chênh tối đa 1 điểm trước mọi lớp. Kiếm Sĩ giỏi trước Kiếm Sĩ thắng 62%, bằng khi đứng yên. Đánh như thường thì 52%, vì máy đấu hay lùi quá nhiều.
  - Ai cũng thua nhiều khi lướt vào mép: tay giỏi chỉ còn thắng 5 đến 30%.
  - Võ phu dựa mép trước Trận sư vẫn hơn 5 đến 6 điểm ở cả ba mức tay nghề. Các cặp còn lại từ kém 11 đến hơn 8 điểm.
  - Bật cờ `falls` thì gần như vậy: Kiếm Sĩ hơn tối đa 4 điểm, Võ phu trước Trận sư hơn 5 đến 7 điểm, lướt vào mép còn thắng 4 đến 30%.
- **Cân bằng:** lời mời hoặc lượt tìm trận có lựa chọn này thì cả hai dùng số của nhân vật mới.
- **Đấu hạng:** nằm sau cờ `ranked`, đang đóng. Sẽ mở ở dạng chạy thử, mùa 1 chờ ít nhất 30 trận giữa người thật. Điểm, danh hiệu, tro và kỳ đấu ở [trang riêng](ranked.md).
- **Đấu với máy:** tìm trận thường quá 30 giây mà chưa gặp ai thì tự vào đấu với máy. Máy mạnh đúng bằng người chơi, lớp và vũ khí ngẫu nhiên, luôn ghi rõ là máy. Người dưới ba trận với người thật gặp mức Mới, còn lại gặp mức Quen; thắng thì lần sau máy giỏi hơn một mức, thua thì kém đi một mức. Vẫn tìm người thật trong lúc đấu. Không ghi kết quả.
- **Đấu bóng:** máy điều khiển đồ của một người chơi khác, ở ba mức Mới, Quen, Giỏi. Không ghi kết quả. Vào từ thẻ Bóng lúc nào cũng được. Khi tìm trận đấu hạng quá 60 giây mà chưa gặp ai, trang mời đấu bóng trong lúc chờ. Tìm được người thật thì trận với bóng dừng lại.

Số của nhân vật mới, 200 HP:

| | Võ phu | Kiếm Sĩ | Trận sư |
| --- | --- | --- | --- |
| Đòn thường | 16 HP, tầm 2,3 m | 10 HP, tầm 3,1 m | 8,5 HP, tầm 4,4 m |
| Bấm đánh được từ | 3 m | 3,7 m | 5,1 m |
| Nút phi kiếm | Lao tới đích trong 8,5 m | Phóng kiếm, tầm 9,5 m | Vòng 3 m, đặt trong 7,25 m |
| HP mất vì nút phi kiếm | 23,8, 25,9 hoặc 29,2 | 22, 24 hoặc 27 | 22,2, 24,2 hoặc 27,3 |
| Tốc độ đi khi đang ra đòn | 50% | 25% | 25% |

### Bốn chiêu trong Võ Đài

Nằm sau cờ `arena_skills`, đang bật trên bản công khai từ 31/12/2026. Trận dùng luật này khi **cả hai** đều có `arena_skills`, `skills`, `falls` và cờ chiêu của lớp mình. Thiếu một cờ thì cả trận giữ bộ một chiêu, số liệu và kết quả y như trước. Bốn ô, tên chiêu, thứ cần có, hồi chiêu và sự kiện đều lấy từ bảng của lớp. Sàn đấu là [`Ring`](../../server/world/ring.ts), một `Zone` mà quái được thay bằng đối thủ, nên không có bộ luật thứ hai.

Mỗi đòn gây sát thương được giữ lại ít nhất **40 khung** trước khi đánh. Trong lúc đó sàn hiện đúng vùng sẽ trúng, màu cảnh báo, đầy dần tới khung trúng:

| Đòn | Hình trên sàn |
| --- | --- |
| Đòn thường, bung thế Hộ Thể, Đẩy Sơn | Hình quạt trước mặt |
| Huyền Nguyệt | Dải ngang 4,2 m ở chỗ trăng mở, rồi vòng 1,65 m khi trăng khép |
| Phi Kiếm | Vạch hẹp tới người bị nhắm. Kiếm bay theo người đó |
| Kiếm Luân | Vòng tròn 3,5 m, báo một lần khi mở. Bấm lần hai thì báo lại vòng phóng kiếm, 40 khung |
| Nhất Thiểm | Dải theo đường lướt, báo trước 45 khung |
| Thốn Lôi | Dải 4 m, rồi vòng 1,35 m ở chỗ sấm sẽ nổ |
| Điểm Tinh | Vòng 1,8 m. Thêm dải từ trận tới sao cho mỗi nhịp đánh dọc đường nối |
| Q cũ: Xuyên Vân, Song Kình | Dải thẳng 4,6 m. Dải 5 m, thêm vòng nhỏ ở cuối đường |
| Địa Chấn | Vòng 2,7 m, rồi vòng 3,7 m cho dư chấn |
| Xuyên Tâm, Toàn Phong | Quạt cho hai nhát đầu, dải hoặc vòng cho nhát cuối |
| Bày Trận, từng nhịp trận, Khai Trận | Vòng 3 m, hoặc 5 m khi đã thành Đại Trận |
| Đại Trận | Vòng 3 m và vành từ 3 m ra 5 m |

- **Chỉ có hình trên sàn** báo đòn trong trận này. Ở trên hình lúc đòn trúng thì trúng, đứng ngoài thì không. Đỡ và lướt vẫn như cũ.
- **Khác Thế Giới Mở:** R của Kiếm Sĩ luôn là Kiếm Luân. Hộ Thể đứng 1,5 giây, dù đã đỡ mấy đòn. Di Trận không đổi chỗ với trận nằm ngoài sàn và không đưa ai ra ngoài mép. Nhất Thiểm chỉ lướt tới người vừa bị đỡ một đòn đánh bằng thân mình, không tính Phi Kiếm, Kiếm Luân hay nhịp trận.
- **Ngã và choáng** theo [luật chung](#ngã-và-choáng-nặng). Đứng dậy rồi thì miễn 6 giây, nên hai người chỉ tìm cách giữ nhau cũng không giữ được lâu hơn một lần ngã.
- **Mỗi hiệp mới** ai cũng hết hồi chiêu, và nhiệt, đòn dồn, vòng trận về 0.
- **Mỗi khung** hai người thay nhau được tính trước. Trước đây người đứng đầu danh sách luôn được tính trước, nên một đòn chạy theo đường có thể trúng hoặc trượt tùy ai là bên thứ nhất. Có ô chênh tới 15 điểm chỉ vì đổi bên. Khi tắt cờ thì thứ tự vẫn như cũ.
- **Bị ngắt** trong lúc còn giữ đòn, do lướt, đỡ hoặc trúng đòn nặng, thì được trả nửa hồi chiêu.

Số của nhân vật mới, 200 HP, nằm trong bảng `skilled` của [`bouts.ts`](../../src/world/bouts.ts):

| | Võ phu | Kiếm Sĩ | Trận sư |
| --- | --- | --- | --- |
| Đòn thường | 11,75 HP, tầm 2,3 m | 9,75 HP, tầm 3 m | 11 HP, tầm 4,2 m |
| Bấm đánh được từ | 3 m | 3,6 m | 4,9 m |
| Chiêu gốc của lớp | Song Kình, trong 9,25 m | Phi Kiếm, tầm 8,75 m | Bày Trận, đặt trong 7,5 m |
| HP mất vì chiêu gốc | 25,1, 27,4 hoặc 30,8 | 17,8, 19,4 hoặc 21,9 | 18,5, 20,2 hoặc 22,7 |
| HP mất vì chiêu khác, khi bảng của lớp ghi 1 nhát | 4,7 | 5,4 | 4,4 |
| Đòn trúng nạp cho chiêu R, so với ngoài đồng | 3,5 lần | 2,25 lần | 4 lần |
| Tốc độ đi khi đang ra đòn | 50% | 25% | 25% |

Đó là số đi với Q cũ. Khi cả hai bên đều có `skills_still` thì trận đấu dùng bảng `stilled`, vì Q không còn đưa ai tới gần nữa. HP, nhịp đòn và hồi chiêu giữ nguyên:

| | Võ phu | Kiếm Sĩ | Trận sư |
| --- | --- | --- | --- |
| Đòn thường | 8,2 HP, tầm 2,3 m | 10,45 HP, tầm 3 m | 14,4 HP, tầm 4,2 m |
| Bấm đánh được từ | 3,35 m | 3,95 m | 4,9 m |
| Chiêu gốc của lớp | Thốn Lôi, trong 4,35 m | Phi Kiếm, tầm 6,3 m | Bày Trận, đặt trong 5,45 m |
| HP mất vì chiêu gốc | 30,7, 33,5 hoặc 37,7 | 21,6, 23,5 hoặc 26,5 | 15,2, 16,6 hoặc 18,6 |
| HP mất vì chiêu khác, khi bảng của lớp ghi 1 nhát | 2,6 | 4,3 | 5,9 |
| Đòn trúng nạp cho chiêu R, so với ngoài đồng | 3,6 lần | 1,6 lần | 4,35 lần |
| Tốc độ đi khi đang ra đòn | 42,5% | 25% | 25% |

### Cân bằng trong Võ Đài

Mục này nói về bộ một chiêu, khi tắt cờ `arena_skills` hoặc khi một bên chưa đủ cờ. Bộ bốn chiêu có [bảng riêng ở dưới](#cân-bằng-khi-có-đủ-bốn-chiêu).

Đo bằng `node scripts/verify/world-duels.mjs`, giữa hai nhân vật mới. Đây vẫn là người chơi giả lập, chưa có trận nào giữa người thật. Tỉ lệ là phần thắng của bên thứ nhất. Cột "Số cũ" đo bằng cùng cách, với số liệu của bãi Băng Hồ ở 200 HP, 1.800 trận mỗi ô. Cột "Số đang dùng" gộp ba lượt với ba bộ hạt giống khác nhau, 4.500 trận mỗi ô.

| Bên thứ nhất gặp bên thứ hai | Tay nghề | Số cũ | Số đang dùng | Một trận dài |
| --- | --- | ---: | ---: | ---: |
| Võ phu gặp Kiếm Sĩ | Mới | 46% | 47% | 34 giây |
| | Quen | 48% | 47% | 56 giây |
| | Giỏi | 45% | 47% | 101 giây |
| Trận sư gặp Kiếm Sĩ | Mới | 56% | **44%** | 42 giây |
| | Quen | 54% | 48% | 68 giây |
| | Giỏi | 52% | 48% | 113 giây |
| Võ phu gặp Trận sư | Mới | 55% | 55% | 35 giây |
| | Quen | 46% | 53% | 59 giây |
| | Giỏi | **36%** | 47% | 101 giây |

- **Chưa đạt:** Trận sư mới gặp Kiếm Sĩ mới còn 44%, ngoài khoảng 45–55%. Võ phu mới gặp Trận sư mới nằm sát mép trên, có lượt đo ra 55,5%. Bước Vf giữ nguyên bộ số này. Bật cờ `arena_skills` thì cả chín ô đều đạt.
- **Sai số:** cùng một ô chênh 1–3 điểm giữa các lượt đo.
- **Hiệp 90 giây:** bảng trên đo khi một trận dài tối đa 120 giây. Đo lại với hiệp 90 giây, 1.200 hiệp mỗi ô, thì tỉ lệ thắng vẫn trong 45–56%. Hiệp giữa hai người giỏi dài trung bình 83–89 giây, nên phần lớn được phân định bằng phần trăm HP.
- **Bài thử:** `tests/world/arenaBalance.test.ts` giữ chặt hai ô: Trận sư mới gặp Kiếm Sĩ mới, ô tệ nhất hiện nay, và Võ phu giỏi gặp Trận sư giỏi, ô mà bộ số này đã sửa. Các cặp còn lại chỉ được nhìn sơ, lấy trung bình ba mức tay nghề, nên bài thử không thấy khi một mức lên và một mức xuống. Sau khi đổi số, chạy lại lệnh đo. Thêm `--strict` thì lệnh báo lỗi khi còn ô ngoài 45–55%.

Bên yếu hơn thắng bao nhiêu, khi hai người cùng lớp và cùng tay nghề. Phần chênh Lực chiến chia đều cho HP và lực, 3.000 trận mỗi ô:

| Kém Lực chiến | Võ phu | Kiếm Sĩ | Trận sư | Chung |
| ---: | ---: | ---: | ---: | ---: |
| 5% | 48% | 39% | 41% | 43% |
| 10% | 49% | 37% | 37% | 41% |
| 20% | 25% | 30% | 27% | 27% |

- **Tay nghề càng cao thì chênh lệch càng nhẹ.** Kém 20%, người mới thắng 18%, người quen 30%, người giỏi 35%.
- **Võ phu gặp Võ phu:** chênh tới 10% gần như không đổi gì, vì Song Kình vẫn cần chín lần trúng để hạ đối thủ ở cả hai bên. Tới 20% thì bên mạnh cần tám, bên yếu cần mười.

Điều rút ra khi tìm bộ số này:

- **Máy đấu quá đều tay thì kết quả không đáng tin.** Võ phu mới gặp Trận sư mới, đổi `stride` của Võ phu từ 0,40 sang 0,41 làm một cự ly nhảy từ 70% xuống 39%. Người thật không thể nhận ra thay đổi nhỏ như vậy.
- **Vì thế người chơi giả lập của Võ Đài có thêm `varies`.** Phản xạ, cự ly và lúc bấm lệch nhau một chút sau mỗi đòn. Thiếu nó, hai người cùng lớp bấm nút phi kiếm cùng một khung suốt trận, lướt qua nhau và hòa 0–0. Các con số đo trước khi có đủ `varies` không so được với bảng trên.
- **Võ phu gặp Trận sư dốc theo tay nghề:** người mới thì Võ phu lợi, người giỏi thì Trận sư lợi. Giảm lực Song Kình làm dốc thoải hơn nhưng Võ phu yếu đi. Thu ngắn tầm đặt trận thì kéo Võ phu lên gần đều ở mọi tay nghề. Kết hợp cả hai từng cho cặp này 52, 50 và 46%, nhưng khi đó Kiếm Sĩ thắng cả hai lớp kia. Phải chỉnh cả ba lớp cùng lúc. Các số trong mục này đo trước khi `varies` có phần lệch lúc bấm, nên chỉ dùng để biết hướng.

### Cân bằng khi có đủ bốn chiêu

Đo ngày 2/1/2027 với Q mới và bảng `stilled`, bằng `node scripts/verify/world-duels.mjs --skills --games=4500 --gaps=1000 --seed=2100000 --strict`, trên hạt giống chưa dùng để chỉnh số:

| Bên thứ nhất gặp bên thứ hai | Mới | Quen | Giỏi | Một trận dài |
| --- | ---: | ---: | ---: | --- |
| Võ phu gặp Kiếm Sĩ | 49% | 53% | 46% | 33, 58 và 78 giây |
| Trận sư gặp Kiếm Sĩ | 52% | 47% | 50% | 30, 61 và 89 giây |
| Võ phu gặp Trận sư | 54% | 54% | 48% | 26, 42 và 82 giây |

Bên yếu hơn thắng bao nhiêu, khi hai người cùng lớp và cùng tay nghề, 1.000 trận mỗi ô, trung bình ba mức tay nghề:

| Kém Lực chiến | Võ phu | Kiếm Sĩ | Trận sư | Chung |
| ---: | ---: | ---: | ---: | ---: |
| 5% | 43% | 43% | 39% | 42% |
| 10% | 37% | 38% | 32% | 36% |
| 20% | 27% | 31% | 18% | 25% |

- **Đạt:** cả chín ô trong 45–55%. Kém 10% thì ô thấp nhất là Trận sư mới gặp Trận sư mới, bên yếu thắng 27%.
- **Ngắn hơn trước:** Võ phu mới gặp Trận sư mới xong trong 26 giây, dưới mức 30 giây giữ ở bộ trước. Hạ sức đòn cho trận dài tới 30 giây thì Võ phu giỏi chỉ còn thắng Kiếm Sĩ giỏi khoảng 40%.
- **Chỉ đổi Q thì lệch hẳn:** Võ phu giỏi thắng Kiếm Sĩ giỏi 14%, Võ phu mới thắng Trận sư mới 68%. Đổi riêng hàng của Võ phu không cứu được, nên cả ba hàng đổi cùng lúc.
- **Bốn số kéo mạnh nhất**, khi tăng 10%: lực Thốn Lôi cho Võ phu thêm 9–18 điểm; tầm Phi Kiếm lấy của Trận sư 23 điểm ở tay mới và 6 điểm ở tay giỏi; tầm đặt trận trả lại 15 điểm ở tay mới; lực Phi Kiếm lấy 5–12 điểm của cả hai lớp kia.

Với Q cũ và bảng `skilled`, đo ngày 30/12/2026 bằng `node scripts/verify/world-duels.mjs --skills --former --games=4500 --gaps=2000 --strict`, cũng giữa hai nhân vật mới và cũng là người chơi giả lập. Họ biết cả bốn phím, và mỗi tay nghề nhận ra hình trên sàn nhanh chậm khác nhau.

| Bên thứ nhất gặp bên thứ hai | Mới | Quen | Giỏi | Một trận dài |
| --- | ---: | ---: | ---: | --- |
| Võ phu gặp Kiếm Sĩ | 53% | 51% | 47% | 34, 56 và 86 giây |
| Trận sư gặp Kiếm Sĩ | 49% | 49% | 50% | 39, 72 và 88 giây |
| Võ phu gặp Trận sư | 51% | 53% | 49% | 30, 58 và 87 giây |

Bên yếu hơn thắng bao nhiêu, khi hai người cùng lớp và cùng tay nghề, 2.000 trận mỗi ô, trung bình ba mức tay nghề:

| Kém Lực chiến | Võ phu | Kiếm Sĩ | Trận sư | Chung |
| ---: | ---: | ---: | ---: | ---: |
| 5% | 44% | 43% | 40% | 42% |
| 10% | 39% | 40% | 32% | 37% |
| 20% | 30% | 35% | 20% | 28% |

- **Đạt:** cả chín ô trong 45–55%. Kém 10% thì ô thấp nhất là Trận sư mới gặp Trận sư mới, bên yếu thắng 26%, vẫn trên mức 25%.
- **Sát mép:** Võ phu mới gặp Trận sư mới xong trong 30 giây, đúng mức ngắn nhất cho phép.
- **Sai số:** 1–2 điểm ở 4.500 trận. Cùng một bộ số, ô Trận sư giỏi gặp Kiếm Sĩ giỏi từng đo ra 50% với 1.200 trận, rồi 55, 53 và 54% với 4.500 trận.
- **Bài thử:** sáu bài có đủ bốn chiêu trong `tests/world/arenaBalance.test.ts`, ba với Q cũ và ba với Q mới, cho mỗi cặp đấu 100 trận ở từng tay nghề. Chúng chỉ thấy lệch từ 17 điểm ở một ô, hoặc 9 điểm khi tính chung ba ô. Sau khi đổi số thì chạy lại lệnh đo.

Điều rút ra khi tìm số:

- **Tìm bằng 300–400 trận mỗi ô là không đủ.** Mỗi cự ly chỉ còn khoảng 40 trận, sai số 5 điểm che hết tác dụng của một bước chỉnh. Từ 1.200 trận trở lên thì kết quả thay đổi đều đặn theo từng số.
- **Đổi mọi số một lúc, rồi mới suy ra từng số.** 24 bộ số quanh bộ đang có, mỗi bộ đẩy một nửa trong 18 số lên và nửa kia xuống, cho biết mỗi số kéo chín ô đi đâu. Từ đó tính ra bộ kế tiếp, đo, rồi tính lại.
- **Kéo mạnh và đều:** lực chiêu gốc (`force`), lực chiêu khác (`art`) và tốc độ nạp chiêu R (`gathers`). Kiếm Luân có sớm hơn thì người giỏi lợi nhiều hơn người mới.
- **Làm thoải dốc theo tay nghề:** `near` của Võ phu cho cặp Võ phu gặp Kiếm Sĩ, `force` của Trận sư cho cặp Võ phu gặp Trận sư.
- **Mỗi bên thích một cự ly.** Võ phu tìm cách đứng xa Kiếm Sĩ, còn Kiếm Sĩ muốn sát lại. Trận sư giữ cự ly vừa. Một ô chỉ đo ở một cự ly thì nói sai về cả cặp.
