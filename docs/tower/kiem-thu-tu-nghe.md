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

## Kiểm tra xếp hạng và nhận Tro

Ở sảnh, bấm **Vào Tháp**. Không chọn lời thề. Mỗi xưởng là một chặng của cùng lượt chơi. Địa điểm do hạt giống của vé quyết định. Đổi mùa bằng tay không làm đổi chặng. Nút **Tập Tứ Nghệ** chỉ mở bài luyện.

| Chọn lượt thường | Trận ở xưởng đầu tiên | Máy chủ đã xác nhận |
| --- | --- | --- |
| [![Sảnh Tháp Vô Hạn](images/main-lobby.jpg)](images/main-lobby.jpg) | [![Sân Lò Men trong Tháp](images/main-6.jpg)](images/main-6.jpg) | [![Kết quả lượt tầng 42](images/main-ranked.jpg)](images/main-ranked.jpg) |

Lượt mẫu dùng Kiếm Sĩ, song kiếm, mùa Xuân, vé thử có seed 100368. Bot dùng thao tác thường từ đầu tới khi gục, không nhảy tầng, không bật bất tử. Trình duyệt tăng tốc mô phỏng, bảng thử bù thời gian tương ứng cho vé. Mỗi ảnh bên dưới chụp một trận trùm trong **cùng lượt**. Hình thể, mùa và điểm được giữ theo diễn biến lượt chơi.

| Tầng 10 · Bà Chúa Lò | Tầng 20 · Họa Sư Vô Danh | Tầng 30 · Ông Trùm Phường Rối | Tầng 40 · Người Giữ Tiếng Cuối |
| --- | --- | --- | --- |
| [![Men](images/main-10.jpg)](images/main-10.jpg) | [![Giấy](images/main-20.jpg)](images/main-20.jpg) | [![Rối](images/main-30.jpg)](images/main-30.jpg) | [![Đồng](images/main-40.jpg)](images/main-40.jpg) |

Gục ở tầng **42** sau khi hạ 8 trùm. 41 tầng đã vượt mang về **123 Tro** khi hạn mức ngày còn đủ. Dùng đăng nhập thử trên máy, bảng trong bộ nhớ và cơ sở dữ liệu PostgreSQL tạm. Hạng 1 trong ảnh là hạng trên bảng chỉ có một người thử. Không có kết quả nào được gửi lên máy chủ công cộng.

Với Võ phu, vé 322 dừng ở tầng 10 trong Thủy Đình, nhận 27 Tro. Tên ký trên bảng thử là **Tu Nghe**. Kiểm tra điện thoại bằng Chromium giả lập cảm ứng. Ở khung nhỏ, game cuộn tới kết quả khi nhận Tro, người chơi có thể kéo lên để xem đầu trang. Đây là hai ảnh của cùng lượt sau khi đổi hướng màn hình.

| Ngang 844 × 390 | Dọc 375 × 667 |
| --- | --- |
| [![Võ phu sau khi ký tên](images/main-fist.jpg)](images/main-fist.jpg) | [![Xếp hạng, Đổi tên và Tro sau khi xoay](images/main-narrow.jpg)](images/main-narrow.jpg) |

## Ảnh trong từng xưởng

Các ảnh bên dưới chụp từ camera chơi thật ở mức đồ họa vừa, 1280 × 720. Dùng lối vào tập để xem lại cùng mùa Hạ và hạt giống 321 ở cả bốn nơi. Cột giữa chụp tầng 4 có tinh anh và nhóm hỗ trợ. Một khung hình đầu trận có thể chưa đông đủ. Bấm vào ảnh để xem kích thước gốc.

| Xưởng | Vừa vào sân | Giao tranh | Trùm |
| --- | --- | --- | --- |
| Bến Giấy Dó | [![Bến Giấy Dó · tầng 1](images/paper-quiet.jpg)](images/paper-quiet.jpg) | [![Bến Giấy Dó · tầng 4](images/paper-fight.jpg)](images/paper-fight.jpg) | [![Bến Giấy Dó · tầng 5](images/paper-boss.jpg)](images/paper-boss.jpg) |
| Sân Lò Men | [![Sân Lò Men · tầng 1](images/kiln-quiet.jpg)](images/kiln-quiet.jpg) | [![Sân Lò Men · tầng 4](images/kiln-fight.jpg)](images/kiln-fight.jpg) | [![Sân Lò Men · tầng 5](images/kiln-boss.jpg)](images/kiln-boss.jpg) |
| Thủy Đình | [![Thủy Đình · tầng 1](images/puppet-quiet.jpg)](images/puppet-quiet.jpg) | [![Thủy Đình · tầng 4](images/puppet-fight.jpg)](images/puppet-fight.jpg) | [![Thủy Đình · tầng 5](images/puppet-boss.jpg)](images/puppet-boss.jpg) |
| Đài Trống Đồng | [![Đài Trống Đồng · tầng 1](images/drum-quiet.jpg)](images/drum-quiet.jpg) | [![Đài Trống Đồng · tầng 4](images/drum-fight.jpg)](images/drum-fight.jpg) | [![Đài Trống Đồng · tầng 5](images/drum-boss.jpg)](images/drum-boss.jpg) |

