import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  DatabaseZap,
  Download,
  FolderOpen,
  HelpCircle,
  Images,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  ACTIVE_CLASSES,
  formatPercent,
  type ActiveClassKey,
} from "@/src/shared/longan";
import {
  STEM_VARIETY_TRACKS,
  type StemBucketKey,
  type StemProgressState,
  type StemVarietyCode,
} from "@/src/shared/stem";
import { StemPanelContent } from "@/src/components/StemDrawerModal";
import {
  TRAINING_ERROR_REASONS_EN,
  TRAINING_ERROR_REASONS_VI,
  TRAINING_FLAG_LABELS_EN,
  TRAINING_FLAG_LABELS_VI,
  assignStratifiedSplits,
  classifyAnomalyFlags,
  type ConfusionSummary,
  type TrainingEpochPoint,
  type TrainingErrorReason,
  type TrainingRoundSnapshot,
} from "@/src/shared/training";
import {
  clearAllTrainingData,
  listTrainingImages,
  listTrainingRounds,
  saveTrainingImagesBatch,
  saveTrainingRound,
  saveTrainingRoundsBatch,
  updateTrainingImage,
  type TrainingImageRecord,
} from "@/src/lib/trainingDb";
import {
  clearSavedTrainingModel,
  loadSavedModelMeta,
  runSelfAuditInference,
  trainLocalClassifier,
  type SavedTrainingModelMeta,
} from "@/src/lib/trainingEngine";
import {
  downloadTrainingAuditCsv,
  exportPortableTrainingZip,
  importDatasetFromFiles,
  type ImportProgress,
} from "@/src/lib/trainingZip";
import { getLocalizedClassName } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";

interface TrainingHubModalProps {
  open: boolean;
  language: AppLanguage;
  threshold: number;
  stemProgress: StemProgressState;
  onUpdateStemBucket: (
    varietyCode: StemVarietyCode,
    bucket: StemBucketKey,
    delta: number
  ) => void;
  onResetStemProgress: () => void;
  onImageCountChange?: (count: number) => void;
  onClose: () => void;
}

type HubTab = "ingest" | "train" | "audit" | "rounds" | "stem";
type AuditFilter =
  | "flagged"
  | "suspected_label_noise"
  | "wrong_prediction"
  | "low_confidence"
  | "stem_mismatch"
  | "resolved";

const SHORT_CLASS_VI: Record<ActiveClassKey, string> = {
  choi_rong: "Chổi rồng",
  healthy: "Khỏe mạnh",
  khong_phai_la_nhan: "Không phải lá",
};

const SHORT_CLASS_EN: Record<ActiveClassKey, string> = {
  choi_rong: "Witches' broom",
  healthy: "Healthy",
  khong_phai_la_nhan: "Not leaf",
};

function TrainingChart({
  history,
  isEn,
}: {
  history: TrainingEpochPoint[];
  isEn: boolean;
}) {
  if (history.length === 0) return null;
  const w = 360;
  const h = 132;
  const pad = 22;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  const maxEpoch = Math.max(2, history[history.length - 1]?.epoch ?? 2);

  const toX = (epoch: number) =>
    pad + ((epoch - 1) / Math.max(1, maxEpoch - 1)) * innerW;
  const toY = (val: number) =>
    pad + (1 - Math.max(0, Math.min(1, val))) * innerH;

  const trainPath = history
    .map((p, i) => `${i === 0 ? "M" : "L"}${toX(p.epoch).toFixed(1)},${toY(p.acc).toFixed(1)}`)
    .join(" ");
  const valPoints = history.filter((p) => p.valAcc !== undefined);
  const valPath = valPoints
    .map(
      (p, i) =>
        `${i === 0 ? "M" : "L"}${toX(p.epoch).toFixed(1)},${toY(p.valAcc ?? 0).toFixed(1)}`
    )
    .join(" ");

  return (
    <div className="rounded-xl border border-[#DCE2DB] bg-white p-3">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#525B50]">
        <span>{isEn ? "Accuracy curve (Train vs Val)" : "Độ chính xác theo vòng học (Train vs Val)"}</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-[#24613A]">
            <span className="h-2 w-2 rounded-full bg-[#24613A]" />
            Train
          </span>
          {valPoints.length > 0 ? (
            <span className="inline-flex items-center gap-1 text-[#B45309]">
              <span className="h-2 w-2 rounded-full bg-[#B45309]" />
              Val
            </span>
          ) : null}
        </div>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-[132px] w-full overflow-visible"
        role="img"
        aria-label={isEn ? "Training accuracy chart" : "Biểu đồ độ chính xác huấn luyện"}
      >
        {[0, 0.5, 1].map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={pad}
                x2={w - pad}
                y1={y}
                y2={y}
                stroke="#E3E7E2"
                strokeDasharray={tick === 0.5 ? "3 3" : undefined}
              />
              <text
                x={pad - 4}
                y={y + 3}
                textAnchor="end"
                className="fill-[#6B756A] text-[9px]"
              >
                {Math.round(tick * 100)}%
              </text>
            </g>
          );
        })}
        <path
          d={trainPath}
          fill="none"
          stroke="#24613A"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {valPath ? (
          <path
            d={valPath}
            fill="none"
            stroke="#B45309"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </svg>
    </div>
  );
}

