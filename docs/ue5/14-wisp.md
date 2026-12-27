# Wisp · Đối chiếu trước khi vào sân

Bản gốc ở `09d97f4` có 27 xương, 8 clip và 3.444 tam giác. Chạy `python3 scripts/ue5/wisp.py` sau khi đã chuẩn bị gói sân hồ và đặt `UE_ROOT`. Thêm `--install` để chép gói đã qua kiểm tra vào `Content/PondWisp`. Lệnh từ chối ghi đè. Dữ liệu nhập, log và `wisp-diff.json` nằm trong thư mục mới dưới `artifacts/ue5/u09`.

## Co giãn theo trục

Trong clip `bolt`, ngay khung đầu, tỉ lệ của `body` lần lượt là 1,25, 1,2099609375 và 1,25. Các xương con có chuyển động xoay. Tích ma trận của chúng với thân có thể chứa biến dạng xiên. Phép gộp thành một biến đổi vị trí, xoay và tỉ lệ riêng lẻ làm mất phần này.

Khi đọc trực tiếp tư thế không gian component từ UE 5.6.1 trên Mac M4, sai lệch lớn nhất của dữ liệu thô là **26,79 cm** ở `ribbon_2b`, khung 28 của `death`. Interchange cũng cảnh báo nút mang lưới nằm dưới gốc. Giữ nguyên cây xương, thứ tự khung và dữ liệu gốc. Kiểm tra từng trọng số trước khi tách phép co giãn khi hiển thị. Mọi đỉnh có trọng số đều thuộc `body` hoặc một xương con của nó. Xương `root` không chi phối đỉnh nào.

## Phép đo trên Mac M4 với UE 5.6.1

Đóng project nhập rồi mở lại bằng commandlet. Xuất các biến đổi cục bộ từ các clip Unreal. Nhân ma trận theo thứ tự cha con, so với Three.js ở 60 Hz, kể cả khung cuối. Mỗi hàng dưới đây có 437 khung và 11.799 mẫu xương. Cột cuối là sai số tuyệt đối lớn nhất trên một phần tử của ba cột cơ sở để phát hiện cả biến dạng xiên.

| Dữ liệu trong Editor | Vị trí lớn nhất (cm) | Góc lớn nhất (độ) | Sai số cơ sở |
| --- | ---: | ---: | ---: |
| Thô | 0,004298 | 0,005177 | 0,000084 |
| Nén | 0,029448 | 0,283257 | 0,002797 |

Kết quả làm tròn lên. Ngưỡng kiểm tra của công cụ lần lượt là 0,1 cm, 0,5 độ và 0,01. Phép đo này chỉ kiểm tra clip và tích ma trận. Chưa dùng các số này để xác nhận thời điểm bắn hoặc va chạm.

## Ứng dụng Mac Development đã đóng gói

Khi hiển thị, `FPondPose` chuyển biến đổi của `root` và `body` sang biến đổi của component sau khi tính các xương bên dưới. Nhờ vậy phép co giãn tác động sau khi xoay xương con, đúng thứ tự gốc. Không thay đổi clip hay trọng số.

Chạy ứng dụng với `-HonKiemPoseCapture -Unattended -NoSound -stdout -FullStdOutLogOutput`. Đọc đường dẫn thư mục mới từ dòng `Pond pose output` và chạy `node scripts/ue5/wisp-live.mjs "<thư mục Pose>"`. Công cụ đọc ma trận xương trong component và biến đổi của primitive, rồi so với Three.js theo tên clip, chỉ số khung và tên xương. Phép đo không đọc ngược các đỉnh từ GPU.

Đã chạy trên M4, Metal, UE 5.6.1, LOD 0 trong tổng số 1 LOD. Qua 11.799 mẫu, vị trí lớn nhất 0,029448 cm, góc lớn nhất 0,283258 độ và sai số cơ sở 0,002797. Cùng lần chạy đã đối chiếu 2.008 khung ronin, 371 khung Husk và 261 khung chuyển động nối tiếp bằng `runtime-diff.mjs`, không có mẫu trượt ngưỡng.

## Hai đợt đầu trên sân hồ

Chạy `python3 scripts/ue5/mac_pond.py "<gói Mac>" --mode second --diagnostics "<HonKiem/Saved/Diagnostics>"`. Công cụ kiểm tra SHA-256 của băng U01 và từ chối thay thế tệp có nội dung khác. Chế độ này dùng `-HonKiemWaveCapture -HonKiemSecondWave`, dừng ở lần dọn sân thứ hai. Để kiểm tra riêng log Development, dùng `python3 scripts/ue5/check_wave.py --log "<log>" --second`.

Đã chạy Mac Development 5.6.1 trên M4, liên kết lại ứng dụng với dữ liệu vừa đóng gói. Với Metal, đợt đầu vẫn kết thúc ở tick 1.059, 32 mạng, 345 điểm và RNG 3730415965. Chế độ hai đợt đã qua cả Metal và NullRHI, kết thúc ở tick 2.615, 71 mạng, 815 điểm, 129,5 HP, 90 hồn, 4 kiếm, RNG 1375498773 sau 1.260 lần rút số.

