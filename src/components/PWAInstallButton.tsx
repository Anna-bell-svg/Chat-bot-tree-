import { useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "@/src/hooks/usePWAInstall";
import type { AppLanguage } from "@/src/lib/storage";

interface PWAInstallButtonProps {
  language: AppLanguage;
}

export function PWAInstallButton({ language }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const isEn = language === "en";

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label={
          isEn ? "Install Nhãn Xanh app" : "Cài ứng dụng Nhãn Xanh về máy"
        }
        className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border border-[#C6D8CB] bg-[#E7F1EA] px-2 text-xs font-semibold text-[#1B4B2C] transition hover:border-[#24613A] hover:bg-[#DCECE1] min-[361px]:min-h-[36px] min-[361px]:px-2.5 sm:px-3"
      >
        <Download className="h-4 w-4 shrink-0 text-[#24613A]" />
        <span className="hidden sm:inline">
          {isEn ? "Install app" : "Cài app"}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label={
            isEn
              ? "Add Nhãn Xanh to iPhone Home Screen"
              : "Cài Nhãn Xanh ra màn hình chính iPhone"
          }
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border border-[#C6D8CB] bg-[#E7F1EA] px-2 text-xs font-semibold text-[#1B4B2C] transition hover:border-[#24613A] hover:bg-[#DCECE1] min-[361px]:min-h-[36px] min-[361px]:px-2.5 sm:px-3"
        >
          <Smartphone className="h-4 w-4 shrink-0 text-[#24613A]" />
          <span className="hidden sm:inline">
            {isEn ? "Install app" : "Cài app"}
          </span>
        </button>

        {showIOSGuide ? (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F241E]/45 p-0 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={
              isEn
                ? "Install on iPhone or iPad"
                : "Cài Nhãn Xanh trên iPhone / iPad"
            }
          >
            <div className="pb-safe max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-t-3xl border border-[#E4DCCB] bg-[#FBF8F1] p-4 shadow-2xl min-[361px]:p-5 sm:rounded-3xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F1EA] text-[#24613A]">
                    <Share className="h-5 w-5" />
                  </span>
                  <h3 className="font-serif text-lg font-semibold leading-snug text-[#1F241E]">
                    {isEn
                      ? "Add to Home Screen"
                      : "Thêm ra màn hình chính"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={isEn ? "Close" : "Đóng"}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E4DCCB] bg-white text-[#1F241E]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#525B50]">
                <li className="rounded-xl border border-[#E4DCCB] bg-white px-3.5 py-2.5">
                  {isEn ? (
                    <>
                      1. Tap the <strong>Share</strong> button in Safari&apos;s
                      toolbar.
                    </>
                  ) : (
                    <>
                      1. Bấm nút <strong>Chia sẻ</strong> (hình ô vuông có mũi
                      tên lên) ở thanh dưới Safari.
                    </>
                  )}
                </li>
                <li className="rounded-xl border border-[#E4DCCB] bg-white px-3.5 py-2.5">
                  {isEn ? (
                    <>
                      2. Scroll down and tap{" "}
                      <strong>Add to Home Screen</strong>.
                    </>
                  ) : (
                    <>
                      2. Kéo xuống và chọn{" "}
                      <strong>Thêm vào Màn hình chính</strong>.
                    </>
                  )}
                </li>
              </ol>

              <p className="mt-3 text-xs leading-relaxed text-[#525B50]">
                {isEn
                  ? "Once installed, you can open Nhãn Xanh like an app and browse cached topics from the 10,000 Q&A library even offline."
                  : "Sau khi thêm, bạn mở Nhãn Xanh như ứng dụng và xem các chủ đề đã lưu trong kho 10.000 câu hỏi ngay cả lúc mất mạng."}
              </p>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[46px] w-full rounded-xl bg-[#24613A] text-base font-semibold text-white transition hover:bg-[#1B4B2C]"
              >
                {isEn ? "Got it" : "Đã hiểu"}
              </button>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return null;
}
