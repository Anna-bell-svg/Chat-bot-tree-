# Nhãn Xanh — Phiên bản 0.3 (v0.3.0 · Thử nghiệm)

Ứng dụng web mã nguồn mở (giấy phép **MIT**) hỗ trợ bạn sàng lọc sớm bệnh **chổi rồng** trên cây nhãn (*Dimocarpus longan*), trò chuyện song ngữ **Việt – Anh** và tra cứu **kho 1.000.000 tổ hợp câu hỏi offline** (kèm **10.000 câu hỏi gốc**).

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
- **Chụp lá nhãn kết hợp ngữ cảnh trò chuyện (mục Sàng lọc ↔ Trò chuyện):** Khi bà con chụp/chọn ảnh ở Sàng lọc, hệ thống giữ nguyên màn hình Sàng lọc, tự kết hợp tới **12 tin nhắn gần nhất** bên Trò chuyện để điều chỉnh độ giống (%) theo 3 nhóm (**Nghi bệnh chổi rồng**, **Lá khỏe mạnh**, **Không phải lá nhãn**), gắn số tin chưa đọc trên nút Trò chuyện và gửi sẵn bản phân tích chi tiết 3 phần (*dấu hiệu trên ảnh, đối chiếu lời kể, việc cần làm tiếp*) sang Trò chuyện. Khi độ tin cậy thấp hơn ngưỡng, 4 câu hỏi triệu chứng giúp gợi ý bước tiếp theo an toàn.
- **Hỏi đáp gần gũi (mục Trò chuyện):** Thanh nhập gọn kiểu Zalo tích hợp sẵn nút **gửi ảnh lá nhãn**, nút **micro nói giọng nói (Việt / Anh)** và gợi ý câu hỏi nhanh. Trợ lý nhớ tới **24 tin nhắn gần nhất** và tự lưu lịch sử trò chuyện ngay trên máy.
- **Thích ứng màn hình gập & đa trình duyệt:** Giao diện tự điều chỉnh cho màn hình phụ hẹp kiểu Samsung Fold 1 (280–320 px), màn hình trong mở rộng (2 cột), màn hình ngang thấp, và các nhân Chromium/Gecko/WebKit.
- **Chế độ nhà phát triển (Dev Mode) dành cho tester:** Màn hình bà con chỉ hiện 2 ảnh mẫu nhỏ đơn giản. Nhấn **7 lần vào logo Nhãn Xanh** và nhập mật khẩu xác thực phía máy chủ để mở **Bàn kiểm thử & thư viện tester**:
  - **Thư viện ảnh tester offline (IndexedDB):** nạp hàng loạt nhiều ảnh cùng lúc, tự gợi ý nhãn theo quy chuẩn tên tệp STEM (`Giống_TìnhTrạng_BộPhận_STT.jpg`), đổi nhãn/nhóm `Mẫu / Thử`, lọc nhanh, xóa và bấm **Thử ngay** mà không đẩy ảnh thử lên dữ liệu chung.
  - **Bộ mô phỏng 15 + 3 ảnh:** 15 ảnh mẫu (5 ảnh/lớp) và 3 ảnh thử tách biệt có sẵn kết quả mô phỏng thật cùng nút chạy lại trực tiếp.
  - **Công cụ kỹ thuật:** chỉnh ngưỡng tin cậy, nạp mô hình **MobileNetV2 (TF.js)** cục bộ, xem xác suất 3 lớp và xuất JSON trong ngân hàng 3.000 câu hỏi.
- **Tra cứu 3.000 câu hỏi (0đ · dùng được khi mất mạng):** Gồm 10 chủ đề sát thực tế (nhận diện triệu chứng, nguyên nhân & lây lan, xử lý ban đầu, phòng ngừa, chăm sóc theo giai đoạn, thời tiết mùa vụ, chụp ảnh & đọc kết quả, an toàn khuyến nông, cách dùng ứng dụng và giống nhãn). Mở thẳng bằng đường dẫn `/?tab=chat&faq=1`, tìm không dấu, bấm xem trả lời tức thì và tải về dạng **CSV (mở đẹp trên Excel)** hoặc **JSON**.
- **Cài thẳng ra màn hình điện thoại (PWA):** Bấm **Cài app** trên thanh đầu trang (Android/Chrome cài một chạm; iPhone/iPad Safari có hướng dẫn rõ ràng). Khi ra vườn mất sóng 4G, bà con vẫn xem được lịch sử chat và toàn bộ 3.000 câu hỏi đã lưu.
- **Tôn trọng quyền riêng tư:** Ứng dụng không hỏi tên, số điện thoại hay vị trí GPS. Công tắc **đóng góp ảnh ẩn danh** luôn hiện rõ để bà con tự bật/tắt; các ảnh mẫu và ảnh tester luôn được tự động bỏ qua.