- Ghi nhận 7 lần lấy đà trên đúng rig Wisp. Ba lần bị ngắt ở các lượt bắt đầu tại tick 1.505, 1.857 và 2.542.
- Đạn rời tay ở tick 1.737, 2.180, 2.371 và 2.403. Có phản đạn tại 1.757 và nhân vật trúng đòn tại 2.324.
- Khi bắt đầu ngự kiếm tại tick 2.419, ronin dùng clip `ride`. Nếu kiếm còn trong vỏ, phần thân trên dùng `poised` theo `player.ts`.

Phép thử xác nhận diễn biến và ánh xạ nhân vật. Ảnh chế độ chẩn đoán vẫn có HUD kiểm thử của đợt đầu. Chưa dùng các ảnh đó để duyệt giao diện, cảnh báo tầm xa hoặc hiệu ứng. Đợt hai hiện chỉ mở trong phép thử.

### Mở đợt hai từ menu trên Mac 5.9.0

Đã chạy bản Development liên kết lại trên M4 với Metal ở 1280 × 720. Begin, Restart và phép thử băng hai đợt dùng chung điểm khởi tạo lượt Xuân. Trong 29 bước qua AppKit, đã kiểm tra giới hạn hai đợt khi vào trận và chơi lại, rồi chuyển sang tập hai Husk trong cùng tiến trình. Năm màn hình vẫn khớp 245 phần tử với bản gốc trong WebKit.

Khi phát băng U01 bằng `-HonKiemWaveCapture -HonKiemSecondWave -HonKiemWaveInterface`, lớp React hiển thị chọn sen và đợt hai. Đối chiếu log bằng `python3 scripts/ue5/check_wave.py --log <log> --second --metal` xác nhận 13 sự kiện tầm xa, hai rig Wisp, kết thúc ở tick 2.615, hạ 71 địch, 815 điểm, 129,5 máu, 90 hồn, 4 kiếm, trạng thái RNG 1375498773 sau 1.260 lượt rút. Phép thử băng dùng đầu vào đã ghi. Chưa thử chơi trọn hai đợt bằng phần cứng thật.

## Đạn và phản đạn

`scripts/ue5/flame.py --install` dùng tệp shader của Wisp và nhiễu gốc, dựng vật liệu cục bộ cho đạn, đuôi lửa và vùng sáng dưới nước. `package.py` gọi bước này khi cần. `PondFire` nội suy vị trí theo đồng hồ địch với đạn đang tới, theo đồng hồ nhân vật với đạn bị đánh trả. Không dùng giá trị mô phỏng ngẫu nhiên để dựng hiệu ứng.

Đã so 3.600 tick của băng U01 với bộ đệm `vfx.bolts` do web tạo, đặt hệ số nội suy 0,18 phía địch và 0,73 phía nhân vật. Qua 428 mẫu bay tới và 6 mẫu phản lại, ngưỡng sai số tuyệt đối 0,000002 cho các thuộc tính instance và hướng chiếu thử nghiệm. Trên M4 đã thấy lửa đỏ ở tick 1.749 và lửa xanh ở tick 1.762. Kiểm tra hình học trong `check_wave.py --second` đòi 6 đỉnh đạn và 4 đỉnh vùng sáng cho mỗi viên ở cả hai mốc, gấp đôi ở tick 2.417. Chưa đo ngọn lửa trong ảnh phản chiếu hoặc đối chiếu hạt tàn.

### Độ Kiếp trong bản chơi cục bộ

Begin và Restart chạy tới khi mây tan sau đợt hai. Trạng thái tử trận luôn được ưu tiên. Trong Độ Kiếp, bộ đếm chuyển sang đợt 3 như web. Chưa mở nhóm địch tiếp theo ở bản này. `--mode second` vẫn là phép đo riêng dừng ở tick 2.615.

```sh
python3 scripts/ue5/mac_pond.py "$MAC_OUT" --mode ordeal --diagnostics "$DIAGNOSTICS"
```

Đã chạy trên M4, UE 5.9.0 Development liên kết lại, Metal 1280 × 720, với `-HonKiemWaveCapture -HonKiemOrdeal -HonKiemWaveInterface -HonKiemMeasureStorm`. Đã đối chiếu log bằng `check_wave.py --log <log> --metal --ordeal --storm`. Băng thường 12345 cho ba lần sét đánh ở tick 2.839, 2.945 và 3.102. Còn mây tại tick 3.306 và hết ở 3.307. Kết quả 71 mạng, 815 điểm, 130 HP, 97 hồn, 4 kiếm, 5.079 sát thương gây ra và 23 nhận vào. RNG 743663103 sau 1.262 lần rút. Đã thấy màn hình tạm dừng cuối đoạn trong cửa sổ game. Đây là mốc cục bộ không xếp hạng.