### Khi đông nhất

Mười hai ảnh lấy từ mười hai lượt tập đủ năm tầng để xem dấu báo đòn trong lúc giao tranh. Phép đo đếm địch sau từng tick. Khi có nhiều khung hình cùng đạt đỉnh, ưu tiên lúc nhiều địch đã hiện hình và có đòn đang báo trước. Một số địch đang xuất hiện, đang ngã hoặc ngoài khung hình. Số địch theo cột bên dưới là 13 / 13 / 11 ở Giấy, 12 / 11 / 11 ở Men, 12 / 12 / 11 ở Rối và 10 / 11 / 11 ở Đồng. Cả 12 lượt qua trùm. Máy chủ mô phỏng bằng Node và trình duyệt cho cùng kết quả.

| Xưởng | Kiếm Sĩ | Võ phu | Trận sư |
| --- | --- | --- | --- |
| Bến Giấy Dó | [![Bến Giấy Dó · Kiếm Sĩ · 13 địch](images/paper-sword-crowd.jpg)](images/paper-sword-crowd.jpg) | [![Bến Giấy Dó · Võ phu · 13 địch](images/paper-fist-crowd.jpg)](images/paper-fist-crowd.jpg) | [![Bến Giấy Dó · Trận sư · 11 địch](images/paper-seal-crowd.jpg)](images/paper-seal-crowd.jpg) |
| Sân Lò Men | [![Sân Lò Men · Kiếm Sĩ · 12 địch](images/kiln-sword-crowd.jpg)](images/kiln-sword-crowd.jpg) | [![Sân Lò Men · Võ phu · 11 địch](images/kiln-fist-crowd.jpg)](images/kiln-fist-crowd.jpg) | [![Sân Lò Men · Trận sư · 11 địch](images/kiln-seal-crowd.jpg)](images/kiln-seal-crowd.jpg) |
| Thủy Đình | [![Thủy Đình · Kiếm Sĩ · 12 địch](images/puppet-sword-crowd.jpg)](images/puppet-sword-crowd.jpg) | [![Thủy Đình · Võ phu · 12 địch](images/puppet-fist-crowd.jpg)](images/puppet-fist-crowd.jpg) | [![Thủy Đình · Trận sư · 11 địch](images/puppet-seal-crowd.jpg)](images/puppet-seal-crowd.jpg) |
| Đài Trống Đồng | [![Đài Trống Đồng · Kiếm Sĩ · 10 địch](images/drum-sword-crowd.jpg)](images/drum-sword-crowd.jpg) | [![Đài Trống Đồng · Võ phu · 11 địch](images/drum-fist-crowd.jpg)](images/drum-fist-crowd.jpg) | [![Đài Trống Đồng · Trận sư · 11 địch](images/drum-seal-crowd.jpg)](images/drum-seal-crowd.jpg) |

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

### Khi cần quay lại bản hồ

Để so riêng chiến đấu trên hồ, dùng `--pond` trong công cụ cân bằng. Đây là lựa chọn khi kiểm thử. Bản phát hành dùng cùng luật ở máy chủ và trình duyệt, nên đổi riêng giao diện sẽ không đổi được lộ trình của vé. Để gỡ bản phát hành, làm theo [quy trình quay lui](../DEPLOYMENT.md) và kiểm tra phiên bản trong nhánh `deploy`. Mốc ngay trước Tứ Nghệ dùng luật `8e16d7ad11f40890`. Khôi phục đồng bộ web, bảng và dịch vụ thế giới, giữ nguyên kho luật, cơ sở dữ liệu và bản lưu của người chơi. Bản cũ không hiểu lượt từ bộ luật mới. Giữ lại dữ liệu đó để mở khi quay về phiên bản tương thích.

## Cân bằng leo vô hạn

Cả ba lớp đi cùng lịch tầng của lượt thường. Sau năm tầng mở đầu, tăng Nội Lực của Võ phu cho thêm **40 máu** mỗi lần, trước đây là 37. Tăng Pháp Lực của Trận sư cho thêm **18 máu** mỗi lần, trước đây là 9. Về hồ vẫn giữ mức mới. Không cộng bù những lần đã tăng ở năm tầng đầu. Kiếm Sĩ giữ nguyên làm mốc so sánh. Với Trận sư, Bày Trận đỡ **75%** sát thương trực tiếp của xưởng nếu vòng cắt đúng đường đánh. Để đỡ mảnh men vẫn phải dùng tấm gốm.

