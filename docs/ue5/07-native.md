# U04 · Lõi C++ độc lập

Từ thư mục gốc đã chạy `pnpm install --frozen-lockfile`, dùng `python3 scripts/ue5/native.py` với Clang hoặc `python scripts/ue5/native.py` trong Developer Command Prompt x64 với MSVC. Bản thử dùng C++20, binary64 và tắt gộp phép nhân cộng. Kết quả nằm trong `artifacts/ue5/native`. Không cần khởi động Unreal Editor.

Bộ thử gọi `openTape` trên mô phỏng web, giữ seed bên ngoài tape. C++ đọc từng cụm varint, so trục nguyên, cờ nhấn và giữ, mùa và vị trí khi đọc lại. Sau đó ghi lại và so từng byte. Mẫu thứ hai dùng toàn bộ phím, `preciseDash`, chuyển mùa và giữ phím qua nhiều tick. Có kiểm tra tape cắt dở, thanh trục ngoài biên, số varint quá dài và giới hạn tick.

Trên Mac arm64 với Apple Clang 16.0.0, cả hai mẫu đạt. Lượt 12345 khớp 3.600 đầu vào, 7.269 byte và 1.405 giá trị RNG, kể cả trạng thái từng tick. **Web cung cấp số lượt rút mỗi tick** cho phép thử riêng bộ sinh số. Xem phép thử riêng cho ba nhát chém bên dưới. Chưa chứng minh thứ tự RNG trong cả lượt C++.

[CI](../../.github/workflows/ue5-native.yml) chạy chương trình độc lập trên Windows, macOS và Linux cho PR chạm vào những tệp mà chương trình được so với. Phần không cần trình biên dịch (giao diện ngoại tuyến, kiểm thử Python, `bind`, `drivers`, `mix`, `sfx`) chạy với mọi thay đổi trong [image.yml](../../.github/workflows/image.yml). Máy Linux còn liên kết chéo chương trình cho Android arm64 bằng NDK của runner. Đây là phép thử C++ thuần. Việc build bằng UBT, đóng gói APK, cài lên thiết bị, kiểm tra nhịp đòn và nghiệm thu replay có bằng chứng riêng. Gửi điểm từ UE vẫn tắt. Kiếm Đường luôn không xếp hạng.

## Khung hình và nhịp địch

`CombatClock.h` giữ bước 1/60 s, giới hạn thời gian khung 0,1 s và xóa phần dư sau bước thứ năm. Trong hitstop, khung dùng để trừ thời gian dừng kể cả khi dừng kết thúc giữa khung. Xử lý yêu cầu dừng sau toàn bộ bước của khung, theo thứ tự và trọng số. `FoeClock` theo dõi Tĩnh Thủy riêng với nhịp 4, 2 rồi 1.

[Digest khung hình](frames-12345.json) được ghi từ Chromium 160.0.8195.19 trên Mac, bản web 09d97f4 ở chất lượng thấp. SHA-256 tính trên JSON của dãy `[dt, from, to, hitstop, alpha, foeAlpha]`. `from` và `to` là tick trước và sau khung. Ở khung cuối chỉ cấp thời gian còn thiếu để chạm tick 3.600. Trường hợp khựng dùng 150 ms ở khung 101, trước khi áp giới hạn. Bốn lịch cố định có lần lượt 1.945, 3.880, 7.723 và 3.876 khung ở 30, 60, 120 Hz và 60 Hz có khựng.

Để so từng khung tại máy đang dùng, chuẩn bị Chromium cho Playwright hoặc đặt biến `CHROMIUM` trỏ đến trình duyệt tương thích, rồi chạy từ thư mục gốc.

```sh
pnpm build
HK_UE5_CAPTURE=1 pnpm exec vitest run tests/ue5-reference.test.ts
node scripts/ue5/frames.mjs
HK_FRAME_TRACES=artifacts/ue5/frames python3 scripts/ue5/native.py
```

Script dùng máy chủ cục bộ, chặn API và đối chiếu input, sự kiện cùng trạng thái trên từng tick với U01. Lịch thứ năm vẽ hình theo `requestAnimationFrame` và dùng đúng delta đo được tại lần chạy. Không dùng tốc độ của lượt này làm số đo hiệu năng. Mỗi lịch đã khớp trên Mac. Khi chỉ chạy `native.py`, bộ thử dùng bốn digest cố định. Tín hiệu dừng và chậm trong bài thử lấy từ mô phỏng web và `Feeling`. Cần kiểm tra độc lập tín hiệu do chiến đấu C++ phát ra và thời điểm hiển thị thật trong UE.

## Ba nhát chém trong lượt 12345

