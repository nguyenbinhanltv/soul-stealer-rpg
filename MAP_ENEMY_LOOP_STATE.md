# Tứ Nghệ Trấn Hồn · nhật ký kiểm tra bản đồ và quái

[Bảng điểm trước và sau](#bảng-điểm-trước-và-sau) · [Lộ trình và bốn cách phản đòn](docs/tower/tu-nghe-tran-hon.md) · [Cách chơi, kết quả và ảnh 12 lượt](docs/tower/kiem-thu-tu-nghe.md) · [Từ ảnh mẫu tới mô hình](docs/tower/atelier.md)

## Bốn sân qua góc máy chơi thật

Cùng Kiếm Sĩ, Hạ, hạt giống 321, tầng đầu, tick 17, 1280 × 720, chất lượng vừa. Cột trái là bản thử Tứ Nghệ trước khi cải thiện ở vòng 0, cột phải là bản tích hợp. Máy quay giới thiệu sân đã thay đổi. Muốn xem lúc giao tranh, mở [ảnh từng lớp](docs/tower/kiem-thu-tu-nghe.md#khi-đông-nhất).

| Xưởng | Trước vòng 1 | Bản tích hợp |
| --- | --- | --- |
| Bến Giấy Dó | [![Bến Giấy Dó cũ](docs/tower/images/before-paper.jpg)](docs/tower/images/before-paper.jpg) | [![Bến Giấy Dó mới](docs/tower/images/paper-quiet.jpg)](docs/tower/images/paper-quiet.jpg) |
| Sân Lò Men | [![Sân Lò Men cũ](docs/tower/images/before-kiln.jpg)](docs/tower/images/before-kiln.jpg) | [![Sân Lò Men mới](docs/tower/images/kiln-quiet.jpg)](docs/tower/images/kiln-quiet.jpg) |
| Thủy Đình | [![Thủy Đình cũ](docs/tower/images/before-puppet.jpg)](docs/tower/images/before-puppet.jpg) | [![Thủy Đình mới](docs/tower/images/puppet-quiet.jpg)](docs/tower/images/puppet-quiet.jpg) |
| Đài Trống Đồng | [![Đài Trống Đồng cũ](docs/tower/images/before-drum.jpg)](docs/tower/images/before-drum.jpg) | [![Đài Trống Đồng mới](docs/tower/images/drum-quiet.jpg)](docs/tower/images/drum-quiet.jpg) |

## Mốc lưu ngày 01/01/2027

Lấy bản đang chơi trên `main` tại `3031ddb9` cùng thay đổi cục bộ làm mốc. Tứ Nghệ đã có trong thư mục làm việc nhưng chưa có trong commit này. Bản chụp trước khi sửa nằm ở `artifacts/map-enemy-loop/before`, gồm `src`, `dist`, tài liệu, bộ kiểm thử Tứ Nghệ và danh sách trạng thái Git. So sánh bằng `git diff --no-index` với bản chụp để tách các thay đổi song song. Không đổi nhánh của người dùng. Từ vòng phát hành, dùng cây làm việc riêng từ main trên GitHub. Dùng bảng xếp hạng trong bộ nhớ và hồ sơ Chromium tạm.

### Chuẩn đối chiếu trong repo

| Hạng mục | Bằng chứng | Điều cần giữ hoặc vượt |
| --- | --- | --- |
| Mặt hồ, mùa và bờ | [Hạ](docs/images/summer.jpg), [Đông](docs/images/winter.jpg), [Bến đò](docs/images/ferry.jpg), [Rừng trúc](docs/images/grove.jpg). Git `4d6f0e83` và `70c0e880` | Mép đá không đều, chỗ ẩm, bóng tiếp xúc, sen đi với lá, phản chiếu vừa đủ. Phân biệt mặt phẳng đi được với bờ cao. |
| Cửu Vĩ Hồ | [Mê trận](docs/images/fox-maze.jpg), `scripts/blender/models/fox.py`, `ce0ce042` | Hướng thân, đuôi và dấu trên nước cùng kể pha đòn. Khoảng tối dẫn mắt. |
| Giao Long và Vạn Cốt | [Giao Long](docs/images/dragon.jpg), [Vạn Cốt](docs/images/giant.jpg), `scripts/blender/models/{dragon,giant}.py`, `2e1be99b` và `534105c6` | Khối cong nối tiếp khớp, chi tiết lặp thưa dần ở đầu chi, điểm sáng nhỏ ở đầu, cảnh xa tô đậm đường viền. |
| Các nhánh khác | `0cc110b8` cờ người che chắn, `45ebdb94` báo ngắt, `3cbb94a1` choáng, `72b57f36` rà từng vòng chuyển động | Đọc trạng thái bằng hình ngay khi đông quái, dùng ảnh thật để rà nét khi đang cử động. |

Git ghi **An Nguyen** là tác giả và **Claude Opus 5.6** là đồng tác giả của các commit dẫn ở bảng. Các ảnh là tài liệu của repo. Không quy toàn bộ công trình cho một người hay cho một công cụ.

### Thang đánh giá trước khi chỉnh

Mỗi hàng có năm mục, tối đa 2 điểm/mục. 0 là thiếu hoặc sai, 1 là dùng được nhưng còn lỗi rõ, 2 là đạt ở cả cảnh yên và cảnh đánh khi kiểm tra trên bản build. Bước 0,5 cho mức trung gian có ghi lý do. Mục tiêu ≥ 8,5 **từng hàng, từng sân**. Đây là tự đánh giá, ảnh và số đo đi kèm cho phép chấm lại. Không dùng số tam giác thay cho đánh giá thẩm mỹ.

| Tiêu chí | Năm mục |
| --- | --- |
| Spatial | Nhận sân ngay ở tâm · có chiều sâu ngoài tâm · đường đi và mốc tương tác · phân lớp xa gần khi gặp trùm · không có vật cản giả hoặc che người |
| Material/Lighting | Phân biệt chất liệu · độ nổi bắt sáng · màu có biến thiên theo quy mô · vùng tiếp xúc và đổ bóng · thấy rõ trong các mùa và khi bị đánh |
| Props | Đúng nghề · cụm vật có ngữ cảnh · khối và chi tiết nhìn gần · biến thể và chuyển động · kể được chuyện trong góc máy thật |
| Enemy AI/Telegraph | Đọc được loài, tinh anh và hướng · chuẩn bị và hồi thế · dấu trùng vùng trúng, khe an toàn · phản đòn, đổi pha và ngắt · còn đọc được khi đông, đổi màu, dừng hình |
| Perf/Leak | P95 thấp · P95 vừa · bộ nhớ theo ngân sách · tài nguyên ổn định qua đổi cảnh · trả tài nguyên và tái dùng pool |

### Quan sát ban đầu

12 ảnh từ `artifacts/map-enemy-loop/r0/medium/` trước vòng lặp cho thấy phần lớn mặt sàn là hình vẽ phẳng. Gờ giấy, chân đế và nan sân rối có cùng phản ứng ánh sáng. Trừ hướng bắc, bốn sân dùng chung sen và nền xanh. Ở góc nhìn sau nhân vật khó thấy bối cảnh nghề. Cánh Bọ Men và tay trùm gãy khúc, hai đòn chồng nhau thành một vệt đỏ đặc. Kết cấu khớp, đồng hồ mô phỏng, băng chơi lại, RNG, bán kính và vật cản hiện hữu là ràng buộc xuyên suốt.

## Nguồn kỹ thuật và cách áp dụng

- [Three.js Material](https://threejs.org/docs/pages/Material.html) và [quản lý màu](https://threejs.org/manual/en/color-management.html) hướng dẫn kết hợp shader hiện có, khóa biến thể và giữ riêng dữ liệu tuyến tính với màu sRGB.
- [NVIDIA về địa hình thủ tục](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-1-generating-complex-procedural-terrains-using-gpu) và [Three.js MeshSurfaceSampler](https://threejs.org/docs/pages/MeshSurfaceSampler.html) gợi ý nhiều thang nhiễu và chọn vùng theo trọng số. Trong sân phẳng có thể chọn bằng khoảng cách tới bờ và đường kỹ năng.
- [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) và [LOD](https://threejs.org/docs/pages/LOD.html) mô tả cách gộp bản sao, cập nhật buffer và dùng hai ngưỡng để tránh bật tắt khi camera dao động.
- [Riot về khả năng đọc giao tranh](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) và [Enemy Attacks and Telegraphing](https://www.gamedeveloper.com/design/enemy-attacks-and-telegraphing) gợi ý làm rõ công cụ ra đòn, hướng nhìn và biên trúng. [Masahiro Sakurai về hit-stop](https://www.youtube.com/watch?v=tycbMSjDDLg) là mốc tham khảo cho nhấn va chạm và giữ tư thế khi khựng.
- [MDN WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) và [Three.js về thu hồi tài nguyên](https://threejs.org/manual/en/how-to-dispose-of-objects.html) phân biệt vòng đời vật liệu, texture, geometry và render target. Đối soát số lượng với `app.memory.report()` của repo. Đây là dung lượng WebGL yêu cầu, không bao gồm mọi chi phí trình điều khiển.
- [UNESCO về bản in Đông Hồ](https://ich.unesco.org/en/USL/art-of-dong-ho-folk-woodblock-printing-01737) và [Bảo tàng Lịch sử Quốc gia về trống Ngọc Lũ](https://baotanglichsu.vn/VI/Articles/1001/13602/gioi-thieu-bao-vat-quoc-gia-1-trong-djong-ngoc-lu-hien-vat-tieu-bieu-nhat-cua-nen-van-hoa-djong-son.html) cho ngữ cảnh về nghề khắc in, các vành chấm, răng cưa và chim. Tạo hình riêng cho thế giới hư cấu Hồn Kiếm.

## Vòng 0 · hiện trạng trước khi vẽ lại

Chụp thật bằng `scripts/verify/workshop-gallery.mjs r0 medium --views=quiet,fight,boss,edge,side --dir=artifacts/map-enemy-loop/before/dist`. Chromium, ANGLE D3D11, RTX 3060 Ti, 1280 × 720, DPR 1, Hạ, seed 321, ba lớp luân phiên. Thư mục `artifacts/map-enemy-loop/r0/medium` lưu 20 ảnh, tick và các mẫu tài nguyên. Mẫu cảnh trùm từ 65–68 lệnh vẽ tùy khung, khi đã lần lượt vào cả ba lớp có lúc giữ 255,27 MiB. Lúc hủy ứng dụng còn 0 geometry, 0 texture và 0 byte theo bộ đếm WebGL của game, `renderer.info.programs` còn 7. Cần đối chiếu với hồ thường.

| Sân | Spatial | Material/Lighting | Props | Enemy AI/Telegraph | Vấn đề thấy được ở góc máy thật |
| --- | ---: | ---: | ---: | ---: | --- |
| Giấy | 5,5 | 4,5 | 4 | 5,5 | Giấy cùng kích cỡ lặp lại, máng phẳng, chưa phân biệt dòng nước, vệt mực thành hai thanh ngang đỏ |
| Gốm | 5 | 5 | 4,5 | 5,5 | Nền nhỏ, nửa bắc trống, thanh song lò như biểu tượng, vật chắn là các vòng rời |
| Rối | 4 | 4 | 3,5 | 5 | Còn thấy bệ đá gốc giữa nan rối, mái bị cắt, trâu và nhánh rẽ chìm trong vùng tô kín |
| Đồng | 5,5 | 5 | 4 | 5,5 | Vành trống là hoa văn phẳng, trống con lơ lửng, gậy và thân tiệp nền, nón đỏ rất rộng |

Điểm Perf/Leak phụ thuộc hai lượt đo 300 giây cùng các lần ra vào. Ghi riêng để không nhầm số đo tĩnh với tốc độ khung hình.

**Kiểm tra mốc.** `pnpm typecheck`, `pnpm assets:check`, `pnpm build` và `node scripts/verify/workshop-runs.mjs` đạt. 12 lượt qua 5 tầng, có phát lại và 20 bài hướng dẫn. Đợt Vitest đầu đạt 4.726, bỏ qua 221, bài quét chữ trong 30 giây quá hạn. Đợt `verify:web` 5 trang song song dừng sớm sau khi kiểm tra Vạn Cốt quá hạn và khung giá vũ khí trên màn hình nhỏ có phần nằm ngoài. Hai lỗi trên xuất hiện trước khi đưa sàn mới vào build.

**Đo lại mốc.** Chạy riêng trong `--dir tests` qua 29/29. Khi tách hai bài quét chữ trong thư mục này, 12/12 đạt trong 4,22 giây. Chromium chạy 300 giây mỗi mức ở 1280 × 720, DPR 1, một lớp Lãng Khách, bất tử để giữ tải, đổi cảnh sau mỗi 15 giây. Không dùng số đo này để tính thắng thua.

| Mức | Khung | P50 / P95 / P99 (ms) | Tệ nhất (ms) | Lệnh vẽ P95 | Tam giác P95 | Đỉnh MiB |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Thấp | 34.787 | 8,3 / 8,5 / 16,7 | 225 | 79 | 421.706 | 121,81 |
| Vừa | 35.400 | 8,3 / 8,4 / 8,6 | 275 | 117 | 753.200 | 162,51 |

## Vòng 1 · Giấy Dó, sàn và khớp

Thay tấm phủ bằng một lưới gộp ván có cạnh vát, đinh, bó tre, bè phơi và cuộn tranh. Vẽ hai cá, trúc, sen và bến thuyền trên atlas dài 448 × 2560 ở mức vừa. Giá phơi dùng chung texture và ghim mép trên. Nước hồ thật chạy dưới máng, có bọt và phản chiếu. Màu nước được trả lại khi ra hồ. Lần thử A thấy mép tròn ở bắc nên cắt lớp nước phụ đúng hai kênh. Lớp mực tính khe đã rửa theo tọa độ thế giới và bán kính người. Mặc Ly báo cú lao dạy nghề bằng màu ngọc và dùng cùng `freeSpot` với mô phỏng.

Giữ lưới có một bộ xương mỗi quái. Phân biệt độ nhám, quầng mắt và ánh sáng ở đầu bút. So ma trận thế giới mỗi xương của 16 mẫu tại 8 tư thế bằng mã cũ trong bản chụp, không khác biệt. Số tam giác Mặc Ly 1.042 → 4.058, Bút Quỷ 1.758 → 4.102, tinh anh 1.868 → 5.576, Họa Sư 2.010 → 6.910. Ảnh cận cảnh riêng để tìm lỗi, chấm bằng camera của trò chơi.

**Kết quả** trong `artifacts/map-enemy-loop/r1`. `pnpm build`, `pnpm typecheck`, `pnpm assets:check`, 90 test chuyên biệt và 12 test chữ qua, 4 bỏ qua. Bot qua 12/12 cụm đủ 5 tầng và phát lại, 20/20 hướng dẫn. `pnpm verify:web --part fight,summer --patience 4` đạt. Cảnh trùm cùng tick 278 tăng 68 → 71 lệnh, giảm 253,97 → 249,57 MiB. Trả 0 byte sau khi hủy.

**Chấm thử Giấy** 8 / 8 / 7,5 / 7,5 cho bốn cột thị giác và phản hồi. Chưa chốt Perf/Leak. Góc sát bờ còn đá xuyên giá. Cận cảnh thấy đuôi và chân Mặc Ly thô, cổ áo cắt vào thân, trùm cầm bút bằng nắm tròn. Sửa ở vòng tiếp theo.

## Đổi quy trình tạo hình

Ảnh cận vòng 1 cho thấy cần sửa tỷ lệ và cách gắn tay áo trước khi thêm hoa văn. Mình dùng [hướng dẫn phân bố tương phản của Valve](https://help.steampowered.com/en/faqs/view/0688-7692-4D5A-1935) để tập trung vào phần trên, đầu, tay cầm và dấu hiệu trước khi đánh. Bộ mẫu gốc của từng loài đặt ở `docs/tower/concepts`. Mỗi bảng có chính diện, nghiêng, sau và góc cao. Ảnh có thể lệch chi tiết nhỏ giữa các hướng. Khớp, chiều cao, va chạm và luật luôn lấy theo mã game.

Theo [Blender Manual](https://docs.blender.org/manual/en/latest/modeling/empties.html), đặt ảnh vào Empty trong tệp làm việc, không xuất ảnh tham chiếu ra trò chơi. Dựng các tiết diện bám đường cong, vẽ nếp gấp, ghép UV vào bốn ô vải và chất liệu riêng cho từng xưởng. Tô tối kẽ bằng BVH của chính repo. Đặt nhóm đỉnh và xương theo `pivots.json` trích từ bản trước. Kiểm [khớp và trọng số glTF](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#skins), rồi dùng [SkinnedMesh](https://threejs.org/docs/pages/SkinnedMesh.html) với chính các chuyển động cũ. Dựng thử dải ảnh Cycles để xem cận trước khi vào camera chiến đấu.

## Vòng 2 · Giấy, từ ảnh mẫu tới game

Đối chiếu [Họa Sư](docs/tower/concepts/painter.png), [Mặc Ly](docs/tower/concepts/marten.png), [Bút Quỷ và bản hai bút](docs/tower/concepts/brush.png), [bảng màu](docs/tower/concepts/paper-dyes.png). Lưới xuất từ Blender 5.3, giữ nguyên chuyển động. Cận cảnh bản đầu còn khuất tay trái, vai nhô và hai ống tranh đè nhau. Sửa tiết diện, cổ tay và chiều sâu hai bao. Lưới nét son quay vào trong, chỉ lộ khi đối chiếu ảnh thật từ Three với ảnh Cycles. Đã đảo mặt của nét và dời điểm sáng con ngươi.

Thử nén theo [meshoptimizer](https://meshoptimizer.org/) với bộ giải mã JavaScript đã dùng trong repo, chuẩn hóa màu và trọng số 8 bit, UV 16 bit. Giữ vị trí trong hệ tọa độ của mô phỏng, làm tròn với bước 1/32768 m. Nén 2.608.716 → 650.580 byte cho bốn nhân vật. 1.092.694 byte cả chất liệu, chỉ tải khi vào Giấy. Không tải ảnh mẫu ở màn hình đầu. Dùng chung atlas 1024² cho toàn xưởng. Bỏ lượt tải cũ và đóng ImageBitmap nếu đổi sân, hủy khung và bộ xương thuộc pool theo [vòng đời Three](https://threejs.org/manual/en/cleanup.html). Đầu bút, mắt, viền đồng nhận ánh báo đòn theo nhịp mô phỏng. Mực có thớ và độ ướt đi theo đầu bút trong một lệnh vẽ.

**Bằng chứng** trong `artifacts/map-enemy-loop/r2` và `r2b`. So ma trận 16 mẫu × 8 tư thế bằng mã gốc đều khớp. Ảnh sát trong game có đủ trước sau. Mặc Ly 9.134, Bút Quỷ 11.354, tinh anh 14.326, Họa Sư 14.980 tam giác. Máy quay chiến đấu tầng 5 tick 278 đo 71 lệnh và 255,97 MiB sau khi tải cả ba lớp, hủy trả 0 byte. Build, kiểm tra tài sản, mô phỏng, web fight + summer đạt. Vòng 2 phát hiện hai chuỗi lỗi chưa dịch. Vòng 2b chuyển qua cả hai bộ ngôn ngữ, test chữ 12/12, kiểm tra chuyên biệt 91 đạt, 4 bỏ qua, bao gồm thoát khi đang tải và hủy pool. TSC báo ba truy cập `Texture.image` kiểu `unknown` trong test mới, đã khai báo đúng kiểu ImageBitmap và đưa vào vòng sau.

## Vòng 3 · Đạo cụ và tải tài nguyên

Dựng nghiên cá chép và giỏ giấy theo [bảng đạo cụ Giấy Dó](docs/tower/concepts/paper-tools.png). Hai lệnh InstancedMesh cho tám cụm theo chân đèn, bốn lượt nếu tính cả phản chiếu. Chỉ lược chi tiết nhỏ ngoài vùng quanh người, thêm chênh lệch 2 m giữa hai ngưỡng cắt. Lưới dùng chung và thuộc gói tài nguyên, chỉ giải phóng một lần. `pnpm build`, typecheck, 91 test + 4 bỏ qua, 12 test ngôn ngữ, kiểm tài sản, ma trận, mô phỏng và web fight + summer đều đạt. Gói Giấy Dó 1.161.422 byte. Ảnh tầng 5 ở tick 278 có 75 lệnh, 738.954 tam giác cho toàn bộ cảnh nhiều lượt, 256,06 MiB khi đã đổi ba lớp. Ảnh vàng mùa đông 844 × 390 cho thấy viền nét mực vẫn rõ trên tuyết. Chấm thử Giấy 8,5 / 8,5 / 8,5 / 8,5. Chưa chốt hiệu năng.

**Phát hiện** mức thấp khi đã đi nhanh qua ba lớp trên màn hình nhỏ là 172,51 MiB. Đo lại ở cửa sổ chuẩn vào mùa đông, các tệp `artifacts/map-enemy-loop/vram2`. Từ Lãng Khách → Quyền → Ấn, cấu hình thấp đi từ 121,74 → 150,03 → 183,99 MiB. Mức vừa tới 284,89 và mức cao tới 494,06 MiB. Test chẩn đoán gọi `setSmall` rồi `setOwn`, gọi lại `setSmall(false)` và chờ thêm ít nhất 22 tick. Kết quả 116,66 / 221,55 / 430,73 MiB. Không tính lần đầu đo ở khung đóng băng vì texture vừa hủy chưa tải lại. Tiếp theo thử chỉ dùng `setOwn` khi chuyển lớp trong xưởng và đo riêng, giữ độ nét của lớp đang chơi.

## Vòng 4 và 4b · Lò Gốm

Đối chiếu [họa tiết gốm cổ Bát Tràng](https://baotanglichsu.vn/vi/Articles/3090/73922/thong-tin-bao-chi-trung-bay-chuyen-dje-gom-co-bat-trang.html) và [kiểu lò](https://fgd.iuh.edu.vn/wp-content/uploads/2021/05/VIETNAM-TRADITIONAL-HANDMADE-VILLAGE.pdf#page=100). Tạo bảng [bọ men](docs/tower/concepts/beetle.png), [quạt](docs/tower/concepts/fan.png), [Bà Chúa Lò](docs/tower/concepts/potter.png), [hoa văn](docs/tower/concepts/kiln-dyes.png) và [bộ lò](docs/tower/concepts/kiln-tools.png). Dựng vai, sáu cánh tay, mặt men, lông công, bản lề và dải gấm, hiệu chỉnh phần đầu theo góc nhìn từ trên. Blender xuất 10 mesh, trong đó bốn skin từ 10 đến 13 khớp. 10.454 và 11.638 tam giác cho bọ, 10.422 cho Quạt, 25.866 cho Chúa Lò ở bản đầu. Bản đóng gói vòng 4b là 1.522.972 byte cả atlas. Dùng lại hình khối cho ba lò, lọ, bàn và ba trạng thái khiên. Quỹ đạo mảnh men dừng theo tầm thật và gợi ý chỗ chắn. Dấu trên bàn ướt bám đúng hình quạt lửa.

Ở vòng 4 build, typecheck, kiểm tài sản, mô phỏng, ma trận, chữ và web đều qua nhưng test độ cao sàn bắt được một hàng gạch có mép dốc đến y = 0,086596, lấn qua báo đòn ở 0,052. Đã bỏ vành bị đảo bán kính, khép khe, kiểm lại cả đỉnh lẫn pháp tuyến trong 4b. Nâng cửa lò khỏi đá bờ, điều chỉnh nón và lõi bọ. Tất cả lệnh trên và 93 test + 4 bỏ qua, 12 test chữ đạt. Bằng chứng ở `artifacts/map-enemy-loop/r4`, `r4b`. Thử thu nhỏ hình người đang nghỉ bằng `setOwn` cho 140,19 / 250,87 / 452,06 MiB tại xưởng. Mức cao về lại ao là 459,01. Ảnh kiếm chiếm 21,33 MiB kể cả khi đã đổi sang lớp khác.

## Vòng 5 · Lửa và bộ nhớ khi đổi lớp

Cửa lò có lõi sáng, viền đỏ và ánh hắt thay đổi trên gạch. Ảnh `r5/medium/kiln-boss.jpg` ở tick 278 có 74 lệnh, 833.732 tam giác cho mọi lượt, 182,15 MiB. Chấm tạm Lò 8,5 / 8,5 / 8,5 / 8,5. Dùng [Texture.dispose và needsUpdate](https://threejs.org/docs/pages/Texture.html) cho người và kiếm tạm nghỉ, giữ nguyên ảnh nguồn và độ phân giải. Kiểm tra fight, summer và rival có gọi kiếm. Thoát trận trả 0 texture, 0 geometry, 0 canvas. Build, typecheck, 93 test + 4 bỏ qua, 12 test chữ, mô phỏng, tài sản và ma trận đạt.

`r5mem` qua Giấy → Gốm → ao hai chu kỳ, ba lớp, mùa đông, đỉnh thấp / vừa / cao 136,94 / 249,82 / 451,01 MiB. Lãng Khách trở lại Giấy chạm ngưỡng cao +1,01 MiB. Cần tối ưu tiếp. Quyền và Ấn ở 434,86 / 430,74 MiB. Bộ đếm sau hủy trả về 0, gồm cả byte render target. Đây là ước tính tài nguyên WebGL của game, không tính driver.

## Vòng 6 và 6b · Phường Rối

Từ [nghệ thuật múa rối nước](https://vietnam.travel/things-to-do/vietnam-water-puppets/) chọn trục điều khiển, con rối gỗ sơn và khoảng mặt nước trước rèm làm dấu nhận diện. Bộ [trâu và Song Sào](docs/tower/concepts/buffalo.png), [Tễu](docs/tower/concepts/jester.png), [ông Trùm](docs/tower/concepts/master.png), [sơn và gấm](docs/tower/concepts/puppet-dyes.png), [thủy đình và đạo cụ](docs/tower/concepts/puppet-tools.png) → Blender 5.3. Dựng hai lớp móng, trục vai, mí mắt, tóc, nẹp, cá rối theo hai tay, hai phiên bản thủy đình dùng cùng đường mái. Ảnh nghiêng và phía sau cho thấy quần Tễu xuyên váy, tóc hở gáy, trán trâu thiếu sáng. Đã sửa và render lại. Lỗi nội suy hai bán kính khác nhau của đường viền mắt được xử lý tại `loom.py`. 13.460 / 17.622 / 13.578 / 22.290 tam giác. Gói xưởng gồm cờ, thủy đình, cá chép, cụm sen và bốn nhân vật chiếm 1.606.756 byte.

Sàn tám múi ghép mộng, hai nhánh bên và lối thẳng lấy điểm cuối từ `railPath`. Sào gác lên từng cặp gối, viền đồng dưới ngưỡng dấu, cầu gỗ và vạt sen đặt ngoài trung tâm. Ảnh thực R6 thấy thớ gỗ chạy sai chiều, phần sống mái bị cắt. R6b xoay UV và giảm độ tương phản, phối cảnh nhìn sang bờ trước bài đầu theo thời gian mô phỏng. Tôn trọng cài đặt camera. Không chặn điều khiển. Vệt lao đủ hai nhánh, một dấu di chuyển, hình móng đôi trên nhánh phụ, rìa đứt tính cả bán kính người, chỉ báo đóng sớm 42 tick. Khiên Gốm sửa sai số cung đánh dấu. R6 kiểm tra 94 đạt 4 bỏ qua, R6b 95 đạt 4 bỏ qua. Cả hai build, typecheck, 12 test chữ, ma trận, tài sản, mô phỏng, web fight và summer đều qua. Minh chứng `r6/medium/skins.json`, `r6b/medium/gallery.json`. Lúc ông Trùm lên đòn tick 609 là 74 lệnh vẽ, 178,73 MiB ở 1280 × 720. Tạm chấm Rối 9 / 8,5 / 9 / 8,5.

Điều chỉnh riêng bản giấy in lên lối đi từ 448 × 2560 xuống 352 × 2112 ở mức vừa và cao. Giữ nguyên atlas của nhân vật. Cấu hình cao đi Giấy → Gốm → Rối → ao hai lần qua ba lớp mùa đông còn 448,96 / 445,52 / 445,56 / 437,68 MiB. `r6bmem/high/visits.json`. Dư địa 1,04 MiB tại Giấy, cần kiểm tra đủ bốn xưởng và thử lâu.

## Vòng 7 đến 7c · Đài Trống Đồng

Dùng [hiện vật Ngọc Lũ](https://baotanglichsu.vn/VI/Articles/1001/13602/gioi-thieu-bao-vat-quoc-gia-1-trong-djong-ngoc-lu-hien-vat-tieu-bieu-nhat-cua-nen-van-hoa-djong-son.html) để tham khảo bố cục ngôi sao, vành người và chim. Họa tiết trong game là sáng tác riêng. Đối chiếu [Cò Đồng](docs/tower/concepts/stork.png), [Lực Sĩ](docs/tower/concepts/strongman.png), [Người Giữ Tiếng Cuối](docs/tower/concepts/keeper.png), [giá đỡ và đồ đồng](docs/tower/concepts/drum-tools.png) và [mẫu vật liệu](docs/tower/concepts/drum-dyes.png). Sửa độ dài đầu lông, nếp chồng và khoảng hở giữa mặt nạ, mũ. Blender cho 14.362 / 16.562 / 17.382 / 24.634 tam giác theo thứ tự cò, cò tinh anh, lực sĩ, trùm. 6 / 6 / 9 / 10 xương. Trống bốn cóc, giá chiêng, chiêng, dùi và cờ, tổng cộng cả nhân vật và atlas 1.880.286 byte. Mặt sân có 14 tia và 8 mốc trả lời khớp tám hướng của luật. Đã thay hết hình cũ ở cả bốn cụm. Chung một danh mục giữa xưởng Blender, công cụ đóng gói và GLTFLoader.

- R7 phát hiện phần mái của cổng trong `diorama.glb` che chiêng. Lệnh typecheck phát hiện biến `beatRadius` thừa. Các lệnh còn lại đạt, gồm build, assets, 96 test đạt và 4 bỏ qua, chữ, mô phỏng, khớp và web fight / summer.
- R7b chuyển tâm giá từ z = −17,23 sang −15,8, chỉnh độ sâu chân, bệ và biên độ lắc để tách khỏi cổng và giữ lối đi. Giả nhịp dừng từ tick 36 đến 66 rồi tiếp đến 102. Phân biệt với đáp 124 tick có thể xoay 45° một lần trước khi khóa ở 94 tick còn lại. Kiểm tra các mốc bằng test và ảnh. Nhánh dừng phía dưới bị che ở góc đánh. Đổi bốn xưởng và về hồ ba chu kỳ mùa đông, đỉnh 449,73 MiB tại Giấy, tăng 7 geometry ở lượt 3, cần phân biệt cache với rò rỉ.
- R7c để rộng góc khi gần tâm và đưa dấu dừng vào trong. `r7c/medium/drum-hold.jpg`, tick 285, 7 địch, 90 lệnh vẽ. `drum-answer.jpg`, tick 400, 85 lệnh vẽ. Ảnh yên với toàn cảnh lên 1.544.895 tam giác gồm các lượt đổ bóng và phản chiếu. Cần kiểm tra bằng thời gian thực. R7b và c đều qua build, typecheck, assets, 97 test và 4 bỏ qua, 12 test chữ, mô phỏng, khớp và web fight / summer. Lượt ảnh cảm ứng chồng lịch build có 404. Chạy lại riêng trên bản tĩnh `r7phone/low` ở 844 × 390, cảnh báo vàng mùa đông, qua đủ các ảnh yên và trước đòn ở Rối và Trống. Tuyết che quá nhiều họa tiết. Tạm chấm Đồng 9 / 8 / 9 / 9.

## Vòng 8 đến 8c · Tuyết, nén và kết xuất khi đổi lớp

R8 dùng hai mẫu tuyết gió sẵn có để giảm độ phủ quanh tâm đã bị giẫm, hạn chế tuyết trên đường nẹp và hoa văn. Giữ lớp dày trên đá, bờ và chỗ khuất. Cắt tam giác suy biến tại tâm đinh và cung có bán kính trong bằng 0. Test cả bốn sàn lấy tích có hướng từng cặp cạnh và so lại độ cao dấu với mô phỏng. Đối chiếu `r7phone/low` và `r8/low` theo đúng mùa, seed, cảnh báo vàng, góc 844 × 390. Đã chụp thêm `r8/medium` ở 1280 × 720. Vòng 8 qua mọi cổng đang chạy với 97 đạt, 4 bỏ qua.

R8b dùng [KHR_mesh_quantization](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_mesh_quantization/README.md) để đóng gói normal bằng ba thành phần có dấu, căn hàng 4 byte. Sai số từng thành phần tối đa 0,5/127. Vẫn dùng tọa độ mét, giữ JOINTS, WEIGHTS và hình dáng. Kiểm tra chiều dài từng normal, ID vật liệu, joint và ma trận. Thẻ lớp sơn chiếm một byte sau giải nén. RGBA của dấu mặt đất dùng [thuộc tính chuẩn hóa](https://threejs.org/docs/pages/BufferAttribute.html) 8 bit. Mỗi lần cập nhật chỉ gửi vùng đệm động đã dùng. Gói tải tất cả xưởng giảm 6.171.436 → 5.140.036 byte tại thời điểm này, gồm atlas. R8b qua build và kiểm tra hồi quy, **không qua** ngân sách Giấy khi cố định chất lượng cao, nhân vật nữ cầm kiếm, 473.676.560 byte (451,73 MiB). Tắt adaptive trong phép đo để bắt lỗi mà tự điều chỉnh có thể che khuất.

R8c tìm được các buffer của thân, áo và ảnh dư được ghép sau khi tải. Gọi [dispose cho geometry](https://threejs.org/manual/en/how-to-dispose-of-objects.html) của các nhân vật đã khuất khi đổi lớp trong xưởng, gộp các lần dùng chung qua Set. Giữ dữ liệu CPU, khung xương, tư thế và pool, bỏ qua khi đánh đối thủ. 98 test đạt 4 bỏ qua, có bài riêng về đổi lớp qua lại. R8, 8b và 8c đều qua typecheck, build, assets, mô phỏng, chữ, khớp và web fight / summer.

`r8ctrack/high/visits.json` theo dõi cả lúc chuyển chứ không chỉ ở tick chụp. 4 chu kỳ × (4 sân × 3 lớp + hồ), mùa đông, nhân vật nữ, 1920 × 1080 DPR 2, không hạ chất lượng. Đỉnh 466.825.138 byte (445,20 MiB). Mỗi lần về hồ đều có 110 geometry, 152 texture, 160 chương trình, 29.481.919 byte hình học. Khi đóng, số texture, geometry và byte cấp phát được theo dõi đều bằng 0. Còn 7 chương trình theo Three. Không tái hiện mức tăng 7 geometry của một lượt tự chỉnh trước đó. Không gán nguyên nhân cho dao động chưa giải thích. Phép đo này không bao gồm chi phí trình điều khiển.

## Vòng 9 đến 9c · Hạ màn sau trùm

Dùng tờ mẫu `curtain-call.png` để dựng bốn tiết mục bằng Blender, gắn vào thời gian nghỉ 6,6 giây sẵn có. Mười một hạc giấy gập cả pháp tuyến theo nếp cánh, sáu bàn tay nâng bát sen trên bàn xoay, năm con rối cúi chào lệch nhịp trên thuyền, bốn chim Lạc nổi quanh vành đồng. Dùng chung lưới và một lệnh vẽ chính cho mỗi tiết mục, không thêm đối tượng vào mô phỏng.

Ở R9, camera quay về phía người chơi khiến quà kết trận nhỏ và khuất HUD. R9b áp góc riêng sau cú kết liễu nhưng kiếm trước ống kính che mặt rối. Việc thêm tọa độ tùy chọn vào `PlayerAnchors` còn gây lỗi TS18048 ở `fighter.ts` và `player.ts`. R9c tách tọa độ dựng cảnh sang `RenderContext`. Chọn vị trí nhìn từ phía trước có khoảng hở với người chơi và trùm, giữ tâm cố định khi ở sân trống đồng. Hòa từ góc chơi sang góc kết từ giây 1,58 đến 2,68, rồi lui về từ giây 4,60 đến 5,95. Tôn trọng tùy chọn tắt chuyển động của máy quay.

`scripts/verify/workshop-trace.ts` ghi điều khiển từ bot rồi phát qua vòng lặp của bản build. Ảnh lúc đông nhất lấy đúng số địch cực đại của lượt đó, ưu tiên khoảnh khắc chúng đã xuất hiện đủ. Khi đi nhanh đến mốc ảnh có cập nhật mô phỏng, tư thế và camera nhưng bỏ lượt vẽ trung gian. Dùng phép chạy theo thời gian thực riêng cho hiệu năng. Bản `r9c/medium` hoàn thành 12/12 lượt năm tầng, seed 321, mùa Hạ, 1280 × 720. Đỉnh số địch lần lượt 13, 12, 12 và 11 theo thứ tự Giấy, Men, Rối, Đồng. Ảnh `rise`, `bow`, `return` ở tick +159, +207, +257 so với lúc thắng. Đã đối chiếu cả tư thế kiếm lớn.

Cả ba vòng qua build, assets, khớp, chữ, mô phỏng, web fight / summer, 102 test đạt và 4 bỏ qua. Kiểm tra kiểu đạt ở R9 và R9c. Phát hiện khi đổi ba lớp sau trận dài, đỉnh ở ảnh Men lên 270,33 MiB dù lần vào Giấy đầu tiên chỉ 157,14 MiB. Đóng game nhả hết texture và geometry. Theo dõi tiếp trong lúc chơi.

## Vòng 10 đến 10c · Tìm chủ của từng ảnh trên GPU

**10.** So id của WebGL texture với material, uniform và GLB trong `r9probe/medium/trace.json`. Sau một lượt chơi Võ phu rồi chuyển sang Trận sư, hai tập ảnh hiệu ứng cùng chiếm khoảng 96 MiB. Hai tập lấy ở `vfx/heavy` và `vfx/array`. Đã cho `Fetched` nhả phần GPU của tập không còn dùng khi lô hiệu ứng cuối cùng khuất. Giữ nguyên ảnh đã giải mã, bộ khung và các nhóm tái sử dụng. Nếu một tệp trong cặp tải lỗi thì đóng tệp kia trước khi thử lại. Có test cho lỗi một nửa, rời khi đang tải và quay lại trong khi bộ nhớ đệm còn nóng. 157 đạt, 4 bỏ qua. Bản `r10probe/high` còn vượt ở cảnh kết của Trận sư, 454,11 MiB trên Giấy và 451,77 MiB trên Men.

**10b.** Theo dấu vật liệu đến `vfx.seals`. Vân trống dùng một góc của ảnh kiếm 2048². Tách cửa sổ 320 × 704 bằng [createImageBitmap](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap) theo UV thực, có viền và căn hàng để bảo toàn các mip. Không đổi màu, hình, shader ánh sáng hay vũ khí. Hai lớp hiệu ứng dùng chung. Đóng bitmap nếu giải mã xong sau khi rời trận. Khi trình duyệt không cắt được, giữ đường đọc ảnh đầy đủ. Giấy · Trận sư còn 433,92 MiB. Vẽ lại cùng tick 366 ở 1920 × 920, chênh tuyệt đối trung bình 0,000096 trên 255, 8 trong 7.065.600 thành phần RGBA lệch từ 5 mức. Bản đối chứng tự vẽ lần hai có 6 thành phần lệch từ 5 mức. Xem `r10b/compared.json` và hai ảnh cùng thư mục. 159 đạt, 4 bỏ qua. Đã kiểm tra 12 lượt nhân vật nữ ở mức cao, đỉnh 449,033 MiB. Chèn thêm lượt vẽ cách 90 bước, nhân vật nam ở `stress10/high` chạm 450,692 MiB.

**10c.** Hình đá vỡ do Blender tạo có 4 ô nhưng chỉ có ba đòn pit, rift và press. Chuyển hàng trên và ô trái dưới sang hai vùng ảnh giữ nguyên điểm ảnh, bớt đúng 1/4 bộ nhớ. Cho phép dùng nguyên ảnh nếu thao tác không được hỗ trợ. Kiểm tra cả hai đường tải và số lần đóng mỗi ảnh. 161 đạt và 4 bỏ qua. Ba vòng đều qua build, kiểu, assets, chữ, khớp, mô phỏng và web fight / summer.

Mỗi dòng sau gồm 12 lượt đầy đủ qua 60 tầng tập, mùa Hạ, seed 321. Cố định chất lượng. `--stride` bổ sung một lượt vẽ sau mỗi 75 hoặc 90 bước lúc tua đến mốc, có đo ngay sau từng lượt vẽ. Đơn vị MiB, gồm cả đích kết xuất và các vùng đệm đã theo dõi. Không phải số đo VRAM vật lý. Không dùng kết quả này để suy ra tốc độ khung hình.

| Bản `r10c` | Cửa sổ · DPR | Nhân vật | Stride | Giấy | Men | Rối | Đồng | Giới hạn |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Thấp | 1280 × 720 · 1 | Nữ | 75 | 147,211 | 145,926 | 145,522 | 145,913 | 150 |
| Vừa | 1440 × 900 · 1,5 | Nữ | 75 | 244,792 | 242,201 | 241,796 | 242,186 | 280 |
| Cao | 1920 × 1080 · 2 | Nam | 90 | 445,359 | 442,767 | 442,362 | 442,753 | 450 |

Cả ba kết thúc với 0 texture, 0 geometry và 0 byte theo bộ đếm WebGL. Three báo 7 chương trình. Còn ít dư địa ở mức thấp và cao. Kết quả đo là trên máy phát triển với ANGLE D3D11 và RTX 3060 Ti.

## Vòng 11 đến 11b · Xem lại từ bản lưu

Tìm lượt mở được từng mảnh tranh bằng đầu vào thông thường của bot. Phát qua GameApp trong cùng một hồ sơ Chromium mới, không bật bất tử, không chèn mảnh tranh. Từng lượt khớp kết quả mô phỏng về máu, tầng, số quái và điểm. Các mảnh tích qua bốn lượt.

| Mảnh | Lớp | Seed | Tầng | Tick | HP | Quái hạ | Điểm nội bộ |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Đồng | Kiếm Sĩ | 321 | 6 | 11490 | 174 | 183 | 3365 |
| Rối | Trận sư | 322 | 10 | 26811 | 394 | 342 | 6890 |
| Men | Trận sư | 324 | 10 | 27531 | 374 | 342 | 6840 |
| Giấy | Trận sư | 327 | 8 | 17793 | 334 | 271 | 4795 |

Mở lượt khác của Trận sư với seed 321. Tạm dừng, tải lại trang và leo tiếp ở tầng 16. Trước và sau đều ở tick 44211, 506 HP, 572 quái hạ và 13235 điểm, có một dấu trong lượt và bốn dấu trong sổ. Log `artifacts/tower-review/proof-save.log`. Phát hiện ở Dư Đồ, điềm trùng với tên tiếng Việt bị lược mất do chỉ hiển thị phần chú giải. Hiện tên gốc và thêm nghĩa nếu khác, như ở hồ. Kiểm tra hai ngôn ngữ, trùm đã gặp và việc giấu chặng tiếp. R11 qua build, kiểu, tài nguyên, mô phỏng và web, nhưng 6 test giao diện hồ sau test mới thất bại do bộ thử dùng chung trạng thái xưởng. R11b đặt lại trường tùy chọn ở đầu từng bài. 185 đạt, 4 bỏ qua. Các cổng còn lại đều qua. Đã quay lại màn tương ứng từ bản lưu thật trên cùng bản mã giao diện.

`scripts/verify/tower-balance.mjs --record=<tệp-mới.jsonl>` ghi mỗi lần leo, phân theo sân, tầng bắt đầu, thời gian tới lúc hạ trùm, sát thương nhận theo nguồn và sân kết thúc. Không ghi nếu không yêu cầu, không ghi đè tập kết quả cũ.

## Vòng 12 · Không để cảnh cũ theo bản lưu

Trong lúc quay bản đồ thấy hình rồng và nhiều cảnh báo chồng lên nhau ở Bến Giấy Dó sau khi tải lại. Lỗi chỉ lộ rõ khi bấm leo tiếp một lượt dài. Mỗi lần đọc 5 ms đầu vào, GameApp từng cập nhật cảnh ở một tầng trung gian với đồng hồ hiệu ứng đứng yên. Hàng đợi cảnh báo đầy trước khi chạm tầng đích.

Thêm `node scripts/verify/workshop-climb.mjs`. Trình duyệt mới, bot Trận sư, mùa đầu Hạ, seed 321. Tạo bản ghi, tạm dừng ở tick 44211, tải lại trang, bấm leo tiếp, mở Dư Đồ. Đo số lần cập nhật lớp cảnh báo trong khi đọc lại, đếm instance trong cảnh dừng và ghi lại các yêu cầu tải GLB. So sánh toàn bộ hành trình, mùa, điềm, đòn, sổ và kết quả trước và sau.

| Đợt | Đòn còn hiệu lực | Dấu vẽ sau tải | Vẽ ở tick trung gian | Gói xưởng đã tải |
| --- | ---: | ---: | ---: | --- |
| `r11b` · thử lại bản đã lưu trữ | 0 | 28 | 297 | Đồng, Giấy |
| `r12` | 0 | 0 | 0 | Giấy |

Lúc dựng lại Tứ Nghệ, vẫn tính từng tick, sổ và hành trình. Hoãn vẽ và chọn tài nguyên tới lúc đọc xong, đồng bộ mùa và khởi tạo lại hiệu ứng bằng cùng đường tìm đến mốc phát lại. Không đổi định dạng hay nội dung mô phỏng. Trước và sau đều đúng tầng 16, 506 HP, 572 quái, 13.235 điểm, bốn chặng. Kết quả và ảnh ở `artifacts/map-enemy-loop/{r11b,r12}/climb*`. Qua build, typecheck, test mục tiêu, assets, mô phỏng 12 lượt, từ điển, khớp xương và web `fight,summer`. Cảnh báo kích cỡ đoạn GameApp khi build còn tồn tại.

## Vòng 13 · Bày Trận và khả năng tiếp tục lượt cũ

Mốc kiểm tra khi người chơi yêu cầu dừng video và tổng hợp tính năng. Bản cục bộ có mã luật `8759124fc18bcfa1`. Ở lượt mới, Bày Trận chặn 75% lực đòn trực tiếp của xưởng nếu trận cắt đường đi đến người chơi. Tính riêng hai đoạn lao trên đường rối và điểm rơi của cọc. Mảnh men vẫn cần bình phong. Có thông báo khi trận đỡ được đòn. Tách nguồn sát thương theo chiêu của xưởng trong báo cáo bot.

Đợt chuẩn `r11` có 192 seed từ 80000 tới 80191 cho mỗi cặp lớp và trình độ. Tầng trung vị của Kiếm Sĩ, Võ phu, Trận sư ở Tứ Nghệ lần lượt là 15/15/14, 22/23/19 và 29/27,5/27. Cùng nhóm trình độ vừa, thử tính đúng đường rối ở mức đỡ 75% (`probe12`) đưa Trận sư lên 20,5 với 96/192 lượt vượt tầng 20. Độ lệch còn 12,2% so với 21,1% ban đầu. Nới đường theo bán kính thân người (`probe13`) chỉ có 95 lượt vượt tầng 20. Đỡ 80% (`probe14`) được 97 lượt và trung vị 21. Chỉ cách một lượt, chưa có xác nhận độc lập đủ để chốt thông số 80%. Mức trong game vẫn là 75%. Chưa xác nhận đạt mốc cân bằng 10% hay chấm điểm chất lượng cuối.

- Build và kiểm tra kiểu đã qua. `r13/sim.log` ghi 12/12 lượt hoàn thành và phát lại khớp, 20/20 bài mẫu thực hiện thành công.
- `rules-same.mjs` so với `7a7915834d36fda6`, ba seed mỗi lớp ở hồ, thêm ba lượt Trận sư với đủ ba lời thề. Tổng cộng 144.000 tick, 1.200 mốc trạng thái và kết quả cuối đều trùng. Log `artifacts/map-enemy-loop/r13/pond-*.log`.
- `workshop-climb.mjs --before=artifacts/map-enemy-loop/r12/dist` tạo bản lưu cũ rồi mở trên bản mới. Khớp tầng 16, tick 44.211, 506 HP, 572 quái hạ, 13.235 điểm. Giữ mã luật cũ sau khi lưu lại. Không còn dấu đòn thừa. Ảnh và kết quả nằm ở `artifacts/map-enemy-loop/r13-old`.

## Vòng 14 · Đưa bốn xưởng vào vé Tháp Vô Hạn

Vào Tháp mặc định sinh lộ trình từ seed do bảng cấp. Xưởng vào các chặng 6–10, 16–20, 26–30, 36–40 trong mỗi 45 tầng. Nhật Luyện, Tầng Kiếp, các bài tập và bản lưu hồ cũ đi theo luật tương ứng. Nút Tập Tứ Nghệ chọn bài, không tạo lượt leo tính điểm. Vẫn đọc hai đời bản lưu xưởng trên máy. Phiếu do bảng ký và thế giới đổi Tro theo mức cũ. Không viết đường cộng Tro ở client.

- Đo tách biệt phương án tăng giảm sát thương trực diện của Bày Trận từ 75 lên 80% và các mức cộng 3, 5, 7 máu tối đa mỗi Pháp Lực sau cụm đầu. Ở 192 seed 90100–90291, trung vị Trận sư nhóm thường lần lượt là 19, 20,5, 22 và 22. Chọn cộng 5, giữ mức giảm 75% và quy tắc dùng bình phong với mảnh gốm. Xem `artifacts/tower-main/{e80,hp3,hp5,hp7}`.
- `artifacts/tower-main/r14/balance.jsonl` gồm 1.728 lượt mặc định từ seed 80000–80191, không bật bất tử. Theo Kiếm Sĩ / Võ phu / Trận sư, trung vị ba nhóm từ 15/15/14 · 22/23/19 · 29/27,5/27 ở vòng 11 thành 15/15/15 · 22/23/22 · 29/27,5/28. Chênh lệch đo theo (lớn nhất − nhỏ nhất) / nhỏ nhất. Kết quả sau là 0%, 4,55% và 5,45%. Đây là phép đo bot, không phải mức thắng của người thật.
- Mã thử `f6d1d4ac0b8a84ca`. Build, kiểm kiểu, tài nguyên, chữ, mô phỏng, bài mẫu và web fight/summer qua. Hai kiểm tra vé cũ và thao tác vào bài tập trên trình duyệt thất bại. Xem `artifacts/tower-main/r14/gates.log`. Sửa phân biệt vé di trú thiếu mã từ trước với vé vừa xin, chỉ định đúng nút luyện tập khi dòng giới thiệu ở sảnh cũng có tên bản mở rộng. Kiểm tra máy chủ thế giới với PostgreSQL riêng đã qua 35/35 bài.

## Vòng 15 · Bản lưu, kiểm chứng lượt và phát lại

Mã thử `80658f2d7467b895`. Xóa trạng thái xưởng khi kiểm thử quay lại tầng 1–5. Đưa kiểm tra hai chu kỳ vào chính đường khởi tạo lượt thường. Thêm kiểm tra lưu trong lúc có đòn báo trước ở tầng 8, tua qua ranh giới tầng 5–6 và đối chiếu đầu ra khi đi đến tầng 11.

- `artifacts/tower-main/r15/gates.log` ghi build, type, UI, assets, cycles, sim, main, words, lessons, web đều qua. Bộ trọng tâm 382 bài qua, một bài cần PostgreSQL. Thử độ bền 90 tầng kết thúc ở tầng 91, gặp 18 trùm. Chỉ bài độ bền bật bất tử.
- Kiểm tra đầu tiên gửi phiếu khi chạy đồng thời nhiều tác vụ gặp ECONNRESET và hết thời gian. Dùng kết nối mới cho từng yêu cầu trong máy chủ thử để kết nối nhàn rỗi không hết hạn trong lúc đồng bộ mô phỏng. `artifacts/tower-main/journey2.log` qua cả hai kiểm tra, gồm đủ bốn xưởng trên bảng chung và bảng lớp, tài khoản Võ phu nhận đúng 30 Tro một lần sau 10 tầng dù gửi lại cùng phiếu. Bảng SQLite trong bộ nhớ, PostgreSQL kiểm thử, khóa thử tạo riêng. Không có điểm, Tro hay dịch vụ thật bị thay đổi.

## Vòng 16 · Bảng điểm và Tro qua giao diện

Mã thử `150c0af817a2b319`. Thông báo ngã xuống, nguồn mất máu nhiều nhất, sổ và tua lại phân biệt loài, tinh anh và trùm xưởng với quái hồ dùng chung thân chiến đấu. Khi chạy từ bản ghi cũ, chọn đường đi theo mã đã lưu.

- `scripts/verify/tower-ranked.mjs` đi từ sảnh qua Vào Tháp bằng hồ sơ mới cho từng lớp. Điều khiển bot dùng đầu vào thật, tua nhanh mô phỏng và đồng hồ của bảng thử, không sửa HP hay tầng. Dừng điều khiển ở trùm tầng 10, ký tên sau khi gục. Kiếm Sĩ, Võ phu, Trận sư đều hiện hạng chung và hạng lớp. Mỗi nhân vật nhận 27 Tro cho 9 tầng đã qua, một phiếu trong PostgreSQL. Bảng tạm, tài khoản thử. Log `artifacts/tower-main/r16/ranked-*.log`.
- `rules-same.mjs` so bản trước khi ghép và bản mới với lộ trình dành cho bản lưu cũ, 6 lượt mỗi lớp, tối đa 540 giây mỗi lượt. 568.559 tick, 4.737 mốc và cả 18 kết quả cuối khớp. Xem `artifacts/tower-main/r16/old-*.log`.
- Kiểm kiểu và build qua. Khi chạy tất cả, 4.715 đạt, 222 bỏ qua và 47 thất bại. Nhiều bài đặt trùm hồ vào tầng nay đã thuộc xưởng, một bài chỉ hiểu cảnh báo của quái hồ. Kiểm tra này còn phát hiện lỗi thật ở hướng đi của thuyền và đoàn quân.

## Vòng 17 · Hướng qua hồ và kiểm tra chuyển cảnh

Mã thử `a3039391098695f7`. Đếm số lần trở lại hồ để thuyền và quân đổi phía qua mỗi lần gặp. Vẫn tính độ khó và hồn theo tầng thực. Kiểm tra hai bên ranh giới tầng 45–46. Cập nhật kiểm thử cửa vào, thời tiết, trùm, tay cầm và nguồn báo đòn cho cả hai lộ trình. Các bài cần chính xác hồ cũ chọn lại đường hồ. Bài chính đi qua các mốc mới.

- Kiểu, build, tài nguyên, mô phỏng, hai chu kỳ và chữ đều đạt. Trong nhóm kiểm thử lộ trình, 554 đạt, 5 bỏ qua, 3 lỗi. Một lỗi thuộc thời điểm quái trợ chiến xuất hiện. Hai lỗi còn lại chỉ ra đòn hẹn giờ vẫn còn trong trạng thái vừa ngã.
- `artifacts/tower-main/r17/balance.jsonl`. 1.728 lượt ở 192 seed gốc cho trung vị 15/15/15, 22/23/22 và 28/25/28. Nhóm cao lệch 12%, vượt ngưỡng 10%. Trong 192 lượt Võ phu trình độ cao, 32 dừng ở tầng 23, 35 ở tầng 24, 18 ở tầng 25. Chỉ 94 lượt sang được tầng 26. Cần thử lại riêng độ bền cận chiến. Không giữ kết quả cân bằng vòng 14 làm số cuối.

## Vòng 18 · Kết thúc đòn và hồi quy

Mã thử `464242e05b637389`. Khi một nét đánh hoặc mảnh men làm người chơi gục, dọn các đòn chờ, dấu và mảnh men ngay trong bước mô phỏng đó. Hai ca kết liễu riêng đã qua. Kiểm tra bot đối chiếu đòn báo trước với chủ đòn đang sống, trừ khi trận đã kết thúc. Kiểm tra trợ chiến đợi đúng thời điểm quái xuất hiện.

- `artifacts/tower-main/r18/gates.log` qua kiểm kiểu, build, tài nguyên, mô phỏng, hai chu kỳ, toàn bộ Vitest và chữ. Trong thư mục `tests`, 4.766 đạt, 222 bỏ qua, không có bài thất bại. Chạy với vết gọi cảnh báo chỉ ra bài thử cũ `tests/world/tally.test.ts` tạo kết nối giả và không giải phóng sau trận.
- Đối chứng trước khi đổi hướng ở hồ, 1.728 lượt độc lập với đầu vào lượng tử hóa như bản ghi thật, seed 100300–100491, cho 15/15/15, 22/23/22, 29/29/28. Xem `artifacts/tower-main/hold1/balance.jsonl`. Tiếp tục đo lại khi đổi hướng.

## Vòng 19 · Kết nối, bảng tuần và chuyển bản lưu

- Sau một lần chờ kết quả, bảng gỡ trình lắng nghe hủy khỏi tín hiệu, kể cả khi hết thời gian chờ. Bài thử đấu trường trả từng WorldLink sau mỗi trận. 36/36 kiểm tra tập trung đạt, hết cảnh báo `offline`, không tăng ngưỡng lắng nghe. Bổ sung xác nhận điểm thực sự nằm trên bảng tuần, chung và theo lớp. `artifacts/tower-main/r19/receipts.log` qua 84/84 bài với PostgreSQL riêng, gồm cả giới hạn ngày, phiếu trùng, ba lớp và đủ bốn xưởng.
- `artifacts/tower-main/r19/gates.log` qua kiểu, build, tài nguyên, 385 kiểm tra trọng tâm (một bài riêng cần PostgreSQL), chữ, 12 lượt và 20 bài mẫu, hai chu kỳ, bài học và Sandbox. Dừng kiểm thử giao diện khi Chromium dùng phần mềm cùng nhiều tiến trình mô phỏng. Chuyển các bài giao diện sang Chromium có GPU khi máy hỗ trợ. `r19gpu/gates.log` qua, đối chiếu 12/12 bản ghi trình duyệt với Node. Giới hạn số trang đồng thời của bài kiểm tra web bằng `--jobs`, mặc định vẫn 5 trang trên GPU và 1 trang khi chạy phần mềm.
- `artifacts/map-enemy-loop/r19-old/climb.json` và `r19-early/climb.json` mở bản lưu từ hai phiên bản `8759124fc18bcfa1` và `7a7915834d36fda6` ở tầng 16, tick 44.211. Cùng lịch sử trước và sau khi tải lại, giữ mã luật, không dựng cảnh giữa chừng, không tải mô hình của xưởng cũ, không sót cảnh báo. Chỉ có hai yêu cầu mô hình trong mỗi lần mở.
- Sửa lệnh đo hiệu năng để truyền sân đầu tiên vào trình duyệt, tránh tham chiếu biến chỉ tồn tại trong tiến trình Node. Chỉ thay lệnh kiểm thử.

## Vòng 20 và 20b · Nội Lực, nút Vào Tháp và chuyển động

Mã thử `ab4dcbd576ccd386`. Tăng máu tối đa **chỉ khi tăng lực từ chặng thứ hai của lượt thường**. Kiếm Sĩ giữ nguyên thông số. Võ phu đứng gần nhiều địch, dễ nhận liên tiếp đòn của xác, ma trơi và quỷ dù khi về hồ ở tầng 21–25.

| Máu mỗi Nội Lực | Qua tầng 25, nhóm cao | Qua tầng 27 | Tầng trung vị | Tầng trung bình |
| ---: | ---: | ---: | ---: | ---: |
| 37 | 94 | 90 | 25 | 27,8 |
| 38 | 96 | 92 | 25,5 | 28,0 |
| 39 | 97 | 94 | 26,5 | 28,1 |
| 40 | 99 | 96 | 27,5 | 28,3 |

192 seed 80000–80191, cùng bot và vòng thuyền mới. Xem `artifacts/tower-main/{r17,f38,f39,f40}`. Chọn 40 vì sát Kiếm Sĩ 28,31 và Trận sư 28,02 ở nhóm cao. Trung vị nhóm thường vẫn 23. Kiểm tra lại các mức 39 và 40 với bản ghi ở 192 seed 100300–100491 cho cùng trung vị 23 và 28 ở hai nhóm này. Không sửa hệ số đánh hay thời gian chiêu.

- `r20/balance.jsonl` và `r20/hold.jsonl`, mỗi bộ 1.728 lượt không bảo hộ. Bộ chính 15/15/15, 22/23/22, 28/27,5/28. Bộ độc lập bật `--recorded` để lượng tử hóa hướng điều khiển như lượt thật cho 15/15/14,5, 23/23/21, 28/28/28. Độ lệch cao nhất của mỗi bộ là 4,55% và 9,52%.
- `r19-gpu-web/web/report.json` cho thấy ba lỗi. Bài thử mong gặp lại trùm hồ ở tầng 20 trong khi nơi đó đã là Thủy Đình. Đối chiếu trùm lặp ở tầng 50, kiểm tra riêng màn ra mắt của ông trùm phường rối. Khi đã mở đủ 5 vũ khí ở 640 × 320, menu che mất nút vào. Chuyển phần giải thích lớp sang cạnh lựa chọn hình thể, giữ vùng bấm cao 44 px và cho chữ trong nút xuống dòng. Kiểm tra đến tâm nút ở 568 × 320, 640 × 320, 740 × 336, 844 × 390 và 390 × 844. `r20live.log` qua cả hai ngôn ngữ.
- Khi bật giảm chuyển động lúc trò chơi đang chạy, việc đọc truy vấn hệ thống trong khung hình có thể khiến trình lắng nghe không nhận thay đổi. Lưu kết quả khi đổi thiết lập và dùng cùng một giá trị cho camera, thời tiết và chớp sáng. Nếu tắt cảnh quay thì dừng ngay cảnh đang chiếu. Lần đầu tên biến trùng với thuộc tính điều khiển hiệu năng. Kiểm kiểu phát hiện, đã sửa và build lại. `r20b/media.log` nhận đủ các lần thay đổi tại sảnh và trong trận. Camera ở trùm khi giảm chuyển động giữ độ cao trên 15 m.
- `r20b` qua type, build, 12 bản ghi giao diện. Lệnh kiểm tra phím tự đánh cũ bấm F, trong khi cấu hình hiện tại là T. `r20/receipts.log` có 94 bài đạt và một lỗi khi nạp riêng Võ phu trước bảng lớp. Truy nguyên đến biến hàm chưa được gán khi hai mô-đun nhập lẫn nhau.

## Vòng 21 và 21b · Phiếu theo lớp, hạng tuần và kiểm tra chéo

- Mã thử `9913548d597c789c`. Chuyển các hàm khởi tạo lực của Võ phu và Trận sư sang khai báo hàm để mô-đun nạp trước bảng lớp không thấy biến chưa gán. So với vòng 20, 18 băng chạy 864.702 tick, so tại 7.199 trạng thái, khớp cả ba lớp. Kiểm tra phím của giao diện dựa trên thiết lập hiện hành. Thêm lượt đối chiếu trùm xưởng ở tầng 20 và Thạch Đăng Vệ khi trở lại tầng 50. `artifacts/tower-main/r21` có typecheck, build, kiểm tài nguyên, kiểm chữ, 12 lượt qua xưởng, 90 tầng, 46 kiểm tra trình duyệt và 95 bài với PostgreSQL đều qua.
- Thêm bài dùng vé Kiếm Sĩ seed 100368, mùa Xuân, thao tác bot bình thường, không bất tử và không nhảy tầng. Tạm lưu giữa đòn ở tầng 8 rồi tiếp tục. Lượt đi qua Men, Giấy, Rối và Đồng, hạ 8 trùm và gục ở tầng 42. Máy chủ phát lại lượt từ đầu, ký phiếu và xác nhận **123 Tro**. Lần đầu bài thử tìm nhầm thành tích Kiếm Sĩ trong nhánh hồ sơ lớp phụ. Đã đọc đúng trường `profile.proven` cho Kiếm Sĩ và `profile.callings.fist.proven` cho Võ phu. `r21b/journey2.log` qua cả hai lượt, bao gồm gửi lại phiếu, kiểm tra ví và sổ đối ứng. Tài khoản thử, khóa cục bộ, cơ sở dữ liệu cô lập.
- Thêm 576 lượt ở trình độ vừa, có lượng tử hướng của băng chơi, seed 150400–150591. Bộ này cho 22/23/20, lệch 15% dù hai bộ trước đã đạt. Dùng cả ba để kiểm tra lại tăng máu, ghi kết quả theo từng bộ. Không thay ngưỡng 10%.

## Vòng 22 · Khung nhìn khi đánh trùm và ba mức tăng Pháp Lực

- Bản kiểm tra `r21-full` bắt được cảnh trùm Thủy Đình có hai dòng nhắc và vòng tầng quá lớn. Tại 1280 × 720, giao diện che 11,2% lúc đánh thường và 15,2% lúc gặp trùm, vượt mức 11% và 14%. Rút gọn câu nhắc tiếng Anh và tiếng Việt, giữ chi tiết ở bài tập. Chỉnh kích thước vòng tầng theo độ cao. Bản dựng riêng `artifacts/tower-main/r22/dist` còn 10,7% và 13,8%. `slots/` và `slots2/` lưu ảnh hai lần đo.
- Màn dọc 320 × 568 có ba nút công cụ 44 × 44. Nút ở mép phải lấn 17 × 22 px vào vùng bấm Xuyên Vân. Hàng này và dàn kiếm nay tính độ cao theo cả hai hàng kỹ năng. Giữ nguyên độ lớn vùng chạm. Không còn giao nhau ở tầng thường và tầng trùm. Chỉnh kiểm tra tay cầm để so mã kiếm trận, sửa phím phóng kiếm trong bài Cư Hợp. Các bài thử trùm hồ ở `tower-callings.mjs` dùng lượt hồ thứ hai, tầng 15.
- Thử trong tiến trình mô phỏng bằng `--set=seal.force.towerHealth=...`, 192 lượt mỗi ô. Giữ nguyên thời gian phản ứng, độ nhận biết, lịch quái, chỉ số tấn công và thứ tự hạt giống. Hai bộ sau lượng tử hướng như bản ghi của game. Các cột mỗi ô ghi tầng trung vị của Trận sư ở các mức mới / vừa / cao.

| Máu khi tăng lực sau tầng 5 | Bộ 80000 | Bộ 100300 | Bộ 150400, chỉ nhóm vừa | Trung bình nhóm vừa, bộ 150400 |
| ---: | --- | --- | ---: | ---: |
| 14 | 15 / 22 / 28 | 14,5 / 21 / 28 | 20 | 20,35 |
| 16 | 15 / 22 / 28 | 15 / 22 / 28 | 20,5 | 20,47 |
| 18 | 15 / 23 / 28 | 15 / 22 / 28 | 22 | 20,82 |
| 20 | Không đo | Không đo | 22 | 21,28 |

Bộ thứ ba cho Kiếm Sĩ 22 và Võ phu 23. Lấy 18 vì là mức thấp nhất trong bốn mức thử đưa độ lệch ở bộ thứ ba về dưới 10%, đồng thời giữ nhóm cao quanh 28 ở cả hai bộ. Số liệu ở `artifacts/tower-main/{r20,r21,seal16,seal18,seal20}`. Chạy lại trực tiếp bản đã sửa, không truyền tùy chọn đổi chỉ số.

## Vòng 23 · Đường leo chung và độ lệch giữa các lớp

Đã chốt bộ luật `5ac469612e8e0991`, truyền các thao tác như lúc chơi. Không chỉnh chỉ số qua dòng lệnh, không bất tử. Bài cân bằng dùng 192 seed cho mỗi ô của từng lớp và trình độ. `artifacts/tower-main/r23/{balance,hold,mid}.jsonl` lưu 1.728, 1.728 và 576 lượt, tổng cộng 4.032. Cột dưới ghi Kiếm Sĩ / Võ phu / Trận sư. Độ lệch là trung vị lớn nhất chia trung vị nhỏ nhất rồi trừ 1.

| Trình độ | Trước sửa lớp, bộ 80000 | Sau sửa, bộ 80000 | Bộ 100300 có ghi băng | Bộ 150400 có ghi băng | Lệch lớn nhất sau sửa |
| --- | --- | --- | --- | --- | ---: |
| Mới | 15 / 15 / 14 | 15 / 15 / 15 | 15 / 15 / 15 | Không đo | 0% |
| Vừa | 22 / 23 / 19 | 22 / 23 / 23 | 23 / 23 / 22 | 22 / 23 / 22 | 4,55% |
| Cao | 29 / 27,5 / 27 | 28 / 27,5 / 28 | 28 / 28 / 28 | Không đo | 1,82% |

- Độ lệch ở nhóm vừa giảm từ 21,05% xuống tối đa 4,55%. Đạt mục tiêu 10% theo trung vị ở 7/7 nhóm. Hai bộ đủ trình độ có tầng trung bình 14,75 / 15,72 / 13,73 ở nhóm mới, 21,80 / 24,13 / 21,72 ở nhóm vừa và 28,27 / 28,32 / 29,22 ở nhóm cao. Các bộ trên đã tham gia lựa chọn chỉ số. Ở nhóm mới, số lượt tới được tầng 16 là 124 / 118 / 55 trên 384 mỗi lớp. Trận sư mới cần được theo dõi khi có người thật chơi.
- Giữ nguyên Kiếm Sĩ. Từ tầng 6 của lượt thường, mỗi lần tăng Nội Lực cộng 40 máu thay cho 37, tăng Pháp Lực cộng 18 thay cho 9. Giữ mức mới khi trở về hồ. Không cộng bù những lần đã tăng. Bày Trận cắt đường đòn trực tiếp giảm 75% lực đánh. Bài tập, Nhật Luyện, Tầng Kiếp và lượt cũ giữ mức tăng máu cũ.
- `r23` qua kiểu, tài nguyên, build, chữ, 12 lượt năm tầng và hai chu kỳ. Bộ tổng có 4.764 đạt, 223 bỏ qua và 3 lỗi. Một truy vấn chiều rộng mới ở màn kết quả vi phạm quy ước CSS. Đã dùng lưới tự co theo khoảng trống. Bài phát lại và bài mở lại bảng khi hết mùa vượt thời hạn 60 và 30 giây khi chạy cùng các tiến trình khác. Chạy lại trên nền nhánh phát hành, giữ nguyên thời hạn của repo.

## Vòng 24 · Nhận Tro trên giao diện và bảo toàn hồ cũ

- Tài khoản thử trên Chromium vào bằng **Vào Tháp**, vé do bảng thử phát. Ghi cả hạng chung, hạng theo lớp và hạng tuần. Ba lớp cùng nhận 27 Tro sau 9 tầng. Lượt đi qua Lò Men, Bến Giấy Dó, Thủy Đình và Đài Trống Đồng bằng Kiếm Sĩ, song kiếm, mùa Xuân, seed 100368 gục ở tầng 42. Đã qua 41 tầng, hạ 8 trùm và nhận 123 Tro. Máy chủ phát lại đến tick 105848. Xem [ảnh của lượt này](docs/tower/kiem-thu-tu-nghe.md).
- Khi người chơi có nhiều phước lành, phiếu từ máy chủ đến trễ khiến nút dưới che mất hạng theo lớp. Chừa chỗ cho cả biên nhận và hạng. Trên 1366 × 768, dòng cuối của hạng kết thúc ở y = 606 px, dãy nút bắt đầu ở y = 615 px. Khi hẹp, tiền thưởng và hạng xếp dọc. Kiểm tra cả trên khung chạm ngang và dọc.
- Bổ sung bài mở đủ 50 tầng hồ trong hai chu kỳ. Đối chiếu vị trí đò, trúc, hướng Âm Binh, Quỷ Môn, trùm và thứ tự trùm với lộ trình hồ trước mở rộng. Các tầng hồ từ chặng hai đến chặng năm dịch đến 11–15, 21–25, 31–35, 41–45. Tầng 46–50 ở hồ tiếp. Kiểm tra ngoài lộ trình với Nhật Luyện, Tầng Kiếp và bản lưu cũ.
- Nhánh phát hành được tách từ `origin/main` để không mang theo công việc cục bộ khác. Bản trên `02d85e61` qua kiểm tra kiểu, tài nguyên, build thường, build `VITE_WORLD=1`, 12 bài chữ và kiểu dáng, 97 bài với PostgreSQL, 12 lượt tập có phát lại, 20 bài mẫu và hai chu kỳ 90 tầng. Bài 90 tầng dùng bảo hộ để đo đường đi. Các bài có hạng và trả thưởng dùng nhân vật có thể chết, khóa thử, bảng trong bộ nhớ và cơ sở dữ liệu tạm. Không gửi lượt thử lên bảng công cộng.

## Vòng 25 · Đưa lên nền main đang phục vụ người chơi

- Đối chiếu `11fb9f91` với bộ luật `8e16d7ad11f40890` mà `/api/healthz` đang trả về. Dựng lại bộ luật từ đúng commit này, xác nhận trùng mã rồi dùng `scripts/verify/rules-same.mjs` so với `5ac469612e8e0991`. **18/18 băng cũ** qua, 568.559 tick, 4.737 mốc so trạng thái và cả 18 kết quả cuối giống nhau. Kiếm Sĩ đi tới tầng 15, Võ phu và Trận sư tới tầng 12 qua lối hồ cũ. Sáu lượt mỗi lớp, tối đa 540 giây mỗi lượt, không bỏ trường dữ liệu nào. Nhật ký nằm ở `artifacts/tower-main/rh-pond/`.
- Giữ phần phản hồi khi kỹ năng chưa sẵn sàng từ main. `tower-refusals.mjs` đạt trên 6 trường hợp. Giao diện đã có thêm thước thăng bằng trùm. Khi ép hiển thị các thành phần đồng thời trong `rg/web`, khung trùm vượt mức 14% ở 1280 × 720 và chiếm 31,3% ở 667 × 375. Tách câu nhắc ngắn cho hai pha của mỗi trùm, giữ hướng dẫn dài lúc giới thiệu. Giảm khoảng trắng dưới thanh máu. `rh/web` đạt đủ 35 phép kiểm tra, gồm cả Hộ Pháp. Tầng thường và trùm lần lượt còn **10,7% / 13,8%** và **27,9% / 29,6%**. Giữ giới hạn cũ 11% / 14% và 28% / 31%. Bài Hộ Pháp đợi nhân vật thu kiếm trước khi lướt, không dựa vào 300 ms trên đồng hồ thật.
- Vé ngẫu nhiên có lúc Võ phu tự đánh thắng trùm dù bot đã buông tay. Để thử chính xác trường hợp nhận 27 Tro, bảng thử phát vé cố định 321 / 322 / 327, bot gửi thao tác tắt Tự đánh từ tầng 10. Băng chơi có cả thao tác này. Lượt dài vẫn dùng seed 100368 và điều khiển như cũ.
- Trong báo cáo cân bằng, hiệu ứng nung gốm ghi đè hiệu ứng tới dấu trong cùng tick. Theo dõi lần chạm dấu ngay tại lúc hiệu ứng xuất hiện trong tiến trình đo. So lại 96 lượt từ 80000–80031, ba lớp, trình độ vừa. Một dòng đổi riêng số lần Mượn Nghề, Kiếm Sĩ seed 80018 có một lần kích hoạt ở Men. Tất cả các trường chiến đấu, thời gian, địa điểm, tử vong và số lần phản giữ nguyên. Bốn bài lướt chủ động trong `tests/workshops.test.ts` kiểm tra tác động thật. Không dùng thống kê số lần Mượn Nghề của máy đo cũ để suy ra hiệu quả cơ chế.
- Bản `rh` qua typecheck, kiểm tài nguyên, hai bản dựng, 12 bài chữ và quy chuẩn CSS. `rg` qua 12 trận trên Chromium đối chiếu với Node, tạm dừng ở tick 363, tải lại được lượt tập cũ.

## Vòng 26 · Chuyển sân, đổi pha và biên nhận

- Ảnh kiểm tra cho thấy nếu vào thẳng bài tầng 1 từ bài trùm sân khác, HUD còn có thể vẽ thanh máu cũ. Gỡ trạng thái hiển thị khi chuyển cảnh, kiểm tra tên trùm hiển thị đúng lúc ngay trong bài chụp. Đạt cả 12 ảnh ở `ri/medium` và kiểm tra khe trắng trong bài học. Bổ sung [ảnh khi đông địch nhất cho từng lớp](docs/tower/kiem-thu-tu-nghe.md#khi-đông-nhất). Các lượt đánh thắng thật với 10–13 địch tại mốc đông nhất cho phép nhìn cả tư thế, đường trúng, hiệu ứng kỹ năng và lớp giao diện. Chạy lại ba vòng qua đủ 4 xưởng × 3 lớp và về hồ, 39 lần đo. Tài nguyên ổn định khi về hồ sau khi làm nóng, khi hủy còn 0 hình học, 0 kết cấu, 0 byte theo bộ đếm và 7 chương trình shader.
- Cả hai bản lưu bài tập từ bộ luật `7a7915834d36fda6` và `8759124fc18bcfa1` về đúng tầng 16, tick 44.211, Bến Giấy Dó. Lượt lưu cũ vẫn dùng luật cũ khi tiếp tục. Không dùng đường vào bài tập để trả Tro.
- Lượt Vitest cục bộ khi có nhiều trình duyệt cùng chạy báo 9 ca quá 5 giây và 2 ca sai thực sự. Hai bài của hồ giả định tầng 10 có trùm hồ. Gắn tuyến hồ cũ cho đúng đối tượng, giữ các ngưỡng và số lần gầm, bổ sung kiểm tra phá thế, hồi thế, đòn đang chuẩn bị và thay đổi pha cho bốn trùm mới. Tách lời nhắc nửa máu tiếng Việt và tiếng Anh. Trùm hồ gầm và tạm miễn đòn, trùm xưởng xóa thế nhưng vẫn ra đòn đã báo. Không thay đổi luật chiến đấu cho vừa bài thử. Kiểm tra lại 99 ca liên quan và nhóm thế giới bị quá thời gian đều qua.
- `rj` qua kiểm tra kiểu, tài nguyên, bản thường, bản có thế giới, hợp đồng giao diện máy tính và bài học. `rk-build` qua bản dựng, 12 kiểm tra từ và CSS, xuất giao diện máy tính, 122 bài Python và 8 kiểm tra cầu nối native. Chưa chạy bản đóng gói UE5 trên thiết bị.

- Khi có nhiều phước lành, bảng đã hiện đủ hạng nhưng còn cuộn mất phần đầu số tầng sau khi nhận Tro. Ở vùng kết quả rộng từ 620 px, đặt kỷ lục cạnh tầng sau khi ký tên. Thêm kiểm tra tự động vị trí số tầng trong `tower-ranked.mjs`. Dựng lại `rk`, chơi lại vé 100368. Ở 1366 × 768 đầu số tầng nằm tại y = 22,94 px, hạng kết thúc tại 606,64 px, nút bắt đầu tại 615,02 px. [Kết quả tầng 42](docs/tower/images/main-ranked.jpg) có 58.165 điểm, 8 trùm và 123 Tro. Phát lại xác thực cả hạng chung, hạng tuần, hạng theo lớp và hạng tuần theo lớp trên bảng thử.

## Vòng 27 · Đối chiếu ngân sách với main

- Bản `7c4d3abf` trên [PR 361](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/361) qua 5.056 bài trong `pnpm test` trên GitHub, 223 bỏ qua theo cấu hình. Qua nhóm chiến đấu, màn hình, thế giới mở và kiểm tra desktop trên Windows cùng Linux. Khi tách riêng thư mục `tests` trên máy phát triển và chạy 2 tiến trình với thời hạn mỗi bài 90 giây, 5.045 qua và 223 bỏ qua. Không sửa thời hạn của CI.
- Trên Chromium tăng tốc ở 1280 × 720, DPR 1, Hạ, mỗi lần đo 300 giây với 19 lần đổi tầng và sân. `rk-perf` trước tối ưu có 35.592 khung thấp và 35.067 khung vừa, cả hai đạt P95 8,4 ms. Mỗi mức có 9 khung từ 100 ms, 6 trùng thời gian tải. Đỉnh 127,638 / 161,122 MiB. Đây là bài đổi sân, khác bài phát lại ở khung chuẩn ngân sách VRAM.
- [Kiểm tra kết xuất](https://github.com/nguyenbinhanltv/soul-stealer-rpg/actions/runs/53138868693/job/164551838157) phát hiện hồ dùng **157** chương trình shader ở mức cao thay vì tối đa 156. Tải hai bộ số đo `play-regression` của [main](https://github.com/nguyenbinhanltv/soul-stealer-rpg/actions/runs/53133312468) và PR. Ở mức thấp là 153 và 154. Số tam giác, số lệnh và ảnh chính ở đầu lượt khớp. Chưa tải bốn gói hình xưởng. `Post.compile` biên dịch cả lưới ẩn của dấu báo đòn.
- `rl` khởi tạo một bộ đệm khi vào xưởng, dùng chung trong năm tầng và giải phóng khi trở lại hồ. Trước lần vào đầu tiên, bỏ được cả bộ đệm đánh dấu 24.576 đỉnh và việc biên dịch shader sớm. Kiểm tra mới theo dõi cả số lần gọi `dispose` và việc tạo lại dấu khi quay trở lại. Không nâng giới hạn. Kiểm tra lại đúng quy trình `profile.mjs`, `budgets.mjs` và `journal.mjs` với SwiftShader trên bản dựng cục bộ. Ở các tick 32 / 51 / 68 đều còn 156 chương trình, mức thấp tối đa 153. Trên cao trung bình 117 lệnh, 1.101.603 tam giác. Gói đầu 12.943.278 byte, giới hạn 13.750.000 byte. Qua kiểm tra màu bốn ảnh, sáu lượt hạ/tăng chất lượng, phục hồi WebGL và phát lại bản lưu.
- `rl` qua typecheck, tài nguyên, 62 bài tập trung, bản web, bản `VITE_WORLD=1` và kiểu giao diện máy tính. Mở trang thường trong hồ sơ Chromium trống, xác nhận nút Vào Tháp và 4 tên trùm, khởi động bài mẫu trống đồng. Kiểm tra đủ 4 GLB và 4 WebP từ bản đóng gói.

## Vòng 28 · Kiểm tra độc lập sau khi chốt ba lớp

- Không dùng bộ này để chọn chỉ số. Chạy `node scripts/verify/tower-balance.mjs --from=260101 --runs=192 --recorded --jobs=3 --more --record=artifacts/tower-main/rl-balance/test.jsonl` trên nhánh phát hành. Đủ 1.728 tổ hợp duy nhất, không bỏ lượt thua, không bật bảo hộ. Mỗi lớp và trình độ có cùng 192 seed. Cộng 4.032 lượt kiểm tra cân bằng trước đó là **5.760 lượt** trên cấu hình cuối.
- Theo thứ tự Kiếm Sĩ / Võ phu / Trận sư, trung vị nhóm mới **15 / 15 / 15**, vừa **22 / 23 / 22**, cao **31 / 29 / 29**. Chênh lệch trong mỗi nhóm lần lượt 0%, 4,55%, 6,90%. Cả ba dưới 10%. Trung bình nhóm cao lần lượt 28,99 / 29,10 / 29,08. Nhóm mới đến tầng 16 có 53 / 63 / 31 lượt trong 192. Trận sư mới gục 79 lần đúng tầng 15 ở hồ. Loạt mảnh men kết liễu 40 lượt Trận sư mới. Cần quan sát thêm người chơi mới dùng tấm gốm ở Men và giữ máu lúc trở về hồ.
- Ở bộ độc lập, số chặng qua trùm trên số chặng đã vào là 871 / 952 tại Giấy, 572 / 783 tại Men, 750 / 847 tại Rối, 751 / 895 tại Đồng. Thời gian trung vị khi qua chặng lần lượt 210, 257, 249, 232 giây. Các lần kích hoạt Mượn Nghề trên số dấu tồn tại ít nhất một tick là 101 / 2.389, 69 / 1.994, 147 / 3.145, 184 / 2.453. Bot có thể lướt qua dấu trong lúc né. Không dùng tỉ lệ này để suy đoán ý định của người chơi.
- Bài C++ cho cả Windows, Linux và macOS trên PR đã đạt ở `7c4d3abf`. Bài chạy đủ 12 lượt ở trình duyệt và khôi phục lượt cũ đều đạt sau thay đổi shader. Ba lần trở về cùng một hồ ở `rl-measure` có cùng 115 geometry, 85 texture, 164 chương trình và 156.292.180 byte. Giảm 565.248 byte so với 156.857.428 trước thay đổi. Đây là lúc đã đi qua đủ 4 xưởng và 3 lớp. Giới hạn 156 ở vòng 27 áp dụng cho khung kiểm chuẩn đầu lượt.

## Vòng 29 · Đo riêng từng xưởng

Lệnh `workshop-gallery.mjs rm-perf low --seconds=300 --fixed --check` và tương tự với `medium`. Dựng lại trước khi đo. Cùng GPU, Chromium, độ phân giải 1280 × 720, DPR 1, mùa Hạ, seed 321, Kiếm Sĩ. Khóa mức đồ họa, không hạ tự động. Bài đo dùng bảo hộ, vào lần lượt 20 cặp xưởng và tầng ở mỗi mức, cứ 15 giây chuyển một lần. Máy cũng đang chạy một số bài kiểm tra khác. Số đo thời gian chịu ảnh hưởng của tải hệ thống. Mốc vòng 0 chưa ghi cờ tự điều chỉnh. Có thêm số liệu với tùy chọn mặc định ở vòng 27.

Bổ sung `bySite` vào tệp `perf.json`. Khung đầu sau lệnh chuyển tính vào sân đích, bao gồm thời gian tải. Tổng số khung và tổng số lần khựng của bốn sân phải bằng số chung. Kiểm tra ngưỡng P95 33,3 ms ở mức thấp và 20 ms ở mức vừa cho từng sân lẫn số chung.

| Mức | Sân | Khung | P95 / P99 (ms) | Từ 100 ms | Lệnh vẽ P95 | Tam giác P95 | Đỉnh MiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Thấp | Giấy | 8.788 | 8,4 / 8,5 | 7 | 83 | 567.761 | 127,638 |
| Thấp | Men | 8.855 | 8,4 / 8,5 | 1 | 83 | 603.342 | 125,922 |
| Thấp | Rối | 8.857 | 8,4 / 8,6 | 0 | 86 | 656.070 | 125,903 |
| Thấp | Đồng | 8.858 | 8,4 / 8,5 | 1 | 84 | 693.790 | 126,133 |
| Vừa | Giấy | 8.817 | 8,4 / 8,5 | 6 | 125 | 959.777 | 161,122 |
| Vừa | Men | 8.861 | 8,4 / 8,5 | 1 | 125 | 1.027.693 | 157,625 |
| Vừa | Rối | 8.893 | 8,4 / 8,5 | 0 | 128 | 1.127.214 | 157,606 |
| Vừa | Đồng | 8.898 | 8,4 / 8,5 | 1 | 127 | 1.246.301 | 157,835 |

- **Thấp** ghi 35.358 khung. So với vòng 0, P95 8,5 → 8,4 ms, số lệnh vẽ P95 79 → 84, đỉnh 121,810 → 127,638 MiB (+5,828 MiB). Khung chậm nhất tăng từ 225 lên 408,3 ms.
- **Vừa** ghi 35.469 khung. P95 8,4 → 8,4 ms, số lệnh vẽ P95 117 → 126, đỉnh 162,510 → 161,122 MiB (−1,388 MiB). Khung chậm nhất tăng từ 275 lên 383,3 ms.
- **Còn khựng** 17 trong 70.827 khung từ 100 ms. Có 10 khung lúc tải. Hai khung chậm nhất đều ở tick 5 lần vào Men đầu tiên. Giấy có nhiều khung chậm nhất, trong đó có những lần ở tick 116 khi quái xuất hiện. Chưa tách được chi phí biên dịch shader, vẽ vật liệu và tải khác trên máy. Sau khi hủy ở mỗi mức, còn 0 geometry, 0 texture và 0 byte theo bộ đếm, 7 chương trình shader. Bài phát lại theo ngân sách kích thước màn hình lớn hơn ở vòng 10c là phép đo riêng.

## Vòng 30 · Điện thoại, phiên bản máy chủ và độ rõ của biên nhận

- Khi ký tên và nhận Tro ở chiều ngang 844 × 390, cột phải dài khiến số tầng cuộn mất khỏi đầu trang dù cột trái còn trống. Đưa hạng và Tro lên cùng một hàng phía trên nút hành động. Đặt Đổi tên cạnh hạng khi có Tro. Bao gồm cả nút này khi tính chiều cao phần kết quả. Nếu đang sửa tên, giữ nguyên chỗ cho ô nhập. Theo dõi thay đổi kích thước khi người chơi xoay máy.
- [Võ phu nằm ngang](docs/tower/images/main-fist.jpg) và [xoay dọc](docs/tower/images/main-narrow.jpg) cùng một lượt thử qua 9 tầng, hạng chung, tuần, lớp, lớp trong tuần, ví tăng 27 Tro và chỉ có một biên nhận. Bài kiểm tra còn xoay qua 667 × 375, 568 × 320 và 390 × 844. Các cỡ hẹp giữ hạng, nút đổi tên và Tro trong khung, cuộn lên được để đọc chỉ số. Không thu nhỏ chữ hoặc giấu nút. Kết quả là mô phỏng cảm ứng trên máy tính.
- `rn` qua kiểm tra kiểu, tài nguyên, từ điển, CSS, dựng với thế giới và web thường. Phần kiểm tra giao diện máy tính, 122 bài Python và 8 bài cầu nối đều qua. `rn-pg` đạt 97/97 trên PostgreSQL tạm. Trình duyệt vào qua giao diện thật, mở bài mẫu Người Giữ Tiếng Cuối và đối chiếu đúng từng byte của bốn gói GLB và bốn bảng màu WebP. `scripts/verify/practice.mjs` qua đường luyện tập ban đầu bằng SwiftShader. Không dùng tốc độ dựng phần mềm đó để chấm P95.

- Xác nhận lại vé 100368 trên bản đã tính cả nút Đổi tên. Ở 1366 × 768, số tầng bắt đầu ở y = 2,94 px và toàn bộ phần hạng, Đổi tên, Tro kết thúc ở 606,94 px trước hàng nút y = 615,02 px. Lượt vẫn kết thúc đúng tick 105.848, tầng 42 và chỉ nhận một lần 123 Tro.

## Bảng điểm trước và sau

Tự chấm theo năm mục của mỗi tiêu chí ở đầu nhật ký. Mỗi ô ghi **vòng 0 → bản đã kiểm tra**. Không có điểm Perf/Leak tổng hợp ở vòng 0, chỉ có số đo. Không hồi tố một điểm cho vòng đó.

| Xưởng | Spatial | Material/Lighting | Props | Enemy AI/Telegraph | Perf/Leak |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Bến Giấy Dó](docs/tower/images/paper-boss.jpg) | 5,5 → 9 | 4,5 → 9 | 4 → 8,5 | 5,5 → 9 | — → 8,5 |
| [Sân Lò Men](docs/tower/images/kiln-boss.jpg) | 5 → 9 | 5 → 9 | 4,5 → 9 | 5,5 → 8,5 | — → 8,5 |
| [Thủy Đình](docs/tower/images/puppet-boss.jpg) | 4 → 9 | 4 → 8,5 | 3,5 → 9 | 5 → 9 | — → 8,5 |
| [Đài Trống Đồng](docs/tower/images/drum-boss.jpg) | 5,5 → 8,5 | 5 → 9 | 4 → 9 | 5,5 → 8,5 | — → 8,5 |

### Cơ sở chấm

- **Giấy** có hai dòng nước nhận ra từ tâm, nét bút và khoảng trắng bám biên trúng ngay cả khi nét chéo. [Bài đi bộ](docs/tower/images/gap.jpg) và phép thử lệch một tick xác nhận vùng né. Giỏ giấy và nghiên đặt đúng chỗ, nhưng vài cụm cùng hình còn lặp ở hai bờ.
- **Men** có ba lò tách lớp với gạch, men và đất ướt. Ánh nóng trên gạch dẫn về miệng lò. Hình tròn chỉ nơi tạo bình phong, đường đạn cắt tại tấm còn nguyên. [Khi đông](docs/tower/images/kiln-sword-crowd.jpg), rìa đỏ trên gạch nóng vẫn khó nhìn hơn đường sào trên gỗ. Bài này cũng có nhiều lượt gục nhất.
- **Rối** có mái đình, mặt nước trước rèm, cầu, sào và hai nhánh khớp với đường di chuyển. [Đường lao](docs/tower/images/puppet-fight.jpg) đổi hướng tại đúng tâm. Đã đo cả thời điểm khóa hướng trước 42 tick. Ở góc máy cao, vân gỗ nhỏ khó tách khỏi bóng nước và lá.
- **Đồng** có giá treo, trống con, lớp đồng ôxy hóa và các vành hoa văn riêng. Nhịp dừng giả, nhịp đáp và dấu đối diện dùng chung đồng hồ với luật. [Lúc nhiều hiệu ứng](docs/tower/images/drum-seal-crowd.jpg), hoa văn giữa sân và đòn hình tròn còn cạnh tranh thị giác. Ở cận biên, phải dựa vào dấu hướng.
- **Hiệu năng** chấm trên cả vòng đổi sân và từng sân. Đạt cả hai mốc P95. Trừ điểm do khựng ở một số khung khi đổi cảnh, mức cao có ít bộ nhớ dự phòng và mới đo trên một GPU máy tính. Ba lần về hồ có số lượng tài nguyên bằng nhau. Sau khi đóng ứng dụng, bộ đếm WebGL về 0 byte, Three.js còn báo 7 chương trình. Đây chưa phải xác nhận mức cấp phát thực tế của trình điều khiển hoặc kết quả trên điện thoại thật.

Xem [hướng dẫn và ảnh theo lớp](docs/tower/kiem-thu-tu-nghe.md) cùng [sổ tay đòn đánh, bốn bản đồ và 20 tầng](docs/tower/tu-nghe-tran-hon.md).
