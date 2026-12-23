# Ghi chú sửa lỗi — Nhãn Xanh

Các file đã sửa: `server.ts`, `package.json`, `render.yaml`. Các file khác giữ nguyên.

## 1. Chống giả IP để vượt giới hạn tốc độ (`server.ts`)
- **Vấn đề:** `getClientIp` đọc trực tiếp header `X-Forwarded-For`, nên client có thể tự đặt IP và vượt mọi giới hạn theo IP.
- **Sửa:** dùng `req.ip` và bật `trust proxy` (mặc định 1 hop khi `NODE_ENV=production`, qua biến `TRUST_PROXY_HOPS`).

## 2. Giới hạn tốc độ cho API gọi Gemini (`server.ts`)
- **Vấn đề:** `/api/analyze` và `/api/chat` không có giới hạn, có thể làm cạn hạn mức và chi phí Gemini.
- **Sửa:** mỗi IP tối đa 60 yêu cầu trong 10 phút (biến `AI_RATE_LIMIT_PER_10_MIN`). Vượt quá trả về HTTP 429 kèm header `Retry-After`.
- **Lưu ý:** nhiều học sinh cùng Wi-Fi trường có thể chung một IP. Nên tăng giới hạn nếu lớp học đông.

## 3. Dev Mode không còn tự đặt mật khẩu khi triển khai (`server.ts`)
- **Vấn đề:** khi chưa cấu hình `DEV_MODE_PASSCODE`, người gọi `/api/dev/setup` đầu tiên được tự đặt mật khẩu.
- **Sửa:** khi `NODE_ENV=production` và chưa có `DEV_MODE_PASSCODE`, route trả về HTTP 403.

## 4. Sửa package.json
- Đổi tên `react-example` → `nhan-xanh`.
- `start` dùng `tsx server.ts` (trước đây là `node server.ts`, không chạy được trên nhiều phiên bản Node).
- `clean` chạy được trên Windows (trước đây dùng `rm -rf`).
- Chuyển `tsx` và `vite-plugin-pwa` từ `devDependencies` sang `dependencies`, vì `vite.config.ts` import `vite-plugin-pwa` và Render cài bằng `NODE_ENV=production` (npm bỏ qua devDependencies).

## 5. Sửa render.yaml
- `startCommand` đổi thành `npm start`.
- Thêm `DEV_MODE_PASSCODE` (nhập trong Dashboard), `TRUST_PROXY_HOPS=1`, `AI_RATE_LIMIT_PER_10_MIN=60`.

## Việc bạn cần làm sau khi nhận bản này
1. **Cập nhật bun.lock:** `package.json` đã đổi, chạy `bun install` (hoặc `npm install`) rồi commit lại `bun.lock`. Mình không có mạng để tự làm.
2. **Đặt `DEV_MODE_PASSCODE` trên Render** trước khi deploy.
3. **Đặt budget alert trong Google Cloud** cho khóa Gemini, làm lớp bảo vệ thứ hai.
4. **Bật App Check (chưa làm):** `firebase-applet-config.json` có `recaptchaSiteKey` rỗng. Cần tạo khóa reCAPTCHA, điền vào config, gọi `initializeAppCheck` trong `src/` (chưa có file này để sửa), rồi bật enforcement cho Firestore trong Firebase Console.
5. **Frontend phải xử lý HTTP 429** từ `/api/analyze` và `/api/chat` (cần kiểm tra trong `src/`).

## Chưa làm
- README vẫn có lệnh clone với tên repository cũ. Báo cáo ghi tên repository là `Chat-bot-tree-`, còn README ghi `Project-chat-bot-tree.github.io`. Cần thống nhất tên trước khi sửa.
- Chưa có kiểm thử rules (Dirty Dozen trong `security_spec.md` mới là danh sách).
- Báo cáo đánh giá chưa được chỉnh sửa theo các điểm trên.

## Mức độ kiểm chứng
- `server.ts`: kiểm tra cú pháp bằng `node --experimental-strip-types --check` (đạt; file lỗi cố ý bị phát hiện). **Chưa chạy được server** vì chưa cài dependency và không có mạng.
- `package.json`, `render.yaml`: kiểm tra JSON và diff.
