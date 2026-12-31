# Hồn Kiếm · Bến Đèn II

[Mở bản mẫu](../../artifacts/hub-design-v2/index.html) · [TARAE và Hub II](../../artifacts/hub-design-v2/proof/reference-vs-hub.jpg) · [Chiến đấu và tu luyện](../../artifacts/hub-design-v2/proof/study.jpg) · [Game gốc và Hub II](../../artifacts/hub-design-v2/proof/before-after.jpg)

**Chọn giao diện có bản đồ tròn làm mặc định.** Người chơi nhìn sang phải để biết đi đâu, nhìn xuống trái để biết có thể trụ được bao lâu. Khi địch vung đòn, vùng dưới chân nhân vật dành cho dấu báo đòn. Huy hiệu lấy từ nhân vật Hồn Kiếm. Vòng đồng, đèn, tre, nền đá và ba lớp nhân vật đều của dự án.

[Yêu cầu thiết kế](hub-master-prompt.md) · [Hồ sơ thiết kế ban đầu, dữ liệu gốc và tiêu chí H0–H4](hub-design.md)

## Thử ngay

Giải nén cả thư mục, mở `index.html` trong trình duyệt có WebGL 2. Chọn **Chơi 3D** hoặc mở một cảnh trong danh sách phía trên. Dùng ⛶ để ẩn hoặc hiện thanh điều khiển. Trên máy tính, đổi sang **Điện thoại · 844** để xem bố cục ngang. Thiết bị cảm ứng dùng kích thước cửa sổ khi ẩn thanh điều khiển.

- **Dạo Bến Đèn** cho phép đi bằng WASD, phím mũi tên hay cần bên trái. Nhấn R hoặc bản đồ tròn, ghim Vong Thuyền, chọn nút đi tới. Đổi hướng hoặc nhấn dừng để lấy lại điều khiển.
- **Đánh Bãi trúc** và **Đấu Thạch Vệ** cho thử đòn đánh, lướt và chiêu lớp. J nối đòn hoặc đỡ đúng nhịp, E dùng chiêu, Space lướt, F bật hoặc tắt tự đánh. Chuyển giữa Kiếm tu, Võ phu và Trận sư ở thanh dưới sẽ bắt đầu lại cảnh. Khi mở bảng, trận vẫn tiếp diễn.
- **Q** mở Trang bị, **X** mở Đồng hành, **C** tương tác, **Esc** lùi. Chạm chân dung để xem nhân vật. Trong **Võ kỹ → Mạch tu luyện → Xem chỉ số**, thử nhấn tên chiêu và HP tối đa. Nút Quay lại giữ trang cũ. Nút Về trận thoát cả chồng bảng.
- **TARAE** mở một trong chín ảnh từ video kèm thời điểm, ưu tiên ảnh ứng với bảng đang xem. Trong các [cặp khung hình](../../artifacts/hub-design-v2/proof/reference-vs-hub.html) và [cặp tu luyện](../../artifacts/hub-design-v2/proof/study.html), bấm ảnh trái để phóng to, ảnh phải để vào cảnh Hồn Kiếm.
- **Thoát 3D** về tình huống mô phỏng. Dùng nút sáng phía dưới để đi hết 11 bước, từ mở bản đồ, nhận lời mời, xem đồ, thoát hiểm đến kiểm tra nhật ký. **Game gốc** và **So sánh** đặt lại tình huống và dùng ảnh đã chụp. Kéo đường chia để đối chiếu. Nếu thiếu ảnh đúng lớp, cỡ hoặc cảnh, bộ chọn trở về cặp có sẵn. Các bảng mới dùng cảnh nền gần nhất.

