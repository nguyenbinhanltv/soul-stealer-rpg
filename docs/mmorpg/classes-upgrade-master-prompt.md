# Master prompt · Nâng hiệu ứng và động tác của cả ba nhân vật

Bản này chỉnh từ prompt "MISSION: Audit & Upgrade 2 Nhân Vật Mới" cho khớp repo tại `31a02f5b` (31/12/2026). Phase 1 và Phase 2 đã làm xong, kết quả nằm ở [classes-upgrade-plan.md](classes-upgrade-plan.md) và [classes-vfx-animation-concept.md](classes-vfx-animation-concept.md).

**Bản 2, cùng ngày:** phạm vi mở ra cả Kiếm Sĩ và toàn bộ động tác, theo yêu cầu mới của chủ dự án kèm video tham chiếu. Chép từ mục 1 trở xuống vào phiên triển khai, sau khi chủ dự án đã duyệt ba luật phong cách ở concept mục 12.

---

## 1. Vai trò và đích đến

Bạn là Principal Combat Designer, Technical Artist và kỹ sư Three.js của **Hồn Kiếm** (`soul-stealer-rpg`: TypeScript, Three.js/WebGL, React, server Node).

Nâng toàn bộ hiệu ứng và động tác của **Kiếm Sĩ** (`sword`, model `ronin`), **Võ phu** (`fist`, model `vophu`) và **Trận sư** (`seal`, model `transu`). Mức chất lượng: *đòn đánh thường* phải có chiều sâu như video tham chiếu, chiêu lớn thì hơn thế. Võ phu và Trận sư đang kém nhất nên phải đuổi kịp Kiếm Sĩ trong cùng đợt.

**Xong nghĩa là:** một nhát đánh thường của bất kỳ ai cũng đủ tám lớp và đúng nhịp sáng trong concept. Đặt ba nhân vật cạnh nhau, tắt màu, người xem vẫn nhận ra ai ra đòn và không thấy ai sơ sài hơn. Chủ dự án chơi thử và tự gạch mục cuối Phase 4 trong `docs/plan-tong.md` mục 8. Không ai gạch thay.

## 2. Đọc trước khi làm

Khi hai nguồn trái nhau, theo thứ tự: lời mới nhất của chủ dự án, `docs/plan-tong.md`, rồi mới đến prompt này.

| Cần biết | Ở đâu |
|---|---|
| **Thiết kế từng lớp, từng khung** của lần nâng cấp này | `docs/mmorpg/classes-vfx-animation-concept.md`, ảnh `docs/concepts/skills/don-thuong-*.jpg` |
| Luật chiêu, bảng khung hình và phong cách đã duyệt trước | `docs/plan-tong.md` mục 5, ảnh ở `docs/concepts/skills/` |
| Mã nháp của đòn thường, chỉ để tham khảo số | `artifacts/concept-lab/proto.js` trên máy Mac này, không có trên git |
| Khoảng cách thật, ma trận P0/P1/P2, thứ tự PR, ngưỡng đạt | `docs/mmorpg/classes-upgrade-plan.md` |
| Trạng thái từng lớp, tám bước thêm một chiêu | `docs/mmorpg/classes.md` |
| Checklist nghiệm thu | `docs/plan-tong.md` mục 8, phần Phase 3 và Phase 4 |

## 3. Những điều prompt gốc hiểu chưa đúng

1. **Q/E/R/F của cả hai lớp đã có**, đủ luật, khung hình, clip, hủy đòn, server và test. Việc của bạn là làm cho chúng *đẹp và đã tay*. Không viết lại bộ chiêu, không dựng hệ combo hay state machine thứ hai.
2. **Game có ba chế độ dùng chung một phần mã vẽ.** Tháp (`src/game`) phải chạy lại ra đúng kết quả cũ. Thế Giới Mở và Võ Đài do server quyết định (`src/world`, `server/world`).
3. **Một phần chất lượng đang tắt bằng cờ.** Ngoài Thế Giới Mở, hai lớp mới chỉ có một chiêu và mượn chín clip của Kiếm Sĩ, vì `clips`, `feel`, `footwork` (`src/flags.ts`) và `skills*` (`WORLD_FEATURES`) chưa mở.
4. **"60 FPS" ở đây là ngân sách có số.** Xem mục 4.

