import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  DatabaseZap,
  Download,
  Minus,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import {
  STEM_BUCKETS,
  STEM_VARIETY_TRACKS,
  createEmptyVarietyCounts,
  findVarietyTrack,
  type StemBucketKey,
  type StemProgressState,
  type StemVarietyCode,
} from "@/src/shared/stem";
import {
  STEM_CONDITIONS,
  STEM_PARTS,
  STEM_VARIETIES,
  parseStemFilename,
} from "@/src/shared/longan";
import {
  downloadStemProgressCsv,
  getVarietyTotals,
} from "@/src/lib/stemProgress";
import type { AppLanguage } from "@/src/lib/storage";

interface StemDrawerModalProps {
  open: boolean;
  language: AppLanguage;
  progress: StemProgressState;
  onUpdateBucket: (
    varietyCode: StemVarietyCode,
    bucket: StemBucketKey,
    delta: number
  ) => void;
  onResetProgress: () => void;
  onOpenTrainingHub: () => void;
  onClose: () => void;
}

type StemTab = "progress" | "rules" | "checker";
type VarietyFilter = "all" | "needs_k" | "needs_cr" | "done";

const SAMPLE_CHECK_TEXT = [
  "HC_CR_HO_0001.jpg",
  "DP_K_LA_0025.jpg",
  "HC_CR_CH_0055.jpg",
  "CV_K_LA_0088.jpg",
  "anh_vuon_chup_nhanh.jpg",
].join("\n");

interface StemPanelContentProps {
  language: AppLanguage;
  progress: StemProgressState;
  onUpdateBucket: (
    varietyCode: StemVarietyCode,
    bucket: StemBucketKey,
    delta: number
  ) => void;
  onResetProgress: () => void;
  onSwitchToIngest?: () => void;
}

