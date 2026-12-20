import { Camera, MessageCircle } from "lucide-react";
import { PWAInstallButton } from "@/src/components/PWAInstallButton";
import { getTranslations } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";

export type MainTab = "screening" | "chat";

interface NavShellProps {
  activeTab: MainTab;
  hasScanContext: boolean;
  language: AppLanguage;
  onChangeTab: (tab: MainTab) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
}

function LeafBrandMark() {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#24613A] text-white">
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

export function TopHeader({
  activeTab,
  hasScanContext,
  language,
  onChangeTab,
  onChangeLanguage,
}: NavShellProps) {
  const t = getTranslations(language);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4DCCB] bg-[#FBF8F1]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onChangeTab("screening")}
          className="flex items-center gap-3 text-left focus:outline-none"
        >
          <LeafBrandMark />
          <div>
            <div className="font-serif text-xl font-semibold leading-tight tracking-tight text-[#1F241E]">
              Nhãn Xanh
            </div>
            <div className="text-xs font-medium text-[#525B50]">
              {t.brandSubtitle}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Tablet & Desktop navigation */}
          <nav
            aria-label={t.navMainAria}
            className="hidden items-center gap-1 rounded-xl border border-[#E4DCCB] bg-[#F3EDE0] p-1 md:flex"
          >
            <button
              type="button"
              onClick={() => onChangeTab("screening")}
              aria-current={activeTab === "screening" ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 text-base font-semibold transition ${
                activeTab === "screening"
                  ? "bg-[#24613A] text-white"
                  : "text-[#1F241E] hover:bg-white/70"
              }`}
            >
              <Camera className="h-5 w-5" />
              <span>{t.tabScreening}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTab("chat")}
              aria-current={activeTab === "chat" ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 text-base font-semibold transition ${
                activeTab === "chat"
                  ? "bg-[#24613A] text-white"
                  : "text-[#1F241E] hover:bg-white/70"
              }`}
            >
              <MessageCircle className="h-5 w-5" />
              <span>{t.tabChat}</span>
              {hasScanContext && activeTab !== "chat" ? (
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
              className={`min-h-[38px] rounded-lg px-2.5 text-xs font-semibold transition ${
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
              className={`min-h-[38px] rounded-lg px-2.5 text-xs font-semibold transition ${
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
  onChangeTab,
}: Pick<NavShellProps, "activeTab" | "language" | "onChangeTab">) {
  const t = getTranslations(language);

  return (
    <nav
      aria-label={t.navMobileAria}
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#E4DCCB] bg-white/95 backdrop-blur-sm md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-2 gap-2 px-3 pt-2">
        <button
          type="button"
          onClick={() => onChangeTab("screening")}
          aria-current={activeTab === "screening" ? "page" : undefined}
          className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-semibold transition ${
            activeTab === "screening"
              ? "bg-[#E7F1EA] text-[#24613A]"
              : "text-[#525B50] active:bg-[#F3EDE0]"
          }`}
        >
          <Camera className="h-5 w-5" />
          <span>{t.tabScreening}</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeTab("chat")}
          aria-current={activeTab === "chat" ? "page" : undefined}
          className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-semibold transition ${
            activeTab === "chat"
              ? "bg-[#E7F1EA] text-[#24613A]"
              : "text-[#525B50] active:bg-[#F3EDE0]"
          }`}
        >
          <MessageCircle className="h-5 w-5" />
          <span>{t.tabChat}</span>
        </button>
      </div>
    </nav>
  );
}
