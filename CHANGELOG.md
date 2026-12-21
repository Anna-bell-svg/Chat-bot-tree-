# Nhật ký phiên bản (Changelog)

## v0.2.1 (2026-12-21)

### Tiếng Việt
- **Chế độ nhà phát triển (Dev Mode) xác thực máy chủ:** Tách biệt hoàn toàn công cụ kỹ thuật bằng thao tác nhấn 7 lần vào logo Nhãn Xanh kèm mật khẩu qua biến `DEV_MODE_PASSCODE` phía máy chủ (không lưu cứng mật khẩu ở trình duyệt).
- **Thư viện ảnh tester offline (IndexedDB) & bộ mô phỏng 15+3:** Chuyển toàn bộ công cụ kiểm thử vào Dev Mode để giữ màn hình Sàng lọc của bà con gọn gàng (chỉ giữ 2 ảnh mẫu nhỏ). Tester có thể nạp hàng loạt nhiều ảnh cùng lúc, tự gợi ý nhãn theo tên tệp STEM, đổi nhãn/nhóm `Mẫu / Thử`, lọc nhanh, xóa và chạy **Thử ngay** không đẩy ảnh thử lên Firestore.
- **Đồng bộ Chụp ảnh ↔ Trò chuyện:** Chụp ảnh ở Sàng lọc kết hợp tới 12 tin nhắn gần nhất bên Trò chuyện vào độ giống (%), giữ nguyên màn hình Sàng lọc kèm số tin chưa đọc trên nút Trò chuyện, và tự gửi bản phân tích chi tiết 3 phần sang Trò chuyện.
- **Thích ứng màn hình gập & đa trình duyệt:** Tối ưu cho màn hình phụ hẹp Samsung Fold 1 (280–320 px), màn hình trong 2 cột, chế độ ngang siêu thấp, các nhân Chromium/Gecko/WebKit và chặn lỗi WebSocket thừa của Vite khi chạy xem trước đám mây.
- **Hồ sơ Zenius National Championship 2026–2027 (Bảng A · THPT · Vòng Loại):** Bổ sung `docs/znc_2027_ho_so_vong_loai.md` và `docs/znc_2027_khai_bao_ho_tro.md` (sơ đồ AI, phân tích hạn chế/sai lệch và ghi công đủ 18 ảnh Wikimedia Commons).

### English
- **Server-verified Developer Mode:** Gated all diagnostics and testing tools behind 7 taps on the Nhãn Xanh logo and a server-side `DEV_MODE_PASSCODE`.
- **Offline Tester Image Library (IndexedDB) & 15+3 simulation set:** Moved test tools strictly inside Dev Mode so growers see only 2 clean sample cards. Supports batch upload, STEM filename auto-labeling, relabeling, `Ref / Test` split toggling, filtering, deletion, and direct screening without Firestore pollution.
- **Camera ↔ Chat dual-sync:** Blends up to 12 recent chat messages into Screening `%` scores, stays on Screen with an unread badge on Chat, and posts a 3-part detailed analysis to Chat.
- **Foldable & cross-engine polish:** Added Samsung Fold 1 cover/unfolded layouts, ultra-short landscape header tabs, Chromium/Gecko/WebKit fixes, and clean dev WebSocket suppression behind Cloud Run preview proxy.
- **ZNC 2026–2027 Round 1 docs:** Added Table A High School project dossier and AI support / 18-photo Wikimedia attribution records.

## v0.2.0 (2026-12-21)

