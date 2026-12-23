import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  HelpCircle,
  Plus,
} from "lucide-react";
import {
  STEM_BUCKETS,
  STEM_LEAF_AGE_LABELS_EN,
  STEM_LEAF_AGE_LABELS_VI,
  STEM_PART_LABELS_EN,
  STEM_PART_LABELS_VI,
  STEM_VARIETY_TRACKS,
  compareStemFilenameWithVision,
  type StemBucketKey,
  type StemVarietyCode,
} from "@/src/shared/stem";
import { STEM_CONDITIONS, STEM_PARTS, type ScanResult } from "@/src/shared/longan";
import type { AppLanguage } from "@/src/lib/storage";

interface StemScanSectionProps {
  language: AppLanguage;
  msgId: string;
  scan: ScanResult;
  onLogStemScan: (
    msgId: string,
    varietyCode: StemVarietyCode,
    bucket: StemBucketKey
  ) => void;
  onOpenStem: () => void;
}

export function StemScanSection({
  language,
  msgId,
  scan,
  onLogStemScan,
  onOpenStem,
}: StemScanSectionProps) {
  const isEn = language === "en";

  const comparison = useMemo(
    () =>
      compareStemFilenameWithVision({
        fileName: scan.fileName,
        predictedLabel: scan.followUpSummary?.topLabel || scan.label,
        stemVisual: scan.stemVisual,
        language,
      }),
    [
      scan.fileName,
      scan.label,
      scan.followUpSummary?.topLabel,
      scan.stemVisual,
      language,
    ]
  );

  const defaultVariety: StemVarietyCode = comparison.varietyTrack?.code ?? "HC";
  const defaultBucket: StemBucketKey = comparison.suggestedBucket ?? "k_la_non";

  const [selectedVariety, setSelectedVariety] =
    useState<StemVarietyCode>(defaultVariety);
  const [selectedBucket, setSelectedBucket] =
    useState<StemBucketKey>(defaultBucket);
  const [copiedName, setCopiedName] = useState(false);

  const statusMeta =
    comparison.status === "match"
      ? {
          icon: CheckCircle2,
          label: isEn ? "Matches STEM rules" : "Khớp quy tắc STEM",
          tone: "text-[#1B4B2C]",
          bg: "border-[#C6D8CB] bg-[#E7F1EA]/55",
        }
      : comparison.status === "mismatch"
        ? {
            icon: AlertTriangle,
            label: isEn ? "Mismatch — please check" : "Cần kiểm tra lại",
            tone: "text-[#8A3F06]",
            bg: "border-[#EED2A4] bg-[#FBF0DF]/65",
          }
        : comparison.status === "partial"
          ? {
              icon: HelpCircle,
              label: isEn
                ? "Valid name — partial check"
                : "Tên chuẩn — đối chiếu một phần",
              tone: "text-[#1F241E]",
              bg: "border-[#DCE2DB] bg-[#F5F7F5]",
            }
          : {
              icon: HelpCircle,
              label: isEn ? "Not yet STEM-named" : "Chưa đặt tên chuẩn STEM",
              tone: "text-[#525B50]",
              bg: "border-[#DCE2DB] bg-[#F5F7F5]",
            };

  const StatusIcon = statusMeta.icon;
  const aiPartLabel = isEn
    ? STEM_PART_LABELS_EN[comparison.aiPartCode]
    : STEM_PART_LABELS_VI[comparison.aiPartCode];
  const aiAgeLabel = isEn
    ? STEM_LEAF_AGE_LABELS_EN[comparison.aiLeafAge]
    : STEM_LEAF_AGE_LABELS_VI[comparison.aiLeafAge];

  const handleCopySuggested = async () => {
    try {
      await navigator.clipboard.writeText(comparison.suggestedFilename);
      setCopiedName(true);
      window.setTimeout(() => setCopiedName(false), 1800);
    } catch {
      // Ignore restricted clipboard environments.
    }
  };

  return (
    <div className="space-y-2.5 border-t border-[#F0F2F0] pt-3">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F241E]">
          <ClipboardCheck className="h-4 w-4 shrink-0 text-[#24613A]" />
          <span>
            {isEn ? "STEM coding analysis" : "Phân tích mã hóa STEM"}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenStem}
          className="text-[11px] font-semibold text-[#24613A] underline-offset-2 hover:underline"
        >
          {isEn ? "Open 6-variety table" : "Mở bảng 6 giống"}
        </button>
      </div>

      {/* Status + decoded info */}
      <div
        className={`space-y-2 rounded-xl border p-2.5 text-xs ${statusMeta.bg}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            className={`flex items-center gap-1.5 font-semibold ${statusMeta.tone}`}
          >
            <StatusIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{statusMeta.label}</span>
          </div>
          <span className="truncate font-mono text-[10px] text-[#525B50]">
            {scan.fileName}
          </span>
        </div>

        {comparison.stemInfo.valid ? (
          <div className="text-[#1F241E]">
            {isEn ? "Code: " : "Mã tệp: "}
            <span className="font-semibold">
              {comparison.stemInfo.varietyName} (
              {comparison.stemInfo.varietyCode})
            </span>
            {" · "}
            <span>
              {comparison.stemInfo.conditionName} (
              {comparison.stemInfo.conditionCode})
            </span>
            {" · "}
            <span>
              {comparison.stemInfo.partName} ({comparison.stemInfo.partCode})
            </span>
            {" · "}
            <span className="tabular-nums">STT {comparison.stemInfo.stt}</span>
          </div>
        ) : null}

        {/* Quiet side-by-side comparison grid */}
        <div className="grid grid-cols-1 gap-1.5 border-t border-black/5 pt-2 sm:grid-cols-3">
          <div className="rounded-lg bg-white/85 px-2 py-1.5">
            <div className="text-[10px] text-[#6B756A]">
              {isEn ? "Condition (AI)" : "Tình trạng (AI)"}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-[#1F241E]">
              {comparison.aiConditionCode
                ? `${comparison.aiConditionCode} · ${STEM_CONDITIONS[comparison.aiConditionCode] ?? ""}`
                : isEn
                  ? "Not longan leaf"
                  : "Chưa rõ lá nhãn"}
            </div>
          </div>
          <div className="rounded-lg bg-white/85 px-2 py-1.5">
            <div className="text-[10px] text-[#6B756A]">
              {isEn ? "Part (AI)" : "Bộ phận (AI)"}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-[#1F241E]">
              {scan.stemVisual
                ? aiPartLabel
                : isEn
                  ? "Local model (N/A)"
                  : "Mô hình máy (chưa tách)"}
              {comparison.stemInfo.valid &&
              comparison.stemInfo.partCode &&
              comparison.partMatch === false ? (
                <span className="ml-1 font-normal text-[#8A3F06]">
                  ({isEn ? "file:" : "tệp:"}{" "}
                  {STEM_PARTS[comparison.stemInfo.partCode]})
                </span>
              ) : null}
            </div>
          </div>
          <div className="rounded-lg bg-white/85 px-2 py-1.5">
            <div className="text-[10px] text-[#6B756A]">
              {isEn ? "Leaf age (AI)" : "Tuổi lá (AI)"}
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-[#1F241E]">
              {scan.stemVisual
                ? aiAgeLabel
                : isEn
                  ? "Local model (N/A)"
                  : "Chưa nhận diện"}
            </div>
          </div>
        </div>

        {scan.stemVisual?.note ? (
          <p className="text-[11px] leading-snug text-[#525B50]">
            {scan.stemVisual.note}
          </p>
        ) : null}

        {/* Mismatch / filename warnings */}
        {comparison.mismatches.length > 0 ||
        comparison.stemInfo.warnings.length > 0 ? (
          <div className="space-y-1 rounded-lg border border-[#EED2A4] bg-[#FFF8EB] px-2.5 py-2 text-[11px] text-[#8A3F06]">
            {comparison.mismatches.map((m, idx) => (
              <div key={`mm_${idx}`} className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                <span>{m}</span>
              </div>
            ))}
            {comparison.stemInfo.warnings.map((w, idx) => (
              <div key={`wn_${idx}`} className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309]" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        ) : null}

        {/* Suggested filename copy row when not yet STEM-named */}
        {comparison.status === "unnamed" ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-2 text-[11px]">
            <div className="min-w-0">
              <span className="text-[#525B50]">
                {isEn ? "Suggested name: " : "Gợi ý đặt tên: "}
              </span>
              <span className="font-mono font-bold text-[#1B4B2C]">
                {comparison.suggestedFilename}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopySuggested()}
              className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-md border border-[#CFD6CE] bg-[#F5F7F5] px-2 text-[11px] font-semibold text-[#1F241E] hover:bg-[#E7F1EA]"
            >
              {copiedName ? (
                <>
                  <Check className="h-3 w-3 text-[#24613A]" />
                  <span>{isEn ? "Copied" : "Đã chép"}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>{isEn ? "Copy" : "Chép tên"}</span>
                </>
              )}
            </button>
          </div>
        ) : null}

        {/* One-click anonymous variety progress logger */}
        <div className="border-t border-black/5 pt-2">
          {scan.stemLoggedInfo ? (
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#1B4B2C]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#24613A]" />
              <span>
                {isEn ? "Logged: " : "Đã ghi nhận: "}
                {scan.stemLoggedInfo.varietyCode} (
                {scan.stemLoggedInfo.varietyName}) ·{" "}
                {scan.stemLoggedInfo.bucketLabel}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
              <select
                aria-label={
                  isEn ? "Select longan variety" : "Chọn giống nhãn ghi nhận"
                }
                value={selectedVariety}
                onChange={(e) =>
                  setSelectedVariety(e.target.value as StemVarietyCode)
                }
                className="min-h-[34px] min-w-0 flex-1 rounded-lg border border-[#CFD6CE] bg-white px-2 text-[11px] font-medium text-[#1F241E] focus:border-[#24613A] focus:outline-none"
              >
                {STEM_VARIETY_TRACKS.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.code} — {v.name}
                  </option>
                ))}
              </select>

              <select
                aria-label={
                  isEn ? "Select photo bucket" : "Chọn loại ảnh cần ghi"
                }
                value={selectedBucket}
                onChange={(e) =>
                  setSelectedBucket(e.target.value as StemBucketKey)
                }
                className="min-h-[34px] rounded-lg border border-[#CFD6CE] bg-white px-2 text-[11px] font-medium text-[#1F241E] focus:border-[#24613A] focus:outline-none sm:w-[144px]"
              >
                {STEM_BUCKETS.map((b) => (
                  <option key={b.key} value={b.key}>
                    {isEn ? b.shortEn : b.shortVi} (/{b.target})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() =>
                  onLogStemScan(msgId, selectedVariety, selectedBucket)
                }
                className="inline-flex min-h-[34px] shrink-0 items-center justify-center gap-1 rounded-lg bg-[#24613A] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#1B4B2C]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isEn ? "Log photo" : "Ghi nhận"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
