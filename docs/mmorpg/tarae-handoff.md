# Hồn Kiếm · Bàn giao T00–T13

**28/12/2026 · [PR #243](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/243).** T00–T13 đã có mã. [Bàn giao gameplay](gameplay-mac.md) thuộc [PR #242](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/242) đến `9d079a5`. Phần riêng của #243 gồm công cụ kiểm thử, ảnh và tài liệu sau mốc đó. Giữ `WORLD_FEATURES=realm,classes` và không đặt `WORLD_AREA_PREVIEW` trên bản công khai. Điện thoại chỉ chơi ngang. Màn dọc dùng để thử lời nhắc xoay và khả năng tiếp tục đúng trận khi quay lại ngang.

**Từ 30/12/2026** Bày Trận hồi 7 giây nên Trận sư giữ cự ly ở tuyến Chuông còn kém 7,71%, và Lưỡi rộng đạt ở Bãi đông. Bốn ô ngoài dải đã đo lại với mẫu lớn hơn, có đề xuất. Xem [Thu nhập ở Thế Giới Mở](classes.md#thu-nhập-ở-thế-giới-mở) và [các giới hạn](expansion-balance.md#các-giới-hạn-đo-lại-ngày-30122026). Phần dưới là lúc bàn giao.

**Điểm cần xem trước khi mở rộng.** Trận sư ở tuyến Chuông khi giữ cự ly còn lệch −10,57% tu vi/giờ. Mẫu đấu lớn hơn có bốn trong chín ô theo trình độ ngoài dải 45–55%. Lưỡi rộng giữ +8% ở mọi nơi theo quyết định ngày 28/12, bài dọn Bãi đông khi bật vùng vẫn chưa đạt. Xem [kết quả trên Mac](#kiểm-trên-mac-sau-khi-nhận-bản-tích-hợp). Chưa có người chơi thật thử nhận biết lớp hay lời cảnh báo.

**Chuyển sang Mac.** Đọc [lệnh chạy và lời nhắn cho phiên mới](tarae-mac.md). Lấy đúng nhánh, chạy `pnpm install --frozen-lockfile` rồi `node scripts/verify/world-quick.mjs`. Dùng `open docs/mmorpg/tarae-review/index.html` để xem 18 cặp ảnh, kể cả khi chưa dựng game. Bộ [11 cặp ở T01](tarae-review/t01.html) cũng nằm trong Git.

## Đọc tiếp từ đâu

1. [Master prompt](tarae-master-prompt.md) khóa bản sắc ở mục 2, nêu hiện trạng, mục tiêu thử và ca kiểm của 12 mảng ở mục 3, có bốn mẫu hồ sơ ở mục 4. Chọn đúng một chế độ ở mục 7.
2. Đọc [kiến trúc](../ARCHITECTURE.md), [lớp](classes.md) và [bàn giao thế giới mở](handoff.md). Xem lại commit mới và các worktree nhân vật, gameplay trước khi sửa.
3. [Kế hoạch](tarae-plan.md) có chuyến chơi 20 phút, bảng trước/sau, kiểm lại nguồn và thứ tự T00–T13. Dữ liệu ban đầu ở `74ad9a4` sau PR 234. Ưu tiên phần cập nhật PR 235–239 và kết quả bên dưới khi đọc các ghi chú cũ.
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
| `2c8bb33` · T02 | Từng quái phản ứng khi trúng đòn, lùi có giới hạn, ngã và tan. Không hủy quạt đã báo. |
| `8dcd57d` · T03 | Dáng ra tay đi cùng cung và tiếng vung. Máy quay nhích khi nhát ba trúng. Nhận lướt sớm tối đa 6 tick. Giữ lời nhắc quay ngang. |
| `3622119` · T04 | Cảnh báo theo hướng, cả ngoài màn. Ưu tiên âm của mình và đòn sắp trúng khi có nhiều người. |
| `6888c69` · T05 | Mực và ánh theo phe, ba mức hiệu ứng bạn, sương theo mùa, gộp bóng. Viền nguy giữ nguyên khi giảm hiệu ứng. |
| `0ea1081` · T06 | Hai ô kiếm bay và về, gợi ý lúc có thể phản đòn. Cú đấm tay trúng có thể rút ngắn hồi Song Kình. |
| `0a1f97d` · T07 | Chỉ đường từ Bến, tổ đội và trạng thái mất mạng. Mở bảng vẫn còn máu và hướng nguy. Chữ lớn ở màn ngang. |
| `09bdb1c` · T08 | `WorldCompare` ở lò và xưởng cho thấy cả được và mất, chi phí, món đang mặc, xác nhận và biên nhận. |
| `df0aa71` · T09 | Thạch Vệ theo số người, hai pha quạt và vòng, cơ hội sau đòn, lời khi gục, dấu `warden-clean-v2`. |
| `2310cb2` · T10 | Gọi Quỷ Môn 30 giây, ba ấn, phần cá nhân và dấu kết quả còn lại ở cổng. |
| `10a4c90` · T11 | Mỗi tuyến có Hộ Hồn, ổ có thể đi vòng và bia phước. Đo thời gian đi, đánh, chờ và thu hoạch từng chuyến. |
| `af7d1a5` · T12 | `FieldScore` chọn nhạc sẵn có theo mùa, trận và máu. Có khoảng nghỉ và âm lượng thế giới riêng. |
| `a28bfe0` | Gộp `origin/main` tại `f5483cd`. PR 238 đã sửa Phi Kiếm khi gói tin bỏ trường lớp mặc định. Giữ cách đọc đó cả hai trạng thái cờ. |
| `4661e28` · T13 | Ba lớp, đổi lớp, giao đấu và chiến bang. Chặn tháo mất món trên bộ lưu của lớp khác trong vùng thử. Sửa lời chỉ cách phá ấn và khoảng trống cho cần di chuyển. |
| `84fe6b9` · T03 | Gửi lần nhấn đỡ đầu tiên cùng hướng cần ngay trước khung vẽ nếu đủ điều kiện. Máy chủ vẫn từ chối lệnh đến sau đòn. |
| `267dcae` · T11 | Khi cả tuyến trống, đi tới bãi sắp hồi nếu quãng đường đủ dài để kịp hồi khi tới. |
| `662100b` · T12 | `Soundscape.prepare` bỏ qua tạo âm khi nền tảng không có `AudioContext`. Bảo vệ cả lúc tắt cờ vì âm khởi tạo trước khung vùng đầu tiên. |
| `12b1fb0` · T07 | Tăng độ đậm sau tên đồng đội trên nền sáng, kiểm ba màu chữ khi chơi ngang. |
| `41b36fe` · T04 | Cảnh báo hai nguồn riêng dù cùng tick hoặc cách nhau dưới 120 ms. `world-audio.mjs` kiểm trận 20 người. |
| `07e42c9` · T05 | `world-vfx.mjs` đọc mặt nạ cảnh báo thật trên WebGL ở ba mức hiệu ứng đồng đội. |
| `b1e0947` · T03 | `world-bamboo.mjs` đi từ ngoài bãi vào, kiểm né trên bàn phím và cảm ứng ngang. |
| `8cfe6b9` · T13 | Kiểm quyền dùng sở trường của ba lớp trước khi so tác động riêng của từng bộ. Thêm `--preview` vào `world-builds.mjs`. |
| `651bc4b` · T08 | Chuyển bùa sang ô 16 của `Compact` để dành ô 15 cho dữ liệu ngoại hình. |
| `6d8b3b4` · T03 | Khi tự đi bộ bằng cần, dùng số thứ tự lệnh và số tick đã xử lý để đính chính vị trí lúc nhả. |
| `bd39795` | Gộp `origin/main` ở `e4ded6d`. Bảo toàn ngoại hình, mẫu đánh thử, luật bộ lưu và câu hỏi ghim ở chân bảng của PR 239. |
| `56d9d0e` · T03 | Tránh làm mượt hai lần khi người chơi vừa nhả cần. Thử 12 lượt mỗi cỡ ngang ở RTT 100 ms. |
| `90f1d41` · T07 | Lúc xoay máy giữa trận, đặt lời nhắc dưới tên và máu của hai vệ. Kiểm nhãn đổi lớp và việc từ chối tháo đồ theo luật mới. |
| `27d99d1` · T04, T07, T08, T10 | Dùng chung đường nét trong `signs.ts` cho bảng và cảnh. Hướng nguy có tên đọc được. Không thêm phông. |
| `bce684c` · T07 | Trên Windows, lệnh vuốt 4.000 px có khi chỉ phát chạm và nhả. Dùng `Input.dispatchTouchEvent` vuốt thật trong khung hình, vẫn kiểm đầu, cuối danh sách và vị trí các nút. |
| `0b60a68` | Gộp `origin/main` ở `12bd892`. PR 240 chỉ thêm [kết quả rà các cờ đang tắt](flag-review.md). Các lỗi trong đó có từ trước. Không coi phép thử trên nhánh này là xác nhận đã sửa các lỗi đó. |
| `9d079a5` · T10 | Tách dấu ấn khỏi thanh máu, giữ số công trên cùng một dòng. Ở 568×320 và 844×390, kiểm đủ số dấu đặc và rỗng trên cả ba ấn. |
| `e2453e0` · T00 | `world-frames.mjs` đối chiếu khung nhị phân với một cây mã riêng, mỗi bên dùng chính mã vùng và bộ mã hóa của mình. |
| `e78ee90` | `world-quick.mjs` chạy 18 tệp luật bằng Vitest. Qua 117 bài, bỏ một khi thiếu `WORLD_TEST_DB`. Với PostgreSQL thử riêng qua 118/118. Mỗi lệnh khoảng 9 giây trên Windows. |
| `f05c436` | Mang 18 cặp ảnh T00–T13 và 11 cặp T01 lên nhánh. Hai trang dùng chung một ảnh nên chỉ có 57 tệp JPEG. |
| `39877f7` | `world-tour.mjs` và [hướng dẫn trên Mac](tarae-mac.md). Trên Windows `--check` qua 53,9 giây và `--check --compact` qua 42,01 giây. Chưa chạy macOS. |
| `76550f4` · PR 241 | Nhận thêm hồ sơ nghiên cứu trong `docs/mmorpg/tarae/` từ `origin/main`. Ba tài liệu cũ trùng mốc `b85b949`, giữ nội dung mới hơn của nhánh thử. Không thay mã game. |

**Dùng ở máy thử.** `WORLD_AREA_PREVIEW=shore` bật Bến Đèn cùng phòng do vùng đó quản lý. Có thể chọn `lake` hoặc `shore,lake`. Thiếu biến, tên lạ, mục rỗng và `all` đều tắt toàn bộ. Bỏ biến rồi khởi động lại máy chủ thử để quay về bản cũ. Không ghi cờ vào nhân vật hay checkpoint. `WORLD_FEATURES` và `WORLD_PREVIEW_IDS` độc lập với cờ vùng. Cấu hình `realm,classes` không mở phụ bản. Các ca phụ bản dùng cơ sở dữ liệu tạm với đủ tính năng.

## Kiểm trên Mac sau khi nhận bản tích hợp

**Mốc kiểm.** #242 đã gộp thành `1ac5098`, gồm Hub II của #244. Phần riêng của #243 chỉ gồm tài liệu, ảnh và công cụ trong `scripts/verify`. Các phép đo sau đây dùng giao diện trước khi ghép Hub II. Không chạy lại sau khi ghép theo quyết định phát hành ngay. Mẫu dài 8 × 200 đòn, thử tải, thiết bị thật và nghiệm thu người chơi vẫn chưa có kết luận.

- Trên cây mã sạch, `VITEST_MAX_WORKERS=1 pnpm test` qua 2.320/2.320 bài trong 207 tệp, 188,09 giây với PostgreSQL 18 tạm. Không có tệp kiểm tra nào từ bản trích đối chứng.
- So với bản triển khai `12bd892` khi tắt vùng, `world-frames.mjs` khớp 10.800/10.800 khung của ba lớp trong sáu cảnh. `world-quick.mjs` qua 118/118 bài với PostgreSQL tạm. Các ảnh so HUD dùng cùng khung giao tranh và hai mức HP, xem [phương pháp và giới hạn](gameplay-mac.md).
- `world-review.mjs` kiểm 18 cặp toàn nhánh và 11 cặp T01 ở 1.360, 844, 568 và 320 px. Chromium và WebKit đều giải mã đủ 57 ảnh khác nhau, đi qua lại giữa hai bộ bằng liên kết nội bộ, phóng ảnh và đổi cảnh bằng bàn phím khi ngoại tuyến.
- Xem kết quả CI và phạm vi đã kiểm trong hai PR. Các kết quả Windows bên dưới mô tả lúc bàn giao. Giữ dừng thử tải, không dùng kết quả trên máy phát triển để xác nhận T14, E33 hoặc thiết bị thật.

- Tour 6 cảnh đi được hết ở 844×390 và 568×320. Thử nối lại khi cây tre sắp đổ, ở cả hai cấu hình vẫn còn 39 nhịp trước va chạm. Người chơi thoát được bằng hai ngón mô phỏng.
- Ở RTT giả lập 100 ms và có vùng thử, độ trượt lớn nhất sau khi nhả cần lần lượt là 9,46 và 5,01 cm với Chromium, 5,34 và 5,02 cm với WebKit. Giới hạn 15 cm. WebKit dùng chuột trên cần ảo. Bản WebKit 26.0 chạy với Playwright 1.55.1 riêng trên Mac, xem [giới hạn](gameplay-mac.md). Khi tắt vùng, độ trượt khoảng 1,07 m giống bản đối chứng. Không tính cấu hình đó là đạt ngưỡng của vùng thử.
- Trên cùng khung hình, gom đá giảm 10–11 lệnh vẽ ở cả ba điểm Quỷ Môn, Thạch Vệ và bia. So hai cỡ ngang, tối đa 9 điểm ảnh lệch quá ngưỡng màu của `world-stones.mjs`, ít hơn 0,1% màn hình ở cả sáu cảnh.
- Lần đo nhanh 24 đòn, RTT 100 ms, không dao động độ trễ. Lượt bắt đầu ngay khi mở trang có một lần đỡ thường do ping đầu còn tính thời gian tải trang, bù 6 nhịp. `world-response.mjs` ghi lại ping này và chờ thêm một lần đo khi HUD đã mở. Lượt sau bù 3,09 nhịp, đủ 6/6 đỡ chuẩn. Động tác p95 14,5 ms, phản hồi p95 65,68 ms, sai số đồng hồ 0,23 ms và độ trôi 0,07 ms. Không bỏ đòn nào. Giới hạn này vẫn cần kiểm riêng khi đo ngay lúc khởi động.

- Lần chạy riêng cuối của `world-fights.mjs` xác nhận năm trùm và phần thưởng từng cửa đúng một lần. Một lượt khi chạy đồng thời với tác vụ nặng trước đó quá hạn ở Thợ giữ than.

### Những phép đo cần đọc riêng

**Ánh sáng ở mức thấp.** Mỗi cấu hình ghi 12 giây từ hai canvas, thu nhỏ về 284×160, tổng cộng 45.440 điểm mỗi khung. Bảng ghi số điểm nhiều nhất đổi chiều độ chói đủ tám lần trong một cửa sổ trượt một giây, ở từng mức hiệu ứng. Hai lớp canvas gồm 3D và HUD. Bài thử bỏ qua chữ HTML, loa, độ sáng màn thật và đáp ứng của người xem.

| Cảnh | Đầy đủ | Nhẹ | Tắt |
| --- | ---: | ---: | ---: |
| Hình nhân, bật vùng | 243 | 216 | 195 |
| Hình nhân, tắt vùng | 235 | 222 | 196 |
| Quỷ Môn, bật vùng | 448 | 341 | 287 |

Đỉnh tại Quỷ Môn chiếm 0,99% ảnh mẫu. Các điểm đổi trạng thái đỏ bão hòa nhiều nhất là 938/45.440. Khoảng trống lấy mẫu dài nhất 73,2 ms ở hình nhân khi tắt vùng. Chuyển động vẫn làm thay đổi độ chói ở mức tắt. Đây là phép đo kỹ thuật để chọn cảnh xem lại. Chưa đo khoảng cách màu CIE, diện tích theo góc nhìn hoặc chứng nhận tiêu chí tiếp cận.

**Tuyến Chuông.** Chạy `world-balance.mjs --classes --preview --trips=60 --sizes=1 --breakdown`, lặp với `--spacing` rồi `--spacing --timing`. Cả 18 trung vị của 1.080 lượt khớp mốc cũ. Giữ cự ly cho kết quả 939 tu vi/giờ với Trận sư, 1.050 với Kiếm tu, lệch −10,57%. Cả hai thắng và về bến ở 60/60 lượt.

- Ở bãi, Trận sư hạ 15,99 quái/phút và Kiếm tu 18,13. Thời gian ở bãi trung bình 915,54 và 939,16 giây. Ở cổng lần lượt 171,58 và 156,83 giây.
- Lấy trung bình từng cặp Trận sư trừ Kiếm tu, mức chênh là −117,05 tu vi/giờ. Thời gian ở bãi đóng góp −28,16, tốc độ hạ quái −99,49 và phần ngoài bãi +10,60. Trung bình chênh lệch từng cặp và hiệu hai trung vị là hai số khác nhau.

**Đấu tay đôi.** `node scripts/verify/world-sparring.mjs --blocks=10` mô phỏng 38.880 trận, đảo hai bên. Ba tỉ lệ trung bình theo cặp là 49,54%, 50,58% và 47,03%. Bốn trong chín ô theo trình độ ngoài dải 45–55%. Võ phu gặp Kiếm tu ở mức mới 44,46%. Trận sư gặp Kiếm tu ở mức mới 43,60% và mức giỏi 55,70%. Võ phu gặp Trận sư ở mức giỏi 40,42%. Cần trận người thật trước khi đổi chỉ số.

## Kết quả sau khi ghép mã game ở PR 239

**Ảnh mang theo nhánh.** Hai trang [tổng hợp](tarae-review/index.html) và [T01](tarae-review/t01.html) mở trực tiếp trong trình duyệt. Kiểm đủ các cặp ở 1.360, 844, 568 và 320 px, phóng ảnh, chuyển bằng bàn phím và đi qua lại giữa hai bộ, không có yêu cầu mạng ngoài. Tệp `artifacts/areas/inspect-320.html` và bản đọc `artifacts/areas/tarae-master-prompt.html` chỉ có trên máy Windows. Dùng `world-scenes.mjs`, `world-trails.mjs`, `world-feedback.mjs`, `world-gear.mjs` và `world-warden.mjs` để chụp lại.

Mốc mã game của `origin/main` là `e4ded6d`. `12bd892` và `76550f4` chỉ thêm tài liệu và công cụ nghiên cứu. Các phép đo sau khi ghép dùng mã game tại `e2453e0` hoặc mốc sửa được ghi riêng. Các lệnh ở đây chạy tại máy phát triển với nhân vật và dữ liệu tạm. Tên có đuôi `.mjs` trong bảng thuộc `scripts/verify/`. Phần "sau PR 238" bên dưới lưu số đo cũ. Dùng bảng này cho các phần đã thử lại.

| Đã kiểm | Kết quả |
| --- | --- |
| Mã nguồn và bản dựng | `pnpm typecheck`, `pnpm build:world` và `pnpm build:world:web` qua. Web dùng Git Bash. `pnpm test` trên bản trích sạch `e2453e0` có `WORLD_TEST_DB` tạm, `VITEST_MAX_WORKERS=1`, qua 2.317/2.320 trong 870,13 giây. Ba bài ở `hunt.test.ts`, `runs.test.ts`, `teaching.test.ts` quá 5 giây. Hai lượt chạy riêng còn trượt `hunt.test.ts`. Lượt riêng sau khi dừng mô phỏng qua đúng 3/3 trong 10,53 giây. Chưa có lượt đầy đủ qua hết sau khi ghép. |
| Trước khi sửa | Lượt đầy đủ đầu tiên sau ghép chỉ qua 2.314/2.320. Ba bài đồ họa coi cảnh thử không có dấu vùng là đổi vùng, một bài phông báo mũi tên lạ. Hai bài cơ sở dữ liệu lỗi khi chạy cùng nhiều cửa sổ. Sau sửa, `compare`, `quality`, `shell`, `hub`, `alerts` qua 55/55. Một lượt đo riêng PvP vượt 40 giây khi máy bận. Không tăng thời hạn. |
| Tắt vùng | `node scripts/verify/world-frames.mjs <thư-mục-đối-chứng>` so sáu cảnh × ba lớp × 600 khung với `e4ded6d`. Khớp 10.800/10.800 khung. Thử lại với đường dẫn về chính cây mã hiện tại bị từ chối đúng dự kiến. Không suy ra mọi trạng thái đều giống nhau. `HK_PARTS=styles node scripts/verify/world-compare.mjs` qua khi bật. Chưa đối chiếu toàn bộ các trang và trận khi tắt trên mã ghép. |
| Cầm ngang | `world-mobile.mjs` kiểm vào game, xoay máy, nhả cần, bàn phím và mua khi đang xoay. `world-feedback.mjs --muted` kiểm lời nhắc ở 320×568 nằm ngoài hai thanh, tin và máu. Quay ngang 568×320 và 844×390 thì ẩn lời nhắc. `world-hub.mjs` đo tên đồng đội trên trắng, trường hợp thấp nhất 5,07:1. WebKit trên Windows qua hai tuyến `--compact` và bài di động khi tắt vùng. Khi bật, bài Bến hết giờ chờ lời chỉ đường, bốn phần di động quá thời gian chờ vào game khi mở đồng thời. Trên Chromium khi tắt, `turned` và `locked` trượt ở lượt nhiều cửa sổ, qua khi chạy từng phần. WebKit không kiểm được phần giả lập tai thỏ của Chromium. |
| Bảng và đổi đồ | `world-gear.mjs` kiểm hủy giao dịch, ghép và vỡ bộ, tăng giảm, người bên cạnh và xưởng. `world-shelves.mjs` qua khi bật và tắt. `world-pages.mjs` phần `foot` qua riêng cả hai sau khi sửa đường vuốt. `pnpm verify:world:pages` kiểm 20 cỡ. Trong 11 phần chỉ `settings` trượt sau khi chạm. `HK_PARTS=settings` chạy riêng qua, gồm cả nối lại mạng. `world-layout.mjs` qua. |
| Lớp và tổ đội | `world-switch.mjs` qua sáu tổ hợp vùng bật/tắt × lớp, chỉ võ cảnh, không cờ. `world-fist.mjs`, `world-seal.mjs`, `world-bouts.mjs`, `world-runs.mjs`, `world-war.mjs --classes` và `world-guide.mjs` cùng qua. Chiến bang kiểm cả thay người trong giờ nghỉ và lưu kết quả khi chịu thua. Chưa đo cân bằng trận bang hoàn chỉnh. Chưa chạy lại `world-calling.mjs` trên bản ghép. |
| Điện Vọng Chuông | `world-feedback.mjs` thường, `--muted`, `--off` và `--party` qua. Bốn trình duyệt cảm ứng, RTT giả lập 100 ms. Chỉ người ra đòn thấy KHIÊN. Cả hai thanh không mất máu. Khi bật tiếng có một lần phát âm khiên, tắt tiếng không có. |
| Quỷ Môn | `world-feedback.mjs --gate` qua với ba lớp, bốn máy khách cảm ứng cùng trận, 100 ms RTT, một máy 568×320 tắt tiếng, ảnh xám, vàng thay đỏ và giảm rung. Tất cả có 14 nhịp công, còn lần lượt 95, 100, 70, 120 HP, mỗi người nhận 60 tu vi và 12 tro. `--gate --fall` xác nhận người bên cạnh thấy Gục, máy bị hạ hiện nguyên nhân và cách thoát sau 169 ms kể từ lúc bài thử thấy khung gục. Không tính thời gian trước khi khung đến. |
| Lượt cổng trượt | Một lượt Võ phu gục ở ấn III vì đòn Cào. Lượt sau thắng nhưng ảnh xám lộ ba dấu chìm trên thanh màu ngà. Thêm kiểm tra, thấy trượt ở Ấn I rồi sửa. Có một lượt sau sửa quá thời gian chạm khi nhiều cửa sổ đồng thời chạy. Lượt cuối giữ giới hạn, không đổi máu hoặc sát thương. |
| Trùm và địa hình | `world-warden.mjs` qua ở 568×320, 91,47 giây, 33 phản hồi đỡ trong 36 lần thử, còn 95 HP. `world-fights.mjs` qua đủ năm ải bằng bàn phím, Lò 71 và 89 giây, Điện 71, 120 và 107 giây. Phần thưởng và cửa lưu một lần. `world-trails.mjs --compact` qua. `world-bamboo.mjs` né bằng bàn phím và hai ngón tay, thời gian thấy cảnh báo 69 và 71 tick. `world-warden.mjs --down` cũng qua. Cần đo lại `verify:world:dungeons` và hai lượt `verify:world:builds` ở mã ghép. |
| Hình và tiếng | `world-vfx.mjs` đo ba hình đòn × ba mức hiệu ứng đồng đội, sai số lớn nhất 0,113 m. `world-audio.mjs` thường và `--quiet` ở 20 người, mỗi lượt 4 đợt quét, phát 11/11 và 6/6 cảnh báo, chậm nhất 1,2 ms đến lệnh phát. Có lượt trước lỗi ngắt kết nối. Một số lần Vite ghi cảnh báo ngắt socket tại thời điểm đóng trang. `world-music.mjs` thường, `--off` và `--battle` qua. Sau khi gục ở chuông, lần lấy mẫu có nhạc trở lại sau 19,372 giây. Đo ở Web Audio trên máy thử. |
| Cân bằng và phần thưởng | 30/30 bài đo luật, gồm 324 lượt bãi, 90 lượt ải và 1.944 trận giao đấu mô phỏng. Cả ba trung bình trong 45–55%. Hai ô ngoài dải là 44,67% và 57,81%. Đo lại cả 1.080 lượt so lớp, Trận sư giữ cự ly ở Chuông vẫn −10,57%. 2.880 lượt hai tuyến đều về kịp, chênh lớn nhất 9,04% XP và 10,87% tro, khoảng trống dài nhất 43,5 giây. Kiểm đủ 20 trung vị thời điểm mua lần đầu. |
| Đi bộ và đỡ | `world-walk.mjs` qua cả 844×390 và `--compact` 568×320 khi chạy riêng, độ trượt lớn nhất của hình 8,98 và 10,02 cm trên 12 lần nhả mỗi cỡ. Khi máy bận, có lượt chưa đi đủ 2 m, chưa hội tụ hoặc trượt 25,17 cm. `pnpm verify:world:response --count=24 --rtt=100 --jitter=0 --log=areas-fast239` dừng do thiếu đầu vào hoặc phản hồi. Sai số đồng hồ 1,15 ms từ mẫu 20, vượt giới hạn. Không dùng lượt này để kết luận độ trễ. |

**Chưa đo lại đầy đủ trên mã ghép.** Cần chạy lại `pnpm verify:world:profile`, `pnpm verify:world:weak` và tám tổ hợp `pnpm verify:world:response`. Trên bản trước, khi tắt vùng, mức `low` bốn người vượt trần lệnh vẽ. Không dùng số đó thay kết quả cho bản hiện tại. Chưa có Mac, Safari iOS, thiết bị cầm tay thật, bốn người chơi lạ, đo nhiệt, kiểm nhấp nháy đầy đủ hoặc đánh giá bằng loa và tai nghe.

**Lịch sử phối hợp trên Windows.** Dùng `git log` và `git range-diff` trước khi gộp bản khác xuất phát từ `56d9d0e`. Tại thời điểm thử, `codex/areas-merge` có `147ebec`, `2c6f986`, `ff99286` cùng đụng hướng nguy, dấu bản đồ, lời nhắc xoay và bài thử. Nhánh này dùng nét vẽ có sẵn và không cần `compass.woff2`. Không ghép chồng hai cách hiển thị. Phiên tích hợp có tài liệu riêng `docs/mmorpg/gameplay-mac.md` tại `origin/codex/areas-merge` ở `d2b4f82`. Phiên ấy ghi nhận 3/36 ảnh giao tranh lệch, bao gồm một cặp có HP khác nhau. Cần so cùng trạng thái. Không tính kết quả đó cho `codex/mmorpg-areas`. Sau đó hai nhánh đã mở #242 và #243.

## Kết quả trước đó sau PR 238

Đọc [triển khai T02–T13](tarae-implementation.md) để xem quy tắc, số liệu từng lớp, từng bãi và từng cặp PvP. Phần cuối tài liệu này lưu cả những lần trượt ở T01 để đối chiếu. Năm lựa chọn ở mục **Chủ dự án cần quyết** chưa được phê duyệt để phát hành.

| Phép thử | Kết quả và giới hạn |
| --- | --- |
| Kiểm mã và bản dựng | `pnpm typecheck`, `pnpm build:world` và `pnpm build:world:web` qua. Chạy lệnh dựng web qua Git Bash. Xem môi trường bên dưới. |
| Luật và lưu trữ | `pnpm test` trên ảnh Git sạch, xuống dòng LF, `VITEST_MAX_WORKERS=1` và `WORLD_TEST_DB`. T02 tới T13 lần lượt qua 1.816, 1.822, 1.827, 1.831, 1.837, 1.841, 1.846, 1.854, 1.858, 1.869, 1.875 và 1.891 bài. Hai sửa đổi nhập lệnh và tuyến qua 1.899 bài. Sau bổ sung WebKit ở `662100b`, qua 1.900/1.900 bài trong 183 tệp, 318,67 giây. Sau sửa cảnh báo cùng lúc, `b1e0947` qua 1.901/1.901 bài trong 183 tệp, 244,19 giây. Có lượt đầu T11 và T12 quá hạn 5 giây khi nạp mô-đun lạnh. Chạy lại không nới hạn. Lượt cuối chạy `hunt.test.ts`, `runs.test.ts` trước bộ đầy đủ. Có cảnh báo `client.query()` từ `pg`. |
| Tắt vùng | So riêng ba lớp × Bến, Hồ, Điện, săn, cổng, chuông × 600 khung với `f5483cd`. 10.800 khung nhị phân trùng từng byte. Thử thêm `--off` ở phản hồi, nhạc, đổi lớp, bảng và bộ lưu. Chưa kiểm mọi trạng thái nhân vật. |
| Màn ngang và bảng | `pnpm verify:world:pages` qua 20 cỡ. `world-scenes.mjs` chụp `hunt,gate,warden,forge,return`. `world-compare.mjs` so 26 giá trị sân hồ và 23 thế giới mở. Hai giá trị riêng là màu ngọc `rgb(152, 215, 188)` và chữ Hợp Cảnh. `world-layout.mjs`, `world-hub.mjs`, `world-gear.mjs` và `world-trails.mjs` cả cỡ thường lẫn `--compact` cho tuyến qua. Tên đồng đội trên trắng đạt tối thiểu 5,07:1 sau sửa (trước đó đỏ son 3,43:1). |
| Chromium và WebKit | `world-mobile.mjs` qua khi bật và tắt cờ vùng. Bài kiểm nhả cần, bàn phím ảo, danh sách cuộn, xoay giữa lúc mua và chỉ trừ đúng một lần. Mô phỏng tai thỏ qua CDP chỉ chạy ở Chromium. WebKit 27.2 có sẵn trên Windows thiếu `AudioContext`. Lần đầu phát sinh lỗi mỗi lần chạm. Sau sửa, WebKit qua cả `world-hub.mjs` và `world-trails.mjs --compact` mà không phát âm. Vite có ghi `ECONNRESET` hoặc `ECONNABORTED` khi ngắt kết nối ở một số lượt kiểm bảng và phản hồi, mã thoát 0. |
| Lớp và nhân vật | `world-switch.mjs` qua sáu trường hợp bật/tắt vùng với `realm,classes`, `realm` hoặc không tính năng. `world-calling.mjs` qua với `HK_FEATURES=realm,classes` và khi mở đủ ở máy thử. `world-fist.mjs`, `world-seal.mjs`, `world-bouts.mjs`, `world-runs.mjs`, `world-shelves.mjs` và `world-war.mjs --classes` qua. Lệnh tháo trực tiếp món trên bộ lưu của lớp khác bị từ chối khi bật thử. Khi tắt, hành vi cũ vẫn còn. |
| Bốn người cùng trận | `world-feedback.mjs --gate` dùng ba lớp, cảm ứng ngang, RTT 100 ms, trưởng nhóm tắt tiếng, ảnh xám và giảm chuyển động ở 568×320. Ba máy còn lại 844×390. Lượt cuối cả bốn nhận 60 XP, 12 tro sau 13 nhịp. `--gate --fall` cho thấy người gục và cách thoát sau 39 ms từ khung đã nhận. `--party` vào Điện thấy hai thanh, một chữ KHIÊN riêng và 0 sát thương xuyên khiên. |
| Chuông và phụ bản | `world-warden.mjs` qua ở 568×320 và RTT 100 ms. Lượt gần nhất 88,47 giây, 34 tín hiệu đỡ trong 35 lần thử, còn 120 HP. `--down` có lời thoát sau 0,5 giây. `pnpm verify:world:dungeons` qua 16 hàng. `world-fights.mjs` qua cả năm ải bằng bàn phím, lần lượt 71 và 89 giây ở Lò, 70, 119 và 107 giây ở Điện. Ghi thưởng và cửa đúng một lần. |
| Hai tuyến | `world-balance.mjs --preview` đo 2.880 lượt nhân vật chính ở 10 trường hợp. Chênh trung vị tối đa 9,04% XP và 10,87% tro. Nghỉ dài nhất 43,5 giây. Khi gặp người đi ngược, nhóm bốn có người sang chuyến hai mới rèn được. Xem bảng và cách ghép cùng cấp trong [triển khai](tarae-implementation.md). |
| Ba lớp | `areaCombat.test.ts` đo 324 lượt bãi và 90 lượt ải đơn. Trong 1.944 trận PvP, lợi thế trung bình theo cặp 47,53%, 54,51% và 48,09%. Võ phu / Kiếm tu mức mới 44,67%, Trận sư / Kiếm tu mức quen 57,81%. Chiến bang chỉ kiểm đường đăng ký, bỏ cuộc và lưu kết quả. |
| Đồ và sở trường | `pnpm verify:world:builds` ban đầu báo `'none' !== 'body'` trên nhánh thử và `f5483cd` vì lắp sở trường của Võ phu cho Kiếm tu. Sau sửa thiết lập, bài mặc định và `--preview` qua. Kiểm 21 tổ hợp quyền dùng trước khi đo 16.968 trận ở mỗi cấu hình. Khi bật vùng, +9 giảm tối đa 4,99% thời gian săn và 4,09% ở Thạch Vệ. |
| XP của lớp | `world-balance.mjs --classes --preview --trips=60 --sizes=1` với ba cách đánh, 1.080 lượt. Trận sư trên tuyến Chuông khi giữ cự ly có 939 XP/h, Kiếm tu có 1.050. Mức −10,57% vượt mục tiêu ±10% ở hai trong sáu hàng. Không chỉnh chỉ số lớp vì riêng kết quả này. |
| Âm và chữ | `world-feedback.mjs` thường, `--muted` và `--off` qua. Một lượt `--muted` trên bản dựng sau sửa WebKit quá hạn 1.200 ms khi chờ NÉ. Chạy lại giữ nguyên hạn và thấy NÉ. `world-field.mjs` ghi 0,7 ms từ khi nhận khung tới lúc gọi Web Audio trong mẫu cuối. `world-music.mjs` qua ở mặc định, `--off` và `--battle`, đo 19,38 giây từ gục đến nhạc trở lại. Chưa đo độ trễ tới tai người nghe. |
| Cảnh báo | `world-audio.mjs` và `--quiet` có 4 quét mỗi lượt, phát đủ 8/8 và 9/9 cảnh báo, chậm nhất 0,8 ms tới lệnh phát. `world-vfx.mjs` qua 3 hình × 3 mức hiệu ứng. Lệch viền lớn nhất 0,113 m kể cả viền mực. Đo ở lớp vẽ riêng. Xem [triển khai](tarae-implementation.md) để biết cách lấy mẫu. |
| Tre đổ | Bài cũ có thể mất cảnh báo đầu do nhân vật đã ở trong bãi khi dựng khung đầu tiên. Ghi được lượt chỉ còn 13 hoặc 19 trong 72 tick. Chuyển sang tiếp cận từ ngoài bằng điều khiển thật. Cả hai trạng thái cờ qua với bàn phím và hai ngón tay 844×390, còn 69–72 tick lúc nhận cảnh báo. Vẫn kiểm rời dải trước khi tre chạm đất, không có XP và không đổi phiên. Chưa xử lý tình huống vào lại một nhân vật đã đứng sẵn dưới cây. |

**Hình ảnh.** Đối chiếu Hình nhân, Bến, chuông, hai tuyến, nhóm và xưởng với `docs/images/issen.jpg`, `dragon.jpg` và `book.jpg`. Đá, nước tối, đèn, hoa, ánh chém lạnh và chữ ngà giữ cùng nét. Dừng khung thực khi Kiếm tu đánh nhát ba vào Hình nhân, tắt chớp. Ở `low` thấy sợi mực tách cuối cung sau 101 ms. Ở `medium` thấy cạnh sáng và thân mờ sau 62 ms. Cung gốc đã có sợi ở `Arcs` khi tắt vùng. T05 thêm dấu chạm và nét Phi kiếm. Không dùng hai ảnh khác tick để tính độ sáng. Ở bản thu còn 320 px đọc được thanh song vệ, KHIÊN và tên Thạch Vệ. Chưa đủ cơ sở để nói nhận ra mọi lớp và quái bằng dáng khi chen nhau.

**Chưa kiểm với người thật.** Chưa đo trên điện thoại vật lý, iOS Safari, nhiệt khi chơi lâu hay loa và tai nghe. Chưa có bốn người lạ ở cổng, thử nhận biết lớp với năm người, kiểm đầy đủ độ tương phản trên tuyết, ngưỡng chớp sáng và nhịp ra quyết định. WebKit 27.2 ở đây là trình duyệt thử trên Windows. Không suy ra đã đạt các chỉ tiêu này từ bài chơi tự động.

## Hiệu năng sau PR 238

**Phản hồi ở `8cfe6b9`.** `pnpm verify:world:response --log=areas-end` thử 8 tổ hợp, mỗi tổ hợp 200 đòn. Sáu tổ hợp qua. Hai hàng 50 ms đều vượt sai số đồng hồ 1 ms nên không dùng để kết luận tốc độ. Hàng 100 ms có p95 phản hồi 81,67 và 80,98 ms. Hàng 180 ms có 12 và 18 lần đỡ hoàn hảo, đều có cả lần trượt.

Chạy riêng `pnpm verify:world:profile` ở Quỷ Môn, Chromium 153, Windows, RTX 3060 Ti. `medium` dùng 1280×720, `low` dùng 844×390, cùng DPR 1. Mỗi ô ghi p95 lệnh vẽ / trần và p95 thời gian khung. Vòng đối chứng dùng cùng bài đo trên hai bản dựng độc lập. Bài đo cũ ở `f5483cd` chưa có phép chặn này.

| Bản dựng | Người · giây mỗi mức | `medium` | `low` |
| --- | --- | --- | --- |
| `f5483cd` | 4 · 30 | 110/126 · 18,1 ms | **86/80** · 17,8 ms |
| `662100b` tắt | 4 · 30 | 110/126 · 17,9 ms | **86/80** · 18,0 ms |
| Tắt, lặp riêng | 4 · 30 | 111/126 · 17,9 ms | **84/80** · 18,0 ms |
| `662100b` bật | 4 · 30 | 94/126 · 18,0 ms | 70/80 · 17,8 ms |
| Bật, lặp riêng | 4 · 30 | 94/126 · 17,8 ms | 69/80 · 17,7 ms |
| `662100b` bật | 20 · 300 | 135/190 · 17,7 ms | 94/120 · 17,9 ms |

**Khi tắt, `low` vượt trần ở cả hai lượt ngắn.** Bản `main` cùng gặp điều này. Giữ trần của dự án và giữ cách vẽ khi tắt. Khi bật, T05 gộp bóng của các nhân vật. Từ 300 giây bài đo còn chặn 20 ms ở `medium` và 33,3 ms ở `low`. Lượt dài lần lượt đạt 59,93 và 59,94 FPS trung bình. Có 6/17.986 và 5/17.989 khung từ 50 ms, trong đó 3 và 1 khung từ 100 ms. Mẫu ở ngoài dải quét, không đủ để kiểm cảnh báo âm thanh.

`pnpm verify:world:weak` chạy tám cảnh 844×390, DPR 3, CPU mô phỏng chậm bốn lần. Đạt 56–60 FPS và p95 từ 18,9 tới 19,8 ms. Chưa đo trên GPU điện thoại.

## Lưu mốc T01 khi bật

- **Đòn trúng.** `WorldView.receive` gọi `flashColor`. Đòn mình gây dùng `SLASH_COLOR`. Bị thương dùng `HOSTILE_COLOR` theo lựa chọn đỏ hoặc vàng. Giữ nguyên hình cảnh báo.
- **Né.** `Zone.strike` giữ `parry` và thêm `evaded` cho né chuẩn. `wire.ts` dùng bit trống, giữ kích thước sự kiện. Hiện NÉ, ĐỠ hoặc tên phản theo lớp. Vỡ băng không ghi chữ phòng thủ.
- **Song vệ.** `World.tsx` dùng tên và HP từng vệ sống. Khi chỉ còn một vệ, giữ đúng tên và máu của nó. Hoãn gợi ý xoay máy trong phụ bản để không phủ hướng dẫn.
- **Khiên.** `Encounter.damage` gửi `shield` riêng cho người đánh hợp lệ khi khiên đóng hoặc đánh sai vệ. Hai kiếm có thể chạm cách nhau 4 tick. Gộp dưới 10 tick cho cùng người và vệ để tránh chồng chữ, vẫn tách hai kình cách 10 tick. `WorldView.drawFx` tránh khung HUD. `WorldApp.feedback` dùng lại `pierce` ở tốc độ 0,72. Không phát −0 hoặc trao công. Cổng giảm sát thương vẫn tính trúng.
- **Máu yếu.** Dưới 30%, mức nhạt đích là `1,4 × max(0, 0,3 − HP/HP tối đa)`, làm dịu bằng `damp`. 18/120 HP hướng tới 0,21. Màu hồi dần khi ra khỏi vùng nguy, chết vẫn 0,85. Giữ chữ và thanh HUD nguyên màu.

## Bằng chứng đã chạy tới T01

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

## Hiệu năng và giới hạn tới T01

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

**Ảnh.** `artifacts/areas/before236` và `artifacts/areas/t00` đối chiếu T00. `artifacts/areas/before237` và `artifacts/areas/after` đối chiếu T01. Ảnh trực tiếp trong `artifacts/world-play/answer-*.jpg`. `artifacts/areas/t01-review.html` chứa 11 cặp ảnh cho chủ dự án xem ngoại tuyến. Bản đọc `artifacts/areas/tarae-master-prompt.html` lúc đó kèm toàn văn ba tệp, bốn mẫu, mục lục 12 mảng và lời giao việc để dán vào phiên sau. Ảnh, bản đọc, log và bộ nạp máy thử nằm ngoài Git. Muốn dựng lại ảnh chính, dựng cả hai gói world rồi chạy `node scripts/verify/world-feedback.mjs`, thêm lượt `--off` và lượt `--muted`. Các lệnh chuẩn cần môi trường fixture của repo.

**So bản sắc.** Cảnh Hình nhân giữ đá, nước tối, đèn, hoa và ánh chém lạnh. Viền nguy vẫn nổi ở Thạch Vệ và Quỷ Môn. Chữ ngà, thoi và thanh vát cùng ngôn ngữ với `docs/images/issen.jpg`, `dragon.jpg`, `book.jpg`. Mỗi cảnh có địa hình riêng. Không thấy T01 thêm hoa văn hay quầng trang trí mới. Ở 320 px đọc được hai tên, lời trùm và KHIÊN. Thông báo lưu cửa ải vẫn có lúc chạm chữ đồng đội hoặc cụm máu trên màn nhỏ, ghi cho T07. Chưa xác nhận nhận ra mọi lớp và quái bằng bóng dáng, chưa thấy đủ nét bút khô của nhát nặng trong thế giới mở. Giữ phần đó cho T05.

**Chưa kiểm tại mốc T01.** Thiết bị cầm tay thật, WebKit, nhiệt, loa/tai nghe, cảm nhận bốn người lạ ở Quỷ Môn, kiểm an toàn chớp sáng đầy đủ và toàn bộ quy trình Docker/K3s. Mẫu bốn trình duyệt là ở Điện. Tầm 17 m đã thử qua luật và gói tin, không phải phép đo trên điện thoại.

## Chủ dự án cần quyết

Các mặc định dưới đây chỉ được áp dụng trong thử nghiệm. Chưa có quyết định phát hành.

| Câu hỏi | Mặc định đang dùng |
| --- | --- |
| Đưa cảm giác đánh mới cho người chơi khi nào? | Giữ trên máy phát triển, cờ vùng mặc định tắt. |
| Tài nguyên lớp có cần thanh thứ hai? | Không thêm thanh. Dùng hồi chiêu, ô kiếm và vòng trận. |
| Thua Quỷ Môn có phần nhỏ cho người đủ công? | Có, 20 XP và 4 tro như mức đến muộn. Không tăng thành tích. |
| Bật nhạc thế giới mở? | Có, có âm lượng riêng, kế thừa lựa chọn nhạc cũ nếu đã có. |
| Khi Thạch Vệ khó hơn, xử lý dấu không trúng đòn cũ thế nào? | Giữ dấu cũ, dùng `warden-clean-v2` cho dấu mới. |

## Thử trong 5 phút

Từ gốc repo với Docker, Playwright Chromium và hai bản dựng theo [hướng dẫn](tarae-mac.md), chạy `node scripts/verify/world-tour.mjs`. Thêm `--compact` nếu muốn thử 568×320. Cửa sổ mở nhân vật tạm trên máy. Dùng `Shift+Enter` hoặc `F8` để chuyển cảnh. Đóng cửa sổ để dừng. Sau ba cảnh chính còn bãi trúc với Võ phu, chuông và Quỷ Môn với Trận sư. Hai lượt `--check` trên Windows dùng PostgreSQL thử qua bộ nạp cục bộ, kiểm cả hai phím, đi qua đủ sáu cảnh và đếm bốn nút. Chưa dùng cửa sổ bằng tay hoặc chạy trên Mac.

Để chuẩn bị thủ công, dùng máy phát triển với `WORLD_AREA_PREVIEW=shore` và đủ tính năng phụ bản. Giữ màn ngang 844×390 hoặc 568×320. Chuẩn bị ba nhân vật thử để không tốn giờ đi đường. Kiếm tu thứ nhất đứng cạnh lò tại Bến Đèn với 480 tu vi, 60 tro, đã qua bia và có `link`, chưa mua Nhật kiếm và Vũ kiếm. Kiếm tu thứ hai đứng ở Hình nhân, 18/120 HP, tắt tự chém. Nhân vật thứ ba có vé Điện Vọng Chuông ải 2.

1. **0–1 phút.** Vào lò → Trang bị. Xem Nhật kiếm rồi Vũ kiếm, đọc lực và tốc. Chọn Giữ đồ sau mỗi lần. Số tro vẫn là 60. Trong tùy chỉnh, bật Chữ lớn và đặt Nhạc thế giới về 0. Hiệu ứng vẫn có tiếng.
2. **1–2 phút.** Nhấn `Shift+Enter` tới nhân vật thứ hai. Nhìn màu nước và hoa khi còn 18 HP. Chạm Hình nhân → Luyện đỡ đòn. Khi máu qua 30%, màu hồi dần. Chạm Phi kiếm một lần. Xem hai ô đi và về trong lúc chiêu vẫn hồi.
3. **2–3 phút.** Khi quạt sắp chạm, thử Lướt ngang để đọc NÉ. Nhịp khác chạm Chém để đỡ hoặc phản. So ánh của đòn mình trúng với viền nguy của địch. Tắt tiếng, lặp một nhịp.
4. **3–4 phút.** Nhấn `Shift+Enter` tới nhân vật có vé. Vào Đồng hành → Tìm nhóm → Điện Vọng Chuông → Tiếp tục một mình. Đọc hai tên, hai thanh HP. Dùng Phi kiếm trước khi mở đèn. Phải có chữ KHIÊN và cả hai thanh giữ nguyên.
5. **4–5 phút.** Mở lại tiếng, chờ chiêu hồi rồi đánh vào khiên để nghe tiếng kim loại. Chạm đèn và đánh theo tên được gọi. Chỉ thanh đúng vệ giảm. Nhìn lại cần và bốn nút, kiểm lời trùm có che chỗ chạm hay không.

## Điểm dừng

Đã đến T13 trên nhánh thử. Gộp #242 trước. Đối chiếu #243 với `main` mới, giữ phần kiểm thử và tài liệu riêng. Không sửa `src/game` hoặc phần Unreal. Không chạy `world-drain`, `world-load`, `world-limits` hay `verify:world:recovery`. Không bật cờ công khai. Merge vào `main` tự triển khai.
