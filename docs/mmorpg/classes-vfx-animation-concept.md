# Concept hiệu ứng và động tác: Kiếm Sĩ, Võ phu, Trận sư

Ngày 31/12/2026, trên `31a02f5b`. Đây là bản thiết kế, chưa có dòng mã game nào đổi. Kế hoạch làm: [classes-upgrade-plan.md](classes-upgrade-plan.md). Prompt triển khai: [classes-upgrade-master-prompt.md](classes-upgrade-master-prompt.md).

Mọi khung hình tính ở 60 khung/giây. "Khung 0" là lúc bấm, "+4" là 4 khung sau khi chạm.

## Đọc nhanh

- **Mục tiêu:** đòn đánh thường của cả ba nhân vật phải có chiều sâu như video tham chiếu. Kiếm Sĩ cũng được nâng, không đứng ngoài nữa.
- **Thứ tự làm:** hiệu ứng trước, động tác sau. Hiệu ứng khớp với khung chạm có sẵn nên không phải chờ clip mới.
- **Phát hiện chính:** video hay không phải vì nhiều hạt, mà vì *nhịp sáng* và *thứ tự lớp*. Tối vài khung, sáng bùng trong 1–2 khung, giữ thêm vài khung, rồi tắt và để lại dấu vết.
- **Mỗi đòn có tám lớp** theo thứ tự cố định. Hiện cả ba nhân vật mới có nét chính, một quầng nhỏ và vài tia. Ở Võ phu và Trận sư, ngay nét chính cũng mảnh đến mức khó thấy.
- **Mỗi nhân vật kể một câu chuyện qua ba nhát:** Kiếm Sĩ chồng vết cắt, Võ phu dồn áp lực, Trận sư vẽ dần một mặt trống đồng.
- **Đã thử thật trong game** bằng bản nháp đòn thường. Ảnh dưới đây chụp từ engine, không phải tranh vẽ.

![Kiếm Sĩ](../concepts/skills/don-thuong-kiem-si.jpg)
![Võ phu](../concepts/skills/don-thuong-vo-phu.jpg)
![Trận sư](../concepts/skills/don-thuong-tran-su.jpg)

---

## 1. Video tham chiếu dạy điều gì

Video quay chuỗi đòn thường của một nhân vật trong Lost Ark. Tôi tách từng khung và đếm phần hình gần trắng (điểm ảnh sáng hơn 205/255) trong vùng đánh nhau.

| Đòn trong video | Trước đòn | Đỉnh | Lên đỉnh trong | Tắt còn một nửa sau |
|---|---|---|---|---|
| Chém 1 (giây 1,9) | 2% | 11% | 2 khung | 14 khung |
| Chém 2 (giây 2,6) | 1–4% | 14% | 1 khung | 8 khung |
| Đâm 3 (giây 3,3) | 2–4% | 13% | 1 khung | 3 khung |
| Xoay (giây 5,5) | 1% | 25% | 1 khung | 7 khung |
| Kết (giây 6,1–6,7) | 15% | 86% | dồn bốn bước | về 3% sau khoảng 30 khung |

**Sáu bài học lấy về**

1. **Tối trước, sáng sau.** Ít nhất 6 khung trước mỗi đòn gần như không có ánh sáng.
2. **Bùng trong 1–2 khung, không lên dần.** Lên dần làm đòn mềm.
3. **Trắng ở giữa, màu chỉ ở mép.** Hiện hiệu ứng của ta tô màu đều nên trông phẳng.
4. **Có hướng.** Một đường cắt dài xuyên qua người trúng cho biết đòn đi về đâu.
5. **Người trúng được viền sáng**, không bị tô trắng cả người.
6. **Ánh sáng tắt thì vật chất còn lại:** mảnh vụn, vết sẫm, vết nứt.

**Bốn điều không lấy**

- Màu cam và đỏ. Trong game này đó là màu báo nguy hiểm của địch.
- Trắng cả màn hình. Nó che cảnh báo của trùm và của người chơi khác.
- Chớp liên tục 10–12 lần mỗi giây, vì hại mắt và có thể gây co giật.
- Hình dáng, tên, hoa văn của trò đó. Ta chỉ lấy nguyên lý, hình thì là trống đồng, mực và ánh hồn.

## 2. Vì sao đòn của ta còn nông

Cùng phép đếm đó trên game của ta, ô cắt quanh nhân vật, khi bật cờ `feel`:

| Phần hình gần trắng ở đỉnh | Đòn 1 | Đòn 2 | Đòn 3 |
|---|---|---|---|
| Kiếm Sĩ hiện nay | 0,5% | 0,6% | 1,2% |
| Võ phu hiện nay | 0,2% | 0,2% | 0,3% |
| Trận sư hiện nay | 0,1% | 0,2% | 0,1% |
| **Bản nháp:** Kiếm Sĩ / Võ phu / Trận sư | 2,9 / 3,6 / 1,0% | 3,0 / 3,6 / 1,1% | 4,4 / 5,0 / 2,4% |