### Tiếng Việt
- **Phân tích ảnh & trợ lý song ngữ Việt – Anh:** Hoàn thiện chuyển đổi **VI | EN** đồng bộ trên giao diện, phân tích ảnh máy chủ & MobileNetV2, tin nhắn trò chuyện, nhận diện giọng nói micro và hộp xin quyền camera/micro/ảnh.
- **Thanh trò chuyện gọn kiểu Zalo:** Tích hợp chụp/chọn ảnh lá nhãn ngay trong khung chat, nút micro và nút gửi thông minh.
- **Ngân hàng 3.000 câu hỏi (0đ · Offline):** Tạo sẵn 3.000 câu hỏi – trả lời song ngữ (300 câu × 10 chủ đề), tìm kiếm không dấu, chèn nhanh vào chat, mở thẳng qua `/?tab=chat&faq=1`, xuất file **CSV (Excel UTF-8)** và **JSON**, đồng thời tự gợi ý câu trả lời gần nhất khi AI miễn phí tạm chạm hạn mức.
- **Kéo dài bộ nhớ trò chuyện:** Tăng từ 10 lên **24 tin nhắn gần nhất** và tự lưu lịch sử chat trên thiết bị (có nút **Cuộc mới**).
- **Ảnh mẫu thật có nguồn gốc rõ ràng:** Gỡ toàn bộ ảnh vẽ AI, chỉ giữ ảnh thật từ Wikimedia Commons (CC BY-SA 3.0 & CC0) và ô mở camera thực tế cho lá nghi chổi rồng.
- **Sẵn sàng mã nguồn mở đa hạ tầng & PWA:** Bổ sung `Dockerfile`, `.dockerignore`, `render.yaml`, `/api/health`, giấy phép `MIT`, `CONTRIBUTING.md`, cài đặt **PWA** (`vite-plugin-pwa`, bộ biểu tượng lá nhãn riêng cho Android/iOS) và thanh báo mất mạng.
- **Chuẩn hóa tiếng Việt:** Rà soát toàn bộ dự án để thống nhất dùng **khuyến** / **khuyến nghị** / **khuyến nông** chuẩn xác.
- **Tài liệu v0.2:** Viết lại `README.md` tách rõ phần giới thiệu cho người xem, hướng dẫn cho nhà phát triển và đầy đủ bản tiếng Anh tương ứng.

### English
- Full bilingual **VI | EN** parity across UI, server/local AI screening, chat streaming, voice dictation, and permission prompts.
- Compact Zalo-style chat composer with inline leaf camera/gallery scanning.
- **3,000 bilingual offline Q&A library** (10 topics × 300 entries) with diacritic-insensitive search, `/?tab=chat&faq=1` deep link, CSV/JSON export, and 429 rate-limit fallback.
- Extended chat memory (**24 recent messages**) with safe local history persistence and **New chat** reset.
- Replaced AI sample images with attributed real Wikimedia Commons photos plus a real camera slot.
- Added open-source deployment pack (`Dockerfile`, `.dockerignore`, `render.yaml`, `GET /api/health`, `LICENSE`, `CONTRIBUTING.md`) and offline-capable **PWA** install flow.
- Standardized Vietnamese agricultural terminology (`khuyến` / `khuyến nghị` / `khuyến nông`).
- Restructured `README.md` into separate Vietnamese user, Vietnamese developer, English user, and English developer sections for **v0.2.0**.

## v0.1.0 (Các bản trước 0.2)

### Tiếng Việt
- **Phiên bản nền đầu tiên (gom toàn bộ các bản thử nghiệm trước `0.2.0`):**
  - Giao diện **Sàng lọc** & **Trò chuyện** tiếng Việt cơ bản cho điện thoại/máy tính bảng.
  - Phân loại ảnh lá nhãn 3 lớp (`choi_rong`, `healthy`, `khong_phai_la_nhan`) qua máy chủ trung gian `server.ts` để giữ bí mật khóa API.
  - Cơ chế **4 câu hỏi xác nhận triệu chứng** khi độ tin cậy thấp hơn ngưỡng, hỗ trợ quy chuẩn tên tệp STEM và tùy chọn nạp mô hình **MobileNetV2 (TF.js)** cục bộ.
  - Kết nối **Firebase Firestore** chỉ-ghi (`screening_submissions`) với công tắc đồng ý gửi mẫu ẩn danh rõ ràng (không thu thập thông tin cá nhân).

### English
- **Initial baseline (grouping all pre-`0.2.0` builds):**
  - Core Vietnamese **Screen** and **Chat** mobile-friendly interface.
  - 3-class longan leaf screening (`choi_rong`, `healthy`, `khong_phai_la_nhan`) via server-side proxy `server.ts` keeping API keys private.
  - **4 symptom confirmation questions** for low-confidence scans, STEM filename parsing, and optional local **MobileNetV2 (TF.js)** loading.
  - Write-only **Firebase Firestore** anonymous sample contribution (`screening_submissions`) guarded by an explicit consent switch and no PII.
