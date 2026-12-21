# Nhãn Xanh — Phiên bản 0.2 (v0.2.0)

Ứng dụng web mã nguồn mở (giấy phép **MIT**) hỗ trợ bà con sàng lọc sớm bệnh **chổi rồng** trên cây nhãn (*Dimocarpus longan*), trò chuyện song ngữ **Việt – Anh** và tra cứu **ngân hàng 3.000 câu hỏi offline**.

> **Lưu ý an toàn:** Mọi kết quả phân tích chỉ mang tính **sàng lọc ban đầu**, không thay thế chẩn đoán chính thức. Ứng dụng không tự kê liều thuốc hóa học; khi nghi bệnh chổi rồng hoặc có dấu hiệu bất thường, vui lòng liên hệ cán bộ **khuyến nông** địa phương để kiểm tra trực tiếp trước khi xử lý.

### Mục lục nhanh / Quick Navigation
1. [Giới thiệu dành cho bà con & người xem (Tiếng Việt)](#1-giới-thiệu-dành-cho-bà-con--người-xem-tiếng-việt)
2. [Hướng dẫn dành cho nhà phát triển (Tiếng Việt)](#2-hướng-dẫn-dành-cho-nhà-phát-triển-tiếng-việt)
3. [Overview for Users & Growers (English)](#3-overview-for-users--growers-english)
4. [Developer Guide (English)](#4-developer-guide-english)

---

## 1. Giới thiệu dành cho bà con & người xem (Tiếng Việt)

**Nhãn Xanh** được thiết kế gọn nhẹ, chữ to dễ đọc, bấm vừa ngón tay cái để bà con trồng nhãn, học sinh làm dự án STEM và người yêu cây ăn trái có thể dùng ngay trên điện thoại hoặc máy tính bảng — **không cần đăng nhập**.

### Bà con có thể làm gì với Nhãn Xanh?
- **Chụp lá nhãn kiểm tra nhanh (mục Sàng lọc):** Mở thẳng máy ảnh sau hoặc chọn ảnh có sẵn để kiểm tra theo 3 nhóm dễ hiểu: **Nghi bệnh chổi rồng**, **Lá khỏe mạnh** và **Không phải lá nhãn**. Nếu ảnh chưa rõ, ứng dụng mời bà con trả lời 4 câu hỏi triệu chứng ngắn để gợi ý bước tiếp theo an toàn.
- **Hỏi đáp gần gũi (mục Trò chuyện):** Thanh nhập gọn kiểu Zalo tích hợp sẵn nút **gửi ảnh lá nhãn**, nút **micro nói giọng nói (Việt / Anh)** và gợi ý câu hỏi nhanh. Trợ lý nhớ tới **24 tin nhắn gần nhất** và tự lưu lịch sử trò chuyện ngay trên máy.
- **Tra cứu 3.000 câu hỏi (0đ · dùng được khi mất mạng):** Gồm 10 chủ đề sát thực tế (nhận diện triệu chứng, nguyên nhân & lây lan, xử lý ban đầu, phòng ngừa, chăm sóc theo giai đoạn, thời tiết mùa vụ, chụp ảnh & đọc kết quả, an toàn khuyến nông, cách dùng ứng dụng và giống nhãn). Mở thẳng bằng đường dẫn `/?tab=chat&faq=1`, tìm không dấu, bấm xem trả lời tức thì và tải về dạng **CSV (mở đẹp trên Excel)** hoặc **JSON**.
- **Cài thẳng ra màn hình điện thoại (PWA):** Bấm **Cài app** trên thanh đầu trang (Android/Chrome cài một chạm; iPhone/Safari có hướng dẫn 2 bước rõ ràng). Khi ra vườn mất sóng 4G, bà con vẫn xem được lịch sử chat và toàn bộ 3.000 câu hỏi đã lưu.
- **Tôn trọng quyền riêng tư:** Ứng dụng không hỏi tên, số điện thoại hay vị trí GPS. Công tắc **đóng góp ảnh ẩn danh** luôn hiện rõ để bà con tự bật/tắt; các ảnh mẫu xem thử luôn được tự động bỏ qua.

### Nguồn ảnh mẫu thật ngoài vườn
Nhãn Xanh **không** dùng ảnh vẽ AI làm ảnh mẫu kiểm tra:
- **Lá nhãn khỏe mạnh:** *Dimocarpus longan leaves* — Gihan Jayaweera (Wikimedia Commons, CC BY-SA 3.0).
- **Chùm quả nhãn (không phải lá):** *Longan fruits* — Dinkum (Wikimedia Commons, phạm vi công cộng CC0).
- **Mẫu nghi chổi rồng:** Để trống khung mở camera thực tế để bà con tự chụp lá thật ngoài vườn.

---

## 2. Hướng dẫn dành cho nhà phát triển (Tiếng Việt)

### Kiến trúc tổng quan
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, `vite-plugin-pwa` (Workbox lưu đệm vỏ ứng dụng, phông chữ và `public/data/faq_3000.json` theo chiến lược `StaleWhileRevalidate`).
- **Backend:** Express (`server.ts`, cổng `3000`) cung cấp các cổng API phía máy chủ để giữ bí mật `GEMINI_API_KEY`:
  - `GET /api/health` — Kiểm tra trạng thái máy chủ cho Render / Railway / Docker / uptime monitor.
  - `POST /api/analyze` — Phân tích ảnh lá nhãn song ngữ (`language: "vi" | "en"`), trả JSON có cấu trúc gồm 3 lớp, xác suất, độ tin cậy và 2–4 nhận xét quan sát.
  - `POST /api/chat` — Trò chuyện SSE stream song ngữ, giữ 24 tin nhắn gần nhất kèm ngữ cảnh kết quả quét gần nhất (chỉ văn bản, không gửi lại tệp ảnh).
- **Lưu trữ & mô hình cục bộ:**
  - **Firebase Firestore:** Bộ sưu tập chỉ-ghi `screening_submissions` kèm `firestore.rules` đã kiểm tra bằng ESLint để nhận mẫu ảnh đóng góp ẩn danh đã nén nhẹ khi người dùng bật đồng ý.
  - **TensorFlow.js (tùy chọn):** Hỗ trợ tự động nạp mô hình MobileNetV2 từ `public/model/` hoặc cho người phụ trách tải tệp `.json` / `.bin` trực tiếp trên trình duyệt.

### Chạy thử tại máy (Local)
```bash
git clone https://github.com/Anna-bell-svg/Project-chat-bot-tree.github.io.git
cd Project-chat-bot-tree.github.io
npm install
cp .env.example .env
# Mở .env và điền GEMINI_API_KEY (không bao giờ commit file .env)
npm run dev
```
Mở trình duyệt tại `http://localhost:3000`.

### Biến môi trường
| Biến | Bắt buộc | Mô tả |
| --- | --- | --- |
| `GEMINI_API_KEY` | Có (cho AI máy chủ) | Khóa API dùng phía máy chủ. |
| `PORT` | Không | Mặc định `3000`. |
| `APP_URL` | Không | Đường dẫn công khai của trang web sau khi triển khai. |

### Triển khai ổn định hơn GitHub Pages
GitHub Pages chỉ phục vụ tệp tĩnh nên **không chạy được** `/api/analyze` và `/api/chat` (chỉ phù hợp nếu dùng mô hình MobileNetV2 offline + 3.000 câu hỏi). Để chạy đầy đủ tính năng:

1. **Render Blueprint (khuyến nghị, dễ nhất từ GitHub):**
   - Dùng sẵn file `render.yaml` (`healthCheckPath: /api/health`, `startCommand: npx tsx server.ts`).
   - Vào Render → **New → Blueprint** → chọn kho GitHub → nhập `GEMINI_API_KEY` → triển khai.
2. **Docker (VPS, Railway, Hugging Face Spaces...):**
   ```bash
   docker build -t nhan-xanh:0.2 .
   docker run -d -p 3000:3000 -e GEMINI_API_KEY="YOUR_KEY" nhan-xanh:0.2
   ```

### Lệnh kiểm tra & tạo tài nguyên
```bash
npm run lint                       # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm run build                      # Dựng bản production vào dist/
node scripts/generate-faq-3000.mjs # Tạo lại public/data/faq_3000.json (3.000 câu song ngữ)
node scripts/generate-icons.mjs    # Tạo lại bộ biểu tượng PNG PWA (180, 192, 512, maskable)
```

---

## 3. Overview for Users & Growers (English)

**Nhãn Xanh (v0.2)** is an open-source (**MIT**) bilingual web app designed to help longan growers, students, and home gardeners spot early signs of **witches' broom disease** (*Dimocarpus longan*) right from a phone or tablet — **no account required**.

> **Safety Notice:** Screening results are **initial indicators only**, not an official diagnosis. Nhãn Xanh never prescribes chemical dosages. If witches' broom or unusual symptoms are suspected, please contact a local agricultural extension officer for an in-person inspection before taking action.

### What You Can Do
- **Screen longan leaves quickly (Screen tab):** Open your rear camera or pick a gallery photo to screen into 3 clear categories: **Suspected witches' broom**, **Healthy leaf**, and **Not a longan leaf**. When confidence is low, 4 short symptom questions help guide safe next steps.
- **Compact chat with voice & leaf upload (Chat tab):** Message in Vietnamese or English, tap the **photo button** to scan a leaf right inside chat, or tap the **microphone** to dictate questions. Chat keeps **24 recent messages** in context and auto-saves conversation history locally on your device.
- **3,000 Offline Bilingual Q&A Library (free · zero AI quota):** Covers 10 practical topics (symptom spotting, causes & spread, first response, prevention, growth stages, weather & seasons, photo tips, safety & extension, app usage, and varieties). Open directly via `/?tab=chat&faq=1`, search without diacritics, insert instant answers into chat, or export as **CSV (Excel UTF-8)** / **JSON**.
- **Installable PWA for orchard use:** Tap **Install app** in the header (one-tap on Android/Chrome; 2-step guided modal on iPhone Safari). The app shell and 3,000 Q&A library are cached for offline reading when mobile signal drops.
- **Transparent privacy:** No phone number, password, or GPS location is requested. Anonymous photo contribution has a clear on/off switch on the Screen tab, and built-in sample photos are always skipped.

### Real Sample Photo Credits
No AI-generated images are used as test samples:
- **Healthy longan leaves:** *Dimocarpus longan leaves* — Gihan Jayaweera (Wikimedia Commons, CC BY-SA 3.0).
- **Longan fruits (non-leaf control):** *Longan fruits* — Dinkum (Wikimedia Commons, CC0).
- **Suspected witches' broom slot:** Real camera capture slot for field photos.

---

## 4. Developer Guide (English)

### Architecture Overview
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, `vite-plugin-pwa` (Workbox precaching for app shell & assets, plus `StaleWhileRevalidate` runtime caching for `public/data/faq_3000.json`).
- **Backend:** Express (`server.ts`, port `3000`) protecting `GEMINI_API_KEY` server-side:
  - `GET /api/health` — Lightweight status endpoint for Render, Railway, Docker, and uptime checks.
  - `POST /api/analyze` — Bilingual (`language: "vi" | "en"`) structured JSON leaf screening across `choi_rong`, `healthy`, and `khong_phai_la_nhan`.
  - `POST /api/chat` — Bilingual SSE streaming chat using the last 24 messages plus latest screening text summary.
- **Persistence & Optional Local Inference:**
  - **Firebase Firestore:** Hardened write-only `screening_submissions` collection (`firestore.rules`) storing consented compact JPEG previews only.
  - **TensorFlow.js (optional):** Auto-loads a custom MobileNetV2 model from `public/model/` or lets maintainers upload `.json` / `.bin` files in the browser.

### Local Setup
```bash
git clone https://github.com/Anna-bell-svg/Project-chat-bot-tree.github.io.git
cd Project-chat-bot-tree.github.io
npm install
cp .env.example .env
# Add GEMINI_API_KEY in .env (never commit .env)
npm run dev
```
Visit `http://localhost:3000`.

### Hosting Beyond GitHub Pages
GitHub Pages only serves static assets and **cannot execute** `/api/analyze` or `/api/chat`. To deploy full-stack reliably:

- **Render Blueprint (recommended):** Connect this repository via `render.yaml` (`healthCheckPath: /api/health`, `startCommand: npx tsx server.ts`), set `GEMINI_API_KEY`, and deploy.
- **Docker (VPS, Railway, Hugging Face Spaces):**
  ```bash
  docker build -t nhan-xanh:0.2 .
  docker run -d -p 3000:3000 -e GEMINI_API_KEY="YOUR_KEY" nhan-xanh:0.2
  ```

### Useful Scripts
```bash
npm run lint                       # Type-check with tsc --noEmit
npm run build                      # Build production bundle into dist/
node scripts/generate-faq-3000.mjs # Regenerate public/data/faq_3000.json
node scripts/generate-icons.mjs    # Regenerate PWA PNG icon suite
```

---

## Giấy phép / License

Phát hành theo [MIT License](LICENSE). Xem thêm [CONTRIBUTING.md](CONTRIBUTING.md) và [CHANGELOG.md](CHANGELOG.md).
