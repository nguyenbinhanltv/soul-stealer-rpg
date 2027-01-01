# Chơi thử Tứ Nghệ Trấn Hồn

**Để chơi tính điểm**, chọn **Tháp Vô Hạn → Vào Tháp**, không bật lời thề. Qua trùm tầng 5 sẽ sang xưởng đầu tiên. Bốn xưởng xuất hiện ở tầng 6–10, 16–20, 26–30 và 36–40 theo thứ tự của hạt giống. Một lần leo có chung máu, nâng cấp, điểm và bản ghi từ đầu tới cuối. Nhấn G để xem Dư Đồ. Lượt thường có thể nhận Dấu Nghề.

**Để tập một đòn**, chọn **Tập Tứ Nghệ → Bến Giấy Dó**, tầng **2**, mùa **Hạ**, hạt giống **321**. Bấm **Xem mẫu**, sau đó chọn **Luyện Cảnh**. Muốn đánh trùm ngay, chọn tầng 5. Xem [sổ tay bốn xưởng](tu-nghe-tran-hon.md) để tra đội hình và đòn từng tầng.

- **Lần đầu** đi về lá bên trái. Khi Bút Quỷ đã khóa nét qua hai rãnh, bước lên lá rồi đứng trọn trong rãnh trái tại chỗ nét mực vừa bị rửa. Phần bên phải vẫn chém. Thử lại cùng seed bằng Võ phu hoặc Trận sư.
- **Cố tình mắc lỗi** đợi nét sắp khép mới đạp lá rồi đứng ngay trên đường chém. Khi nước đến trễ, thông báo cho biết số tick và mili giây đã lỡ. Trong bài kiểm tra cố định, đạp ở tick 54 thì an toàn, tick 55 thì trễ 1 tick, xấp xỉ 17 ms.
- **Để kiểm tra xếp hạng**, vào bằng vé của bảng và ký tên khi kết thúc. Máy chủ phát lại thao tác và tính xếp hạng theo luật hiện hành. Đăng nhập bằng tài khoản có nhân vật trong thế giới để nhận Tro. Mỗi tầng vượt qua mang về 3 Tro trong hạn mức chung 210 Tro một ngày của tháp và đấu trường. Ví dụ, gục ở tầng 10 khi chưa nhận Tro trong ngày sẽ được 27 Tro.
- **Khi tập**, sảnh cho phép chọn sẵn sân, lớp, mùa, tầng và hạt giống. Bài tập, bài mẫu và các lượt Tứ Nghệ cục bộ còn lưu từ bản cũ không cấp Tro, không gửi điểm. Nhật Luyện và Tầng Kiếp vẫn giữ lộ trình riêng.

| [Chọn bài tập tầng 2](images/choices-vi.jpg) | [Khe an toàn sau khi xả rãnh trái](images/gap.jpg) |
| --- | --- |
| ![Luyện Cảnh với hạt giống 321](images/choices-vi.jpg) | ![Khe trắng nằm giữa hai đoạn mực còn gây sát thương](images/gap.jpg) |

Để chơi trên máy phát triển, chạy `pnpm dev` tại gốc dự án. Các lệnh dưới đây mở bản đóng gói trên Windows với bảng điểm tạm trong bộ nhớ. Bảng tạm mất dữ liệu khi tắt máy chủ. Thử luồng nhận Tro cần thêm máy chủ thế giới cùng cơ sở dữ liệu kiểm thử.

```powershell
pnpm build
$env:BOARD_FILE = ':memory:'
pnpm preview --host 127.0.0.1 --port 4417
```

## Ảnh trong trận

Ảnh chụp bằng Chromium từ camera của game, đồ họa thấp. Cột giữa dùng tầng 4 có tinh anh và nhóm hỗ trợ. Số địch nhìn thấy tùy khung hình, chưa chắc bằng đỉnh của cả lượt. Ảnh trùm Thủy Đình dùng tùy chọn cảnh báo vàng. Bấm vào ảnh để mở kích thước gốc.

