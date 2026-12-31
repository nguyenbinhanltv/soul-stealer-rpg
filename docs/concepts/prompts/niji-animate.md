# 10 prompt Niji Animate cho Võ phu và Trận sư

Quay 10 video tham chiếu, rồi đưa qua MediaPipe và Blender để dựng động tác. Ảnh mẫu chụp thẳng từ model trong game. Có model mới thì chụp lại bằng [script ở mục 3](#3-chụp-ảnh-mẫu-từ-model-mới).

**Thử ba prompt trước:** `vp-don`, `vp-r`, `ts-don`. Ba video này qua được MediaPipe thì mới làm tiếp.

## 1. Ảnh mẫu

| `vo-phu-the-thu` | `vo-phu-di` | `vo-phu-chay` | `tran-su-the-thu` |
|---|---|---|---|
| ![Võ phu đứng thủ](../niji/vo-phu-the-thu.jpg) | ![Võ phu đang bước](../niji/vo-phu-di.jpg) | ![Võ phu đang chạy](../niji/vo-phu-chay.jpg) | ![Trận sư đứng thủ](../niji/tran-su-the-thu.jpg) |

- Người quay chéo 45° sang phải và có khoảng trống phía trước, để cú đấm không đâm vào ống kính.
- Cây bút của Trận sư đổi thành gậy tre trơn, vì ngòi bút dễ khiến Niji vẽ thêm mực. Bút thật gắn lại trong Blender.

## 2. 10 prompt

1. Tải ảnh mẫu lên Niji, chọn Animate, dán prompt. Nếu ô nhập không nhận phần đuôi `--…` thì xóa phần đó và bấm nút tương ứng: Low Motion, Raw, và Loop nếu có `--loop`.
2. Chọn video có người liền nét, đủ hai bàn chân, máy không trôi.
3. Tải bằng **Download Original**, đặt tên theo mã, ví dụ `vp-don.mp4`.

| Tên động tác | Prompt copy-paste | Lưu ý frame/nhịp |
|---|---|---|
| **Võ phu · ba đòn**<br>`vp-don` | `The fighter throws a left punch, then a right punch, then steps in and pushes both palms forward, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh `vo-phu-the-thu`. `slash_1` 22 f trúng f7 · `slash_2` 22 f trúng f7 · `slash_3` 30 f trúng f10. **Thử đầu tiên** |
| **Võ phu · Q Song Kình**<br>`vp-q` | `The fighter glides in low, pushes out his left palm, then throws one right punch, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh `vo-phu-the-thu`. `rush` 30 f: lướt f0–11, trúng f12 và f22 |
| **Võ phu · E Hộ Thể**<br>`vp-e` | `The fighter crosses his forearms in front of his chest, pauses, then drives both arms forward, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh `vo-phu-the-thu`. `ward` 24 f, khiên lên f8 · `ward_out` 24 f trúng f8. Đoạn dừng dùng cho `ward_hold` 96 f |
| **Võ phu · R Địa Chấn**<br>`vp-r` | `The fighter raises his right fist overhead, then drops into a deep crouch, fist to the floor, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh `vo-phu-the-thu`. `quake` 54 f: tay cao f18, chạm đất f24. **Thử đầu tiên** |
| **Trận sư · ba đòn**<br>`ts-don` | `The woman sweeps the staff level to her left, brings it down from overhead, then thrusts its tip forward, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh `tran-su-the-thu`. `slash_1` 24 f trúng f8 · `slash_2` 24 f trúng f8 · `slash_3` 31 f trúng f11. **Thử đầu tiên** |
| **Trận sư · Q Di Trận**<br>`ts-q` | `The woman glides one long step forward, then crouches and presses her left palm to the floor, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh `tran-su-the-thu`. `shift` 28 f: bay f3–11, tay chạm đất f16 |
| **Trận sư · E Bày Trận**<br>`ts-e` | `The woman sweeps the staff low in a half circle, then rises and pushes her left palm forward, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh `tran-su-the-thu`. `inscribe` 30 f: quét f0–14, vành khép f24 |
| **Trận sư · R Đại Trận**<br>`ts-r` | `The woman circles the staff overhead, spins one low full turn, then rises pointing her left hand up, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh `tran-su-the-thu`. `grand` 60 f: vòng f0–12, xoay f12–28, trúng f32 |
| **Đi bộ, dùng chung**<br>`di` | `The fighter walks on the spot, heel to toe, arms relaxed, steps even. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --loop --motion low --raw` | Ảnh `vo-phu-di`. `walk` 60 f, lặp. Cắt một chu kỳ hai bước |
| **Chạy, dùng chung**<br>`chay` | `The fighter runs on the spot, long strides, fists pumping, torso leaning forward. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --loop --motion low --raw` | Ảnh `vo-phu-chay`. `run` 38 f, lặp. Dùng luôn cho `sprint` 30 f, chúi thêm |

`24 f trúng f8` là độ dài và khung trúng trong game, ở 60 khung/giây. Video chậm hơn nhiều, nên vào Blender thì nén lại cho khớp. Video ba đòn thì cắt ở chỗ dáng dừng giữa các đòn.

**Khi video chưa đúng**

- Người gần như đứng im: đổi `--motion low` thành `--motion high`, rồi bỏ các video có máy quay trôi.
- Thiếu nhịp cuối: xóa phần từ chữ `then` cuối cùng và quay lại. Nhịp còn thiếu quay riêng, bắt đầu từ khung cuối của video đó:

```bash
ffmpeg -sseof -0.2 -i vp-don.mp4 -update 1 -q:v 1 khung-cuoi.png
```

**Chi phí.** Chạy mỗi prompt một lượt SD hết khoảng 80 phút GPU với 4 video, hoặc 20 phút nếu thêm `--bs 1`.

## 3. Chụp ảnh mẫu từ model mới

Cần Blender 5. Chạy từ thư mục gốc của repo. Trên Windows thay `blender` bằng đường dẫn tới `blender.exe`.

Model đã có clip:

```bash
blender -b --factory-startup -P scripts/niji/shot.py -- --model public/assets/vophu.glb --out docs/concepts/niji/vo-phu --hide vophu_sun,vophu_mist --shot the-thu=stance:0 --shot di=walk:0.5 --shot chay=run:0.25
```

```bash
blender -b --factory-startup -P scripts/niji/shot.py -- --model public/assets/transu.glb --out docs/concepts/niji/tran-su --hide transu_sun,transu_mist --staff transu_reed --shot the-thu=stance:0
```

Model mới chưa có clip, `.glb` hoặc `.vrm`, thì mượn dáng của model cũ:

```bash
blender -b --factory-startup -P scripts/niji/shot.py -- --model duong-dan/model-moi.vrm --pose-from public/assets/vophu.glb --out docs/concepts/niji/vo-phu --shot the-thu=stance:0 --shot di=walk:0.5 --shot chay=run:0.25
```

| Tùy chọn | Dùng khi |
|---|---|
| `--hide a,b` | Model chứa nhiều bộ đồ hoặc vũ khí chồng lên nhau. Script in tên các mesh khi chạy |
| `--staff tên_mesh` | Đổi cây bút thành gậy trơn. Cần model có cây bút là một mesh riêng |
| `--turn 180` | Ảnh ra lưng nhân vật |
| `--room 0.8` | Cần thêm khoảng trống phía trước |

Mượn dáng cần xương đặt tên như model trong game hoặc theo chuẩn VRM. Vạt áo và váy không tự chạy theo chân, nên xem lại ảnh trước khi dùng.

## 4. Chạy MediaPipe và Blender

Cài một lần trên mỗi máy:

```bash
python3.12 -m venv ~/.venvs/mocap
```

```bash
~/.venvs/mocap/bin/pip install mediapipe==1.5.0 scipy pillow
```

```bash
curl -L -o ~/.venvs/pose_landmarker_heavy.task https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task
```

Trên Windows, `python3.12` đổi thành `py -3.12`, và `~/.venvs/mocap/bin/` đổi thành `%USERPROFILE%\.venvs\mocap\Scripts\`.

Chạy từ thư mục `aaa-studio`, mỗi video ba bước, thư mục kết quả phải là thư mục mới:

```bash
S=.agents/skills/aaa-combat-animation/scripts
~/.venvs/mocap/bin/python $S/video_mocap.py estimate estimate.json work/mocap/vp-don/est
~/.venvs/mocap/bin/python $S/video_mocap.py clean clean.json work/mocap/vp-don/clean
blender -b --factory-startup --disable-autoexec --python-exit-code 11 -P $S/mocap_blender.py -- retarget retarget.json work/mocap/vp-don/out
```

`estimate.json`, đường dẫn ghi đầy đủ, không dùng `~`:

```json
{"source": "<đường dẫn>/vp-don.mp4", "model": "<thư mục home>/.venvs/pose_landmarker_heavy.task", "max_seconds": 20}
```

`clean.json`. Riêng `di` và `chay` thì đổi `root` thành `inplace`:

```json
{"landmarks": "<thư mục est>/landmarks.json", "root": "screen", "hfov_deg": 30, "yaw_deg": -45, "max_torso_tilt_deg": null}
```

`retarget.json` cho model trong game. Trận sư thì đổi `vophu` thành `transu`. Model mới có tên xương khác thì phải sửa `map`:

```json
{"import": "<repo game>/public/assets/vophu.glb", "motion": "<thư mục clean>/motion.json", "action": "Mocap_vp_don", "map": {"pelvis": "hips", "spine": ["spine", "ribs", "chest"], "neck": "neck", "head": "head", "clavicle.L": "collar_L", "upperarm.L": "upper_arm_L", "forearm.L": "lower_arm_L", "hand.L": "hand_L", "index.L": "index_1_L", "little.L": "little_1_L", "thigh.L": "thigh_L", "shin.L": "shin_L", "foot.L": "foot_L", "toe.L": "toes_L", "clavicle.R": "collar_R", "upperarm.R": "upper_arm_R", "forearm.R": "lower_arm_R", "hand.R": "hand_R", "index.R": "index_1_R", "little.R": "little_1_R", "thigh.R": "thigh_R", "shin.R": "shin_R", "foot.R": "foot_R", "toe.R": "toes_R"}}
```

Xem hết `overlay.mp4` trước khi dùng. Tay chân trái phải là màu vàng ở mọi khung. Chấm đỏ là điểm máy đoán, cần key tay.

## 5. Phần không quay

- **Kiếm Sĩ và các động tác khác** (đỡ, trúng đòn, ngã, gục, xoay người, các dạng đòn 3) giữ clip hiện có trong game.
- **Võ phu F** ghép từ `vp-don`: hai quyền hạ thấp hông, trúng f10 và f18, rồi đòn kết trúng f26.
- Cần quay thêm thì lấy prompt từ các bản trước trong lịch sử git: 32 prompt ở `d7349445`, 81 prompt ở `5b945fa6`.

```bash
git show d7349445:docs/concepts/prompts/niji-animate.md
```

## 6. Đã thử và chưa thử

- **Chưa chạy prompt nào trên Niji.** Câu ba nhịp (`vp-don`, `vp-q`, `ts-don`, `ts-r`) dễ bị thiếu nhịp nhất.
- **Đã thử MediaPipe** với bốn ảnh mẫu và bốn video dựng từ model trong game. Mức lệch dưới đây tính cho người chân dài 90 cm:

| Video thử | Khung bắt được người | Khớp lệch trung bình | Phải key tay |
|---|---|---|---|
| Võ phu `slash_1` | 72/72 | 7–22 cm | Đoạn giữ tay duỗi |
| Võ phu `quake` | 96/96 | 8–18 cm | Tay trái khuất sau lưng, lúc hai chân rời đất |
| Trận sư ba đòn | 96/96 | 8–26 cm | Tay trái bị thân và tay phải che ở hơn nửa video |
| Trận sư `grand` | 88/88 | 8–24 cm | Lúc xoay lưng về máy |

- Mức lệch này đủ để lấy dáng và nhịp, chưa đủ làm clip hoàn chỉnh. MediaPipe không bắt ngón tay, cột sống giữa và vũ khí.
- **Đường vào game:** clip hiện được dựng từ `scripts/{vophu,transu}/clips.mjs`, chưa có bước nhập động tác từ Blender. Trước mắt dùng kết quả làm mẫu để chỉnh key trong các tệp đó, hoặc phải làm thêm bước nhập.
- Tham số Animate lấy từ [tài liệu video của Midjourney](https://docs.midjourney.com/docs/video), cập nhật 11/12/2026.
