import { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudCheck,
  CloudOff,
  HelpCircle,
  ImagePlus,
  Loader2,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import realHealthyLeafImg from "@/src/assets/images/real_healthy_longan_leaf.jpg";
import realLonganFruitsImg from "@/src/assets/images/real_longan_fruits_wikimedia.jpg";
import { getLocalizedClassName, getTranslations } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";
import {
  FOLLOWUP_QUESTIONS,
  formatPercent,
  type FollowUpAnswer,
  type FollowUpAnswers,
  type ScanResult,
} from "@/src/shared/longan";
import { DevTestingWorkbench } from "./DevTestingWorkbench";

export interface FarmerSample {
  id: string;
  label: string;
  caption: string;
  credit: string;
  src: string;
  alt: string;
}

export function getFarmerSamples(language: AppLanguage): FarmerSample[] {
  const t = getTranslations(language).screen;
  return [
    {
      id: "healthy",
      label: t.sampleHealthyLabel,
      caption: t.sampleHealthyCaption,
      credit: "Gihan Jayaweera · CC BY-SA 3.0",
      src: realHealthyLeafImg,
      alt:
        language === "en"
          ? "Real orchard photo of healthy longan leaves"
          : "Ảnh chụp thật lá nhãn khỏe mạnh trên cây",
    },
    {
      id: "not_leaf",
      label: t.sampleFruitLabel,
      caption: t.sampleFruitCaption,
      credit: "Dinkum · CC0",
      src: realLonganFruitsImg,
      alt:
        language === "en"
          ? "Real photo of fresh longan fruit cluster"
          : "Ảnh chụp thật chùm quả nhãn tươi tại Việt Nam",
    },
  ];
}

export type UploadState =
  | { status: "idle" }
  | { status: "uploading" }
  | { status: "sent" }
  | { status: "skipped_sample" }
  | { status: "skipped_opt_out" }
  | { status: "error"; message: string };

interface ScreeningViewProps {
  language: AppLanguage;
  previewUrl: string | null;
  isSamplePreview: boolean;
  isAnalyzing: boolean;
  isCrossChecking: boolean;
  analyzeError: string | null;
  crossCheckError: string | null;
  result: ScanResult | null;
  consentEnabled: boolean;
  uploadState: UploadState;
  localModelName: string | null;
  localModelLoading: boolean;
  localModelError: string | null;
  onToggleConsent: (next: boolean) => void;
  onTriggerCamera: () => void;
  onTriggerFile: () => void;
  onSelectSample: (sample: FarmerSample) => void;
  onRetryAnalyze: () => void;
  onRetryUpload: () => void;
  onResetScan: () => void;
  onCrossCheckWithAi: (scan: ScanResult) => void;
  onUpdateFollowUp: (scanId: string, answers: FollowUpAnswers) => void;
  onAskAboutResult: () => void;
  onLoadLocalModelFiles: (files: FileList) => void;
  onUnloadLocalModel: () => void;
  devModeActive?: boolean;
  threshold?: number;
  testerImageCount?: number;
  onTesterCountChange?: (count: number) => void;
}

export function ScreeningView({
  language,
  previewUrl,
  isSamplePreview,
  isAnalyzing,
  isCrossChecking,
  analyzeError,
  crossCheckError,
  result,
  consentEnabled,
  uploadState,
  localModelName,
  localModelLoading,
  localModelError,
  onToggleConsent,
  onTriggerCamera,
  onTriggerFile,
  onSelectSample,
  onRetryAnalyze,
  onRetryUpload,
  onResetScan,
  onCrossCheckWithAi,
  onUpdateFollowUp,
  onAskAboutResult,
  onLoadLocalModelFiles,
  onUnloadLocalModel,
  devModeActive = false,
  threshold,
  testerImageCount = 0,
  onTesterCountChange,
}: ScreeningViewProps) {
  const [followUpExpanded, setFollowUpExpanded] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const modelInputRef = useRef<HTMLInputElement>(null);

  const t = getTranslations(language);
  const s = t.screen;
  const samples = getFarmerSamples(language);

  const answerOptions: Array<{ value: FollowUpAnswer; label: string }> = [
    { value: "yes", label: s.yes },
    { value: "no", label: s.no },
    { value: "unknown", label: s.unknown },
  ];

  const effectiveStatus = result?.status;
  const effectiveLabel = result?.followUpSummary?.topLabel || result?.label;
  const showFollowUpCard =
    Boolean(result) && (result?.status === "uncertain" || followUpExpanded);

  const getVisualTone = (label?: string, status?: string) => {
    if (status === "not_leaf" || label === "khong_phai_la_nhan") {
      return {
        bg: "bg-[#F3EDE0]",
        text: "text-[#525B50]",
        bar: "bg-[#7A7568]",
        heading: "text-[#1F241E]",
        Icon: HelpCircle,
      };
    }
    if (label === "choi_rong") {
      return {
        bg: "bg-[#FBEAE7]",
        text: "text-[#A63A2B]",
        bar: "bg-[#A63A2B]",
        heading: "text-[#7A271C]",
        Icon: AlertTriangle,
      };
    }
    if (status === "uncertain") {
      return {
        bg: "bg-[#FBF0DF]",
        text: "text-[#B45309]",
        bar: "bg-[#B45309]",
        heading: "text-[#8A3F06]",
        Icon: HelpCircle,
      };
    }
    return {
      bg: "bg-[#E7F1EA]",
      text: "text-[#24613A]",
      bar: "bg-[#24613A]",
      heading: "text-[#1B4B2C]",
      Icon: CheckCircle2,
    };
  };

  const tone = getVisualTone(effectiveLabel, effectiveStatus);
  const StatusIcon = tone.Icon;

  const handleAnswerClick = (
    questionId: (typeof FOLLOWUP_QUESTIONS)[number]["id"],
    value: FollowUpAnswer
  ) => {
    if (!result) return;
    const current = result.followUpAnswers || {};
    const next: FollowUpAnswers = {
      ...current,
      [questionId]: current[questionId] === value ? undefined : value,
    };
    onUpdateFollowUp(result.id, next);
  };

  const displayAdvice = result
    ? language === "en"
      ? result.status === "uncertain" &&
        result.message &&
        !/[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i.test(
          result.message
        )
        ? result.message
        : t.statusDefaultAdvice[result.label] || result.message
      : result.followUpSummary
        ? result.followUpSummary.actionSummary
        : result.message
    : "";

  const hasPreview = Boolean(previewUrl);

  return (
    <div className="screening-container safe-px short-compact-py mx-auto w-full max-w-6xl pt-4 sm:pt-5 md:pt-8">
      <div
        className={
          hasPreview || result || isAnalyzing || analyzeError
            ? "screening-split-grid"
            : "mx-auto max-w-2xl"
        }
      >
        {/* Left column */}
        <section
          className={
            hasPreview || result || isAnalyzing || analyzeError
              ? "screening-split-left min-w-0 space-y-4 sm:space-y-5"
              : "min-w-0 space-y-5 sm:space-y-6"
          }
        >
          <div className="space-y-1.5 sm:space-y-2">
            <h1 className="headline-balance hero-fluid-title font-serif font-semibold text-[#1F241E]">
              {s.heroTitle}
            </h1>
            <p className="text-sm leading-relaxed text-[#525B50] min-[361px]:text-base sm:text-lg">
              {s.heroSubtitle}
            </p>
          </div>

          {/* Primary capture controls */}
          <div className="card-elevated rounded-2xl border border-[#E4DCCB] bg-white p-3.5 min-[361px]:p-4 sm:p-5">
            <div
              className={
                hasPreview || result || isAnalyzing || analyzeError
                  ? "capture-grid-split"
                  : "capture-grid-single"
              }
            >
              <button
                type="button"
                onClick={onTriggerCamera}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#24613A] px-3.5 text-base font-semibold text-white transition hover:bg-[#1B4B2C] active:scale-[0.99] min-[361px]:min-h-[54px] min-[361px]:px-4 sm:min-h-[58px] sm:gap-2.5 sm:px-5 sm:text-lg"
              >
                <Camera className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
                <span className="truncate">{s.btnCamera}</span>
              </button>
              <button
                type="button"
                onClick={onTriggerFile}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#CFC4AE] bg-[#FBF8F1] px-3.5 text-base font-semibold text-[#1F241E] transition hover:bg-[#F3EDE0] active:scale-[0.99] min-[361px]:min-h-[54px] min-[361px]:px-4 sm:min-h-[58px] sm:gap-2.5 sm:px-5 sm:text-lg"
              >
                <ImagePlus className="h-5 w-5 shrink-0 text-[#24613A] sm:h-6 sm:w-6" />
                <span className="truncate">{s.btnGallery}</span>
              </button>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[#525B50] min-[361px]:mt-3 min-[361px]:text-sm">
              {s.photoTip}
            </p>
          </div>

          {/* Consent notice card */}
          <div className="rounded-2xl border border-[#E4DCCB] bg-[#F3EDE0]/80 p-3.5 min-[361px]:p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5 min-[361px]:gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#24613A]" />
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-[#1F241E] min-[361px]:text-base">
                    {s.consentTitle}
                  </div>
                  <p className="text-xs leading-relaxed text-[#525B50] min-[361px]:text-sm">
                    {consentEnabled ? s.consentOnDesc : s.consentOffDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={consentEnabled}
                aria-label={s.consentAria}
                onClick={() => onToggleConsent(!consentEnabled)}
                className={`relative mt-0.5 inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border transition ${
                  consentEnabled
                    ? "border-[#24613A] bg-[#24613A]"
                    : "border-[#CFC4AE] bg-white"
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition ${
                    consentEnabled ? "translate-x-7" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Quick real-photo sample cards */}
          <div className="space-y-2.5 sm:space-y-3">
            <div className="text-xs font-semibold text-[#525B50] min-[361px]:text-sm">
              {s.samplesTitle}
            </div>
            <div className="fold-sample-grid">
              {samples.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onSelectSample(sample)}
                  className="group min-w-0 overflow-hidden rounded-xl border border-[#E4DCCB] bg-white text-left transition hover:border-[#24613A] active:scale-[0.98]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3EDE0]">
                    <img
                      src={sample.src}
                      alt={sample.alt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-2 sm:p-2.5">
                    <div className="text-xs font-semibold leading-snug text-[#1F241E] min-[361px]:text-sm">
                      {sample.label}
                    </div>
                    <div className="mt-0.5 hidden text-xs text-[#525B50] sm:block">
                      {sample.caption}
                    </div>
                  </div>
                </button>
              ))}
              <button
                type="button"
                onClick={onTriggerCamera}
                className="fold-sample-third group flex min-w-0 flex-col overflow-hidden rounded-xl border border-dashed border-[#CFC4AE] bg-[#FBF8F1] text-left transition hover:border-[#24613A] hover:bg-[#E7F1EA]/40 active:scale-[0.98]"
              >
                <div className="fold-sample-third-media flex aspect-[4/3] w-full flex-col items-center justify-center bg-[#F3EDE0]/80 px-2 text-center text-[#24613A]">
                  <Camera className="h-5 w-5 min-[361px]:h-6 min-[361px]:w-6 sm:h-7 sm:w-7" />
                  <span className="mt-1 hidden text-[11px] font-medium text-[#525B50] sm:block">
                    {s.sampleBroomBadge}
                  </span>
                </div>
                <div className="min-w-0 p-2 sm:p-2.5">
                  <div className="text-xs font-semibold leading-snug text-[#1F241E] min-[361px]:text-sm">
                    {s.sampleBroomLabel}
                  </div>
                  <div className="mt-0.5 hidden text-xs text-[#525B50] sm:block">
                    {s.sampleBroomCaption}
                  </div>
                </div>
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[#525B50]">
              {s.samplesCredit}
            </p>
          </div>

          {/* Local model loader — visible only in Developer Mode */}
          {devModeActive ? (
            <div className="border-t border-[#E4DCCB] pt-3">
              <button
                type="button"
                onClick={() => setAdvancedOpen((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between text-sm font-medium text-[#525B50] hover:text-[#1F241E]"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[#24613A]" />
                  <span>{s.advancedTitle}</span>
                  <span className="rounded bg-[#E7F1EA] px-1.5 py-0.5 text-[10px] font-bold text-[#1B4B2C]">
                    DEV
                  </span>
                </span>
                {advancedOpen ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {advancedOpen ? (
                <div className="mt-2 space-y-3 rounded-xl border border-[#E4DCCB] bg-white p-4">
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
                    <div className="flex items-center justify-between gap-3 rounded-lg bg-[#E7F1EA] px-3 py-2.5 text-sm text-[#1B4B2C]">
                      <span className="truncate font-medium">
                        {s.advancedLoadedPrefix} {localModelName}
                      </span>
                      <button
                        type="button"
                        onClick={onUnloadLocalModel}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-semibold text-[#A63A2B]"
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
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#CFC4AE] bg-[#FBF8F1] px-4 text-sm font-semibold text-[#1F241E] transition hover:bg-[#F3EDE0] disabled:opacity-60"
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
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Right column */}
        {hasPreview || result || isAnalyzing || analyzeError ? (
          <section className="screening-split-right min-w-0 space-y-4">
            {previewUrl ? (
              <div className="card-elevated overflow-hidden rounded-2xl border border-[#E4DCCB] bg-white">
                <div className="short-preview-cap relative aspect-[4/3] w-full bg-[#F3EDE0] sm:aspect-[16/10]">
                  <img
                    src={previewUrl}
                    alt={s.previewUserTag}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4DCCB] px-3.5 py-2 text-xs text-[#525B50] min-[361px]:px-4 min-[361px]:py-2.5 min-[361px]:text-sm">
                  <span className="min-w-0 truncate">
                    {isSamplePreview ? s.previewSampleTag : s.previewUserTag}
                  </span>
                  <button
                    type="button"
                    onClick={onResetScan}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 font-semibold text-[#24613A] hover:bg-[#E7F1EA]"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    <span>{s.changePhoto}</span>
                  </button>
                </div>
              </div>
            ) : null}

            {isAnalyzing ? (
              <div className="card-elevated flex items-center gap-4 rounded-2xl border border-[#E4DCCB] bg-white p-5">
                <Loader2 className="h-7 w-7 shrink-0 animate-spin text-[#24613A]" />
                <div>
                  <div className="text-lg font-semibold text-[#1F241E]">
                    {s.analyzingTitle}
                  </div>
                  <p className="mt-0.5 text-base text-[#525B50]">
                    {s.analyzingSubtitle}
                  </p>
                </div>
              </div>
            ) : null}

            {analyzeError ? (
              <div className="rounded-2xl border border-[#E2B9B2] bg-[#FBEAE7] p-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#A63A2B]" />
                  <div className="flex-1">
                    <div className="text-lg font-semibold text-[#7A271C]">
                      {s.analyzeErrorTitle}
                    </div>
                    <p className="mt-1 text-base leading-relaxed text-[#52302B]">
                      {analyzeError}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={onRetryAnalyze}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#A63A2B] px-5 text-base font-semibold text-white hover:bg-[#8E3023]"
                      >
                        <RefreshCw className="h-5 w-5" />
                        <span>{s.retry}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onTriggerCamera}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#D4A49B] bg-white px-5 text-base font-semibold text-[#7A271C]"
                      >
                        <Camera className="h-5 w-5" />
                        <span>{s.retake}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {result && !isAnalyzing ? (
              <div className="card-elevated space-y-4 rounded-2xl border border-[#E4DCCB] bg-white p-3.5 min-[361px]:space-y-5 min-[361px]:p-5 sm:p-6">
                <div className={`rounded-xl p-3.5 sm:p-5 ${tone.bg}`}>
                  <div className="flex items-start gap-2.5 min-[361px]:gap-3">
                    <StatusIcon
                      className={`mt-1 h-6 w-6 shrink-0 min-[361px]:h-7 min-[361px]:w-7 ${tone.text}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#525B50] min-[361px]:text-sm">
                        {s.resultHeading}
                      </div>
                      <h2
                        className={`mt-1 break-words font-serif text-xl font-semibold leading-snug min-[361px]:text-2xl sm:text-3xl ${tone.heading}`}
                      >
                        {getLocalizedClassName(language, result.label, result.name)}
                      </h2>
                      <div className="mt-3">
                        <div className="flex items-baseline justify-between text-base font-semibold text-[#1F241E]">
                          <span>{s.confidenceLabel}</span>
                          <span className="tabular-nums text-lg">
                            {formatPercent(result.confidence)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/80">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
                            style={{
                              width: `${Math.max(
                                6,
                                Math.round(result.confidence * 100)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {result.contextUsed && result.contextSummary ? (
                  <div className="rounded-xl border border-[#C6D8CB] bg-[#E7F1EA]/70 px-3.5 py-2.5 text-sm leading-relaxed text-[#1B4B2C]">
                    <div className="text-xs font-semibold text-[#24613A]">
                      {language === "en"
                        ? "Combined with your Chat notes"
                        : "Đã kết hợp thông tin từ mục Trò chuyện"}
                    </div>
                    <p className="mt-0.5 text-[#1F241E]">
                      {result.contextSummary}
                    </p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-[#1F241E]">
                    {s.adviceHeading}
                  </h3>
                  <p className="text-base leading-relaxed text-[#1F241E]">
                    {displayAdvice}
                  </p>
                </div>

                {result.observations.length > 0 ? (
                  <div className="space-y-2 border-t border-[#E4DCCB] pt-4">
                    <h3 className="text-base font-semibold text-[#1F241E]">
                      {s.observationsHeading}
                    </h3>
                    <ul className="space-y-2 text-base leading-relaxed text-[#525B50]">
                      {result.observations.map((obs, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#24613A]"
                          />
                          <span>{obs}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {result.source === "mobilenet_tfjs" ? (
                  <div className="rounded-xl border border-[#E4DCCB] bg-[#FBF8F1] p-4">
                    {result.crossCheck ? (
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-[#24613A]">
                          {s.crossCheckDone}
                        </div>
                        <div className="text-base font-semibold text-[#1F241E]">
                          {getLocalizedClassName(
                            language,
                            result.crossCheck.label,
                            result.crossCheck.name
                          )}{" "}
                          ·{" "}
                          <span className="tabular-nums">
                            {formatPercent(result.crossCheck.confidence)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <span className="text-sm text-[#525B50]">
                          {s.crossCheckPrompt}
                        </span>
                        <button
                          type="button"
                          disabled={isCrossChecking}
                          onClick={() => onCrossCheckWithAi(result)}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#24613A] bg-white px-4 text-sm font-semibold text-[#24613A] hover:bg-[#E7F1EA] disabled:opacity-60"
                        >
                          {isCrossChecking ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>{s.crossCheckRunning}</span>
                            </>
                          ) : (
                            <span>{s.crossCheckBtn}</span>
                          )}
                        </button>
                      </div>
                    )}
                    {crossCheckError ? (
                      <p className="mt-2 text-sm text-[#A63A2B]">
                        {crossCheckError}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {devModeActive ? (
                  <div className="space-y-2 rounded-xl border border-[#C6D8CB] bg-[#FBF8F1] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#1B4B2C]">
                      <span>
                        {language === "en"
                          ? "Developer diagnostics"
                          : "Chi tiết kỹ thuật (Dev)"}
                      </span>
                      <span className="font-mono text-[11px] text-[#525B50]">
                        {result.source}
                        {typeof threshold === "number"
                          ? ` · thr=${Math.round(threshold * 100)}%`
                          : ""}
                      </span>
                    </div>
                    {result.top3.length > 0 ? (
                      <div className="space-y-1">
                        {result.top3.map((item) => (
                          <div
                            key={item.label}
                            className="flex items-center justify-between font-mono text-[11px] text-[#1F241E]"
                          >
                            <span>{item.label}</span>
                            <span className="tabular-nums font-semibold">
                              {formatPercent(item.probability)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F3EDE0]/70 px-4 py-3 text-sm text-[#525B50]">
                  {uploadState.status === "uploading" ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#24613A]" />
                      <span>{s.uploadUploading}</span>
                    </span>
                  ) : uploadState.status === "sent" ? (
                    <span className="inline-flex items-center gap-2 text-[#1B4B2C]">
                      <CloudCheck className="h-4 w-4 shrink-0" />
                      <span>{s.uploadSent}</span>
                    </span>
                  ) : uploadState.status === "skipped_sample" ? (
                    <span>{s.uploadSkippedSample}</span>
                  ) : uploadState.status === "skipped_opt_out" ? (
                    <span>{s.uploadSkippedOptOut}</span>
                  ) : uploadState.status === "error" ? (
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-[#A63A2B]">
                        <CloudOff className="h-4 w-4 shrink-0" />
                        <span>{uploadState.message}</span>
                      </span>
                      <button
                        type="button"
                        onClick={onRetryUpload}
                        className="min-h-[38px] rounded-lg border border-[#D4A49B] bg-white px-3 text-sm font-semibold text-[#A63A2B]"
                      >
                        {s.uploadRetry}
                      </button>
                    </div>
                  ) : null}
                </div>

                {result.chatSynced ? (
                  <div className="rounded-xl border border-[#D4E3D8] bg-[#E7F1EA]/65 px-3.5 py-2.5 text-xs leading-relaxed text-[#1B4B2C] min-[361px]:text-sm">
                    {language === "en"
                      ? "Detailed analysis (visual signs, chat comparison, and next steps) has been posted to the Chat tab."
                      : "Đã gửi bản phân tích chi tiết (dấu hiệu ảnh, đối chiếu lời kể và việc cần làm) sang mục Trò chuyện."}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-2.5 pt-1 min-[361px]:grid-cols-2 min-[361px]:gap-3">
                  <button
                    type="button"
                    onClick={onAskAboutResult}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#24613A] px-3.5 text-sm font-semibold text-white transition hover:bg-[#1B4B2C] min-[361px]:min-h-[54px] min-[361px]:px-4 sm:text-base"
                  >
                    <MessageCircle className="h-5 w-5 shrink-0" />
                    <span className="truncate">
                      {result.chatSynced
                        ? language === "en"
                          ? "View details in Chat"
                          : "Xem chi tiết bên Trò chuyện"
                        : s.askAboutResultBtn}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onTriggerCamera}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#CFC4AE] bg-[#FBF8F1] px-3.5 text-sm font-semibold text-[#1F241E] transition hover:bg-[#F3EDE0] min-[361px]:min-h-[54px] min-[361px]:px-4 sm:text-base"
                  >
                    <Camera className="h-5 w-5 shrink-0 text-[#24613A]" />
                    <span className="truncate">{s.scanAnotherBtn}</span>
                  </button>
                </div>

                {result.status !== "uncertain" ? (
                  <div className="border-t border-[#E4DCCB] pt-3">
                    <button
                      type="button"
                      onClick={() => setFollowUpExpanded((prev) => !prev)}
                      className="flex min-h-[44px] w-full items-center justify-between text-base font-semibold text-[#24613A]"
                    >
                      <span>{s.followUpToggle}</span>
                      {followUpExpanded ? (
                        <ChevronUp className="h-5 w-5" />
                      ) : (
                        <ChevronDown className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                ) : null}

                {showFollowUpCard ? (
                  <div className="space-y-4 rounded-xl border border-[#E4DCCB] bg-[#FBF8F1] p-4 sm:p-5">
                    <div>
                      <h3 className="text-lg font-semibold text-[#1F241E]">
                        {s.followUpTitle}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-[#525B50]">
                        {s.followUpSubtitle}
                      </p>
                    </div>

                    <div className="space-y-4">
                      {FOLLOWUP_QUESTIONS.map((q, idx) => {
                        const qCopy = t.followUpQuestions[q.id];
                        const picked = result.followUpAnswers?.[q.id];
                        return (
                          <div
                            key={q.id}
                            className="space-y-2 border-b border-[#E4DCCB] pb-4 last:border-b-0 last:pb-0"
                          >
                            <div className="text-base font-semibold leading-snug text-[#1F241E]">
                              {idx + 1}. {qCopy.prompt}
                            </div>
                            <div className="text-sm text-[#525B50]">
                              {qCopy.hint}
                            </div>
                            <div className="followup-options-grid pt-1">
                              {answerOptions.map((opt) => {
                                const active = picked === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() =>
                                      handleAnswerClick(q.id, opt.value)
                                    }
                                    className={`min-h-[44px] whitespace-nowrap rounded-xl border px-2 text-xs font-semibold transition min-[361px]:min-h-[46px] min-[361px]:text-sm sm:text-base ${
                                      active
                                        ? "border-[#24613A] bg-[#24613A] text-white"
                                        : "border-[#CFC4AE] bg-white text-[#1F241E] hover:bg-[#F3EDE0]"
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {result.followUpSummary ? (
                      <div className="rounded-xl bg-white p-4">
                        <div className="text-sm font-semibold text-[#24613A]">
                          {s.followUpAnsweredPrefix}{" "}
                          {result.followUpSummary.answeredCount}/4{" "}
                          {s.followUpAnsweredSuffix}
                        </div>
                        <div className="mt-1 text-lg font-semibold text-[#1F241E]">
                          {language === "en"
                            ? getLocalizedClassName(
                                language,
                                result.followUpSummary.topLabel,
                                result.followUpSummary.actionTitle
                              )
                            : result.followUpSummary.actionTitle}
                        </div>
                        <p className="mt-1 text-base leading-relaxed text-[#525B50]">
                          {language === "en"
                            ? t.statusDefaultAdvice[result.followUpSummary.topLabel] ||
                              result.followUpSummary.actionSummary
                            : result.followUpSummary.actionSummary}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <p className="text-sm leading-relaxed text-[#525B50]">
                  {s.disclaimer}
                </p>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>

      {devModeActive ? (
        <div className="mt-6 sm:mt-8">
          <DevTestingWorkbench
            language={language}
            threshold={typeof threshold === "number" ? threshold : 0.7}
            testerImageCount={testerImageCount}
            onSelectSample={onSelectSample}
            onTesterCountChange={onTesterCountChange || (() => {})}
          />
        </div>
      ) : null}
    </div>
  );
}
