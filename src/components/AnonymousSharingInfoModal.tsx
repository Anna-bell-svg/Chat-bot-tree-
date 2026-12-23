import { useEffect } from "react";
import {
  CheckCircle2,
  DatabaseZap,
  ShieldCheck,
  ShieldOff,
  X,
} from "lucide-react";
import type { AppLanguage } from "@/src/lib/storage";

interface AnonymousSharingInfoModalProps {
  open: boolean;
  language: AppLanguage;
  consentEnabled: boolean;
  onToggleConsent: (next: boolean) => void;
  onClose: () => void;
}

export function AnonymousSharingInfoModal({
  open,
  language,
  consentEnabled,
  onToggleConsent,
  onClose,
}: AnonymousSharingInfoModalProps) {
  const isEn = language === "en";

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#1F241E]/45 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isEn
          ? "How anonymous sample contribution works"
          : "Cơ chế đóng góp mẫu ẩn danh"
      }
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pb-safe flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#E3E7E2] bg-[#F5F7F5] shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E3E7E2] bg-white px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F1EA] text-[#24613A]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-base font-semibold leading-tight text-[#1F241E] sm:text-lg">
                {isEn
                  ? "Contribute samples (anonymous)"
                  : "Đóng góp mẫu ẩn danh"}
              </h2>
              <p className="mt-0.5 truncate text-xs text-[#525B50]">
                {isEn
                  ? "Clear explanation of what happens to your photos"
                  : "Giải thích rõ dữ liệu nào được gửi và cách bảo vệ"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close" : "Đóng"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E3E7E2] bg-[#F5F7F5] text-[#1F241E] transition hover:bg-[#E7F1EA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs leading-relaxed text-[#1F241E] sm:p-5 sm:text-sm">
          {/* Status summary */}
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
              consentEnabled
                ? "border-[#B7D4C0] bg-[#E7F1EA]/75 text-[#1B4B2C]"
                : "border-[#DCE2DB] bg-white text-[#525B50]"
            }`}
          >
            <div className="min-w-0">
              <div className="font-semibold">
                {consentEnabled
                  ? isEn
                    ? "Currently ON"
                    : "Trạng thái hiện tại: Đang BẬT"
                  : isEn
                    ? "Currently OFF"
                    : "Trạng thái hiện tại: Đang TẮT"}
              </div>
              <div className="mt-0.5 text-[11px] opacity-90 sm:text-xs">
                {consentEnabled
                  ? isEn
                    ? "Real screening photos also contribute anonymously (sample photos excluded)."
                    : "Ảnh chụp/tải thật của bạn sẽ góp mẫu ẩn danh (không gửi ảnh mẫu có sẵn)."
                  : isEn
                    ? "No photos are uploaded to the shared cloud store."
                    : "Không gửi ảnh lên kho đóng góp đám mây."}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={consentEnabled}
              aria-label={
                isEn
                  ? "Toggle anonymous sample contribution"
                  : "Bật tắt đóng góp mẫu ẩn danh"
              }
              onClick={() => onToggleConsent(!consentEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
                consentEnabled
                  ? "border-[#24613A] bg-[#24613A]"
                  : "border-[#CFC4AE] bg-white"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition ${
                  consentEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* What IS sent */}
          <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
            <div className="flex items-center gap-2 font-semibold text-[#1B4B2C]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#24613A]" />
              <span>
                {isEn
                  ? "When ON, what IS sent?"
                  : "Khi BẬT, những gì ĐƯỢC gửi?"}
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-[#525B50]">
              <li>
                •{" "}
                {isEn
                  ? "Screening label (healthy / witches' broom / not longan leaf), confidence score, and status."
                  : "Nhãn sàng lọc (khỏe mạnh / chổi rồng / không phải lá nhãn), độ tin cậy và trạng thái."}
              </li>
              <li>
                •{" "}
                {isEn
                  ? "Short visual observations and your follow-up checklist answers (if you tap them)."
                  : "Tối đa 6 nhận xét ngắn và câu trả lời kiểm tra phụ (nếu bạn chọn)."}
              </li>
              <li>
                •{" "}
                {isEn
                  ? "One small compressed JPEG preview (under ~105 KB) and device type (mobile/tablet/desktop)."
                  : "Một ảnh xem trước nén nhỏ (dưới ~105 KB) cùng loại thiết bị (điện thoại / máy tính bảng / máy tính)."}
              </li>
            </ul>
          </div>

          {/* What is NEVER sent */}
          <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
            <div className="flex items-center gap-2 font-semibold text-[#1F241E]">
              <ShieldOff className="h-4 w-4 shrink-0 text-[#24613A]" />
              <span>
                {isEn
                  ? "What is NEVER sent?"
                  : "Những gì KHÔNG BAO GIỜ được gửi?"}
              </span>
            </div>
            <ul className="mt-2 space-y-1 text-[#525B50]">
              <li>
                •{" "}
                {isEn
                  ? "No name, email, phone number, user account ID, or GPS location."
                  : "Không có tên, email, số điện thoại, tài khoản hay vị trí GPS."}
              </li>
              <li>
                •{" "}
                {isEn
                  ? "No original filename and no chat conversation text."
                  : "Không gửi tên tệp gốc và không gửi nội dung tin nhắn trò chuyện."}
              </li>
            </ul>
          </div>

          {/* Write-only & local Training clarification */}
          <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
            <div className="flex items-center gap-2 font-semibold text-[#1F241E]">
              <DatabaseZap className="h-4 w-4 shrink-0 text-[#24613A]" />
              <span>
                {isEn
                  ? "Write-only cloud vs. local Training Hub"
                  : "Kho đám mây chỉ-ghi & kho Training trên máy"}
              </span>
            </div>
            <p className="mt-1.5 text-[#525B50]">
              {isEn
                ? "Cloud contributions are strictly write-only: no visitor or browser session can read or list anyone else's photos back from the server. Separately, photos you send here are also saved locally on this device so developers can review, label, and train inside Dev Mode."
                : "Kho đóng góp đám mây chỉ cho phép ghi một chiều — không ai trên web có thể đọc ngược hay xem ảnh người khác đã gửi. Song song đó, ảnh thật bạn chụp hoặc tải trong chat sẽ tự lưu cục bộ ngay trên thiết bị này để kiểm định và huấn luyện khi mở Chế độ Dev."}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-[#E3E7E2] bg-white px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#24613A] px-5 text-xs font-semibold text-white transition hover:bg-[#1B4B2C] sm:text-sm"
          >
            {isEn ? "Got it" : "Tôi đã hiểu"}
          </button>
        </div>
      </div>
    </div>
  );
}
