# Gu của chiêu

Đọc cùng `TASTE.md` chung. Phần "Đã chốt" là lời chủ game hoặc luật đã có trong kho. Vòng lặp chỉ ghi thêm vào "Đã học được".

## Tóm tắt cho giám khảo

Game tiên hiệp, tranh thủy mặc, nhìn chếch từ trên cao. Chiêu là **nét bút**: ngoài có mực, trong có ánh sáng, đuôi nét khô và tẽ. Mỗi đòn có một lúc sáng nhất rất ngắn đúng khi trúng, rồi tắt nhanh và để lại dấu. Người chơi, quái và dấu đỏ báo đòn luôn nhìn thấy được.

Hai cách hỏng, cả hai đều thua:

- **Chói:** mảng trắng che người, hào quang tròn mềm, hạt khắp nơi, chớp liên tục.
- **Nhạt:** chỉ có bụi hoặc nét mảnh, không thấy trúng vào đâu, phủ sương xám.

## Đã chốt

- "Giữ phong cách này" (1/1/2027, về bản thử ánh sáng của Võ phu và Trận sư, PR 344 và 354). Đó là phong cách gốc của cả vòng lặp.
- "Đưa hết hiệu ứng mới vào tất cả tính năng của game đi." (1/1/2027)
- "Có, tất cả hiệu ứng từ tháp lẫn thế giới mở phải đồng bộ nhau" (1/1/2027)
- Chiêu Q không phải là áp sát. Ba Q mới có ở cả ba chế độ (PR 370).
- Không đỏ, cam hay hổ phách trên chiêu người chơi, vì đỏ son `#ff3a1f` chỉ dành cho nguy hiểm. Ngoại lệ: đồng ấm của Võ phu, chỉ ở trên không, tối đa 6 khung, không bao giờ trên đất.
- Vàng `#ffb52e` chỉ cho bậc cuối.
- Hoa văn từ trống đồng Đông Sơn. Không chữ Hán, không chữ Nhật.
- Quái chết là mực, tro và một sợi hồn. Không máu.
- Dấu báo đòn nằm trên mọi lớp mực và ánh sáng.

## Mỗi lớp một chất

| Lớp | Một câu | Màu | Hình riêng |
|---|---|---|---|
| Kiếm Sĩ | Trăng ở lại sau khi kiếm đã về bao | nguyệt `#8fe6f5`, xà cừ `#d9b8ff` ở nét mảnh bên trong | liềm hai nét, sợi chỉ, khoảng lặng |
| Võ phu | Lấy thân làm trống. Đồng nóng, lôi lạnh | đồng `#ffd9a0`, lôi `#9a8cff`, bụi `#cbb596` | hoa nhiều cánh như ngôi sao mặt trống, tia gãy |
| Trận sư | Bút chạm nhẹ, đất trời trả lời | Phong `#7fe8c6`, Lôi `#8db8ff`, Thạch `#b9e36b` | ấn vuông, xoáy rỗng, cột gãy, trụ đá |

Ba hệ của Trận sư phải phân biệt được cả khi đổi sang ảnh xám.

## Năm nhịp của một đòn

| Nhịp | Dài | Việc của nó |
|---|---|---|
| Gom | tới sát khung trúng, đòn càng nặng càng lâu | Hút vào, tối đi, báo hướng |
| Chớp | 1–2 khung | Lõi trắng nhỏ ở **đúng chỗ trúng** |
| Nổ | 6–12 khung, đủ cỡ ngay khung đầu | Hình và màu của chiêu. Mỗi địch một dấu riêng |
| Dư | 15–50 khung | Mảnh, khói, bụi. Mờ nhanh để không che người |
| Dấu | 0,5–1 giây, dài hơn nếu chiêu còn tác dụng | Vết trên đất nói chiêu vừa ở đâu |

Ghi nhớ khi làm:

- Một ý rõ cho mỗi cú trúng, thay vì năm ý chồng nhau. Thêm một thứ thì thử bớt một thứ.
- Vệt sáng không to hơn thân người nó đánh, trừ chiêu cuối.
- Hụt phải khác trúng. Cú ba phải khác cú một. Nhánh dài phải khác nhánh quét.
- Chừa một lỗ tối quanh người khi chiêu trùm lên họ.
- Đông quái thì nhiều dấu nhỏ, không phải một quầng to.
- Có bản máy yếu (bỏ lớp phụ) và bản giảm chớp (bỏ lõi trắng) cho mọi thứ thêm vào.

Ý tưởng chi tiết từng chiêu, có số khung: `artifacts/nang-cap-chieu/nang-cap-chieu.md`. Đó là đề xuất, chưa phải quyết định; phần nào làm thì vẫn qua phiếu.

## Chưa chốt: đừng tự quyết

- Chiêu của đối thủ có được sáng như của mình không.
- Ảnh nào là "đúng gu". Tạm dùng `docs/images/{issen,dragon,book}.jpg` để nhận ra chất của game.

## Đã học được

Mỗi dòng: ngày, vòng, điều đã thử, số phiếu, ảnh.

- 2/1/2027, vòng 1: vật bay phải **tới nơi đúng lúc trúng**; bay tới sau khi địch đã trắng lên là lỗi ai cũng thấy. 5–1 ở Võ Đài, cả ba giám khảo chắc chắn. `artifacts/vfx/vong/1`
- 2/1/2027, vòng 1: vật bay cần một cạnh sáng mảnh đi trước, vệt mực theo sau. 12–0–6 ở Thế Giới Mở, nhưng ai cũng ghi "ít chắc": chỉ khác một khung.
- 2/1/2027, vòng 2: **mực tối đi sau lưng địch theo hướng đòn** thay cho bụi xám. 18–0 ở Tháp và Thế Giới Mở, cả ba giám khảo chắc chắn. Đây là cách đáng tin nhất tới nay để một đòn "ra chất mực". `artifacts/vfx/vong/2`
- 2/1/2027, vòng 2: bóng mực nhiều cánh to phía sau thì giống lá cây. Mực phải có hướng và đuôi tẽ.
- 2/1/2027, vòng 4: **người bị đánh không bao giờ được thành mảng trắng**; viền sáng và một vết chém đọc tốt hơn. 6–0 ở Kiếm Luân, cả ba chắc chắn.
- 2/1/2027, vòng 4: đòn lặp lại y hệt thì đọc như một đòn; đổi phía hoặc đổi dấu là đủ để thành đòn mới. 16–0–2.
- 2/1/2027, vòng 16 và 18: **Kiếm Sĩ dùng cọ khô chỉ cho mực**; ánh sáng của lớp này chỉ là sợi. Một nét bút rộng dưới lưỡi chém: 39–0. `tests/world/hands.test.ts` giữ luật này.
- 2/1/2027, vòng 17 và 20: trên đá Võ Đài và cỏ tối, **mực chỉ đọc được khi mép nét sáng lên lúc còn mới** rồi nguội (`seams` khoảng 1,6, `cools` khoảng 2,4). Cùng cảnh: 1–2 khi không có, 3–0 khi có.
- 2/1/2027, vòng 17: thắng vòng liền trước chưa chắc thắng trang thật. Kiếm Luân 9–0 ở vòng 14 rồi thua trang thật 0–3, vì vết trúng quá mảnh.
- 2/1/2027, vòng 20: **bớt ánh sáng thì mực phải gánh**. Bỏ năm tia sét mà không thêm mực thì nhìn yếu hẳn; thêm nét rộng và vết tóe thì 18–0.
