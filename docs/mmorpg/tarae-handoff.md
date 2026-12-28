# Hồn Kiếm · Bàn giao sau T01

**28/12/2026 · `codex/mmorpg-areas`.** Đây là kết quả tại mốc T01. Theo yêu cầu tiếp theo, triển khai tiếp T02–T13 trên nhánh thử. Không merge hay push vào `main`. Không đổi cờ trên máy chủ công khai. Chưa có kết luận đủ điều kiện phát hành.

## Đọc tiếp từ đâu

1. [Master prompt](tarae-master-prompt.md) khóa bản sắc ở mục 2, nêu hiện trạng, mục tiêu thử và ca kiểm của 12 mảng ở mục 3, có bốn mẫu hồ sơ ở mục 4. Chọn đúng một chế độ ở mục 7.
2. Đọc [kiến trúc](../ARCHITECTURE.md), [lớp](classes.md) và [bàn giao thế giới mở](handoff.md). Xem lại commit mới và các worktree nhân vật, gameplay trước khi sửa.
3. [Kế hoạch](tarae-plan.md) có chuyến chơi 20 phút, bảng trước/sau, kiểm lại nguồn và thứ tự T00–T13. Dữ liệu ban đầu ở `74ad9a4` sau PR 234. Ưu tiên phần cập nhật PR 235–237 và kết quả bên dưới khi đọc các ghi chú cũ.
4. Tra [khảo sát](area-surveys.md) và [bằng chứng](tarae-evidence.md) theo mảng. Mốc mã của hai tài liệu là `ac2364c`. [Phân tích video](tarae-research.md) giữ ngữ cảnh. Số hình và tiếng của video kế thừa biên bản. Phiên này không xem hay nghe lại video.

## Trạng thái Git và phạm vi

| Mốc | Đã có |
| --- | --- |
| `b85b949` → `74ad9a4` | Tạo nhánh từ `origin/claude/gameplay-video-analysis-cbf569`, gộp `origin/main` ở `021be1a`. `8f7a84a` lưu kế hoạch đầu. |
| `fc4ebff` → `02e175b` | Gộp `580dd1c` rồi sửa kế hoạch cho Trận sư và giao đấu khác lớp đã có từ PR 235 và 236. Chụp lại mốc trước T00. |
| `bdab8c0` · T00 | `WORLD_AREA_PREVIEW` qua `WorldGame.launch`, `Boot`, `Region` và `Zone`. Phòng riêng theo vùng quản lý. `Interest.frame` chỉ gửi `areaPreview: true` khi bật. Bổ sung trần lệnh vẽ cho `world-profile.mjs`. |
| `71258cc` → `32a64c1` | Gộp thêm `origin/main` ở `eb3c980`. PR 237 mang trang đổi lớp và `WORLD_FEATURES=realm,classes` trong `deploy/k3s/app.yaml`. Giữ nguyên cấu hình đó. Hợp nhất `chosen(options)` với cờ vùng trong fixture cục bộ. |
| `f34126f` | Master prompt chi tiết. Đối chiếu 12 mảng, bốn mẫu hồ sơ, 14 mã việc và liên kết nội bộ. |
| `f9aae11` · T01 | Năm thay đổi phản hồi sau công tắc. Giữ nguyên sát thương, hồi chiêu, điểm luyện tập, tiến trình và phần thưởng. |

**Dùng ở máy thử.** `WORLD_AREA_PREVIEW=shore` bật Bến Đèn cùng phòng do vùng đó quản lý. Có thể chọn `lake` hoặc `shore,lake`. Thiếu biến, tên lạ, mục rỗng và `all` đều tắt toàn bộ. Bỏ biến rồi khởi động lại máy chủ thử để quay về bản cũ. Không ghi cờ vào nhân vật hay checkpoint. `WORLD_FEATURES` và `WORLD_PREVIEW_IDS` độc lập với cờ vùng. Cấu hình `realm,classes` không mở phụ bản. Các ca phụ bản dùng cơ sở dữ liệu tạm với đủ tính năng.

## T01 khi bật

