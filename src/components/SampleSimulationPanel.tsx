import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  HelpCircle,
  Loader2,
  Play,
  ScanSearch,
} from "lucide-react";
import { getLocalizedClassName } from "@/src/lib/i18n";
import { prepareImageFromUrl } from "@/src/lib/imageUtils";
import type { AppLanguage } from "@/src/lib/storage";
import {
  formatPercent,
  type ActiveClassKey,
  type ScreeningStatus,
} from "@/src/shared/longan";
import {
  REFERENCE_SAMPLES,
  TEST_SAMPLES,
  type DatasetImage,
} from "@/src/shared/sampleDataset";
import type { FarmerSample } from "@/src/lib/farmerSamples";

interface LiveSimEntry {
  label: string;
  confidence: number;
  status: ScreeningStatus;
  latencyMs: number;
  observations: string[];
  isBaseline: boolean;
  error?: string;
}

type RefFilter = "all" | ActiveClassKey;

interface SampleSimulationPanelProps {
  language: AppLanguage;
  threshold: number;
  embedded?: boolean;
  onSelectSample: (sample: FarmerSample) => void;
}

function buildInitialResults(language: AppLanguage): Record<string, LiveSimEntry> {
  const map: Record<string, LiveSimEntry> = {};
  for (const item of TEST_SAMPLES) {
    map[item.id] = {
      label: item.baseline.label,
      confidence: item.baseline.confidence,
      status: item.baseline.status,
      latencyMs: item.baseline.latencyMs,
      observations:
        language === "en"
          ? item.baseline.observationsEn
          : item.baseline.observationsVi,
      isBaseline: true,
    };
  }
  return map;
}

