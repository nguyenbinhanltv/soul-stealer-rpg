# Tứ Nghệ Trấn Hồn · Sổ tay Tháp Vô Hạn

Người làm giấy chép tên người đã khuất. Thợ gốm nặn hình, phường rối trao lại cử động, người đúc trống trả lại tiếng nói. Bốn xưởng chìm xuống hồ khi tháp nuốt mất những người thợ. Mỗi nơi còn giữ một cách trả đòn.

| Xưởng | Thấy gì thì đổi ý định? | Phản công |
| --- | --- | --- |
| Bến Giấy Dó | Ngòi bút đã khóa đường chém | Đạp lá bên mình. Đi qua phần giấy vừa trắng lại. |
| Sân Lò Men | Luồng lửa hướng về đất ướt | Để lửa nung đất. Đưa tấm gốm vào giữa mình và miệng lò. |
| Thủy Đình | Bọt nước đang chạy vào tâm | Bước lên sen trước khi khép. Tránh đường sào đã chốt. |
| Đài Trống Đồng | Cung đối diện sáng lên | Đến dấu chân chim trước khi hai vành khép. Có thể đứng chờ. |

**Chơi tính hạng** bằng cách chọn **Tháp Vô Hạn → Vào Tháp**. Sau năm tầng đầu ở hồ, tầng 6 mở xưởng đầu tiên. Hãy dùng lượt thường, không chọn lời thề. Tháp tự xếp bốn xưởng vào lộ trình. Không cần mở khóa hay bắt đầu lại khi đổi sân.

Lượt có vé hợp lệ được máy chủ phát lại để ghi điểm trên bảng chung và bảng theo lớp, gồm cả xếp hạng tuần. Khi đã đăng nhập và có nhân vật trong thế giới, mỗi tầng vượt qua mang về 3 Tro. Lên tầng 11 được 30 Tro nếu còn đủ hạn mức. Tháp và đấu trường dùng chung mức 210 Tro mỗi ngày, đặt lại lúc 00:00 UTC. Nhận lại cùng phiếu chỉ được tính một lần.

**Tập riêng** bằng nút **Tập Tứ Nghệ**. Chọn **Bến Giấy Dó**, tầng 2, mùa Xuân và hạt giống `321`. Xem mẫu trước khi tự đạp lá. Đổi sang tầng 5 để tập trùm. Tập, xem mẫu và chơi tiếp lượt Tứ Nghệ cục bộ từ phiên bản cũ đều không gửi điểm hay nhận Tro. Nhật Luyện và Tầng Kiếp vẫn dùng lộ trình riêng.

Xem [kết quả đo hiệu năng, thử cân bằng và ảnh từ góc chơi thật](kiem-thu-tu-nghe.md).

## Lộ trình

Mỗi chặng dài năm tầng. Bốn tầng đầu có nhiều nhóm địch, tầng cuối chỉ có trùm. Người chơi leo đủ 45 tầng sẽ đi qua năm chặng ở hồ và bốn xưởng. Trong mỗi chu kỳ, `siteAt` ở [route.ts](../../src/game/workshops/route.ts) xáo thứ tự bốn xưởng bằng seed riêng. Đổi mùa không đổi xưởng. Số tầng thật vẫn quyết định sức địch, mùa và điềm. `pondLord` dùng số lần về hồ để chọn trùm hồ.

| Tầng | Chặng | Điều cần thấy khi thử |
| --- | --- | --- |
| 1–5 | Hồ lần 1 | Tầng 5 gặp Thạch Đăng Vệ. |
| 6–10 | Xưởng thứ nhất | Đến tầng 6 mới thấy sân mới. Tầng 10 gặp người thợ của sân đó. |
| 11–15 | Hồ lần 2 | Trở về hồ ở tầng 11. Tầng 15 dùng lượt trùm hồ thứ 2. |
| 16–20, 26–30, 36–40 | Ba xưởng còn lại | Mỗi nơi xuất hiện một lần. |
| 21–25, 31–35, 41–45 | Hồ lần 3, 4, 5 | Hết tầng 45 đã gặp đủ năm trùm hồ. |
| 46–50 | Hồ lần 6 | Bắt đầu chu kỳ mới ở tầng 46. Gặp lại Thạch Đăng Vệ ở tầng 50. |

