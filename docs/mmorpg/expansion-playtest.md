# Hồn Kiếm · Kết quả thử bản mở rộng

[Cách thử và phiếu ghi](operations.md#nguoi-choi) · [Theo dõi nhịp cày](expansion-recovery.md) · [Ticket E32](expansion-delivery.md#tickets) · [Kết quả bản đầu](playtest.md)

**Chưa có số liệu nào từ người chơi.** Ngày 30/12/2026 chủ dự án đã tự thử trên điện thoại thật và chơi thử, không ghi số. Mọi con số dưới đây do chương trình tạo ra trên một máy Mac ngày 27 và 28/12/2026, trên nhánh `codex/mmorpg-depth`. Chúng chỉ ra chỗ hụt và chỗ thừa trong luật. Chúng không cho biết game có vui, có dễ hiểu hay có ai quay lại không.

| Cần biết | Hiện có |
| --- | --- |
| 12 người mới, từ lần đầu vào Bến Đèn | chưa có số liệu |
| Ngày 1, 7, 30, 90, 180 | chưa có số liệu, chưa mốc nào bắt đầu tính |
| iPhone và Android thật | 30/12: chủ dự án thử một điện thoại thật, chưa có số liệu |
| Đăng nhập với nhà cung cấp thật | 28/12: chủ dự án đăng nhập bằng Google và chơi được. Chưa thử máy thứ hai, chưa thử xóa kiếm sĩ bằng tài khoản thật |
| Trận đấu, bang và chợ giữa người thật | chưa có số liệu |
| Sức chứa trên bốn chỗ mỗi vùng | chưa có số liệu, chủ dự án để đo sau (30/12) |

<a id="nam"></a>
## Một năm mô phỏng

`pnpm verify:world:years` cho kiếm sĩ làm đúng những gì mục Việc kế gợi ý, dùng luật, giá và cửa của game. Giả định hạ 15 quái mỗi phút. Không tính thời gian đi, đọc, chờ bãi hoặc ý thích riêng, nên người thật sẽ chậm hơn. Cột ngày là trung vị của 20 lượt.

| Mỗi ngày | Nội Kình | Minh Tâm | Quy Chân | Hai món +9 | Buổi không có mốc mới | Chuỗi buổi như vậy dài nhất, trung vị / phân vị 90 | Tro kiếm / tiêu |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 phút | ngày 84 | ngày 221 | chưa tới | chưa đủ | 58% | 8 / 10 | 14.019 / 7.320 |
| 20 phút | ngày 44 | ngày 112 | ngày 343 | ngày 234 | 52% | 10 / 11 | 27.893 / 16.449 |
| 40 phút | ngày 23 | ngày 58 | ngày 174 | ngày 119 | 40% | 4 / 5 | 57.068 / 38.196 |
| 60 phút | ngày 16 | ngày 39 | ngày 119 | ngày 81 | 27% | 3 / 4 | 84.954 / 38.241 |
| 40 phút, năm ngày một tuần | ngày 32 | ngày 80 | ngày 241 | ngày 164 | 34% | 5 / 5 | 40.546 / 38.196 |
| 40 phút, bãi đông và luôn hụt cổng | ngày 34 | ngày 86 | ngày 263 | ngày 180 | 49% | 8 / 9 | 38.334 / 38.196 |
| 40 phút, nghỉ từ ngày 31 đến 60 | ngày 23 | ngày 88 | ngày 204 | ngày 149 | 38% | 4 / 5 | 52.186 / 38.196 |

Chạy lại ngày 28/12 trên bản cuối của nhánh `codex/world-open-criteria`, sau khi gộp ba lớp. Chuỗi dài nhất trong cả 20 lượt là 12, 11, 5 và 4 buổi ở bốn nhịp đầu. Bài mô phỏng báo lỗi khi vượt 14, 13, 7 và 6. Mô phỏng giả định một nửa số lần đưa đèn qua trúc thành công, chưa ai đo. Riêng việc sửa mô phỏng cho khớp luật đã đưa nhịp 10 phút từ 62% xuống 61%.

**Đọc ra được gì**

- Người chơi 10 phút không tới Quy Chân trong năm đầu ở cả 20 lượt. Hơn nửa số buổi không có mốc mới. Đây là nhóm cần hỏi đầu tiên.
- Tro còn dư ở mọi nhịp. Ở 60 phút, phần dư hơn một nửa số kiếm được. Tro không vào chợ nên chưa đụng đến giá.
- Nghỉ một tháng làm chậm đúng khoảng một tháng. Không ai mất phần đã có.

<a id="phu-ban"></a>
## Thời gian phụ bản

`pnpm verify:world:dungeons` cho bot đỡ đúng nhịp đánh từng người gác, bốn lượt mỗi hàng. Mọi lượt đều thắng. Bot không do dự và không đọc bảng, vì vậy thời gian của người thật sẽ dài hơn. Số đo là trận đánh, chưa kể đường vào và lúc chờ tổ.

| Phụ bản | Mức | Đồ | Số người | Giây cho từng người gác | Tu vi/giờ | Tro/giờ |
| --- | --- | --- | ---: | --- | ---: | ---: |
| Lò chìm | Truyện | Mới | 1 | 80 · 101 | 877 | 183 |
| Lò chìm | Truyện | Mới | 4 | 76 · 99 | 905 | 188 |
| Lò chìm | Truyện | Đã rèn | 1 | 67 · 86 | 1.022 | 213 |
| Lò chìm | Truyện | Đã rèn | 4 | 65 · 84 | 1.047 | 218 |
| Lò chìm | Hiểm | Mới | 1 | 120 · 152 | 900 | 175 |
| Lò chìm | Hiểm | Mới | 4 | 111 · 142 | 964 | 187 |
| Lò chìm | Hiểm | Đã rèn | 1 | 102 · 129 | 1.049 | 204 |
| Lò chìm | Hiểm | Đã rèn | 4 | 97 · 121 | 1.108 | 215 |
| Điện Vọng Chuông | Truyện | Mới | 1 | 79 · 137 · 112 | 736 | 153 |
| Điện Vọng Chuông | Truyện | Mới | 4 | 73 · 92 · 105 | 882 | 184 |
| Điện Vọng Chuông | Truyện | Đã rèn | 1 | 65 · 114 · 95 | 870 | 181 |
| Điện Vọng Chuông | Truyện | Đã rèn | 4 | 63 · 78 · 89 | 1.020 | 213 |
| Điện Vọng Chuông | Hiểm | Mới | 1 | 114 · 201 · 170 | 764 | 149 |
| Điện Vọng Chuông | Hiểm | Mới | 4 | 106 · 139 · 160 | 906 | 176 |
| Điện Vọng Chuông | Hiểm | Đã rèn | 1 | 98 · 170 · 143 | 894 | 174 |
| Điện Vọng Chuông | Hiểm | Đã rèn | 4 | 90 · 117 · 136 | 1.059 | 206 |

Tuyến săn nhanh nhất cho 1.020 tu vi mỗi giờ. Hàng cao nhất là 1.108, trên tuyến săn 8,6%, còn trong mức 10% của [kế hoạch cân bằng](expansion-balance.md). Tính riêng từng người gác, cao nhất là 1.116, nên bỏ điểm lưu để đánh lại một ải không lời hơn. Đi Điện Vọng Chuông một mình với đồ mới được 741, thấp hơn 27%. Người đi một mình đến đây vì truyện, không phải để cày.

Trong trình duyệt, bài thử `world-fights.mjs` điều khiển bằng bàn phím và hạ đủ năm người gác. Thợ giữ than 70 giây, Bóng lò 89, Người đưa đò 69, Đôi hộ đăng 104, Chủ chuông 107. Nhân vật trong bài thử có đồ của người chơi giữa năm.

<a id="so-truong"></a>
## So các sở trường

`pnpm verify:world:builds --without=stature` so ba sở trường và ba lối đảo với ô để trống, 101 lượt mỗi ô. Bot đôi khi đánh trượt nhưng không mệt. Chỉ nên đọc khoảng cách giữa các cột. Số âm là nhanh hơn ô trống.

| Cảnh | Đồ | Để trống | Tá Lực | Tá Lực ngược | Truy Ảnh | Truy Ảnh ngược | Trấn Lộ | Trấn Lộ ngược |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Bãi đông | +0 | 19,1 giây | 0,9% | 0,3% | 0,1% | −0,3% | −1,3% | 1,6% |
| Bãi đông | +9 | 18,6 giây | 1,3% | 0,6% | 1,8% | 1,8% | −0,5% | −0,1% |
| Bãi đông | +9, có khắc | 18,9 giây | −1,7% | −1,4% | 0,7% | −0,2% | −2,0% | −0,6% |
| Thạch Vệ | +0 | 61,6 giây | 0,1% | 0,5% | 0,0% | 0,0% | 0,0% | 0,0% |
| Thạch Vệ | +9 | 59,4 giây | 0,1% | 0,1% | 0,0% | 0,0% | 0,0% | 0,0% |
| Thạch Vệ | +9, có khắc | 59,4 giây | 0,1% | 0,1% | 0,0% | 0,0% | 0,0% | 0,0% |
| Băng hẹp | +0 | 20,1 giây | −2,2% | 0,6% | −1,3% | −0,9% | 0,0% | 0,0% |
| Băng hẹp | +9 | 19,3 giây | −0,9% | 2,0% | −0,7% | −0,7% | 0,0% | 0,0% |
| Băng hẹp | +9, có khắc | 19,3 giây | −0,9% | 2,0% | −0,7% | −0,7% | 0,0% | 0,0% |
| Hai đầu đường | +0 | 10,6 giây | 0,0% | 0,0% | −0,6% | −1,6% | 0,0% | 0,0% |
| Hai đầu đường | +9 | 10,2 giây | −0,3% | 0,0% | 1,0% | 0,3% | 0,0% | −2,4% |
| Hai đầu đường | +9, có khắc | 10,4 giây | −0,8% | 0,3% | 0,2% | −1,1% | 0,8% | −4,2% |

Không bộ nào nhanh nhất ở mọi cảnh và không ai bị ép chọn. Mặt trái là mức chênh nhỏ, hầu hết dưới 2,5%, nên khó cảm thấy trong lúc đánh. Trấn Lộ không kích lần nào ở Băng hẹp. Lên +9 cả hai món rút ngắn trận Thạch Vệ 3,6%.

<a id="trinh-duyet"></a>
## Những gì đã có bài kiểm tra trong trình duyệt

Tất cả chạy trên Chromium hoặc WebKit của máy tính, màn hình cảm ứng được giả lập. Trên GitHub chỉ chạy `pnpm verify:world` với tải bằng 0 và `pnpm verify:world:restore`, bài sau thử cả việc bản đang phát hành mở dữ liệu của bản mới. Các bài còn lại chạy tay tại máy, từng bài một.

| Phần | Bài kiểm tra |
| --- | --- |
| Võ cảnh | `world-realms` |
| Lò rèn, xem trước và nâng món | `world-craft`, giá và nút xác nhận cùng nằm trong màn 568×320 cả sau khi xoay |
| Sở trường: bài bằng đòn thật, đưa đèn qua trúc, đi thử, cầu hẹp, người lái đò | `world-arts`, `world-depth` |
| Đồ bày, vân kiếm, huy hiệu, tư thế trên thú | `world-looks` |
| Tự săn, chạm để dừng, tổng kết chuyến | `world-hunt` |
| Thú cưỡi và đường qua hồ | `world-pets` |
| Phụ bản, tổ công khai, năm người gác | `world-runs`, `world-fights` |
| Bang, chặn, báo cáo | `world-guild` |
| Đấu tay đôi, cờ PvP | `world-versus`, `world-bouts` cho trận khác lớp |
| Chiến bang từ ghi danh tới kết quả | `world-war`, năm cửa sổ, hẹn, nhận lời, đăng ký, thay người và bỏ cuộc đều qua trang. Giờ hẹn được rút ngắn trong máy chủ thử |
| Chợ, trao tay, đồ trang trí | `world-market` |
| Truyền dạy | `world-teaching` |
| Hồi tưởng, bến nhà | `world-heritage` |
| Đăng nhập, liên kết, thu hồi thiết bị | `world-identity`, với máy cấp danh tính giả lập. Bấm nút tạo hai lần và làm mất câu trả lời, chỉ có một kiếm sĩ được tạo |
| Xoay màn hình, cần di chuyển, chặn thiết bị cũ | `world-mobile`, `world-resume`. Có khóa ngang được chấp nhận, tai thỏ bốn phía và bàn phím ảo trên sáu ô nhập, tất cả là giả lập |
| Bố cục và so hình ảnh với sân hồ | `world-pages`, `world-compare`, `world-layout`. `world-compare` còn mở cùng các trang trong bản đang chạy thật khi tắt mọi cờ và báo lỗi nếu có gì khác ngoài phần đã duyệt |
| Máy yếu | `world-weak`, bằng cách làm chậm bộ xử lý của máy tính |
| Phím đã đổi, tay cầm, giảm chuyển động, lời nhắn khi thủ lĩnh cảnh báo | `world-access`, tay cầm là giả lập. Khi có thủ lĩnh ở gần, lời nhắn bỏ nền tối để thấy được vùng sắp bị đánh. Trên màn nhỏ chữ vẫn có thể nằm trên một phần vùng ấy, bài thử chặn ở mức 30% |
| Chọn lớp, Võ phu, Trận sư | `world-calling`, `world-fist`, `world-seal` |
| Đường chơi cũ | `world-title`, `world-journey`, `world-gate`, `world-path`, `world-boarding`, `world-guide`, `world-salute`, `world-loadout`, `world-bamboo` |

`world-pages` qua hết 20 cỡ màn giả lập trên mã ngày 28/12. `world-weak` giữ 60 khung hình mỗi giây khi làm chậm bộ xử lý 4 và 6 lần, cả khi tắt lẫn bật phần mở rộng. Chậm 20 lần thì còn 24–60. Phép đo này không làm chậm chip đồ họa và không nói gì về máy nóng lên.

<a id="tung-nhom"></a>
## Máy chơi thử từng nhóm trước khi mở

**Đây là chương trình, không phải người.** Ngày 30 và 31/12/2026, trên một máy Windows có card đồ họa, Chromium không cửa sổ, lúc máy đang bận việc khác. Chương trình không do dự, không đọc nhầm và không chán. Nó cho biết đường có thông, chữ có đủ và nút có dẫn tới thứ đang đóng hay không. Nó không cho biết ai có muốn đi con đường đó.

Mỗi nhóm được thử với đúng bộ cờ ở mục [Mở nhóm](operations.md#mo-nhom), không phải với mọi cờ.

**Người mới gặp nhóm này lúc nào.** Mục Việc kế được đọc ở từng mốc tu vi, với bộ cờ của nhóm so với bộ của nhóm trước.

| Nhóm | Dòng đầu tiên trong Việc kế | Từ tu vi |
| --- | --- | ---: |
| Truyện và dẫn đường | I · Bấc đèn không tắt | 0 |
| Truyền dạy, bến nhà, lời truyền | Tự giải Đón kiếm, ở hình nhân | 180 |
| Phụ bản | V · Lời thề của đá, rồi Điện Vọng Chuông | 700 |
| Sở trường | Học Luyện khí, Đưa đèn qua trúc | 12.600 |
| Thú và tự săn | Cáo trúc | 260 |
| Ải săn, ba thủ lĩnh, khe nứt... | Vực Rồng | 2.500 |

Ải săn, tự săn, khe nứt, bảng, việc trong ngày và cổng Tháp không có dòng nào trong Việc kế. Người chơi chỉ gặp chúng ở nút tại Bến, ở trang Đồng hành, ở bản đồ và ở sảnh.

**Chương I bằng tay, từ một kiếm sĩ mới** (`world-tale.mjs`). Chỉ đi theo dòng chỉ đường trên màn hình và bấm nút của nơi tới. Số giây tính từ lúc vào thế giới, lượt nhanh nhất và lượt lâu nhất.

| Mốc | 1280×720, tiếng Việt | 844×390, tiếng Anh |
| --- | ---: | ---: |
| Nhận chuyện của Bà Tầm | 2 | 2 |
| Thắp bia đá | 14–15 | 14–15 |
| Tới bãi trúc 6 | 28–29 | 29 |
| Đủ một cây tre trúng quái và ba bấc | 33–331 | 33–323 |
| Về tới Bến | 64–363 | 63–362 |
| Trả lời xong, hết chương | 64–363 | 65–364 |
| Số lần gục | 0–1 | 0–1 |

Bốn lượt tiếng Việt và ba lượt tiếng Anh, hết chương sau 64, 65, 67, 223, 242, 363 và 364 giây. Mọi khác biệt nằm ở cây tre phải đổ trúng quái. Cây đầu trúng thì xong bãi trong 5 giây. Cây đầu trượt thì cả bãi bị hạ trước khi có cây khác để chém, rồi phải đứng chờ khoảng 70 giây cho quái về. Lượt được ghi kỹ nhất trượt hai lần liền và chờ hai lần như thế. Hai lượt lâu nhất còn gục một lần. Người thật có thể gặp đúng chuyện này trong mười phút đầu. Chưa đổi con số nào, vì thời gian nghỉ của bãi và sức quái thuộc bước cân bằng.

**Mọi trang mở được** (`world-reach.mjs`). Chương trình bấm lần lượt các nút của mọi trang và mục con, trừ nút rời thế giới. Mỗi người còn từ 2 tới 11 nút thấy mà không bấm lại được, vì việc trước đó đã đổi trang: nơi đã ghim rồi, hoặc đang chờ nhóm vào phụ bản. Người mới có 0 tu vi, người giữa đường 9.000, người đi xa 60.000.

| Nhóm | Ai | Số trang, máy tính tiếng Việt | Số trang, điện thoại tiếng Anh |
| --- | --- | ---: | ---: |
| Nền | mới / giữa đường | 20 / 21 | 20 / 21 |
| Truyện | mới / giữa đường | 23 / 23 | 23 / 23 |
| Truyền dạy | mới / giữa đường | 24 / 24 | 24 / 24 |
| Phụ bản | giữa đường / đi xa | 25 / 25 | 25 / 25 |
| Sở trường | giữa đường / đi xa | 26 / 26 | 26 / 26 |
| Thú | giữa đường / đi xa | 28 / 28 | 28 / 28 |
| Ải săn | mới / giữa đường / đi xa | 30 / 30 / 30 | 30 / 30 / 30 |

Không nút nào dẫn tới trang đang nghỉ, không dòng nào nói về bang, chợ hay tranh đèn, không chữ nào bị cắt, bản tiếng Anh không sót chữ Việt ngoài tên riêng.

Lượt đầu chỉ dò ba thứ đó. Ngày 31/12 chương trình dò thêm phụ bản, sở trường, thú, tự săn và ải săn ở những nhóm chưa mở chúng, trên nền và truyện ở cả hai cỡ, trên truyền dạy, phụ bản và sở trường ở máy tính bằng tiếng Việt. Nó tìm ra câu về thú ở trang Võ Đài. Bản tiếng Anh của ba nhóm sau chưa được dò với danh sách từ mới.

**Bài của từng nhóm với bộ cờ của nó** (`world-open.mjs`)

| Nhóm | Bài | Kết quả |
| --- | --- | --- |
| Nền | `journey` 524 giây, `path` 317, `wardrobe` 99, `calling` 52, `loadout` 33, `guide` 13 | đạt |
| Truyện | `gate` 221, `boarding` 39, `switch` 24, `visit` 20 | đạt |
| Truyền dạy | `heritage` 39, `teaching` 30 | đạt |
| Phụ bản | `fights` 215, `runs` 32, `recovery` 21, `dungeons` 12 | đạt |
| Sở trường | `depth` 186, `arts` 92 | đạt |
| Sở trường | `builds` 123 | **chưa đạt** ở nét Lưỡi rộng (E12), chờ chủ dự án quyết |
| Thú | `pets` 61, `hunt` 41 | đạt |
| Ải săn | `tower-gate` 426, `ladders` 397, `dungeons` 272, `hunt-rooms` 215, `lords` 183, `rift` 171, `boards` 51, `hunts` 39 | đạt |
| Ải săn | `years` 68 | **chưa đạt**: nhịp 10 phút có 25 buổi liền không có mốc mới, giới hạn 14. Mã trên `main` và bộ `all` cho cùng con số |

Sau lượt này, bản cân bằng lại (#296) sửa `world-years` để vào đúng cửa ba thủ lĩnh và lệnh đó đạt. `world-builds.mjs --without=stature` còn đỏ ở nét Nhẹ chân. Cả hai nhóm đã mở ngày 31/12.

**Những gì hỏng khi chỉ mở một phần, đã sửa**

- Truyện dẫn tới chương V và VI trong khi phụ bản còn đóng. Giờ truyện nghỉ và trang nói lý do.
- Hồi tưởng, công của áo ngọc và khuôn vân đòi việc chỉ làm được trong phụ bản. Giờ chúng chờ tới khi phụ bản mở.
- Bảng xếp hạng có mục Võ cảnh chỉ để nói máy chủ chưa mở. Giờ không có mục ấy.
- Trang Võ Đài, trang xóa kiếm sĩ và trang Hồi tưởng nhắc tới bang và chợ. Giờ chỉ nhắc khi hai thứ đó mở.
- Lời nhắn bảo mở Ô II, còn lò rèn lại mở ở mục Trang bị. Giờ sách mở đúng trang có việc kế tiếp, kể cả khi món kế tiếp là mực.
- Khi còn chờ bạn, nút ở thuyền ghi Sang Băng Hồ nhưng lại mở trang nhóm. Giờ ghi Tập hợp nhóm.
- Hồi tưởng có mục Kỷ lục về Chủ chuông trong khi phụ bản còn đóng. Giờ mục ấy đợi phụ bản.
- Bà Tầm đứng trước tâm bến gần năm mét. Ai đi đường về và dừng ngay cạnh bà lại thấy nút Thợ Lâm. Giờ đứng quanh bà trong ba mét là gặp bà, kể cả phía lò rèn, và người mà truyện đang chờ luôn được gọi trước.
- Ở Bến, nút đầu tiên của người mới là Lò rèn, nơi họ chưa làm được gì. Giờ là Bà Tầm cho tới khi họ theo truyện.
- Yên thêu được bày làm đồ trang trí trong khi thú còn đóng. Giờ nó đợi thú. Ai học nghề hoặc đã có một cái thì thấy dòng ghi thú chưa mở.
- Trang Võ Đài nói thú không tính trong trận khi chưa ai có thú. Giờ chỉ nói sau khi thú mở.

**Đường về và bản sao lưu.** `world-back.mjs` mở, đóng rồi mở lại từng nhóm với mười ba kiếm sĩ đang dở việc: cả bảy nhóm đạt. Trong đó có hai người giữa một trận Võ Đài. Hai tài khoản có mã khôi phục và hồ sơ Tháp, một có kiếm sĩ và một chưa, giữ nguyên mọi dòng sau khi đóng nền rồi mở lại. Mỗi người thử lại nội dung đã đóng ngay tại chỗ vừa dùng nó, và máy chủ phải từ chối bằng đúng câu của việc đó. Để thử chính bài này, một bản sao cố ý không đóng nhóm nào: nó báo sai ở cả mười ba người. Chỉ nền thêm bảng và chỉ mục, sáu nhóm kia không đổi gì trong CSDL. `world-restore.mjs` chép dữ liệu qua lại với bản `1e6b7e83` và mở lại bằng ba bộ cờ: không lệch một dòng nào.

**Chưa biết**

- Người thật có hiểu vì sao truyện dừng ở chương V trong lúc nhóm 3 chưa mở hay không.
- Có ai nhận ra ải săn, khe nứt và việc trong ngày khi Việc kế không nhắc tới chúng hay không.
- iPhone và Android thật, tay cầm, mạng di động. Điện thoại ở đây là cửa sổ cảm ứng giả lập.
- Chương II tới VI chưa được chơi bằng tay từ đầu tới cuối. Từng khúc của chúng có bài riêng (`journey`, `path`, `gate`, `boarding`, `fights`), bắt đầu từ kiếm sĩ dựng sẵn.

<a id="cau-hoi"></a>
## Câu hỏi còn thiếu trong phiếu thử

Phiếu 12 người trong [operations.md](operations.md#nguoi-choi) chỉ hỏi về hai tuyến săn, hai nhánh kiếm và ngày trở lại của bản đầu. Phiếu `pnpm verify:world:study` có thêm võ cảnh, mức rèn, phút tự săn và việc kế, nhưng không hỏi lý do. Hỏi thêm những câu sau, ghi lựa chọn ngắn, không ghi tên hoặc nguyên văn.

**Võ cảnh**

1. Bạn đang ở cảnh nào và cần gì để qua cửa? Ghi đúng hoặc sai sau một lần mở Nhật ký.
2. Lần đầu không qua bài phá cảnh, bạn vướng ở đâu? Không hiểu yêu cầu, không kịp tay, không tìm thấy chỗ, hay lỗi máy.
3. Từ lúc đủ tu vi tới lúc qua cửa mất mấy buổi? Có buổi nào bạn định đi mà bỏ không?

**Lò rèn**

1. Trước khi bấm Nâng, bạn đoán món sẽ mạnh thêm bao nhiêu? So với số hiện sau khi nâng.
2. Bạn thiếu gì lâu nhất? Tro, tinh thạch, phôi, tu vi, hay không biết thiếu gì.
3. Có lần nào nâng xong bạn tiếc không? Vì sao?

**Tự săn**

1. Vì sao chuyến vừa rồi dừng? Ghi đúng hoặc sai so với bảng tổng kết.
2. Bạn có biết hôm nay còn bao nhiêu lượt tự săn không?
3. Nếu bỏ tự săn một ngày, bạn có thấy mình thua thiệt không?
4. Khi tự chơi tay, bạn có lần nào bị người đang tự săn chiếm bãi không?

**Phụ bản**

1. Bạn thua người gác nào, mấy lần, và cách qua là gì?
2. Bạn chọn Truyện hay Hiểm, và có đổi lại không?
3. Đi tổ hay đi một mình? Nếu một mình, vì thích hay vì không tìm được ai? Ghi số giây chờ.
4. Trong tổ, bạn có biết phần việc của mình không?

**Bang**

1. Bạn vào bang bằng cách nào, hay vì sao chưa vào?
2. Tuần này bạn góp công trình nào và có thấy nó đổi gì ở bến không?
3. Bạn hiểu cách ghi danh chiến bang không? Nếu không tham gia, vì giờ giấc, vì sợ thua hay vì thiếu người?

**Chợ**

1. Bán một lô 100 đồng, bạn nhận về bao nhiêu? Đáp án đúng là 95, và 2 đồng phí đăng đã trả trước.
2. Bạn định giá theo đâu? Giá gần đây, tự ước lượng, hỏi người khác, hay không biết.
3. Có lúc nào bạn không biết đồng hoặc hàng của mình đang ở đâu không?
4. Bạn có tin rằng tin đã hết hạn sẽ trả đủ hàng không?

<a id="quyet-dinh"></a>
## Quyết định tạm thời

**Giữ** là dùng nguyên luật hiện tại cho lượt thử đầu. **Sửa** là có lỗi đã thấy, cần xử lý trước khi mời người. **Chưa bật** là giữ cờ tắt tới khi đủ điều kiện ở cột cuối. Từ 31/12/2026 trang thật mở nền và cả sáu nhóm của [Mở nhóm](operations.md#mo-nhom), trước đó từ 28/12 chỉ có `realm,classes`. `ranked`, `season`, `guild` và `market` còn đóng. Xem lại từng dòng khi có phiếu của người thật.

| Tính năng | Quyết định | Lý do | Xem lại khi |
| --- | --- | --- | --- |
| Võ cảnh và bài phá cảnh | Giữ | Không buổi nào thiếu việc kế trong mô phỏng. Cửa không xét mức rèn | Trên 20% người đã thử một cửa vẫn chưa qua sau hai buổi, hoặc nhóm 10 phút thấy năm đầu quá dài |
| Lớp nhân vật | Đã bật | Chủ dự án quyết định mở trước khi có người thật thử. Cân bằng mới đo bằng chương trình | Có người thật đầu tiên của từng lớp, hoặc một lớp bị bỏ hẳn |
| Truyện | Giữ | Phần thưởng nhận một lần, bỏ qua được, không chặn đường cày | Có ai không nói được chương đang ở đâu |
| Sở trường và khắc | Sửa | Không lối nào vượt trội, nhưng Trấn Lộ không kích ở Băng hẹp và mức chênh khó thấy. Cần nói rõ Trấn Lộ hợp cảnh nào | Đã sửa lời chỉ dẫn. Hỏi 12 người có tự chọn được không |
| Lò rèn và nghề | Giữ | +9 đúng giới hạn sức mạnh, không có rủi ro mất món. Tro dư để dành cho đồ trang trí | Có số buổi bị thiếu nguyên liệu của người thật |
| Tự săn | Giữ | Hạn mức 360 tu vi trong 24 giờ, công mỗi quái bằng 60% chơi tay. Không nới hạn mức | Đo được tỷ lệ 45–65% trên cùng bãi, hoặc người chơi tay chờ bãi lâu hơn 10% |
| Thú và bạn đồng hành | Giữ | Đi nhanh hơn, không thêm sức mạnh | Thử trên điện thoại thật có tụt khung hình |
| Lò chìm và Điện Vọng Chuông | Giữ | Bốn lượt mỗi hàng đều thắng, thu nhập trong mức 10%. Đi một mình được | Quá nửa số người bỏ ở cùng một người gác |
| Bang và công trình | Giữ | Không cho chỉ số. Quyền và lời mời đã có bài thử | Có báo cáo đầu tiên về quấy rối, hoặc bang không ai góp |
| Đấu tay đôi | Giữ | Bộ chuẩn như nhau, tự nguyện. `world-matches.mjs` vẫn báo chưa đủ số liệu | Có 30 trận tính được giữa hai lối khác nhau |
| Chiến bang và tranh đèn | Chưa bật | Chỉ có một trận bốn cửa sổ do chương trình điều khiển. Chưa biết hai bang thật có hẹn được cùng giờ không | Có hai bang thật và một trận thử có người theo dõi |
| Chợ bến, gồm đơn thợ, trao tay, mua ngay, đấu giá | Chưa bật | Sổ khớp trong bài thử, nhưng chưa ai mua bán, chưa đặt lịch đối soát hằng ngày. Còn tiền hoặc hàng đang treo thì không lùi phiên bản được | Đã đặt lịch `world-audit.mjs` có báo động, đã phục hồi thử ngoài máy, và đăng nhập thật hoạt động |
| Truyền dạy | Giữ | Kiếm mượn không theo người học ra ngoài, không cho sức mạnh | Người dạy bỏ sau lần đầu |
| Hồi tưởng và bến nhà | Giữ | Chỉ thay cảnh và đồ trang trí | Có số người dùng lại sau tuần đầu |
| Đăng nhập và liên kết | Đã bật | Mở từ 31/12, trước đó chờ vì mới thử với máy cấp danh tính giả lập. Khách vẫn chơi được đủ sức mạnh | Có lỗi khi người thật bỏ dở hoặc đổi trình duyệt |
| HUD trên màn nhỏ | Giữ | Hai chỗ che ghi ở trên đã hết trên 20 cỡ màn giả lập. Chưa cầm thử máy nào | Có người chơi trên điện thoại nhỏ và nút hệ thống che HUD |
| Phụ bản tám người | Chưa bật | Cần nâng số chỗ mỗi vùng trước, mà chưa có số đo tải | E33 đạt |

**Bốn chỗ mỗi vùng vẫn giữ nguyên.** Không có số nào trong trang này cho phép nâng giới hạn.

## Khi có lượt thử đầu tiên

Thêm một phần mới theo phiên bản, giữ nguyên các bảng mô phỏng ở trên. Ghi số người bắt đầu, số người bỏ dở và số ô trống. Không gộp số của người với số của chương trình. Chỉ điền ngày 7, 30, 90 và 180 khi ngày đó đã tới với chính người ấy.
