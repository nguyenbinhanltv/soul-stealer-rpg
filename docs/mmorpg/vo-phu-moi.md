# Võ phu: hiệu ứng dựng lại bằng mô phỏng

Ngày 31/12/2026. **Đã duyệt và chạy trên site từ tối 31/12/2026**, [PR 318](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/318), cờ `fist_real` mở cho mọi người chơi. Tắt thử trong một tab: thêm `?try=-fist_real` vào địa chỉ.

- Phim so sánh, 37 giây, trái là bản đang chạy, phải là bản mới: [vo-phu-moi.mp4](../../artifacts/vo-phu-moi.mp4)
- Ảnh: [đòn thường, Q, E](../concepts/skills/vo-phu-moi-1-don-thuong-q-e.jpg) · [R, F](../concepts/skills/vo-phu-moi-2-r-f.jpg) · [thế giới mở](../concepts/skills/vo-phu-moi-3-the-gioi-mo.jpg)

Bản này thay cho [concept "một ngụm khí"](vo-phu-concept.md), bản bị chê là nhựa.

## Vì sao bản trước nhìn nhựa

| Lỗi | Tìm được gì | Bản mới làm gì |
|---|---|---|
| Khói là mảng phẳng vẽ bằng công thức, viền cứng | Khói phát từ một khối tròn sẽ ra hình nấm trơn, nên cần nhiều tia nhỏ (tự thử trong Blender) | Mô phỏng chất lỏng thật, 14 đến 54 tia, mỗi tia một tốc độ và hướng |
| Hiệu ứng tự sáng, không ăn đèn của cảnh | Các game lớn lưu *ánh sáng* của khói, không lưu màu ([ví dụ của O3DE](https://docs.o3de.org/docs/learning-guide/tutorials/rendering/six-point-lighting-tutorial/)) | Mỗi khung bụi lưu độ mở và hướng sáng. Đèn của cảnh chiếu lên bụi, trời tuyết thì bụi ngả xanh |
| Vết nứt kiểu tổ ong | Đá thật vỡ thành mảnh trung bình bốn góc; kiểu tổ ong cho sáu góc ([PNAS 2020](https://ar5iv.arxiv.org/html/1912.04628)) | Cắt đôi phiến đá nhiều lần, mảnh nhỏ ở chỗ trúng đòn, mảnh lớn ở ngoài |
| Đá là khối tám mặt trơn | Mặt vỡ sáng và nhám hơn mặt cũ | Hộp đá cắt lệch, có thớ, mép mòn; rơi, nảy hai lần rồi nằm lại |
| Khối mực đen lấp hết | Trong phim Kiếm Lai, lực của cú đấm là mảnh mỏng, sống 12 đến 17 khung hình, tay luôn nhìn rõ (xem từng khung) | Bụi thoát ra **sau lưng** kẻ bị đánh. Mực chỉ là lõi tối trong bụi |

## Từng chiêu

| Chiêu | Nhìn thấy gì |
|---|---|
| Đòn 1, 2 | Gót chân lún đất, bụi xuyên ra sau lưng địch. Đòn 2 lớn hơn đòn 1 |
| Đòn 3 | Luồng bụi dài có lõi tối, sàn rách theo hướng đấm, đá văng, rồi thở ra |
| Q Song Kình | Cú một gần như im. Cú hai mới làm lực của cả hai thoát ra |
| E Hộ Thể | Mỗi đòn đỡ được làm đất dưới chân vỡ thêm. Khi bung, một bức tường bụi đi theo hướng đấm |
| R Địa Chấn | Sàn lún thành hố, đá nảy cao dần theo bốn nhịp, rồi đất trả lại bằng cột bụi và phiến đá |
| F Xuyên Tâm / Đẩy Sơn / Toàn Phong | Một đường thẳng / một bức tường / một vòng xoay có hai cánh tay bụi, không phải vòng tròn |

Giữ nguyên: động tác, khung trúng đòn, tầm đánh, sát thương, dấu đếm ngược của R. Đòn của đối thủ trong đấu trường không đổi, vì đó là cảnh báo. Trên mặt nước không vỡ đá mà bắn nước.

## Số đo (máy Mac này)

| | Đang chạy | Bản mới |
|---|---|---|
| Thời gian một khung, chất lượng cao, 8 địch, R | 7,7–7,8 ms | 7,6–7,9 ms |
| Như trên, chất lượng thấp | 3,8–3,9 ms | 3,8 ms |
| Số lần vẽ lúc nặng nhất trong Tháp | 73–77 | 72–77 |
| Tải thêm, chỉ khi chơi Võ phu | 0 | 1,8 MB |

Khung đầu tiên có đòn mới tốn 23 ms một lần, bản cũ là 13 ms.

## Chưa làm

- Chưa thử trên điện thoại thật. Bộ nhớ ảnh khoảng 54 MB ở mức cao và một phần tư ở mức thấp (tính ra, chưa đo).
- Trên đất của thế giới mở, vết nứt vẫn giống phiến đá hơn là đất nứt.
- Chưa có âm thanh riêng. Động tác vẫn tạm dừng chờ nhân vật mới.

## Ghi chép

- Nghiên cứu, có nguồn: `artifacts/research/research_notes/Vo phu rebuild/` (khói và mực, cú đấm nặng, đất đá).
- Mã: `src/render/worldHeavy.ts`, `src/render/vfx/heavy/`, `smoke.ts`, `broken.ts`, `rocks.ts`. Công thức mô phỏng: `scripts/blender/heavy/`, dựng lại bằng một lệnh.
