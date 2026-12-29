# Kiếm Đường · kế hoạch và hợp đồng mở rộng

Mốc gốc `a42ba46`. F01–F20 dưới đây là mã của đợt Kiếm Đường. Phạm vi là một hành trình phát triển nhân vật cục bộ, không xếp hạng. Người chơi vẫn có thể vào các chế độ cũ với nhân vật và luật gốc.

## Phase 0 · bản đồ trước khi sửa

| Đường chạy | Điểm nối và rủi ro |
| --- | --- |
| Vòng lặp | `src/engine/GameApp.ts` có một Scene, PerspectiveCamera, WebGLRenderer, tick → frame → captureStep → react → publish. RAF tích lũy bước TICK 60 Hz, chặn MAX_STEPS, có hitstop và đồng hồ riêng cho địch. Không đưa Three, DOM hay thời gian thực vào `src/game`. |
| State | `game/sim.ts` createSim, beginTick, play, reset điều phối World và SimState. FSM của player, từng loại địch, volley và wave dùng enum, bộ đếm và hàm chuyển trạng thái. Không có ECS tổng quát. Ảnh chụp replay dùng structuredClone và khôi phục prototype RNG. |
| Input | `engine/input.ts` InputController → nextInput → `game/tape.ts` recorded → `player.ts` updatePlayer. Stick lượng tử hóa, 200 ms buffer, preciseDash và thứ tự bit là hợp đồng replay. `lock.ts` held/preferred đã có hysteresis. |
| Va chạm | `forms.ts` within xét góc, bề rộng và bán kính. `hazards.ts` covers, moveBolt, `vitals.ts` strikePlayer, `parry.ts` turnsAside và `combat.ts` strikeEnemy quyết định hit. Telegraph dự báo khác với đòn đang chạm. `enemies/director.ts` đã giới hạn 3 melee và 2 ranged. |
| Rig | `render/actors/player.ts` clipFor, legsFor → `motion.ts` RoninMotion/AnimationMixer. Tiến trình lấy từ actionTime/actionDuration, điểm chạm do `callings/index.ts` landsAt quyết định. Đọc trực tiếp 25 GLB cho thấy ronin 122 khớp/30 clip, fox 68/17, warden 51/18, husk 32/8, giant 76/0 và dragon 48/0. Không đổi skeleton hoặc sinh clip mới. |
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
| F01 | Nối nhánh sau dash, đệm thao tác và giữ combo thêm vài tick khi vừa hết hạn | game/player, schoolBuild, actionTimeline | thấp | P0 | F11 |
| F02 | Cửa sổ hủy sau chạm bằng dash hoặc volley, chặn khi stagger | game/player, volley, actionTimeline | thấp | P0 | F01 |
| F03 | Thưởng né sát nút, parry chuẩn và trả đạn đúng nhịp | game/still, game/parry, game/turning | thấp | P1 | F02 |
| F04 | Poise, hyper-armor, stagger, đánh sườn và sau lưng | game/schoolCombat, game/vitals, game/player | thấp | P1 | F11, F02 |
| F05 | Ưu tiên mục tiêu gần khóa và giãn nhịp áp sát khi bị vây | game/player, enemies/director | thấp | P1 | F04 |
| **Graphics / Shader / VFX** ||||||
| F06 | Tái dùng hình va chạm, đạn đi và đạn trả, giữ ID mới | game/world, hazards, turning, player | thấp | P0 | — |
| F07 | Đồng bộ dấu chạm, âm thanh, hitstop, kick và shake theo tick đòn | engine/GameApp, engine/feel, audio/cues | thấp | P1 | F03, F04 |
| F08 | In dấu mực theo hướng bằng một batch hữu hạn | render/vfx, render/contracts | vừa | P1 | F06, F07 |
| F09 | Vòng cảnh báo đổi nhịp theo nguy cơ và cửa đỡ | render/vfx, game/parry | vừa | P1 | F05, F08 |
| F10 | Màu cộng hưởng theo bộ trang bị bằng shader dùng chung | render/vfx/school, game/schoolBuild | thấp | P2 | F08, F14 |
| **Character Progression & Systems** ||||||
| F11 | Tính chỉ số theo thứ tự cố định, giới hạn mềm/cứng và snapshot | game/schoolBuild, game/progression | thấp | P0 | — |
| F12 | Hồ sơ có phiên bản, migration, cờ bật và đường lui | storage/school, portable, engine/practice | thấp | P0 | F11 |
| F13 | Cây kỹ năng có điều kiện và biến thể thay cách dùng chiêu | game/schoolBuild, ui/parts/School | thấp | P2 | F03, F04, F12 |
| F14 | Trang bị có thuộc tính phụ và cộng hưởng theo bộ | game/schoolBuild, ui/parts/School | thấp | P2 | F11, F12 |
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

## Đường chơi sau P2

