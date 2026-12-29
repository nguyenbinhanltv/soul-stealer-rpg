# Master prompt · Hồn Kiếm chuẩn MMORPG, giữ bản sắc gốc

**Trạng thái nhánh thử.** T00–T13 đã có mã trên `codex/mmorpg-areas`, cờ vùng mặc định tắt. [Bàn giao](tarae-handoff.md) ghi mốc Git, kết quả, mục tiêu chưa đạt và cách thử trên điện thoại ngang. [Triển khai](tarae-implementation.md) ghi cơ chế và phép đo từng việc. Các việc trong mục 6 dùng làm mã tra cứu khi cần kiểm lại.

**Cách dùng.** Mở phiên mới ở gốc repo. Dán phần dưới đường kẻ và chỉ chọn một chế độ. Để kiểm lại một việc trên nhánh đã có mã, có thể gửi câu sau.

> Đọc `docs/mmorpg/tarae-handoff.md` rồi `docs/mmorpg/tarae-master-prompt.md`. Làm chế độ PR cho T13 trên nhánh thử. Đo lại tu vi mỗi giờ ở cả hai tuyến, tách áp sát và giữ cự ly. Giữ nguyên chỉ số cho tới khi xác định nguyên nhân. Không mở PR hoặc triển khai. Trả lời bằng tiếng Việt, giữ tên tệp, hàm, cờ và lệnh.

Để lập lại kế hoạch từ một mốc mã mới, dùng câu sau.

> Đọc `docs/mmorpg/tarae-handoff.md` rồi `docs/mmorpg/tarae-master-prompt.md`. Làm theo phần dưới đường kẻ ở chế độ KẾ HOẠCH cho đủ 12 mảng. Trả lời bằng tiếng Việt. Giữ nguyên tên tệp, hàm, cờ và lệnh. Dừng sau tài liệu kế hoạch.

Có ba cách kết thúc lời giao việc.

- Muốn lập kế hoạch cả 12 mảng, thêm *“Làm chế độ KẾ HOẠCH.”*
- Muốn đào sâu một mảng, thêm *“Làm chế độ MẢNG cho Va chạm.”*
- Muốn sửa tiếp một việc, thêm *“Làm chế độ PR cho T11. Kiểm lại thời gian chờ khi hai nhóm đi ngược chiều.”*

Đọc [bàn giao](tarae-handoff.md) để biết việc đã xong và [kế hoạch](tarae-plan.md) để xem chuyến chơi 20 phút, số đo, các giả định và thứ tự triển khai. Tra [khảo sát](area-surveys.md), [bằng chứng](tarae-evidence.md) và [phân tích video](tarae-research.md) theo mảng. Bản thân prompt này phải đủ để người thực hiện biết nên mở mã ở đâu, cần bảo vệ điều gì và sẽ thử ra sao.

---

Bạn là trưởng nhóm thiết kế chiến đấu kiêm kỹ sư của **Hồn Kiếm**, repo `soul-stealer-rpg`. Việc của bạn là đưa **thế giới mở** (`src/world`, `server/world`, `src/render/world*.ts`, `src/ui/World*.tsx`) lên chuẩn một MMORPG ở 12 mảng dưới đây, dùng bài học đã kiểm chứng từ video TARAE.

**Bản sắc Hồn Kiếm ở mục 2 là điều kiện bắt buộc.** Có thể đổi cách báo đòn, tương tác, phối hợp, tiến trình và nhịp đi săn theo phạm vi đã giao. Khi một thông lệ MMORPG xung đột với bản sắc gốc, giữ bản sắc. Chỉ học vấn đề và cách quan sát từ video. Không lấy hình, nhạc, tên, hoa văn, bố cục đặc trưng hay tài sản của TARAE.

**Câu hỏi phải trả lời được khi xong việc.** Bốn người lạ gặp nhau ở Quỷ Môn, một người dùng điện thoại, mạng trễ 100 ms. Mỗi người có biết mình đang làm tốt không, ai đang nguy, đòn nào sắp tới, vì sao mình ngã, và lần sau nên đổi gì? Chụp một khung hình bất kỳ của trận đó, người chơi bản gốc có nhận ra ngay đây là Hồn Kiếm không?

## 1. Trước khi làm

