# VFX ba lớp nhân vật: chẩn đoán, kiến trúc chiều sâu, lộ trình

Ngày 31/12/2026. Nhánh `feat/blow-layers`, cờ `layers` (đang tắt với người chơi thật).
Đi tiếp từ [bản concept](classes-vfx-animation-concept.md) và [kế hoạch nâng cấp](classes-upgrade-plan.md).

Không đổi: số khung, khung chạm, tầm đánh, luật chơi, động tác, mô hình, âm thanh.

## 1. Người chơi phải thấy gì trước

| Lớp | Thấy trước tiên | Không được che |
|---|---|---|
| Kiếm Sĩ | Một đường thẳng chỉ hướng kiếm đi | Người bị đánh, cảnh báo của địch |
| Võ phu | Chỗ nắm đấm chạm, rồi bụi và đá rơi xuống | Thế tay của địch sắp ra đòn |
| Trận sư | Mép trận: trong hay ngoài | Chân của mọi người đứng trong trận |

Bỏ hết màu đi vẫn phải phân biệt được ba lớp: **đường**, **khối**, **vòng có hoa văn**.

## 2. Chẩn đoán từng chiêu

Quay bằng `lab.mjs`, đo bằng `glare.mjs`, 60 khung/giây, khung hình 900 × 640, máy mạnh.

- **Trắng**: phần màn hình cháy trắng ở khung nặng nhất.
- **Sáng**: phần màn hình bị ánh sáng của chiêu phủ ở khung nặng nhất.
- **Lóe**: số lần sáng vọt lên trong một giây dày nhất. Giới hạn là 3. Sáng tăng từ từ, hoặc một lần sáng kéo dài, không tính thêm lần nào.

Bản đầu của bảng này ghi Vạn Kiếm lóe 5 lần mỗi giây. Con số đó sai: thước đo khi ấy đếm một lần sáng dần thành nhiều lần. Đo lại thì là 2.

### Kiếm Sĩ

| Chiêu | Trắng | Sáng | Lóe | Lỗi nhìn thấy | Nguyên nhân trong mã | Cách sửa | Mức |
|---|---|---|---|---|---|---|---|
| Đòn thường | 1,4% | 18% | 3 | Vệt chém xanh là một mảng đặc, mép và ruột sáng như nhau | `arcs`: vệt chỉ có một bề mặt, không có mặt trước mặt sau | Mép sáng, ruột là mực; thêm mép dày có hướng lực | P1 |
| Q Xuyên Vân | 0,2% | 3% | 1 | Đọc tốt. Vòng khí ở mũi kiếm hơi to | `hoop` quanh mũi kiếm rộng 0,6 m | Thu vòng khí | P0 |
| E Phi Kiếm | 0,2% | 1,5% | 0 | Vòng tròn quanh người trúng ở lại lâu hơn vết chém | Dấu trúng đòn cũ sống lâu hơn lớp mới | Cho vòng tắt trước vết | P1 |
| R Kiếm Luân | 0,4% | 30% | 2 | Vòng ngoài khép kín, đè lên hình lưỡi kiếm | Hai vòng `ring` và `hoop` cùng cỡ, cùng lúc | Hở vòng ngoài theo chiều quay | P1 |
| R Vạn Kiếm | 1,3% | **47%** trong 275 khung | 2 | Bệt nhất bộ chiêu. Hai mặt trống chồng nhau, kiếm rải đều, không biết nhìn vào đâu | `seals.ts` tô đặc mọi hoa văn bằng một màu; `drawRain` vẽ cả trống ở chân lẫn trống ở đích; `swordRain` cho mọi thanh kiếm sáng như nhau | Trống thành đồng khắc: thân tối, chỉ mép sáng; một trống một lúc; tia và vòng khép về một điểm; kiếm chờ thì mờ, kiếm rơi thì sáng | **P0** |
| F Nhất Thiểm | 0,5% | 7% | 1 | Ba lớp sáng chồng ở chỗ trúng, che mất người | `burn`, `star` và vết cắt cùng đặt một chỗ | Lõi trắng chỉ 2 khung, sau đó rỗng ruột | P0 |