| Xưởng | Vừa vào sân | Giao tranh | Trùm |
| --- | --- | --- | --- |
| Bến Giấy Dó | [![Bến Giấy Dó · tầng 1](images/paper-quiet.jpg)](images/paper-quiet.jpg) | [![Bến Giấy Dó · tầng 4](images/paper-fight.jpg)](images/paper-fight.jpg) | [![Bến Giấy Dó · tầng 5](images/paper-boss.jpg)](images/paper-boss.jpg) |
| Sân Lò Men | [![Sân Lò Men · tầng 1](images/kiln-quiet.jpg)](images/kiln-quiet.jpg) | [![Sân Lò Men · tầng 4](images/kiln-fight.jpg)](images/kiln-fight.jpg) | [![Sân Lò Men · tầng 5](images/kiln-boss.jpg)](images/kiln-boss.jpg) |
| Thủy Đình | [![Thủy Đình · tầng 1](images/puppet-quiet.jpg)](images/puppet-quiet.jpg) | [![Thủy Đình · tầng 4](images/puppet-fight.jpg)](images/puppet-fight.jpg) | [![Thủy Đình · tầng 5](images/puppet-boss.jpg)](images/puppet-boss.jpg) |
| Đài Trống Đồng | [![Đài Trống Đồng · tầng 1](images/drum-quiet.jpg)](images/drum-quiet.jpg) | [![Đài Trống Đồng · tầng 4](images/drum-fight.jpg)](images/drum-fight.jpg) | [![Đài Trống Đồng · tầng 5](images/drum-boss.jpg)](images/drum-boss.jpg) |

## Bốn cụm năm tầng

Mỗi bot dùng điều khiển của lớp mình, chọn sen và chơi liền từ tầng 1 đến khi hết cảnh kết của tầng 5. Mùa Hạ, seed 321, phản ứng 0,10 giây, nhận biết 100%. Không dùng bất tử hay nhảy tầng trong 12 lượt này. Đã phát lại toàn bộ 12 lượt từ chuỗi thao tác và kiểm tra kết quả, HP và số tick. Cả 12 đều thắng.

Bảng ghi **giây mô phỏng / số lần tận dụng địa hình**. Một lần rửa tự động ở tầng học cũng được tính. Số lần này có thể cao hơn số lần người chơi chủ động phản, đặc biệt khi cùng một lần chuyển hướng tác động tới nhiều đòn. Đây là số đếm, không phải tỉ lệ thành công của người thật.

| Xưởng | Kiếm Sĩ | Võ phu | Trận sư | Đỉnh số địch trong ba lượt |
| --- | --- | --- | --- | --- |
| Bến Giấy Dó | 172 / 13 | 252 / 7 | 186 / 8 | 13 |
| Sân Lò Men | 191 / 8 | 287 / 15 | 272 / 14 | 12 |
| Thủy Đình | 197 / 12 | 288 / 46 | 220 / 15 | 12 |
| Đài Trống Đồng | 183 / 9 | 271 / 20 | 214 / 6 | 11 |

Ở mùa Đông, **20/20 bài Xem mẫu** thực hiện được một lần phản công trước khi kết thúc. Bài mẫu tự điều khiển và có bảo hộ. Trong kiểm tra trước khi sửa, nghé vô tình đặt lại đường đi của trâu lớn, làm hỏng bài tầng 4 Thủy Đình. Đã tách hai đường và kiểm tra nghé đi thẳng khi trâu mẹ chuyển nhánh. Các ca hồi quy còn kiểm tra mép khe mực, nét in lần hai, chủ đòn chết, khóa sào, tấm gốm giữ đúng loạt xuyên nhiều tick, hai tấm cùng đỡ chỉ phản một lần và Mượn Nghề vào nhịp đáp.

### Đi bộ đến khe trắng

Đặt người ở (−1, 4) và khóa một nét ngang qua Z = 3. Khoảng cách thẳng tới giao điểm (−4, 3) là 3,16 m. Cho người chơi phản ứng sau 18 tick rồi đi chéo tới lá, không lướt. Cả ba lớp chạm lá ở tick 38, tới trục rãnh ở tick 49 và nước xóa nét ở tick 56. Chờ 34 tick mới đi vẫn kịp đạp ở tick 54. Chờ 35 tick thì đạp ở tick 55 và mất máu dù đã tới đúng chỗ. Đây là thử nghiệm dựng sẵn để tách thời điểm khỏi ngẫu nhiên của đợt quái.

