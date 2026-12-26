# U04 · Lõi C++ độc lập

Từ thư mục gốc đã chạy `pnpm install --frozen-lockfile`, dùng `python3 scripts/ue5/native.py` với Clang hoặc `python scripts/ue5/native.py` trong Developer Command Prompt x64 với MSVC. Bản thử dùng C++20, binary64 và tắt gộp phép nhân cộng. Kết quả nằm trong `artifacts/ue5/native`. Không cần khởi động Unreal Editor.

Bộ thử gọi `openTape` trên mô phỏng web, giữ seed bên ngoài tape. C++ đọc từng cụm varint, so trục nguyên, cờ nhấn và giữ, mùa và vị trí khi đọc lại. Sau đó ghi lại và so từng byte. Mẫu thứ hai dùng toàn bộ phím, `preciseDash`, chuyển mùa và giữ phím qua nhiều tick. Có kiểm tra tape cắt dở, thanh trục ngoài biên, số varint quá dài và giới hạn tick.

Trên Mac arm64 với Apple Clang 16.0.0, cả hai mẫu đạt. Lượt 12345 khớp 3.600 đầu vào, 7.269 byte và 1.405 giá trị RNG, kể cả trạng thái từng tick. **Web cung cấp số lượt rút mỗi tick** cho phép thử riêng bộ sinh số. Chưa chứng minh logic chiến đấu C++ gọi RNG đúng lúc.

[CI](../../.github/workflows/ue5-native.yml) chạy chương trình độc lập trên Windows, macOS và Linux cho PR liên quan. Máy Linux còn liên kết chéo chương trình cho Android arm64 bằng NDK của runner. Đây là phép thử C++ thuần. Việc build bằng UBT, đóng gói APK, cài lên thiết bị, kiểm tra nhịp đòn và nghiệm thu replay có bằng chứng riêng. Gửi điểm từ UE vẫn tắt. Kiếm Đường luôn không xếp hạng.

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