- **Đòn trúng.** `WorldView.receive` gọi `flashColor`. Đòn mình gây dùng `SLASH_COLOR`. Bị thương dùng `HOSTILE_COLOR` theo lựa chọn đỏ hoặc vàng. Giữ nguyên hình cảnh báo.
- **Né.** `Zone.strike` giữ `parry` và thêm `evaded` cho né chuẩn. `wire.ts` dùng bit trống, giữ kích thước sự kiện. Hiện NÉ, ĐỠ hoặc tên phản theo lớp. Vỡ băng không ghi chữ phòng thủ.
- **Song vệ.** `World.tsx` dùng tên và HP từng vệ sống. Khi chỉ còn một vệ, giữ đúng tên và máu của nó. Hoãn gợi ý xoay máy trong phụ bản để không phủ hướng dẫn.
- **Khiên.** `Encounter.damage` gửi `shield` riêng cho người đánh hợp lệ khi khiên đóng hoặc đánh sai vệ. Hai kiếm có thể chạm cách nhau 4 tick. Gộp dưới 10 tick cho cùng người và vệ để tránh chồng chữ, vẫn tách hai kình cách 10 tick. `WorldView.drawFx` tránh khung HUD. `WorldApp.feedback` dùng lại `pierce` ở tốc độ 0,72. Không phát −0 hoặc trao công. Cổng giảm sát thương vẫn tính trúng.
- **Máu yếu.** Dưới 30%, mức nhạt đích là `1,4 × max(0, 0,3 − HP/HP tối đa)`, làm dịu bằng `damp`. 18/120 HP hướng tới 0,21. Màu hồi dần khi ra khỏi vùng nguy, chết vẫn 0,85. Giữ chữ và thanh HUD nguyên màu.

## Bằng chứng đã chạy

**Môi trường.** Windows, Node 24.22.3, Chromium 153.0.8010.12 có sẵn, RTX 3060 Ti. Cài phụ thuộc theo `pnpm install --frozen-lockfile`, không đổi manifest hay lockfile. Đã cài Docker Desktop 4.103.0, CLI 29.10.2. Bật `VirtualMachinePlatform` trả mã 3010 yêu cầu khởi động lại Windows. Chưa khởi động lại máy có các phiên khác, chưa xác nhận Docker daemon hoạt động. Các bài cần cơ sở dữ liệu dùng PostgreSQL 18.7 tạm trên loopback. Bộ nạp cục bộ ngoài Git thay việc tạo cơ sở dữ liệu của fixture bằng tạo và xóa từng database riêng, điều chỉnh cách dừng tiến trình trên Windows và trỏ tới Chromium có sẵn. Không thay điều kiện đạt của bài.

| Bài | Kết quả và giới hạn |
| --- | --- |
| Luật trước mã | T00 lỗi đúng ở cờ vùng và giới hạn vẽ. T01 tái hiện thiếu thanh thứ hai, nhầm né, thiếu khiên và màu. Bổ sung ca lỗi hai kiếm chạm lệch tick, KHIÊN dưới thanh và gợi ý xoay máy đè lời trùm. Sau sửa, 9 ca `contact.test.ts` và `feedback.test.ts` qua. |
| `pnpm typecheck`, `pnpm build:world`, `pnpm build:world:web` | Qua cả T00 và T01. Lệnh dựng web dùng Git Bash trên Windows. |
| `pnpm test` | T00 sau PR 237 qua 1.801/1.801 ở 167 tệp. T01 qua 1.810/1.810 ở 169 tệp, không bỏ bài. Chạy bản Git sạch với xuống dòng LF, `WORLD_TEST_DB`, `VITEST_MAX_WORKERS=1` và thư mục tạm trên ổ C. |
| Tắt công tắc | So riêng 810 khung nhị phân với `fc4ebff`. Ba lớp × Bến, Hồ, Điện × 90 khung giống từng byte. Có thêm bài chuyển vùng, checkpoint, phòng riêng và giao đấu. Không suy rộng thành mọi trận đều đã được kiểm. |
| `pnpm verify:world:balance --log=areas-final` | Dữ liệu JSON trùng SHA-256 với mốc trước. Độ lệch XP/tro hai tuyến ở 1, 2, 4 người lần lượt 8,97/3,80%, 6,23/1,39%, 1,49/1,59%. 26,29% khi nhóm bốn lỡ cổng là dự báo. |
| `pnpm verify:world:dungeons`, `node scripts/verify/world-fights.mjs` | 16 hàng mô phỏng qua. Hai lượt hạ cả năm trùm bằng bàn phím. Lượt cuối trên T01 mất 70 và 89 giây ở Lò, 73, 119 và 107 giây ở Điện. Có ảnh hai thanh rồi một thanh. Đã kiểm mỗi thưởng và điểm lưu chỉ được ghi một lần. |
| `node scripts/verify/world-feedback.mjs` | Qua ở mặc định, `--off` và `--muted`. Đọc chữ từ Canvas, đếm lần phát bằng Web Audio, đo `uDrain` qua WebGL. Bật có một tiếng khiên ở lượt hai kiếm mẫu. Tắt âm còn chữ. Đã thử xoay dọc/ngang, ảnh xám, giảm chuyển động, tắt rung hình và chớp. |
| Thử nhóm cục bộ | Bốn phiên Chromium trong Điện, ba lớp, cộng 50 ms mỗi chiều. Trận sư dùng mô phỏng cảm ứng 320×568, ảnh xám, không tiếng. Hai hệ đánh cùng tick tạo một dấu khiên. Ba máy khác thấy vòng, không nhận chữ hoặc tiếng khiên. Không ai gây sát thương xuyên khiên. |
| `world-calling.mjs`, `world-fist.mjs`, `world-seal.mjs`, `world-bouts.mjs`, `world-runs.mjs` | Qua. Chọn, thử và đổi lớp với `HK_FEATURES=realm,classes` cả bật và tắt cờ vùng. Thử riêng giao đấu, ghép đội và phòng bằng tính năng đầy đủ ở máy thử. |
| `pnpm verify:world:pages`, `world-scenes.mjs`, `world-compare.mjs` | Hai lượt qua 20 cỡ giả lập. 13 ảnh mỗi lượt ở các cảnh `hunt,gate,warden,forge,return`. So 26 giá trị sân hồ với 22 thế giới mở, `styles.json` trước/sau cùng SHA-256. Màu chữ Hợp Cảnh đã có từ trước. |
| `pnpm verify:world:weak` | Chạy đủ 8 cảnh ở CPU giả lập chậm 4 lần, p95 18,4–19,3 ms, 55–60 fps. Không đo nhiệt hay GPU điện thoại. |

