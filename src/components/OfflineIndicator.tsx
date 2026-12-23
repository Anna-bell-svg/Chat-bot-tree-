import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/src/hooks/useOnlineStatus";
import type { AppLanguage } from "@/src/lib/storage";

interface OfflineIndicatorProps {
  language: AppLanguage;
}

export function OfflineIndicator({ language }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="safe-px border-b border-[#E5C996] bg-[#FBF0DF] py-1.5 text-center text-xs font-medium text-[#8A3F06] sm:py-2 sm:text-sm"
    >
      <span className="inline-flex items-center justify-center gap-1.5 sm:gap-2">
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>
          {language === "en"
            ? "Offline mode — saved chat and cached 10,000 Q&A topics remain available."
            : "Đang mất mạng — bạn vẫn xem được lịch sử chat và các chủ đề trong kho 10.000 câu hỏi đã lưu."}
        </span>
      </span>
    </div>
  );
}
