# Một vòng

Gõ mọi lệnh từ gốc worktree, bằng Bash. `N` là số vòng. Ảnh nằm trong `artifacts/vfx/`, nơi git bỏ qua.

## 0. Bắt đầu

1. Đọc [MASTER.md](MASTER.md), [sổ](../../CHARACTER_VFX_LOOP_STATE.md), [GU-CHIEU.md](GU-CHIEU.md), `yeu-cau/chieu-q.md` và lời phê mới nhất.
2. `git fetch -q origin main`. Có bản mới thì `git merge origin/main`, rồi chạy `npx tsc --noEmit`.
3. Đặt bản so sánh vào đúng chỗ bắt đầu vòng này, sau bước ghép:

```bash
git -C artifacts/vfx/truoc switch -q --detach "$(git rev-parse HEAD)"
```

`artifacts/vfx/truoc` là bản trước vòng này. Đặt nó **sau** bước ghép để bản cũ và bản mới có cùng một nền. `artifacts/vfx/moc` là bản đầu của cả vòng lặp, `f7b9912f`, không bao giờ dời. Mất thư mục thì tạo lại bằng `git worktree add --detach <thư mục> <mã>`.

## 1. Chọn một mục tiêu

Lấy mục đầu hàng đợi, trừ khi có lời mới của chủ game. Viết vào sổ **trước khi sửa**: người chơi sẽ thấy gì khác, ở khung nào, đo bằng gì, và chiêu này gặp thường tới đâu.

Xem mẫu của chiêu đó trong [THAM-KHAO.md](THAM-KHAO.md). Chưa có mẫu thì tìm trên mạng theo cách ghi ở đó, rồi mới làm.

## 2. Nhìn bản hiện tại

```bash
node scripts/verify/vfx/chup.mjs --ra artifacts/vfx/vong/N/cu --goc artifacts/vfx/truoc --cong 5830 --chieu sword:cast
```

Ra 8 tờ cho mỗi chiêu (6 nếu Võ Đài không có chiêu đó): Thế Giới Mở, Tháp, Võ Đài, mỗi tờ 8 khung từ camera lúc chơi. Tên chiêu:

| Lớp | Chiêu |
|---|---|
| `sword` | `cuts` `narrow` `wide` `q` `cast` `wheel` `issen` `myriad` |
| `fist` | `cuts` `narrow` `wide` `q` `ward` `out` `quake` `thrust` `push` `whirl` |
| `seal` | `cuts` `q` `wind` `thunder` `stone`, thêm `_f` là Khai Trận; `gwind_f` `gthunder_f` `gstone_f` là Đại Trận; `qslash_f` `qpierce_f` `qcrush_f` là Điểm Tinh nối trận |

Cùng mã thì ra ảnh giống hệt, nên mọi khác biệt là do bạn. Chỉ so hai ảnh được chụp với **cùng danh sách `--chieu`**: chiêu đứng đầu danh sách bắt đầu muộn hơn 2 khung, nên mốc chụp có thể rơi ngay trước lúc trúng. Muốn xem chuyển động thì quay phim. `dinh.py` in các khung sáng vọt lên: đó phải là khung trúng, và tám mốc trong `nhip.mjs` phải có chúng.

```bash
node scripts/verify/vfx/mo.mjs artifacts/vfx/vong/N/phim sword male --only cast --port 5830 > artifacts/vfx/vong/N/phim.log
python scripts/verify/vfx/dinh.py artifacts/vfx/vong/N/phim.mp4
```

`thap.mjs` quay cảnh tương tự trong Tháp.

## 3. Làm

1. Chưa rõ vì sao xấu thì tắt từng lớp để tìm.
2. Thử nhanh hai hướng: một nhẹ, một mạnh. Nhìn ảnh rồi chọn.
3. Mỗi ý độc lập có một công tắc tạm trong mã để chấm riêng. Gỡ công tắc trước khi commit.
4. Sửa **cả hai bộ vẽ** nếu chiêu có ở cả hai. Bảng "Mã nằm ở đâu" ở trong sổ.

Chụp lại bản mới, cùng lệnh, khác `--ra` và `--cong`, không có `--goc`:

```bash
node scripts/verify/vfx/chup.mjs --ra artifacts/vfx/vong/N/moi --cong 5840 --chieu sword:cast
```

Chỉ dùng hai dãy cổng 5830 và 5840: lần đầu ở một cổng mới chậm gấp ba.

## 4. Tự soi trước khi xin phiếu

Mở ảnh và trả lời. Một câu "không" là quay lại bước 3.

- Khung sáng nhất có đúng là khung trúng không?
- Người, quái, dấu đỏ còn thấy ở mọi khung không?
- Có giống một game bất kỳ không? Nếu có thì nó thiếu chất của lớp.
- Cảnh 6 quái (`winter-male-5`) và người nữ có ổn không?

