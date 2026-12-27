# Hồn Kiếm · Trạng thái triển khai thực tế

Cập nhật 27/12/2026, sau `d6bf674`. Đọc cùng [bàn giao](handoff.md) và [tiêu chí](expansion-delivery.md).

**Audit chưa trọn.** Đợt này đã đọc luật và máy chủ của kho, chợ, ví, bang, tổ, phụ bản, tự săn, truyện, thú, sư đồ và võ cảnh. Chưa đọc `server/world/versus.ts`, `spar.ts`, `accounts.ts`, `identity.ts`, `host.ts`, `interest.ts`, `load.ts`, mới đọc một phần `src/world/zone.ts`. Chưa đối chiếu từng dòng nghiệm thu E01–34.

- **DONE**: có mã, có test tự động và đã xem lại trong đợt này.
- **PARTIAL**: chạy được, còn thiếu phần ghi bên cạnh.
- **UNVERIFIED**: trạng thái lấy từ nhật ký trước, đợt này chưa kiểm lại.
- **BLOCKED**: cần người, thiết bị hoặc quyền bên ngoài.

| Mã | Trạng thái | Căn cứ và phần còn thiếu |
| --- | --- | --- |
| E01, E03 | UNVERIFIED | Theo nhật ký. `world-pages.mjs` đã qua 19 khổ màn hình giả lập, chưa thử máy thật |
| E02 | PARTIAL | Phục hồi trên cùng máy theo nhật ký trước. Chưa có bản sao ngoài nút |
| E04, E05 | DONE | Luật 28 mốc, ba cửa, giữ phần dư. Bài trong `tests/world` qua |
| E06, E07 | PARTIAL | Có test. Bài tự đi của `world-realms.mjs` chưa qua trên máy không GPU, xem bàn giao |
| E08 | PARTIAL | Có mô phỏng 10/20/40/60 phút và 365 ngày. Chưa có người chơi thật |
| E09 | BLOCKED | Cần nhà cung cấp OIDC thật. Mã đăng nhập chưa đọc lại |
| E10–14 | DONE | Kho, rèn, nghề. Chưa đo nhiều người thật |
| E15–17 | PARTIAL | Có test. Chưa xem lại hoạt ảnh |
| E18 | DONE | Hạn mức, khóa lô, nguồn tự động. Chưa đo ảnh hưởng tới người săn tay |
| E19–21 | PARTIAL | Nhịp trận và thưởng đã chỉnh. Chưa chơi thử bằng tay sau khi chỉnh, chưa chạy lại `world-runs.mjs` |
| E22, V05, V06 | PARTIAL | Có test. Đèn trên nước mới, chưa xem hình 3D |
| E23–25 | PARTIAL | Thiếu người trực và trang trí riêng từng công trình bang |
| E26, E27 | UNVERIFIED | Chưa đọc `versus.ts`, `spar.ts`. Chưa thử bốn thiết bị |
| E28–31 | PARTIAL | Đối soát có test. Mỗi lệnh chợ vẫn cộng toàn bộ ví, cần tách trước khi mở rộng |
| E32 | BLOCKED | Cần người tự nguyện và máy thật |
| E33 | BLOCKED | T14 dừng theo yêu cầu. T16 cần sao lưu ngoài nút |
| E34 | MISSING | Phụ thuộc E33 đạt |
| V01–03 | PARTIAL | Có test. Thiếu cảnh NPC diễn lại bài, chưa so bốn hoàn cảnh |
| V04 | PARTIAL | Thiếu diễn lại bài của người dạy |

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

## Mô phỏng một năm

`pnpm verify:world:years`. Trung vị của ba hạt giống. Đây là kết quả máy với giả định 15 quái/phút, không phải dữ liệu người chơi.

| Nhịp mỗi ngày | Nội Kình | Minh Tâm | Quy Chân | Hai món +9 | Buổi không có mốc mới |
| --- | ---: | ---: | ---: | ---: | ---: |
| 10 phút | 88 | 229 | — | — | 81% |
| 20 phút | 45 | 116 | 353 | 242 | 76% |
| 40 phút | 23 | 56 | 171 | 117 | 56% |
| 60 phút | 15 | 38 | 115 | 79 | 39% |

Còn thấy: người chơi 10–20 phút có chuỗi 21–34 buổi không có mốc mới. Ở nhịp 60 phút tro vẫn dư nhiều vào cuối năm.
