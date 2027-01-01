# U03 · Ma trận gốc để đối chiếu sau khi nhập

Chạy từ thư mục gốc bằng `HK_UE5_CAPTURE=1 pnpm exec vitest run tests/ue5-poses.test.mjs`. Lệnh tạo ba tệp NDJSON trong `artifacts/ue5/u03/`. Bỏ biến môi trường để chỉ chạy kiểm thử. Dùng nguồn GLB của [09d97f4](01-reference.md), không ghi lại GLB. Bộ đọc Three.js trong Node bỏ qua việc giải mã ảnh WebP khi lấy tư thế.

| Tệp | Đã đo trên web bằng Node | Số mẫu |
|---|---|---:|
| `ronin.ndjson` | 122 khớp, katana và vỏ kiếm, 30 clip | 2.008 |
| `husk.ndjson` | 32 khớp, 8 clip | 371 |
| `blends.ndjson` | Chuỗi thử RoninMotion và Lead gồm đứng, chạy, tra, rút, ba nhát chém, ngắt chém bằng né | 261 |

Dòng đầu ghi SHA-256 nguồn và danh sách node theo thứ tự mảng ma trận. `local`, `world` và `inverse` là ma trận cột theo Three.js, đơn vị mét. Hai vật cứng không có inverse bind của skin. Với clip đơn, tính từ khung 0, bước 1/60 giây, gồm đúng thời điểm cuối theo float32. Chuỗi blend có tick riêng từ 1 và gọi trực tiếp lớp điều khiển tư thế, chưa bao gồm vật lý khăn và camera. Không dùng đồng hồ clip để quyết định sát thương.

Tại tư thế nghỉ, sai số tịnh tiến lớn nhất của tích ma trận thế giới và inverse bind là 0,000011 cm trên ronin và 0,000204 cm trên Husk (làm tròn lên). Trên cả 30 clip, hai mốc lưỡi cố định so với katana. Trong 100 chu kỳ rút và tra thử trên Three.js chỉ có một node `ronin_katana` dưới `socket_hand_R`. File nguồn giữ kiếm tại đó suốt chu kỳ. `socket_sheath` đi theo hông và có kênh xoay riêng.

Áp dụng [quy ước trục](02-architecture-and-manifest.md) đúng một lần. Kiểm thử kiểm tra thước 1 m, ba trục, phép quay 90°, tam giác bất đối xứng và ma trận lồng nhau. Xem phép đo sau nhập UE bên dưới. U03 còn mở cho các LOD, gắn vật cứng khi chạy, pha trộn và thiết bị đích.

## Phép thử trực tiếp với Interchange

Chạy `python3 scripts/ue5/stage.py` để xuất lại mô tả sân hồ, đối chiếu SHA-256 của năm GLB với CSV, rồi chép từng tệp vào thư mục mới dưới `artifacts/ue5/u03/import-*/Input/`. Dùng `--previous đường-dẫn/recipe.json` để so sánh theo ID. Mỗi lần chạy có một dự án tạm riêng. Không nhập vào Content của trò chơi.

Đặt `UE_ROOT` trỏ tới bản UE cài sẵn, thêm `--import-glb` để chạy trình nhập bằng Python trong UnrealEditor-Cmd. Bước này cần Node, dwebp và ffmpeg trong PATH. Giữ lại `Build.version`, `recipe.json`, `texture.json`, `report.json` và nhật ký trong thư mục tạm. Một lỗi trong báo cáo làm lệnh thoát khác 0. Không tự động đưa tài nguyên vào bản phát hành.

Đã chạy trên Mac M4 với UE 5.6.1, dwebp 1.6.0 và FFmpeg 8.1.2.

- Interchange trả về 0 đối tượng cho Ronin gốc. Khi đổi định dạng atlas nhúng sang PNG, cả 2.048 × 2.048 điểm ảnh giải mã khớp từng byte RGBA. Bản dẫn xuất giữ chỉ số xương và dữ liệu nhị phân của các mesh, skin, hoạt ảnh. Năm vật cứng được nhập độc lập. Bảng `attachments` giữ nguyên cha và phép biến đổi cục bộ, kể cả độ nghiêng nón.
- Hai lần chạy cho ba tệp JSON giống từng byte. Đếm được 47 đối tượng Ronin, 14 Husk, 13 diorama, 11 props và 7 bell. Có 122 và 32 khớp, 30 và 8 clip. Đã đối chiếu tên mesh, tên vật liệu và tham chiếu từng khe. Chưa nghiệm thu chất lượng tô bóng. UE cảnh báo về node cha của `husk_body` và báo các tiếp tuyến suy biến ở một số mesh cảnh.
- **Nhập trực tiếp bị chặn.** Dù đã yêu cầu 60 Hz, Interchange làm dài thêm 1/60 giây ở `cast`, `recall`, `issen`, `guard`, `bear`, `myriad`, `slash_3`, `thrust`, `whirl`, `rise` và `hurt` của Husk. Ví dụ `slash_3` thành 32 khung thay vì 31. Giữ phép so sánh với thời lượng GLB và không chỉnh tick gây sát thương.

