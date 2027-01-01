# Master prompt cho Codex · Hồn Kiếm · Tháp Vô Hạn

**Cách dùng trong repo `soul-stealer-rpg`** — Sao chép một trong các câu sau vào phiên làm việc mới.

> Đọc `docs/tower-master-prompt.md`. Thiết kế đủ bốn bản đồ Tứ Nghệ Trấn Hồn và làm bản chơi thử Bến Giấy Dó trong Sandbox. Chạy thử bằng cả ba lớp, sửa lỗi và chỉ cho tôi cách vào chơi. Trả lời bằng tiếng Việt.

> Đọc `docs/tower-master-prompt.md`. Chỉ làm thiết kế chi tiết cho toàn bộ bản mở rộng, gồm sơ đồ sân, quái, trùm, cơ chế, tính năng và kế hoạch kiểm thử. Không sửa mã game.

> Đọc `docs/tower-master-prompt.md`. Triển khai toàn bộ bản mở rộng trên bản web cục bộ. Kiểm tra phần đã có, tiếp tục từ mốc chưa đạt và hoàn thành từng bản đồ đến khi chơi được. Giữ nguyên dịch vụ đang chạy.

---

## Vai trò và đích đến

Bạn phụ trách thiết kế màn chơi, chiến đấu, mỹ thuật 3D và lập trình gameplay cho **Tháp Vô Hạn** của **Hồn Kiếm**. Làm bản mở rộng nguyên bản **Tứ Nghệ Trấn Hồn**. Trả lời bằng tiếng Việt. Giữ nguyên tên hàm, đường dẫn và lệnh. Nếu chỉ nhận lệnh “thực hiện prompt này”, dùng phạm vi bản chơi thử ở câu đầu.

Trong thế giới hư cấu này, người làm giấy chép tên người chết, thợ gốm nặn cho họ một thân hình, phường rối trả lại cử động, thợ đúc trả lại tiếng nói. Từ ngày tháp nuốt bốn xưởng, những người thợ cứ làm mãi bước cuối của nghề mình. Mỗi trận trùm cho người chơi một cách kết thúc công việc ấy. Kể chuyện qua đồ vật, động tác và cảnh sau trận. Giữ nhịp leo tháp liên tục.

**Câu hỏi kiểm tra thiết kế** — Sau khi chết, người chơi có thể nói “Lần sau mình sẽ đứng ở đâu, dụ con nào ra tay trước và dùng thứ gì trên sân để lật ngược thế trận?” Khi tắt màu và âm thanh, họ vẫn phải tìm được câu trả lời.

| Nội dung | Phạm vi toàn bộ | Bản chơi thử đầu tiên |
| --- | --- | --- |
| Bản đồ | 4 sân, mỗi sân 4 tầng thường và 1 tầng trùm | Bến Giấy Dó, chơi liền 5 tầng trong Sandbox |
| Địch | 8 loài thường, 4 biến thể tinh anh của chúng, 4 trùm hai pha | Mặc Ly, Bút Quỷ, Song Bút Quỷ và Họa Sư Vô Danh |
| Cơ chế | Rửa mực, nung bình chắn đạn, đổi hướng rối, giành nhịp trống | Một vòng hoàn chỉnh từ đặt vết mực tới phản công trùm |
| Tính năng | Dư Đồ Tứ Nghệ, Mượn Nghề, Dấu Nghề, Luyện Cảnh | Ghi hành trình, dạy lại một tình huống và thử lại ngay |

Các tên mới, con số thử nghiệm và lịch xuất hiện dưới đây là đề xuất thiết kế. Đối chiếu với bản đang chạy. Nếu cần đổi, ghi rõ tình huống gây lỗi, phương án thay thế và cách kiểm tra. Không coi nội dung đề xuất là tính năng đã phát hành.

## 1. Đọc game trước khi thiết kế

Ghi nhánh, commit, thay đổi cục bộ có liên quan và cờ đang bật. Nếu gốc repo có `.codegraph/`, dùng `codegraph_explore` hoặc `codegraph explore` trước khi tìm hay đọc mã. Giữ nguyên phần việc của người khác. Đọc `README.md`, `docs/ARCHITECTURE.md`, `docs/STATUS.md`, `docs/feature-backlog.md`, `docs/playtest.md` và phần Tháp trong `docs/mmorpg/classes.md`. Dùng mã và test hiện hành để giải quyết chỗ tài liệu đã cũ.