### Hai chu kỳ

Với seed 321, bốn xưởng ở chu kỳ đầu theo thứ tự Đồng, Giấy, Men, Rối. Chu kỳ thứ hai là Đồng, Giấy, Rối, Men. Cứ xen một cụm hồ giữa các xưởng. Tầng 45 và 46 thuộc hai cụm hồ kế nhau. Thạch Đăng Vệ trở lại ở tầng 50 sau lần ra sân ở tầng 5. Bài kiểm tra mở riêng từng tầng 1–90 còn đổi mùa giữa trận để kiểm tra địa điểm và đội hình.

Chạy liên tục bằng Kiếm Sĩ với bảo hộ, giữ nguyên đòn đánh, chọn sen và đội hình. Bot vượt đủ 90 tầng, hạ 18 trùm rồi sang tầng 91 trong 5.431 giây mô phỏng tính đến lúc hạ trùm cuối. Từ lần hạ Thạch Đăng Vệ đầu đến lần thứ hai mất 2.089 giây. Bot lấy được dấu Đồng và Men. Các bài thử riêng kiểm tra lấy đủ bốn dấu. Phép thử này chỉ đo đường đi, không dùng để suy ra tỉ lệ thắng.

### Trên trình duyệt

- Chọn Vào Tháp ngay từ sảnh bằng từng lớp. Tầng 6 chuyển sân, tầng 10 mở trận trùm. Cố ý ngừng điều khiển khi gặp trùm và kiểm tra tên người kết liễu, ký tên, hạng, nút tua lại và Tro đã ghi vào cơ sở dữ liệu.
- Bài thử dùng hồ sơ Chromium mới, người dùng thử, bảng trong bộ nhớ, khóa thử riêng và PostgreSQL tạm. Tăng tốc mô phỏng và đồng hồ của bảng thử cho khớp thời gian chơi. Không thay kết quả trận. Cả ba lớp đều có hạng chung, hạng theo lớp và **27 Tro** sau 9 tầng. Kiểm tra riêng khi qua tầng 10 cho đúng **30 Tro** cả sau khi gửi lại cùng phiếu.
- Mở Tập Tứ Nghệ bằng giao diện tiếng Việt và tiếng Anh. Thử chạm ở 844 × 390, di chuyển bằng bàn phím và tay cầm giả lập. Chọn cảnh báo vàng, tắt âm và giảm hiệu ứng. Sau đó chạy đủ 12 trường hợp trên Chromium rồi dựng lại trong Node ở tầng 1, 4, 5 của mỗi sân. Đối chiếu tick, máu, điểm và tầng.
- Chạy lại bài mẫu sau khi tạm dừng. Kiểm tra riêng các lượt lưu cục bộ cũ sau khi tập một xưởng khác hoặc tải lại trang. Các bài mới không sinh thêm lượt leo riêng. Danh sách Luận Kiếm và Boss Rush của hồ không đổi.

## Lượt lưu và bộ luật

Lộ trình chính được xác định bằng hạt giống của lượt và mã của bộ luật. Máy chủ dùng cùng dữ liệu để phát lại các thao tác. Người chơi không phải chọn sân hoặc gửi thêm mã lộ trình. Chỉ đường luyện tập cho phép chọn thẳng sân và tầng.

- Mã luật của bản hiện tại nằm ở [compat.ts](../../src/storage/compat.ts). Bản ghi của tháp hồ `8e16d7ad11f40890` và hai bản Tứ Nghệ thử riêng `7a7915834d36fda6`, `8759124fc18bcfa1` được nhận ra khi mở lại. Khi tiếp tục hoặc xem lại, lượt cũ vẫn đi theo lộ trình đã chọn ban đầu. Chọn một lượt thường mới để thấy các xưởng ở tầng 6 trở đi.
- Kiểm tra lưu giữa đòn ở tầng 8, khôi phục, tua qua tầng 5–6 và khớp trạng thái ở tầng 11. Bản lưu trên máy không cấp lại vé bảng đã mất. Muốn có điểm và Tro, kết thúc lượt với vé hợp lệ, đợi máy chủ xác nhận.
- Lượt cục bộ còn dang dở ở `hon-kiem.workshops.local.v1` có thể chơi nốt. Dấu Nghề ở `hon-kiem.workshops.stamps.v1`. Mở lại bản ghi hoặc xem mẫu không tạo dấu. Xóa dữ liệu trang sẽ làm mất phần chỉ có trên máy.

