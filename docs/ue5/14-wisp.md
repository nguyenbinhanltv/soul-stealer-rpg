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

Kết quả làm tròn lên. Ngưỡng kiểm tra của công cụ lần lượt là 0,1 cm, 0,5 độ và 0,01. Phép đo này chỉ kiểm tra clip và tích ma trận. Cần đo tiếp trên đường hiển thị của bản đã cook. Chưa dùng các số này để xác nhận thời điểm bắn hoặc va chạm.