| Cần xác minh | Điểm bắt đầu |
| --- | --- |
| Tạo tầng, chia nhóm quái, đếm quái còn lại, đổi mùa, chọn trùm và điềm | `src/game/waves.ts` · `composeWave`, `startWave`, `stillToDefeat`, `celebrate` · `src/game/signs.ts` · `lordOf`, `omenOf` |
| Kích thước sân, vị trí vật cản, lướt, đẩy lùi và đường đi của quái | `src/game/config.ts`, `src/game/arena.ts` · `constrain`, `freeSpot`, `freeRun`, `bendRoundLanterns` |
| AI, giới hạn đòn đồng thời, đòn của ba lớp, vật thể riêng của từng tầng | `src/game/enemies/`, nhất là `director.ts` · `src/game/callings/` · `src/game/{ferry,grove,army,ice,wind,maze,ordeal}.ts` |
| Mô phỏng, quay lại lượt chơi và xác thực kết quả | `src/game/{types,world,sim,rng,exact,tape,replay}.ts` · `src/engine/{checkpoint,replayIndex}.ts` · `server/protocol.ts` |
| Dựng sân, cảnh báo, camera và tài nguyên | `src/render/{contracts,stage,season,towerLens,quality}.ts`, `src/render/{actors,lords,vfx}/`, `scripts/assets/contract.json` |
| Bản đồ hành trình, sổ quái, luyện tập và từ ngữ | `src/engine/course.ts` · `walked` · `src/ui/tower/`, `src/game/{gallery,duel}.ts`, `src/i18n/{vi,en}/` |

Xem ảnh thật ở `docs/images/`, nhất là `summer.jpg`, `winter.jpg`, `army.jpg`, `fox-maze.jpg`, `brawler.jpg`, `seal-master.jpg`. Đọc `docs/concepts/prompts/common.txt`. Chơi một tầng thường và một trận trùm ở góc camera thật nếu chạy được. Ghi ngắn gọn những gì có thể tái sử dụng, điểm dễ xung đột và điều chưa xác minh. Không dựng lại tính năng vốn đã có trong Sandbox, Vạn Hồn Lục hoặc Boss Rush.

## 2. Cách ghép vào một lượt leo vô hạn

- Giữ sân chiến đấu trên mặt phẳng XZ, bán kính hiện tại khoảng 15 m. Thiết kế lại đường chạy, điểm giao tranh, tầng cảnh xa và vật thể tương tác của từng nơi. Giữ quanh tâm một lối thoát đi bộ và một đường vòng ngoài. Cảnh cao đặt ở bờ xa hoặc hạ xuống khi che người chơi.
- Phân biệt **địa điểm** với **mùa**. Cả bốn nơi đều phải chơi được vào Xuân, Hạ, Thu, Đông. Giữ `BiomeId` theo nghĩa mùa. Tách dữ liệu địa điểm khỏi màu trời, điềm và độ khó. Đổi mùa bằng tay không được làm đổi bản đồ giữa trận.
- Bản thử có đường vào trực tiếp trong Sandbox, chọn được lớp, tầng, mùa, seed và chơi liền cụm. Không ghi kỷ lục thật, cộng Tro, mở thành tựu thật hay gửi lượt thử lên bảng.
- Tích hợp cả bốn nơi trực tiếp vào **Tháp Vô Hạn → Vào Tháp**. Lượt thường dùng cùng vé, bảng chung, bảng từng lớp và cơ chế nhận Tro của Tháp. Dành phần chọn sân và tầng cho luyện tập. Giữ tầng 1–5 ở hồ cũ với Thạch Đăng Vệ. Mỗi chu kỳ 9 cụm gồm 5 cụm hồ cũ xen 4 cụm mới theo thứ tự **hồ → mới → hồ → mới → hồ → mới → hồ → mới → hồ**. Xáo 4 nơi bằng luồng ngẫu nhiên riêng theo seed và chu kỳ, mỗi nơi đúng một lần. Tránh lặp tên trùm ở ranh giới. Sau tầng 45 vẫn tiếp tục leo.
- Tính tiến trình, mùa và điềm theo tầng thật. Chỉ dùng số thứ tự riêng của các cụm hồ để giữ vòng trùm cũ. Cập nhật cả nơi dựng lại hành trình và nơi thực sự gọi trùm. Đưa ví dụ cho tầng 5, 6, 10, 11, 45, 46 và 50. Đo xem người chơi có phải chờ quá lâu để gặp lại trùm cũ.
- Mỗi tầng có một cơ chế sân chính. Cụm mới thay suất sự kiện của Vong Thuyền, Trúc Lâm, Âm Binh Quá Lộ và Quỷ Môn tương ứng. Kiểm tra cả chỗ xếp quái vào hàng đợi. Giữ các sự kiện đó ở hồ. Không cộng nguyên đội quái mới lên số địch cũ.
- Lập bảng tương tác với Thu Phong, Băng Hồ, Hồng Chung, điềm, Độ Kiếp và Huyết Thệ. Khi hai cảnh báo buộc người chơi đi hai hướng trái ngược, hoãn đòn sân theo tick hoặc bỏ lượt đó. Dọn vật nguy hiểm trước khi chọn sen, chuyển tầng, vào Độ Kiếp và kết liễu trùm. Không để vật trang trí chặn cú lướt.

