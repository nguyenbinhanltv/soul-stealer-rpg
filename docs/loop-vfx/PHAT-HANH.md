# Phát hành, mỗi 10 vòng

Chủ game đã cho phép; xem mục "Quyền commit và phát hành" trong [MASTER.md](MASTER.md). Chỉ gồm những gì đã thắng phiếu.

## Trước PR

1. Ghép `origin/main`, chạy `pnpm build`, rồi kiểm tra. `tower-callings.mjs` cần bản build đó. Chạy các phần không phụ thuộc nhau cùng lúc.

```bash
npx tsc --noEmit
npx vitest run --dir tests --maxWorkers 2 --shard 1/2
npx vitest run --dir tests --maxWorkers 2 --shard 2/2
(cd scripts/ue5 && python -m unittest discover -s .)
node scripts/verify/world-arena-skills.mjs --who own,other
node scripts/verify/tower-callings.mjs --calling fist --parts open,lost,keys,tapes
node scripts/verify/tower-callings.mjs --calling seal
```

2. Ngân sách của bản build, theo mục `budgets.mjs` trong `docs/checks.md`.
3. Đụng `weld.ts`, `hides.ts`, `stylized.ts` hoặc `outfit.ts` thì thêm `world-wardrobe.mjs --part=look` và `world-arena.mjs`.
4. Xóa công tắc tạm. Cờ mới trong `src/flags.ts` phải có dòng trong `docs/STATUS.md`; `tests/switches.test.ts` giữ điều này.

Lỗi đã biết từ trước, không phải của vòng lặp: `tower-callings --calling fist --parts lords` dừng ở Cửu Vĩ Hồ.

## PR

- Đẩy nhánh bằng một lệnh riêng: `git push origin loop/vfx-nhan-vat`.
- Mô tả tiếng Anh: thay đổi gì, số phiếu từng thứ, cặp thua nặng nhất, giá, điều chưa kiểm. Kết bằng dòng ghi công của Claude Code.
- CI đỏ vì không có máy chạy thì chạy lại đúng việc đó một lần. Đỏ vì mã thì sửa.

## Gộp

```bash
node D:/METAGRIT/nhan-vat-3d/cong-cu/phat-hanh.mjs xem
node D:/METAGRIT/nhan-vat-3d/cong-cu/phat-hanh.mjs khoa chieu-q
node artifacts/look/q3/trang-luat.mjs CHUOI
node artifacts/look/q3/phat-hanh.mjs PR CHUOI
node D:/METAGRIT/nhan-vat-3d/cong-cu/phat-hanh.mjs nha chieu-q
```

`CHUOI` là một chuỗi chỉ có trong bản mới, như tên một ảnh mới hoặc một mã màu mới. Lệnh `trang-luat.mjs` phải báo **chưa** thấy nó trước khi gộp; lệnh sau đó chờ tới khi trang có nó. Vòng lặp này không đổi luật, nên không dùng tên luật được.

- Hai lệnh trong `artifacts/look/q3/` chỉ có ở worktree này, vì git bỏ qua thư mục đó. Lệnh gộp tự chờ CI xanh và tự dừng nếu không giữ khóa.
- `D:/METAGRIT/nhan-vat-3d/nhat-ky/DUNG-PHAT-HANH` có mặt thì chờ.
- Lệnh gộp bị chặn thì **không tìm đường khác**. Nhả khóa, làm tiếp trên nhánh, và hỏi chủ game ở cuối lượt.
- Lên trang rồi thì mở trang, chơi thử một trận Tháp mỗi lớp, ghi sổ, nhả khóa.
- Chưa bao giờ thử trên điện thoại thật: nói rõ điều này trong mỗi báo cáo phát hành.
