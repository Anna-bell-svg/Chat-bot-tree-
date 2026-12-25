import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Leaf, X } from "lucide-react";
import { getTranslations } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";

export type GuidedTourMode = "closed" | "welcome" | "active";

interface GuidedTourOverlayProps {
  mode: GuidedTourMode;
  stepIndex: number;
  language: AppLanguage;
  onStart: () => void;
  onStepChange: (nextIndex: number) => void;
  onClose: (dontShowAgain: boolean) => void;
  onRequestSidebarState: (needsSidebar: boolean) => void;
}

interface TourRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface TourStepDef {
  id: "media" | "composer" | "faq" | "privacy" | "language";
  selectors: string[];
  needsSidebarOnMobile: boolean;
  needsSidebarOnDesktop: boolean;
}

const TOUR_STEPS: readonly TourStepDef[] = [
  {
    id: "media",
    selectors: ['[data-tour="media"]'],
    needsSidebarOnMobile: false,
    needsSidebarOnDesktop: false,
  },
  {
    id: "composer",
    selectors: ['[data-tour="composer"]'],
    needsSidebarOnMobile: false,
    needsSidebarOnDesktop: false,
  },
  {
    id: "faq",
    selectors: ['[data-tour="faq-desktop"]', '[data-tour="faq-sidebar"]'],
    needsSidebarOnMobile: true,
    needsSidebarOnDesktop: false,
  },
  {
    id: "privacy",
    selectors: ['[data-tour="privacy"]'],
    needsSidebarOnMobile: true,
    needsSidebarOnDesktop: true,
  },
  {
    id: "language",
    selectors: ['[data-tour="lang-desktop"]', '[data-tour="lang-mobile"]'],
    needsSidebarOnMobile: false,
    needsSidebarOnDesktop: false,
  },
];

function isElementVisibleInViewport(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.closest('[aria-hidden="true"]')) return false;
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 4 && rect.height > 4;
}

function findVisibleTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    const candidates = document.querySelectorAll(selector);
    for (const candidate of candidates) {
      if (isElementVisibleInViewport(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

function padAndClampRect(raw: DOMRect, vw: number, vh: number): TourRect {
  const pad = 6;
  const left = Math.max(4, raw.left - pad);
  const top = Math.max(4, raw.top - pad);
  const right = Math.min(vw - 4, raw.right + pad);
  const bottom = Math.min(vh - 4, raw.bottom + pad);
  return {
    top,
    left,
    width: Math.max(24, right - left),
    height: Math.max(24, bottom - top),
  };
}

export function GuidedTourOverlay({
  mode,
  stepIndex,
  language,
  onStart,
  onStepChange,
  onClose,
  onRequestSidebarState,
}: GuidedTourOverlayProps) {
  const t = getTranslations(language);
  const g = t.guide;
  const safeIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, stepIndex));
  const currentStep = TOUR_STEPS[safeIndex] ?? TOUR_STEPS[0]!;
  const isLastStep = safeIndex === TOUR_STEPS.length - 1;

  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [targetRect, setTargetRect] = useState<TourRect | null>(null);
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>({
    vw: typeof window !== "undefined" ? window.innerWidth : 390,
    vh: typeof window !== "undefined" ? window.innerHeight : 844,
  });
  const [cardHeight, setCardHeight] = useState(210);

  const cardRef = useRef<HTMLDivElement>(null);

  const measureTarget = useCallback(() => {
    if (mode !== "active") return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ vw, vh });
    const el = findVisibleTarget(currentStep.selectors);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    setTargetRect(padAndClampRect(rect, vw, vh));
  }, [currentStep.selectors, mode]);

  // Ensure the appropriate sidebar/drawer state is active for the current step.
  useEffect(() => {
    if (mode !== "active") return;
    const isDesktop = window.innerWidth >= 768;
    const needsSidebar = isDesktop
      ? currentStep.needsSidebarOnDesktop
      : currentStep.needsSidebarOnMobile;
    onRequestSidebarState(needsSidebar);

    const rafId = window.requestAnimationFrame(() => {
      const target = findVisibleTarget(currentStep.selectors);
      if (target) {
        target.scrollIntoView({
          behavior: "auto",
          block: "nearest",
          inline: "nearest",
        });
        const rect = target.getBoundingClientRect();
        // Wait for the settle timer if the mobile drawer is still sliding in off-screen.
        if (rect.right > 24 && rect.left < window.innerWidth - 24) {
          setTargetRect(padAndClampRect(rect, window.innerWidth, window.innerHeight));
        }
      } else if (!needsSidebar) {
        setTargetRect(null);
      }
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    });
    // Re-measure after sidebar slide/width animation settles.
    const settleTimer = window.setTimeout(() => {
      const target = findVisibleTarget(currentStep.selectors);
      if (target) {
        target.scrollIntoView({
          behavior: "auto",
          block: "nearest",
          inline: "nearest",
        });
      }
      measureTarget();
    }, 280);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
    };
  }, [
    currentStep.needsSidebarOnDesktop,
    currentStep.needsSidebarOnMobile,
    currentStep.selectors,
    measureTarget,
    mode,
    onRequestSidebarState,
    safeIndex,
  ]);

  useEffect(() => {
    if (mode !== "active") return;
    const handleUpdate = () => measureTarget();
    window.addEventListener("resize", handleUpdate);
    window.addEventListener("orientationchange", handleUpdate);
    window.addEventListener("scroll", handleUpdate, true);
    return () => {
      window.removeEventListener("resize", handleUpdate);
      window.removeEventListener("orientationchange", handleUpdate);
      window.removeEventListener("scroll", handleUpdate, true);
    };
  }, [measureTarget, mode]);

  useLayoutEffect(() => {
    if (mode !== "active" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.height > 0) {
      setCardHeight(rect.height);
    }
  }, [mode, safeIndex, language, targetRect]);

  // Keyboard navigation: Escape closes; ArrowLeft/ArrowRight step through.
  useEffect(() => {
    if (mode === "closed") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose(dontShowAgain);
      } else if (mode === "active" && e.key === "ArrowRight") {
        if (safeIndex < TOUR_STEPS.length - 1) {
          onStepChange(safeIndex + 1);
        }
      } else if (mode === "active" && e.key === "ArrowLeft") {
        if (safeIndex > 0) {
          onStepChange(safeIndex - 1);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dontShowAgain, mode, onClose, onStepChange, safeIndex]);

  const cardStyle = useMemo(() => {
    const margin = 12;
    const maxWidth = Math.min(356, Math.max(256, viewport.vw - margin * 2));

    if (!targetRect) {
      return {
        top: Math.max(margin, Math.round((viewport.vh - cardHeight) / 2)),
        left: Math.max(margin, Math.round((viewport.vw - maxWidth) / 2)),
        width: maxWidth,
      };
    }

    const gap = 14;
    const spaceBelow = viewport.vh - (targetRect.top + targetRect.height) - margin;
    const spaceAbove = targetRect.top - margin;

    let top: number;
    if (spaceBelow >= cardHeight + gap) {
      top = targetRect.top + targetRect.height + gap;
    } else if (spaceAbove >= cardHeight + gap) {
      top = targetRect.top - cardHeight - gap;
    } else {
      top = Math.max(margin, Math.min(viewport.vh - cardHeight - margin, viewport.vh - cardHeight - margin));
    }

    // Prefer aligning near the horizontal center of the highlighted button, clamped to viewport.
    let left = targetRect.left + targetRect.width / 2 - maxWidth / 2;
    if (viewport.vw >= 768 && targetRect.left < 96 && targetRect.width < 110) {
      // Narrow left rail buttons: place card cleanly to the right of the rail.
      const rightCandidate = targetRect.left + targetRect.width + gap;
      if (rightCandidate + maxWidth <= viewport.vw - margin) {
        left = rightCandidate;
        top = Math.max(margin, Math.min(viewport.vh - cardHeight - margin, targetRect.top));
      }
    }
    left = Math.max(margin, Math.min(viewport.vw - maxWidth - margin, left));

    return {
      top: Math.round(top),
      left: Math.round(left),
      width: Math.round(maxWidth),
    };
  }, [cardHeight, targetRect, viewport.vh, viewport.vw]);

  if (mode === "closed") {
    return null;
  }

  if (mode === "welcome") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nx-guide-welcome-title"
        className="nx-fade-in fixed inset-0 z-[70] flex items-center justify-center bg-[#15241A]/55 p-3 backdrop-blur-[2px] sm:p-4"
      >
        <div className="nx-card-in relative w-full max-w-[420px] rounded-2xl border border-[#DCE2DB] bg-[#FBF8F1] p-5 shadow-2xl sm:p-6">
          <button
            type="button"
            onClick={() => onClose(dontShowAgain)}
            aria-label={g.skipBtn}
            className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#525B50] transition-colors hover:bg-[#EFE9DC] hover:text-[#1F241E]"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-3 pr-8">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#24613A] text-white shadow-sm">
              <Leaf className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#24613A]">
                {g.welcomeBadge}
              </div>
              <h2
                id="nx-guide-welcome-title"
                className="font-serif text-lg font-semibold leading-snug text-[#1F241E] sm:text-xl"
              >
                {g.welcomeTitle}
              </h2>
            </div>
          </div>

          <p className="mt-3.5 text-sm leading-relaxed text-[#384037]">
            {g.welcomeBody}
          </p>

          <div className="mt-3 rounded-xl border border-[#E4DCCB] bg-[#F3EDE0] px-3 py-2.5 text-xs leading-relaxed text-[#525B50]">
            {g.welcomeNote}
          </div>

          <label className="mt-3.5 flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-lg px-1 text-xs font-medium text-[#525B50] select-none hover:text-[#1F241E]">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="h-4 w-4 rounded border-[#CFC4AE] accent-[#24613A]"
            />
            <span>{g.dontShowAgainLabel}</span>
          </label>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="button"
              onClick={onStart}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#24613A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1B4B2C] active:scale-[0.99]"
            >
              <span>{g.startBtn}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onClose(dontShowAgain)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#CFC4AE] bg-white px-4 text-sm font-medium text-[#1F241E] transition-colors hover:bg-[#F3EDE0]"
            >
              {g.skipToUseBtn}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const copy = g.steps[currentStep.id];

  return (
    <div
      className="fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nx-guide-step-title"
    >
      {/* Click-catching dim backdrop (prevents unintended taps on obscured buttons) */}
      {!targetRect ? (
        <div
          className="nx-fade-in fixed inset-0 bg-[#15241A]/55"
          aria-hidden="true"
        />
      ) : (
        <div
          className="fixed inset-0"
          aria-hidden="true"
        />
      )}

      {/* Smooth spotlight cutout rendered via large box-shadow (zero layout shift) */}
      {targetRect ? (
        <div
          aria-hidden="true"
          className="nx-guide-spotlight pointer-events-none fixed left-0 top-0 rounded-2xl border-2 border-white shadow-[0_0_0_9999px_rgba(21,36,26,0.56)]"
          style={{
            transform: `translate3d(${targetRect.left}px, ${targetRect.top}px, 0)`,
            width: targetRect.width,
            height: targetRect.height,
          }}
        >
          <span className="nx-guide-ring pointer-events-none absolute -inset-1.5 rounded-[18px] border-2 border-[#7ED098]" />
        </div>
      ) : null}

      {/* Floating explanation card positioned safely away from the highlighted control */}
      <div
        ref={cardRef}
        key={currentStep.id}
        className="nx-card-in fixed rounded-2xl border border-[#DCE2DB] bg-[#FBF8F1] p-4 shadow-2xl"
        style={{
          top: cardStyle.top,
          left: cardStyle.left,
          width: cardStyle.width,
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#24613A] tabular-nums">
              {g.stepLabelPrefix} {safeIndex + 1} / {TOUR_STEPS.length}
            </div>
            <h2
              id="nx-guide-step-title"
              className="mt-0.5 font-serif text-base font-semibold leading-snug text-[#1F241E]"
            >
              {copy.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onClose(dontShowAgain)}
            aria-label={g.skipBtn}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#525B50] transition-colors hover:bg-[#EFE9DC] hover:text-[#1F241E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Minimal segmented step progress bar */}
        <div
          aria-hidden="true"
          className="mt-2.5 grid grid-cols-5 gap-1.5"
        >
          {TOUR_STEPS.map((step, idx) => (
            <span
              key={step.id}
              className={`h-1 rounded-full transition-colors duration-200 ${
                idx <= safeIndex ? "bg-[#24613A]" : "bg-[#E4DCCB]"
              }`}
            />
          ))}
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#384037]">
          {copy.body}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onClose(dontShowAgain)}
            className="inline-flex min-h-[44px] items-center rounded-xl px-2.5 text-xs font-medium text-[#525B50] transition-colors hover:bg-[#EFE9DC] hover:text-[#1F241E]"
          >
            {g.skipBtn}
          </button>

          <div className="flex items-center gap-1.5">
            {safeIndex > 0 ? (
              <button
                type="button"
                onClick={() => onStepChange(safeIndex - 1)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#CFC4AE] bg-white px-3 text-xs font-semibold text-[#1F241E] transition-colors hover:bg-[#F3EDE0]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{g.prevBtn}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                if (isLastStep) {
                  onClose(true);
                } else {
                  onStepChange(safeIndex + 1);
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#24613A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1B4B2C] active:scale-[0.99]"
            >
              <span>{isLastStep ? g.finishBtn : g.nextBtn}</span>
              {isLastStep ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
