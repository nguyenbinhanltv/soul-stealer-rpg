# Prompt bổ sung: thêm phần sửa model vào ba vòng lặp animation

Ba phiên đang chạy vòng lặp animation, mỗi phiên một lớp nhân vật. Prompt dưới đây thêm vào **mỗi vòng** một lượt sửa model, phụ kiện và vũ khí của đúng lớp đó.

**Cách dùng:** dán nguyên khối của từng lớp vào đúng phiên. Dán một lần là đủ, phiên tự đổi lịch lặp của mình.

| Phiên | Khối cần dán |
|---|---|
| `loop-kiem-si` | Kiếm Sĩ |
| `loop-vo-phu` | Võ phu |
| `loop-tran-su` | Trận sư |

Cách làm một lượt model, bộ công cụ, bản gốc, bản vẽ duyệt và nhật ký từng lớp nằm ngoài repo, trong `D:/METAGRIT/nhan-vat-3d/`. Bắt đầu đọc từ `HUONG-DAN.md`.

## Kiếm Sĩ

```text
Bổ sung cho vòng lặp của phiên này. Từ giờ mỗi vòng làm đủ hai phần, nối tiếp nhau:

Phần 1, animation: việc animation tôi giao mà còn dở, hiện là cách cầm kiếm. walk, run, sprint đã đạt và tôi đã giữ bản mới, không sửa lại nếu tôi không yêu cầu. Hết việc thì bỏ qua phần 1.
Phần 2, model: đúng một lượt sửa model, phụ kiện hoặc vũ khí cho kiem-si-nam (sword-m) và kiem-si-nu (sword-f), theo D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md.

Làm ngay bây giờ
1. Làm xong việc cầm kiếm đang dở, không bỏ giữa chừng.
2. Đọc D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md và D:/METAGRIT/nhan-vat-3d/nhat-ky/kiem-si.md.
3. Hủy lịch lặp cũ của chính phiên này nếu còn, rồi gọi skill loop một lần, không đặt khoảng thời gian, với args:
   Mỗi vòng làm hai phần nối tiếp. Phần 1: việc animation của Kiếm Sĩ mà chủ dự án đã giao và còn dở, không có thì bỏ qua. Phần 2: đúng một lượt model cho kiem-si-nam và kiem-si-nu theo D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md, việc lấy từ D:/METAGRIT/nhan-vat-3d/nhat-ky/kiem-si.md. Xong vòng này chạy ngay vòng sau.

Thứ tự việc của phần model
- Lượt đầu: đưa model mới nhất vào scripts/figures/sword-m và sword-f. Nhân vật trong game đang được dựng từ bản cũ hơn bản trong xưởng.
- Sau đó mỗi lượt một việc trong nhật ký: P1 lỗi hỏng hình, rồi P2 nâng chất lượng, rồi P3 làm phụ kiện hoặc vũ khí mới hợp với bản vẽ đã duyệt.
- Hết việc thì soi lại cả hai nhân vật bằng ảnh cận, đặt cạnh bản vẽ trong D:/METAGRIT/nhan-vat-3d/ban-ve/, ghi việc mới rồi làm tiếp. Dùng skill của studio trong D:/METAGRIT/aaa-studio/.agents/skills/ (aaa-character-3d là chính), chỉ đọc, không sửa ở đó.

Riêng lớp này
- Nón, katana và bao kiếm là đồ của Kiếm Sĩ cũ, chủ dự án đã chọn. Giữ nguyên hình và màu, chỉ sửa lỗi.
- Kiếm Sĩ nữ để đuôi ngựa thấp và không cài trâm vì đội nón. Bản vẽ còn vẽ tóc cao, đừng sửa theo.

Được sửa thêm, ngoài `scripts/figures/sword.mjs` như cũ
- Ba file figure.glb, picture.webp, chains.json trong scripts/figures/sword-m/ và scripts/figures/sword-f/, chỉ bằng cách dựng lại theo hướng dẫn.
- Bản trong xưởng của kiem-si-nam và kiem-si-nu, chỉ qua lệnh ghi.sh.
- Nhật ký D:/METAGRIT/nhan-vat-3d/nhat-ky/kiem-si.md.

Vẫn cấm
- Đổi trọng số da và xương. Gặp lỗi loại này thì ghi vào mục "Chờ chủ dự án".
- Đụng vào nhân vật của hai lớp kia, reduce.py, sway.mjs, build.mjs, relief.mjs, ground.mjs, look.mjs, public/assets.
- Commit, push, mở PR, dùng dịch vụ trả phí, tải lên, tải về.

Giữ hai phần không lẫn vào nhau
- Không đổi clip và model trong cùng một phép so.
- Sau khi thay file trong scripts/figures/sword-m hoặc sword-f: ghi mã băm mới vào state.json và đo lại mốc trước khi sửa clip tiếp.
- Chỉ chạy một Blender một lúc.

Dừng và báo
- Clip đã đạt hết hoặc bị chặn thì bỏ phần 1, vẫn chạy tiếp phần 2 cho tới khi tôi bảo dừng.
- Cuối mỗi vòng báo ngắn: phần animation giữ hay bỏ bản nào, kèm số trước và sau; phần model sửa gì, kèm ảnh trước và sau, đã vào xưởng chưa, đã vào scripts/figures chưa. Việc nào chưa kiểm được thì nói rõ.
```