*Khung cắt của video và của ta khác nhau (video đặt máy gần hơn), nên so hình dạng nhịp sáng, đừng so con số tuyệt đối.*

Động tác cũng được đo từng khung, tính theo cm so với chỗ đứng:

| | Kiếm Sĩ (đòn 1 / 2 / 3) | Võ phu | Trận sư |
|---|---|---|---|
| Hông đi xa nhất | 17 / 18 / 32 | 12 / 15 / 24 | 10 / 12 / 19 |
| Hông hạ thấp | 8 / 6 / 23 | 4 / 4 / 7 | 3 / 5 / 3 |
| Ngực đi xa nhất | 29 / 25 / 47 | 13 / 23 / 27 | 12 / 23 / 24 |
| Tốc độ bàn tay ra đòn, cm mỗi khung | 58 / 35 / 25 | 27 / 44 / 27 | 18 / 18 / 25 |

Ba điều rút ra:

- **Võ phu cử động ít hơn Kiếm Sĩ**, trong khi anh là người đánh nặng nhất. Hông hạ có 4 cm thì mắt không thấy lực từ đất lên.
- **Đòn kết không mạnh hơn đòn mở ở bàn tay.** Tay Kiếm Sĩ ở nhát ba chưa nhanh bằng nửa nhát đầu.
- **Trận sư chỉ viết bằng cổ tay**, thân gần như đứng yên.

---

## 3. Ngữ pháp chung cho mọi đòn

### 3.1 Tám lớp của một đòn

| # | Lớp | Khung | Là gì | Dụng cụ sẵn có |
|---|---|---|---|---|
| 1 | **Điềm** | −6 đến −2 | Một đốm sáng nhỏ chạy trên vũ khí, hoặc bụi bị hút vào. Báo "sắp tới". Chiếm dưới 0,5% hình | `lights`, `sparks` |
| 2 | **Nét chính** | −2 đến +8 | Hình lớn mang chất liệu của lớp nhân vật | `arcs`, `walls`, `strokes` |
| 3 | **Nét tơ** | lệch 1–3 khung | Hai đến ba sợi mảnh chạy lệch nét chính, tạo cảm giác tốc độ | `arcs` mảnh |
| 4 | **Lõi** | 0 đến +6 | Gần trắng, nhỏ, đặt trên người trúng | `lights` kiểu `halo`, `star` |
| 5 | **Quầng** | 0 đến +8 | Màu của lớp, chỉ ở mép lõi, rộng gấp đôi lõi | `lights` kiểu `halo` |
| 6 | **Đường xuyên** | 0 đến +12 | Một hoặc hai đường thẳng dài hơn lõi, đi đúng hướng đòn. Mỏng dần từ +6 | `lights` kiểu `cut`, `brushed` |
| 7 | **Mảnh** | 0 đến +30 | Tia, bụi, đá, giọt mực bay theo hướng đòn, không bay đều ra mọi phía | `sparks`, `splinters` |
| 8 | **Dấu đất** | +2 đến +60 | Rạch, nứt, vũng. Sẫm, không phát sáng | `marks`, `stamps` |

Người trúng có lớp riêng: **viền sáng theo màu lớp** trong 8–12 khung, thay cho kiểu tô trắng cả người hiện nay.

**Luật ghép**
- Lõi, quầng và đường xuyên chỉ cùng sáng trong 8 khung đầu.
- Từ +9 chỉ còn đường xuyên đang mỏng đi. Từ +13 hết ánh sáng, chỉ còn mảnh và dấu.
- Trận sư lệch nhịp 2 khung: mực ở khung 0, ánh sáng bắt đầu từ +2.

### 3.2 Nhịp sáng theo cỡ đòn

| Cỡ | Đòn nào | Tối trước | Lên đỉnh | Giữ trên nửa đỉnh | Dưới 1% trước | Đỉnh trong ô cắt |
|---|---|---|---|---|---|---|
| Nhẹ | Đánh 1, 2 | 4 khung, chỉ có điềm | 1–2 | 5–7 | +12 | 3–4% |
| Vừa | Đánh 3, Q, E | 6 khung, chỉ có điềm | 1–2 | 6–8 | +14 | 4–6% |
| Nặng | F, R | 4–8 khung tối hẳn | 1 | 8–10 | +24 | 8–12% |
| Lớn nhất | Nhát giáng của Vạn Kiếm | 7 khung tối hẳn | 1 | 10 | +30 | 15–20% |

*"Ô cắt" là vùng 520 × 440 điểm quanh nhân vật trên màn 1280 × 720.*


