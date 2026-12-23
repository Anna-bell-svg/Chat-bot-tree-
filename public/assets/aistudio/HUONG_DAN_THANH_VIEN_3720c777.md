# Hướng dẫn thu thập ảnh lá nhãn (bản tạm thời)

> **Bản tạm thời.** Các mục ghi **[CHỜ XÁC NHẬN]** có thể thay đổi sau khi giáo viên xác nhận.

## 1. Mục tiêu

Thu ảnh lá nhãn để huấn luyện AI phân biệt lá khỏe mạnh (K) và lá bệnh chổi rồng (CR), đồng thời nhận ra ảnh không phải lá nhãn.

## 2. Ảnh cần chụp

Mỗi thành viên chụp số ảnh ghi trong PHIEU_PHAN_CONG.csv. Mặc định là **50 ảnh khỏe (K)** và **50 ảnh chổi rồng (CR)** cho mỗi người [CHỜ XÁC NHẬN]. Có cách hiểu khác là tổng 50 + 50 cho mỗi giống; giáo viên sẽ xác nhận trước khi bắt đầu chụp.

| Tình trạng | Bộ phận | Ý nghĩa | Số ảnh tham khảo [CHỜ XÁC NHẬN] |
|---|---|---|---|
| K (khỏe mạnh) | LA | Lá non (lá mới mọc, mềm, màu nhạt hơn) | 20 |
| K (khỏe mạnh) | LA | Lá bánh tẻ (lá đã trưởng thành, xanh đậm) | 20 |
| K (khỏe mạnh) | CH | Chồi hoặc ngọn cây khỏe | 10 |
| CR (chổi rồng) | LA | Lá của cây bị chổi rồng | 20 |
| CR (chổi rồng) | CH | Chồi chổi rồng: nhiều chồi nhỏ mọc dày thành chùm | 20 |
| CR (chổi rồng) | TO | Toàn cây bị chổi rồng | 10 |

