# U02 · Thử công cụ và đóng gói

**U02 đã có bằng chứng chạy trên Mac. Còn thiếu Win64, Android và iOS.** Máy thử là Apple M4, 16 GiB, macOS 15.1 (24B2083) arm64, Metal 3. Dự án dùng Unreal Engine **5.9.0**, CL 61469031, bản Core từ Epic Games Launcher. Trên Mac đặt `export UE_ROOT="/Users/Shared/Epic Games/UE_5.9"`. Turnkey báo Mac hợp lệ với Xcode 16.2. Đã build HonKiemEditor, đóng gói Mac Development arm64, chạy game qua Metal và kiểm tra hai bài UE Automation `HonKiem.School.Backup`, `HonKiem.School.Slots`. Chưa cài phần mở rộng Android và iOS. Không dùng bản mẫu PortLab để xác nhận khả năng đóng gói.

| Đích theo ưu tiên | Kết quả trên máy này |
|---|---|
| Windows | Host Darwin. Không tìm thấy MSVC hoặc Windows SDK. Chưa build Win64, chưa thử máy Windows hay DX12. |
| macOS | Xcode 16.2 (16C5032a), Apple Clang 16.0.0 (1600.0.26.6), SDK 15.2. Đã biên dịch, liên kết và chạy chương trình Objective-C++20 arm64 trên M4. GPU chạy kernel Metal và trả đúng 100 cm từ 1 m. Turnkey của UE 5.9.0 nhận Xcode 16.2 với `MinAllowed_Sdk=15.2.0` và `MaxAllowed_Sdk=27.9.0`. UBT dùng SDK 15.2, đích tối thiểu macOS 14.0. |
| Android | Temurin JDK và javac 21.0.7 arm64. Không tìm thấy Android SDK, NDK, adb hay Gradle. Không thấy điện thoại qua USB. Turnkey không trả trạng thái Android. Chưa build APK. |
| iOS | SDK iPhoneOS 18.2. Đã biên dịch tệp đối tượng arm64 và thư viện Metal. Ba iPhone trong danh sách Xcode đều ngoại tuyến. Keychain báo 0 danh tính ký hợp lệ. Turnkey không trả trạng thái IOS. Chưa liên kết ứng dụng, ký, cài hoặc chạy. |

`LC_ALL=C bash scripts/ue5/apple/probe.sh` tạo kết quả trong `artifacts/ue5/u02/`. Phép thử SDK độc lập này không xác minh trục trong UE, rig hoặc hiệu năng trò chơi. `python3 -m unittest discover -s scripts/ue5` chạy kiểm thử gọi lệnh với tiến trình giả. CI cũng thử chương trình C++ độc lập bằng MSVC, Clang và liên kết chéo cho Android arm64. Các công việc này không đóng gói UE.

## Mốc U02 ban đầu · Mac arm64 · UE 5.6.1 CL 44394996

Ở commit `ed61fcaa79540fe69a8a78df87b87f8b6bff529c` đã chạy Turnkey, biên dịch HonKiemEditor và HonKiem bằng UBT, cook bản đồ `/Engine/Maps/Entry`, stage, đóng gói và lưu `archive/HonKiem.app`. Lần cook dùng 439 gói, tổng kết 0 lỗi và 0 cảnh báo. AutomationTool thoát mã 0. Ứng dụng dùng Metal, ký ad hoc cho máy thử. `codesign --verify --deep --strict` đã đạt. Không có chứng chỉ phát hành, notarization hay phép đo trên M1.

Đã chạy ứng dụng trực tiếp từ thư mục lưu trữ trên M4, dùng `-windowed -ResX=1280 -ResY=720 -NoSplash -NoSound -Unattended -HonKiemProbeCapture`. Log xác nhận vẽ HUD lần đầu. Ứng dụng chụp [ảnh PNG 1280 × 720](mac-u02.png) và thoát mã 0. SHA-256 của PNG là `c6a4653020f63656ca0bad066cb0d13d0a7304830877f8bf392d5645c1097da6`. SHA-256 của tệp thực thi arm64 ở lần này là `98d3ba721b1b9d4c914cdd0d55e446ddde1a644679243aeda3696610697fc3a7`. Dùng HUD để kiểm tra đường khởi động, chưa đo chất lượng hình, âm hoặc hiệu năng của cảnh chiến đấu.

Cùng mã nguồn chạy qua `UnrealEditor HonKiem.uproject -game` với các cờ chụp ở trên và `-ini:Engine:[DevOptions.Shaders]:NumUnusedShaderCompilingThreads=8` trên M4. Log báo hai worker biên dịch shader. [Ảnh 1280 × 720 từ Editor](mac-editor-u02.png) ghi `MacEditor` thay cho `Mac`, cùng UE 5.6.1 và Metal. Tiến trình thoát mã 0. Đây là lần chạy game bằng Editor, chưa kiểm tra thao tác trong giao diện soạn cảnh hay PIE.

Android File Server tạo token trong cấu hình mặc định ở lần thử đầu. Đã tắt plugin này trong dự án, chạy lại từ đầu và xác nhận cấu hình không đổi. Trình chạy kiểm tra một số trường nhạy cảm trước khi gọi công cụ và sau khi đóng gói. Không đưa log thô, khóa ký hoặc ứng dụng đã tạo vào Git.

## Thử dự án tối thiểu

[HonKiem.uproject](../../unreal/HonKiem/HonKiem.uproject) là dự án C++ thử khởi động riêng. Cấu hình dùng bản đồ Entry của engine và HUD hiển thị đích cùng bản vá. Bản thử U02 không dùng tài sản web.

Từ thư mục gốc, đặt `UE_ROOT` tới thư mục chứa `Engine/` của bản cài cần thử. Chạy lệnh đầu, đọc trạng thái SDK trong `turnkey.log` rồi chạy lệnh thứ hai khi SDK phù hợp. Đổi `Mac` thành `Win64` trên Windows, `Android` trên máy đã cài SDK/NDK, sau đó `IOS` trên Mac đã cấu hình ký.

```sh
python3 scripts/ue5/package.py Mac
python3 scripts/ue5/package.py Mac --editor --jobs 1
python3 scripts/ue5/package.py Mac --package --jobs 1
```

Trên bản Core đã thử, cả hai lệnh kiểm tra Android và IOS đều kết thúc với mã 0 từ AutomationTool dù thiếu thông tin nền tảng. Trình chạy yêu cầu đúng một dòng `Status=Valid` của đích đã chọn. Nếu thiếu, sai đích hoặc mâu thuẫn thì dừng trước khi gọi build. `--editor` chỉ biên dịch đích Editor của máy chủ. `--package` bao gồm bước đó.

Mỗi lần chạy dùng thư mục riêng dưới `artifacts/ue5/u02/` để lưu Build.version và log. Lệnh đóng gói yêu cầu Development, Android ASTC. Không tự cài SDK hoặc đưa gói lên thiết bị. Giữ khóa, mật khẩu và hồ sơ ký ngoài repo. Không ghi thông tin ký vào INI. Kiểm tra log trước khi chia sẻ.

Chỉ ghi nhận chạy thành công sau khi cài trên máy đích, lưu ảnh HUD, log, phiên bản engine, compiler, SDK, thiết bị, API đồ họa và commit theo [checklist](05-parity-checklist.md). Trước khi nhập nội dung, cần xác minh riêng quyền sử dụng mẫu ronin từ [Character workshop](../rebuild-plan.md). Chưa có bằng chứng cấp quyền phân phối cho từng tài sản trong lần kiểm tra này.
