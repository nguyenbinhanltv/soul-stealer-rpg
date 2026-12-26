# Kiếm Đường · kế hoạch và hợp đồng mở rộng

Mốc gốc `a42ba46`. F01–F20 dưới đây là mã của đợt Kiếm Đường. Phạm vi là một hành trình phát triển nhân vật cục bộ, không xếp hạng. Người chơi vẫn có thể vào các chế độ cũ với nhân vật và luật gốc.

## Phase 0 · bản đồ trước khi sửa

| Đường chạy | Điểm nối và rủi ro |
| --- | --- |
| Vòng lặp | `src/engine/GameApp.ts` có một Scene, PerspectiveCamera, WebGLRenderer, tick → frame → captureStep → react → publish. RAF tích lũy bước TICK 60 Hz, chặn MAX_STEPS, có hitstop và đồng hồ riêng cho địch. Không đưa Three, DOM hay thời gian thực vào `src/game`. |
| State | `game/sim.ts` createSim, beginTick, play, reset điều phối World và SimState. FSM của player, từng loại địch, volley và wave dùng enum, bộ đếm và hàm chuyển trạng thái. Không có ECS tổng quát. Ảnh chụp replay dùng structuredClone và khôi phục prototype RNG. |
| Input | `engine/input.ts` InputController → nextInput → `game/tape.ts` recorded → `player.ts` updatePlayer. Stick lượng tử hóa, 200 ms buffer, preciseDash và thứ tự bit là hợp đồng replay. `lock.ts` held/preferred đã có hysteresis. |
| Va chạm | `forms.ts` within xét góc, bề rộng và bán kính. `hazards.ts` covers, moveBolt, `vitals.ts` strikePlayer, `parry.ts` turnsAside và `combat.ts` strikeEnemy quyết định hit. Telegraph dự báo khác với đòn đang chạm. `enemies/director.ts` đã giới hạn 3 melee và 2 ranged. |
| Rig | `render/actors/player.ts` clipFor, legsFor → `motion.ts` RoninMotion/AnimationMixer. Tiến trình lấy từ actionTime/actionDuration, điểm chạm do `iaido.ts` landsAt quyết định. Đọc trực tiếp 25 GLB cho thấy ronin 122 khớp/30 clip, fox 68/17, warden 51/18, husk 32/8, giant 76/0 và dragon 48/0. Không đổi skeleton hoặc sinh clip mới. |
| Hiệu ứng | Sự kiện có tick, `engine/combatClock.ts` stamp/cueDelay, `engine/feel.ts` Feeling, `render/camera.ts`, `render/vfx` và `audio/Soundscape.ts` cùng nhận kết quả. Tránh phát lần hai khi tua hoặc khi một đòn trúng nhiều mục tiêu. |
| Tiến trình | `progression.ts` refreshMultipliers, rank, soul, resonance của lưỡi kiếm. `arsenal.ts`, blessings, bonds, `engine/loadouts.ts`, history và manual giữ chức năng cũ. `storage/database.ts` có ba slot hai thế hệ, `portable.ts` backup V2 và `storage/compat.ts` lọc rules cục bộ. |
| Tài sản | `render/assets.ts` LoadedAssets đọc manifest, tải theo byte và phiên bản, GLTFLoader, Meshopt sidecar có đường lùi. `engine/AssetScheduler.ts` tải nhóm trễ. Chưa dùng KTX2Loader. Không thay texture hoặc mesh đã duyệt. |
| GPU | `render/quality.ts` DPR High/Medium/Low 2/1.5/1, bóng PCF 2048/1536/1024, MSAA tối đa 4/2/0. Mặt nước vẽ lại một phần cảnh, `post.ts` có bloom nhiều mức và grading. `world/foliage.ts`, distanceLod và `vfx/pool.ts` đã gom đối tượng, LOD xa tùy chọn. Giữ High, không thêm pass toàn màn hình. Không có backend WebGPU. |
| GC và vòng đời | Mảng sự kiện tách khi drain, literal của landSlash, bolt, truy vấn HUD và React vẫn cấp phát. Không tái dùng sự kiện khi GameApp còn giữ batch. `GameApp.dispose` đảo thứ tự hệ thống, đóng audio, post, meter, assets, renderer. Theo dõi texture, skeleton, RT, observer, RAF khi hidden, mất và phục hồi context. Số đếm renderer không chứng minh mọi đối tượng JS đã thu hồi. |

### Baseline

Chromium, SwiftShader, 480×270 DPR 1, `scripts/verify/profile.mjs`, 115 frame timing Low trên bản gốc, High dùng ba tư thế đã lưu cùng commit. Tải đầu 12.504 MB, JS 1.956 MB, title 8.57 s, sẵn sàng 12.85 s. Low trung bình 94.48 draw, 865331 tam giác, 514.2 ms, p99 1476.5 ms, 1% low 0.649 FPS. Đỉnh 102 geometry, 71 texture, 137 program, 40 GC, dài nhất 67.3 ms. High 130.33 draw, 1299528 tam giác. Cùng commit lần trước 482.1 ms, nên phải báo cả dao động và kiểm thử riêng trên GPU thật trước khi đưa ra cam kết FPS.

## 20 tính năng và thứ tự phụ thuộc

Đường dẫn rút gọn tính từ `src`, ngoại trừ scripts và tests. Rủi ro FPS đánh giá khi bật.

