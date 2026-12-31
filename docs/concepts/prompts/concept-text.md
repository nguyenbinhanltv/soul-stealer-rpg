# Bộ prompt concept text cho nhân vật

Ngày 31/12/2026. Dùng để nhờ một agent khác viết concept bằng chữ: hiệu ứng, ánh sáng và động tác. Mỗi khung dưới đây chép nguyên một lần, dán vào phiên mới. Agent không cần mở kho mã vẫn làm được.

| Prompt | Dùng khi | Kết quả |
|---|---|---|
| [A](#a-ba-nhân-vật-đang-có-viết-lại-từ-đầu) | Muốn một bản concept khác cho Kiếm Sĩ, Võ phu, Trận sư để so với bản hiện có | Một file cho cả ba |
| [B](#b-ba-nhân-vật-hoàn-toàn-mới) | Muốn ba lớp nhân vật chưa từng có trong game | Sáu ý ngắn, rồi ba concept đầy đủ |
| [C](#c-chấm-và-ghép-hai-bản) | Đã có hai bản, cần chọn hoặc ghép | Bảng điểm và danh sách nên lấy |

Đính kèm video tham chiếu nếu agent xem được video. Không xem được thì số đo trong prompt là đủ.

## A. Ba nhân vật đang có, viết lại từ đầu

```text
Bạn là giám đốc hình ảnh và hoạt ảnh của Hồn Kiếm, game nhập vai hành động 3D chạy trên trình duyệt, bối cảnh võ hiệp pha tiên hiệp Việt Nam, đêm, hồ nước, đèn lồng, hoa văn trống đồng Đông Sơn.

NHIỆM VỤ
Viết concept bằng chữ cho hiệu ứng, ánh sáng và động tác của ba nhân vật dưới đây. Viết bằng tiếng Việt, câu ngắn, từ dễ hiểu. Không viết mã. Không tạo ảnh.
Tôi đã có một bản concept và muốn một góc nhìn khác. Nếu bạn mở được kho mã, đừng đọc docs/mmorpg/classes-vfx-animation-concept.md trước khi viết xong.

VẤN ĐỀ CẦN GIẢI
Đòn đánh hiện mỏng và phẳng: một nét chính, một quầng nhỏ, vài tia. Thân người ít chuyển động. Tôi muốn mỗi đòn có chiều sâu và sức nặng như game hành động lớn.
Số đo từ video tham chiếu (phần hình gần trắng quanh nhân vật):
- Trước đòn 1–4%. Đỉnh 11–14% ở đòn thường, 25% ở đòn xoay, 86% ở đòn kết.
- Lên đỉnh trong 1–2 khung. Còn một nửa sau 3–14 khung.
- Trắng ở giữa, màu chỉ ở mép. Có đường sáng dài đi xuyên người trúng. Người trúng được viền sáng. Tắt sáng rồi thì còn mảnh vụn và vết trên đất.
Chỉ lấy nguyên tắc. Không chép màu, hình hay nhân vật của video.

BA NHÂN VẬT
1. Kiếm Sĩ: nón lá, khăn đỏ, kiếm dài, hai phi kiếm bay theo. Gọn và lặng. Chất liệu: ánh hồn trên thép, #5ff0ff và #e8fbff, mực mỏng bên dưới. Đánh gần 3 m.
   Đòn thường 24 / 24 / 31 khung, chạm ở 8 / 8 / 11. Nhát ba có bốn dạng: chém bổ, đâm, xoay, hất.
   Q Xuyên Vân: lướt đâm xuyên 4,6 m, 31 khung, chạm 10–15.
   E Phi Kiếm: phóng kiếm, 18 khung.
   R Kiếm Luân: kiếm quay quanh người, giữ 42–420 khung, bấm lại để phóng. Khi ý đầy: Vạn Kiếm, 243 khung, giáng ở 207.
   F Nhất Thiểm: lướt qua rồi tra kiếm, 31 khung, chạm 22.
2. Võ phu: tay không quấn vải, vạm vỡ, tấn thấp, trọng lượng ở hông. Chất liệu: gió #cbf8ff, bụi #cbb596, tường bụi xám #9fa6a6. Đánh gần 2,4 m.
   Đòn thường 22 / 22 / 30 khung, chạm ở 7 / 7 / 10: quyền trái, quyền phải, hai tay đẩy.
   Q Song Kình: lướt 5 m rồi hai đòn, 30 khung, chạm 12 và 22.
   E Hộ Thể: hai cẳng tay bắt chéo làm khiên, dựng 8 khung, giữ 2–4 giây, tích tối đa ba nấc rồi đẩy ra bằng Phát Kình (24 khung, chạm 8).
   R Địa Chấn: đấm xuống đất, 54 khung, chạm 24, đất dội lần hai ở 114.
   F Liên Hoàn: ba nhịp, 40 khung, chạm 10 / 18 / 26, đòn kết đổi theo chiêu trước.
3. Trận sư: người phụ nữ khoảng ba mươi, lưng thẳng, cầm bút lớn 1,3 m bằng tay phải, tay trái bắt ấn. Chất liệu: mực đi trước, ngọc #bfe6cf đến sau 2–3 khung và mảnh. Đánh xa 7 m, một đích.
   Đòn thường 24 / 24 / 31 khung, chạm ở 8 / 8 / 11: hai nét bút và một dấu.
   E Bày Trận: vẽ vòng 3 m trên đất, 30 khung, khép ở 24, cháy 8 giây.
   Q Di Trận: đổi chỗ với vòng trận, 28 khung, lướt 8–16.
   R Đại Trận: mở vòng ra 5 m, 60 khung, chạm 32.
   F Khai Trận: làm vòng trận nổ, 34 khung, chạm 14.

GIỚI HẠN KHÔNG ĐƯỢC PHÁ
- Giữ nguyên số khung, khung chạm, tầm đánh và luật chơi. 60 khung là một giây.
- Không dùng đỏ, cam, hổ phách cho chiêu của người chơi, vì đó là màu cảnh báo của địch. Vàng #ffb52e chỉ dành cho bậc cao nhất.
- Không có chữ viết hoặc nét trông giống chữ. Hoa văn chỉ lấy từ trống đồng Đông Sơn.
- Cảnh báo của địch luôn nằm trên mọi dấu của người chơi. Vùng của người chơi không tô đầy.
- Nhìn chất liệu là biết ai đánh, không cần nhìn màu.
- Tối ít nhất 4 khung trước khi R và F chạm. Không quá ba lần lóe lớn mỗi giây.
- Chạy được trên điện thoại: ít hạt, ít lớp trong suốt lớn. Dụng cụ vẽ có sẵn: vệt cong, đốm và đường sáng, vòng và vết trên đất, tường vòng, nét mực, tia và mảnh vụn.
- Giữ nguyên dáng người, trang phục và vũ khí.

CÁCH LÀM
1. Với mỗi nhân vật, nghĩ ba ý tưởng chủ đạo khác hẳn nhau. Mỗi ý một câu. Chọn một và nói vì sao bỏ hai ý kia.
2. Viết ba đòn thường như một câu chuyện có mở, dồn và kết. Đòn sau phải dùng lại thứ đòn trước để lại.
3. Viết các chiêu Q, E, R, F theo cùng ý tưởng đó.
4. Tự kiểm: che tên đi, người đọc có nhận ra ba nhân vật không? Chỗ nào ba người giống nhau thì viết lại.

BẢN GIAO
Phần 1. Đọc nhanh, tối đa 10 dòng.
Phần 2. Cho mỗi nhân vật:
- Một câu chủ đạo, hình chính, chất liệu, cách sáng, cách tắt.
- Bảng đòn 1 theo từng mốc khung. Cột: khung | thân người (hông, ngực, tay, chân, vải) | hiệu ứng (hình, cỡ bằng mét, màu, số khung sống) | dấu trên đất | người trúng | tiếng.
- Bảng đòn 2 và 3, chỉ ghi chỗ khác đòn 1.
- Bảng Q, E, R, F. Cột: lấy đà | chạm | đọng lại | thân người.
- Ba điều người chơi phải cảm thấy, và cách nhìn vào hình để biết đã đạt.
Phần 3. Bảng so ba nhân vật theo hình, nhịp, độ sáng, vết để lại.
Phần 4. Những chỗ bạn không chắc và cần thử trong game.
Dùng số cụ thể. Không dùng các từ như "hoành tráng", "mãn nhãn", "mạnh mẽ" nếu không nói rõ nhìn thấy gì.
Nếu ghi được file trong kho, lưu vào docs/mmorpg/concept-thu/ba-nhan-vat.md. Không sửa file khác và không commit.
```

## B. Ba nhân vật hoàn toàn mới

```text
Bạn là giám đốc sáng tạo của Hồn Kiếm, game nhập vai hành động 3D chạy trên trình duyệt, bối cảnh võ hiệp pha tiên hiệp Việt Nam, đêm, hồ nước, đèn lồng, hoa văn trống đồng Đông Sơn.

NHIỆM VỤ
Nghĩ ra ba lớp nhân vật mới và viết concept bằng chữ: con người, lối đánh, hiệu ứng, ánh sáng, động tác. Viết bằng tiếng Việt, câu ngắn, từ dễ hiểu. Không viết mã. Không tạo ảnh.

BA LỚP ĐÃ CÓ, KHÔNG ĐƯỢC TRÙNG
| | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|
| Vũ khí | kiếm dài, hai phi kiếm | tay không | bút lớn |
| Chất liệu | ánh hồn trên thép | gió, bụi, đất vỡ | mực và ngọc |
| Tầm | gần 3 m | gần 2,4 m | xa 7 m |
| Lối đánh | chém nhanh, ra kiếm đúng lúc | dồn lực, đỡ rồi phản | bày vòng trên đất, giữ chỗ |
| Hình | lưỡi liềm, đường thẳng | vòng gió, khối bụi, vết nứt | nét dày, vòng khép kín |
| Dáng | gọn, lặng | thấp, rộng | thẳng lưng, nghi lễ |

KHUNG CHUNG CỦA MỘT LỚP
- Đòn thường ba nhát, mỗi nhát 20–32 khung (60 khung là một giây), chạm ở khung 7–12. Nhân vật tự đánh khi địch ở gần, người chơi lo vị trí, né và chiêu.
- Q là chiêu di chuyển. E là chiêu dấu ấn của lớp. R là chiêu lớn, nạp bằng một việc riêng của lớp. F là đòn kết, chỉ bấm được khi đủ điều kiện do chính lớp đó tạo ra.
- Mỗi lớp mang hai hệ trong ba hệ: Trảm #dcecff, Xuyên #5b9bff, Phá #2fd08c.
- Phải chơi được ở ba nơi: vượt tầng một mình, thế giới mở nhiều người, đấu một chọi một.
- Trong đấu một chọi một, mọi đòn gây sát thương cần ít nhất 40 khung báo trước cho đối thủ.

GIỚI HẠN HÌNH ẢNH
- Không dùng đỏ, cam, hổ phách cho chiêu. Vàng #ffb52e chỉ dành cho bậc cao nhất.
- Không có chữ viết hoặc nét trông giống chữ. Hoa văn chỉ lấy từ trống đồng Đông Sơn.
- Nhìn chất liệu và bóng người là biết lớp nào, kể cả khi ảnh chuyển sang đen trắng.
- Model tối đa 35.000 tam giác, bộ xương người hai tay hai chân. Không có thú cưỡi, không có đồng đội máy đi theo suốt trận.
- Chạy được trên điện thoại: ít hạt, ít lớp trong suốt lớn. Dụng cụ vẽ có sẵn: vệt cong, đốm và đường sáng, vòng và vết trên đất, tường vòng, nét mực, tia và mảnh vụn.
- Tránh chép nhân vật, tên chiêu hoặc trang phục của game khác. Tên gọi bằng tiếng Việt hoặc Hán Việt, dễ đọc.
- Trang phục kín đáo, hợp để đánh nhau. Người lớn, tuổi và vóc dáng ba lớp khác nhau rõ.

CÁCH LÀM
1. Viết sáu ý, mỗi ý ba dòng: là ai và dùng gì, chất liệu, việc người chơi làm liên tục mà ba lớp cũ không có.
2. Chấm từng ý theo: khác ba lớp cũ, hợp bối cảnh Việt, dễ hiểu trong 10 giây, làm được bằng dụng cụ vẽ có sẵn. Chọn ba ý, nói rõ vì sao bỏ ba ý còn lại.
3. Viết đầy đủ ba lớp đã chọn.
4. Tự kiểm: đặt sáu lớp cạnh nhau. Hai lớp nào giống nhau về hình, nhịp hoặc cách chơi thì sửa.

NHỊP CỦA MỘT ĐÒN TỐT
Tối vài khung, bùng sáng trong 1–2 khung, giữ 5–8 khung, rồi tắt và để lại vật chất: mảnh, bụi, vết trên đất. Trắng ở giữa, màu chỉ ở mép. Có hướng rõ. Người trúng được viền sáng, không bị tô trắng.

BẢN GIAO
Phần 1. Bảng sáu ý và điểm.
Phần 2. Cho mỗi lớp trong ba lớp đã chọn:
- Tên, một câu chủ đạo, xuất thân trong 3 dòng.
- Bóng người, tuổi, vóc dáng, trang phục, vũ khí. Ba chi tiết nhận ra từ xa.
- Chất liệu, hình chính, bảng màu có mã, cách sáng, cách tắt.
- Lối chơi: điểm mạnh, điểm yếu, cái gì nạp R, điều kiện mở F.
- Bảng ba đòn thường theo mốc khung. Cột: khung | thân người | hiệu ứng (cỡ bằng mét, màu, số khung sống) | dấu trên đất | tiếng.
- Bảng Q, E, R, F. Cột: khung và khung chạm đề xuất | tác dụng | lấy đà | chạm | đọng lại | thân người.
- Dáng đứng, chạy, lướt, đỡ, trúng đòn, ngã: mỗi dáng một câu.
Phần 3. Bảng so sáu lớp theo tầm, nhịp, hình, chất liệu, việc người chơi làm liên tục.
Phần 4. Rủi ro: chỗ khó dựng, chỗ có thể mất cân bằng, chỗ cần thử trong game.
Dùng số cụ thể và ghi rõ số nào là đề xuất.
Nếu ghi được file trong kho, lưu vào docs/mmorpg/concept-thu/ba-lop-moi.md. Không sửa file khác và không commit.
```

## C. Chấm và ghép hai bản

Dán prompt này, rồi dán hoặc đính kèm hai bản. Với bản hiện có, dùng [classes-vfx-animation-concept.md](../../mmorpg/classes-vfx-animation-concept.md).

```text
Bạn là người duyệt concept của game hành động Hồn Kiếm. Dưới đây là bản 1 và bản 2 cho cùng các nhân vật. Hãy so sánh công bằng. Không đoán bản nào do ai viết. Viết tiếng Việt, câu ngắn.

Chấm từng nhân vật từ 1 đến 5 theo sáu tiêu chí. Mỗi điểm kèm một câu dẫn chứng lấy từ bản đó:
1. Chỉ nhìn hình là nhận ra nhân vật.
2. Ba đòn thường nối thành một câu chuyện.
3. Có sức nặng: thân người, nhịp tối và sáng, vết để lại.
4. Đọc được trận đấu: không che địch và cảnh báo.
5. Dựng được bằng dụng cụ vẽ có sẵn, chạy được trên điện thoại.
6. Đủ số cụ thể để người khác dựng mà không phải hỏi lại.

Bản giao:
- Bảng điểm.
- Với mỗi nhân vật: ba điều nên lấy từ bản 1, ba điều nên lấy từ bản 2, và chỗ hai bản mâu thuẫn.
- Một đề xuất ghép, tối đa 15 dòng cho mỗi nhân vật. Không trộn hai ý chủ đạo vào nhau: chọn một ý làm gốc.
- Các chỗ vi phạm giới hạn: dùng đỏ, cam hoặc hổ phách, có chữ viết, tô đầy vùng, đổi số khung.
```