Chạy **4.032 lượt** không bất tử, cùng 192 seed cho mỗi cặp lớp và trình độ trong từng bộ, không truyền tham số thay chỉ số. Mỗi ô là **tầng trung vị** theo thứ tự **Kiếm Sĩ / Võ phu / Trận sư**. Mức mới, vừa và cao có thời gian phản ứng 0,42 / 0,26 / 0,10 giây và mức nhận biết 45 / 80 / 100%. Hai bộ sau làm tròn hướng điều khiển đúng như băng chơi. Độ lệch là trung vị lớn nhất chia trung vị nhỏ nhất rồi trừ 1. Mục tiêu tối đa 10% ở mỗi nhóm.

| Seed | Đầu vào | Mới | Vừa | Cao | Lệch lớn nhất |
| --- | --- | --- | --- | --- | ---: |
| 80000–80191 | Trực tiếp | 15 / 15 / 15 | 22 / 23 / 23 | 28 / 27,5 / 28 | 4,55% |
| 100300–100491 | Ghi băng | 15 / 15 / 15 | 23 / 23 / 22 | 28 / 28 / 28 | 4,55% |
| 150400–150591 | Ghi băng, chỉ nhóm vừa | — | 22 / 23 / 22 | — | 4,55% |

Trước điều chỉnh, ở bộ đầu nhóm vừa đạt 22 / 23 / 19, chênh 21,05%. Sau điều chỉnh, cả bảy nhóm đều đạt ngưỡng. Ba bộ này đã được dùng để chọn mức tăng máu. Cần kiểm tra thêm bằng người thật. Chẳng hạn trong hai bộ đủ trình độ, cùng trung vị 15 nhưng chỉ **55/384** lượt Trận sư mới đến tầng 16, so với **124/384** của Kiếm Sĩ và **118/384** của Võ phu. Bot ít chủ động săn dấu Mượn Nghề. Không suy ra tỉ lệ dùng dấu của người chơi từ các lượt đó.

### Kiểm tra bằng hạt giống mới

Sau khi cố định chỉ số, chạy thêm **1.728 lượt** từ 260101 đến 260292 bằng đầu vào ghi băng. Mỗi hạt giống có đủ chín cặp lớp và trình độ. Tổng cộng 5.760 lượt ở cấu hình đã chọn. Không dùng bộ mới để điều chỉnh chỉ số.

| Trình độ | Kiếm Sĩ | Võ phu | Trận sư | Chênh lệch trung vị |
| --- | ---: | ---: | ---: | ---: |
| Mới | 15 | 15 | 15 | 0% |
| Vừa | 22 | 23 | 22 | 4,55% |
| Cao | 31 | 29 | 29 | 6,90% |

Nhóm cao có trung bình 28,99 / 29,10 / 29,08 tầng. Nhóm mới vẫn có khác biệt sau mốc trung vị. Số lượt đến tầng 16 là 53 / 63 / 31 trên 192 lượt mỗi lớp. Trong 192 lượt Trận sư mới, 79 lượt gục đúng tầng 15 ở hồ. Loạt mảnh men kết liễu 40 lượt ở Sân Lò Men. Khi thử bằng người thật, nên quan sát cách dùng tấm gốm và Bày Trận ở hai tình huống này.

### Bot đi được bao xa trong từng xưởng

Mỗi lượt vào một xưởng tính một lần, kể cả khi chưa đến trùm. Thời gian tính từ lúc vào tới khi đánh bại trùm, chỉ lấy các chặng hoàn tất. Cột cuối đếm tầng có ít nhất một lần dùng thành công cơ chế của sân trên số tầng đã vào giao chiến. Bot có thể vô tình kích hoạt cơ chế khi đang di chuyển.

| Xưởng | Vào | Qua trùm | Gục | Thời gian trung vị | Tầng có phản đòn môi trường |
| --- | ---: | ---: | ---: | ---: | ---: |
| Bến Giấy Dó | 2.169 | 2.007 | 162 | 208 giây | 7.964 / 10.670 (74,6%) |
| Sân Lò Men | 1.902 | 1.354 | 548 | 258 giây | 7.893 / 8.594 (91,8%) |
| Thủy Đình | 1.996 | 1.766 | 230 | 250 giây | 8.690 / 9.531 (91,2%) |
| Đài Trống Đồng | 2.036 | 1.694 | 342 | 234 giây | 6.780 / 9.542 (71,1%) |

Trong 4.032 lượt dùng để chọn chỉ số, bot gục nhiều nhất ở Sân Lò Men. Lửa lò và loạt mảnh men gây nhiều sát thương nhất ở đây. Các xưởng có thể rơi vào các độ cao khác nhau. Để so độ khó, nên thử lại với người chơi ở cùng độ cao, lớp và lượng máu khi vào sân.

