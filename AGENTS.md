# AGENTS.md — Quy tắc làm việc cho AI Agent (Nhãn Xanh `v0.3.0` · Thử nghiệm)

Tệp này cung cấp ngữ cảnh và ràng buộc bắt buộc để AI coding agent (Google Antigravity hoặc công cụ tương thích trên VS Code) hiểu đúng dự án **Nhãn Xanh** ngay khi mở repository.

Để xem bức tranh toàn cảnh về kiến trúc, dữ liệu kiểm thử, lịch sử phiên bản và hồ sơ cuộc thi ZNC 2026–2027, hãy đọc thêm [`docs/PROJECT_HANDOFF.md`](docs/PROJECT_HANDOFF.md).

---

## 1. Tổng quan dự án
- **Sản phẩm:** **Nhãn Xanh (`v0.3.0` · Thử nghiệm)** — ứng dụng web PWA mã nguồn mở (**MIT**), song ngữ **Việt – Anh (`VI | EN`)**, không cần đăng nhập.
- **Mục tiêu dự án:** Hỗ trợ **xác định (sàng lọc sớm) một số bệnh trên cây nhãn** (*Dimocarpus longan* — giai đoạn thử nghiệm hiện ưu tiên **bệnh chổi rồng** để làm nền móng) và cung cấp **thông tin tham khảo** (qua ảnh lá/chồi, trò chuyện và **kho 1.000.000 tổ hợp offline** kèm **10.000 câu hỏi gốc**) cho bạn và các bên quan tâm ngoài dự án.
- **Stack chính:** React 19 + Vite 8 + TypeScript + Tailwind CSS v4 + `vite-plugin-pwa` (Workbox) ở frontend; Express (`server.ts`, cổng `3000`, chạy dev qua `tsx server.ts`) ở backend; Firebase Firestore (`screening_submissions`, chỉ-ghi); tùy chọn TensorFlow.js (`@tensorflow/tfjs`) nạp MobileNetV2 cục bộ.

---

## 2. Ràng buộc an toàn & ngôn ngữ (BẮT BUỘC)
1. **An toàn nông nghiệp:** Mọi kết quả chỉ là **sàng lọc ban đầu**, không phải chẩn đoán chính thức. **Tuyệt đối không** tự kê liều thuốc hóa học hay hướng dẫn pha chế thuốc bảo vệ thực vật. Luôn hướng người dùng liên hệ cán bộ **khuyến nông** địa phương khi nghi bệnh chổi rồng hoặc có dấu hiệu lạ.
2. **Chính tả tiếng Việt:** Thống nhất dùng **`khuyến` / `khuyến nghị` / `khuyến nông`** (không viết nhầm thành `khuyên` trong các cụm chuyên môn/khuyến nghị).
3. **Song ngữ đồng bộ (`VI | EN`):** Khi thêm hoặc sửa văn bản giao diện, thông báo lỗi, lời nhắc hoặc kết quả AI, phải cập nhật đầy đủ cả tiếng Việt và tiếng Anh (`src/lib/i18n.ts` và các nhánh `language: "vi" | "en"`).
4. **Không dùng ảnh AI làm ảnh mẫu kiểm thử:** Giữ ảnh thật có ghi công rõ ràng từ Wikimedia Commons. **6 ảnh `choi_rong` hiện tại là ảnh minh họa tạm thời từ loài cây khác** — không bao giờ tuyên bố đây là ảnh chổi rồng nhãn thật hoặc dùng chúng để huấn luyện mô hình chính thức.

---

## 3. Bảo mật & Quyền riêng tư (KHÔNG ĐƯỢC VI PHẠM)
1. **Không lộ bí mật:** Tuyệt đối **không** ghi cứng `GEMINI_API_KEY`, `DEV_MODE_PASSCODE` hoặc bất kỳ token/mật khẩu nào vào mã nguồn frontend hoặc commit tệp `.env` (`.gitignore` đã chặn `.env*` và giữ `.env.example`).
2. **Mọi lời gọi AI phải đi qua máy chủ (`server.ts`):** Giữ chế độ `store: false` khi gọi API phân tích/trò chuyện; không gọi Gemini trực tiếp từ trình duyệt.
3. **Tách biệt Dev Mode:** Các công cụ kỹ thuật (thư viện ảnh tester `IndexedDB`, bộ mô phỏng 15+3, chỉnh ngưỡng tin cậy, nạp MobileNetV2) chỉ được hiển thị khi `devModeActive === true` (nhấn 7 lần vào logo Nhãn Xanh + xác thực mật khẩu phía máy chủ qua `/api/dev/*`). Màn hình của bà con chỉ hiển thị 2 ảnh mẫu nhanh gọn gàng.
4. **Bảo vệ dữ liệu người dùng & Firestore:**
   - Không hỏi tên, SĐT, địa chỉ hay GPS.
   - Không nới lỏng `firestore.rules` (mặc định từ chối toàn bộ; chỉ `create` hợp lệ trên `screening_submissions` với `consentGiven == true` và `isSample == false`).
   - Ảnh mẫu và ảnh tester (`IndexedDB`) **luôn** đi qua nhánh `isSample = true` để không đẩy dữ liệu thử lên Firestore.