- **Trận sư sáng bằng một nửa** các số trên. Phần còn lại đo bằng *diện tích mực*, vì chất liệu của cô là tối chứ không phải sáng.
- **Tối đa ba lần lóe lớn mỗi giây.** Hai lõi lớn cách nhau ít nhất 20 khung. Chiêu nhiều nhịp như Song Kình, Liên Hoàn thì các nhịp đầu dùng lõi nhỏ, chỉ nhịp cuối dùng lõi lớn.
- **Đánh trúng nhiều người:** lõi đủ cỡ cho ba người gần nhất, những người sau chỉ có viền và đường xuyên.

### 3.3 Sáu bước của thân người

Tổng số khung và khung chạm **giữ nguyên**. Chỉ đổi dáng và cách phân bổ bên trong.

| Bước | Tỉ lệ trước khung chạm | Yêu cầu |
|---|---|---|
| 1. Gom | 0–45% | Hông xoay ngược hướng đòn, trọng tâm dồn chân sau. Bóng người phải khác hẳn dáng đứng |
| 2. Nén | 45–75% | Gần như đứng im 2–3 khung. Đây là lúc "điềm" lóe |
| 3. Bung | 75–100% | Hông đi trước, ngực sau 1 khung, tay sau 2 khung, vũ khí cuối cùng. Quãng tay dài nhất nằm ở 2 khung cuối |
| 4. Khựng | 2–6 khung sau chạm | Cả hai người giữ dáng, đã có trong `feel.holds` |
| 5. Vượt đà | 4–6 khung | Tay và vũ khí đi quá điểm chạm 10–15%, rồi mới dừng. Vải, tóc, khăn quất theo sau 2–4 khung |
| 6. Giữ và về | phần còn lại | Giữ dáng cuối ít nhất 6 khung, rồi về thế. Bấm tiếp thì cắt được như hiện nay |

**Biên độ đích** (cm):

| | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|
| Hông đi, đòn 1–2 | 22–26 | **26–32** | 16–20 |
| Hông hạ, đòn 1–2 / đòn 3 | 10 / 24 | **14 / 28** | 7 / 12 |
| Ngực đi, đòn 1–2 | 32–36 | 34–40 | 26–30 |
| Tốc độ tay ở đòn 3 | ≥ 55 | ≥ 50 | ≥ 35 |

**Nguồn động tác.** Bộ [81 prompt Niji Animate](../concepts/prompts/niji-animate.md) cho video tham chiếu, do diễn viên thay thế mặc đồ gọn diễn từng động tác. Dùng video để xem hông và vai chuyển thế nào, rồi nén về đúng ba mốc: bắt đầu, chạm, kết thúc. Bảng biên độ ở trên áp dụng cho cả hai cách làm, dựng bằng `clips.mjs` hay nhập từ Blender.

### 3.4 Đất, máy quay, tiếng

- **Đất hắt sáng.** Khi lõi bùng, mặt đất dưới chân hai người sáng theo trong 6–8 khung. Chi tiết nhỏ này làm hiệu ứng "nằm trong" cảnh thay vì dán lên trên.
- **Dấu tối ở lại lâu hơn ánh sáng ba đến bốn lần.** Đòn thường 0,6–0,8 giây, chiêu 2–3 giây.
- **Máy quay** đẩy theo hướng đòn 2–4 cm ở đòn thường, 10–20 cm ở chiêu. Không rung vô hướng.
- **Tiếng ba tầng:** gió của vũ khí ở khung −3, tiếng chất liệu ở khung chạm, tiếng vật rơi ở +10.

### 3.5 Giới hạn để vẫn đọc được trận đấu

1. Cảnh báo của địch luôn nằm trên mọi dấu của người chơi. Lõi không che vành cảnh báo quá 4 khung.
2. Người địch phải nhìn xuyên qua được. Lõi che thân họ tối đa 6 khung, hình ở lại lâu hơn thì phải trong.
3. Không đỏ, cam, hổ phách. Vàng `#ffb52e` chỉ ở bậc cuối.
4. Tôn trọng cài đặt *chớp sáng*: mức `soft` thì lõi còn một phần ba, mức `off` thì bỏ lõi và quầng, giữ nét, đường xuyên và dấu.
5. Đòn của người chơi khác: bỏ lõi và nét tơ, giữ nét chính ở mức mờ hiện có.
6. Võ Đài: điềm mới không được che cảnh báo tối thiểu 40 khung.

---

## 4. Kiếm Sĩ: vết chồng vết

> *Thép đi trước. Ánh hồn theo sau. Vết cắt mở ra khi mọi thứ đã yên.*

- **Hình:** lưỡi liềm thon hai đầu, kim, đường thẳng.
- **Màu:** lõi `#f4fbff`, nét `#5ff0ff`, thép `#e8fbff`, quầng là ánh hồn hạ đậm. Bên dưới luôn có mực mỏng.
- **Giữ nguyên bản sắc:** nón, khăn đỏ, hai phi kiếm, cách tắt "mòn từ mép".
- **Thêm:** nét tơ, đường xuyên, dấu rạch, viền người trúng.

