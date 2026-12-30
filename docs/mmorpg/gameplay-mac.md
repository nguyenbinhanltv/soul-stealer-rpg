# Hồn Kiếm · Tiếp tục gameplay trên Mac

## Ghép Hub II · 28/12/2026

Sau khi [#244](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/244) vào `main` ở `bb31f90`, giữ Hub II làm giao diện chung. Đồng đội ở xa, đòn sắp tới, hai thanh máu, pha Thạch Vệ và cổng dùng dữ liệu vùng thử. Bài kiểm Hub II tên `world-hub.mjs`, bài riêng vùng thử tên `world-area-hub.mjs`. Bản ghép đã biên dịch TypeScript, web và máy chủ. Theo quyết định gộp ngay, chưa chạy lại hồi quy trên Hub II. Các kết quả dưới đây thuộc mốc trước khi ghép Hub II.

## Tiếp nhận trên Mac · 28/12/2026

[PR #242](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/242) tích hợp gameplay đến `9d079a5`. [PR #243](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/243) dành cho công cụ và bản cập nhật tài liệu sau mốc đó. Đã nhận phần nghiên cứu từ #241 ở `76550f4`. Giữ nguyên `WORLD_FEATURES=realm,classes` và không bật `WORLD_AREA_PREVIEW` trên bản công khai. Xem kết quả mới nhất trong từng PR. Những ghi chú Windows phía dưới mô tả thời điểm bàn giao.

- Cả hai nhánh dùng chung mã game. Bộ kiểm tra UE5 nhận biết phần TypeScript dùng chung, vẫn kiểm nguồn sân hồ và so bốn đoạn shader sinh ra với bản phát hành. Mac qua 118 bài Python và 118 bài native. Không sửa mã Unreal.
- Khi người chơi chọn giảm chuyển động, thanh Tư thế cập nhật ngay. `world-access.mjs` kiểm cả lúc giá trị không đổi và 24 cảnh báo Thạch Vệ.
- `world-compare.mjs` vẫn theo dõi từng nhân vật thực sự bị thương, gục và hồi sinh. Sau đó cả hai bản nhận cùng một khung giao tranh đã ghi cho từng cách điều khiển. Kiểm riêng hai mức 80 và 20 trên 120 HP thay vì so màu ở hai mức máu khác nhau. Ghi mẫu từ `12bd892` trước rồi chạy bản mới, mở tối đa hai trang WebGL mỗi lượt. Cùng khớp 42/42 cảnh giao tranh ở mỗi cấu hình. Ngoài giao tranh, 168 màn mặc định và 852 màn `realm,classes` không có sai khác ngoài danh sách đã duyệt. Thuộc tính `combat` trong báo cáo lưu tick và máu của từng cảnh.

- Khi dừng máy chủ thử, Vite có thể thoát trước lúc hai vùng ghi xong. Đã tái hiện bằng cách giữ khóa ghi `world_region` trong PostgreSQL tạm. `verify:world` đóng kênh IPC, chờ tiến trình kết thúc thành công và kiểm khóa ghi đã nhả trước khi sao lưu. Phép so sau phục hồi vẫn kiểm toàn bộ bảng, nay báo tên bảng nếu lệch.

### Kiểm bổ sung trên Mac

- Hình nhân cách 2,52 m. Bấm lướt sớm 7 nhịp đã đưa người chơi ra sau cung đánh. Bài `feedback` chờ đến 6 nhịp và kiểm thêm hai tín hiệu của máy chủ. Ba lượt mặc định, ba lượt tắt vùng và ba lượt tắt tiếng đều qua. Không đổi cửa sổ né trong game.
- Bốn người ở Quỷ Môn, mức thấp, 844×390, 30 giây trên M4. Khi tắt vùng, gom các cụm đá cùng ô giảm lệnh vẽ p95 từ 85 xuống 75 (trần 80). Khung hình p95 17,4 ms, trung bình 60 FPS. Mức vừa 110/126. Đá che người vẫn có vật liệu mờ riêng. So hai cách vẽ tại cùng thời điểm trên máy thử ở 568×320 và 844×390 cho thấy sai khác nhỏ ở viền đá. Chưa đo điện thoại thật.
- WebKit 26.0 và Playwright 1.55.1 tương ứng qua `mobile` và `hub` khi bật `shore`. Bản 2413 và 2405 trên macOS 15.1 dừng ở chỗ cuộn với ô nhập liệu, tái hiện cả trên trang chỉ có một ô nhập. Chỉ dùng trình duyệt cũ trong thư mục thử riêng. Không thay gói của dự án.

- **Còn mở: nét Lưỡi rộng ở Bãi đông.** `pnpm verify:world:builds` không qua khi tắt vùng thử, từ khi có bốn chiêu. Với `--preview` thì qua khi bật mọi tính năng, không qua khi thêm `--without=stature`. Bài kiểm yêu cầu nét này nhanh hơn sau khi tính cả biên (hai sai số chuẩn), mà lợi thế thật nhỏ hơn biên đó. Bước 3e đã rút lực đẩy của nhát thứ ba, số đo và ba lối ra nằm ở [cân bằng](expansion-balance.md). Theo quyết định ngày 28/12, giữ +8% tầm quét và −5% sát thương ở mọi nơi, giữ nguyên ngưỡng kiểm. Chưa mở vùng thử hoặc cờ trang bị cho người chơi công khai.

## Mốc đã chốt

- Tiếp tục `codex/areas-merge`. Mốc mã là `581198e`, gộp `origin/codex/world-next` ở `5a1a7a0` và 12 mảng tới đúng `9d079a5`. Chủ dự án yêu cầu dành mọi commit 12 mảng sau mốc này cho PR riêng, kể cả `e2453e0`. Không lấy lại đầu nhánh 12 mảng.
- Nhánh 12 mảng đã tự gộp PR 239 ở `bd39795` trước khi bắt đầu phiên này. Vì vậy không còn 23 xung đột dự kiến. PR 240 chỉ thêm tài liệu và đã nằm trong mốc chốt. Lúc kiểm tra, main là `12bd892`. Đối chiếu lại main, deploy, PR và CI khi bắt đầu.
- Giữ Kiếm tu, Võ phu, Trận sư và CSDL phiên bản 5. Ký hiệu dùng chung đường vẽ SVG của game. Tắt `WORLD_AREA_PREVIEW` phải giữ hình và cách chơi của main. Chỉ kiểm trên dữ liệu giả. Không đổi cờ trang thật. Chủ dự án cho phép các bộ cờ có sẵn của bài thử, kể cả `all`, chỉ trong CSDL tạm và CI.
- Không chạy thử tải, kể cả `world-drain`, `world-load`, `world-limits` và nguyên bộ `verify:world:recovery`. Không bỏ hay nới bài thử. Không sửa mẫu nhân vật, trang phục hoặc worktree của phiên khác. Mọi thay đổi nhìn thấy được phải kiểm bằng ảnh chụp. Không đưa thông tin đăng nhập, mã mời, email, dữ liệu thật hay cấu hình cụm vào Git.

## Khởi động

Từ repo đã có trên Mac, chọn đường dẫn worktree chưa tồn tại. Nếu nhánh đã có trên máy thì xem `git worktree list` trước để tránh đụng công việc cũ.

```sh
git fetch origin
git worktree list
git -c core.autocrlf=false worktree add --track -b codex/areas-merge ../soul-stealer-rpg-areas-merge origin/codex/areas-merge
cd ../soul-stealer-rpg-areas-merge
node -v
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
docker info
```

Dùng Node 24, pnpm 9.15.9 và Docker. Tránh dùng biến môi trường của máy chủ thật. Mở [bàn giao](handoff.md), [trạng thái](implementation-status.md), [kế hoạch](tarae-plan.md) và [kết quả T02–T13](tarae-implementation.md). Tài liệu T01 đã cũ so với mã.

## Bằng chứng trên Windows

- Qua typecheck, assets:check, build thường, build:world, build:world:web và VITE_WORLD=1 pnpm build. Đã dựng lại sau khi chốt. Bản chốt thêm CSS phân tách ba dấu Quỷ Môn, bài chụp kiểm tra và tài liệu so với bce684c. Không đổi luật hoặc CSDL.
- Chạy Vitest đầy đủ với PostgreSQL 18 tạm, một worker. Lượt hai trước mốc SVG đạt 2.319/2.320. Ca `pays a helper once for each win, and starts a dropped dungeon afresh` trong `tests/world/runs.test.ts` vẫn vượt 5 giây khi chạy riêng trên Windows. Một lượt ổ D bận còn quá hạn khi nhập mô-đun ở quality.test.ts. Khi chuyển sang ổ C các ca quality đã qua. Không tăng timeout.
- `HK_LOAD_SECONDS=0 pnpm verify:world` qua 1.073/1.073 bài thế giới mở trên mã bce684c kèm bàn giao, cả trình duyệt và phục hồi 15 bảng. Script này vốn dùng 30 giây cho Vitest. Bài restore mở dữ liệu mới bằng cả e4ded6d và sau đó 12bd892, không lệch hay thiếu dòng. Stall, payment, recovery đều qua riêng. Windows dùng bộ nạp ngoài Git thay Docker bằng PostgreSQL 18 cục bộ, Chromium có sẵn và cách quản lý tiến trình Windows. Trên Mac chạy lại bằng fixture gốc.
- Khi tắt thử nghiệm, 10.800 khung nhị phân trùng từng byte với e4ded6d, ba lớp × sáu cảnh × 600 khung. Đây là so máy chủ. Vẫn phải kiểm ảnh. Log, ảnh và bộ nạp Windows không đưa vào Git.
- Qua 26 bài trình duyệt riêng lẻ, theo tên sau tiền tố `scripts/verify/world-` và trước đuôi `.mjs`. Gồm title, layout, bamboo, journey, gate, guide, boarding, path, salute, loadout, mobile, realms, craft, pets, identity, hunt, runs, guild, versus, war, market, teaching, arts, depth, heritage và looks. Hành trình phục hồi sau 183 lần lưu.

**Kết quả cuối trước khi dừng Windows.** Bài compare mặc định với `12bd892` khớp 168/168 màn hình thường, khác 3/36 màn hình giao tranh ở `fight-390`, `fight-568`, `fight-844`. Ảnh ngang 568 có 80/120 HP ở bản phát hành và 20/120 ở bản gộp nên màu chữ và thanh máu khác. Chưa biết vì sao hai lần chụp khác HP. Kiểm lại cùng trạng thái và nhịp, không nới phép so. Chưa chạy lượt `HK_FEATURES=realm,classes`. Đã dừng hàng đợi và cả hai PostgreSQL tạm.

## Danh sách kiểm tra lúc bàn giao từ Windows

1. Chạy lại trên bản chốt. Dùng CSDL PostgreSQL tạm riêng cho `WORLD_TEST_DB` khi chạy `VITEST_MAX_WORKERS=1 pnpm test`. Chỉ đặt biến này cho lượt Vitest. Chạy typecheck, assets và các bản build như trên, `HK_LOAD_SECONDS=0 pnpm verify:world`, `pnpm verify:world:restore`, rồi lần lượt ba script stall, payment và recovery. Không gọi trọn bộ recovery.
2. Chạy lại `world-resume.mjs` vì tay cầm giả lập không mở bản đồ trong 5 giây. `world-pages.mjs` trượt phần rounds vòng 14 bước 0 khi mất tiêu điểm. `world-access.mjs` trượt phần warning vì clip-path của intent__blade còn chuyển động khi giảm chuyển động. Đối chiếu với main. Không bỏ điều kiện kiểm. Có thể dùng HK_PARTS để chẩn đoán rồi chạy đủ từng tệp.
3. Chạy từng bài trình duyệt lần lượt. Chạy lại compare với bản phát hành và xem ảnh. Tiếp theo là calling, fist, seal, bouts, scenes, fights. Chạy thêm title, layout, calling, fist, seal, compare với `HK_FEATURES=realm,classes`. Không bật thử nghiệm vùng trong lượt so main. Trên máy thử, kiểm thêm switch, shelves, feedback, music, walk cả mặc định và --off, feedback --muted, switch --none và --realm, field, gate-field, gear, hub, trails, warden, vfx và weak. Xem ảnh Quỷ Môn trên hai cỡ ngang.
4. Gộp #242 trước, #243 sau khi từng PR đạt kiểm tra và CI xanh. Gộp vào main sẽ tự phát hành. Không đẩy thẳng hoặc đẩy đè lên main. Không lấy dữ liệu thật để thử.
5. Sau PR mới làm các mục 3, 5, 6 trong [bàn giao](handoff.md), rồi các phần còn mở T02–T13. E13 giữ 5 phút và đồng bộ tài liệu. E12 giữ Nhẹ chân chuyên né, ghi rõ khi chọn. E09 bỏ yêu cầu trao lại nhân vật khi mất Google trong giai đoạn thử nội bộ, giữ đăng nhập và dữ liệu hiện có. Thêm bộ `realm,classes` vào vòng mở bản cũ của world-restore bên cạnh bộ rỗng và all. Ba lỗi hiếm nằm ở [cuối đợt rà](implementation-status.md#rà-độc-lập-trước-khi-lên-bản-thật-2812).
