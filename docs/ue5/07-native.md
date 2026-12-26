# U04 · Lõi C++ độc lập

Từ thư mục gốc đã chạy `pnpm install --frozen-lockfile`, dùng `python3 scripts/ue5/native.py` với Clang hoặc `python scripts/ue5/native.py` trong Developer Command Prompt x64 với MSVC. Bản thử dùng C++20, binary64 và tắt gộp phép nhân cộng. Kết quả nằm trong `artifacts/ue5/native`. Không cần khởi động Unreal Editor.

Bộ thử gọi `openTape` trên mô phỏng web, giữ seed bên ngoài tape. C++ đọc từng cụm varint, so trục nguyên, cờ nhấn và giữ, mùa và vị trí khi đọc lại. Sau đó ghi lại và so từng byte. Mẫu thứ hai dùng toàn bộ phím, `preciseDash`, chuyển mùa và giữ phím qua nhiều tick. Có kiểm tra tape cắt dở, thanh trục ngoài biên, số varint quá dài và giới hạn tick.

Trên Mac arm64 với Apple Clang 16.0.0, cả hai mẫu đạt. Lượt 12345 khớp 3.600 đầu vào, 7.269 byte và 1.405 giá trị RNG, kể cả trạng thái từng tick. **Web cung cấp số lượt rút mỗi tick** cho phép thử riêng bộ sinh số. Chưa chứng minh logic chiến đấu C++ gọi RNG đúng lúc.

[CI](../../.github/workflows/ue5-native.yml) chạy chương trình độc lập trên Windows, macOS và Linux cho PR liên quan. Máy Linux còn liên kết chéo chương trình cho Android arm64 bằng NDK của runner. Đây là phép thử C++ thuần. Việc build bằng UBT, đóng gói APK, cài lên thiết bị, kiểm tra nhịp đòn và nghiệm thu replay có bằng chứng riêng. Gửi điểm từ UE vẫn tắt. Kiếm Đường luôn không xếp hạng.