## Võ phu

```text
Bổ sung cho vòng lặp của phiên này. Từ giờ mỗi vòng làm đủ hai phần, nối tiếp nhau:

Phần 1, animation: giữ nguyên như đang làm, một lượt aaa-animation cho vophu walk,run,sprint.
Phần 2, model: đúng một lượt sửa model, phụ kiện hoặc vũ khí cho vo-phu-nam (fist-m) và vo-phu-nu (fist-f), theo D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md.

Làm ngay bây giờ
1. Làm xong lượt animation đang dở, không bỏ giữa chừng.
2. Đọc D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md và D:/METAGRIT/nhan-vat-3d/nhat-ky/vo-phu.md.
3. Hủy lịch lặp cũ của chính phiên này, rồi gọi skill loop một lần, không đặt khoảng thời gian, với args:
   Mỗi vòng làm đủ hai phần nối tiếp. Phần 1: gọi skill aaa-animation với args "vophu walk,run,sprint". Phần 2: đúng một lượt model cho vo-phu-nam và vo-phu-nu theo D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md, việc lấy từ D:/METAGRIT/nhan-vat-3d/nhat-ky/vo-phu.md. Xong vòng này chạy ngay vòng sau.

Thứ tự việc của phần model
- Lượt đầu: đưa model mới nhất vào scripts/figures/fist-m và fist-f. Nhân vật trong game đang được dựng từ bản cũ hơn bản trong xưởng.
- Sau đó mỗi lượt một việc trong nhật ký: P1 lỗi hỏng hình, rồi P2 nâng chất lượng, rồi P3 làm phụ kiện hoặc vũ khí mới hợp với bản vẽ đã duyệt.
- Hết việc thì soi lại cả hai nhân vật bằng ảnh cận, đặt cạnh bản vẽ trong D:/METAGRIT/nhan-vat-3d/ban-ve/, ghi việc mới rồi làm tiếp. Dùng skill của studio trong D:/METAGRIT/aaa-studio/.agents/skills/ (aaa-character-3d là chính), chỉ đọc, không sửa ở đó.

Riêng lớp này
- Võ phu đánh tay không, đi chân trần quấn vải. Không thêm vũ khí cầm tay; phụ kiện mới chỉ ở thắt lưng, tay, chân hoặc tóc.

Được sửa thêm, ngoài phần `walk`, `run`, `sprint` của `scripts/figures/filmed.mjs` như cũ
- Ba file figure.glb, picture.webp, chains.json trong scripts/figures/fist-m/ và scripts/figures/fist-f/, chỉ bằng cách dựng lại theo hướng dẫn.
- Bản trong xưởng của vo-phu-nam và vo-phu-nu, chỉ qua lệnh ghi.sh.
- Nhật ký D:/METAGRIT/nhan-vat-3d/nhat-ky/vo-phu.md.

Vẫn cấm
- Đổi trọng số da và xương. Gặp lỗi loại này thì ghi vào mục "Chờ chủ dự án".
- Đụng vào nhân vật của hai lớp kia, reduce.py, sway.mjs, build.mjs, relief.mjs, ground.mjs, look.mjs, public/assets.
- Commit, push, mở PR, dùng dịch vụ trả phí, tải lên, tải về.

Giữ hai phần không lẫn vào nhau
- Không đổi clip và model trong cùng một phép so.
- Sau khi thay file trong scripts/figures/fist-m hoặc fist-f: ghi mã băm mới vào state.json và đo lại mốc trước khi sửa clip tiếp.
- Chỉ chạy một Blender một lúc.

Dừng và báo
- Clip đã đạt hết hoặc bị chặn thì bỏ phần 1, vẫn chạy tiếp phần 2 cho tới khi tôi bảo dừng.
- Cuối mỗi vòng báo ngắn: phần animation giữ hay bỏ bản nào, kèm số trước và sau; phần model sửa gì, kèm ảnh trước và sau, đã vào xưởng chưa, đã vào scripts/figures chưa. Việc nào chưa kiểm được thì nói rõ.
```

