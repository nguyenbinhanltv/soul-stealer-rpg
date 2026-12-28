# Hồ sơ nghiên cứu video TARAE

Mọi thứ cần để làm tiếp trên máy khác. Ảnh cắt từ video **không nằm trong repo này**, vì repo công khai và hình thuộc về nhà làm TARAE. Công cụ dưới đây dựng lại toàn bộ ảnh từ video của bạn.

**Việc triển khai nằm ở nhánh `codex/mmorpg-areas`**, sau công tắc `WORLD_AREA_PREVIEW`. Các tệp `docs/mmorpg/tarae-*.md` ở nhánh đó mới hơn bản trên `main`. Muốn làm tiếp thì bắt đầu từ `docs/mmorpg/tarae-handoff.md` của nhánh đó.

## Dựng lại ảnh

Cần Python 3 có Pillow (`pip install pillow`), `ffmpeg` trong PATH, và tệp video *TARAE: The Unbound* dài 51:37, mã YouTube `1MTbqojrRVw`. Đặt thư mục ảnh **ngoài repo**.

```powershell
python docs/mmorpg/tarae/frames.py D:\video\tarae.mp4 D:\tarae-frames
```

| Muốn xem | Thêm vào cuối lệnh |
| --- | --- |
| Tất cả: 39 cảnh và 10 trang tổng quan, khoảng 24 MB | không cần gì |
| Một nhóm cảnh | `--only boss`. Các nhóm: `hit`, `dodge`, `class`, `ready`, `foe`, `warn`, `boss`, `event`, `route`, `hud`, `loot`, `overview` |
| Một thời điểm bất kỳ | `--at 9:36.4 0.3 60`, tức là bắt đầu, số giây, số khung mỗi giây |

Mỗi ô ảnh có ghi giờ trong video. [scenes.txt](scenes.txt) nói cần nhìn gì ở từng cảnh. Thêm cảnh mới thì thêm một dòng vào đó.

## Đọc gì

Bắt đầu từ [bản phân tích](../tarae-research.md) và [master prompt](../tarae-master-prompt.md). Các ghi chú dưới đây là lượt xem đầu, bằng tiếng Anh, chi tiết hơn nhiều.

**Khi con số khác nhau, [tarae-evidence.md](../tarae-evidence.md) thắng.** Lượt kiểm lại 95 nhận định trong bản phân tích đã sửa 60. Ghi chú gốc vẫn để nguyên.

| Ghi chú | Nội dung |
| --- | --- |
| [c1-samurai](notes/c1-samurai.md) · [c2-fengshui](notes/c2-fengshui.md) · [c3-gapsa](notes/c3-gapsa.md) · [c4-tugwi](notes/c4-tugwi.md) | Từng lớp: chiêu, nhịp, tài nguyên, từng trận theo phút |
| [b-bosses](notes/b-bosses.md) | Hai trùm, mỗi trùm bốn lượt đánh |
| [e-encounters](notes/e-encounters.md) | Quái, sự kiện, đường đi |
| [u-interface](notes/u-interface.md) | HUD, bảng, đồ rơi, chỉ số |
| [a-art](notes/a-art.md) | Camera, ánh sáng, cảnh, hiệu ứng, độ rõ |
| [s-sound](notes/s-sound.md) | Âm thanh. Đo bằng máy, chưa ai nghe |
| [w-sources](notes/w-sources.md) | Bài báo và nguồn công khai về TARAE |
| [p-combat](notes/p-combat.md) · [p-enemies](notes/p-enemies.md) · [p-world](notes/p-world.md) · [p-render](notes/p-render.md) · [p-interface](notes/p-interface.md) · [p-limits](notes/p-limits.md) | Hồn Kiếm ở `ac2364c`, trước PR 234. Nhiều chỗ đã cũ, mở lại code trước khi tin |

## Dùng ảnh thế nào

Ảnh để hiểu **nhịp, độ rõ và cách báo đòn**. Không chép hình, màu, tên hay hoa văn sang Hồn Kiếm, và không đưa ảnh vào `public/` hay `docs/images/`. Bản sắc gốc nằm ở mục 2 của master prompt.