| Mã | Mục tiêu | Module | FPS | Ưu tiên | Cần |
|---|---|---|---|---|---|
| **Combat & Game Feel** ||||||
| F01 | Nối nhánh sau dash, đệm thao tác và giữ combo thêm vài tick khi vừa hết hạn | game/player, school, actionTimeline | thấp | P0 | F11 |
| F02 | Cửa sổ hủy sau chạm bằng dash hoặc volley, chặn khi stagger | game/player, volley, school | thấp | P0 | F01 |
| F03 | Thưởng né sát nút, parry chuẩn và trả đạn đúng nhịp | game/still, parry, turning | thấp | P1 | F02 |
| F04 | Poise, hyper-armor, stagger, đánh sườn và sau lưng | game/vitals, player, combat | thấp | P1 | F11, F02 |
| F05 | Ưu tiên mục tiêu gần khóa và giãn nhịp áp sát khi bị vây | game/player, enemies/director | thấp | P1 | F04 |
| **Graphics / Shader / VFX** ||||||
| F06 | Tái dùng hình va chạm, đạn đi và đạn trả, giữ ID mới | game/world, hazards, turning, player | thấp | P0 | — |
| F07 | Đồng bộ dấu chạm, âm thanh, hitstop, kick và shake theo tick đòn | engine/GameApp, feel, audio/Soundscape | thấp | P1 | F03, F04 |
| F08 | In dấu mực theo hướng bằng một batch hữu hạn | render/vfx, render/contracts | vừa | P1 | F06, F07 |
| F09 | Vòng cảnh báo đổi nhịp theo nguy cơ và cửa đỡ | render/vfx, game/parry | vừa | P1 | F05, F08 |
| F10 | Màu cộng hưởng theo bộ trang bị bằng shader dùng chung | render/vfx, game/school | thấp | P2 | F08, F14 |
| **Character Progression & Systems** ||||||
| F11 | Tính chỉ số theo thứ tự cố định, giới hạn mềm/cứng và snapshot | game/school, progression | thấp | P0 | — |
| F12 | Hồ sơ có phiên bản, migration, cờ bật và đường lui | storage/school, portable, engine/practice | thấp | P0 | F11 |
| F13 | Cây kỹ năng có điều kiện và biến thể thay cách dùng chiêu | game/school, ui/parts | thấp | P2 | F03, F04, F12 |
| F14 | Trang bị có thuộc tính phụ và cộng hưởng theo bộ | game/school, ui/parts | thấp | P2 | F11, F12 |
| F15 | Đổi preset và hoàn điểm ngoài trận | storage/school, ui/parts | thấp | P2 | F13, F14 |
| **Tooling / Debug / Retention** ||||||
| F16 | F3 hiển thị FSM, buff, i-frame, parry, cancel và vùng chạm | engine/GameApp, ui/hud/Inspector | thấp | P0 | F01, F02 |
| F17 | Xem hình va chạm thực và vùng cảnh báo khi debug | render/vfx, engine/GameApp | vừa | P1 | F06, F16 |
| F18 | Tích lũy thông thạo cục bộ và mở điểm kỹ năng | engine/GameApp, storage/school | thấp | P2 | F12, F13 |
| F19 | Tổng kết trận và thành tích riêng để thử lại bản dựng | ui/parts, storage/school | thấp | P2 | F18 |
| F20 | Kiểm thử cùng seed, biên tick, chuyển chế độ và tải lại | tests, scripts/verify | không chạy khi chơi | P0 | F02, F12, F16, mở rộng P1/P2 |

P0 chốt hợp đồng và đường vào, P1 bổ sung đòn và hiệu ứng, P2 mở tiến trình dài hạn. Mỗi nhánh được kiểm tra khi bật và tắt. Kế hoạch dùng PR nối tiếp, giữ nguyên main trong khi review.

## Hợp đồng dữ liệu

- Profile riêng `hon-kiem.school` trong localStorage, đi cùng bản sao lưu V2. V1 thử nghiệm chỉ có XP, V2 có schemaVersion, XP, preset đang chọn, danh sách preset, cờ hiệu ứng, kỷ lục và kết quả gần nhất. Không ghi đè phiên bản tương lai hoặc dữ liệu hỏng. Chỉ lưu ID và số nguyên có giới hạn, không tin chỉ số tính sẵn.
- Preset gồm danh sách skill, augment, trang bị theo slot. Affix cố định theo ID. Set/resonance và chi phí suy ra từ catalog. Chốt trang bị, chỉ số và kỹ năng khi bắt đầu. Base cộng flat rồi nhân phần trăm, giảm hiệu quả trên ngưỡng mềm, giới hạn cứng. Buff theo tick giữ động, snapshot sát thương khi ra đòn, đạn giữ giá trị lúc phóng.
- Kiếm Đường dùng SimDebug sau startRun để ngắt recorder. Không chèn bit vào tape, không ghi thành tích chính, không thay luật máy chủ cho tape cũ. Hướng lùi là chơi bình thường hoặc mở trang với `?school=off`. Coyote time ở đây là gia hạn nối chiêu sau khi mất điều kiện trong game mặt phẳng, không thêm nhảy hoặc thay vật lý.
- Tối ưu vòng lặp mới bằng bộ nhớ tái dùng. Cho phép cấp phát khi dựng trận, tăng sức chứa vì quá tải, phát sự kiện bất biến, công bố HUD có giới hạn tần suất và lưu hồ sơ. Phân biệt chi phí này với hiệu ứng chạy mỗi frame.