Trong Tháp Vô Hạn, từ Thạch Đăng Vệ đầu tiên đến lần gặp lại cách **45 tầng**, so với **25 tầng** nếu chỉ đi hồ. Đây là khoảng cách theo lịch. Thời gian chờ thực tế phụ thuộc tốc độ dọn quái. Người muốn tập riêng có thể chọn thẳng sân và tầng.

## Hai mươi tầng

Mỗi dòng mô tả **một nhóm** ở tầng tương ứng trong xưởng. Các nhóm lấy số lượng từ `composeWave`, sau đó `castGroups` thay các vị trí trong nhóm. Tầng 1–2 tối đa năm con mỗi nhóm. Tầng 3–4 tối đa sáu. Ở hai tầng cuối trước trùm, hai loài đổi thứ tự dẫn đầu sau từng nhóm. Tinh anh thay một con ở nhóm đầu và cuối. Quân phụ là Thủy Thi, từ tầng 3 có thể giữ lại Ma Trơi. Bỏ Quỷ Môn và các vai còn lại trong nhóm gốc. Không cộng thêm một nhóm phụ khi lên tầng.

| Xưởng | Tầng | Đầu nhóm hoặc trùm | Bài học |
| --- | --- | --- | --- |
| Giấy | 1 | Mặc Ly | Nhận ra hai vệt mực, phân biệt vết chấm với một đòn thật. |
| Giấy | 2 | Bút Quỷ | Kịp đạp cống trước khi đường chém khép. |
| Giấy | 3 | Mặc Ly + Bút Quỷ | Dẫn chồn qua rãnh, đổi hướng khi hai chấm bị nối. |
| Giấy | 4 | Song Bút Quỷ + Mặc Ly | Né nét thứ hai sau khi vừa bước qua nét đầu. |
| Giấy | 5 | Họa Sư Vô Danh | Rửa đứt nét để trùm mất thế. Sau nửa máu canh thêm lần in lại. |
| Men | 1 | Tiểu Đồng Quạt Lửa | Nhử lửa quét qua bàn đất. |
| Men | 2 | Bọ Men + Tiểu Đồng Quạt Lửa | Tận dụng tấm vừa nung để đỡ trọn một loạt. |
| Men | 3 | Tiểu Đồng Quạt Lửa + Bọ Men | Đổi nơi nấp theo hướng bắn. |
| Men | 4 | Bọ Men Hai Lò + Tiểu Đồng Quạt Lửa | Bỏ tấm đã nứt trước loạt thứ hai. |
| Men | 5 | Bà Chúa Lò | Đứng sau bình phong khi mảnh men tới. Theo dõi hai cửa bên ở pha hai. |
| Rối | 1 | Rối Trâu | Chọn một nhánh trước lúc sen khép. |
| Rối | 2 | Chú Tễu Mất Bóng + Rối Trâu | Đoán phiến sen sắp bị gõ và bẻ sào trước khi khóa. |
| Rối | 3 | Rối Trâu + Chú Tễu Mất Bóng | Dùng phiến đối diện khi Tễu tranh lối. |
| Rối | 4 | Rối Trâu Song Sào + Chú Tễu Mất Bóng | Chừa đường giữa cho nghé đi sau. |
| Rối | 5 | Ông Trùm Phường Rối | Hướng trâu vào người điều khiển. Khi ông tự lao, quay lại sau lưng ông. |
| Đồng | 1 | Cò Đồng | Đọc cung hẹp và dấu chân ở phía ngược lại. |
| Đồng | 2 | Lực Sĩ Bịt Mặt | Rời cung rộng trước khi chày giáng. |
| Đồng | 3 | Cò Đồng + Lực Sĩ Bịt Mặt | Chọn lúc giành nhịp và lúc rút ra ngoài. |
| Đồng | 4 | Cò Đồng Lệch Phách + Lực Sĩ Bịt Mặt | Chờ vành khép hẳn sau nhịp giả. |
| Đồng | 5 | Người Giữ Tiếng Cuối | Đọc cả hai độ rộng. Dưới nửa máu, đích đáp xoay thêm một cung. |