## 3. Bốn bản đồ và bốn trận trùm

Mỗi cụm dùng cùng một nhịp học. Tầng đầu cho thấy quy luật mà sai một lần vẫn còn đường cứu. Tầng hai buộc chọn vị trí. Tầng ba phối hợp hai loài. Tầng bốn thêm một biến thể tinh anh. Trùm dùng lại tín hiệu người chơi vừa học và thay đúng một quy tắc ở pha hai. Mỗi cơ chế cho lợi thế khi làm đúng. Vẫn có cách thắng bằng di chuyển và đòn cơ bản nếu bỏ lỡ.

### I. Bến Giấy Dó · Xóa một nét để mở đường

Bến phơi giấy dưới trăng. Hai rãnh nước nông chạy dọc hai bên sân, guồng lớn ở bờ xa. Những tờ giấy ướt trên sàn ngả đen dần khi thấm mực. Mỗi rãnh có một bàn đạp hình lá ở đầu gần. Bước lên hoặc lướt qua để xả nước. Dòng nước không đẩy người. Nước xóa **phần đường chém nằm trong rãnh**, để lại một khoảng trắng đủ đi qua. Phần ngoài vẫn chém đúng hẹn.

| Đối thủ | Đọc và ứng phó |
| --- | --- |
| **Mặc Ly** | Chồn mực đuôi bút chạy xiên qua trước mặt, vẩy hai chấm mực rồi dừng liếm đuôi. Dẫn nó qua rãnh để rửa chấm hoặc đón đánh ở cuối đường chạy. Không để vết chân nào cũng gây sát thương. |
| **Bút Quỷ** | Thân cao, bút dài chống xuống đất. Nối hai chấm thành nét chém. Ngòi bút chạy đến đâu, viền nguy hiểm khép tới đó. Ngắt lúc nó còn nhấc bút, đi vòng đầu nét hoặc xả nước khi đã khóa nét. Thiếu chấm thì nó tự chấm một nét ngắn, chậm hơn. |
| **Song Bút Quỷ** | Mọc tay bút thứ hai, vẽ hai nét cắt nhau lệch nhịp. Đầu bút nâng cao ra tay trước. Hai nét phải có chung một lối thoát, kể cả khi cống đang hồi. |
| **Họa Sư Vô Danh** | Một tay áo rỗng kéo cả cuộn giấy qua mặt hồ. Pha một đặt từng nét ngang rồi quét cán bút. Rửa đứt nét khiến tay áo mắc vào guồng, trùm mất thế. Dưới nửa HP, nét đầu khô lại và in lên sân lần nữa sau một nhịp. Chỗ đã rửa vẫn trắng ở cả hai lần. Khi gục, ông viết được nét cuối cùng, cuộn giấy mở thành một đàn chim trắng. |

