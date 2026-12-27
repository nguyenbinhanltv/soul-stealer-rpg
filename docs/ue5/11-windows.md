# Tiếp tục Hồn Kiếm trên Windows

Dùng **UE 5.9.0** và nhánh `main` mới nhất. Ưu tiên U02, U07 và Win64 Development. [PR #195](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/195) đã chuyển Editor, Game và công cụ nhập sang bản Epic CL 61469031. CI Windows chạy lõi C++ riêng. Chưa xác nhận build Unreal, DX12 hoặc tay cầm thật trên PC.

## 1. Khôi phục sân hồ

Cần Git, Python 3.11 trở lên và quyền xem [gói Editor nháp](https://github.com/nguyenbinhanltv/soul-stealer-rpg/releases/tag/untagged-1e28b895f3765d024505). Dùng GitHub CLI đã đăng nhập hoặc tải ZIP bằng trình duyệt. Giữ thư mục cũ nếu còn công việc local. Để tránh trùng nội dung UE 5.6, clone vào đường dẫn mới, ngắn.

```powershell
git clone -b main https://github.com/nguyenbinhanltv/soul-stealer-rpg.git HK
cd HK
git remote get-url origin
git status -sb
gh auth status
python scripts/ue5/restore.py
if ($LASTEXITCODE -ne 0) { throw 'Kiểm tra quyền tải và nội dung local' }
```

Nếu có ZIP, bỏ qua `gh auth status` và dùng lệnh sau để khôi phục ngoại tuyến.

```powershell
python scripts/ue5/restore.py "$HOME\Downloads\HonKiem-UE590-Content-48c30a0.zip"
if ($LASTEXITCODE -ne 0) { throw 'Kiểm tra tệp ZIP và nội dung local' }
```

[restore.py](../../scripts/ue5/restore.py) xác minh SHA-256 `07111aa96d741a9e38da664d5ab80369fd3c19205b474675a36370312781ece9` trước khi giải nén. Kết quả bắt đầu bằng `Verified UE 5.9.0`. Gói chứa 287 tệp trong 22 thư mục dưới `unreal/HonKiem/Content`, gồm 270 tài sản UE, 11 JSON, bốn phông và hai giấy phép. Đã tạo mới bằng UE 5.9.0, kiểm tra 127 gói của cảnh, tải lại từ GitHub và so từng tệp trên Mac. Chạy lại với cùng dữ liệu in `already present`. Nếu gặp tệp khác nội dung, công cụ dừng trước khi cài bất kỳ thư mục nào.

Gói mặc định tại `48c30a0` có vân và lớp đá ướt của [PR #204](https://github.com/nguyenbinhanltv/soul-stealer-rpg/pull/204). Nếu cần đối chiếu hình ảnh trước thay đổi, chỉ rõ đường dẫn tới [gói UE 5.9.0 đầu tiên](https://github.com/nguyenbinhanltv/soul-stealer-rpg/releases/tag/untagged-fb87719525ee749d6d5f) khi chạy lệnh ngoại tuyến trong bản sao sạch khác.

Bản cũ `HonKiem-UE5-Content-e1f1f5a.zip` có 158 tệp của UE 5.6.1. Công cụ vẫn đọc bản cũ khi chỉ rõ đường dẫn cho công việc đối chiếu. Dùng riêng một thư mục nếu cần khôi phục mốc này. Không ghép các gói hoặc đưa nội dung sinh ra, chứng chỉ hay khóa ký vào Git.

[Bản Mac 5b126d0](https://github.com/nguyenbinhanltv/soul-stealer-rpg/releases/tag/untagged-71c0ed767f22cf2ab66b) cho Apple Silicon đã mở hai đợt Xuân, Độ Kiếp và bảng kết quả Sandbox. Trên PC chỉ cần gói nội dung Editor. Khi đóng gói, công cụ tự thêm `PondInk/Glints.uasset` nếu bản sao đang dùng có ba vật liệu cũ. Muốn xem trước hiệu ứng Phản Kiếm trong Editor, chạy `python scripts/ue5/ink.py --add-glints` sau khi đặt `UE_ROOT` và trước khi mở Editor lần đầu nếu thiếu tệp này. Đã thử nâng cấp trên Mac và so lại 287 tệp gốc. Giao diện React trong WKWebView hiện chỉ có trên gói Mac Development. Cửa sổ Editor và Win64 dùng HUD thử nghiệm của UE.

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
- **U05–U08** · Mac M4 chạy được bản Development. Bản Mac 5.9.0 đã qua năm lịch khung hình và phép thử Metal 1280 × 720 với 111 sự kiện, 789 mẫu hình học. Hai lượt thắng kết thúc ở tick 268. Đã đối chiếu năm màn hình bằng WebKit trên Mac. Còn khác biệt về ánh sáng, bóng và HUD của các hệ khác. [Các đợt đo trên Mac](09-mac-trial.md) chưa đủ để nghiệm thu hiệu năng. Giữ rig, animation và thời điểm đòn đánh.
- **U09–U12** · Đã thử một phần [chuyển động bằng mã](10-procedural.md), hai bài UE Automation `HonKiem.School.Backup` và `HonKiem.School.Slots` cùng năm lượt thường tử trận đối chiếu với Node. Lần thử tải lại sân 20 lần trên Mac 5.6.1 ghi nhận bộ nhớ giảm 4,319% từ lần 5 đến lần 20. Còn thiếu chiến dịch đầy đủ, thử tải nặng 30 phút, cài mới và nâng cấp. **Kiếm Đường luôn không xếp hạng. Giữ gửi điểm tắt.**
- Tiếp theo thử Win64 trên PC, đối chiếu Mac, rồi Android arm64 trên máy thật và cuối cùng iOS. Giữ log, mã commit, ảnh chụp và kết quả đo của từng hệ riêng. Kiếm Đường luôn không xếp hạng. Chưa phát hành.
