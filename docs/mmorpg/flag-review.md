# Rà soát các tính năng chưa mở

**Cập nhật.** Bản sửa cho cả tám tình huống ở `codex/world-handoff-repairs` đã merge qua [PR 245](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/245). Tên trang là của lúc rà soát: từ 31/12/2026 nhiều phần đã mở, còn bang hội và `pvp` vẫn đóng. [Kết quả và giới hạn](handoff-checks.md) tách phần đã kiểm trước Hub II với phần còn chờ. Các bước và số dòng bên dưới mô tả mã gốc tại `e4ded6d`.

Mốc kiểm tra là [`e4ded6d`](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/e4ded6d9c77a12f5b54ec6acfa3a0cc3aef21c29) ngày 28/12/2026. Cấu hình triển khai tại mốc này chỉ có `realm,classes`. Các tình huống dưới đây dùng nhân vật giả lập. Không có kết luận nào về tài sản của người chơi trên máy chủ công khai.

**Kết quả** gồm 7 lỗi tái hiện được với PostgreSQL tạm và 1 lỗi chỉ tái hiện ở cấp mô phỏng. Ưu tiên kiểm tra lại quyền bang và đối soát kho trước khi mở tính năng liên quan. Chưa thấy nhân bản vật phẩm hoặc trả thưởng hai lần trong các ca đã thử.