Hạ hết địch của tầng để đi tiếp. Trình điều phối nhận thêm nhóm khi đủ chỗ trong giới hạn 20 địch. Khoảng nghỉ giữa tầng là 3 giây trước khi tính thời gian chọn sen và Độ Kiếp. Cảnh sau trùm dài 6,6 giây. Lượt leo tiếp hồi 40% HP tối đa trước khi sang cụm mới. Tập riêng kết thúc sau cảnh này. Vật thể sân không phải quái và không thả hồn. Khi đã có đường thoát, có thể bỏ qua phản công địa hình và tiếp tục đánh bằng bộ chiêu của lớp.

## Sổ quái

Tám loài có hình riêng và hành vi trong [minds.ts](../../src/game/workshops/minds.ts). Cột HP và tốc độ là hệ số nhân trên mẫu gốc **cùng tầng** sau khi độ khó đã được áp dụng. Cột sát thương ghi mức cơ sở của mẫu trước hệ số độ khó. Điểm và hồn là giá trị khi sinh trước các phần thưởng khác. Kiểm tra hệ số ở `dress` và mẫu gốc ở `ENEMIES` trong [config.ts](../../src/game/config.ts).

| Loài · tên tiếng Anh | Mã | Mẫu | HP | Tốc độ | Đòn gốc | Hồn / điểm | Dấu hiệu và cách tiếp cận |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Mặc Ly · Ink Marten | `marten` | Thủy Thi | ×1,65 | ×1,35 | 10 | 2 / 20 | Đuôi bút cong trắng, chạy ngang qua người ở cự ly gần. Đón ở cuối đường. |
| Bút Quỷ · Brush Fiend | `brush` | Thủy Thi | ×2,15 | ×0,9 | 10 | 2 / 20 | Mặt nạ trắng, cán bút dài. Đi vòng khi đã gần, ngắt đòn trước lúc hạ ngòi. |
| Tiểu Đồng Quạt Lửa · Kiln Tender | `fan` | Thủy Thi | ×2,15 | ×0,9 | 10 | 2 / 20 | Quạt mở thành chín nan. Nhân lúc nó lùi, di chuyển khỏi hình quạt. |
| Bọ Men · Glaze Beetle | `beetle` | Thạch Quỷ | ×0,68 | ×0,9 | 22 | 4 / 35 | Hai mảnh cánh men mở rộng. Nó bò ngang, nên dịch sang phía khuất trước khi bắn. |
| Rối Trâu · Wooden Buffalo | `buffalo` | Thạch Quỷ | ×0,68 | ×0,9 | 22 | 4 / 35 | Cặp sừng sáng và trán gỗ hạ thấp. Bước ra ngoài đường lao đã khóa. |
| Chú Tễu Mất Bóng · Shadowless Jester | `jester` | Thủy Thi | ×2,15 | ×1,1 | 10 | 2 / 20 | Đầu cười, một gối nhấc cao, chạy về sen cùng phía người chơi. |
| Cò Đồng · Bronze Stork | `stork` | Thủy Thi | ×2,15 | ×0,9 | 10 | 2 / 20 | Chân co và mỏ dài. Vòng theo sườn, tránh cung mổ. |
| Lực Sĩ Bịt Mặt · Masked Drummer | `strongman` | Thạch Quỷ | ×0,68 | ×0,9 | 22 | 4 / 35 | Vai giáp rộng, chày nặng. Đánh khi hai tay vừa hạ. |

Bốn biến thể tinh anh nhân tiếp HP với 1,55, cộng hai hồn và 20 điểm. **Song Bút Quỷ** có thêm tay bút, **Bọ Men Hai Lò** có hai ống men, **Rối Trâu Song Sào** mang cặp cờ và **Cò Đồng Lệch Phách** có hai lông mào. Khả năng đặc biệt gắn vào vai trò thay vì ghép ngẫu nhiên với đặc tính tinh anh của hồ.

| Trùm · tên tiếng Anh | Mã | Chuỗi ra đòn | Dấu nhận diện |
| --- | --- | --- | --- |
| Họa Sư Vô Danh · Nameless Painter | `painter` | Nét mực → quét → nét mực → nện | Nón rộng, tay áo rỗng, cuộn giấy sau lưng |
| Bà Chúa Lò · Kiln Queen | `potter` | Lửa → loạt men → nện → quét | Sáu tay gốm, vành hoa men, váy dáng bình |
| Ông Trùm Phường Rối · The Puppeteer | `master` | Lao → quét → lao → nện | Hai cần điều khiển, mái đình cong trên vai |
| Người Giữ Tiếng Cuối · Keeper of the Last Note | `keeper` | Cung hẹp → nện → cung rộng → quét | Vành đồng tỏa tia sau lưng, tay chày |

