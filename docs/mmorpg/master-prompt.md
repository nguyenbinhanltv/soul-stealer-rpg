# Master prompt · Hồn Kiếm MMORPG

Bạn phụ trách thiết kế game, cân bằng tiến trình nhân vật và kiến trúc multiplayer cho **Hồn Kiếm** trong repo `soul-stealer-rpg`. Hãy lập kế hoạch triển khai một chế độ **thế giới mở PvE nhiều người chơi**, nơi mỗi người nuôi một kiếm sĩ lâu dài, tự chọn đường khám phá, săn quái lấy hồn, luyện phi kiếm và hợp sức với người lạ.

**Câu hỏi phải trả lời được sau khi đọc kế hoạch** — Tối nay tôi có 20 phút, muốn luyện lối đánh phản đòn. Tôi nên đến đâu, đánh thế nào, mang gì về, nhân vật thay đổi ra sao và ngày mai tôi có lý do gì để trở lại?

Chỉ lập kế hoạch. Viết bằng tiếng Việt, giữ nguyên tên tệp, hàm và lệnh. Nếu có quyền ghi vào repo, tạo hoặc cập nhật `docs/mmorpg/plan.md` và tóm tắt trong chat. Nếu chỉ có chat, trả toàn bộ kế hoạch dưới dạng Markdown. Không sửa mã game, cài thư viện, mở PR hay triển khai hạ tầng trong lượt này.

## 1. Chốt phạm vi và kiểm tra mã nguồn

Ưu tiên yêu cầu mới nhất của chủ dự án. Khi chưa có thêm thông tin, dùng các **giả định để lập kế hoạch** sau và nêu rõ điều gì sẽ thay đổi nếu giả định sai.

- Làm trước trên web hiện có, phục vụ nhóm phát triển nhỏ. UE5 là hướng riêng. Chỉ nêu phần dữ liệu, luật và giao thức có thể chia sẻ với bản port.
- Chơi một mình vẫn tiến bộ được. Gặp người khác ngoài bản đồ mà không cần tạo phòng. Tổ đội có lợi khi phối hợp. Để PvP, bang hội, chợ giao dịch và liên máy chủ sang giai đoạn sau.
- Bản thử đầu tiên cần hai trình duyệt độc lập. Mục tiêu thử tải tiếp theo là 20 người cùng một vùng. Đây là mốc thí nghiệm. Hãy đề xuất cách đo giới hạn thực tế trước khi tăng số người hoặc mở nhiều vùng.
- Người chơi vẫn vào được game cũ khi dịch vụ MMORPG tắt. Giữ nguyên lượt thường, thử thách ngày, đấu tay đôi, Sandbox, Kiếm Đường, replay và bảng xếp hạng.

Đọc hướng dẫn của repo và kiểm tra HEAD. Nếu có `.codegraph/` ở gốc, dùng CodeGraph trước khi tìm hoặc đọc mã. Dùng bảng dưới để bắt đầu. Đối chiếu với mã và test hiện tại, ghi rõ phần **đã có**, **cần tách hoặc sửa** và **cần xây mới**. Ghi đường dẫn kèm tên hàm hoặc kiểu dữ liệu cho từng nhận định quan trọng. Nếu thiếu quyền đọc, đánh dấu phần chưa xác minh.

| Cần kiểm tra | Điểm bắt đầu |
| --- | --- |
| Chế độ chơi, phạm vi web và UE5 | `README.md`, `docs/ARCHITECTURE.md`, `docs/sword-school.md`, `docs/ue5/README.md` |
| Mô phỏng 60 Hz, một `SimState.player`, sân tròn bán kính 15 m, quái theo đợt | `src/game/{types,world,sim,config,arena,waves}.ts` |
| Thời điểm ra đòn, né, đỡ, phi kiếm, hồn và sức mạnh trong lượt | `src/game/{player,combat,parry,still,blade,orbs,progression}.ts` |
| Kỹ năng, bộ trang bị, XP và ba preset Kiếm Đường lưu cục bộ | `src/game/{schoolBuild,schoolCombat}.ts`, `src/storage/{school,portable}.ts`, `tests/school-progression.test.ts` |
| Vòng lặp, điều khiển, camera, tải tài sản và HUD | `src/engine/{GameApp,input,AssetScheduler}.ts`, `src/render/{camera,contracts,quality}.ts`, `src/ui/store.ts` |
| Tape, replay và máy chủ Node/SQLite xác minh lượt chơi | `src/game/{tape,replay}.ts`, `src/net/ladder.ts`, `server/{main,protocol,judge,store}.ts` |
| Phát hành và kiểm thử | `package.json`, `.github/workflows/image.yml`, `docs/DEPLOYMENT.md`, `deploy/nginx/`, `deploy/k3s/app.yaml` |