export function TrainingHubModal({
  open,
  language,
  threshold,
  stemProgress,
  onUpdateStemBucket,
  onResetStemProgress,
  onImageCountChange,
  onClose,
}: TrainingHubModalProps) {
  const isEn = language === "en";
  const [tab, setTab] = useState<HubTab>("ingest");
  const [images, setImages] = useState<TrainingImageRecord[]>([]);
  const [rounds, setRounds] = useState<TrainingRoundSnapshot[]>([]);
  const [savedModelMeta, setSavedModelMeta] =
    useState<SavedTrainingModelMeta | null>(null);
  const [loadingDb, setLoadingDb] = useState(false);

  // Ingest state
  const [defaultLabel, setDefaultLabel] = useState<ActiveClassKey>("healthy");
  const [valRatio, setValRatio] = useState<number>(0.2);
  const [dragOver, setDragOver] = useState(false);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(
    null
  );
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Train state
  const [epochs, setEpochs] = useState<number>(12);
  const [imgSize, setImgSize] = useState<number>(96);
  const [isTraining, setIsTraining] = useState(false);
  const [trainStatus, setTrainStatus] = useState<string | null>(null);
  const [trainHistory, setTrainHistory] = useState<TrainingEpochPoint[]>([]);
  const [trainError, setTrainError] = useState<string | null>(null);
  const stopTrainRef = useRef(false);

  // Audit state
  const [auditScope, setAuditScope] = useState<"val" | "all">("val");
  const [auditFilter, setAuditFilter] = useState<AuditFilter>("flagged");
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditProgress, setAuditProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [auditConfusion, setAuditConfusion] =
    useState<ConfusionSummary | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [aiCheckingId, setAiCheckingId] = useState<string | null>(null);
  const [reasonDrafts, setReasonDrafts] = useState<
    Record<string, TrainingErrorReason>
  >({});

  // Export & reset state
  const [includeModelInZip, setIncludeModelInZip] = useState(true);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const multiImgInputRef = useRef<HTMLInputElement>(null);

  const reloadLocalState = async () => {
    setLoadingDb(true);
    try {
      const [imgs, rds] = await Promise.all([
        listTrainingImages(),
        listTrainingRounds(),
      ]);
      setImages(imgs);
      setRounds(rds);
      setSavedModelMeta(loadSavedModelMeta());
      if (rds[0]) {
        setAuditConfusion(rds[0].confusion);
        if (trainHistory.length === 0) setTrainHistory(rds[0].history);
      }
      onImageCountChange?.(imgs.length);
    } finally {
      setLoadingDb(false);
    }
  };

  useEffect(() => {
    if (open) {
      void reloadLocalState();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!confirmClearAll) return;
    const t = window.setTimeout(() => setConfirmClearAll(false), 5000);
    return () => window.clearTimeout(t);
  }, [confirmClearAll]);

  const activeImages = useMemo(
    () => images.filter((i) => i.reviewStatus !== "excluded"),
    [images]
  );

  const distribution = useMemo(() => {
    const byClass: Record<ActiveClassKey, { train: number; val: number; total: number }> = {
      choi_rong: { train: 0, val: 0, total: 0 },
      healthy: { train: 0, val: 0, total: 0 },
      khong_phai_la_nhan: { train: 0, val: 0, total: 0 },
    };
    const byVariety: Record<string, number> = {};
    let excludedCount = 0;
    let chatAutoCount = 0;

    for (const img of images) {
      if (img.labelSource === "chat_auto") {
        chatAutoCount += 1;
      }
      if (img.reviewStatus === "excluded") {
        excludedCount += 1;
        continue;
      }
      const bucket = byClass[img.label];
      bucket.total += 1;
      if (img.split === "val") bucket.val += 1;
      else bucket.train += 1;
      if (img.varietyCode) {
        byVariety[img.varietyCode] = (byVariety[img.varietyCode] ?? 0) + 1;
      }
    }
    return { byClass, byVariety, excludedCount, chatAutoCount };
  }, [images]);

  const auditCounts = useMemo(() => {
    let flagged = 0;
    let noise = 0;
    let wrong = 0;
    let lowConf = 0;
    let stemMismatch = 0;
    let resolved = 0;
    for (const img of images) {
      if (
        img.reviewStatus === "confirmed" ||
        img.reviewStatus === "corrected" ||
        img.reviewStatus === "excluded"
      ) {
        resolved += 1;
      }
      if (img.reviewStatus === "excluded") continue;
      const flags = img.lastFlags ?? [];
      if (flags.length > 0 && img.reviewStatus === "pending") flagged += 1;
      if (flags.includes("suspected_label_noise")) noise += 1;
      if (flags.includes("wrong_prediction")) wrong += 1;
      if (flags.includes("low_confidence")) lowConf += 1;
      if (flags.includes("stem_mismatch")) stemMismatch += 1;
    }
    return { flagged, noise, wrong, lowConf, stemMismatch, resolved };
  }, [images]);

  const filteredAuditImages = useMemo(() => {
    return images
      .filter((img) => {
        if (auditFilter === "resolved") {
          return (
            img.reviewStatus === "confirmed" ||
            img.reviewStatus === "corrected" ||
            img.reviewStatus === "excluded"
          );
        }
        if (img.reviewStatus === "excluded") return false;
        const flags = img.lastFlags ?? [];
        if (auditFilter === "flagged") {
          return flags.length > 0 && img.reviewStatus === "pending";
        }
        return flags.includes(auditFilter);
      })
      .sort((a, b) => {
        const aNoise = a.lastFlags?.includes("suspected_label_noise") ? 1 : 0;
        const bNoise = b.lastFlags?.includes("suspected_label_noise") ? 1 : 0;
        if (aNoise !== bNoise) return bNoise - aNoise;
        const aWrong = a.lastFlags?.includes("wrong_prediction") ? 1 : 0;
        const bWrong = b.lastFlags?.includes("wrong_prediction") ? 1 : 0;
        if (aWrong !== bWrong) return bWrong - aWrong;
        return (a.lastConfidence ?? 1) - (b.lastConfidence ?? 1);
      })
      .slice(0, 60);
  }, [images, auditFilter]);

  if (!open) return null;

  const handleIngestFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;
    setImportError(null);
    setImportNotice(null);
    try {
      const existingHashes = new Set(images.map((i) => i.contentHash));
      const summary = await importDatasetFromFiles({
        files: incoming,
        defaultLabel,
        valRatio,
        existingHashes,
        language: isEn ? "en" : "vi",
        onProgress: setImportProgress,
      });

      if (summary.records.length > 0) {
        await saveTrainingImagesBatch(summary.records);
      }
      if (summary.restoredRounds.length > 0) {
        await saveTrainingRoundsBatch(summary.restoredRounds);
      }

      await reloadLocalState();
      const parts: string[] = [
        isEn
          ? `Added ${summary.records.length} images`
          : `Đã nạp ${summary.records.length} ảnh mới`,
      ];
      if (summary.duplicatesSkipped > 0) {
        parts.push(
          isEn
            ? `${summary.duplicatesSkipped} duplicates skipped`
            : `bỏ qua ${summary.duplicatesSkipped} ảnh trùng`
        );
      }
      if (summary.invalidSkipped > 0) {
        parts.push(
          isEn
            ? `${summary.invalidSkipped} non-image/error files skipped`
            : `bỏ qua ${summary.invalidSkipped} tệp lỗi/không phải ảnh`
        );
      }
      if (summary.fromManifest) {
        parts.push(
          isEn
            ? "restored manifest & splits"
            : "đã khôi phục nhãn, split & lịch sử kiểm định"
        );
      }
      if (summary.restoredModel) {
        parts.push(
          isEn
            ? "restored local TF.js model"
            : "đã nạp sẵn trọng số mô hình TF.js"
        );
      }
      setImportNotice(parts.join(" · ") + ".");
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not read these files."
            : "Tôi chưa đọc được tệp dữ liệu này."
      );
    } finally {
      setImportProgress(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleIngestFiles(e.dataTransfer.files);
    }
  };

  const handleResplit = async () => {
    const resplit = assignStratifiedSplits(activeImages, valRatio);
    await saveTrainingImagesBatch(resplit);
    await reloadLocalState();
    setImportNotice(
      isEn
        ? `Re-split dataset stratified at ${Math.round((1 - valRatio) * 100)}/${Math.round(valRatio * 100)}.`
        : `Tôi đã chia lại tập Train/Val theo tỉ lệ ${Math.round((1 - valRatio) * 100)}/${Math.round(valRatio * 100)}.`
    );
  };

  const handleStartTraining = async () => {
    setTrainError(null);
    setAuditError(null);
    setTrainHistory([]);
    stopTrainRef.current = false;
    setIsTraining(true);

    const nextRoundNum = (rounds[0]?.roundNumber ?? 0) + 1;

    try {
      const outcome = await trainLocalClassifier({
        images,
        epochs,
        imgSize,
        roundNumber: nextRoundNum,
        onStatus: setTrainStatus,
        onEpochEnd: (pt) => {
          setTrainHistory((prev) => [...prev, pt]);
          setTrainStatus(
            isEn
              ? `Epoch ${pt.epoch}/${epochs} — Train ${formatPercent(pt.acc)}${pt.valAcc !== undefined ? ` · Val ${formatPercent(pt.valAcc)}` : ""}`
              : `Vòng học ${pt.epoch}/${epochs} — Train ${formatPercent(pt.acc)}${pt.valAcc !== undefined ? ` · Val ${formatPercent(pt.valAcc)}` : ""}`
          );
        },
        shouldStop: () => stopTrainRef.current,
      });

      setSavedModelMeta(loadSavedModelMeta());
      setTrainStatus(
        isEn
          ? "Running automatic self-questioning inference on validation set..."
          : "Đang tự chạy suy luận & gắn câu hỏi kiểm định..."
      );

      // Immediately run self-questioning inference audit after training!
      const auditRes = await runSelfAuditInference({
        images,
        scope: outcome.valCount > 0 ? "val" : "all",
        threshold,
      });

      const byId = new Map(auditRes.results.map((r) => [r.id, r]));
      const updatedBatch: TrainingImageRecord[] = [];
      for (const img of images) {
        const res = byId.get(img.id);
        if (!res) continue;
        updatedBatch.push({
          ...img,
          lastPredictedLabel: res.predictedLabel,
          lastConfidence: res.confidence,
          lastProbs: res.probs,
          lastFlags: res.flags,
          updatedAt: new Date().toISOString(),
        });
      }
      if (updatedBatch.length > 0) {
        await saveTrainingImagesBatch(updatedBatch);
      }

      const prevAcc = rounds[0]?.confusion.accuracy;
      const snapshot: TrainingRoundSnapshot = {
        id: `round_${nextRoundNum}_${Date.now()}`,
        roundNumber: nextRoundNum,
        createdAt: new Date().toISOString(),
        imgSize: outcome.imgSize,
        epochs: outcome.epochsRun,
        valRatio,
        threshold,
        trainCount: outcome.trainCount,
        valCount: outcome.valCount,
        finalTrainAcc: outcome.finalTrainAcc,
        finalValAcc: outcome.finalValAcc,
        finalTrainLoss: outcome.finalTrainLoss,
        finalValLoss: outcome.finalValLoss,
        history: outcome.history,
        confusion: auditRes.confusion,
        flaggedCount: auditRes.flaggedCount,
        resolvedCount: auditCounts.resolved,
        deltaVsPrevAcc:
          prevAcc !== undefined
            ? Number((auditRes.confusion.accuracy - prevAcc).toFixed(4))
            : null,
      };
      await saveTrainingRound(snapshot);
      setAuditConfusion(auditRes.confusion);
      await reloadLocalState();
      setTrainStatus(
        isEn
          ? `Round ${nextRoundNum} done! Found ${auditRes.flaggedCount} photos to verify.`
          : `Hoàn tất Vòng ${nextRoundNum}! Đã lọc ra ${auditRes.flaggedCount} ảnh cần tự hỏi & kiểm định.`
      );
      setTab("audit");
    } catch (err) {
      setTrainError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Training could not complete."
            : "Tôi chưa hoàn tất được vòng huấn luyện này."
      );
    } finally {
      setIsTraining(false);
      stopTrainRef.current = false;
    }
  };

  const handleRunAuditOnly = async () => {
    setAuditError(null);
    setIsAuditing(true);
    setAuditProgress({ done: 0, total: activeImages.length });
    try {
      const auditRes = await runSelfAuditInference({
        images,
        scope: auditScope,
        threshold,
        onProgress: (done, total) => setAuditProgress({ done, total }),
      });

      const byId = new Map(auditRes.results.map((r) => [r.id, r]));
      const updatedBatch: TrainingImageRecord[] = [];
      for (const img of images) {
        const res = byId.get(img.id);
        if (!res) continue;
        updatedBatch.push({
          ...img,
          lastPredictedLabel: res.predictedLabel,
          lastConfidence: res.confidence,
          lastProbs: res.probs,
          lastFlags: res.flags,
          updatedAt: new Date().toISOString(),
        });
      }
      if (updatedBatch.length > 0) {
        await saveTrainingImagesBatch(updatedBatch);
      }
      setAuditConfusion(auditRes.confusion);
      await reloadLocalState();
    } catch (err) {
      setAuditError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not run inference audit."
            : "Tôi chưa chạy được lượt suy luận kiểm định."
      );
    } finally {
      setIsAuditing(false);
      setAuditProgress(null);
    }
  };

  const handleReviewDecision = async (
    img: TrainingImageRecord,
    action: "confirm" | "correct" | "exclude",
    nextLabel?: ActiveClassKey
  ) => {
    const reason = reasonDrafts[img.id] ?? img.reviewReason;
    if (action === "confirm") {
      await updateTrainingImage(img.id, {
        reviewStatus: "confirmed",
        reviewReason: reason,
      });
    } else if (action === "correct" && nextLabel) {
      await updateTrainingImage(img.id, {
        label: nextLabel,
        labelSource: "manual",
        reviewStatus: "corrected",
        reviewReason: reason ?? "wrong_label",
      });
    } else if (action === "exclude") {
      await updateTrainingImage(img.id, {
        reviewStatus: "excluded",
        reviewReason: reason ?? "blurry",
      });
    }
    await reloadLocalState();
  };

  const handleAiCrossCheck = async (img: TrainingImageRecord) => {
    setAiCheckingId(img.id);
    setAuditError(null);
    try {
      const b64 = img.imageDataUrl.split(",")[1] ?? "";
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: "image/jpeg",
          data: b64,
          threshold,
          language,
          chatContext: [],
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        label?: ActiveClassKey;
        confidence?: number;
        error?: string;
      };
      if (!res.ok || !payload.label) {
        throw new Error(
          payload.error ||
            (isEn
              ? "Could not verify with cloud AI."
              : "Chưa gọi được AI đối chiếu lúc này.")
        );
      }
      await updateTrainingImage(img.id, {
        lastAiCheck: {
          label: payload.label,
          confidence: Number(payload.confidence ?? 0),
          checkedAt: new Date().toISOString(),
        },
      });
      await reloadLocalState();
    } catch (err) {
      setAuditError(
        err instanceof Error
          ? err.message
          : isEn
            ? "AI cross-check failed."
            : "Đối chiếu AI chưa thành công."
      );
    } finally {
      setAiCheckingId(null);
    }
  };

  const handleExportZip = async () => {
    if (images.length === 0) return;
    setExportStatus(isEn ? "Preparing portable ZIP..." : "Đang chuẩn bị gói ZIP...");
    try {
      await exportPortableTrainingZip({
        images,
        rounds,
        includeModel: includeModelInZip,
        onProgress: setExportStatus,
      });
      setExportStatus(
        isEn
          ? "Portable ZIP downloaded! You can drop it straight into a standalone web copy."
          : "Đã tải xong gói ZIP di động! Bạn có thể nạp thẳng vào bản web độc lập."
      );
    } catch (err) {
      setExportStatus(
        err instanceof Error
          ? err.message
          : isEn
            ? "ZIP export failed."
            : "Xuất gói ZIP chưa thành công."
      );
    }
  };

  const handleClearDataset = async () => {
    await clearAllTrainingData();
    await clearSavedTrainingModel();
    setImages([]);
    setRounds([]);
    setTrainHistory([]);
    setAuditConfusion(null);
    setSavedModelMeta(null);
    setConfirmClearAll(false);
    setImportNotice(null);
    setTrainStatus(null);
    setExportStatus(null);
    onImageCountChange?.(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label={
        isEn
          ? "Dataset Training & Self-Verification Hub"
          : "Huấn luyện & Kiểm định dữ liệu"
      }
    >
      <div
        className="fixed inset-0 bg-[#1F241E]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="pb-safe relative z-10 flex h-[93dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#F5F7F5] shadow-2xl sm:h-full sm:max-w-[680px] sm:rounded-none sm:border-l sm:border-[#E3E7E2]">
        {/* Hidden inputs for ZIP, Folder, and Multi-image */}
        <input
          ref={zipInputRef}
          type="file"
          accept=".zip,application/zip"
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) void handleIngestFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          webkitdirectory=""
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) void handleIngestFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={multiImgInputRef}
          type="file"
          multiple
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) void handleIngestFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E3E7E2] bg-white px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#24613A] text-white">
              <DatabaseZap className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[#1F241E] sm:text-base">
                {isEn
                  ? "Training & Self-Verification Hub"
                  : "Huấn luyện & Kiểm định dữ liệu"}
              </h2>
              <p className="truncate text-[11px] text-[#525B50] tabular-nums">
                {isEn
                  ? `${activeImages.length} active · ${rounds.length} rounds · stored locally`
                  : `${activeImages.length} ảnh đang dùng · ${rounds.length} vòng · lưu trên máy`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close training hub" : "Đóng bảng huấn luyện"}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#525B50] transition-colors hover:bg-[#F0F2F0] hover:text-[#1F241E]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Underline tab bar */}
        <div className="flex shrink-0 items-center overflow-x-auto border-b border-[#E3E7E2] bg-white px-4">
          {(
            [
              { id: "ingest", label: isEn ? "1. Import" : "1. Nạp dữ liệu" },
              { id: "train", label: isEn ? "2. Train" : "2. Huấn luyện" },
              {
                id: "audit",
                label: isEn
                  ? `3. Verify (${auditCounts.flagged})`
                  : `3. Tự hỏi (${auditCounts.flagged})`,
              },
              {
                id: "rounds",
                label: isEn ? "4. Export & Rounds" : "4. Vòng & Xuất gói",
              },
              {
                id: "stem",
                label: isEn ? "5. STEM (6)" : "5. STEM (6 giống)",
              },
            ] as Array<{ id: HubTab; label: string }>
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative mr-5 whitespace-nowrap py-3 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? "text-[#24613A]"
                    : "text-[#525B50] hover:text-[#1F241E]"
                }`}
              >
                {item.label}
                {active ? (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#24613A]" />
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3.5 sm:px-4 sm:py-4">
          {loadingDb ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#525B50]">
              <Loader2 className="h-4 w-4 animate-spin text-[#24613A]" />
              <span>
                {isEn ? "Loading local dataset..." : "Đang mở bộ dữ liệu trên máy..."}
              </span>
            </div>
          ) : tab === "ingest" ? (
            <div className="space-y-3.5">
              {/* Dropzone + 3 upload triggers */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors sm:p-5 ${
                  dragOver
                    ? "border-[#24613A] bg-[#E7F1EA]/70"
                    : "border-[#C6D8CB] bg-white"
                }`}
              >
                <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E7F1EA] text-[#24613A]">
                  <Archive className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-[#1F241E]">
                  {isEn
                    ? "Drop a ZIP pack, class folder, or multiple photos"
                    : "Thả tệp ZIP lớn, cả thư mục lớp hoặc chọn nhiều ảnh"}
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#525B50]">
                  {isEn
                    ? "Automatically classifies by parent folder (choi_rong, healthy, khong_phai_la_nhan), STEM filenames, or restores a previously exported portable ZIP with its model."
                    : "Tôi tự phân loại theo tên thư mục cha (choi_rong, healthy, khong_phai_la_nhan), mã tệp STEM, lọc ảnh trùng, hoặc tự khôi phục trọn bộ từ gói ZIP đã xuất."}
                </p>
                <p className="mx-auto mt-2 max-w-md rounded-lg bg-[#F5F7F5] px-2.5 py-1.5 text-[11px] leading-relaxed text-[#525B50]">
                  {isEn
                    ? "Browser limit: 200 MB or 500 photos per batch. For 2–3 GB real datasets, use scripts/stem_data.py prepare + Google Drive + Google Colab (free T4 GPU)."
                    : "Giới hạn trình duyệt: tối đa 200 MB hoặc 500 ảnh/lần. Với bộ ảnh thật 2–3 GB, bạn nên nén bằng scripts/stem_data.py prepare rồi đưa lên Google Drive + Google Colab (T4 GPU miễn phí)."}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(importProgress)}
                    onClick={() => zipInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#24613A] px-3.5 text-xs font-semibold text-white hover:bg-[#1B4B2C] disabled:opacity-60"
                  >
                    <Archive className="h-4 w-4" />
                    <span>{isEn ? "Pick ZIP file" : "Chọn file ZIP"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(importProgress)}
                    onClick={() => folderInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#24613A] bg-white px-3.5 text-xs font-semibold text-[#24613A] hover:bg-[#E7F1EA] disabled:opacity-60"
                  >
                    <FolderOpen className="h-4 w-4" />
                    <span>{isEn ? "Pick folder" : "Chọn thư mục"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(importProgress)}
                    onClick={() => multiImgInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE2DB] bg-[#F5F7F5] px-3.5 text-xs font-semibold text-[#1F241E] hover:bg-[#E7F1EA] disabled:opacity-60"
                  >
                    <Images className="h-4 w-4 text-[#24613A]" />
                    <span>
                      {isEn ? "Select many photos" : "Chọn nhiều ảnh"}
                    </span>
                  </button>
                </div>

                {/* Options row */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3 border-t border-[#F0F2F0] pt-3 text-xs text-[#525B50]">
                  <label className="flex items-center gap-1.5">
                    <span>{isEn ? "Fallback class:" : "Nhãn mặc định:"}</span>
                    <select
                      value={defaultLabel}
                      onChange={(e) =>
                        setDefaultLabel(e.target.value as ActiveClassKey)
                      }
                      className="rounded-md border border-[#CFD6CE] bg-white px-2 py-1 text-xs font-semibold text-[#1F241E]"
                    >
                      {ACTIVE_CLASSES.map((cls) => (
                        <option key={cls} value={cls}>
                          {isEn ? SHORT_CLASS_EN[cls] : SHORT_CLASS_VI[cls]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5 tabular-nums">
                    <span>{isEn ? "Val split:" : "Tập kiểm định:"}</span>
                    <select
                      value={valRatio}
                      onChange={(e) => setValRatio(Number(e.target.value))}
                      className="rounded-md border border-[#CFD6CE] bg-white px-2 py-1 text-xs font-semibold text-[#1F241E]"
                    >
                      <option value={0.15}>15%</option>
                      <option value={0.2}>20%</option>
                      <option value={0.25}>25%</option>
                      <option value={0.3}>30%</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* Live progress */}
              {importProgress ? (
                <div className="space-y-1.5 rounded-xl border border-[#C6D8CB] bg-[#E7F1EA]/65 p-3 text-xs text-[#1B4B2C]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {importProgress.phase === "scanning"
                        ? isEn
                          ? "Scanning files..."
                          : "Đang quét cấu trúc tệp..."
                        : isEn
                          ? `Processing ${importProgress.done}/${importProgress.total}`
                          : `Đang chuẩn hóa ${importProgress.done}/${importProgress.total} ảnh`}
                    </span>
                    <span className="max-w-[180px] truncate font-mono text-[10px]">
                      {importProgress.currentName}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                    <div
                      className="h-full rounded-full bg-[#24613A] transition-all"
                      style={{
                        width: `${Math.round(
                          (importProgress.done / Math.max(1, importProgress.total)) *
                            100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ) : null}

              {importNotice ? (
                <div className="flex items-start gap-2 rounded-xl border border-[#C6D8CB] bg-[#E7F1EA] px-3 py-2.5 text-xs text-[#1B4B2C]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#24613A]" />
                  <span>{importNotice}</span>
                </div>
              ) : null}
              {importError ? (
                <div className="flex items-start gap-2 rounded-xl border border-[#E2B9B2] bg-[#FBEAE7] px-3 py-2.5 text-xs text-[#7A271C]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63A2B]" />
                  <span>{importError}</span>
                </div>
              ) : null}

              {/* Distribution card */}
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                    {isEn
                      ? "Class distribution (3 large groups)"
                      : "Phân bố theo 3 lớp lớn"}
                  </h3>
                  {activeImages.length >= 4 ? (
                    <button
                      type="button"
                      onClick={() => void handleResplit()}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#DCE2DB] bg-[#F5F7F5] px-2.5 text-[11px] font-semibold text-[#1F241E] hover:bg-[#E7F1EA]"
                    >
                      <RefreshCw className="h-3 w-3 text-[#24613A]" />
                      <span>{isEn ? "Re-split" : "Chia lại Train/Val"}</span>
                    </button>
                  ) : null}
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {ACTIVE_CLASSES.map((cls) => {
                    const stats = distribution.byClass[cls];
                    return (
                      <div
                        key={cls}
                        className="rounded-lg border border-[#E3E7E2] bg-[#F5F7F5] p-2.5"
                      >
                        <div className="truncate text-[11px] font-semibold text-[#525B50]">
                          {isEn ? SHORT_CLASS_EN[cls] : SHORT_CLASS_VI[cls]}
                        </div>
                        <div className="mt-1 text-lg font-bold text-[#1F241E] tabular-nums">
                          {stats.total}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#525B50] tabular-nums">
                          Train {stats.train} · Val {stats.val}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 6-variety breakdown */}
                <div className="mt-3 border-t border-[#F0F2F0] pt-2.5">
                  <div className="mb-1.5 text-[11px] font-semibold text-[#525B50]">
                    {isEn
                      ? "Tagged by 6 longan varieties (from STEM filenames):"
                      : "Phân bổ theo 6 giống nhãn (tự nhận từ mã tệp STEM):"}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {STEM_VARIETY_TRACKS.map((v) => (
                      <div
                        key={v.code}
                        className="rounded-md bg-[#F5F7F5] px-2 py-1 text-center text-[11px] tabular-nums"
                      >
                        <div className="font-mono font-bold text-[#24613A]">
                          {v.code}
                        </div>
                        <div className="font-semibold text-[#1F241E]">
                          {distribution.byVariety[v.code] ?? 0}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Source breakdown showing auto-saved chat photos */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F2F0] pt-2.5 text-[11px] text-[#525B50] tabular-nums">
                  <span>
                    {isEn ? "Auto-saved from chat:" : "Tự động lưu từ chat:"}{" "}
                    <strong className="text-[#1B4B2C]">
                      {distribution.chatAutoCount}
                    </strong>
                  </span>
                  <span>
                    {isEn ? "ZIP / folder / manual:" : "Nạp ZIP / thư mục / tay:"}{" "}
                    <strong className="text-[#1F241E]">
                      {Math.max(0, images.length - distribution.chatAutoCount)}
                    </strong>
                  </span>
                  {distribution.excludedCount > 0 ? (
                    <span>
                      {isEn ? "Excluded:" : "Đã loại:"}{" "}
                      <strong className="text-[#7A271C]">
                        {distribution.excludedCount}
                      </strong>
                    </span>
                  ) : null}
                </div>

                {activeImages.length >= 3 ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F2F0] pt-3">
                    <span className="text-[11px] text-[#6B756A] tabular-nums">
                      {distribution.excludedCount > 0
                        ? isEn
                          ? `${distribution.excludedCount} excluded photos kept for audit.`
                          : `${distribution.excludedCount} ảnh đã đánh dấu loại bỏ (vẫn giữ lịch sử).`
                        : isEn
                          ? "Ready to run a training & self-audit round."
                          : "Sẵn sàng chuyển sang bước huấn luyện & tự hỏi kiểm định."}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab("train")}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#24613A] px-3 text-xs font-semibold text-white hover:bg-[#1B4B2C]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>
                        {isEn ? "Go to training" : "Sang bước Huấn luyện"}
                      </span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : tab === "train" ? (
            <div className="space-y-3.5">
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                  {isEn
                    ? `In-browser training (Round ${(rounds[0]?.roundNumber ?? 0) + 1})`
                    : `Huấn luyện cục bộ trên trình duyệt (Vòng ${(rounds[0]?.roundNumber ?? 0) + 1})`}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#525B50]">
                  {isEn
                    ? "Trains a compact CNN directly on your device using TensorFlow.js, saves the weights in IndexedDB, and immediately runs self-questioning inference to catch wrong labels or low-quality photos."
                    : "Chạy mạng CNN gọn nhẹ ngay trên trình duyệt bằng TensorFlow.js (không gửi ảnh ra ngoài), tự lưu trọng số vào máy và lập tức chạy suy luận tự hỏi để phát hiện ảnh sai/nhiễu."}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-[#525B50]">
                      {isEn ? "Epochs" : "Số lượt học (Epochs)"}
                    </span>
                    <select
                      disabled={isTraining}
                      value={epochs}
                      onChange={(e) => setEpochs(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#CFD6CE] bg-[#F5F7F5] px-2.5 py-2 text-xs font-semibold text-[#1F241E]"
                    >
                      <option value={6}>6 (rất nhanh)</option>
                      <option value={12}>12 (khuyến nghị)</option>
                      <option value={20}>20 (kỹ hơn)</option>
                      <option value={30}>30 (dữ liệu nhiều)</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-[#525B50]">
                      {isEn ? "Input image size" : "Kích thước ảnh vào"}
                    </span>
                    <select
                      disabled={isTraining}
                      value={imgSize}
                      onChange={(e) => setImgSize(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#CFD6CE] bg-[#F5F7F5] px-2.5 py-2 text-xs font-semibold text-[#1F241E]"
                    >
                      <option value={64}>64×64px (nhẹ máy yếu)</option>
                      <option value={96}>96×96px (cân bằng)</option>
                      <option value={128}>128×128px (chi tiết hơn)</option>
                    </select>
                  </label>
                </div>

                {savedModelMeta ? (
                  <div className="mt-3 rounded-lg bg-[#E7F1EA]/65 px-3 py-2 text-[11px] text-[#1B4B2C] tabular-nums">
                    {isEn
                      ? `Saved model: Round ${savedModelMeta.roundNumber} · ${savedModelMeta.imgSize}px · Train ${formatPercent(savedModelMeta.trainAcc)} / Val ${formatPercent(savedModelMeta.valAcc)}`
                      : `Mô hình đang lưu trên máy: Vòng ${savedModelMeta.roundNumber} · ${savedModelMeta.imgSize}px · Train ${formatPercent(savedModelMeta.trainAcc)} / Val ${formatPercent(savedModelMeta.valAcc)}`}
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {!isTraining ? (
                    <button
                      type="button"
                      disabled={activeImages.length < 3}
                      onClick={() => void handleStartTraining()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#24613A] px-4 text-xs font-semibold text-white hover:bg-[#1B4B2C] disabled:opacity-50"
                    >
                      <Play className="h-4 w-4" />
                      <span>
                        {isEn
                          ? "Start training & self-audit"
                          : "Bắt đầu huấn luyện & tự hỏi"}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        stopTrainRef.current = true;
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#A63A2B] px-4 text-xs font-semibold text-white hover:bg-[#8E3023]"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      <span>{isEn ? "Stop early" : "Dừng sớm"}</span>
                    </button>
                  )}

                  {activeImages.length < 3 ? (
                    <span className="text-[11px] text-[#8A3F06]">
                      {isEn
                        ? "Import at least 3 images in step 1 first."
                        : "Bạn cần nạp ít nhất 3 ảnh ở bước 1 trước nhé."}
                    </span>
                  ) : null}
                </div>

                {trainStatus ? (
                  <div className="mt-2.5 flex items-center gap-2 text-xs font-medium text-[#1B4B2C] tabular-nums">
                    {isTraining ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#24613A]" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#24613A]" />
                    )}
                    <span>{trainStatus}</span>
                  </div>
                ) : null}
                {trainError ? (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-[#FBEAE7] px-3 py-2 text-xs text-[#7A271C]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63A2B]" />
                    <span>{trainError}</span>
                  </div>
                ) : null}
              </div>

              <TrainingChart history={trainHistory} isEn={isEn} />

              <p className="px-1 text-[11px] leading-relaxed text-[#6B756A]">
                {isEn
                  ? "Tip: Browser training is ideal for rapid iteration and catching mislabeled photos. Export the clean ZIP in tab 4 anytime to train full MobileNetV2 on Colab/PyTorch."
                  : "Mẹo: Huấn luyện ngay trên trình duyệt giúp bạn lọc lỗi nhanh theo từng vòng; khi bộ ảnh đã sạch, bạn xuất gói ZIP ở mục 4 để train sâu bằng MobileNetV2 trên Colab."}
              </p>
            </div>
          ) : tab === "audit" ? (
            <div className="space-y-3.5">
              {/* Controls + rerun */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE2DB] bg-white p-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[#525B50]">
                    {isEn ? "Audit scope:" : "Phạm vi quét:"}
                  </span>
                  <select
                    value={auditScope}
                    onChange={(e) =>
                      setAuditScope(e.target.value as "val" | "all")
                    }
                    className="rounded-md border border-[#CFD6CE] bg-[#F5F7F5] px-2 py-1 text-xs font-semibold text-[#1F241E]"
                  >
                    <option value="val">
                      {isEn ? "Validation set only" : "Chỉ tập kiểm định (Val)"}
                    </option>
                    <option value="all">
                      {isEn ? "Entire dataset" : "Toàn bộ bộ ảnh"}
                    </option>
                  </select>
                </div>
                <button
                  type="button"
                  disabled={isAuditing || !savedModelMeta}
                  onClick={() => void handleRunAuditOnly()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#24613A] px-3 text-xs font-semibold text-white hover:bg-[#1B4B2C] disabled:opacity-50"
                >
                  {isAuditing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {auditProgress
                      ? `${auditProgress.done}/${auditProgress.total}`
                      : isEn
                        ? "Re-run self-audit"
                        : "Chạy lại tự suy luận"}
                  </span>
                </button>
              </div>

              {auditError ? (
                <div className="flex items-start gap-2 rounded-xl border border-[#E2B9B2] bg-[#FBEAE7] px-3 py-2.5 text-xs text-[#7A271C]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63A2B]" />
                  <span>{auditError}</span>
                </div>
              ) : null}

              {/* 3x3 Confusion matrix */}
              {auditConfusion && auditConfusion.total > 0 ? (
                <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                      {isEn
                        ? "Confusion matrix (actual × predicted)"
                        : "Ma trận nhầm lẫn (Nhãn gốc × Dự đoán)"}
                    </h3>
                    <span className="text-xs font-bold text-[#24613A] tabular-nums">
                      {formatPercent(auditConfusion.accuracy)} (
                      {auditConfusion.correct}/{auditConfusion.total})
                    </span>
                  </div>
                  <div className="mt-2.5 overflow-x-auto">
                    <table className="w-full min-w-[300px] border-collapse text-center text-[11px] tabular-nums">
                      <thead>
                        <tr className="text-[#525B50]">
                          <th className="p-1.5 text-left font-medium">
                            {isEn ? "Actual \\ Pred" : "Gốc \\ Đoán"}
                          </th>
                          {auditConfusion.classes.map((c) => (
                            <th key={c} className="p-1.5 font-semibold">
                              {isEn ? SHORT_CLASS_EN[c] : SHORT_CLASS_VI[c]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {auditConfusion.classes.map((actualCls, ri) => (
                          <tr key={actualCls} className="border-t border-[#F0F2F0]">
                            <td className="p-1.5 text-left font-semibold text-[#1F241E]">
                              {isEn
                                ? SHORT_CLASS_EN[actualCls]
                                : SHORT_CLASS_VI[actualCls]}
                            </td>
                            {auditConfusion.classes.map((predCls, ci) => {
                              const val = auditConfusion.matrix[ri]?.[ci] ?? 0;
                              const isDiag = ri === ci;
                              return (
                                <td
                                  key={predCls}
                                  className={`p-1.5 font-bold ${
                                    isDiag
                                      ? val > 0
                                        ? "bg-[#E7F1EA] text-[#1B4B2C]"
                                        : "text-[#6B756A]"
                                      : val > 0
                                        ? "bg-[#FBEAE7] text-[#7A271C]"
                                        : "text-[#6B756A]"
                                  }`}
                                >
                                  {val}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {/* Queue filters */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    {
                      id: "flagged",
                      label: isEn
                        ? `Needs review (${auditCounts.flagged})`
                        : `Cần hỏi (${auditCounts.flagged})`,
                    },
                    {
                      id: "suspected_label_noise",
                      label: isEn
                        ? `Label noise (${auditCounts.noise})`
                        : `Nghi sai nhãn (${auditCounts.noise})`,
                    },
                    {
                      id: "wrong_prediction",
                      label: isEn
                        ? `Wrong (${auditCounts.wrong})`
                        : `Dự đoán sai (${auditCounts.wrong})`,
                    },
                    {
                      id: "low_confidence",
                      label: isEn
                        ? `Low conf (${auditCounts.lowConf})`
                        : `Tự tin thấp (${auditCounts.lowConf})`,
                    },
                    {
                      id: "stem_mismatch",
                      label: isEn
                        ? `STEM mismatch (${auditCounts.stemMismatch})`
                        : `Lệch STEM (${auditCounts.stemMismatch})`,
                    },
                    {
                      id: "resolved",
                      label: isEn
                        ? `Resolved (${auditCounts.resolved})`
                        : `Đã xử lý (${auditCounts.resolved})`,
                    },
                  ] as Array<{ id: AuditFilter; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAuditFilter(item.id)}
                    className={`min-h-[34px] shrink-0 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                      auditFilter === item.id
                        ? "border-[#24613A] bg-[#24613A] text-white"
                        : "border-[#DCE2DB] bg-white text-[#525B50] hover:bg-[#E7F1EA]/70"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Self-questioning review cards */}
              <div className="space-y-2.5">
                {filteredAuditImages.length === 0 ? (
                  <div className="rounded-xl border border-[#DCE2DB] bg-white px-4 py-10 text-center text-xs text-[#6B756A]">
                    {!savedModelMeta
                      ? isEn
                        ? "Run a training round in step 2 (or import a ZIP with a bundled model) to generate the self-questioning review queue."
                        : "Bạn chạy một vòng huấn luyện ở bước 2 (hoặc nạp gói ZIP kèm mô hình) để tôi lập danh sách ảnh cần tự hỏi kiểm định nhé."
                      : isEn
                        ? "No photos in this review queue."
                        : "Không có ảnh nào trong mục kiểm định này."}
                  </div>
                ) : (
                  filteredAuditImages.map((img) => {
                    const predicted = img.lastPredictedLabel ?? img.label;
                    const conf = img.lastConfidence ?? 0;
                    const anomaly = classifyAnomalyFlags({
                      fileName: img.fileName,
                      label: img.label,
                      predictedLabel: predicted,
                      confidence: conf,
                      threshold,
                    });
                    const selectedReason =
                      reasonDrafts[img.id] ?? img.reviewReason ?? "wrong_label";
                    const reasonMap = isEn
                      ? TRAINING_ERROR_REASONS_EN
                      : TRAINING_ERROR_REASONS_VI;
                    const flagMap = isEn
                      ? TRAINING_FLAG_LABELS_EN
                      : TRAINING_FLAG_LABELS_VI;

                    return (
                      <div
                        key={img.id}
                        className="rounded-xl border border-[#DCE2DB] bg-white p-3"
                      >
                        <div className="flex gap-3">
                          <img
                            src={img.imageDataUrl}
                            alt={img.fileName}
                            className="h-20 w-20 shrink-0 rounded-lg bg-[#F0F2F0] object-cover"
                          />
                          <div className="min-w-0 flex-1 space-y-1 text-xs">
                            <div className="truncate font-mono font-bold text-[#1F241E]">
                              {img.fileName}
                            </div>
                            <div className="text-[#525B50]">
                              {isEn ? "Label: " : "Nhãn gốc: "}
                              <strong className="text-[#1F241E]">
                                {getLocalizedClassName(
                                  language,
                                  img.label,
                                  SHORT_CLASS_VI[img.label]
                                )}
                              </strong>
                            </div>
                            {img.lastPredictedLabel ? (
                              <div className="tabular-nums text-[#525B50]">
                                {isEn ? "Predicted: " : "Dự đoán: "}
                                <strong
                                  className={
                                    predicted === img.label
                                      ? "text-[#1B4B2C]"
                                      : "text-[#7A271C]"
                                  }
                                >
                                  {getLocalizedClassName(
                                    language,
                                    predicted,
                                    SHORT_CLASS_VI[predicted]
                                  )}{" "}
                                  ({formatPercent(conf)})
                                </strong>
                              </div>
                            ) : null}
                            {img.lastAiCheck ? (
                              <div className="tabular-nums text-[#24613A]">
                                {isEn ? "Cloud AI: " : "AI đối chiếu: "}
                                <strong>
                                  {getLocalizedClassName(
                                    language,
                                    img.lastAiCheck.label,
                                    SHORT_CLASS_VI[img.lastAiCheck.label]
                                  )}{" "}
                                  ({formatPercent(img.lastAiCheck.confidence)})
                                </strong>
                              </div>
                            ) : null}
                            <div className="flex flex-wrap gap-1 pt-0.5 text-[10px] font-semibold">
                              {img.labelSource === "chat_auto" ? (
                                <span className="rounded bg-[#E7F1EA] px-1.5 py-0.5 text-[#1B4B2C]">
                                  {isEn ? "From chat" : "Từ chat"}
                                </span>
                              ) : null}
                              {img.lastFlags && img.lastFlags.length > 0
                                ? img.lastFlags.map((fl) => (
                                    <span
                                      key={fl}
                                      className="rounded bg-[#FBF0DF] px-1.5 py-0.5 text-[#8A3F06]"
                                    >
                                      {flagMap[fl]}
                                    </span>
                                  ))
                                : null}
                            </div>
                          </div>
                        </div>

                        {/* Self-questioning diagnostic prompt */}
                        <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-[#F5F7F5] px-2.5 py-2 text-[11px] leading-relaxed text-[#1F241E]">
                          <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#24613A]" />
                          <span>
                            {isEn ? anomaly.questionEn : anomaly.questionVi}
                          </span>
                        </div>

                        {/* Decision controls */}
                        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <select
                            aria-label={
                              isEn ? "Reason note" : "Chọn nguyên nhân lỗi"
                            }
                            value={selectedReason}
                            onChange={(e) =>
                              setReasonDrafts((prev) => ({
                                ...prev,
                                [img.id]: e.target.value as TrainingErrorReason,
                              }))
                            }
                            className="min-h-[34px] rounded-lg border border-[#CFD6CE] bg-white px-2 text-[11px] text-[#1F241E]"
                          >
                            {Object.entries(reasonMap).map(([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ))}
                          </select>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void handleReviewDecision(img, "confirm")
                              }
                              className="inline-flex min-h-[32px] items-center rounded-lg border border-[#24613A] bg-white px-2.5 text-[11px] font-semibold text-[#24613A] hover:bg-[#E7F1EA]"
                            >
                              {isEn ? "Keep label" : "Giữ nhãn gốc"}
                            </button>
                            {predicted !== img.label ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleReviewDecision(
                                    img,
                                    "correct",
                                    predicted
                                  )
                                }
                                className="inline-flex min-h-[32px] items-center rounded-lg bg-[#24613A] px-2.5 text-[11px] font-semibold text-white hover:bg-[#1B4B2C]"
                              >
                                {isEn
                                  ? `Fix → ${SHORT_CLASS_EN[predicted]}`
                                  : `Sửa → ${SHORT_CLASS_VI[predicted]}`}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                void handleReviewDecision(img, "exclude")
                              }
                              className="inline-flex min-h-[32px] items-center rounded-lg border border-[#E2B9B2] bg-[#FBEAE7] px-2.5 text-[11px] font-semibold text-[#7A271C] hover:bg-[#F7DCD7]"
                            >
                              {isEn ? "Exclude" : "Loại ảnh lỗi"}
                            </button>
                            <button
                              type="button"
                              disabled={aiCheckingId === img.id}
                              onClick={() => void handleAiCrossCheck(img)}
                              title={
                                isEn
                                  ? "Ask cloud AI for a second opinion"
                                  : "Hỏi AI đối chiếu thêm"
                              }
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#DCE2DB] bg-[#F5F7F5] px-2 text-[11px] font-medium text-[#1F241E] hover:bg-[#E7F1EA] disabled:opacity-50"
                            >
                              {aiCheckingId === img.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3 text-[#24613A]" />
                              )}
                              <span>AI</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : tab === "rounds" ? (
            <div className="space-y-3.5">
              {/* Export portable standalone ZIP */}
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                  {isEn
                    ? "Portable standalone training pack"
                    : "Xuất gói dữ liệu di động cho web độc lập"}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#525B50]">
                  {isEn
                    ? "Downloads one ZIP containing class folders (images/choi_rong, healthy, khong_phai_la_nhan), dataset_manifest.json, CSV audit report, training round history, and optional TF.js weights. Drop it into any standalone copy of Nhãn Xanh to resume the loop automatically."
                    : "Tải về một tệp ZIP duy nhất gồm ảnh đã sắp lớp (choi_rong, healthy, khong_phai_la_nhan), dataset_manifest.json, báo cáo CSV, lịch sử vòng kiểm định và trọng số mô hình (nếu có). Thả tệp ZIP này vào bản web độc lập để nạp tự động và chạy tiếp vòng lặp."}
                </p>

                <label className="mt-2.5 flex items-center gap-2 text-xs text-[#1F241E]">
                  <input
                    type="checkbox"
                    checked={includeModelInZip}
                    onChange={(e) => setIncludeModelInZip(e.target.checked)}
                    className="h-4 w-4 accent-[#24613A]"
                  />
                  <span>
                    {isEn
                      ? "Bundle saved TF.js model weights (model/model.json + weights.bin)"
                      : "Đính kèm trọng số mô hình đã train (model/model.json + weights.bin)"}
                  </span>
                </label>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={images.length === 0}
                    onClick={() => void handleExportZip()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#24613A] px-3.5 text-xs font-semibold text-white hover:bg-[#1B4B2C] disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    <span>
                      {isEn
                        ? "Export portable ZIP"
                        : "Xuất gói ZIP di động"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={images.length === 0}
                    onClick={() => downloadTrainingAuditCsv(images)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DCE2DB] bg-white px-3.5 text-xs font-semibold text-[#1F241E] hover:bg-[#F5F7F5] disabled:opacity-50"
                  >
                    <Download className="h-4 w-4 text-[#24613A]" />
                    <span>
                      {isEn ? "Export audit CSV" : "Xuất báo cáo CSV"}
                    </span>
                  </button>

                  {!confirmClearAll ? (
                    <button
                      type="button"
                      disabled={images.length === 0 && rounds.length === 0}
                      onClick={() => setConfirmClearAll(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E2B9B2] bg-white px-3 text-xs font-medium text-[#A63A2B] hover:bg-[#FBEAE7] disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isEn ? "Clear dataset" : "Xóa dữ liệu"}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleClearDataset()}
                        className="inline-flex min-h-[40px] items-center rounded-lg bg-[#A63A2B] px-3 text-xs font-semibold text-white hover:bg-[#8E3023]"
                      >
                        {isEn ? "Confirm delete all" : "Xác nhận xóa hết"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="inline-flex min-h-[40px] items-center rounded-lg px-2.5 text-xs font-medium text-[#525B50] hover:bg-[#F0F2F0]"
                      >
                        {isEn ? "Cancel" : "Hủy"}
                      </button>
                    </div>
                  )}
                </div>

                {exportStatus ? (
                  <p className="mt-2.5 text-xs font-medium text-[#1B4B2C]">
                    {exportStatus}
                  </p>
                ) : null}
              </div>

              {/* Training round history */}
              <div className="rounded-xl border border-[#DCE2DB] bg-white p-3.5">
                <h3 className="text-xs font-bold text-[#1F241E] sm:text-sm">
                  {isEn
                    ? "Round history & improvement"
                    : "Lịch sử các vòng huấn luyện"}
                </h3>
                {rounds.length === 0 ? (
                  <p className="mt-2 text-xs text-[#6B756A]">
                    {isEn
                      ? "No training rounds completed yet."
                      : "Chưa có vòng huấn luyện nào hoàn tất."}
                  </p>
                ) : (
                  <div className="mt-2.5 divide-y divide-[#F0F2F0]">
                    {rounds.map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs tabular-nums"
                      >
                        <div>
                          <div className="font-bold text-[#1F241E]">
                            {isEn ? `Round ${r.roundNumber}` : `Vòng ${r.roundNumber}`}{" "}
                            <span className="font-normal text-[#6B756A]">
                              · {r.trainCount} train / {r.valCount} val ·{" "}
                              {r.epochs} ep · {r.imgSize}px
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#525B50]">
                            {isEn ? "Flagged:" : "Cần hỏi:"} {r.flaggedCount} ·{" "}
                            {isEn ? "Resolved:" : "Đã xử lý:"} {r.resolvedCount}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-bold text-[#24613A]">
                            {formatPercent(r.confusion.accuracy)}
                          </div>
                          {r.deltaVsPrevAcc !== null ? (
                            <div
                              className={`text-[11px] font-semibold ${
                                r.deltaVsPrevAcc >= 0
                                  ? "text-[#1B4B2C]"
                                  : "text-[#A63A2B]"
                              }`}
                            >
                              {r.deltaVsPrevAcc >= 0 ? "+" : ""}
                              {(r.deltaVsPrevAcc * 100).toFixed(1)}%
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <StemPanelContent
              language={language}
              progress={stemProgress}
              onUpdateBucket={onUpdateStemBucket}
              onResetProgress={onResetStemProgress}
              onSwitchToIngest={() => setTab("ingest")}
            />
          )}
        </div>
      </div>
    </div>
  );
}