Trùm dùng mẫu Thạch Đăng Vệ với 4.600 HP, tốc độ 2,6 m/s, bán kính 1,35 m, 24 hồn và 500 điểm ở mức cơ sở. Đòn sân lấy sát thương của trùm nhân 1,8. Pha hai bắt đầu khi còn tối đa 50% HP. Độ khó có thể làm số nhìn thấy khác các số cơ sở trên.

Với quái thường và tinh anh, quạt lửa lấy 72% sát thương cơ sở, đạn men và mỗi nhịp trống lấy 54%. Một cặp gọi và đáp phải kết thúc trước khi bắt đầu cặp tiếp theo. Điều chỉnh này giảm số lần hai hiểm họa chiếm cùng một đường thoát trong lượt thử.

## Đường chạy và vùng trúng

Bốn sơ đồ nhìn từ trên xuống. Bờ xa ở trên, trục X tăng sang phải, trục Z tăng xuống dưới. Mỗi sân nằm trong vòng bán kính 15 m. Dấu `+` là tâm, `P` là vị trí người chơi trong ví dụ, `!` là vùng đòn sắp đến, `·` là lối đi. Các hình minh họa cách xử lý chứ không theo tỷ lệ. Mốc tọa độ bên dưới từng hình lấy theo [bố trí sân](../../src/game/workshops/route.ts) và [phép kiểm tra trúng đòn](../../src/game/workshops/play.ts).

Địch thường xuất hiện trên vành cách tâm 9–14 m. Tám đèn đá ở khoảng cách 8,2 m, lệch 22,5° so với trục rồi cách nhau 45°. Mỗi đèn cản thân trong bán kính 0,5 m. Giá Hồng Chung nằm tại (8,4 m, −0,3 m), bán kính 0,9 m. Giữ lối chạy giữa tâm và vành đèn, hoặc đi vòng phía ngoài. Guồng, mái đình và cửa lò là cảnh dựng. Lá, sen và bàn xoay không cản thân. Tấm gốm đã nung chặn mảnh men theo quỹ đạo riêng của loạt đạn.

### Bến Giấy Dó

```text
    Sân yên                        Khi rửa bên trái
         guồng                            guồng
     ·    |  |    ·                   ·    |  |    ·
   ·      |  |      ·               ·      |  |      ·
  ·       |+ |       ·             ·       |+ |       ·
  ·       |  |       ·             ·  !!!!!  !!!!!!!! ·
   ·      L  L      ·               ·      P  L      ·
     ·     P      ·                   ·            ·
```

Hai rãnh có trục X bằng −4 và +4, chạy từ Z = −10 đến +10, rộng 3,6 m mỗi rãnh. Tâm lá `L` nằm ở Z = 4, bán kính 1,35 m. Trong bài mẫu, đường mực đi ngang Z = 3. Từ tâm lá đến nét chỉ 1 m. Có thể đạp cống ở ngay mép gần nét rồi đứng lại trong rãnh. Từ rìa ngoài đi vòng qua đầu nét cũng được.

Nước đến sau **18 tick** (0,30 giây). Đạp ở tick 54 kịp rửa một nét hạ ở tick 72. Đạp ở tick 55 trễ một tick. Khi hai sự kiện trùng nhau, nước đi trước đòn. Lá hồi sau 126 tick và phải bước ra rồi vào lại. Toàn bộ thân phải trong rãnh. Với bán kính người chơi 0,4 m, tâm người cách trục rãnh tối đa 1,4 m. Rửa một bên vẫn để nguyên đoạn mực qua rãnh kia. Nét in lần hai giữ phần đã rửa.

### Sân Lò Men

```text
    Sân yên                        Khi lò giữa bắn
            O                                O
      O           O                    O    / \    O
            o                              / G \
            +                             /  P  \
        o       o                        o       o
            P                           ·         ·
```