## Đo tải khi chuyển sân

Chạy Chromium với ANGLE D3D11 trên RTX 3060 Ti. Thước đo bộ nhớ cộng các vùng đệm, ảnh và đích kết xuất mà game theo dõi ở WebGL. Trình điều khiển và hệ điều hành có thể cấp phát thêm. Đỉnh của bài phát lại 12 lượt, 60 tầng ở mỗi mức đồ họa được ghi ở [vòng 10c](../../MAP_ENEMY_LOOP_STATE.md). Ở cửa sổ chuẩn của từng mức, thấp đạt 147,211 / 150 MiB, vừa 244,792 / 280 MiB và cao 445,359 / 450 MiB. Sau khi hủy ứng dụng, bộ đếm còn 0 geometry, 0 texture và 0 byte. Three.js báo 7 chương trình shader. Mức thấp và cao còn ít dư địa.

Ở khung 1280 × 720, DPR 1 và tắt tự hạ chất lượng, đo 300 giây mỗi mức khi đổi giữa cả 20 tầng bài tập. P95 của từng sân đều là **8,4 ms** ở mức thấp và vừa. Có 17 khung hình kéo dài ít nhất 100 ms trong 70.827 khung. Khung lâu nhất là 408,3 ms khi vào Lò Men. Xem [số đo theo sân](../../MAP_ENEMY_LOOP_STATE.md#vòng-29--đo-riêng-từng-xưởng) và [ảnh trước và sau](../../MAP_ENEMY_LOOP_STATE.md#bốn-sân-qua-góc-máy-chơi-thật).

## Cách chạy lại

Các lệnh dưới dùng Node 24 và pnpm. Lệnh đo chạy trên máy có tăng tốc đồ họa. Để so sánh thời gian khung hình, chạy riêng từng lần đo khi GPU và CPU không bận với bộ thử khác.

```sh
pnpm typecheck
pnpm assets:check
pnpm build
pnpm exec vitest run --dir tests --maxWorkers=3
node scripts/verify/workshop-runs.mjs
node scripts/verify/workshop-runs.mjs --cycles
node scripts/verify/workshops.mjs
node scripts/verify/workshop-lessons.mjs
node scripts/verify/tower-balance.mjs --runs=192 --from=80000 --jobs=3 --more
node scripts/verify/tower-balance.mjs --runs=192 --from=100300 --recorded --jobs=3 --more
node scripts/verify/tower-balance.mjs --runs=192 --from=150400 --recorded --grades=1 --jobs=3 --more
node scripts/verify/tower-balance.mjs --runs=192 --from=260101 --recorded --jobs=3 --more --record=artifacts/tower-independent.jsonl
node scripts/verify/workshop-gallery.mjs review medium --check
node scripts/verify/workshop-gallery.mjs review medium --trace=sword,fist,seal --views=crowd --stride=80 --fixed --check
node scripts/verify/workshop-gallery.mjs review medium --visits=3 --fixed --check
node scripts/verify/workshop-gallery.mjs review low --seconds=300 --fixed --check
node scripts/verify/workshop-gallery.mjs review medium --seconds=300 --fixed --check
```

Để xác nhận xếp hạng, ký phiếu và kiểm tra ví, dùng Docker hoặc đặt `HK_POSTGRES` trỏ tới máy chủ PostgreSQL **chỉ dùng cho kiểm thử** có quyền tạo cơ sở dữ liệu tạm. Bài kiểm thử trình duyệt tự tạo và dọn một cơ sở dữ liệu riêng mỗi lượt. Để chạy cả các bài kiểm tra có điều kiện trong Vitest, đặt `WORLD_TEST_DB` trỏ tới cơ sở dữ liệu kiểm thử trống riêng biệt.

```powershell
$env:VITE_WORLD = '1'
pnpm exec vite build --outDir artifacts/world-web
Remove-Item Env:VITE_WORLD
node scripts/verify/tower-ranked.mjs artifacts/world-web sword --tour
node scripts/verify/tower-ranked.mjs artifacts/world-web sword
node scripts/verify/tower-ranked.mjs artifacts/world-web fist
node scripts/verify/tower-ranked.mjs artifacts/world-web seal
pnpm exec vitest run --dir tests tests/tower-main.test.ts tests/receipt.test.ts tests/world/tower.test.ts tests/world/tally.test.ts tests/ladder.test.ts --maxWorkers=1
```

Ảnh và số đo được ghi trong `artifacts/tower-ranked/`, `artifacts/tu-nghe/` và `artifacts/map-enemy-loop/`. Để đối chiếu hồ với bản cũ có thể thêm `--pond` vào bài đo cân bằng hoặc chạy `node scripts/verify/rules-same.mjs <bản-cũ> 3 120 0 1 NONE sword` và đổi lớp thành `fist`, `seal`.
