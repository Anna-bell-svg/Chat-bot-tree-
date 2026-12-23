import { useEffect, useRef } from "react";
import {
  DatabaseZap,
  FlaskConical,
  Loader2,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type { FarmerSample } from "@/src/lib/farmerSamples";
import { getTranslations } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";
import { DevTestingWorkbench } from "./DevTestingWorkbench";

interface DevToolsModalProps {
  open: boolean;
  language: AppLanguage;
  threshold: number;
  testerImageCount: number;
  trainingImageCount: number;
  stemTotalLogged: number;
  localModelName: string | null;
  localModelLoading: boolean;
  localModelError: string | null;
  onLoadLocalModelFiles: (files: FileList) => void;
  onUnloadLocalModel: () => void;
  onSelectSample: (sample: FarmerSample) => void;
  onTesterCountChange: (count: number) => void;
  onOpenTrainingHub: () => void;
  onClose: () => void;
}

export function DevToolsModal({
  open,
  language,
  threshold,
  testerImageCount,
  trainingImageCount,
  stemTotalLogged,
  localModelName,
  localModelLoading,
  localModelError,
  onLoadLocalModelFiles,
  onUnloadLocalModel,
  onSelectSample,
  onTesterCountChange,
  onOpenTrainingHub,
  onClose,
}: DevToolsModalProps) {
  const isEn = language === "en";
  const s = getTranslations(language).screen;
  const modelInputRef = useRef<HTMLInputElement>(null);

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
      role="dialog"
      aria-modal="true"
      aria-label={
        isEn ? "Developer tools & local model" : "Công cụ kiểm thử & mô hình"
      }
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F241E]/45 p-0 sm:items-center sm:p-4"
    >
      <div className="pb-safe flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#E3E7E2] bg-[#F5F7F5] shadow-2xl sm:max-h-[88dvh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E3E7E2] bg-white px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#24613A] text-white">
              <FlaskConical className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-lg font-semibold leading-tight text-[#1F241E] sm:text-xl">
                {isEn
                  ? "Developer tools & local model"
                  : "Công cụ kiểm thử & mô hình"}
              </h2>
              <p className="mt-0.5 truncate text-xs text-[#525B50]">
                {isEn
                  ? "Offline MobileNetV2 loader · tester library · 15+3 simulation"
                  : "Nạp MobileNetV2 offline · thư viện tester · mô phỏng 15+3"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close" : "Đóng"}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E3E7E2] bg-[#F5F7F5] text-[#1F241E] transition hover:bg-[#E7F1EA]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {/* Merged Training, Self-Verification & STEM Hub entry (Dev Mode exclusive) */}
          <section className="flex flex-col gap-3 rounded-2xl border border-[#B7D4C0] bg-[#E7F1EA]/75 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#24613A] text-white">
                <DatabaseZap className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#1B4B2C]">
                  {isEn
                    ? "Training, Verification & STEM (6 varieties)"
                    : "Huấn luyện, Kiểm định & STEM (6 giống)"}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[#355440] tabular-nums">
                  {isEn
                    ? `${trainingImageCount} local photos (incl. auto-saved chat photos) · STEM ${stemTotalLogged}/600 · ZIP / folder import`
                    : `${trainingImageCount} ảnh trên máy (gồm ảnh tự lưu từ chat) · STEM ${stemTotalLogged}/600 · nạp ZIP / thư mục`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenTrainingHub}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#24613A] px-4 text-xs font-semibold text-white transition hover:bg-[#1B4B2C] sm:text-sm"
            >
              <DatabaseZap className="h-4 w-4" />
              <span>{isEn ? "Open hub" : "Mở trung tâm"}</span>
            </button>
          </section>

          {/* Local model loader */}
          <section className="space-y-3 rounded-2xl border border-[#E3E7E2] bg-white p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1F241E]">
              <SlidersHorizontal className="h-4 w-4 text-[#24613A]" />
              <span>{s.advancedTitle}</span>
            </div>
            <p className="text-sm leading-relaxed text-[#525B50]">
              {s.advancedDesc}
            </p>
            <input
              ref={modelInputRef}
              type="file"
              multiple
              accept=".json,.bin"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onLoadLocalModelFiles(e.target.files);
                }
                e.target.value = "";
              }}
              className="sr-only"
            />
            {localModelName ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#E7F1EA] px-3.5 py-2.5 text-sm text-[#1B4B2C]">
                <span className="truncate font-medium">
                  {s.advancedLoadedPrefix} {localModelName}
                </span>
                <button
                  type="button"
                  onClick={onUnloadLocalModel}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-semibold text-[#A63A2B] hover:bg-[#FBEAE7]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{s.advancedRemove}</span>
                </button>
              </div>
            ) : null}
            {localModelError ? (
              <p className="text-sm text-[#A63A2B]">{localModelError}</p>
            ) : null}
            <button
              type="button"
              disabled={localModelLoading}
              onClick={() => modelInputRef.current?.click()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#CFD6CE] bg-[#F5F7F5] px-4 text-sm font-semibold text-[#1F241E] transition hover:bg-[#E7F1EA] disabled:opacity-60"
            >
              {localModelLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{s.advancedLoading}</span>
                </>
              ) : (
                <span>{s.advancedPickBtn}</span>
              )}
            </button>
          </section>

          {/* Existing DevTestingWorkbench */}
          <DevTestingWorkbench
            language={language}
            threshold={threshold}
            testerImageCount={testerImageCount}
            onSelectSample={(sample) => {
              onClose();
              onSelectSample(sample);
            }}
            onTesterCountChange={onTesterCountChange}
          />
        </div>
      </div>
    </div>
  );
}
