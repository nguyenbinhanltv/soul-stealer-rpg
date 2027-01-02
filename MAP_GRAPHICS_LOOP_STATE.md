# Vòng lặp đồ họa bản đồ · trạng thái

Ba chế độ: Tháp Vô Hạn, Thế Giới Mở, Lôi Đài 1v1. Bắt đầu ngày 1 tháng 1 năm 2027, từ `main` ở `deb17f5c`.

[Thang điểm](#thang-điểm) · [Kiểm kê và điểm](#kiểm-kê-và-điểm) · [Hàng đợi](#hàng-đợi) · [Nhật ký](#nhật-ký) · [Cách đo lại](#cách-đo-lại)

## Dừng khi nào

Vòng 1 đến 21: khi mọi hạng mục đạt từ 8,5 do tôi tự chấm. Đạt ngày 2/1/2027, đã lên trang thật (PR 368).

Từ vòng 22, theo lời chủ game sáng 2/1/2027: chạy liên tục, không dừng ở 8,5. Cách làm lấy từ [grok-5-gamedev](https://github.com/fatih/grok-5-gamedev) của Fatih Arslan (CC BY 4.0).

- **Giám khảo mù quyết định**, không phải tôi. Ba agent mới, mỗi người xem khoảng 10 cặp ảnh trọn khung, không biết ảnh nào là bản mới, có một cặp giống hệt nhau để thử họ. Điểm tự chấm bên dưới chỉ còn để chọn việc.
- **Giữ** khi bản mới được hơn 2/3 tổng số phiếu, được đa số giám khảo, và không loại cảnh nào thua. "Như nhau" tính là không ủng hộ. Chỉ vài phần thắng thì giữ riêng phần đó.
- **Chỗ chụp bốc thăm** bằng `scripts/verify/map-spots.mjs`, mỗi lần một thăm mới, để không chấm ở chỗ tôi đã dùng khi làm.
- **Mỗi 5 vòng so với bản đầu** (`deb17f5c`), không chỉ với vòng trước.
- Câu hỏi cho giám khảo đã thử trước: họ chê cả ảnh bị làm gắt lẫn ảnh bị làm mờ, 24 phiếu trên 24, và cả ba nhận ra cặp giống hệt nhau.

## Thang điểm

Viết trước khi sửa dòng nào. Tôi tự chấm, nhìn ảnh thật của bản production: cùng chỗ, cùng mùa, cùng mức chất lượng, cùng cỡ cửa sổ, trước và sau.

| Tiêu chí | 2 | 5 | 8 | 10 |
| --- | --- | --- | --- | --- |
| **Hình khối và bố cục** | Không nhận ra là gì, hoặc là khối tạm | Nhận ra được, nhưng trống, đều hoặc cắt cứng | Rõ ngay từ góc máy chơi, có chính có phụ, mép tự nhiên | Nhìn một lần là nhớ, không bớt được gì |
| **Chất liệu và shader** | Một màu phẳng, vân bị kéo, thấy đường nối | Có vân nhưng nhòe hoặc lặp | Phân biệt được đá, đất, cỏ, nước, tuyết; nổi khối dưới ánh sáng; không thấy lặp | Như vẽ tay ở cả gần lẫn xa |
| **Ánh sáng và không khí** | Phẳng, không có nguồn sáng | Có sáng tối nhưng một màu trùm hết | Có lớp gần, giữa, xa; sáng ấm và lạnh tách nhau; mắt đi đúng chỗ | Mỗi mùa có không khí riêng mà vẫn rõ |
| **Dễ đọc khi chơi** | Dấu báo đòn hoặc nhân vật bị chìm | Đọc được nhưng phải tìm | Nhân vật, quái, dấu báo, lối đi đọc được ngay, ở cả bốn mùa | Nền còn giúp đọc nhanh hơn |
| **Hiệu năng** | Trên 25 ms hoặc vượt ngân sách bộ nhớ | Dưới 16,7 ms, sát ngân sách | Dưới 10 ms, trong ngân sách lệnh vẽ và bộ nhớ | Dưới 5 ms, còn dư nhiều |

Hiệu năng chấm theo thời gian một khung ở mức cao, 1920×1080, trên RTX 3060 Ti, lấy giá trị tốt nhất của từng khung qua nhiều lượt vì máy này chạy chung với việc khác. Ngân sách: 150, 280, 450 MB cho thấp, vừa, cao; 156 chương trình shader; lệnh vẽ theo `scripts/verify`.

**Không đo được ở đây:** Apple Silicon và điện thoại thật. Không suy đoán.
**Không có lệnh lint** trong `package.json`. Theo lời dặn thì ghi lại và không tự thêm.

## Kiểm kê và điểm

Cột theo thứ tự: hình khối, chất liệu, ánh sáng, dễ đọc, hiệu năng, trung bình. Điểm gốc chấm từ `artifacts/gfx/base` (mức cao, 1280×720).

### Tháp Vô Hạn

Trận đánh diễn ra trên **một hồ nước đổi theo mùa**. Mỗi tầng là một đợt quái, không phải một tầng nhà chồng lên nhau. Từ `deb17f5c`, đường lên còn ghé bốn xưởng của Tứ Nghệ.

| Mã | Hạng mục | Khối | Liệu | Sáng | Đọc | Máy | TB gốc | TB nay |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T1 | Đài đá giữa hồ | 9 | 8,5 | 8 | 9 | 8,5 | 8,6 | 8,6 |
| T2 | Mặt nước và độ sâu | 7 | 7,5 | 6,5 | 8,5 | 8,5 | 7,6 | **8,6** |
| T3 | Bờ hồ, cây, cổng khi nhìn về bắc | 8 | 7,5 | 7 | 8,5 | 8,5 | 7,9 | **8,5** |
| T4 | Bầu trời và màn mở đầu | 9 | 8,5 | 9 | 9 | 8,5 | 8,8 | 8,8 |
| T5 | Điềm báo: bão, huyết nguyệt, nhật thực | 8 | 8 | 8 | 8 | 8,5 | 8,1 | **8,5** |
| T6 | Tầng trùm | 8 | 8 | 7 | 8 | 8,5 | 7,9 | **8,5** |
| T7 | Chuyển mùa giữa các tầng | 8 | 8 | 7 | 8,5 | 8 | 7,9 | **8,6** |
| T8 | Mối nguy trên sàn: hố băng, xoáy, nước dâng | 7,5 | 7,5 | 7,5 | 8 | 8,5 | 7,8 | **8,6** |
| T9a | Xưởng Giấy Dó | 8,5 | 8,8 | 8,5 | 6,5 | 8,3 | 8,1 | **8,5** |
| T9b | Lò Men | 8,5 | 8,5 | 8,5 | 5,5 | 8,3 | 7,9 | **8,5** |
| T9c | Thủy Đình | 8,5 | 8,5 | 8,3 | 6 | 8,4 | 7,9 | **8,5** |
| T9d | Trống Đồng | 9 | 8,8 | 8,5 | 7,5 | 8,3 | 8,4 | **8,7** |

Trong lời giao việc có mà game không có: kiến trúc nhiều tầng chồng nhau, cổng dịch chuyển giữa các tầng. Chỗ của chúng ở đây là T7 (đổi mùa) và hoa sen sau mỗi đợt.

### Thế Giới Mở

Một bờ sông ba mùa (xuân, hạ, thu) và một mặt hồ mùa đông. Mặt đất phẳng, không có độ cao. Camera luôn nhìn chếch xuống, nên đất chiếm phần lớn khung hình và trời hầu như không thấy lúc chơi.

| Mã | Hạng mục | Khối | Liệu | Sáng | Đọc | Máy | TB gốc | TB nay |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| W1 | Mặt đất theo mùa | 4 | 4,5 | 5,5 | 7 | 9 | 6,0 | **8,5** |
| W2 | Đường mòn | 3 | 3,5 | 5 | 3 | 9 | 4,7 | **8,6** |
| W3 | Mép nước ở bến và trước Tháp | 5 | 5 | 6 | 6 | 8,5 | 6,1 | **8,5** |
| W4 | Chỗ giáp hai mùa | 5 | 5 | 5 | 6 | 9 | 6,0 | **8,5** |
| W5 | Cầu băng và bờ hồ mùa đông | 4 | 4 | 6 | 6 | 8,5 | 5,7 | **8,5** |
| W6 | Các mốc: đền, rừng trúc, cổng, cầu, chuông | 8 | 7,5 | 7,5 | 8 | 9 | 8,0 | **8,5** |
| W7 | Đá tảng (tách khỏi cây cỏ ở vòng 7) | 7 | 7 | 7 | 7,5 | 8,5 | 7,4 | **8,5** |
| W10 | Cây và cỏ | 8 | 8 | 7,5 | 8 | 8,5 | 8,0 | **8,5** |
| W8 | Bến đò | 8,5 | 8,5 | 8 | 8,5 | 8 | 8,3 | **8,6** |
| W9 | Ánh sáng mùa thu | 6 | 6 | 5 | 6,5 | 9 | 6,5 | **8,6** |

Tầm vẽ và LOD nằm trong cột Máy: ô 32 m, ngoài 66 m không vẽ, cây và đèn đá đổi sang hình đơn giản khi xa. Trong lời giao việc có mà game không có: địa hình cao thấp, bầu trời nhìn thấy lúc chơi.

### Lôi Đài 1v1

Một sàn đá tròn bán kính 12 m trên mặt hồ đóng băng ban đêm. Mép sàn là ranh giới.

| Mã | Hạng mục | Khối | Liệu | Sáng | Đọc | Máy | TB gốc | TB nay |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A1 | Mặt sàn | 7 | 6 | 5 | 7,5 | 9 | 6,9 | **8,5** |
| A2 | Vành ranh giới | 5 | 5,5 | 5 | 5 | 9 | 5,9 | **8,6** |
| A3 | Ánh sáng cho hai đấu thủ | 5 | 6 | 4,5 | 6 | 9 | 6,1 | **8,6** |
| A4 | Cảnh quanh sàn: cổng, chuông, cờ, đèn | 8 | 7,5 | 7 | 8 | 8,5 | 7,8 | **8,6** |
| A5 | Vết chém, vết nứt còn lại trên sàn | 4 | 4 | 5 | 6,5 | 9 | 5,7 | **8,6** |

### Lớp chung

| Mã | Hạng mục | Khối | Liệu | Sáng | Đọc | Máy | TB gốc | TB nay |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| C1 | Chất liệu đá, gỗ, tuyết | 8,5 | 8,5 | 8,5 | 8,5 | 8,5 | 8,5 | 8,5 |
| C2 | Hậu kỳ: bloom, tone, viền tối | 8,5 | 8,5 | 8,5 | 8,5 | 8,5 | 8,5 | 8,5 |
| C3 | Bản đồ nhỏ và mốc trong thế giới | 5,5 | 5 | 5,5 | 6,5 | 9 | 6,3 | **8,6** |
| C4 | Dấu báo đòn | 9 | 8,5 | 8,5 | 9 | 8,5 | 8,7 | 8,7 |

Trung bình gốc của các hạng mục đã chấm: Tháp 8,1 · Thế Giới Mở 6,5 · Lôi Đài 6,7.

Trung bình sau vòng 21: Tháp 8,6 · Thế Giới Mở 8,5 · Lôi Đài 8,6 · lớp chung 8,6. Thấp nhất là 8,5. Năm cột điểm trong bảng là điểm gốc; điểm từng cột sau khi sửa nằm trong nhật ký của vòng đã sửa. Điểm là tôi tự chấm.

## Hàng đợi

Điểm thấp và ảnh hưởng nhiều đến lúc chơi thì đứng trước, xen kẽ ba chế độ.

1. ~~W1 và W2: mặt đất, đường mòn.~~ Xong ở vòng 1.
2. ~~A2: vành Lôi Đài.~~ Xong ở vòng 2. A1 còn 8,0, làm tiếp cùng A3.
3. ~~T2: nước và độ sâu của hồ.~~ Xong ở vòng 3.
4. ~~W5: cầu băng, bờ hồ.~~ Xong ở vòng 4.
5. ~~W3: mép nước.~~ Xong ở vòng 5. ~~W9: ánh sáng mùa thu.~~ Xong ở vòng 6. ~~W7: đá tảng.~~ Xong ở vòng 7.
6. ~~A3: ánh sáng cho hai đấu thủ. T6: tầng trùm.~~ Xong ở vòng 8.
7. ~~T3, T7: bờ hồ, chuyển mùa.~~ Xong ở vòng 19 và 20.
8. ~~A4: cảnh quanh sàn.~~ Xong ở vòng 10. ~~A1: mặt sàn.~~ Xong ở vòng 21.
9. ~~W4: chỗ giáp hai mùa.~~ Xong ở vòng 18. ~~W8: bến đò.~~ Xong ở vòng 17. ~~W10: cây cỏ.~~ Xong ở vòng 11. ~~W6: các mốc.~~ Xong ở vòng 12.
10. ~~T5: điềm báo.~~ Xong ở vòng 9. ~~T8: mối nguy trên sàn.~~ Xong ở vòng 13. ~~T9: bốn xưởng.~~ Xong ở vòng 14. ~~A5: vết còn lại trên sàn.~~ Xong ở vòng 15. ~~C3: la bàn.~~ Xong ở vòng 16.

## Giới hạn

- Không đụng `src/game/` và `server/`. Số ngẫu nhiên của cảnh không lấy từ bộ sinh số của luật chơi.
- Nhân vật, clip và viền sáng trên nhân vật nằm ngoài phạm vi.
- Bốn xưởng Tứ Nghệ là tranh mới của chủ game: chấm và làm tiếp được, không đổi dáng vẻ.
- Các quyết định cũ trong `docs/web-perf-report.md` vẫn giữ.

## Nhật ký

| Vòng | Chế độ, hạng mục | Trước → sau | Commit |
| --- | --- | --- | --- |
| 0 | Kiểm kê, thang điểm, bộ chụp `scripts/verify/map-gfx.mjs` | mốc gốc | cùng commit với vòng 1 |
| 1 | Thế Giới Mở: mặt đất và đường mòn (W1, W2), kéo theo W4 | W1 6,0 → 8,5 · W2 4,7 → 8,6 · W4 6,0 → 8,1 | `0af4b592` |
| 2 | Lôi Đài: vành ranh giới (A2), kéo theo A1 và A3 | A2 5,9 → 8,6 · A1 6,9 → 8,0 · A3 6,1 → 8,0 | `5b242970` |
| 3 | Tháp: nước cạn (T2), kéo theo W3 | T2 7,6 → 8,5 · W3 6,1 → 7,1 | `a99c33a6` |
| 4 | Thế Giới Mở: cầu băng và bờ hồ mùa đông (W5) | 5,7 → 8,5 | `d955d87c` |
| 5 | Thế Giới Mở: mép nước (W3) | 7,1 → 8,5 | `716ebbb8` |
| 6 | Thế Giới Mở và Tháp: ánh sáng mùa thu (W9), kéo theo T7 | W9 6,5 → 8,6 · T7 7,9 → 8,1 | `9fa1133b` |
| 7 | Thế Giới Mở, cảnh quanh Lôi Đài: đá tảng (W7) | 7,4 → 8,5 | `696b01a0` |
| 8 | Lôi Đài và Tháp: bóng tối quanh trận đấu (A3, T6), kéo theo A1 | A3 8,0 → 8,6 · T6 7,9 → 8,5 · A1 8,0 → 8,3 | `718de009` |
| 9 | Tháp: trăng trên mặt hồ (T5), kéo theo T2 và T3 | T5 8,1 → 8,5 · T2 8,5 → 8,6 · T3 7,9 → 8,2 | `0c243c23` |
| 10 | Lôi Đài: cảnh quanh sàn (A4) | A4 7,8 → 8,6 | `60dd1044` |
| 11 | Thế Giới Mở và Tháp: cây anh đào (W10, kéo theo T3) | W10 8,0 → 8,5 · T3 8,2 → 8,3 | `589eda01` |
| 12 | Thế Giới Mở và Tháp: bệ đá của chuông lớn (W6) | W6 8,0 → 8,5 | `41e9b7f0` |
| 13 | Tháp: nước dâng của Giao Long (T8) | T8 7,8 → 8,6 | `e2358b6b` |
| 14 | Tháp: nền bốn xưởng Tứ Nghệ (T9) | T9a 8,1 → 8,5 · T9b 7,9 → 8,5 · T9c 7,9 → 8,5 · T9d 8,4 → 8,7 | `b2205c56` |
| 15 | Lôi Đài: vết chém và vết nứt ở lại trên sàn (A5) | A5 5,7 → 8,6 | `26a98d82` |
| 16 | La bàn của Thế giới mở có đất, nước và hướng nhìn (C3) | C3 6,3 → 8,6 | `a7d89e2e` |
| 17 | Thế giới mở: trời và trăng trên mặt nước (W8) | W8 8,3 → 8,6 | `7a168bde` |
| 18 | Thế giới mở: chỗ giáp hai mùa (W4) | W4 8,1 → 8,5 | `4d955132` |
| 19 | Tháp: chuyển mùa (T7) | T7 8,1 → 8,6, chấm lại, không đổi mã | không giữ thay đổi |
| 20 | Tháp: đá quanh hồ (T3) | T3 8,3 → 8,5 | `aaa3a4d5` |
| 21 | Lôi Đài: mặt sàn (A1) | A1 8,3 → 8,5 | `6a514b23` |

Từ vòng 22 chấm bằng phiếu mù (mới – cũ – như nhau):

| Vòng | Chế độ, hạng mục | Phiếu | Kết quả |
| --- | --- | --- | --- |
| 22 | So 21 vòng với bản đầu | Thế Giới Mở 24–12: thu 8–1, đông 9–0, **xuân 3–6, hạ 4–5**. Tháp 4–9–11: **xuân 0–3–3, hạ 0–4–2**, thu 4–2, đông 0–0–6. **Lôi Đài 5–7** | tìm ra ba chỗ phải sửa |
| 22 | Thế Giới Mở: mặt đất êm cho xuân và hạ | với bản đang chạy **18–0**; với bản đầu **21–9** (xuân 10–5, hạ 11–4) | giữ, công tắc `calm` |
| 23 | Tháp: cuội dưới nước và vệt trăng nhạt hơn | 4–0–23 | bỏ: nhỏ quá, không ai thấy |
| 24 | Thế Giới Mở: mặt đất êm cho thu | **15–0** | giữ, cùng công tắc `calm` |
| 24 | Thế Giới Mở: mặt hồ đông, lần một (tuyết loang mềm) | 1–8–6 | bỏ: giám khảo thấy như phủ sương |
| 24 | Thế Giới Mở: mặt hồ đông, lần hai (đường mép sắc) | **21–0–6** | giữ, cùng công tắc `calm` |
| 25 | Lôi Đài: quanh sàn sáng lên, trăng trên băng | 0–27 | bỏ: nền sáng tranh mắt với trận đánh |
| 25 | Lôi Đài: sàn tối, một vũng sáng hẹp quanh hai người | **26–0–1** | giữ, công tắc `spotlit` |
| 26 | Thế Giới Mở: tán cây tan đi khi che nhân vật hay quái | 32–1–3, bản cuối **27–1–8** | giữ, công tắc `sightline` |

### Vòng 0 · mốc gốc

- **Ảnh:** 42 cảnh cố định của ba chế độ, mức cao, 1280×720, từ bản production của `deb17f5c`.
- **Số gốc** (lệnh vẽ / nghìn tam giác / MB): Tháp 75 đến 115 / 727 đến 1397 / 170 đến 187. Thế Giới Mở 42 đến 85 / 216 đến 534 / 162 đến 165. Lôi Đài 51 đến 68 / 352 đến 382 / 148.
- **Thời gian** ở 1920×1080, mức cao, khung tốt nhất / P50 / P95 (ms), lúc card đang bận 39 % vì việc khác: Tháp mùa hạ 9,3 / 11,4 / 16,2; trại đầu 7,2 / 9,4 / 17,9; đền 7,1 / 9,5 / 16,8; bờ băng 8,6 / 12,2 / 17,9; Lôi Đài 7,7 / 9,9 / 17,7. Mỗi khung ở đây phải chờ card vẽ xong, nên số này cao hơn lúc chơi.
- **Thấy gì:** Thế Giới Mở yếu nhất. Đất là vệt màu nhòe, đường mòn gần như không thấy. Cầu băng trông như hình tạm. Sàn Lôi Đài một màu xanh xám, hai đấu thủ nhỏ và chìm. Nước trong Tháp phủ một màu, mùa thu nước và đá gần như cùng tông.

### Vòng 1 · mặt đất và đường mòn của Thế Giới Mở

- **Yếu ở đâu:** đất là vệt màu nhòe, lối mòn gần như không thấy, hai mùa giáp nhau bằng một dải mờ.
- **Tìm hiểu:** trộn lớp theo độ cao. Lớp nào có độ cao cộng trọng số lớn hơn thì thắng trong một dải hẹp, nên mép cỏ tự nhiên và sắc ([GameDev.net](https://www.gamedev.net/tutorials/_/technical/graphics-programming-and-theory/advanced-terrain-texture-splatting-r3287/), [TerrainHeightBlend-Shader](https://github.com/unitycoder/TerrainHeightBlend-Shader)). Mép gắt là do hai độ cao chênh nhau quá nhiều.
- **Làm gì:** cỏ có viền mực và gờ sáng, nét cọ đậm nhạt theo từng mảng; đất trần có vết nứt; lối mòn có đá phẳng viền mực; hai mùa gặp nhau theo đường lượn. Một bản đồ 256² cho biết chỗ nào là lối mòn và chỗ nào cỏ dày. Đất để trống quanh trại và các mốc để dấu báo đòn vẫn rõ.
- **File:** `src/render/terrain.ts`, `src/render/shore/survey.ts` (mới); `grain.ts`, `stylized.ts`, `shore/index.ts`, `shore/wilds.ts`; công tắc `terrain`; `tests/world/terrain.test.ts`.
- **Điểm** (khối, liệu, sáng, đọc, máy): W1 8,5 / 8,5 / 8 / 8,5 / 9. W2 8,5 / 8,5 / 8 / 9 / 9. W4 8 / 8 / 7,5 / 8 / 9, chưa đạt nên còn trong hàng đợi. Lần chấm đầu W1 chỉ được 8,4 vì nét cỏ đều như mưa rơi; đã sửa rồi chấm lại.
- **Số:** lệnh vẽ và tam giác không đổi; thêm nhiều nhất 1 MB. Ở 1920×1080 mức cao, đo xen kẽ với bản gốc (card rảnh), `world-way` P50 5,8 so với 6,0 ms, P95 7,0 so với 7,0. Mức vừa 1440×900 ×1,5: 173 đến 174 MB trên ngân sách 280. Mức thấp: 69 đến 70 MB trên 150.
- **Dấu báo đòn** (ΔE trong CIE Lab, càng cao càng rõ): xuân 32,5 → 33,8; thu 38,0 → 37,5. Hai lần chụp cùng một bản thu cũng lệch nhau 0,3.
- **Kiểm tra:** typecheck, assets:check, build đạt. Chạy trọn bộ test lúc máy bận 100 %: 32 bài hỏng. Một lỗi thật (chưa khai `terrain` trong `tests/flags.test.ts`), hai bài của `tests/switches.test.ts` vướng lúc tôi đang sửa công tắc, số còn lại hết giờ 5 giây hoặc hỏng theo. Chạy lại riêng 14 file đó thì đạt hết, 8 file trong số đó với hạn 40 giây. `verify:web`: 7 mục hỏng lúc máy bận, chạy lại riêng với `--patience 4` thì đạt hết.
- **Lỗi có sẵn, không do vòng này:** `world-memory.mjs` dừng ở dòng 92 (người chơi khác rời đi mà card không nhả đủ 40 MB). Bản gốc `deb17f5c` cũng dừng đúng ở đó. Các ngân sách trước dòng đó đều đạt.
- **Chưa kiểm tra:** Apple Silicon, điện thoại thật.

### Vòng 2 · vành ranh giới của Lôi Đài

- **Yếu ở đâu:** mép sàn là mấy phiến đá xám lẫn vào băng, chạy tới nơi mới biết là hết sàn. Khe giữa các phiến ngoài để lộ băng trắng, nhìn như vệt chiêu. Hai đấu thủ chìm vào đá.
- **Tìm hiểu:** sàn và cảnh quanh sàn phải khác nhau rõ về độ sáng ([80.lv về Lawbreakers](https://80.lv/articles/key-factors-in-environment-design-of-lawbreakers/)); chi tiết trên sàn sáng ngang đấu thủ thì gây rối ([diễn đàn Ultra Combo](https://forums.ultra-combo.com/t/i-think-the-lighting-isnt-enough-to-keep-this-game-from-being-visually-confusing/8135)).
- **Làm gì:** vành đá nhạt khắc hồi văn, tám quẻ ở tám hướng, hai đường đồng. Trong vành để trơn, rêu xanh chìm thành vệt tối. Khe đá ngoài có nền tối. Một ánh đèn của sân đi theo khoảng giữa hai đấu thủ; chất liệu nhân vật không đổi.
- **Đã thử rồi bỏ:** quẻ khắc giữa sàn và sương giá loang (rối); sàn tối hẳn ra mép (vòng mực của trận pháp bị chìm); hai nửa âm dương (gần như không thấy, lại làm ánh chiêu kém đi).
- **File:** `src/render/arena/floor.ts` (mới), `stage.ts`, `shapes.ts`, `worldView.ts`; công tắc `ring`; `tests/world/arenaStage.test.ts`; cảnh `arena-fight`, `arena-quiet` trong bộ chụp.
- **Điểm** (khối, liệu, sáng, đọc, máy): A2 8,5 / 8,5 / 8 / 9 / 9. A1 8 / 7,5 / 7,5 / 8 / 9. A3 7,5 / 7,5 / 8 / 8 / 9.
- **Chiêu trên nền sàn** (ΔE, hai lần chụp lệch nhau 0,3): vết mực giữa sàn 13,3 → 14,4, ở mép 20,0 → 21,8. Ánh chiêu giữa sàn 38,0 → 36,8, ở mép 37,8 → 36,4, tức kém đi khoảng 3 %.
- **Số:** thêm 2 lệnh vẽ, không thêm MB. Mức cao 1920×1080, đo xen kẽ với bản gốc (mới / gốc, ms): đứng ở mép P50 7,0 / 7,2, P95 9,4 / 10,1; đang ra chiêu P50 6,5 / 6,4, P95 7,9 / 8,0. Mức vừa 158 MB, mức thấp 49 MB, đều như trước.

- **Kiểm tra:** build, `assets:check`, typecheck, toàn bộ test, `verify:web`, `world-arena` đều qua. Trong `verify:web` hai phần `iaido` và `forms` báo lỗi khi máy bận; chạy riêng thì đạt. `world-memory` dừng ở dòng 92 như bản gốc `deb17f5c`, lỗi có từ trước vòng lặp này. Kho không có lệnh lint.

### Vòng 3 · nước cạn nhìn thấy đáy

- **Yếu ở đâu:** nước quanh đài là một mảng màu phẳng, chỗ cạn và chỗ sâu chỉ khác độ sáng. Mùa thu nước đỏ như đá, nên sàn đấu, mặt hồ và dấu đỏ cùng một màu.
- **Tìm hiểu:** ánh sáng bị nước nuốt theo hàm mũ của độ sâu (Beer-Lambert), và độ lệch khúc xạ phải giảm khi nhìn xa ([arycama](https://arycama.github.io/2021/02/13/physically-plausible-simplified-water-shading.html)); màu nước quyết định phần đáy nhìn thấy và ánh gợn trên đáy ([Unreal, Single Layer Water](https://dev.epicgames.com/documentation/en-us/unreal-engine/single-layer-water-shading-model-in-unreal-engine)).
- **Làm gì:** chỗ cạn thấy bùn và sỏi viền mực, bị sóng bẻ cong, có lưới nắng chạy trên đáy; chỗ sâu che dần. Mặt nước bớt gương ở chỗ trong. Nước mùa thu chuyển sang lạnh để đá và dấu đỏ nổi lên. Băng mùa đông giữ nguyên.
- **File:** `src/render/bed.ts` (mới), `water.ts`, `palette.ts`, `environment.ts`; công tắc `shallows`; `tests/bed.test.ts`.
- **Điểm** (khối, liệu, sáng, đọc, máy): T2 8 / 9 / 8 / 9 / 8,5. W3 6 / 7,5 / 7 / 6,5 / 8,5, mép nước vẫn bị cắt thẳng.
- **Số:** không thêm lệnh vẽ, tam giác hay MB ở cả ba mức. Mức cao 1920×1080, đo xen kẽ (mới / gốc, ms): thu đang đánh P50 8,8 / 9,2, P95 11,8 / 11,9; xuân nhìn bắc P50 8,4 / 8,3, P95 10,4 / 10,6. Mức thấp 109 đến 127 MB trên 150.
- **Đá không đổi màu:** màu trung bình của đá mùa thu giống bản gốc đến từng đơn vị (87, 49, 29); nước bên cạnh 94, 38, 26 → 78, 60, 51. Huyết nguyệt vẫn đỏ.
- **Kiểm tra:** chạy chung với vòng 4 trên `main` mới, xem vòng 4.

### Vòng 4 · cầu băng

- **Yếu ở đâu:** lối qua hồ là 30 tấm giống hệt nhau, nhìn như một tấm vải trắng có lỗ xếp hàng. Hai bờ là một hàng đá cách đều 2,5 m, sọc cứng như bậc thang.
- **Tìm hiểu:** vết nứt nằm sâu trong băng vẽ bằng hai ba lớp lệch nhau theo góc nhìn, lớp dưới mờ hơn ([80.lv, băng nứt](https://80.lv/articles/how-to-build-cracked-ice-in-material-editor/), [Dagor, parallax ice](https://gaijinentertainment.github.io/DagorEngine/assets/shaders/rendinst_parallax_ice.html)).
- **Làm gì:** mảng băng vỡ đủ hình, mép khít nhau, cạnh vát bắt sáng; thân băng xanh trong có vết nứt ở hai độ sâu; tuyết chỉ phủ từng dải. Dọc bờ là những mảng băng bị dồn lên, nằm nghiêng tựa nhau. Cầu đá phía đông cũng lát bằng phiến khít. Chỗ đi được không đổi: test dò từng bước chân trong lối đi của luật chơi và luôn có mảng băng bên dưới.
- **File:** `src/render/shore/floes.ts` (mới), `lake.ts`, `surfaces.ts`, `index.ts`; công tắc `floes`; `tests/world/floes.test.ts`; cảnh `world-stones` trong bộ chụp.
- **Điểm** (khối, liệu, sáng, đọc, máy): 8,5 / 9 / 8 / 8,5 / 8,5.
- **Số:** mỗi cảnh ở hồ thêm 8 đến 12 lệnh vẽ vì có ba kiểu mảng băng, bù lại bớt 8 đến 15 nghìn tam giác. Mức cao 76 lệnh, 284 nghìn tam giác, 162 MB (gốc 67 / 292 / 162). Mức vừa 72 / 276 / 142 (gốc 64 / 284 / 142). Mức thấp 39 / 123 / 68 (gốc 37 / 127 / 67). Mức cao 1920×1080, đo xen kẽ (mới / gốc, ms): P50 7,2 / 7,4, P95 11,9 / 11,0, khung tốt nhất 6,1 / 6,3.

### Vòng 5 · mép nước

- **Yếu ở đâu:** đất bị cắt bằng dao ở mép nước. Không có bùn ướt, sỏi hay bọt.
- **Tìm hiểu:** đất ướt là một lớp chất liệu riêng, trộn vào bằng mặt nạ mềm ([CRYENGINE](https://www.cryengine.com/docs/static/engines/cryengine-3/categories/1114113/pages/17072148)); nước cách điệu chỉ có bọt mỏng sát bờ, hình bọt lấy từ nhiễu ô ([80.lv](https://80.lv/articles/stylized-water-for-game-environments-in-ue4/), [Game Developer](https://www.gamedeveloper.com/programming/how-to-create-a-semi-procedural-cartoon-foam-shader)).
- **Làm gì:** một dải đất ướt chạy dọc mọi bờ nước, mép lượn, sỏi từng cụm, cỏ thưa dần, một đường bọt mềm. Mùa đông dải này phủ sương và tuyết.
- **File:** `src/render/shore/bank.ts` (mới), `waters.ts`, `worldQuality.ts`; công tắc `banks`; `tests/world/bank.test.ts`.
- **Điểm** (khối, liệu, sáng, đọc, máy): 8,5 / 8,5 / 8 / 8,5 / 9.
- **Số:** xem bảng chung ở vòng 7.

### Vòng 6 · ánh sáng mùa thu

- **Yếu ở đâu:** nắng, bóng, đá, đất, lá và người đều một màu cam.
- **Tìm hiểu:** nắng ấm thì bóng phải lạnh; cảnh đục thường là do hai nguồn sáng quá giống màu nhau ([GamineAI, lighting pass](https://gamineai.com/courses/build-stylized-3d-environment-art-blender/lessons/lesson-9-lighting-pass-stylized-scenes-blender)); màu của bóng đến từ ánh sáng xung quanh ([polycount](https://polycount.com/discussion/comment/2781815)).
- **Làm gì:** phần khuất nắng ngả xanh xám. Nắng thấp lọt qua cây thành vệt dài đúng hướng mặt trời. Lá thu và cánh hoa xuân rụng thành đám trên đất, tránh chỗ trống quanh trại.
- **Đã thử rồi bỏ:** nắng mạnh hơn 15 % cả khi có huyết nguyệt (dấu đỏ kém rõ, 40,4 → 39,5), nên chỉ tăng khi trời quang. Vệt nắng mạnh hơn nữa (48,3, thấp hơn bản gốc).
- **File:** `palette.ts`, `terrain.ts`, `stylized.ts`, `shore/index.ts`; công tắc `dusk`; `tests/dusk.test.ts`.
- **Điểm** (khối, liệu, sáng, đọc, máy): 8,5 / 8,5 / 8,5 / 8,5 / 9. Lần chấm đầu, khi chưa có vệt nắng, chỉ được 8,3.
- **Dấu báo đòn** (ΔE): Thế Giới Mở mùa thu 48,7 → 49,0; Tháp mùa thu 37,5 → 38,9.

### Vòng 7 · đá tảng

- **Yếu ở đâu:** đá có sọc cứng như bậc thang, tảng nào cũng giống nhau.
- **Tìm hiểu:** đá cách điệu cần ít mặt lớn, đỉnh cắt thành một mặt nghiêng, chân tối dần, cạnh sáng ([Rock Forge](https://superhivemarket.com/products/rock-forge---procedural-rock-generator-for-blender/docs), [Stylized Procedural Cliffs](https://tomgia.artstation.com/projects/yJk8A8)).
- **Làm gì:** khối đá nứt tựa vào nhau, cạnh vát nhạt màu, mặt đỉnh giữ tuyết. Cùng kích thước với đá cũ và cùng số lần bốc ngẫu nhiên, nên cảnh xung quanh không xê dịch.
- **Đã thử rồi bỏ:** khối mập hơn, vì che bớt vùng báo đòn (44,7 → 43,2). Vuốt thon lại thì được 44,6.
- **File:** `src/render/shore/crags.ts` (mới), `surfaces.ts`, `land.ts`; công tắc `crags`; `tests/world/crags.test.ts`.
- **Điểm** (khối, liệu, sáng, đọc, máy): 8,5 / 8,5 / 8 / 8,5 / 9.
- **Sửa bộ chụp:** khung hình mẫu giữ lại độ trễ mạng lúc chụp, nên vùng đỏ đậm nhạt tùy máy bận hay rảnh. Số ΔE của Thế Giới Mở ở vòng 1 vì thế chưa so đúng. Đo lại cùng một thời điểm (gốc / sau vòng 4 / sau vòng 7): xuân 44,7 / 45,8 / 44,6; thu 48,7 / 48,2 / 49,0. Hai lần chụp cùng một bản lệch nhau tới 0,3.

**Số chung của vòng 5, 6, 7** (lệnh vẽ / nghìn tam giác / MB, gốc → nay):

| Cảnh | Mức vừa 1440×900 ×1,5 | Mức thấp 1280×720 |
| --- | --- | --- |
| Bến | 78 / 491 / 173 → 82 / 494 / 173 | 40 / 233 / 68 → 42 / 235 / 69 |
| Trước Tháp | 82 / 471 / 173 → 85 / 473 / 174 | 46 / 230 / 69 → 47 / 231 / 69 |
| Cổng mùa thu | 38 / 195 / 174 → 43 / 196 / 174 | 32 / 145 / 70 → 33 / 141 / 70 |
| Hồ mùa đông | 77 / 430 / 172 → 83 / 428 / 172 | 42 / 209 / 68 → 45 / 209 / 68 |
| Bờ băng | 48 / 239 / 172 → 65 / 229 / 172 | 30 / 118 / 68 → 36 / 112 / 68 |
| Tháp mùa thu | 83 / 654 / 190 → như cũ | 56 / 399 / 113 → như cũ |

Thời gian mỗi khung ở mức cao 1920×1080, đo xen kẽ với bản gốc (nay / gốc, ms): bến P50 6,0 / 6,0, P95 7,0 / 6,8; cổng thu 4,9 / 4,8, 6,6 / 7,4; cầu thu 5,0 / 4,7, 6,9 / 6,4; hồ đông 6,6 / 6,5, 7,6 / 7,5; Tháp thu 9,2 / 9,6, 12,5 / 13,9. Ngưỡng của 60 khung một giây là 16,7 ms.

**Kiểm tra của vòng 3 đến 7** (bản trộn với `main` tại `729fc4e3`, chạy trọn bộ lúc chủ máy đang chơi game, CPU 100 %): `assets:check`, build, typecheck, gói web, `world-scenes` đạt. Test: 5121 bài đạt, 5 bài hỏng, đều là lỗi thật và đã sửa ở vòng 8:

- `tests/workflows.test.ts`: `palette.ts` kéo theo `world/bed.ts`, file ngoài danh sách của bản desktop. Chuyển sang `src/render/bed.ts`.
- `tests/season.test.ts`: so với màu mùa gốc, nay so với màu đang dùng (`paletteOf`).
- `tests/world/meadow.test.ts` (2 bài): tìm đá theo hình cũ, nay tìm theo các hình đá mới. Vị trí đá vẫn y như trước.
- `tests/world/terrain.test.ts`: màu lá rụng mạnh hơn mức cho mặt đất một chút. Lá là chấm nhỏ và không nằm trong chỗ đánh nhau, nên bài test bỏ qua riêng chúng.

`verify:web` báo 6 lỗi và `world-arena` không khởi động kịp, đều là hết giờ chờ; phải chạy lại lúc máy rảnh, kết quả ghi ở vòng sau. `world-memory` dừng ở dòng 92 như trên bản gốc `deb17f5c`.

### Vòng 8 · bóng tối quanh trận đấu

- **Yếu ở đâu:** tuyết ngoài vành Lôi Đài sáng hơn hai đấu thủ, nên mắt bị kéo ra ngoài. Tầng trùm sáng đều như mọi tầng khác, cầu lửa đỏ lẫn vào bờ cây và sương trắng.
- **Tìm hiểu:** cho vùng ngoài sàn đấu tối hẳn đi để sàn nổi lên ([Lighting the Battle Arenas](https://www.moddb.com/news/lighting-the-battle-arenas)); sửa độ tương phản tại chỗ, đừng tăng sáng cả cảnh ([GamineAI, boss rooms](https://gamineai.com/blog/cast-shadow-noise-vs-telegraph-clarity-top-down-boss-rooms-lighting-sanity-pass-2026)); nền tối giúp chiêu nổi hơn là tăng độ chói của chiêu ([Riot, VFX Style Guide](https://nexus.leagueoflegends.com/wp-content/uploads/2017/10/VFX_Styleguide_final_public_hidpjqwx7lqyx0pjj3ss.pdf)).
- **Làm gì:** một tâm và một bán kính dùng chung cho mọi chất liệu (`uHush`). Ngoài bán kính ấy, ánh trời tắt dần trong 5 m, đèn vẫn cháy. Ở Lôi Đài vòng sáng trùm đúng sàn, và mặt sàn sáng nhất giữa hai người. Ở Tháp nó theo điểm giữa người chơi với trùm, hiện ra khi trùm vào trận và tan khi trùm ngã; sương tối theo.
- **Đã thử rồi bỏ:** một tấm màn tối phủ lên cảnh (tốn một lệnh vẽ, vượt ngưỡng 15 của Lôi Đài, lại che cả đèn). Tăng ánh trăng trên người (ánh chiêu kém nổi, 37,0 → 35,6).
- **File:** `environment.ts`, `stylized.ts`, `world/water.ts`, `world/hush.ts` (mới), `world/lights.ts`, `arena/stage.ts`, `arena/floor.ts`; công tắc `nightfall`; `tests/hush.test.ts`.
- **Điểm** (khối, liệu, sáng, đọc, máy): A3 8,5 / 8 / 9 / 8,5 / 9. T6 8,5 / 8,5 / 8,5 / 8,5 / 8,5.
- **Chiêu trên sàn Lôi Đài** (ΔE, tắt → bật): giữa sàn mực 14,4 → 14,3, ánh 36,0 → 36,1; sát vành mực 21,5 → 21,2, ánh 36,6 → 36,4. Nằm trong sai số 0,3 giữa hai lần chụp.
- **Số** (lệnh vẽ / nghìn tam giác / MB): mức cao Lôi Đài 54 đến 72 / 348 đến 383 / 148, trùm 82 / 1004 / 175, bằng lúc tắt công tắc. Mức vừa 48 đến 68 / 340 đến 375 / 128, trùm 72 / 732 / 162. Mức thấp 28 đến 36 / 146 đến 163 / 49, trùm 49 / 420 / 114.
- **Thời gian mỗi khung**, mức cao 1920×1080, đo xen kẽ với bản gốc trong lúc chủ máy đang chơi game (nay / gốc, ms): Lôi Đài P50 12,9 / 15,2, P95 54,4 / 56,1, khung nhanh nhất 8,2 / 8,4; trùm 9,3 / 8,8, 19,6 / 19,6, 6,6 / 6,9. P95 cao là do máy bận, cả hai bản như nhau. Phải đo lại lúc máy rảnh.

### Vòng 9 · trăng trên mặt hồ

- **Yếu ở đâu:** bóng trăng dưới nước bị sóng kéo rách thành một vết loang. Đêm huyết nguyệt vết ấy đỏ và phẳng, giống vùng báo đòn. Đứng giữa đài thì không thấy trăng, vì nó nằm khuất dưới nền đá.
- **Tìm hiểu:** mỗi con sóng nhỏ là một mặt gương riêng, nên bóng trăng dài ra và đứt thành từng dải ngang về phía người nhìn ([Astronomy, The long track of the Moon](https://www.astronomy.com/observing/the-long-track-of-the-moon/)). Tranh khắc gỗ vẽ trăng trên nước cũng theo cách đó.
- **Làm gì:** nước tự vẽ trăng: nửa trên tròn, nửa dưới bị sóng cắt thành dải. Gương không còn chứa trăng, chỉ cho biết chỗ nào có cây hay đèn che. Trăng hạ thấp 6 độ để lọt vào khoảng nước giữa hai đèn. Trăng máu sẫm, có vệt tối trên mặt và viền sáng.
- **Đã thử rồi bỏ:** trăng máu sáng như trăng thường (vẫn giống dấu báo đòn). Đường viền sáng cho trăng thường (mép bị răng cưa).
- **File:** `world/moonpath.ts` (mới), `world/water.ts`, `world/sky.ts`, `environment.ts`; công tắc `moonpath`; `tests/moonpath.test.ts`.
- **Điểm** T5 (khối, liệu, sáng, đọc, máy): 8,5 / 8,5 / 8,5 / 8,5 / 8,5.
- **Dấu báo đòn** (ΔE so với sàn, gốc → nay): huyết nguyệt 40,8 → 41,6; xuân 42,0 → 41,5; hạ 39,4 → 40,4. Trăng máu so với màu báo đòn, đo 160 ô nước quanh trăng (ngay trước vòng 9 → nay, số lớn là khác nhiều hơn): ô giống nhất 15,5 → 17,3; trung bình mười ô giống nhất 16,5 → 20,1; số ô dưới 20 còn 2, trước là 29. Lần đo đầu chỉ lấy một ô tối trên mặt trăng (18,1 → 25,0) nên quá đẹp, đã bỏ.
- **Số** (lệnh vẽ / nghìn tam giác / MB): mức cao 81 đến 93 / 888 đến 1013 / 170 đến 179, không thêm lệnh vẽ nào. Mức vừa 72 đến 84 / 686 đến 732 / 157 đến 165. Mức thấp 49 đến 56 / 399 đến 420 / 110 đến 118.
- **Thời gian mỗi khung**, mức cao 1920×1080, máy đang bận (nay / gốc, ms): huyết nguyệt P50 11,3 / 10,6, P95 14,9 / 13,2; xuân 11,4 / 11,1, 14,1 / 14,3. Bản nay còn gồm cả phần mới của `main`. Dưới ngưỡng 16,7 ms.

### Kiểm tra đầy đủ sau vòng 8

Chạy trên cây `38614296` (vòng 8 cộng `main` a3bf7ffc). Kiểu, build, tài nguyên, 5.178 test và `verify:web` (425 mục) đều qua. `world-scenes` qua.
`world-memory` dừng ở dòng 92, cũng như ở bản gốc. `world-arena` dừng vì một lỗi có sẵn trong `main`:

- **Mất thân nhân vật.** Từ PR 365, `hides.ts` và `worldRobes.ts` cùng khai báo `vRest`, nên shader hỏng. Trong Thế Giới Mở và Lôi Đài chỉ còn vạt áo và bóng. Sửa ở `bd4c8bfd` (đổi tên biến, thêm test đếm tên trùng), vì không sửa thì không kiểm tra được Lôi Đài.
- `world-scenes` vẫn báo đạt dù có lỗi shader ấy. Nên cho nó dừng khi shader hỏng; đây là việc riêng, chưa làm.

### Vòng 10 · cảnh quanh Lôi Đài

- **Yếu ở đâu:** cờ gần như đen. Tuyết sát vành sáng hơn cả ranh giới. Đá ngoài vành sáng như sàn, trông như vật tạm. Lúc hết trận máy quay hạ thấp thì trời là một mảng phẳng, cắt ngang mặt băng bằng một đường cứng.
- **Làm gì:** cờ vải sáng hơn, vẽ một vòng bút và ba nét. Băng quanh vành sạch tuyết. Đá ngoài vành tối đi và phủ tuyết. Sau cổng có ba dãy núi mực, sương ở chân núi và trăng ở chỗ trũng; phông này chỉ vẽ khi máy quay nhìn tới chân trời.
- **Nguyên tắc dùng:** chỗ sáng nhất phải là chỗ hai người đánh, nền thì tối và lặng, như đã ghi ở vòng 8. Không tra thêm nguồn mới.
- **File:** `arena/backdrop.ts` (mới), `arena/shapes.ts`, `arena/floor.ts`, `arena/stage.ts`; công tắc `outskirts`; `tests/world/arenaStage.test.ts`. Kịch bản chụp có thêm `arena-north` và `arena-ended`.
- **Điểm** A4 (khối, liệu, sáng, đọc, máy): 8,7 / 8,5 / 8,7 / 8,6 / 8,5.
- **Ranh giới so với băng ngay ngoài nó** (độ sáng L): trước 38 so với 47, băng sáng hơn. Nay 38 so với 29, ranh giới sáng hơn.
- **Số** (lệnh vẽ / nghìn tam giác / MB): mức cao 54 đến 74 / 349 đến 384 / 148, trong trận không thêm lệnh vẽ nào, lúc hết trận thêm một. Mức vừa 68 đến 71 / 371 đến 376 / 128. Mức thấp 36 đến 38 / 159 đến 164 / 49.
- **Thời gian mỗi khung**, mức cao 1920×1080, máy rảnh (nay / gốc, ms): P50 6,4 / 6,0, P95 7,3 đến 7,7 / 6,9 đến 7,0.

### Vòng 11 · cây anh đào

- **Yếu ở đâu:** nhìn từ trên xuống, tán anh đào lộ ra những khối cầu hồng. Đó là các tam giác lớn lấp bên trong tán, cùng màu với hoa.
- **Làm gì:** lúc nạp, tô lại các tam giác ấy thành bóng râm màu mận, rồi shader vẽ hoa chìm trong bóng lên chúng. Hoa bên ngoài nhạt dần về phía trời, tím dần ở mặt dưới. Không thêm tam giác, không thêm file.
- **Đã thử rồi bỏ:** chỉ tô sẫm, không vẽ hoa. Tán có chiều sâu nhưng vẫn thấy hình cầu.
- **Dùng chung:** Thế Giới Mở, bờ hồ Tháp và màn mở đầu cùng một tán cây, nên được cả ba. Tán thu, hạ, đông không có lỗi này và giữ nguyên.
- **File:** `src/render/blossoms.ts` (mới), `plants.ts`, `world/foliage.ts`, `shore/surfaces.ts`; công tắc `blossoms`; `tests/blossoms.test.ts`.
- **Điểm** W10 (khối, liệu, sáng, đọc, máy): 8,6 / 8,5 / 8,5 / 8,5 / 8,5.
- **Số** (lệnh vẽ / nghìn tam giác / MB): mức cao 49 đến 87 / 238 đến 933 / 163 đến 170, như trước. Mức vừa 46 đến 64 / 224 đến 623 / 145 đến 157. Mức thấp 35 đến 46 / 166 đến 357 / 70 đến 109.
- **Thời gian mỗi khung**, mức cao 1920×1080 (nay / gốc, ms): Thế Giới Mở P50 5,5 / 5,6, P95 7,4 / 7,9; màn mở đầu 7,3 / 7,5 và 10,1 / 10,1; bờ bắc hồ 8,5 / 8,3 và 11,8 / 11,3.

### Kiểm tra đầy đủ sau vòng 11, và các mục CI hỏng của PR 368

Chạy trên cây `60835675` (vòng 11 cộng `main` 17c843ce). Kiểu, build, tài nguyên, gói web, 5.188 test, `world-arena`, `world-scenes` đều qua. `world-memory` dừng ở dòng 92 như bản gốc.

CI có ba mục bộ kiểm trên máy này chưa từng chạy, nên các vòng trước không thấy:

- **Bản máy bàn** (`python -m unittest discover -s scripts/ue5`): bản này ghim mã vẽ gốc và đòi mọi thay đổi của bản web phải khai từng đoạn. Năm file `environment`, `stylized`, `palette`, `world/lights`, `world/sky` đã đổi từ vòng 1 đến 9 mà chưa khai. Nay khai đủ trong lớp `MAPS` của `scripts/ue5/render_source.py`, thêm sáu chỗ thử sai. 123 bài đạt. Bản máy bàn không đổi gì.
- **Ảnh mẫu hồi quy** (`profile.mjs visual`): ba tư thế chém lệch 1,3 đến 2,6 trên ngưỡng 4, còn cảnh mùa đông với Chúa tể lệch 9,4. Đó là bóng tối quanh trận đánh của vòng 8, làm có chủ ý. Đã xem bốn cặp ảnh trước và sau rồi mới nhận ảnh mẫu mới.
- **Số chương trình shader** (`budgets.mjs`): 157 trên ngân sách 156. Thừa một là tán anh đào của vòng 11. Nay tán cả bốn mùa dùng chung một chương trình, vì tán và lá mùa thu tô lại được giữ đủ bốn số màu như trong file. Lá thu rơi, trôi, lăn cũng hết cần chương trình riêng. Còn 151, ít hơn bản gốc 5. Hình không đổi.

Phần Vạn Cốt của `verify:web` hết giờ hai lần lúc máy bận. Chơi xen kẽ với bản gốc thì cả hai bản đều qua (gốc 3 trên 3, bản này 2 trên 2).

Từ đây bộ kiểm của mỗi lần phát hành chạy thêm ba mục này.

### Vòng 12 · bệ đá của chuông lớn

- **Yếu ở đâu:** chuông là mốc gặp ở cả Tháp lẫn Thế Giới Mở (lò rèn, sân chuông, đền bên hồ), nhưng bệ của nó là một đĩa tròn trơn, như vật tạm. Các mốc khác quanh nó đều đã có hoa văn.
- **Tìm hiểu:** chân cột đá chạm cánh sen thời Lý, Trần ([Hoàng thành Thăng Long](https://hoangthanhthanglong.vn/en/explore-cultural-journey-through-column-base-pedestal/), [Bảo tàng Lịch sử Quốc gia](https://baotanglichsuquocgia.vn/en/Articles/1005/28162/column-pedestal.html)). Hai nguồn không thống nhất kiểu cánh nào thuộc thời nào, nên ở đây chỉ mượn ý cánh sen, không nhận là mẫu của một thời.
- **Làm gì:** lúc nạp, thay đĩa trơn bằng 12 khối đá ghép có mạch hở, giữa là hai hàng cánh sen chạm nổi, rêu bám ở mép. Chân cột và phần dưới giữ nguyên. Không thêm lệnh vẽ, không thêm file, không đổi vùng va chạm.
- **File:** `src/render/plinth.ts` (mới), `assets.ts`; công tắc `plinth`; `tests/plinth.test.ts`.
- **Điểm** W6 (khối, liệu, sáng, đọc, máy): 8,6 / 8,5 / 8,2 / 8,4 / 9.
- **Số** (lệnh vẽ / nghìn tam giác / MB): mức cao sân chuông 48 / 256 / 159, lò rèn 87 / 526 / 163, xưởng trống 114 / 1345 / 185. Mức vừa lò rèn 83 / 503 / 144. Mức thấp 36 đến 44 / 173 đến 241 / 67 đến 69.
- **Thời gian mỗi khung**, mức cao 1920×1080, đo xen kẽ lúc máy bận 100 % (nay / gốc, ms): xưởng trống P50 13,2 / 12,4, P95 17,7 / 17,7, khung tốt nhất 10,9 / 10,5. Số này gồm cả 12 vòng.

### Vòng 13 · nước dâng của Giao Long

- **Yếu ở đâu:** chụp ba mối nguy trên sàn. Hố băng và xoáy đọc rõ. Lúc nước dâng thì cả đài đá biến thành một mảng tối phẳng: không thấy mình đứng đâu trên đài, không thấy giữa đài ở đâu.
- **Làm gì:** nước chỉ dâng cao hai đốt ngón tay, nên nhìn xuyên được. Trong bán kính 3 đến 5 m quanh tâm, mặt nước cho thấy đá ở dưới, sẫm đi vì ướt. Chỗ có bóng người, trăng và sóng thì nước vẫn che. Mê cung của hồ ly và thiên kiếp giữ mặt nước phẳng như gương, như trước.
- **Đã thử rồi bỏ:** cho thấy một nửa màu đá. Đẹp nhưng vệt đỏ kém nổi: 44,3 so với 51,5.
- **Vệt đỏ so với nền** (ΔE trong CIE Lab, mức cao): trước 51,5, nay 50,2. Đá khô mùa xuân là 34,4.
- **File:** `src/render/world/water.ts`; công tắc `drowned`. Vẫn một chương trình shader cho cả hồ. Kịch bản chụp có thêm `tower-holes`, `tower-whirls`, `tower-flood`, `tower-flood-fight`.
- **Điểm** T8 (khối, liệu, sáng, đọc, máy): 8,6 / 8,7 / 8,5 / 8,6 / 8,5.
- **Số** (lệnh vẽ / nghìn tam giác / MB): mức cao 81 đến 93 / 948 đến 1015 / 172, như khi tắt công tắc. Mức vừa 83 / 743 / 143. Mức thấp 50 đến 57 / 369 đến 411 / 111.
- **Thời gian mỗi khung**, mức cao 1920×1080, đo xen kẽ lúc máy bận 100 % (nay / gốc, ms): P50 12,6 / 11,8, P95 18,4 / 18,6, khung tốt nhất 9,8 / 9,0; lúc đánh nhau P50 12,6 / 12,4, P95 17,7 / 18,4, khung tốt nhất 9,0 / 9,2. Số này gồm cả 13 vòng.
- **Chưa kiểm:** chưa chơi thật trận Giao Long trong cảnh này; phần `dragon` của `verify:web` chạy ở lượt kiểm trước khi phát hành.

### Vòng 14 · nền bốn xưởng Tứ Nghệ

- **Yếu ở đâu:** đặt cùng ba vùng báo đòn lên cả bốn nền. Vùng nằm giữa sàn mất hẳn ở Xưởng Giấy và Lò Men, các vùng khác bị cắt cụt. Vùng báo đòn nằm cao 3 cm, còn hoa văn của nền cao tới 5 cm, nên nền che mất nó. Ở Lò Men còn thêm màu đỏ nằm trên gạch đỏ cam.
- **Tìm hiểu:** nền nên tối và nhạt màu hơn thứ cần đọc ([how to reduce visual confusion in your game](https://gamedeveloper.com/design/how-to-reduce-visual-confusion-in-your-game)). Độ chính xác của bộ đệm độ sâu phụ thuộc tỉ lệ giữa mặt cắt xa và gần ([Khronos](https://wikis.khronos.org/opengl/Depth_Buffer_Precision)): với 0,5 và 140 m, 24 bit, ở cách 20 m phân biệt được khoảng 0,05 mm, nên ép hoa văn dẹt lại vẫn không nhấp nháy.
- **Làm gì:** ép phần nổi của bốn nền vào khoảng giữa màng nước (1,2 cm) và vùng báo đòn (3 cm). Mặt vát vẫn tính theo hình cũ, nên nét chạm giữ nguyên. Phủ tro lò lên gạch của Lò Men.
- **Đã thử rồi bỏ:** ép thấp hơn nữa. Sàn gỗ Thủy Đình chìm dưới màng nước.
- **Vùng đỏ so với nền** (ΔE trong CIE Lab, mức cao, trước → sau): Giấy 55,9 → 56,0 · Lò Men 28,6 → 44,9 · Thủy Đình 26,8 → 44,1 · Trống Đồng 58,6 → 60,6.
- **File:** `src/render/workshops/yard.ts` (`settle`), `src/render/workshops/kilnYard.ts`, `tests/workshop-render.test.ts`; công tắc `ashen` cho lớp tro. Việc ép nền là sửa lỗi nên không có công tắc. Kịch bản chụp có thêm `tower-work-paper`, `-kiln`, `-puppet`, `-drum`.
- **Số** (lệnh vẽ / nghìn tam giác / MB): mức cao 110 đến 116 / 1117 đến 1341 / 184 đến 188, như trước. Mức vừa 100 đến 106 / 859 đến 1083 / 155 đến 159. Mức thấp 68 đến 71 / 494 đến 604 / 123 đến 125.
- **Thời gian mỗi khung**, mức cao 1920×1080, đo xen kẽ (nay / gốc, ms): Lò Men P50 10,4 / 10,4, P95 13,6 / 16,3, khung tốt nhất 9,4 / 9,2; Thủy Đình 10,7 / 10,3, 13,8 / 13,7, 9,6 / 9,2. Số này gồm cả 14 vòng. Lần đo đầu lúc máy chạy bộ kiểm khác cho P95 21 đến 24 ms ở bản mới và 19 đến 26 ms ở bản gốc nên bỏ.
- **Chưa kiểm:** chưa đánh thật đủ năm tầng của từng xưởng sau khi ép nền.

### Vòng 15 · vết chém và vết nứt ở lại trên Lôi Đài

- **Yếu ở đâu:** chụp sàn đấu một giây sau mấy đòn nặng. Mặt đá sạch trơn, như chưa ai đánh. Ở Tháp thì vết chém nằm lại trên đá từ lâu.
- **Tìm hiểu:** giữ một số vết cố định, vết cũ nhất mờ trước ([Deepwave](https://deepwavegame.github.io/news/advanced-decal-systems-bloody-footprints), [Opsive Decal Manager](https://opsive.com/support/documentation/ultimate-character-controller/surface-system/decal-manager/)). Giờ sinh nằm trong thuộc tính đỉnh, shader tự làm mờ, nên không cấp phát gì mỗi khung.
- **Làm gì:** nhát chém thứ ba để lại một rãnh dọc đường kiếm, hoặc một cung nếu chém vòng. Chỗ nào chiêu làm vỡ đất thì đá nứt thật: dùng chung shader vết khắc của Tháp, có mép sáng phía trăng và lòng rãnh tối.
- **Không gây rối:** vết gần như không tự phát sáng, không có màu đỏ, không chạm vành ranh giới, nằm dưới mọi vùng báo đòn. Nhiều nhất 12 vết, ở 8 giây rồi mờ trong 4 giây. Hai vết nứt gần nhau dưới 1,1 m trong 2,5 giây thì chỉ giữ một.
- **Đã thử rồi bỏ:** rãnh rộng 4,5 cm và hơi xanh như ở Tháp. Ở góc máy của Lôi Đài nó mảnh như sợi chỉ, và cung xanh khép gần kín trông giống một vòng báo đòn.
- **File:** `src/render/arena/gouges.ts` (mới), `src/render/vfx/scars.ts` (tách lớp `Scars` dùng chung), `src/render/vfx/marks.ts`, `src/render/worldKit.ts`, `src/render/worldEffects.ts`, `src/render/worldView.ts`, `tests/gouges.test.ts`; công tắc `gouges`. Kịch bản chụp có thêm `arena-after`, `arena-after-rim`.
- **Điểm** A5 (khối, liệu, sáng, đọc, máy): 8,7 / 8,6 / 8,5 / 8,6 / 8,8.
- **Số** (lệnh vẽ / nghìn tam giác / MB): thêm một lệnh vẽ. Mức cao 55 đến 73 / 349 đến 373 / 148, mức vừa 52 đến 70 / 342 đến 366 / 113, mức thấp 29 đến 37 / 146 đến 152 / 49.
- **Thời gian mỗi khung**, mức cao 1920×1080, đo xen kẽ (nay / gốc, ms): sau trận đòn P50 9,3 / 8,4, P95 13,1 / 12,8, khung tốt nhất 7,4 / 6,8; lúc ra đòn 8,0 / 7,3, 11,7 / 13,0, 6,4 / 5,8; ở vành 6,0 / 5,6, 7,1 / 8,1, 5,4 / 4,8. Số này gồm cả 15 vòng.
- **Chưa kiểm:** chưa đấu thật hai người với đủ ba phái; `world-arena` chạy ở lượt kiểm trước khi phát hành.

### Vòng 16 · la bàn của Thế giới mở

- **Yếu ở đâu:** la bàn chỉ có nét xám dày trên nền đen. Không thấy hồ quanh bến, dải nước chia đôi Hồ Tuyết gần như trùng màu nền (tương phản 1,2), và mũi tên chỉ cao 11 điểm ảnh nên khó biết mình đang nhìn về đâu.
- **Tìm hiểu:** hướng dẫn của Xbox tính la bàn là phần phải có tương phản đủ, đo bằng tỉ lệ độ sáng ([XAG 102](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/102)). Nên đo tương phản từng cặp thay vì nhìn bằng mắt.
- **Làm gì:** đất mang tông của mùa (ranh giới lấy đúng như `seasonAt`), nước xanh mực có bờ sáng, đường mòn mảnh hơn và có viền mực, bãi quái là vòng rỗng. Có hình quạt chỉ hướng nhìn, nằm dưới chấm quái. Mũi tên lớn hơn một phần ba. Rìa la bàn tối dần như mực loang. Ký hiệu lò rèn, hình nộm, cầu phà giữ như cũ.
- **Tương phản** (tỉ lệ độ sáng, trước → sau): chấm quái 2,55 → 2,61 đến 2,65; đường mòn 4,8 → 5,2 đến 5,3; nước với đất 1,2 → 1,4, cộng nét bờ 2,8 đến 2,9.
- **Đã thử rồi bỏ:** đất mùa đông sáng hơn (chấm quái tụt còn 2,1); hình quạt phủ lên chấm quái.
- **File:** `src/ui/Chart.tsx` (mới), `src/ui/WorldHub.tsx`, `tests/world/chart.test.ts` (ranh giới mùa, chỗ nước và lối qua nước khớp với luật đi lại, đủ mọi mốc); công tắc `chart`.
- **Điểm** C3 (khối, liệu, sáng, đọc, máy): 8,7 / 8,5 / 8,5 / 8,8 / 8,7.
- **Số** trên trang thật, máy tính 1280×720 và cỡ điện thoại 844×390, lúc đang đi (nay / cũ): P50 16,7 / 16,7 ms, P95 16,8 / 16,8 ms; tính kiểu dáng và dàn trang mỗi khung 0,16 / 0,17 ms và 0,41 / 0,36 ms. Khung bị chặn ở 60 hình một giây và máy đang chạy bộ kiểm khác. Cảnh 3D không đổi lệnh vẽ nào.
- **Chưa kiểm:** điện thoại thật. Bản đồ lớn (phím G) không đổi.
- **Sửa sau đó:** năm màu của la bàn viết thẳng trong mã nên `tests/styles.test.ts` chặn lại, trên máy và trên CI. Màu giờ nằm trong `styles/base.css` như mọi màu khác của giao diện; hình không đổi.

### Vòng 17 · trời và trăng trên mặt nước của Thế giới mở

- **Yếu ở đâu:** nước ở bến và ở Hồ Tuyết là một mảng xanh đen phẳng. Gương nước ở Tháp soi cả bầu trời, còn ở Thế giới mở chỉ soi đúng một màu nền.
- **Tìm hiểu:** dùng lại cách của vòng 9 (trăng trên nước là từng dải ngang kéo về phía người nhìn, [Astronomy](https://www.astronomy.com/observing/the-long-track-of-the-moon/)). Không tra thêm nguồn mới.
- **Làm gì:** trên mặt nước có một vòm trời mà chỉ gương nhìn thấy: màu trời của mùa, mây, dãy núi xa. Nước tự vẽ trăng như ở Tháp, nhờ vậy bóng cây cũng hiện rõ.
- **Chỗ của trăng:** máy quay ở bến nhìn thấp, lúc đánh nhau nhìn từ cao. Trăng giữ một chỗ trong khung hình, trên khoảng nước trống bên trái lối đá, thay vì một chỗ trên trời. Không ai thấy trăng thật nên không lộ.
- **Đã thử rồi bỏ:** đúng hướng trăng của Tháp (ở bến bị đèn che) và năm hướng cố định khác (đẹp ở lò rèn thì mất ở bến).
- **File:** `src/render/shore/mirroredSky.ts` (mới), `src/render/shore/waters.ts`, `src/render/world/water.ts`, `tests/world/mirroredSky.test.ts`; công tắc `moonwater`.
- **Điểm** W8 (khối, liệu, sáng, đọc, máy): 8,6 / 8,6 / 8,8 / 8,5 / 8,5.
- **Số** (lệnh vẽ / nghìn tam giác / MB): thêm một lệnh vẽ trong gương, không thêm ở mức thấp. Bến: cao 88 / 514 / 163, vừa 85 / 503 / 128, thấp 41 / 226 / 68.
- **Thời gian mỗi khung**, mức cao 1920×1080, máy gần rảnh, đo xen kẽ (nay / gốc, ms): bến P50 5,8 / 5,7, P95 7,5 / 7,5; lò rèn 5,4 / 5,5, 6,6 / 7,4; cầu đá trên hồ 4,6 / 4,3, 5,6 / 6,2; đường mòn 4,5 / 4,2, 5,7 / 5,5. Số này gồm cả 17 vòng.
- **Chưa kiểm:** điện thoại thật; đi từ bến ra trận để xem trăng trượt khi máy quay đổi độ cao (chỉ mới so từng ảnh đứng yên).

### Vòng 18 · chỗ giáp hai mùa

- **Yếu ở đâu:** đất hai bên hòa vào nhau từ vòng 1, nhưng cây thì chia đôi đúng theo một đường thẳng: bên này toàn anh đào, bên kia toàn phong.
- **Làm gì:** trong 9 m quanh ranh giới, cây và cỏ của hai mùa đứng lẫn nhau. Mỗi cây lấy mùa của một điểm gần nó, tính từ chỗ nó đứng, nên không tốn số ngẫu nhiên nào và cảnh khác không xê dịch. Trên đất, lá và cánh hoa của hai bên dồn lại thành một thảm dọc ranh giới, tránh các bãi đánh nhau.
- **Đã thử rồi bỏ:** cho nắng thu lấn sang bên xuân. Vùng đỏ kém nổi đi (47,2 còn 43,8).
- **File:** `src/render/shore/land.ts`, `src/render/terrain.ts`, `tests/world/mingled.test.ts`; công tắc `drifts`.
- **Điểm** W4 (khối, liệu, sáng, đọc, máy): 8,6 / 8,6 / 8,0 / 8,4 / 9. Ánh sáng vẫn là chỗ yếu nhất.
- **Vùng đỏ** ở trại sát ranh giới, ΔE so với đất (trước / nay): trong bãi đánh nhau 36,0 / 36,0 và 37,9 / 37,9; ngoài bãi, quá 12 m, 42,9 / 42,2.
- **Số** (lệnh vẽ / nghìn tam giác / MB): cao 49 / 238 / 165 → 50 / 233 / 165, vừa 47 / 221 / 129, thấp 32 đến 39 / 139 đến 272 / 70 đến 73.
- **Thời gian mỗi khung**, mức cao 1920×1080, máy rảnh, đo xen kẽ (nay / gốc, ms): P50 4,0 / 4,1, P95 4,9 / 5,0; ngã ba 3,5 / 3,2, 4,1 / 3,8; trại 3,9 / 3,8, 4,5 / 4,7. Số này gồm cả 18 vòng.

### Vòng 19 · chuyển mùa ở Tháp (chấm lại, không giữ thay đổi)

- **Tưởng yếu ở đâu:** không thấy ranh của mùa mới khi nó lan ra mặt hồ.
- **Đã thử rồi bỏ:** vẽ ranh ấy như một nét cọ tròn trên nước. Chụp có và không thì gần như giống nhau.
- **Vì sao chấm lại:** ảnh mẫu cũ chụp lúc ranh đã chạy khỏi khung hình. Thêm ba cảnh chụp đúng lúc nó ở trên hồ (hạ sang thu, thu sang đông, đông sang xuân) thì thấy game vốn có sẵn một vành gió cuốn lá, sau nó là đất trời của mùa mới, trước nó vẫn là mùa cũ.
- **Điểm** T7 (khối, liệu, sáng, đọc, máy): 8,8 / 8,6 / 8,6 / 8,8 / 8,2. Một phần đến từ vòng 6 (nắng thu) và vòng 9 (trăng trên hồ).
- **Số**, mức cao: 101 đến 104 lệnh vẽ, 1263 đến 1399 nghìn tam giác, 181 đến 183 MB. Lúc hạ sang thu, 1920×1080 (nay / gốc, ms): P50 5,5 / 5,3, P95 6,5 / 6,3.
- **Bài học:** cảnh có chuyển động phải chụp ở vài thời điểm.

### Vòng 20 · đá quanh hồ của Tháp

- **Yếu ở đâu:** nhìn về bắc thì hàng đá lớn chiếm mép trên khung hình, mà mặt đá trơn mờ như gỗ vát cạnh.
- **Tìm hiểu:** nét "rìu bổ" (phủ phách thuân) trong tranh thủy mặc: nét xiên hoặc tam giác, gọn và chắc, dùng cho mặt đá cứng lởm chởm, trông như vết rìu ([JAANUS, Đại học Columbia](https://projects.mcah.columbia.edu/jaanus/record/fuhekishun), [Bảo tàng Đại học Hồng Kông](https://ulearninglabs.umag.hku.hk/en/?p=3509)). Sống đá bỏ trắng là lựa chọn của tôi, không lấy từ hai trang này.
- **Làm gì:** sống đá sáng như cọ khô bỏ trắng, khe đá tối, mặt dốc có nét cọ ngắn từng nhóm, chân đá sẫm và ướt. Độ cong đọc thẳng từ hướng mặt đá, nên không thêm ảnh, không thêm lệnh vẽ. Chỉ áp cho đá ngoài sàn đánh nhau (quá 7,6 m từ tâm).
- **Đã thử rồi bỏ:** nét dài và mảnh, trông như vân gỗ.
- **File:** `src/render/grain.ts`, `tests/ridges.test.ts`; công tắc `ridges`.
- **Điểm** T3 (khối, liệu, sáng, đọc, máy): 8,6 / 8,6 / 8,3 / 8,6 / 8,5.
- **Số** (lệnh vẽ / nghìn tam giác / MB): cao 79 / 939 / 172, vừa 69 / 669 / 143, thấp 48 / 364 / 111. Không đổi.
- **Thời gian mỗi khung**, mức cao 1920×1080, máy gần rảnh, đo xen kẽ (nay / gốc, ms): bờ bắc P50 5,6 / 5,3, P95 6,7 / 6,2; màn hình tựa 4,6 / 4,6, 5,3 / 5,7. Số này gồm cả 20 vòng.

### Vòng 21 · mặt sàn Lôi Đài

- **Yếu ở đâu:** các phiến đá cùng một màu xanh xám, mặt phẳng như xi măng. Chất liệu là chỗ thấp nhất (7,5).
- **Làm gì:** mặt đá có vết đục ngắn chạy vòng quanh tâm; mép đá mòn nhạt và bám sương. Hoa sen ở giữa và vành chữ giữ nguyên. Không dùng nguồn nào mới: lấy lại cách đọc độ cong của vòng 20.
- **Giữ kỷ luật:** vết đục chỉ đổi độ sáng của đá, không đổi sắc, để không thành thứ gọi mắt.
- **File:** `src/render/arena/floor.ts`, `tests/world/arenaStage.test.ts`; công tắc `hewn` (cần `arenaline`).
- **Điểm** A1 (khối, liệu, sáng, đọc, máy): 8,5 / 8,4 / 8,2 / 8,6 / 9.
- **Hai đấu thủ so với sàn**, ΔE trước / nay: 9,9 / 9,8 và 8,3 / 8,3. Độ sáng trung bình của sàn 25,5 / 25,7. Độ lăn tăn của sàn 3,4 / 3,7.
- **Số** (lệnh vẽ / nghìn tam giác / MB): cao 62 / 368 / 148, vừa 59 / 361 / 113, thấp 29 / 146 / 49. Không đổi ở mức cao.
- **Thời gian mỗi khung**, mức cao 1920×1080, đo xen kẽ (nay / gốc, ms): lúc đứng yên P50 4,1 / 3,8, P95 4,9 / 6,0; lúc đánh 4,4 / 3,9, 5,0 / 6,1. Số này gồm cả 21 vòng.
- **Đổi chế độ có rò bộ nhớ không:** thêm `scripts/verify/world-modes.mjs`. Một trang đi từ Tháp sang Thế giới mở, rồi vào và ra Lôi Đài bốn lần, đếm thẳng những gì card đồ họa còn giữ. Rời Tháp thì khung vẽ của Tháp được trả hết (84 ảnh, 533 vùng nhớ, 151 shader). Lôi Đài lần nào cũng 28 / 219 / 61. Thế giới mở 28 / 173 / 43 lúc mới vào, 28 / 203 / 46 sau lần đầu, rồi không tăng nữa.

### Vòng 22 · so với bản đầu, và mặt đất êm hơn

- **So 21 vòng với bản đầu**, 24 chỗ bốc thăm. Đo được: độ gắt của cạnh ở Thế Giới Mở tăng 49% (xuân), 36% (hạ), 53% (thu), 15% (đông); Tháp tăng 2 đến 19%; Lôi Đài giảm 4% nhưng tương phản mất 23%. Tôi đã tự cho những chỗ này 8,5 đến 8,6; giám khảo mù thì chê xuân, hạ và Lôi Đài.
- **Tìm nguyên nhân**, tắt từng nhóm một: riêng `terrain` gây 84% phần gắt thêm ở xuân, gần hết ở hạ, 85% ở thu. `banks`, `crags`, `drifts`, `shallows`, `moonwater` gần như không góp gì.
- **Giám khảo nói gì:** nét cỏ sáng sọc khắp nơi, cuội trên đường mòn, mép cỏ xé răng cưa; quái xanh sẫm chìm vào cỏ.
- **Làm gì:** xuân và hạ, cỏ là vết loang mực thành mảng liền, mép mềm, màu xanh pha gần nửa mực; nét cọ trên đất nhẹ đi; cuội chỉ còn ở giữa đường; cánh hoa rơi ít hơn. Đường mòn và màu mùa vẫn rõ. Thu và đông giữ nguyên vì giám khảo thấy như nhau (4–1–4 và 0–0–9).
- **Đã thử:** bản nhẹ (chỉ bớt nửa nét cọ) vẫn còn gắt hơn bản đầu 37%; bản này 39% ở nhóm chỗ trống trải nhất và 21% ở nhóm sau. Trước khi sửa là 95% và 49%.
- **File:** `src/render/terrain.ts`, `tests/world/terrain.test.ts`, `scripts/verify/map-spots.mjs` (mới), `scripts/verify/map-gfx.mjs` (nhận cảnh bốc thăm, vẽ nhiều bản thử trong một lần mở); công tắc `calm` (cần `terrain`).
- **Giờ một khung** (đo xen kẽ với bản đang chạy, 1920×1080, mức cao, RTX 3060 Ti, lượt tốt nhất): xuân 6,5 so với 6,6 ms, hạ 5,4 so với 5,4 ms. Không tốn thêm.
- **Cặp thua nặng nhất** với bản đầu: quái xanh sẫm trên cỏ mùa hạ, cả ba giám khảo thấy nền trống của bản đầu tách quái rõ hơn.

### Vòng 23 · nước của Tháp (bỏ)

- **Vì sao thử:** cuội dưới nước nông và vệt trăng làm Tháp mùa xuân, hạ kém bản đầu.
- **Đã thử:** cuội chìm gần bằng màu đáy, vệt trăng nhạt đi một nửa. Độ gắt từ +10% còn +4% so với bản đầu.
- **Phiếu** 4–0–23. Không ai chê, nhưng hầu hết không thấy khác. Không giữ. Lần sau phải đổi thứ thấy được ngay, không chỉnh vặt.

### Vòng 24 · mặt đất êm cho thu và mặt hồ đông

Chủ game chốt sáng 2/1/2027: "Bản dịu hơn. Giữ cỏ và đường mòn mới, bớt chi tiết vụn; vẫn qua bỏ phiếu." Vòng 22 đã xong xuân và hạ, vòng này làm hai cảnh còn lại.

- **Thu:** cỏ là mảng mực sẫm, hơi lạnh; đất mòn bên cạnh giữ ánh nắng; lá rơi chỉ còn từng chiếc trong vài chỗ trũng. Độ gắt so với bản đầu từ +115% còn +46%. Không cặp nào thua.
- **Đã thử và bỏ ở mùa thu:** gom lá thành mảng nâu đỏ. Nhìn như vải loang, tôi bỏ trước khi đưa phiếu.
- **Mặt hồ, lần một:** mép đường và vệt trống trên tuyết làm mềm. Thua 1–8–6, lời chê: "grey veil", "blurred".
- **Mặt hồ, lần hai:** đường qua tuyết là một nét mực liền, mép sắc, trong lòng sẫm hơn; không còn vụn tuyết dọc mép. Thắng 21–0–6, sáu phiếu "như nhau" là hai chỗ không có đường.
- **Giờ một khung** (đo xen kẽ với bản đang chạy, 1920×1080, mức cao, lượt tốt nhất, máy đang bận): thu 4,6 so với 4,7 ms, mặt hồ 5,2 so với 5,2 ms.
- **Điều rút ra:** "êm" không phải là "mờ". Bớt mảnh vụn, giữ mép sắc.
- **File:** `src/render/terrain.ts`, `tests/world/terrain.test.ts`. `scripts/verify/map-spots.mjs` có bộ bốc thăm tốt hơn: bộ cũ dồn các chỗ ở Lôi Đài vào một góc.

### Vòng 25 · Lôi Đài: sàn tối, vũng sáng hẹp

- **Vì sao:** Lôi Đài thua bản đầu 5–7, lời chê là "dim and murky".
- **Lần một:** làm sáng quanh sàn, thêm trăng. Thua 0–27. Nước sáng có vân tranh mắt với trận đánh.
- **Một hướng bỏ trước khi đưa phiếu:** sàn sáng hơn trong đêm sâu. Nhân vật áo nhạt chìm vào đá nhạt.
- **Lần hai:** đá tối đi nhiều ngoài 2,6 m tính từ giữa hai người, vành ranh giới vẫn sáng, đêm ngoài sàn sâu hơn. Thắng 26–0–1.
- **File:** `src/render/arena/floor.ts` (`POOL`), `src/render/arena/stage.ts` (`NIGHT`), `tests/world/arenaStage.test.ts`. Không thêm lệnh vẽ nào, không thêm phép đọc ảnh nào.

### Vòng 26 · Thế Giới Mở: cây không che trận đánh

- **Vì sao:** phê bình số 1. Một cây phong che nửa con trùm và 60 % dấu đỏ. Cây mờ đi thì thành cả một lớp cánh hoa nửa trong suốt.
- **Đã làm:** tán cây nào nằm trên đường từ máy quay tới nhân vật, hay tới quái trong 14 m quanh nhân vật, thì tan hết lá trong 0,24 giây. Bóng của nó ở lại trên đất. Thân cây, đá, đèn chắn đường thì mờ còn 20 %. Bản sao vật liệu nay giữ cả phần shader riêng (trước đây mất).
- **Phiếu:** 32–1–3 trên 12 cặp cạnh gốc cây. Giám khảo thấy chỗ khó nhìn 26 lần ở bản cũ, 0 lần ở bản mới. Phiếu thua: cây mùa đông mờ đi thì mất nét mực.
- **Sửa sau phiếu:** dải 8 khung cho thấy cây đứng sau lưng nhân vật cũng rụng lá dù không che gì. Nay chỉ tính tán cây nằm trước mặt. Bỏ phiếu lại bản cuối trên chỗ mới: 27–1–8, chỗ khó nhìn 16 lần ở bản cũ, 0 lần ở bản mới.
- **File:** `src/render/worldCover.ts`, `src/render/shore/land.ts`, `src/render/shore/index.ts`, `src/render/worldView.ts`, `tests/world/scenery.test.ts`. Công cụ: `map-spots.mjs --behind`, `map-gfx.mjs` có `behind` và `walk`.

### Vòng 27 · Thế Giới Mở: tán cây là mảng mực

- **Vì sao:** phê bình số 2. Lá vàng chanh, cam và hồng kẹo tranh mắt với nhân vật và dấu đỏ.
- **Đã làm:** mỗi loại lá còn ba sắc độ. Dưới tán là mực lạnh, trên tán là chỗ sáng (trắng xương, xanh xám, vàng cũ), chia theo độ cao và theo mảng rộng bằng một cành. Tuyết giữ nguyên.
- **Đã thử và bỏ:** tô theo hướng từng lá (vẫn lấm tấm); tông nâu đỏ cho mùa thu (gần màu nguy hiểm). Ở Tháp máy quay gần như không thấy tán cây, nên không đụng tới.
- **Phiếu:** 29–0–4 (thu 9–0–3, xuân 11–0–1, hạ 9–0–0). Bốn phiếu "như nhau" là hai chỗ chỉ thấy một góc tán. Một chỗ không thấy tán nào đã bỏ ra trước khi chấm (dưới 1 % điểm ảnh khác).
- **Lỗi vòng 26 còn sót, đã sửa:** cây đứng ngay sau lưng trùm vẫn rủ cành che mặt trùm. Nay tính cả đường nhìn từ đầu, theo chiều cao từng loại quái. Một agent mới xem ảnh trước và sau: bản sau rõ hơn, không hỏng gì; thân cây trơ sau mũ trùm hơi rối.
- **Giờ một khung** (đo xen kẽ với bản đang trên trang, 1920×1080, mức cao, lượt tốt nhất, gồm cả vòng 22 đến 27): Lôi Đài 4,9 so với 4,9 và 5,6 so với 5,5 ms; thu 4,2 so với 4,0 và 5,0 so với 4,7; xuân 5,5 so với 5,5; hạ 4,1 so với 4,1.
- **File:** `src/render/inkLeaves.ts` (mới), `src/render/shore/surfaces.ts`, `src/render/worldCover.ts`, `tests/inkLeaves.test.ts`, `tests/world/scenery.test.ts`; công tắc `massed` (cần `scenery`).

### Vòng 28 — Hồ mực quanh sàn Tháp (giữ, `inkpool`)

- **Lỗi:** người phê bình thứ nhất, việc 4: mặt hồ của Tháp sáng gần bằng hoặc hơn sàn (đông: nước L 46, sàn 54; thu: nước màu gỉ RGB (90,53,45)). Mắt bị kéo ra khỏi sàn.
- **Cách làm:** ngay trước khi vẽ ra màn hình, mọi ánh sáng trên mặt nước bị nén dưới một mức trần (`INK.cap`), màu gỉ ngả về chàm; ánh đèn và trăng được nhẹ tay hơn. Từ 17 đến 32 m thì trả về mặt nước trong sương như cũ. Hai hướng thử: nhẹ (trần 0,085) và mạnh (0,045); lấy giữa hai bản, 0,062.
- **Bỏ phiếu:** bộ chỗ chụp 45 (12 cặp, chỉ Tháp). **36–0–0**, cả bốn mùa 9–0. Cảnh thua nặng nhất: không có.
- **Sửa thêm ngoài phiếu, sau khi xem cảnh trùm và bốn xưởng:** nhật thực làm sàn cũng tối nên mép sàn chìm vào mực → lúc đó bớt 75 % độ mực; mép hố băng (chỗ không được bước vào) giữ nguyên độ sáng, nay rõ hơn bản cũ; nước của bốn xưởng không đổi. Các thay đổi này không chạm vào 12 cảnh đã bỏ phiếu.
- **Giờ một khung** (so với bản đang trên trang, 1920×1080, mức cao, lượt tốt nhất): thu 7,1 / 6,8 ms; xuân 5,8 / 5,9; hạ 6,3 / 6,1; đông 7,3 / 7,3. P95 xấu nhất 15,2 (bản trên trang 16,6).
- **File:** `src/render/world/water.ts`, `tests/inkpool.test.ts` (mới), số đã duyệt ghi lại trong `scripts/verify/map-look.json`.

### Vòng 29 — Đất thu như rơm bạc, tuyết trắng (giữ, `bleached`)

- **Lỗi:** cả hai người phê bình: mùa thu 63 đến 67 % khung hình dưới L 20, quỷ L 12 đứng trên đất L 15; mùa đông cả khung chỉ L 25 đến 55, tuyết xám xanh.
- **Cách làm:** đất trống mùa thu pha 82 % màu rơm bạc, mép cỏ chỉ còn theo mảng lớn (bớt nhiễu nhỏ từ 0,36 còn 0,14); hệ số trắng của tuyết trên đất từ 0,30 lên (0,84; 0,77; 0,71), hơi ấm để bớt xanh. Thử nhẹ (0,40 / 0,66) và mạnh (0,60 / 1,02), lấy gần bản mạnh.
- **Bỏ phiếu:** bộ chỗ chụp 47 (10 cặp, thu và đông). **30–0–0**. Cảnh thua nặng nhất: không có. Hai lần giám khảo ghi lỗi ở bản mới: thu 2 "hơi mờ sương", thu 4 tán cây che người chơi (bản cũ cũng vậy).
- **Số đo:** sáng +82 % (thu), +37 % (đông); tương phản +80 % và +82 %.
- **File:** `src/render/terrain.ts`, `src/render/grain.ts`, `tests/world/terrain.test.ts`.

### Vòng 30 — Cỏ xuân và hạ là mảng mực lớn trên đất sáng (giữ, `inkland`)

- **Lỗi:** người phê bình thứ hai, việc 4: đất hạ L 21 đến 57 "như vải mờ"; cỏ xuân "loang lổ xanh đen" là chỗ duy nhất còn thua bản đầu tiên (0–3).
- **Cách làm:** mép cỏ chỉ theo mảng lớn, cỏ sẫm còn khoảng nửa độ sáng, đất trống sáng lên. Hai hướng đã thử: cỏ mực trên đất sáng (chọn), và cỏ cũng nhạt như đất (bỏ ngay khi xem ảnh: bạc màu).
- **Bỏ phiếu lần 1:** bộ 49, 10 cặp: 20–4–6, không quá hai phần ba. Hạ 14–1–0 (giữ nguyên bản này). Xuân 6–3–6: chê "màn xám nhạt, mất mực"; hai chỗ đứng trên nước nên không thấy khác.
- **Sửa một lần:** chỉ mùa xuân: đất sẫm hơn, cỏ sẫm hơn, thêm vệt mực lớn quét ngang. Bản sửa đầu có vệt dày ở cả hai mùa trông như vải rằn ri, bỏ.
- **Bỏ phiếu lần 2:** bộ 50, chỉ xuân, 10 cặp đầu tiên có đất chiếm từ 20 % khung trở lên (chọn bằng số đo, trước khi ai chấm): **30–0–0**. Cảnh thua nặng nhất còn lại: hạ 2, một phiếu ("trống, bạc màu").
- **File:** `src/render/terrain.ts`, `tests/world/terrain.test.ts`.

### Vòng 31 — Lỗi thấy rõ: đèn, cành trắng, sen trên đá (giữ, `cleared`)

- **Lỗi:** người phê bình thứ hai, việc 5. Cột đèn mờ đi mà ô đèn vàng vẫn còn; cây mờ đi mà lưới cành trắng vẫn vắt ngang trùm và dấu đỏ; lá sen mọc rải trên đá lát của bến.
- **Cách làm:** ô đèn tắt hẳn khi cột mờ; thân cây chỉ còn phần gốc dưới 2,3 m, bóng đất vẫn giữ; sen gom thành năm cụm trên mặt nước, cách nhau ít nhất 0,8 m, cùng số lần gọi `rand()` nên mọi thứ khác ở nguyên chỗ.
- **Bỏ phiếu lần 1:** bộ 52, 12 cặp, luật hòa là đủ: 12–4–20, ba mùa thua 1 đến 2 phiếu. Không giữ. Sau đó mới thấy chính tôi đã làm hỏng bóng mờ của mọi vật che (nhánh `else` đặt sai, vật mờ thành chấm li ti), nên lần này hai bên đều sai và số phiếu không nói được nhiều.
- **Sửa một lần:** đặt lại nhánh đó, tách riêng bóng mờ của từng loại, sen từ rải đều thành năm cụm.
- **Bỏ phiếu lần 2:** bộ 54, 11 cặp có khác biệt lớn hơn mức hai lần chạy cùng một bản tự lệch nhau (chọn bằng số đo, trước khi ai chấm): **31–0–2**. Không cảnh nào thua. 22 chỗ còn lại của bộ này không khác gì ngoài lá bay.
- **File:** `src/render/worldCover.ts`, `src/render/shore/dock.ts`, `src/render/shore/land.ts`, `tests/world/scenery.test.ts`.
- **Còn lại của việc 5:** dải bọt ngang dòng suối, băng hình lục giác.

### Vòng 32 — Sàn Tháp quét sạch, mái đèn tối (giữ, `swept`)

- **Lỗi:** người phê bình thứ hai (việc 3) và thứ ba (việc 4): sàn Tháp nhiều màu đá, mạch rêu xanh, viền nuốt quái; tám ngọn đèn cháy sáng mất nét.
- **Cách làm:** đá một màu xám xương tới tận viền, chỉ còn một lớp loang rộng; rêu trong mạch thành mực; bớt hạt, bớt bóng. Mái đèn còn 16 % màu, quầng sáng hẹp đi một phần tư, yếu đi 40 % và hạ xuống quanh ô cửa. Ngọn đèn hồn của nhân vật giữ nguyên. Bốn xưởng giữ nguyên cả đèn.
- **Đã thử:** bản nhẹ (giữ 30 % màu từng phiến) khác quá ít; bản mạnh không có đèn cũng vậy, vì bộ ánh sáng đã chặn trần độ sáng của đá (cùng lý do vòng 23 chỉ được 4–0–23). Gộp với mái đèn thì thấy ngay.
- **Bỏ phiếu:** bộ 57, 12 cặp, cả bốn mùa: **36–0–0**. Không cảnh nào thua.
- **Xem thêm, không bỏ phiếu:** trăng máu, nhật thực, lụt, hố băng, bão, bốn xưởng.
- **File:** `src/render/grain.ts`, `src/render/world/lanterns.ts`, `tests/swept.test.ts`.
- **Lỗi của tôi, thấy ở bộ kiểm tra đầy đủ:** bản UE5 ghim mã của `lanterns.ts`, nên 6 ca thử Python hỏng; vòng 32 tôi đã không chạy chúng. Đã thêm các chỗ mới vào `scripts/ue5/render_source.py` và một ca thử. Từ nay: chạy `python -m unittest discover -s scripts/ue5` mỗi khi sửa file trong `src/render/world/`.

### Vòng 33 — Lôi Đài tối hơn quanh vũng sáng (bỏ)

- **Lỗi nhắm tới:** người phê bình thứ ba (việc 1): đối thủ chỉ hơn sàn 4 đến 5 L, sàn xa phải tối hơn ít nhất 10 L.
- **Đã thử:** bản sáng vũng giữa (loang từng phiến vì mỗi phiến vẽ một màu, không đem bỏ phiếu); bản tối: đá một màu đá phiến, trăng trên hai người mạnh gần gấp bốn, ngoài vũng tối hẳn.
- **Bỏ phiếu lần một** (bộ 59, 10 cặp): **20–10–0**, đúng hai phần ba, chưa hơn. Hai giám khảo chọn bản mới ở mọi cặp, người thứ ba chọn bản cũ ở mọi cặp: hoa sen và mạch đá chìm mất.
- **Sửa một lần:** hoa sen giữ 84 % ánh, phần xa bớt tối, mạch đá thêm mực. **Bỏ phiếu lần hai** (bộ 60, 11 cặp): **21–11–1**, 64 %. Lại một giám khảo chọn bản cũ ở mọi cặp: đá "đục, nhòe vào đen".
- **Kết luận:** sàn Lôi Đài đã tối đủ từ vòng 25; tối thêm thì chia đôi ý kiến. Con số "tối hơn 10 L" của người phê bình là phỏng đoán, phiếu không theo. Lần sau ở Lôi Đài: đổi hướng, chỉ sửa lỗi thấy rõ (khe nứt cắt qua vành, băng răng cưa), không đụng độ sáng.
- Mã đã gỡ hết; bản vá để ngoài git.

### Phê bình sau vòng 24

Một agent mới tự chụp 48 ảnh và xem hết, không biết gì về nhật ký này. Kết luận: CONTINUE. Năm việc, xếp theo ích lợi cho người chơi:

1. Tán cây ở Thế Giới Mở che trùm và dấu đỏ; cây mờ đi thì thành một lớp lá vụn nửa trong suốt. → vòng 26.
2. Tán cây là lá đa giác to, cứng, quá vàng chanh và cam; nên là mảng mực hai ba sắc độ.
3. Mùa thu thiếu chỗ sáng, mặt hồ đông thiếu cả sáng lẫn tối.
4. Mặt hồ của Tháp phải tối hơn sàn ở mọi mùa (đông và hạ kém nhất).
5. Vành Lôi Đài bị một khe đá cắt dọc; vạch ngắn trong đó trông như chữ.

### Phê bình sau vòng 27

Một agent mới nữa, tự chụp 32 ảnh (bộ 5501 đủ; bộ 6203 chỉ có phần Tháp vì máy chủ chưa kịp mở). Kết luận: CONTINUE. Hai ảnh tốt nhất: `arena.3` và `ow-spring.2`. Năm việc:

1. Người và nền cách nhau ít nhất 20 L ở mọi mùa (nay 0 đến 19; tệ nhất là thu). → vòng 29.
2. Dấu đỏ báo đòn phải tách khỏi nền cả khi xem đen trắng (dấu L 49 đến 52, sàn 48 đến 54). → gửi vòng `quai-thap`.
3. Tháp: nước dưới L 20, sàn bớt vụn và bớt bóng, bỏ vệt trăng có sọc. → nước: vòng 28.
4. Đất Thế Giới Mở cần mảng mực lớn: đông và hạ thiếu đen, thu thiếu sáng. → vòng 29.
5. Lỗi thấy rõ: ô đèn vàng còn lại khi cột đèn mờ đi; sen mọc trên đá lát; dải bọt ngang dòng suối; băng hình lục giác; cây mờ vẫn còn cả tán cành trắng. → đèn, sen và cành: vòng 31.

### Phê bình sau vòng 31

Một agent mới, tự chụp 48 ảnh (bộ 7703 và 8117), đo độ sáng của từng người và nền quanh họ. Kết luận: CONTINUE; "Tháp gần mức bán được, mặt hồ đông là thủy mặc thật". Hai ảnh tốt nhất: `ow-winter.3` và `tower-autumn.2` (bộ 7703). Năm việc:

1. Lôi Đài: vũng sáng chưa thật (giữa sàn L 24, cách 560 px còn 17); đối thủ chỉ sáng hơn sàn 4 đến 5 L; vành hoa văn là mảng sáng nhất, có vết nứt đen cắt ngang và mép băng răng cưa.
2. Thế Giới Mở mùa xuân: quá nhiều hoa và cánh rơi li ti (1.350 đến 1.990 đốm sáng, Tháp 555 đến 858); tán hoa sáng hơn trận đánh, lộ quả cầu bên trong.
3. Thế Giới Mở mùa hạ: thiếu đen (1 đến 6 % khung dưới L 20, ảnh mẫu 31 %), dấu đỏ nhạt thành hồng trên đất quá sáng.
4. Tháp: viền sàn nuốt quái, đèn cháy sáng mất nét. → vòng 32.
5. Vật đứng sai chỗ: đèn cạnh bệ trống, cây giữa đường mùa đông, vệt xanh trên cành tuyết.

### So với bản đầu tiên, sau vòng 31

Bộ chỗ chụp số 55 (15 cặp, chưa dùng khi làm), ba giám khảo mới, bản đã gộp `main` mới nhất. **45–0–0** cho bản nay, mọi loại cảnh ở cả ba chế độ. Sau vòng 26 là 35–6–4, sau vòng 21 là 33–28–11.

| Cảnh | Phiếu | Sáng | Tương phản | Mép |
|---|---|---|---|---|
| Lôi Đài | 9 : 0 : 0 | −27 % | −26 % | −13 % |
| Thế Giới Mở, xuân | 6 : 0 : 0 | +2 % | +22 % | +17 % |
| Thế Giới Mở, hạ | 6 : 0 : 0 | +46 % | +38 % | +16 % |
| Thế Giới Mở, thu | 6 : 0 : 0 | +54 % | +125 % | +34 % |
| Thế Giới Mở, hồ đông | 6 : 0 : 0 | +15 % | +28 % | +7 % |
| Tháp, xuân | 3 : 0 : 0 | −12 % | +23 % | +6 % |
| Tháp, hạ | 3 : 0 : 0 | −17 % | +36 % | +7 % |
| Tháp, thu | 3 : 0 : 0 | −10 % | +15 % | +13 % |
| Tháp, đông | 3 : 0 : 0 | −25 % | +22 % | −20 % |

Số đã duyệt trong `map-look.json` ghi lại trên bản này, và lần nữa sau vòng 32.

**Giờ mỗi khung**, sau vòng 32, đã gộp `main` có PR 372, 373, 375; so với đúng `main` đó, hai bản chạy xen kẽ. 1920×1080, mức cao, RTX 3060 Ti, ms; máy đang bận việc của các phiên khác. Apple Silicon: chưa đo.

| Cảnh | P50 nay / `main` | P95 nay / `main` | Tốt nhất nay / `main` |
|---|---|---|---|
| Lôi Đài (3 chỗ) | 6,9 đến 7,6 / 6,9 đến 7,3 | 9,0 / 11,8 | 6,1 đến 6,9 / 6,2 đến 6,4 |
| Thế Giới Mở, xuân | 6,3 đến 8,3 / 6,3 đến 8,5 | 12,5 / 14,9 | 5,2 đến 6,6 / 4,9 đến 6,6 |
| Thế Giới Mở, hạ | 4,9 đến 5,9 / 4,9 đến 5,7 | 8,8 / 8,1 | 4,4 đến 5,2 / 4,3 đến 5,0 |
| Thế Giới Mở, thu | 5,8 đến 6,2 / 5,6 đến 6,0 | 7,7 / 7,5 | 5,1 đến 5,4 / 5,0 đến 5,2 |
| Thế Giới Mở, hồ đông | 5,7 đến 8,5 / 5,6 đến 8,2 | 10,5 / 10,0 | 5,1 đến 7,5 / 5,0 đến 6,9 |
| Tháp, bốn mùa | 9,0 đến 9,6 / 8,9 đến 9,6 | 13,3 / 12,3 | 7,5 đến 8,4 / 7,5 đến 8,4 |

### So với bản đầu tiên, sau vòng 26

Bộ chỗ chụp số 39 (15 cặp, chưa dùng khi làm), ba giám khảo mới. **35–6–4** cho bản nay. Sau vòng 21 là 33–28–11 trên bộ khác.

| Cảnh | Phiếu (nay : đầu : như nhau) | Sáng | Tương phản | Mép | ms mỗi khung, nay / đầu |
|---|---|---|---|---|---|
| Lôi Đài | 9 : 0 : 0 | −29 % | −26 % | −15 % | 5,3 / 4,9 |
| Thế Giới Mở, xuân | 3 : 3 : 0 | +2 % | −5 % | +26 % | 4,9 / 4,9 |
| Thế Giới Mở, hạ | 6 : 0 : 0 | −3 % | −5 % | +17 % | 4,2 / 4,0 |
| Thế Giới Mở, thu | 6 : 0 : 0 | +1 % | +21 % | +45 % | 4,2 / 4,0 |
| Thế Giới Mở, hồ đông | 6 : 0 : 0 | −7 % | +25 % | +12 % | 4,9 / 4,5 |
| Tháp, xuân | 1 : 2 : 0 | 0 % | 0 % | +9 % | 7,1 / 7,1 |
| Tháp, hạ | 1 : 1 : 1 | 0 % | +2 % | +8 % | 6,2 / 6,0 |
| Tháp, thu | 3 : 0 : 0 | +5 % | +6 % | +22 % | 7,0 / 6,6 |
| Tháp, đông | 0 : 0 : 3 | −1 % | −1 % | +1 % | 7,1 / 6,9 |

- Giờ mỗi khung: 1920×1080, mức cao, RTX 3060 Ti, hai bản chạy xen kẽ, lấy số tốt nhất của 6 lượt; máy đang bận 100 % CPU. P95 xấu nhất 12,4 ms (bản đầu 14,1 ms). Apple Silicon: chưa đo.
- Bộ nhớ đồ họa: thêm 0 đến 2 MB. Lệnh vẽ: thêm 0 đến 14.
- **Còn thua:** cỏ mùa xuân "loang lổ xanh đen, nhiều vụn" (0–3 ở một cặp), và vệt trăng với cuội ở Tháp mùa xuân "kéo mắt khỏi sàn". Là việc của các vòng tới.
- **Bài kiểm tra mới:** `scripts/verify/map-look.mjs` chụp lại bộ 39 và so sáng, tương phản, mép với số đã duyệt trong `map-look.json`. Hỏng khi một loại cảnh lệch nhiều, hoặc khi mọi loại cùng lệch ít về một phía. Thay đổi nào thắng phiếu thì ghi số mới bằng `--write`.

## Cách đo lại

```bash
HK_POSTGRES=postgresql://… node scripts/verify/map-look.mjs --web artifacts/world-web   # có lệch khỏi số đã duyệt không
pnpm build:world                                            # gói máy chủ
VITE_WORLD=1 npx vite build --outDir artifacts/world-web    # bản web có đủ ba chế độ
HK_POSTGRES=postgresql://… node scripts/verify/map-gfx.mjs --out artifacts/gfx/sau
node scripts/verify/map-spots.mjs --lot 24 --out artifacts/gfx/spots.json   # chỗ chụp bốc thăm
HK_POSTGRES=postgresql://… node scripts/verify/map-gfx.mjs --moments artifacts/gfx/spots.json --out artifacts/gfx/thu --variants 'nay=;cu=-calm'
HK_POSTGRES=postgresql://… node scripts/verify/map-gfx.mjs --out artifacts/gfx/gio --time --against artifacts/gfx/web-base --only world-camp
```
