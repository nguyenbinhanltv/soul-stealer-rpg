# Tứ Nghệ Trấn Hồn · Từ ảnh mẫu đến mô hình trong game

Để sửa một con quái, bắt đầu ở tranh cùng tên rồi đối chiếu bản xoay và ảnh đứng giữa trận. Góc chơi nghiêng từ trên xuống khiến đầu, vai, sống lưng, công cụ ra đòn và khoảng trống giữa các chi quan trọng hơn chi tiết trên ngực. [Sổ tay](tu-nghe-tran-hon.md) ghi hành vi. [Báo cáo thử](kiem-thu-tu-nghe.md) có ảnh từ camera chơi. [Nhật ký](../../MAP_ENEMY_LOOP_STATE.md) ghi số đo và các phương án đã loại.

## 1. Chốt hình từ nhiều góc

Đặt cùng một nhân vật trên nền trơn, giữ chiều cao và tay cầm công cụ nhất quán ở chính diện, nghiêng, sau lưng và góc ba phần tư. Bản tinh anh chung nền tảng với loài gốc, có thêm hình phụ chỉ ra chi tiết phải thay. Với cảnh, cần cả mắt trước lẫn đường mái nhìn từ trên và mặt bên. [21 prompt gốc](concepts/prompts.json) là đầu vào cho khâu tạo ảnh. Muốn dựng lại chính xác bản hiện tại hãy dùng ảnh PNG đã lưu vì sinh lại từ chữ có thể cho hình khác.

| Xưởng | Ảnh mẫu sinh vật và trùm | Cảnh và chất liệu |
| --- | --- | --- |
| Giấy Dó | [Mặc Ly](concepts/marten.png) · [Bút Quỷ, Song Bút Quỷ](concepts/brush.png) · [Họa Sư](concepts/painter.png) | [Đồ nghề](concepts/paper-tools.png) · [Màu giấy và lụa](concepts/paper-dyes.png) |
| Lò Men | [Tiểu Đồng](concepts/fan.png) · [Bọ Men và Hai Lò](concepts/beetle.png) · [Bà Chúa Lò](concepts/potter.png) | [Lò và bàn xoay](concepts/kiln-tools.png) · [Hoa văn men lam](concepts/kiln-dyes.png) |
| Thủy Đình | [Tễu](concepts/jester.png) · [Trâu và Song Sào](concepts/buffalo.png) · [Ông Trùm](concepts/master.png) | [Mái, rèm, sen và cá](concepts/puppet-tools.png) · [Gỗ, gấm và sơn](concepts/puppet-dyes.png) |
| Trống Đồng | [Lực Sĩ](concepts/strongman.png) · [Cò và Lệch Phách](concepts/stork.png) · [Người Giữ Tiếng Cuối](concepts/keeper.png) | [Giá trống và chiêng](concepts/drum-tools.png) · [Đồng, cườm và vải](concepts/drum-dyes.png) |

[Hạ màn của bốn xưởng](concepts/curtain-call.png) là tờ mẫu chung. Tranh tham chiếu dùng để dựng hình trong Blender và so lại dáng nhân vật ở góc máy trong trận. Bản web chỉ cần một atlas màu và một gói GLB của từng xưởng.

## 2. Vẽ và gắn xương trong Blender