**Tình huống bắt buộc phải dựng.** Bút Quỷ khóa một đường ngang qua hai rãnh. Người chơi đang gần bàn đạp trái. Họ có thể xả bên trái rồi đi qua khe, đi vòng đầu nét hoặc lướt đúng lúc. Nếu xả bên phải thì chỉ bên phải mở. Thử mốc khóa ở tick 0, dòng nước đến chỗ giao sau 18 tick kể từ khi đạp, nét chém ở tick 72. Xử lý nước trước sát thương nếu trùng tick. Đạp ở tick 54 còn kịp, tick 55 đã muộn. Dùng chung hình học cho cảnh báo, vệt trắng và phép tính trúng đòn. Viết test ở cả hai mốc và hai mép khe.

Mốc 54 kiểm tra nước đến kịp. Kiểm tra riêng thời gian người chơi đi từ bàn đạp tới khe bằng lớp chậm nhất, tính cả bán kính thân và độ trễ phản ứng. Đặt lại bàn đạp hoặc kéo dài cảnh báo nếu thấy khe nhưng không thể tới. Đo khoảng cách trên sân thật.

### II. Sân Lò Men · Chọn nơi dựng bình phong

Miệng lò hình vòm ở bờ bắc, ba bàn xoay thấp đặt lệch tâm thành hình tam giác. Khối đất ướt trên bàn chỉ thành **bình phong gốm** khi một luồng lửa của địch nung trúng. Bình phong chặn một loạt đạn địch rồi nứt vỡ. Người, quái và đòn của người chơi đi qua được. Vẽ dưới dạng mảnh gốm lơ lửng có khe hở sát đất để tránh hiểu nhầm là tường đặc.

- **Tiểu Đồng Quạt Lửa** xòe quạt nan, lùi hai bước rồi thổi lửa theo hình quạt đã khóa hướng. Dụ nó nung bàn đất ở vị trí có lợi. Đánh ngắt sớm thì an toàn ngay nhưng mất chỗ nấp cho loạt đạn tới.
- **Bọ Men** bò ngang bờ, phồng bụng sứ lên rồi nhả một chùm mảnh men. Khiên bụng khép phía trước, lưng mềm. Nấp rồi áp sát, hoặc vòng sườn khi nó lấy hơi.
- **Bọ Men Hai Lò** phồng lần lượt hai khoang bụng. Bình phong đỡ loạt đầu, loạt sau để hở một góc theo hướng con bọ vừa xoay. Cổ nó nghiêng trước khi xoay.
- **Bà Chúa Lò** mang sáu cánh tay như nan bàn xoay. Pha một nung đất rồi bắn men từ miệng lò. Mảnh đạn đầu vỡ trên bình phong bật ngược làm nứt một tay, tạo thời cơ áp sát. Pha hai đổi điểm bắn sang một trong hai lò bên đã sáng miệng. Luôn chừa một khe giữa các chùm đạn nếu hết đất. Khi hạ trùm, sáu tay đỡ lấy chiếc bát nguyên lành đầu tiên.

**Điểm cần chứng minh.** Nếu sáu viên cùng loạt chạm ở các tick khác nhau, tấm gốm che hết phần loạt đi qua nó. Vết nứt đầu tiên báo tấm đã nhận loạt này và loạt khác sẽ xuyên qua. Nhiều mảnh va cùng tick chỉ phản lại một lần. Dùng đường bay thật để xác định phía được che. Sau khi vỡ, bàn xoay nặn lại đất trong một chu kỳ và dựng cờ vải khi sẵn sàng nung.

### III. Thủy Đình · Bẻ hướng một màn rối

Mái đình đổ bóng ở bờ xa. Hai dải sào tre chìm tỏa từ hai bên sân vào một vòng xoay giữa hồ. Đầu sào nổi bọt chạy trước con rối, báo đường lao. Bước lên một trong hai phiến sen bên hông để bẻ đầu sào sang nhánh tương ứng **trước tiếng phách khóa đường**. Mặt sen khép cho biết đã khóa. Vệt sóng chỉ rõ quỹ đạo cuối.