| Mã | Mức độ | Hiện tượng | Phạm vi kiểm chứng |
| --- | --- | --- | --- |
| [01](#01) | Cao | Người đã bị hạ chức vẫn nhận quyền bang chủ | PostgreSQL, mở lại kho dữ liệu |
| [02](#02) | Cao | Thuần Hươu tuyết khiến sổ kho báo thiếu dây cương | PostgreSQL, đối soát trước và sau |
| [03](#03) | Vừa | Người vừa trở lại diện tân binh vẫn vào trận giữ đèn | Hai bang, bốn nhân vật và PostgreSQL |
| [04](#04) | Vừa | Hành Khí chấm sai cả gom và chia kiếm ở cự ly gần | Mô phỏng từng nhịp và lưu bài |
| [05](#05) | Vừa | Võ phu hoàn thành lời hẹn kết duyên của Kiếm tu | PostgreSQL, đổi lớp hai lần |
| [06](#06) | Thấp | Thử sở trường ở lớp mới làm mất lựa chọn đang thử ở lớp cũ | PostgreSQL, đổi lớp hai lần |
| [07](#07) | Thấp | Qua đò làm mất thời gian đã tích cho bạn đường | Hai vùng và PostgreSQL |
| [08](#08) | Thấp | Cùng hành động chặn, thứ tự người đấu quyết định kết quả | Mô phỏng cập nhật giữa trận |

Mức **cao** dành cho quyền quản lý bang hoặc độ tin cậy của sổ đối soát toàn thế giới. Mức **vừa** dành cho sai tư cách thi đấu hoặc sai tiến độ được lưu. Mức **thấp** dành cho phần thử dở, thời gian có thể tích lại hoặc trường hợp chưa chứng minh được qua giao diện.

<a id="01"></a>
## 01 · Đề nghị trao chức còn hiệu lực sau khi hạ chức

1. Tạo bang với A là bang chủ, B là phó bang. Cả hai có phiên vừa xác thực trong 10 phút.
2. A chọn **Trao chức** cho B. Trước khi B trả lời, A đổi B thành tân binh. Không bấm hủy đề cử riêng.
3. B mở lại sổ bang và chọn **Nhận chức** trong hạn đề nghị. Đọc lại cả hai nhân vật sau khi mở lại kho dữ liệu.

**Quan sát.** Ngay trước khi nhận, B có `rank = 0`. Sau khi nhận, B có `rank = 3` và là chủ bang. Đề nghị chỉ đòi hỏi cấp phó lúc lập. Khi người được đề nghị mất cấp phó, cần hủy đề nghị hoặc yêu cầu bang chủ xác nhận lại trước khi chuyển quyền.

**Vị trí.** [guilds.ts](../../server/world/guilds.ts#L108) trong `transfer`, [đổi chức](../../server/world/guilds.ts#L306) và [đề nghị, nhận chức](../../server/world/guilds.ts#L366). [Giao diện](../../src/ui/WorldCommunity.tsx#L406) cho phép cả hai thao tác trong lúc đề nghị còn mở.

<a id="02"></a>
## 02 · Dùng dây cương hợp lệ làm sai đối soát kho

1. Chuẩn bị nhân vật đã xong việc phụ chương IV, có một dây cương trong kho và chưa sở hữu hươu. Chạy `WorldStore.reconcile()` để chốt số đầu kỳ, kiểm tra `ok = true`.
2. Tại Miếu cổ, thuần Hươu tuyết bằng `path:pet:deer`. Gửi lại đúng mã yêu cầu một lần, rồi về bến chọn lại hươu bằng mã mới.
3. Mở lại kho dữ liệu và đối soát lần nữa.

**Quan sát.** Nhân vật sở hữu đúng một hươu và còn 0 dây cương. Sổ báo `ok = false`, `wrongReceipts = 1`, chênh đồng bằng 0. Dòng `reins` có đầu kỳ 1, nhập 0, dùng 0, cuối kỳ 0, chênh −1. Sổ phải tính dùng 1 ở lần thuần đầu tiên và 0 khi chọn lại. Đây là cảnh báo sai về tài sản. Không có bằng chứng bị trừ hai lần hay chợ bị khóa vì sai số này.

**Vị trí.** [keep](../../src/world/animals.ts#L99) tiêu một dây cương. [flow](../../server/world/goods.ts#L104) chưa tính khoản đó khi [follow](../../server/world/books.ts#L78) so từng biên nhận với biến động kho.

<a id="03"></a>
## 03 · Mất tư cách thành viên sau đăng ký vẫn được giữ đèn

1. Lập hai bang, mỗi bên có hai người đủ tư cách và đã ở bang hơn 72 giờ. Hẹn, nhận lịch và đăng ký đủ bốn người.
2. Trước giờ đấu, bang chủ đổi một người đã đăng ký từ thành viên thành tân binh. Kiểm tra cấp 0 và thời hạn thử việc còn ở tương lai.
3. Đưa đồng hồ lịch đấu tới giờ hẹn ở cả sổ bang và bản sao trên nhân vật. Cho bốn người có mặt tại bến, cùng xác nhận vào sân. Sau đếm ngược, cho đối thủ rút lui. Lưu kết quả hai lần với cùng mã trận, mở lại kho dữ liệu.

**Quan sát.** Tân binh vẫn vào sân và có tên trong kết quả. CSDL chỉ có một trận và sổ cá nhân có một dòng. Sai ở quyền tham gia, việc gửi lại không tạo thêm trận. [Luật chốt danh sách](expansion-plan.md#L280) yêu cầu kiểm tra lại tư cách khi chốt.

**Vị trí.** [warAction](../../server/world/lanternWars.ts#L90) kiểm tra tư cách lúc đăng ký. [guildAction](../../server/world/guilds.ts#L306) đổi cấp mà vẫn giữ tên. [Versus.action](../../server/world/versus.ts#L188) kiểm tra mã bang và lịch khi vào trận nhưng bỏ qua thời gian thử việc. [closeMatch](../../server/world/lanternWars.ts#L118) đối chiếu danh sách đã lưu.

<a id="04"></a>
## 04 · Hành Khí đọc thiếu thanh kiếm đã trúng ngay lúc phóng

Dùng Kiếm tu tại hình nhân, tắt tự đánh. Tính khoảng cách tới kẻ chắn lối thứ nhất. Đi thẳng từ điểm bắt đầu về phía đó và dừng ở khoảng 0,92 m. Giữ chế độ **gom**, phóng một lượt và chờ kiếm đáp. So với lần đứng yên tại điểm xuất phát cách 7 m.

| Bài | 7 m | 0,92 m | Kết quả đúng khi gom |
| --- | --- | --- | --- |
| `art:breath:2` · Gom | Qua | Báo kiếm bị chia lẻ | Qua |
| `art:breath:3` · Chia | Chưa qua | Qua dù chưa chia | Chưa qua |

**Quan sát.** Với bài chia, bắt đầu ở 3/5. Sau khi trả bộ mượn, lưu, mở lại kho dữ liệu và gửi lại cùng kết quả, sổ ở 4/5. Hai kiếm đều nhắm cùng một địch. Kinh Lôi đã trúng trong nhịp phóng, chỉ còn Nguyệt Đao đang bay. So mã đích còn lại với `undefined` khiến bài chia được tính đúng và bài gom bị tính sai.

**Vị trí.** [Zone.step](../../src/world/zone.ts#L1399) xử lý [kiếm đã tới đích](../../src/world/zone.ts#L721) trước khi [Paths.judge](../../server/world/scenes.ts#L504) đọc `z.flying`. [Dojo.play](../../server/world/dojo.ts#L354) chuyển kết quả sang sổ.

<a id="05"></a>
## 05 · Lời hẹn của Kiếm tu nhận công từ Võ phu

1. Dùng Kiếm tu đã học đủ 5 bài Truy Ảnh, đã qua bài cơ bản `slash`, có 240 thông thạo họ này và đang đeo nó. Tại lò chọn `art:vow:slash`. Kiểm tra chưa hoàn thành chuyến săn.
2. Đổi sang Võ phu ở bia đá. Hạ một quái bằng hệ `slash` của Võ phu. Lưu biên nhận hạ quái và mở lại kho dữ liệu.
3. Sau 31 ngày theo đồng hồ thử, đổi lại Kiếm tu. Không hạ quái thêm, về lò chọn `art:bind:slash`.

**Quan sát.** Khi còn là Võ phu, thông thạo `slash` của lớp này mới bằng 1 nhưng `arts.met` đã thành `true`. Kiếm tu kết duyên thành công. Việc hạ quái bằng quyền không nên tính là dùng họ kiếm đã hẹn. Gửi lại cùng biên nhận hạ quái vẫn chỉ tăng 1 tu vi.

**Vị trí.** [artLoot](../../src/world/arts.ts#L269) so mã họ dùng chung giữa ba lớp. [Điều kiện hẹn và kết duyên](../../src/world/arts.ts#L435) kiểm tra quyền dùng Truy Ảnh ở lò, thiếu kiểm tra tương ứng khi ghi công.

<a id="06"></a>
## 06 · Hai lớp ghi đè sở trường đang thử

1. Chuẩn bị Võ phu đủ cảnh, đã học xong Tá Lực và chưa có lần sử dụng ngoài đường. Tại lò, mang Tá Lực đi thử ở bộ 1. Kiểm tra `tried(h) = 'body'`.
2. Đổi sang Trận sư. Dùng bộ 1, đủ bài Trấn Lộ và ít nhất một hệ đang đeo đạt 240 thông thạo. Mang Trấn Lộ đi thử trước khi hoàn thành lần thử của Võ phu.
3. Đủ hạn đổi lại Võ phu, mở lại kho dữ liệu và xem bộ 1.

**Quan sát.** `tried(h)` trả về `undefined`. Chỉ còn `trial = { art: 'ward', set: 0 }`. Cần chọn lại Tá Lực. Các bài đã học vẫn đủ. Phần mất là lựa chọn tạm mà luật [tried](../../src/world/arts.ts#L256) dự kiến giữ đến khi quay lại lớp đó.

**Vị trí.** [wear](../../src/world/callings.ts#L117) cất các bộ riêng cho mỗi lớp. [walkArt](../../src/world/arts.ts#L469) chỉ có một ô thử dùng chung.

<a id="07"></a>
## 07 · Đổi vùng làm mất thời gian của bạn đường

1. Mang Cáo trúc, đã mở đò, hoạt động đủ 5 phút ở bờ nhưng chưa hạ địch để chốt chuyến. Có thể đặt `petTicks = 300 * HZ` trên nhân vật giả tại thuyền để cô lập bước đổi vùng.
2. Sang hồ thành công bằng quy trình giữ chỗ, chuyển quyền vùng và xác nhận chuyến đò. Không ngắt kết nối hoặc đổi thú.
3. So bộ đếm của nhân vật hai bên bờ trước khi hạ địch.

**Quan sát.** Cùng một cáo, thời gian từ 18.000 nhịp về 0 và số chuyến vẫn bằng 0. Phải tích đủ 5 phút lần nữa. [Mô tả cho người chơi](../../src/ui/WorldStable.tsx#L41) chỉ yêu cầu hoạt động 5 phút rồi góp công hạ địch. Các chuyến đã chốt không mất.

**Vị trí.** [Bộ đếm và điều kiện nhận công](../../src/world/zone.ts#L1319) nằm trên nhân vật trong vùng. [Actor.location](../../server/world/region.ts#L102) không mang số nhịp sang vùng mới. [Nhân vật mới trong vùng](../../src/world/hits.ts#L39) bắt đầu từ 0.

<a id="08"></a>
## 08 · Thứ tự duyệt người đấu làm thay đổi kết quả chặn

1. Dùng mô phỏng `fight()` trong [versus.test.ts](../../tests/world/versus.test.ts#L54). A mở cờ trước, B mở sau. Thứ tự trong trận là B rồi A. Chạy 6 giây để qua đếm ngược.
2. Như [bài kiểm tra chặn](../../tests/world/versus.test.ts#L344), thêm A vào danh sách chặn của B trên nhân vật gốc đang chờ ngoài sân, tiến một nhịp. Lặp lại từ đầu với A chặn B.
3. So kết quả trong `z.settlements`.

**Quan sát.** B chặn A thì B bị tính rút lui, có một kết quả. A chặn B thì trận biến mất, không có kết quả. [Versus.step](../../server/world/versus.ts#L359) kiểm tra người đang duyệt có chặn ai trước khi kiểm tra [chặn hai chiều](../../src/world/community.ts#L159). Nếu gặp người bị chặn trước, máy chủ hủy trận trước khi xét người chủ động chặn.

**Giới hạn.** [Region.action](../../server/world/region.ts#L377) chặn lệnh sổ bang và liên hệ trong lúc đấu. Ca này kiểm tra trạng thái chặn được cập nhật giữa trận ở cấp máy chủ. Chưa xác nhận được cách tạo trạng thái này qua giao diện thông thường.

## Phạm vi kiểm thử và đối chứng

Chạy trên Windows với Node 24, PostgreSQL 18.7 tạm chỉ nghe loopback, mỗi ca CSDL có schema riêng theo [isolated](../../tests/world/isolated.ts). Dùng các tính năng của nhân vật thử trong fixture. Không sửa cấu hình triển khai. Các bước mở lại dùng kết nối `WorldStore` mới vào cùng schema.

- **507/507 bài qua trong 21 tệp** thuộc `tests/world`. Nhóm võ học và lớp gồm `arts`, `arts-page`, `scene-callings`, `scenes`, `depth`, `depth-page`, `callings`, `teaching`. Nhóm giao đấu và bang gồm `versus`, `matches`, `guilds`, `guilds-page`, `works`. Nhóm thú và kinh tế gồm `companions`, `runs`, `workshop`, `market`, `parcels-page`, `economy`, `books`, `erase`. Chạy Vitest với `WORLD_TEST_DB` trỏ đến cụm tạm, một tiến trình kiểm thử và giới hạn 30 giây mỗi bài. Các ca riêng ở trên nằm ngoài con số 507.
- **Công trình bang.** Đã kiểm tra cộng điểm dư sang công trình sau, giữ kỷ vật của công trình đã hoàn thành, trừ tro khi treo đèn đúng giá và gửi lại cùng lệnh. Chưa thấy cấp trùng kỷ vật hay trừ tro hai lần.
- **Chợ và trao tay.** Thử riêng với A và B mỗi người 100 đồng và 2 phôi tự do. A đưa 1 phôi, B đưa 50 đồng, cả hai khóa, chỉ A chốt. Mở lại kho dữ liệu khi cả hai đã rời phiên và chạy dọn giao dịch hai lần. Mỗi người có lại 100 đồng, 2 phôi, không còn giao dịch treo.
- **Mua ngay.** Tiếp tục từ số dư trên, A đăng 1 phôi giá 50, B mua. Mở lại rồi gửi lại cùng mã mua. A còn 1 phôi và 145 đồng, B có 3 phôi và 50 đồng. Tổng 4 phôi, 195 đồng trong ví và 5 đồng phí. Các bài sẵn có còn kiểm tra trả giá bằng nhau, hoàn giá bị vượt, chốt lô sau khởi động lại, hàng khóa và duyệt bù hàng.
- **Bài nâng cao và tranh đèn.** Đã chạy các bài biến thể trên cầu, người lái đò, đường trúc, thay người và đóng trận. Lỗi 04 nằm ở bài cơ bản. Việc gửi lại cùng mã bài hoặc mã trận trong các ca 03 và 04 không tạo thêm tiến độ hay bản ghi.
