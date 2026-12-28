# Kiểm tra bản Võ cảnh trước khi mở thêm người chơi

Đọc [nhật ký triển khai](handoff.md), [bảng nghiệm thu](expansion-delivery.md) và [vận hành](operations.md) cùng tài liệu này. Mốc phát hành cũ vẫn là #199.

## Chơi thử tại máy

Dùng Node 24, pnpm và Docker. Chạy `pnpm install --frozen-lockfile`, rồi `pnpm world:realms`. Vào [Bến Đèn](http://localhost:5189/?world) bằng đúng tên miền localhost. Phiên ở 127.0.0.1 dùng cookie khác. Máy chủ mới nghe ở 127.0.0.1 cổng 8093, giới hạn bốn chỗ, dùng PostgreSQL riêng với tệp kết nối `.data/world-realms.json` và bảng điểm sân hồ trong bộ nhớ. Giữ kín tệp này. Chạy lại cùng lệnh để dùng tiếp nhân vật. Không xóa container hay tệp kết nối khi muốn giữ dữ liệu.

Lệnh trên bỏ cấu hình `WORLD_*` thừa kế để tránh ghi vào máy chủ khác. Tạo nhân vật khách → chạm tên → Võ cảnh → xem nấc kế → theo mục tiêu truyện, săn và về lò. Đến một cửa lớn thì xem điều kiện thực địa, tập ở hình nhân và xác nhận tại bia. Thử cả lúc bật và lúc khóa xoay hệ thống. Chỉ tài khoản đã liên kết mới dùng được một số tính năng như tự săn, chợ. Để kiểm thử nhà cung cấp bên ngoài cần môi trường riêng theo [vận hành](operations.md).

## Kiểm tra tự động

| Lệnh | Bằng chứng cần giữ |
| --- | --- |
| `pnpm typecheck` và `pnpm exec vitest run --maxWorkers=4 --testTimeout=30000` | Ghi riêng số bài bỏ qua do không có PostgreSQL |
| `HK_LOAD_SECONDS=0 pnpm verify:world` | Mở lại phiên, phiên bản cũ, lưu bền, cơ sở dữ liệu tạm, bỏ phần đo tải |
| `HK_LOAD_SECONDS=0 pnpm verify:world:play` | Chặng chơi tay, qua hồ, phối hợp, về bến và thay bộ |
| `pnpm verify:world:expansion` | 12 bài độc lập. Dùng thư mục web riêng, tài khoản và DB dùng một lần. Xem ảnh trong `artifacts/world-play` |
| `pnpm verify:world:restore` | Kiểm tra mốc tại thời điểm sao lưu, sổ ví, lệnh gửi lại và trả đồ |
| `node scripts/verify/world-stall.mjs`, `node scripts/verify/world-recovery.mjs`, `node scripts/verify/world-payment.mjs` | Sau `pnpm build:world`, thử trễ DB, gián đoạn chuyển vùng, sự cố trước và sau khi trả thưởng |

Không chạy bài thử tải, kể cả bước thử thoát đông người trong lệnh gộp `verify:world:recovery`. Các lệnh trên không cần quyền vào cụm. Chỉ chạy một bộ trình duyệt tại một thời điểm để không tranh tài nguyên dựng hình.

### Phục hồi tại máy ngày 27/12/2026

Dùng dữ liệu tự tạo gồm nhân vật đã qua hai cửa, nghề, vật liệu thường và khóa, kho chờ, trường kiếm, kỷ vật và một đơn đấu giá có ký gửi. Dừng máy chủ và đối soát trước khi sao lưu. Xóa nguồn tạm sau khi lấy `pg_dump` thành công. Phục hồi sang container PostgreSQL mới, so từng dòng của mọi bảng (từ CSDL phiên bản 5 có thêm `world_audit`), đối chiếu biên nhận và ví. Có thể đặt bản biên dịch máy chủ cũ tin cậy tại `artifacts/realms/baseline/main.mjs` để thử mở lại phiên rồi quay sang phiên bản mới. Khi thiếu tệp này báo cáo trả `rollback=false`, cần ghi rõ bỏ qua bước đó.

Lần đã đo dùng bản cũ `997ce6e`. Sao lưu 23.466 byte trong 200 ms. Khởi tạo đích, phục hồi và so khớp trong 4.367 ms. Tổng 6.538 ms, không thiếu biên nhận, chênh lệch bằng 0, hủy đơn trả đủ ba đơn vị tự do và giữ một đơn vị khóa. Kết quả chỉ dành cho dữ liệu thử trên cùng máy. Để đạt T16 phải khôi phục từ bản sao độc lập ngoài nút, đo mất dữ liệu và thời gian phục hồi ở môi trường cô lập với dung lượng sát thực tế. Không thử xóa nguồn thật.

<a id="so-do"></a>
## Số đo của ba nhân vật mẫu

Đo ngày 28/12/2026 trên máy Mac này (Apple M4, 10 nhân, 16 GB, macOS 15.1, Chromium 161), không phải trên điện thoại. Mã nguồn là `69bfbde`, bật mọi tính năng, mạng giả lập 25 Mbit/s và trễ 50 ms. Khung hình bị giới hạn ở 60 hình mỗi giây.

| Khách | Cỡ, chất lượng | Nơi | Tải mô hình | Mở trang tới khi chơi | Bấm vào tới khi chơi | Vào lại | Khung p50 | Khung p95 | Lệnh vẽ p95 | Tam giác p95 | Ảnh | SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cấp 1 | 844x390, thấp | Bến Đèn | 15,63 MB | 7.438 ms | 2.115 ms | 889 ms | 16,7 ms | 18,2 ms | 134 | 274.120 | guest-1-dock-844.jpg | `ef73cbcb52cab735` |
| Cấp 1 | 844x390, thấp | Giao tranh |  |  |  |  | 16,7 ms | 18,3 ms | 76 | 225.620 | guest-1-fight-844.jpg | `76fa3dcd5d311d44` |
| Cấp 8 | 844x390, thấp | Bến Đèn | 15,63 MB | 7.274 ms | 2.077 ms | 873 ms | 16,7 ms | 18,3 ms | 136 | 306.931 | guest-2-dock-844.jpg | `d3ef04d9ce0539be` |
| Cấp 8 | 844x390, thấp | Giao tranh |  |  |  |  | 16,6 ms | 18,3 ms | 71 | 243.513 | guest-2-fight-844.jpg | `0bcdc31e2de8ae75` |
| Trên 12.000 XP | 844x390, thấp | Bến Đèn | 15,63 MB | 7.300 ms | 2.098 ms | 892 ms | 16,6 ms | 18,3 ms | 136 | 306.931 | guest-3-dock-844.jpg | `a662fec63bb96afa` |
| Trên 12.000 XP | 844x390, thấp | Giao tranh |  |  |  |  | 16,7 ms | 18,4 ms | 70 | 238.775 | guest-3-fight-844.jpg | `821e87f838833229` |
| Cấp 1 | 1440x900, vừa | Bến Đèn | 15,63 MB | 7.515 ms | 2.191 ms | 940 ms | 16,6 ms | 18,4 ms | 252 | 575.442 | guest-1-dock-1440.jpg | `7030fcba4c3fe428` |
| Cấp 1 | 1440x900, vừa | Giao tranh |  |  |  |  | 16,7 ms | 18,4 ms | 96 | 297.444 | guest-1-fight-1440.jpg | `45afd75dad01f043` |
| Cấp 8 | 1440x900, vừa | Bến Đèn | 15,63 MB | 7.356 ms | 2.150 ms | 925 ms | 16,7 ms | 18,3 ms | 256 | 673.871 | guest-2-dock-1440.jpg | `1eaacefaa8f76127` |
| Cấp 8 | 1440x900, vừa | Giao tranh |  |  |  |  | 16,7 ms | 18,5 ms | 89 | 333.240 | guest-2-fight-1440.jpg | `d3e1d32117a56097` |
| Trên 12.000 XP | 1440x900, vừa | Bến Đèn | 15,63 MB | 7.365 ms | 2.163 ms | 940 ms | 16,6 ms | 18,4 ms | 256 | 673.871 | guest-3-dock-1440.jpg | `69ec1d0c36101e35` |
| Trên 12.000 XP | 1440x900, vừa | Giao tranh |  |  |  |  | 16,6 ms | 18,3 ms | 87 | 326.134 | guest-3-fight-1440.jpg | `83296226bf834a0d` |

Mô hình được tải ngay từ trang đầu, nên thời gian từ lúc mở trang mới là toàn bộ thời gian chờ của lần đầu. Ảnh nằm trong `artifacts/world-profile`, không đưa vào Git. Cột SHA-256 ghi 16 ký tự đầu, đủ 64 ký tự có trong `guests.json`. Đo lại bằng `node scripts/verify/world-profile.mjs --guests phone` rồi `--guests desk` trên cùng một commit.

## Đo chuyến đầu E08

`pnpm verify:world:goals` chạy một nhân vật mới mỗi lượt, ngoại tuyến, dùng trực tiếp vùng Bến Đèn ở 60 nhịp/giây. Lặp cùng điều khiển và chuỗi số ngẫu nhiên với tính năng tắt và bật. Đối chiếu tu vi, tro, chi tiêu, số lần ngã, kết quả cổng và thời điểm trở về. Thử tắt rồi bật lại trên bản sao để kiểm tra tên cảnh, việc kế và quyền đã mở. Xem dữ liệu từng lượt ở `artifacts/world-play/goals.json`. Đây là hai cấu hình của cùng bản mã. Kiểm tra lưu qua PostgreSQL và biên nhận thực hiện riêng.

| Phút | Rừng trúc · tu vi / tro | Đường cổng · tu vi / tro | Cảnh đạt được trên cả hai đường | Đã mua ở lò |
| ---: | ---: | ---: | --- | --- |
| 10 | 160 / 36 | 98 / 20 | Nhập Môn · Trung kỳ | Chưa mua |
| 20 | 340 / 83 | 312 / 70 | Nhập Môn · Hậu kỳ | Ô kỹ năng II |
| 40 | 700 / 168 | 624 / 146 | Luyện Cốt · Sơ kỳ | Ô kỹ năng II và Nhật kiếm |

Số tro tính trước khi mua. Cả sáu cặp lượt khớp khi bật/tắt. Nhân vật về bến trước giờ và vẫn được nhắc hạ tre trúng quái ở Bãi trúc 6 vì bài mô phỏng không chủ động làm chương truyện. Đường cổng vào phút thứ sáu, ngã một lần mỗi lượt và chỉ hạ cổng ở lượt 20 và 40 phút. Chuyến 10 phút nên thử rừng trước. Lượt 20 phút lệch 9,0% tu vi và 18,6% tro, lượt 40 phút lệch 12,2% tu vi và 15,1% tro. Cần thử thêm đường đi, cách chiến đấu và kịch bản khác trước khi chỉnh thưởng. Mỗi hàng chỉ có một cặp cho từng đường, không suy ra tỷ lệ người chơi trở lại hoặc tốc độ cày dài hạn.

## Theo dõi nhịp cày E08 và E32

Chạy `pnpm verify:world:study --init --log r1` để tạo một lần phiếu trống trong `.data/playtests/r1.json`. Chạy `pnpm verify:world:study --log r1` để tổng hợp. Mỗi phiên bản dùng một tệp, 12 ô cố định. Không ghi tên, tài khoản, địa chỉ mạng, mã thiết bị hoặc thông tin liên hệ. Không đưa phiếu lên Git. Không có thu thập tự động. Giữ nguyên `slot` và `first` để đảo thứ tự hai tuyến giữa những người chơi.

- Chỉ điền khi tự nguyện đồng ý. Đặt `consent=true`, chọn `group` trong new, returning, inherited, `device` trong android, ios, desktop, other, `orientation` trong locked, manual, portrait, na và `style` trong solo, team. Khi rút đồng ý, thay toàn bộ ô bằng bản trống tương ứng, đặt `consent=false`.
- Đo A và B cùng võ cảnh, nấc, mức rèn và số phút. Ghi lượng tu vi và tro thực nhận, số giây chờ và cách chơi solo, team, run hoặc auto. Báo cáo quy đổi theo giờ và tách nhóm lệch điều kiện. Xem lại khi chênh trung vị trên 10% tu vi hoặc 15% tro giữa hai tuyến chơi tay. Đọc số mẫu cùng kết quả.
- Ngày 1, 7, 30, 90 và 180 ghi `returned` bằng true nếu quay lại, false khi xác nhận không trở lại, null khi chưa quan sát. Các ô không trở lại để trống thông tin còn lại. Khi có chơi, nhập số phút chơi tay và tự săn tách riêng, võ cảnh/nấc, số cửa đủ điều kiện và đã qua, chương, mức rèn, kỷ vật, lần mắc kẹt. Mục tiêu ghim và việc kế dùng realm, quest, forge, practice, run, guild, home, other hoặc lost. Đo giây đến khi chọn việc tiếp theo. Không đoán ngày còn thiếu.
- Mốc 10/12 chọn việc kế trong 30 giây chỉ trả kết quả khi quan sát đủ. Dữ liệu máy và dữ liệu thật lưu riêng. Chưa có nhóm người thật để kết luận. Kết quả mô phỏng và quyết định tạm thời nằm trong [expansion-playtest.md](expansion-playtest.md).

## Điều kiện giữ bản mời

T12 cần nhóm tự nguyện và máy thật. Kiểm tra iPhone và Android với trình duyệt, ứng dụng trang chủ, bàn phím, vùng khuyết, thoát toàn màn hình, mất mạng, quay lại, xoay khi giữ cần và khi mở bảng. Đối chiếu phiên và biên nhận, quay lại đúng màn chơi. Ghi rõ trường hợp chỉ có thể xoay tay. T14 đang dừng theo yêu cầu. T16 chưa có bằng chứng ngoài nút. Giữ E33 ở giới hạn hiện nay. E34 cần kiểm chứng chỗ quay về, hồi phục hai tổ và đối soát thưởng trước khi cho chơi tám người.