Rồi chạy, cùng lúc:

```bash
npx tsc --noEmit
npx vitest run --dir tests --maxWorkers 4 tests/layered.test.ts tests/effect-pools.test.ts tests/gpu-memory.test.ts tests/moon.test.ts tests/world/shine.test.ts tests/world/effects.test.ts tests/world/heavy.test.ts tests/world/arrays.test.ts tests/world/depths.test.ts tests/world/blows.test.ts tests/world/held-poses.test.ts tests/world/stillEffects.test.ts tests/world/fistEffects.test.ts tests/world/sealEffects.test.ts tests/world/swordEffects.test.ts
node scripts/verify/world-skills.mjs --cost --quality high,low --calling sword --port 5851
python scripts/verify/vfx/sang.py artifacts/vfx/vong/N phim
(cd scripts/ue5 && python -m unittest discover -s .)
```

Lệnh cuối chỉ cần khi sửa `src/render/vfx/`. Nó trượt nghĩa là bản máy tính ghim tệp đó: khai trong `scripts/ue5/render_source.py`, không sửa tay bản ghim.

Lệnh ấy **không chạy lõi C++**. Các bài `scripts/ue5/native/*.check.mjs` so số đo của trang web với lõi C++ và chỉ chạy trên CI, vì máy này không có trình biên dịch. Trước khi đẩy, tìm xem tệp vừa sửa có được bài nào gọi tới không: `grep -l "render/vfx/TÊN" scripts/ue5/native/*.check.mjs`. Nếu có và bản máy tính giữ cách cũ, ghi khác biệt đó vào bài bằng một hằng số có tên (vòng 18: `RAISED` trong `digits.check.mjs`).

## 5. Phán quyết

Theo [GIAM-KHAO.md](GIAM-KHAO.md). Không có phiếu thì không giữ.

- **Thắng:** giữ.
- **Suýt thắng:** sửa đúng điều giám khảo chê, chấm lại một lần.
- **Chỉ một phần thắng:** giữ phần đó.
- **Thua:** gỡ ra, ghi số phiếu và lý do vào "Đã thử rồi bỏ".

## 6. Ghi sổ

Một mục trong nhật ký của sổ: mục tiêu, đã đổi gì, phiếu từng cảnh, cặp thua nặng nhất, giá đo được, điều chưa kiểm, hai ảnh. Cập nhật điểm và hàng đợi. Điều nào đúng cho cả những vòng sau thì ghi vào "Đã học được" của [GU-CHIEU.md](GU-CHIEU.md).

Được phép commit thì một vòng thắng là một commit, lời tiếng Anh, theo giọng của kho.

## Mỗi 3 vòng

Một agent mới làm người phê, theo mẫu trong [GIAM-KHAO.md](GIAM-KHAO.md).

## Mỗi 5 vòng

1. So **hiệu ứng ban đầu với hiệu ứng nay trên cùng một nền**. Mặt đất Thế Giới Mở do `ban-do` đang làm dịu đi, nên so thẳng với `moc` thì giám khảo chấm cả mặt đất. Dùng `artifacts/vfx/moc-nen`: bản nay, với các tệp mà vòng lặp này đã sửa trả về `f7b9912f`.

```bash
git -C artifacts/vfx/moc-nen restore --staged --worktree .
git -C artifacts/vfx/moc-nen switch -q --detach "$(git rev-parse HEAD)"
git -C artifacts/vfx/moc-nen restore --source f7b9912f -- src/render/worldBlades.ts
```

   Thay `src/render/worldBlades.ts` bằng danh sách tệp hiệu ứng đã sửa, ghi trong sổ. Phiên khác cũng sửa một tệp trong đó thì ghi rõ vào báo cáo.

   Chụp 9 chiêu đại diện ở `moc-nen` và ở bản nay, rồi chấm mù: `sword:cuts,sword:cast,sword:wheel,fist:cuts,fist:quake,fist:push,seal:cuts,seal:stone,seal:gwind_f`.
2. Chạy đủ mọi bài kiểm tra, hai nửa cùng lúc, mỗi nửa 2 worker:

```bash
npx vitest run --dir tests --maxWorkers 2 --shard 1/2
npx vitest run --dir tests --maxWorkers 2 --shard 2/2
```

Chạy nền, vì mỗi nửa mất tới 17 phút. Đừng chụp ảnh hay đo giá trong lúc này. Máy tải nặng thì vài bài trượt vì quá giờ (`board`, `fist`, `shell`): chạy lại riêng từng tệp với `--testTimeout 90000 --hookTimeout 90000`, và chỉ coi là đạt khi lần đó đạt.

3. Báo cáo ngắn cho chủ game bằng tiếng Việt, hẹn 60 giây, chạy tiếp.