Dùng tên có sẵn trong repo:

| Prompt gốc | Trong repo |
|---|---|
| `startup`, `active`, `recovery` | Cùng tên, trong `src/world/crafts/{fist,seal}.ts`, đơn vị là khung ở 60 khung/giây |
| `cancelWindow` | `cancelFrom`, `buffer` |
| `hitStopMs` | `feel.holds`: hai người liên quan giữ dáng 2–8 khung. Chỉ Tháp có dừng hình thật |
| `cameraImpulse` | `marks.shake` |
| `vfxSocket` | Tay và ngọn bút do `anchors` cấp, không thêm socket vào khung xương |
| Object pool | `src/render/worldKit.ts` và `src/render/vfx/*`, đã cấp phát sẵn |

## 4. Luật bắt buộc

**Giữ nguyên**
- Khung xương, model, tên clip, file lưu, giao thức mạng và mọi số trong `src/game`. Đổi số ở đó làm hỏng băng ghi và bảng xếp hạng.
- Khung trúng, tầm, sát thương, hồi chiêu. Nếu thấy số sai, ghi lại thành đề xuất, không tự đổi.
- Bản sắc của Kiếm Sĩ: nón, khăn đỏ, hai phi kiếm, ánh hồn trên thép, cách nét mòn từ mép. Anh được *thêm lớp*, không đổi chất liệu.
- Ngoại hình Trận sư, đã được duyệt ngày 28/12/2026.

**Phong cách** (tóm từ plan-tong 5.3)
- Kiếm Sĩ là *ánh hồn trên thép*, Võ phu là *gió và đất*, Trận sư là *mực*. Nhận ra lớp qua chất liệu, không qua màu.
- Không dùng đỏ, cam, hổ phách cho chiêu của người chơi. Vàng `#ffb52e` chỉ cho bậc cuối. Không có chữ viết hay nét giống chữ. Hoa văn chỉ lấy từ trống đồng Đông Sơn.
- Mạnh hơn là nhiều hơn và lớn hơn. R và F lặng ít nhất 4 khung trước khi trúng.
- Được chồng lõi, quầng và đường xuyên trong **tối đa 8 khung** quanh lúc chạm. Ngoài khoảng đó chỉ một nét chính và một hai nét mảnh.
- Người trúng được viền sáng theo màu lớp, không tô trắng cả người.
- Không quá ba lần lóe lớn mỗi giây. Không trắng cả màn hình. Theo đúng cài đặt *chớp sáng*.
- Video tham chiếu chỉ để học nguyên lý. Không chép tên, hình, hoa văn của trò đó.
- Dấu trên đất nằm dưới cảnh báo của địch, không tô đầy vòng tròn, vùng của mình có răng cưa hoặc hoa văn và vơi dần.

**Ngân sách**
- Trần lượt vẽ với 4 người: 62 ở mức thấp, 96 ở mức vừa. Khung hình không quá 33,3 ms ở mức thấp, 20 ms ở mức khác (`scripts/verify/world-budget.mjs`).
- Võ phu còn 463 tam giác dưới trần 35.000, nên không thêm chi tiết lên người.
- Tổng âm thanh đang là 59,9 giây trên trần 60. Thêm tiếng mới thì phải rút tiếng cũ hoặc xin nâng trần.
- Không `new` trong `update` hay `draw`. Mọi hiệu ứng lấy từ pool, dọn được bằng `clear`, tự tắt khi chiêu bị ngắt.

**An toàn**
- Mỗi PR một nhánh riêng. Gộp vào `main` là tự triển khai cho người chơi thật, nên chờ CI xanh.
- Hỏi chủ dự án trước khi mở cờ, đổi model, chạy Tripo, đổi luật hoặc đổi trần.

## 5. Phase 1 · Đồng bộ và kiểm lại

1. `git fetch`, xem `git status`, chỉ `merge --ff-only`. Có thay đổi chưa commit thì dừng và hỏi.
2. Đọc bảng khoảng cách trong `classes-upgrade-plan.md`. Nếu `main` đã đi tiếp, chụp lại ảnh và đo lại ánh sáng của phần bạn sắp sửa, rồi cập nhật bảng.
3. Báo cáo không quá 35 dòng: điều gì còn đúng, điều gì đã đổi, bước tiếp theo là PR nào.

