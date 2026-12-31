# Trận sư: trận pháp khắc vào đất

Ngày 31/12/2026. **Đã dựng xong trong game, cờ `seal_real` đang đóng, chờ bạn duyệt.** Người chơi chưa thấy gì khác.

- Phim so sánh, 33 giây, trái là bản đang chạy, phải là bản mới: [tran-su-moi.mp4](../../artifacts/tran-su-moi.mp4)
- Ảnh: [đòn thường, E](../concepts/skills/tran-su-moi-1-don-thuong-e.jpg) · [Q, R, F](../concepts/skills/tran-su-moi-2-q-r-f.jpg) · [thế giới mở](../concepts/skills/tran-su-moi-3-the-gioi-mo.jpg)
- Tự xem trên máy: mở nhánh `feat/tran-su-real`, thêm `?try=seal_real` vào địa chỉ.

## Vì sao bản đang chạy nhìn giống giao diện

| Lỗi | Tìm được gì | Bản mới làm gì |
|---|---|---|
| Trận là nét sáng vẽ lơ lửng trên sàn | Trận đẹp là chỗ mà **đất đã đổi**: có rãnh, có bậc, có phiến đá dời chỗ. Ánh sáng chỉ làm lộ ra chỗ đổi đó | Vòng trận là rãnh khắc sâu vào đá, có bóng và mép mòn. Tắt hết ánh sáng vẫn đọc được |
| Nét nào cũng dày bằng nhau, sáng bằng nhau | Rãnh sáng thật có chỗ rộng chỗ hẹp, phần lớn mặt trận tối | Ánh ngọc nằm dưới đáy rãnh như nước, chỗ loang chỗ tắt. Nét nhỏ chỉ tối, không phát sáng |
| Ánh sáng và vật tắt cùng lúc | Ánh sáng sống 12 đến 30 khung, vết trên đất sống 60 đến 120 khung | Sáng tắt trước, rãnh và mực còn lại rồi mới mờ |
| Mực là mảng phẳng | Gần nhất với Trận sư là lớp Artist của Lost Ark: mực gần đen, chỉ có hai ba vệt sáng gãy, mép rách | Mực mô phỏng chất lỏng, thân đen, vệt ướt chỉ có lúc mới bắn ra rồi khô |
| Tâm R đầy vạch trắng xoay | Từ góc nhìn của game chỉ chênh lệch cao thấp lớn mới thấy rõ | Mười hai phiến đá cao dựng lên theo trống |

## Từng chiêu

| Chiêu | Nhìn thấy gì |
|---|---|
| Đòn 1, 2 | Một vệt mực quét, rồi một vệt đâm |
| Đòn 3 | Con dấu ấn xuống: mặt đất hằn hình, mảnh đá quanh đó nảy lên |
| Đòn thẳng, đòn toả | Mực phóng thành luồng về trước, hoặc bắn ra năm phía |
| E Họa Trận | Rãnh được khắc dần theo bút, đá mọc lên ở viền. Khép vòng thì ánh sáng chạy từ tâm ra |
| Trận đang giữ | Mỗi nhịp, vòng trong xoay một nấc rồi dừng, một phần đá viền thụt xuống. Đá còn bao nhiêu là thời gian còn bấy nhiêu |
| Q Di Trận | Người tan thành mực, trận cũ còn vết, trận mới hiện ở chỗ kia |
| R Đại Trận | Ba phiến đá dựng lên theo mỗi tiếng trống, đủ mười hai. Đòn giáng thì đá bị đóng xuống, mực vọt lên quanh viền |
| F Khai Trận | Ánh sáng rút hết về tâm, bốn khung hình im lặng, rồi đất nảy từ tâm ra viền. Càng nhiều nhịp còn lại, mực vọt càng cao |

Ba hệ vẫn phân biệt được: phong là sương xoáy, lôi là tia sét có nhánh đánh xuống, thạch là đất nảy và ánh xanh lục.

Giữ nguyên: động tác, khung trúng đòn, tầm đánh, sát thương, số nhịp. Không có chữ hay quẻ. Không dùng đỏ, cam, vàng. Cảnh báo của địch luôn nằm trên. Trận của đối thủ và đồng đội không đổi.

## Số đo (máy Mac này)

| | Đang chạy | Bản mới |
|---|---|---|
| Thời gian một khung, chất lượng cao, 8 địch, R | 7,9 ms | 7,9–8,0 ms |
| Như trên, chất lượng thấp | 4,5 ms | 4,2 ms |
| Số lần vẽ lúc nặng nhất, 1 địch, R và F | 81 và 77 | 79 và 78 |
| Tải thêm, chỉ khi chơi Trận sư | 0 | 1,1 MB |

Đã xem ở: ba hệ, tuyết, chất lượng thấp, 9 địch cùng cảnh báo đỏ, chế độ giảm chuyển động, thế giới mở.

Kiểm thử: 4.595 bài đạt, 5 bài lỗi. Bốn bài về cách viết ngày giờ vốn đã lỗi trên máy này. Bài thứ năm là hàng chờ đấu trường, lúc đạt lúc lỗi, không liên quan đến hiệu ứng.

## Chưa làm

- Chưa thử trên điện thoại thật. Bộ nhớ ảnh khoảng 45 MB ở mức cao và một phần tư ở mức thấp (tính ra, chưa đo).
- Vài giây đầu khi ảnh chưa tải xong, chiêu vẫn hiện như bản cũ.
- Chưa có âm thanh riêng. Động tác vẫn tạm dừng chờ nhân vật mới.

## Ghi chép

- Nghiên cứu, có nguồn: `artifacts/research/research_notes/Tran su rebuild/` (trận pháp trong phim và game, ánh sáng trong rãnh, mực ướt). Hai kỹ thuật chính: [khắc nổi trên mặt phẳng](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-18-relaxed-cone-stepping-relief-mapping) và [bề mặt ướt](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/).
- Mã: `src/render/worldArrays.ts`, `src/render/vfx/array/`, `plates.ts`, `stones.ts`, `thunder.ts`, `smoke.ts`. Công thức mô phỏng: `scripts/blender/array/`, dựng lại bằng một lệnh, khoảng 15 phút.
