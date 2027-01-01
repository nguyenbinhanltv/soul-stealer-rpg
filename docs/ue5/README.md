# Hồn Kiếm trên Unreal Engine 5

**[Tiếp tục trên Windows](11-windows.md)** · Khôi phục 288 tệp nội dung UE 5.9.0, build Win64 và đối chiếu với mốc Mac.

**[Bàn giao Mac UE 5.9.0](15-mac-590.md)** · Link tải bản thử, kết quả theo commit và phần cần kiểm tra tiếp.

## Lộ trình desktop và mobile · 27/12/2026

**P0 đang kiểm chứng.** Trên [bản Mac mới dùng giao diện web](13-interface.md), Enter ở Begin vào Xuân, bắt đầu với 32 Husk rồi đến chọn sen và đợt hai có Wisp. Chọn Sandbox để tập với hai Husk. M bật hoặc tắt âm thanh. Riêng [gói Mac cũ 5484c4c](12-mac-spring.md) dùng M ở màn hình đầu để đổi chế độ. Bản thử hiện dừng sau đợt hai hoặc khi tử trận. Từng thay đổi được đưa lên `main` qua PR riêng. Xem [bộ công cụ](04-toolchain.md) để phân biệt những bản đã chạy trên thiết bị.

Bản cập nhật này dùng [main sau PR #52](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/09d97f40b903b91ea73883817802f3e9f656b5d9). Tiếp tục **U02** trên Windows và Android, sau đó iOS. Mốc người chơi thử được là **P1**, một trận ở sân hồ với hai Husk.

| Chặng | Đầu ra | Trạng thái |
|---|---|---|
| P0 · U01 tới U04 | Dữ liệu chuẩn, bộ công cụ, rig và ba nhát chém khớp bản gốc | Đã thử trên Mac. Còn thiếu kết quả UE trên các hệ khác |
| P1 · U05 tới U08 | Một trận chơi lại được và bốn bản cài Development | Đã chạy thử trên Mac. Chưa đạt ngân sách khung hình |
| P2 · U09 tới U12 | Toàn bộ nội dung, Kiếm Đường, hồ sơ, replay và gói phát hành | Đã thử một phần trên Mac. Còn thiếu bằng chứng đa nền tảng |

**Đợt đầu gồm Windows, macOS và Android.** Chuẩn bị iOS sau ba hệ này. Mỗi PR nhỏ chạy CI trước khi merge. Phân biệt rõ kiểm thử trên máy phát triển, kết quả của Unreal Editor và phép đo trên bản đóng gói. Chỉ đánh dấu đạt khi có bằng chứng tương ứng trong [checklist](05-parity-checklist.md).

| Mã | Kết quả cần giao | Phụ thuộc |
|---|---|---|
| U01 | Khóa nguồn, 25 GLB và lượt tham chiếu 60 giây | Bản web |
| U02 | Thử SDK, bản vá UE5 và công cụ đóng gói trên máy đích | Thiết bị |
| U03 | Sân hồ, ronin, katana, Husk và báo cáo vị trí xương | U01, U02 |
| U04 | Lõi C++ 60 Hz và kiểm tra ba đòn đầu | U01, U02 |
| U05 | Trận hai Husk, chết và chơi lại | U03, U04 |
| U06 | Hình, âm, HUD và thao tác đa nền tảng | U05 |
| U07 | Bản thử Win64 và Android arm64 | U05, U06 |
| U08 | Bản thử macOS cùng U07, tiếp đó là iOS | U05, U06 |
| U09 | Danh mục nội dung và độ khớp từng nhóm | U07, U08 |
| U10 | Kiếm Đường và chuyển hồ sơ | U09 |
| U11 | Kiểm định replay, chặn gửi điểm khi chưa đạt | U09, U10 |
| U12 | Bằng chứng hiệu năng, nâng cấp và phát hành an toàn | U11 |

Các bước có thể chuẩn bị và kiểm thử độc lập. Một bước đi trước chưa qua nghiệm thu vẫn chặn việc công nhận mốc phụ thuộc.

## Điểm thay đổi so với tài liệu gốc

- Từ [83bc316](https://github.com/nguyenbinhanltv/soul-stealer-rpg/tree/83bc316a69fc06ced6196d996e8642e9931c9c3d) đến [09d97f4](https://github.com/nguyenbinhanltv/soul-stealer-rpg/tree/09d97f40b903b91ea73883817802f3e9f656b5d9) có 182 tệp thay đổi. Thư mục `public/assets` và `scripts/assets/contract.json` giữ nguyên. Dùng lại nguồn GLB. Khóa lại dữ liệu combat, điều khiển, replay và bản lưu ở mốc mới.
- [25 tệp GLB](assets-09d97f4.csv) có tổng cộng 20.873.556 byte và 135 clip. Năm tệp khác mốc trên và phải nhập lại. `bell.glb`: bốn hình khắc đã thay bốn chữ. Số lưới và vật liệu giữ nguyên, riêng lưới sáng có hình mới (cả tệp 7.472 tam giác, trước đó 7.310). `fox.glb`: có ngón chân, móng, lông theo lớp và lông sau mông (22.996 tam giác, trước đó 21.990); ba clip `pounce_windup`, `pounce`, `recover` có tư thế mới, thời lượng giữ nguyên; xương, tên clip và số lần vẽ giữ nguyên. `toad.glb`: có mí dưới, sừng trên mí và mụn cóc trên chân (9.268 tam giác, trước đó 9.403); xương và clip giữ nguyên, màu đỉnh của mắt ghi vị trí trên tròng mắt. `dragon.glb`: lưới, xương giữ nguyên; màu đỉnh của mắt và viên ngọc ghi dấu cho shader, gốc bờm đổi màu. `kasa.glb`: chỉ màu đỉnh của mắt ghi vị trí trên tròng mắt. Trình kiểm tra ghi 0 lỗi, 13 cảnh báo `NODE_SKINNED_MESH_NON_ROOT`. Mỗi mesh bị cảnh báo nằm dưới một node cha cấp gốc, không có biến đổi riêng và không có kênh hoạt ảnh nhắm trực tiếp vào cha. So ma trận bind và tư thế thực sau import trước khi bỏ qua cảnh báo. Không tự động viết lại GLB.
- 40 kiểm thử web chọn lọc về toán học, replay và Kiếm Đường đạt ở mốc trên. Phép thử PortLab ban đầu dùng mô phỏng mẫu độc lập. Cần kiểm thử lại với dự án thật trong Unreal Editor.
- Mẫu lượt thường dùng seed 12345, mùa xuân, Song Kiếm, tự chém bật. Ba lần chạy cùng đầu vào cho cùng diễn biến đã ghi qua 3.600 tick. Sự kiện bắt đầu ba nhát đầu ở tick **247, 291, 315**. Tại giây 60, nhân vật đang ở đợt 3 với 77 mạng và 885 điểm. Kết quả trùng bộ kiểm tra Node cục bộ. Mẫu chưa chứa ma trận xương, trạng thái RNG nội bộ, thời gian từng khung hình hay kết quả Unreal.
- [Kiếm Đường](https://github.com/nguyenbinhanltv/soul-stealer-rpg/blob/09d97f40b903b91ea73883817802f3e9f656b5d9/docs/sword-school.md) là chế độ tự chọn, không xếp hạng. Dữ liệu kiểm thử riêng của chế độ này phải tách khỏi luồng gửi điểm lượt thường.

## Kiến trúc đề xuất

Giữ bản Three.js làm bản tham chiếu, tiếp tục phát hành web độc lập. Đặt dự án UE5 trong thư mục riêng của kho này. Dùng chung nguồn tài sản đã quản lý phiên bản. Không sửa rig, clip hay tệp lưu gốc. Ghi nguồn, phiên bản quy trình nhập và mã kiểm tra tệp cho từng tài sản phát sinh. Cấu hình nhập lại chỉ được ghi vào thư mục sinh tự động.

| Nguồn trên web | Thành phần UE5 dự kiến | Phần cần giữ |
|---|---|---|
| `src/game/sim.ts`, `world.ts`, `player.ts`, `actionTimeline.ts` | Lõi C++ có kiểm thử độc lập, nhận dữ liệu thuần | Thứ tự xử lý, góc chém, thời điểm trúng, giới hạn hủy, va chạm trên mặt XZ |
| `src/engine/GameApp.ts`, `combatClock.ts`, `input.ts` và `src/ui/touch/TouchControls.tsx` | Bộ điều phối bước mô phỏng và Enhanced Input | Cạnh nhấn, trạng thái giữ, hitstop, thời gian của địch và mất focus |
| `src/game/rng.ts`, `exact.ts`, `tape.ts`, `replay.ts` | Bộ chạy replay C++ so với Node | Seed tách khỏi tape, trục 99 bước mỗi phía, cờ preciseDash, cùng thứ tự gọi RNG và quy tắc làm tròn |
| `src/render/actors/`, `src/render/vfx/`, `src/audio/cues.ts` | Actor, Animation Blueprint, Material Instance, Niagara, âm thanh, UMG | Mốc va chạm do mô phỏng quyết định. Mỗi sự kiện phát hình và âm đúng một lần |
| `src/game/schoolBuild.ts`, `schoolCombat.ts`, `src/storage/school.ts`, `portable.ts` | Quy tắc Kiếm Đường, SaveGame và bộ nhập bản sao lưu | Giới hạn chỉ số, bộ trang bị, nâng phiên bản, dữ liệu cục bộ và chặn gửi điểm |

Lõi mô phỏng chạy **60 Hz** trên cả bốn hệ. Game chạy hình ở 30 FPS vẫn xử lý trung bình hai bước khi không dừng. Cho phép tối đa năm bước trong một khung hình, xử lý phần dư và hitstop theo web. Di chuyển, trúng đòn và sát thương do lõi quyết định. Chỉ chuyển sang cm và kiểu hiển thị khi xuất tư thế sang UE. Dùng pool cho đạn, hitbox, dấu mực và hiệu ứng. Đo khi thay cảnh, trả đối tượng về pool, dừng âm và hủy liên kết sự kiện.

## P0 · Khóa dữ liệu và kiểm tra kỹ thuật

### U01 · Chốt dữ liệu web để đối chiếu

**Cả bốn** · [Đã chạy lại mẫu web và lưu tape](01-reference.md) · [Đã so lịch khung hình trên Mac](09-mac-trial.md)

Lưu SHA mã và luật, số liệu 25 GLB, đầu vào, seed và diễn biến 3.600 tick. Chạy lặp ba lần, so với bộ kiểm tra điểm chạy cục bộ.

**Điều kiện qua bước**
Mẫu 12345, ghi nhận 13 cảnh báo, 40 kiểm thử web đạt. Xem [mẫu xương riêng](06-web-poses.md).

### U02 · Chốt bộ công cụ và máy đích

**Cả bốn** · [Đã chạy bản thử Development trên Mac](04-toolchain.md) · Còn ba hệ

Chọn bản vá UE5 theo SDK còn được hỗ trợ. Thử dự án C++ tối thiểu trên Win64, Mac, Android và iOS. Kiểm tra thiết bị, chứng chỉ và quyền sử dụng nội dung.

**Điều kiện qua bước**
Lưu phiên bản UE, compiler, SDK, log build và ảnh khởi động trên từng hệ. Chưa chốt UE theo số bản của PortLab.

### U03 · Nhập ronin, katana, Husk và sân hồ

**Cả bốn** · [Đã lấy ma trận gốc](06-web-poses.md) · Đã thử nhập và đo trên Mac

Lấy ma trận từng xương từ web. Kiểm tra trục, bind pose, socket kiếm, tám đèn, chuông, va chạm. Thử nhập lại và ép từng LOD. Phân loại 13 cảnh báo.

**Điều kiện qua bước**
Có báo cáo sai số tay và kiếm, thử đổi vị trí kiếm 100 lần, không nhân đôi vũ khí. Lặp lại trên cấu hình mobile.

### U04 · Khớp nhịp ba nhát chém

**Lõi C++** · [Đã thử tape và RNG độc lập](07-native.md) · Đã đối chiếu một đoạn lượt thường trên Mac

Trích thêm trạng thái trước đòn, RNG và điều kiện khóa mục tiêu. Chạy mô phỏng tối thiểu 60 Hz. Đối chiếu thời điểm trúng, né, hitstop và hồi chiêu qua lịch khung hình khác nhau.

**Điều kiện qua bước**
Khớp diễn biến ba đòn với bộ dữ liệu cô lập và chỉ ra tick đầu khác biệt khi cố tình đổi một đầu vào.

**Mốc nghiệm thu P0**

- Quy ước mét sang cm theo `(x,y,z) -> 100(z,-x,y)`. Yaw đảo dấu. Kiểm tra thước 1 m, tam giác bất đối xứng, hướng phím và mặt trước. Bảo đảm chỉ đổi trục một lần. Nếu Interchange không giữ đúng skin hoặc nhiều clip, thử FBX qua Blender trên bản sao, cùng bộ đo.
- Giữ `socket_hand_R`, `socket_sheath`, `socket_blade_base`, `socket_blade_tip` và kiếm cứng tách khỏi cơ thể. Đo 60 mẫu/giây lúc đứng, chạy, rút, chém, né và tra kiếm. Sai số gốc và tay tối đa 0,5 cm và 0,5°. Hai đầu lưỡi tối đa 1 cm và 1°. Thử từng LOD cùng 100 lần rút và tra.
- Tâm, bán kính và đầu mút vùng chạm sai tối đa 0,1 cm. Thử ngay biên, lệch vào và ra 1 mm. Chạy cùng lịch hiển thị 30, 60, 120 Hz và một lần khựng 150 ms. Mốc nhận lệnh, trúng và miễn sát thương phải khớp từng tick.
- Ghép U03 và U04 sau khi cả hai đạt. So khung hình theo thời điểm sự kiện. Chưa mở rộng sang các địch khác nếu tay, kiếm hoặc tín hiệu lệch. Ba tick trong mẫu U01 là thời điểm phát sự kiện chém, cần trích riêng tick gây sát thương.

## P1 · Một trận chơi được trên bốn hệ

### U05 · Dựng trận thử chơi trọn vẹn

**Cả bốn** · [Đã thử thắng, thua và chơi lại trên Mac](12-mac-spring.md) · Sau U03, U04

Dùng hai Husk để thử đổi địch. Tiếp cận, chém ba nhát, né báo đòn, phóng kiếm, hạ địch, nhận hồn, chết và thử lại.

**Điều kiện qua bước**
Chơi hết bằng bàn phím, tay cầm hoặc cảm ứng. Không cần lệnh debug, không kẹt trạng thái hoặc nhận thưởng kép.

### U06 · Khớp hình, âm và điều khiển

**Cả bốn** · Đã đo vị trí tay, kiếm và vệt chém trên Mac · Sau U05

Nối animation, vệt chém Niagara, nét mực, hiệu ứng trúng, âm báo, HUD và camera. Kiểm tra nhiều điểm chạm, vùng an toàn, mất focus và tạm dừng.

**Điều kiện qua bước**
Kiểm tra 100 thao tác mỗi loại. Không mất hoặc lặp phím. Khớp vệt chém trong một khung hình và đạt ngưỡng âm, độ trễ.

### U07 · Đóng gói Win64 và Android

**Windows, Android** · CI đã thử lõi C++ riêng, còn thiếu gói UE · Sau U05, U06

Tạo bản Development Win64 DX12 và APK arm64 Vulkan. Thử cài sạch, chơi, chuyển nền, đo nhiệt, bộ nhớ và khung hình trên thiết bị.

**Điều kiện qua bước**
Hai bản cài chạy độc lập, có log và ba lần đo 10 phút mỗi máy. Đạt ngân sách tương ứng.

### U08 · Đóng gói macOS và iOS

**macOS, iOS** · Mac Development đã chạy, chưa có gói iOS · Sau U05, U06

Biên dịch trên Mac với Xcode phù hợp. Kiểm tra Metal trên Apple Silicon và iPhone, ký bản thử cho thiết bị, thử gián đoạn âm thanh và cảm ứng.

**Điều kiện qua bước**
Hai bản cài chạy độc lập, có log và ba lần đo 10 phút mỗi máy. Đạt ngân sách tương ứng.

| Thiết bị thử đề xuất | Cấu hình và bản cài | Điểm cần thử |
|---|---|---|
| Windows, RTX 3060 | Win64, DX12, MSVC và Windows SDK phù hợp | Phím, chuột, tay cầm, đổi cửa sổ |
| macOS, Apple M1 | Ứng dụng Apple Silicon, Metal, Mac và Xcode phù hợp | Tay cầm, toàn màn hình, resume |
| Android, Snapdragon 778G | arm64 Vulkan, APK thử, AAB nếu phân phối qua Google Play | Cảm ứng, nhiệt, bộ nhớ, tạm dừng |
| iOS, iPhone A13 | Metal, ký phát triển trên Mac, TestFlight nếu dùng thử ngoài nhóm | Vùng an toàn, cuộc gọi, âm thanh sau resume |

Chạy U07 cùng phần macOS của U08 trước, sau đó mới ưu tiên iOS. Xác minh công cụ Apple từ U02. Chưa tính xong P1 khi thiếu một trong bốn bản cài.

Giữ camera và phong cách thủy mặc, viền mực, màu cảnh báo, vệt kiếm và âm va chạm. Desktop thử Deferred với shadow map thông thường. Mobile thử Forward, ánh sáng nướng sẵn và vật liệu tiết kiệm băng thông. Chuẩn bị biến thể LOD phát sinh riêng. Ronin gốc có 122 khớp, 33.428 tam giác và 30 clip. Mục tiêu thử mobile là 96 khớp hoạt động, 64 khớp mỗi section, 4 ảnh hưởng mỗi đỉnh và 24.000 tam giác LOD0. Chỉ dùng biến thể giảm tải sau khi qua kiểm tra đầu kiếm và nhận diện đòn.

### Ngân sách để nghiệm thu trên máy thật

| Chỉ số | Desktop | Mobile |
|---|---|---|
| Độ phân giải 3D và tốc độ mục tiêu | 1920 × 1080, 60 FPS | Khoảng 1280 × 720, 30 FPS |
| Thời gian xử lý khung p95 và p99 | ≤16,67 và 20 ms | ≤33,33 và 40 ms |
| GPU và game thread p95 | ≤14 và 8 ms | ≤28 và 12 ms |
| Draw call và tam giác tối đa mỗi khung | 1.200 và 2 triệu | 350 và 350.000 |
| Tài nguyên GPU và bộ nhớ tiến trình | ≤4 GiB và 8 GiB | ≤512 MiB và 1,5 GiB |
| Từ nhấn đến phản ứng hình p95 | ≤80 ms | ≤120 ms |
| Độ lệch âm va chạm so với bản chuẩn | ≤40 ms | ≤70 ms |

Đây là mục tiêu thử nghiệm. Đã chạy [ba lượt 10 phút và thử giảm độ phân giải trên M4](09-mac-trial.md). Chưa đạt mục tiêu desktop. Giữ HUD ở độ phân giải màn hình. Không cộng hai cột bộ nhớ trên máy dùng chung RAM. Đo bản đóng gói, làm nóng 2 phút, chạy 3 lượt 10 phút mỗi máy, ghi riêng tải lạnh và lần tung chiêu đầu. So ảnh slash, lóe sáng, vùng cảnh báo và hướng camera, gồm mức đồ họa thấp nhất. Khi vượt ngân sách, giảm hiệu ứng nền trước, đo lại cùng lượt chơi. Giữ nguyên 60 Hz của mô phỏng.

## P2 · Nội dung, hồ sơ, kiểm tra và phát hành

### U09 · Mở rộng nội dung theo từng nhóm

**Nội dung** · [Đã đo một số chuyển động](10-procedural.md) · Sau U07, U08

Đối chiếu hệ kiếm và trận hình, quái và boss, hoạt ảnh điều khiển bằng mã, mùa, nguy hiểm, phước lành, giao diện và các chế độ chơi.

**Điều kiện qua bước**
Từng luật, cảnh, tài sản và tín hiệu có mục đối chiếu. Không thiếu tham chiếu. Mỗi nhóm qua kiểm tra ở LOD thấp nhất.

### U10 · Đưa Kiếm Đường và hồ sơ sang UE5

**Tiến trình** · [Đã thử lưu và khôi phục trên Mac](11-windows.md) · Sau U09

Giữ chế độ tự chọn, không xếp hạng. Thử cây kỹ năng, trang bị, cộng hưởng, ba preset và thông thạo. Nhập bản sao lưu V2, thử nâng hồ sơ V1 và khôi phục khi lỗi.

**Điều kiện qua bước**
Cộng XP đúng một lần. Không làm mất bản lưu hoặc gửi điểm Kiếm Đường. Tắt tính năng vẫn chơi lượt thường.

### U11 · Kiểm tra lại lượt chơi và xếp hạng

**Replay, CI** · [Đã đối chiếu năm lượt tử trận](11-windows.md) · Sau U09, U10

Chạy bộ đầu vào thường với đúng phiên bản luật trên từng nền tảng. So trạng thái, thứ tự RNG, HP, sự kiện và kết quả với bản web và bộ kiểm tra Node.

**Điều kiện qua bước**
Không chênh trên ít nhất 3.600 tick và các lượt hoàn chỉnh. Thiếu bằng chứng hoặc sai một tick thì giữ tắt gửi điểm.

### U12 · Thử tải dài, nâng cấp và phát hành

**Phát hành** · [Đã thử 20 lần tải lại sân hồ trên Mac](09-mac-trial.md) · Chưa phát hành · Sau U11

Thử đợt quái nặng 30 phút, tải lại 20 lần, cài mới và nâng cấp. Chốt quyền nội dung, kênh phân phối và chữ ký. Thử khôi phục luật, dữ liệu và gói cũ.

**Điều kiện qua bước**
Có báo cáo trên bốn nền tảng, không lỗi chặn, không mất save. Bản đã ký và kế hoạch quay lui được thử trước khi đưa lên kênh phát hành.

**Điều kiện phát hành**

- Lập danh mục cho từng hệ kiếm, quái, boss, mùa, đấu tay đôi, Rush, hành trình, sổ tay và lượt ngày. Gate, Giant, Dragon có xương nhưng không có clip GLB. Đối chiếu phần điều khiển bằng mã trước khi nhập thêm nội dung.
- Kiếm Đường giữ đệm 0,2 giây, gia hạn combo 5 tick, cửa hủy sau chạm tối đa 6 tick và đỡ chuẩn 7 hoặc 9 tick theo trạng thái. Kiểm tra poise, stagger, hướng đánh, cộng hưởng Dawn và Mist, đổi preset và hoàn điểm ngoài trận.
- Tách tệp sao lưu định dạng `version: 2` và hồ sơ `hon-kiem.school` có `schemaVersion: 2`. Khi chuyển từ hồ sơ V1 giữ XP. Đề xuất người chơi chủ động xuất tệp web và nhập vào SaveGame qua bước kiểm tra và xem trước. Sao lưu bản đang dùng, thử tệp hỏng và ngắt ghi. Chưa có đồng bộ tự động giữa web và thiết bị.
- Khóa phiên bản luật theo từng lượt, thử các biên input và đối chiếu với Node. Mỗi khi sai lưu tick đầu tiên, input, RNG, địch và trạng thái trước/sau. Thử CI cho nội dung thay đổi, kiểm tra tạo gói sạch và quyền sử dụng. Giữ gửi điểm tắt cho tới khi đạt. Kiếm Đường luôn tách khỏi xếp hạng.
- Không để khựng ngoài dự kiến trên 100 ms trong trận, hoặc tăng bộ nhớ ổn định quá 5% giữa lần tải thứ 5 và 20. Kiểm tra tải sau vá, ký ứng dụng, quyền phát hành và đường lui của cả luật lẫn dữ liệu. Thời điểm lên cửa hàng chỉ chốt sau khi biết thiết bị tối thiểu, công cụ, nhân lực và kết quả P1.

## Tài liệu và bằng chứng

- [Kiến trúc và hợp đồng nhập tài sản](02-architecture-and-manifest.md)
- [Quy trình build và ngân sách thử nghiệm](03-build-pipeline.md)
- [Checklist nghiệm thu](05-parity-checklist.md)
- [Bảng tài sản gốc](assets-09d97f4.csv)