## 2. Thiết kế một chuyến săn có thể chơi thử

Mở đầu bằng trải nghiệm người chơi. Kể lại **một chuyến săn 20 phút** theo từng mốc thời gian, từ khi vào thế giới đến lúc đăng nhập lại. Dùng hành trình gợi ý dưới đây hoặc thay bằng phương án tốt hơn và giải thích lý do. Tên địa điểm, công thức chế tạo và phần thưởng mới đều là đề xuất.

> Ở Bến Đèn, người chơi chọn luyện phản đòn. Qua Trúc Lâm, họ có thể dụ quái vào đường tre đổ để kiếm nguyên liệu ổn định, hoặc men theo tiếng chuông đến Quỷ Môn. Một kiếm sĩ lạ đang phá cửa. Người chơi đỡ đạn, bảo vệ đồng đội và cùng giải phóng số hồn bị giữ. Trở về bến, họ đổi nguyên liệu lấy một biến thể chiêu. Trong chuyến sau, họ thử chiêu mới trên cùng loại quái để cảm nhận khác biệt.

- Vẽ sơ đồ đường đi nhỏ bằng văn bản. Bản đầu có một bến an toàn, hai tuyến săn nối nhau trong cùng vùng, một lối tắt có thể khám phá và một sự kiện công cộng. Ghi thời gian di chuyển, mật độ quái, tầm truy đuổi, hồi sinh, điểm hồi phục và cách quay lại khi chết. Cho thấy thế giới tiếp diễn khi một người rời đi.
- Nêu cách chuyển Trúc Lâm và Quỷ Môn từ sự kiện theo đợt thành cơ chế theo địa điểm. Ai làm tre đổ, ai chịu sát thương, khi nào cổng mở lại, người đến muộn thấy gì? Đưa ra phương án khi chỉ có một người hoặc khi quá đông người cùng săn.
- Mô tả tín hiệu trên bản đồ, hướng dẫn nhìn thấy trong cảnh và HUD. Người chơi cần biết đường đi, lý do nhận thưởng và còn thiếu gì để nâng cấp. Giữ cảnh báo đòn đánh dễ đọc giữa nhiều phi kiếm, kể cả trên màn hình cảm ứng.
- Sau chuyến đầu, thiết kế một chuỗi nhiệm vụ ngắn mở đường sang vùng mới và một lý do để người chơi kỳ cựu quay lại giúp người mới. Chẳng hạn, người chơi có thể theo Vong Thuyền đến Băng Hồ, tìm cách vượt hồ theo mùa rồi quay về bến gọi đồng đội săn boss. Nêu cách ra hiệu, lập tổ đội, cùng theo dõi mục tiêu và tiếp tục khi một thành viên rời nhóm. Ghi rõ phần dành cho giai đoạn sau.

## 3. Chứng minh nhân vật đáng để cày

Ưu tiên phần này ngang với kiến trúc mạng. Đưa ra **một mô hình cân bằng có số liệu tính được**. Gắn nhãn số liệu giả định, ghi đơn vị và công thức để có thể thay đổi từng tham số.