### Chuỗi đòn thường (24 / 24 / 31 khung, chạm ở 8 / 8 / 11)

**Ý của chuỗi:** nhát một để lại một vết. Nhát hai đi chéo lại và *làm vết cũ sáng lên*, mờ hơn vết mới. Nhát ba bổ xuống giữa, cả hai vết cùng nứt ra.

| Khung | Đòn 1: thân | Đòn 1: hiệu ứng | Tiếng |
|---|---|---|---|
| 0–4 | Hông xoay ngược, kiếm kéo ra sau sườn, chân sau chịu lực | – | – |
| 4–6 | Nén, mắt nhìn mục tiêu | **Điềm:** đốm sáng chạy từ chuôi ra mũi kiếm | gió kiếm |
| 6–8 | Hông bung trước, kiếm ra cuối | Nét chính mở. Nét tơ ở 1,05 / 0,86 / 0,70 bán kính, lệch 1–3 khung. Mực lót bên dưới | – |
| **8** | Chạm | Lõi bán kính 0,7 m, quầng 1,4 m, sao bốn cánh nhỏ, **đường xuyên 3,4 m** theo hướng chém. Đất hắt sáng | `slash` |
| 8–11 | Khựng 3 khung | Người trúng viền sáng, khựng cùng | – |
| 11–16 | Vượt đà, khăn và vạt áo quất theo | Đường xuyên thứ hai, mảnh, lệch 14°. Tia và giọt mực bay theo hướng chém | – |
| 16–24 | Giữ dáng, về thế | Nét mòn từ mép. **Rạch mực dài khoảng 3 m** trên đất, tan sau 0,8 giây | – |

| Đòn | Khác đòn 1 ở đâu |
|---|---|
| **2, chém ngược** | Hông quất về phía kia. Đường xuyên đi ngược chiều, đường của đòn 1 lóe lại ở 40% sáng |
| **3, chém bổ** | Kiếm giơ quá nón, hông hạ 24 cm, chân trước dậm. Đường xuyên thẳng đứng. Hai đường cũ nứt cùng lúc, bắn gấp đôi mảnh. Vết rạch 3,5 m có viền ánh hồn |
| **3, đâm** (bước tới) | Kim dài, ba vòng khí nhỏ dần, một lỗ sáng sau lưng địch |
| **3, xoay** (lùi) | Hai vòng tơ nghiêng ngược nhau quanh thân, bụi vòng dưới chân |
| **3, hất** (sang ngang) | Nét đi từ đất lên, lá và nước bị cuốn theo, người trúng nhấc gót |

### Chiêu

| Chiêu | Lấy đà | Chạm | Đọng lại | Thân |
|---|---|---|---|---|
| **Q Xuyên Vân** (31, chạm 10–15) | Vòng hồn khép vào sườn 0,55 → 0,12 m, bụi bị kéo theo. Tối từ khung 5 | Khung 8: nón khí xé hai bên. Mỗi người bị xuyên có đường xuyên và viền, **không có sao** | Khung 15: vết cắt mở dọc đường đi. Mực tối 2 khung rồi mới sáng. Rãnh trên đất 1 giây | Kiếm và chân sau thành một đường thẳng, dừng thì miết gót 30 cm |
| **E Phi Kiếm** (18, Tháp 27) | Vòng nén 0,35 m ở đầu ngón tay | Trảm: nét lông rộng, rụng sợi. Xuyên: kim, bậc 3 là rồng mực. Phá: rơi xuống, đất lún | Trảm rạch, Xuyên lỗ, Phá xoáy mực | Tay trái chỉ, vai giật lùi 8 cm, khăn bật ra sau. Thu kiếm thì cổ tay xoay đón |
| **R Kiếm Luân** (giữ 42–420) | Mặt trống mở theo từng vòng nét, gió dâng vạt áo | Mỗi kiếm chém trúng thì lóe đường xuyên nhỏ. Phóng: kiếm khựng 4 khung, ánh sáng hạ, rồi vòng lan 7,35 m | Mặt trống cháy sẫm trên đất 2 giây | Khép ấn trước trán khi mở, đẩy ấn ra trước khi phóng |
| **R Vạn Kiếm** (243, giáng 207) | Khung 200–206: đại kiếm treo, ánh sáng cảnh hạ một nấc | Lõi lớn nhất game, đất nứt theo hoa văn trống, mảnh đá bật cao 2 m | Vũng mực và vết nứt 3 giây | Ngửa nhìn kiếm, tay hạ cùng nhát giáng |
| **F Nhất Thiểm** (31, chạm 22) | Khung 11–21: chỉ một sợi sáng, bóng người sẫm đi | Tra kiếm vào vỏ: đường xuyên 6 m, sao lớn, người trúng lệch dáng hai nửa trong 6 khung | Vết rạch dài nhất, giọt mực rơi chậm | Giữ nguyên, đã đạt. Thêm vạt áo rơi xuống sau cùng |

---