### Nguồn ảnh mẫu thật & Hồ sơ dự thi
Nhãn Xanh **không** dùng ảnh vẽ AI làm ảnh mẫu kiểm tra. Trên màn hình bà con chỉ hiển thị 2 ảnh mẫu nhanh (lá nhãn khỏe — Gihan Jayaweera · CC BY-SA 3.0; chùm quả nhãn — Dinkum · CC0). Trong Dev Mode có bộ 15 ảnh mẫu + 3 ảnh thử từ Wikimedia Commons (trong đó 6 ảnh chổi rồng là ảnh minh họa tạm từ loài cây khác; cần thay bằng ảnh thực địa vườn nhãn khi huấn luyện chính thức). Xem bảng ghi công đầy đủ tại [docs/znc_2027_khai_bao_ho_tro.md](docs/znc_2027_khai_bao_ho_tro.md).

- **Hồ sơ dự án Vòng Loại (Zenius National Championship 2026–2027 · Bảng A · THPT):** [docs/znc_2027_ho_so_vong_loai.md](docs/znc_2027_ho_so_vong_loai.md)
- **Bản khai báo hỗ trợ AI & bản quyền dữ liệu:** [docs/znc_2027_khai_bao_ho_tro.md](docs/znc_2027_khai_bao_ho_tro.md)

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
git clone https://github.com/Anna-bell-svg/Chat-bot-tree-.git
cd Chat-bot-tree-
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
| `DEV_MODE_PASSCODE` | Bắt buộc ở bản chạy thật | Mật khẩu xác thực phía máy chủ để mở khóa Dev Mode (nhấn 7 lần logo Nhãn Xanh). Không commit mật khẩu thật lên GitHub. |
| `TRUST_PROXY_HOPS` | Không | Số lớp proxy tin cậy để đọc đúng IP (mặc định `1` khi `NODE_ENV=production`). |
| `AI_RATE_LIMIT_PER_10_MIN` | Không | Giới hạn lượt gọi `/api/analyze` và `/api/chat` mỗi IP trong 10 phút (mặc định `60`). |
| `PORT` | Không | Mặc định `3000`. |
| `APP_URL` | Không | Đường dẫn công khai của trang web sau khi triển khai. |

### Triển khai ổn định hơn GitHub Pages
GitHub Pages chỉ phục vụ tệp tĩnh nên **không chạy được** `/api/analyze` và `/api/chat` (chỉ phù hợp nếu dùng mô hình MobileNetV2 offline + 3.000 câu hỏi). Để chạy đầy đủ tính năng:

1. **Render Blueprint (khuyến nghị, dễ nhất từ GitHub):**
   - Dùng sẵn file `render.yaml` (`healthCheckPath: /api/health`, `startCommand: npm start`).
   - Vào Render → **New → Blueprint** → chọn kho GitHub → nhập `GEMINI_API_KEY` → triển khai.
2. **Docker (VPS, Railway, Hugging Face Spaces...):**
   ```bash
   docker build -t nhan-xanh:0.3 .
   docker run -d -p 3000:3000 -e GEMINI_API_KEY="YOUR_KEY" nhan-xanh:0.3
   ```

### Lệnh kiểm tra & tạo tài nguyên
```bash
npm run lint                       # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm test                           # Chạy kiểm thử tự động các hàm lõi
npm run build                      # Dựng bản production vào dist/
node scripts/generate-faq-3000.mjs # Tạo lại public/data/faq_3000.json (3.000 câu song ngữ)
node scripts/generate-icons.mjs    # Tạo lại bộ biểu tượng PNG PWA (180, 192, 512, maskable)
```

---

## 3. Overview for Users & Growers (English)

**Nhãn Xanh (v0.3.0 · Experimental)** is an open-source (**MIT**) bilingual web app designed to help longan growers, students, and home gardeners spot early signs of **witches' broom disease** (*Dimocarpus longan*) right from a phone or tablet — **no account required**.

