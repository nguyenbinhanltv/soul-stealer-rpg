# Prompt Niji Animate cho ba nhân vật

32 prompt ngắn để quay video tham chiếu, rồi đưa qua MediaPipe và Blender. **Mỗi prompt là một chiêu trọn vẹn**, nên có câu gồm hai hoặc ba nhịp liền nhau. Bản tách từng nhịp, 81 prompt, nằm trong lịch sử git ở `5b945fa6`.

| Phần | Số prompt | Ảnh khởi đầu |
|---|---|---|
| [Dùng chung cho cả ba](#3-dùng-chung-cho-cả-ba) | 6 | VP-G, VP-W, VP-R |
| [Võ phu](#4-võ-phu) | 9 | VP-G |
| [Trận sư](#5-trận-sư) | 8 | TS-G |
| [Kiếm Sĩ](#6-kiếm-sĩ) | 9 | KS-G, KS-I |

**Thử ba prompt trước:** Võ phu "Đòn 1 và 2", Võ phu "R Địa Chấn", Trận sư "Đòn 1 và 2". Chỉ cần hai ảnh VP-G và TS-G. Ba video này qua được MediaPipe thì mới làm tiếp.

## 1. Cách dùng

1. Tạo ảnh khởi đầu ở mục 2. Prompt không ghi tên ảnh thì dùng ảnh `-G` của nhân vật đó.
2. Mở ảnh, chọn Animate, dán prompt. Nếu ô nhập không nhận phần đuôi `--…` thì xóa phần đó và bấm nút tương ứng: Low Motion, Raw, và Loop nếu có `--loop`.
3. Chọn video có người liền nét, đủ hai bàn chân, máy không trôi. Tải bằng **Download Original**.

**Khi video chưa đúng**

- Người gần như đứng im: đổi `--motion low` thành `--motion high`, rồi bỏ các video có máy quay trôi.
- Thiếu nhịp sau: xóa phần từ chữ `then` và quay nhịp đầu trước. Sau đó lấy khung cuối làm ảnh khởi đầu để quay nhịp còn lại:

```bash
ffmpeg -sseof -0.2 -i nhip-dau.mp4 -update 1 -q:v 1 khung-cuoi.png
```

**Đọc cột lưu ý**

- `24 f, trúng f8`: độ dài và khung trúng trong game, tính ở 60 khung/giây. Video chậm hơn nhiều, nên vào Blender thì nén lại cho khớp các mốc này.
- Có hai clip trong một video: cắt ở chỗ dáng dừng giữa hai nhịp.
- Tilt tắt: thân cúi hoặc nằm. Đặt `"max_torso_tilt_deg": null`, nếu không script sẽ loại các khung nghiêng quá 45°.
- Lặp: chạy tại chỗ. Đặt `"root": "inplace"` rồi cắt một chu kỳ.

**Chi phí.** Chạy mỗi prompt một lượt SD hết khoảng 4,3 giờ GPU với 4 video, hoặc 1,1 giờ nếu thêm `--bs 1`.

## 2. Ảnh khởi đầu

Animate lấy nhân vật từ ảnh, prompt chỉ tả chuyển động. Vì vậy hãy dùng **diễn viên thay thế** mặc đồ gọn, không dùng ảnh nhân vật mặc đủ trang phục:

- Nón của Kiếm Sĩ che mũi và tai, vạt áo Trận sư che gối. MediaPipe cần thấy các điểm này.
- Kiếm và bút đổi thành kiếm gỗ và gậy gỗ. Script không bắt vũ khí, còn cây bút dễ khiến Niji vẽ thêm mực. Vũ khí thật gắn lại trong Blender.
- Người quay chéo 45° về bên phải khung hình, để thấy cả hai tay và để cú đấm không đâm thẳng vào ống kính.

Tạo ảnh `-G` trước. Các dáng còn lại của cùng nhân vật thì đính kèm ảnh `-G` làm tham chiếu để giữ đúng người.

| Mã | Dáng | Prompt ảnh |
|---|---|---|
| **KS-G** | thế thủ | `One lean adult swordsman, realistic adult proportions, short tied hair, fitted dark grey training top and fitted trousers, wrists and ankles visible, flat shoes. Low guard: left foot forward, knees bent, plain wooden practice sword held level in his right hand, left hand before his chest. Three-quarter front view, facing the right side of the frame. Eye-level straight camera, whole body from head to feet with wide empty margins on every side. Plain light grey studio, visible floor, soft even light, sharp focus, no other people. --ar 4:3 --niji 8` |
| **KS-I** | tay đặt chuôi | `One lean adult swordsman, realistic adult proportions, short tied hair, fitted dark grey training top and fitted trousers, wrists and ankles visible, flat shoes. Deep crouch, right foot forward, wooden practice sword sheathed in a plain scabbard at his left hip, right hand on the hilt, left hand on the scabbard. Three-quarter front view, facing the right side of the frame. Eye-level straight camera, whole body from head to feet with wide empty margins on every side. Plain light grey studio, visible floor, soft even light, sharp focus, no other people. --ar 4:3 --niji 8` |
| **VP-G** | thế thủ | `One muscular adult male fighter, realistic adult proportions, topknot, fitted dark grey training top and fitted trousers, bare hands, wrists and ankles visible, flat shoes. Wide low fighting stance: left foot forward, knees bent, left fist forward at shoulder height, right fist by his ribs. Three-quarter front view, facing the right side of the frame. Eye-level straight camera, whole body from head to feet with wide empty margins on every side. Plain light grey studio, visible floor, soft even light, sharp focus, no other people. --ar 4:3 --niji 8` |
| **VP-W** | giữa bước đi | `One muscular adult male fighter, realistic adult proportions, topknot, fitted dark grey training top and fitted trousers, bare hands, wrists and ankles visible, flat shoes. Mid-stride walking pose, left heel touching the floor ahead, right toes pushing off behind, both hands hanging low at his sides. Three-quarter front view, facing the right side of the frame. Eye-level straight camera, whole body from head to feet with wide empty margins on every side. Plain light grey studio, visible floor, soft even light, sharp focus, no other people. --ar 4:3 --niji 8` |
| **VP-R** | giữa sải chạy | `One muscular adult male fighter, realistic adult proportions, topknot, fitted dark grey training top and fitted trousers, bare hands, wrists and ankles visible, flat shoes. Mid-stride running pose, left knee high, right foot on the floor, torso leaning forward, right fist ahead, left fist behind. Three-quarter front view, facing the right side of the frame. Eye-level straight camera, whole body from head to feet with wide empty margins on every side. Plain light grey studio, visible floor, soft even light, sharp focus, no other people. --ar 4:3 --niji 8` |
| **TS-G** | thế thủ | `One adult woman about thirty, realistic adult proportions, hair tied back, fitted dark grey training top and fitted trousers, wrists and ankles visible, flat shoes. Tall side-on stance: left foot forward, plain wooden staff one metre thirty long held at its middle in her right hand behind her right shoulder, left hand held out in front with two fingers joined. Three-quarter front view, facing the right side of the frame. Eye-level straight camera, whole body from head to feet with wide empty margins on every side. Plain light grey studio, visible floor, soft even light, sharp focus, no other people. --ar 4:3 --niji 8` |

## 3. Dùng chung cho cả ba

Mục này quay bằng diễn viên Võ phu, vì tay không dễ bắt khớp nhất.

| Tên động tác | Prompt copy-paste | Lưu ý frame/nhịp |
|---|---|---|
| **Đi bộ** | `The fighter walks on the spot, heel to toe, arms relaxed, steps even. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --loop --motion low --raw` | Ảnh VP-W. `walk` · 60 f, lặp. Cắt một chu kỳ hai bước |
| **Chạy** | `The fighter runs on the spot, long strides, fists pumping, torso leaning forward. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --loop --motion low --raw` | Ảnh VP-R. `run` · 38 f, lặp. Dùng luôn cho `sprint` · 30 f, chúi thêm tới 30° (Trận sư 17°) |
| **Lướt** | `The fighter makes one long, low dash step forward, and holds the landing. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `dash` · 14 f. Đổ người f0–3, bay f3–11 |
| **Trúng đòn, khuỵu gối** | `The fighter recoils from a push to the chest, then sinks onto his right knee, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `hurt` · 18 f: giật f0–4, về thế f10. `stagger` · 36 f: khuỵu f0–10. Tilt tắt |
| **Ngã rồi đứng dậy** | `The fighter falls backward onto his back, then rolls up to his feet, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `fall` · 32 f: chạm đất f18. `get_up` · 40 f: đẩy người f24. Đoạn ngã dùng cho `death` · 84 f của Võ phu, đổ f40–59. Tilt tắt |
| **Gục** | `The fighter sinks to both knees, folds forward onto the floor, and lies still. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `death` · 84 f. Kiếm Sĩ: gối chạm f32, nằm f67. Trận sư: quỳ f42, gập f66; đoạn quỳ dùng cho `fall` · 32 f. Tilt tắt |

## 4. Võ phu

| Tên động tác | Prompt copy-paste | Lưu ý frame/nhịp |
|---|---|---|
| **Đòn 1 và 2** | `The fighter throws one straight left punch, then one straight right punch, hips turning, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `slash_1` · 22 f, `slash_2` · 22 f, đều trúng f7. **Thử đầu tiên** |
| **Đòn 3, song chưởng** | `The fighter sinks low, then steps in and pushes both palms forward at chest height, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `slash_3` · 30 f, trúng f10 |
| **Đòn 3, đấm lao** | `The fighter makes one very long lunge behind a straight right punch, body in one line, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `thrust` · 30 f, trúng f10 |
| **Đòn 3, xoay quyền** | `The fighter spins one full turn to his right, right arm extended, lands low, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `whirl` · 30 f, trúng f10. Lúc quay lưng dễ lẫn trái phải |
| **Đòn 3, đấm móc** | `The fighter sinks very low, then drives one right uppercut straight up onto his toes, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `rise` · 30 f, trúng f10. **Clip mới**, game đang mượn `slash_3` |
| **Q Song Kình** | `The fighter glides in low, pushes out his left palm, then throws one right punch, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `rush` · 30 f. Lướt f0–11, trúng f12 và f22. Tilt tắt |
| **E Hộ Thể, Phát Kình** | `The fighter crosses his forearms in front of his chest, pauses, then drives both arms forward, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `ward` · 24 f, khiên lên f8. `ward_hold` · 96 f lấy từ đoạn dừng. `ward_out` · 24 f, trúng f8 |
| **R Địa Chấn** | `The fighter raises his right fist overhead, then drops into a deep crouch, fist to the floor, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `quake` · 54 f. Tay cao f18, chạm đất f24. Tilt tắt. **Thử đầu tiên** |
| **Đỡ và gạt** | `The fighter raises both forearms in front of his face, then sweeps the right one outward, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `guard` · 19 f, `parry_1` · 24 f, đều chạm f3. `parry_2` là bản lật gương. Cú đấm trả f10 lấy từ `slash_1` |

## 5. Trận sư

| Tên động tác | Prompt copy-paste | Lưu ý frame/nhịp |
|---|---|---|
| **Đòn 1 và 2** | `The woman sweeps the staff level from her right to her left, then brings it down from overhead, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `slash_1` · 24 f, `slash_2` · 24 f, đều trúng f8. **Thử đầu tiên** |
| **Đòn 3, chấm và vạch dài** | `The woman draws the staff back to her hip, thrusts its tip straight ahead in a long lunge, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `slash_3` · 31 f, `thrust` · 31 f, đều trúng f11. `thrust` bước dài hơn, gậy đi sát đất |
| **Đòn 3, vòng trên đầu** | `The woman circles the staff above her head, then brings its tip down to the floor, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `whirl` · 31 f, trúng f11. Hai chân đứng yên |
| **Đòn 3, hất bút** | `The woman scoops the staff tip from the floor to high overhead, rising onto her toes, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `rise` · 31 f, trúng f11. **Clip mới**, game đang mượn `slash_3` |
| **Bày Trận** | `The woman sweeps the staff low in a half circle, then rises and pushes her left palm forward, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `inscribe` · 30 f. Quét f0–14, vành khép f24. Tilt tắt |
| **Di Trận** | `The woman glides one long step forward, then crouches and presses her left palm to the floor, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `shift` · 28 f. Bay f3–11, tay chạm đất f16. Tilt tắt |
| **Đại Trận** | `The woman circles the staff overhead, spins one low full turn, then rises pointing her left hand up, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `grand` · 60 f. Vòng f0–12, xoay f12–28, trúng f32. Tilt tắt |
| **Đỡ và gạt** | `The woman raises the staff slantwise to block, then pushes it outward to her right, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `guard` · 19 f, `parry_1` · 24 f, đều chạm f3. `parry_2` tự key |

## 6. Kiếm Sĩ

| Tên động tác | Prompt copy-paste | Lưu ý frame/nhịp |
|---|---|---|
| **Đòn 1 và 2** | `The swordsman cuts level from his right to his left, then cuts upward back to his right, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `slash_1` · 24 f, `slash_2` · 24 f, đều trúng f8 |
| **Đòn 3, chém bổ** | `The swordsman raises the sword overhead with both hands, brings it down in a deep lunge, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `slash_3` · 31 f, trúng f11 |
| **Đòn 3 dạng đâm, Q Xuyên Vân** | `The swordsman draws the sword back, then makes one long straight thrust in a deep lunge, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `thrust` · 31 f. Đòn 3 trúng f11, Q trúng từ f10 |
| **Đòn 3, xoay** | `The swordsman spins one full turn to his left, sword held level, lands low, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `whirl` · 31 f, trúng f11. Lúc quay lưng dễ lẫn trái phải |
| **Đòn 3, hất** | `The swordsman sweeps the sword from the floor to high overhead, stretching tall, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `rise` · 31 f, trúng f11 |
| **E Phi Kiếm, R Kiếm Luân** | `The swordsman pushes two joined fingers of his left hand from his forehead straight ahead, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `cast` · 27 f. Tay ở trán f0–6, duỗi hết f10 |
| **R Vạn Kiếm** | `The swordsman raises his left hand high, sweeps it out to his left, then brings it down, knees bending, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `myriad` · 243 f. Tay cao f45, quét f69–153, giáng f207 |
| **F Nhất Thiểm, rút và tra kiếm** | `The swordsman draws his sword in one level sweep with a deep lunge, then slowly sheathes it, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | Ảnh KS-I. `iai` · 72 f, kiếm qua f6. `sheathe` · 66 f. `issen` · 31 f: kiếm qua f4–11, vào vỏ f22. Dùng luôn cho `iai_windup` và `draw`. Tilt tắt |
| **Đỡ và gạt** | `The swordsman raises the sword slantwise to block, then turns it outward to his right, and holds. Locked static camera, no zoom, pan or tilt. Full body visible, head to feet. Medium-slow, clear poses. No VFX, water splashes, calligraphy or motion blur. --motion low --raw` | `guard` · 19 f, `parry_1` · 24 f, đều chạm f3. `parry_2` tự key |

## 7. Clip không cần quay

| Clip trong game | Lấy từ đâu |
|---|---|
| Võ phu F: `chain_push`, `chain_thrust`, `chain_whirl` · 40 f | "Đòn 1 và 2" hạ thấp hông, trúng f10 và f18, rồi đòn 3 cùng loại, trúng f26 |
| Phần tay của Kiếm Sĩ và Trận sư ở mục 3 | Lấy chân và hông từ video, tay cầm vũ khí tự key. Trận sư đi bước ngắn hơn, lưng thẳng hơn |
| Cả ba: `stance`, `idle`, `prowl`, `turn_l`, `turn_r`, `title` | Giữ clip hiện có |
| Võ phu và Trận sư: `cast` | Giữ clip hiện có |
| Trận sư: `stagger`, `get_up`, `unseal` | Giữ clip hiện có |
| Kiếm Sĩ: `recall`, `awaken`, `bear`, `ride`, `point`, `point_home`, `poised` | Giữ clip hiện có |

## 8. Chạy MediaPipe và Blender

MediaPipe 1.5.0 nằm ở `~/.venvs/mocap`, model ở `~/.venvs/pose_landmarker_heavy.task`. Chạy từ thư mục `aaa-studio`, mỗi video ba bước, thư mục kết quả phải là thư mục mới:

```bash
S=.agents/skills/aaa-combat-animation/scripts
~/.venvs/mocap/bin/python $S/video_mocap.py estimate estimate.json work/mocap/slash_1/est
~/.venvs/mocap/bin/python $S/video_mocap.py clean clean.json work/mocap/slash_1/clean
blender -b --factory-startup --disable-autoexec --python-exit-code 11 -P $S/mocap_blender.py -- retarget retarget.json work/mocap/slash_1/vophu
```

Tệp `estimate.json`, đường dẫn phải ghi đầy đủ, không dùng `~`:

```json
{"source": "<đường dẫn video>.mp4", "model": "<thư mục home>/.venvs/pose_landmarker_heavy.task", "max_seconds": 20}
```

Tệp `clean.json` cho video quay theo ảnh ở mục 2:

```json
{"landmarks": "<thư mục est>/landmarks.json", "root": "screen", "hfov_deg": 40, "yaw_deg": -45}
```

- `yaw_deg` xoay người từ hướng chéo về hướng chính diện của rig. Người quay chéo sang trái thì đổi thành 45.
- `hfov_deg` 40 là ước lượng, vì video tạo ra không có ống kính thật.

Tệp `retarget.json`: xương của ba model không trùng preset `vrm` hay `mixamo`, nên phải ghi `map`. Đổi `vophu` thành `transu` hoặc `ronin` khi cần:

```json
{"import": "<repo game>/public/assets/vophu.glb", "motion": "<thư mục clean>/motion.json", "action": "Mocap_slash_2", "map": {"pelvis": "hips", "spine": ["spine", "ribs", "chest"], "neck": "neck", "head": "head", "clavicle.L": "collar_L", "upperarm.L": "upper_arm_L", "forearm.L": "lower_arm_L", "hand.L": "hand_L", "index.L": "index_1_L", "little.L": "little_1_L", "thigh.L": "thigh_L", "shin.L": "shin_L", "foot.L": "foot_L", "toe.L": "toes_L", "clavicle.R": "collar_R", "upperarm.R": "upper_arm_R", "forearm.R": "lower_arm_R", "hand.R": "hand_R", "index.R": "index_1_R", "little.R": "little_1_R", "thigh.R": "thigh_R", "shin.R": "shin_R", "foot.R": "foot_R", "toe.R": "toes_R"}}
```

**Soát sau MediaPipe:** xem hết `overlay.mp4`. Tay chân trái phải là màu vàng ở mọi khung. Chấm đỏ là điểm máy đoán, cần key tay.

## 9. Chưa kiểm chứng

- **Chưa chạy prompt nào trên Niji.** Chưa biết Niji giữ máy tĩnh tới đâu, và có làm đủ các nhịp trong 5 giây không. Dễ thiếu nhất là các câu ba nhịp: Q Song Kình, Đại Trận, Vạn Kiếm.
- **Đã thử cả chuỗi bằng video dựng từ model Võ phu**, quay chéo 45° và chậm như trong tài liệu:

| | `slash_1` | `quake` |
|---|---|---|
| Khung bắt được người | 72/72 | 96/96 |
| Khung lẫn trái phải | 0 | 0 |
| Lệch trung bình của khớp, người chân dài 90 cm | 7–22 cm | 8–18 cm |
| Mốc động tác | Tay vươn ra sớm 1 khung | Tay cao nhất sớm 1 khung |
| Phải key tay | Đoạn giữ tay duỗi, độ sâu bị trôi | Tay trái khuất sau lưng ở khung 45–75, và lúc hai chân rời đất |

- Mức lệch này đủ để lấy dáng và nhịp, chưa đủ làm clip hoàn chỉnh. Video của Niji khó hơn video dựng từ model, nên có thể lệch nhiều hơn.
- **Ảnh model Võ phu trong game bắt khớp được**, nên có thể chụp model làm ảnh khởi đầu thay cho VP-G. Kiếm Sĩ và Trận sư chưa thử.
- `map` ở trên chạy đúng trên cả ba model với Blender 5.3.1.
- **Tham số Animate** lấy từ [tài liệu video của Midjourney](https://docs.midjourney.com/docs/video), cập nhật 11/12/2026. Trang hướng dẫn riêng của Niji chặn đọc tự động nên chưa đối chiếu được.
- **Đường vào game:** clip hiện được dựng từ `scripts/{ronin,vophu,transu}/clips.mjs`, chưa có bước nhập action từ Blender. Trước mắt dùng kết quả làm mẫu để chỉnh key trong các tệp đó, hoặc phải làm thêm bước nhập.
- MediaPipe không bắt ngón tay, cột sống giữa và vũ khí. Các cú xoay trọn vòng khả năng cao phải key tay phần quay lưng.
