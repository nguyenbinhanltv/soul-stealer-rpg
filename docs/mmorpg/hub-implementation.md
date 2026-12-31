# Hồn Kiếm · Hub II trong Thế giới mở

[Bản thiết kế](hub-design-v2.md) · [Kéo để so sánh trước và sau trên máy này](../../artifacts/hub-rollout/index.html) · [Khi đòn sắp tới](../../artifacts/world-play/hub-warning.jpg) · [Khi HP giảm](../../artifacts/world-play/hub-hit.jpg)

Bản này chạy trên World bằng dữ liệu máy chủ. Ảnh và nhật ký kiểm tra nằm trong thư mục cục bộ `artifacts/`. Các thao tác đổi cảnh, đổi lớp tức thời hoặc giả lập trúng đòn của bản mẫu chỉ phục vụ thiết kế. Trong game, người chơi đổi lớp tại Bia đá và nhận sát thương theo luật trận đấu.

## Cách chơi

Phím dưới đây dùng từ 31/12/2026, khi cờ `keys` mở cho mọi người, theo bảng ở `src/engine/commands.ts`. Trước đó Q mở Phổ, R mở bản đồ, X mở Đồng hành, E dùng chiêu lớp và F bật tự đánh.

| Thao tác mặc định | Kết quả |
| --- | --- |
| Chạm chân dung | Xem Nhân vật, Nhật ký, Khôi phục, tiến độ và các lối vào tu luyện. Trên điện thoại, chân dung và sinh lực nằm ở góc trên trái. |
| B hoặc hình quyển sách | Mở Phổ theo lớp. Trong hệ Võ cảnh, trang mặc định ở bến là Trang bị. Có thể xem trước từng món và mức chênh lệch khi thay vào bộ đang dùng. |
| Võ kỹ → Mạch tu luyện → Xem chỉ số | Chọn chiêu để đọc cách dùng, chọn mốc để biết còn thiếu bao nhiêu, chọn HP tối đa để xem trang bị. Chỉ số là trang tra cứu, không phát sinh điểm cộng hoặc lệnh chi tiêu. |
| G hoặc bản đồ tròn | Xem khu vực, ghim mục tiêu, thu hoặc mở lại bản đồ nhỏ. Nếu đang đi tự động, chạm Dừng để lấy lại điều khiển. |
| H hoặc chọn một đồng đội | Xem Đồng hành, nhận lời mời và chọn thành viên. HP chỉ hiện khi có dữ liệu nhân vật cùng vùng. Nếu chưa thấy người đó, bảng ghi rõ đâu là vị trí gần nhất. |
| C hoặc I, nút phải trên tay cầm | Thực hiện việc gần nhất hoặc chọn trong danh sách. Nếu có ghim, ưu tiên hành động tương ứng. |
| J, Q E R F, Space, T | Đánh hoặc đỡ, bốn chiêu, lướt, bật hoặc tắt tự đánh. Chuột trái đánh, chuột phải ra chiêu mà lớp có từ đầu. Tay cầm: nút trái, L1 R1 R2 và nút trên, nút dưới, R3. Phím đã gán lại được giữ. |
| Select trên tay cầm | Mở các trang, L1 và R1 đổi nhóm. |
| Esc hoặc Đóng | Lùi một cấp. Khi không có bảng, Esc mở Trình đơn. Âm thanh nằm trong Trình đơn và vẫn có phím M. |
| Về trận | Đóng cả chồng bảng ngay. Thế giới tiếp diễn khi đọc. Động tác né hoặc đỡ do người chơi chủ động thực hiện. |

## Các quyết định triển khai

- HUD dùng chữ ngà, nền mực và màu trạng thái sẵn có của Hồn Kiếm. Hồn màu lam nhạt, đồng đội màu ngọc, nguy hiểm có chữ và dấu hình thoi. Tùy chọn đổi cảnh báo sang vàng vẫn có tác dụng. Ba chân dung lấy từ nhân vật của dự án.
- Bản đồ lấy vị trí, đường và mốc theo khu vực. Trong trận, thanh địch thường ưu tiên kẻ ở gần và giữ mục tiêu qua chênh lệch nhỏ. Đây là thông tin tham chiếu. Hai Hộ đăng theo thứ tự sinh của mã quái, mỗi thanh có HP riêng. Quỷ Môn giữ trạng thái lớp ấn và công của cá nhân.
- Bảng bên dịch khung hình để nhân vật nằm giữa phần sân còn thấy được. Màn dọc và trang tu luyện rộng dùng dải an toàn. Cảnh báo và HP nằm ngoài HUD đang khóa tương tác. Khi mất kết nối, chỉ báo HP chuyển sang trạng thái mất kết nối. Thông báo phần thưởng nhường chỗ cho nguy hiểm.
- So sánh trang bị dùng `craft` trên bản sao nhân vật và `resolveHero` cho cả hai bộ, kể cả cộng hưởng. Mở bảng không gửi lệnh thay đồ. Máy chủ vẫn kiểm tra mọi lệnh theo luật cũ.
- `SOLID` được dùng cho vùng tránh nhãn. Vị trí bảng được cập nhật khi đổi kích thước hoặc đổi phía. Danh sách vùng tránh được giữ lại giữa các lần đo. Không thay đổi giao thức, dữ liệu lưu, luật chiến đấu, UE5 hay cờ phát hành.