### Võ phu

| Chiêu | Trắng | Sáng | Lóe | Lỗi nhìn thấy | Nguyên nhân trong mã | Cách sửa | Mức |
|---|---|---|---|---|---|---|---|
| Đòn thường | **2,6%** | 12% | 3 | Vòng khí là đĩa trắng đục, trông như bong bóng | `hoop` rộng 0,42 bán kính nên hai nửa liền thành đĩa | Vòng mảnh hơn, để hở ruột | **P0** |
| Q Song Kình | 0,4% | 3% | 1 | Cú hai là quầng trắng che cả hai người | `burn` cỡ 1,45 giữ 7 khung | Lõi 2 khung | P0 |
| E Hộ Thể, Phát Kình | 0,3% | 3% | 1 | Đọc được, thiếu sức nặng | Chỉ có khí, bụi quá mờ | Tường bụi xám rơi theo trọng lực | P1 |
| R Địa Chấn | 0,4% | 10% | 1 | Vành 12 răng to màu lục giống bánh răng, không giống đất vỡ. Vòng chấn trông như thủy tinh | `marks.teeth` dài 0,5 m, chỉ 12 răng, tô ruột | Vạch ngắn mảnh như vành trống; nhịp hai dội trễ, đất nhô rồi rơi | **P0** vành, P1 nhịp hai |
| F Liên Hoàn | 0,5–1,1% | 4–11% | 1 | Cú cuối đẩy và xoáy là các vòng trắng đục chồng nhau | `hoop` quá dày, lặp ba lần | Vòng mảnh, mỗi vòng sau tối hơn vòng trước | P0 |

### Trận sư

| Chiêu | Trắng | Sáng | Lóe | Lỗi nhìn thấy | Nguyên nhân trong mã | Cách sửa | Mức |
|---|---|---|---|---|---|---|---|
| Đòn thường | 0,4% | 5% | 3 | Tốt. Con dấu cú ba còn phẳng | Mặt trống nhỏ không có khối | Dùng chung chất đồng khắc | P1 |
| E Bày Trận | **2,4%** trong 17 khung | 14% | 1 | Viền răng cưa trắng cứng như lưỡi cưa. Lưỡi liềm trắng đục trong trận sáng hơn cả viền | `marks.teeth` tô ruột, răng 0,3 m; `gusts` của mỗi nhịp dày và trắng | Dải vòng tròn tiếp tuyến mảnh của trống đồng; mực khép trước 3 khung, ngọc khóa đúng khung 24; lưỡi liềm hạ sáng | **P0** |
| Q Di Trận | 0,8% | 6% | 1 | Viền răng cưa kéo theo như bánh răng lăn | Cùng `rim()` | Như trên | P0 |
| R Đại Trận | 1,9% trong 32 khung | 18% | 2 | Dải trống xám tô đặc, hai lớp răng chồng nhau | `widened` vẽ trống hai lần, lớp dưới là mảng đặc | Một lớp đồng khắc, chỉ mép sáng | **P0** |
| F Khai Trận | 1,2% | 8% | 1 | Sao trắng to che hai người đứng giữa | `burn` cỡ 1,6 và `star` 1,9 cùng khung | Lõi 2 khung, sao nhỏ lại | P0 |

## 3. Bốn tầng chiều sâu

```
Tầng 3  Dư âm        mảnh vụn, giọt mực, bụi rơi       tắt trước đòn kế tiếp
Tầng 2  Chạm và viền lõi trắng 2 khung, viền người, đường xuyên
Tầng 1  Giữa không   cung chém, tường bụi, vành trận   có bề dày theo hướng lực
Tầng 0  Mặt đất      mực, rạn, trống đồng              thân tối, mép sáng
```

