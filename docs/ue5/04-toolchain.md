# U02 · Thử công cụ và đóng gói

**Chưa nghiệm thu U02.** Máy kiểm tra là Apple M4, 16 GiB, macOS 15.1 (24B2083) arm64, Metal 3. Ở lần kiểm tra đầu, `df -h .` báo còn 9,7 GiB. Không tìm thấy Unreal Editor, UnrealBuildTool, RunUAT hay bộ cài UE trong PATH, các thư mục cài thông dụng và kết quả Spotlight. Chưa chốt bản vá UE5. Chưa chạy Turnkey, Unreal Header Tool, Editor, cook hoặc build UE trên hệ nào.

| Đích theo ưu tiên | Kết quả trên máy này |
|---|---|
| Windows | Host Darwin. Không tìm thấy MSVC hoặc Windows SDK. Chưa build Win64, chưa thử máy Windows hay DX12. |
| macOS | Xcode 16.2 (16C5032a), Apple Clang 16.0.0 (1600.0.26.6), SDK 15.2. Đã biên dịch, liên kết và chạy chương trình Objective-C++20 arm64 trên M4. GPU chạy kernel Metal và trả đúng 100 cm từ 1 m. |
| Android | Temurin JDK và javac 21.0.7 arm64. Không tìm thấy Android SDK, NDK, adb hay Gradle. Không thấy điện thoại qua USB. Chưa xác nhận thiết bị Android, chưa build APK. |
| iOS | SDK iPhoneOS 18.2. Đã biên dịch tệp đối tượng arm64 và thư viện Metal. Ba iPhone trong danh sách Xcode đều ngoại tuyến. Keychain báo 0 danh tính ký hợp lệ. Chưa liên kết ứng dụng, ký, cài hoặc chạy. |

`LC_ALL=C bash scripts/ue5/apple/probe.sh` tạo kết quả trong `artifacts/ue5/u02/`. Phép thử SDK độc lập này không xác minh trục trong UE, rig hoặc hiệu năng trò chơi. `python3 -m unittest discover -s scripts/ue5` chạy ba kiểm thử gọi lệnh với tiến trình giả.

## Chạy khi đã có Unreal

[HonKiem.uproject](../../unreal/HonKiem/HonKiem.uproject) là dự án C++ thử khởi động riêng. Cấu hình dùng bản đồ Entry của engine và HUD hiển thị đích cùng bản vá. Chưa nhập tài sản web. Dự án chưa qua biên dịch UE.

Từ thư mục gốc, đặt `UE_ROOT` tới thư mục chứa `Engine/` của bản cài cần thử. Chạy lệnh đầu, đọc trạng thái SDK trong `turnkey.log` rồi chạy lệnh thứ hai khi SDK phù hợp. Đổi `Mac` thành `Win64` trên Windows, `Android` trên máy đã cài SDK/NDK, sau đó `IOS` trên Mac đã cấu hình ký.

```sh
python3 scripts/ue5/package.py Mac
python3 scripts/ue5/package.py Mac --package
```

Mỗi lần chạy dùng thư mục riêng dưới `artifacts/ue5/u02/` để lưu Build.version và log. Lệnh đóng gói yêu cầu Development, Android ASTC. Không tự cài SDK hoặc đưa gói lên thiết bị. Giữ khóa, mật khẩu và hồ sơ ký ngoài repo. Không ghi thông tin ký vào INI. Kiểm tra log trước khi chia sẻ.

Chỉ ghi nhận chạy thành công sau khi cài trên máy đích, lưu ảnh HUD, log, phiên bản engine, compiler, SDK, thiết bị, API đồ họa và commit theo [checklist](05-parity-checklist.md). Trước khi nhập nội dung, cần xác minh riêng quyền sử dụng mẫu ronin từ [Character workshop](../rebuild-plan.md). Chưa có bằng chứng cấp quyền phân phối cho từng tài sản trong lần kiểm tra này.