Đó là phím của bản thử. Trong game, từ 31/12/2026 Q, E, R, F là bốn chiêu, T tự đánh, B mở Phổ, G bản đồ, H Đồng hành, C tương tác ([bảng đầy đủ](hub-implementation.md#cách-chơi)). Trước đó game dùng gần giống bản thử.

## Từ hai video đến giao diện

Video người dùng cung cấp là bản Gamescom dài 08:33, mã `rd0Qm6B6j2g`. Các mốc dưới đây thuộc bản này. Nghiên cứu trước đó dùng [video 51:37](https://www.youtube.com/watch?v=1MTbqojrRVw). Đọc [đối chiếu đã hiệu chỉnh](https://github.com/nguyenbinhanltv/soul-stealer-rpg/blob/76550f4/docs/mmorpg/tarae-evidence.md), [ghi chép giao diện](https://github.com/nguyenbinhanltv/soul-stealer-rpg/blob/76550f4/docs/mmorpg/tarae/notes/u-interface.md) và [luật chiến đấu](https://github.com/nguyenbinhanltv/soul-stealer-rpg/blob/76550f4/docs/mmorpg/tarae/notes/p-combat.md) cùng nhau. Mốc 8,7% của UI-01 là ước tính theo khung video dài, không phải chỉ tiêu cho mọi màn hình.

| Hình trong Gamescom | Áp dụng vào Hồn Kiếm |
| --- | --- |
| [00:43](../../artifacts/hub-design-v2/reference/43.jpg) · cột chiêu | [Võ kỹ](../../artifacts/hub-design-v2/proof/pc-skills.jpg) cho xem đánh, đỡ, chiêu lớp và lướt. Chọn cột để xem cách dùng. |
| [00:49](../../artifacts/hub-design-v2/reference/49.jpg) và [00:53](../../artifacts/hub-design-v2/reference/53.jpg) · các mốc nối nhau | [Mạch tu luyện](../../artifacts/hub-design-v2/proof/pc-traits.jpg) tách mốc đã đạt và điều kiện còn thiếu. Ghim Bia đá để đi tiếp. |
| [00:58](../../artifacts/hub-design-v2/reference/58.jpg) · vòng điểm tăng chỉ số | [Chỉ số nhân vật](../../artifacts/hub-design-v2/proof/pc-orb.jpg) nối trực tiếp về trang bị, võ kỹ và tu vi. Bản thử chỉ tra cứu, chưa có thao tác tiêu điểm. |
| [01:13](../../artifacts/hub-design-v2/reference/73.jpg) · trận thường | [Bãi trúc](../../artifacts/hub-design-v2/proof/pc-cast.jpg) dùng thanh mục tiêu ngắn ở giữa phía trên. Chọn theo mã địch và khoảng cách, giữ mục tiêu cũ khi hai đối thủ ở gần như nhau. Tránh phủ số sát thương lên sàn. |
| [01:33](../../artifacts/hub-design-v2/reference/93.jpg) · tương tác tại vật mốc | [Bia đá](../../artifacts/hub-design-v2/proof/pc-altar.jpg) mở bên trái trên desktop để vẫn thấy bia. Các bảng trang bị quay về bên phải và giữ HP ở mép đối diện. |
| [01:43](../../artifacts/hub-design-v2/reference/103.jpg) · chỉ dẫn sự kiện | [Quỷ Môn](../../artifacts/hub-design-v2/proof/pc-gate.jpg) đặt mục tiêu sát bản đồ. Thanh sự kiện và thanh sinh lực có cách đọc riêng. |
| [02:23](../../artifacts/hub-design-v2/reference/143.jpg) · nhận diện lớp | Giữ vị trí phím và thay huy hiệu, hình chiêu, tên chiêu và hồi chiêu theo lớp. [Trận sư trên điện thoại](../../artifacts/hub-design-v2/proof/phone-keeper-seal.jpg) có bốn nút dưới ngón cái. |
| [03:01](../../artifacts/hub-design-v2/reference/181.jpg) · thủ lĩnh | [Thạch Vệ](../../artifacts/hub-design-v2/proof/pc-keeper-sword.jpg) dùng thanh máu dài hơn. Với [hai thủ lĩnh](../../artifacts/hub-design-v2/proof/pc-twins.jpg), thứ tự giữ theo định danh kể cả khi đảo dữ liệu. |

Sáu ô desktop là sáu lệnh sẵn có của Hồn Kiếm. Chúng gồm Trang bị, Bản đồ, Tự đánh, Đánh, Chiêu lớp và Lướt. Trên điện thoại, Trang bị và tiện ích sang mép trên. Tổ đội, quy trình đi bến, điều khiển cảm ứng và cảnh báo khi mở bảng là phần thiết kế cho Hồn Kiếm. Chúng chưa được xác nhận qua video. Khi có tổ, góc trái mới hiện ba đồng đội. Khi thử đổi Ngọc trai lấy Bùa lửa, người chơi thấy cả +6 lực lẫn −14 HP tối đa trước khi xác nhận.

## Phạm vi của bản thử

- **3D cục bộ** dùng bản đóng gói từ `main 12bd892`. `Zone` chạy luật World theo nhịp 60 bước/giây, `Interest` tạo trạng thái nhìn thấy, `WorldLink` nhận tại máy, `WorldView` dựng cảnh. Di chuyển, sinh lực, đòn, hồi chiêu và địch lấy từ phiên chơi. Bản đồ nhỏ dùng đường vẽ giản lược với vị trí từ mô phỏng. Trường hợp không khởi tạo được WebGL 2 có thể dùng chế độ xem cảnh.
- **Tình huống UI** đặt giao diện tương tác lên ảnh game từ cùng phiên chụp ở góc rộng. Các cảnh qua đò, tổ đội, sự kiện, hai trùm, giao dịch, lỗi mạng và phần thưởng dùng dữ liệu minh họa. Trong 3D chỉ có một người chơi, không kết nối máy chủ, không lưu, không phát thưởng, không kèm âm thanh. Chỉ chín ảnh tĩnh được trích từ video cho phần đối chiếu.
- Mã dựng và kiểm tra nằm trong `tools/`. Các bài kiểm tra chạy từ thư mục gốc dự án với phụ thuộc đã cài. Bản đã đóng gói mở trực tiếp được. Không có thay đổi trong mã nguồn game hoặc cấu hình triển khai.

## Bằng chứng và giới hạn

Đo tổng diện tích hộp bao các cụm HUD chia cho diện tích khung khi Kiếm tu ở Bến Đèn, một mình, chữ 100%. Loại thanh công cụ thử, nền ảnh, bóng, hiệu ứng và tên trên cảnh. Cột game lấy từ bộ ảnh và [phép đo gốc](../../artifacts/hub-design-v2/proof/baseline-dock-sword.json) của đợt thiết kế đầu, góc rộng `looks:false`, chất lượng High. Cột Hub II đo trên giao diện tương tác ở tình huống tĩnh. Tỷ lệ này không đo số pixel bị che kín.

| Khung | Game gốc | Hub II | Hub II khi thu bản đồ |
| --- | ---: | ---: | ---: |
| 1280 × 720 | 18,60% | 9,37% | 7,64% |
| 1440 × 900 | 13,23% | 9,35% | 7,34% |
| 844 × 390 | 39,95% | 21,68% | 19,96% |
| 568 × 320 | 58,38% | 32,43% | 30,28% |

| Hạng mục | Đã đo | Chưa đo hoặc còn vướng |
| --- | --- | --- |
| [HUD và luồng thử](../../artifacts/hub-design-v2/proof/checks.json) | 9 kích thước × 11 tình huống × 4 cỡ chữ. Không phát hiện các cụm được kiểm tra chồng nhau hay nút cảm ứng dưới 44 px. Đã chạy 20 lượt mở và đóng bằng từng cách dùng phím, chuột và chạm. | Ở 568 × 320, tổ bốn người chiếm 42,88%. Cần kiểm tra ngón cái trên máy thật. |
| [Bốn bảng mới](../../artifacts/hub-design-v2/proof/panels.json) | 144 trường hợp cho Võ kỹ, Mạch tu luyện, Chỉ số và Bia đá. Đã kiểm tra đường từ chỉ số về đúng chiêu và trang bị. | Cần xem cách đọc và cuộn chữ lớn trên Safari và Android thật. |
| [Độ tương phản](../../artifacts/hub-design-v2/proof/contrast.json) | Giá trị thấp nhất 5,45∶1 ở các vùng chữ đã lấy mẫu trên 12 tổ hợp cảnh và kích thước. | Chưa khảo sát mọi nền động và điều kiện ánh sáng. |
| [Chơi 3D](../../artifacts/hub-design-v2/proof/play.json) | Chromium trên desktop và cảm ứng giả lập. Có di chuyển, lướt, đi tới điểm ghim rồi dừng, mở trang bị, dùng chiêu cả ba lớp trước Thạch Vệ. | Chưa đo hiệu năng máy yếu, đồng bộ mạng hoặc chơi nhóm thật. |
| Người chơi | Chưa có dữ liệu | Chưa đo nhận biết trong 1 giây và tìm dịch vụ trong 20 giây. |

## Kịch bản chơi thử 5 phút

1. **0–1 phút** · Cho xem bến trong một giây rồi hỏi người chơi họ nhớ HP, lớp và đích nào. Yêu cầu tìm lò rèn trong 20 giây, ghi lại chỗ họ nhìn nhầm.
2. **1–2 phút** · Bật 3D, ghim thuyền, đi nửa đường rồi dừng. Thu bản đồ, đổi hướng và thử tìm lại đích.
3. **2–3 phút** · Vào Bãi trúc rồi Thạch Vệ. Đánh, đỡ, lướt, dùng chiêu. Chuyển lớp và tìm lại chiêu mà không mở hướng dẫn.
4. **3–4 phút** · Thoát 3D. Mở Trang bị, đọc lợi và hại của Bùa lửa. Dùng nút cảnh báo, yêu cầu quay về trận và lướt. Ghi xem người chơi có nhìn thấy HP tụt khi bảng còn mở.
5. **4–5 phút** · Chọn Điện thoại và Đồng đội ít máu. Tìm người cần giúp. Vào Võ kỹ, xem mốc tu luyện còn thiếu và ghim Bia đá. Ghi lần chạm sai và vị trí bị ngón tay che.