| Tầng | Mã vẽ | Thứ tự vẽ | Sống bao lâu |
|---|---|---|---|
| 0 | `marks`, `faces`, `scars` | `ORDER.scar` 0,4 đến `ORDER.stroke` 0,6, **dưới** cảnh báo của địch (1) | 1 đến 3 giây |
| 1 | `arcs`, `walls`, `gusts` | 4 đến 9 | 10 đến 25 khung |
| 2 | `lights`, viền người trúng | 11 | lõi 2 khung, đường xuyên 12 khung |
| 3 | `sparks`, `splinters`, `stamps` | 0,62 đến 10 | 0,3 đến 1 giây |

Mọi dấu tầng 0 nằm dưới cảnh báo của địch. Phần này giữ như cũ.

## 4. Shader chung

Bộ vẽ hiện nay gộp mỗi loại hiệu ứng vào **một lệnh vẽ**. Nếu mỗi chiêu có uniform riêng thì mỗi chiêu thành một lệnh vẽ riêng, bốn người đánh nhau sẽ vượt mức 62 lệnh của máy yếu. Vì vậy sáu tên bạn đặt ra được chia làm hai loại:

| Tên | Nằm ở đâu | Nghĩa | Giá trị |
|---|---|---|---|
| `uProgress` | theo từng dấu, đã có (`aPhase.x`, `aFacing.w`) | đã mở hoặc đã tàn bao nhiêu | 0 đến 1, quá 1 là tan thành bụi |
| `uEdgeColor` | theo từng dấu, đã có (`aTint.rgb`) | màu của mép, màu hệ | không đỏ, cam, hổ phách |
| `uCoreColor` | uniform chung | màu lõi | `#f4fbff` |
| `uInkErode` | uniform chung | mép rách rộng bao nhiêu khi tan | 0,3 |
| `uRimIntensity` | uniform chung | độ sáng của mép mảnh | 1; P2 hạ xuống cho máy yếu |
| `uGroundMask` | uniform chung, `vec4(x, z, trong, ngoài)` | vùng quanh chân người chơi mà dấu dưới đất phải nhường | 0,7 m đến 2,2 m |
| `DEEP` | khóa biên dịch (`#ifdef`) | bật chất mới | không có khi cờ tắt: đoạn mã mới không được biên dịch, hình ra y như cũ |

Tất cả nằm trong một tệp mới `src/render/vfx/depth.ts`. Shader nào cần thì ghép `DEPTH_GLSL` vào.

Hai phép tính cốt lõi:

```glsl
// Đồng khắc: `mark` là nét vẽ, `deep` là chính nét ấy nhìn mờ đi.
// Nét mảnh thì deep thấp nên sáng cả nét; mảng rộng thì ruột có deep cao nên tối, chỉ mép còn sáng.
float edgeOf(float mark, float deep) { return mark * (1.0 - smoothstep(0.55, 0.92, deep)); }

// Mực tan: chỗ nhiễu thấp rách trước, thay cho mờ đều cả hình.
float inkLeft(float gone, float grain) { return smoothstep(gone * (1.0 + uInkErode) - uInkErode, gone * (1.0 + uInkErode), grain); }
```

P1 thêm chiều cao của trống (`heightOf`), từ đó ra parallax, pháp tuyến và độ nhám theo ánh trăng `uKeyDir`.

## 5. Luật về nhịp và độ chói