export function SampleSimulationPanel({
  language,
  threshold,
  embedded = false,
  onSelectSample,
}: SampleSimulationPanelProps) {
  const isEn = language === "en";
  const [open, setOpen] = useState(true);
  const [panelTab, setPanelTab] = useState<"simulate" | "reference">("simulate");
  const [refFilter, setRefFilter] = useState<RefFilter>("all");
  const [simResults, setSimResults] = useState<Record<string, LiveSimEntry>>(() =>
    buildInitialResults(language)
  );
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);

  const filteredRef =
    refFilter === "all"
      ? REFERENCE_SAMPLES
      : REFERENCE_SAMPLES.filter((item) => item.expectedClass === refFilter);

  const toFarmerSample = (item: DatasetImage): FarmerSample => ({
    id: item.id,
    label: isEn ? item.titleEn : item.titleVi,
    caption: isEn ? item.captionEn : item.captionVi,
    credit: item.credit,
    src: item.src,
    alt: isEn ? item.captionEn : item.captionVi,
  });

  const runSingleSimulation = async (item: (typeof TEST_SAMPLES)[number]) => {
    setRunningId(item.id);
    const t0 = performance.now();
    try {
      const prepared = await prepareImageFromUrl(item.src);
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: prepared.mimeType,
          data: prepared.base64Data,
          threshold,
          language,
        }),
      });
      const payload = (await res.json()) as {
        label?: string;
        confidence?: number;
        status?: ScreeningStatus;
        observations?: string[];
        error?: string;
      };
      if (!res.ok || !payload.label) {
        throw new Error(
          payload.error ||
            (isEn ? "Simulation failed." : "Chưa chạy được mô phỏng.")
        );
      }
      setSimResults((prev) => ({
        ...prev,
        [item.id]: {
          label: payload.label!,
          confidence: Number(payload.confidence) || 0,
          status: payload.status || "uncertain",
          latencyMs: Math.round(performance.now() - t0),
          observations: Array.isArray(payload.observations)
            ? payload.observations
            : [],
          isBaseline: false,
        },
      }));
    } catch (err) {
      setSimResults((prev) => ({
        ...prev,
        [item.id]: {
          ...(prev[item.id] || {
            label: "khong_phai_la_nhan",
            confidence: 0,
            status: "not_leaf" as ScreeningStatus,
            latencyMs: Math.round(performance.now() - t0),
            observations: [],
            isBaseline: false,
          }),
          error:
            err instanceof Error
              ? err.message
              : isEn
                ? "Connection error."
                : "Lỗi kết nối máy chủ.",
        },
      }));
    } finally {
      setRunningId(null);
    }
  };

  const handleRunAll = async () => {
    if (runningAll) return;
    setRunningAll(true);
    try {
      for (const item of TEST_SAMPLES) {
        await runSingleSimulation(item);
      }
    } finally {
      setRunningAll(false);
    }
  };

  const classLabel = (key: string) => getLocalizedClassName(language, key, key);

  const exactMatches = TEST_SAMPLES.filter((item) => {
    const r = simResults[item.id];
    return r && !r.error && r.label === item.expectedClass;
  }).length;

  const badgeTone = (key: string) => {
    if (key === "choi_rong") return "bg-[#FBEAE7] text-[#7A271C] border-[#E2B9B2]";
    if (key === "healthy") return "bg-[#E7F1EA] text-[#1B4B2C] border-[#C6D8CB]";
    return "bg-[#F3EDE0] text-[#525B50] border-[#E4DCCB]";
  };

  const innerContent = (
    <div
      className={
        embedded
          ? "space-y-4"
          : "space-y-4 border-t border-[#E4DCCB] p-3.5 min-[361px]:p-4 sm:p-5"
      }
    >
      {/* Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F3EDE0] p-1">
            <button
              type="button"
              onClick={() => setPanelTab("simulate")}
              className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition min-[361px]:text-sm ${
                panelTab === "simulate"
                  ? "bg-white text-[#1B4B2C] shadow-xs"
                  : "text-[#525B50] hover:text-[#1F241E]"
              }`}
            >
              {isEn ? "3 test photos" : "3 ảnh mô phỏng"}
            </button>
            <button
              type="button"
              onClick={() => setPanelTab("reference")}
              className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition min-[361px]:text-sm ${
                panelTab === "reference"
                  ? "bg-white text-[#1B4B2C] shadow-xs"
                  : "text-[#525B50] hover:text-[#1F241E]"
              }`}
            >
              {isEn ? "15 references (5×3)" : "15 ảnh mẫu (5×3)"}
            </button>
          </div>

          {panelTab === "simulate" ? (
            <div className="space-y-3.5">
              {/* Summary & Run All */}
              <div className="flex flex-col gap-2.5 rounded-xl border border-[#E4DCCB] bg-[#FBF8F1] p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5 text-xs leading-relaxed text-[#525B50] min-[361px]:text-sm">
                  <div className="font-semibold text-[#1F241E]">
                    {isEn
                      ? `Scorecard: ${exactMatches}/3 match target class`
                      : `Kết quả: ${exactMatches}/3 khớp nhãn mong đợi`}
                  </div>
                  <p className="text-xs text-[#525B50]">
                    {isEn
                      ? "Test 1 is a pine witches' broom photo, so the AI rightly rejects it as non-longan while still noting broom clustering."
                      : "Ảnh thử 1 là chổi rồng trên cây thông nên AI từ chối đúng (không phải lá nhãn) nhưng vẫn nhận ra kiểu mọc chụm dạng chổi rồng."}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={runningAll || runningId !== null}
                  onClick={() => void handleRunAll()}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#24613A] px-4 text-xs font-semibold text-white transition hover:bg-[#1B4B2C] disabled:opacity-60 min-[361px]:text-sm"
                >
                  {runningAll ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  <span>
                    {runningAll
                      ? isEn
                        ? "Running..."
                        : "Đang mô phỏng..."
                      : isEn
                        ? "Re-run all 3"
                        : "Chạy lại 3 ảnh"}
                  </span>
                </button>
              </div>

              {/* 3 test cards */}
              <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
                {TEST_SAMPLES.map((item) => {
                  const res = simResults[item.id];
                  const isBusy = runningId === item.id;
                  const matched = res && !res.error && res.label === item.expectedClass;
                  const Icon =
                    res?.label === "choi_rong"
                      ? AlertTriangle
                      : res?.label === "healthy"
                        ? CheckCircle2
                        : HelpCircle;

                  return (
                    <div
                      key={item.id}
                      className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E4DCCB] bg-white"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3EDE0]">
                        <img
                          src={item.src}
                          alt={isEn ? item.captionEn : item.captionVi}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex flex-1 flex-col gap-2 p-3">
                        <div className="text-xs font-semibold leading-snug text-[#1F241E] min-[361px]:text-sm">
                          {isEn ? item.titleEn : item.titleVi}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 font-medium ${badgeTone(item.expectedClass)}`}
                          >
                            {isEn ? "Target: " : "Mục tiêu: "}
                            {classLabel(item.expectedClass)}
                          </span>
                        </div>

                        {res ? (
                          <div
                            className={`space-y-1.5 rounded-lg p-2.5 text-xs ${
                              matched
                                ? "bg-[#E7F1EA]/70 text-[#1B4B2C]"
                                : "bg-[#FBF0DF] text-[#8A3F06]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 font-semibold">
                              <span className="inline-flex items-center gap-1">
                                <Icon className="h-3.5 w-3.5 shrink-0" />
                                <span>{classLabel(res.label)}</span>
                              </span>
                              <span className="tabular-nums">
                                {formatPercent(res.confidence)}
                              </span>
                            </div>
                            {res.error ? (
                              <p className="text-[#A63A2B]">{res.error}</p>
                            ) : (
                              <>
                                {res.observations[0] ? (
                                  <p className="line-clamp-3 leading-snug text-[#1F241E]">
                                    {res.observations[0]}
                                  </p>
                                ) : null}
                                <div className="text-[11px] text-[#525B50]">
                                  {(res.latencyMs / 1000).toFixed(1)}s ·{" "}
                                  {res.isBaseline
                                    ? isEn
                                      ? "Latest baseline run"
                                      : "Lần mô phỏng vừa chạy"
                                    : isEn
                                      ? "Live run"
                                      : "Vừa chạy trực tiếp"}
                                </div>
                              </>
                            )}
                          </div>
                        ) : null}

                        <div className="mt-auto grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            type="button"
                            disabled={isBusy || runningAll}
                            onClick={() => void runSingleSimulation(item)}
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#CFC4AE] bg-[#FBF8F1] px-2 text-xs font-semibold text-[#1F241E] transition hover:bg-[#F3EDE0] disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Play className="h-3.5 w-3.5 text-[#24613A]" />
                            )}
                            <span>{isEn ? "Run" : "Chạy"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectSample(toFarmerSample(item))}
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#24613A] px-2 text-xs font-semibold text-white transition hover:bg-[#1B4B2C]"
                          >
                            <ScanSearch className="h-3.5 w-3.5" />
                            <span>{isEn ? "Screen" : "Thử ngay"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Filter bar */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "all", vi: "Tất cả (15)", en: "All (15)" },
                    { key: "choi_rong", vi: "Chổi rồng (5)", en: "Witches' broom (5)" },
                    { key: "healthy", vi: "Khỏe mạnh (5)", en: "Healthy (5)" },
                    {
                      key: "khong_phai_la_nhan",
                      vi: "Không phải lá (5)",
                      en: "Not leaf (5)",
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setRefFilter(f.key)}
                    className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold transition ${
                      refFilter === f.key
                        ? "border-[#24613A] bg-[#24613A] text-white"
                        : "border-[#E4DCCB] bg-[#FBF8F1] text-[#525B50] hover:border-[#CFC4AE]"
                    }`}
                  >
                    {isEn ? f.en : f.vi}
                  </button>
                ))}
              </div>

              {refFilter === "all" || refFilter === "choi_rong" ? (
                <p className="rounded-xl bg-[#FBF0DF] px-3 py-2 text-xs leading-relaxed text-[#8A3F06]">
                  {isEn
                    ? "Note: The 5 witches' broom reference images are temporary real Wikimedia photos from other plant species illustrating broom-like clustering. Replace them with local longan orchard photos before final model training."
                    : "Lưu ý: 5 ảnh chổi rồng phía dưới là ảnh thực tế tạm thời trên Wikimedia (loài cây khác) để minh họa triệu chứng mọc chụm dạng chổi rồng. Cần thay bằng ảnh thực địa vườn nhãn khi huấn luyện chính thức."}
                </p>
              ) : null}

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {filteredRef.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSample(toFarmerSample(item))}
                    className="group min-w-0 overflow-hidden rounded-xl border border-[#E4DCCB] bg-[#FBF8F1] text-left transition hover:border-[#24613A] active:scale-[0.98]"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3EDE0]">
                      <img
                        src={item.src}
                        alt={isEn ? item.captionEn : item.captionVi}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="space-y-0.5 p-2">
                      <div className="truncate text-xs font-semibold text-[#1F241E]">
                        {isEn ? item.titleEn : item.titleVi}
                      </div>
                      <div className="truncate text-[10px] text-[#525B50]">
                        {item.credit}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  return (
    <section className="card-elevated overflow-hidden rounded-2xl border border-[#E4DCCB] bg-white">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-[54px] w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition hover:bg-[#FBF8F1] min-[361px]:px-4 sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E7F1EA] text-[#24613A]">
            <FlaskConical className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-[#1F241E] min-[361px]:text-base">
              {isEn
                ? "Temporary sample set & simulation"
                : "Bộ ảnh mẫu tạm & mô phỏng"}
            </div>
            <div className="text-xs text-[#525B50]">
              {isEn
                ? "15 reference (5×3) · 3 separate test photos"
                : "15 ảnh mẫu (5×3) · 3 ảnh thử tách biệt"}
            </div>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-5 w-5 shrink-0 text-[#525B50]" />
        ) : (
          <ChevronDown className="h-5 w-5 shrink-0 text-[#525B50]" />
        )}
      </button>

      {open ? innerContent : null}
    </section>
  );
}