Vào **Sandbox → Sword School → Skills & gear**. Chọn preset, kỹ năng, vũ khí, bùa và bấm **Enter school**. Có thể dùng Enter để mở cây và phím mũi tên để chọn. Nút Practice của Sandbox vẫn vào bài luyện cũ. Kiếm Đường bắt đầu ở wave 1 với mùa đã chọn, vũ khí ban đầu và seed 321. Tắt riêng nét mực và vòng cảnh báo qua **Ink & guard rings**. Phím F3 mở **Combat windows** và vẽ khối va chạm. Đặt `?school=off` để ẩn và chặn đường vào, giữ nguyên dữ liệu.

| Thao tác | Điều kiện và kết quả ở 60 Hz |
| --- | --- |
| Kết chuỗi | Nhấn chém cuối dash khi đã rút kiếm. Dùng hướng di chuyển để chọn đòn thứ ba. Cửa nối kéo dài thêm 6 tick sau dash, 12 với Pursuit. Cyclone ép quét tròn, Lunge ép đâm thẳng. Flow hồi 0,4 s dash khi trúng. Đệm đầu vào 200 ms. Combo có thêm 5 tick khi vừa hết hạn. |
| Hủy hồi chiêu | Dash hoặc volley sau mốc chạm của nhát chém, trong 6 tick. Đòn đã tính sát thương một lần. Stagger khóa đường hủy. |
| Phòng thủ | Nhấn chém theo telegraph. Trong 7 tick đầu của guard, phản đòn ×1,35. Focus cho phép 9 tick ở lần đỡ kế tiếp. Riposte hồi 2 HP. Chém trả đạn trong 2 tick kể từ lúc chạm khi đạn còn tối đa 160 ms sẽ tăng 40% sát thương trả. Né đúng thời điểm kéo dài bảo hộ 3 tick. |
| Tư thế | Đòn thứ ba có giáp khi đang vung, mất HP và poise khi trúng. Hết poise sẽ bị stagger. Hồi 0,5 poise mỗi tick sau 75 tick. Anchor tăng sức chịu đòn, Bulwark mở giáp ở đòn thứ hai. Đánh sườn +15%, sau lưng +35%. |
| Tiến trình | Hạ địch +1 XP, phòng thủ chuẩn +2, hạ boss thêm 5. Tối đa 100 XP mỗi lượt, 2 điểm đầu và 1 điểm mỗi 25 XP đến 6 điểm. Cấp 1 mở Coal và Rain. Hai món Dawn tăng 10% power. Hai món Mist tăng 8% tempo và 10% poise trước ngưỡng mềm. Thoát về tiêu đề, chơi lại hoặc bị hạ mới chốt XP. Đóng tab giữa trận có thể mất XP của lượt đang chơi. |

Các trường dữ liệu chuẩn nằm ở `game/schoolBuild.ts` và `storage/school.ts`. Ví dụ hồ sơ hợp lệ ở cấp 1 sau khi nhập bản mẫu V1 và chọn trang bị.

```json
{
  "schemaVersion": 2,
  "xp": 25,
  "active": 1,
  "effects": true,
  "bestWave": 0,
  "last": null,
  "presets": [
    {"skills": [], "augment": "plain", "weapon": "reed", "charm": "cord"},
    {"skills": ["pursuit", "flow"], "augment": "cyclone", "weapon": "sun", "charm": "coal"},
    {"skills": [], "augment": "plain", "weapon": "reed", "charm": "cord"}
  ]
}
```

`last` lưu số lần hạ địch, wave, phòng thủ chuẩn, đánh sườn, vỡ poise, hủy, kết chuỗi và XP nhận được. `resolveBuild` tính power, tempo, health và poise từ ID. Ví dụ Dawn cho (100 + 8) × 1,16 = 125,28, hạ xuống 120,14 sau ngưỡng mềm 115. `migrate` nâng V1 khi đọc, ghi V2 lúc lưu hợp lệ tiếp theo. Từ chối ID lạ, sai slot, vượt điểm, mất kỹ năng cha, phiên bản tương lai và dữ liệu hỏng. Tải bản sao lưu cũ thiếu phần này giữ nguyên hồ sơ hiện tại.

## Kiểm chứng

