import {
  ACTIVE_CLASSES,
  parseStemFilename,
  type ActiveClassKey,
} from "./longan.ts";
import { findVarietyTrack, type StemVarietyCode } from "./stem.ts";

export type TrainingSplit = "train" | "val";
export type TrainingLabelSource =
  | "manifest"
  | "folder"
  | "stem"
  | "manual"
  | "chat_auto";
export type TrainingReviewStatus =
  | "pending"
  | "confirmed"
  | "corrected"
  | "excluded";

export type TrainingErrorReason =
  | "blurry"
  | "lighting"
  | "too_far"
  | "other_symptom"
  | "wrong_label"
  | "not_longan";

export type TrainingAnomalyFlag =
  | "wrong_prediction"
  | "low_confidence"
  | "suspected_label_noise"
  | "stem_mismatch";

export interface TrainingImageMeta {
  id: string;
  fileName: string;
  relativePath: string;
  contentHash: string;
  sizeBytes: number;
  label: ActiveClassKey;
  originalLabel: ActiveClassKey;
  split: TrainingSplit;
  labelSource: TrainingLabelSource;
  varietyCode?: StemVarietyCode;
  partCode?: string;
  stemValid: boolean;
  reviewStatus: TrainingReviewStatus;
  reviewReason?: TrainingErrorReason;
  reviewNote?: string;
  lastPredictedLabel?: ActiveClassKey;
  lastConfidence?: number;
  lastProbs?: Record<ActiveClassKey, number>;
  lastFlags?: TrainingAnomalyFlag[];
  lastAiCheck?: {
    label: ActiveClassKey;
    confidence: number;
    checkedAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TrainingEpochPoint {
  epoch: number;
  loss: number;
  acc: number;
  valLoss?: number;
  valAcc?: number;
}

export interface PerClassMetric {
  label: ActiveClassKey;
  support: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface ConfusionSummary {
  classes: readonly ActiveClassKey[];
  matrix: number[][]; // matrix[actualIdx][predictedIdx]
  total: number;
  correct: number;
  accuracy: number;
  perClass: PerClassMetric[];
}

export interface TrainingRoundSnapshot {
  id: string;
  roundNumber: number;
  createdAt: string;
  imgSize: number;
  epochs: number;
  valRatio: number;
  threshold: number;
  trainCount: number;
  valCount: number;
  finalTrainAcc: number;
  finalValAcc: number;
  finalTrainLoss: number;
  finalValLoss: number;
  history: TrainingEpochPoint[];
  confusion: ConfusionSummary;
  flaggedCount: number;
  resolvedCount: number;
  deltaVsPrevAcc: number | null;
}

export const TRAINING_ERROR_REASONS_VI: Record<TrainingErrorReason, string> = {
  blurry: "Ảnh mờ / rung tay",
  lighting: "Thiếu sáng / ngược sáng",
  too_far: "Chụp quá xa, khó thấy lá",
  other_symptom: "Có dấu hiệu bệnh/dinh dưỡng khác",
  wrong_label: "Gán nhầm nhãn thư mục gốc",
  not_longan: "Không phải lá nhãn",
};

export const TRAINING_ERROR_REASONS_EN: Record<TrainingErrorReason, string> = {
  blurry: "Blurry / shaky photo",
  lighting: "Low light / backlit",
  too_far: "Too far to see leaf clearly",
  other_symptom: "Other symptom or nutrient issue",
  wrong_label: "Mislabeled source folder",
  not_longan: "Not a longan leaf",
};

export const TRAINING_FLAG_LABELS_VI: Record<TrainingAnomalyFlag, string> = {
  wrong_prediction: "Dự đoán sai nhãn",
  low_confidence: "Độ tự tin thấp",
  suspected_label_noise: "Nghi gán nhầm nhãn gốc",
  stem_mismatch: "Lệch mã tên tệp STEM",
};

export const TRAINING_FLAG_LABELS_EN: Record<TrainingAnomalyFlag, string> = {
  wrong_prediction: "Predicted mismatch",
  low_confidence: "Low confidence",
  suspected_label_noise: "Suspected label noise",
  stem_mismatch: "STEM filename mismatch",
};

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function matchFolderLabel(folderSegment: string): ActiveClassKey | null {
  const token = normalizeToken(folderSegment);
  if (!token) return null;

  // Check reject / non-leaf first so phrases like "khong_phai_la_nhan" don't hit "nhan"
  if (
    token === "khong_phai_la_nhan" ||
    token.includes("khong_phai") ||
    token.includes("not_leaf") ||
    token.includes("not_longan") ||
    token.includes("non_leaf") ||
    token === "loai" ||
    token === "other" ||
    token === "khac" ||
    token === "noise" ||
    token === "reject" ||
    token === "background" ||
    token === "unknown" ||
    token === "excluded"
  ) {
    return "khong_phai_la_nhan";
  }

  if (
    token === "choi_rong" ||
    token.includes("choi_rong") ||
    token.includes("witches") ||
    token.includes("broom") ||
    token === "cr" ||
    token.startsWith("cr_") ||
    token.endsWith("_cr") ||
    token.includes("benh_choi") ||
    token === "disease" ||
    token === "diseased" ||
    token === "infected" ||
    token === "benh"
  ) {
    return "choi_rong";
  }

  if (
    token === "healthy" ||
    token.includes("healthy") ||
    token.includes("khoe") ||
    token.includes("normal") ||
    token === "k" ||
    token.startsWith("k_") ||
    token.endsWith("_k") ||
    token.includes("binh_thuong")
  ) {
    return "healthy";
  }

  return null;
}

export function inferClassFromPath(
  relativePath: string,
  fallbackLabel: ActiveClassKey = "healthy"
): {
  label: ActiveClassKey;
  labelSource: TrainingLabelSource;
  stemValid: boolean;
  varietyCode?: StemVarietyCode;
  partCode?: string;
} {
  const cleanPath = relativePath.replace(/\\/g, "/");
  const segments = cleanPath.split("/").filter(Boolean);
  const fileName = segments[segments.length - 1] ?? cleanPath;
  const folderSegments = segments.slice(0, -1).reverse(); // nearest parent folder first

  const stem = parseStemFilename(fileName);
  const varietyTrack = stem.valid ? findVarietyTrack(stem.varietyCode) : null;

  // 1. Check STEM filename first if explicitly valid (HC_CR_LA_0055.jpg)
  if (stem.valid && (stem.conditionCode === "CR" || stem.conditionCode === "K")) {
    return {
      label: stem.conditionCode === "CR" ? "choi_rong" : "healthy",
      labelSource: "stem",
      stemValid: true,
      varietyCode: varietyTrack?.code,
      partCode: stem.partCode,
    };
  }

  // 2. Otherwise inspect parent folder names (from innermost to outermost)
  for (const seg of folderSegments) {
    const matched = matchFolderLabel(seg);
    if (matched) {
      return {
        label: matched,
        labelSource: "folder",
        stemValid: stem.valid,
        varietyCode: varietyTrack?.code,
        partCode: stem.partCode,
      };
    }
  }

  // 3. Finally try hints in the filename itself (e.g. choi_rong_01.jpg)
  const fileStemName = fileName.replace(/\.[^.]+$/, "");
  const nameHint = matchFolderLabel(fileStemName);
  if (nameHint) {
    return {
      label: nameHint,
      labelSource: "folder",
      stemValid: stem.valid,
      varietyCode: varietyTrack?.code,
      partCode: stem.partCode,
    };
  }

  return {
    label: fallbackLabel,
    labelSource: "manual",
    stemValid: stem.valid,
    varietyCode: varietyTrack?.code,
    partCode: stem.partCode,
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function assignStratifiedSplits<T extends { label: ActiveClassKey }>(
  items: T[],
  valRatio = 0.2,
  seed = 20261223
): Array<T & { split: TrainingSplit }> {
  const ratio = Math.max(0.1, Math.min(0.4, valRatio));
  const rng = mulberry32(seed);

  const grouped = new Map<ActiveClassKey, number[]>();
  for (const cls of ACTIVE_CLASSES) grouped.set(cls, []);
  items.forEach((item, idx) => {
    grouped.get(item.label)?.push(idx);
  });

  const valIndices = new Set<number>();
  for (const cls of ACTIVE_CLASSES) {
    const indices = [...(grouped.get(cls) ?? [])];
    // Deterministic Fisher-Yates shuffle
    for (let i = indices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = indices[i]!;
      indices[i] = indices[j]!;
      indices[j] = tmp;
    }
    if (indices.length >= 2) {
      const count = Math.max(
        1,
        Math.min(indices.length - 1, Math.round(indices.length * ratio))
      );
      for (let i = 0; i < count; i += 1) {
        const picked = indices[i];
        if (picked !== undefined) valIndices.add(picked);
      }
    }
  }

  return items.map((item, idx) => ({
    ...item,
    split: valIndices.has(idx) ? "val" : "train",
  }));
}

export function computeConfusionAndMetrics(
  samples: Array<{ actual: ActiveClassKey; predicted: ActiveClassKey }>
): ConfusionSummary {
  const classes = ACTIVE_CLASSES;
  const matrix: number[][] = classes.map(() => classes.map(() => 0));
  let correct = 0;

  for (const s of samples) {
    const ai = classes.indexOf(s.actual);
    const pi = classes.indexOf(s.predicted);
    if (ai >= 0 && pi >= 0) {
      const row = matrix[ai];
      if (row) row[pi] = (row[pi] ?? 0) + 1;
      if (ai === pi) correct += 1;
    }
  }

  const perClass: PerClassMetric[] = classes.map((label, i) => {
    const row = matrix[i] ?? [];
    const tp = row[i] ?? 0;
    const support = row.reduce((a, b) => a + b, 0);
    const predictedTotal = matrix.reduce((sum, r) => sum + (r[i] ?? 0), 0);
    const precision = predictedTotal > 0 ? tp / predictedTotal : 0;
    const recall = support > 0 ? tp / support : 0;
    const f1 =
      precision + recall > 0
        ? (2 * precision * recall) / (precision + recall)
        : 0;
    return {
      label,
      support,
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1: Number(f1.toFixed(4)),
    };
  });

  const total = samples.length;
  return {
    classes,
    matrix,
    total,
    correct,
    accuracy: total > 0 ? Number((correct / total).toFixed(4)) : 0,
    perClass,
  };
}

export function classifyAnomalyFlags(params: {
  fileName: string;
  label: ActiveClassKey;
  predictedLabel: ActiveClassKey;
  confidence: number;
  threshold: number;
}): {
  flags: TrainingAnomalyFlag[];
  priority: number;
  questionVi: string;
  questionEn: string;
} {
  const flags: TrainingAnomalyFlag[] = [];
  const { fileName, label, predictedLabel, confidence, threshold } = params;

  const isWrong = predictedLabel !== label;
  const isLowConf = confidence < threshold;
  const isNoise = isWrong && confidence >= 0.85;

  if (isNoise) flags.push("suspected_label_noise");
  if (isWrong) flags.push("wrong_prediction");
  if (isLowConf) flags.push("low_confidence");

  const stem = parseStemFilename(fileName);
  if (stem.valid) {
    const stemExpected: ActiveClassKey | null =
      stem.conditionCode === "CR"
        ? "choi_rong"
        : stem.conditionCode === "K"
          ? "healthy"
          : null;
    if (stemExpected && stemExpected !== predictedLabel) {
      flags.push("stem_mismatch");
    }
  }

  let priority = 0;
  if (isNoise) priority = 4;
  else if (isWrong) priority = 3;
  else if (flags.includes("stem_mismatch")) priority = 2;
  else if (isLowConf) priority = 1;

  const questionVi = isNoise
    ? "Mô hình khá tự tin khác hẳn nhãn gốc — bạn kiểm tra xem ảnh có bị xếp nhầm thư mục không?"
    : isWrong
      ? "Dự đoán chưa khớp nhãn gốc — do ảnh mờ/thiếu sáng, bệnh khác, hay cần đổi nhãn lại?"
      : flags.includes("stem_mismatch")
        ? "Tên tệp STEM lệch với dự đoán — bạn xác nhận lại nội dung ảnh giúp tôi nhé."
        : isLowConf
          ? "Độ tự tin còn thấp — ảnh có đủ rõ lá/chồi nhãn hay cần thay bằng góc chụp gần hơn?"
          : "Dự đoán khớp nhãn gốc với độ tự tin tốt.";

  const questionEn = isNoise
    ? "The model is strongly confident against the folder label — could this photo be mislabeled?"
    : isWrong
      ? "Prediction disagrees with the label — is it blur/lighting, another symptom, or a wrong label?"
      : flags.includes("stem_mismatch")
        ? "STEM filename disagrees with the prediction — please confirm what the photo shows."
        : isLowConf
          ? "Confidence is low — is the leaf clear enough or should it be retaken closer?"
          : "Prediction matches the label with solid confidence.";

  return { flags, priority, questionVi, questionEn };
}

export interface PortableTrainingManifest {
  schema: "nhan-xanh-training-pack-v1";
  exportedAt: string;
  totalImages: number;
  includedImages: number;
  excludedImages: number;
  hasBundledModel: boolean;
  items: Array<
    TrainingImageMeta & {
      zipPath: string;
    }
  >;
  rounds: TrainingRoundSnapshot[];
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTrainingManifestCsv(items: TrainingImageMeta[]): string {
  const headers = [
    "id",
    "ten_tep",
    "duong_dan_goc",
    "nhan_hien_tai",
    "nhan_goc",
    "nguon_nhan",
    "tap_du_lieu",
    "ma_giong",
    "ma_bo_phan",
    "trang_thai_kiem_dinh",
    "ly_do_loi",
    "ghi_chu",
    "du_doan_moi_nhat",
    "do_tu_tin",
    "canh_bao",
    "cap_nhat",
  ];

  const rows = items.map((item) =>
    [
      item.id,
      item.fileName,
      item.relativePath,
      item.label,
      item.originalLabel,
      item.labelSource,
      item.split,
      item.varietyCode ?? "",
      item.partCode ?? "",
      item.reviewStatus,
      item.reviewReason ?? "",
      item.reviewNote ?? "",
      item.lastPredictedLabel ?? "",
      item.lastConfidence !== undefined
        ? `${Math.round(item.lastConfidence * 100)}%`
        : "",
      (item.lastFlags ?? []).join("|"),
      item.updatedAt,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
}