export function StemPanelContent({
  language,
  progress,
  onUpdateBucket,
  onResetProgress,
  onSwitchToIngest,
}: StemPanelContentProps) {
  const [tab, setTab] = useState<StemTab>("progress");
  const [varietyFilter, setVarietyFilter] = useState<VarietyFilter>("all");
  const [confirmReset, setConfirmReset] = useState(false);
  const [checkerInput, setCheckerInput] = useState(SAMPLE_CHECK_TEXT);
  const [copiedReport, setCopiedReport] = useState(false);

  const isEn = language === "en";

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 5000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const summaryTotals = useMemo(() => {
    let loggedK = 0;
    let loggedCr = 0;
    let targetK = 0;
    let targetCr = 0;
    for (const v of STEM_VARIETY_TRACKS) {
      const totals = getVarietyTotals(
        progress[v.code] ?? createEmptyVarietyCounts()
      );
      loggedK += totals.totalK;
      loggedCr += totals.totalCr;
      targetK += v.targetK;
      targetCr += v.targetCr;
    }
    return {
      loggedK,
      loggedCr,
      loggedAll: loggedK + loggedCr,
      targetK,
      targetCr,
      targetAll: targetK + targetCr,
    };
  }, [progress]);

  const visibleVarieties = useMemo(() => {
    return STEM_VARIETY_TRACKS.filter((v) => {
      const totals = getVarietyTotals(
        progress[v.code] ?? createEmptyVarietyCounts()
      );
      if (varietyFilter === "needs_k") return totals.totalK < v.targetK;
      if (varietyFilter === "needs_cr") return totals.totalCr < v.targetCr;
      if (varietyFilter === "done") {
        return totals.totalK >= v.targetK && totals.totalCr >= v.targetCr;
      }
      return true;
    });
  }, [progress, varietyFilter]);

  const checkedLines = useMemo(() => {
    const rawLines = checkerInput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    return rawLines.map((fileName) => {
      const info = parseStemFilename(fileName);
      const track = info.valid ? findVarietyTrack(info.varietyCode) : null;
      return { fileName, info, track };
    });
  }, [checkerInput]);

  const checkerStats = useMemo(() => {
    let validCount = 0;
    let warningCount = 0;
    let invalidCount = 0;
    for (const row of checkedLines) {
      if (!row.info.valid) {
        invalidCount += 1;
      } else {
        validCount += 1;
        if (row.info.warnings.length > 0) warningCount += 1;
      }
    }
    return { validCount, warningCount, invalidCount };
  }, [checkedLines]);

  const handleCopyReport = async () => {
    const reportLines = checkedLines.map((row) => {
      if (!row.info.valid) {
        return `[LỖI] ${row.fileName} — ${row.info.reason ?? ""}`;
      }
      const warnPart =
        row.info.warnings.length > 0
          ? ` | Lưu ý: ${row.info.warnings.join(" ")}`
          : "";
      return `[HỢP LỆ] ${row.fileName} — ${row.info.varietyName} (${row.info.varietyCode}) · ${row.info.conditionName} · ${row.info.partName} · STT ${row.info.stt}${warnPart}`;
    });
    const text = reportLines.join("\n");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // Clipboard unavailable in restricted browser context.
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Inline sub-tabs for STEM */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#DCE2DB] bg-white p-1.5">
        {(
          [
            { id: "progress", label: isEn ? "6 Varieties" : "6 giống nhãn" },
            { id: "rules", label: isEn ? "Coding rules" : "Quy tắc" },
            {
              id: "checker",
              label: isEn ? "Batch check" : "Kiểm tra tên tệp",
            },
          ] as Array<{ id: StemTab; label: string }>
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[34px] flex-1 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#24613A] text-white"
                  : "text-[#525B50] hover:bg-[#F0F2F0] hover:text-[#1F241E]"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div>
        {tab === "progress" ? (
            <div className="space-y-3">
              {/* Summary card */}
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#525B50]">
                    {isEn
                      ? "Total dataset progress (6 varieties)"
                      : "Tổng tiến độ chung (6 giống nhãn)"}
                  </span>
                  <span className="text-base font-bold text-[#1F241E] tabular-nums">
                    {summaryTotals.loggedAll} / {summaryTotals.targetAll}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EEF1EE]">
                  <div
                    className="h-full rounded-full bg-[#24613A] transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (summaryTotals.loggedAll /
                            Math.max(1, summaryTotals.targetAll)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B50] tabular-nums">
                  <span>
                    {isEn ? "Healthy (K): " : "Khỏe mạnh (K): "}
                    <strong className="text-[#1B4B2C]">
                      {summaryTotals.loggedK}/{summaryTotals.targetK}
                    </strong>
                  </span>
                  <span>
                    {isEn ? "Witches' broom (CR): " : "Chổi rồng (CR): "}
                    <strong className="text-[#7A271C]">
                      {summaryTotals.loggedCr}/{summaryTotals.targetCr}
                    </strong>
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F0F2F0] pt-3">
                  {onSwitchToIngest ? (
                    <button
                      type="button"
                      onClick={onSwitchToIngest}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#24613A] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1B4B2C]"
                    >
                      <DatabaseZap className="h-3.5 w-3.5" />
                      <span>
                        {isEn
                          ? "Bulk upload ZIP / folder"
                          : "Nạp tệp lớn ZIP / thư mục"}
                      </span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => downloadStemProgressCsv(progress)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE2DB] bg-white px-3 text-xs font-semibold text-[#1F241E] transition-colors hover:bg-[#F5F7F5]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#24613A]" />
                    <span>
                      {isEn ? "Export CSV" : "Xuất CSV"}
                    </span>
                  </button>

                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DCE2DB] bg-white px-3 text-xs font-medium text-[#525B50] transition-colors hover:bg-[#F5F7F5] hover:text-[#1F241E]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{isEn ? "Reset" : "Đặt lại"}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onResetProgress();
                          setConfirmReset(false);
                        }}
                        className="inline-flex min-h-[38px] items-center rounded-lg bg-[#A63A2B] px-3 text-xs font-semibold text-white hover:bg-[#8E3023]"
                      >
                        {isEn ? "Confirm 0" : "Xác nhận về 0"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="inline-flex min-h-[38px] items-center rounded-lg px-2.5 text-xs font-medium text-[#525B50] hover:bg-[#F0F2F0]"
                      >
                        {isEn ? "Cancel" : "Hủy"}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Filter row */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: "all", label: isEn ? "All (6)" : "Tất cả (6)" },
                    { id: "needs_k", label: isEn ? "Needs K" : "Thiếu ảnh K" },
                    { id: "needs_cr", label: isEn ? "Needs CR" : "Thiếu ảnh CR" },
                    { id: "done", label: isEn ? "Completed" : "Đã đủ 100" },
                  ] as Array<{ id: VarietyFilter; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setVarietyFilter(item.id)}
                    className={`min-h-[36px] shrink-0 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      varietyFilter === item.id
                        ? "border-[#24613A] bg-[#24613A] text-white"
                        : "border-[#DCE2DB] bg-white text-[#525B50] hover:bg-[#E7F1EA]/70 hover:text-[#1F241E]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Variety cards */}
              <div className="space-y-2.5">
                {visibleVarieties.length === 0 ? (
                  <div className="rounded-xl border border-[#DCE2DB] bg-white px-4 py-8 text-center text-xs text-[#6B756A]">
                    {isEn
                      ? "No varieties match this filter."
                      : "Không có giống nhãn nào khớp bộ lọc này."}
                  </div>
                ) : (
                  visibleVarieties.map((variety) => {
                    const counts =
                      progress[variety.code] ?? createEmptyVarietyCounts();
                    const totals = getVarietyTotals(counts);

                    return (
                      <div
                        key={variety.code}
                        className="rounded-xl border border-[#DCE2DB] bg-white p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[#1F241E]">
                              <span className="font-mono text-[#24613A]">
                                {variety.code}
                              </span>{" "}
                              — {variety.name}
                            </div>
                            <div className="mt-0.5 text-xs text-[#525B50] tabular-nums">
                              K: {variety.sttRangeK} · CR: {variety.sttRangeCr}
                            </div>
                          </div>
                          <div className="shrink-0 text-right text-xs font-bold text-[#1F241E] tabular-nums">
                            {totals.totalAll}/{variety.totalTarget}
                          </div>
                        </div>

                        {/* Mini progress bars */}
                        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[11px] text-[#525B50] tabular-nums">
                              <span>
                                {isEn ? "Healthy (K)" : "Khỏe mạnh (K)"}
                              </span>
                              <span>
                                {totals.totalK}/{variety.targetK}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF1EE]">
                              <div
                                className="h-full rounded-full bg-[#24613A]"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.round(
                                      (totals.totalK / variety.targetK) * 100
                                    )
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[11px] text-[#525B50] tabular-nums">
                              <span>
                                {isEn ? "Witches' broom (CR)" : "Chổi rồng (CR)"}
                              </span>
                              <span>
                                {totals.totalCr}/{variety.targetCr}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EEF1EE]">
                              <div
                                className="h-full rounded-full bg-[#A63A2B]"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.round(
                                      (totals.totalCr / variety.targetCr) * 100
                                    )
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* 6-bucket steppers */}
                        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                          {STEM_BUCKETS.map((bucket) => {
                            const value = counts[bucket.key];
                            const done = value >= bucket.target;
                            return (
                              <div
                                key={bucket.key}
                                className={`flex flex-col gap-1 rounded-lg border px-2 py-1.5 ${
                                  done
                                    ? "border-[#B7D4C0] bg-[#E7F1EA]/65"
                                    : "border-[#E3E7E2] bg-[#F5F7F5]"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate text-[11px] font-medium text-[#1F241E]">
                                    {isEn ? bucket.shortEn : bucket.shortVi}
                                  </span>
                                  <span
                                    className={`shrink-0 text-[11px] font-bold tabular-nums ${
                                      done ? "text-[#1B4B2C]" : "text-[#525B50]"
                                    }`}
                                  >
                                    {value}/{bucket.target}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-1">
                                  <button
                                    type="button"
                                    disabled={value <= 0}
                                    onClick={() =>
                                      onUpdateBucket(
                                        variety.code,
                                        bucket.key,
                                        -1
                                      )
                                    }
                                    aria-label={
                                      isEn
                                        ? `Decrease ${bucket.labelEn} for ${variety.code}`
                                        : `Giảm ${bucket.labelVi} của ${variety.code}`
                                    }
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#CFD6CE] bg-white text-[#1F241E] transition hover:bg-[#F0F2F0] disabled:opacity-40"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateBucket(
                                        variety.code,
                                        bucket.key,
                                        1
                                      )
                                    }
                                    aria-label={
                                      isEn
                                        ? `Increase ${bucket.labelEn} for ${variety.code}`
                                        : `Tăng ${bucket.labelVi} của ${variety.code}`
                                    }
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#24613A] text-white transition hover:bg-[#1B4B2C]"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <p className="px-1 text-[11px] leading-relaxed text-[#6B756A]">
                {isEn
                  ? "No personal names are stored. Progress is saved locally on this device and can be exported as CSV."
                  : "Không lưu tên cá nhân. Tiến độ chỉ lưu trên máy của bạn để dùng chung an toàn và xuất CSV khi cần tổng hợp."}
              </p>
            </div>
          ) : tab === "rules" ? (
            <div className="space-y-3">
              {/* 1. Variety codes */}
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                  {isEn
                    ? "1. Variety codes (2 characters)"
                    : "1. Mã giống nhãn (2 chữ)"}
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {Object.entries(STEM_VARIETIES).map(([code, name]) => (
                    <div
                      key={code}
                      className="flex items-center gap-2 rounded-lg bg-[#F5F7F5] px-2.5 py-2 text-xs"
                    >
                      <span className="font-mono font-bold text-[#24613A]">
                        {code}
                      </span>
                      <span className="truncate text-[#1F241E]">{name}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2 & 3. Condition & Part codes */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                  <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                    {isEn ? "2. Condition codes" : "2. Mã tình trạng"}
                  </h3>
                  <div className="mt-2 space-y-1.5">
                    {Object.entries(STEM_CONDITIONS).map(([code, name]) => (
                      <div
                        key={code}
                        className="flex items-center gap-2 rounded-lg bg-[#F5F7F5] px-2.5 py-2 text-xs"
                      >
                        <span className="font-mono font-bold text-[#24613A]">
                          {code}
                        </span>
                        <span className="text-[#1F241E]">{name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                  <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                    {isEn ? "3. Plant part codes" : "3. Mã bộ phận chụp"}
                  </h3>
                  <div className="mt-2 space-y-1.5">
                    {Object.entries(STEM_PARTS).map(([code, name]) => (
                      <div
                        key={code}
                        className="flex items-center gap-2 rounded-lg bg-[#F5F7F5] px-2.5 py-2 text-xs"
                      >
                        <span className="font-mono font-bold text-[#24613A]">
                          {code}
                        </span>
                        <span className="text-[#1F241E]">{name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4. Naming rule */}
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                  {isEn ? "4. Filename rule" : "4. Quy tắc đặt tên tệp"}
                </h3>
                <div className="mt-2 rounded-lg bg-[#E7F1EA]/70 px-3 py-2 font-mono text-xs font-semibold text-[#1B4B2C]">
                  {isEn
                    ? "Variety_Condition_Part_STT.jpg"
                    : "Giống_TìnhTrạng_BộPhận_STT.jpg"}
                </div>
                <div className="mt-2 space-y-1 text-xs text-[#525B50]">
                  <div>
                    <span className="font-mono font-semibold text-[#1F241E]">
                      HC_CR_HO_0001.jpg
                    </span>{" "}
                    —{" "}
                    {isEn
                      ? "Hương chi · Witches' broom · Flower cluster"
                      : "Hương chi · Chổi rồng · Chùm hoa"}
                  </div>
                  <div>
                    <span className="font-mono font-semibold text-[#1F241E]">
                      DP_K_LA_0025.jpg
                    </span>{" "}
                    —{" "}
                    {isEn
                      ? "Đường phèn · Healthy · Leaf"
                      : "Đường phèn · Khỏe mạnh · Lá"}
                  </div>
                </div>
              </div>

              {/* Photo quota */}
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                  {isEn
                    ? "Photo quota per variety (50 K + 50 CR)"
                    : "Chỉ tiêu mỗi giống (50 ảnh khỏe + 50 ảnh bệnh)"}
                </h3>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg bg-[#E7F1EA]/65 p-3 text-xs">
                    <div className="font-bold text-[#1B4B2C]">
                      {isEn ? "50 Healthy photos (K)" : "50 ảnh khỏe mạnh (K)"}
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[#1F241E]">
                      <li>• {isEn ? "20 young leaves" : "20 ảnh lá non"}</li>
                      <li>
                        •{" "}
                        {isEn
                          ? "20 mature mid-branch leaves"
                          : "20 ảnh lá bánh tẻ (giữa cành)"}
                      </li>
                      <li>• {isEn ? "10 shoot tips" : "10 ảnh ngọn cây"}</li>
                    </ul>
                  </div>
                  <div className="rounded-lg bg-[#FBEAE7]/70 p-3 text-xs">
                    <div className="font-bold text-[#7A271C]">
                      {isEn
                        ? "50 Witches' broom photos (CR)"
                        : "50 ảnh chổi rồng (CR)"}
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[#1F241E]">
                      <li>• {isEn ? "20 leaves" : "20 ảnh lá"}</li>
                      <li>• {isEn ? "20 shoots" : "20 ảnh chồi"}</li>
                      <li>• {isEn ? "10 whole trees" : "10 ảnh toàn cây"}</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Folder convention for bulk training */}
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5 text-xs">
                <h3 className="font-bold text-[#1F241E] sm:text-sm">
                  {isEn
                    ? "Recommended folder structure for bulk ZIP upload"
                    : "Cấu trúc thư mục gợi ý khi nạp tệp ZIP lớn"}
                </h3>
                <div className="mt-2 rounded-lg bg-[#F5F7F5] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#1F241E]">
                  <div>images/choi_rong/ &nbsp;&nbsp;(HC_CR_LA_0051.jpg...)</div>
                  <div>images/healthy/ &nbsp;&nbsp;&nbsp;&nbsp;(DP_K_LA_0025.jpg...)</div>
                  <div>images/khong_phai_la_nhan/</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <label
                  htmlFor="stem-batch-input"
                  className="block text-xs font-bold text-[#1F241E] sm:text-sm"
                >
                  {isEn
                    ? "Paste one or more filenames (one per line)"
                    : "Dán danh sách tên tệp cần kiểm tra (mỗi dòng một tệp)"}
                </label>
                <textarea
                  id="stem-batch-input"
                  value={checkerInput}
                  onChange={(e) => setCheckerInput(e.target.value)}
                  rows={5}
                  placeholder="HC_CR_HO_0001.jpg&#10;DP_K_LA_0025.jpg"
                  className="mt-2 w-full rounded-lg border border-[#DCE2DB] bg-[#F5F7F5] px-3 py-2 font-mono text-xs leading-relaxed text-[#1F241E] focus:border-[#24613A] focus:bg-white focus:outline-none"
                />
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3 tabular-nums text-[#525B50]">
                    <span>
                      {isEn ? "Valid:" : "Hợp lệ:"}{" "}
                      <strong className="text-[#1B4B2C]">
                        {checkerStats.validCount}
                      </strong>
                    </span>
                    <span>
                      {isEn ? "Warnings:" : "Cần lưu ý:"}{" "}
                      <strong className="text-[#8A3F06]">
                        {checkerStats.warningCount}
                      </strong>
                    </span>
                    <span>
                      {isEn ? "Invalid:" : "Chưa đúng:"}{" "}
                      <strong className="text-[#7A271C]">
                        {checkerStats.invalidCount}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={checkedLines.length === 0}
                    onClick={() => void handleCopyReport()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#24613A] bg-white px-3 text-xs font-semibold text-[#24613A] hover:bg-[#E7F1EA] disabled:opacity-50"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>{isEn ? "Copied" : "Đã chép"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>
                          {isEn ? "Copy report" : "Sao chép báo cáo"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {checkedLines.length === 0 ? (
                  <div className="rounded-xl border border-[#DCE2DB] bg-white px-4 py-8 text-center text-xs text-[#6B756A]">
                    {isEn
                      ? "Paste filenames above to validate against the STEM rules."
                      : "Bạn dán tên tệp vào ô trên để tôi kiểm tra theo bảng mã hóa STEM nhé."}
                  </div>
                ) : (
                  checkedLines.map((row, idx) => {
                    const hasWarnings = row.info.warnings.length > 0;
                    return (
                      <div
                        key={`${row.fileName}_${idx}`}
                        className={`rounded-xl border p-3 text-xs ${
                          !row.info.valid
                            ? "border-[#E2B9B2] bg-[#FBEAE7]/70"
                            : hasWarnings
                              ? "border-[#EED2A4] bg-[#FBF0DF]/65"
                              : "border-[#C6D8CB] bg-white"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {!row.info.valid ? (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63A2B]" />
                          ) : hasWarnings ? (
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
                          ) : (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#24613A]" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-mono font-bold text-[#1F241E]">
                              {row.fileName}
                            </div>
                            {row.info.valid ? (
                              <div className="mt-1 space-y-0.5 text-[#355440]">
                                <div>
                                  {row.info.varietyName} ({row.info.varietyCode})
                                  {" · "}
                                  {row.info.conditionName} (
                                  {row.info.conditionCode}) ·{" "}
                                  {row.info.partName} ({row.info.partCode}) ·
                                  STT {row.info.stt}
                                </div>
                                {row.track ? (
                                  <div className="font-semibold text-[#1B4B2C]">
                                    {isEn ? "Track: " : "Nhóm giống: "}
                                    {row.track.code} · K ({row.track.sttRangeK})
                                    {" / "}CR ({row.track.sttRangeCr})
                                  </div>
                                ) : null}
                                {row.info.warnings.map((w, wi) => (
                                  <div
                                    key={wi}
                                    className="font-medium text-[#8A3F06]"
                                  >
                                    {w}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="mt-1 text-[#7A271C]">
                                {row.info.reason}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}

export function StemDrawerModal({
  open,
  language,
  progress,
  onUpdateBucket,
  onResetProgress,
  onOpenTrainingHub,
  onClose,
}: StemDrawerModalProps) {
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
      className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label={
        isEn
          ? "STEM Coding & 6-Variety Progress"
          : "Bảng mã hóa & Tiến độ 6 giống nhãn"
      }
    >
      <div
        className="fixed inset-0 bg-[#1F241E]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="pb-safe relative z-10 flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#F5F7F5] shadow-2xl sm:h-full sm:max-w-[560px] sm:rounded-none sm:border-l sm:border-[#E3E7E2]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E3E7E2] bg-white px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E7F1EA] text-[#24613A]">
              <ClipboardCheck className="h-5 w-5" />
            </span>
            <h2 className="truncate text-sm font-bold text-[#1F241E] sm:text-base">
              {isEn
                ? "STEM Coding & Variety Progress"
                : "Mã hóa & Tiến độ 6 giống nhãn"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close STEM panel" : "Đóng bảng STEM"}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#525B50] transition-colors hover:bg-[#F0F2F0] hover:text-[#1F241E]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3.5 sm:px-4 sm:py-4">
          <StemPanelContent
            language={language}
            progress={progress}
            onUpdateBucket={onUpdateBucket}
            onResetProgress={onResetProgress}
            onSwitchToIngest={() => {
              onClose();
              onOpenTrainingHub();
            }}
          />
        </div>
      </div>
    </div>
  );
}