1. Lập bảng phân biệt sức mạnh tạm thời trong trận, tiến trình nhân vật lưu trên máy chủ và thành tích cục bộ. Quyết định số phận của hồn, nhiệt huyết, cấp phi kiếm, cảnh giới, thông thạo, kỹ năng, vũ khí, bùa và cộng hưởng khi chết, đổi vùng hoặc thoát game. Tránh cộng hai lần cùng một hệ số sức mạnh.
2. So sánh hai hướng xây dựng nhân vật, ví dụ phản đòn `focus → riposte` và lướt kết liễu `pursuit → flow`. Cho ví dụ trước và sau nâng cấp trên cùng một kẻ địch. Nêu điểm yếu, cách đổi hướng, chi phí hoàn điểm và cách giữ giá trị của kỹ năng điều khiển. Tính thời gian chạm trần `mastery(xp)` nếu giữ luật Kiếm Đường để quyết định phần nào phù hợp với hành trình nhiều tuần.
3. Cho bảng mục tiêu sau 5 phút, 20 phút, 2 giờ, 7 ngày và 30 ngày. Nêu giả định số phút chơi mỗi ngày. Mỗi mốc phải mở một lựa chọn hoặc cách chơi cụ thể. Nêu việc người đã chạm trần sức mạnh còn muốn theo đuổi.
4. **Tính thử cả hai tuyến săn trong 20 phút** với cùng một nhân vật. Tính thời gian đi, đánh, chờ và về bến. Từ số quái, XP, tỉ lệ rơi, thưởng sự kiện và chi phí nâng cấp, suy ra XP/giờ, lượng vật liệu kỳ vọng, số chuyến cần thiết và giới hạn số chuyến nếu liên tục trượt đồ hiếm. Cho một ví dụ số dư trước và sau khi nâng cấp. Kiểm tra lại khi tốc độ hạ quái tăng 30% hoặc bãi săn đông gấp đôi.
5. Chốt quy tắc chia thưởng cho người gây sát thương, đỡ đòn, hỗ trợ, đến muộn, đứng yên và người cấp cao đi cùng người mới. Minh họa bằng một lần phá cổng có ba người đóng góp khác nhau. Xử lý tranh quái, farm vô hạn quái do cổng sinh, đồ trùng, túi đầy và lạm phát nguyên liệu. Phân biệt tự chém sẵn có với bỏ máy hưởng thưởng.

## 4. Thiết kế đường đi từ game hiện tại đến thế giới chung

Vẽ sơ đồ client → dịch vụ thế giới → mô phỏng vùng → lưu nhân vật. Đánh dấu phần có thể nằm chung một tiến trình ở bản đầu. So sánh hai phương án khả thi theo công sức, chi phí vận hành, độ trễ và khả năng khôi phục. Chọn một phương án, nêu điều kiện đo được để đổi kiến trúc.

- **Mô phỏng.** Chỉ ra cách tách luật dùng chung khỏi `World` một người. Giải quyết ID và chủ sở hữu phi kiếm, chọn mục tiêu của quái, va chạm theo vùng, sinh quái độc lập với `wave.number`, phạm vi nhận cập nhật và tải dần địa hình. Giữ luồng replay cũ, kể cả hợp đồng `replay(tape, seed, mostTicks)`.
- **Cảm giác chiến đấu.** Chọn tần số mô phỏng, gửi lệnh và gửi trạng thái riêng. Giải thích cách bảo toàn cửa sổ đỡ đòn tính bằng tick, dự đoán di chuyển, sửa sai và nội suy người khác. Mô tả hai người cùng đánh một quái khi một người kích hoạt Tĩnh Thủy, mở menu hoặc mất kết nối. Không để một client dừng đồng hồ toàn vùng. Cho một dòng thời gian minh họa đỡ đòn ở RTT 100 ms.
- **Giao thức.** Máy chủ quyết định vị trí hợp lệ, trúng đòn, HP, thưởng và kho đồ. Lập bảng thông điệp tối thiểu cho vào vùng, điều khiển, cập nhật, kết quả chiến đấu, thưởng và kết nối lại. Ghi chiều gửi, phiên bản, số thứ tự, giới hạn tần suất, cách xử lý lệnh trễ, trùng và sai phiên bản.
- **Dữ liệu.** Phác thảo quan hệ giữa tài khoản, phiên, nhân vật, kỹ năng, kho, trang bị và lịch sử thưởng. Chỉ rõ khóa, ràng buộc, giao dịch và thời điểm lưu. Không chuyển XP hoặc vật phẩm từ `hon-kiem.school`, bản sao lưu hay điểm xếp hạng thành tài sản online. Nếu cho sao chép preset, máy chủ phải kiểm tra quyền sở hữu.
- **Mỗi người đủ điều kiện chỉ nhận thưởng một lần khi cổng vỡ.** Theo dấu từ lúc cổng vỡ đến lúc HUD xác nhận. Chỉ ra cách phân biệt hai lần cổng hồi sinh, phục hồi khi máy chủ dừng trước hoặc sau khi ghi dữ liệu, khi phản hồi bị mất và khi hai tab cùng đăng nhập. Giao dịch nâng cấp cũng phải tránh trừ nguyên liệu hai lần.
- **Mở rộng sau thử tải.** Tách số người online toàn thế giới khỏi số người tập trung ở cùng một boss. Nêu ngưỡng cần chia vùng, cách giữ tổ đội ở cùng nhau và cách chuyển quyền điều khiển nhân vật giữa hai máy chủ vùng. Giải thích cách xử lý khi vùng đích đầy hoặc dừng giữa lúc chuyển, sao cho nhân vật chỉ xuất hiện ở một nơi.
- **Vận hành.** Dự trù CPU, bộ nhớ, băng thông mỗi người và chi phí ghi dữ liệu theo giả định tải. Kiểm tra đường kết nối qua nginx, CSP, giới hạn pod, cập nhật phiên bản, sao lưu và diễn tập khôi phục. Nêu cách đóng riêng chế độ online khi có lỗi. Giữ dịch vụ bảng xếp hạng và dữ liệu cũ độc lập.

