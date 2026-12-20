# Nhãn Xanh — Sàng lọc bệnh lá nhãn (Open Source)

**Nhãn Xanh** là ứng dụng web mã nguồn mở (giấy phép **MIT**) hỗ trợ bà con nông dân và cộng đồng STEM sàng lọc sớm bệnh **chổi rồng** trên cây nhãn (*Dimocarpus longan*), trò chuyện song ngữ **Việt – Anh** và tra cứu **ngân hàng 3.000 câu hỏi offline**.

> **Lưu ý an toàn:** Mọi kết quả phân tích chỉ mang tính **sàng lọc ban đầu**, không thay thế chẩn đoán chính thức. Ứng dụng không tự kê liều thuốc hóa học; khi có dấu hiệu nghi bệnh chổi rồng hoặc biểu hiện bất thường, vui lòng báo cho cán bộ khuyến nông địa phương kiểm tra trực tiếp.

---

## Tính năng chính

- **Sàng lọc ảnh lá nhãn (Sàng lọc):** Chụp trực tiếp bằng camera sau hoặc chọn ảnh từ thư viện, phân tích theo 3 lớp (`Nghi bệnh chổi rồng`, `Lá khỏe mạnh`, `Không phải lá nhãn`), kèm 4 câu hỏi xác nhận triệu chứng khi độ tin cậy chưa cao.
- **Trò chuyện kiểu Zalo gọn gàng (Trò chuyện):** Gửi chữ, nói bằng giọng nói (**VI / EN**) và gửi ảnh lá nhãn ngay trong khung chat; nhớ tối đa 24 tin nhắn gần nhất và tự lưu lịch sử trên thiết bị.
- **Ngân hàng 3.000 câu hỏi song ngữ (0đ · Offline):** Tìm kiếm không dấu, lọc theo 10 chủ đề, chèn câu trả lời tức thì không tốn lượt AI, hỗ trợ xuất **CSV (Excel)** và **JSON**. Mở thẳng bằng đường dẫn `/?tab=chat&faq=1`.
- **Cài đặt như ứng dụng (PWA):** Hỗ trợ cài lên màn hình chính trên Android/Desktop và hướng dẫn 2 bước cho iPhone/Safari; tự lưu đệm vỏ ứng dụng và 3.000 câu hỏi để xem cả khi mất mạng ngoài vườn.
- **Chạy mô hình riêng offline (tùy chọn):** Có thể tự nạp mô hình MobileNetV2 (TensorFlow.js) ngay trong trình duyệt.
- **Đóng góp ảnh ẩn danh minh bạch:** Công tắc bật/tắt rõ ràng ngay trên màn hình Sàng lọc; ảnh mẫu có sẵn luôn được bỏ qua.

---

## Chạy thử tại máy (Local)

```bash
npm install
cp .env.example .env
# Mở .env và điền GEMINI_API_KEY của bạn (lấy miễn phí từ Google AI Studio)
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

### Biến môi trường

| Biến | Bắt buộc | Mô tả |
| --- | --- | --- |
| `GEMINI_API_KEY` | Có (cho AI máy chủ) | Khóa API đặt phía máy chủ (tuyệt đối không đưa vào mã nguồn công khai). |
| `PORT` | Không | Mặc định `3000`. |
| `APP_URL` | Không | Đường dẫn công khai của ứng dụng sau khi triển khai. |

---

## Triển khai ổn định hơn GitHub Pages

GitHub Pages chỉ phục vụ file tĩnh nên **không chạy được** các cổng AI (`/api/analyze`, `/api/chat`). Để triển khai trọn vẹn và ổn định, bạn có thể chọn một trong các hạ tầng sau:

### 1. Render (dễ nhất từ GitHub)
Dự án đã có sẵn file `render.yaml`:
1. Đẩy mã nguồn lên GitHub (đảm bảo **không** có file `.env`).
2. Vào [Render](https://render.com) → **New** → **Blueprint** → chọn kho GitHub của bạn.
3. Điền biến môi trường `GEMINI_API_KEY` rồi bấm triển khai.
4. Render tự theo dõi trạng thái qua `/api/health`.

### 2. Docker (chạy trên VPS, Railway, Hugging Face Spaces...)
Dự án đã có sẵn `Dockerfile` và `.dockerignore`:

```bash
docker build -t nhan-xanh .
docker run -d -p 3000:3000 -e GEMINI_API_KEY="YOUR_KEY" nhan-xanh
```

Kiểm tra hoạt động tại: `http://localhost:3000/api/health`.

### 3. Tạo lại bộ 3.000 câu hỏi hoặc icon PWA
```bash
node scripts/generate-faq-3000.mjs
node scripts/generate-icons.mjs
```

---

## Nguồn ảnh thật sử dụng trong ứng dụng

Ứng dụng **không** dùng ảnh AI làm ảnh mẫu kiểm tra:
- **Lá nhãn khỏe mạnh:** *Dimocarpus longan leaves* — Gihan Jayaweera (Wikimedia Commons, giấy phép CC BY-SA 3.0).
- **Chùm quả nhãn:** *Longan fruits* — Dinkum (Wikimedia Commons, phạm vi công cộng CC0).

---

## English Summary

**Nhãn Xanh** is an MIT-licensed open-source bilingual (**Vietnamese / English**) Progressive Web App for early screening of witches' broom disease in longan (*Dimocarpus longan*). It combines camera/gallery leaf screening, a compact chat composer with voice input and in-chat scanning, an offline-cached **3,000 bilingual Q&A library** (CSV/JSON exportable, deep-linkable via `/?tab=chat&faq=1`), optional local MobileNetV2 TF.js loading, and server-side `/api/health`, `Dockerfile`, and `render.yaml` blueprints so anyone can self-host securely outside GitHub Pages without exposing `GEMINI_API_KEY`.

## Giấy phép

Phát hành theo [MIT License](LICENSE).