## 5. Võ phu: áp lực dồn

> *Đất cho anh sức. Gió mang nó đi. Đất ghi lại dấu.*

- **Hình:** **vòng gió dựng đứng**, vuông góc với cú đấm, để nắm đấm xuyên qua giữa như xuyên màng trống. Sau đó là khối bụi và vết nứt. **Không có lưỡi liềm nằm ngang**, vì đó là hình của kiếm.
- **Màu:** gió `#cbf8ff`, bụi `#cbb596`, tường xám `#9fa6a6`, đá sẫm. Lõi trắng nhỏ và ngắn hơn Kiếm Sĩ.
- **Bụi được chiếu sáng.** Lõi nằm sau bụi 2 khung, nên bụi hiện thành khối có mép sáng thay vì mảng nâu phẳng.

### Chuỗi đòn thường (22 / 22 / 30 khung, chạm ở 7 / 7 / 10)

**Ý của chuỗi:** đòn một đẩy một vòng gió qua người địch, đòn hai đẩy hai vòng, đòn ba thêm mặt đất vỡ dưới chân.

| Khung | Đòn 1: thân | Đòn 1: hiệu ứng | Tiếng |
|---|---|---|---|
| 0–3 | Hông xoay ngược, quyền trái kéo về, hạ 14 cm | Bụi bị **hút vào** gót sau | – |
| 3–5 | Nén, gót sau bấu đất | **Điềm:** hơi gió xoắn quanh cẳng tay | hít vào |
| 5–7 | Gót đạp, hông quất, vai rồi mới đến tay. Chân trước trượt 35 cm | Vòng gió dựng đứng 0,45 m chạy trước nắm đấm, nở dần | gió quyền |
| **7** | Chạm | Lõi bán kính 0,65 m, chỉ 5 khung. Vòng gió bung ra 0,7 m **sau lưng địch**. Đường xuyên ngắn theo hướng đấm | `fist` |
| 7–9 | Khựng 2 khung | Địch cong lưng quanh nắm đấm, viền gió | – |
| 9–14 | Vượt đà 10 cm, đuôi khăn thắt lưng quất tới | **Bụi phụt ra sau lưng địch** 1,5 m, tia gió mảnh | – |
| 14–22 | Rút tay về nhanh hơn lúc đấm | Rãnh trượt chân 0,5 m, vết nứt nhỏ 0,7 m | đá rơi nhỏ |

| Đòn | Khác đòn 1 ở đâu |
|---|---|
| **2, quyền phải** | Hông quất mạnh hơn, gót phải nhấc hẳn. Hai vòng gió 0,6 và 0,85 m, bụi gấp rưỡi |
| **3, hai tay đẩy** | Khung 5 sụp thấp 28 cm, khung 10 bước dài. Hai vòng gió 0,9 và 1,3 m, vòng bụi 1,9 m, vết nứt 1,35 m, mảnh đá bật cao 1 m. Lõi giữ 8 khung |
| **3, hẹp** | Mũi khoan gió xoắn, xuyên hết hàng địch, rãnh thẳng |
| **3, rộng** | Trụ gót trước miết một vòng, cột bụi xoáy cao 1,2 m |
| **3, hất lên** | Clip `rise` riêng: sụp sát đất rồi móc lên. Cột gió đứng 2 m, đá nhỏ bay theo |

### Chiêu

| Chiêu | Lấy đà | Chạm | Đọng lại | Thân |
|---|---|---|---|---|
| **Q Song Kình** (30, chạm 12 và 22) | Bụi hút về gót khung 0–4. Lướt: hai vệt gió, bụi mỗi mét, **không bóng hồn** | Chưởng trái: vòng ngang, lõi nhỏ. Quyền phải: vòng đứng, lõi lớn, nứt 1 m | Rãnh bụi dọc đường lướt 1 giây | Chúi 28° khi lướt. Giữa hai đòn hông đổi bên hoàn toàn |
| **E Hộ Thể** (dựng 8, giữ 2–4 giây) | Hai vệt gió rơi theo tay | Mỗi đòn đỡ được: vòng khép vào cẳng tay, **một viên đá bay lên quấn tay**, tối đa ba | Hết giờ thì đá rơi, lăn nhẹ | Tấn thấp hẳn, mỗi lần đỡ lùi nửa gang, chân cày đất |
| **Phát Kình** (24, chạm 8) | Đá trên tay vỡ thành gió | Một **bức tường gió liền 100°**, bụi quạt ra trước | Rãnh hình quạt 2 giây | Bước dài, hai tay đẩy, giữ dáng 8 khung |
| **R Địa Chấn** (54, chạm 24, dội 114) | Khung 0–8 bụi hút vào. Khung 8–24 tối dần, chỉ nắm đấm sáng | Lõi thấp sát đất, **sáng hắt từ dưới lên**. Đất vỡ thành tảng to nhỏ, tường bụi xám | Vết nứt lõi tối 3 giây, đập bốn nhịp. Dội: tám cột đất cao 1,2–1,8 m | Nhảy gót rời đất, rơi, gối gần chạm đất, đầu cúi 8 khung |
| **F Liên Hoàn** (40, chạm 10, 18, 26) | Hai quyền thấp: lõi nhỏ, vòng gió nhỏ, bụi dồn về trước | *Xuyên Tâm:* mũi khoan gió 4 m. *Đẩy Sơn:* tường gió ba lớp. *Toàn Phong:* cột bụi xoáy 1,6 m | Rãnh dài, quạt, hoặc vành | Hai nhịp đầu giật ngắn, nhịp ba dùng cả thân. Giữ dáng cuối 8 khung |