## Diện tích HUD ở Bến Đèn

So với mã gốc `12bd892`, cùng thiết lập High, góc rộng, cỡ chữ mặc định và một nhân vật được điều khiển, chưa vào tổ đội. Cộng diện tích hộp bao của các cụm HUD hiện trên màn hình rồi chia cho diện tích khung. Không tính bóng, tên vẽ trên cảnh, nền phủ hay nhân hai lần cụm cha và con. Đây là diện tích bố trí. Phần trong suốt vẫn được tính.

| Kích thước | Gốc | Hub II |
| --- | ---: | ---: |
| 1280 × 720 | 18,60% | 9,58% |
| 1440 × 900 | 13,23% | 9,03% |
| 1100 × 680 | 22,56% | 11,32% |
| 568 × 320 | 58,38% | 33,39% |
| 844 × 390 | 39,95% | 23,11% |
| 932 × 430 | 33,40% | 21,51% |
| 320 × 568 | 53,28% | 38,01% |
| 390 × 844 | 35,85% | 23,93% |

[Hộp bao trước](../../artifacts/hub-rollout/prior.log) · [Hộp bao sau](../../artifacts/hub-rollout/capture.log). Màn 430 × 932 có trong kiểm tra tương tác, không có cặp ảnh đối chiếu.

## Cách kiểm tra lại

Dùng Node 24, Chromium của Playwright và Docker cho PostgreSQL tạm. Chạy từng bài trình duyệt riêng. Máy bị quá tải có thể khiến thời gian chờ ghi dữ liệu vượt ngưỡng. Các phân nhóm dưới đây vẫn dùng cùng mã kiểm tra của dự án.

```sh
pnpm typecheck
pnpm exec vitest run tests/world --maxWorkers=2 --testTimeout=90000
pnpm build:world && pnpm build:world:web
node scripts/verify/world-hub.mjs
HK_HUB_DELAY=100 node scripts/verify/world-hub.mjs
node scripts/verify/world-hub-profile.mjs
node scripts/verify/world-layout.mjs
HK_FEATURES=realm,classes node scripts/verify/world-calling.mjs
HK_FEATURES=realm,classes HK_SCENES=dock,gate,lake node scripts/verify/world-scenes.mjs
for parts in foot,answers,large person,sword,fresh dock,lacking settings,rounds,taken
do
  HK_STILL=1 HK_PICTURES=none HK_PARTS=$parts node scripts/verify/world-pages.mjs
done
for part in calm keys pad warning
do
  HK_PARTS=$part node scripts/verify/world-access.mjs
done
HK_PARTS=turned node scripts/verify/world-mobile.mjs
HK_PARTS=trading,naming node scripts/verify/world-mobile.mjs
node scripts/verify/world-resume.mjs
```


## Kết quả và giới hạn