## 5. Biến kế hoạch thành các PR có thể nghiệm thu

Chia thành các mốc dưới đây. Với mỗi mốc, nêu phần người chơi thử được, phần chủ động hoãn và điều kiện để đi tiếp.

| Mốc | Bằng chứng mong đợi |
| --- | --- |
| P0 · Đo hiện trạng | Có mẫu đối chiếu combat, replay, hiệu năng và thử nghiệm rủi ro khó nhất khi hai người cùng tác động lên một quái. |
| P1 · Chuyến săn đầu tiên | Hai trình duyệt gặp nhau ngoài bến, cùng phá cổng, nhận thưởng riêng, nâng cấp rồi đăng nhập lại. Chơi một mình vẫn hoàn thành được. |
| P2 · Thử nghiệm dài ngày | Có tổ đội, hai hướng phát triển khả thi, số liệu so sánh tuyến săn, thử tải 20 người và thử mất kết nối giữa giao dịch. |
| P3 · Mở rộng thế giới | Chuyển vùng an toàn, thêm nội dung theo kết quả chơi thử, xác định sức chứa từng vùng, thử phục hồi và phát hành từng nhóm người chơi. |

Lập backlog theo thứ tự phụ thuộc với mã `M01…`. Mỗi PR ghi kết quả quan sát được, tệp hiện có và tệp dự kiến tạo, phụ thuộc, ước lượng theo khoảng ngày công, rủi ro, cách kiểm tra và cách quay lui. Nêu giả định nhân lực, đường găng và phần cắt trước nếu nguồn lực giảm một nửa. Viết chi tiết ba PR đầu để lập trình viên có thể bắt đầu ngay.

## 6. Cách giao và tự kiểm tra kế hoạch

Trình bày theo thứ tự từ chuyến săn mẫu, bản đồ, bảng cân bằng, kiến trúc, dữ liệu, backlog đến kiểm thử. Ghi riêng quyết định còn mở và khuyến nghị mặc định. Mỗi tính năng của chuyến săn đầu tiên phải truy được đến ít nhất một PR và một tiêu chí nghiệm thu.

- Đề xuất ngưỡng đạt, cách đo và môi trường đo cho thời gian vào vùng, FPS, độ trễ phản hồi, thời gian xử lý tick p95, băng thông, thời gian tới nâng cấp đầu tiên và chênh lệch hiệu suất giữa hai tuyến. Nêu cách kiểm tra người chơi có thực sự đổi lối đánh sau nâng cấp.
- Lập ma trận thử với hai trình duyệt, mạng trễ hoặc chập chờn, nhiều người tập trung ở cổng, khởi động lại máy chủ và tắt online. Bao gồm trường hợp mất mạng ngay sau khi ghi thưởng, đăng nhập lại thấy đúng một phần thưởng, không đổi XP Kiếm Đường và không phát sinh điểm xếp hạng.
- Đối chiếu các lệnh kiểm tra hiện có như `pnpm typecheck`, `pnpm test`, `pnpm assets:check`, `pnpm build` và các bước kiểm tra trình duyệt trong CI. Phân biệt test sẵn có, test cần viết và kết quả thực đo. Không báo đạt nếu chưa chạy.

Kết thúc bằng **việc nên làm đầu tiên**, rủi ro mà việc đó kiểm chứng và một kịch bản demo ngắn để chủ dự án quyết định có đầu tư tiếp.
