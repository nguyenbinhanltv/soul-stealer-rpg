# U03 · Ma trận gốc để đối chiếu sau khi nhập

Chạy từ thư mục gốc bằng `HK_UE5_CAPTURE=1 pnpm exec vitest run tests/ue5-poses.test.mjs`. Lệnh tạo ba tệp NDJSON trong `artifacts/ue5/u03/`. Bỏ biến môi trường để chỉ chạy kiểm thử. Dùng nguồn GLB của [09d97f4](01-reference.md), không ghi lại GLB. Bộ đọc Three.js trong Node bỏ qua việc giải mã ảnh WebP khi lấy tư thế.

| Tệp | Đã đo trên web bằng Node | Số mẫu |
|---|---|---:|
| `ronin.ndjson` | 122 khớp, katana và vỏ kiếm, 30 clip | 2.008 |
| `husk.ndjson` | 32 khớp, 8 clip | 371 |
| `blends.ndjson` | Chuỗi thử RoninMotion và Lead gồm đứng, chạy, tra, rút, ba nhát chém, ngắt chém bằng né | 261 |

Dòng đầu ghi SHA-256 nguồn và danh sách node theo thứ tự mảng ma trận. `local`, `world` và `inverse` là ma trận cột theo Three.js, đơn vị mét. Hai vật cứng không có inverse bind của skin. Với clip đơn, tính từ khung 0, bước 1/60 giây, gồm đúng thời điểm cuối theo float32. Chuỗi blend có tick riêng từ 1 và gọi trực tiếp lớp điều khiển tư thế, chưa bao gồm vật lý khăn và camera. Không dùng đồng hồ clip để quyết định sát thương.

Tại tư thế nghỉ, sai số tịnh tiến lớn nhất của tích ma trận thế giới và inverse bind là 0,000011 cm trên ronin và 0,000204 cm trên Husk (làm tròn lên). Trên cả 30 clip, hai mốc lưỡi cố định so với katana. Trong 100 chu kỳ rút và tra thử trên Three.js chỉ có một node `ronin_katana` dưới `socket_hand_R`. File nguồn giữ kiếm tại đó suốt chu kỳ. `socket_sheath` đi theo hông và có kênh xoay riêng.

Áp dụng [quy ước trục](02-architecture-and-manifest.md) đúng một lần. Kiểm thử kiểm tra thước 1 m, ba trục, phép quay 90°, tam giác bất đối xứng và ma trận lồng nhau. Chưa có phép đo sau nhập UE, kiểm tra từng LOD, thử đổi socket UE hay bằng chứng trên mobile. U03 vẫn mở.

## Phép thử trực tiếp với Interchange

Chạy `python3 scripts/ue5/stage.py` để xuất lại mô tả sân hồ, đối chiếu SHA-256 của năm GLB với CSV, rồi chép từng tệp vào thư mục mới dưới `artifacts/ue5/u03/import-*/Input/`. Dùng `--previous đường-dẫn/recipe.json` để so sánh theo ID. Mỗi lần chạy có một dự án tạm riêng. Không nhập vào Content của trò chơi.

Đặt `UE_ROOT` trỏ tới bản UE cài sẵn, thêm `--import-glb` để chạy trình nhập bằng Python trong UnrealEditor-Cmd. Bước này cần Node, dwebp và ffmpeg trong PATH. Giữ lại `Build.version`, `recipe.json`, `texture.json`, `report.json` và nhật ký trong thư mục tạm. Một lỗi trong báo cáo làm lệnh thoát khác 0. Không tự động đưa tài nguyên vào bản phát hành.

Đã chạy trên Mac M4 với UE 5.6.1, dwebp 1.6.0 và FFmpeg 8.1.2.

- Interchange trả về 0 đối tượng cho Ronin gốc. Khi đổi định dạng atlas nhúng sang PNG, cả 2.048 × 2.048 điểm ảnh giải mã khớp từng byte RGBA. Bản dẫn xuất giữ chỉ số xương và dữ liệu nhị phân của các mesh, skin, hoạt ảnh. Năm vật cứng được nhập độc lập. Bảng `attachments` giữ nguyên cha và phép biến đổi cục bộ, kể cả độ nghiêng nón.
- Hai lần chạy cho ba tệp JSON giống từng byte. Đếm được 47 đối tượng Ronin, 14 Husk, 13 diorama, 11 props và 7 bell. Có 122 và 32 khớp, 30 và 8 clip. Đã đối chiếu tên mesh, tên vật liệu và tham chiếu từng khe. Chưa nghiệm thu chất lượng tô bóng. UE cảnh báo về node cha của `husk_body` và báo các tiếp tuyến suy biến ở một số mesh cảnh.
- **Nhập trực tiếp bị chặn.** Dù đã yêu cầu 60 Hz, Interchange làm dài thêm 1/60 giây ở `cast`, `recall`, `issen`, `guard`, `bear`, `myriad`, `slash_3`, `thrust`, `whirl`, `rise` và `hurt` của Husk. Ví dụ `slash_3` thành 32 khung thay vì 31. Giữ phép so sánh với thời lượng GLB và không chỉnh tick gây sát thương.