`ronin.check.mjs` lấy một trạng thái ban đầu sau tick 220 khi ronin đang thu kiếm bay. Từ tick 221 đến hết 345, C++ tự đọc tape, tăng bộ đếm, xoay, di chuyển, tìm mục tiêu chém, quyết định dạng đòn, xử lý chạm, sát thương, trừ HP, rút RNG cho chí mạng và phát hồn. Đã chạy 30, 60 và 120 Hz cùng một lần khựng 150 ms ở khung 21 của đoạn cô lập. Đối chiếu sau mỗi bước với `updatePlayer` trên web, trước khi xử lý AI. Các nhát bắt đầu ở 247, 291, 315. Đòn rút trúng 9, 11 và 14 ở 255 với sát thương 78 mỗi mục tiêu. Hai lần chạm 12 ở 300 và 326 gây 17 và 28. Sát thương hiển thị có thể lớn hơn HP còn lại. Chèn lệnh né ở tick 255 làm lệch lần đầu ngay tại 255 và hủy lần chạm đó.

Đây là đoạn cô lập gặp Husk thường. Mỗi tick, web cung cấp danh sách địch theo thứ tự, vị trí, khả năng nhận đòn, HP, số hồn, hệ số tốc độ và sát thương, Tĩnh Thủy và số lượt RNG ngoài khâu cập nhật ronin. So trạng thái RNG sau khâu này, hướng đẩy, số hồn và từng vận tốc ban đầu. Phép thử cô lập không kiểm tra AI hoặc tiến trình. Có phép thử riêng cho lượt thường bên dưới.

Với lệnh chém đầu ở tick 1 khi chưa có địch, web và C++ cùng chạm ở 10, kết thúc ở 25 và hết combo ở 59. Với lệnh né đầu ở 1, hết miễn sát thương ở 20 và có thể né lại ở 52. Giữ nguyên phép trừ binary64 của web. Bài thử còn so lệnh trước, trùng và sau các biên, chém hụt, giữ phím, tra kiếm, đổi hướng sau lệnh né đã đệm và `preciseDash`.

## U06 · Nhận lệnh trước bước mô phỏng

`PondInput.h` nhận cạnh nhấn và trạng thái giữ tách biệt, lấy đúng một mẫu khi mô phỏng tiến một bước. Chế độ mặc định gộp cạnh cùng tick. Chế độ chính xác dùng hàng đợi 16 phần tử, loại bỏ lệnh cũ hơn 200 ms, giữ hướng né tại lúc nhấn và tách hai nhát liên tiếp bằng một tick nhả phím. Khi mất focus hoặc đổi chế độ, xóa lệnh đang chờ. Lớp thiết bị phía ngoài cần xóa cả trạng thái giữ.

Đã chạy `python3 scripts/ue5/native.py` trên Mac. So `InputController` của web với 100 lần nhấn cho mỗi thao tác trong 8 thao tác ở từng chế độ. Có nhấn và nhả giữa hai mẫu, giữ đồng thời, chờ 160 ms, các biên 200 ms, tràn hàng đợi và mất focus. So thêm 600 mẫu với `leanOf` trước khi lượng tử hóa. Kết quả chỉ bao phủ dữ liệu mô phỏng. Chưa đo thiết bị vật lý, độ trễ hiển thị hay số chạm cùng lúc trong Unreal.

## U04 · Mùa xuân, lượt thường 3.600 tick

Từ thư mục gốc, chạy `python3 scripts/ue5/native.py`. Bộ chạy `scripts/ue5/native/pond.cpp` đọc `docs/ue5/ordinary-12345.tape` và seed 12345. Dựng trạng thái từ đầu trang tiêu đề, thời điểm bắt đầu đợt, luồng RNG, lệnh, chuyển động và chiến đấu ở 60 Hz. Không truyền vị trí, kết quả đòn hay số lần gọi RNG của web vào từng tick C++.

Trên Mac arm64 đã chạy ba lần cùng đầu vào bằng Apple Clang với C++20, tắt co phép nhân cộng và fast-math. Mỗi lần `pond.check.mjs` so 1.748.092 giá trị bằng `Object.is`, gồm lệnh, trạng thái cùng số lượt RNG, HP, vị trí, bộ đếm, đòn, địch, mục tiêu, hồn, thứ tự sự kiện, kiếm và danh sách địch đã trúng. Kết quả trùng từng tick, 869 sự kiện và 1.405 lượt RNG của luồng chính. Đầu ra văn bản C++ trên máy thử có cùng SHA-256 trong ba lần. Có thể đặt `HK_POND_TRACE=1` để xem số trường đã so.

Tại tick 3.600, đợt 3 vẫn đang diễn ra. Hạ 77 địch, 885 điểm, 97 hồn, 130 HP. Đã gây 5.603 và nhận 23 sát thương. Độ Kiếp bắt đầu ở 2.615, sét trúng ở 2.839, né ở 3.102, sau đó hồi 9 HP. Bộ so từ chối băng bị ngắt sớm, còn dư đầu vào hoặc đổi mùa.

Phép thử này chỉ bao phủ đường đi đã ghi của Song Kiếm và tự chém. Chưa bao phủ mọi kỹ năng, quái, hình ảnh, trường hiệu ứng hoặc mọi seed. Bài thử CLI không chứng minh bản đóng gói trên từng thiết bị cho ra cùng kết quả. Không dùng đầu ra này để ghi điểm hoặc cấp thưởng. Kiếm Đường luôn không xếp hạng.