---

## 6. Trận sư: ba nét thành mặt trống

> *Cô viết. Mực khép lại. Rồi ngọc mới sáng.*

- **Hình:** nét bút dày mỏng không đều, mép xơ, giọt văng. Vòng khép kín. Ngôi sao và chim Lạc của trống đồng.
- **Màu:** mực trước, ngọc `#bfe6cf` đến sau 2–3 khung và luôn mảnh. Màu hệ chỉ ở viền.
- **Mực trên nền tối phải có viền ngọc.** Bản nháp cho thấy mực trần biến mất trên đất tối. Một sợi ngọc 2–3 cm ở mép là đủ để đọc được hình.

### Chuỗi đòn thường (24 / 24 / 31 khung, chạm ở 8 / 8 / 11)

**Ý của chuỗi:** ba nét cùng vẽ một mặt trống đồng lên người địch. Nét một là nửa vành dưới, nét hai là nửa vành trên, nét ba đóng ngôi sao ở giữa rồi cả hình vỡ thành mực.

**Hai nửa vành nằm trên cùng một vòng tròn và không bao giờ cắt nhau.** Hai nét mực bắt chéo sẽ trông như chữ, mà game không có chữ viết trong hiệu ứng.

| Khung | Đòn 1: thân | Đòn 1: hiệu ứng | Tiếng |
|---|---|---|---|
| 0–4 | Xoay lưng, bút kéo ra sau, tay trái bắt ấn | – | – |
| 4–6 | Nén | **Điềm:** giọt mực đọng ở ngọn bút, có đốm ngọc | bút chạm giấy |
| 6–8 | Cả vai và hông viết, không chỉ cổ tay | Nét mực dày 0,6 m quét theo đầu bút, mép xơ | bút quệt |
| **8** | Chạm | **Mực đập lên đúng người địch**, tỏa theo hướng nét. Chưa có ánh sáng | mực nổ |
| 8–10 | Khựng 2 khung | Nét ngọc chẻ đôi vết mực từ đầu này sang đầu kia | – |
| 10–15 | Vượt đà, tà áo xoay theo | Lõi nhỏ bán kính 0,7 m, viền ngọc trên địch. Gân mực chạy ra trên đất | – |
| 15–24 | Bút dừng, giọt cuối rơi | Mực khô dần, **còn dính trên địch** tới đòn sau | – |

| Đòn | Khác đòn 1 ở đâu |
|---|---|
| **2, nét ngược** | Bút từ trên cao vòng xuống, vẽ nốt nửa vành trên. Nửa dưới của đòn 1 còn mờ khoảng một phần ba |
| **3, đóng dấu** | Thu bút về hông, đâm bằng cả thân, bước dài. Sao trống đồng hiện 10 khung, nét ngọc dọc 2,8 m xé qua, vũng mực xoáy trên đất 1,2 giây |
| **3, hẹp** | Một nét mực dài trên đất, ngọc chạy dọc sống nét |
| **3, rộng** | Bút quay trên đầu rồi dập, sáu nét tỏa ra thành sao |
| **3, hất lên** | Clip `rise` riêng: hất bút từ đất, ba nét dựng đứng dày gấp đôi |

### Chiêu

| Chiêu | Lấy đà | Chạm | Đọng lại | Thân |
|---|---|---|---|---|
| **E Bày Trận** (30, khép 24) | Khung 0–4 đã có chấm mực và vệt quét sát đất | Vành khép bằng nét bút thật. Chỗ hai đầu nét gặp nhau lóe một điểm ngọc | Răng vành hình **lông chim Lạc**, vơi dần. Gió quay, sét chớp, đá đứng yên. Hết giờ: tro giấy bay | Sụp thấp quét một vòng, đứng lên bằng tay trái đẩy ấn |
| **Q Di Trận** (28, lướt 8–16) | Hai vòng mực cùng khép ở hai nơi | Thân tan thành nét mực, nét chạy trước người 2 khung | Nét nối hai chỗ rộng gấp đôi, khô trong 1 giây | Nghiêng mình, bút kéo sau, đáp bằng tay trái |
| **R Đại Trận** (60, chạm 32) | Vành mực trên cao, vành thứ hai lan trên đất. Khung 28–32 tối hẳn | Mười hai nét màu hệ dựng 1,3 → 2,2 m theo vòng, sóng mực lan từ tâm | Băng trống đồng bằng mực có viền màu hệ, ở lại đến khi trận tắt | Vẽ bằng cả người: vươn, sụp xoay, rồi chỉ trời |
| **F Khai Trận** (34, chạm 14) | Vành sập vào tâm, khung 10–14 chỉ còn một chấm | Gió: lưỡi xoáy ra. Sét: tia đánh xuống. Đá: cột mọc lên. Lõi lớn. Số nét bằng số nhịp còn lại | Vũng mực rộng bằng trận 2 giây, tro giấy bay lên | Nắm tay lại thì vành sập, mở tay ra thì nổ |