Cửa lò `O` tại (0, −14), (−10, −10), (10, −10). Bàn xoay `o` tại (0, −5), (−5, 1), (5, 1). Lửa phải quét qua tâm bàn mới nung được bình phong `G`. Người và đòn của người chơi đi xuyên qua được. Một mảnh đạn bị chặn khi đoạn di chuyển trong tick cách tâm bình phong tối đa 1,8 m. Sau lần đầu chạm, tấm chỉ đỡ những viên cùng loạt. Chờ cả loạt rời sân rồi thêm 155 tick (2,58 giây) để có đất mới. Nếu đứng sai phía, lách vào khe giữa hai chùm đạn.

### Thủy Đình

```text
    Sân yên                        Khi bẻ sang trái
        mái đình                         mái đình
    ·             ·                  ·             T
       A       B                        A!!!     !! B
            +                               !!+!!
         L     L                           P     L
            P                            ·    |    ·
            C                                 C
```

Cả hai đường sào qua tâm. Mặc định đi thẳng đến C (0, 11). Hai phiến sen `L` tại (−4, 3) và (4, 3), bán kính 1,35 m, bẻ sang A (−10, −5) hoặc B (10, −5). Trâu `T` đi qua tâm trước khi rẽ. Tránh cả hai đoạn, nhất là lúc bước ngang giữa hai phiến. Nhánh khóa khi còn 42 tick (0,70 giây). Đạp đúng tick khóa còn hiệu lực, sau đó đợi lượt mới. Người chơi được xét trước dùi của Tễu. Nghé luôn giữ đường giữa. Ở pha một của trùm, chọn nhánh cùng phía ông đang đứng.

### Đài Trống Đồng

```text
    Sân yên                        Cung đáp sau đòn dưới
        ·   |   ·                        ·  ! !  ·
         \  |  /                          \ !P! /
       ---  +  ---                      ---  +  ---
         /  |  \                          /  |  \
        ·   P   ·                        ·   |   ·
```

Tám hướng cách nhau 45°. Cung gọi nhắm hướng gần người chơi nhất khi đòn bắt đầu. Cung đáp xuất hiện ở phía đối diện, dấu chân cách tâm 5,5 m. Chạm dấu trong bán kính 1,35 m khi vành khép để phản công. Ở pha hai, đích lệch thêm 45° sau 30 tick, còn 94 tick (1,57 giây) kể từ lúc chốt. Nếu không tới kịp, đi ra ngoài hai cạnh cung. Càng gần tâm, khoảng cách cần đi ngang càng ngắn.

## Nhịp đấu

Đơn vị là tick mô phỏng ở 60 Hz. Các số giây dưới đây giả định không dừng hình, không làm chậm địch và không hoãn để né thiên lôi. Số đếm bắt đầu từ lúc hiện cảnh báo.

| Đòn | Từ báo đến trúng | Kích thước hoặc hướng | Thời điểm cần chú ý |
| --- | --- | --- | --- |
| Mặc Ly chạy xiên | 52 · 0,87 giây | Cách đoạn lao 0,55 m cộng bán kính thân | Tầng học đầu không gây sát thương, hai chấm tồn tại tối đa 340 tick. |
| Nét mực | 72 · 1,20 giây | Nửa bề rộng 0,78 m cộng bán kính thân | Nét ngắn tự chấm về sau thêm 24 tick. Bút thứ hai trễ 44 tick, bản in pha hai trễ 55 tick. |
| Quạt lửa | 72 · 1,20 giây | Tầm 12 m, nửa góc 0,52 radian. Trùm 19 m và 0,78 radian | Dẫn hướng trước khi quạt bung, bước khỏi vùng sau đó. |
| Bắn men | 72 · 1,20 giây đến khi bắn | Sáu viên, lệch hai phía 0,22, 0,44 và 0,66 radian. Tốc độ 12,6 m/s | Loạt kép trễ 54 tick, xoay thêm 0,38 radian. |
| Sào trâu | 144 · 2,40 giây | Nửa bề rộng 1,12 m cộng bán kính thân | Nghé theo sau 68 tick, nửa bề rộng 0,62 m. |
| Tễu đóng chốt | 60 · 1 giây | Bán kính 1,55 m quanh sen | Nếu đã chọn nhánh, chốt không đổi nhánh đó. |
| Gõ trống | 72 · 1,20 giây | Tầm 14,8 m, nửa góc 0,38 hoặc 0,76 radian | Lệch phách thêm 30 tick. Nhịp đáp sau đòn đầu 124 tick. |
| Quét | 58 · 0,97 giây | Hình quạt tầm 5,7 m, nửa góc 1,43 radian | Vòng sau lưng. |
| Nện | 66 · 1,10 giây | Đĩa bán kính 2,9 m | Rời điểm đã đánh dấu. |