---

## 4. Quy ước kỹ thuật & Những chỗ cần cẩn thận
- **3 lớp phân loại cố định** (thứ tự bảng chữ cái khớp `ACTIVE_CLASSES` trong `src/shared/longan.ts`): `choi_rong`, `healthy`, `khong_phai_la_nhan`.
- **Ngưỡng tin cậy mặc định:** `DEFAULT_CONF_THRESHOLD = 0.7` (70%). Khi độ tin cậy thấp hơn ngưỡng, giữ cơ chế **4 câu hỏi xác nhận triệu chứng** (`evaluateFollowUp`).
- **Đồng bộ Chụp ảnh ↔ Trò chuyện:**
  - `POST /api/analyze` nhận tùy chọn `chatContext` (tối đa 12 tin gần nhất) để điều chỉnh độ giống (%) và trả thêm `detailedExplanation` 3 phần.
  - `POST /api/chat` truyền phát SSE song ngữ, giữ tối đa **24 tin nhắn gần nhất** kèm tóm tắt văn bản của kết quả quét mới nhất (không gửi lại file ảnh).
- **Cấu hình dev behind Cloud Run proxy:** Trong `server.ts`, khi `DISABLE_HMR === "true"` hoặc chạy dưới tên miền `.run.app`, server chặn WebSocket HMR và vá an toàn `connect`, `disconnect`, `send`, `ws.send` của `/@vite/client` để `vite-plugin-pwa` không gây lỗi khi gửi thông điệp dev. Không gỡ bỏ bản vá này trừ khi đổi hẳn kiến trúc dev.
- **Không sửa chú thích `DISABLE_HMR` trong `vite.config.ts`.**
- **Không dùng `window.alert` / `window.open`**; ưu tiên modal/panel nội bộ thân thiện màn hình nhỏ (280–320 px như Samsung Fold 1) và hỗ trợ `prefers-reduced-motion`.
- **Tailwind CSS v4:** Import qua `@import "tailwindcss";` trong `src/index.css`; tránh CSS inline không cần thiết.
- **Lưu trữ phân tầng:**
  - `IndexedDB` (`nhan-xanh-tester-lib`): thư viện ảnh tester offline.
  - `localStorage`: lịch sử chat chữ, tùy chọn ngôn ngữ, cấu hình giao diện.
  - `Firestore`: mẫu đóng góp ẩn danh đã nén nhẹ JPEG (`previewDataUrl <= 105000` ký tự theo `firestore.rules`).

---

## 5. Lệnh làm việc & Kiểm tra trước khi commit
```bash
npm install                        # Cài phụ thuộc
npm run dev                        # Chạy dev full-stack (tsx server.ts) ở http://localhost:3000
npm run verify                     # Kiểm định toàn diện: strict tsc + eslint firestore.rules + test + build
npm run lint                       # Kiểm tra kiểu TypeScript nghiêm ngặt (strict + noUncheckedIndexedAccess)
npm test                           # Kiểm thử đơn vị, hợp đồng requires/ensures và 300 ca bất biến
npm run build                      # Dựng bản production vào dist/
node scripts/generate-faq-10000.mjs # Chỉ chạy khi cập nhật 10.000 câu hỏi gốc song ngữ
node scripts/generate-icons.mjs    # Chỉ chạy khi cập nhật biểu tượng PWA
```

- **Quy tắc kiểm chứng:** Sau mọi thay đổi code, luôn chạy **`npm run verify`** (bao gồm `strict` + `noUncheckedIndexedAccess`, hợp đồng trong `src/shared/contracts.ts`, `eslint firestore.rules`, `npm test` và `vite build`) trước khi đẩy lên GitHub. Không lách lỗi kiểu bằng `!` hoặc `as any`.
- **Khi đẩy GitHub:** Giữ kho ở chế độ **Private** nếu chưa đến ngày thi; chỉ thêm thành viên đội và giáo viên hướng dẫn làm Collaborator.