| Luật | Con số | Chặn ở đâu |
|---|---|---|
| Lóe lớn | tối đa 3 lần mỗi giây; lần thứ tư chỉ còn đường xuyên và viền | bộ đếm chung trong `worldLayers.ts` |
| Lõi trắng | 2 khung sáng nhất, tắt hẳn sau 6 khung | `burn()` |
| R và F báo trước | ít nhất 4 khung | số khung sẵn có đều đủ: Vạn Kiếm 207, Nhất Thiểm 22, Địa Chấn 24, Liên Hoàn 10, Đại Trận 32, Khai Trận 14 |
| Dừng hình | 2 đến 7 khung theo `feel.holds` của từng đòn | đã có trong `worldFeel.ts` |
| Rung | mỗi lúc một cú, cú mới thay cú cũ chứ không cộng thêm; có thanh chỉnh trong cài đặt | đã có trong `worldView.ts` |
| Đẩy góc nhìn | camera lùi tối đa 8% khoảng cách rồi về lại, tắt khi giảm chuyển động. Đây là lùi thật, không đổi FOV: cùng cảm giác mà hình không méo | đã có trong `recoil.ts`, mới dùng cho Đại Trận |

## 6. Lộ trình

### P0: đọc được, hết bệt

| Tệp | Việc |
|---|---|
| `src/render/vfx/depth.ts` (mới) | uniform chung và `DEPTH_GLSL` |
| `src/render/vfx/seals.ts` | mặt trống thành đồng khắc khi có `DEEP` |
| `src/render/vfx/marks.ts` | hai vành mới: `links` vòng tròn tiếp tuyến, `comb` vạch ngắn |
| `src/render/worldKit.ts` | công tắc `deep`, cập nhật `uGroundMask` mỗi khung |
| `src/render/worldSeals.ts` | viền trận mảnh; mực trước, ngọc sau; Đại Trận một lớp |
| `src/render/worldFistSkills.ts` | vành Địa Chấn dùng `comb` |
| `src/render/worldSword.ts`, `vfx/swordRain.ts` | Vạn Kiếm: một trống, tia hội tụ, kiếm chờ mờ |
| `src/render/worldLayers.ts`, `worldDepths.ts` | lõi 2 khung, bộ đếm lóe, vòng khí mảnh |

**Đạt khi:** Vạn Kiếm phủ sáng dưới 25% màn hình; không chiêu nào cháy trắng quá 1,5%; không chiêu nào lóe quá 3 lần mỗi giây; không thêm lệnh vẽ; cờ tắt thì hình y như cũ.

### P1: chiều sâu và trống đồng

| Tệp | Việc |
|---|---|
| `vfx/depth.ts`, `vfx/seals.ts` | trống vẽ bằng công thức thay cho ảnh: nét sắc ở mọi cỡ, có parallax, pháp tuyến, độ nhám |
| `vfx/arcs.ts` | cung chém có mặt trước, mặt sau, mép dày theo hướng lực; rách theo nhiễu |
| `vfx/walls.ts`, `worldFistSkills.ts` | tường bụi xám nhô lên rồi rơi; Địa Chấn dội nhịp hai trễ 6 đến 8 khung từ tâm ra |
| `vfx/marks.ts` | vết nứt có thành và đáy |
| `crafts/*.ts` | dùng cú lùi camera sẵn có cho Địa Chấn và Vạn Kiếm |

**Đạt khi:** nghiêng camera thì trống và vết nứt lộ bề dày; nhìn ảnh xám vẫn nhận ra ba lớp.

### P2: máy yếu và công cụ

| Tệp | Việc |
|---|---|
| `vfx/depth.ts` | máy yếu bỏ parallax và một lần đọc ảnh |
| `worldKit.ts`, `flags.ts` | `?vfx=0,1,2,3` xem riêng từng tầng; xem ảnh xám; xem chỗ chồng lớp trong suốt |
| `scripts/verify/` | đưa `glare.mjs` vào bộ kiểm tra: quá trần chói là báo lỗi |

**Đạt khi:** bốn người cùng đánh vẫn dưới 62 lệnh vẽ ở máy yếu và 96 ở máy vừa; đo trên điện thoại thật.

## 7. Kết quả P0

Quay và đo lại ngày 31/12/2026 bằng cùng một thước cho cả hai bản. Ảnh trước và sau: [Kiếm Sĩ](../concepts/skills/p0-kiem-si.jpg), [Võ phu](../concepts/skills/p0-vo-phu.jpg), [Trận sư](../concepts/skills/p0-tran-su.jpg).