- **Rối Trâu** cúi sừng, cào nước rồi lao dọc sào. Dụ nó húc vào đám địch hoặc né ngang khi đường đã cố định. Húc trượt khiến nó quay bụng gỗ lên.
- **Chú Tễu Mất Bóng** nhảy lò cò đến phiến sen, giơ dùi định chốt sớm. Đánh bật nó trước khi dùi hạ, giành phiến bên kia hoặc bỏ vòng xoay và ra mép hồ. Nó không được đổi hướng sau khi đã báo đường cuối.
- **Rối Trâu Song Sào** có thêm rối nghé chạy sau. Nó đi theo nhánh ban đầu dù trâu lớn đã đổi hướng. Báo hai đường bằng dấu móng to và nhỏ, khởi chạy cách nhau đủ để đi bộ ra ngoài.
- **Ông Trùm Phường Rối** tự đứng trên mặt nước, sau lưng đeo một thủy đình thu nhỏ. Pha một điều khiển trâu lao rồi quét sào. Bẻ đường trâu về chân ông để gãy sào. Pha hai ông tự bước vào vòng xoay thay cho trâu, để hở lưng sau khi lướt qua. Khi hạ trùm, sào rời khỏi tay ông và cả phường rối tự cúi chào.

**Điểm cần chứng minh.** Điều khiển bằng di chuyển, không cần nút tương tác hoặc trỏ chuột. Chỉ ghi một lần khi bước vào phiến, có quy tắc rõ khi hai bên cùng tác động một tick. Qua thời điểm khóa, mọi tác động phải chờ nhịp mới.

### IV. Đài Trống Đồng · Giành lấy nhịp đáp

Một mặt trống khổng lồ chìm ngang nước, giữa có ngôi sao đúc nổi thấp. Vành ngoài chia thành các cung họa tiết chim Lạc. Đòn đầu của địch gõ vào một cung. Cung đối diện sáng dần và sẽ **lặp lại đòn đó**. Đứng trong dấu chân chim khi hai vành khép để đổi nhịp đáp thành sóng đánh quái. Có thể đến sớm đứng chờ. Muốn an toàn, rời cả hai cung. Không cần nghe được âm thanh để canh nhịp.

- **Cò Đồng** co chân, mỏ hướng vào cung sắp gõ. Đòn mổ hẹp và dài. Dụ nó gõ về một cung trống để nhịp đáp đi qua bầy quái phía bên kia.
- **Lực Sĩ Bịt Mặt** giơ chày bằng cả hai tay, nện một cung rộng rồi quỳ. Có thể tranh nhịp đáp hoặc tận dụng ngay lúc nó quỳ để dồn sát thương.
- **Cò Đồng Lệch Phách** gõ nhẹ một lần làm vành dừng giữa chừng, chân còn co. Chỉ khi đặt chân xuống thì vành mới khép. Cho người chơi thấy một lần gõ nhẹ vô hại trước lần thật.
- **Người Giữ Tiếng Cuối** khoác áo ghép từ vành trống vỡ. Pha một ra từng cặp gọi và đáp. Giành đúng nhịp làm rơi một mảnh áo. Pha hai xoay vành ngoài một cung trước khi đáp. Bóng chim bay đến đâu, dấu chân hiện ở đó, sau khi khóa thì không xoay thêm. Khi hạ trùm, mặt trống lặng đi và bốn giọng thợ vang lên trong một nhịp thở.

**Điểm cần chứng minh.** Nhịp do tick mô phỏng quyết định. Khóa đích đủ sớm để đi bộ ra khỏi cung. Xét vị trí đúng một lần trước khi tính sát thương. Chặn việc sóng phản tự ghi thêm nhịp hoặc nhận thưởng hai lần. Thử khi tắt tiếng, giảm hiệu ứng, tạm dừng giữa hai nhịp và phát lại ở tốc độ khác.

## 4. Tính năng để người chơi muốn quay lại

