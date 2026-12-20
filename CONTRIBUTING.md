# Đóng góp cho Nhãn Xanh (Contributing)

Cảm ơn bạn đã quan tâm đóng góp cho **Nhãn Xanh** — dự án mã nguồn mở hỗ trợ bà con sàng lọc sớm bệnh chổi rồng trên cây nhãn!

## Cách đóng góp

1. **Báo lỗi hoặc góp ý giao diện:** Mở Issue mô tả rõ điện thoại/trình duyệt đang dùng và bước tái hiện.
2. **Bổ sung câu hỏi thực tế ngoài vườn:** Chỉnh sửa tập dữ liệu gốc trong `scripts/generate-faq-3000.mjs`, chạy `node scripts/generate-faq-3000.mjs` để tạo lại `public/data/faq_3000.json`, sau đó gửi Pull Request.
3. **Cải thiện mã nguồn:**
   - Fork dự án và tạo nhánh mới.
   - Chạy `npm run lint` và `npm run build` để đảm bảo không lỗi trước khi gửi Pull Request.

## Nguyên tắc bắt buộc

- **Tuyệt đối không commit khóa bí mật** (`.env`, `GEMINI_API_KEY`, thông tin cá nhân).
- **An toàn nông nghiệp:** Không tự ý thêm hướng dẫn kê liều thuốc hóa học; luôn nhấn mạnh ứng dụng chỉ sàng lọc ban đầu và khuyến nghị phối hợp cán bộ khuyến nông địa phương.
- **Ảnh mẫu:** Chỉ sử dụng ảnh thật có nguồn gốc và giấy phép mở rõ ràng (CC0 / CC BY / CC BY-SA...).

---

# Contributing (English)

1. Open an Issue with your device/browser details for bugs or UX ideas.
2. Edit `scripts/generate-faq-3000.mjs` and re-run `node scripts/generate-faq-3000.mjs` to update the offline Q&A bank.
3. Run `npm run lint` and `npm run build` before submitting a Pull Request.
4. Never commit `.env` files or API keys, never prescribe chemical dosages, and keep sample photos genuinely real with clear open licenses.