> **Safety Notice:** Screening results are **initial indicators only**, not an official diagnosis. Nhãn Xanh never prescribes chemical dosages. If witches' broom or unusual symptoms are suspected, please contact a local agricultural extension officer for an in-person inspection before taking action.

### What You Can Do
- **Camera ↔ Chat context-aware screening:** Taking or picking a photo on Screen keeps you on Screen, blends up to **12 recent Chat messages** into the `%` similarity score across 3 classes (**Suspected witches' broom**, **Healthy leaf**, **Not a longan leaf**), bumps an unread badge on Chat, and posts a 3-part detailed analysis (visual signs, chat comparison, next steps) to Chat. Low-confidence scans trigger 4 quick symptom confirmation questions.
- **Compact chat with voice & leaf upload (Chat tab):** Message in Vietnamese or English, tap the **photo button** to scan a leaf right inside chat, or tap the **microphone** to dictate questions. Chat keeps **24 recent messages** in context and auto-saves conversation history locally on your device.
- **Foldable & cross-engine adaptive UI:** Tuned for extreme aspect ratios including Samsung Fold 1 cover (280–320 px), unfolded inner 2-column split, ultra-short landscape viewports, and Chromium/Gecko/WebKit engines.
- **Gated Developer Mode for testers:** Farmers see only 2 clean quick-sample cards. Tapping the **Nhãn Xanh logo 7 times** and verifying the server-side passcode unlocks the **Developer Testing Workbench**:
  - **Offline Tester Image Library (IndexedDB):** batch upload photos, auto-suggest labels from STEM filenames (`Variety_Condition_Part_Index.jpg`), relabel, toggle `Ref / Test`, filter, delete, and run **Test** directly without uploading internal photos to Firestore.
  - **15 + 3 Simulation Set:** 15 reference photos (5 per class) plus 3 held-out test photos with real baseline results and live re-run controls.
  - **Diagnostics:** confidence threshold slider, local **MobileNetV2 (TF.js)** uploader, top-3 class probabilities, and JSON export inside the 3,000 Q&A library.
- **3,000 Offline Bilingual Q&A Library (free · zero AI quota):** Covers 10 practical topics. Open directly via `/?tab=chat&faq=1`, search without diacritics, insert instant answers into chat, or export as **CSV (Excel UTF-8)** / **JSON**.
- **Installable PWA for orchard use:** Tap **Install app** in the header (one-tap on Android/Chrome; guided modal on iPhone/iPad Safari).
- **Transparent privacy:** No phone number, password, or GPS location is requested. Anonymous photo contribution has a clear on/off switch on Screen, and sample/tester photos are always skipped.

### Real Sample Photo Credits & Competition Docs
No AI-generated images are used as test samples. Farmers see 2 real Wikimedia Commons photos (healthy longan leaves by Gihan Jayaweera · CC BY-SA 3.0; longan fruit cluster by Dinkum · CC0). Dev Mode includes 15 reference + 3 held-out Wikimedia photos (the 6 witches' broom entries are temporary cross-species symptom illustrations pending local longan field photos). Full attributions and Zenius National Championship 2026–2027 (Table A · High School · Round 1) documents:
- [docs/znc_2027_ho_so_vong_loai.md](docs/znc_2027_ho_so_vong_loai.md)
- [docs/znc_2027_khai_bao_ho_tro.md](docs/znc_2027_khai_bao_ho_tro.md)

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
git clone https://github.com/Anna-bell-svg/Chat-bot-tree-.git
cd Chat-bot-tree-
npm install
cp .env.example .env
# Add GEMINI_API_KEY in .env (never commit .env)
npm run dev
```
Visit `http://localhost:3000`.

### Hosting Beyond GitHub Pages
GitHub Pages only serves static assets and **cannot execute** `/api/analyze` or `/api/chat`. To deploy full-stack reliably:

- **Render Blueprint (recommended):** Connect this repository via `render.yaml` (`healthCheckPath: /api/health`, `startCommand: npm start`), set `GEMINI_API_KEY` and `DEV_MODE_PASSCODE`, and deploy.
- **Docker (VPS, Railway, Hugging Face Spaces):**
  ```bash
  docker build -t nhan-xanh:0.3 .
  docker run -d -p 3000:3000 -e GEMINI_API_KEY="YOUR_KEY" nhan-xanh:0.3
  ```

### Useful Scripts
```bash
npm run lint                       # Type-check with tsc --noEmit
npm test                           # Run automated core logic tests
npm run build                      # Build production bundle into dist/
node scripts/generate-faq-3000.mjs # Regenerate public/data/faq_3000.json
node scripts/generate-icons.mjs    # Regenerate PWA PNG icon suite
```

---

## Lịch sử phiên bản / Version History

| Phiên bản | Nội dung chính | Key Highlights |
| --- | --- | --- |
| **v0.3.0** *(Thử nghiệm · hiện tại)* | Đại tu giao diện 1 trang kiểu Zalo (3 cột thu gọn được, thanh công cụ chat gọn), **kho 1.000.000 tổ hợp offline** + bộ suy luận câu hỏi khó/bất ngờ (giữ nguyên **10.000 câu gốc**), tự nhận diện ngôn ngữ thiết bị (`VI/EN`), gộp **Huấn luyện & STEM** vào Dev Mode (lưu ảnh thật tự động từ chat), đổi tên **Đóng góp mẫu ẩn danh** kèm nút **`!`**. | *(Experimental)* Single-page Zalo-style 3-column overhaul, **1,000,000 offline Q&A matrix** + hard-question reasoning (preserving **10,000 base Q&As**), auto device language detection, unified Dev Mode Training & STEM Hub with auto chat-photo saving, clarified anonymous contribution toggle (`!`). |
| **v0.2.2** *(Thử nghiệm · trước đại tu giao diện)* | Ẩn danh hóa bảng STEM sang 6 giống nhãn (`HC`, `DP`, `CV`, `MT`, `SN`, `T1`), ra mắt kho **10.000 câu hỏi gốc** chia 10 tệp chủ đề offline, nền tảng nạp dữ liệu hàng loạt trước đợt đại tu giao diện `v0.3.0`. | *(Experimental)* Anonymized 6-variety STEM tracking, sharded **10,000 base Q&A bank** (10 topics), and bulk dataset ingestion foundations prior to the `v0.3.0` UI overhaul. |
| **v0.2.1** *(Thử nghiệm)* | Tách Dev Mode (7 lần nhấn logo + mật khẩu máy chủ), thư viện ảnh tester offline (**IndexedDB**), bộ mô phỏng 15+3 ảnh, đồng bộ Chụp ảnh ↔ Trò chuyện, thích ứng màn hình gập Samsung Fold 1 & đa trình duyệt, hồ sơ ZNC 2026–2027 (Bảng A · THPT · Vòng Loại). | *(Experimental)* Server-verified Dev Mode, offline IndexedDB tester library, 15+3 simulation set, Camera ↔ Chat dual-sync, foldable/cross-engine polish, ZNC Round 1 dossier. |
| **v0.2.0** *(Thử nghiệm)* | Song ngữ **VI \| EN**, khung chat gọn kiểu Zalo + micro/ảnh, ngân hàng **3.000 câu hỏi offline**, bộ nhớ 24 tin nhắn, **PWA**, cấu hình Docker/Render & chuẩn hóa thuật ngữ *khuyến nghị / khuyến nông*. | *(Experimental)* Bilingual VI/EN parity, Zalo-style chat composer, 3,000 offline Q&A bank, 24-message memory, PWA installability, Docker/Render deployment pack. |
| **v0.1.0** *(Thử nghiệm)* | *(Gom các bản trước `0.2.0`)* Bản nền đầu tiên: Sàng lọc 3 lớp qua máy chủ trung gian, 4 câu hỏi xác nhận triệu chứng, hỗ trợ MobileNetV2 cục bộ, quy chuẩn STEM và lưu mẫu ẩn danh Firestore chỉ-ghi. | *(Experimental · all pre-`0.2.0` builds)* Initial 3-class server-proxied screening, 4 follow-up questions, optional local MobileNetV2, STEM naming rules, and write-only Firestore consent flow. |

Xem chi tiết từng thay đổi trong [CHANGELOG.md](CHANGELOG.md).

## Giấy phép / License

Phát hành theo [MIT License](LICENSE). Xem thêm [CONTRIBUTING.md](CONTRIBUTING.md) và [CHANGELOG.md](CHANGELOG.md).