**Bổ sung.** `world-mobile.mjs` qua các tình huống xoay, bàn phím và cần gạt. `world-layout.mjs` và `world-title.mjs` qua ở `HK_FEATURES=realm,classes`. Kịch bản sân gốc phát lại ba lần. Các ảnh dọc T01 chỉ là phép kiểm bố cục cũ.

**Những lần không đạt.** Chạy `pnpm test` ngay tại gốc Windows quét cả `.claude/worktrees`, vướng CRLF và tác vụ cơ sở dữ liệu chậm. Không sửa worktree khác hay bài kiểm triển khai. Khi chạy song song với trình duyệt, một lượt T01 có `tests/world/storage.test.ts` quá 5 giây. Kết quả trong bảng là lượt chạy riêng. Một số lượt có cảnh báo `pg` về truy vấn đồng thời và lỗi đóng WebSocket từ Vite sau khi thoát cảnh. Lần đầu đổi cỡ cửa sổ của bốn trình duyệt lỗi ở Chromium, đã tạo đúng cỡ ngay từ đầu khi chạy lại.

## Hiệu năng và giới hạn

Ở Quỷ Môn, dùng `pnpm verify:world:profile --participants=4 --seconds=30` và thay hai đối số theo từng hàng, cùng `medium`, `low`. Đo trên máy thử. Một người hiển thị, phần còn lại là bot. Trần p95 từ `battleBudget` áp dụng cả lượt ngắn. Chỉ lượt từ 300 giây mới kiểm thời gian khung 20/33,3 ms. Cặp số ghi theo thứ tự `medium/low`.

| Mốc và số người | Giây mỗi mức | Lệnh vẽ p95 | Trần | Thời gian khung p95, ms |
| --- | ---: | ---: | ---: | ---: |
| T00 tắt · 1 | 30 | 94/50 | 114/73 | 17,9/18,1 |
| T00 bật · 4 | 30 | 104/57 | 126/80 | 17,9/17,9 |
| T01 bật · 1 | 30 | 94/50 | 114/73 | 17,9/18,0 |
| T01 bật · 4 | 30 | 104/57 | 126/80 | 17,8/18,0 |
| T01 bật · 20 | 300 | 152/89 | 190/120 | 18,0/17,9 |
| T01 bật · 30 | 30 | 182/109 | 230/145 | 17,9/17,9 |

**Độ trễ.** `pnpm verify:world:response --count=8 --rtt=100 --jitter=20 --log=areas-smoke` không đạt. `clockDrift` 1,32 ms và `clockError` 1,99 ms vượt ngưỡng 1 ms. Không dùng lượt này để kết luận độ trễ.