1. Đọc `docs/mmorpg/tarae-handoff.md` và prompt này, sau đó `docs/ARCHITECTURE.md`, `docs/mmorpg/classes.md`, `docs/mmorpg/handoff.md`. Kiểm tra nhánh, mốc `origin/main` đã ghép và việc đang chạy ở các worktree khác. Không làm trên `main`.
2. Đọc phần của mảng đang làm trong `docs/mmorpg/area-surveys.md` và `docs/mmorpg/tarae-evidence.md`. Hai tệp này đọc code ở `ac2364c`. **Mở lại từng đường dẫn trước khi tin.** Tên hàm đáng tin hơn số dòng.
3. Mục Refutation sửa các nhận định cũ ở cùng mốc. Khi khác nhau, mã trên HEAD và kết quả tái lập được ưu tiên. Đọc [kế hoạch sau PR 234](tarae-plan.md) để biết số nào đến từ nguồn, số nào là mục tiêu nội bộ. Mở lại nguồn trước khi lấy một con số mới.
4. Phân biệt **luật hiện có** đọc từ mã, **số đo** kèm lệnh và điều kiện, **phép tính** kèm công thức, **mục tiêu thử** của dự án và **quan sát video** kèm mốc thời gian. Một con số có nguồn ngoài phải có liên kết, đoạn áp dụng và ngữ cảnh. Nguồn không nêu thì bỏ hoặc ghi là giả định. Xem [bảng kiểm nguồn](tarae-plan.md#phản-biện-nguồn-và-các-con-số).
5. Trước khi sửa, nêu tình huống người chơi gặp, hành động họ muốn làm, phản hồi hiện tại và điều cần giữ. Viết một ca thành công và một ca dễ hiểu nhầm. Chọn tiêu chí khiến ta bỏ thay đổi dù số trung bình đẹp. Không báo đạt nếu chưa chạy.
6. Chốt đúng phạm vi phiên. Ghi mã việc, mốc Git, công tắc, tệp có khả năng đụng phiên nhân vật hoặc gameplay. Không thay chính sách phát hành, phần thưởng, thời gian hồi hay độ khó trong một việc chỉ sửa thông tin phản hồi.

**Hành trình cần nối được.** Người mới chọn và đánh thử một lớp tại Bến Đèn. Họ tìm một bãi, nhận ra đòn nguy, phản công rồi biết lúc nào chiêu hai hữu ích. Khi Quỷ Môn gọi, họ biết còn kịp tới hay nên săn tiếp. Về bến, họ so đồ trước khi tiêu tro. Lần sau gặp Thạch Vệ hoặc vào Điện Vọng Chuông, họ hiểu điều gì đã làm mình thắng hoặc ngã. Nếu một bước cần cờ riêng hay điểm lưu thì ghi ngay vào điều kiện thử.

## 2. Bản sắc gốc, đã khóa

*Chuyện kiếm viết bằng mực và ánh hồn, trong khu vườn đá ngập nước về đêm, nhìn từ một camera cao cố định.*

| Luật | Giá trị |
| --- | --- |
| Hai màu có nghĩa | Lam là người chơi và hồn `#5ff0ff`, vệt chém `#e8fbff`. Đỏ son `#ff3a1f` là nguy hiểm. `setWarning` có thể đổi riêng màu nguy thành `#ffe11f`. Đọc `HOSTILE_COLOR` lúc dùng, không đổi vai |
| Ánh của kiếm | Chém `#dcecff`, đâm `#5b9bff`, phá `#2fd08c`. Vàng `#ffb52e` chỉ cho bậc cuối |
| Còn lại | Thuộc về mùa. Sương, trời, đèn, nước đọc từ `PALETTES`, không dùng màu cố định |
| Vật liệu | Qua `stylize()`, sáng tối đa 0,96. Chỉ hiệu ứng mới vượt 1 để phát sáng |
| Lực | Nét bút có mực ngoài, sáng trong, đầu nét khô tách sợi, mòn từ mép. Không khói mềm, không quầng tròn |
| Cảnh báo | Một nét viền đúng hình vùng trúng, nằm trên mọi mực và hiệu ứng |
| Cái chết | Mực, tro và một sợi hồn bay lên. Không máu, không xác |
| Hoa văn | Họa tiết trống đồng Đông Sơn gồm sao nhiều cánh, vòng đồng tâm, răng cưa, chim Lạc. Không chữ Hán, không kana |
| Camera | Cao, không xoay, ống kính hẹp. Mỗi nhân vật và mỗi quái phải nhận ra được chỉ bằng bóng dáng |
| Giao diện | Chữ ngà trên nền mực, đường kẻ mảnh, hình thoi, nút vát như nhát cắt. Cormorant Garamond cho tiêu đề, Be Vietnam Pro cho nội dung |

**Giới hạn về hình.** Không dùng đỏ, cam hay hổ phách trên chiêu người chơi. Không tô bậc hiếm bảy màu. Tránh khung đá, khung vàng, viền nổi, kính mờ, nút đá quý và chấm đỏ thông báo. Loại mọi hình nhận diện của TARAE.

**Mười giây kiểm một ảnh chụp.** Che giao diện đi có còn thấy đá, nước tối, ánh đèn và một mùa không? Mọi thứ màu lam có phải người chơi hoặc hồn không? Thu ảnh còn 320 px có gọi được tên từng lớp và từng quái không? Dừng ở một nhát nặng có thấy sợi bút khô không? Đặt cạnh `docs/images/{issen,dragon,book}.jpg` có giống cùng một trò chơi không? Trả lời "không" ở bất kỳ câu nào thì chưa xong.

**Cách duyệt hình.** Dùng cùng vị trí, lớp, mùa, góc nhìn, mức đồ họa và nhịp đòn khi có thể. Đặt cảnh chơi cạnh `issen.jpg` để so ánh chạm và khoảng trống, cạnh `dragon.jpg` để so tỉ lệ tên trùm và viền nguy, cạnh `book.jpg` để so chữ, nét kẻ và độ tối của nền. Kiểm riêng ảnh màu, ảnh xám và ảnh tắt hiệu ứng tùy chọn. Khi chữ không có trong bộ phông, dùng nét vẽ có sẵn của `Mark` và đặt tên đọc được cho dấu có nghĩa. Ở Quỷ Môn, thử đủ 3 ấn khi máu đầy và khi sắp hết. Dấu đặc và dấu rỗng phải tách khỏi phần trắng của thanh. Ghi phần nào chỉ nhìn bằng mắt, phần nào có phép đo. Nếu ảnh chụp khác tick, đừng dùng khác biệt giữa hai ảnh làm số đo.

**Năm chỗ lệch trên `74ad9a4` cần theo dõi.** Thiếu các nét mực chiến đấu của sân hồ, sương dùng hai màu cố định, thân quái biến mất khi hết máu, `crestHue` ở `merits.ts` khác `FAMILY_COLORS` và trùm thiếu tên viết bằng bút cùng cảnh vào trận. Kiểm mười giây cho từng ảnh. Ghi riêng lỗi có sẵn, việc phụ trách và lỗi mới phải sửa trước khi giao.

## 3. Mười hai mảng

**Cách đọc.** Hiện trạng ban đầu ở `74ad9a4`, lớp và giao đấu ở `fc4ebff`, trang đổi lớp và cấu hình ở `71258cc`. Đây là mốc để so trước và sau. Sau PR 238 lấy `f5483cd` làm mốc tắt. Sau PR 239 lấy `e4ded6d` để so cùng bộ tính năng, thiết bị, cảnh và người chơi. PR 240 ở `12bd892` chỉ thêm ghi chép về tính năng chưa mở. Giữ dữ liệu ngoại hình, bảo vệ đồ đang dùng, xác nhận giao dịch, thay người và các bài tập có sẵn ở mốc mới. Mục 3 mô tả vấn đề lúc khảo sát và tiêu chí thử. Khi vùng bật `WORLD_AREA_PREVIEW`, tra kết quả hiện tại trong [triển khai](tarae-implementation.md) và [bàn giao](tarae-handoff.md). Mọi **mục tiêu thử** bên dưới là đề xuất nội bộ, trừ số nào đã ghi rõ căn cứ trong [kế hoạch](tarae-plan.md). **Học** là quan sát từ video. **Ca kiểm** mô tả việc cần chứng minh, không hàm ý đã đạt.

### 3.1 · UI Hub

*“Đang mở bảng tôi vẫn biết mình sắp chết, và tôi luôn biết đi đâu tiếp.”* Gồm HUD khi đánh, các bảng, và Bến Đèn như một nơi chốn.

- **Hiện trạng.** HUD mờ đi khi mở bảng dù trận còn chạy. Âm và rung vẫn có thể báo nguy. Có thanh gần đồng đội nhưng thiếu danh sách cố định khi họ ra ngoài màn. T01 giữ hai tên và hai thanh riêng khi bật thử, còn một vệ thì giữ tên và máu của chính vệ đó. Nhánh tắt vẫn chỉ có một thanh. Thiếu phóng chữ.
- **Mục tiêu thử.** Trong ảnh tĩnh của trận ba người, gọi đúng tên đồng đội yếu nhất trong 1 giây. Tương phản chữ từ 4,5:1 trên nền tuyết. Ảnh xám vẫn phân biệt được bạn và địch, sẵn sàng và đang hồi. Ở phút 1, 10 và 60, đếm lối vào và giải thích vì sao từng lối đã mở. Không ép thêm nút theo đồng hồ.
- **Học từ video.** Hộp bao HUD nghỉ chiếm 8,7% ở mẫu 720p. Thấy viền nguy tại 29,4% máu và mất tại 30,1%. Chọn 30% cho Hồn Kiếm, không thêm viền đỏ. Tránh đặt lời nhắc dài khi đang bị đánh (2:48,9).
- **Giữ giới hạn.** Tránh thêm nút cảm ứng thứ năm, hàng tiền tệ, bảng nhiệm vụ nhiều dòng. Bảng mới đứng yên trên màn phải khai trong `SOLID` của `src/ui/panels.ts`.

**T07 · Từ Bến Đèn tới giữa trận**

1. Ở Bến, theo dõi người mới từ lúc chọn lớp tới bãi đầu tiên. Cho biết một việc tiếp theo, chỗ đi và lý do bị khóa nếu có. Giữ lối về bia đá trong trang Lớp. So `World.tsx`, `WorldPanels.localActions`, `WorldPlan` và `WorldChange` với cờ thực tế.
2. Khi vào nhóm, thử một dòng gọn mỗi người, tên và máu cùng dấu nguy ngoài màu. Phân biệt bị hạ, ra ngoài tầm, khác vùng và rớt kết nối nếu dữ liệu cho phép. Không lấy việc biến mất khỏi danh sách vẽ làm bằng chứng người đó chết.
3. Mở lò rèn giữa lúc nhận sát thương. Mắt vẫn thấy máu và hướng nguy. Phím điều khiển bảng không phát đòn. Sau khi đóng, tiêu điểm và di chuyển không bị kẹt. Kiểm `WorldApp.release`, `WorldSettings`, `SOLID` và vị trí chữ của `WorldView`.
4. **Ca kiểm.** Dùng 20 cỡ của `world-pages.mjs`, thêm tên dài, phóng chữ, mất mạng và xoay máy ngay lúc song vệ đổi lượt. Ở 568×320 và 844×390 khi chơi ngang phải đọc được tên, thanh, hướng dẫn và KHIÊN. Chạy `world-compare.mjs` rồi soi ảnh trên nền sáng nhất. Bài đo kích thước không thay người đọc.

### 3.2 · VFX

*“Nhìn vệt sáng là biết nhát nào, của ai, trúng tới đâu.”*

- **Hiện trạng.** Đã có cung, vệt bay, dấu, hồn cùng `WorldFists` và `WorldSeals`. T01 dùng `SLASH_COLOR` cho ánh đòn mình trúng, giữ `HOSTILE_COLOR` động khi bị thương. Cờ tắt giữ ánh trước đây. Đối thủ giao đấu còn dùng màu của mình. Đèn ma khóa đích tức thời, cần chỉ hướng và đích, tránh vẽ đạn bay giả.
- **Mục tiêu thử.** Thử sai lệch mép ≤10% bán kính và đỉnh sáng trong một phần tư đầu đời hiệu ứng. So mặt nạ cảnh báo cùng tick ở ba mức hiệu ứng đồng đội. Xét cả tần số, diện tích, độ chói, màu đỏ bão hòa và thời lượng theo [XAG 118](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/118).
- **Học từ video.** Vệt chém to nhất ngay khung đầu, mất sau 3–5 khung (9:36,5). Điểm rất sáng chỉ chiếm 0,7–1,8% màn hình nên hiệu ứng mới nổi. Thứ che màn nhiều nhất lại là hiệu ứng của chính người chơi (12:04).
- **Dùng lại.** `brush.glb`, `vfx/{strokes,inks,stamps,scars,clear}.ts`. Nhường cảnh báo theo `Clear`.

**T01, T05 · Đọc được đích, chủ đòn và vùng nguy**

1. Tách ba thời điểm. Khi lấy đà, cho thấy hướng, tâm và mép nơi sắp trúng. Khi vung, vệt đi theo động tác. Khi máy chủ xác nhận, ánh và nét chạm nằm trên đúng đích. Hết đòn thì xóa dấu, kể cả khi đích mất hoặc người chơi đổi vùng.
2. Dùng `WorldThreats`, `WorldEffects`, `WorldBlades`, `WorldFists`, `WorldSeals` và `palette.ts`. Giữ rõ viền nguy kể cả dưới vòng trận và vệt chém. Chế độ nguy vàng phải đổi nhất quán cả ánh hắt. Phân vai theo phe rồi mới chọn họ chiêu.
3. Thử hiệu ứng bạn ở ba mức đầy đủ, gọn và tối thiểu. Được bớt vụn, vệt phụ, chớp và bóng dư. Không bớt dấu mục tiêu, vùng tác dụng cần cho đồng đội, viền địch hay xác nhận của chính mình. `low` và giảm chớp vẫn phải đọc đúng hướng.
4. **Ca kiểm.** Một Trận sư phủ vòng lên quạt trùm, Võ phu lao qua, hai Kiếm tu phóng kiếm. Chụp trước, đúng và sau tick chạm. So hình vùng nguy với `telegraph.ts`, kiểm vùng sáng trên tuyết và đếm lệnh vẽ quanh Quỷ Môn. Ghi riêng tình huống hai người giao đấu cùng lớp.

### 3.3 · SFX và nhạc

*“Nhắm mắt tôi vẫn biết có đòn sau lưng, và nhát nào vừa nặng.”*

- **Hiện trạng.** Chưa báo âm theo `Pose.warn`. `WorldApp` đang gọi `setVolumes(0, …)` hai nơi và chưa gọi `sound.update`. Thắng và hết giờ cổng thiếu tiếng phân biệt. Chưa đo độ to cảm nhận của tiếng đỡ. T01 dùng lại `pierce` hạ cao độ cho khiên.
- **Mục tiêu thử.** Đòn nặng hoặc ngoài màn có tiếng trong 50 ms kể từ khung mang `Pose.warn`. Thử ngân sách 24 tiếng cùng lúc ở cổng 20 người, ưu tiên giữ mọi tiếng báo nguy của mình. `CROWD = 24` hiện cho tiếng `vital` vượt mốc, cần đo số thực. Có âm lượng riêng cho người khác. Mọi tin sống còn đều có cả hình và tiếng.
- **Học từ video.** Khoảng lặng mới tạo tương phản, sau trùm đầu nhạc tắt 16–27 giây (8:08). Nhạc trùm vào ở ngưỡng cửa sau một nhịp gần như im (6:38,8). Biên bản đo kênh âm không chứng minh người nghe xác định được hướng. Thử bằng tai và chỉ hướng bằng hình.
- **Giữ giới hạn.** Tránh tải tệp âm thanh mới. Dùng lại tiếng tạo bằng mã, lên dây theo D. Ngân hàng hiện có 44 công thức dài tổng cộng 59,93 giây, bài thử giới hạn 60 giây.

**T01, T04, T12 · Chọn tiếng cần nghe**

1. Với mỗi nguồn, ghi sự kiện khởi phát, ai nghe, hướng, khoảng cách, lúc dừng và dấu hình thay thế. Phân biệt bắt đầu báo nguy, vung, hụt, trúng đích, gặp khiên, đỡ, phản, né và ngã. Đòn ngoài màn phải có dấu hướng dù âm thanh bằng 0.
2. Thử thứ tự nguy trực tiếp → kết quả của bản thân → tín hiệu nhóm/cổng → đòn khác → cảnh nền. Dùng `WorldApp.feedback` và `Soundscape.effect` để đếm tiếng phát, bị bỏ và nguyên nhân. Không để tiếng hồi hồn hoặc đốt trận nuốt tiếng nguy.
3. Cổng mở, thắng, hết giờ cần dấu kết thúc phân biệt. Với nhạc, chờ quyết định của chủ dự án. Nếu được mở ở T12 thì dùng nhạc sẵn có, có khoảng nghỉ, mức riêng và đường về im lặng khi tắt. Đổi cảnh, mất tiêu điểm và nối lại không được chồng hai lớp nhạc.
4. **Ca kiểm.** So loa điện thoại, tai nghe và mono với bản không tiếng. Thử vòng liên tục, âm lượng bằng 0 và bật lại ngay giữa đòn. Phân biệt thời điểm Web Audio phát lệnh với độ trễ tới tai. Chỉ báo nghe rõ khi đã có người nghe.

### 3.4 · Animation

*“Nhìn dáng lấy đà là đoán được đòn.”*

- **Hiện trạng.** `husk`, `wisp`, `brute` có `hurt` và `stagger` chưa phát. Thân đã chết bị loại trước khi ngã. Thạch Vệ dùng 4/18 động tác. Nhát ba đã có `thrust` và `whirl` khi bật `classes`, cần kiểm dáng dự đoán và nhánh tắt. Lướt bấm sớm bị mất.
- **Mục tiêu thử.** Tô đen dáng giữa lúc lấy đà, đoán đúng đòn 8 trên 10. Mọi cú trúng có đáp lại trong 2 khung. Bấm lướt sớm 100 ms vẫn ra ở khung đầu tiên được phép. Dùng một bảng hủy đòn có bài thử đọc nó. Cửa đệm 100 ms là giả định cho T03.
- **Học từ video.** Lấy đà theo bậc 8, 16, 22 khung, giữ dáng 10–12 khung thay cho dừng hình (37:43,5).
- **Tương thích.** Tên động tác phải khớp `protocol.ts`, `wire.ts` và clip hoặc có đường dự phòng. Với bảng mã theo thứ tự, chỉ nối cuối và thử khứ hồi cả mã cũ.

**T02, T03 · Dáng nối đúng luật**

1. Với từng đòn, ghi tư thế đầu, lấy đà, nhịp trúng, hồi, điểm được hủy và dáng về. Đánh dấu chuyển động do `Zone.heroStep`, vị trí do `LocalMotion` dự đoán và clip mà `WorldActor.pose` thực sự phát. Không để thân đổi chỗ hai lần khi xác nhận về.
2. Thử từng nhánh nhẹ, nặng, miễn khựng, ngắt phép, chết khi lấy đà, mất khỏi tầm nhìn và tái xuất. Chết thì thôi được chọn làm đích ngay. Hình ngã và mực tan có thể kết thúc sau, không kéo dài quyền nhận thưởng.
3. **Ca kiểm.** Chụp cùng nhịp ở 30 và 60 fps. Thử lướt ngay trước, đúng và sau điểm hủy, tấn công rồi đổi hướng, màn hình ít chuyển động và một địch ở xa. Kiểm trượt chân, xuyên nền, clip trở về đứng yên và đòn vẫn còn cảnh báo sau khi bị hủy. Quay chậm để tách trễ mạng khỏi lỗi dáng.

### 3.5 · Lớp

*“Tôi biết vì sao chọn lớp này, nó yếu ở đâu và đồng đội nào giúp tôi.”*

- **Hiện trạng.** Sau PR 234–237, `opened` gồm Kiếm tu, Võ phu, Trận sư. Đã có hoạt ảnh, lời, màn chọn có đánh thử, đổi lớp ở bia đá và giao đấu khác lớp trong mã. `deploy/k3s/app.yaml` có `realm,classes`, chưa có `pvp`. Kiểm đúng bộ cờ đó, cả khi tắt `classes` và khi thử đầy đủ trên máy phát triển.
- **Mục tiêu thử.** Mô tả mỗi lớp bằng sở trường, điểm yếu và giới hạn của chiêu hai. Chơi 5 phút, 4 trên 5 người tả đúng lớp mình. Mọi lớp qua được tuyến PvE cốt lõi một mình. Thử XP/giờ của Võ phu và Trận sư trong ±10% Kiếm tu ở cùng điều kiện. PvP và chiến bang có nhóm thử riêng.
- **Học từ video.** Giữ chung khung nút, tách cách dùng. Trong Hồn Kiếm, Trận sư đã có Nét phù và Bày Trận. `Zone.inscribe` đặt dưới mục tiêu, đón trước kẻ đang đến hoặc vẽ trước mặt khi chưa có đích. Không mặc định rằng Nét phù xuyên vòng làm đổi kết quả.
- **Phạm vi bài thử.** `tests/world/fist.test.ts` và `tests/world/seal.test.ts` so thời gian đánh, `tests/world/bouts*.test.ts` so giao đấu bằng bot. Cần đo XP/giờ riêng. `verify:world:builds` không so lớp.

**T06, T13 · Cam kết của từng lớp**

| Lớp và chỉ số gốc trong `craftsmen` | Lợi thế cần cảm thấy | Giá phải trả và điều chiêu hai không làm được |
| --- | --- | --- |
| Kiếm tu `sword`, 120 HP, 30 Tư thế | Chọn đích xa, chia hai kiếm, vẫn chém được khi áp sát | Phải chọn lúc phóng. Phi kiếm không kéo thân tới đích. |
| Võ phu `fist`, 140 HP, 40 Tư thế | Thu hẹp khoảng trống và nối hai lần chạm của Song Kình | Lệ thuộc cự ly. Không phóng hai kiếm tới 17 m. |
| Trận sư `seal`, 105 HP, 24 Tư thế | Đặt trận đón đường, giữ vùng, viết Nét phù từ xa | Mỏng, mất lợi thế khi địch rời vòng. Bày Trận không lao theo địch. |

1. Đi từ `WorldCalling` và `rehearsal.ts` tới nhân vật thật. So cùng một thao tác khi thử và khi chơi. Thử không ghi điểm, không nhận đồ. Kiểm cả người cũ thiếu `calling`, lời của `voice`, vũ khí đội bạn và đường dự phòng khi model chưa tải.
2. Đổi lớp tại bia đá bằng `WorldChange`. Thử dưới 480 tu vi, đúng ngưỡng, lần đầu chọn của người cũ và hạn 30 ngày. Đổi lại phải lấy đúng `hero.shelves`. Không mất tu vi, tro và đồ đã rèn. Vào giao tranh hoặc rời bia lúc đang xác nhận phải hủy ý định cũ.
3. **Ca kiểm.** Cùng cấp, đồ, thời lượng, hạt giống và mức thành thạo ở bãi, cổng và phụ bản. Báo riêng từng lớp, từng cặp PvP và mức tay nghề. Dùng `callings.test.ts`, `public.test.ts`, `rehearsal.test.ts` và `world-calling.mjs`. Bài bot không đo mức hiểu của người chơi.

### 3.6 · Tài nguyên

*“Nhìn ô chiêu, tôi biết đang thiếu gì và hành động nào có ích ngay bây giờ.”*

- **Hiện trạng.** Cửa sổ `turn` và `chase` dài 4 giây, chỉ một trường hợp `turn` của Võ phu có dấu. Chưa chỉ ra ô I lên bậc tại 12/36 hồn và ô II tại 24/48. Chiêu hai của Kiếm tu và Võ phu khi không có đích thiếu phản hồi. Trận sư vẫn đặt được vòng.
- **Mục tiêu thử.** Mỗi lớp có cách nạp và cách dùng. Đứng yên 10 giây không nhận phần thưởng chủ động. Hồi chiêu bình thường vẫn chạy. Hiện trạng thái cần để ra quyết định và chỉ gợi ý một hành động mỗi lúc.
- **Đề xuất.** Thử đấm trúng rút hồi Song Kình có trần mỗi vòng, đo lại trước khi chốt. Kiếm tu dùng chính hai ô kiếm cho ở nhà, đang bay, đang về. Trận sư dùng vòng trận dưới đất.
- **Giữ giới hạn.** Tránh thêm thanh mana. Trong video, thanh tự đầy bị bỏ quên tới 188 giây (c2-10, lần dùng ở 19:45). Khi mở bảng vẫn phải cho biết trận đang chạy. Không tự dừng đồng hồ chung.

**T06 · Dùng lại dấu có sẵn**

1. Ghi cho mỗi lớp điều kiện kích hoạt, cách tiêu, hồi tự nhiên, phần thưởng thao tác, trần tích và điều kiện xóa. Phân biệt `still` của né chuẩn với cơ hội `chase` và `turn` sau đỡ. Chỉ giải thích cơ hội mà trang bị và chiêu hiện tại sử dụng được.
2. Đọc `bladeTier`, `Zone.cast`, `Zone.inscribe`, `Interest.frame` và `WorldView`. Thử ngay trước và sau từng ngưỡng hồn. Kiểm chiêu hai khi trống đích, đang hồi, đích chết giữa hai lần chạm, vòng đã vẽ tiếp tục đốt và lần vẽ sau thay lần trước.
3. **Ca kiểm.** Thử một lượt đứng yên, một lượt đánh đúng nhịp, một lượt đánh hụt và một lượt rời vùng. So thời điểm chiêu sẵn sàng ở máy chủ và hai ô trên màn. Nếu thử rút hồi Song Kình, báo riêng số lần dùng và thời gian hạ địch trước khi chọn mức. Tách hồi tự nhiên khỏi phần thưởng thao tác.

### 3.7 · Va chạm

*“Tôi chém và nó biết đau.”*

- **Hiện trạng.** Chưa có khựng, lùi và tách thân dù đâm đã ngắt Đèn ma. Cung chém chờ gói, cần đo ở RTT 100 ms. Đỡ không che hai đòn cùng tick. Ở nhánh cũ, `WorldView.drawFx` hiện ĐỠ cho né hoàn hảo và khiên im lặng. T01 định danh né ở nguồn và thêm trả lời riêng cho khiên. Băng vỡ cũng gửi `parry` thiếu `amount`.
- **Mục tiêu thử.** Nhát nhẹ làm giật mình, nhát nặng làm choáng. Giới hạn choáng được tính chung trên **từng con quái**. So tỉ lệ thời gian bị khóa khi có 1, 4 và 20 người đánh. Cung và tiếng vung xuất hiện trong một khung kể từ nhịp tay ở mọi độ trễ. Sát thương vẫn chờ máy chủ.
- **Học từ video.** Không cần dừng hình. Dáng quái và tia lửa trên từng thân đã đủ (47:28,6).
- **Số khởi điểm từ sân hồ.** Đứng vững 1 giây sau khi giật mình, 1,3 giây sau khi choáng. Trùm và cổng không bị đẩy. Khựng hình chỉ ở máy người chơi, không bao giờ chạm đồng hồ chung.

**T01–T03 · Tách thao tác với kết quả**

| Máy chủ xác nhận | Người đánh hoặc bị đánh phải nhận ra | Trường hợp không được nhầm |
| --- | --- | --- |
| `hit` do mình gây | Ánh chém lạnh và số trúng | Mất máu của bản thân mới dùng màu nguy cho ánh chạm cục bộ. |
| `parry` với `evaded` | NÉ | Đỡ thường có `amount = 0`. Băng vỡ thiếu cả hai dấu thì không ghi chữ phòng thủ. |
| `parry` có `amount` dương | PHẢN KIẾM, PHẢN QUYỀN hoặc PHẢN PHÙ theo lớp | Không mất kết quả luyện tập khi đổi chữ. |
| `shield` của hộ pháp | KHIÊN và tiếng chạm kim loại cho người thực sự đánh | Không hiện −0, không ghi công, không gửi tín hiệu cho người đứng cạnh. Cổng giảm sát thương vẫn là trúng. |

1. Lần theo `Zone.strike`, `Zone.land`, `Encounter.damage`, `effectsFor`, `wire.ts` và `WorldView.receive`. Dùng lại `guardAt` và `perfect`. Ghi cách xử lý khi hai đòn tới cùng tick. Không nới cửa đỡ hay tạo hai lần trúng để sửa cảm giác.
2. T01 gộp khiên theo người và vệ nếu cách dưới 10 tick. Thử cùng nhịp của hai hệ, hai kiếm khác tốc độ và hai kình cách 10 tick. T02 thử đẩy lùi khi sát mép nước, cạnh vật chắn và khi nhiều người đánh cùng đích. T03 chỉ dự đoán dáng, cung và tiếng vung. Đính chính khi đích đã rời hoặc máy chủ từ chối.
3. **Ca kiểm.** Ghi từ bấm tới dáng và từ xác nhận tới hình, mỗi loại một phân bố. Thử RTT 0/50/100/180 ms, gói về thành cụm và đổi vùng. Dùng `prediction.test.ts`, `timing.test.ts`, `contact.test.ts`, `feedback.test.ts` và `wire.test.ts`. `world-response.mjs` đo hình nhân, không chứng minh né được ở rìa quạt trùm.

### 3.8 · Sự kiện

*“Có chuyện ở Quỷ Môn, chạy tới còn kịp.”*

- **Hiện trạng.** Ngoài 25 m vẫn có chỉ dẫn qua mục tiêu và bản đồ, thiếu thông báo gọi đúng lúc cho cả vùng. Thua cổng không được gì. Thiếu dấu sau kết quả, ba lớp phòng vệ của cổng còn giống nhau.
- **Mục tiêu thử.** Báo trước đủ thời gian chạy thực từ các bãi và Bến. 26 giây là cận dưới làm tròn khi chạy thẳng từ bãi xa nhất tới mép 22 m, cổng hiện gọi 15 giây. Thử phần thua cho người đủ đóng góp, tối đa một phần ba thắng đủ. Dấu kết quả hiện trong 10 giây, kéo dài ít nhất 60 giây. Không làm mất phần của người khác.
- **Học từ video.** Đồng hồ chỉ giảm thưởng, không xóa thưởng (6:03, 16:58, 30:05, 44:04). Thanh tiến độ chính là món thưởng kế. Vạch đầy là lúc con lớn rơi xuống (2:25).
- **Giữ giới hạn.** Tránh dựa vào tự đi khi chạm dòng mục tiêu, vì nó cần cờ `routes`.

**T10 · Từ lúc cổng gọi tới khi về bến**

1. Vẽ chuỗi `ready` → `calling` → `fight` → `rest` theo `Zone.gateStep`. Lúc gọi, cho biết địa điểm, thời gian còn lại và đường đi bộ. So thời gian chạy trên địa hình thật với cận dưới. Người vừa vào vùng hoặc vừa nối lại phải thấy đúng pha hiện tại.
2. Dùng `layerHP`, `recordBeat`, `gateRank` và `endGate`. Phân biệt ba lớp phòng vệ, việc cần làm để phá và phản hồi khi chỉ gây ít sát thương. Tránh đổi máu đang đánh dở vì người khác đi qua vòng.
3. **Ca kiểm.** Cùng một mã sự kiện, thử người đủ công, đến muộn, chỉ đứng gần, vắng quá hạn, rời mạng rồi trở lại và gửi trùng biên nhận. Hiện tại thắng đủ 60 XP và 12 tro, muộn 20 và 4, thua 0. Đề xuất thua có công nhận 20 và 4 còn chờ duyệt. Thử riêng việc ghi tiến trình, tránh dùng phần thua để hoàn thành điều kiện thắng.
4. Giữ đường chơi một mình qua hai bãi phía đông. So lượt thắng, lỡ và thua trên cả hai tuyến. Kết thúc phải phân biệt được kết quả khi mất tiếng, không cộng lại khi qua vùng.

### 3.9 · Tuyến

*“Hai vòng liên tiếp không giống nhau.”*

- **Hiện trạng.** Thời gian thẳng giữa các bãi mẫu từ 5,2 đến 11,6 giây. Giữ nguyên vị trí và số bãi khi thử.
- **Điểm cần sửa.** 8/9 bãi cùng thành phần. Cần đo lại thời gian trống. Không trưởng bãi, quái hiếm hay việc nhỏ dọc đường. `projection.missedGate` cho chênh XP tới 26,29% ở nhóm bốn, cần chạy thử bỏ cổng thật.
- **Mục tiêu thử.** Quãng nghỉ 5–15 giây, không quá 45. Đi một mình, tỉ lệ cả tuyến trống không quá 10%. Thử trần 15% khi đi bốn. Thử một lựa chọn mới mỗi 30 giây, ghi cả những lần người chơi chủ động bỏ qua. Hai tuyến lệch không quá 10% XP và 15% tro, cả khi lỡ cổng.
- **Đề xuất.** Một trưởng bãi, một ổ phục kích, một bia phước 45–60 giây đổi thói quen, mỗi thứ một chỗ trên mỗi tuyến. Thử lần lượt các tính chất có sẵn ở sân hồ. `aegis` che đồng bọn nên cần có đồng bọn đi cùng.
- **Giữ giới hạn.** Tránh đặt trúc làm vật chắn đạn. Cây không có thân va chạm và Đèn ma không cần tầm nhìn.

**T11 · Nhịp săn và đường về**

1. Đánh số bãi từ 1 như trên bản đồ. `world-balance.mjs` mặc định so các bãi 1–6 với nhóm 1, 2, 6, 7, 8, 9. `--routes=trails` thu nhóm thứ hai về 7, 8, 9. Đây là tập bãi cho `hunt` chọn, không bảo đảm người chơi đi theo thứ tự. Ghi riêng lộ trình đã đi. Ghi điểm xuất phát, hướng đi, quãng chạy, thời gian đánh, thời gian chờ hồi bãi và lúc quay về rèn. Mẫu số của tỉ lệ trống là thời gian chủ động săn. Tử số là phần trong đó không còn đích hợp lệ trên toàn tuyến. Không gộp dừng mở bảng hay về bến vào con số này.
2. Mỗi điểm mới cần một lựa chọn. Nêu cách nhận ra trưởng bãi và phá che chở, cách phát hiện ổ phục kích và lối vòng qua, đánh đổi khi rẽ lấy phước. Đừng biến tất cả thành nhiệm vụ bắt buộc. Kiểm `Zone.updateCamps`, `openReserves` và thời điểm người thứ hai đến ngay khi bãi hồi.
3. **Ca kiểm.** Cùng hạt giống, một người rồi bốn người, chạy kín vòng, gặp người đi ngược, lỡ cổng một lần và thua cổng một lần. Tách ghi nhận trong `world-balance.mjs` khỏi dự báo `projection`. Báo cả tuyến chậm nhất, XP/giờ, tro/giờ, thời điểm rèn đầu và số lần không có đích.

### 3.10 · Trùm

*“Tôi biết vì sao mình ngã, và lần sau tôi làm khác.”*

- **Hiện trạng.** Thạch Vệ 4.600 HP cố định, một đòn quét rộng 5 m báo trong 40 tick như cú cào. Đo lại thời gian khi đông người. Năm hộ pháp đã có cơ chế riêng, còn dùng ít mẫu đòn.
- **Mục tiêu thử.** Thử hạ Thạch Vệ trong 60–180 giây với 1, 4, 8 và 20 người. Phụ bản dùng mốc riêng. Đòn càng rộng báo càng dài. Thử cận `0,5 + max(0, bán kính − 2) / 6,4` giây cho quạt khi đứng cách tâm 2 m rồi chạy thẳng ra mép. Mỗi đòn cơ bản hiện ít nhất hai lần trước khi sang pha. Pha mới thêm nhiều nhất hai điều. Trong 2 giây sau khi ngã, hiện tên đòn và một cách tránh.
- **Học từ video.** Cửa sổ phạt cố định 3,3 rồi 5,3 rồi 10,3 giây, chiếm 8–17% trận mà cho 27–38% sát thương (9:52). Ba cú đau nhất đến từ nhịp thứ hai không báo, sau khi tưởng đã xong (18:31,7, 19:01,5, 45:21,3).
- **Giữ giới hạn.** Tránh pha miễn nhiễm mà không có việc để làm, nhịp thứ hai không có dấu riêng, dùng chung một dấu cho hai nhịp khác nhau. `windup()` còn được hộ pháp phụ bản dùng, sửa là đổi nhịp của họ.

**T01, T09 · Mỗi lần lặp dạy được một việc**

1. Lập bảng cho `Zone.summon` và từng giai đoạn `Encounter`. Mỗi hàng có điều kiện vào, số người hợp lệ, máu, dấu nhận dạng, đòn chính, cách đáp, khi nào đánh trả được, điều kiện rời và quyền nhận thưởng. Ghi rõ ai được tính khi vào muộn, chết và nối lại.
2. Với Thạch Vệ, thử pha đầu dạy quạt, pha sau phối hợp một điều đã hiểu với một dấu mới. Mô tả qua dáng, nét và tiếng trước khi khóa thời gian. Quạt 5 m theo giả định trên cần 59 tick ở 60 Hz. Đặt người thử sát tâm, cách 2 m, vừa trong và vừa ngoài mép, chạy ngang, lướt hoặc đỡ. Đo lại ở RTT 100 ms.
3. Với phụ bản, giữ riêng trụ, van, thuyền, song vệ và chuông. Ở song vệ, một vệ còn khiên dù vệ kia đã mở. Hai thanh phải độc lập và giữ tên đúng sau khi hạ một vệ. Thử lúc đổi lượt giữa đường kiếm bay và khi một người trong nhóm rời trận.
4. **Ca kiểm.** So `warden.test.ts`, `runs.test.ts`, `world-dungeons.mjs` và `world-fights.mjs`. Lời ngã cần tên đòn và một cách tránh đúng tình huống, chẳng hạn “Quét rộng · Lướt qua mép quạt”. Lưu riêng thời gian hạ, số cơ hội đáp và dấu `warden-clean`. Cách chuyển dấu cũ còn chờ duyệt.

### 3.11 · Đồ

*“Món này đổi cách tôi đánh, và người khác nhìn thấy nó.”*

- **Hiện trạng.** Đã có găng và khảm, chưa có dấu riêng cho từng món. Lời ghép bộ ở lò rèn có chỗ ghi số cộng thẳng thay cho tỉ lệ.
- **Mục tiêu thử.** Thử mỗi 10 phút săn có nhiều nhất một quyết định về đồ, và quyết định đó đổi một chỉ số hoặc một thói quen. So với +0, bộ +9 giảm thời gian hạ mục tiêu không quá 12% khi săn, 10% với trùm, 0% trong giao đấu. Hình đã mở thì giữ mãi và tách khỏi chỉ số.
- **Học từ video.** Món đáng nhớ là món đổi một luật bằng một câu. Trong 20 dòng đỏ đọc được chỉ 5 dòng làm vậy. Khe nứt đổ 9–20 món và người chơi bỏ lại gần hết (6:08, 44:08).
- **Giữ giới hạn.** Tránh chỉ số ngẫu nhiên, rèn thất bại, đồ rơi đầy đất, cột sáng theo độ hiếm. Bậc phân biệt bằng nét khắc, số La Mã và chữ.

**T08, T11 · Một món đáng để quay về rèn**

1. Mô tả vòng nhận vật liệu → hiểu món → so với đồ đang đeo → xác nhận hoặc giữ tro → nhận ra khác biệt trong lần săn sau. Ghi chi phí, điều kiện mở, tác dụng có thể cảm thấy và trường hợp món cũ hợp hơn. Giữ thưởng hiện hành và cơ chế bảo đảm ấn sau chuỗi trượt của `roll`.
2. So dấu nhận diện ở tay, bao kiếm hoặc nét khảm bằng `WorldActor.wear`, `BambooInlay` và `patterns` hiện có. Thử nhìn gần, nhìn từ máy đồng đội và mức đồ họa thấp. Đổi hình không đổi kết quả `resolveHero`. Đổi lớp không tráo đồ trong các bộ đã lưu.
3. **Ca kiểm.** Đo trên cùng đích và cách đánh với +0, +9 theo công thức `1 − thời gian(+9) / thời gian(+0)`. Tách quái, trùm, giao đấu. Thử bên thiếu đúng một vật liệu, đã đầy, bấm hai lần và mất kết nối giữa xác nhận với biên nhận. Nếu bị từ chối, số dư và đồ không đổi.

### 3.12 · So sánh

*“Trước khi bấm tôi biết mình được gì và mất gì.”*

- **Hiện trạng.** Lối rèn ở `WorldPanels.Forge` trên mốc kiểm chưa có xem trước. Bước xác nhận của xưởng in hai dòng dài, bỏ sót Tư thế và hiệu ứng ghép bộ.
- **Mục tiêu thử.** Thử một thẻ duy nhất cho mọi lần đeo, rèn, đổi bộ. Đang đeo ở bên trái khi đủ chỗ, ở trên trước khi xếp dọc. Chỉ in dòng thay đổi. **Dòng nào giảm thì luôn hiện**, dù tổng tăng. Tốt hay xấu đọc được bằng dấu cộng trừ và mũi tên trong ảnh xám. Số lấy từ `resolveHero`, không viết tay.
- **Học từ video.** Năm lần đổi đồ làm tụt máu mà không thẻ nào nói (17:05, 30:13, 38:34, 44:12). Cần so cả tổng dùng được. Bình 340 máu 11 ngụm hơn bình 794 máu 4 ngụm (37:26).

**T08 · Một phép tính, nhiều lối vào**

1. Tạo hai bản độc lập của cùng nhân vật, áp lựa chọn vào bản xem trước rồi so kết quả `resolveHero`. Kiểm Lực, Tốc, HP tối đa, Tư thế, điều kiện ghép bộ, cộng hưởng, phần bị giới hạn và chi phí. Tách đổi chỉ số khỏi tác dụng theo điều kiện. Khi không đổi chỉ số, ghi rõ nếu chỉ đổi hình.
2. Ví dụ Tư thế 30 tăng 10% phải hiện **30 → 33 (+3)**. Nếu đồng thời mất HP hoặc vỡ bộ, giữ dòng giảm và nêu nguyên nhân. Không cộng hai chênh lệch thành một điểm tổng để chọn thay người chơi.
3. Dùng chung ở `WorldPanels.Forge` và `WorldWorkshop`. Trước xác nhận phải đọc được tác dụng và chi phí. Khi dữ liệu thay đổi lúc đang xem, làm mới dự tính, không áp thông tin cũ. Hủy phải giữ nguyên nhân vật, bộ đang dùng và tài nguyên.
4. **Ca kiểm.** So bản xem trước với kết quả thật ngay sau xác nhận qua `workshop.test.ts` và ca bổ sung ở lò. Thử món ngang giá trị, tăng một giảm một, ghép đủ hoặc phá bộ, đổi lớp, tên dài và màn ngang ảnh xám. Hỏi người thử món nào làm mất gì trước khi họ bấm.

## 4. Hồ sơ dùng trước khi sửa

Chọn các hồ sơ liên quan đến việc đang làm. Điền ngắn gọn bằng tên thật trong mã. Trường còn thiếu cần ghi điều chưa biết và cách kiểm. Xem [ví dụ T01](tarae-plan.md#hồ-sơ-trước-khi-viết-mã-t01).

### 4.1 · Hồ sơ đòn

Điền cho mỗi đòn mới hoặc sửa. Nếu chỉ thay phản hồi, ghi rõ các tick và luật giữ nguyên.

| Mục | Phải ghi |
| --- | --- |
| Lớp và lúc dùng | Ai, sau điều gì, thay cho lựa chọn nào |
| Nhịp | Tick lấy đà, trúng, hồi. Hủy được từ tick nào, bằng gì |
| Vùng | Hình, tầm, tâm. Một hàm cho cả luật và hình |
| Tài nguyên | Nạp gì, tiêu gì |
| Phản ứng | Quái nhẹ, nặng, trưởng bãi, trùm |
| Hình | Nét bút nào trong `brush.glb`, màu nào, sống mấy khung, nằm lớp nào |
| Tiếng | Báo trước, vung, trúng, trượt, trúng khiên |
| HUD | Đổi điều gì, trong bao lâu |
| Tình huống khó | Bốn người cùng đánh, trễ 100 ms, điện thoại, giảm chuyển động, tắt tiếng |

Đòn của quái và trùm dùng cùng hồ sơ, thêm **cách đáp đúng**, **cách đáp sai mà người mới hay làm**, và **lời hiện khi ngã**.

### 4.2 · Hồ sơ bảng hoặc thành phần HUD

| Mục | Câu hỏi cần trả lời |
| --- | --- |
| Việc chính | Người chơi đang đi, đang đánh hay ở Bến? Cần quyết định gì ngay bây giờ? |
| Lối vào và ra | Mở bằng gì trên bàn phím, tay cầm, cảm ứng? Đóng xong tiêu điểm về đâu? |
| Dữ liệu | Đọc từ trường nào trên `Frame` hay nhân vật? Bao lâu cũ đi? Nếu mất dữ liệu thì hiện gì? |
| Ưu tiên | Vẽ sơ đồ vùng dành cho máu, nguy, mục tiêu và thao tác. Khi thiếu chỗ, dòng nào co, dòng nào ẩn trước? |
| Trạng thái | Chưa mở, đang chờ, trống, hợp lệ, thiếu tài nguyên, mất mạng, bị từ chối, thành công, vừa chết. Chỉ giữ trạng thái có thể xảy ra. |
| Thông tin | Viết mẫu chữ tiếng Việt theo lớp. Kiểm tên dài, dấu tiếng Việt, số lớn, ảnh xám và độ tương phản ngay trên cảnh chơi. |
| Ghi dữ liệu | Lúc nào chỉ xem thử, lúc nào gửi lệnh? Bấm hai lần, hủy và kết nối lại cho kết quả nào? |
| Chứng cứ | Chụp cùng tình huống ở màn hẹp nhất, màn thông dụng, phóng chữ và khi có đòn báo đỏ. Ghi điều cần đọc được ở mỗi ảnh. |

### 4.3 · Hồ sơ sự kiện, bãi hoặc trùm

Ghi lần lượt **người đủ điều kiện** → **cách phát hiện** → **việc cần làm** → **dấu chuyển pha** → **kết quả** → **lần gặp sau**. Mỗi pha có điều kiện vào và ra, nguồn thời gian, hình vùng trúng, giới hạn người, cách tính công và trường hợp người chơi bỏ dở. Với nhóm, ghi ai được thấy gì và điều gì giữ nguyên cho cả vùng.

Tách các trường hợp thắng đủ, tới muộn, thua, bỏ qua, ngắt kết nối và nhận lại biên nhận. Nêu thay đổi kỳ vọng của XP, tro, hồn, đồ, tiến trình và dấu thành tích. Mục nào giữ nguyên thì nói rõ. Chỉ đề xuất thay thưởng sau khi có số đo cả hai tuyến.

### 4.4 · Hồ sơ phép đo

| Nguồn | Tối thiểu cần ghi |
| --- | --- |
| Mã hoặc phép tính | Commit, tên hàm, giá trị đầu vào, đơn vị và điều kiện biên. |
| Bot | Hạt giống nếu có, số lượt, lớp, đồ, số người, tuyến và quy tắc chọn đích. Phân biệt mô phỏng với dự báo. |
| Trình duyệt | Thiết bị, trình duyệt, GPU, chất lượng, cỡ màn, cờ, số người, RTT và độ dao động, thời lượng, số mẫu, p50/p95 khi phù hợp. |
| Người chơi | Câu hỏi không gợi ý, số người, số lần trả lời đúng, tình huống nhầm và ví dụ lời kể. Phân biệt máy thật và giả lập. |
| Kết luận | Lệnh đúng như đã chạy, trước/sau, phạm vi chưa kiểm và cách tắt thay đổi. Nếu đồng hồ đo sai quá ngưỡng của bài, giữ kết quả lỗi và đo lại. |

## 5. Ràng buộc

- **Merge vào `main` là tự triển khai.** Thay đổi không có cờ sẽ tới người chơi ngay. Không push hoặc merge vào `main` trong phiên này.
- **`WORLD_FEATURES` gắn theo nhân vật.** Quái, bãi, cổng và trùm là của chung. T00 truyền `WORLD_AREA_PREVIEW` theo vùng qua `Boot` trong `server/world/region.ts`, mặc định tắt. Mọi việc sau T00 phải thử cả hai nhánh. Giữ cấu hình từ `main`, không thay cờ trên bản công khai.
- **Không sửa `src/game` và phần Unreal.** Đọc sân hồ làm đối chiếu. Chỉ áp dụng luật phù hợp ở thế giới mở sau khi kiểm lại giả định.
- **Điện thoại chỉ chơi ngang.** Kiểm chính ở 568×320 và 844×390. Dọc chỉ là trạng thái chuyển tiếp. Kiểm lời nhắc xoay, nhả cần, không kẹt phím và quay về ngang vẫn giữ đúng nhân vật, trận, bảng và lựa chọn. Không dùng ảnh dọc làm bằng chứng chơi được.
- **Không có thanh mana hay thanh kinh nghiệm thứ hai.** Cảm ứng giữ bốn nút. Tuyến PvE cốt lõi phải có đường chơi một mình. Giao đấu và hoạt động bang thử riêng theo số người cần thiết.
- **Không chạy** `world-drain`, `world-load`, `world-limits`, `verify:world:recovery`.
- **`budgets.mjs` chỉ đo sân hồ.** T00 dùng `world-budget.mjs` trong `world-profile.mjs`. Với `n` người, trần p95 lệnh vẽ là `110 + 4n` ở `medium`, `70 + ceil(2,5n)` ở `low`. Chạy cả hai mức trước và sau. Từ 300 giây kiểm thêm p95 thời gian khung 20 và 33,3 ms tương ứng. Đây là ngân sách của dự án.
- Không cài thư viện, không tải tài sản, không commit, không mở PR khi chưa được bảo.

Bài học nào đụng ràng buộc thì ghi vào danh sách **chủ dự án quyết**, kèm phương án mặc định không phá luật.

## 6. Hàng đợi việc

Mỗi mã là một phạm vi độc lập để xem xét. S, M, L chỉ mô tả độ lớn tương đối. Kiểm lại [bàn giao](tarae-handoff.md) trước khi chọn việc. Có thể đổi thứ tự khi kết quả thử cho thấy một phụ thuộc khác. Không tự bắt đầu việc tiếp theo khi đã có điểm dừng.

| Mã | Việc | Mảng | Cỡ | Cần trước |
| --- | --- | --- | --- | --- |
| T00 | Công tắc mức vùng. Giới hạn lệnh vẽ cho thế giới mở | nền | S | |
| T01 | Ánh đòn trúng, chữ né hoàn hảo, hai thanh máu song vệ, chữ và tiếng khiên, nhạt màu dưới 30% máu | VFX, UI, SFX, Va chạm | S | T00 |
| T02 | Quái giật mình, choáng, lùi, ngã, tan thành mực và tro | Va chạm, Animation | M | T01 |
| T03 | Cung và tiếng theo nhịp tay, camera nhích ở nhát nặng, lướt bấm sớm vẫn ra | Va chạm, Animation, SFX | M | T01, T02 |
| T04 | Nghe và thấy đòn ngoài màn. Tiếng mình trước, tiếng người khác sau | SFX, UI | M | T01 |
| T05 | Mực trở lại thế giới mở. Ba mức hiệu ứng đồng đội. Sương theo mùa | VFX | M | T02, T04 |
| T06 | Hiện mọi cửa sổ phản đòn. Vòng nạp và tiêu cho Võ phu và Kiếm tu | Tài nguyên, Lớp | M | T03, PR 235 |
| T07 | Bảng không che máu. Dòng đồng đội cố định. Cỡ chữ lớn | UI Hub | M | T01, T04 |
| T08 | Một thẻ so sánh cho mọi lần đổi đồ | So sánh, Đồ | M | T01 |
| T09 | Thạch Vệ có máu theo số người, báo đúng độ rộng, hai pha, lời khi ngã | Trùm | L | T02, T04, T05, T07 |
| T10 | Cổng gọi cả vùng, thua vẫn có phần, để lại dấu vết | Sự kiện | M | T04, T07 |
| T11 | Trưởng bãi, ổ phục kích, bia phước | Tuyến | M | T02, T08, T10 |
| T12 | Nhạc và khoảng lặng | SFX | M | T04, T09, T10 |
| T13 | Kiểm tương tác ba lớp sau PR 235–237, kể cả đổi lớp và chiến bang | Lớp, Tài nguyên | M | T06, T08, T09, T11 |

## 7. Ba chế độ làm việc

**KẾ HOẠCH.** Chỉ làm tài liệu. Kiểm lại hiện trạng 12 mảng trên HEAD. Với mỗi nhận định cũ, ghi còn đúng, đã làm, đã lỗi thời hoặc chưa đủ chứng cứ. Viết hoặc cập nhật `docs/mmorpg/tarae-plan.md` theo thứ tự sau.

1. Mốc Git và các thay đổi đã có người làm, nhất là lớp và thử gameplay.
2. Một chuyến chơi liên tục 20 phút, mỗi phút có hành động, dấu nhìn/nghe được và lựa chọn tiếp. Ghi rõ điều kiện tài khoản ban đầu.
3. Hiện trạng và đích của đủ 12 mảng. Tách số đo, số tính, nguồn ngoài và giả định. Nếu chưa làm thì để trống cột kết quả thực tế.
4. Hàng đợi có phụ thuộc, độ lớn và lý do xếp trước. Ba việc đầu có tệp, hàm, cách thử thất bại trước khi sửa, ca tắt cờ, nghiệm thu và đường quay lại.
5. Năm quyết định cuối [kế hoạch](tarae-plan.md#năm-quyết-định-của-chủ-dự-án). Dùng mặc định để lập phương án, không coi đó là phê duyệt phát hành.

**MẢNG.** Chỉ một mảng. Chụp hoặc đo hiện trạng trước. Viết hồ sơ đòn hoặc hồ sơ bảng. Đưa hai phương án, chọn một, nói vì sao. Chốt phạm vi nhỏ nhất có thể chứng minh lựa chọn. Chỉ sửa mã hoặc mở PR khi người dùng giao việc đó.

**PR.** Một mã trong hàng đợi. Viết bài thử cho luật trước. Sửa đúng phạm vi. Chạy `pnpm typecheck`, `pnpm test` và các bài của mảng. Chụp trước và sau bằng `scripts/verify/world-scenes.mjs`, so bảng bằng `world-compare.mjs`. Trả lời mười giây kiểm ảnh ở mục 2.

| Cần kiểm | Dùng |
| --- | --- |
| XP, tro, hai tuyến, thời gian cổng, có hạt giống | `pnpm verify:world:balance` |
| Lớp với lớp | `tests/world/fist.test.ts` |
| Đồ và sở trường | `pnpm verify:world:builds` rồi thêm `--preview`. Xem riêng kiểm quyền dùng khi bật lớp và phép đo trên cùng Kiếm tu khi tắt lớp. |
| Trùm phụ bản | `pnpm verify:world:dungeons`, `world-fights.mjs` |
| Bảng ở 20 cỡ màn | `pnpm build:world && pnpm build:world:web`, rồi `pnpm verify:world:pages` |
| Cờ vùng tắt | `node scripts/verify/world-frames.mjs <đường-dẫn-bản-đối-chứng>`. Trỏ đến cây mã riêng cùng phụ thuộc, chẳng hạn thư mục `artifacts/released/<sha>` do `world-compare.mjs` dựng. Đối chiếu cả khung đầu và phần cập nhật ở ba lớp, sáu cảnh. |
| Tín hiệu va chạm và màn hẹp | `node scripts/verify/world-feedback.mjs`, chạy thêm `--off` và `--muted`. Chạy trên máy thử với hai bản dựng và phụ bản được phép mở. |
| Cảnh báo giữa đám đông | `node scripts/verify/world-audio.mjs` và thêm `--quiet`. So từng nhịp quét ở 20 người với lệnh phát âm. `node scripts/verify/world-vfx.mjs` kiểm viền quạt, vòng và dải trên GPU. |
| Né tre trên đường săn | `node scripts/verify/world-bamboo.mjs` ở cả hai trạng thái vùng. Tiếp cận từ ngoài bãi, thử bàn phím và hai ngón tay ở 844×390. |
| Ba lớp và đổi lớp | `node scripts/verify/world-calling.mjs`, `world-fist.mjs`, `world-seal.mjs`, `world-bouts.mjs`. Thử riêng `HK_FEATURES=realm,classes` với `world-calling.mjs`. |
| Lệnh vẽ | `pnpm verify:world:profile --participants=4 --seconds=30` cho lượt ngắn và `--participants=20 --seconds=300` cho lượt dài. |
| Độ trễ | `pnpm verify:world:response`, hiện chỉ đo hình nhân |
| Máy yếu | `pnpm verify:world:weak` |

## 8. Tự kiểm trước khi giao

- Mỗi thay đổi phục vụ mảng nào, giúp người chơi làm gì và được kiểm bằng cách nào?
- Có con số nào là giả định mà viết như đã đo không?
- Đã thử với bốn người, RTT 100 ms, điện thoại, tắt tiếng và ảnh xám trong cùng một trận chưa? Ghi riêng phần giả lập và phần đã thử trên máy thật.
- Tắt công tắc có trở về đúng như cũ không?
- Có điều gì làm trò chơi giống TARAE hơn thay vì giống Hồn Kiếm hơn không? Nếu có, bỏ.

Kết thúc với những gì đã làm, kết quả đo được, phần chưa kiểm, quyết định còn chờ và một kịch bản thử 5 phút cho chủ dự án. Phân biệt rõ điều đã có trên `main`, điều chỉ có trên nhánh thử khi bật công tắc và điều mới là đề xuất.