## Cân bằng leo vô hạn

Hồ gốc chạy 192 seed từ 80000 đến 80191 cho từng cặp lớp và trình độ. Sau khi điều chỉnh nhịp, đo thêm 24 seed từ 80000 đến 80023 với bot biết đọc tín hiệu sân. Các cột ghi tầng trung vị theo thứ tự **Kiếm Sĩ / Võ phu / Trận sư**. Mục tiêu là cách nhau tối đa 10% trong cùng trình độ.

| Trình độ | Hồ gốc, 192 | Chênh | Hồ cùng 24 seed | Chênh | Tứ Nghệ cùng 24 seed | Chênh |
| --- | --- | --- | --- | --- | --- | --- |
| Mới | 15 / 15 / 14 | 7,1% | 14,5 / 15 / 14,5 | 3,4% | 15 / 14,5 / 15 | 3,4% |
| Vừa | 20 / 20 / 20 | 0% | 20,5 / 20,5 / 20 | 2,5% | 23 / 23 / 19 | 21,1% |
| Cao | 28 / 25 / 28 | 12% | 28 / 24 / 29 | 20,8% | 25,5 / 32,5 / 24 | 35,4% |

Mẫu 24 chưa đạt ở hai mức sau. Trong mẫu trình độ cao, Ma Trơi gây 25% số lần gục của Kiếm Sĩ, 33% của Võ phu và thiên lôi gây 42% của Trận sư. Các đòn riêng của xưởng đang dùng mã nguồn sát thương của thân quái gốc. Cần tách mã đó khi phân tích tới từng chiêu. Hãy so cùng số seed và thử bằng người thật trước khi quyết định thay đổi sức mạnh từng lớp.

Lượt đo 192 seed trên bản xưởng **trước khi chỉnh đòn và dạy bot đọc sân** cho chênh lệch lần lượt 62,5%, 100% và 88,9%. Không dùng kết quả đó làm số đo bản cuối. Bảng trên dùng lượt đo mới sau sửa ở 24 seed đầu, tổng 216 lượt leo Tứ Nghệ.

| Xưởng | Số tầng có ít nhất một lần phản / số tầng đã vào | Dấu Mượn Nghề dùng / đã hiện |
| --- | --- | --- |
| Giấy | 536 / 724 | 10 / 374 |
| Men | 278 / 305 | 0 / 173 |
| Rối | 428 / 466 | 19 / 372 |
| Đồng | 352 / 496 | 18 / 291 |

Bot phản ứng với hiểm họa, không chủ động săn dấu. Các lần dùng dấu quan sát được đến từ cú lướt đi qua dấu khi di chuyển hoặc né. Đây là cơ sở để thử thêm với người thật xem dấu có nằm ngay đường thoát hay không. Chỉ đếm dấu hiện ít nhất một tick và có thể quan sát được. Bài riêng đã xác nhận rằng lướt qua dấu Men khi Bọ Men chuẩn bị bắn sẽ nung đúng một bàn đất ướt, không cộng thêm điểm. Ba dấu khác cũng đã có bài lướt qua chủ động.

## Khung hình trên máy kiểm thử

Chromium không cửa sổ, ANGLE Vulkan SwiftShader dựng hình bằng CPU, 960 × 540, seed 321, mùa Hạ, Kiếm Sĩ, tắt cảnh quay đặc biệt. Mỗi mức đo 300 giây, đặt lại cảnh 20 lần, cách nhau 15 giây. Máy có các tiến trình kiểm thử khác chạy đồng thời. Bản gốc đi lại năm tầng hồ, bản mở rộng luân phiên bốn xưởng và năm tầng. Không dùng phép đo này để dự báo FPS của GPU rời hoặc điện thoại thật.

| Chất lượng | P95 hồ | P95 xưởng | Chênh | Mục tiêu | Số khung hồ / xưởng |
| --- | --- | --- | --- | --- | --- |
| Thấp | 433,3 ms | 483,3 ms | +50,0 ms | 33,3 ms | 842 / 695 |
| Vừa | 850,0 ms | 833,3 ms | −16,7 ms | 20,0 ms | 430 / 448 |

