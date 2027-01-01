# Chơi thử và vận hành thế giới mở

## Bản mời trên K3s

Mở [Bến Đèn trên máy chủ thử](https://soul-stealer.alandev.io.vn/?world) hoặc chọn **Open World** từ màn hình đầu. Nhân vật mới cần tên và mã mời do người vận hành cung cấp riêng. Nhân vật đã có trên trình duyệt này dùng **Tiếp tục**. Sau khi vào, nhấn tên kiếm sĩ → **Khôi phục** để tạo mã dùng một lần cho thiết bị khác. Mã mời dùng khi tạo nhân vật mới. Mã khôi phục cho phép chuyển quyền truy cập nhân vật nên cần giữ riêng.

Bản mời dùng PostgreSQL trên cluster, tách khỏi kho cục bộ bên dưới. Cấu hình khi mở thử là bốn chỗ mỗi vùng. Xem [triển khai qua Argo CD](../DEPLOYMENT.md), [giới hạn còn phải kiểm chứng](playtest.md#checklist) và [kế hoạch mở rộng](expansion-plan.md#scope).

## Vào Bến Đèn

Tại thư mục gốc, dùng Node 24, pnpm theo phiên bản trong `package.json` và Docker đang chạy.

```sh
pnpm install --frozen-lockfile
pnpm world
```

Mở [trang chính](http://127.0.0.1:5188/) rồi chọn **Open World**, hoặc [vào thẳng Bến Đèn](http://127.0.0.1:5188/?world). Khi nhập tên lần đầu, trình duyệt nhận cookie `hk_world` có hạn 180 ngày cho đường dẫn `/world`. Tên có thể trùng. Máy chủ nhận diện nhân vật theo phiên. Dùng hai hồ sơ trình duyệt riêng cho hai người. Tab thứ hai trong cùng hồ sơ cần tiếp quản phiên một cách tường minh.

Khi thiết bị báo mất mạng, dòng **Đang nối lại…** hiện ngay. Nếu kết nối vẫn mở nhưng không nhận được dữ liệu trong 3 giây khi chơi, game tự kết nối lại. Lúc máy chủ tạm dừng để ghi dữ liệu, ngưỡng này là 10 giây. Đừng tạo kiếm sĩ mới. Máy chủ giữ chỗ trong 30 giây sau khi mất liên lạc. Quá hạn, kiếm sĩ còn sống trở lại điểm xuất phát của vùng và mất hồn tạm. XP, tro và chiêu đã lưu vẫn còn.

Để chuyển thiết bị, nhấn tên kiếm sĩ ở góc trên trái → **Khôi phục** → **Tạo mã khôi phục**. Lưu mã ở chỗ riêng. Mã chỉ hiện một lần và có hiệu lực 90 ngày. Mã mới thay thế mã cũ. Tại màn hình vào thế giới trên trình duyệt mới, chọn **Dùng mã khôi phục**. Khi dùng thành công, mã hết hiệu lực và phiên trên thiết bị cũ kết thúc. Tạo mã kế tiếp nếu còn cần chuyển máy. Nếu mất cả cookie và mã, chỉ tên nhân vật không đủ để đăng nhập lại. Nếu mất mạng đúng lúc dùng mã, nhập lại chính mã đó trong cùng thẻ trình duyệt trong mười phút là vào được.

`pnpm world` dựng máy chủ Node ở `127.0.0.1:8092`, Vite ở `127.0.0.1:5188`. Dừng bằng Ctrl+C. Lệnh sau khởi động lại cùng vùng. Lần đầu, nếu chưa có `WORLD_DB`, trình khởi chạy tạo container PostgreSQL 18 riêng và lưu thông tin kết nối trong `.data/world-local.json`. Không chia sẻ tệp này. Giữ container và ổ dữ liệu của nó để giữ tiến trình. Có thể dùng `WORLD_DB` trỏ tới một database PostgreSQL riêng do bạn quản lý. Không dùng chung với dữ liệu thật khi thử nghiệm. Thay đổi mã phía máy chủ cần khởi động lại.

## Điều khiển và chuyến đầu

Màn hình tiêu đề, thanh máu, quạt kiếm, bảng chọn và cảm ứng dùng các thành phần của Hồn Kiếm. Chế độ này đọc tùy chỉnh phím hiện có. Từ 31/12/2026 cờ `keys` của trang đã mở: bốn chiêu nằm ở Q, E, R, F trong mọi chế độ và Thế Giới Mở có phím riêng cho các trang. Trước đó Q mở Kiếm phổ, R mở bản đồ, X mở Đồng hành, F bật tự chém và E phóng kiếm. Bảng phím nằm ở `src/engine/commands.ts`.

| Thao tác | Bàn phím hoặc chuột | Tay cầm |
| --- | --- | --- |
| Di chuyển | WASD hoặc phím mũi tên | Cần trái |
| Chém và đỡ | J hoặc chuột trái | Nút trái |
| Lướt | Space hoặc Shift | Nút dưới |
| Bốn chiêu | Q, E (hoặc K), R (hoặc L), F. Chuột phải ra chiêu mà lớp có từ đầu | L1, R1, R2, nút trên |
| Bật và tắt tự chém | T | R3 |
| Tương tác gần điểm đến | C hoặc I | Nút phải. Khi có hai việc, giữ để làm việc thứ hai |
| Bản đồ và ghim đường | G | Select, rồi L1 hoặc R1 để đổi nhóm trang |
| Kiếm phổ | B | Như trên |
| Đồng hành | H | Như trên |
| Trình đơn | Esc hoặc P | Start |

Trên điện thoại, **Auto** bật hoặc tắt tự chém như trên sân hồ. Kéo bên trái để di chuyển. Chạm các nút bên phải để chiến đấu, tên gần nhân vật để tương tác, các biểu tượng góc trên phải để mở bảng, bản đồ nhỏ để mở bản đồ. Mở bảng khi đang bị tấn công vẫn có thể mất máu.

1. Theo hướng bia đá để gặp bãi trúc đầu. Sau khi thắp bia, bảng chỉ đường gợi ý bãi có quái còn sống. Mở **Bản đồ → Chọn bãi săn** để xem khoảng cách, ghim một bãi hoặc xem lúc quái hồi. Thời gian chỉ là ước tính vì người đứng chắn điểm sinh sẽ làm quái xuất hiện muộn hơn. Chém khi vòng cảnh báo khép lại để đỡ. Chặt tre hướng về phía quái.
2. Đủ 40 XP thì chọn Focus hoặc Pursuit tại bia hoặc lò. Đủ 180 XP và 36 tro thì về lò mở ô II. Hồn tạm tan khi chết hoặc về bến. Tro, XP, thông thạo và đồ đã chốt vẫn còn.
3. Hạ cầu trúc, tìm đèn trong rừng. Phá Quỷ Môn đủ công hoặc giữ hai đèn ở bờ đông, mỗi bãi bốn quái. Cắt đèn thuyền. Khi đi nhóm, mở **Đồng hành → Ghim thuyền**. Bảng cho biết ai còn thiếu đèn, đang giao tranh, đã gục hoặc chưa đến nơi. Khi mọi thành viên đều sẵn sàng trong phạm vi 6 m, trưởng nhóm cho thuyền đi.
4. Tại Băng Hồ, mùa đông hãy dụ cú nện vào khe băng phía tây. Mùa khác qua cầu đá phía đông. Giờ UTC chẵn dùng khe băng, giờ lẻ dùng cầu đá. Khe băng mở 90 giây sau cú nện. Gióng chuông ở Miếu cổ để mở **lối tắt hai chiều**. Khi hết giao tranh, đứng trong 4 m quanh miếu hoặc Bến tuyết và bấm **C** để đến đầu kia. Lối tắt chỉ đưa một người đi trong hồ. Cả nhóm vẫn tập hợp ở thuyền để trở lại Bến Đèn.
5. Sau khi đã gióng chuông và hạ Thạch Vệ, mở **Đồng hành** để xem tình trạng hướng dẫn. Đi cùng tổ đội tới Miếu cổ. Khi một thành viên gióng chuông lần đầu, người hướng dẫn còn sống và đang kết nối trong vòng 8 m quanh miếu nhận 1 ấn, tối đa một lần mỗi tuần. Có thể dùng ấn khắc vân đào. Kiếm sĩ đi một mình cũng có thể lấy ấn từ các chuyến săn.

### Trở về bờ tây

Sau khi gióng chuông, đến bờ tây Bến Đèn và chọn **Gọi Thạch Vệ**. Bản đồ hiển thị có thể gọi, số người đang đánh hoặc thời gian chờ. Thạch Vệ hồi sau 5 phút. Sân có tối đa 20 chỗ chiến đấu trong phạm vi dưới 24 m quanh điểm gọi, còn tùy giới hạn người vào vùng. Người đã vào sân được giữ chỗ khi còn sống và kết nối. Nếu hết chỗ, bạn có thể xem trận đấu. Chỗ trống được nhường cho người đứng gần điểm gọi nhất.

Để ghi thành tích **Hạ Thạch Vệ không trúng đòn**, hãy vào sân từ lúc gọi, giữ chỗ, không mất máu và góp đủ công. Thành tích hiện trong nhật ký, không cộng thêm XP hay tro. Ở cấp 8, mở **Đồng hành → Thi lễ** để cúi chào người chơi gần đó. Có thể di chuyển hoặc ra chiêu để kết thúc động tác sớm.

### Công, phần thưởng và trang bị

Ở **Bãi trúc 6**, gần cầu, có một Thạch quỷ. Dụ nó nện sát cây để hất tre về phía đàn quái. Dải sọc hiện trước 1,2 giây. Lướt ngang ra khỏi dải để tránh mất 15 HP. Tre do kiếm sĩ chặt đổ sau 0,8 giây và chỉ gây sát thương cho quái. Mỗi cây mọc lại sau 45 giây.

Mỗi 5 quái đủ công cho ít nhất 1 tro. Quỷ Môn xét từng nhịp 10 giây và cần còn công trong 45 giây cuối. Khi cổng vỡ, một hoặc hai nhịp thưởng 20 XP và 4 tro. Từ ba nhịp trở lên thưởng 60 XP và 12 tro. Thành viên tổ đội nhận theo công của từng người. Nhấn tên kiếm sĩ để xem số dư và 25 biên nhận gần nhất, gồm chi phí rèn và thứ tự kiếm đã chọn.

Mỗi bãi có bốn quái, từng con hồi sau 75 giây. Khi có ít nhất sáu người cùng săn và vừa hạ quái ở đó, bãi có thể mở thêm bốn con. Nếu duy trì đủ người trong 30 giây, có thể có tổng cộng tám quái dự phòng. Rời bãi rồi quay lại vẫn phải chờ quái hồi.

Cổng tập hợp 15 giây, giao tranh tối đa 240 giây rồi nghỉ 240 giây. Mỗi lớp có 2.100 HP cho mỗi kiếm sĩ còn sống, đang kết nối trong bán kính 22 m, tối thiểu một suất và tối đa 20. Số người chỉ được chốt lại khi sang lớp tiếp theo. Phóng Phá Sơn vào cửa đóng hoặc đánh trong nhịp cửa mở. Né dải sáng trước cửa.

Ở lò, mở **Phi kiếm** để chọn từng họ hoặc đổi chỗ. Kiếm I lên bậc ở 12 và 36 hồn, kiếm II ở 24 và 48. Đỡ chuẩn khi có Phản đòn hồi tối đa 2 HP. Khi ít nhất một họ kiếm đang mang đã có 240 điểm, bật **Chia mục tiêu** để mỗi kiếm tìm một địch trong hai địch gần nhất. Đổi sang cặp chưa đạt mốc sẽ tắt tùy chọn này. Sau khi bị đánh, nếu còn Tư thế thì nhát chém thứ ba đang lấy đà vẫn tiếp tục. Tư thế bắt đầu hồi sau 75 tick không bị đánh.

## Kiểm thử tách biệt

```sh
pnpm typecheck
pnpm test
pnpm assets:check
pnpm build
pnpm verify:world
```

Bài kiểm tra trình duyệt cần Chromium cho Playwright. Lệnh `pnpm verify:world` dùng Docker, hai cổng 5191 và 8095, một PostgreSQL dùng tạm, kiểm thử kho thật, hai hồ sơ trình duyệt, tải WebSocket, sao lưu và phục hồi. Nó ghi ảnh vào `artifacts/world-check/` rồi thu dọn database thử. Chạy `HK_SOFTWARE=1 pnpm verify:world` trên máy không có GPU. `HK_LOAD_SECONDS=0 pnpm verify:world` giữ phần trình duyệt, PostgreSQL và phục hồi, bỏ hai lượt tạo tải. Với giá trị dương, `HK_LOAD_SECONDS` điều chỉnh thời gian bài thử tải. Bài thử cổng chờ ít nhất 30 giây để đi qua lúc tập hợp.

Để kiểm tra bản đóng gói, chạy từng nhóm một. Các lệnh dưới đây dùng dữ liệu thử được tạo riêng. Chúng không đọc kho nhân vật cục bộ, không cần đặt `WORLD_DB`.

| Lệnh | Nội dung |
| --- | --- |
| `pnpm verify:world:play` | Vào từ màn hình gốc, phát lại lượt cũ, thử cảm ứng, tay cầm, ẩn tab, mất ngữ cảnh WebGL, nối lại, hết hạn phiên, né tre đổ bằng phím và hai ngón tay, cày từ 0, đánh cổng hai người, nhận ấn hướng dẫn, đưa nhóm qua thuyền, đi qua hồ, dùng lối tắt cả hai chiều, kiểm tra Thạch Vệ và Thi lễ. Cuối cùng rèn và chuyển giữa ba bộ kiếm, đổi vân kiếm khi túi đầy, vào lại bằng cảm ứng. Hành trình dùng thời gian thực. |
| `pnpm verify:world:recovery` | Khóa ghi ngắn, tắt dịch vụ lúc trả thưởng, tắt tiến trình vùng lúc đi thuyền và dừng khi máy khách chưa xác nhận đóng. |
| `node scripts/verify/world-storage.mjs` | Ghi 30 giao dịch mỗi giây trong 5 phút và phục hồi sang PostgreSQL thứ hai. Đặt `HK_OLD_WORLD` bằng đường dẫn bản dịch vụ trước để thử hạ phiên bản trên bản sao. |
| `pnpm verify:world:response` | Tự dựng gói có đồng hồ đo riêng. Mặc định 200 đòn cho từng cặp RTT và độ dao động, tổng cộng 1.600 đòn. Thêm `--log=response-clock` để đặt tên bộ kết quả. |
| `pnpm verify:world:balance` | Mô phỏng 60 chuyến, mỗi chuyến 20 phút, cho 1, 2 và 4 kiếm sĩ ở từng tuyến. Thêm `--sizes=1,2,4,8` để thử tám người cùng bãi, `--rifts` để có khe nứt mười phút một lần. Báo cáo so thu nhập của các cặp xuất phát cùng cấp. Phần `projection` ước tính riêng tác động của tốc độ, mức đông và lượt cổng trượt lên tiền thưởng. |
| `node scripts/verify/world-arena.mjs` | Hai trình duyệt thật đấu với nhau trong Võ Đài, mỗi bên trễ 150 ms cả đi lẫn về: vào từ màn vào game và từ Thế Giới Mở, mời, xem Lực chiến, đấu, mất mạng 4 giây rồi nối lại, kết quả, trở về chỗ cũ. Cần hai bản dựng ở hàng dưới. |
| `node scripts/verify/world-arena-rounds.mjs` | Hai trình duyệt thật đi từ trang Võ Đài tới kết quả theo mọi cách: tìm trận, mời bạn từ Thế Giới Mở và từ sảnh, đấu với máy, đấu bóng, người lệch quá 10%, mất mạng ở hiệp hai, bỏ cuộc, hết giờ và hòa. Bài tự dựng một bản máy chủ có hiệp 8 giây để chạy xong trong khoảng bốn phút. Thêm tên để chạy vài cách, ví dụ `machine,shadow`. Cần bản dựng web ở hàng dưới. |
| `node scripts/verify/world-ranked.mjs` | [Đấu hạng](ranked.md) bằng hai trình duyệt thật, một máy tính bằng tiếng Anh và một điện thoại bằng tiếng Việt: khung danh hiệu ở sảnh, tìm trận, kết quả, không làm gì suốt hiệp một, rời trận, bảng hạng, rồi đối soát sổ. Tự dựng máy chủ có hiệp ngắn, chạy khoảng hai phút rưỡi. Cần bản dựng web ở hàng dưới. |
| `node scripts/verify/world-streams.mjs` | Cả hai luồng của Võ Đài, từ hai thẻ ở sảnh tới bảng hạng và hồ sơ, bằng hai ngôn ngữ. Cũng tự dựng máy chủ có hiệp ngắn |
| `node scripts/verify/world-ladders.mjs` | Hồ sơ, trang bảng xếp hạng và việc trong ngày, mở từ sảnh, Thế Giới Mở và Võ Đài, trên máy tính và điện thoại, bằng hai ngôn ngữ. |
| `node scripts/verify/world-tower-gate.mjs` | Qua cổng Tháp ở Bến Đèn rồi về lại chỗ cũ, trên máy tính và điện thoại, bằng hai ngôn ngữ. Xem [Cổng Tháp](#cổng-tháp-ở-bến-đèn). |
| `node scripts/verify/world-arena-load.mjs` | Sức chứa của tiến trình Võ Đài và của hàng chờ. Xem [Võ Đài](#võ-đài). |
| `node scripts/verify/world-duels.mjs` | Máy đấu giả lập đo ba lớp trong Võ Đài: tỉ lệ thắng khi ngang sức ở ba mức tay nghề, độ dài trận, và bên yếu hơn thắng bao nhiêu khi kém 5, 10 và 20% Lực chiến. Chia việc cho nhiều tiến trình, khoảng một phút, lâu hơn khi máy bận. In ra các ô ngang sức ngoài 45–55%, và báo lỗi vì chúng nếu có `--strict`. Thêm `--edge` để so người dựa mép sàn với chính người đó ở giữa sàn, khoảng năm phút với `--games=400`. Thêm `--falls` để đo khi cờ `falls` bật, `--skills` để đo trận có đủ bốn chiêu. |
| `node scripts/verify/world-hunts.mjs` | Máy đấu giả lập đi trọn ải săn ở ba cấp, ba lớp, tổ 1, 2 và 4. Báo lỗi khi một cấp cho tu vi mỗi giờ hơn cấp dưới quá 15%, khi vượt mức của phụ bản, khi quay đầu sớm lại lợi hơn, hoặc khi một mình không đi hết được. `--worn=ember,twin` mặc cặp áo và ngọc mạnh nhất, nên chạy cả hai lần. Khoảng một phút, lâu hơn khi máy bận. |
| `node scripts/verify/world-hunt-load.mjs` | Đo một tiến trình vùng chở được bao nhiêu ải săn cùng lúc. Cần `pnpm build:world`. Thêm `--behind=fox` (hoặc `dragon`, `giant`, `kiln`, `palace`) để đo phòng của phụ bản đó, `--size=1` để đo phòng một người. |
| `node scripts/verify/world-lords.mjs --lord=fox` | Đánh một thủ lĩnh của Tháp bằng trình duyệt, chụp từng đòn vào `artifacts/world-play/` và đếm số lần vẽ. Thêm `--party` cho bốn người, `--hard`, `--level=low`, `--seconds=400`. Cần bản dịch vụ và bản web đã dựng như trên. Trận chưa xong khi hết giờ thì lệnh báo lỗi, ảnh vẫn được giữ. |
| `node scripts/verify/world-rift.mjs` | Một khe nứt từ đầu tới cuối trong game thật, ở Bến Đèn rồi ở Băng Hồ: một máy tính, một điện thoại và hai người giúp. So thanh thưởng với sổ và chụp lúc mở, lúc giữa, lúc đóng. `--area=shore` chỉ chạy một vùng, `--lang=en` cho chữ tiếng Anh. Khoảng ba phút, cần hai bản dựng ở hàng dưới. |
| `node scripts/verify/world-memory.mjs --lords=dragon,giant,fox` | Cân bộ nhớ đồ họa ở mức Thấp khi bốn người đánh từng thủ lĩnh, rồi xem mô hình có được trả lại không. Bỏ `--lords` thì đo cả Bến Đèn ở mọi mức. |
| `node scripts/verify/world-dungeons.mjs --kinds=dragon,giant,fox` | Đo thời gian và thu nhập mỗi giờ của phụ bản với ba lớp, 1 tới 4 người. Thêm `--each` để đo lần lượt từng áo và ngọc. |
| `node scripts/verify/world-hunt-rooms.mjs` | Hai trình duyệt, một máy tính và một điện thoại, đi ải săn: trang và cấp còn đóng, tìm người, xác nhận, năm chặng, thủ lĩnh, về bến. Rồi một chuyến nữa mất mạng ba giây, quay lại và rời ải. `--part=solo --grade=2 --small` chụp trọn một chuyến ải Cực trên điện thoại. Cần cả hai bản dựng của thế giới mở. |
| `pnpm build:world && pnpm build:world:web` | Dựng hai bản dùng cho các lệnh đo trong trình duyệt bên dưới. |

```sh
pnpm verify:world:balance --features=realm,classes,stature --from=108000 --trips=20
pnpm verify:world:dungeons --without=stature
pnpm verify:world:dungeons --worn=ember,bell
node scripts/verify/world-relics.mjs --seeds=16 --hunts=12
node scripts/verify/world-wardrobe.mjs
pnpm verify:world:builds
pnpm verify:world:builds --without=stature
node scripts/verify/world-forge.mjs
pnpm verify:world:profile --seconds=0 --entry=30 --log=entry
pnpm verify:world:profile --seconds=300 --repeat=3 --profiles=medium,low --participants=20 --log=frames
HK_TITLE_LOOPS=20 node scripts/verify/world-title.mjs
HK_BROWSER=webkit node scripts/verify/world-layout.mjs
HK_INVITED=1 HK_BROWSER=webkit node scripts/verify/world-layout.mjs
```

**Thử riêng một vùng trên máy phát triển.** Để trống `WORLD_AREA_PREVIEW` thì các vùng chạy như cũ. Dùng `WORLD_AREA_PREVIEW=shore`, `WORLD_AREA_PREVIEW=lake` hoặc `WORLD_AREA_PREVIEW=shore,lake` khi khởi động máy chủ thử. Một tên lạ, `all` hoặc một mục rỗng sẽ tắt cả danh sách. Cờ độc lập với `WORLD_FEATURES`. Mọi người trong vùng và phòng riêng của vùng dùng cùng thiết lập. Khi qua thuyền sẽ theo vùng đích. Muốn tắt, bỏ biến rồi khởi động lại máy chủ thử. Cờ không lưu trong checkpoint hoặc nhân vật.

Bộ thử trình duyệt chạy máy chủ cục bộ nhận biến này. Ví dụ `WORLD_AREA_PREVIEW=shore pnpm verify:world:profile --participants=4 --seconds=30 --log=areas-shore` ghi `areaPreview` đọc từ khung thật. Ở Quỷ Môn, với n người, p95 lệnh vẽ mỗi khung phải ≤ `110 + 4n` ở `medium` và ≤ `70 + ceil(2,5n)` ở `low`. Lượt ngắn cũng trả mã lỗi nếu vượt `drawBudget`. Từ 300 giây còn kiểm p95 thời gian khung 20/33,3 ms. [Căn cứ và giới hạn phép đo](tarae-plan.md#trước-và-sau).

Các lần đo trình duyệt lưu ở `artifacts/world-play/`. Dùng tên báo cáo riêng cho mỗi lần thử. Tránh chạy thêm bài nặng khi đo thời gian. Trình duyệt mô phỏng cảm ứng trên máy tính chỉ kiểm tra bố cục và điều khiển. Vẫn cần đo trên điện thoại thật. Nếu Playwright chưa có WebKit, chạy `pnpm exec playwright install webkit` hoặc đặt `HK_WEBKIT` bằng đường dẫn đến tệp thực thi WebKit của Playwright đã cài. Đặt `HK_PORT` để trang dùng cổng đó và máy chủ thử dùng cổng kế tiếp, khi cổng mặc định đã có người dùng.

**Đo độ trễ đỡ đòn.** Chạy trình duyệt và hai tiến trình vùng trên cùng máy. Công cụ dùng kênh điều khiển trình duyệt để ghép `performance.now()` với đồng hồ đơn điệu của máy chủ. Trước lúc thử và sau mỗi 20 đòn, lấy mẫu có thời gian khứ hồi thấp nhất trong chín mẫu. Lượt đo trượt nếu biên sai số ước tính `clockError` hoặc độ trôi lớn nhất `clockDrift` vượt 1 ms, hoặc có phản hồi trước khi va chạm. Độ trễ mô phỏng chỉ áp dụng cho WebSocket của trò chơi. Các mốc bổ sung chỉ có trong bản dựng đo.

Để so sân hồ cùng mức đồ họa, dùng bản dựng gốc làm đối chiếu. Ví dụ dưới đây giả sử đã dựng mã `7540686` vào `artifacts/arena-head-7540686/dist`. Lệnh ghi thời gian vào màn hình chính, số mô hình và lượng dữ liệu tài nguyên trong `loads` của `report.json`. Xem `sharp` để đối chiếu tỉ số từng cặp với ngưỡng 1,05 của T01.

```sh
pnpm verify:web --part speed,sharp --quality medium --against artifacts/arena-head-7540686/dist --out artifacts/arena-quality-medium
pnpm verify:web --part speed,sharp --quality low --against artifacts/arena-head-7540686/dist --out artifacts/arena-quality-low
```

<a id="nguoi-choi"></a>
## Phiếu thử người chơi cho T12

Mỗi nhóm 12 người dùng một phiếu riêng. Lệnh đầu chỉ tạo phiếu trống, từ chối ghi đè. Sau mỗi buổi, nhập số quan sát vào `.data/playtests/nhom-01.json` rồi chạy lệnh thứ hai. Chương trình chỉ đọc tệp tại máy. Không điền tên, tài khoản, mã mời hoặc mã phiên.

```sh
pnpm verify:world:cohort --init --log=nhom-01
pnpm verify:world:cohort --log=nhom-01
```

Giữ cả 12 ô, kể cả người bỏ dở. `null` nghĩa là chưa biết. Chỉ dùng `0` khi đã quan sát và đếm được 0. Mỗi tổ hợp thứ tự tuyến và nhánh có ba người. Giữ nguyên `slot`, `routeFirst` và `skillFirst` để lần sau đối chiếu được.

| Phần | Ghi nhận |
| --- | --- |
| `first` | Tính từ khi điều khiển được nhân vật mới. Ghi giây chọn gốc `rootSec` và mở ô II `forgeSec`, kể cả khi quá 1.200 giây. Nếu dừng trước khi rèn, để `forgeSec` trống và điền `stopped` bằng một trong `xp`, `ash`, `lost`, `forge`, `combat`, `technical` hoặc `other`. |
| `A`, `B` | Theo [hai tuyến săn](playtest.md#hai-đường-săn). Ghi cấp ban đầu `level`, số kiếm sĩ cùng bãi `players`, tổng giây `seconds`, XP và tro kiếm được `xp`, `ash` trước tiêu, giây chờ `wait`, số cổng hụt `gatesMissed` và XP công muộn `late` đã nằm trong tổng. Ghi cả lượt không có thưởng. Chỉ so cặp cùng cấp và tải. Xem số cặp thiếu hoặc lệch trước khi dùng trung vị. |
| `focus`, `pursuit` | Giữ nguyên trang bị và dùng cùng loại Husk. `before` và `after` mỗi bên có 10 cơ hội. Ghi cặp [số lần chủ động, số lần thành công] cho từng nhánh. Ví dụ `[6,4]` là 6 lần thử và 4 lần thành công. Không nhắc cách chơi ở lượt sau. |
| `chosen`, `explained`, `reused` | Ghi `focus` hoặc `pursuit` cho nhánh người chơi chọn. Ghi `true` hoặc `false` khi họ tự giải thích được hiệu quả và khi họ tự dùng lại trong trận tự do. Báo cáo đếm người tăng ít nhất 2 lần chủ động ở nhánh đã chọn và đạt cả hai điều kiện. |
| `day7`, `day30` | Ghi `returned` theo từng ngày, số chuyến `trips`, lần đổi nhánh `changes`, lần giúp người lạ `helped`, tro và ấn còn dư `ash`, `seals`. Với mục tiêu ghim `pin` và câu trả lời “Lần sau bạn sẽ đi đâu và vì sao?” `next`, dùng `xp`, `forge`, `gate`, `lake`, `warden`, `guide`, `collection` hoặc `other`. |

Đợi đủ kết quả rồi mới kết luận về trung vị chọn gốc trong 5 phút, rèn ở phút 15–20, ít nhất 10/12 người rèn trong 20 phút và ít nhất 8/12 thay đổi cách đánh. Tỷ lệ trở lại lấy mẫu số 12 và để trống khi còn thiếu quan sát. Các số theo ngày không lấy từ mô phỏng 14 hoặc 60 chuyến. Phiếu này chưa hỏi về võ cảnh, lò rèn, tự săn, phụ bản, bang và chợ. Dùng thêm [các câu hỏi còn thiếu](expansion-playtest.md#cau-hoi).

## Dựng bản thử có mã mời

Trên k3s, [Argo CD dùng cấu hình trong thư mục k3s](../DEPLOYMENT.md#character-data-and-invitations). Mở [Bến Đèn trên cụm](https://soul-stealer.alandev.io.vn/?world) và nhập mã mời khi tạo nhân vật. PostgreSQL trên cụm tách biệt với dữ liệu ở máy cá nhân. Hướng dẫn Docker bên dưới dành cho việc kiểm tra bản đóng gói trên máy phát triển.

```sh
docker build --target world -t hon-kiem-world:local .
docker build --target web --build-arg VITE_WORLD=1 -t hon-kiem-web:world .
```

Sau khi dựng, có thể dùng hai image này để chạy lại bài thử trên máy phát triển. Mỗi lệnh tạo PostgreSQL tạm và mở các cổng thử trên `127.0.0.1`. Trình duyệt nhận tệp từ Nginx và dữ liệu game từ dịch vụ `world` qua cùng địa chỉ.

```sh
HK_WORLD_IMAGE=hon-kiem-world:local HK_WORLD_WEB_IMAGE=hon-kiem-web:world node scripts/verify/world-title.mjs
HK_WORLD_IMAGE=hon-kiem-world:local HK_WORLD_WEB_IMAGE=hon-kiem-web:world node scripts/verify/world-layout.mjs
HK_WORLD_IMAGE=hon-kiem-world:local HK_WORLD_WEB_IMAGE=hon-kiem-web:world node scripts/verify/world-bamboo.mjs
HK_WORLD_IMAGE=hon-kiem-world:local HK_WORLD_WEB_IMAGE=hon-kiem-web:world node scripts/verify/world-boarding.mjs
HK_WORLD_IMAGE=hon-kiem-world:local HK_WORLD_WEB_IMAGE=hon-kiem-web:world node scripts/verify/world-loadout.mjs
HK_WORLD_IMAGE=hon-kiem-world:local HK_WORLD_WEB_IMAGE=hon-kiem-web:world pnpm verify:world:profile --seconds=0 --entry=30 --log=entry-nginx
```

Khi có `HK_WORLD_WEB_IMAGE`, bài thử bố cục bật chế độ mã mời. Bài thử nhập sai mã, kiểm tra chưa tạo nhân vật rồi nhập lại mã của môi trường thử. Nó còn kiểm tra chính sách tải nội dung của Nginx và các nút chạm ở bốn kích thước màn hình.

Bản web mặc định và `pnpm dev` giữ chế độ sân hồ. Cờ `VITE_WORLD=1` cho phép tải mô-đun thế giới mở. Dịch vụ trực tuyến cần chạy độc lập, cùng origin với trang thông qua reverse proxy. Chỉ chuyển `/world/` sang cổng 8092, giữ WebSocket Upgrade cho `/world/live`, không chuyển `/api/`. Dùng HTTPS khi thử ngoài localhost. Mẫu [Deployment, Service và Ingress](../../deploy/world/world.yaml) nằm ngoài thư mục đồng bộ mặc định. Đổi host, chứng chỉ và image theo môi trường. Chạy web có bật cờ tại cùng host. Mẫu chỉ cấu hình dịch vụ thế giới.

| Biến | Giá trị cần dùng |
| --- | --- |
| `WORLD_DB` | URL PostgreSQL riêng có quyền tạo bảng, đọc và ghi trong schema của bản thử. |
| `WORLD_ORIGIN` | Origin công khai chính xác, gồm giao thức và cổng nếu khác mặc định. |
| `WORLD_INVITE` | Mã mời khi tạo nhân vật. Bắt buộc khi origin không phải localhost hoặc 127.0.0.1. Đổi mã để ngừng nhận đăng ký bằng mã cũ. |
| `WORLD_LIMIT` | Số chỗ mỗi vùng. Máy cục bộ mặc định 20. Manifest thử để 4. |
| `WORLD_ARENA_LIMIT` | Số trận cùng lúc trong Võ Đài, mặc định 8. Chỉ có tác dụng khi `WORLD_FEATURES` có `arena`. Võ Đài nhận tối đa bốn người cho mỗi trận. |
| `WORLD_HUNT_LIMIT` | Số ải săn cùng lúc trong tiến trình Bến Đèn, mặc định 12. Chỉ có tác dụng khi `WORLD_FEATURES` có `hunts`. Không tính phụ bản và Võ Đài. |
| `WORLD_HOST`, `WORLD_PORT` | Địa chỉ lắng nghe. Container dùng 0.0.0.0 và 8092. |
| `WORLD_RECEIPT_KEYS` | Khóa công khai để kiểm tra [phiếu của Tháp](#thap). Để trống thì không nhận phiếu nào. |
| `WORLD_ADDRESS_HEADER` | Tên header chứa địa chỉ thật của khách, do lớp ngoài cùng ghi đè. Bản K3s dùng `CF-Connecting-IP`. Bỏ trống thì lấy địa chỉ của kết nối. |

Mỗi địa chỉ có 100 yêu cầu thay đổi và 600 lượt đọc hoặc mở kết nối trong một phút. Cả dịch vụ nhận tối đa 100 lần nhập sai mã mời, mã liên kết hoặc mã khôi phục mỗi phút, và 16 lượt đọc chờ kho cùng lúc. Địa chỉ IPv6 gộp theo /64. Chỉ đặt header mà khách không tự gửi được qua lớp ngoài. `X-Forwarded-For` và `X-Real-IP` không đạt điều này trên ingress hiện tại. Ai gọi thẳng vào ingress, không qua Cloudflare, vẫn tự ghi được `CF-Connecting-IP`.

Ba biến đầu lấy từ Secret `hon-kiem-world` trong namespace thử. Không ghi giá trị thật vào Git. Giữ một replica với chiến lược Recreate. Một tiến trình điều phối giữ khóa PostgreSQL và kết nối trình duyệt. Bến Đèn và Băng Hồ chạy trong hai tiến trình con riêng, mỗi tiến trình mô phỏng 60 Hz. Khi tiến trình vùng dừng, dịch vụ nạp lại điểm lưu của vùng đó. Chuyển vùng giữ chỗ trước, tạo vé 15 giây rồi đổi chủ theo phiên bản cho cả nhóm trong một giao dịch. Khi mất phản hồi, dịch vụ đọc lại trạng thái vé trước khi gắn lại nhân vật. Mô hình này chưa hỗ trợ mở rộng ngang.

### Bốn ô chiêu và giao thức 3

Cờ `skills` trong `WORLD_FEATURES` mở bốn ô chiêu, cần có `realm`. Đã mở trên bản công khai từ 31/12/2026, cùng cờ `keys` của trang (`src/flags.ts`), để người chơi chỉ phải đổi thói quen một lần.

- **Hai phiên bản.** Ai có cờ thì nói giao thức 3, ai chưa có thì vẫn nói giao thức 2, giống như trước. Cả hai chỉ thêm các trường mã câu (`said`, `found`, `fell`) cạnh câu tiếng Việt cũ, trang cũ bỏ qua chúng. `GET /world/session` và câu trả lời khi tạo, khôi phục hoặc xác nhận nhân vật đều có phiên bản của người đó trong `v`. Dùng được với `WORLD_PREVIEW_IDS`.
- **Trang cũ.** Trang nối bằng phiên bản kia nhận câu "Thế giới đã đổi phiên bản. Tải lại để tiếp tục." và kết nối đóng với mã 4002. Vì vậy, bật hoặc tắt cờ thì ai đang mở trang đều phải tải lại một lần.
- **Rút lại.** Bỏ `skills` rồi khởi động lại. Không có thay đổi cấu trúc dữ liệu.

### Võ Đài

Cờ `arena` trong `WORLD_FEATURES` mở Võ Đài. Đã mở trên bản công khai từ 31/12/2026, với `WORLD_ARENA_LIMIT=4`. Cờ cần có `realm`, và người vào phải liên kết tài khoản. Có thêm `pvp` thì bãi tranh đèn ở Băng Hồ thành một lối vào nữa.

- **Tiến trình riêng.** Võ Đài chạy trong tiến trình con thứ ba, cạnh Bến Đèn và Băng Hồ. Tắt cờ thì không có tiến trình này. Võ Đài dừng không làm hai vùng dừng, và `/readyz` không chờ nó. Nếu 5 giây sau nó vẫn chưa khởi động lại được thì cả dịch vụ thoát để chạy lại từ đầu, giống như với một vùng.
- **Chỗ.** Vào Võ Đài thì trả chỗ ở vùng. Khi ra mà vùng đã đầy, người chơi ở lại Võ Đài và được báo. Chỗ đứng cũ được ghi vào database ngay lúc vào.
- **Về bãi ở Băng Hồ.** Ai vào qua bãi thì tự được đưa về khi trận xong. Nếu lúc đó chưa về được, vì vùng đầy, đang lưu hoặc đang khôi phục, máy chủ báo một lần rồi thử lại mỗi giây. Ai đã tìm trận khác trong Võ Đài thì ở lại.
- **Mang theo gì.** HP, chỗ đứng, hồi chiêu, hồn đang mang, phước và giờ của thú giữ nguyên khi trở về. Hồi chiêu và phước vẫn chạy theo đồng hồ trong lúc đấu. Tự săn, dẫn đường, Trấn Lộ và lượt thử ở trại thì dừng. Mất kết nối quá 30 giây thì mất hồn và phước, như khi rời thế giới. Bảng trong `tests/world/arenaRooms.test.ts` thử từng mục.
- **Vào ra.** Đang giao tranh, bị quái đuổi, đã gục, đang trao đổi, trong hàng chờ phụ bản hoặc tập với bộ mượn thì không vào được. Mỗi người vào tối đa 6 lần một phút.
- **Sau trận.** Quái không đánh trúng trong 10 giây sau khi trở về, chỉ một lần cho mỗi trận đã đấu thật, và hết ngay khi người đó ra đòn, ra chiêu hoặc làm một việc trong vùng.
- **Khi dừng.** Máy chủ hoặc Võ Đài dừng giữa trận thì trận bị hủy, không ai thắng thua. Kết quả đã gửi đi trước đó vẫn được ghi, đúng một lần. Việc tìm trận cũng mất, và trang báo cho người đang tìm.
- **Tìm trận.** Bốn lần mỗi giây, máy chủ ghép người chờ lâu nhất với người gần nhất theo điểm hạng rồi theo Lực chiến. Khi chưa có xếp hạng, ai cũng ngang điểm. Lệch tối đa 5%, sau 20 giây là 10%. Xa hơn thì cả hai phải cùng nhận trong 20 giây, mức chênh hiện trên màn hình, cả khi trang Võ Đài đang đóng. Ai không trả lời thì sau 30 giây có thể được hỏi lại. Ai bấm Tìm tiếp thì không gặp lại người đó trong lượt tìm này. Lực chiến tính theo bộ mạnh nhất, vì giữa hai hiệp được đổi bộ. Người đã chặn nhau và người cùng nhóm không bao giờ được ghép. Mất mạng quá 10 giây thì thôi tìm.
- **Danh sách trong Võ Đài.** Mỗi người thấy tối đa 12 người rảnh có Lực chiến gần mình nhất.
- **Mời bạn.** Người cùng nhóm và cùng bang mời nhau được từ Võ Đài lẫn từ Thế Giới Mở. Ở sảnh (công tắc `hub`), trang Mời bạn đọc danh sách từ `GET /world/friends`. Bấm mời thì vào Võ Đài trước rồi lời mời mới được gửi. Nhóm tan 30 giây sau khi rời thế giới, nên ở sảnh thường chỉ còn người cùng bang. Người đang trong ải, phụ bản hoặc hàng chờ của chúng thì không mời được. Đấu xong, ai từ đâu tới thì về đó.
- **Mất mạng trong trận.** Sau 30 giây không nối lại thì thua.
- **Đấu với máy.** Tìm trận thường quá 30 giây chưa gặp ai thì máy chủ tự mở trận với máy. Máy mạnh đúng bằng người chơi, lớp và vũ khí ngẫu nhiên, không lấy đồ của ai và không đọc database. Trong lúc đó vẫn tìm người thật, có người là chuyển sang trận đó. Không ghi gì vào database, nên không tính vào 30 trận người thật cần có trước mùa 1. Đổi thời gian ở `searching.machine` trong `src/world/versus.ts`.
- **Đấu bóng.** Máy chủ lấy đồ của một nhân vật khác có Lực chiến gần nhất, chọn trong tối đa 24 người ngẫu nhiên. Bóng không có tên, trừ khi chủ của nó đã cho mượn tên ở trang Riêng tư. Trận với bóng không ghi gì vào database. Bóng và máy cộng lại chỉ được chiếm tối đa một nửa số sàn, hết sàn thì người tìm trận chờ tiếp.
- **Theo dõi.** `/metrics` có thêm `arena` (số người, thời gian tick, `limit`, `limited`) và `restarts.arena`.
- **Sức chứa.** Đo ngày 29/12/2026 trên i5-12400F. Số in đậm đo lúc máy còn rảnh một phần, số còn lại lúc CPU của máy đã kín. Cần đo lại trên máy thử ở bước 0b.

  Qua kết nối thật, mỗi lượt 30 giây:

  | Trận | Người chờ | Một nhân CPU | P95 một tick, từng lượt | Tick mỗi giây ở giây gần chậm nhất, từng lượt |
  | ---: | ---: | ---: | ---: | ---: |
  | 16 | 32 | 3–6% | 31, 27, 10, **3** ms | 59, 59, 59, **59** |
  | 32 | 64 | 6–13% | 27, 41, 21, **5**, **9**, **7** ms | 59, 10, 17, **59**, **39**, **46** |
  | 64 | 128 | 14–17% | 49, **9**, **23** ms | 28, **23**, **14** |

  Đủ nhịp là 60. Võ Đài giữ nhịp với 16 trận ở cả bốn lượt, với 32 trận ở hai trong sáu lượt, với 64 trận thì chưa lượt nào. Lúc máy rảnh hơn, P95 với 32 trận nằm dưới ngưỡng 12 ms, nhưng tiến trình vẫn có lúc đứng hơn nửa giây và phải bỏ tick. Chưa rõ do Võ Đài hay do máy: chỉ mô phỏng thì tick lâu nhất với 64 trận là 5 ms. Vì vậy chưa có con số nào trên 16 trận được coi là chắc chắn. Mặc định là 8. Ngày 30/12/2026 chủ dự án để việc đo này lại sau, nên bản K3s giữ giới hạn thấp là 4.

  Đo lại ngày 1/1/2027 trên cùng máy, mỗi lượt 20 giây, **trong lúc CPU kín 100% vì việc khác**. Đây là mức xấu, không phải sức chứa thật:

  | Trận | Người chờ | Một nhân CPU | P50 và P95 một tick | Tick mỗi giây |
  | ---: | ---: | ---: | ---: | ---: |
  | 4 | 8 | 3% | 0,2 và 13 ms | 58,2 |
  | 8 | 16 | 5% | 0,4 và 27 ms | 53,5 |
  | 16 | 32 | 6% | 0,4 và 6,6 ms | 59,4 |

  Lượt 16 trận lại tốt hơn lượt 8 trận, nên cái đuôi dài là do máy bận chứ không do số trận. Tốn khoảng 100 MB cho tiến trình Võ Đài. Chưa đo lúc máy rảnh, và chưa đo trên máy chủ thật: cần cả hai trước khi nâng `WORLD_ARENA_LIMIT`.

  Chỉ mô phỏng, không gửi đi:

  | Trận | Người chờ | Một nhân CPU | Tick có gửi khung hình | P99 mọi tick |
  | ---: | ---: | ---: | ---: | ---: |
  | 32 | 64 | 3% | 1,4 ms | 3 ms |
  | 64 | 128 | 4% | 1,8 ms | 3 ms |
  | 128 | 256 | 11% | 4,7 ms | 9 ms |

  Phần CPU ở bảng dưới tính trên mọi tick, kể cả tick báo danh sách người chờ. Trên máy đã kín CPU, các số này gấp khoảng hai lần. Mỗi lần ghép trận với 200 người chờ mất dưới 1 ms, với 800 người mất 6–12 ms. Mỗi người tải xuống khoảng 12 KB mỗi giây.
- **Bốn chiêu.** Tên `arena_skills` cho Võ Đài dùng đủ bốn chiêu của mỗi lớp, theo [luật ở trang các lớp](classes.md#bốn-chiêu-trong-võ-đài). Cần có sẵn `arena`, `skills`, `falls`, `skills_sword`, `skills_fist` và `skills_seal`. Trận nào có một người thiếu cờ thì cả trận đấu theo bộ một chiêu. Giá trị `all` có gồm tên này. **Rút lại** thì bỏ tên khỏi danh sách rồi khởi động lại: trận đang đấu bị hủy như mỗi lần dừng, trận sau trở về bộ một chiêu với số liệu cũ. Không có gì phải chuyển đổi trong CSDL.
- **Vào chỉ với tài khoản.** Tên `arena_even`, đang tắt trên bản công khai, cần `account`, `realm` và `arena`. Bật thì có hai thay đổi:
  - Người đã đăng nhập tạo được nhân vật ở cửa Võ Đài mà không cần mã mời. Nhân vật đó **chỉ ở được trong Võ Đài**: máy chủ từ chối cả hai vùng, dù họ mở `?world`, nối thẳng hay bấm rời Võ Đài. Máy chủ ghi họ vào bảng `world_arena_guest` và chặn theo bảng này, nên *tắt cờ rồi thì họ vẫn bị chặn*. Nhập đúng mã mời ở sảnh thì dòng đó được xóa, và họ vào Thế Giới Mở bằng chính nhân vật ấy. Tài khoản này không chiếm chỗ ở Bến Đèn.
  - Trận cân bằng dùng nhân vật mẫu: lớp, dáng và tên của người chơi, còn đồ và tu vi như người vừa bắt đầu. Mỗi bên có một bộ, nên giữa hai hiệp không đổi bộ. Trận với máy cũng vậy khi chọn cân bằng.
  - Mỗi địa chỉ mạng tạo được tối đa 20 nhân vật loại này trong một giờ, đếm lại từ đầu khi máy chủ khởi động lại. Quá mức thì trang báo thử lại sau. Nhân vật tạo bằng mã mời không bị tính.
  - **Rút lại:** bỏ tên này rồi khởi động lại. Không ai tạo mới được nữa. Ai đã có nhân vật thì vẫn đấu thường được, và trận cân bằng trở về cách tính cũ.
  - **Đừng lùi về bản phát hành cũ hơn khi cờ này đang mở.** Bản cũ không biết bảng chặn, nên người chưa có mã mời vào được Thế Giới Mở. Tắt cờ không đủ: trong lúc chạy bản cũ, hãy chấp nhận chỗ hở này hoặc đóng `arena`. Không mất dữ liệu.
- **Đấu hạng cân bằng.** Tên `ranked_even`, đang tắt trên bản công khai, cần `arena_even` cùng mọi thứ cờ đó cần. Không cần `ranked`, nhưng hai cờ này nên mở cùng ngày để không luồng nào có bảng hạng trước. Bật thì:
  - Trận cân bằng có hạng riêng, ghi vào `world_rank_even` và `world_rank_even_match`. Điểm hai luồng không bao giờ đổi lẫn nhau. Rời trận thì bị khóa ở **cả hai** luồng. Mức 210 tro mỗi ngày cũng dùng chung.
  - Khi `ranked` hoặc `ranked_even` mở, mỗi trình duyệt của người đã đăng nhập nhận cookie `hk_browser`, một số ngẫu nhiên dùng 90 ngày và ở lại sau khi đăng xuất. CSDL chỉ giữ bản băm trong `world_browser`, xóa sau 90 ngày không dùng hoặc khi xóa nhân vật. Hai tài khoản từng mở trong cùng một trình duyệt thì trận giữa họ không tính điểm. Người nhà dùng chung một máy cũng vậy.
  - **Rút lại:** bỏ tên này rồi khởi động lại. Điểm ở lại trong bảng, không ai tìm được trận hạng cân bằng nữa. Trận cân bằng thường vẫn chạy.
- **Tên xấu.** Người vận hành đổi tên được mà không cần khởi động lại. Lệnh đầu chỉ xem, ghi tám ký tự của từng người trùng tên. Lệnh sau mới đổi:

  ```sh
  kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg-world -c world -- node world.mjs --rename "Tên cũ"
  kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg-world -c world -- node world.mjs --rename 3f2a9c1b "Tên mới"
  ```

  Bảng xếp hạng và sảnh ghi tên mới ngay. Ai đang chơi thì thấy tên mới sau lần nhận thưởng kế tiếp hoặc khi tải lại trang. Sổ bang và danh sách trận cũ của đối thủ giữ tên cũ.
- **Rút lại.** Bỏ `arena` khỏi `WORLD_FEATURES` rồi khởi động lại. Bãi ở Băng Hồ trở về luật cũ với 300 HP. Kết quả đã ghi vẫn xem được. Không có thay đổi cấu trúc dữ liệu.
- **Đấu hạng.** Cờ `ranked` cần thêm `account`, đang tắt trên bản công khai. Sẽ mở ở dạng chạy thử, còn mùa 1 chờ ít nhất 30 trận giữa người thật. Luật, cách mở và cách rút lại ở [trang riêng](ranked.md), lịch mùa ở [mục Mùa](#mua). Ba bảng của nó là phiên bản 9 của CSDL, bậc điểm của luồng cân bằng là phiên bản 13. Bảng được thêm ở lần khởi động đầu tiên sau khi phát hành, dù cờ tắt.

### Ải săn

Cờ `hunts` trong `WORLD_FEATURES` mở ải săn ba cấp, cần có `realm`. Đã mở trên bản công khai từ 31/12/2026. Luật và số đo nằm ở [Nhịp cày](expansion-balance.md).

- **Chỗ.** Ải săn chạy trong tiến trình Bến Đèn, kể cả ải trên Băng Hồ. Người trong ải vẫn giữ một chỗ của vùng. Đã đủ `WORLD_HUNT_LIMIT` hoặc vùng đang quá tải (`limited`) thì không mở thêm ải, người chơi được báo thử lại sau. Nếu chỗ cuối mất trong lúc một nhóm đang xác nhận thì cả nhóm được báo và có thêm 30 giây để bấm lại. Ải đang đi không bị ngắt. Phụ bản không bị tính vào.
- **Sức chở.** Đo ngày 29/12/2026 trên i5-12400F, tổ bốn người ở cấp Cực đánh liên tục, thêm bốn người ngoài bãi. p95 của một tick: 2,9 ms với 12 ải, 5,3 ms với 24, 8,2 ms với 40, 11 ms với 56. Ngưỡng của vùng là 12 ms. Mặc định lấy khoảng một phần năm vì máy chủ thật chậm hơn và chưa đo trên đó.
- **Khi dừng.** Máy chủ dừng giữa ải thì ải kết thúc, mọi người về Bến Đèn. Chặng đã xong đã được ghi, chặng dở không trả. Số của ải cũng đã ghi, nên ải sau vẫn khác.
- **Theo dõi.** `/metrics` có thêm `hunts` (`on`, `limit`).
- **Rút lại.** Bỏ `hunts` khỏi `WORLD_FEATURES` rồi khởi động lại. Tu vi, tro, nguyên liệu và sổ ải săn được giữ, mở lại thì đi tiếp. Không có thay đổi cấu trúc dữ liệu.

### Ba thủ lĩnh của Tháp

Cờ `lords` trong `WORLD_FEATURES` mở phụ bản Vực Rồng, Đồi Xương và Động Hồ Ly. Cờ cần có `runs`, thêm `relics` thì mới có dị bảo và hồn. Đã mở trên bản công khai từ 31/12/2026. Luật và số đo nằm ở [Nhịp cày](expansion-balance.md#lords).

- **Chỗ.** Phòng chạy trong tiến trình Bến Đèn như hai phụ bản cũ. Người trong phòng vẫn giữ một chỗ của vùng.
- **Sức chở.** Đo ngày 29/12/2026 trên i5-12400F, bản Hiểm, thêm bốn người ngoài bãi. Số trong bảng là p95 của một tick, ngưỡng của vùng là 12 ms:

  | Phòng × người | Giao Long | Vạn Cốt | Cửu Vĩ Hồ | Điện Vọng Chuông | Ải săn |
  | --- | ---: | ---: | ---: | ---: | ---: |
  | 12 × 4 | 3,4 ms | 3,0 ms | 3,6 ms | 3,5 ms | 3,7 ms |
  | 24 × 4 | 5,6 ms | 5,1 ms | 5,7 ms | 5,8 ms | 5,9 ms |
  | 48 × 4 | – | – | 10,6 ms | – | – |
  | 48 × 1 | – | – | 3,4 ms | – | 3,6 ms |
  | 96 × 1 | – | – | 5,8 ms | – | 6,3 ms |

  Chi phí theo số người, khoảng 0,05 ms mỗi người, không theo số phòng. `WORLD_LIMIT` đã giới hạn số người nên phòng thủ lĩnh không cần giới hạn riêng. Chưa đo trên máy chủ thật.
- **Trang.** Mô hình của một thủ lĩnh chỉ được tải khi trang đang mở đúng cửa đó, và được trả lại một phút sau khi rời. Bốn người với một thủ lĩnh ở mức Thấp giữ 81 trong 150 MB.
- **Khi dừng.** Máy chủ dừng giữa trận thì trận kết thúc, không trả công, mọi người về Bến Đèn. Ở đây chỉ có một trận nên không có điểm lưu. Mất kết nối quá 30 giây thì rời phòng, đồng đội đánh tiếp.
- **Rút lại.** Bỏ `lords` khỏi `WORLD_FEATURES` rồi khởi động lại. Dị bảo và hồn đã nhận vẫn được giữ và vẫn có tác dụng khi còn cờ `relics`, chỉ ba cánh cửa đóng lại. Không có thay đổi cấu trúc dữ liệu. Nếu phải về bản dịch vụ trước khi có ba phụ bản này: bản cũ vẫn mở được nhân vật và bỏ qua áo ngọc nó không biết, nhưng phép kiểm sổ của nó sẽ báo sai số 5, 6, 7 trong danh sách thủ lĩnh đã thắng.

### Khe nứt

Cờ `rift` trong `WORLD_FEATURES` cho khe nứt 60 giây mở ngoài bãi, ở Bến Đèn và Băng Hồ. Cờ cần có `realm`. Đã mở trên bản công khai từ 31/12/2026. Luật nằm ở [rift.ts](../../src/world/rift.ts), số đo ở [Nhịp cày](expansion-balance.md#rift).

- **Chỗ.** Mỗi vùng tự giữ một khe nứt, không có phòng và không có tiến trình riêng. Quái đứng lên ở tám chỗ dự phòng mà bãi đó vốn có, nên khung gửi đi không dài thêm.
- **Lịch.** Mười phút một lần, tính từ lúc khe trước mở hoặc từ lúc khởi động. Tới giờ, máy chủ rút một trong các bãi đang có người tự tay đánh. Không ai đánh thì chờ. Quỷ Môn đang gọi hoặc đang đánh thì cũng chờ.
- **Khi dừng.** Khe đang mở được lưu cùng vùng, mỗi phần thưởng có một biên nhận riêng mang mốc giờ mở của khe, nên khởi động lại không mất và không trả hai lần, kể cả khi một bản cũ chạy xen giữa. Lúc không có khe nào mở thì không lưu gì thêm.
- **Bản xem trước.** Khe nứt là một chỗ chung của cả vùng, nên khi có danh sách `WORLD_PREVIEW` thì nó không mở cho ai.
- **Rút lại.** Bỏ `rift` khỏi `WORLD_FEATURES` rồi khởi động lại. Khe đang mở biến mất, phần đã nhận được giữ. Không có thay đổi cấu trúc dữ liệu.

### Bảng xếp hạng thế giới mở

Cờ `boards` trong `WORLD_FEATURES` cho bảng Võ cảnh và bảng thời gian từng phụ bản. Cờ cần có `realm`, trang chỉ có mục Phụ bản khi cờ `runs` cũng bật. Đã mở trên bản công khai từ 31/12/2026. Bảng không trao thưởng gì ngoài thứ hạng.

- **Võ cảnh.** Xếp theo tu vi, bằng nhau thì ai đạt trước đứng trên. `world_board_realm` được ghi mỗi phút, chỉ gồm những người vừa đổi tu vi. Lần đầu sau khi khởi động, máy chủ đọc hết kiếm sĩ một lượt trên kết nối đọc và lấy thời điểm đạt từ biên nhận. Mỗi lần nó chỉ đọc 500 người rồi ghi phần còn thiếu, nên các lượt lưu khác vẫn xen vào giữa, và phần đã ghi được giữ nếu phần sau lỗi. Đo trên máy ngày 30/12/2026: với 20.000 nhân vật cỡ 2,6 KB, lượt đầu mất 1,5 giây và một lượt lưu khác chờ lâu nhất 35 ms; với 100.000 nhân vật rất nhỏ là 3,6 giây và 28 ms.
- **Phụ bản.** Cộng thời gian giao đấu của mọi trận trên cùng một phiếu, chia theo số người và độ khó. `world_board_stage` giữ các trận của phiếu còn dở, `world_board_time` giữ lần nhanh nhất của mỗi nhóm. Cả hai được ghi trong đúng giao dịch trả thưởng.
- **Không có thời gian** khi nhóm đổi người giữa chừng, khi có khách vào giúp ở phụ bản nhiều trận, hoặc khi trận đầu thắng từ trước lúc bật cờ. Máy chủ không đoán. Những lần thua rồi đánh lại không bị cộng vào.
- **Đọc.** `GET /world/boards?of=realm` hoặc `?of=kiln-hard-2`, cần phiên đăng nhập. Mỗi bảng có 50 dòng đầu và dòng của chính người đọc. Người chặn nhau không thấy tên nhau, thứ hạng vẫn là thứ hạng thật nên có thể thiếu một số.
- **Xóa kiếm sĩ.** Tên rời mọi bảng trong cùng giao dịch xóa, cả khi cờ tắt. Thời gian của nhóm ở lại với những người còn lại. Nếu bản trước xóa kiếm sĩ trong lúc quay lại, bản mới gỡ họ khỏi các bảng trong phút đầu sau khi khởi động với cờ bật.
- **Bảng dữ liệu phiên bản 10.** Ba bảng trống được tạo khi khởi động, dù cờ bật hay tắt, không sửa bảng cũ. Số này chỉ nằm ở `boardsVersion` trong [boards.ts](../../server/world/boards.ts). Bản trước vẫn chạy và ghi bên cạnh.
- **Bản xem trước.** Với danh sách `WORLD_PREVIEW`, chỉ người trong danh sách mở được trang, nhưng bảng ghi mọi người.
- **Rút lại.** Bỏ `boards` khỏi `WORLD_FEATURES` rồi khởi động lại. Các dòng đã ghi ở lại. Khi bật lại, bảng Võ cảnh tự bù phần thiếu, còn lượt phụ bản trong lúc tắt thì không có thời gian.

### Việc trong ngày

Cờ `daily_tasks` cho mỗi người ba việc một ngày, làm được ở cả Tháp, Thế Giới Mở và Võ Đài. Sảnh chỉ hiện việc khi `account` cũng bật. Đã mở trên bản công khai từ 31/12/2026.

- **Tro.** Mỗi việc 20 tro, nằm trong mức 210 tro mỗi ngày chung với Tháp và Võ Đài. Việc không còn chỗ trong ngày thì chờ tới hết ngày hôm sau. Ngày tính theo UTC, tức 7 giờ sáng ở Việt Nam.
- **Cờ đi cùng.** Việc *Một mạch* chỉ có trong ngày khi `runs` hoặc `hunts` cũng bật, vì ngoài hai cờ đó Thế Giới Mở không có cách làm. Khi cả hai tắt thì ngày nào cũng là ba việc còn lại. Trang chỉ kể những cách đang mở. Khách chưa liên kết tài khoản chỉ thấy cách làm ở Thế Giới Mở.
- **Đếm từ sổ biên nhận**, không có bảng đếm riêng. Biên nhận trả tro có nguồn `task/<ngày>/<việc>`, nên hỏi bao nhiêu lần cũng chỉ trả một lần.
- **Võ Đài** chỉ tính trận do hàng chờ ghép, có ít nhất một hiệp đánh xong, và tối đa ba trận mỗi ngày với cùng một người. Trận đánh trước lúc bật cờ không được tính.
- **Đọc và nhận.** `GET /world/tasks` để xem, `POST /world/tasks` để nhận, cần phiên đăng nhập.
- **CSDL phiên bản 11** chỉ thêm một chỉ mục, không thêm bảng, và được tạo khi khởi động dù cờ bật hay tắt.
- **Rút lại.** Bỏ `daily_tasks` khỏi `WORLD_FEATURES` rồi khởi động lại. Tro đã nhận được giữ.

<a id="mua"></a>
### Mùa

Tháp và Võ Đài chung một lịch mùa. Luật nằm ở [trang riêng](seasons.md). Cờ `season` trong `WORLD_FEATURES` cho thấy mùa và trao danh hiệu, cần có `account`. Giá trị `all` không gồm cờ này, và cũng không gồm `tower`, nên muốn đủ thì ghi `all,account,tower,season`. Cờ đang tắt trên bản công khai: mùa đầu tiên đi sau đấu hạng.

**Phát hành bản này không mở mùa nào.** Người vận hành mở bằng một lệnh, trong lúc máy chủ đang chạy:

```sh
kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg-world -c world -- node world.mjs --season begin 2027-03-01
```

Lệnh chỉ nói nó sẽ làm gì. Đọc lại ngày, rồi chạy đúng lệnh đó thêm `go` ở cuối thì mới ghi. Số người dưới đây chỉ là ví dụ:

```text
season 1, "Mùa thứ nhất" / "Season One", to come
  begins 2027-03-01 00:00 UTC (2027-03-01 07:00 in Vietnam)
  ends   2027-04-26 00:00 UTC (2027-04-26 07:00 in Vietnam), after 56 days
  the trial of the ranking ends with it. The points of 41 fighters on the ladder of the Open World and of 67 on the balanced one are wiped and cannot be had back
nothing is written yet. The same with go at the end does it
```

| Sau `--season` | Việc |
| --- | --- |
| *(để trống)* | Các mùa đã có và sắp có |
| `begin <lúc> [số tuần]` | Đặt mùa kế tiếp, tám tuần nếu không ghi khác |
| `end <lúc>` | Dời lúc kết thúc của mùa đang chạy, hoặc của mùa kế tiếp nếu không có mùa nào chạy |
| `name <số> <tên tiếng Việt> <tên tiếng Anh>` | Đặt tên. Mùa đầu tiên có tên sẵn, các mùa sau chỉ có số |
| `drop` | Bỏ mùa cuối cùng, muộn nhất mười phút trước khi mùa đó bắt đầu |

- **Lúc** là một ngày, tính từ 0 giờ UTC như tuần của bảng xếp hạng, hoặc một thời điểm có múi giờ: `2027-03-01T20:00+07:00`. Nên bắt đầu vào thứ hai, lệnh nhắc nếu không phải.
- Lệnh từ chối hai mùa chồng lên nhau, và từ chối mọi lúc cách hiện tại chưa tới mười phút, để bảng xếp hạng kịp hỏi. Mùa sau được bắt đầu đúng lúc mùa trước kết thúc.
- **Mở mùa đầu tiên xóa điểm chạy thử của đấu hạng, ở cả hai luồng.** Lệnh ghi có bao nhiêu người ở mỗi luồng. Sao lưu trước.
- Trên máy phát triển, đặt `WORLD_DB` rồi thay `node world.mjs` bằng `node artifacts/world/main.mjs`.

**Trước khi mở mùa đầu tiên:**

1. Thêm `season` vào `WORLD_FEATURES`, cùng với `account`. Danh hiệu của Tháp cần thêm `tower`, danh hiệu của Võ Đài cần thêm `ranked`, và `ranked_even` cho luồng Cân bằng (`all` đã gồm cả hai). Khởi động lại. Trang cũng phải bật cờ `tower` trong `src/flags.ts` (đã bật từ 31/12/2026): thiếu nó thì trang không gửi lượt nào của Tháp vào tài khoản, nên không ai có danh hiệu của Tháp.
2. Đặt mùa bằng lệnh trên. Lệnh nhắc nếu thiếu `season`, `tower`, `ranked` hoặc `ranked_even`. Nó không thấy được cờ của trang.
3. Xem bảng xếp hạng đã nghe chưa: `curl https://soul-stealer.alandev.io.vn/api/healthz` có `seasons` với `known` từ 1, `shown: true` và `heard` trong vòng vài phút. `null` là chưa từng hỏi được, xem `WORLD_URL` của container `board`.

**Dữ liệu.** CSDL lên **phiên bản 12** ở lần khởi động đầu tiên, dù cờ tắt hay bật: thêm một cột cho `world_rank_term` và hai bảng trống. Tệp của bảng xếp hạng có thêm hai bảng. Bản trước mở được cả hai.

**Rút lại.** Bỏ `season` khỏi `WORLD_FEATURES` rồi khởi động lại. Trang không còn nói gì về mùa. Bảng của các mùa và danh hiệu đã trao ở lại, mở lại thì hiện như cũ, và lượt chơi trong lúc tắt vẫn được tính. Về hẳn bản trước cũng giữ cả hai, với hai chỗ khác:

- Bản trước của bảng xếp hạng không ghi bảng của mùa. Khi lên lại, phần thiếu được tìm từ bảng của các tuần, mỗi người mỗi tuần một lượt tốt nhất.
- Bản trước của thế giới mở không ghi lượt của mùa cho tài khoản, và khi nhập hai tài khoản làm một thì bỏ danh hiệu của tài khoản bị nhập.

### Cổng Tháp ở Bến Đèn

Cờ `tower_gate` thắp hai đèn cạnh ngôi tháp nhỏ phía tây bến. Đứng đó, người chơi vào được Tháp và về lại đúng chỗ cũ. Cổng chỉ hiện khi trang có cờ `hub`. Đã mở trên bản công khai từ 31/12/2026. Không ai buộc phải qua cổng, vì sảnh vẫn dẫn vào Tháp như trước.

- **Chỗ trong vùng** được trả ngay khi qua cổng. Lúc về mà vùng đã đầy thì phải chờ như mọi người.
- **Đang trong tổ** thì phải rời tổ trước. Máy chủ từ chối chứ không tự gỡ ai khỏi tổ.
- **Rút lại.** Bỏ `tower_gate` khỏi `WORLD_FEATURES` rồi khởi động lại. Ai đang ở trong Tháp vẫn về được chỗ cũ. Không có thay đổi cấu trúc dữ liệu.

<a id="mo-nhom"></a>
## Mở nhóm

**Nền và cả sáu nhóm đã mở trên bản công khai từ 31/12/2026.** Mục này giữ lại để đóng từng nhóm hoặc mở lại. `ranked` sẽ mở ở dạng chạy thử cùng [luồng cân bằng](vo-dai-hai-luong.md), `season` chờ 30 trận giữa người thật, tám tuần một mùa, `guild` và `market` cần có người trực, `pvp` đã được `arena` thay. Các nhóm mở lần lượt từ trên xuống, mỗi lần một nhóm. Mỗi nhóm là một PR chỉ đổi giá trị của `WORLD_FEATURES` trong `deploy/k3s/app.yaml` thành đúng dòng ghi dưới đây. Mỗi dòng đã gồm mọi nhóm trước nó. `guild`, `market`, `pvp`, `ranked` và `season` không có trong dòng nào và vẫn đóng.

**Trước khi mở.** Chạy `node scripts/verify/world-open.mjs <nhóm>` rồi `node scripts/verify/world-back.mjs <nhóm>`. Tên nhóm là chữ trong ngoặc. Đã chạy lần nào, đạt gì: [kết quả thử](expansion-playtest.md#tung-nhom). Bài đầu chạy các bài kiểm tra của nhóm với đúng bộ cờ này, bài sau mở nhóm, đưa người vào giữa nội dung rồi đóng lại. Bộ cờ nằm ở `scripts/verify/world-sets.mjs`, và `tests/world/opening.test.ts` giữ cho hai nơi giống nhau.

**Sau khi mở nhóm nào cũng xem:** `/readyz` trả 200, `/metrics` không tăng `restarts`, tick P95 của mỗi vùng dưới 12 ms, nhật ký không có dòng `ALERT`, `books.ok` không phải false. Rồi vào bằng một kiếm sĩ thật, bấm Việc kế và đi theo.

**Đóng lại** là ghi lại dòng của nhóm trước rồi phát hành. Máy chủ khởi động lại một lần. Sáu nhóm có số không đổi cấu trúc dữ liệu khi mở hay đóng. Riêng nền có đổi khi mở: năm bảng và hai chỉ mục do `account` thêm, ở lại sau khi đóng, xem [bên dưới](#mo-nen). Không lần đóng nào cần sửa CSDL. Trong bài thử, mười ba kiếm sĩ đứng giữa nội dung của bảy nhóm lúc máy chủ dừng, trong đó có hai người đang đấu ở Võ Đài: sổ của ai cũng còn nguyên từng mục, ai cũng đứng ở ngoài, đi được, và máy chủ từ chối nội dung đã đóng ngay tại chỗ họ vừa dùng nó. Mở lại thì ai cũng vào tiếp được. Bài thử cũng so danh sách bảng, cột và chỉ mục trước và sau mỗi lần mở.

<a id="mo-nen"></a>
### Nền, đi trước cả sáu nhóm (`ground`)

Nhóm này đi cùng công tắc của trang (`hub`, `keys`, `tower`...). Khác với sáu nhóm sau, nền không mở bằng một PR. Mở theo thứ tự này, xong bước trước mới sang bước sau. Dòng ở dưới là khi đã đủ, và sáu nhóm sau tính từ dòng đó.

1. `account`. **Lần khởi động đầu tiên có tên này đưa CSDL lên phiên bản 7**: năm bảng `world_tower`, `world_tower_link`, `world_tower_run`, `world_tower_import`, `world_settings` và hai chỉ mục trên `world_receipt`. Không sửa bảng cũ.
2. `bash scripts/k3s.sh receipts new`, làm **trước** `tower`. Khi đã có `tower`, nhật ký lúc khởi động ghi `World receipts` kèm tên khóa. Ghi `World receipts none` là chưa có khóa, ghi `World receipts closed` là khóa hỏng. Cả hai trường hợp, lượt chơi Tháp không có tro và cũng không nhận bù được.
3. `tower`, rồi cờ `tower` của trang. Các bước nhỏ và cách tự thử nằm ở [Thứ tự mở của Tháp trên tài khoản](#thap-thu-tu).
4. `gear,jobs,stature`, rồi `relics`.
5. `arena`, với `WORLD_ARENA_LIMIT` thấp.
6. `skills,skills_sword,skills_fist,skills_seal,falls`, rồi `arena_skills`. `arena_skills` cần mọi tên kia và `arena`. `skills_still` thêm sau cùng, đổi Q của ba lớp ở Thế Giới Mở và trong Võ Đài. Bỏ riêng tên này là Q cũ trở lại, không mất gì trong sổ.

```text
realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,skills_still,falls,arena_skills
```

- **Xem gì.** `/readyz` trả 200, `/metrics` có thêm `arena`. Ai đang mở trang phải tải lại một lần vì `skills` đổi giao thức. Đăng nhập một kiếm sĩ thật: có Trang bị, Áo và ngọc, Sổ nghề ở Kiếm phổ.
- **Đóng lại.** Về `realm,classes`, hoặc chỉ bỏ những tên của bước cuối. Mọi trang phải tải lại một lần nữa.
  - *Đồ và Võ Đài.* Món rèn, nguyên liệu, tay nghề, áo ngọc, hồn thủ lĩnh và kết quả Võ Đài nằm yên trong sổ, chỉ thôi có tác dụng. Trận đang đấu bị hủy và không tính kết quả, hai người về lại Bến.
  - *Chỉ bỏ `arena_skills`.* Trận sau trở về bộ một chiêu. Bỏ `arena`, `falls` hoặc một cờ `skills` mà quên tên này thì nó tự thôi có tác dụng.
  - *Tài khoản.* Kiếm sĩ đã liên kết vẫn đăng nhập và chơi như trước. Phiên của tài khoản chưa có kiếm sĩ nằm chờ, mở lại trong 30 ngày thì dùng tiếp. Mã khôi phục được giữ nhưng không nhập được. Ba ngày chờ sau khi dùng mã vẫn tính.
  - *Tháp.* Hồ sơ trên tài khoản được giữ, nhưng máy chủ ngừng nhận và ngừng trả. Tắt cờ `tower` của trang trước để Tháp đọc dữ liệu trên máy. Tro đã trả vẫn ở lại với kiếm sĩ.
  - *CSDL.* Năm bảng và hai chỉ mục ở lại và vẫn được dọn mỗi phút. **Không xóa bảng, không hạ số phiên bản.** Mở lại thì dùng tiếp đúng các bảng đó.

### 1. Truyện và dẫn đường (`story`)

```text
realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,skills_still,falls,arena_skills,story,routes
```

- **Xem gì.** Kiếm sĩ mới bấm Việc kế thấy chương I, tới Bến gặp Bà Tầm. Ghim một nơi trên bản đồ thì có nút Đi tới. Hai chương cuối nằm sau phụ bản: khi nhóm 3 chưa mở, truyện dừng ở chương V, trang ghi rõ lối vào chưa mở và Việc kế không nhắc tới.
- **Đóng lại.** Lựa chọn, việc kèm, dấu nghề và hồi tưởng giữ nguyên. Ai đang được dẫn đường thì đứng lại tại chỗ.

### 2. Truyền dạy, bến nhà và lời truyền (`people`)

```text
realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,skills_still,falls,arena_skills,story,routes,teaching,home,echoes
```

- **Xem gì.** Ở hình nhân có thêm Mượn kiếm. Trang Hồi tưởng có Bến nhà. Hai kỷ vật cuối chờ phụ bản và trang ghi như vậy.
- **Đóng lại.** Bài đã giải, thư đã nhận và đã gửi, kỷ vật, số đèn đã thả giữ nguyên. Tro đã trả cho đèn không hoàn lại, mở lại thì đèn hiện lại. Ai đang tập với kiếm mượn thì về bộ của mình.

### 3. Phụ bản (`runs`)

```text
realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,skills_still,falls,arena_skills,story,routes,teaching,home,echoes,runs
```

- **Xem gì.** Kiếm sĩ đã hạ Thạch Vệ thấy Vào phụ bản ở Bến. Chương V mở tiếp ở đó. Hỏi người chơi họ kẹt ở thủ lĩnh nào. Theo dõi tick P95 của Bến Đèn trong `/metrics`.
- **Đóng lại.** Trận đang đánh kết thúc, không trả công, mọi người về Bến. Phiếu lưu ải vẫn chạy hết 72 giờ kể cả lúc đóng: đóng lâu hơn thì phải đi lại từ ải đầu, công đã nhận vẫn giữ. Huy hiệu và số lần vượt giữ nguyên.

### 4. Sở trường (`arts`)

```text
realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,skills_still,falls,arena_skills,story,routes,teaching,home,echoes,runs,arts,body_art,sword_bond,formations
```

- **Xem gì.** Mỗi lớp chỉ thấy sở trường của mình: Kiếm Sĩ có Truy Ảnh, Võ phu có Tá Lực, Trận sư có Trấn Lộ. Người dưới cảnh giới 4 chưa thấy gì.
- **Đã biết.** Trong `world-open.mjs arts`, bài `builds` dừng ở nét Lưỡi rộng (E12, chờ chủ dự án quyết, [số đo](expansion-balance.md)). Phần đo ba môn đứng trước đó và đạt.
- **Đóng lại.** Bài đã học, kiếm đã kết, sở trường gắn trong từng bộ giữ nguyên nhưng thôi có tác dụng. Trấn đang đặt biến mất. Muốn đóng một môn thì chỉ bỏ tên của môn đó, và phải bỏ cả chữ `arts`, vì `arts` đứng một mình là đủ ba môn.

### 5. Thú và tự săn (`pets`)

```text
realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,skills_still,falls,arena_skills,story,routes,teaching,home,echoes,runs,arts,body_art,sword_bond,formations,pets,auto
```

- **Xem gì.** Thú có ở trang Thú sau chương II. Tự săn cần tài khoản đã liên kết và chương I. Thử trên điện thoại thật. Xem người tự tay đánh có phải chờ bãi lâu hơn quá 10% không.
- **Đóng lại.** Thú đã nhận, nơi đã qua, chuyến đã đi, bãi đã biết và báo cáo giữ nguyên. Ai đang cưỡi thì đứng dưới đất. Chuyến tự săn dừng, phần đã nhận được giữ.

### 6. Ải săn, ba thủ lĩnh, khe nứt, bảng, việc trong ngày và cổng Tháp (`hunts`)

Có thể mở từng cờ một. Trước mỗi cờ đọc mục riêng của nó ở trên.

```text
realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,skills_still,falls,arena_skills,story,routes,teaching,home,echoes,runs,arts,body_art,sword_bond,formations,pets,auto,hunts,lords,rift,boards,daily_tasks,tower_gate
```

- **Xem gì.** Ở Bến có Ải săn. Phụ bản có thêm ba cửa. `/metrics` có `hunts`. Bảng xếp hạng có thêm Võ cảnh và Phụ bản. Sảnh có Việc trong ngày. Cổng Tháp chỉ hiện khi trang có `hub`.
- **Đóng lại.** Ải và trận thủ lĩnh đang đánh kết thúc, chặng đã xong vẫn được trả. Sổ ải săn, dị bảo, hồn, dòng trên bảng và tro của việc trong ngày giữ nguyên. Ai đang ở trong Tháp vẫn về được chỗ cũ.

### Khi đóng một nhóm chưa đủ: chợ và bang

Hai nhóm này chưa mở. Ghi sẵn ở đây vì đường về của chúng khác.

- **Chợ không đóng được khi còn hàng hoặc đồng treo trong đó.** Đặt `WORLD_MARKET_PAUSE=sell,bid,buy,orders,trade` trước, chờ một ngày: tin bán hết hạn sau 24 giờ, trao tay được trả ngay. Khi `world-audit.mjs` báo phần đang giữ bằng 0 thì mới bỏ `market`. Đồng trong ví ở lại trong sổ và không tiêu được cho tới khi chợ mở lại.
- **Bang** giữ tên, thành viên, điểm và công trình trong `world_hall`. Đóng thì không ai thấy công trình của bang ở bến.

## Đo sức chứa

Chạy sau khi dựng image dịch vụ. Dùng nhãn cố định trong suốt bài đo và chọn tên nhật ký mới. Một lượt đầy đủ mất khoảng 15 giờ cộng thời gian khởi động. Từng mức có một PostgreSQL tạm giới hạn 1 CPU và 1 GiB RAM. Máy chủ chạy trên 1 CPU và 512 MiB RAM, ngoài tiến trình tạo tải.

```sh
pnpm verify:world:load --image=hon-kiem-world:local --seconds=1800 --repeat=3 --levels=2,5,10,20,30 --sites=field,gate --log=ladder
pnpm verify:world:limits artifacts/world-load/ladder.jsonl
```

Mỗi hàng trong nhật ký có dấu thời gian, mã image, mã bản dựng và danh sách tiêu chí trượt. Lệnh thứ hai chỉ tính lượt Docker từ 30 phút. Cả image và mã dịch vụ phải trùng nhau. Dòng lặp lại chỉ được tính một lần. Giới hạn đề nghị bằng 80% mức cao nhất đạt yêu cầu ba lần liên tiếp ở cả hai tình huống, làm tròn xuống. Nếu chưa xác định được mức an toàn, lệnh trả mã lỗi. Hai lệnh này không sửa cấu hình triển khai.

Khi đọc nhật ký, xem `rewards` để phân biệt số cổng vỡ, phần thưởng đủ công, phần muộn và số quái dọc đường. Để tính sức chứa ở lượt 30 phút, nhóm đánh cổng phải phá được cổng và nhóm đi săn phải hạ được quái. Mọi tài khoản thử đều xuất phát ở 0 XP, 0 tro và không mua đồ.

Sau khi đóng kết nối và ghi xong, công cụ so từng xác nhận máy khách nhận được với phiên bản, XP và tro trong PostgreSQL. Nó cũng tính lại mức tăng từng lần theo loại thưởng và kiểm tra số dư cuối của từng người. `matched` phải bằng `receipts` và `invalid` phải bằng 0. Tổng `stored` có thể cao hơn nếu máy chủ hoàn tất thêm giao dịch trong lúc dừng. Nhật ký chỉ lưu số đếm tổng hợp.

`clockEvents` ghi thời điểm phát hiện mức trễ cao mới vượt ngưỡng, cùng số tick trễ tối đa của bến và hồ. Băng Hồ không có người trong bài này. Nếu cả hai vùng cùng trễ, kiểm tra thêm lịch cấp CPU, tình trạng máy phát tải và máy chủ. `limitedSamples` đếm số mẫu vùng tạm ngừng nhận thêm người.

## Quan sát và phục hồi

- Giữ `/healthz`, `/readyz` và `/metrics` trên mạng nội bộ. `/healthz` kiểm tra tiến trình còn hoạt động. `/readyz` trả 503 khi đang tạm ngừng nhận phiên, khôi phục vùng hoặc dừng dịch vụ. Theo dõi thời gian tick P95/P99 tính bằng ms, số nhân vật, hàng chờ ghi và RSS. Số người có thể bao gồm nhân vật giữ chỗ tạm sau khi mất kết nối. `oldestMs` cho biết tuổi giao dịch chờ lâu nhất. Sau 2 giây chờ, hai vùng tạm dừng và ngừng nhận lệnh. Dịch vụ tiếp tục nếu hàng ghi hồi phục. Lỗi PostgreSQL hoặc chờ quá 10 giây có thể khiến tiến trình thoát. Kiểm tra nhật ký trước khi mở lại.
- Khi cập nhật, chặn phiên vào mới ở proxy, gửi SIGTERM và chờ tiến trình lưu trạng thái rồi dừng. Thay máy chủ và web đồng bộ, đối chiếu phiên bản rồi mở lại. Khi cần rút bản thử, ngắt đường dẫn `/world/` và chuyển về web mặc định. Giữ database.
- **Chủ dự án quyết ngày 30/12/2026: không cần sao lưu ngoài máy chủ.** Nghĩa là mất đĩa hoặc mất CSDL thì mất kiếm sĩ, tài khoản và phần Tháp mà máy người chơi không còn giữ, không lấy lại được. Cũng ngày đó dữ liệu thật của thế giới mở bắt đầu lại từ đầu. Ai muốn có bản sao thì: sao lưu database bằng `pg_dump -Fc` trước khi cập nhật và định kỳ. Giữ bản sao ngoài máy chủ. Phục hồi bằng `pg_restore --exit-on-error` vào database rỗng, so số nhân vật, biên nhận, phiên bản, số dư và trạng thái cổng trước khi chuyển kết nối. Mỗi lần chạy kiểm tra tạo một database phục hồi mới rồi so nội dung mọi bảng `world_*`, gồm bang, chợ, nhật ký, danh tính và tài khoản. Bản sao chứa dữ liệu riêng của người chơi, cần giới hạn quyền đọc.
- Đặt `HK_WORLD_BUNDLE` để chạy các bài trình duyệt trên một bản máy chủ khác, `HK_FEATURES=realm,classes` để chạy với đúng bộ cờ của trang thật, và `HK_PARTS` để chỉ chạy vài phần: `world-access` có `keys`, `pad`, `calm`, `warning`; `world-arts` có `lessons`, `sizes`; `world-pages` có `lacking`, `foot`; `world-compare` có `styles`, `released`, `fight`.
- `node scripts/verify/world-compare.mjs` so màn hình với bản mới nhất trong `origin/deploy` và ghi kết quả vào `artifacts/world-compare/result.json`. Đặt `HK_RELEASED` để chọn bản khác. Thêm `HK_FEATURES=realm,classes` thì bài đi qua bảy nhân vật với bộ cờ của trang thật, bỏ qua các thay đổi đã duyệt, báo lỗi với mọi khác biệt còn lại và ghi `result-live.json`. Chế độ này so chữ, kiểu và vị trí ngang, không so chiều cao, nên vẫn cần xem ảnh để tìm chỗ đè nhau. Trang nào vừa có dòng mới "Thực chiến · …" thì chỉ được liệt kê, phải tự xem ảnh.
- `pnpm verify:world:restore` dựng lại bản đang phát hành từ nhánh `deploy`, rồi mở dữ liệu của bản mới bằng bản đó, cả khi tắt lẫn bật phần mở rộng. Mỗi PR đổi thế giới mở đều chạy bài này.
- `scripts/k3s.sh rollback` dừng lại nếu chợ còn giữ tiền hoặc hàng, hay database không trả lời. Đặt `WORLD_MARKET_PAUSE` để ngừng nhận lệnh mới, chờ người chơi hủy tin hoặc lệnh quét trả đồ khi hết hạn, rồi chạy lại. Chỉ thêm `--held` khi đã xem và chấp nhận. Đơn thợ không cản việc này, vì đơn chỉ giữ tám điểm thu mà bản trước cũng biết.
- Tổng ví được cộng trên một kết nối chỉ đọc riêng, nhiều nhất mỗi phút một lần, nên không giữ chân việc lưu. Lệnh chợ và người hỗ trợ cùng dùng một kết quả. Nếu lệch, máy chủ ngừng lệnh mới ở chợ và cộng lại sau năm giây. Nếu mười phút không cộng được, chợ cũng ngừng lệnh mới. Hủy tin và trả đồ vẫn chạy. Kết nối này chỉ mở trong lúc đọc, database cần dư ít nhất hai kết nối cho máy chủ thế giới.
- Đo trên máy ngày 28/12/2026 với 20.000 nhân vật tự tạo: lần lưu lâu nhất là 12–17 ms khi không đối soát, 227–230 ms khi cộng ví trên kết nối lưu như trước, 12–14 ms khi cộng trên kết nối riêng. Lượt đối soát ngày với 200.000 biên nhận mất 5–7 giây, lần lưu lâu nhất trong lúc đó là 10–47 ms.
- Khoản thưởng của cả nhóm và trạng thái kết thúc cổng cùng nằm trong giao dịch. Sau lỗi, kiểm tra `world_receipt` theo nhân vật và nguồn, không trả thêm chỉ vì giao diện chưa kịp báo. Vị trí lưu định kỳ 10 giây và lúc ngắt kết nối. Khi máy chủ dừng đột ngột, vị trí có thể lùi về lần ghi gần nhất.

Xem [kết quả thử](playtest.md) trước khi tăng giới hạn hoặc mở cho nhóm rộng hơn.

## Đăng nhập thế giới mở và thu hồi thiết bị

Cổng thế giới hỗ trợ khách song song với **một** nhà cung cấp OpenID Connect. Chỉ đặt `WORLD_OIDC_ISSUER`, `WORLD_OIDC_CLIENT_ID`, `WORLD_OIDC_SECRET` khi đã có cấu hình ứng dụng web bảo mật và HTTPS ở cả hai đầu. `WORLD_OIDC_LABEL` là tên hiển thị. Giữ bí mật trong Secret của máy chủ, không đưa vào Vite hoặc Git. Đăng ký đúng địa chỉ `<WORLD_ORIGIN>/world/identity/return`. Loại query callback và cookie khỏi mọi nhật ký proxy. Không đổi issuer khi đang có người dùng liên kết mà chưa lên phương án bảo toàn định danh. Nếu mất dịch vụ, giữ khách và phiên chưa hết hạn, khôi phục đúng cấu hình cho người đã liên kết.

Cổng dùng [openid-client](https://github.com/panva/openid-client/blob/main/examples/oidc.ts), [Authorization Code với PKCE](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1), state và nonce một lần. Khóa danh tính là [issuer và subject](https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability). Phiên đăng nhập chờ 10 phút trong bộ nhớ của cổng sở hữu vùng. Khởi động lại hủy yêu cầu dở, có thể đăng nhập lại. Sau callback, trình duyệt phải xác nhận cùng nguồn từ cookie ban đầu. Mỗi thiết bị có phiên riêng, một thiết bị điều khiển tại một thời điểm. Giữ nguyên UUID và kho khi gắn khách. Khách chưa lưu mã phải tạo mã trước khi chuyển sang kiếm sĩ khác. Khách đã gắn dùng khôi phục của nhà cung cấp.

Chạy `pnpm build:world && pnpm build:world:web && node scripts/verify/world-identity.mjs && node scripts/verify/world-account.mjs` trên máy có Docker, hoặc đặt `HK_POSTGRES` trỏ tới một PostgreSQL đang chạy. Bài đầu chạy được cả với `HK_FEATURES=all,account`. Bài thử dùng DB riêng, máy cấp danh tính giả lập, khóa tạm và cả hai địa chỉ 127.0.0.1. Không cấu hình `WORLD_OIDC_LOOPBACK_TEST` cho môi trường phục vụ. Kiểm chứng lại với nhà cung cấp thật trước khi mở cho người chơi.

### Ngã và choáng nặng

Tên `falls` trong `WORLD_FEATURES` cho đòn nặng của trùm làm người chơi ngã hoặc choáng, theo [luật ở trang các lớp](classes.md#ngã-và-choáng-nặng). Giá trị `all` có gồm tên này. **Tắt** thì bỏ tên khỏi danh sách rồi khởi động lại, không có gì phải chuyển đổi trong CSDL.

<a id="tai-khoan"></a>
### Tài khoản không cần kiếm sĩ

Tính năng `account` cho người chơi đăng nhập mà chưa cần kiếm sĩ, không hỏi mã mời và không chiếm chỗ trong vùng. Mã mời chỉ hỏi lúc tạo kiếm sĩ. Mỗi tài khoản có nhiều nhất một kiếm sĩ. Tính năng này cũng mở [mã khôi phục tài khoản](#ma-khoi-phuc).

- **Bật** bằng cách ghi đúng tên trong `WORLD_FEATURES`, ví dụ `realm,classes,account`. Giá trị `all` không gồm `account`, muốn đủ thì ghi `all,account`. Tên này không nằm trong nhân vật nên `WORLD_PREVIEW_IDS` không giới hạn được. Cần có đăng nhập Google thì mới có ích.
- **Tắt** thì trang và câu trả lời của máy chủ như trước. Phiên của tài khoản chưa có kiếm sĩ nằm chờ, bật lại thì dùng tiếp nếu chưa quá 30 ngày. Mã khôi phục vẫn giữ nhưng không nhập được. Ba ngày chờ sau khi dùng mã vẫn tính, và chủ cũ vẫn đăng nhập để lấy lại được.
- **CSDL lên phiên bản 6** ngay lần khởi động đầu, dù tắt hay bật. Sáu bảng mới, không sửa bảng cũ:

| Bảng | Giữ gì |
| --- | --- |
| `world_account` | Mỗi danh tính một dòng. `fighter` là UUID kiếm sĩ, trống khi chưa có. `moved` là lần gần nhất tài khoản đổi chủ. `former_issuer` và `former_subject` là danh tính còn đăng nhập để lấy lại được, tự xóa sau ba ngày. |
| `world_account_device`, `world_account_access` | Phiên và nhật ký truy cập **khi chưa có kiếm sĩ**. Có kiếm sĩ thì chuyển ngay sang `world_device` và `world_access`. |
| `world_account_code` | Mã khôi phục còn dùng được, chỉ ở dạng băm. Dùng xong là xóa. `kept` là bộ người chơi đã bấm **Đã lưu**, bộ khác tự xóa sau một giờ. |
| `world_account_ended` | Bản băm của các phiên bị kết thúc khi tài khoản đổi chủ, kèm danh tính của phiên đó, để máy cũ biết lý do và biết mình còn làm được gì. Tự xóa sau ba ngày. Danh tính còn trong `world_account_ousted` thì giữ cùng dòng đó. |
| `world_account_ousted` | Mỗi danh tính đã mất tài khoản mà không tự đăng nhập để lấy lại được nữa một dòng, cho [lệnh trao lại](#tranh-chap). `ousted_at` là lúc họ mất, và chỉ lúc đó được tính: tự xóa sau 30 ngày, dù tài khoản có đổi chủ thêm bao nhiêu lần. Kiếm sĩ đang chờ xóa thì giữ tới khi xóa xong. |

- `world_identity` vẫn quyết định ai giữ kiếm sĩ nào. **Quay lại bản cũ** thì mọi kiếm sĩ, phiên và liên kết vẫn chạy, kể cả người vừa lấy lại tài khoản bằng mã. Người chưa có kiếm sĩ phải tạo kiếm sĩ như trước. Bản cũ **không biết** [ba ngày chờ sau khi dùng mã](#ma-khoi-phuc): chỉ chợ còn khóa, còn quyền hỗ trợ, mọi việc của bang và xóa kiếm sĩ thì mở, và chủ cũ không tự lấy lại được. Trước khi quay lại, xem còn ai trong ba ngày đó không: `SELECT fighter, moved FROM world_account WHERE moved > now() - interval '3 days';`
- Mỗi lần khởi động, bản mới tự khớp `world_account` theo `world_identity`: thêm người bản cũ vừa liên kết, xóa tài khoản và mã của người bản cũ vừa xóa. **Bản cũ không xóa các bảng mới.** Nếu ở hẳn với bản cũ thì xóa tay sau khi sao lưu, để không giữ danh tính của người đã xin xóa:

```sql
DROP TABLE world_settings, world_tower_run, world_tower_import, world_tower_link, world_tower;
DROP TABLE world_account_access, world_account_code, world_account_device, world_account_ended, world_account_ousted, world_account;
```

- Khi bật, mỗi lần mở trang sẽ gia hạn phiên thêm 30 ngày và cookie thêm 180 ngày, không cần bấm **Tiếp tục**. Tối đa mỗi giờ ghi một lần.
- `GET /world/session` trả lời cả khi vùng đang nạp lại, kèm `closed: true`. Người chưa có cookie được trả lời mà không đọc CSDL. `account` là `null` khi chưa đăng nhập, có số mã còn lại khi đã đăng nhập. `fighter` có tên, cảnh, tu vi và vùng nếu có kiếm sĩ.
- Người chưa có kiếm sĩ tự **Xóa tài khoản** ở màn hình vào thế giới, sau khi đăng nhập lại đúng tài khoản. Tài khoản chưa có dữ liệu Tháp thì xóa ngay, vì chưa có gì để mất. Có dữ liệu Tháp thì chờ **30 ngày** như kiếm sĩ, và người chơi giữ lại được ở cùng màn hình đó. Xem [Tháp trên tài khoản](#thap).

<a id="thap"></a>
### Tháp trên tài khoản

Tính năng `tower` giữ tiến trình Tháp Vô Hạn và cài đặt theo tài khoản, và đổi lượt chơi Tháp thành tro cho kiếm sĩ. **Đã mở ở cả hai phía từ 31/12/2026:** máy chủ có `tower` trong `WORLD_FEATURES`, trang có cờ `tower` trong `src/flags.ts`. Chỉ một phía bật thì chưa có gì thay đổi với người chơi.

- `tower` cần `account`, thiếu thì coi như tắt. `all` không gồm cả hai, muốn đủ thì ghi `all,account,tower`.
- Chơi Tháp không cần kiếm sĩ, không hỏi mã mời và không chiếm chỗ trong vùng. Khách, người mất mạng và người chưa bật vẫn chơi bằng dữ liệu trên máy như trước.
- **Tro.** Mỗi tầng đã qua được 3 tro, theo `src/tower/rewards.ts`. Tháp và Võ Đài cùng chung mức **210 tro mỗi ngày** cho một kiếm sĩ. Ngày tính từ 0 giờ UTC theo đồng hồ CSDL. Không có tu vi, không có đồ. Tài khoản chưa có kiếm sĩ vẫn được giữ kỷ lục, và có bảy ngày để tạo kiếm sĩ rồi nhận tro.
- **Không ai tự khai được thưởng.** Máy chủ bảng điểm chạy lại lượt chơi rồi ký phiếu. Trang mang phiếu sang thế giới mở. Hai máy chủ không gọi nhau. Phiếu ghi mã lượt, tài khoản, tầng, mùa và giờ, có hạn bảy ngày. Mỗi lượt chỉ vào sổ một lần, với nguồn `tower/<mã lượt>`.
- **Một lượt thuộc về một tài khoản**, là tài khoản đầu tiên mang phiếu tới. Ai có mã người chơi trên bảng điểm đều xin được phiếu cho bất kỳ tài khoản nào, nên tài khoản thứ hai bị từ chối: không có tro, không có kỷ lục và không lấy được liên kết với người chơi đó.
- **Thử thách ngày không có phiếu và không có tro.** Mọi người chơi cùng một lượt với cùng hạt giống, nên ai có băng ghi của người khác đều nộp được như của mình, hoặc cắt ngắn, sửa đoạn cuối cho ra kết quả khác. Không dấu nào phân biệt được hai việc đó. Bảng điểm không ký cho thử thách ngày, thế giới mở từ chối phiếu như vậy, kể cả phiếu do bản cũ ký. Bảng xếp hạng của ngày và huy hiệu giữ nguyên.
- Mọi lượt khác có hạt giống riêng đi theo vé, và bảng điểm không phát hai vé cùng hạt giống khi vé trước còn hạn. Băng ghi của lượt này nộp với vé khác sẽ ra kết quả khác và bị từ chối.
- Chỉ lượt do bảng điểm kiểm tra mới có phiếu, nên người chơi phải đặt tên trên bảng điểm. Lúc bảng điểm quá đông, lượt vẫn được tính điểm nhưng có thể không có phiếu.

**CSDL lên phiên bản 7** ở lần khởi động đầu tiên có `account` trong `WORLD_FEATURES`, không phải khi phát hành. Trước đó máy chủ không thêm bảng nào. Lúc đầu bước này phải chờ bản sao lưu ngoài máy chủ, ngày 30/12/2026 chủ dự án bỏ điều kiện đó. Đã lên rồi thì các bảng ở lại và vẫn được dọn mỗi phút, dù tắt `account` hay `tower`. Năm bảng mới, không sửa bảng cũ. Hai chỉ mục mới trên `world_receipt` mất khoảng 2 giây với một triệu biên nhận, đo trên máy ngày 29/12/2026.

| Bảng | Giữ gì |
| --- | --- |
| `world_tower` | Mỗi tài khoản một dòng: kỷ lục, sách hồn, dấu quyết đấu, kiếm phái, bản dựng và số phiên bản. `proven` trong `profile` là lượt xa nhất đã có chữ ký. `closing` là lúc xóa, chỉ dùng cho tài khoản chưa có kiếm sĩ. |
| `world_tower_link` | Tài khoản nào đi với người chơi nào trên bảng điểm, một đối một. Chỉ giữ bản băm. |
| `world_tower_run` | Lượt nào thuộc tài khoản nào. Tự xóa sau tám ngày, khi phiếu đã hết hạn. |
| `world_tower_import` | Hồ sơ trước và sau mỗi lần nhập, để hoàn tác trong 30 ngày. Giữ 20 lần gần nhất, quá hạn tự xóa. |
| `world_settings` | Ngôn ngữ, phím và trợ năng, kèm giờ đổi của từng mục. Bản mới nhất thắng. Đồ họa và âm lượng ở lại máy. |

Cả năm đều gắn với `world_account`, nên xóa kiếm sĩ hoặc tài khoản thì mất theo, kể cả khi bản cũ xóa. Bảng điểm có thêm bảng `proofs`, giữ kết quả từng lượt đã chạy lại, trừ thử thách ngày, trong bảy ngày để ký lại khi cần. Bảng này không nằm trong tệp xuất bảng điểm.

Một tài khoản giữ nhiều nhất 48 bộ đã lưu và 12 bộ kiếm phái, mỗi máy 12 và 3. Bộ thứ 49 không vào tài khoản mà ở lại máy đã lưu nó, còn kỷ lục và mọi thứ khác vẫn đồng bộ. Chỉ khi hai tài khoản nhập làm một (dùng mã khôi phục) thì tài khoản mới tạm giữ nhiều hơn, và từ đó chỉ có thể bớt đi.

**Khóa.** Có hai nửa, ở hai Secret khác nhau:

| Secret | Ai đọc | Dùng để |
| --- | --- | --- |
| `soul-stealer-rpg-receipt` | Bảng điểm, biến `RECEIPT_KEY` | Ký phiếu. **Bí mật.** |
| `soul-stealer-rpg-world-receipts` | Thế giới mở, biến `WORLD_RECEIPT_KEYS` | Kiểm tra chữ ký. Không ký được gì. |

```sh
bash scripts/k3s.sh receipts new      # tạo khóa, hoặc đổi khóa theo lịch
bash scripts/k3s.sh receipts leaked   # đổi khóa khi nghi bị lộ
bash scripts/k3s.sh receipts off      # bỏ khóa, không ký và không nhận phiếu nữa
```

- Lệnh tự tạo cặp khóa Ed25519 trên máy này, gửi thẳng vào cụm, xóa tệp tạm và không in khóa ra. Không ai cần giữ bản sao: mất khóa thì tạo khóa mới. Không đưa khóa vào Git, chat hay phiếu công khai.
- Mỗi lệnh khởi động lại cả thế giới mở lẫn trang. Người đang ở thế giới mở bị ngắt trong chốc lát, nên chọn lúc vắng.
- `new` giữ thêm nửa công khai của khóa liền trước, nên phiếu đang trên đường vẫn được nhận. Người chơi không mất gì.
- `GET /api/healthz` ghi tên tám ký tự của khóa đang ký ở trường `receipts`. Nhật ký lúc khởi động của thế giới mở có dòng `World receipts` với tên các khóa được tin. Tên không phải bí mật. Tên phía bảng điểm phải có trong danh sách phía thế giới mở.
- Khóa hỏng không làm máy chủ dừng. Bảng điểm ghi `cannot sign, so there are no receipts`, thế giới mở ghi `World receipts closed`.
- Khi tắt khóa, lượt chơi trong lúc đó không có tro, cũng không nhận bù được sau này.

**Lộ khóa.** Ai có nửa bí mật thì tự viết được phiếu cho tài khoản của mình, nhiều nhất 210 tro mỗi ngày cho một kiếm sĩ và một kỷ lục giả trên hồ sơ của chính họ. Không đụng được tới đồng, đồ, tu vi, bảng điểm hay tài khoản khác.

1. Chạy `receipts leaked` ngay. Mọi phiếu ký bằng khóa cũ bị từ chối. Trang của người chơi thật tự xin phiếu mới, nên họ không mất gì.
2. Đối chiếu hai bên. Lệnh đầu in lượt đã vào sổ, lệnh sau in lượt bảng điểm đã kiểm tra trong bảy ngày qua, cùng dạng `tower/<mã lượt> <tầng>`. Lượt không có ở bảng điểm, hoặc khác số tầng, là phiếu giả.

```sql
SELECT source, split_part(command, ':', 2) FROM world_receipt WHERE source LIKE 'tower/%' AND at > now() - interval '6 days';
```

```sh
kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg -c board -- node -e 'const { DatabaseSync } = require("node:sqlite"); for (const { id, wave } of new DatabaseSync("/data/board.sqlite", { readOnly: true }).prepare("SELECT id, wave FROM proofs").all()) console.log("tower/" + id, wave)'
```

3. Không trừ tro bằng SQL, vì sổ sẽ lệch. Ghi lại rồi để chủ dự án quyết định.

<a id="thap-thu-tu"></a>
**Thứ tự mở.** Đã đi hết, cờ `tower` của trang bật từ 31/12/2026. Giữ lại để làm lại trên một máy chủ khác: làm lần lượt, mỗi bước xong mới sang bước sau. Ngày 30/12/2026 chủ dự án bỏ bước 1 và cho dữ liệu của thế giới mở bắt đầu lại từ đầu. Rủi ro ghi ở bước đó vẫn còn: mất CSDL là mất phần Tháp trên tài khoản.

1. **Sao lưu ra ngoài máy chủ phải chạy trước**, theo lịch, và đã phục hồi thử từ chính bản đó. Từ lúc mở, mất CSDL là mất phần Tháp mà máy của người chơi không còn giữ. Kho mã chưa có lịch này: quy trình chép bảng điểm hằng đêm không gồm CSDL thế giới mở. Sao lưu phải có **trước khi bật `account`**, vì lần khởi động đó nâng CSDL lên phiên bản 7. Phát hành mà `account` còn tắt thì CSDL giữ nguyên.
2. Đăng nhập Google và `account` đang mở và chạy ổn.
3. `bash scripts/k3s.sh receipts new`.
4. Thêm `tower` vào `WORLD_FEATURES` trong `deploy/k3s/app.yaml`, ví dụ `realm,classes,account,tower`, rồi phát hành. Người chơi chưa thấy gì.
5. Tự thử trên trang thật bằng `?try=tower`: chơi một lượt rồi xem tro của kiếm sĩ tăng đúng số, đăng nhập trên máy thứ hai, đổi ngôn ngữ, xóa rồi giữ lại một tài khoản chưa có kiếm sĩ.
6. Đợi một lượt đối soát ngày ghi `World books balanced`.
7. Đổi `tower` thành `true` trong `src/flags.ts` rồi phát hành. Bước này cần màn hình nhập và xử lý trùng của bước 2d. Chưa có màn hình đó thì máy đã chơi Tháp từ trước sẽ đứng riêng, không tự gộp vào tài khoản.

**Quay lại.** Từ nhẹ tới nặng:

1. Đổi cờ `tower` trong `src/flags.ts` về `false` rồi phát hành. Tháp đọc dữ liệu trên máy như trước. Thứ đã về máy thì vẫn ở máy, thứ trên tài khoản nằm yên. Bật lại thì hai bên gộp tiếp.
2. Bỏ `tower` khỏi `WORLD_FEATURES`. Máy chủ ngừng nhận và ngừng trả hồ sơ. Tro đã nhận vẫn đúng trong sổ. Tài khoản đang chờ xóa vẫn bị xóa đúng hạn.
3. `scripts/k3s.sh rollback` về bản trước. **Không hạ phiên bản CSDL và không xóa bảng v7.** `pnpm verify:world:restore` mở CSDL phiên bản 7 bằng bản đang phát hành trong mỗi PR. Bản phiên bản 6 có ba chỗ khác:
   - Nó không biết nguồn `tower/`, nên lượt đối soát ngày đầu tiên báo `ALERT World books differ`, vì mọi lượt Tháp có tro từ lần đối soát trước đều thành biên nhận sai. Tiền, hàng và chợ không bị ảnh hưởng. Chạy câu dưới: `n` phải bằng `wrongReceipts` và `ash` phải bằng `ash.difference` trong dòng báo động. Khớp thì đặt `settled=true` theo [cách xử lý báo động](#bao-dong), lượt sau cân lại. Không khớp thì còn lỗi khác.

```sql
SELECT count(*) AS n, sum(substring(message from '\+([0-9]+) tro')::int) AS ash FROM world_receipt
WHERE source LIKE 'tower/%' AND message ~ '\+[0-9]+ tro' AND at > (SELECT (result->>'until')::timestamptz FROM world_audit WHERE settled ORDER BY id DESC LIMIT 1);
```

   - Nó xóa **ngay** tài khoản chưa có kiếm sĩ khi được yêu cầu, và mất luôn tiến trình Tháp của tài khoản đó. Khi ai đó lấy lại tài khoản cũ bằng mã, nó bỏ phần Tháp của tài khoản trống họ vừa đăng nhập, không gộp vào. Nếu quay lại lâu, tắt `account`.
   - Tài khoản đang chờ xóa thì đứng yên. Lên lại bản mới sau hơn một ngày quá hạn thì được lùi thêm bảy ngày.

**Xóa và phục hồi.** Người chưa có kiếm sĩ xin xóa thì `closing` ghi hạn 30 ngày, và mọi phiên còn sống được gia hạn để giữ lại kịp. Tạo kiếm sĩ cũng là giữ lại. Đăng nhập đang ẩn hoặc máy chủ nghỉ lâu thì lùi hạn như với kiếm sĩ. Phục hồi bản sao lưu cũ thì hồ sơ Tháp lùi về lúc sao lưu. Máy nào còn giữ phần mới sẽ thấy số phiên bản lùi lại và tự gộp phần đó vào, kể cả bản dựng. Tro nhận sau lúc sao lưu thì mất như mọi thứ khác của kiếm sĩ.

<a id="google"></a>
### Mở đăng nhập bằng Google

Bản K3s đã chọn Google (`https://accounts.google.com`). Khi cụm chưa có Secret `soul-stealer-rpg-world-google`, nút đăng nhập ẩn và khách chơi như cũ. Chủ dự án tự làm các bước sau, vì cần tài khoản Google của mình.

1. Mở [Google Auth Platform](https://console.cloud.google.com/auth/overview), tạo một dự án rồi điền tên ứng dụng và email hỗ trợ. Chọn đối tượng **External**. Phạm vi chỉ cần `openid` và `profile`.
2. Ở mục Clients, tạo client loại **Web application**. Thêm địa chỉ trả về `https://soul-stealer.alandev.io.vn/world/identity/return`. Muốn thử trên máy thì tạo một client riêng với `http://localhost:5189/world/identity/return`. Địa chỉ phải trùng từng ký tự. Quên địa chỉ thì thêm sau vẫn được, tệp ở bước 3 vẫn dùng được.
3. Tải tệp JSON của client về máy ngay lúc tạo, vì Google chỉ cho xem mã bí mật một lần. Lỡ mất tệp thì thêm mã bí mật mới trong client đó. Không đưa tệp này vào Git, chat hay ảnh chụp.
4. Lưu client vào cụm. Lệnh kiểm tra tệp, tạo Secret, khởi động lại thế giới rồi báo trang thật đã có nút đăng nhập chưa. Người đang chơi thấy báo nối lại trong lúc đó.

```sh
KUBE_CONTEXT=alandev bash scripts/k3s.sh google <tệp JSON>
```

5. Xóa tệp JSON đã tải. Vào trang thật, tạo kiếm sĩ mới, liên kết, đăng xuất rồi đăng nhập lại. Làm lại trên điện thoại thật.
6. Ở mục Audience, chuyển ứng dụng sang **In production** trước khi mời người chơi.

`google --off` xóa Secret và ẩn nút. Người đã liên kết còn chơi được bằng phiên đang có, nhưng không đăng nhập mới được cho tới khi lưu lại client. Đổi mã bí mật thì chạy lại lệnh với tệp mới. **Không đổi sang client của dự án khác hoặc nhà cung cấp khác** khi đã có người liên kết mà chưa có cách chuyển định danh.

- Google không có cách bắt nhập lại mật khẩu. Game yêu cầu chọn tài khoản mỗi lần đăng nhập. Ai cầm máy đang mở sẵn tài khoản Google vẫn xác nhận được, kể cả khi xóa kiếm sĩ. Vì vậy có 30 ngày để giữ lại.
- Google có thể từ chối đăng nhập trong trình duyệt nhúng của ứng dụng nhắn tin. Người chơi cần mở bằng Safari hoặc Chrome.
- Game chỉ lưu cặp nhà cung cấp và mã người dùng. Không lưu email, tên thật, ảnh hay token.
- Mất tài khoản Google thì làm theo [các bước dưới](#mat-tai-khoan). Không trao kiếm sĩ dựa vào tên, ảnh chụp hay email.
- Địa chỉ trả về mang mã dùng một lần. Ingress `soul-stealer-rpg-return` tắt nhật ký truy cập cho riêng địa chỉ này. Lớp ngoài cùng (Cloudflare) có nhật ký riêng, cần tự kiểm tra nếu bật Logpush.

<a id="ma-khoi-phuc"></a>
**Mã khôi phục tài khoản**, khi `account` đang bật. Mỗi bộ có 8 mã, dạng `XXXX-XXXX-XXXX-XXXX-XXXX`, không có I, L, O, U. Người chơi thấy bộ mã một lần lúc liên kết hoặc đăng nhập lần đầu, và tự tạo bộ mới trong Nhân vật → Khôi phục.

- Muốn xem mã phải vừa đăng nhập trong 10 phút, nếu không thì đăng nhập Google lại. Chỉ cầm máy đang mở game thì không lấy được mã.
- Mỗi mã dùng một lần và không tự hết hạn. Bộ mới chỉ được tính khi người chơi bấm **Đã lưu**, và lúc đó bộ cũ mới mất hiệu lực. Trước đó cả hai bộ đều dùng được, nhưng bộ mới chỉ trong **một giờ** theo đồng hồ CSDL, rồi tự xóa. Trong giờ đó trang tài khoản ghi có bộ đang chờ, tạo lúc nào, và có nút **Hủy bộ mã đang chờ**. Máy chủ chỉ giữ bản băm, nên **không ai đọc lại mã cho người chơi được**.
- Dùng mã: màn hình vào thế giới → **Dùng mã khôi phục** → **Mất tài khoản Google** → đăng nhập bằng một tài khoản Google khác chưa có kiếm sĩ → nhập mã trong 10 phút. Tài khoản mới thay tài khoản cũ, mọi phiên khác kết thúc ngay. Ai lỡ đăng nhập bằng tài khoản Google mới trước thì chọn **Lấy lại tài khoản cũ** ở màn hình vào thế giới, miễn là chưa tạo kiếm sĩ trên tài khoản đó.
- **Ba ngày chờ.** Máy chủ không biết người nhập mã là chủ hay kẻ lấy cắp, nên trong 72 giờ, tính theo đồng hồ CSDL, tài khoản đó không giao dịch, không có quyền hỗ trợ, không xóa kiếm sĩ hoặc tài khoản, và không tạo bộ mã mới. Đăng nhập lại cũng không mở sớm được. Các mã còn lại trong bộ vẫn dùng được cho tới khi chủ cũ lấy lại.
- **Trong bang**, ba ngày đó chỉ còn nhận và trả việc trên bảng tin, ghi giờ của mình, đặt và cất bản trưng bày, hủy giải tán và rút đề cử. Mọi việc khác khóa, từ góp công, treo đèn tới đổi chức, loại người, giải tán và hẹn trận giữ đèn. Bang đến hạn giải tán khi tài khoản bang chủ còn trong ba ngày này thì đợi hết hạn. Chơi, rèn, phân rã, truyền bài, chặn và báo cáo vẫn mở, vì chỉ đụng tới đồ của chính kiếm sĩ. Danh sách mở nằm ở `staysOpen` trong `server/world/hall.ts`. Lệnh mới mặc định khóa, và `tests/world/commands.test.ts` báo lỗi cho tới khi lệnh đó được xếp loại.
- **Bị người khác lấy mất** thì trong ba ngày đó chủ cũ chỉ cần **Đăng nhập** bằng đúng tài khoản Google cũ rồi chọn **Lấy lại tài khoản**, không cần mã. Mất cả Google cũ thì nhập một mã khác trong bộ. Máy cũ của chủ và màn hình của người đang giữ đều ghi chuyện gì đã xảy ra và hạn chót. Quá ba ngày thì tài khoản Google cũ không lấy lại được nữa. Khi đó chỉ còn cách nhập một mã khác, nếu người kia chưa tạo bộ mới.
- **Lấy lại một lần là xong.** Đăng nhập đúng tài khoản Google được coi là bằng chứng mạnh hơn mã, vì ai giữ tài khoản đó lúc nào cũng tạo được bộ mới, còn mã thường bị lấy cắp cả bộ. Trong cùng một giao dịch CSDL, mọi phiên của người kia kết thúc, **mọi mã của tài khoản bị hủy**, yêu cầu giải tán bang và lời đề cử bang chủ gửi trong lúc đó được rút, và ba ngày chờ tính lại từ đầu. Người kia không tự lấy lần nữa được. Màn hình của họ ghi giờ, hạn chót và số đối soát tám ký tự để báo người vận hành.
- Chủ chưa có mã nào trong ba ngày đó. Trang nhắc tạo bộ mới ngay lúc lấy lại và nhắc lần nữa khi hết hạn.
- **Google cũ bị chiếm** thì kẻ chiếm cũng lấy lại được theo cách trên, và khi đó mã không giúp được nữa. Xem [cách phân xử](#tranh-chap).
- **Lệnh đang chờ của người vừa mất tài khoản** cũng mất theo mỗi lần đổi chủ, kể cả khi nhập mã sau ba ngày chờ: giải tán bang và đề cử bang chủ được rút nếu bắt đầu sau lần đổi chủ trước. Lệnh có từ trước đó vẫn giữ. Tài khoản chưa từng đổi chủ thì không rút gì.
- Mã sai, mã đã dùng và mã đã thay đều nhận cùng một câu trả lời. Các lần sai tính chung vào mức 100 lần mỗi phút.
- `world_access` ghi `codes` khi hiện bộ mã, `renew` khi bộ mới thay bộ cũ, `void` khi hủy bộ đang chờ, `recover` khi dùng mã, `undo` khi chủ cũ lấy lại và `handover` khi người vận hành trao lại, kèm thiết bị và giờ.
- **Phục hồi bản sao lưu cũ** đưa liên kết và mã về lúc sao lưu: mã đã dùng hoặc đã hủy sau đó lại dùng được, tài khoản Google đã mất lại mở được kiếm sĩ. Báo người đã dùng mã sau lúc sao lưu để họ làm lại và tạo bộ mã mới.

<a id="tranh-chap"></a>
**Hai người cùng nhận một tài khoản.** Người vừa bị lấy lại tài khoản báo số đối soát trên màn hình của họ. Số này hiện ở màn hình vào thế giới trong **30 ngày**, trên máy đã bị ngắt và cả khi họ đăng nhập lại bằng tài khoản Google đã mất quyền. Chỉ người mà lệnh dưới đây trao lại được mới thấy số. Máy khác của người đang giữ tài khoản chỉ được nhắc đăng nhập lại. Hoặc họ đã dùng mã lấy cắp và chủ thật vừa lấy lại, hoặc họ là chủ thật và kẻ chiếm tài khoản Google vừa lấy lại. Phân xử trong ba ngày chờ, vì lúc đó chưa ai bán, góp hay xóa được gì. Dặn người báo **chưa tạo kiếm sĩ** trên tài khoản Google đó, vì có kiếm sĩ khác thì không trao được nữa.

1. Bảo họ thử lấy lại tài khoản Google cũ ở trang khôi phục của Google trước. Được thì họ đăng nhập như thường, không cần làm gì thêm.
2. Đọc nhật ký bằng số đối soát. Lệnh này chỉ đọc. Mỗi dòng có giờ UTC, tám ký tự đầu của mã thiết bị và việc đã làm. Sau đó là tình trạng hiện tại. Dòng `somebody can still take it back by signing in, until …` nghĩa là còn một người tự lấy lại được tới giờ đó, chỉ cần đăng nhập Google như trước. Cuối cùng, mỗi người có thể được trao lại có một dòng, gồm tám ký tự của người đó và lúc họ mất tài khoản.

```sh
kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg-world -c world -- node world.mjs --account 3f2a9c1b
```

3. Tìm dòng `recover` cuối cùng và xem những gì đứng trước nó.

| Nhật ký trước `recover` | Có khả năng là |
| --- | --- |
| Chỉ có các thiết bị quen. Bộ mã do một trong số đó tạo. | Mã bị lấy cắp. Người vừa lấy lại là chủ. **Không làm gì.** |
| Có `login` từ một thiết bị chưa từng thấy, thường kèm `revoke` các thiết bị quen hoặc `codes` từ thiết bị lạ đó. Bộ mã đã dùng do một thiết bị quen tạo trước lúc ấy. | Tài khoản Google bị chiếm. Người báo có thể là chủ. |

4. Hỏi người báo những điều mà nhật ký trả lời được: tháng liên kết, lần cuối tạo bộ mã, lần cuối đăng nhập trên máy mới, thiết bị nào họ tự đăng xuất. Để họ kể trước, không đọc nhật ký cho họ. Không nhận tên, email hay ảnh chụp làm bằng chứng, không xin mã.
5. Hai người cùng xem và cùng đồng ý mới trao. Chưa chắc thì **giữ nguyên**, tài khoản ở lại với người đăng nhập được Google. Ghi ngày, số đối soát và lý do, không ghi email hay giấy tờ.
6. Trao lại. Số thứ nhất là số đối soát, số thứ hai là **người nhận**, đúng tám ký tự mà `--account` ghi ở dòng `can be handed over to`. Có nhiều dòng thì so giờ ghi ở đó, theo UTC, với giờ trên màn hình của người báo. **Không cần khởi động lại.** Người kia đang chơi thì bị ngắt trong vòng 10 giây, và từ lúc lệnh chạy xong, việc họ vừa ra lệnh không còn được ghi. Người khác đang chơi không thấy gì.

```sh
kubectl -n indie-game-libraries exec deploy/soul-stealer-rpg-world -c world -- node world.mjs --hand-over 3f2a9c1b 7d21e0aa
```

7. Dặn người nhận đăng nhập bằng đúng tài khoản Google đã chọn khi nhập mã, và tạo bộ mã mới khi hết ba ngày.

Lệnh trả lời ai vừa nhận và ai vừa mất, mỗi người bằng tám ký tự của họ. **Mất kết nối giữa chừng** thì chạy lại đúng lệnh đó: đã trao rồi thì nó báo `nobody with this number had to give it back` và không đổi gì.

Lệnh chỉ trao cho người đã mất tài khoản này trong 30 ngày qua, không chọn được ai khác. Người đó đã có lúc đăng nhập đúng hoặc đưa ra một mã đúng. Kẻ chiếm tài khoản tạo mã mới hay chuyển sang danh tính khác cũng không làm mất dấu họ. Lệnh từ chối khi người đó đã có kiếm sĩ khác. Khi trao, mọi phiên kết thúc, mọi mã bị hủy, yêu cầu xóa kiếm sĩ đang chờ được rút và ba ngày chờ tính lại từ đầu. Yêu cầu giải tán bang và lời đề cử bang chủ gửi từ lúc người nhận mất tài khoản cũng được rút, dù tài khoản đã đổi chủ thêm mấy lần. Việc đã xong thì lệnh không lấy lại: hàng đã bán, bang đã trao tay.

**Trao nhầm thì sửa được.** Người vừa mất tài khoản có thêm một dòng trong `--account`. Người đang còn quyền đăng nhập để lấy lại thì mất quyền đó lúc trao, nên cũng có một dòng. Màn hình của họ ghi giờ, hạn chót và số đối soát. Nếu một trong số họ cho thấy mình mới là chủ thì chạy lại lệnh với tám ký tự của người đó.

Trên máy phát triển, đặt `WORLD_DB` rồi thay `node world.mjs` bằng `node artifacts/world/main.mjs`.

<a id="mat-tai-khoan"></a>
**Người chơi mất tài khoản Google.** Khi `account` đang bật và người chơi còn một mã khôi phục, chỉ họ [cách dùng mã](#ma-khoi-phuc). Không xin mã của họ, không nhập hộ. Các bước sau dành cho người không có mã, hoặc khi `account` đang tắt. Theo [phạm vi E09](gameplay-mac.md), thử nội bộ giữ nguyên đăng nhập và dữ liệu, không chuyển nhân vật sang tài khoản khác. Người vận hành chỉ thực hiện các bước sau.

1. Hướng dẫn người chơi lấy lại tài khoản qua trang khôi phục của Google. Game nhận ra người chơi bằng mã người dùng của Google, không bằng email, nên lấy lại được thì mọi thứ còn nguyên.
2. Hỏi còn thiết bị nào vẫn vào được nhân vật không. Nếu còn, dặn đừng đăng xuất và chọn **Tiếp tục** ít nhất một lần trong 30 ngày. Mỗi lần như vậy phiên được gia hạn 30 ngày. Thiết bị này không tạo được mã khôi phục và không liên kết được tài khoản thứ hai, kể cả khi `account` đang bật, vì tạo mã cần đăng nhập Google lại.
3. Nghi có người khác dùng tài khoản thì mở Nhân vật → Khôi phục trên thiết bị đó và đăng xuất các thiết bị lạ. Ai đang giữ tài khoản Google vẫn đăng nhập lại được, nên vẫn phải lấy lại tài khoản ở Google.
4. Không còn thiết bị nào và Google không trả lại tài khoản thì trả lời rằng chưa khôi phục được. Giữ nguyên dữ liệu. Ghi ngày yêu cầu và UUID nếu người chơi biết, không ghi email hoặc giấy tờ.

Không sửa `world_identity`, `world_device`, `session_key` hoặc các bảng `world_account*` bằng SQL. `WORLD_SUPPORT_IDS` không cho quyền đổi liên kết tài khoản. Cách duy nhất để trao lại là [lệnh ở trên](#tranh-chap), và chỉ dùng được sau một lần lấy lại. Muốn trao nhân vật cho người chưa từng đưa ra mã đúng thì chủ dự án phải chốt trước cách chứng minh chủ sở hữu.

<a id="erase"></a>
### Người chơi xóa kiếm sĩ

Mục **Xóa kiếm sĩ** nằm trong Nhân vật → Khôi phục. Người đã liên kết phải đăng nhập lại đúng tài khoản, khách xác nhận bằng phiên đang có. Phải rời bang, khép lượt trao đổi và chờ lô chợ đóng trước. Khi tính năng bang đang tắt thì không cần rời bang, máy chủ tự đưa ra khỏi bang lúc xóa và giao chức bang chủ cho người kế tiếp. Kiếm sĩ rời bến ngay và chờ **30 ngày** (`eraseDays` trong `src/world/rules.ts`). Trong thời gian đó, vào lại là giữ được.

Hết hạn, máy chủ tự xóa mỗi phút tối đa một kiếm sĩ. Nhật ký riêng của người chơi lâu năm được dọn dần trong vài phút sau đó. Đo trên máy với 950.000 biên nhận, bước lâu nhất mất 0,2 giây.

**Không ai bị xóa khi không có đường quay lại.** Đăng nhập đang ẩn thì người đã liên kết được lùi hạn, luôn còn ít nhất sáu ngày sau khi mở lại. Máy chủ nghỉ hoặc chạy bản cũ quá một ngày sau hạn thì cũng lùi bảy ngày.

| Xóa hẳn | Còn lại |
| --- | --- |
| Liên kết Google, tài khoản, danh tính trước khi đổi chủ, phiên, thiết bị, mã khôi phục, nhật ký truy cập | UUID và ngày xóa |
| Dòng trên các bảng hạng, các trận đấu hạng của người đó | Điểm và trận đấu hạng của đối thủ |
| Hồ sơ Tháp trên tài khoản, ảnh chụp các lần nhập, liên kết với bảng điểm, cài đặt theo tài khoản | Điểm trên bảng điểm và dữ liệu Tháp trên máy của người chơi |
| Tu vi, kho, trang bị, truyện, thú, biên nhận riêng | Sổ chợ, sổ bang và kết quả trận, với tên thay bằng *Nhân vật đã rời* |
| Phiếu báo cáo nhắm vào người đó | Đồng còn trong ví ghi vào sổ như phí, để tổng ví vẫn khớp |

- Nhật ký máy chủ ghi `World erasure` khi xóa xong hoặc lỗi. Lỗi ở một người không chặn người khác và được thử lại sau một ngày.
- `kind = 'switch'` trong `world_access` ghi lại một trình duyệt khách đăng nhập sang kiếm sĩ khác. Dòng này chỉ dùng để không tính công dẫn đường giữa hai kiếm sĩ của cùng một người, và bị xóa cùng kiếm sĩ.
- `kind = 'forgotten'` cạnh `erased` nghĩa là tên đã được gỡ khỏi cả câu chữ lẫn dữ liệu đi kèm. Các bản đến hết `a929b27` chỉ gỡ được trong câu chữ. Vì vậy sau khi quay lại một bản như thế rồi lên lại, máy chủ mỗi phút dọn nốt một người chưa có dòng này.
- **Bản sao lưu vẫn còn dữ liệu của người đã xóa.** Giới hạn tuổi bản sao, đề nghị không quá 30 ngày. Phục hồi bản sao cũ thì ai đã xin xóa trước lúc sao lưu sẽ tự bị xóa lại khi hết hạn. Người xin xóa sau lúc sao lưu cần được đánh dấu lại bằng tay, nên giữ riêng danh sách UUID có `kind` là `erase` hoặc `erased` trong `world_access`.
- Bản `aad19ba` chưa biết việc này. Quay lại bản đó thì kiếm sĩ đang chờ vẫn chơi được. Lên lại bản mới, ai đã chơi trong lúc ấy được giữ, người khác tiếp tục chờ.

### Chợ và Nhà đèn trong nhánh thử

- Cờ `realm,gear,jobs,market` mở Chợ bến. Cần liên kết đã đủ 72 giờ và qua hồ. `guild` mở bang, `runs` mở phụ bản. Mặc định không mở trên máy chủ có `WORLD_DB`. Không cấp đồng bằng tay khi khai trương. Chỉ giao đơn mới sinh đồng. Máy chủ ghi các lần giữ, thay đề nghị, chấp thuận và nhận vào `world_hall_log`, ví và `world_receipt` trong cùng giao dịch.
- Đặt `WORLD_MARKET_PAUSE=sell,bid,buy,orders,trade` hoặc một phần danh sách rồi khởi động lại có kiểm soát để dừng thao tác mới. Hệ thống tiếp tục hoàn tài sản trao tay và chốt các tin có giá hợp lệ theo giờ PostgreSQL. Giữ bản phần mềm có xử lý phần giữ cho tới khi không còn lô treo. Không quay về phiên bản cũ hơn khi còn tiền hoặc hàng bị giữ.
- Cấp DSN chỉ đọc bằng biến môi trường `WORLD_DB` rồi chạy `node scripts/verify/world-audit.mjs` với Node 24. Báo cáo lấy cùng một ảnh dữ liệu, không in DSN hoặc danh tính. Tổng khả dụng + giữ + phí phải bằng tổng phát từ đơn + khoản hoàn đã duyệt. Nếu thiếu biên nhận, ví âm, trùng ID món của cùng chủ, âm vật liệu, hoàn không khớp hoặc chênh lệch, lệnh trả mã 1. Khóa thao tác liên quan, giữ chứng từ và bản sao, đối chiếu mã lệnh cùng phiên bản từng bên.
- Báo cáo cũng so kho hiện tại của từng kiếm sĩ với biên nhận đầy đủ gần nhất (`unexplainedStock`). Khác 0 thì lệnh trả mã 1. Mỗi biên nhận còn được so với công thức và bảng giá riêng của sổ (`server/world/goods.ts`), nên một lệnh rèn tự ghi sai số vào biên nhận của mình cũng bị tìm ra. Báo cáo ghi từng loại hàng và tro: tồn đầu, vào, ra, đang giữ ở chợ, tồn cuối, lệch. Tồn đầu là lần đối soát khớp gần nhất. Ai đổi giá hoặc thêm một cách dùng hàng hay tro thì ghi thêm vào tệp đó.
- **Dữ liệu đi kèm biên nhận.** Từ phiên bản bảng 8, `world_receipt.detail` giữ mã câu và tham số (`said`), thứ nhận được (`came`), thứ mất đi (`went`) và người được nhắc tới (`whom`), đặt cạnh câu tiếng Việt như trước. Cột này được thêm trống, máy chủ không ghi lại dòng nào khi khởi động, dòng cũ giữ nguyên mãi. Sổ đối soát, giới hạn tro trong ngày, việc xóa tên và sổ bang đọc dữ liệu, chỉ đọc câu ở dòng chưa có dữ liệu. Bản trước vẫn chạy trên bảng mới vì câu còn đủ. Nếu bản trước xóa kiếm sĩ trong lúc quay lại, bản mới tự bỏ tên còn trong dữ liệu, mỗi phút một người. `node scripts/verify/world-ledger.mjs <commit>` ghi lại sổ do một bản cũ viết để `tests/world/ledger.test.ts` đọc tiếp.
- Báo cáo đếm kiếm sĩ có áo, ngọc hoặc hồn thủ lĩnh không hợp luật (`wrongRelics`) và người có những thứ ấy khác với biên nhận gần nhất (`unexplainedRelics`). Khác 0 ở mục nào thì lệnh cũng trả mã 1. Sửa tay các thứ này trong CSDL sẽ làm báo động kêu.
- **Đối soát hằng ngày.** Máy chủ thế giới tự đối soát mỗi ngày một lần, và một phút sau khi khởi động nếu lần trước đã quá một ngày hoặc còn lệch. Kết quả nằm trong bảng `world_audit` và một dòng nhật ký: `World books balanced` khi khớp, `ALERT World books differ` khi lệch, `World books not checked` khi không đọc được, lúc đó thử lại sau một giờ. Lần đầu tiên chỉ ghi tồn đầu kỳ. `/healthz` và `/metrics` có thêm trường `books` gồm `ok`, `at` và `late`, `late` là true khi quá hai ngày chưa có kết quả. Trường này không làm máy chủ bị coi là hỏng, vì khởi động lại không sửa được sổ. Hãy đặt báo động theo dòng `ALERT` hoặc `books.ok` là false. Người hỗ trợ thấy cùng kết quả ở Nhà đèn → Hỗ trợ. Tài khoản chỉ đọc cần thêm quyền `SELECT` trên bảng `world_audit`.
- <a id="bao-dong"></a>**Khi có báo động.** (1) Đặt `WORLD_MARKET_PAUSE` cho phần liên quan và giữ một bản sao lưu. (2) Xem biên nhận sai bằng `SELECT result->'refs' FROM world_audit ORDER BY id DESC LIMIT 1`, hoặc chạy `node scripts/verify/world-audit.mjs --refs`. Danh sách này chứa mã người chơi, không dán vào chat hay phiếu công khai. (3) So biên nhận với lệnh và công thức, sửa lỗi trong mã trước. (4) Khi đã rõ nguyên nhân và chấp nhận phần lệch, chạy `UPDATE world_audit SET settled=true WHERE id=<số đối soát>`. Lần đối soát sau lấy tồn cuối của dòng đó làm tồn đầu. Không sửa số dư bằng SQL. Lệch về đồng, ví âm hoặc thiếu biên nhận không bỏ qua được bằng cách này, vì luôn tính lại từ đầu.
- Chạy `node scripts/verify/world-matches.mjs` với cùng DSN chỉ đọc để xem số trận, thời lượng trung vị, tỷ lệ thắng theo họ kiếm, cảm ứng so với máy tính và những cặp gặp nhau quá thường. Dưới 30 trận tính được, lệnh báo *chưa đủ số liệu*. Mục `arena` ghi còn thiếu bao nhiêu trận thì mùa 1 được bắt đầu. Mục `ladders` đếm riêng trận bằng sức của mình và trận cân bằng, có và không tính hạng, kèm tỷ lệ thắng của từng lớp.
- Phiếu báo cáo đã đóng nằm trong `world_hall_log`, trường `changes.closed`, gồm người báo, người bị báo, lý do và mã trận.
- Đổi bất kỳ giá nào ở lò thì tăng `tariff` trong `src/world/workshop.ts` cùng lúc. Trang còn mở với bảng giá cũ sẽ báo *Giá vừa đổi, hãy xem lại*. Trang không gửi số được tính là bảng 1.

**Hoàn phí có kiểm soát.** Trong Sổ ví chọn Kiểm tra phí trên biên nhận chứa khoản phí và chọn lý do. Các khoản cũ chưa có chứng từ phí không đủ điều kiện. Hai người có mặt trong `WORLD_SUPPORT_IDS` đăng nhập mới, mở Nhà đèn → Hỗ trợ. Người thứ nhất đối chiếu giao dịch và đề nghị hoàn, người thứ hai đối chiếu độc lập rồi xác nhận trong 24 giờ. Không cho chủ ví tham gia xử lý phiếu của mình. Chỉ hoàn đúng số phí đã ghi trong `world_hall_log` có biên nhận gốc. Người chơi không chọn số tiền, không thay đổi lịch sử. Một mã phí có tối đa một bút toán bù, kết quả vào Sổ ví. Đặt `refund` trong `WORLD_MARKET_PAUSE` để dừng duyệt hoàn. Không dùng lệnh SQL thay đổi số dư.

**Bù hàng giao sai.** Trong Sổ ví, người nhận chọn Kiểm tra hàng dưới biên nhận có hàng và chọn điều chưa đúng. Người hỗ trợ thứ nhất so phiếu với `changes.moved` trong `world_hall_log`, chọn loại, số lượng, lý do rồi đề nghị. Người thứ hai duyệt trong 24 giờ. Số bù không vượt số mà sổ ghi đã giao cho đúng người, đúng lần, đúng loại, mỗi loại hàng trong một lần giao bù tối đa một lần, và mỗi loại cần một đề nghị cùng một người duyệt riêng. Trước khi quay lại một bản cũ mà chợ còn mở, xử lý xong mọi phiếu hàng: các bản tới `f5483cd` coi chúng là báo cáo thường, một người hỗ trợ có thể đóng phiếu hoặc hạn chế người gửi 24 giờ. Hàng bù là hàng không khóa, ghi vào sổ, vào Sổ ví, và được tính là nguồn khi đối soát. Chỉ các lần giao từ bản có phần này trở đi mới có nút. `refund` trong `WORLD_MARKET_PAUSE` dừng cả hoàn phí lẫn bù hàng.

**Đọc cảnh báo.** `index.history` trong báo cáo lấy ba tuần trọn vẹn gần nhất tính từ thứ hai theo UTC. Báo cáo tính cung ròng trên số người có lệnh chợ, số tin, tỷ lệ bán trong các lô đã đóng và giá giỏ bằng tổng trung vị giá đơn vị từng loại. Mỗi bên chỉ được góp vào trung vị một lần mỗi loại mỗi tuần. `warning: null` khi có loại chưa đủ 30 giao dịch độc lập mỗi tuần. `true` khi đủ mẫu và giá giỏ tăng trên 15% hai tuần liên tiếp. Xem kỹ nguồn phát, tỷ lệ bán và giỏ theo loại trước khi thử điều chỉnh. Không tự sửa giá.
- `WORLD_SUPPORT_IDS` là danh sách UUID phân tách bằng dấu phẩy. Mặc định không cấp quyền. Để xử lý báo cáo, cần đăng nhập mới trong 10 phút. Sau khi thay danh sách, khởi động lại có kiểm soát. Bảng tin chỉ dùng câu soạn sẵn. Kênh chữ tự do chưa mở.
