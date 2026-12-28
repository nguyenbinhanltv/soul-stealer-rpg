# Bàn giao · Học từ TARAE và 12 mảng chuẩn MMORPG

**Lưu ngày 28/12/2026, nhánh `claude/gameplay-video-analysis-cbf569`.** Nhánh chỉ thêm tài liệu, chưa sửa dòng mã nào. Phiên trước dừng vì hết quota.

## Yêu cầu của chủ dự án

1. Tạo một master prompt để học từ video chơi thử TARAE, phân tích chi tiết các hạng mục và chỗ áp dụng được cho dự án.
2. Sau đó tập trung master prompt vào: **UI Hub, VFX, SFX, Animation, Lớp, Tài nguyên, Va chạm, Sự kiện, Tuyến, Trùm, Đồ, So sánh**, theo chuẩn MMORPG.
3. **Đồ họa giữ bản sắc riêng của dự án ban đầu.**

## Đọc theo thứ tự

| Tệp | Là gì | Tin tới đâu |
| --- | --- | --- |
| [tarae-master-prompt.md](tarae-master-prompt.md) | Prompt để dán vào phiên mới. Có bản sắc đã khóa, 12 mảng, hàng đợi T00–T13 | Bản đầu, **chưa ai phản biện hay chạy thử** |
| [area-surveys.md](area-surveys.md) | Khảo sát từng mảng: hiện trạng, chuẩn kèm nguồn, chỗ thiếu, nghiệm thu, đề xuất | Phần code đã phản biện 182 nhận định, xem mục Refutation. **Phần chuẩn MMORPG và nguồn web chưa phản biện** |
| [tarae-evidence.md](tarae-evidence.md) | 95 nhận định về video đã kiểm lại, và bài học đối chiếu với code | Số video đáng tin. Đường dẫn đọc ở `ac2364c` |
| [tarae-research.md](tarae-research.md) | Bản phân tích video cho người đọc | Mục 1–4 đã sửa theo số kiểm lại. Mục 5–10 viết trước khảo sát, khi khác nhau thì theo prompt |

## `main` đã đi trước

Mọi tệp trên đọc code ở `ac2364c`. Sau đó `main` nhận PR 234, xong đợt 3 của [kế hoạch lớp](classes.md): hoạt ảnh quyền, ba bộ quyền, màn chọn lớp có đánh thử, lời theo lớp. Vì vậy:

- **Đã lỗi thời:** không có màn chọn lớp, HUD Võ phu dùng lời của kiếm, Võ phu chưa có động tác riêng.
- **Đã tìm lại trên `main` và vẫn còn:** né hoàn hảo hiện chữ "ĐỠ" vì gói tin không có `amount` (`WorldView.drawFx`), đòn trúng của mình hắt ánh `HOSTILE_COLOR` (`WorldView.receive`), trận hai trùm chỉ đọc `foes[0]` (`World.tsx`), `setVolumes(0, …)` hai chỗ trong `WorldApp.ts`.
- **Chưa kiểm lại trên `main`:** mọi điều khác.

## Làm tiếp

1. Gộp `main` mới nhất vào nhánh này. Nhánh chỉ thêm năm tệp mới nên không dự kiến có xung đột.
2. Chạy prompt ở chế độ **KẾ HOẠCH** để có `tarae-plan.md`. Đây cũng là lần chạy thử đầu tiên của prompt.
3. Mở lại nguồn của các chuẩn có con số trong `area-surveys.md`, bỏ chuẩn nào nguồn không nói.
4. Bắt đầu từ **T00** (công tắc mức vùng) và **T01** (sửa màu, thanh hai trùm, chữ khi đánh khiên). Hai việc nhỏ, ít rủi ro.

## Chủ dự án cần quyết

| Câu hỏi | Mặc định đề xuất |
| --- | --- |
| Thay đổi cảm giác đánh có lên bản đang chạy ngay không? | Để sau công tắc, thử ở máy phát triển trước |
| Tài nguyên lớp có được coi là thanh thứ hai không? | Không thêm thanh. Dùng hồi chiêu, ô kiếm, vòng trận |
| Thua Quỷ Môn có được phần nhỏ không? | Có, bằng mức đến muộn hiện có: 20 XP, 4 tro |
| Bật nhạc ở thế giới mở không? | Có, kèm thanh âm lượng riêng. Không thấy tài liệu nào ghi lý do đang tắt |
| Thạch Vệ khó hơn thì dấu *không trúng đòn* cũ tính sao? | Giữ dấu cũ, ghi thêm phiên bản |

## Cẩn thận

- Merge vào `main` là tự triển khai lên K3s. Cờ `WORLD_FEATURES` gắn theo nhân vật nên không che được thay đổi cho quái chung.
- Không chạy `world-drain`, `world-load`, `world-limits`, `verify:world:recovery`.
- Chưa chạy bài thử, bản dựng hay máy chủ nào của repo trong phiên này. Các con số mô phỏng trong khảo sát không có kịch bản lưu lại, xem mục Not provable.
- Âm thanh của video được đo, chưa ai nghe.
- Video nằm trên máy chủ dự án, không có trong repo. YouTube `1MTbqojrRVw`.
