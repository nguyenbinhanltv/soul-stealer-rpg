# Hồn Kiếm · Trạng thái triển khai thực tế

Cập nhật 27/12/2026, sau `32255d8`. Đọc cùng [bàn giao](handoff.md) và [tiêu chí](expansion-delivery.md).

**Audit chưa trọn.** Đợt này đã đọc luật và máy chủ của kho, chợ, ví, bang, tổ, phụ bản, tự săn, truyện, thú, sư đồ và võ cảnh. Đợt sau đọc thêm `server/world/versus.ts`, `spar.ts`, `lanternWars.ts`, `accounts.ts`, `identity.ts` và đường vào ở `main.ts`, `game.ts`. Chưa đọc trọn `host.ts`, `interest.ts`, `load.ts` và `src/world/zone.ts`. Chưa đối chiếu từng dòng nghiệm thu E01–34.

- **DONE**: có mã, có test tự động và đã xem lại trong đợt này.
- **PARTIAL**: chạy được, còn thiếu phần ghi bên cạnh.
- **UNVERIFIED**: trạng thái lấy từ nhật ký trước, đợt này chưa kiểm lại.
- **BLOCKED**: cần người, thiết bị hoặc quyền bên ngoài.

| Mã | Trạng thái | Căn cứ và phần còn thiếu |
| --- | --- | --- |
| E01, E03 | UNVERIFIED | Theo nhật ký. `world-pages.mjs` đã qua 19 khổ màn hình giả lập, chưa thử máy thật |
| E02 | PARTIAL | Phục hồi trên cùng máy theo nhật ký trước. Chưa có bản sao ngoài nút |
| E04, E05 | DONE | Luật 28 mốc, ba cửa, giữ phần dư. Bài trong `tests/world` qua |
| E06, E07 | PARTIAL | Có test. `world-realms.mjs` qua cả bước tự đi trên máy có GPU. Máy không GPU vẫn hết giờ ở bước này |
| E08 | PARTIAL | Có mô phỏng 10/20/40/60 phút và 365 ngày. Chưa có người chơi thật |
| E09 | BLOCKED | Cần nhà cung cấp OIDC thật. Mã đăng nhập đã đọc lại, sửa giới hạn theo địa chỉ và truy vấn phiên |
| E10–14 | DONE | Kho, rèn, nghề. Chưa đo nhiều người thật |
| E15–17 | PARTIAL | Có test. Chưa xem lại hoạt ảnh |
| E18 | DONE | Hạn mức, khóa lô, nguồn tự động. Chưa đo ảnh hưởng tới người săn tay |
| E19–21 | PARTIAL | Bot thắng cả năm trận bằng phím trong trình duyệt thật (`world-fights.mjs`). Đôi hộ đăng đã giãn nhịp vì hai đòn từng trúng cùng lúc. Chưa có người chơi thử |
| E22, V05, V06 | PARTIAL | Có test. Đã xem ảnh 3D của đèn trên nước và nét vòng dưới chân |
| E23–25 | PARTIAL | Thiếu người trực và trang trí riêng từng công trình bang |
| E26, E27 | PARTIAL | Đã đọc và sửa luật bỏ trận, chặn, huy hiệu. Chưa thử bốn thiết bị |
| E28–31 | PARTIAL | Đối soát có test. Mỗi lệnh chợ vẫn cộng toàn bộ ví, cần tách trước khi mở rộng |
| E32 | BLOCKED | Cần người tự nguyện và máy thật |
| E33 | BLOCKED | T14 dừng theo yêu cầu. T16 cần sao lưu ngoài nút |
| E34 | MISSING | Phụ thuộc E33 đạt |
| V01–03 | PARTIAL | Có test, thầy Giang diễn được bài. Chưa so bốn hoàn cảnh |
| V04 | PARTIAL | Thầy Giang diễn bốn bài và bài trong thư. Chưa diễn lại đúng nhịp tay của người dạy |

## Mới trong đợt này

| Phần | Vì sao | Tệp |
| --- | --- | --- |
| Nhịp phụ bản | Thủ lĩnh gục sau 10–44 giây, cho 2.600–5.600 tu vi/giờ so với săn khoảng 1.000. Nay 776–1.112 khi máy chơi chuẩn. Khiên dựng lại, cơ quan đổi chỗ | `server/world/encounter.ts`, `scripts/verify/world-dungeons.mjs` |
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
| Nét khắc | 40 nét cho bốn việc lặp, đọc từ số lần đã làm, không cấp sức mạnh | `src/world/story.ts` |
| Trang cũ sau khi cập nhật | Tab mở sẵn tải tệp đã bị thay thì trắng màn hình. Nay có lời nhắc tải lại | `src/ui/screens/Stale.tsx` |

## Mô phỏng một năm

`pnpm verify:world:years`. Trung vị của 20 hạt giống. Đây là kết quả máy với giả định 15 quái/phút, không phải dữ liệu người chơi.

| Nhịp mỗi ngày | Nội Kình | Minh Tâm | Quy Chân | Hai món +9 | Buổi không có mốc mới | Chuỗi dài nhất, p50 / p90 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 phút | 83 | 214 | — | — | 71% | 18 / 18 |
| 20 phút | 43 | 110 | 343 | 233 | 67% | 18 / 20 |
| 40 phút | 23 | 57 | 172 | 117 | 49% | 8 / 9 |
| 60 phút | 16 | 38 | 117 | 79 | 34% | 6 / 7 |

Trước đợt này chuỗi dài nhất (p50) là 34, 23, 12 và 9 buổi. Phần giảm chủ yếu nhờ nét khắc. Người chơi 10–20 phút vẫn có lúc 18 buổi liền không có mốc mới. Bài mô phỏng báo lỗi khi vượt 22 / 24 / 11 / 9 buổi. Ở nhịp 60 phút tro vẫn dư nhiều vào cuối năm.
