# Nhật ký phiên bản (Changelog)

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