`pnpm verify:world:response --log=areas-response` **không đạt toàn bộ**. 6/8 điều kiện qua. Mỗi hàng đo 200 đòn tại Hình nhân. Dáng tính từ lúc bấm phím. Phản hồi tính từ lúc máy chủ xử lý va chạm tới khung hình phản hồi. Trong 1.600 đòn không có phản hồi trùng, cảnh báo muộn hoặc đỡ thành công sau hạn. Ở RTT 100 ms, cả hai mức dao động qua, chênh −1 điểm phần trăm so với chuẩn của bài trên các lần bấm đúng hạn. Kết quả không chứng minh trễ thực tế của nhóm ở Quỷ Môn.

| Lượt · RTT/dao động, ms | Sai số / trôi, ms | Dáng p95, ms | Phản hồi p95, ms | Đỡ hoàn hảo / đỡ / bị đánh | Kết quả |
| --- | ---: | ---: | ---: | ---: | --- |
| T01 · 0/0 | 0,31 / 0,14 | 17,8 | 19,97 | 98 / 50 / 52 | Qua |
| T01 · 0/20 | 0,38 / 0,08 | 17,8 | 25,09 | 98 / 51 / 51 | Qua |
| T01 · 50/0 | 0,38 / 0,10 | 17,7 | 44,93 | 63 / 51 / 86 | Qua |
| T01 · 50/20 | 1,90 / 1,38 | 17,7 | 57,02 | 62 / 51 / 87 | Đồng hồ vượt 1 ms |
| T01 · 100/0 | 0,31 / 0,12 | 17,8 | 80,61 | 49 / 51 / 100 | Qua |
| T01 · 100/20 | 0,34 / 0,10 | 17,3 | 80,04 | 49 / 51 / 100 | Qua |
| T01 · 180/0 | 0,28 / 0,08 | 17,8 | 115,03 | 0 / 50 / 150 | Thiếu đỡ hoàn hảo |
| T01 · 180/20 | 0,32 / 0,11 | 17,4 | 124,88 | 6 / 50 / 144 | Qua |
| T01 đo lại · 50/20 | 1,86 / 1,37 | 17,8 | 64,05 | 53 / 51 / 96 | Đồng hồ vượt 1 ms |
| main · 180/0 | 0,31 / 0,10 | 17,5 | 113,08 | 0 / 50 / 150 | Thiếu đỡ hoàn hảo |
| main · 50/20 | 0,33 / 0,05 | 17,7 | 53,28 | 61 / 51 / 88 | Qua |

Với `180/0`, cả 50 lần đặt phím trước 6 tick đều đến muộn 1–3 tick. Không có lần đỡ hoàn hảo nào trong 200 đòn. Bài cần có cả đỡ hoàn hảo và trượt. Ở `180/20` có 6 lần đỡ hoàn hảo, không suy ra mạng dao động tốt hơn. Bài không áp trần phản hồi 120 ms cho RTT trên 100 ms. Tái hiện `180/0` trên bản Git `eb3c980` với cùng kết quả, kể cả độ trễ 1–3 tick của nhóm 6 tick. Dùng `--count=200 --rtt=180 --jitter=0 --log=areas-main237`. Lượt đầu thiếu `deploy/nginx/security-headers.conf` khi trích mã. Đã bổ sung chính tệp ở mốc trên rồi dựng lại.

`--count=200 --rtt=50 --jitter=20 --log=areas-repeat-50` trên T01 vẫn vượt sai số đồng hồ từ 20 mẫu đầu. Cùng tham số với `--log=areas-main237-50` ở bản sạch `eb3c980` thì qua. Không dùng số đo sai đồng hồ để kết luận nhanh chậm. Cần đo lại trên bản ghép cuối.

**Ảnh.** `artifacts/areas/before236` và `artifacts/areas/t00` đối chiếu T00. `artifacts/areas/before237` và `artifacts/areas/after` đối chiếu T01. Ảnh trực tiếp trong `artifacts/world-play/answer-*.jpg`. `artifacts/areas/t01-review.html` chứa 11 cặp ảnh cho chủ dự án xem ngoại tuyến. Bản đọc `artifacts/areas/tarae-master-prompt.html` kèm toàn văn ba tệp, bốn mẫu, mục lục 12 mảng và lời giao việc để dán vào phiên sau. Ảnh, bản đọc, log và bộ nạp máy thử nằm ngoài Git. Muốn dựng lại ảnh chính, dựng cả hai gói world rồi chạy `node scripts/verify/world-feedback.mjs`, thêm lượt `--off` và lượt `--muted`. Các lệnh chuẩn cần môi trường fixture của repo.