---

## 7. Động tác nền và hiệu ứng đi kèm

Chiều sâu không chỉ ở lúc đánh. Đây là phần người chơi nhìn lâu nhất.

| Động tác | Kiếm Sĩ | Võ phu | Trận sư |
|---|---|---|---|
| **Đứng yên** | Nón và khăn động theo gió, hai phi kiếm trôi | Ba viên đá nằm cạnh chân, nhấc dần khi R nạp đầy | Ba lá bùa giấy sau vai, sáng dần khi R nạp đầy |
| **Vào thế** | Đốm sáng chạy dọc lưỡi một lần | Gió quấn cẳng tay, bụi dạt khỏi chân | Mực đọng ở ngọn bút, nhỏ một giọt |
| **Chạy, dừng** | Khăn kéo dài, dừng thì vượt lên trước | Bước nặng, bụi mỗi bước, dừng thì miết gót | Tà áo bay, dừng bằng nửa vòng xoay |
| **Lướt** (12) | Bóng hồn xanh, vòng nén ở chân lúc đi | Hai vệt gió và bụi, không bóng | Bóng **mực** tan từ mép, bút kéo một nét ngắn |
| **Đỡ, đỡ chuẩn** | Tia bắn đúng điểm chạm. Đỡ chuẩn: sao và vòng khép | Chữ thập gió, đá rung | Cán bút chéo, sao trống đồng bằng mực |
| **Trúng đòn** | Khăn quất ngược, nửa bước lùi | Chỉ ngực giật, chân không nhích | Cả người lùi, một lá bùa rơi |
| **Ngã, đứng dậy** | Kiếm cắm đất làm điểm tựa | Đập đất, bụi vòng, chống quyền bật dậy | Quỵ gối, chống bút, giọt mực văng |
| **Hạ gục địch** | Địch tách theo đường xuyên, tan thành ánh hồn | Địch bật xa, bụi phủ, tan | Địch bị mực nuốt từ mép vào |

**Vải và tóc.** Khăn, tà áo, đuôi thắt lưng đã có hệ đung đưa (`sway.ts`, `cloth.ts`). Việc cần làm là cho đòn đánh *đẩy* chúng: một xung lực theo hướng đòn ở khung chạm, rồi để tự rơi.

## 8. Lớn lên theo bậc

Hiện mỗi bậc chỉ phóng to 5–12%. Đề xuất thêm **lớp**, không thêm cỡ:

| | Bậc 1 | Bậc 2 | Bậc 3 |
|---|---|---|---|
| Kiếm Sĩ | Một nét, một đường xuyên | Thêm nét tơ và đường xuyên thứ hai | Nét có vân trống đồng, vết rạch viền vàng mảnh |
| Võ phu | Một vòng gió, bụi | Thêm vòng gió và đá bay | Vết nứt theo hình sao trống, viền vàng mảnh |
| Trận sư | Nét mực, một nét ngọc | Mực có gân, thêm giọt | Chim Lạc bay ra từ vành, viền vàng mảnh |

Đòn thường ở bậc 1 vẫn đủ tám lớp. Bậc chỉ thêm hoa văn.

## 9. Máy yếu, giảm chuyển động, người khác nhìn

| Bỏ theo thứ tự này | Mức vừa | Mức thấp | Giảm chuyển động | Người khác nhìn |
|---|---|---|---|---|
| Nét tơ | giữ 2 | bỏ | giữ | bỏ |
| Mảnh, bụi | 60% | 35% | 35% | ít |
| Quầng | giữ | bỏ | giữ | bỏ |
| Lõi | giữ | nhỏ lại | một phần ba | bỏ |
| Nét chính, đường xuyên, dấu đất | giữ | giữ | giữ | mờ |

Ba thứ ở hàng cuối không bao giờ bỏ, vì chúng cho biết ai đánh, đánh về đâu và trúng chưa.

---

## 10. Việc cần làm trong engine

