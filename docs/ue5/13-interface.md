# U06 · Giữ giao diện của bản gốc

Mốc đối chiếu là [09d97f4](https://github.com/nguyenbinhanltv/soul-stealer-rpg/tree/09d97f40b903b91ea73883817802f3e9f656b5d9). Không dịch lại các nút hoặc đổi phím dựa theo ngôn ngữ của tài liệu. Giữ tên tiếng Việt, mô tả và nhãn tiếng Anh theo giao diện gốc.

## Lấy ảnh và vị trí từ web

Chạy ở thư mục gốc với Node 24 và pnpm 9.15.9. Cần Chromium của Playwright hoặc đường dẫn trình duyệt trong biến CHROMIUM. Dùng thư mục build riêng nếu cần giữ dist cũ.

```sh
pnpm install --frozen-lockfile
pnpm build
node scripts/ue5/interface-web.mjs
```

Công cụ so cây mã web với mốc gốc, kiểm tra SHA-256 bộ luật và mở bản build ở loopback trong hồ sơ trình duyệt tạm. Yêu cầu bảng điểm nhận phản hồi ngoại tuyến. Không ghi vào dịch vụ xếp hạng. Mỗi lần chạy tạo một thư mục `artifacts/ue5/u06/ui-web-*` chứa PNG và `layout.json`. Đọ vị trí bằng pixel CSS ở tỉ lệ 1. So khung cảnh động riêng với lớp giao diện, vì camera và cánh hoa thay đổi theo thời gian.

Đã chạy trên Mac M4 với Chromium. Màn hình đầu ở 960 × 720, 1280 × 720, 1680 × 720 và 1920 × 1080 có cùng thứ tự 11 nút. Ở 1280 × 720 đã chụp thêm Settings, Sandbox, lúc vào trận và khi tạm dừng.

- Bấm M hai lần phải đảo rồi trả lại trạng thái Sound. Enter tại Infinite Tower vào lượt thường. Sân tập đi qua Sandbox.
- Giữ tựa hai dòng, phụ đề, hàng Infinite Tower, Leaderboard, Book of souls và Trial of the day. Bốn mùa ở dưới, bộ phím bên phải, ba công cụ trên phải. Không thay các nút bằng bảng hướng dẫn riêng.
- Esc mở Paused. Resume, Restart, Paint this moment, Settings, Back to title là các thao tác của lượt thường. Giữ chức năng quay lại và hành vi focus.
- Mẫu trên chỉ kiểm tra bản web. Để xác nhận trên UE cần chụp và điều khiển bản đã đóng gói với đúng độ phân giải.

## Đóng gói lớp hiển thị

Dùng đúng thành phần React, CSS, biểu tượng và phông chữ trong `src`. Lệnh sau chỉ tạo lớp giao diện. HTML tự chứa cả thông báo giấy phép thư viện và phông chữ. Không nạp máy chủ web, Three.js, GameApp hoặc mô phỏng JavaScript vào game.

```sh
pnpm exec tsc -p scripts/ue5/interface/tsconfig.json
node scripts/ue5/interface-test.mjs artifacts/ue5/u06/ui-web-XXXXX/layout.json
node scripts/ue5/interface.mjs --install
```

Thay `ui-web-XXXXX` bằng thư mục thực tế của lần chạy đầu. Có thể bỏ tham số để chỉ kiểm tra luồng nút và phím. Cờ `--install` đặt kết quả vào `unreal/HonKiem/Content/PondUI` cho bước đóng gói UFS. Không commit HTML và thư mục kết quả.

Trên Chromium của Mac M4, mẫu ngoại tuyến khớp 315 phần tử qua 8 ảnh, độ lệch lớn nhất 0 pixel CSS. Kiểm tra tên, lớp, phông, cỡ chữ, màu và vị trí. Lệnh gửi tới game được thu ở cầu nối giả trong thử nghiệm này. Điểm số không được gửi và các màn chưa có xử lý phía UE báo giới hạn của bản Development. Phép đo này chưa đánh giá đường đi của phím hoặc chạm trong cửa sổ UE, nội dung động của HUD, khung cảnh và tốc độ.

## Cửa sổ macOS Development

`python3 scripts/ue5/package.py Mac --package --jobs 2` tạo lại lớp hiển thị sau khi xác nhận SDK, trước khi cook. Cần Node 24 cùng các gói đã khóa bằng pnpm. Bước xác nhận SDK đơn lẻ, build Editor và các hệ khác không yêu cầu WebKit.

Bộ hiển thị dùng WKWebView có sẵn trên macOS. Chỉ nạp HTML từ gói cục bộ. Địa chỉ `https://hon-kiem.invalid/` là gốc giả để phân tách lưu trữ. Trình điều hướng chặn mọi lượt mở trang tiếp theo. CSP chặn kết nối và giới hạn mã chạy trong tài liệu. Chỉ nhận thông điệp có kích thước giới hạn từ khung chính. Thử nghiệm dùng vùng dữ liệu tạm, tách khỏi thiết lập của người chơi.

Trên macOS 15.1, đặt màu nền trong suốt vẫn để lại nền đặc của WebKit. Bộ hiển thị Development cần thuộc tính không công khai `drawsBackground` trên Mac. Nếu thiếu, giao diện này không khởi tạo. Chưa dùng đường này cho Shipping hoặc App Store. Không đổi sandbox hay quyền ký. Kiểm tra trong cửa sổ game đang hiển thị vì khi chạy nền WebKit có thể tạm dừng khung hình đầu. Ảnh chụp bên trong Unreal chỉ chứa lớp Metal.

## Chơi và kiểm tra trên Mac

Trong bản Development 5.6.1 đóng gói, Enter trên Infinite Tower vào lượt thường. Nút hình lông vũ mở Sandbox. Dùng thiết lập mặc định ở sân tập để gặp hai Husk. M đổi Sound. Nhấn F để bật hoặc tắt Auto-slash. Pause, Resume, Restart và Back to title đi qua các nút của bản gốc. Khi chuyển cửa sổ, game xóa trạng thái phím đang giữ và tạm dừng trận đấu.

UE quản lý vị trí, thao tác chiến đấu, trạng thái tạm dừng và tick. Cửa sổ hiển thị các số liệu do UE gửi, truyền lại lựa chọn và vị trí nhấn. Điều khiển chém và phóng kiếm bằng chuột tách khỏi các nút. Không ghi bảng xếp hạng. Kiếm Đường luôn không xếp hạng.

Để thử tự động, khởi chạy gói Development với `-windowed -ResX=1280 -ResY=720 -NoSplash -NoSound -HonKiemInterfaceCapture`. Giữ cửa sổ game phía trước đến khi ứng dụng tự thoát. Trình thử gửi sự kiện AppKit đến cửa sổ đó khi nó đang nhận phím. Dùng thêm `-HonKiemDirectInput` để đưa sự kiện vào controller và DOM. Kiểm tra log mỗi lượt bằng `python3 scripts/ue5/check_interface.py <đường-dẫn-log>`. Tệp ảnh WKWebView ghi vào thư mục Saved của game chỉ chứa giao diện.

Đã chạy cả hai đường trên Mac M4, UE 5.6.1, Metal, 1280 × 720. Mỗi lượt qua 28 bước và chụp năm màn hình. Tick khi tạm dừng giữ ở 269 với AppKit và 268 với controller cùng DOM. Kiểm tra lệnh nhấn và nhả trong sân tập. Đây là sự kiện mô phỏng. Chưa thử tay cầm thật, chưa xác nhận chất lượng âm thanh bằng phép thử này. Chạy nền có thể không nhận được sự kiện sẵn sàng của WebKit.

Trong gói Mac 5.9.0, Infinite Tower và Restart cho chơi hai đợt Xuân. Sau đợt đầu, chọn một trong ba hoa sen hoặc chờ đếm ngược. Đợt hai có Wisp và phản đạn. Sau đợt hai, người chơi trải qua Độ Kiếp nếu đã đạt mốc thăng bậc. Bản thử dừng khi mây tan hoặc khi nhân vật tử trận. Có thể chơi lại hoặc về tiêu đề. Sandbox mặc định vào ngay đợt Xuân đầu tiên với seed 321 như `rehearse()` của web. Bản thử cho chọn seed từ 1 đến 65535, kiếm tiêu chuẩn, ba thế kiếm, giữ hướng lướt và miễn sát thương. Chơi lại giữ nguyên thiết lập. Sân tập luôn không xếp hạng. Các mùa khác, cấu hình tập nâng cao, bảng xếp hạng trực tuyến và tính năng chưa hỗ trợ vẫn cần đối chiếu. Ảnh chụp cửa sổ còn khác cảnh web ở bầu trời, cây và phản chiếu.

### Đối chiếu ngay trong cửa sổ game trên Mac

Dùng cùng máy, hệ điều hành và tỉ lệ 1280 × 720 cho cả hai lần chạy. Tạo lại `dist` từ bản web nguyên gốc như trên. Trình đo dùng Swift của Xcode và kho dữ liệu WebKit tạm, chặn API bảng điểm trong preview. Lần chạy này chỉ lấy số đo, không yêu cầu cài trình duyệt riêng.

```sh
pnpm build
node scripts/ue5/interface-web.mjs --webkit
```

Chạy lại gói đã biên dịch với `-HonKiemInterfaceCapture` như trên. Mỗi lượt có một mã riêng trên dòng `Pond UI batch`. Đặt `REF` là thư mục đầu ra của lần chạy web và `SHOT` là thư mục `Saved/Diagnostics/UI/<mã>` của ứng dụng, có năm cặp PNG và JSON.

```sh
python3 scripts/ue5/check_layout.py "$REF/layout.json" "$SHOT"
```

Trình đo so tên, thẻ, lớp CSS, phông, cỡ chữ, màu và tọa độ cùng kích thước hộp bao theo thứ tự DOM. Báo lỗi khi thiếu hoặc thừa phần tử, sai kiểu chữ hoặc vị trí, kích thước lệch quá 1 pixel CSS. Dùng ảnh thực tế để kiểm tra cảnh 3D và độ tương phản. Phép đo không xác nhận tất cả chức năng, chuyển động hoặc độ trễ phần cứng.

Ở bản đo bố cục đầu tiên trên M4, macOS 15.1, Metal, UE 5.9.0, cả AppKit và controller cùng DOM đều qua 29 bước, giữ tạm dừng ở tick 270 và 268. Cả hai lượt khớp 245 phần tử với web `09d97f4` trong WKWebView, sai lệch tối đa 0 px. Có 16 phần tử ở tiêu đề, 143 ở cài đặt, 61 ở sân tập, 9 khi chơi và 16 lúc tạm dừng. Chromium và WebKit có khác biệt về chiều cao dòng và cách trả kích thước cho mục Kiếm Đường đang gập. Luôn dùng đúng bộ tham chiếu của từng trình duyệt. Bài thử Chromium độc lập vẫn khớp 315 phần tử qua tám màn hình.

## Ba nhãn phúc lành

Ở lượt Xuân, giao diện nhận lựa chọn và mức phúc lành từ UE. React dùng lại `Offer` của web, gồm tên, ý nghĩa, mô tả, trạng thái đứng gần và 320 ms khi nhãn rời màn hình. Camera mở rộng 8% khi có lựa chọn, hướng về tâm ba hoa. Vị trí neo cập nhật theo khung hình ở độ cao 2,55 m, độc lập với nhịp công bố chỉ số.

Trên Mac Development, thêm `-HonKiemWaveInterface` vào `-HonKiemWaveCapture -HonKiemSecondWave` sau khi đặt băng U01 theo [hướng dẫn Wisp](14-wisp.md). Cửa sổ dùng kho WebKit tạm, chỉ băng quyết định đầu vào. Muốn kiểm tra giao diện, xem cả cửa sổ ứng dụng. PNG nội bộ của Unreal chỉ chụp lớp dựng hình.

Đã so camera và tọa độ chiếu của ba điểm qua 3.601 khung với Three.js ở ba tỉ lệ. Ngưỡng sai số tọa độ chuẩn hóa là 0,00015. Đã kiểm tra gắn nhãn trước và sau khi React dựng phần tử, giới hạn biên, trạng thái gần và nhãn rời trong Chromium. Trên cửa sổ Mac M4, Metal, 1280 × 720, quan sát được Hồn Hỏa, Huyết Liên, Tam Nguyệt và thông báo sau khi nhận Hồn Hỏa. Đây là kiểm tra lớp giao diện. Hoa sen trong cảnh được kiểm tra riêng.

### Vật liệu hoa sen

Sau khi chuẩn bị sân hồ, dùng `pnpm exec playwright install chromium` nếu máy chưa có Chromium của Playwright, hoặc đặt `CHROMIUM` trỏ đến tệp thực thi tương thích. `python3 scripts/ue5/lotus.py --install` chạy trực tiếp `drawSigns()` và `petalShape()` của dự án trong trang cục bộ chặn truy cập mạng. Đầu vào được đối chiếu mốc `09d97f4`. Hình và lưới được sinh cục bộ trong vùng đệm trước khi chuyển vào `Content/PondLotus`. Công cụ từ chối thay thế thư mục đích.

Đã lấy lưới 63 đỉnh, 96 tam giác và atlas 11 ô, mỗi ô 128 × 128. Các kênh đỏ và xanh lá lưu nét và quầng của từng biểu tượng. Vật liệu cánh sen, vòng chọn trên nước và dấu hiệu phía trên đã qua cook Metal SM5 của UE 5.6.1 trên M4, 0 lỗi và 0 cảnh báo trong tổng kết cook. Việc dựng nguyên liệu này chưa kiểm tra chuyển động.

### Mở, nhận và khép sen

`scripts/ue5/native/lotus.check.mjs` đọc các thuộc tính instance trực tiếp trên ba đối tượng được `createLotuses` của web dựng. Đã so 240 khung ở 60 Hz bao gồm các cánh nở lệch nhau, vòng tiến độ, lúc chọn Hồn Hỏa, dấu hiệu về ngực rồi sau lưng và hai hoa còn lại chìm xuống. Các trường kiểm tra gồm vị trí, hướng, kích thước, độ tan, sức sáng và chỉ số biểu tượng, sai số tuyệt đối dưới 0,000002. Bài này mô phỏng hai điểm neo cố định.

Đã chạy Mac M4 Development bằng binary liên kết lại, dữ liệu cook Metal SM5. Tại tick 1.140 trong băng U01 ghi nhận 4.347 đỉnh và 19.872 chỉ số cho 69 cánh, 12 đỉnh vòng chọn, 12 đỉnh biểu tượng và cả `socket_chest` lẫn `socket_back`. Đã xem trong cửa sổ WebKit đặt trên Metal. Phép đo không so màu từng pixel hoặc số hạt nước ngẫu nhiên.

### Bảng kết quả Sandbox trên Mac

Khi tạm dừng hoặc tử trận, giao diện gốc dùng `PracticeStats` và `PracticeResult`. UE cung cấp thời điểm mỗi khung game, số giây bỏ qua, lần trúng đòn, lần phản đòn và trạng thái trước từng bước mô phỏng. Các khung được gửi theo đợt cùng HUD. Khi tiếp tục, mẫu đầu tiên đặt lại mốc đo. Chơi lại xóa mẫu của lượt trước.

Bấm **Export JSON** để lưu tại thư mục `Saved/Diagnostics` của ứng dụng, với tên `hon-kiem-benchmark-<mã>.json`. Gói Mac Development dùng sandbox của macOS. Trên máy thử, thư mục này ở `~/Library/Containers/com.YourCompany.HonKiem/Data/Library/Application Support/Epic/HonKiem/Saved/Diagnostics`. Báo cáo chỉ chứa phiên bản, luật, thiết lập tập, seed, tóm tắt, tối đa 80 thao tác và 3.600 khoảng thời gian giữa các khung. Phép đo là khoảng thời gian trên game thread. Dùng công cụ đo Metal riêng để xác định thời gian GPU.

Đã chạy lại cả hai đường nhập trên M4 bằng binary liên kết lại và gói thử chứa giao diện mới. Mỗi lượt qua 30 bước, khớp 245 phần tử của năm màn hình chuẩn trong WebKit và xuất một báo cáo Sandbox. Đã so 132 và 111 khoảng khung với FPS trong báo cáo, mỗi lượt ghi nhận một lần bấm chém. Chạy `python3 scripts/ue5/check_interface.py <log> <thư-mục-Diagnostics>` để kiểm tra cả tệp xuất của đúng lượt. Dùng cửa sổ 1280 × 720 và giữ nguyên các thiết lập mặc định cho phép thử này.

### Dấu hiệu Phản Kiếm

Vòng sáng xuất hiện khi đòn địch hoặc sét sắp tới trong 0,5 giây. Ngôi sao hiện khi còn tối đa 0,28 giây. Khi địch chậm lại, vòng tiếp tục bám thời gian của đòn đó. Bản thử dùng `src/render/vfx/glints.ts`, `shading.ts` và `PondNoise` để tạo vật liệu UE. Mẫu vân dùng biến thiên riêng, tách khỏi RNG chiến đấu.

Khi đóng gói một bản sao Editor có ba vật liệu trong `Content/PondInk`, `package.py` tự thêm vật liệu mới. Để chuẩn bị riêng trong Editor, chạy `python scripts/ue5/ink.py --add-glints` với `UE_ROOT` trỏ đến UE 5.9.0 trước khi đóng gói. Lệnh chỉ thêm `Glints.uasset` nếu chưa có. Tạo mới bằng `python scripts/ue5/ink.py --install` sẽ tạo cả bốn vật liệu ở thư mục chưa tồn tại.

Đã so 181 khung với `createParry` và `Glints` của web, gồm đổi mục tiêu, địch biến mất, sét và ngưỡng 280 ms. Dùng `-HonKiemMeasureParry` trong bản Development để ghi tick, mục tiêu, thời gian còn lại và số đỉnh.

Trong lượt Xuân qua Độ Kiếp trên M4, đã kiểm tra 206 tick cảnh báo, gồm 110 tick hiện ngôi sao. Trường hợp đòn cận chiến ở tick 414 và sét ở tick 2.823 khớp web. Thêm `--parry` khi chạy `check_wave.py --log <log> --metal --ordeal` để so log với danh sách đã kiểm tra trực tiếp bằng mô phỏng web. Mỗi dòng `parry-spans.json` lưu tick đầu và cuối, ID địch hoặc -1 cho sét, rồi tick đầu có ngôi sao hoặc 0 nếu không xuất hiện.

### Điểm va khi đỡ kiếm

Chạy `python3 scripts/ue5/mac_pond.py <thư-mục-bản-đóng-gói> --mode counter --diagnostics <Saved/Diagnostics>` trên Mac. Bài thử Development dùng 420 tick riêng với tự chém tắt ở tick 1 và nhấn chém ở tick 345 và 390. Không sửa băng thường. Để kiểm tra lại log, chạy `python3 scripts/ue5/check_wave.py --log <pond.stdout> --metal --counter`.

Trên M4 với Metal, hai lần đỡ trúng địch 8 và 11 ở tick 353 và 398. Hướng vung lần lượt là 1 và 0. Vị trí và góc va khớp dữ liệu web trong sai số 10⁻⁸ m và 10⁻⁸ rad. Ở cả hai lần, số đỉnh đi qua đủ bốn mức 16, 12, 8 và 4 khi hai nét kiếm, ngôi sao và vòng lan lần lượt tắt. Phép đếm tách riêng dấu hiệu của đòn sắp tới. Bài thử chưa xác nhận hạt sáng, gợn nước hay chớp toàn màn hình.

### Độ sáng của kiếm quanh nhân vật

Hiệu ứng cuộn quanh kiếm nhường chỗ cho vòng báo đòn theo `src/render/vfx/clear.ts`. Kiếm giảm sáng nếu nhân vật đã nhận diện đòn sắp tới hoặc còn dưới 0,6 giây và đứng trong vùng cảnh báo tính cả khoảng đệm 0,5 m. Cạnh bên của hình quạt tính theo khoảng cách vuông góc. Đã đối chiếu 73 khung khi vào, ra và đứng ở ranh giới, gồm cả lúc ngưng và nhảy 150 ms. Bộ kiểm thử lượt Xuân còn so trạng thái này mỗi tick. Quy tắc đỡ kiếm và phạm vi sát thương dùng phép tính riêng.

### Ba thế Kiếm Trận

`Sim/PondDisplay.h` dùng cách bày kiếm của `src/render/stage.ts`. Khổng Tước mở quạt hướng theo máy quay, Kim Chung giãn theo bán kính và Nhạn Hành tách hai cánh. Khi đổi thế liên tiếp, phần đang chuyển giữ độ pha của cả ba thế. Đường bay, vị trí va và góc quay dùng cho chiến đấu giữ nguyên.

Đã so 2.880 mẫu hiển thị ở C++ và web, gồm vị trí, hướng mũi kiếm, tỷ lệ, góc nhìn và độ xoay lưỡi. Mỗi mẫu có 10 giá trị với dung sai 10⁻⁸. Bộ thử gồm phóng và thu kiếm, thay đổi góc máy, dừng khung và đổi thế khi lần chuyển trước chưa hoàn tất.

### Lưỡi kiếm trước địch đang lấy đà

Mỗi lưỡi kiếm ở vị trí chờ hoặc ngắm kiểm tra sáu điểm chiếu lên ảnh, theo `stage.ts`. Nếu kiếm che địch đang lấy đà, lớp thép và ánh cuộn quanh kiếm mờ dần. Kiếm đang bay lấy lại độ đậm nhanh hơn. Bộ so sánh dáng kiếm đã kiểm tra thêm giá trị thứ 11, độ mờ, cho cả 2.880 mẫu.

Phần thép cần vật liệu `Generated/Surface/PondSteel` có tham số `PondThin`. Gói Editor ở `48c30a0` chưa có tham số này. Để tự tạo, chạy `python3 scripts/ue5/stage.py --install-preview` ở bản sao sạch chưa có `Content/Generated`. Không thay từng mesh, animation hoặc khớp xương. Trong bản Development, `-HonKiemMeasureVeil` ghi số khe vật liệu nhận giá trị tại mỗi lần kiếm mờ. Kiểm tra các dòng `Pond veil` trong log trước khi xác nhận.

## Họa Quyển trên Mac 5.9.0

Trong trận, nhấn `V` hoặc mở menu tạm dừng và chọn **Paint this moment**. Kéo trái để xoay, kéo phải hoặc dùng các phím di chuyển để dịch khung, cuộn để phóng gần. Chọn **Ink**, **Woodblock print** hoặc **As it is** rồi nhấn **Save picture**. Chờ **Saved**. **Back**, `V` hoặc `Esc` đưa người chơi về trạng thái tạm dừng. Tiếp tục trận bằng **Resume**.

Bản Mac dùng lại màn hình React, chữ và triện của web. UE chỉ chụp cảnh trong cửa sổ game. Ảnh không chứa bảng điều khiển hoặc thanh máu. Mỗi ảnh dùng tên riêng trong `Saved/Screenshots/Mac`. Ở khung 1280 × 720, chữ Saved trùng lên As it is trên web và Mac. Trên Mac có thể nhấp xuyên qua thông báo. Mã web giữ nguyên.

### Kiểm tra trên bản Development

Dùng thư mục `out` chứa `archive/HonKiem.app`. Lệnh dưới đây mở ứng dụng ở phía trước, thực hiện thao tác DOM và ghi ba ảnh vào thư mục của game. Chỉ dùng log mà lượt mới tạo.

```sh
saved="$HOME/Library/Containers/com.YourCompany.HonKiem/Data/Library/Application Support/Epic/HonKiem/Saved"
log="$saved/Logs/picture-$(uuidgen).log"
open -W -n "$out/archive/HonKiem.app" --args -windowed -ResX=1280 -ResY=720 \
  -NoSplash -NoP4 -NoSound -HonKiemInterfaceCapture -HonKiemPictureCapture -abslog="$log"
python3 scripts/ue5/check_picture.py "$log" "$saved/Screenshots/Mac"
```

Trên M4 với Metal, `7c80ff5` qua 17 bước ở 1280 × 720. Cả ba lần lưu đều ghi PNG 2560 × 1440 khác nhau tại tick 54 rồi báo Saved. Khi trở lại trận, tick tiếp theo là 55. Đã xem từng ảnh. Công cụ kiểm tra các bước, phản hồi, kích thước, cấu trúc tệp và CRC. Cần xem ảnh để kết luận về màu và nét.

- Lượt thử Chromium so lớp giao diện ngoại tuyến với bản web `09d97f4` gồm 340 phần tử trên 11 ảnh. Độ lệch lớn nhất 0,015625 px CSS. Ba trạng thái Họa Quyển có 25 phần tử, độ lệch bằng 0. Để đo đủ, chạy công cụ `interface-web.mjs` mới với thư mục làm việc là bản web đã khóa, rồi dùng `layout.json` của lần đó cho `interface-test.mjs`.
- Lượt thử AppKit riêng trên `7c80ff5` qua 30 bước. Cả 245 phần tử trên năm màn hình WebKit có độ lệch bằng 0 ở 1280 × 720. Lượt này không đo bố cục Họa Quyển. Chưa xác nhận toàn bộ cảnh 3D khớp web.
