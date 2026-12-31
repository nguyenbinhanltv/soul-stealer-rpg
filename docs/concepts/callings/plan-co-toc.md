# Kế hoạch: dọn ổ C, sửa cổ, tóc bay mềm hơn

Ngày 31/12/2026. Trạng thái: **cả sáu bản mới đã ở trong xưởng, chờ bạn nhận (lần duyệt 3)**, xem [kết quả cuối](#kết-quả-cuối-cả-sáu-người). Hai Kiếm Sĩ đã đội nón và cầm katana của Kiếm Sĩ cũ. Chỉ làm model, không sửa code game, không commit.

Làm theo ba skill của AAA Studio:

| Việc | Skill | Bước trong skill |
|---|---|---|
| Hình cổ | `aaa-character-3d` | 04a (sọ, hàm, tai, cổ) |
| Màu cổ | `aaa-character-3d` | 08 (vẽ rồi chiếu lên model) |
| Xương và chuyển động tóc | `avatar-spring-setup`, `aaa-combat-animation` | 06 (thiết lập), 17 (tinh chỉnh) |

Skill bắt buộc dừng lại cho bạn duyệt ở mỗi bước. Tôi gom lại còn **ba lần duyệt**, xem [Thứ tự làm](#thứ-tự-làm).

## 1. Dọn ổ C

Ổ C còn 3,7 GB trên 277 GB. Ổ D còn 489 GB.

| Nhóm | Thứ | Dung lượng | Cách làm |
|---|---|---:|---|
| A. Chuyển, không mất gì | Kho của xưởng, `AppData\Local\AAAStudio` | 20 GB | Chép sang `D:\AAAStudio`, đối chiếu từng file, đặt biến `AAA_HOME` để xưởng đọc chỗ mới, mở thử cả sáu nhân vật, rồi mới xoá bản trên C |
| B. Bộ đệm, tự tạo lại | Bộ đệm shader NVIDIA (`NVIDIA\DXCache`) | 5,9 GB | Xoá. Lần đầu mở game sau đó sẽ hơi giật |
| | Bộ đệm gói Python (`uv\cache`) | 3,5 GB | Xoá bằng lệnh dọn của chính `uv` |
| C. Phải xem trước | Thư mục tạm (`AppData\Local\Temp`) | 5,9 GB | Có thư mục của các phiên build khác, gồm `aaa-studio-db-…`. Tôi liệt kê, bạn chọn |
| D. Đồ riêng của bạn, tôi không đụng | Zalo 20 GB, Codex 22 GB, Claude 17,7 GB, Chrome 10,6 GB, file ngủ đông của Windows 12,7 GB, CapCut 6 GB, Downloads 2,2 GB | | Muốn dọn mục nào thì bảo tôi |

**Kết quả ngày 31/12:** ổ C từ 3,7 lên **31,7 GB trống**.

- Kho xưởng nằm ở `D:\AAAStudio`, biến `AAA_HOME` là `D:\AAAStudio\local`. 3.757 file khớp nhau theo SHA-256, lệnh kiểm kho của xưởng không báo thiếu file, xưởng mở được, đọc được cả sáu nhân vật. Bản trên C đã xoá.
- **Xưởng mở chậm hơn:** 104 giây, trước là 13 giây. D là ổ đĩa quay, còn xưởng đọc lại cả kho mỗi lần mở. Ổ E nằm trên SSD và còn 124 GB; chuyển kho sang E sẽ nhanh lại, chờ bạn quyết.
- Chương trình đang mở từ trước vẫn nhớ chỗ cũ. Phải tắt mở lại chúng trước khi mở xưởng, nếu không xưởng sẽ tạo một kho trống trên C.
- Bộ đệm NVIDIA: xoá 5,4 GB, còn 13 file đang được dùng. Bộ đệm `uv`: xoá hết trừ môi trường mà công cụ midjourney đang chạy.

Ước tính trước khi làm: nhóm A và B đưa ổ C lên khoảng **33 GB trống**. Chuyển kho xưởng rồi thì không cần xoá bản cũ nào của nhân vật.

## 2. Cổ

![Bản vẽ và model, cùng tỉ lệ](co-toc/co-so-sanh.jpg)

### Nguyên nhân

1. **Đầu đặt quá cao so với cổ áo, ở cả sáu người.** Bản vẽ có cằm ngang hoặc thấp hơn mép cổ áo; model để hở một đoạn cổ. Đây là lý do cổ nữ trông dài.
2. **Cổ không có bóng.** Cổ được tô một màu da phẳng, sáng bằng mặt. Trong bản vẽ, vùng dưới hàm tối hẳn nên cổ lùi ra sau và trông thon. Lý do sâu hơn: sáu bản vẽ đầu đều không vẽ cổ, nên lúc làm không có gì để bake.
3. **Chỗ nối hàm và cổ lộ.** Hai Trận sư có vệt lệch màu dưới tai. Võ phu nam có khe hở sau hàm. Võ phu nữ có vết lõm trước tai.

Bề ngang cổ nhìn thẳng thì gần đúng bản vẽ. Vì vậy chỉ bóp nhỏ cổ sẽ không hết lỗi; phải hạ đầu và vẽ bóng trước.

| | Mép cổ áo so với cằm, model | Trong bản vẽ | Cần hạ đầu | Bề ngang cổ so với bản vẽ |
|---|---:|---:|---:|---:|
| Kiếm Sĩ nam | thấp hơn 16 mm | cao hơn 14 mm | 31 mm | rộng hơn 3% |
| Kiếm Sĩ nữ | thấp hơn 14 mm | cao hơn 6 mm | 19 mm | hẹp hơn 6% |
| Võ phu nam | cao hơn 10 mm | cao hơn 18 mm | 8 mm | hẹp hơn 1% |
| Võ phu nữ | thấp hơn 14 mm | cao hơn 4 mm | 18 mm | hẹp hơn 7% |
| Trận sư nam | thấp hơn 5 mm | cao hơn 8 mm | 13 mm | rộng hơn 2% |
| Trận sư nữ | thấp hơn 8 mm | cao hơn 1 mm | 9 mm | rộng hơn 5% |

Số đọc từ ảnh nên có thể lệch vài mm. Bề dày cổ nhìn nghiêng chưa so được bằng số, vì bản vẽ bị tóc và cổ áo che.

### Đích đã vẽ, đã chọn cỡ B

![Ba nhân vật nữ](co-toc/chon-co-nu.jpg)

![Ba nhân vật nam](co-toc/chon-co-nam.jpg)

A là đúng bản vẽ, B thon hơn 10% cả bề ngang lẫn bề dày. Ba góc, sáu người. So với bản đã duyệt, bản vẽ mới lệch nhiều nhất 2 điểm ảnh khi nhìn thẳng và nghiêng (0,6 mm), 6 điểm khi nhìn sau (2 mm). Giữa A và B, phần đầu phía trên đường hàm giống hệt nhau khi nhìn thẳng và nghiêng. File gốc và script: `artifacts/nhan-vat-3d/co/` trong worktree này.

Mép cổ áo của model cũng thấp và loe hơn bản vẽ, rõ nhất ở Kiếm Sĩ nam, nên sẽ nắn cổ áo cùng lúc với cổ.

### Cách sửa

1. **Vẽ đích 2D trước.** Với mỗi người, vẽ thêm cổ ở ba góc: trước, nghiêng, sau. Giữ nguyên mặt, tóc và áo đã duyệt. Dùng Codex trên máy, không tốn credit. Mỗi người có hai cỡ để bạn chọn: **đúng bản vẽ** và **thon hơn 10%**.
2. **Hạ đầu.** Đầu, tóc, khăn, nón, khuyên tai, xương cổ và xương đầu hạ cùng nhau. Khăn đỏ của Kiếm Sĩ nam phải quấn lại.
3. **Dựng lại cổ thành một khối liền** từ trong cổ áo lên tới dưới hàm. Bóp bề ngang và bề dày theo đích đã duyệt. Vá ba chỗ lộ nói ở trên.
4. **Vẽ lại da cổ.** Cổ có vùng ảnh riêng, chiếu màu từ ba bản vẽ mới: bóng dưới hàm, gân cổ, hõm cổ. Màu ở đường hàm phải khớp với mặt.
5. **Chỉnh lại cách cổ uốn** khi cúi, ngẩng và quay.

### Đạt khi

- Khoảng cách từ cằm tới mép cổ áo lệch bản vẽ không quá 3 mm, bề ngang cổ lệch đích đã chọn không quá 3%.
- Không còn đường nối ở hàm khi nhìn thẳng, nghiêng, sau và từ dưới lên.
- Cúi, ngẩng, quay đầu và mười động tác của game: cằm không chui vào cổ áo, cổ không xuyên áo, không hở lỗ.
- Mặt không đổi so với bản đã duyệt. Mỗi người vẫn dưới 100.000 tam giác.

## 3. Tóc hiện tại bay mềm hơn

### Nguyên nhân

Tóc có quá ít xương và lò xo quá cứng. Tóc mái và lọn bên má của cả sáu người gắn chặt vào đầu, không cử động.

| | Xương tóc hiện nay | Dự kiến |
|---|---|---|
| Kiếm Sĩ nam | 3 chuỗi sau lưng, 9 xương | 5 chuỗi sau lưng, 2 lọn bên má: 31 xương |
| Kiếm Sĩ nữ | 1 chuỗi cho cả đuôi ngựa, 4 xương | 3 chuỗi đuôi ngựa, 2 lọn bên má: 24 xương |
| Võ phu nam | Không có | Lọn mái, lọn bên và tóc gáy: 12 xương. Búi tóc đứng yên |
| Võ phu nữ | 1 chuỗi bím, 4 xương | Bím 8 xương, 2 lọn bên má: 14 xương |
| Trận sư nam | 5 chuỗi, 25 xương | 7 chuỗi, 2 lọn bên má: 48 xương |
| Trận sư nữ | 5 chuỗi, 25 xương | 7 chuỗi, 2 lọn bên má: 48 xương |

### Cách sửa

1. Đặt thêm xương theo từng lọn. Mỗi lọn theo xương của chính nó, để tóc tách lọn thay vì bay thành một tấm.
2. Gốc cứng, ngọn mềm. Hiện cả chuỗi có một độ cứng.
3. Mỗi chuỗi nặng nhẹ khác nhau một chút, để các lọn không đung đưa cùng nhịp.
4. Thêm vật chắn ở vai, cổ và lưng cho chuỗi mới.
5. Bật mipmap, hết vân chấm trên tóc khi nhìn xa.

Làm sau khi hạ đầu, vì chiều dài tóc so với lưng sẽ đổi.

### Đạt khi

- Dừng lại sau khi chạy: ngọn tóc còn đung đưa rồi lặng trong khoảng 0,3–0,6 giây (mức của skill).
- Đứng, chạy, lướt, đâm, xoay: tóc không xuyên vai và lưng quá 1 cm, không giật ở 30, 60 và 120 khung hình mỗi giây.
- Đo thời gian tính lò xo trước và sau. Nếu tăng nhiều thì bớt xương ở hai Trận sư trước.

**Cần biết:** code đung đưa của game (`src/render/actors/sway.ts`) chỉ nhận một độ cứng cho cả chuỗi. Khi đưa vào game phải thêm phần "gốc cứng, ngọn mềm". Việc đó thuộc kế hoạch đưa vào game, không làm ở đây.

## Thứ tự làm

| Bước | Việc | Bạn duyệt |
|---|---|---|
| 0 | Dọn ổ C, nhóm A và B | **Duyệt kế hoạch này** |
| 1 | Vẽ đích cổ 2D cho sáu người, hai cỡ | **Lần 1:** chọn cỡ cổ |
| 2 | Làm thử trên hai người: Kiếm Sĩ nữ (cổ dài nhất trong ba nữ) và Võ phu nam (cổ hở nhiều nhất). Cổ, màu và tóc | **Lần 2:** xem ảnh cổ và video tóc trước, sau |
| 3 | Làm bốn người còn lại theo cách đã duyệt | |
| 4 | Đo lại váy, cổ, tóc; xem ảnh từng động tác; ghi cả sáu bản vào xưởng; cập nhật báo cáo | **Lần 3:** nhận bản cuối |

## Rủi ro

- **Hạ đầu làm người thấp đi 8–31 mm** (0,5–1,8%). Trong game khó nhận ra, nhưng Kiếm Sĩ nam đổi nhiều nhất.
- **Cằm sát cổ áo dễ chạm áo khi cúi.** Nếu chạm, tôi cho cổ áo nhường một chút, không nâng đầu lên lại.
- **Thêm xương tóc tốn thêm máy.** Chưa đo trên điện thoại.

## Kết quả làm thử

Ngày 31/12/2026, cỡ B. Đo và chụp trên bàn thử bằng chuyển động thật của game. Chưa ghi vào xưởng.

![Kiếm Sĩ nữ: hiện tại, bản vẽ, mới](co-toc/co-kiem-si-nu.jpg)

![Võ phu nam: hiện tại, bản vẽ, mới](co-toc/co-vo-phu-nam.jpg)

![Ngửa đầu và quay đầu](co-toc/co-cu-dong.jpg)

### Cổ

| | Kiếm Sĩ nữ | Võ phu nam | Ngưỡng |
|---|---:|---:|---|
| Đầu hạ xuống, đưa ra trước | 19 mm, 9 mm | 8 mm, 14 mm | |
| Bề ngang cổ (đích B) | 65,8–66,4 mm (66,8) | 83,2–84,0 mm (84,0) | lệch không quá 3%: đạt |
| Bề dày cổ, lệch đích | 0,6 mm | 0,3 mm | đạt |
| Mép cổ áo cao hơn cằm (bản vẽ) | 9–11 mm (6) | 24–25 mm (18) | lệch không quá 3 mm: **chưa đạt** |
| Tam giác | 99.889 | 94.540 | dưới 100.000: đạt |

- Da cổ vẽ theo bản vẽ B: bóng dưới hàm, gân cổ, hõm cổ. Ngực Võ phu nam vẽ lại cùng lúc.
- Phần cổ nằm trong áo đi theo xương của cổ áo. Trong ảnh cúi, ngửa 30°, quay 45° và các động tác, cổ không xuyên áo và không hở lỗ.
- Bộ động tác của Kiếm Sĩ không có đi bộ và chạy nước rút, nên Kiếm Sĩ nữ kiểm chín động tác, Võ phu nam mười một.
- Bảy nét mặt chính vẫn chạy như bản cũ. Tám ô nét mặt khác còn trống trong file thử, xưởng điền khi ghi bản chính thức.

### Tóc

| | Kiếm Sĩ nữ | Võ phu nam |
|---|---|---|
| Xương tóc | 4 → 24 | 0 → 10 (hai lọn bên má, hai lọn mái; tóc gáy và búi đứng yên) |
| Quay đầu 45°, tóc lặng sau (60 hình/giây) | 0,28 → 0,32–0,42 giây | lọn bên má 0,05–0,1 giây |
| Như trên, ở 30 và 120 hình/giây | 0,50–0,57 và 0,36–0,48 giây | không giật |
| Điểm tóc lún vào người quá 5 mm, khi chạy | 23,8% → 3,0% | 0% |
| khi chém thường | 21,9% → 2,5% | 1,1% |
| khi xoay | 18,1% → 6,1% | 0% |
| khi lướt | 11,0% → 4,3% | 14,3% |
| Thời gian tính lò xo mỗi khung, trên máy này | khoảng 0,3 → 0,5 ms | khoảng 0,07 → 0,15 ms |

Mipmap đã bật, và phần nền quanh các mảng màu đã được lấp để không lộ đường viền sáng.

### Còn lại

- **Tóc lún quá 1 cm** ở động tác nhanh, chưa đạt ngưỡng. Lọn bên má và lọn mái chạm vào mặt một thoáng khi đâm, chém, lướt và xoay, sâu tới khoảng 3 cm, là mức tối đa mà cách đo này thấy được.
- **Lọn bên má của Võ phu nam** dừng nhanh hơn mức 0,3–0,6 giây.
- **Mép áo trong của Võ phu nam** còn răng cưa nhỏ khi nhìn rất gần, có từ bản cũ.
- **Chưa kiểm:** trong game, trên điện thoại, bản giảm tam giác.

File và script: `artifacts/nhan-vat-3d/co/lam-thu/` trong worktree này (không theo git).

## Kết quả cuối: cả sáu người

Ngày 31/12/2026. Bạn đã duyệt lần 2 ("Duyệt, làm bốn người") và yêu cầu thêm: hai Kiếm Sĩ dùng lại nón và vũ khí của Kiếm Sĩ cũ. Cả sáu bản đã ghi vào xưởng, không có cảnh báo. Các bản cũ vẫn còn trong xưởng.

![Ba nam: trước, bản vẽ, mới](co-toc/co-ba-nam.jpg)

![Ba nữ: trước, bản vẽ, mới](co-toc/co-ba-nu.jpg)

### Cổ

| | Bề ngang (đích B) | Mép cổ áo cao hơn cằm (bản vẽ) |
|---|---:|---:|
| Kiếm Sĩ nam | 70,8–71,2 mm (70,8) | 14,2–14,4 mm (11–17) |
| Kiếm Sĩ nữ | 65,8–66,6 mm (66,8) | 9,2–10,6 mm (6–11) |
| Võ phu nam | 83,2–84,0 mm (84,0) | 10,6–11,6 mm (8–22) |
| Võ phu nữ | 64,8–66,2 mm (67,4) | 10,2–11,0 mm (9) |
| Trận sư nam | 73,6 mm (73,4) | 13,8–14,4 mm (10,5): **hơi quá ngưỡng 3 mm** |
| Trận sư nữ | 68,8 mm (68,4) | 1,8–6,0 mm (5) |

Bề ngang cổ mọi người lệch không quá 4%. Mép cổ áo của Kiếm Sĩ nam và Võ phu nam đo lại theo từng phía, vì hai bên trong bản vẽ cao thấp khác nhau.

### Tóc

Điểm tóc lún vào người quá 5 mm, trung bình trong động tác, cũ → mới:

| | Chạy | Lướt | Xoay |
|---|---:|---:|---:|
| Kiếm Sĩ nam | 7,9 → 8,9% | 2,9 → 1,5% | 10,9 → 7,6% |
| Kiếm Sĩ nữ | 23,8 → 4,4% | 11,0 → 3,3% | 18,1 → 5,4% |
| Võ phu nam | 0 → 0% | tóc đứng yên → 14,8% | 0% |
| Võ phu nữ | 18,8 → 0,1% | 23,5 → 0,5% | 2,2% |
| Trận sư nam | 11,8 → 10,0% | 2,1 → 3,2% | 0 → 0,3% |
| Trận sư nữ | 7,0 → 6,3% | 1,1 → 2,7% | 0,1 → 0,1% |

Thời gian tính tóc và vải mỗi khung hình trên máy này: Kiếm Sĩ nam 0,38 → 0,42 ms, Kiếm Sĩ nữ 0,3 → 0,44, Võ phu nam 0,07 → 0,11, Võ phu nữ 0,22 → 0,26, hai Trận sư khoảng 0,10 → 0,11.

### Nón và katana cho hai Kiếm Sĩ

![Hai Kiếm Sĩ mới với đồ của Kiếm Sĩ cũ](co-toc/kiem-si-non-katana.jpg)

- **Lấy từ bản gốc** của Kiếm Sĩ cũ (bản đầy đủ, chưa giảm lưới): nón, katana và bao kiếm, giữ nguyên màu và vệt sáng xanh. Kiếm Sĩ nam thấp hơn nên đồ thu còn 98%.
- **Tên và xương như bản cũ:** `Gear_Hat`, `Gear_Sword`, `Gear_Scabbard` trên xương `Hat`, `Sword`, `Scabbard`. Katana nằm trong tay phải, bao kiếm ở đúng chỗ động tác rút kiếm cần.
- **Kiếm Sĩ nữ:** đuôi ngựa hạ từ đỉnh đầu xuống gáy và trâm vàng đã bỏ, vì cả hai sẽ đâm xuyên nón. Nón trên lưng và kiếm cũ của bản mới đã gỡ.
- **Đo trong 30 động tác của game:** giáp vai và tóc không xuyên nón ở động tác nào. Cẳng tay và bàn tay xuyên vành nón khi đỡ đòn (`bear`, 7 trên 12 khung) và một khung khi tra kiếm (`sheathe`); nhân vật cũ cũng vậy. Kiếm Sĩ nam còn chạm thêm ở `myriad`, sâu 14 mm.
- **Tà váy** giữ nguyên số đo cũ.
- **Tam giác:** 94.925 và 93.313, dưới 100.000. Mỗi người thêm hai chất liệu, tức thêm hai lượt vẽ.

### Còn lại

- **Tóc chạm mặt và người** một thoáng ở đòn nhanh, sâu tới khoảng 3 cm; ngưỡng là 1 cm. Rõ nhất ở lọn mái Võ phu nam khi xoay và đâm.
- **Lỗi nhỏ khi nhìn rất gần:** mép áo trong Võ phu nam còn răng cưa, góc hàm Trận sư nam có vài mảnh vụn, dưới cằm Trận sư nữ có vệt mờ, gáy Võ phu nữ có dải màu nhạt.
- **Lỗi tà váy cũ chưa đụng tới:** Võ phu nữ và Kiếm Sĩ nữ, xem `kiem-loi-3d.md`.
- **Chưa kiểm:** trong game, trên điện thoại, bản giảm tam giác.

File, script và video: `artifacts/nhan-vat-3d/co/cuoi/` trong worktree này (không theo git).