[build.py](../../scripts/blender/workshops/build.py) tạo tệp làm việc có [ảnh tham chiếu dạng Empty](https://docs.blender.org/manual/en/latest/modeling/empties.html) đã đóng gói. Hình khối được dựng theo từng bộ phận trong [paper.py](../../scripts/blender/workshops/paper.py), [kiln.py](../../scripts/blender/workshops/kiln.py), [puppet.py](../../scripts/blender/workshops/puppet.py), [drum.py](../../scripts/blender/workshops/drum.py) và [finale.py](../../scripts/blender/workshops/finale.py). Dùng [loom.py](../../scripts/blender/workshops/loom.py) cho tiết diện, đường cong, lưới và UV, [tailor.py](../../scripts/blender/workshops/tailor.py) cho chi tiết trang phục. Mỗi xưởng có một bảng màu dùng chung. Các dải gấm, men, vân gỗ và đồng lấy đúng ô UV, vùng da và đường viền lấy màu đỉnh. Bóng kẽ được tính trên lưới bằng hàm `bake_ao` của dự án.

![Tễu từ các góc nhìn](concepts/jester.png)

- [pivots.json](../../src/render/workshops/pivots.json) giữ vị trí nghỉ và thứ tự xương của vai cũ. Một điểm `(x, y, z)` trong game thành `(x, −z, y)` trong Blender. Cùng một khung xương phục vụ cả bản thường và tinh anh của một loài. Năm vai cầm dụng cụ (brush, painter, jester, strongman, keeper) có thêm khớp cổ tay ngay sau mỗi khớp vai tay, để bút, vồ, búa và dùi lật được khi ra đòn. Thế lấy đà và ra đòn nằm ở [strikes.ts](../../src/render/workshops/strikes.ts).
- [library.json](../../src/render/workshops/library.json) ghi tên các lưới phải có. Mỗi thân là một mesh có trọng số. Gắn tay công cụ, cờ và phần thân cứng vào đúng nhóm đỉnh, trộn xương ở khuỷu, vai và nếp áo. Giữ nguyên hệ mét và điểm đặt chân. Bán kính va chạm lấy từ mô phỏng.
- Xem ảnh bốn hướng bằng [review.py](../../scripts/blender/workshops/review.py). Kiểm tra lại trong game khi lấy đà, tung chiêu, trúng đòn, quỳ, dừng hình và nhảy sang pha hai. Nếu chi tiết xuyên thân, sửa tiết diện hoặc trọng số ở nguồn rồi xuất lại. Tệp `.blend` sinh lại khi chạy build mỹ thuật. Muốn sửa trực tiếp bằng tay, hãy lưu bản riêng trước và đưa thay đổi vào nguồn dựng để giữ qua lần xuất sau.

## 3. Dựng lại và đóng gói

Chạy tại gốc repo. Bộ công cụ đã dùng là Blender 5.3, Node 24, pnpm và FFmpeg có WebP. Chỉ cần dựng lại phần mỹ thuật nếu sửa tệp nguồn hoặc muốn có tệp dự án Blender. `pnpm build` dùng sẵn các gói dưới [models](../../src/render/workshops/models/).

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $blender --background --factory-startup --python-exit-code 1 --python scripts/blender/workshops/build.py -- puppet --only jester
& $blender --background --factory-startup --python-exit-code 1 --python scripts/blender/workshops/build.py -- puppet
& $blender --background --factory-startup --python-exit-code 1 --python scripts/blender/workshops/review.py -- puppet jester buffalo-elite master prop-pavilion
node scripts/assets/workshops.mjs puppet
node scripts/assets/workshops.mjs --check
```

Dòng có `--only` xuất riêng `puppet-jester.blend` và `puppet-jester.glb` để sửa nhanh. Lệnh sau dựng đủ một sân để đóng gói. Muốn xuất cả bốn, truyền `paper kiln puppet drum` cho `build.py` và chạy `node scripts/assets/workshops.mjs`. Các tệp nguồn tự chứa `paper.blend`, `kiln.blend`, `puppet.blend`, `drum.blend`, GLB thô và ảnh `*-proof.png` nằm trong `artifacts/workshop-art/`. Nếu FFmpeg hay Blender báo lỗi thì dừng trước bước ghi lại thư mục models.

[scripts/assets/workshops.mjs](../../scripts/assets/workshops.mjs) kiểm tên và kích thước, ma trận và trọng số theo [glTF skinning](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#skins), kiểm GLB trước đóng gói và kiểm lại dữ liệu đã giải mã. [Meshoptimizer](https://meshoptimizer.org/) sắp xếp lưới, [KHR_mesh_quantization](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_mesh_quantization/README.md) cho phép dùng normal 8 bit có dấu. Giữ tọa độ thực và thứ tự xương, không thêm phép co giãn vào nút cha. `_FINISH` đánh dấu bề mặt để shader phân biệt độ bóng, men rạn, lửa, kim loại, vải và giấy.

| Gói | Số thân | Đạo cụ 3D | Tam giác của bốn thân | GLB (byte) | Atlas WebP 1024² (byte) | Tổng truyền (byte) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| paper | 4 | 3 | 49.794 | 556.988 | 442.114 | 999.102 |
| kiln | 4 | 7 | 58.380 | 974.412 | 472.336 | 1.446.748 |
| puppet | 4 | 5 | 66.950 | 960.040 | 412.156 | 1.372.196 |
| drum | 4 | 6 | 72.940 | 1.131.984 | 511.222 | 1.643.206 |
| Tổng | 16 | 21 | 248.064 | 3.623.424 | 1.837.828 | 5.461.252 |

Cột tam giác cộng một mẫu mỗi vai của thư viện. Cảnh thực chỉ dựng các đối tượng đang xuất hiện. Kích thước truyền đo trên tệp đóng gói, bộ nhớ GPU còn phụ thuộc vùng đích dựng hình, độ phân giải và lớp nhân vật.

## 4. Kiểm tra tại góc máy thật

```sh
pnpm assets:check
pnpm build
node scripts/verify/workshop-gallery.mjs review medium --fixed --sites=puppet --trace=sword,fist,seal --views=quiet,crowd,boss1,boss2,bow --check
node scripts/verify/workshop-gallery.mjs review low --season=winter --phone --yellow --views=quiet,press,boss --check
node scripts/verify/workshop-climb.mjs
```

[art.ts](../../src/render/workshops/art.ts) tải đúng gói theo sân. [motion.ts](../../src/render/workshops/motion.ts) điều khiển tư thế từ đồng hồ chiến đấu. [actors.ts](../../src/render/workshops/actors.ts) tái sử dụng khung xương và vật liệu giữa các đợt cùng sân. [fixtures.ts](../../src/render/workshops/fixtures.ts) gom vật lặp vào InstancedMesh và bỏ các chi tiết xa ở ngưỡng 11, 16 hoặc 23 m tùy mức hình. Biên quay lại lệch 2 m để camera không làm chúng nhấp nháy. Vạch tương tác và dấu đòn luôn do [signs.ts](../../src/render/workshops/signs.ts) vẽ theo dữ liệu trận.

Khi rời xưởng, giải phóng bộ đệm của các bản sao, vật liệu và xương từng cá thể. Hủy yêu cầu tải đã hết hạn, trả geometry, texture dùng chung và đóng ImageBitmap khi hết chủ. Khi nâng chất lượng hoặc thử tư thế mới, xem lại `artifacts/map-enemy-loop/review/`, đối chiếu số lệnh vẽ, tam giác, đỉnh bộ nhớ, màn hình sau khi đổi sân và lượng còn lại sau dispose. [Hướng dẫn Three.js về giải phóng tài nguyên](https://threejs.org/manual/en/how-to-dispose-of-objects.html) phân biệt rõ các loại tài nguyên này.