Đa số loài thường vào tầm ra đòn trong 9 m, Mặc Ly trong 6 m. Bút Quỷ, Bọ Men và Cò Đồng vòng sườn khi ở gần. Trùm chọn đòn theo chuỗi. Mỗi đòn chính chuyển sang động tác đánh 0,25 giây rồi hồi 0,70 giây, còn 0,38 giây ở pha hai. Tranh thủ áp sát khi trùm vừa thả đòn, song vẫn phải theo dõi đòn thứ hai đã đặt trên sàn.

| Tương tác | Quy tắc cần kiểm tra |
| --- | --- |
| Gió thu và băng mùa đông | Tại xưởng, tạm dừng luồng gió và việc tạo hố băng để giữ lối thoát. Quái bị đẩy vẫn có thể trượt trên mặt băng ngoài bệ. Khi trở về hồ, cơ chế mùa hoạt động đầy đủ. |
| Hồng Chung, đẩy lùi và đánh choáng | Đòn đang chuẩn bị có thể bị ngắt sớm trong 20 tick đầu. Sau mốc chốt, dùng hình đã báo để né. |
| Điềm và thiên lôi | Khi cảnh báo của điềm đang hoạt động, hoãn đòn đến hạn thêm 36 tick. |
| Độ Kiếp, chọn sen, kết liễu | Xóa đạn và cảnh báo của sân khi rời chiến đấu. Không để đòn cũ theo sang tầng mới. |
| Huyết Thệ | Hệ số của lời thề áp dụng ở tầng thật. Không nhân lần hai khi địch nhận vai trong xưởng. |
| Chủ đòn ngã hoặc quỳ | Hủy chiêu chưa giáng. Mảnh men đã bay có vòng đời riêng cho tới khi chạm mục tiêu, ra ngoài sân hoặc kết thúc trận. |

## Mười hai bài tập theo lớp

Trong Luyện Cảnh, dùng lại cùng seed, mùa và tầng khi đổi lớp. Thử trước ở Xuân, sau đó đổi sang Đông để xem lối chạy có còn đủ rộng. Đây là tình huống để người chơi tự thử. Mỗi bài đều cho phép đi bộ tới vật tương tác mà không cần phước lành riêng.

| Xưởng · tầng | Kiếm Sĩ | Võ phu | Trận sư |
| --- | --- | --- | --- |
| Giấy · 2 | Đứng sát lá trái. Để bút khóa nét rồi đạp lá, đợi nước tới mới xuyên qua khe. Phóng kiếm vào Bút Quỷ đang hồi. | Đi sát đầu nét. Ép Bút Quỷ về phía rãnh rồi đánh Song Kình sau lúc hạ bút, giữ lướt cho nét sau. | Bày Trận trên lối ra của rãnh vừa rửa, đi bộ qua khe để dụ Thủy Thi vào trận. |
| Men · 2 | Đưa Tiểu Đồng tới sát bàn đất, chờ nó phun lửa rồi đổi mục tiêu sang Bọ Men. Nấp sau gốm khi phóng kiếm. | Đứng cạnh Bọ Men, lùi về sau tấm chắn khi cánh mở. Vòng sườn đánh cận chiến sau lúc gốm nứt. | Nhử luồng lửa vào bàn giữa. Chờ lửa tắt rồi Bày Trận phía địch, rút về mặt khuất của bình phong. |
| Rối · 3 | Đạp sen ở bên trống. Giữ phi kiếm nhắm Tễu khi đường trâu đã đổi, tránh cả đoạn trâu vào tâm. | Tới trước Tễu để lấy sen. Ra mép đường sào, chờ trâu hụt rồi áp sát đánh ngay trong nhịp choáng. | Bày Trận gần điểm dừng của nhánh đã chốt. Lùi lệch sang bên để trâu vào trận mà không húc trúng mình. |
| Đồng · 4 | Dụ cò gõ cung gần. Rời cung sau tiếng gọi, chạy qua tâm tới dấu đối diện. Lúc chờ nhịp đáp dùng kiếm đánh xa. | Nhử Lực Sĩ nện. Lách qua cạnh cung trước khi chày hạ, tận dụng thời gian hồi để đánh gần. Nếu muốn giành nhịp, bỏ combo sớm. | Khóa hướng gõ xa vòng trận, chạy tới dấu trước. Bày Trận lúc đã đứng trong dấu, tránh vừa di chuyển vừa phải canh động tác vẽ. |