1. **Dư Đồ Tứ Nghệ.** Mở rộng trang Bản đồ hiện có. Mỗi chặng đã đi hiện hình xưởng, mùa, điềm, trùm đã lộ diện và một hình nhỏ mô tả thao tác địa hình. Chặng hiện tại có một câu gợi ý theo tình huống, chẳng hạn “Đạp lá mở cống. Đi qua khe trắng.” Khôi phục đúng sau khi tải lại, không tiết lộ chặng chưa đi hoặc tên trùm chưa xuất hiện.
2. **Mượn Nghề.** Lần đầu dùng thành công địa hình ở mỗi tầng thường, tích một lần phản công. Khi có mục tiêu hợp lệ kế tiếp, một con dấu sáng trên sân trong tối đa 4 giây. Người chơi chọn lướt qua dấu hoặc giữ lượt lướt để tự cứu. Dấu giấy xóa nét đang chờ gần nhất, dấu gốm nung một bàn đất còn ướt, dấu rối làm con rối đang lấy đà hụt chân, dấu đồng giành nhịp đáp đang chờ. Dấu tắt khi hết cơ hội. Không kích hoạt dây chuyền, không cộng điểm trực tiếp, không mang qua tầng. Đo xem người chơi có bị buộc lướt vào nguy hiểm khi định né hay không.
3. **Dấu Nghề.** Mỗi xưởng có một thử thách quan sát được. Đi qua khe vừa rửa đúng lúc nét chém rơi, phản một loạt men vào tay trùm, bẻ sào để trâu húc chủ, hoặc giành hai nhịp đáp liên tiếp. Hiện tiến độ trong Vạn Hồn Lục. Hoàn thành mở một mảnh tranh kể chuyện người thợ. Ghép bốn mảnh thành một tranh chung. Chỉ lưu thành tích của lượt đủ điều kiện, kể cả khách chơi cục bộ. Không cộng chỉ số lâu dài hay tạo tiền tệ mới.
4. **Luyện Cảnh.** Từ sổ quái hoặc màn hình sau khi thua, mở đúng bài tập trong Sandbox. Có thể xem mẫu, thử lại cùng seed và đổi lớp. Sau lần thử, chỉ ra một nguyên nhân có thể sửa, chẳng hạn “Nước tới muộn 6 tick” kèm khoảng thời gian dễ hiểu. Dùng lại chức năng tập đòn hoặc xem lại khi có sẵn. Phân biệt bài tập dựng lại với phát lại chính xác lượt vừa thua. Thoát bài tập phải giữ nguyên lượt đang lưu.

## 5. Biến ý tưởng thành trận đánh chơi được

### Hồ sơ thiết kế trước khi dựng

- **Mỗi sân** có sơ đồ nhìn từ trên xuống, trục XZ, kích thước, nơi vào, vị trí vật cản, vùng sinh quái, điểm tương tác, đường chạy của ba lớp, vùng nguy hiểm và lối thoát. Vẽ một trạng thái yên và một trạng thái nguy hiểm nhất. Ghi vật nào chỉ để nhìn, vật nào cản thân hoặc chặn đạn.
- **Mỗi tầng** có đội hình theo từng nhóm, loài cũ giữ lại, loài bị thay, số địch đồng thời, bài học, điều kiện kết thúc, khoảng nghỉ và phần thưởng. Ở Bến Giấy Dó, cho Mặc Ly để vết rồi guồng tự xả nước rửa một lần ở tầng đầu. Sang tầng hai mới đòi người chơi tự đạp cống trước đòn của Bút Quỷ. Tầng ba phối hợp hai loài, tầng bốn dùng Song Bút Quỷ và tầng năm gặp Họa Sư.
- **Mỗi loài** có tên VI/EN, mã ổn định, bóng dáng nhận ra từ xa, vai trò, tầm phát hiện, cách di chuyển, mục tiêu, đòn đánh, nhịp nghỉ, phản ứng khi bị ngắt, điều kiện chết và chi phí dựng hình. Đưa số thử cho HP, sát thương, tốc độ, hồn và điểm so với một loài cũ cùng vai trò ở cùng tầng.
- **Mỗi đòn** ghi thời điểm báo, khóa hướng, có hiệu lực, hết nguy hiểm và hồi thế bằng tick cùng giây. Vẽ vùng trúng theo mét. Ghi rõ có thể né, đỡ, ngắt, phản hoặc lợi dụng ra sao. Nêu thứ tự xử lý khi kẻ ra đòn chết, bị đẩy, bị choáng hoặc đổi pha đúng tick gây sát thương.
- **Mỗi trùm** có màn ra mắt ngắn, hai đòn cơ bản, một chiêu dùng địa hình, một thay đổi ở pha hai, khoảng phản công, kết liễu và phần thưởng. Kiểm tra Đoạn Hồn, Hộ Pháp, mở sổ, Luận Kiếm và Boss Rush theo điều kiện đang có của từng lớp và chế độ. Thiết kế rõ cách luyện trùm phụ thuộc địa hình khi sân luyện thiếu đạo cụ.