**So bản sắc.** Cảnh Hình nhân giữ đá, nước tối, đèn, hoa và ánh chém lạnh. Viền nguy vẫn nổi ở Thạch Vệ và Quỷ Môn. Chữ ngà, thoi và thanh vát cùng ngôn ngữ với `docs/images/issen.jpg`, `dragon.jpg`, `book.jpg`. Mỗi cảnh có địa hình riêng. Không thấy T01 thêm hoa văn hay quầng trang trí mới. Ở 320 px đọc được hai tên, lời trùm và KHIÊN. Thông báo lưu cửa ải vẫn có lúc chạm chữ đồng đội hoặc cụm máu trên màn nhỏ, ghi cho T07. Chưa xác nhận nhận ra mọi lớp và quái bằng bóng dáng, chưa thấy đủ nét bút khô của nhát nặng trong thế giới mở. Giữ phần đó cho T05.

**Chưa kiểm.** Thiết bị cầm tay thật, WebKit, nhiệt, loa/tai nghe, cảm nhận bốn người lạ ở Quỷ Môn, kiểm an toàn chớp sáng đầy đủ và toàn bộ quy trình Docker/K3s. Mẫu bốn trình duyệt là ở Điện. Tầm 17 m đã thử qua luật và gói tin, không phải phép đo trên điện thoại.

## Chủ dự án cần quyết

Các phương án sau chỉ dùng để lập kế hoạch.

| Câu hỏi | Mặc định đề xuất |
| --- | --- |
| Đưa cảm giác đánh mới lên bản đang chạy ngay? | Thử ở máy phát triển sau công tắc mặc định tắt. |
| Tài nguyên lớp có cần thanh thứ hai? | Không thêm thanh. Dùng hồi chiêu, ô kiếm và vòng trận. |
| Thua Quỷ Môn có phần nhỏ cho người đủ công? | Có, 20 XP và 4 tro như mức đến muộn. Chưa thay thưởng. |
| Bật nhạc thế giới mở? | Có, dùng nhạc sẵn có và điều chỉnh âm lượng riêng ở T12. Chưa bật. |
| Khi Thạch Vệ khó hơn, xử lý dấu không trúng đòn cũ thế nào? | Giữ dấu cũ và ghi phiên bản. |

## Thử trong 5 phút

Dùng máy phát triển có `WORLD_AREA_PREVIEW=shore` và phụ bản đã mở. Chuẩn bị Kiếm tu đứng ở Hình nhân, tắt tự chém, 18/120 HP, có điểm lưu Điện Vọng Chuông ải 2. Đây là dữ liệu thử, không cần thay tài khoản thật. Có thể đối chiếu các bước trong bộ ảnh ngoại tuyến.

1. **0–1 phút.** Nhìn màu nước, hoa và chữ ở 18 HP. Vào Hình nhân → Luyện đỡ đòn. Máu tăng qua 30% thì màu hồi dần.
2. **1–2 phút.** Bấm `J` khi quái chưa ra đòn. Nhìn ánh chạm lạnh. Bấm `Space` sát lúc quạt đánh tới để thấy NÉ, rồi thử `J` trong cửa đỡ để phân biệt ĐỠ và PHẢN KIẾM.
3. **2–3 phút.** Rời giao tranh, mở Đồng hành → Tìm nhóm → Điện Vọng Chuông → Tiếp tục một mình. Đọc tên và máu hai vệ.
4. **3–4 phút.** Bấm `E` trước khi mở đèn. Nghe tiếng kim loại, thấy KHIÊN, máu hai vệ không đổi. Tắt âm và thử lại. Giữ máy ngang ở 568×320, kiểm chữ không đè thanh.
5. **4–5 phút.** Chạm đèn, đỡ hoặc né, đánh theo tên được gọi. So thanh giảm với đúng vệ. Nếu chưa hạ một vệ, mở cặp ảnh “Hai vệ” để xem thanh còn lại. Xem thêm lượt `--off` để đối chiếu trạng thái cũ.

## Điểm dừng

Phạm vi tiếp theo là T02–T13 trên nhánh thử. Điện thoại chỉ nghiệm thu chơi ngang. Dọc để kiểm lời nhắc xoay và phục hồi khi quay lại ngang. Không sửa `src/game` hoặc phần Unreal. Không chạy `world-drain`, `world-load`, `world-limits` hay `verify:world:recovery`. Không bật cờ công khai. Merge vào `main` tự triển khai.