| Chiêu | Trắng trước → sau | Sáng trước → sau | Lóe mỗi giây |
|---|---|---|---|
| Kiếm Sĩ, đòn thường | 1,36 → 1,10% | 18,2 → 15,6% | 3 |
| Q Xuyên Vân | 0,21 → 0,18% | 3,1 → 2,9% | 1 → 0 |
| E Phi Kiếm | 0,19 → 0,19% | 1,5 → 1,5% | 0 |
| R Kiếm Luân | 0,42 → 0,29% | 30,4 → 29,7% | 2 |
| **R Vạn Kiếm** | 1,25 → 0,57% | **47,1 → 22,6%** | 2 |
| F Nhất Thiểm | 0,54 → 0,48% | 6,6 → 6,3% | 1 |
| **Võ phu, đòn thường** | **2,62 → 1,09%** | 12,3 → 9,8% | 3 |
| Q Song Kình | 0,44 → 0,21% | 3,1 → 2,7% | 1 |
| E Hộ Thể | 0,31 → 0,17% | 2,6 → 2,4% | 1 |
| R Địa Chấn | 0,42 → 0,41% | 9,8 → 8,0% | 1 |
| F đâm, đẩy, xoáy | 0,52 · 1,06 · 0,92 → 0,32 · 0,61 · 0,66% | 3,9 · 9,6 · 10,7 → 3,3 · 8,9 · 10,2% | 1 |
| Trận sư, đòn thường | 0,41 → 0,20% | 4,9 → 4,4% | 3 |
| Q Di Trận | 0,81 → 0,34% | 5,8 → 5,9% | 1 |
| **E Bày Trận** | **2,37 → 0,58%** | 13,7 → 9,9% | 1 |
| R Đại Trận | 1,89 → 0,76% | 18,3 → 17,2% | 2 |
| F Khai Trận | 1,18 → 0,66% | 7,6 → 7,1% | 1 |

| Mốc "Đạt khi" của P0 | Kết quả |
|---|---|
| Vạn Kiếm phủ sáng dưới 25% | Đạt: 22,6% |
| Không chiêu nào cháy trắng quá 1,5% | Đạt: cao nhất 1,10% |
| Không chiêu nào lóe quá 3 lần mỗi giây | Đạt: cao nhất 3 |
| Không thêm lệnh vẽ | Đạt: cả 15 chiêu và ba bộ đòn thường giữ nguyên số lệnh, cao nhất 71 (Xuyên Vân, vốn đã vậy). Máy yếu mới đo lại bốn chiêu đổi nhiều nhất, cao nhất 43 |
| Cờ tắt thì hình y như cũ | Đạt: bốn chiêu và ba bộ đòn thường trùng khít từng khung với mã cũ |

Thêm hai luật khi làm:

- **Chiêu của địch không đổi chất.** Trận, Địa Chấn và Vạn Kiếm của đối thủ trong đấu 1–1 giữ nguyên hình cũ, không chậm, không tối đi. Có test giữ luật này.
- **Vạn Kiếm của đồng đội** cũng còn một trống thay cho hai, nhưng không có tám tia hội tụ, để bốn người cùng đánh không rối.

**P0 chưa giải quyết được:**

- Đòn thường của Kiếm Sĩ và Kiếm Luân gần như chưa đổi. Vệt chém vẫn là một mảng phẳng; cần cung có bề dày ở P1.
- Tường chấn của Địa Chấn vẫn trông như thủy tinh, chưa phải bụi.
- F xoáy của Võ phu vẫn là nhiều vòng trắng chồng nhau.
- Chim trên mặt trống Vạn Kiếm vẫn được tô đặc.

**Chưa kiểm tra:** điện thoại thật, bốn người cùng đánh, Tháp, trận đấu 1–1 với người thật.