### Ba cách vượt cùng một hiểm họa

Viết một tình huống có thể chơi lại cho mỗi cặp **bản đồ × lớp**. Ví dụ ở Bến Giấy Dó, Kiếm Sĩ ép sát Bút Quỷ lúc nó nâng bút, Võ phu chặn đường rút của nó rồi dùng đòn gần, Trận sư đặt trận ở đầu khe và dụ cả bầy đi qua. Xác minh từng hành động bằng bộ chiêu thật của Tháp. Cả ba đều có thể mở nước chỉ bằng cách bước lên bàn đạp. Không khóa cơ chế sau phi kiếm, một phước lành, một trang bị hoặc một nút mới.

### Hình ảnh và âm thanh

- Duy trì hồ đêm, vật liệu có nét cọ, sơn ta, đá ướt và đồng cũ. Nhận ra bốn sân qua giàn giấy dài, ba vòm lò, mái thủy đình và mặt trống đồng ngay từ ảnh đen trắng. Dành xanh lam lạnh cho nhân vật và hồn, đỏ son cho hiểm họa theo quy ước dự án. Kiểm tra cả bảng màu hỗ trợ thị giác.
- Phân biệt đòn bằng hình, hướng và nhịp. Đường mực bị cắt phải có khoảng trống thật, bình phong có vết nứt, đầu sào có vệt bọt, nhịp trống có vành khép. Dùng tiếng guồng, tiếng rạn men, tiếng phách và tiếng trống làm tín hiệu phụ. Giữ cảnh báo khi tắt âm, giảm chuyển động và giảm hiệu ứng.
- Ở mức đồ họa thấp, vẫn thấy được phạm vi, thời điểm và lối thoát khi kỹ năng người chơi phủ kín sân. Tải tài nguyên theo cụm, giải phóng khi chuyển cảnh. Bản thử có thể dùng hình khối 3D tạm với chuyển động đủ đọc. Ghi rõ phần tạm. Bản hoàn thiện cần hình dáng, vật liệu, hoạt ảnh và hiệu ứng riêng.

## 6. Triển khai và kiểm chứng

**Luật chơi.** Giữ mô phỏng TypeScript trong `src/game` ở 60 tick/giây. Dùng RNG có seed, phép toán và thứ tự xử lý ổn định theo quy ước dự án. Tách dữ liệu bố trí sân khỏi trạng thái riêng của từng lượt. Không ghi đè mảng vật cản dùng chung. Đưa mọi đòn mới vào cơ chế giới hạn số đòn cùng lúc của `enemies/director.ts` hoặc giải thích cách phối hợp tương đương. Hình ảnh, âm thanh, FPS và tốc độ tải không được quyết định trúng đòn.

**Dữ liệu và xếp hạng.** Lần theo cách tạo mã phiên bản luật trước khi sửa mô phỏng. Giữ hợp đồng `replay(tape, seed, mostTicks)`. Xác minh cùng bộ luật, seed, lớp, lựa chọn đầu lượt và chuỗi thao tác cho cùng diễn biến, HP, tầng và điểm trên trình duyệt và bộ chạy lại. Không dùng riêng cờ giao diện để đổi luật lượt xếp hạng. Tách bản thử khỏi lượt thường, Nhật Luyện, Tầng Kiếp và dữ liệu đã lưu. Khi tích hợp bản đầy đủ, chuẩn bị phiên bản luật mới, cách đọc lượt cũ và cách quay về phiên bản trước. Không tự mở mùa, đẩy mã hay triển khai dịch vụ.

**Giao diện.** Theo `HudState` và `GameCommands` hiện có. Đưa chuỗi VI/EN vào từ điển, dùng tên trong `glossary` và `foes`. Thử đổi ngôn ngữ giữa trận, bàn phím và chuột, tay cầm, màn hình cảm ứng. Hiển thị hướng nguy hiểm ngoài màn hình khi phù hợp. Tránh thêm thanh trạng thái thường trực cho từng cơ chế.

**Chạy theo thứ tự sau khi có yêu cầu triển khai.**