## Hành trình, mượn nghề và dấu nghề

- **Dư Đồ Tứ Nghệ** cho biết nơi đã đi qua, mùa, điềm và trùm đã xuất hiện. Nhấn G để xem. Khi kiểm tra khôi phục, dùng bản lưu ngoại tuyến. Lượt có vé xếp hạng cần chơi và gửi điểm trong phiên đó.
- **Mượn Nghề** dùng ở tầng thường. Một lần phản công thành công tích cơ hội. Khi có đòn phù hợp kế tiếp, dấu xuất hiện gần tâm trên nửa sân người chơi đang đứng. Lướt qua trong tối đa 240 tick để xóa một nét, nung tấm đất còn ướt, làm trâu lỡ đà hoặc giành nhịp đáp. Đòn hết hiệu lực thì dấu cũng tắt. Nếu muốn giữ lướt, cứ bỏ qua. Cơ hội không tích sang tầng sau.
- **Dấu Nghề** mở bốn mảnh chuyện qua thành tích khi leo Tháp Vô Hạn trên máy này. Giấy cần đứng trọn trong khe rửa đúng lúc nét rơi. Men cần phản đạn trùm bằng bình phong. Rối cần lái trâu trúng chủ ở pha đầu. Đồng cần tự giành hai nhịp đáp liên tiếp trong cùng tầng. Giành bằng Mượn Nghề không thay cho hai lần tự canh. Không nhận thêm lực chiến khi ghép tranh.
- **Luyện Cảnh** dựng lại bài tập từ seed và các lựa chọn. Giữ nguyên lựa chọn để thử lần hai, xem lại điểm mình vào trễ hoặc sai phía. Một bài tập không tính Dấu Nghề, Tro hay thành tích trên bảng. Xem mẫu cũng không tính thành tích.

## Ba lớp trong lượt thường

Từ tầng 6 của lượt thường, mỗi lần Võ phu tăng **Nội Lực** sẽ cộng 40 máu tối đa, mỗi lần Trận sư tăng **Pháp Lực** cộng 18. Trong năm tầng đầu, hai con số này vẫn là 37 và 9. Thay đổi chỉ áp dụng khi tăng lực mới, kể cả những lần trở lại hồ. Các lần tăng trước đó giữ nguyên. Kiếm Sĩ giữ bộ chiêu và chỉ số cũ.

Bày Trận đặt đúng đường đòn trực diện của xưởng giảm 75% sát thương. Mảnh gốm vẫn cần bình phong. Lượt tập, bản lưu cũ, Nhật Luyện và Tầng Kiếp giữ thông số tăng máu ban đầu.

## Dựng hình và kiểm tra

Mỗi xưởng tải một gói riêng gồm bốn nhân vật có xương, đạo cụ và bảng bề mặt. Cả bốn gói có 8 quái thường, 4 tinh anh, 4 trùm và 21 mẫu đạo cụ 3D. Tổng dung lượng GLB và WebP là 5.461.252 byte. [Quy trình từ ảnh nhiều góc qua Blender đến Three.js](atelier.md) ghi cách đặt khớp, xuất lưới, kiểm tra cử động và thu hồi tài nguyên. Xem thêm [nhật ký các vòng thử](../../MAP_ENEMY_LOOP_STATE.md).

Khi kiểm tra, tạm dừng lúc quạt đang mở, đổi mức đồ họa khi trâu lấy đà và quan sát sau lưng trùm. Dùng cùng hạt giống, lớp, mùa và góc máy để so hai lần dựng cảnh. Đo khung hình trong lúc chơi, sau đó đo bộ nhớ qua nhiều lượt vào và rời xưởng. Kiểm tra riêng khi xem lại và khi đổi lớp giữa các lượt.