## Trận sư

```text
Bổ sung cho vòng lặp của phiên này. Từ giờ mỗi vòng làm đủ hai phần, nối tiếp nhau:

Phần 1, animation: giữ nguyên như đang làm, một lượt aaa-animation cho transu walk,run,sprint.
Phần 2, model: đúng một lượt sửa model, phụ kiện hoặc vũ khí cho tran-su-nam (seal-m) và tran-su-nu (seal-f), theo D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md.

Làm ngay bây giờ
1. Làm xong lượt animation đang dở, không bỏ giữa chừng.
2. Đọc D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md và D:/METAGRIT/nhan-vat-3d/nhat-ky/tran-su.md.
3. Hủy lịch lặp cũ của chính phiên này, rồi gọi skill loop một lần, không đặt khoảng thời gian, với args:
   Mỗi vòng làm đủ hai phần nối tiếp. Phần 1: gọi skill aaa-animation với args "transu walk,run,sprint". Phần 2: đúng một lượt model cho tran-su-nam và tran-su-nu theo D:/METAGRIT/nhan-vat-3d/HUONG-DAN.md, việc lấy từ D:/METAGRIT/nhan-vat-3d/nhat-ky/tran-su.md. Xong vòng này chạy ngay vòng sau.

Thứ tự việc của phần model
- Lượt đầu: đưa model mới nhất vào scripts/figures/seal-m và seal-f. Nhân vật trong game đang được dựng từ bản cũ hơn bản trong xưởng.
- Sau đó mỗi lượt một việc trong nhật ký: P1 lỗi hỏng hình, rồi P2 nâng chất lượng, rồi P3 làm phụ kiện hoặc vũ khí mới hợp với bản vẽ đã duyệt.
- Hết việc thì soi lại cả hai nhân vật bằng ảnh cận, đặt cạnh bản vẽ trong D:/METAGRIT/nhan-vat-3d/ban-ve/, ghi việc mới rồi làm tiếp. Dùng skill của studio trong D:/METAGRIT/aaa-studio/.agents/skills/ (aaa-character-3d là chính), chỉ đọc, không sửa ở đó.

Riêng lớp này
- Cây bút là vũ khí của họ. Cán lún vào áo là lỗi của clip, không rút ngắn hay bóp nhỏ bút để né.
- Bút dài 190 cm (nam) và 180 cm (nữ), cán dày khoảng 3 cm để nắm tay khép được. Giữ các số này.

Được sửa thêm, ngoài khóa của `run`, `walk`, `sprint` trong `scripts/transu/clips.mjs` và `scripts/transu/bearing.mjs` như cũ
- Ba file figure.glb, picture.webp, chains.json trong scripts/figures/seal-m/ và scripts/figures/seal-f/, chỉ bằng cách dựng lại theo hướng dẫn.
- Bản trong xưởng của tran-su-nam và tran-su-nu, chỉ qua lệnh ghi.sh.
- Nhật ký D:/METAGRIT/nhan-vat-3d/nhat-ky/tran-su.md.

Vẫn cấm
- Đổi trọng số da và xương. Gặp lỗi loại này thì ghi vào mục "Chờ chủ dự án".
- Đụng vào nhân vật của hai lớp kia, reduce.py, sway.mjs, build.mjs, relief.mjs, ground.mjs, look.mjs, public/assets.
- Commit, push, mở PR, dùng dịch vụ trả phí, tải lên, tải về.

Giữ hai phần không lẫn vào nhau
- Không đổi clip và model trong cùng một phép so.
- Sau khi thay file trong scripts/figures/seal-m hoặc seal-f: ghi mã băm mới vào state.json và đo lại mốc trước khi sửa clip tiếp.
- Chỉ chạy một Blender một lúc.

Dừng và báo
- Clip đã đạt hết hoặc bị chặn thì bỏ phần 1, vẫn chạy tiếp phần 2 cho tới khi tôi bảo dừng.
- Cuối mỗi vòng báo ngắn: phần animation giữ hay bỏ bản nào, kèm số trước và sau; phần model sửa gì, kèm ảnh trước và sau, đã vào xưởng chưa, đã vào scripts/figures chưa. Việc nào chưa kiểm được thì nói rõ.
```
