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
