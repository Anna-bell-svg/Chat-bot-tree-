import { useRef, useState } from "react";
import { Camera, MessageCircle } from "lucide-react";
import { PWAInstallButton } from "@/src/components/PWAInstallButton";
import { getTranslations } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";

export type MainTab = "screening" | "chat";

interface NavShellProps {
  activeTab: MainTab;
  hasScanContext: boolean;
  unreadChatCount?: number;
  language: AppLanguage;
  devModeActive?: boolean;
  onChangeTab: (tab: MainTab) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onLogoDevTrigger?: () => void;
}

function LeafBrandMark() {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#24613A] text-white min-[361px]:h-9 min-[361px]:w-9 sm:h-10 sm:w-10 sm:rounded-xl">
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 sm:h-5 sm:w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 19c2-7 6-12 14-14-1 8-6 13-14 14Z" />
        <path d="M5 19c3-3 6-6 10-8" />
      </svg>
    </span>
  );
}

export function TopHeader({
  activeTab,
  hasScanContext,
  unreadChatCount = 0,
  language,
  devModeActive = false,
  onChangeTab,
  onChangeLanguage,
  onLogoDevTrigger,
}: NavShellProps) {
  const t = getTranslations(language);
  const tapCountRef = useRef(0);
  const resetTimerRef = useRef<number | null>(null);
  const [tapHint, setTapHint] = useState<string | null>(null);

  const handleLogoClick = () => {
    if (!onLogoDevTrigger) return;

    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    tapCountRef.current += 1;
    const count = tapCountRef.current;

    if (count >= 7) {
      tapCountRef.current = 0;
      setTapHint(null);
      onLogoDevTrigger();
      return;
    }

    if (!devModeActive && count >= 4) {
      const left = 7 - count;
      setTapHint(
        language === "en"
          ? `${left} more tap${left === 1 ? "" : "s"} for dev mode`
          : `Nhấn thêm ${left} lần để mở dev`
      );
    }

    resetTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
      setTapHint(null);
    }, 3500);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4DCCB] bg-[#FBF8F1]">
      <div className="header-adaptive safe-px mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-3">
        <div className="relative flex min-w-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleLogoClick}
            className="flex min-w-0 items-center gap-2 text-left focus:outline-none sm:gap-3"
          >
            <LeafBrandMark />
            <div className="min-w-0">
              <div className="truncate font-serif text-base font-semibold leading-tight tracking-tight text-[#1F241E] min-[361px]:text-lg sm:text-xl">
                Nhãn Xanh
              </div>
              <div className="short-hide hidden truncate text-xs font-medium text-[#525B50] min-[390px]:block">
                {t.brandSubtitle}
              </div>
            </div>
          </button>

          {devModeActive && onLogoDevTrigger ? (
            <button
              type="button"
              onClick={onLogoDevTrigger}
              aria-label={
                language === "en"
                  ? "Open Developer Mode"
                  : "Mở chế độ nhà phát triển"
              }
              className="shrink-0 rounded-md border border-[#24613A]/30 bg-[#E7F1EA] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#1B4B2C] transition hover:bg-[#DCECE1] sm:px-2 sm:text-[11px]"
            >
              DEV
            </button>
          ) : null}

          {tapHint ? (
            <span
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute left-0 top-full mt-1.5 max-w-[calc(100vw-1.5rem)] truncate whitespace-nowrap rounded-lg bg-[#1F241E] px-2.5 py-1 text-xs font-medium text-white shadow-md"
            >
              {tapHint}
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 min-[361px]:gap-2 sm:gap-3">
          {/* Tablet, Desktop & ultra-short landscape navigation */}
          <nav
            aria-label={t.navMainAria}
            className="nav-desktop-or-short-land items-center gap-0.5 rounded-xl border border-[#E4DCCB] bg-[#F3EDE0] p-0.5 lg:gap-1 lg:p-1"
          >
            <button
              type="button"
              onClick={() => onChangeTab("screening")}
              aria-current={activeTab === "screening" ? "page" : undefined}
              className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition md:min-h-[40px] md:gap-2 md:px-4 md:text-sm lg:min-h-[44px] lg:px-5 lg:text-base ${
                activeTab === "screening"
                  ? "bg-[#24613A] text-white"
                  : "text-[#1F241E] hover:bg-white/70"
              }`}
            >
              <Camera className="h-3.5 w-3.5 shrink-0 md:h-4 md:w-4 lg:h-5 lg:w-5" />
              <span>{t.tabScreening}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab("chat")}
              aria-current={activeTab === "chat" ? "page" : undefined}
              className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition md:min-h-[40px] md:gap-2 md:px-4 md:text-sm lg:min-h-[44px] lg:px-5 lg:text-base ${
                activeTab === "chat"
                  ? "bg-[#24613A] text-white"
                  : "text-[#1F241E] hover:bg-white/70"
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0 md:h-4 md:w-4 lg:h-5 lg:w-5" />
              <span>{t.tabChat}</span>
              {unreadChatCount > 0 && activeTab !== "chat" ? (
                <span
                  aria-label={
                    language === "en"
                      ? `${unreadChatCount} new analysis in chat`
                      : `${unreadChatCount} phân tích chi tiết mới`
                  }
                  className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#A63A2B] px-1.5 text-[11px] font-bold leading-none text-white tabular-nums"
                >
                  {unreadChatCount > 9 ? "9+" : unreadChatCount}
                </span>
              ) : hasScanContext && activeTab !== "chat" ? (
                <span className="sr-only">
                  ({language === "en" ? "has photo context" : "có kết quả ảnh"})
                </span>
              ) : null}
            </button>
          </nav>

          <PWAInstallButton language={language} />

          {/* Compact VI / EN language toggle */}
          <div
            role="group"
            aria-label={t.langSwitchAria}
            className="inline-flex shrink-0 items-center rounded-xl border border-[#E4DCCB] bg-[#F3EDE0] p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage("vi")}
              aria-pressed={language === "vi"}
              className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold transition min-[361px]:min-h-[36px] min-[361px]:px-2.5 ${
                language === "vi"
                  ? "bg-[#24613A] text-white"
                  : "text-[#525B50] hover:text-[#1F241E]"
              }`}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage("en")}
              aria-pressed={language === "en"}
              className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold transition min-[361px]:min-h-[36px] min-[361px]:px-2.5 ${
                language === "en"
                  ? "bg-[#24613A] text-white"
                  : "text-[#525B50] hover:text-[#1F241E]"
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

export function MobileBottomNav({
  activeTab,
  language,
  unreadChatCount = 0,
  onChangeTab,
}: Pick<
  NavShellProps,
  "activeTab" | "language" | "unreadChatCount" | "onChangeTab"
>) {
  const t = getTranslations(language);

  return (
    <nav
      aria-label={t.navMobileAria}
      className="nav-mobile-only pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E4DCCB] bg-white"
    >
      <div className="mobile-nav-inner safe-px mx-auto grid max-w-lg grid-cols-2 gap-1.5 min-[361px]:gap-2">
        <button
          type="button"
          onClick={() => onChangeTab("screening")}
          aria-current={activeTab === "screening" ? "page" : undefined}
          className={`mobile-nav-btn min-w-0 rounded-xl px-2 text-xs font-semibold transition min-[361px]:text-sm ${
            activeTab === "screening"
              ? "bg-[#E7F1EA] text-[#24613A]"
              : "text-[#525B50] active:bg-[#F3EDE0]"
          }`}
        >
          <Camera className="h-4 w-4 shrink-0 min-[361px]:h-5 min-[361px]:w-5" />
          <span className="truncate whitespace-nowrap">{t.tabScreening}</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab("chat")}
          aria-current={activeTab === "chat" ? "page" : undefined}
          className={`mobile-nav-btn relative min-w-0 rounded-xl px-2 text-xs font-semibold transition min-[361px]:text-sm ${
            activeTab === "chat"
              ? "bg-[#E7F1EA] text-[#24613A]"
              : "text-[#525B50] active:bg-[#F3EDE0]"
          }`}
        >
          <span className="relative inline-flex items-center justify-center">
            <MessageCircle className="h-4 w-4 shrink-0 min-[361px]:h-5 min-[361px]:w-5" />
            {unreadChatCount > 0 && activeTab !== "chat" ? (
              <span
                aria-label={
                  language === "en"
                    ? `${unreadChatCount} new analysis in chat`
                    : `${unreadChatCount} phân tích chi tiết mới`
                }
                className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#A63A2B] px-1 text-[10px] font-bold leading-none text-white tabular-nums"
              >
                {unreadChatCount > 9 ? "9+" : unreadChatCount}
              </span>
            ) : null}
          </span>
          <span className="truncate whitespace-nowrap">{t.tabChat}</span>
        </button>
      </div>
    </nav>
  );
}
