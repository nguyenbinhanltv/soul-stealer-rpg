# Hồn Kiếm · Bàn giao phần mở rộng

Nhánh `codex/mmorpg-realms` từ `997ce6e`, dành cho MMORPG web. Mở [kế hoạch tổng](expansion-plan.md), [lộ trình E01–34, V01–06](expansion-delivery.md), [võ cảnh](realm-progression.md) và [cân bằng](expansion-balance.md). Ưu tiên R0–R1, cày lâu dài và giao diện đồng nhất. Giữ nguyên sân hồ, UE5, các worktree khác và game đang phục vụ. Không chạy thử tải, không dùng dữ liệu thật cho bài thử. Thay đổi chưa được đưa lên K3s.

## Mốc tiếp tục

- Đã lưu bản thiết kế và mốc so sánh cục bộ trong `artifacts/realms/baseline` (không đưa vào Git). Máy chủ ban đầu dùng cổng 5188 và 8092. Không đưa `.data` hay thông tin đăng nhập vào Git.
- Kiểm tra bằng `pnpm typecheck`, `pnpm test`, `pnpm build:world` và `pnpm build:world:web`. Dùng PostgreSQL tạm do `scripts/verify/world-fixture.mjs` tạo. Đặt `HK_LOAD_SECONDS=0` khi chạy `pnpm verify:world`.
- Phạm vi chưa có bằng chứng chạy được vẫn là việc cần làm. Không tự bật cơ chế giao dịch hoặc tăng giới hạn người chơi của cụm.