Cả hai phiên bản đều vượt ngân sách khung hình ở cả hai mức. Bộ nhớ JS do trình duyệt báo xấp xỉ 148 MB ở hồ và 139 MB ở xưởng. Mức thấp của xưởng đi từ 93 khối hình và 67 texture tới 115 và 98 sau lần tải đầu. Mức vừa tiếp tục từ 116 và 99 tới 115 và 99. Hồ tương ứng là 91/73 → 107/76 và 107/77 → 107/77. Chưa có phép đo dài trên GPU thật để kết luận về rò rỉ.

## Kiểm tra bản đóng gói

Lần chạy toàn dự án trên bản cuối có **4.726 bài qua**, **221 bài bỏ qua** và **1 bài quá thời gian** trong 341 tệp. Tệp `tests/world/relics.test.ts` giới hạn một bài ở 30 giây. Chạy riêng hai lần đều qua 50 bài đang bật, bỏ qua 1 bài. Lần cuối mất 3,42 giây cho cả tệp. Cả 17 bài riêng trong `tests/workshops.test.ts` đều qua. Vitest còn phát cảnh báo Node về 11 trình lắng nghe sự kiện `offline`. Chưa xác định nguyên nhân cảnh báo này.

`pnpm typecheck`, `pnpm assets:check` và `pnpm build` đều qua. Tài nguyên kiểm theo hợp đồng cũ có dung lượng 36.936 KB. Cảnh, mô hình và tín hiệu mới dựng bằng Three.js trong mã. Vite vẫn cảnh báo gói GameApp vượt ngưỡng 900 kB. Kích thước sau thu gọn đi từ 932,06 lên 987,00 kB, sau gzip từ 343,86 lên 366,43 kB.

Hai bộ thử hoạt ảnh thế giới tạo đối tượng giả không chạy hàm khởi tạo. Đã bổ sung bộ nhận sự kiện `mystic` còn thiếu ở hai đối tượng giả, giữ nguyên các phép kiểm tra nét chém và mã hiệu ứng thật. Bản ghi tham chiếu UE5 chỉ đổi trường `rulesToday`, giữ nguyên chuỗi thao tác, thời điểm chém và kết quả.

## Cách chạy lại

```sh
pnpm typecheck
pnpm exec vitest run --dir tests tests/workshops.test.ts tests/compat.test.ts tests/course.test.ts tests/waves.test.ts tests/determinism.test.ts tests/tape.test.ts tests/daily.test.ts tests/tower-pages.test.ts tests/gamepad.test.ts tests/ladder.test.ts
pnpm run test --dir tests
pnpm exec vitest run --dir tests tests/world/relics.test.ts --maxWorkers=1
pnpm assets:check
pnpm build
node scripts/verify/workshop-runs.mjs
node scripts/verify/workshop-runs.mjs --cycles
node scripts/verify/workshops.mjs
node scripts/verify/workshop-lessons.mjs
node scripts/verify/practice.mjs
node scripts/verify/tower-balance.mjs --runs=192 --from=80000
node scripts/verify/tower-balance.mjs --runs=24 --from=80000 --jobs=2 --more
node scripts/verify/tower-balance.mjs --workshops --runs=24 --from=80000 --jobs=3 --more
node scripts/verify/tower-balance.mjs --workshops --runs=192 --from=80000 --jobs=3 --more
node scripts/verify/workshop-perf.mjs workshop 300 dist
```

Tệp ảnh, số đo hiệu năng và bảng đối chiếu trình duyệt sinh ở `artifacts/tu-nghe/`. Dùng `node scripts/verify/workshop-perf.mjs base 300 <thư-mục-bản-dựng-cũ>` để lấy mốc hồ trên cùng thiết bị. Dùng `node scripts/verify/rules-same.mjs <bản-cũ> 3 120 0 1 NONE sword` và thay lớp bằng `fist` hoặc `seal`. Để đối chiếu Tầng Kiếp thay 120 bằng 60 và thêm `soulless,frail,hunted` ở cuối lệnh.
