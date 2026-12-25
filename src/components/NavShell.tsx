import { useRef, useState } from "react";
import {
  BookOpen,
  FlaskConical,
  HelpCircle,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { getTranslations } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";

interface DesktopSideRailProps {
  language: AppLanguage;
  devModeActive?: boolean;
  sidebarCollapsed?: boolean;
  onToggleSidebarCollapse?: () => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onOpenFaq: () => void;
  onOpenGuide?: () => void;
  onOpenDevTools?: () => void;
  onResetToChat?: () => void;
  onLogoDevTrigger?: () => void;
}

function LeafBrandMark() {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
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

export function useDevTapTrigger(
  language: AppLanguage,
  devModeActive: boolean,
  onLogoDevTrigger?: () => void
) {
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

  return { tapHint, handleLogoClick };
}

/**
 * Zalo-style slim vertical green icon rail for tablet & desktop (md+).
 * Unified single-page layout: Chat, 1M Q&A sheet, optional Dev Tools, and VI/EN.
 */
export function DesktopSideRail({
  language,
  devModeActive = false,
  sidebarCollapsed = false,
  onToggleSidebarCollapse,
  onChangeLanguage,
  onOpenFaq,
  onOpenGuide,
  onOpenDevTools,
  onResetToChat,
  onLogoDevTrigger,
}: DesktopSideRailProps) {
  const t = getTranslations(language);
  const { tapHint, handleLogoClick } = useDevTapTrigger(
    language,
    devModeActive,
    onLogoDevTrigger
  );
  const isEn = language === "en";

  return (
    <aside
      aria-label={t.navMainAria}
      className="hidden h-full w-[72px] shrink-0 flex-col items-center justify-between bg-[#24613A] py-3 text-white md:flex"
    >
      <div className="flex flex-col items-center gap-3">
        {/* Brand emblem (keeps 7-tap Dev Mode trigger) */}
        <div className="relative flex flex-col items-center">
          <button
            type="button"
            onClick={handleLogoClick}
            title="Nhãn Xanh"
            aria-label="Nhãn Xanh"
            className="flex h-11 w-11 items-center justify-center rounded-xl transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <LeafBrandMark />
          </button>
          {devModeActive && onLogoDevTrigger ? (
            <button
              type="button"
              onClick={onLogoDevTrigger}
              className="mt-1 rounded bg-white/20 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white hover:bg-white/30"
            >
              DEV
            </button>
          ) : null}
          {tapHint ? (
            <span
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute left-full top-1 z-50 ml-2 whitespace-nowrap rounded-lg bg-[#1F241E] px-2.5 py-1 text-xs font-medium text-white shadow-lg"
            >
              {tapHint}
            </span>
          ) : null}
        </div>

        {/* Main navigation icons with clear micro-labels */}
        <nav className="mt-1 flex w-full flex-col items-center gap-1.5 px-1.5">
          <button
            type="button"
            onClick={() => onResetToChat?.()}
            aria-current="page"
            title={t.tabChat}
            aria-label={t.tabChat}
            className="flex w-full flex-col items-center justify-center gap-1 rounded-xl bg-[#1B4B2C] px-1 py-2 text-white shadow-inner transition-colors"
          >
            <MessageCircle className="h-[19px] w-[19px]" />
            <span className="max-w-full truncate text-[10px] font-semibold leading-none">
              {isEn ? "Chat" : "Chat"}
            </span>
          </button>

          <button
            type="button"
            data-tour="faq-desktop"
            onClick={onOpenFaq}
            title={isEn ? "1,000,000 Q&A Library" : "Kho 1.000.000 câu hỏi"}
            aria-label={isEn ? "1,000,000 Q&A Library" : "Kho 1.000.000 câu hỏi"}
            className="flex w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            <BookOpen className="h-[19px] w-[19px]" />
            <span className="max-w-full truncate text-[10px] font-medium leading-none">
              {isEn ? "1M Q&A" : "1M câu"}
            </span>
          </button>

          {devModeActive && onOpenDevTools ? (
            <button
              type="button"
              onClick={onOpenDevTools}
              title={
                isEn
                  ? "Dev tools & local model"
                  : "Công cụ kiểm thử & mô hình"
              }
              aria-label={
                isEn
                  ? "Dev tools & local model"
                  : "Công cụ kiểm thử & mô hình"
              }
              className="flex w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-white/85 transition-colors hover:bg-white/10 hover:text-white"
            >
              <FlaskConical className="h-[19px] w-[19px]" />
              <span className="max-w-full truncate text-[10px] font-medium leading-none">
                DEV
              </span>
            </button>
          ) : null}
        </nav>
      </div>

      {/* Bottom utility controls: sidebar collapse toggle + language toggle */}
      <div className="flex flex-col items-center gap-2">
        {onToggleSidebarCollapse ? (
          <button
            type="button"
            onClick={onToggleSidebarCollapse}
            title={
              sidebarCollapsed
                ? isEn
                  ? "Expand sidebar"
                  : "Mở rộng thanh bên"
                : isEn
                  ? "Collapse sidebar"
                  : "Thu gọn thanh bên"
            }
            aria-label={
              sidebarCollapsed
                ? isEn
                  ? "Expand sidebar"
                  : "Mở rộng thanh bên"
                : isEn
                  ? "Collapse sidebar"
                  : "Thu gọn thanh bên"
            }
            aria-expanded={!sidebarCollapsed}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white/85 transition hover:bg-white/15 hover:text-white"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-5 w-5" />
            ) : (
              <PanelLeftClose className="h-5 w-5" />
            )}
          </button>
        ) : null}
        {onOpenGuide ? (
          <button
            type="button"
            onClick={onOpenGuide}
            title={t.guide.replayLabel}
            aria-label={t.guide.replayAria}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white/85 transition hover:bg-white/15 hover:text-white"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
        ) : null}
        <button
          type="button"
          data-tour="lang-desktop"
          onClick={() => onChangeLanguage(language === "vi" ? "en" : "vi")}
          title={t.langSwitchAria}
          aria-label={t.langSwitchAria}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-xs font-bold text-white transition hover:bg-white/25"
        >
          {language === "vi" ? "VI" : "EN"}
        </button>
      </div>
    </aside>
  );
}