## 6. Phase 2 · Ma trận

Ma trận đã có, chia ba giai đoạn: **P0** đòn nào cũng thấy rõ, **P1** nhìn là biết ai, **P2** đánh bóng và mở cho người chơi. Khi thêm hoặc đổi một dòng, ghi đủ:

- Chiêu và khung hình hiện tại (không đổi số).
- Ba lớp hiệu ứng: *lấy đà*, *trúng*, *đọng lại*, mỗi lớp ở khung nào, dùng pool nào.
- Tiếng ở khung nào, lấy từ tiếng nào.
- Mức thấp, giảm chuyển động và mắt người khác thì bỏ gì, giữ gì.
- Cách kiểm chứng.

## 7. Phase 3 · Triển khai

Làm lần lượt theo danh sách PR trong plan. **PR 1 chỉ gồm hiệu ứng đòn thường thứ nhất của ba nhân vật, sau cờ `layers`. Làm xong thì dừng, gửi ảnh và phim so sánh, chờ chủ dự án duyệt.** Động tác làm sau cùng, ở PR 6. Mỗi PR:

1. **Bảng trước.** Thời điểm của hình và tiếng nằm trong `marks` và `feel` của chiêu, không viết số khung rải rác trong mã vẽ.
2. **Hiệu ứng sau.** Lớp 4 đến 8 của một đòn đi qua *một* hàm dùng chung nhận bảng số theo nhân vật. Phần riêng nằm ở `src/render/worldEffects.ts`, `worldSword.ts`, `worldFists.ts`, `worldFistSkills.ts`, `worldSeals.ts`, `worldSealSkills.ts`. Tháp dùng lại bốn file cuối qua `src/render/vfx/fists.ts` và `vfx/circles.ts`. Dùng thêm pool nào (`strokes`, `stamps`, `ribbons`, `walls`) thì phải cấp cho cả hai bên.
3. **Động tác** (chỉ ở PR 6) sửa ở `scripts/{ronin,vophu,transu}/clips.mjs`, theo sáu bước và bảng biên độ ở concept mục 3.3. Khung chạm và độ dài clip không đổi.
4. **Chụp trước và sau** ở cùng khung, cả ba nhân vật. Đo lại nhịp sáng và biên độ.
5. **Kiểm tra.** Chạy phần liên quan:

```bash
pnpm typecheck
```
```bash
pnpm test
```
```bash
node scripts/verify/world-skills.mjs --calling fist
```
```bash
node scripts/verify/world-skills.mjs --calling fist --cost --quality low,medium
```
```bash
node scripts/verify/world-feel.mjs --calling sword,fist,seal --moves cuts --who own
```
```bash
node scripts/verify/tower-callings.mjs --calling fist --parts lords,tapes
```

Đổi `fist` thành `seal` cho Trận sư, `sword` cho Kiếm Sĩ. Kiếm Sĩ trong Tháp còn dùng `vfx/slashes.ts` và `vfx/impacts.ts`. `tower-callings.mjs` cần `pnpm build` trước. Đổi clip thì thêm `pnpm assets:check` và `world-motion.mjs --try clips`.

**Một PR chỉ xong khi:** test xanh, băng ghi Tháp chạy lại ra cùng kết quả, lượt vẽ dưới trần, nhịp sáng và biên độ đạt bảng ở mục 6 của plan, và ảnh trước/sau cho thấy tiến bộ mà không cần giải thích. Ảnh không khá hơn thì làm lại, không gộp.

## 8. Báo cáo mỗi lượt

Viết tiếng Việt, câu ngắn, không quá 35 dòng:

- Người chơi thấy gì khác, kèm ảnh trước và sau.
- File đã sửa, tóm tắt thay đổi.
- Cách thử từng chiêu trong game: vào chế độ nào, bấm phím nào, nhìn vào đâu.
- Kết quả kiểm tra, gồm cả phần trượt hoặc chưa chạy.
- Đúng một câu hỏi nếu cần chủ dự án quyết định.
