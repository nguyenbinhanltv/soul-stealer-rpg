# Tiếp tục Hồn Kiếm trên Windows

Bắt đầu ở **U02 và U07** với UE 5.9.0 và Win64 Development. Mốc Mac trước khi nâng cấp là [5484c4c](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/5484c4c59be69d43b5d21ee7a35f0fa5b1424fcc), cùng cây tệp với [main sau PR #135](https://github.com/nguyenbinhanltv/soul-stealer-rpg/commit/1932184ffe4a944f170c15ce71d6cf5736e1483a). Dùng `main` mới nhất để có cả các công cụ kiểm tra. Gói nội dung vẫn ở mốc e1f1f5a. Chưa xác nhận build UE hoặc chạy DX12 trên PC.

## 1. Khôi phục sân hồ

Dùng Git, Python 3.11 trở lên và GitHub CLI trong PowerShell. Chọn thư mục mới, đường dẫn ngắn. Đăng nhập `gh auth login` với tài khoản có quyền xem Release nháp nếu chưa đăng nhập. Nếu đã có bản sao đang làm việc, giữ nguyên thư mục đó.

```powershell
git clone -b main https://github.com/nguyenbinhanltv/soul-stealer-rpg.git HK
cd HK
git remote get-url origin
git status -sb
gh auth status
python scripts/ue5/restore.py
```

[restore.py](../../scripts/ue5/restore.py) tải riêng gói nội dung từ [Release nháp](https://github.com/nguyenbinhanltv/soul-stealer-rpg/releases/tag/untagged-5ad787807f4b773505db). Công cụ xác minh SHA-256 trước khi giải nén và giữ nguyên các tệp có sẵn. Kết quả mong đợi là `Verified 158 files`. Nếu thấy xung đột, dùng bản clone sạch. Nếu đã tải ZIP, có thể bỏ qua GitHub CLI và chạy lệnh sau tại gốc repo.

```powershell
python scripts/ue5/restore.py "$HOME\Downloads\HonKiem-UE5-Content-e1f1f5a.zip"
```

Dùng lệnh khôi phục cả khi có ZIP. Bản sao gốc giữ nguyên trạng thái Mac sau khi nhập lại vật liệu thép. Trong thư mục tạm, công cụ cập nhật duy nhất mã SHA-256 cũ của `Surface/PondSteel.uasset` trong `Scene.json`, kiểm tra cả 127 gói của cảnh rồi mới cài. Nội dung nhị phân giữ nguyên.

Bốn thư mục dưới `unreal/HonKiem/Content` gồm Generated (128 tệp), PondEffects (21), PondFonts (6) và PondInk (3). Tổng cộng 150 tài sản UE, hai tệp JSON, bốn phông và hai giấy phép. Giữ các tệp phát sinh ngoài Git. Gói Mac không cần cho Win64. Không đưa khóa, token, chứng chỉ, log thô hay cấu hình ký vào PR.

Bản mới tạo thêm cây, bầu trời, phản chiếu, cánh hoa và dải lụa từ nguồn web. Giữ gói 158 tệp ban đầu. Chạy `pnpm install --frozen-lockfile` với Node 24 và pnpm 9.15.9 ở thư mục gốc. Khi đã đặt `UE_ROOT`, bước đóng gói tự tạo các thư mục còn thiếu. Công cụ dừng khi thư mục có sẵn nhưng thiếu tệp. Muốn mở bằng Editor trước thì sau khi khôi phục, tạo lần lượt các phần chưa có.

```powershell
python scripts/ue5/garden.py --install
python scripts/ue5/sky.py --install
python scripts/ue5/mirror.py --install
python scripts/ue5/petals.py --install
python scripts/ue5/ribbons.py --install
python scripts/ue5/grade.py --install
python scripts/ue5/pieces.py --install
python scripts/ue5/coils.py --install
python scripts/ue5/wisp.py --install
```

## 2. Kiểm tra SDK, build và mở game

Cài UE 5.9.0, Visual Studio với C++ cho Unreal và Windows SDK. Theo `Engine/Config/Windows/Windows_SDK.json` trong bản Epic CL 61469031, có thể dùng VS 2022 17.14 với MSVC x64 14.44.35211 trở lên thuộc nhánh 14.44 hoặc VS 2026 với 14.50.35723 trở lên thuộc nhánh 14.50. Chọn SDK 10.0.26100.0. Chỉnh `UE_ROOT` cho đúng nơi cài engine. Chạy lần lượt, dừng khi có lỗi. [package.py](../../scripts/ue5/package.py) yêu cầu Turnkey báo đúng một trạng thái SDK hợp lệ trước khi build.

```powershell
$env:UE_ROOT = 'C:\Program Files\Epic Games\UE_5.9'
python scripts/ue5/package.py Win64
if ($LASTEXITCODE -ne 0) { throw 'Xem turnkey.log' }
python scripts/ue5/package.py Win64 --editor
if ($LASTEXITCODE -ne 0) { throw 'Xem editor.log' }
$project = (Resolve-Path 'unreal/HonKiem/HonKiem.uproject').Path
& "$env:UE_ROOT\Engine\Binaries\Win64\UnrealEditor.exe" $project -game -dx12 -windowed -ResX=1280 -ResY=720 -log
```

Nhấn Enter để tập với hai Husk hoặc M rồi Enter để chơi đợt 32 Husk. Dùng R cho Kiếm Luân trong đợt đầu, WASD di chuyển, J chém, Space né, E phóng kiếm, Q đổi mục tiêu, F bật hoặc tắt tự chém và Esc tạm dừng. Nếu chỉ thấy màn hình thử U02, kiểm tra `Content/Generated/PondData/Scene.json` và log tải tài sản. Thoát Editor trước khi đóng gói.

```powershell
python scripts/ue5/package.py Win64 --package
```

Công cụ in thư mục riêng cho từng lần thử trong `artifacts/ue5/u02/Win64-*/`. Khi thành công, chạy `HonKiem.exe` từ thư mục Windows bên trong `archive`. Lưu commit, phiên bản SDK, GPU, driver, log và ảnh thật theo [checklist](05-parity-checklist.md). Kiểm tra `git diff` vì Editor có thể tự ghi lại DefaultInput.ini. Tách từng thay đổi thành PR nhỏ và chỉ merge sau CI của đúng SHA.

### Kiểm tra đợt 1 trong Editor

Chạy từ gốc repo với Editor đã build và đã đóng phiên trước. Đoạn PowerShell dưới đây dành cho PC, chưa chạy Win64. Dùng thư mục Saved của dự án khi chạy Editor với `-game`. Nếu đổi sang gói Development, xác định Saved thực tế của gói đó trước khi đặt tape.

```powershell
$log = Join-Path $env:TEMP ("HonKiem-wave-" + [guid]::NewGuid() + ".log")
python scripts/ue5/check_wave.py --stage unreal/HonKiem/Saved/Diagnostics
if ($LASTEXITCODE -ne 0) { throw 'Kiểm tra tệp U01 hiện có' }
$editor = Join-Path $env:UE_ROOT 'Engine\Binaries\Win64\UnrealEditor.exe'
$argsUE = @("`"$project`"", "-game", "-dx12", "-windowed", "-ResX=1280", "-ResY=720",
            "-Unattended", "-NoSound", "-HonKiemWaveCapture", "-abslog=`"$log`"")
$run = Start-Process -FilePath $editor -ArgumentList $argsUE -PassThru -Wait
if ($run.ExitCode -ne 0) { throw "Xem $log" }
python scripts/ue5/check_wave.py --log "$log"
if ($LASTEXITCODE -ne 0) { throw "Đợt đầu chưa khớp. Xem $log" }
```

So với [kết quả Mac](12-mac-spring.md). Kiểm tra riêng trong log rằng máy dùng DX12. Kết quả đợt đầu chỉ đến tick 1.059. Giữ phép thử 3.600 tick riêng biệt. Nếu đổi mã C++, build lại Editor trước khi kiểm tra.

## 3. Kiểm thử độc lập và dựng lại từ nguồn

Trong Developer PowerShell x64 có `cl`, Node 24 và pnpm 9.15.9, chạy từ gốc repo.

```powershell
pnpm install --frozen-lockfile
python -m unittest discover -s scripts/ue5
python scripts/ue5/native.py
```

Các phép thử C++ này độc lập với UE. Khi không có quyền tải ZIP, có thể thử tạo lại nội dung từ [nguồn đã khóa](08-pond.md) trong bản clone mới với `UE_ROOT` đã đặt, gói web đã cài, `dwebp` và `ffmpeg` trên PATH. Không chạy quy trình nhập chồng lên gói khôi phục. Quy trình nhập toàn bộ trên Windows vẫn cần kiểm chứng.

```powershell
python scripts/ue5/stage.py --install-preview
python -m venv artifacts/ue5/fonts-env
$fonts = '.\artifacts\ue5\fonts-env\Scripts\python.exe'
& $fonts -m pip install fonttools==4.69.1 brotli==1.2.1
& $fonts scripts/ue5/fonts.py
python scripts/ue5/effects.py --install
python scripts/ue5/ink.py --install
```

## 4. Kết quả cần giữ khi chuyển máy

- **U01–U04** · [Web 09d97f4](01-reference.md), 25 GLB, 135 clip. Lượt thường seed 12345 dài 3.600 tick ở 60 Hz. Bắt đầu chém ở 247, 291, 315 và trúng ở 255, 300, 326. Kết thúc mẫu khi đang chơi ở đợt 3 với 77 mạng, 885 điểm, 130 HP và 1.405 lần rút RNG. Trạng thái RNG là 664569306.
- **U05–U08** · Mac M4 chạy được bản Development. Bản giải nén đã qua năm lịch khung hình và phép thử Metal 1280 × 720 với 111 sự kiện, 789 mẫu hình học. Hai lượt thắng kết thúc ở tick 268. Còn sai khác ánh sáng, bóng và HUD. [Các đợt đo trên Mac](09-mac-trial.md) chưa đủ để nghiệm thu hiệu năng. Giữ rig, animation và thời điểm đòn đánh.
- **U09–U12** · Đã thử một phần [chuyển động bằng mã](10-procedural.md), hai bài UE Automation `HonKiem.School.Backup` và `HonKiem.School.Slots` cùng năm lượt thường tử trận đối chiếu với Node. Lần thử tải lại sân 20 lần trên Mac ghi nhận bộ nhớ giảm 4,319% từ lần 5 đến lần 20. Còn thiếu chiến dịch đầy đủ, thử tải nặng 30 phút, cài mới và nâng cấp. **Kiếm Đường luôn không xếp hạng. Giữ gửi điểm tắt.**
- Tiếp theo thử Win64, đối chiếu với Mac, sau đó Android arm64 trên máy thật và cuối cùng iOS. Chưa phát hành. Gói QA trong Release chứa `index.html` để so ảnh và `ci.html` để tra 73 PR cùng 139 lượt chạy workflow. Giải nén cả gói trước khi mở.