| Việc | Hiện trạng | Cần |
|---|---|---|
| Công thức chạm dùng chung | Mỗi lớp nhân vật tự vẽ dấu trúng | Một hàm nhận bảng số theo nhân vật, vẽ lớp 4 đến 8 |
| Viền sáng người trúng | `worldActor.ts` ghi đè viền mỗi khung | Thêm một nguồn viền riêng cho lúc trúng. **Bản nháp chưa làm được phần này** |
| Vòng gió dựng đứng | Chưa có. Bản nháp dùng cung nằm ngang nên giống vệt kiếm | Dùng `arcs` xoay vuông góc với cú đấm, hai nửa cung ghép thành vòng. Không cần pool mới |
| Tường gió có góc (Phát Kình) | `walls.ts` chỉ vẽ được vòng kín | Thêm góc mở |
| Chỗ chứa nét và đốm sáng | 18 nét (`arcs`), 72 đốm (`lights`), tối đa 9 người trúng một lượt | Nâng `arcs` lên khoảng 36, và chỉ vẽ đủ lõi cho ba người gần nhất |
| Dấu đất ở Thế Giới Mở | 36 chỗ (`marks`), Tháp có thêm `scars.ts` | Đưa vết rạch và vũng mực vào `stamps`, ưu tiên dấu của mình |
| Mực và dấu mực trong Tháp | `vfx/fists.ts`, `vfx/circles.ts` không cấp `strokes`, `stamps` | Cấp thêm cho cả hai |
| Vết giữ qua nhiều đòn | Chưa có | Nhớ vết trên từng địch tối đa 1 giây, để đòn 2 và 3 gọi lại |
| Xung lực cho vải | Vải chỉ theo chuyển động | Thêm cú đẩy ở khung chạm |
| Clip | `rise` của Võ phu và Trận sư mượn `slash_3` | Hai clip `rise`, làm lại biên độ của chín clip đòn thường |
| Phép đo | `world-feel.mjs` đo tổng ánh sáng | Thêm phần hình gần trắng theo khung và diện tích mực |

## 11. Bản nháp đã cho biết gì

**Đã thấy trong engine**
- Nhịp sáng đúng hướng: lên trong 1–2 khung, giữ trên nửa đỉnh 4–8 khung, xuống dưới 1% trong khoảng +9 đến +13.
- Dùng hoàn toàn dụng cụ vẽ sẵn có. Lượt vẽ lúc cao nhất: Kiếm Sĩ 45 lên 50, Võ phu 40 lên 44, Trận sư 40 lên 43.
- Ba nhân vật khác nhau rõ hơn trước dù cùng công thức.

**Chưa đạt, phải sửa khi làm thật**
- Trong nháp, viền người trúng chưa hiện, địch vẫn bị tô trắng.
- Gió của Võ phu còn giống lưỡi liềm và bị thân địch cắt răng cưa. Concept đã đổi sang vòng dựng đứng.
- Quầng của Kiếm Sĩ trong nháp là xanh dương đậm, quá gần màu hệ Xuyên `#5b9bff`. Bản thật dùng ánh hồn hạ đậm.
- Vòng tròn cũ ở nhát ba của Kiếm Sĩ đứng quá lâu, che mất vết mới.
- Dấu của Trận sư vẽ đúng lên địch là nhờ nháp tự tìm địch gần nhất. Lỗi điểm rơi trong game vẫn còn, sẽ sửa cùng đòn mẫu.
- Nháp chưa đụng tới động tác. Mọi dáng người trong ảnh vẫn là dáng cũ.

**Chưa đo:** thời gian vẽ mỗi khung trên điện thoại (các quầng lớn tốn nhiều điểm ảnh), cảnh bốn người cùng đánh, ba mùa còn lại, và cảm giác khi cầm tay chơi.

## 12. Luật phong cách cần đổi

Concept này trái với ba chỗ trong [plan-tong.md](../plan-tong.md) mục 5.3 và 5.5. Tôi chưa sửa file đó. Hiệu ứng mới nằm sau cờ `layers`, tắt sẵn, nên luật cũ vẫn đúng với những gì người chơi thấy. Khi bạn duyệt đòn mẫu thì sửa luật cùng lúc.

| Luật cũ | Đề xuất mới |
|---|---|
| "Kiếm Sĩ không có phong cách mới" | Giữ bản sắc, thêm lớp: nét tơ, đường xuyên, dấu rạch, viền người trúng |
| "Một nét chính, thêm một hoặc hai nét mảnh. Không chồng nhiều lớp sáng" | Được chồng lõi, quầng, đường xuyên trong **tối đa 8 khung** quanh lúc chạm. Ngoài khoảng đó giữ luật cũ |
| Võ phu "đẩy gió và đất, không đẩy ánh sáng" | Được có lõi nhỏ và ngắn. Bụi và đất vẫn là hình chính |

Mọi luật còn lại giữ nguyên: sao lớn chỉ dành cho F của Kiếm Sĩ (đòn thường chỉ dùng sao nhỏ), ba chất liệu, không đỏ cam, không chữ viết, vùng của mình vơi dần, dấu nằm dưới cảnh báo.