| Hạng mục | Đã đo | Chưa đo hoặc còn vướng |
| --- | --- | --- |
| Mã và build | TypeScript, build máy chủ và web đạt. [Vitest](../../artifacts/hub-rollout/worldtests.log) qua 883 bài. | 60 bài được đánh dấu bỏ qua trong cấu hình này. |
| HUD và bảng | [Chín cỡ màn](../../artifacts/hub-rollout/mainhub.log), 20 lượt mở và đóng bằng chuột xen kẽ phím trên desktop, thêm 20 lượt mở bằng chạm. [Phím gán lại](../../artifacts/hub-rollout/keys2.log), [tay cầm giả lập](../../artifacts/hub-rollout/pad2.log), giảm chuyển động và [nối lại](../../artifacts/hub-rollout/resumed.log) đã qua. | Chưa kiểm tra tay cầm vật lý, iOS và Android thật. |
| Hiển thị sát thương | Từ lúc WebSocket nhận gói cho tới khung hình đầu tiên có số HP mới và dấu mất HP tại bảng Trang bị là [16 ms](../../artifacts/hub-rollout/mainhub.log). Giữ luồng tin đến bằng bộ hẹn giờ 100 ms cho kết quả [111,9 ms](../../artifacts/hub-rollout/lag.log), gồm 11,2 ms sau khi giao tin cho ứng dụng. | Một mẫu cho mỗi chế độ ở 844 × 390. Chưa đo từng bảng hoặc độ trễ mạng ngoài thực tế. |
| Đồng hành và báo đòn | Nhận lời mời, [nhóm bốn người](../../artifacts/world-play/hub-team-844.jpg), chọn một người rồi kiểm tra khi người đó rời nhóm. [24 tình huống](../../artifacts/hub-rollout/danger.log) ở bốn hướng và sáu cỡ màn không có tin nhắn đè lên nhân vật hoặc điều khiển. Chữ có thể phủ tối đa 9,3% vùng báo đòn trong mẫu. | Thử bằng người chơi tự động. Chưa có kết quả nhận biết đồng đội nguy cấp trong 1 giây hoặc tìm dịch vụ trong 20 giây. |
| Màn nhỏ | [Xoay khi kéo cần và giả lập vùng khuyết](../../artifacts/hub-rollout/mobile.log) đạt. Thử [gõ tên bang, nhập giá và xoay máy giữa lúc mua](../../artifacts/hub-rollout/trading.log) đạt, hai lần chạm mua nhanh chỉ ghi một biên nhận. Đã thử các nhóm trang, kể cả [Chợ và thiếu nguyên liệu](../../artifacts/hub-rollout/markets.log), [đổi lớp](../../artifacts/hub-rollout/calling.log) và [các cảnh](../../artifacts/hub-rollout/scenes.log). | Một số lượt chạy đồng thời vượt thời gian chờ ghi dữ liệu. Các phần này đã được chạy lại theo nhóm nhỏ. Chưa kiểm tra toàn bộ các mức phóng chữ và tương phản trên mọi nền động của game. |
| Sân hồ | [15 lần đối chiếu](../../artifacts/hub-rollout/sameLake.log) trùng khớp về chữ, vị trí và kiểu hiển thị của màn đầu, cài đặt, kỷ lục, giao chiến và tạm dừng ở ba kích thước. | Dùng hàm kiểm kê từ `world-compare.mjs` với cùng hạt giống 321. Phép so sánh bỏ qua cảnh WebGL. Không đòi hỏi Hub mới trùng giao diện World cũ. |

### Chi phí hiển thị

Đo riêng [bản gốc](../../artifacts/hub-rollout/before.log) và [Hub II](../../artifacts/hub-rollout/after.log) bằng Chromium ở 1280 × 720 trong 10 giây, 601 khoảng khung hình mỗi lượt. Bến Đèn có một nhân vật được điều khiển và 11 nhân vật tự động. Tắt tự giảm chất lượng và dùng góc rộng. Đếm các lệnh vẽ WebGL ở các khung có vẽ. Lượt mất kết nối khi đưa nhân vật vào bến không được dùng.

| Chất lượng | Trước, p50 / p95 | Sau, p50 / p95 | Lệnh vẽ trước, p50 / p95 | Lệnh vẽ sau, p50 / p95 |
| --- | --- | --- | --- | --- |
| High | 16,7 / 16,8 ms | 16,7 / 16,7 ms | 388 / 388 | 388 / 388 |
| Low | 16,7 / 16,7 ms | 16,7 / 16,7 ms | 185 / 185 | 185 / 185 |

Kết quả nằm sát giới hạn 60 Hz của môi trường thử. Chênh lệch 0,1 ms không đủ để kết luận tốc độ tăng. Phép đếm WebGL không bao gồm chi phí ghép lớp chữ và các nút của trình duyệt.

### Chơi thử trong 5 phút

1. **Phút 1** · Đứng ở vòng đồng, xác định HP và tìm hướng tới lò rèn. Đo thời gian tìm đường riêng với thời gian đi.
2. **Phút 2** · Mở bản đồ, ghim Bia đá, thu bản đồ nhỏ rồi đi theo dấu. Nếu đã mở hành trình tự động, dùng Dừng và tự đổi hướng.
3. **Phút 3** · Mở Phổ, đọc thông tin đang đeo và dự kiến của một món. Đi qua Võ kỹ, chọn một mốc tu luyện rồi chọn HP tối đa trong Chỉ số. Thử Esc và Về trận.
4. **Phút 4** · Đến bãi có địch, mở Trang bị khi địch chuẩn bị đánh. Kiểm tra dấu trên đất, cảnh báo và HP. Thoát bảng bằng một lần chạm rồi lướt.
5. **Phút 5** · Nhận lời mời nếu có đồng đội. Chọn người ít HP nhất, thử xoay máy khi đang xem thông tin, trở về bến và mở Nhật ký. Khi chơi một mình, kiểm tra vị trí chân dung và đường quay lại sau khi xoay.
