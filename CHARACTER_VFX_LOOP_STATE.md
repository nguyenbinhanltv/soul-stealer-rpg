# Vòng lặp hiệu ứng chiêu · sổ

Ba lớp Kiếm Sĩ, Võ phu, Trận sư ở ba chế độ. Bắt đầu ngày 2 tháng 1 năm 2027, từ `main` ở `f7b9912f`. Cách làm: [docs/loop-vfx/MASTER.md](docs/loop-vfx/MASTER.md).

[Đang ở đâu](#đang-ở-đâu) · [Thang điểm](#thang-điểm) · [Kiểm kê và điểm](#kiểm-kê-và-điểm) · [Hàng đợi](#hàng-đợi) · [Mã nằm ở đâu](#mã-nằm-ở-đâu) · [Nhật ký](#nhật-ký) · [Đã thử rồi bỏ](#đã-thử-rồi-bỏ)

## Đang ở đâu

Chủ game cho chạy và tự phát hành ngày 2/1/2027. Xong vòng 2, đang ở vòng 3. PR đầu tiên sau vòng 10.

## Thang điểm

Viết trước khi sửa dòng nào. Điểm do người làm tự chấm từ ảnh chụp, **chỉ để chọn việc kế tiếp**. Giữ hay bỏ là do phiếu mù.

| Tiêu chí | 2 | 5 | 8 | 10 |
|---|---|---|---|---|
| **Nhịp** | Mọi thứ hiện cùng lúc, hoặc lệch khung trúng | Có lúc trúng, thiếu gom hoặc thiếu dấu | Đủ năm nhịp, sáng nhất đúng khung trúng | Cảm được nặng nhẹ dù tắt tiếng |
| **Hình và màu** | Bụi hoặc quầng sáng vô danh | Nhận ra loại đòn, chưa nhận ra lớp | Che màu vẫn biết lớp và chiêu | Nhìn một lần là nhớ |
| **Lực ở chỗ trúng** | Không biết trúng vào đâu | Một dấu chung cho cả đám | Mỗi địch một dấu, đúng chỗ, khác hẳn khi hụt | Thấy lực đi qua người |
| **Dễ đọc** | Che người hoặc dấu đỏ | Che vài khung | Luôn thấy người, quái, dấu đỏ, kể cả sáu quái | Chiêu còn giúp đọc trận nhanh hơn |
| **Đồng bộ** | Ba chế độ là ba chiêu khác nhau | Cùng màu, khác hình | Cùng hình, màu, nhịp; nam nữ như nhau | Không phân biệt được trừ nền |

Giá (khung hình, lệnh vẽ, chớp, bộ nhớ) không có điểm: vượt trần là không giữ.

## Kiểm kê và điểm

Chấm ngày 2/1/2027 từ 208 tờ ở `artifacts/vfx/moc-dau`, mức cao, nhìn khoảng một phần ba. Chưa chấm: máy yếu, giảm chớp, chiêu của đối thủ.

### Kiếm Sĩ

| Mã | Chiêu | Nhịp | Hình | Lực | Đọc | Bộ | TB gốc | TB nay | Thấy gì |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| K1 | Ba nhát | 7 | 7 | 7 | 8 | 7 | 7,2 | 7,2 | Ở Thế Giới Mở và Tháp đều rõ. Chỗ trúng là một đốm trắng tròn mềm. Võ Đài: cú nào cũng như cú nào, vì luật ở đó chỉ có một dáng chém |
| K2 | Nhánh đâm, nhánh quét | 7 | 6,5 | 7 | 8 | 6 | 6,9 | 6,9 | Hai cú đầu giống hệt K1. Cú ba khác ở Thế Giới Mở; trong Tháp nhánh đâm vẫn ra hình quét |
| K3 | Q Huyền Nguyệt | 7 | 7 | 6,5 | 8 | 7 | 7,1 | 7,1 | Ở Thế Giới Mở trăng nhỏ và nằm bẹp dưới chân |
| K4 | E Phi Kiếm | 5 | 5,5 | 5 | 8 | 4 | 5,5 | 7,0 | Vòng 1: kiếm tới đúng lúc địch trúng, có cạnh sáng khi bay. Còn lại: trong Tháp chưa có cạnh sáng đó. Ba màu là ba loại kiếm (chém, đâm, đập), không phải ba chế độ |
| K5 | R Kiếm Luân | 7 | 7 | 6 | 7 | 6,5 | 6,7 | 6,7 | Mực che mặt đất; kiếm là que thẳng ở Thế Giới Mở |
| K6 | R Vạn Kiếm | 8 | 7,5 | 7,5 | 6 | 8 | 7,4 | 7,4 | Kiếm rơi như thanh lam đặc, kín màn hình lâu |
| K7 | F Nhất Thiểm | 8 | 8 | 7,5 | 8 | 7,5 | 7,8 | 7,8 | Tốt. Khoảng lặng chưa rõ |

### Võ phu

| Mã | Chiêu | Nhịp | Hình | Lực | Đọc | Bộ | TB gốc | TB nay | Thấy gì |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| V1 | Ba đấm | 6 | 6 | 6,5 | 8 | 7 | 6,7 | 7,6 | Vòng 2: mực bắn ra sau lưng địch theo hướng đấm, cú ba to gấp đôi cú một, bụi tan trước cú kế. Còn lại: Võ Đài vẫn nhỏ và nhạt, vì ở đó cú nào cũng là "cú một" |
| V2 | Nhánh dài, nhánh quét | 6 | 6 | 6,5 | 8 | 5 | 6,3 | 6,3 | Ở Thế Giới Mở cú ba có nét thẳng hoặc liềm riêng; trong Tháp không thấy nét đó |
| V3 | Q Thốn Lôi | 8 | 8 | 8 | 8 | 8,5 | 8,1 | 8,1 | Tốt ở cả ba |
| V4 | E Hộ Thể, Phát Kình | 7 | 6,5 | 6,5 | 7,5 | 6,5 | 6,8 | 6,8 | Chuông mờ; chưa chặn đòn nào thì phát ra một đốm nhỏ |
| V5 | R Địa Chấn | 8 | 7 | 8 | 7 | 8 | 7,6 | 7,6 | Quyền ảnh như chồng khối xám; bụi nâu che người |
| V6 | F Xuyên Tâm | 7,5 | 7,5 | 7,5 | 7 | 8 | 7,5 | 7,5 | Ba đốm trắng dính nhau thành mảng |
| V7 | F Đẩy Sơn | 7 | 7 | 7 | 6 | 7,5 | 6,9 | 6,9 | Trong Tháp là một quầng trắng che địch, không ra bức tường đẩy |
| V8 | F Toàn Phong | 7,5 | 8 | 7,5 | 7,5 | 8,5 | 7,8 | 7,8 | Tốt |

### Trận sư

| Mã | Chiêu | Nhịp | Hình | Lực | Đọc | Bộ | TB gốc | TB nay | Thấy gì |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| T1 | Ba nét bút | 7 | 7 | 7 | 8 | 7 | 7,2 | 7,2 | Ba hệ nhận ra được ở Thế Giới Mở và Tháp. Võ Đài nhỏ, cú nào cũng như cú nào. Vệt mực của bút rời khỏi bút |
| T2 | Q Điểm Tinh | 8 | 8 | 7,5 | 8 | 8 | 7,9 | 7,9 | Tốt |
| T3 | E Trận Phong | 8 | 8 | 7 | 7,5 | 8 | 7,7 | 7,7 | Vòng ngoài sáng hơn chỗ địch trúng |
| T4 | E Trận Lôi | 8 | 8 | 8 | 7 | 8 | 7,8 | 7,8 | Tia phủ kín vòng |
| T5 | E Trận Thạch | 7,5 | 6,5 | 7,5 | 7,5 | 8 | 7,4 | 7,4 | Trụ sáng như đèn ống, ít chất đá |
| T6 | R Đại Trận | 8,5 | 8 | 8 | 6 | 8 | 7,7 | 7,7 | Chớp nhiều lúc chuông rơi; cột trắng che người |
| T7 | F Khai Trận | 8,5 | 8,5 | 8 | 7 | 8 | 8,0 | 8,0 | Tốt |

### Chung

| Mã | Việc | Thấy gì |
|---|---|---|
| C1 | Lần bấm đầu tiên | **Không phải lỗi.** Trên bản build, mạng 9 Mbit và 1,6 Mbit, ảnh chiêu về trước khi bấm được nút vào trận Tháp 10 tới 40 giây. Ở Võ Đài có 5 giây đếm ngược. Chỉ công cụ chụp, chạy nhanh hơn thời gian thật, mới gặp |
| C2 | Chiêu của đối thủ | Vẽ như trước khi có ánh sáng mới. Cần chủ game quyết định |
| C3 | Né chuẩn, đỡ chuẩn, trùm gục | Chưa chụp, chưa chấm |
| C4 | Máy yếu và giảm chớp | Chưa chụp, chưa chấm |

## Hàng đợi

Xếp theo: người chơi gặp nhiều tới đâu, rồi kém tới đâu. Ba nhát thường được bấm nhiều nhất trong mọi trận.

1. **V2, K2** · Trong Tháp, hai nhánh có nét riêng như ở Thế Giới Mở.
2. **K1, V1, T1 ở Võ Đài** · Đòn thường đủ lớn và đủ sáng trên nền đá xanh.
3. **K5** · Kiếm Luân: kiếm ra kiếm, mực bớt che đất.
4. **V4** · Hộ Thể: chuông đọc được số nấc; Phát Kình không nấc vẫn có hình.
5. **V7** · Đẩy Sơn: bức tường đẩy thay cho quầng trắng.
6. **K1** · Ba nhát: chỗ trúng là vết chém, không phải đốm tròn mềm; cú ba để lại liềm treo.
7. **T5** · Trận Thạch: đá có khối, ánh sáng nằm trong khe.
8. **T6** · Đại Trận: bớt chớp lúc chuông rơi.
9. **V5, K6, K3, V6, T1** rồi **C3, C4**, và cạnh sáng của Phi Kiếm trong Tháp (**K4**).

## Mã nằm ở đâu

Hai bộ vẽ. Sửa một chiêu thường là sửa cả hai.

| | Thế Giới Mở và Võ Đài | Tháp |
|---|---|---|
| Đầu mối | `src/render/worldEffects.ts` | `src/render/vfx/index.ts`, `src/render/vfx/layered.ts` |
| Ánh sáng, cờ `shine` | `worldGlow.ts` (màu chung), `worldShine.ts`, `worldShineFists.ts`, `worldShineBrush.ts` | dùng chung các tệp bên trái, qua `layered.ts` |
| Kiếm Sĩ | `worldBlows.ts`, `worldDepths.ts`, `worldSword.ts` (Kiếm Luân, Vạn Kiếm), `worldBlades.ts` (Phi Kiếm), `worldStills.ts` (Q) | `vfx/slashes.ts`, `impacts.ts`, `wheel.ts`, `myriad.ts`, `swordRain.ts`, `issen.ts`, `moon.ts` |
| Võ phu | `worldFists.ts`, `worldFistSkills.ts`, `worldHeavy.ts` | `vfx/fists.ts` và các tệp bên trái |
| Trận sư | `worldSeals.ts`, `worldSealSkills.ts`, `worldArrays.ts` | `vfx/seals.ts`, `circles.ts` và các tệp bên trái |
| Nền | `worldLayers.ts` (hạt, mảnh, chớp), `worldKit.ts` (lô vẽ), `worldInk.ts`, `worldStroke.ts` | `src/render/vfx/` |
| Giữ dáng | `heldPoses.ts` | `heldPoses.ts` |

**Tệp hiệu ứng vòng lặp đã sửa** (để so với bản đầu trên cùng nền): `worldBlades.ts`, `worldEffects.ts`, `worldFlights.ts`, `worldView.ts`, `stage.ts`, `worldShineFists.ts`, `worldHeavy.ts`, đều trong `src/render/`. Tệp mới: `worldThrown.ts`.

Khung trúng và các mốc của chiêu: `src/world/crafts/{sword,fist,seal}.ts` cho Thế Giới Mở và Võ Đài, `src/game/` cho Tháp. Chỉ đọc. Ở Võ Đài, cú trúng đầu tiên luôn ở tích tắc 50 vì đối thủ phải kịp thấy.

Ảnh mốc: `artifacts/vfx/moc-dau`. Ảnh Võ Đài của mỗi chiêu được chụp sau khi đã bấm chiêu đó một lần, và từ vòng 2 mỗi cảnh bắt đầu từ cùng một số ngẫu nhiên.

## Nhật ký

### Vòng 0 · 2/1/2027

- Viết bộ prompt, kiểm kê 22 mục chiêu, chụp ảnh mốc.
- Công cụ: `scripts/verify/vfx/`. Cùng mã thì hai lần chụp ra ảnh giống nhau: lệch trung bình dưới 0,001 trên 255 ở cả ba chế độ.
- Thử lời hỏi: 8 cặp của chiêu Q Võ phu, một nửa bị làm cháy sáng, một nửa bị phủ xám. Ba giám khảo bỏ cả 24 phiếu cho ảnh nguyên và nhận ra cặp giống hệt. Lời hỏi dùng được.
- Tám mốc chụp của đòn thường lúc đầu lệch khung trúng ở Thế Giới Mở và thiếu hai cú sau ở Võ Đài, nên điểm đầu tiên của K1, K2, V1, V2, T1 là sai. Đã đo lại từ phim, chụp lại và chấm lại sáu mục trước vòng 1. Bài học: trước khi tin một tờ ảnh, xem mốc của nó có trúng đỉnh sáng không.
- Chạy đủ mọi bài kiểm tra lúc máy đang tải nặng: 9 bài và 2 tệp trượt, đều vì quá giờ. Chạy riêng từng tệp với giới hạn dài hơn thì đạt hết.
- Xem bốn video mẫu theo từng khung và bốn bài của người làm hiệu ứng; ghi ở [THAM-KHAO.md](docs/loop-vfx/THAM-KHAO.md). Điều khác nhất so với game mình: mẫu để phần tối to và lâu, phần sáng nhỏ và ngắn, và không có bụi che người.
- Chưa sửa gì trong game.

### Vòng 1 · 2/1/2027 · Phi Kiếm khớp nhịp ở Võ Đài

- **Mục tiêu:** ở Võ Đài, địch trắng lên ở nhịp 50 mà kiếm tới nhịp 68 mới đến. Sau vòng này kiếm phải đến cùng lúc địch trúng, và mắt theo được kiếm trên đường bay.
- **Vì sao lệch:** máy chủ chỉ báo "kiếm bay" trong đúng tích tắc trúng, nên trang cho kiếm rời tay lúc địch đã trúng.
- **Đã đổi:** trang tự cho kiếm rời tay sớm đúng bằng quãng bay (`worldThrown.ts`), tay thả ra cùng lúc; bị ngắt đòn thì kiếm dừng. Kiếm của đối thủ cũng vậy. Kiếm bay có một cạnh sáng mảnh ở Võ Đài và Thế Giới Mở. Luật đòn không đổi.
- **Phiếu:** 8 cặp, 3 giám khảo: mới 17, cũ 1, như nhau 6. Võ Đài 5–1, Thế Giới Mở 12–0–6. Cặp giống hệt: cả ba nhận ra. Thua nặng nhất: kiếm của đối thủ ở Võ Đài, một phiếu, vì vệt đỏ tắt sớm sau khi trúng.
- **Giá:** bốn Kiếm Sĩ ở Quỷ Môn, nhiều nhất 91 lệnh vẽ ở mức cao (trần 96), 62 ở mức thấp (trần 62: **không còn chỗ trống**).
- **Kiểm tra:** 618 bài gần chỗ sửa đạt, kiểu đạt.
- **Chưa kiểm:** chớp đo từ phim, máy thật, điện thoại, hai người chơi có mạng chậm.
- **Ảnh:** `artifacts/vfx/vong/1/cu` và `moi`.

### Vòng 2 · 2/1/2027 · Ba đấm của Võ phu

- **Mục tiêu:** cú ba phải nặng hơn hẳn cú một ở mọi chế độ, còn bụi nâu không được che địch lúc cú kế tới. Đo bằng khung +64 và +80 ở Thế Giới Mở, +50 và +54 trong Tháp.
- **Đã đổi:** hoa đồng 0,56 · 0,7 · 1,16 m (trước là 0,54 · 0,6 · 0,82). Sau lưng địch có một vệt mực bắn theo hướng đấm, to dần theo cú. Khói bụi ngắn bớt một phần ba.
- **Phiếu:** 8 cặp, 3 giám khảo: mới 18, cũ 2, như nhau 4. Thế Giới Mở 9–0, Tháp 9–0, Võ Đài 0–2–4.
- **Về hai phiếu thua ở Võ Đài:** cả hai ở cảnh *đối thủ* đấm mình, nơi vòng này không sửa gì. Hai ảnh khác nhau chỉ vì số ngẫu nhiên: công cụ chụp không đặt lại nó trước mỗi cảnh. Đã sửa công cụ và chụp lại: cảnh đó giống hệt (lệch 0,001). Cảnh mình đấm thì cả ba giám khảo ghi "như nhau". Vì vậy vẫn giữ, và Võ Đài chưa khá hơn: việc của vòng 4.
- **Giá:** bốn Võ phu ở Quỷ Môn, nhiều nhất 82 lệnh vẽ ở mức cao (trần 96), 58 ở mức thấp (trần 62).
- **Kiểm tra:** 15 tệp kiểm tra hiệu ứng đạt. Một bài cũ ghi "cú đấm không có mực" được đổi thành "đúng một vệt mực", vì đó là điều vòng này cố ý thêm.
- **Thử rồi bỏ trong vòng:** bóng hoa bằng mực phía sau, trông như lá cây.
- **Ảnh:** `artifacts/vfx/vong/2`.

### Kiểm C1 · 2/1/2027 · Lần bấm chiêu đầu tiên

Không đổi gì trong game. Số đo ở bảng "Chung".

## Đã thử rồi bỏ

Chưa có.