- `tests/school-*.test.ts` kiểm tra giới hạn thời gian, đạn, hoàn điểm, lưu, nhánh, chiêu, giáp, ưu tiên mục tiêu, event, hồi phục và replay. Với `HK_REFERENCE_RULES` trỏ tới đường dẫn tuyệt đối của `dist/rules.js` gốc, ba seed 7, 321 và 2077 được đối chiếu với luật cũ. Kiểm tra này chỉ bao phủ các đường chơi đã mô phỏng.
- Sau `pnpm build`, chạy `node scripts/verify/school.mjs` với Chromium của Playwright hoặc đặt biến `CHROMIUM`. Bài thử 740×360 dùng server cục bộ, nhập XP V1, đổi preset, kiểm tra F3, chém trúng địch, quay lại, nhận đòn chí tử, thoát và mở lại chế độ thường. Đo tại cùng tick khi tắt F3 cho 82 → 83 draw và 941888 → 941890 tam giác khi bật một dấu mực. Giải phóng còn 0 geometry và 0 texture theo renderer.
- Đo đường chơi cũ với `node scripts/verify/profile.mjs dist artifacts/current timing`. Chạy lại với `HK_SCHOOL=1` ở thư mục kết quả khác để bật cấu hình Dawn. Kiểm tra hình bằng `HK_REGRESSION=check HK_SOAK=6 node scripts/verify/profile.mjs dist artifacts/current visual`, sau đó chạy `node scripts/verify/budgets.mjs artifacts/current`.
- `world/diorama.ts` ghép mảnh, `world/foliage.ts` dùng instancing và cả hai dùng `distanceLod`. Ở Low, bóng chiếm 430201 trên 865331 tam giác, bloom chiếm 11 draw. Đây là ứng viên đo trên GPU thật. Không suy ra chi phí GPU trực tiếp từ số tam giác.
- `combatPool` khởi tạo 32 đạn địch, 16 đạn trả, giữ lại tối đa 128 và 64 đạn đã trả về pool. Khối lượng vượt dự phòng vẫn được xử lý. `createSchoolMarks` dùng 24 vị trí mực trong bộ đệm vòng, tối đa 160 instance hiển thị cả debug. Quá tải chỉ cắt phần vẽ phụ. Hình chém được lưu 6 tick, HUD lấy mẫu 12 Hz nên có thể bỏ qua một mốc va chạm chỉ dài 1 tick.
- `GameApp` giữ các mảng sự kiện đến sau subscriber cuối, tái dùng mẫu input và bộ nhớ hướng dash. Không cam kết toàn bộ game đạt 0 cấp phát. Event, HUD/React, tăng sức chứa và dữ liệu trận gốc vẫn có thể cấp phát. `webglcontextlost` tạm dừng, hủy RAF và cho âm thanh ngủ. `recover` khôi phục khi trình duyệt trả context. `Soundscape.dispose` đóng AudioContext, `post.dispose` giải phóng render target. Batch bổ sung tự hủy ở title và lúc giải phóng toàn game, dùng texture nhiễu chung do hệ hiệu ứng sở hữu.

### Số đo trong quá trình phát triển

Mỗi cột là một lần chạy Low trong Chromium với SwiftShader, 480×270, DPR 1, seed 321, 10 địch, 115 frame bỏ 10 frame đầu. Dùng hai frame chậm nhất để tính 1% low. P0, P1 và P2 ở ba cột giữa chạy chế độ thường. Hai cột P2 dùng cùng bản `74351d1`, trước sửa trả đạn vỡ, cập nhật HUD đầu trận và điều hướng bàn phím. Cấu hình Dawn có thể thay đổi thời điểm hạ địch.

| Chỉ số | Gốc | P0 | P1 | P2 | P2 Dawn |
| --- | ---: | ---: | ---: | ---: | ---: |
| Byte khi hiện tiêu đề | 12503795 | 12507023 | 12509428 | 12511730 | 12511730 |
| Sẵn sàng, giây | 12,85 | 9,94 | 9,25 | 12,37 | 11,85 |
| Draw trung bình | 94,48 | 94,48 | 94,48 | 94,48 | 94,54 |
| Tam giác trung bình | 865331 | 865331 | 865331 | 865331 | 865335 |
| Đỉnh geometry / texture / program | 102 / 71 / 137 | 102 / 71 / 137 | 102 / 71 / 137 | 102 / 71 / 137 | 103 / 71 / 138 |
| Frame trung bình / p99, ms | 514,2 / 1476,5 | 532,6 / 1770,0 | 514,6 / 1526,4 | 631,0 / 2067,9 | 542,0 / 1884,7 |
| FPS / 1% low | 1,945 / 0,649 | 1,877 / 0,524 | 1,943 / 0,628 | 1,585 / 0,479 | 1,845 / 0,509 |
| CPU gửi frame trung vị, ms | 6,8 | 6,7 | 6,8 | 7,3 | 6,3 |
| GC / số lần trên 5 ms / lớn nhất, ms | 40 / 5 / 67,3 | 35 / 3 / 50,2 | 33 / 4 / 19,7 | 39 / 3 / 48,1 | 37 / 2 / 72,0 |

Lượt P2 chế độ thường chậm hơn gốc khoảng 23% về thời gian frame. Mẫu đo trên renderer phần mềm biến động mạnh ngay cả khi tương đương về số lệnh và primitive. Cần đối chiếu lại trên máy có GPU với nhịp khung hình, p99 và thời gian GPU từng pass. Các ngưỡng CI trong `scripts/verify/budgets.mjs` kiểm tra payload, lệnh vẽ, số tam giác và program. Chúng không đảm bảo 60 FPS.