Ảnh không phải lá nhãn (tay, đất, nền, lá cây khác) đặt vào **raw_reject/**. Cả nhóm cần ít nhất 100 ảnh loại này. Nhóm trưởng gộp các ảnh này từ mọi thành viên. Khi nộp riêng, công cụ có thể báo cảnh báo về số lượng, bạn có thể bỏ qua cảnh báo đó.

## 3. Cách chụp

- **Nguồn ảnh:** ít nhất **50%** ảnh phải chụp tại vườn nhãn. Phần còn lại có thể lấy từ internet, nhưng phải ghi link và kiểm tra ảnh đúng là bệnh chổi rồng.
- **Một ảnh, một đối tượng chính:** lá, chồi hoặc chùm chiếm phần lớn khung hình.
- **Ánh sáng:** chụp ngoài trời hoặc nơi đủ sáng. Không dùng đèn flash, không chụp ngược sáng.
- **Nền:** ưu tiên nền đơn giản. Tránh chụp qua kính, qua lưới hoặc khi tay đang che lá.
- **Không chỉnh sửa:** không dùng bộ lọc, không cắt ghép, không làm mờ hay tăng sáng.
- **Không có người:** nếu trong ảnh có người, không đưa ảnh đó vào thư mục.
- **Chụp nhiều góc một cây:** được phép. Các ảnh cùng một cây dùng chung một mã cây (cột cay_id).

## 4. Đặt tên file

Mỗi tên file gồm bốn phần, cách nhau bằng dấu gạch dưới:

**Giống_TìnhTrạng_BộPhận_STT.jpg**

| Phần | Các giá trị hợp lệ |
|---|---|
| Giống | HC (Hương chi), DP (Đường phèn), CV (Cùi vân/cùi cổ), MT (Miền thiết), SN (Siêu ngọt), T1 (Nhãn T1) |
| Tình trạng | K (khỏe mạnh) hoặc CR (chổi rồng) |
| Bộ phận | LA (lá), CH (chồi/ngọn), HO (chùm hoa), TO (toàn cây) |
| STT | 4 chữ số, từ 0001 đến 0100 |

Ví dụ về cách đặt tên (chỉ để tham khảo, không phải ảnh thật): `HC_K_LA_0001.jpg`, `DP_CR_CH_0052.jpg`.

Lưu ý:
- STT không được trùng trong cùng một giống, dù là ảnh khỏe hay bệnh.
- Theo bảng nhiệm vụ, ảnh K dùng STT 0001–0050 và ảnh CR dùng 0051–0100 **[CHỜ XÁC NHẬN]**. Công cụ sẽ chỉ cảnh báo nếu khác.
- Phần mở rộng là `.jpg` (hoặc `.jpeg`, `.png`, `.webp`).

## 5. Điền metadata.csv

Mỗi ảnh trong raw_stem/ cần đúng **một dòng** trong metadata.csv. Ảnh trong raw_reject/ không cần dòng riêng.

| Cột | Ý nghĩa | Ví dụ |
|---|---|---|
| file | Tên file, khớp chính xác với tên trong raw_stem/ | HC_K_LA_0001.jpg |
| cay_id | Mã cây. Mỗi cây một mã, ảnh cùng cây dùng cùng mã. Không có khoảng trắng | HC_K_C01 **[CHỜ XÁC NHẬN]** |
| nguon | `thuc_dia` (chụp ở vườn) hoặc `internet` | thuc_dia |
| link_nguon | Để trống nếu `thuc_dia`. Nếu `internet` phải bắt đầu bằng http | https://... |
| nguoi_chup | Tên người chụp (hoặc người tải về) | Nguyễn Văn A |
| ngay | Ngày chụp, dạng năm-tháng-ngày | 2026-12-18 |
| xac_nhan_1 | Mã tình trạng của ảnh: **K** hoặc **CR**. Không ghi tên | K |
| xac_nhan_2 | Người kiểm tra thứ hai, cũng ghi **K** hoặc **CR** | K |
| ghi_chu | Ghi chú nếu cần, có thể để trống | |
| trang_thai_xac_minh | `da_xac_minh` khi người kiểm tra đã xác nhận nhãn; `cho_xac_minh` khi chưa xác nhận; `loai_bo` khi ảnh bị loại. Chỉ ảnh `da_xac_minh` được dùng để huấn luyện | da_xac_minh |

**Quan trọng:** hai cột xac_nhan phải đúng bằng mã tình trạng trong tên file. Nếu tên file là `_CR_` thì cả hai cột phải là `CR`.

Khi lưu bằng Excel, chọn **CSV UTF-8** để không lỗi chữ tiếng Việt.

## 6. Kiểm tra trước khi nộp

**Cách 1 (dễ nhất):** nhấp đúp file `KIEM_TRA.bat` trong thư mục bộ thu thập.

**Cách 2 (cmd hoặc PowerShell):** mở cửa sổ lệnh trong thư mục đó rồi gõ:
- cmd: `python stem_data.py check`
- PowerShell: `python stem_data.py check` hoặc `py -3 stem_data.py check`

Nếu máy báo "python không được nhận dạng", hãy cài Python từ python.org và chọn **Add python.exe to PATH** khi cài. Sau đó mở lại cửa sổ lệnh.

Kết quả hiển thị như sau:
   - **LỖI:** phải sửa hết.
   - **Cảnh báo:** nên xem lại, có thể do giáo viên chưa xác nhận.
   - **KẾT QUẢ: ĐẠT:** mới được nộp.


## 7. Nộp bài

1. Chạy kiểm tra cho đến khi ĐẠT.
2. Dùng DANH_SACH_KIEM_TRA.txt để rà lại.
3. Nén cả thư mục thành zip, đặt tên `NhomX_TenThanhVien_giong.zip`.
4. Nộp cho nhóm trưởng.

## 8. Quyền riêng tư

Đọc LUU_Y_QUYEN_RIENG_TU.txt trước khi chụp ảnh đầu tiên.