1. Ghi số đo của bản gốc. Hoàn thành Bến Giấy Dó từ màn chọn tới khi hạ trùm và chơi lại. Dùng seed cố định, ghi thao tác tái hiện một lần thành công và một lần thất bại. Sửa lỗi trước khi nhân rộng cách làm.
2. Với phạm vi toàn bộ, hoàn thành từng sân còn lại và bốn tính năng. Kiểm tra giao giữa hai cụm, hồi sinh trong bài tập, thoát giữa trận, khôi phục lượt và ít nhất hai chu kỳ leo tháp. Không tạo mã giữ chỗ để tính là xong.
3. Viết test cho đúng/sai thời điểm, ngoài/trong vùng, hai sự kiện cùng tick, quái chết trong lúc ra đòn, trùm đổi pha, vật triệu hồi còn sót, không còn mục tiêu hợp lệ và không còn lối ra. Kiểm tra quái không kẹt sau vật cản, điều kiện qua tầng không đếm nhầm, không nhân hồn hoặc điểm.
4. Kiểm tra dự án bằng các lệnh còn phù hợp với `package.json` và phiên bản hiện tại. Mở rộng bài thử để chúng thực sự đi vào sân mới. Ghi rõ bài nào chỉ kiểm tra hồi quy phần cũ.

```sh
pnpm typecheck
pnpm exec vitest run tests/waves.test.ts tests/course.test.ts tests/determinism.test.ts tests/tape.test.ts tests/daily.test.ts
pnpm test
pnpm assets:check
pnpm build
node scripts/verify/practice.mjs
node scripts/verify/tower-balance.mjs --runs=192 --from=80000
```

5. So sánh cùng seed ở ba trình độ với cả ba lớp. Theo dõi tầng trung vị, thời gian qua từng sân, sát thương theo nguồn, tỷ lệ dùng đúng cơ chế và nguyên nhân chết. Dùng mốc chênh lệch tầng trung vị tối đa 10% giữa các lớp ở cùng trình độ trong `docs/mmorpg/expansion-balance.md`. Nếu bot chưa biết dùng sân, báo rõ và bổ sung tình huống có kiểm soát. Không suy ra trải nghiệm người thật chỉ từ bot.
6. Đo cùng thiết bị, khung nhìn và thiết lập theo `docs/web-perf-report.md`. Dùng mốc tham chiếu 95% khung hình trong 20 ms ở mức vừa, 33,3 ms ở mức thấp qua 300 giây. So bộ nhớ sau nhiều lần vào, ra và đổi sân. Ghi số đo gốc, số mới, phần chênh và điều kiện đo. Tách kết quả giả lập cảm ứng khỏi thiết bị thật.

## 7. Bàn giao

- **Chỉ thiết kế** — Viết `docs/tower/tu-nghe-tran-hon.md` gồm 4 sơ đồ, bảng đủ 20 tầng, hồ sơ 8 loài, 4 tinh anh, 4 trùm, 12 tình huống theo lớp, luồng 4 tính năng và thứ tự triển khai. Phân biệt số đề xuất với số đo. Dừng ở tài liệu.
- **Bản chơi thử** — Bàn giao thiết kế trên và cụm Bến Giấy Dó chạy được. Cho đường vào từ giao diện, lệnh khởi động, seed thử, thao tác tạo khe trắng, cách gọi lại trận trùm và bằng chứng cho ba lớp. Ghi rõ những phần chỉ mới có trong thiết kế.
- **Toàn bộ** — Bàn giao đủ nội dung, cập nhật hướng dẫn chơi thử và báo cáo kiểm chứng. Kèm ảnh từ camera thật của mỗi sân lúc yên và lúc đông nhất, kết quả test, số đo, lỗi còn mở và cách tắt phần mở rộng. Kiểm tra cả một lượt hồ cũ.

Nếu tiếp tục phiên trước, đọc tài liệu và mã hiện tại, kiểm tra lại mốc gần nhất rồi làm tiếp phần còn thiếu. Nếu chỉ có chat, trả bản thiết kế bằng Markdown và nói rõ giới hạn thực thi. Trong báo cáo cuối, đặt **cách vào chơi và điều cần thử đầu tiên** lên đầu khi đã có bản chạy được. Chỉ đánh dấu đạt khi có bằng chứng.
