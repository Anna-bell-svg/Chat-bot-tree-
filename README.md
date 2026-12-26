# Nhãn Xanh — Phiên bản 0.3 (v0.3.0 · Thử nghiệm)

Ứng dụng web mã nguồn mở (giấy phép **MIT**) với mục tiêu **hỗ trợ xác định (sàng lọc sớm) một số bệnh trên cây nhãn** (*Dimocarpus longan*), đồng thời **cung cấp thông tin tham khảo** song ngữ **Việt – Anh (`VI | EN`)** cho bạn và các bên quan tâm ngoài dự án (người trồng nhãn, học sinh/nhóm STEM, cán bộ khuyến nông và đơn vị nghiên cứu).

- **Ứng dụng chính & hướng dẫn 5 bước dễ dùng (Render):** [https://nhan-xanh.onrender.com/de-dung/](https://nhan-xanh.onrender.com/de-dung/) *(giao diện gốc: [https://nhan-xanh.onrender.com](https://nhan-xanh.onrender.com) — có đủ AI chụp ảnh, trò chuyện trực tiếp, kho 1.000.000 câu và hoạt ảnh mượt tự tắt khi bật giảm chuyển động; gói miễn phí Render tự ngủ khi không dùng nên lần mở đầu có thể chậm ~50 giây)*.
- **Trang giới thiệu tĩnh (Render `/gioi-thieu/`):** [https://nhan-xanh.onrender.com/gioi-thieu/](https://nhan-xanh.onrender.com/gioi-thieu/) *(thay thế liên kết GitHub Pages cũ; thuần thông tin từ `docs/index.html`, không chạy AI tại đây, kèm công bố 4 công cụ AI)*

> **Trạng thái & phạm vi hiện tại (Thử nghiệm):** Toàn bộ các phiên bản từ `v0.1.0` đến `v0.3.0` đều đang ở giai đoạn **Thử nghiệm**. Ở giai đoạn này, mô hình phân loại tập trung trước tiên vào **bệnh chổi rồng** (`choi_rong`, `healthy`, `khong_phai_la_nhan`) để kiểm chứng quy trình trước khi mở rộng sang thêm các bệnh khác trên cây nhãn.
>
> **Lưu ý an toàn:** Mọi kết quả và nội dung hỏi đáp đều là **thông tin tham khảo / sàng lọc ban đầu**, không thay thế chẩn đoán chính thức. Ứng dụng không tự kê liều thuốc hóa học; khi nghi bệnh hoặc thấy dấu hiệu bất thường, bạn vui lòng liên hệ cán bộ **khuyến nông** địa phương để kiểm tra trực tiếp trước khi xử lý.

### Mục lục nhanh / Quick Navigation
1. [Mục tiêu & Giới thiệu cho người dùng (Tiếng Việt)](#1-mục-tiêu--giới-thiệu-cho-người-dùng-tiếng-việt)
2. [Hướng dẫn cho nhà phát triển (Tiếng Việt)](#2-hướng-dẫn-cho-nhà-phát-triển-tiếng-việt)
3. [Project Goal & User Overview (English)](#3-project-goal--user-overview-english)
4. [Developer Guide (English)](#4-developer-guide-english)

---

## 1. Mục tiêu & Giới thiệu cho người dùng (Tiếng Việt)

### Mục tiêu dự án
- **Trọng tâm của dự án:** Xây dựng công cụ hỗ trợ **xác định sớm một số bệnh trên cây nhãn** qua hình ảnh lá/chồi kết hợp mô tả triệu chứng thực tế.
- **Giá trị cho các bên ngoài dự án:** Tổng hợp và cung cấp **thông tin tham khảo** rõ ràng, dễ hiểu (dấu hiệu cần đối chiếu, cách chụp ảnh đạt chuẩn, bước kiểm tra ban đầu an toàn và kho hỏi đáp offline) để bạn, học sinh STEM, cộng tác viên khuyến nông và các nhóm nghiên cứu có thể dùng ngay làm tư liệu tham chiếu ban đầu.

### Bạn có thể làm gì với Nhãn Xanh `v0.3.0`?
- **Lối vào dễ dùng cho người mới (`/de-dung/`):** Giữ nguyên cấu trúc 3 cột kiểu Zalo và 100% chức năng gốc, tự bật hướng dẫn **5 bước** có hoạt ảnh nhẹ mượt (chỉ thẳng vào Camera/Ảnh, Ô nhập/Micro, Kho 1M câu, Lịch sử & nút `!` riêng tư, và nút `VI | EN`), tự hỗ trợ `prefers-reduced-motion` và có nút dấu hỏi (`?`) để xem lại bất cứ lúc nào.
- **Giao diện một trang gọn gàng kiểu Zalo (3 cột thu gọn linh hoạt):** Toàn bộ việc trò chuyện và gửi ảnh nằm trên một màn hình duy nhất: thanh biểu tượng bên trái có nhãn ngắn (`Chat`, `1M câu`, `DEV`, `?`), cột lịch sử cuộc trò chuyện có thể thu gọn/mở rộng mượt mà, và khung nhập tin nhắn tinh gọn với nút **Camera**, **Ảnh từ tệp** và **Micro**.
- **Chụp hoặc chọn ảnh lá nhãn ngay trong cuộc trò chuyện:** Hệ thống tự kết hợp ngữ cảnh lời kể gần nhất (tối đa **12 tin nhắn**) để sàng lọc theo 3 nhóm hiện tại (**Nghi bệnh chổi rồng**, **Lá khỏe mạnh**, **Không phải lá nhãn**) và trả về bản giải thích 3 phần rõ ràng. Khi độ tin cậy thấp hơn ngưỡng, **4 câu hỏi xác nhận triệu chứng** giúp thu hẹp nghi ngờ an toàn.
- **Kho 1.000.000 tổ hợp offline + 10.000 câu hỏi gốc:** Chạy tức thì ngay trên trình duyệt mà không tốn dung lượng lớn:
  - Tab **1.000.000 tổ hợp**: Lọc theo 6 chiều (`Chủ đề × Giống/vườn × Bộ phận × Tình trạng khó × Thời tiết/mùa × Góc hỏi`), nút **Câu khó ngẫu nhiên**, và bộ suy luận trực tiếp cho các câu hỏi khó, giả định, so sánh hoặc tình huống cần rào chắn an toàn thuốc.
  - Tab **10.000 câu gốc**: Giữ nguyên 10 tệp chủ đề song ngữ (`public/data/faq_10000/`), tìm không dấu, gửi nhanh vào chat và xuất **CSV (Excel UTF-8)** hoặc **JSON** (trong Dev Mode).
- **Tự động chọn ngôn ngữ theo thiết bị:** Khi mở lần đầu, ứng dụng tự chọn **Tiếng Việt** nếu máy đặt `vi*`, **English** nếu máy đặt `en*`, và mặc định **English** với các ngôn ngữ chưa hỗ trợ. Bạn vẫn có thể tự đổi thủ công bằng nút `VI | EN` bất cứ lúc nào.
- **Minh bạch về quyền riêng tư (`Đóng góp mẫu ẩn danh` + nút `!`):** Không cần đăng nhập; không hỏi tên, số điện thoại hay GPS. Công tắc **Đóng góp mẫu ẩn danh** luôn đi kèm nút **`!`** giải thích rõ phần dữ liệu ẩn danh chỉ-ghi trên đám mây so với kho lưu cục bộ trên máy bạn.
- **Cài đặt như ứng dụng điện thoại (PWA):** Hỗ trợ Android/Chrome cài một chạm và hướng dẫn cho iPhone/iPad Safari; khi mất mạng, bạn vẫn xem được lịch sử chat và dùng kho **1.000.000 tổ hợp offline**.
- **Trung tâm Dev Mode (dành riêng cho kiểm thử & huấn luyện):** Nhấn **7 lần vào logo Nhãn Xanh** và xác thực mật khẩu phía máy chủ để mở **Huấn luyện, STEM & Mô hình** (5 tab hợp nhất): tự động lưu ảnh thật từ chat vào **IndexedDB** cục bộ (chống trùng SHA-256), nạp bộ ảnh hàng loạt (ZIP/thư mục/nhiều ảnh), theo dõi 6 giống nhãn ẩn danh (`HC`, `DP`, `CV`, `MT`, `SN`, `T1`), huấn luyện CNN cục bộ (TF.js), ma trận nhầm lẫn, bộ mô phỏng 15+3 ảnh và chỉnh ngưỡng tin cậy.

### Nguồn ảnh mẫu thật & Hồ sơ dự thi
Nhãn Xanh **không** dùng ảnh vẽ AI làm ảnh mẫu kiểm tra. Trên màn hình chính chỉ hiển thị 2 ảnh mẫu nhanh (lá nhãn khỏe — Gihan Jayaweera · CC BY-SA 3.0; chùm quả nhãn — Dinkum · CC0). Trong Dev Mode có bộ 15 ảnh mẫu + 3 ảnh thử từ Wikimedia Commons (trong đó 6 ảnh `choi_rong` là ảnh minh họa tạm từ loài cây khác, cần thay bằng ảnh thực địa vườn nhãn khi huấn luyện chính thức).

- **Bản giới thiệu tĩnh (Render `/gioi-thieu/`):** [https://nhan-xanh.onrender.com/gioi-thieu/](https://nhan-xanh.onrender.com/gioi-thieu/) *(mã nguồn tĩnh tại [docs/index.html](docs/index.html), chỉ giới thiệu mục tiêu, ảnh mẫu thật, lịch sử thử nghiệm và công bố minh bạch 4 công cụ AI: **Google AI Studio**, **Claude**, **ChatGPT**, **GitHub Copilot** — không chạy AI trực tiếp trên trang này)*
- **Hồ sơ dự án Vòng Loại (Zenius National Championship 2026–2027 · Bảng A · THPT):** [docs/znc_2027_ho_so_vong_loai.md](docs/znc_2027_ho_so_vong_loai.md)
- **Bản khai báo hỗ trợ AI & bản quyền dữ liệu:** [docs/znc_2027_khai_bao_ho_tro.md](docs/znc_2027_khai_bao_ho_tro.md)

### Chuyển từ GitHub Pages sang Render
Dự án hiện dùng **Render** thay cho GitHub Pages để có đủ AI máy chủ, nén gzip và hoạt ảnh mượt. Nếu bạn từng bật GitHub Pages trên kho `Anna-bell-svg/Chat-bot-tree-`, bạn có thể vào **Settings → Pages** và chuyển **Source** sang **None** để chỉ dùng duy nhất đường dẫn [https://nhan-xanh.onrender.com/de-dung/](https://nhan-xanh.onrender.com/de-dung/) (và trang giới thiệu [https://nhan-xanh.onrender.com/gioi-thieu/](https://nhan-xanh.onrender.com/gioi-thieu/)).

---

## 2. Hướng dẫn cho nhà phát triển (Tiếng Việt)

### Kiến trúc tổng quan
- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, `vite-plugin-pwa` (Workbox lưu đệm vỏ ứng dụng, phông chữ và `public/data/faq_10000/`).
- **Kho tri thức lai (Hybrid Q&A Engine):**
  - `src/shared/millionQa.ts` — Ma trận tất định **1.000.000 tổ hợp song ngữ** (`10^6`, siêu nhẹ `< 20 KB` JS) kèm bộ suy luận đa yếu tố `synthesizeHardQuestionAnswer` (tự động xử lý câu hỏi giả định, so sánh, cảnh báo liều thuốc và từ chối trung thực khi ngoài phạm vi).
  - `public/data/faq_10000/` — **10.000 câu hỏi gốc** chia 10 tệp JSON theo chủ đề để tải nhanh và tra cứu offline.
- **Backend:** Express (`server.ts`, cổng `3000`) giữ bí mật `GEMINI_API_KEY` và `DEV_MODE_PASSCODE`:
  - `GET /api/health` — Kiểm tra trạng thái máy chủ (`version: "0.3.0"`, `stage: "Thử nghiệm"`).
  - `POST /api/analyze` — Phân tích ảnh lá/chồi nhãn song ngữ (`language: "vi" | "en"`), nhận tối đa **12 tin nhắn** ngữ cảnh chat, trả JSON có cấu trúc.
  - `POST /api/chat` — Trò chuyện SSE stream song ngữ, giữ **24 tin nhắn gần nhất**, kèm tối đa 4 tư liệu tham khảo từ ma trận 1.000.000 tổ hợp & kho 10.000 câu gốc.
  - `/api/dev/*` — Xác thực phiên mở Dev Mode phía máy chủ.
- **Lưu trữ & mô hình cục bộ:**
  - **IndexedDB:** Lưu kho ảnh huấn luyện tự động từ chat (`labelSource: "chat_auto"`) và thư viện ảnh tester (`nhan-xanh-tester-lib`), hoàn toàn trên thiết bị.
  - **Firebase Firestore:** Bộ sưu tập chỉ-ghi `screening_submissions` (có `firestore.rules` kiểm tra qua ESLint) chỉ nhận ảnh JPEG nén ẩn danh khi người dùng bật **Đóng góp mẫu ẩn danh**.
  - **TensorFlow.js (tùy chọn):** Hỗ trợ huấn luyện/nạp mô hình MobileNetV2 cục bộ trong Dev Mode.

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

### Chatbot tri thức cục bộ (không cần khóa API)

Nhánh thử nghiệm `prototype/local-knowledge-ai` bổ sung chế độ `AI_PROVIDER=local_knowledge` cho **trò chuyện văn bản**. Chế độ này lập chỉ mục 10.000 FAQ song ngữ đã có trong `public/data/faq_10000/`, xếp hạng theo độ liên quan, trả lời bằng nội dung tham chiếu và từ chối đoán khi không tìm thấy câu đủ sát. Không gọi Gemini/OpenRouter và không cần khóa API cho phần chat. Đây là truy xuất tri thức (RAG nhẹ), **không phải mô hình ngôn ngữ tự huấn luyện**. Phân tích ảnh vẫn cần một nhà cung cấp AI có hỗ trợ thị giác.

Để thử riêng trên một dịch vụ Render mới trỏ vào nhánh này, đặt `AI_PROVIDER=local_knowledge` trong Environment. Không đổi biến này trên dịch vụ production hiện tại nếu bạn vẫn cần chat sinh ngôn ngữ tự nhiên và phân tích ảnh bằng AI đám mây.

### Biến môi trường
| Biến | Bắt buộc | Mô tả |
| --- | --- | --- |
| `GEMINI_API_KEY` | Có (cho AI máy chủ) | Khóa API dùng phía máy chủ (dán đúng chuỗi khóa, không dư khoảng trắng hoặc dấu ngoặc kép). |
| `GEMINI_MODEL` | Không | Mô hình mặc định cho AI máy chủ (`gemini-helium`). |
| `GEMINI_FALLBACK_MODEL` | Không | Mô hình dự phòng tự thử lại 1 lần khi mô hình chính trả lỗi `400/404` không phải lỗi khóa API (`gemini-3.5-flash-lite`). |
| `AI_PROVIDER` | Không | `auto` (mặc định: thử Gemini, nếu lỗi tự chuyển sang API ngoài), `gemini`, hoặc `openai_compat`. |
| `OPENAI_COMPAT_BASE_URL` | Không | Địa chỉ gốc HTTPS của API ngoài chuẩn OpenAI (vd: `https://openrouter.ai/api/v1` hoặc `https://api.groq.com/openai/v1`). |
| `OPENAI_COMPAT_API_KEY` | Không | Khóa API của nhà cung cấp ngoài (chỉ lưu trên máy chủ). |
| `OPENAI_COMPAT_MODEL` | Không | Tên mô hình hỏi đáp chữ của API ngoài (vd: model miễn phí trên OpenRouter/Groq). |
| `OPENAI_COMPAT_VISION_MODEL` | Không | Tên mô hình hỗ trợ đọc ảnh lá nhãn trên API ngoài (nếu để trống sẽ dùng `OPENAI_COMPAT_MODEL`). |
| `DEV_MODE_PASSCODE` | Bắt buộc ở bản chạy thật | Mật khẩu xác thực phía máy chủ để mở Dev Mode (nhấn 7 lần logo). |
| `TRUST_PROXY_HOPS` | Không | Số lớp proxy tin cậy để đọc đúng IP (mặc định `1` khi `NODE_ENV=production`). |
| `AI_RATE_LIMIT_PER_10_MIN` | Không | Giới hạn lượt gọi `/api/analyze` và `/api/chat` mỗi IP trong 10 phút (mặc định `60`). |
| `PORT` | Không | Mặc định `3000`. |
| `APP_URL` | Không | Đường dẫn công khai sau khi triển khai. |

### Triển khai bản đầy đủ chức năng (de-dung)
Một lần triển khai máy chủ full-stack có đủ 3 đường dẫn: `/` (ứng dụng gốc), **`/de-dung/`** (tự bật hướng dẫn 5 bước dễ dùng kèm hoạt ảnh), và `/gioi-thieu/` (giữ nguyên trang giới thiệu tĩnh `docs/index.html`).

1. **Render Blueprint (miễn phí, khuyến nghị — bản đang chạy):**
   - Bản công khai hiện tại: [https://nhan-xanh.onrender.com/de-dung/](https://nhan-xanh.onrender.com/de-dung/) (ứng dụng gốc: [https://nhan-xanh.onrender.com](https://nhan-xanh.onrender.com), giới thiệu tĩnh: [https://nhan-xanh.onrender.com/gioi-thieu/](https://nhan-xanh.onrender.com/gioi-thieu/)).
   - Khi tự triển khai bản mới: đăng nhập **Render**, chọn **New → Blueprint**, kết nối kho `Anna-bell-svg/Chat-bot-tree-` (tự đọc `render.yaml`) và điền `GEMINI_API_KEY`, `DEV_MODE_PASSCODE` (tùy chọn `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `APP_URL`).
   - **Nếu chat trên Render báo lỗi AI:** Vào **Environment** trên Render kiểm tra lại `GEMINI_API_KEY` (không dư dấu cách/ngoặc kép, đúng khóa từ Google AI Studio), kiểm tra `GEMINI_MODEL` / `GEMINI_FALLBACK_MODEL`, rồi bấm **Manual Deploy**. Trong lúc AI trực tuyến lỗi, khung chat vẫn hiện thông báo lỗi rõ ràng kèm câu trả lời tham khảo từ kho **1.000.000 tổ hợp offline**.
2. **Cloud Run / Publish trực tiếp:** Dùng nút **Publish** trong công cụ phát triển để có ngay đường dẫn HTTPS công khai, sau đó gắn thêm `/de-dung/`.
3. **Docker (VPS, Railway, Hugging Face Spaces...):**
   ```bash
   docker build -t nhan-xanh:0.3 .
   docker run -d -p 3000:3000 -e GEMINI_API_KEY="YOUR_KEY" nhan-xanh:0.3
   ```

### Lệnh kiểm tra & tạo tài nguyên
```bash
npm run verify                        # Kiểm định toàn diện: strict tsc + eslint firestore.rules + test + build
npm run lint                          # Kiểm tra kiểu TypeScript (tsc --noEmit)
npm test                              # Chạy bộ kiểm thử tự động (16 test suite)
npm run build                         # Dựng bản production vào dist/
node scripts/generate-faq-10000.mjs   # Tạo lại public/data/faq_10000/ (10.000 câu gốc song ngữ)
node scripts/generate-icons.mjs       # Tạo lại bộ biểu tượng PNG PWA
```

---

## 3. Project Goal & User Overview (English)

**Nhãn Xanh (v0.3.0 · Experimental)** is an open-source (**MIT**) bilingual web app with one clear goal: **helping identify early signs of several longan tree diseases** (*Dimocarpus longan*), while **providing accessible reference information** for external audiences — growers, STEM students, agricultural extension staff, and researchers — **no account required**.

> **Experimental Stage:** Every version from `v0.1.0` through `v0.3.0` is **Experimental**. Screening currently prioritizes **witches' broom disease** (`choi_rong`, `healthy`, `khong_phai_la_nhan`) as a validated baseline before expanding to additional longan diseases.
>
> **Safety Notice:** All outputs are **reference information and initial screening only**, not an official diagnosis. Nhãn Xanh never prescribes chemical dosages. When disease or unusual symptoms are suspected, please consult a local agricultural extension officer before taking action.

### What You Can Do
- **Single-page Zalo-style 3-column UI:** Chat and leaf scanning live in one unified workspace with a micro-labeled side rail (`Chat`, `1M Q&A`, `DEV`), a smoothly collapsible conversation sidebar, and a streamlined composer (**Camera**, **File**, **Mic**).
- **Context-aware leaf screening:** Blends up to **12 recent chat messages** with your photo to screen across the current 3 classes and post a structured 3-part explanation. Low-confidence scans trigger **4 symptom confirmation questions**.
- **1,000,000-combination offline matrix + 10,000 base Q&As:** Filter across 6 dimensions, roll **Random hard Q**, or ask tricky/what-if/comparison questions with live multi-factor reasoning and chemical-dose safety guardrails — plus all 10,000 curated base Q&As in a second tab with CSV/JSON export.
- **Automatic device language detection:** Picks Vietnamese for `vi*`, English for `en*`, and defaults other locales to English (manual `VI | EN` switch always overrides).
- **Transparent anonymous contribution (`!`):** No name, phone number, or GPS is collected. The **Contribute samples (anon)** toggle includes an inline **`!`** modal explaining write-only cloud fields vs. local device storage.
- **Unified Dev Mode (7 logo taps + server passcode):** Consolidates the 5-tab **Training, STEM & Model Hub** (6 anonymized varieties `HC`, `DP`, `CV`, `MT`, `SN`, `T1`, automatic SHA-256 deduplicated chat-photo storage in IndexedDB, bulk ZIP/folder/multi-image upload, local TF.js CNN training, confusion matrix review, and the 15+3 simulation set).

### Real Sample Credits & Competition Docs
No AI-generated images are used as test samples. The main screen shows 2 real Wikimedia Commons photos (healthy longan leaves by Gihan Jayaweera · CC BY-SA 3.0; longan fruit cluster by Dinkum · CC0). Dev Mode includes 15 reference + 3 held-out photos (the 6 witches' broom entries are temporary cross-species illustrations pending local longan field photos).
- **Full-featured guided entry (Render `/de-dung/`):** [https://nhan-xanh.onrender.com/de-dung/](https://nhan-xanh.onrender.com/de-dung/) *(root app: [https://nhan-xanh.onrender.com](https://nhan-xanh.onrender.com); replaces the old GitHub Pages link and keeps 100% of original features and the 3-column layout with a 5-step smooth animated spotlight tour honoring `prefers-reduced-motion`; free Render instances spin down when idle so the first load may take ~50s)*. Also supports Docker (`Dockerfile`) or Cloud Run Publish.
- **Static showcase page (Render `/gioi-thieu/`):** [https://nhan-xanh.onrender.com/gioi-thieu/](https://nhan-xanh.onrender.com/gioi-thieu/) *(untouched source: [docs/index.html](docs/index.html), no AI runs on the intro page)*
- [docs/znc_2027_ho_so_vong_loai.md](docs/znc_2027_ho_so_vong_loai.md)
- [docs/znc_2027_khai_bao_ho_tro.md](docs/znc_2027_khai_bao_ho_tro.md)

---

## 4. Developer Guide (English)

### Architecture Overview
- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, `vite-plugin-pwa` (Workbox precaching + runtime caching for `public/data/faq_10000/`).
- **Hybrid Q&A Engine:** `src/shared/millionQa.ts` (`10^6` deterministic bilingual matrix + hard-question synthesizer, `< 20 KB` JS) paired with `public/data/faq_10000/` (10 sharded topic files × 1,000 entries).
- **Backend:** Express (`server.ts`, port `3000`) protecting `GEMINI_API_KEY` and `DEV_MODE_PASSCODE` server-side (`GET /api/health`, `POST /api/analyze`, `POST /api/chat` SSE stream with up to 24 messages + 4 reference notes, and `/api/dev/*`).
- **Storage & Local Inference:** Local `IndexedDB` for training/tester photos, hardened write-only Firestore (`screening_submissions`) for consented anonymized JPEG previews, and optional in-browser TensorFlow.js MobileNetV2 training/loading.

### Local Setup & Docker
```bash
git clone https://github.com/Anna-bell-svg/Chat-bot-tree-.git
cd Chat-bot-tree-
npm install
cp .env.example .env
# Add GEMINI_API_KEY in .env (never commit .env)
npm run dev
```
```bash
docker build -t nhan-xanh:0.3 .
docker run -d -p 3000:3000 -e GEMINI_API_KEY="YOUR_KEY" nhan-xanh:0.3
```

### Useful Scripts
```bash
npm run verify                        # Strict tsc + eslint firestore.rules + tests + build
npm run lint                          # Type-check with tsc --noEmit
npm test                              # Run automated unit & invariant tests
npm run build                         # Build production bundle into dist/
node scripts/generate-faq-10000.mjs   # Regenerate public/data/faq_10000/
node scripts/generate-icons.mjs       # Regenerate PWA PNG icon suite
```

---

## Lịch sử phiên bản / Version History

| Phiên bản | Nội dung chính | Key Highlights |
| --- | --- | --- |
| **v0.3.0** *(Thử nghiệm · hiện tại)* | Đại tu giao diện 1 trang kiểu Zalo (3 cột thu gọn được, thanh công cụ chat gọn), **kho 1.000.000 tổ hợp offline** + bộ suy luận câu hỏi khó/bất ngờ (giữ nguyên **10.000 câu gốc**), tự nhận diện ngôn ngữ thiết bị (`VI/EN`), gộp **Huấn luyện & STEM** vào Dev Mode (lưu ảnh thật tự động từ chat), đổi tên **Đóng góp mẫu ẩn danh** kèm nút **`!`**, cập nhật mục tiêu xác định một số bệnh cây nhãn & cung cấp thông tin tham khảo. | *(Experimental)* Single-page Zalo-style 3-column overhaul, **1,000,000 offline Q&A matrix** + hard-question reasoning (preserving **10,000 base Q&As**), auto device language detection, unified Dev Mode Training & STEM Hub with auto chat-photo saving, clarified anonymous contribution toggle (`!`), updated project goal covering longan disease identification & reference info. |
| **v0.2.2** *(Thử nghiệm · trước đại tu giao diện)* | Ẩn danh hóa bảng STEM sang 6 giống nhãn (`HC`, `DP`, `CV`, `MT`, `SN`, `T1`), ra mắt kho **10.000 câu hỏi gốc** chia 10 tệp chủ đề offline, nền tảng nạp dữ liệu hàng loạt trước đợt đại tu giao diện `v0.3.0`. | *(Experimental)* Anonymized 6-variety STEM tracking, sharded **10,000 base Q&A bank** (10 topics), and bulk dataset ingestion foundations prior to the `v0.3.0` UI overhaul. |
| **v0.2.1** *(Thử nghiệm)* | Tách Dev Mode (7 lần nhấn logo + mật khẩu máy chủ), thư viện ảnh tester offline (**IndexedDB**), bộ mô phỏng 15+3 ảnh, đồng bộ Chụp ảnh ↔ Trò chuyện, thích ứng màn hình gập Samsung Fold 1 & đa trình duyệt, hồ sơ ZNC 2026–2027 (Bảng A · THPT · Vòng Loại). | *(Experimental)* Server-verified Dev Mode, offline IndexedDB tester library, 15+3 simulation set, Camera ↔ Chat dual-sync, foldable/cross-engine polish, ZNC Round 1 dossier. |
| **v0.2.0** *(Thử nghiệm)* | Song ngữ **VI \| EN**, khung chat gọn kiểu Zalo + micro/ảnh, ngân hàng **3.000 câu hỏi offline**, bộ nhớ 24 tin nhắn, **PWA**, cấu hình Docker/Render & chuẩn hóa thuật ngữ *khuyến nghị / khuyến nông*. | *(Experimental)* Bilingual VI/EN parity, Zalo-style chat composer, 3,000 offline Q&A bank, 24-message memory, PWA installability, Docker/Render deployment pack. |
| **v0.1.0** *(Thử nghiệm)* | *(Gom các bản trước `0.2.0`)* Bản nền đầu tiên: Sàng lọc 3 lớp qua máy chủ trung gian, 4 câu hỏi xác nhận triệu chứng, hỗ trợ MobileNetV2 cục bộ, quy chuẩn STEM và lưu mẫu ẩn danh Firestore chỉ-ghi. | *(Experimental · all pre-`0.2.0` builds)* Initial 3-class server-proxied screening, 4 follow-up questions, optional local MobileNetV2, STEM naming rules, and write-only Firestore consent flow. |

## Giấy phép / License

Phát hành theo [MIT License](LICENSE). Xem thêm [CONTRIBUTING.md](CONTRIBUTING.md) và [CHANGELOG.md](CHANGELOG.md).
