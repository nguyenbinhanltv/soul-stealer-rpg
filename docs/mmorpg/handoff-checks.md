# Hồn Kiếm · Phần chờ duyệt sau #242 và #243

[#245](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/245), lúc viết còn là bản nháp, đã merge ngày 28/12/2026. Nó đã nhận `main` đến [`1c3b972`](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/1c3b972dbc1b0bb40c055b9d07ff2326137f0dc0). [#246](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/246) đã sửa riêng biểu tượng mốc hồn của Hub II trên `main`.

Các số đo dưới đây lấy trên Mac **trước khi ghép Hub II** với PostgreSQL tạm và nhân vật giả. Đã dừng kiểm thủ công khi chốt gộp hai PR. Không coi kết quả cũ là xác nhận giao diện mới. Xem [thống kê theo mã](implementation-status.md) và [bằng chứng tích hợp](tarae-handoff.md).

## Phạm vi và kết quả

| Mục | Thay đổi trên nhánh | Phần đã quan sát trước khi ghép |
| --- | --- | --- |
| E09 | Giữ đăng nhập Google, đường khách, liên kết và dữ liệu. Chưa có quy trình trao lại nhân vật khi mất Google. | Chỉ xét phạm vi thử nội bộ. |
| E12 | Nhẹ chân giảm thời gian hồi lướt 0,15 giây khi né chuẩn, đổi 5 HP tối đa. Không tăng khả năng đỡ. Lưỡi rộng tăng 8% tầm quét. Nhát quét trúng từ ba địch thì +3% sát thương, ít hơn thì −5%. | Lưỡi rộng đạt ở cả bốn cấu hình, bật và tắt vùng thử, có và không có `stature`: bãi đông nhanh hơn 1,0–1,3% ±0,2 (400 hạt giống). Nhẹ chân còn vượt giới hạn 1 điểm máu khi thêm `--without=stature` (1,0 và 1,1), **chờ chủ dự án quyết** có đổi 5 HP thành 4 không. [Số đo](expansion-balance.md#luoi-rong). |
| E13 | Hồi điểm nghề theo tài khoản sau 300 giây. | Chưa hồi ở giây 90 và ngay trước 300, hồi đúng khi đủ 300 giây. |
| E08 | Buổi 10 phút ghim mục tiêu tu vi từ đầu buổi, giữ tiến độ khi mở lại. Chỉ gán độ dài buổi lưu theo kiểu cũ cho nhân vật đầu tiên hợp lệ. | Mô phỏng 20 nhân vật, mỗi người 365 buổi. Không tăng tu vi hay vật phẩm. Chưa có đánh giá của người chơi. |

Trong 7.300 buổi, 4.254 buổi chưa mở mốc dài hạn mới. Chuỗi dài nhất theo nhân vật có trung vị 8, p90 là 10, tối đa 12. Có mục tiêu săn trong 4.746 buổi, đạt 4.705 lần. Trong 4.254 buổi chưa mở mốc, 3.330 buổi vẫn đạt mục tiêu săn. Còn 924 buổi thiếu cả hai, chuỗi dài nhất là 5. Đây là hai phép đếm riêng trong [world-years](../../scripts/verify/world-years.mjs).

## Các lỗi được sửa riêng

Đọc [tình huống gốc](flag-review.md) để đối chiếu từng mã. Các thay đổi ở bảng này đã vào `main` cùng #245.

| Mã | Kết quả mong đợi sau sửa |
| --- | --- |
| 01 | Người nhận phải còn là phó bang khi chuyển quyền hoặc bầu lại. |
| 02 | Lần thuần Hươu tuyết thành công đầu tiên tiêu đúng một dây cương. Đối soát tính cả lịch sử trước kỳ, không tính lại khi phát lại lệnh hoặc chọn lại hươu. Vẫn phát hiện sửa kho trái phép. |
| 03 | Kiểm lại tư cách, thời hạn 72 giờ và đúng bang khi vào giữ đèn hoặc thay người. |
| 04 | Chấm gom và chia kiếm lúc phóng, kể cả khi một kiếm chạm trong cùng nhịp. Đã xét cự ly 7 m, 0,92 m và 0,4 m. |
| 05–06 | Chỉ hoàn thành lời hẹn Kiếm tu khi đủ điều kiện. Thử sở trường ở lớp khác giữ lại lựa chọn đang thử. |
| 07 | Vé đò tạm chỉ mang thời gian cho đúng bạn đường còn được chọn. Đổi bạn đường thì bỏ thời gian trên vé. |
| 08 | Người chủ động chặn chịu thua bất kể vị trí. Đề xuất hủy trận, không thưởng khi nhiều người cùng chặn trong một nhịp. Mới kiểm ở mô phỏng. |

Các lượt PostgreSQL có 109 ca bang và sổ kho, 80 ca giữ đèn và đấu, 247 ca ở lượt kiểm rộng. Các nhóm có ca trùng. Sau khi tạm dừng tiến trình cục bộ, máy chủ có thêm một nhịp nhận phản hồi đang chờ trước khi báo quá hạn. Giới hạn 5 giây của vùng và 10 giây của ghi dữ liệu vẫn áp dụng. Khi mất hai lời chào liên tiếp, máy chủ nhận lại mã phiên đang chờ cho đến khi xác nhận, đổi quyền điều khiển hoặc thu hồi. [Bài tạm dừng](../../scripts/verify/world-pause.mjs) chỉ dùng tiến trình thử do chính nó tạo.

## Khôi phục E02/T16

Đã khôi phục 15 bảng trên cùng máy và mở lại bằng `12bd892` với cờ rỗng, `realm,classes` và `all`. Kết quả gồm ba lần mở lại, không thiếu bản ghi, chênh lệch bằng 0. Lượt nhập mẫu, sao lưu và phục hồi cục bộ mất 4.817 ms. Đã từ chối mẫu bị sửa, thông tin phiên còn hiệu lực và chuỗi đối chiếu sai định dạng. **Chưa có bằng chứng khôi phục bản sao lưu ngoài nút.**

Ở lượt CI của PR chạy tới bước khôi phục, [mã xuất mẫu](../../scripts/verify/world-restore-fixture.mjs) ghi duy nhất dữ liệu tạo cho nhân vật Gió và vị trí hai bộ đếm. Không dùng dữ liệu người chơi. Đã vô hiệu hóa phiên và bỏ thông tin khôi phục trước khi xuất.

Khi tiếp tục diễn tập trên máy khác, dùng cùng phiên bản mã, môi trường PostgreSQL tạm và gói `world-check` từ lượt CI tin cậy. Lấy `RUN_ID` từ GitHub Actions và `SHA256` gồm 64 ký tự hex thường từ dòng `Disposable recovery fixture SHA-256` của chính lượt đó.

```sh
gh run download "$RUN_ID" -n world-check -D artifacts/from-ci
node scripts/verify/world-restore.mjs --from-fixture artifacts/from-ci/restore-fixture.json "$SHA256"
```

Đối chiếu nguồn, đích, số bản ghi, số dư, biên nhận và đồ ký gửi. Di chuyển mẫu giả giữa hai máy chỉ kiểm được khả năng đọc dữ liệu. E02/T16 còn cần quy trình sao lưu độc lập, nơi lưu và phục hồi khi mất nút.

## Phần chưa nghiệm thu

Từ 30–31/12/2026: E02 không còn chờ sao lưu vì chủ dự án quyết không cần sao lưu ngoài máy chủ, chủ dự án đã thử điện thoại thật và chơi thử, sức chứa (E33) để đo sau, và các nhóm đã mở theo [bàn giao](handoff.md). Hai gạch dưới đây giữ tình trạng lúc 28/12, dòng `WORLD_FEATURES=realm,classes` không còn đúng.

- Đã đặt cảnh báo đội dưới thanh máu của Hub II. Lượt yêu cầu chữ không chạm nền cảnh báo đã dừng giữa chừng. Còn kiểm giao diện trên nền mới ở 568×320 và 844×390 cho cảnh báo, nhãn đồ, đăng nhập và mục tiêu 10 phút sau khi mở lại. Chưa chạy lại ma trận độ trễ 8 × 200.
- E08, E18, E21, E26, E32 và V04 cần người chơi. E27 còn bốn thiết bị thật. E23–24 cần người trực và kiểm duyệt. E31 cần nơi nhận cảnh báo.
- Giữ `WORLD_FEATURES=realm,classes`, để trống `WORLD_AREA_PREVIEW`. T14/E33 vẫn tạm dừng. E34 chờ E21, E27 và E33 trước khi xét raid tám người và chiến bang 4v4.