## Khóa 60 Hz trong dự án tạm

Chạy `python3 scripts/ue5/stage.py --import-glb --source-keys` với cùng công cụ ở trên. Bước này kiểm tra đầu vào, lấy các kênh chuyển động từ GLB gốc bằng Three.js, ghi các khóa cục bộ qua bộ điều khiển AnimSequence rồi thoát. Tiến trình UE thứ hai mở lại các gói đã lưu và lấy ma trận xương ở hai chế độ RAW và COMPRESSED. Tệp `pose-diff.json` ghi số lần vượt ngưỡng và vị trí sai số lớn nhất. Không thay đổi tỉ lệ thời gian hay thêm khung chờ. `report.json` giữ cả thời lượng trước khi ghi khóa.

- Tất cả thời điểm khóa nằm trên lưới 60 Hz trong dung sai 0,0001 khung. Cả 516 kênh STEP của Husk đều cố định. Dừng nếu gặp kênh STEP đổi giá trị, tỉ lệ cục bộ không đều hoặc khóa ngoài lưới.
- Interchange GLTF đã chuyển sang cm và đổi Y với Z. Quay hệ trục thêm −90° quanh Z cho kết quả theo [hợp đồng](02-architecture-and-manifest.md). Áp dụng một lần cho toàn bộ cây.
- Các quaternion gốc dùng thành phần int16 chuẩn hóa. Ở một số khóa, độ dài lệch 1 tối đa 0,00002441. Giữ vị trí thế giới Three.js, chuẩn hóa quaternion để đo góc và ghi riêng phần dư khi tách ma trận. Phần dư lớn nhất là 0,00008016 ở Ronin và 0,00007637 ở Husk. Dừng nếu quá 0,0001. Vẫn áp dụng ngưỡng riêng cho tư thế nghỉ và các mốc chiến đấu.

Hai lần nhập độc lập trên M4, macOS 15.1, UE 5.6.1 Editor với NullRHI cho cùng chuỗi byte tư thế và báo cáo. Thời lượng cả 38 clip đều khớp trong 0,00001 giây. Sai số lớn nhất dưới đây được làm tròn lên, hai cột cuối có thể thuộc hai khung khác nhau.

| Nhóm | Số phép so | cm | độ |
|---|---:|---:|---:|
| Ronin nghỉ | 122 | 0,000011 | 0 |
| Husk nghỉ | 32 | 0,000023 | 0,000021 |
| Ronin gốc, tay và socket liên quan, RAW | 12.048 | 0,003256 | 0,011898 |
| Cùng nhóm, COMPRESSED | 12.048 | 0,008184 | 0,189912 |
| Hai mốc lưỡi kiếm, RAW | 4.016 | 0,009433 | 0,003885 |
| Hai mốc lưỡi kiếm, COMPRESSED | 4.016 | 0,012526 | 0,008273 |
| Husk gốc và hai tay, COMPRESSED | 1.113 | 0,024300 | 0,031960 |

Ở một bản sao riêng, dịch `socket_blade_tip` thêm 1,1 cm tại mẫu nén số 11 của `slash_3` làm lệnh thất bại với đúng một vi phạm. Đây là kết quả các clip đơn trong Editor. Chưa đo ma trận trong gói đã cook, từng LOD, đoạn chuyển clip hay màn hình thiết bị.

## Đưa nội dung vào dự án thử

Trên máy có UE 5.9.0 chạy `python3 scripts/ue5/stage.py --install-preview` từ thư mục gốc. Lệnh nhập mesh và đo tư thế với NullRHI. Các bước tạo vật liệu dùng `-AllowCommandletRendering` và cần GPU. Giữ nguyên tên node nguồn khi Interchange thêm `_root` vào tên gói của mesh có xương. Lệnh kiểm tra thời lượng, tư thế và đường dẫn gói. Nó tạo `unreal/HonKiem/Content/Generated/` sau khi đối chiếu SHA-256 bản sao từng gói. `PondData/Scene.json` đi cùng gói cook và giữ các đường dẫn UE, tư thế gắn cùng tên khớp. Các gói sinh lại được nằm ngoài Git.

Nếu đã có thư mục đích, lệnh dừng để bảo toàn các gói hiện tại. Dùng một worktree mới cho lần so sánh tiếp theo. Có thể dùng `--import-glb --source-keys` riêng để đo lại mà không ghi vào Content. Phép kiểm tra trước khi chép chưa xác nhận các shader, tham chiếu lúc chạy hay hình ảnh cuối.

## Cảnh hồ mùa xuân

