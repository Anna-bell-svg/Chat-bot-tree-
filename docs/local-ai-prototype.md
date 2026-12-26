# Bản thử nghiệm chatbot tri thức cục bộ Nhãn Xanh

## Mục tiêu

Nhánh `prototype/local-knowledge-ai` thêm chatbot hỏi đáp văn bản chạy không cần Gemini hoặc OpenRouter. Nó dùng truy xuất tri thức (retrieval/RAG nhẹ) trên 10.000 FAQ song ngữ có sẵn tại `public/data/faq_10000/`, xếp hạng câu hỏi gần nhất rồi trả lời dựa trên câu trả lời đã lưu.

Đây **không phải** mô hình ngôn ngữ được huấn luyện lại, không tự sinh kiến thức mới và không thay thế chuyên gia nông nghiệp. Điểm mạnh là hoạt động độc lập với API key AI bên ngoài và có thể từ chối khi không tìm thấy câu đủ sát.

## Tạo dịch vụ Render riêng

Không đổi dịch vụ Render đang chạy website chính. Hãy tạo dịch vụ thử nghiệm mới từ nhánh này:

1. Vào Render Dashboard, chọn **New → Blueprint**.
2. Kết nối repository `Anna-bell-svg/Chat-bot-tree-`.
3. Chọn branch `prototype/local-knowledge-ai`.
4. Render sẽ đọc `render.yaml` của nhánh và tạo web service tên `nhan-xanh-local-ai`.
5. Không cần nhập `GEMINI_API_KEY` hoặc `OPENAI_COMPAT_API_KEY` cho chatbot văn bản. Đợi lần deploy đầu tiên hoàn tất rồi mở URL Render mới.

Nếu tạo Web Service thủ công thay vì Blueprint, chọn branch `prototype/local-knowledge-ai`, Build Command `npm install && npm run build`, Start Command `npm start`; đặt `NODE_ENV=production` và `AI_PROVIDER=local_knowledge`.

## Kiểm tra sau triển khai

Mở `/api/health`. Kết quả mong đợi có:

- `status: "ok"`
- `aiProvider: "local_knowledge"`
- `aiProviderMode: "local_knowledge"`
- `aiConfigured: true`
- `aiModel: "faq-10k-local-retrieval"`

Mở trang `/de-dung/` của chính dịch vụ mới và thử chat. API `POST /api/chat` trả SSE theo đúng định dạng mà giao diện hiện tại đọc.

## Giới hạn đã biết

- Chỉ thay thế chatbot văn bản. `POST /api/analyze` trả HTTP 501 ở chế độ này vì nhận diện ảnh cần mô hình thị giác riêng.
- Trả lời lấy từ FAQ phù hợp nhất, có thể hơi lặp hoặc chưa xử lý tốt câu hỏi nhiều ý. Đây là bản thử nghiệm cần đánh giá thêm trên câu hỏi thực tế.
- Không kê liều thuốc bảo vệ thực vật; câu hỏi ngoài phạm vi hoặc không đủ dữ liệu sẽ nhận câu trả lời từ chối đoán.
- Kết quả là thông tin tham khảo/sàng lọc ban đầu, không phải chẩn đoán bệnh cây.
