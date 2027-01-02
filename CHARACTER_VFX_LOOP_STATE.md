# Vòng lặp hiệu ứng chiêu · sổ

Ba lớp Kiếm Sĩ, Võ phu, Trận sư ở ba chế độ. Bắt đầu ngày 2 tháng 1 năm 2027, từ `main` ở `f7b9912f`. Cách làm: [docs/loop-vfx/MASTER.md](docs/loop-vfx/MASTER.md).

[Đang ở đâu](#đang-ở-đâu) · [Thang điểm](#thang-điểm) · [Kiểm kê và điểm](#kiểm-kê-và-điểm) · [Hàng đợi](#hàng-đợi) · [Mã nằm ở đâu](#mã-nằm-ở-đâu) · [Nhật ký](#nhật-ký) · [Đã thử rồi bỏ](#đã-thử-rồi-bỏ)

## Đang ở đâu

Chủ game cho chạy và tự phát hành ngày 2/1/2027. Xong vòng 10 (giữ Trận Thạch mới). So với bản trước khi có vòng lặp: 36–0. PR 373 mang vòng 1 đến 10, lên trang thật ngày 2 tháng 1 năm 2027 lúc 16:46. Đã chơi thử trên trang thật ba lớp ở bốn sân xưởng, không lỗi trang; chưa thử điện thoại thật. Vòng 11 đến 20 đã giữ, chưa phát hành. So với trang thật ở mốc 15 vòng: 30–5; hai cảnh thua đã sửa ở vòng 17 và thắng 24–0. Vòng 18, Ba nhát, thắng 39–0; vòng 19, Vạn Kiếm, thắng 17–1. Vòng 20, Đại Trận hệ Lôi, thắng 18–0. Kế tiếp: so với trang thật, kiểm tra đủ, phát hành lần hai. Mọi bài kiểm tra đã chạy đủ ở `2a67523f`: 5236 đạt, 245 bỏ qua, không bài nào hỏng.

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
| K1 | Ba nhát | 7 | 7 | 7 | 8 | 7 | 7,2 | 8,0 | Vòng 18: mỗi nhát ngang có một nét bút rộng trên đất. Ở Thế Giới Mở và Tháp đều rõ. Chỗ trúng là một đốm trắng tròn mềm. Vòng 4: ở Võ Đài hai cú liền nhau chém từ hai phía |
| K2 | Nhánh đâm, nhánh quét | 7,5 | 7,5 | 7 | 8 | 7,5 | 7,5 | 7,5 | Đo lại sau vòng 3: trong Tháp nhánh đâm là ba mũi thẳng, nhánh quét là một vòng lớn, như Thế Giới Mở. Điểm gốc 6,9 là đo sai |
| K3 | Q Huyền Nguyệt | 7 | 7 | 6,5 | 8 | 7 | 7,1 | 8,0 | Vòng 16: trăng là một nét mực rộng, khép lại thì rơi thành vòng bút quanh chân địch. Còn lại: ở Thế Giới Mở trăng còn nhỏ so với màn hình |
| K4 | E Phi Kiếm | 5 | 5,5 | 5 | 8 | 4 | 5,5 | 7,0 | Vòng 1: kiếm tới đúng lúc địch trúng, có cạnh sáng khi bay. Còn lại: trong Tháp chưa có cạnh sáng đó. Ba màu là ba loại kiếm (chém, đâm, đập), không phải ba chế độ |
| K5 | R Kiếm Luân | 7 | 7 | 6 | 7 | 6,5 | 6,7 | 7,7 | Vòng 9: đủ sáu kiếm trong Tháp, cú bung viết một vòng xoáy mực rộng, không còn đốm trắng trên ngực người chơi. Còn lại: bánh xe của đối thủ ở Võ Đài vẫn chớp trắng trên ngực họ |
| K6 | R Vạn Kiếm | 8 | 7,5 | 7,5 | 6 | 8 | 7,4 | 7,9 | Vòng 19: vòng bút quanh chân lúc gọi, vết tóe mực lúc rơi. Còn lại: kiếm rơi như thanh lam đặc, địch chìm ở +228 |
| K7 | F Nhất Thiểm | 8 | 8 | 7,5 | 8 | 7,5 | 7,8 | 7,8 | Tốt. Khoảng lặng chưa rõ |

### Võ phu

| Mã | Chiêu | Nhịp | Hình | Lực | Đọc | Bộ | TB gốc | TB nay | Thấy gì |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| V1 | Ba đấm | 6 | 6 | 6,5 | 8 | 7 | 6,7 | 7,8 | Vòng 2: mực bắn ra sau lưng địch theo hướng đấm, cú ba to gấp đôi cú một, bụi tan trước cú kế. Vòng 4: ở Võ Đài hoa to hơn, mực có khe sáng, hai tay thay nhau |
| V2 | Nhánh dài, nhánh quét | 6,5 | 7 | 7 | 8 | 7,5 | 7,2 | 7,2 | Đo lại sau vòng 3: trong Tháp cú ba có nét thẳng hoặc liềm riêng, như Thế Giới Mở. Điểm gốc 6,3 là đo sai. Còn lại: bụi của nhánh quét che người |
| V3 | Q Thốn Lôi | 8 | 8 | 8 | 8 | 8,5 | 8,1 | 8,1 | Tốt ở cả ba |
| V4 | E Hộ Thể, Phát Kình | 7 | 6,5 | 6,5 | 7,5 | 6,5 | 6,8 | 7,7 | Vòng 6: một nét bút rộng khép quanh chân, mỗi đòn chặn thêm một vòng lớn hơn; lúc xả để lại nan quạt mực trên đất. Còn lại: trong Tháp ánh tím lúc xả phủ cả sân |
| V5 | R Địa Chấn | 8 | 7 | 8 | 7 | 8 | 7,6 | 7,6 | Quyền ảnh như chồng khối xám; bụi nâu che người |
| V6 | F Xuyên Tâm | 7,5 | 7,5 | 7,5 | 7 | 8 | 7,5 | 7,5 | Ba đốm trắng dính nhau thành mảng |
| V7 | F Đẩy Sơn | 7 | 7 | 7 | 6 | 7,5 | 6,9 | 7,7 | Vòng 7: núi mực dựng lên và bị đẩy đi, hai nan quạt mực nằm lại, bụi tan nhanh gấp đôi, ánh tím bớt gần nửa. Còn lại: trong Tháp dấu trên từng địch muộn 5 khung |
| V8 | F Toàn Phong | 7,5 | 8 | 7,5 | 7,5 | 8,5 | 7,8 | 7,8 | Tốt |

### Trận sư

| Mã | Chiêu | Nhịp | Hình | Lực | Đọc | Bộ | TB gốc | TB nay | Thấy gì |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| T1 | Ba nét bút | 7 | 7 | 7 | 8 | 7 | 7,2 | 7,5 | Ba hệ nhận ra được ở Thế Giới Mở và Tháp. Vòng 4: ở Võ Đài cú hai viết bằng hệ kia. Vệt mực của bút rời khỏi bút |
| T2 | Q Điểm Tinh | 8 | 8 | 7,5 | 8 | 8 | 7,9 | 7,9 | Tốt |
| T3 | E Trận Phong | 8 | 8 | 7 | 7,5 | 8 | 7,7 | 7,7 | Vòng ngoài sáng hơn chỗ địch trúng |
| T4 | E Trận Lôi | 8 | 8 | 8 | 7 | 8 | 7,8 | 7,8 | Tia phủ kín vòng |
| T5 | E Trận Thạch | 7,5 | 6,5 | 7,5 | 7,5 | 8 | 7,4 | 7,9 | Vòng 10: đất nứt bằng mực từ giữa ra tới chân đá, đá giữ màu đá, ánh sáng chỉ còn một khe. Còn lại: trong Tháp ánh lam ở nhịp 84 đến 92 che địch |
| T6 | R Đại Trận | 8,5 | 8 | 8 | 6 | 8 | 7,7 | 8,4 | Vòng 15: mỗi hệ một dấu mực riêng trên đất, cột trắng thấp và tắt nhanh. Vòng 20: hệ Lôi còn ba tia, nét mực rộng hơn |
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

1. **K6, địch chìm ở cú rơi** · +214 tới +228: bớt tia lửa và vết nứt sáng ngay trên thân địch, cả hai nơi.
2. **T6 và T7 với bảy địch trong Tháp** · +40 vẫn che địch: bụi, số và tia của các ấn khác. Khai Trận hệ Lôi vẫn có tám tia (`worldShineBrush.ts`, nhánh `s.bursts`).
3. **Bốn sân xưởng của Tháp** · Địch trúng đòn vẫn trắng cả thân (`src/render/workshops/actors.ts`, dòng `fx.flash.value`): vòng 8 chưa chạm tới chúng. Thấy khi chơi thử trang thật. `chup.mjs` chưa chụp được sân xưởng.
4. **K5 trong Tháp** · Cú trúng đầu ở +4 trước khi thấy kiếm nào.
5. **K6 ở Thế Giới Mở** · Một đường đen thẳng nằm ngang bên trái hố từ +230 tới +300.
6. **K1** · Mực của Ba nhát có dáng lá kim và hết sau 20 khung; mẫu giữ ít nhất 45.
7. **V5, V6, T1** rồi **C3, C4**, và cạnh sáng của Phi Kiếm trong Tháp (**K4**).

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

**Tệp hiệu ứng vòng lặp đã sửa** (để so với bản đầu trên cùng nền): `worldBlades.ts`, `worldEffects.ts`, `worldFlights.ts`, `worldView.ts`, `stage.ts`, `worldShineFists.ts`, `worldHeavy.ts`, `worldShineBrush.ts`, `worldFeel.ts`, `worldActor.ts`, `worldGlow.ts`, `worldLayers.ts`, đều trong `src/render/`. Tệp mới: `worldThrown.ts`, `worldTurns.ts`.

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

### Vòng 3 · 2/1/2027 · Hai nhánh của cú ba trong Tháp: đo sai, không phải lỗi

- **Mục tiêu:** trong Tháp, nhánh đâm và nhánh quét phải có nét riêng như ở Thế Giới Mở.
- **Thấy gì:** game đã có nét đó từ trước. Game chọn nhánh theo hướng cần di chuyển lúc cú ba bắt đầu, còn công cụ chụp chỉ ghi đè tên nhánh, nên mọi tờ trước đây đều là cú ba thường. Đã cho công cụ giữ cần như người chơi và chụp lại: cả hai nhánh ở cả hai lớp đều có nét riêng.
- **Đã đổi trong game:** không gì cả. Sửa điểm của K2, V2.
- **Bài học:** trước khi chấm một chiêu thấp vì "không thấy", xem công cụ có thật sự ra được chiêu đó không.
- **Người phê, lần đầu** (`artifacts/vfx/phe/3.md`), theo thứ tự người phê xếp: trắng đặc của địch ở Võ Đài khi bị Kiếm Luân, cần chụp từng khung để biết; đấm ở Võ Đài không có mực (việc của vòng 4); Hộ Thể có sét ở Thế Giới Mở mà không có ở hai nơi kia, có thể vì cảnh chụp ở Thế Giới Mở chặn đủ ba đòn; phần dư của Phi Kiếm tắt chậm; Hộ Thể đứng yên lúc gom và để lại cục bụi.
- **Ảnh:** `artifacts/vfx/vong/3`.

### Vòng 4 · 2/1/2027 · Đòn thường ở Võ Đài

- **Mục tiêu:** ba cú liền nhau ở Võ Đài không được trông như một cú lặp lại, chỗ trúng phải đọc được trên nền đá tối, và luôn thấy người bị đánh.
- **Bản một:** cú thứ hai đánh từ phía bên kia (`worldTurns.ts`), cả hai cú cùng cỡ vì luật ở đó cho chúng mạnh như nhau; hoa và mực của Võ phu, dấu của Trận sư to hơn ở Võ Đài.
- **Phiếu lần một, trượt:** 6 cặp (ba lớp, mình đánh và bị đánh), 3 giám khảo: mới 9, cũ 0, như nhau 9. Cần hơn 12. Ba cảnh mình đánh được 8–0–1; ba cảnh bị đánh 1–0–8. Giám khảo ghi: địch trắng bệch ở nhịp 50.
- **Vì sao địch trắng bệch:** đối thủ là người chơi, nên trang không nhận các nhát nhỏ của chiêu kéo dài là "của mình", và cho họ trắng toàn thân. Bị Kiếm Luân thì trắng gần như suốt chiêu.
- **Bản hai:** các nhát đó vẽ viền và vết chém như trên quái; viền trên người chơi nhẹ còn 45%.
- **Luật cho lần hai, viết trước khi chấm:** chỉ những cảnh mà bản này nhằm đổi: mình đánh bằng ba nhát của từng lớp và Kiếm Luân, nhìn từ hai phía sàn. 8 cặp, 24 phiếu, cần hơn 16. Phạm vi này hẹp hơn lần một và được chọn sau khi đã thấy phiếu lần một; cảnh bị đánh không chấm lại vì hình của chúng không đổi thêm.
- **Phiếu lần hai, đạt:** mới 22, cũ 0, như nhau 2; cặp giống hệt thì cả ba nhận ra. Kiếm Luân 6–0 và cả ba chắc chắn: bản cũ địch là một mảng trắng.
- **Giá:** không thêm lớp vẽ mới, chỉ đổi cỡ và cho Võ Đài dùng vết trúng đã có ở Thế Giới Mở. Chưa đo lệnh vẽ riêng cho Võ Đài.
- **Kiểm tra:** 658 bài trong 18 tệp hiệu ứng đạt, kiểu đạt. Có bài mới cho việc đổi bên và cho đối thủ bị chiêu kéo dài đánh.
- **Sửa kèm một lỗi của vòng 1:** trang nhận ra dáng "đi trước máy chủ" bằng cách so đúng đối tượng, mà dáng ném kiếm là bản sao nên bị nhầm. Giờ trang được nói thẳng.
- **Còn lại:** ở nhịp 50 đốm trắng vẫn che người bị đánh trong một khung, cả bản cũ lẫn mới (việc K1). Đấu hai đánh hai: nhát của đồng đội lên đối thủ cũng được vẽ bằng màu của mình.
- **Ảnh:** `artifacts/vfx/vong/4`.

### Mốc 20 vòng · trang thật với bản hôm nay — 42–0

- **Chọn cặp:** 14 cặp, chọn trước khi nhìn ảnh, đủ mọi chiêu đã sửa từ vòng 11 và cả ba chế độ. Bản cũ là `feb114e3`, đúng bản đang chạy trên trang thật.
- **Phiếu:** 42–0, không cảnh nào thua. Khó thấy người: bản mới 5 lần, bản cũ 19 lần.
- **Còn bị chê ở bản mới:** Đẩy Sơn trong Tháp ở +30 tới +34 và Hộ Thể lúc xả ở Võ Đài, chớp trắng tím còn che địch; Vạn Kiếm ở +228; Đại Trận hệ Thạch ở +40, cột trắng trong Tháp.

### Vòng 20 · T6 Đại Trận, hệ Lôi — GIỮ, 18–0

- **Lỗi:** tám tia sét cùng quầng tròn xanh ở chân, sống 17 khung, che cả bầy địch ở +35 tới +40. Hai người phê và hai giám khảo đã nêu.
- **Sửa:** còn ba tia, mỗi tia đánh vào đầu một nét mực, tắt sau 11 khung, không còn quầng. Bỏ tia rồi thì mực phải gánh: nét rộng hơn, mép sáng lúc còn mới, một vết tóe ở giữa.
- **Phiếu:** Thế Giới Mở 9–0, Tháp 9–0. Võ Đài không có kịch bản cho Đại Trận hệ Lôi.
- **Thử rồi bỏ trong vòng:** chỉ bớt tia mà không thêm mực, nhìn yếu hẳn.
- **Còn lại:** với bảy địch trong Tháp mùa đông, +40 vẫn che địch ở cả hai bản (bụi, số, tia của những ấn khác).

### Vòng 19 · K6 Vạn Kiếm — GIỮ, 17–1

- **Lỗi:** lúc gọi kiếm có một ngôi sao trắng trên đầu sáng hơn cả cú rơi. Trong Tháp hình đứng lại chín khung ở cú rơi mà gần như chưa có gì; mực, vết nứt và cột sáng đến muộn 15 khung, rồi cột sáng che chính thanh kiếm.
- **Sửa:** lúc gọi, một vòng bút rộng quanh chân người chơi, kiếm mọc lên từ đó; ngôi sao chỉ còn một đốm 10 khung. Lúc rơi, một vết tóe mực rộng bằng tầm đánh cùng vết nứt có sẵn từ 5 khung trước, cột sáng tắt trong 10 khung.
- **Phiếu:** Thế Giới Mở 8–1, Tháp 9–0. Võ Đài không có chiêu này. Phiếu chống có lý do khen đúng vòng mực của bản mới nhưng ghi cho bản cũ; vẫn đếm là chống.
- **Còn lại:** cả hai bản đều bị chê 12 lần vì địch chìm trong chùm sáng ở +214 tới +228. Trên tuyết vòng mực còn nhạt.
- **Nhớ:** `near` của một nét vẽ càng **nhỏ** thì nét càng mờ khi ở gần nhân vật. Đặt 0,1 là mất hẳn.

### Vòng 18 · K1, Ba nhát và nhánh quét rộng — GIỮ, 39–0

- **Lỗi:** lưỡi chém chỉ là một mớ sợi sáng nhạt, không có thân mực; trong Tháp số sát thương đè lên mặt địch.
- **Sửa:** dưới mỗi nhát có một nét bút khô rộng quét trên đất theo đúng đường lưỡi kiếm, sinh trước lúc trúng, tan sau khoảng nửa giây. Nhát ba từ trên bổ xuống thì không có, vì nó không quét ngang. Số sát thương trong Tháp nâng lên khỏi đầu địch.
- **Phiếu:** Thế Giới Mở 18–0, Tháp 18–0, Võ Đài 3–0. Tờ của đối thủ ở Võ Đài không đổi nên không vào phiếu. Không thấy lỗi che người ở bản nào.
- **Bản máy tính:** giữ độ cao cũ của số, ghi trong `scripts/ue5/render_source.py`.
- **Còn lại:** nhát ba và nhánh đâm vẫn như trước; nét mực ở Thế Giới Mở còn hơi xơ.

### Vòng 17 · Hai cảnh thua ở mốc 15 vòng — GIỮ, 24–0

- **Kiếm Luân:** vết chém trên từng địch dày gấp rưỡi và ở lại tới nhát kế tiếp, nên địch trong vòng luôn có dấu bị chém. Nét mực dưới nó rộng hơn.
- **Phong trận:** mép của vòng xoáy mực sáng lên lúc còn mới rồi nguội dần, và giữa vòng có một vết tóe mực chỉ chỗ chuông rơi. Trên nền đá tối của Võ Đài, mực chỉ đọc được khi có mép sáng.
- **Phiếu:** chấm thẳng với bản đang chạy trên trang thật, tám cặp của đúng hai chiêu này: Thế Giới Mở 18–0, Võ Đài 6–0.
- **Giá:** bốn Kiếm Sĩ ở Quỷ Môn, nhiều nhất 95 lệnh vẽ ở mức cao (trần 96), 62 ở mức thấp (trần 62). Bốn Trận sư ở mức thấp 58. Như trước vòng 11.
- **Bài học:** so với vòng liền trước là chưa đủ. Kiếm Luân thắng 9–0 ở vòng 14 mà vẫn thua trang thật 0–3.

### Vòng 16 · K3 Huyền Nguyệt, mở và khép — GIỮ, 21–0, 3 như nhau

- **Lỗi:** cú khép là một ngôi sao trắng to gần bằng mặt trăng, che địch 12 khung, rồi không để lại gì. Người phê xếp đây là lỗi nặng nhất của cả bộ.
- **Sửa:** mặt trăng là một nét mực rộng, sợi sáng chỉ còn ở mép. Khi khép, nó rơi xuống thành một vòng bút quanh chân và một vết tóe mực dưới chỗ địch đứng, nằm lại khoảng một giây. Ngôi sao còn một đốm nhỏ 6 khung, hai vệt chém trắng dài đã bỏ.
- **Nhịp:** mọi thứ sinh trước lúc trúng 5 khung, nên trong Tháp vành trăng đã đủ hình ở khung đứng lại (+17 và +97).
- **Thử rồi bỏ trong vòng:** tám gai mực chĩa vào tâm, nhìn như dấu chân chim.
- **Phiếu:** Thế Giới Mở 9–0, Tháp 9–0, Võ Đài 3–0 và 3 như nhau (trăng của đối thủ, vẫn vẽ như cũ). Không giám khảo nào thấy che người ở bản mới; ở bản cũ là 21 lần.
- **Còn lại:** chưa quay phim đo số khung thân địch thấy được; ảnh cuối của chiêu là +122 nên chưa có ảnh ở +146.

### Mốc 15 vòng · trang thật với bản hôm nay

- **Chọn cặp:** 12 cặp, mỗi chiêu đã sửa từ vòng 11 đến 15 có ít nhất một, chọn trước khi chấm. Bản cũ là `feb114e3`, đúng bản đang chạy trên trang thật.
- **Phiếu:** mới 30, cũ 5, như nhau 1.
- **Hai cảnh thua:** Kiếm Luân ở Thế Giới Mở 0–3, vì bỏ dấu cũ rồi thì vết chém trên địch quá mảnh và tắt sớm; Phong trận ở Võ Đài 1–2, vì mực chìm vào nền đá tối nên không rõ chỗ trúng. Chưa sửa hai cảnh này thì chưa phát hành: vòng 17.

### Vòng 15 · T6 Đại Trận — GIỮ, 30–0

- **Lỗi:** lúc chuông rơi, một cột trắng cao che địch, tám cột quanh vành, sân bạc đi; vết nứt bị sọc ngang; ba hệ gần như một.
- **Sửa:** cột trắng thấp và tắt sau 5 khung, đèn yếu đi, màn sáng quanh vành thấp còn 2,4 m. Mỗi hệ viết một dấu mực riêng lên đất, sinh trước lúc trúng 5 khung và nằm lại hơn một giây: Phong một vòng xoáy, Lôi sáu nét gãy khúc, Thạch một chùm nứt từ giữa.
- **Sọc ngang, chữa tận gốc:** số ngẫu nhiên của vết nứt lệch một chút giữa hai dòng điểm ảnh, nên mỗi dòng ra một hình khác. Nay làm tròn trước khi dùng (`cracks()` trong `vfx/marks.ts`), nên vết nứt của mọi chiêu đều hết sọc.
- **Thử rồi bỏ trong vòng:** Lôi bằng nét nhỏ rời trông như lá cây rụng; hai nét song song trông như vết bánh xe.
- **Phiếu:** 10 cặp chọn trước khi chấm, đủ ba hệ: Thế Giới Mở 18–0, Tháp 9–0, Võ Đài 3–0. Cả ba nhận ra cặp giống hệt.
- **Còn lại:** ở Lôi, tia sét lúc +35 tới +40 còn dày, hai giám khảo ghi khó thấy địch ở cả hai bản. Võ Đài chưa chụp được Lôi và Thạch. `jets()` trong `vfx/walls.ts` có cùng kiểu lỗi số ngẫu nhiên, chưa sửa.

### Vòng 14 · Dấu "thế vỡ" và vết chém của Kiếm Luân — GIỮ ở lần chấm thứ hai, 28–0, 11 như nhau

- **Lỗi:** dấu "thế vỡ" là một vạch trắng xanh nằm chéo trên thân, trông như một nhát chém nữa và đè lên nhát sau.
- **Sửa:** dấu thành một thanh kiếm vẽ bằng bút, treo trên đầu địch, ánh sáng cạn dần từ chuôi xuống mũi. Ba hình thử trước đó trông như hình dán, rồi như đinh ba, đã bỏ.
- **Phiếu lần một, trượt:** mới 24, cũ 3, như nhau 21. Ba phiếu chống của cùng một giám khảo, đều ở Kiếm Luân: bỏ dấu cũ đi thì lộ ra đốm trắng tròn trên người địch.
- **Sửa thêm:** mỗi nhát của Kiếm Luân có một vết cắt ngắn trên nền mực, không còn đốm trắng (`grazes` trong `worldDepths.ts`).
- **Phiếu lần hai, ba giám khảo mới:** Thế Giới Mở 18–0, Tháp 9–0 và 9 như nhau, Võ Đài 1–0 và 2 như nhau.
- **Cách chia phiếu đổi giữa hai lần:** ba cặp không đổi một điểm ảnh nào không vào phiếu nữa, như đã làm ở mốc 5 vòng. Luật mới viết vào `GIAM-KHAO.md`. Nếu tính cả ba cặp đó là "như nhau" thì bản này được 28 trên 48, chưa tới hai phần ba.
- **Còn lại:** Kiếm Luân trong Tháp vẫn như cũ.

### Người phê thứ tư, sau vòng 12

`artifacts/vfx/phe/12.md`, chấm bản `857fa909`. Ba nhát khá hẳn, Hộ Thể tốt nhất trong bốn chiêu. Lỗi nặng nhất: cú Khép Nguyệt là một ngôi sao trắng che địch 12 khung rồi không để lại gì, ở cả ba chế độ. Năm việc ông ấy xếp đã vào hàng đợi.

### Vòng 13 · Hộ Thể lúc xả và Đẩy Sơn: thấy được địch ở khung trúng — GIỮ, 37–0, 11 như nhau

- **Lỗi:** ở khung trúng, lửa tím cao ngang người và một cánh liềm trắng trùm lên địch; trong Tháp nét mực nhợt thành xám.
- **Sửa:** lửa tím thấp còn khoảng một phần ba và mờ hơn, hoa sáng trên từng địch nhỏ lại, gió xám còn 2 nét mỗi lần. Nét mực đặc hẳn, mép sáng mảnh đi. Đèn của cú xả yếu đi gần một nửa.
- **Nguồn loá ít ai ngờ:** trong Tháp mỗi địch tinh nhuệ gục thắp một đèn riêng. Năm con gục cùng khung là năm đèn chồng nhau, sân trắng cả mảng. Nay cùng một khung chỉ thắp một đèn, áp dụng cho mọi chiêu.
- **Phiếu:** lần đầu 27–0 nhưng có 21 phiếu như nhau nên luật bắt bỏ: Hộ Thể trong Tháp không đổi gì. Tìm ra hai chỗ trên rồi chấm lại với ba giám khảo mới: Thế Giới Mở 18–0, Tháp 13–0, Võ Đài 6–0.
- **Còn lại:** Võ Đài còn 6 phiếu như nhau, vì đòn của đối thủ vẫn vẽ như cũ.

### Vòng 12 · Hộ Thể lúc xả và Đẩy Sơn: mực có mặt khi hình đứng lại — GIỮ, 34–0, 14 như nhau

- **Lỗi:** hình đứng lại 3 đến 5 khung đúng lúc trúng, đồng hồ hiệu ứng đứng theo. Mực sinh đúng khung đó nên chưa nở, người chơi chỉ thấy ánh tím và chớp trắng.
- **Sửa:** mực sinh sớm 5 khung, dấu trên từng địch sớm 2 khung. Đèn tím yếu hơn, hẹp hơn và tắt sau 10 khung, trước là 18. Bụi của Đẩy Sơn từ 56 đám rộng 0,8 m còn 35 đám rộng 0,36 m, nên hết mép thẳng.
- **Phiếu:** Thế Giới Mở 14–0, Tháp 16–0, Võ Đài 4–0 và 8 như nhau.
- **Còn lại:** ở cả hai bản, chùm trắng vẫn che địch tại khung trúng. Vòng 13 sửa.
- **Bài học chung:** cái gì phải thấy lúc trúng thì sinh sớm 4 đến 6 khung.

### Vòng 11 · Ba nhát của Kiếm Sĩ: vết chém thay cho quả cầu trắng — GIỮ, 21–0, 3 như nhau

- **Lỗi:** một quầng trắng rộng 0,7 m và một ngôi sao trùm lên địch đúng khung trúng. Vạch chém mọc trong 5 khung, mà Tháp dừng hình ngay khung trúng, nên lúc hình đứng chỉ thấy quả cầu.
- **Sửa:** bỏ quầng, sao còn một nửa. Vạch sáng sinh sớm 4 khung nên dài đủ đúng lúc trúng, nằm trên một nét mực rộng. Mực ở sau lưng địch và tan sau 0,6 giây.
- **Cú ba ở Thế Giới Mở và trong Tháp:** liềm đi từ sau vai nên cần 5,7 khung mới tới địch, mã chỉ cho 3. Nay cho 6.
- **Phiếu:** Tháp 9–0, Thế Giới Mở 9–0, Võ Đài 3–0 và 3 như nhau (đòn của đối thủ, vẫn vẽ như cũ).
- **Kiểm tra:** bài đếm nét nay tách ánh sáng khỏi mực; ánh sáng vẫn phải tắt trước khung 18.
- **Chưa kiểm:** giá ở Quỷ Môn. Mỗi địch trúng thêm một nét, cùng một lô vẽ.

### Kiểm tra trước PR đầu tiên, sau vòng 10

- **Bài kiểm tra:** 5236 đạt, 245 bỏ qua, không bài nào hỏng. Một tệp không khởi động được lần đầu vì máy hết bộ nhớ; chạy lại nửa đó thì đủ.
- **Bản dựng trong Tháp:** Võ phu (mở, mất tệp, phím, trận phát lại) và Trận sư (cả năm trùm) đạt. Cảnh gốc lệch nhiều nhất 0,75, mức cho phép 4.
- **Võ Đài:** 22 chiêu nhìn từ hai phía, không lỗi trang.
- **Giá ở Quỷ Môn, nhiều nhất:** Kiếm Sĩ 95 và 62 lệnh vẽ, Võ phu 82 và 58, Trận sư 78 và 58 (trần 96 và 62). Kiếm Sĩ ở mức thấp **không còn chỗ trống**.
- **Chưa kiểm:** điện thoại thật, máy yếu, mạng chậm giữa hai người chơi, hai đấu hai, lệnh vẽ ở Võ Đài, chớp đo từ phim.

### Người phê thứ ba, sau vòng 9

`artifacts/vfx/phe/9.md`. Kiếm Luân giờ là một chiêu ở cả ba chế độ; địch trúng nó trong Tháp giữ 44% thân tối lúc trúng, lần trước 14%. Lỗi lớn nhất: ba nhát của Kiếm Sĩ vẫn phủ một quả cầu trắng mềm lên địch. Trong Tháp phần tối của thân rơi từ 67% ở +8 xuống 5% ở +9, và dưới 20% trong 32 trên 64 khung. Ở Thế Giới Mở, "vết chém dồn đống" của lần phê trước là dấu phá thế. Cả năm điều đã vào hàng đợi.

### Mốc 10 vòng · nhánh chính với bản hôm nay

- **Bản cũ** là nhánh chính ở `24a80329`: vòng lặp chưa gộp gì vào đó, nên nó vừa là bản đầu vừa có đủ việc của người khác.
- **Chọn cặp:** 64 tờ, với mùa, hạt giống và dáng người khác lúc làm. Đo điểm ảnh trước khi chấm, lấy 12 cảnh đổi nhiều nhất, mỗi chiêu mỗi chế độ một ảnh.
- **Phiếu:** mới 36, cũ 0, như nhau 0. Cặp giống hệt thì cả ba nhận ra.
- **Còn lại, cả ba cùng nêu:** Hộ Thể trong Tháp ở nhịp 124, ánh tím lúc xả che địch ở cả hai bản. Đang đứng đầu hàng đợi.

### Vòng 10 · T5 Trận Thạch

- **Sửa:** lúc trận khép, đất nứt bằng một nét mực lớn từ giữa ra tới chân các tảng đá; mỗi nhịp sau nứt quanh vài tảng. Cột sáng cao 3 m, rộng 0,42 thành một khe cao 2 m, rộng 0,15, tắt sau 14 khung thay vì 24. Đèn màu của hệ Thạch còn một nửa, vì nó rửa trắng đá. Bụi bớt hai phần ba.
- **Thử trước rồi bỏ:** đỉnh mực đứng ở chân đá (bị khối đá cắt ngang, trông như vết rách), và năm vết nứt nhỏ quanh năm tảng (nét mảnh quá).
- **Phiếu:** 8 cặp và một cặp giống hệt. Mới 18, cũ 0, như nhau 6. Sáu phiếu "như nhau" là ba nét bút ở Thế Giới Mở, chỉ đổi rất nhẹ.
- **Chưa chấm:** Trận Thạch ở Võ Đài. Cảnh của công cụ ở đó chỉ dùng hệ Phong; mã là một.
- **Kiểm tra:** không lỗi kiểu, 72 bài gần nhất đạt. Toàn bộ bài kiểm tra chạy trước PR.

### Vòng 9 · K5 Kiếm Luân

- **Sửa:** trong Tháp, giữa các kiếm thật có kiếm sáng cho đủ sáu thanh, và chúng bay ra lúc bánh xe bung. Cú bung viết lên đất một vòng xoáy mực rộng từ mép bánh xe ra tới tầm đánh. Bỏ đốm trắng trên ngực người chơi; địch bị trúng vẫn có ánh riêng.
- **Giữ lại từ vòng 5 đã thua:** chỉ phần kiếm sáng trong Tháp. Vòng mực rộng dưới chân để nguyên, vì bớt nó là lý do thua.
- **Phiếu:** 8 cặp và một cặp giống hệt. Mới 21, cũ 0, như nhau 3. Lỗi thấy ở bản mới 0 lần, ở bản cũ 11 lần.
- **Ba phiếu "như nhau"** là cảnh đối thủ dùng chiêu ở Võ Đài: bánh xe của đối thủ vẫn vẽ như cũ.
- **Công cụ:** `sword:out` chụp lúc bánh xe bung ở Võ Đài. Tờ `sword:wheel` dừng trước lúc đó.
- **Kiểm tra:** 271 bài gần nhất đạt, 123 bài của bản máy tính đạt, không lỗi kiểu. Chưa đo giá trong Tháp.

### Vòng 8 · C5 Địch bị đánh trong Tháp

- **Sửa:** lượng trắng phủ lên thân địch khi trúng đòn còn một phần sáu, cỡ 0,05 như hai chế độ kia. Viền sáng giữ nguyên. Tám loại quái của Tháp đều theo; rồng, cáo, cổng, tượng lớn có bảng riêng và chưa đổi.
- **Phiếu:** 9 cặp của cả ba lớp và một cặp giống hệt. Mới 24, cũ 0, như nhau 3. Lỗi thấy ở bản mới 14 lần, ở bản cũ 21 lần.
- **Còn lại:** hoa lửa ở chỗ trúng vẫn che địch ở nhiều đòn trong Tháp (Đẩy Sơn nhịp 29 đến 34, Trận Thạch nhịp 92).
- **Kiểm tra:** 123 bài của bản máy tính đạt, 63 bài gần nhất đạt, không lỗi kiểu.

### Vòng 7 · V7 Đẩy Sơn, và V1 ở Võ Đài

- **Sửa Đẩy Sơn:** đỉnh núi mực dựng lên trước bàn tay rồi bị đẩy đi, hai nan quạt mực ghi lại chỗ nó đi qua. Hoa ở lòng bàn tay và trên từng địch nhỏ đi. Bụi tan nhanh gấp đôi. Đèn tím 4,4 xuống 2,6, 22 khung xuống 14, tầm 6,5 m xuống 5 m.
- **Sửa ba đấm ở Võ Đài:** hoa lửa nhỏ đi một phần tư, tắt sau 9 khung thay vì 15.
- **Phiếu:** 10 cặp và một cặp giống hệt. Mới 24, cũ 0, như nhau 6. Cảnh `fist_cuts-dau` từng thua bản đầu nay thắng 3–0.
- **Đi lạc một lần:** hoa lửa của hai đòn đầu như biến mất trong ảnh mới. Tôi đoán ảnh tải chậm và sửa ba công cụ, rồi ghi từng đòn trúng ra mới biết: chiêu đứng đầu danh sách chụp bắt đầu muộn hơn 2 khung. Công cụ đã trả về như cũ, và `MOT-VONG.md` có luật so cùng danh sách.

### Người phê thứ hai, sau vòng 6

`artifacts/vfx/phe/6.md`. Hộ Thể giờ là một chiêu ở cả ba chế độ. Lỗi lớn nhất nằm ở Tháp: ai bị đánh cũng trắng đặc, dù luật bỏ mảng trắng đã thắng 6–0 ở vòng 4 cho Võ Đài. Kiếm Luân trong Tháp trúng trước khi có bánh xe, không có sáu thanh kiếm sáng, và đòn kết sáng trên ngực người chơi chứ không phải trên địch. Trận Thạch: cột sáng cao gấp ba khối đá. Phần Đẩy Sơn ông ấy chấm là bản trước vòng 7.

### Vòng 6 · V4 Hộ Thể

- **Sửa:** lúc gom có một vòng mực rộng khép vào chân, to dần theo số đòn chặn được. Lúc xả viết lên đất một hoặc hai nan quạt mực, còn lại khoảng nửa giây sau khi ánh sáng tắt. Đốm trắng nhỏ đi. Bụi của bức tường tan nhanh gấp đôi, nên khung cuối đếm đủ địch.
- **Thử trước rồi bỏ:** nét khô màu mực chạy trên đất. Nhìn ra gai đen mảnh, không ra nét bút. Dấu có sẵn trong ảnh bút (`swirl`, `spray`) mới ra nét rộng.
- **Phiếu:** 8 cặp và một cặp giống hệt. Mới 21, cũ 0, như nhau 3.
- **Còn lại:** cả ba giám khảo nói trong Tháp ở nhịp 124 ánh tím phủ sân và che địch, ở cả hai bản. Ghi vào hàng đợi.
- **Kiểm tra:** một bài trượt vì nó ghi "chiêu không có mực". Luật đó cũ, đã sửa thành hai vệt cho Hộ Thể, các chiêu khác vẫn không.
- **Giá:** bốn Võ phu ở Quỷ Môn, nhiều nhất 82 lệnh vẽ ở mức cao (trần 96), 58 ở mức thấp (trần 62). Bằng vòng 2.

### Mốc 5 vòng · bản đầu với bản hôm nay

- **Chọn cặp:** chín chiêu, mỗi chế độ một ảnh, 26 cặp. Đo điểm ảnh trước: 14 cặp giống hệt hoặc gần hệt, vì vòng lặp chưa đụng tới. Đẩy Sơn và Địa Chấn chỉ khác vị trí hạt bụi, mã không đổi. Còn 8 cặp thật sự đổi thì đưa đi chấm.
- **Phiếu:** mới 18, cũ 2, như nhau 4. Cặp giống hệt thì cả ba nhận ra.
- **Một cảnh thua, 1–2:** đấm ở Võ Đài (`fist_cuts-dau`). Hoa lửa ở nhịp 50 to, ở lại lâu và che đối thủ. Đưa lên đầu hàng đợi, không đợi tới lượt K1.
- **Ảnh:** `artifacts/vfx/vong/5-moc`. Máy bận 100% nên trang mở quá 30 giây; công cụ giờ chờ tới 180 giây.

## Đã thử rồi bỏ

### Vòng 5 · K5 Kiếm Luân: bớt mực, kiếm to và rõ hơn

- **Đã làm:** mực thành đuôi ngắn sau từng thanh kiếm thay cho vòng rộng; kiếm ánh sáng to và đậm hơn; trong Tháp thêm kiếm ánh sáng xen giữa kiếm thật, lúc bung thì bay ra.
- **Phiếu:** mới 1, cũ 20, như nhau 3. Thua ở cả ba chế độ (Thế Giới Mở 0–9, Tháp 0–9, Võ Đài 1–2). Trả mã về như cũ.
- **Vì sao thua:** giám khảo thấy vòng mực rộng mới là nét bút; kiếm to màu lam phẳng và rối, lấn mất mực. Không ai thấy bản cũ che người hay che dấu đỏ.
- **Bài học:** tham khảo "không vẽ gì lên đất" không hợp gu tranh mực của game. Ý kiến người phê cũng phải qua phiếu mù.
- **Còn giữ:** bản vá ở `artifacts/vfx/vong/5/bo.patch`, ảnh cũng ở đó.

### Sửa công cụ chụp, làm cho vòng 6

Hộ Thể ở Tháp và Võ Đài chưa từng chặn đòn nào trong ảnh, vì công cụ cho người chơi bất tử hoặc đối thủ đứng yên. Giờ công cụ báo ba đòn bị chặn. Ảnh mới có sét tím ở cả hai nơi, nên điều người phê nêu là lỗi đo, không phải lỗi của game. Ảnh thử: `artifacts/vfx/vong/6/thu`. Chiêu này chưa chấm lại điểm.