Dùng `-game -HonKiemPond` với UnrealEditor hoặc `-game -HonKiemPondCapture` để lấy ảnh rồi thoát. Cần tạo lại Content trống theo lệnh ở trên. Lần nhập này có thêm vật liệu màu đỉnh cho Husk, cảnh, cây, chuông và ba gói cho mặt nước, vầng sáng và nhiễu. Tọa độ cây và đèn lấy từ các mốc của diorama. Nhiễu 256 × 256 lấy từ hàm web trước khi chuyển sang TGA không mất dữ liệu.

Đã chạy UnrealEditor 5.6.1 ở chế độ game, Metal, Apple M4, 1280 × 720. Nhật ký xác nhận 43 thành phần và 38 clip, đã chụp được cảnh sau khi biên dịch shader. Đã sửa cảnh báo vật liệu lá trên mesh vẽ theo lô và kiểm tra lại sau một lần nhập mới. Phép thử dùng nhánh màu trời của nước, chưa có phản chiếu động hay sóng do giao tranh. Ánh sáng phụ, sương và phơi sáng đang được đối chiếu. Ảnh này chưa xác nhận bản cook hoặc chất lượng trên thiết bị khác.

### Đọc tư thế trong lúc chạy

`-game -HonKiemPoseCapture` tạo thư mục mới dưới `Saved/Diagnostics/Pose-*` rồi thoát. Tìm dòng `Pond pose capture complete` và chạy `node scripts/ue5/runtime-diff.mjs <thư-mục-đó>` với các tệp tham chiếu web đã tạo. Lệnh đối chiếu độc lập với mã thoát của Unreal vì một số hệ bỏ qua mã trong RequestExitWithStatus.

Đã chạy bản Editor ở chế độ game trên M4. Cả hai mesh chỉ có LOD 0. Sau khi nạp clip bằng GetAnimationPose, ghi vào UPoseableMeshComponent và đọc lại các socket, cả 2.008 tư thế ronin cùng 371 tư thế Husk đều trong sai số. 12.048 mẫu gốc, tay và socket của ronin, 4.016 mẫu hai mốc lưỡi kiếm và 1.113 mẫu Husk được đối chiếu khi phát riêng từng clip. Sau khi chuẩn hóa riêng quaternion lúc giải nén, sai số lớn nhất lần lượt là 0,00818 cm và 0,18992°, 0,01250 cm và 0,00828°, 0,02431 cm và 0,03196°.

Cùng lệnh trên đo thêm 261 khung theo `tests/ue5-poses.test.mjs`, gồm chạy, tra, rút, ba nhát chém và ngắt đòn bằng né. So 1.566 mẫu gốc, tay và các socket liên quan, sai số lớn nhất 0,02675 cm và 0,31569°. Hai mốc kiếm có 522 mẫu với sai số lớn nhất 0,03293 cm và 0,02145°. Tất cả nằm trong ngưỡng. Tốc độ bước dùng `strideOf` trên hai mũi chân của rig đã khóa. Đo góc bằng tích vô hướng chuẩn hóa tuyệt đối rồi lấy hai lần arccos.

Đã kiểm thêm 100 vòng rút và tra, tổng 10.000 khung. Kiếm cứng vẫn chỉ có một mesh gắn vào `socket_hand_R`. Sai số vị trí mốc lưỡi trong hệ của thanh kiếm tối đa 0,000000242 cm trên cả hai phép thử. Cần đo lại trong gói đã cook và trong trận với dữ liệu di chuyển thật.

## Cảnh báo về node gắn skin ở dữ liệu gốc

Chạy `HK_BIND_REPORT=1 pnpm exec vitest run --config scripts/ue5/native/vitest.config.mjs bind.check.mjs --reporter=verbose --silent=false` trên Mac. Kết hợp với `tests/ue5-assets.test.mjs` để đối chiếu đúng vị trí cảnh báo và node cha.

Cả 13 trường hợp `NODE_SKINNED_MESH_NON_ROOT` đều có ma trận thế giới đơn vị ở mesh khi nghỉ. Đã kiểm tra cả ronin làm đối chứng, tổng 14 skin và 159.407 bản ghi đỉnh (161.498 từ khi cáo, cóc, rồng và ô được dựng lại) theo primitive. Nhân ma trận thế giới khớp với inverse bind rồi áp từng trọng số lên vị trí đỉnh. Sai số vị trí khớp lớn nhất dưới 0,000626 cm, sai số góc dưới 0,000031°, sai số đỉnh dưới 0,000436 cm. Không cần đổi cha để sửa số liệu nguồn. Vẫn phải thử sau khi nhập, ở từng LOD và khi chạy clip hoặc chuyển động điều khiển bằng mã.

Mỗi đỉnh có tối đa bốn trọng số khác 0. Ba mesh có primitive tham chiếu nhiều hơn 64 khớp. Fox dùng tối đa 65, Giant 72 và ronin 71. Riêng ronin có 108 khớp nhận trọng số trong 122 khớp toàn rig. Đây là số liệu trước khi UE chia section. Chưa xác nhận đạt ngân sách mobile hoặc cho phép lược bỏ xương.
