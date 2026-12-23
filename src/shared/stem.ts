import {
  STEM_CONDITIONS,
  STEM_PARTS,
  STEM_VARIETIES,
  parseStemFilename,
  type StemFileInfo,
  type StemLeafAge,
  type StemPartGuess,
  type StemVisualAnalysis,
} from "./longan.ts";

export type StemVarietyCode = "HC" | "DP" | "CV" | "MT" | "SN" | "T1";

export type StemBucketKey =
  | "k_la_non"
  | "k_la_banh_te"
  | "k_ngon_cay"
  | "cr_la"
  | "cr_choi"
  | "cr_toan_cay";

export interface StemBucketMeta {
  key: StemBucketKey;
  condition: "K" | "CR";
  labelVi: string;
  labelEn: string;
  shortVi: string;
  shortEn: string;
  target: number;
}

export const STEM_BUCKETS: readonly StemBucketMeta[] = [
  {
    key: "k_la_non",
    condition: "K",
    labelVi: "Lá non khỏe mạnh",
    labelEn: "Healthy young leaves",
    shortVi: "Lá non",
    shortEn: "Young leaf",
    target: 20,
  },
  {
    key: "k_la_banh_te",
    condition: "K",
    labelVi: "Lá bánh tẻ (giữa cành)",
    labelEn: "Healthy mature leaves",
    shortVi: "Bánh tẻ",
    shortEn: "Mature leaf",
    target: 20,
  },
  {
    key: "k_ngon_cay",
    condition: "K",
    labelVi: "Ngọn cây khỏe mạnh",
    labelEn: "Healthy shoot tips",
    shortVi: "Ngọn cây",
    shortEn: "Shoot tip",
    target: 10,
  },
  {
    key: "cr_la",
    condition: "CR",
    labelVi: "Lá bệnh chổi rồng",
    labelEn: "Witches' broom leaves",
    shortVi: "Lá CR",
    shortEn: "CR leaf",
    target: 20,
  },
  {
    key: "cr_choi",
    condition: "CR",
    labelVi: "Chồi bệnh chổi rồng",
    labelEn: "Witches' broom shoots",
    shortVi: "Chồi CR",
    shortEn: "CR shoot",
    target: 20,
  },
  {
    key: "cr_toan_cay",
    condition: "CR",
    labelVi: "Toàn cây bệnh chổi rồng",
    labelEn: "Whole tree (witches' broom)",
    shortVi: "Toàn cây",
    shortEn: "Whole tree",
    target: 10,
  },
] as const;

export const STEM_BUCKET_MAP: Record<StemBucketKey, StemBucketMeta> = {
  k_la_non: {
    key: "k_la_non",
    condition: "K",
    labelVi: "Lá non khỏe mạnh",
    labelEn: "Healthy young leaves",
    shortVi: "Lá non",
    shortEn: "Young leaf",
    target: 20,
  },
  k_la_banh_te: {
    key: "k_la_banh_te",
    condition: "K",
    labelVi: "Lá bánh tẻ (giữa cành)",
    labelEn: "Healthy mature leaves",
    shortVi: "Bánh tẻ",
    shortEn: "Mature leaf",
    target: 20,
  },
  k_ngon_cay: {
    key: "k_ngon_cay",
    condition: "K",
    labelVi: "Ngọn cây khỏe mạnh",
    labelEn: "Healthy shoot tips",
    shortVi: "Ngọn cây",
    shortEn: "Shoot tip",
    target: 10,
  },
  cr_la: {
    key: "cr_la",
    condition: "CR",
    labelVi: "Lá bệnh chổi rồng",
    labelEn: "Witches' broom leaves",
    shortVi: "Lá CR",
    shortEn: "CR leaf",
    target: 20,
  },
  cr_choi: {
    key: "cr_choi",
    condition: "CR",
    labelVi: "Chồi bệnh chổi rồng",
    labelEn: "Witches' broom shoots",
    shortVi: "Chồi CR",
    shortEn: "CR shoot",
    target: 20,
  },
  cr_toan_cay: {
    key: "cr_toan_cay",
    condition: "CR",
    labelVi: "Toàn cây bệnh chổi rồng",
    labelEn: "Whole tree (witches' broom)",
    shortVi: "Toàn cây",
    shortEn: "Whole tree",
    target: 10,
  },
};

export interface StemVarietyTrack {
  code: StemVarietyCode;
  order: number;
  name: string;
  targetK: number;
  targetCr: number;
  totalTarget: number;
  sttRangeK: string;
  sttRangeCr: string;
}

export const STEM_VARIETY_TRACKS: readonly StemVarietyTrack[] = [
  {
    code: "HC",
    order: 1,
    name: "Hương chi",
    targetK: 50,
    targetCr: 50,
    totalTarget: 100,
    sttRangeK: "0001–0050",
    sttRangeCr: "0051–0100",
  },
  {
    code: "DP",
    order: 2,
    name: "Đường phèn",
    targetK: 50,
    targetCr: 50,
    totalTarget: 100,
    sttRangeK: "0001–0050",
    sttRangeCr: "0051–0100",
  },
  {
    code: "CV",
    order: 3,
    name: "Cùi vân / cùi cổ",
    targetK: 50,
    targetCr: 50,
    totalTarget: 100,
    sttRangeK: "0001–0050",
    sttRangeCr: "0051–0100",
  },
  {
    code: "MT",
    order: 4,
    name: "Miền thiết",
    targetK: 50,
    targetCr: 50,
    totalTarget: 100,
    sttRangeK: "0001–0050",
    sttRangeCr: "0051–0100",
  },
  {
    code: "SN",
    order: 5,
    name: "Siêu ngọt",
    targetK: 50,
    targetCr: 50,
    totalTarget: 100,
    sttRangeK: "0001–0050",
    sttRangeCr: "0051–0100",
  },
  {
    code: "T1",
    order: 6,
    name: "Nhãn T1",
    targetK: 50,
    targetCr: 50,
    totalTarget: 100,
    sttRangeK: "0001–0050",
    sttRangeCr: "0051–0100",
  },
] as const;

export const STEM_PART_LABELS_VI: Record<StemPartGuess, string> = {
  LA: "Lá (LA)",
  CH: "Chồi / ngọn (CH)",
  HO: "Chùm hoa (HO)",
  TO: "Toàn cây (TO)",
  UNKNOWN: "Chưa rõ bộ phận",
};

export const STEM_PART_LABELS_EN: Record<StemPartGuess, string> = {
  LA: "Leaf (LA)",
  CH: "Shoot / tip (CH)",
  HO: "Flower cluster (HO)",
  TO: "Whole tree (TO)",
  UNKNOWN: "Unclear part",
};

export const STEM_LEAF_AGE_LABELS_VI: Record<StemLeafAge, string> = {
  la_non: "Lá non",
  la_banh_te: "Lá bánh tẻ (giữa cành)",
  khong_ap_dung: "Không áp dụng",
  khong_ro: "Chưa rõ tuổi lá",
};

export const STEM_LEAF_AGE_LABELS_EN: Record<StemLeafAge, string> = {
  la_non: "Young leaf",
  la_banh_te: "Mature leaf (mid-branch)",
  khong_ap_dung: "Not applicable",
  khong_ro: "Unclear leaf age",
};

export type StemVarietyCounts = Record<StemBucketKey, number>;
export type StemProgressState = Record<StemVarietyCode, StemVarietyCounts>;

export function createEmptyVarietyCounts(): StemVarietyCounts {
  return {
    k_la_non: 0,
    k_la_banh_te: 0,
    k_ngon_cay: 0,
    cr_la: 0,
    cr_choi: 0,
    cr_toan_cay: 0,
  };
}

export function isStemVarietyCode(value?: string): value is StemVarietyCode {
  if (!value) return false;
  const upper = value.toUpperCase();
  return STEM_VARIETY_TRACKS.some((v) => v.code === upper);
}

export function findVarietyTrack(varietyCode?: string): StemVarietyTrack | null {
  if (!varietyCode) return null;
  const code = varietyCode.toUpperCase();
  return STEM_VARIETY_TRACKS.find((v) => v.code === code) ?? null;
}

export function suggestStemBucket(
  conditionCode: "K" | "CR" | null,
  partCode: StemPartGuess,
  leafAge: StemLeafAge
): StemBucketKey | null {
  if (conditionCode === "K") {
    if (partCode === "CH") return "k_ngon_cay";
    if (partCode === "LA") {
      return leafAge === "la_banh_te" ? "k_la_banh_te" : "k_la_non";
    }
    return "k_la_non";
  }
  if (conditionCode === "CR") {
    if (partCode === "TO") return "cr_toan_cay";
    if (partCode === "CH") return "cr_choi";
    return "cr_la";
  }
  return null;
}

export function suggestStemFilename(params: {
  varietyCode?: string;
  predictedLabel: string;
  detectedPart?: StemPartGuess;
  sttNum?: number;
}): string {
  const variety =
    params.varietyCode && STEM_VARIETIES[params.varietyCode]
      ? params.varietyCode
      : "HC";
  const condition = params.predictedLabel === "choi_rong" ? "CR" : "K";
  const part =
    params.detectedPart && params.detectedPart !== "UNKNOWN"
      ? params.detectedPart
      : "LA";
  const defaultStt = condition === "CR" ? 51 : 1;
  const stt = String(
    Math.max(1, Math.min(100, Math.round(params.sttNum ?? defaultStt)))
  ).padStart(4, "0");
  return `${variety}_${condition}_${part}_${stt}.jpg`;
}

export interface StemComparisonSummary {
  status: "match" | "mismatch" | "partial" | "unnamed";
  stemInfo: StemFileInfo;
  varietyTrack: StemVarietyTrack | null;
  aiConditionCode: "K" | "CR" | null;
  aiPartCode: StemPartGuess;
  aiLeafAge: StemLeafAge;
  conditionMatch: boolean | null;
  partMatch: boolean | null;
  mismatches: string[];
  suggestedFilename: string;
  suggestedBucket: StemBucketKey | null;
}

export function compareStemFilenameWithVision(params: {
  fileName: string;
  predictedLabel: string;
  stemVisual?: StemVisualAnalysis;
  language?: "vi" | "en";
}): StemComparisonSummary {
  const isEn = params.language === "en";
  const stemInfo = parseStemFilename(params.fileName);
  const varietyTrack = stemInfo.valid
    ? findVarietyTrack(stemInfo.varietyCode)
    : null;

  const aiConditionCode: "K" | "CR" | null =
    params.predictedLabel === "healthy"
      ? "K"
      : params.predictedLabel === "choi_rong"
        ? "CR"
        : null;
  const aiPartCode: StemPartGuess = params.stemVisual?.detectedPart ?? "UNKNOWN";
  const aiLeafAge: StemLeafAge = params.stemVisual?.leafAge ?? "khong_ro";

  let conditionMatch: boolean | null = null;
  let partMatch: boolean | null = null;
  const mismatches: string[] = [];

  if (stemInfo.valid) {
    if (aiConditionCode && stemInfo.conditionCode) {
      conditionMatch = stemInfo.conditionCode === aiConditionCode;
      if (!conditionMatch) {
        mismatches.push(
          isEn
            ? `Filename marks condition ${stemInfo.conditionCode} (${STEM_CONDITIONS[stemInfo.conditionCode]}), while AI sees ${aiConditionCode} (${STEM_CONDITIONS[aiConditionCode]}).`
            : `Tên tệp ghi tình trạng ${stemInfo.conditionCode} (${STEM_CONDITIONS[stemInfo.conditionCode]}), nhưng AI nhận diện nghiêng về ${aiConditionCode} (${STEM_CONDITIONS[aiConditionCode]}).`
        );
      }
    } else if (
      params.predictedLabel === "khong_phai_la_nhan" &&
      stemInfo.partCode !== "HO" &&
      stemInfo.partCode !== "TO"
    ) {
      conditionMatch = false;
      mismatches.push(
        isEn
          ? "AI did not recognize a clear longan leaf in this photo. Please double-check the image."
          : "AI chưa nhận ra rõ lá nhãn trong ảnh này. Bạn kiểm tra lại ảnh giúp tôi nhé."
      );
    }

    if (aiPartCode !== "UNKNOWN" && stemInfo.partCode) {
      partMatch = stemInfo.partCode === aiPartCode;
      if (!partMatch) {
        mismatches.push(
          isEn
            ? `Filename marks part ${stemInfo.partCode} (${STEM_PARTS[stemInfo.partCode]}), while AI sees ${aiPartCode} (${STEM_PARTS[aiPartCode]}).`
            : `Tên tệp ghi bộ phận ${stemInfo.partCode} (${STEM_PARTS[stemInfo.partCode]}), nhưng AI nhìn thấy ${aiPartCode} (${STEM_PARTS[aiPartCode]}).`
        );
      }
    }
  }

  let status: StemComparisonSummary["status"] = "unnamed";
  if (stemInfo.valid) {
    if (mismatches.length > 0) {
      status = "mismatch";
    } else if (conditionMatch === true && partMatch === true) {
      status = "match";
    } else {
      status = "partial";
    }
  }

  const effectiveCondition: "K" | "CR" | null =
    (stemInfo.valid &&
    (stemInfo.conditionCode === "K" || stemInfo.conditionCode === "CR")
      ? stemInfo.conditionCode
      : null) ?? aiConditionCode;
  const effectivePart: StemPartGuess =
    aiPartCode !== "UNKNOWN"
      ? aiPartCode
      : stemInfo.valid &&
          (stemInfo.partCode === "LA" ||
            stemInfo.partCode === "CH" ||
            stemInfo.partCode === "HO" ||
            stemInfo.partCode === "TO")
        ? stemInfo.partCode
        : "LA";

  const suggestedBucket = suggestStemBucket(
    effectiveCondition,
    effectivePart,
    aiLeafAge
  );
  const suggestedFilename = suggestStemFilename({
    varietyCode: stemInfo.varietyCode || varietyTrack?.code,
    predictedLabel: params.predictedLabel,
    detectedPart: aiPartCode !== "UNKNOWN" ? aiPartCode : undefined,
    sttNum: effectiveCondition === "CR" ? 51 : 1,
  });

  return {
    status,
    stemInfo,
    varietyTrack,
    aiConditionCode,
    aiPartCode,
    aiLeafAge,
    conditionMatch,
    partMatch,
    mismatches,
    suggestedFilename,
    suggestedBucket,
  };
}

export function buildStemPromptReference(language: "vi" | "en"): string {
  const varietyList = STEM_VARIETY_TRACKS.map(
    (v) => `${v.code} = ${v.name}`
  ).join(", ");

  if (language === "en") {
    return (
      `Anonymous STEM dataset coding guide (no personal names stored):\n` +
      `- 6 variety codes: ${varietyList}.\n` +
      `- Condition codes: K=Healthy (STT 0001–0050), CR=Witches' broom (STT 0051–0100).\n` +
      `- Plant part codes: LA=Leaf, CH=Shoot/tip, HO=Flower cluster, TO=Whole tree.\n` +
      `- Filename rule: Variety_Condition_Part_STT.jpg (e.g., HC_CR_HO_0001.jpg, DP_K_LA_0025.jpg).\n` +
      `- Target per variety: 50 healthy (20 young leaves + 20 mature mid-branch leaves + 10 shoot tips) and 50 witches' broom (20 leaves + 20 shoots + 10 whole trees) — 600 photos total.\n` +
      `- The app supports bulk ZIP/folder/multi-image upload, local TensorFlow.js training rounds, self-questioning error verification, and portable ZIP export for standalone web reuse.`
    );
  }

  return (
    `Quy chuẩn mã hóa dữ liệu STEM dùng chung (ẩn danh, không lưu tên cá nhân):\n` +
    `- 6 mã giống nhãn (2 chữ): ${varietyList}.\n` +
    `- Mã tình trạng: K = Khỏe mạnh (STT 0001–0050), CR = Bệnh chổi rồng (STT 0051–0100).\n` +
    `- Mã bộ phận chụp: LA = Lá, CH = Chồi/ngọn, HO = Chùm hoa, TO = Toàn cây.\n` +
    `- Quy tắc đặt tên tệp: Giống_TìnhTrạng_BộPhận_STT.jpg (ví dụ: HC_CR_HO_0001.jpg, DP_K_LA_0025.jpg).\n` +
    `- Chỉ tiêu mỗi giống: 50 ảnh khỏe mạnh (20 lá non + 20 lá bánh tẻ ở giữa cành + 10 ngọn cây) và 50 ảnh bệnh chổi rồng (20 lá + 20 chồi + 10 toàn cây) — tổng cộng 600 ảnh.\n` +
    `- Ứng dụng hỗ trợ nạp tệp lớn (ZIP, thư mục, chọn nhiều ảnh), huấn luyện cục bộ trên trình duyệt, suy luận tự hỏi kiểm định đúng/sai và xuất gói ZIP di động để nạp sang web độc lập.`
  );
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildStemProgressCsv(progress: StemProgressState): string {
  const headers = [
    "stt",
    "ma_giong",
    "ten_giong",
    "k_la_non_20",
    "k_la_banh_te_20",
    "k_ngon_cay_10",
    "tong_khoe_50",
    "cr_la_20",
    "cr_choi_20",
    "cr_toan_cay_10",
    "tong_choi_rong_50",
    "tong_cong_100",
  ];

  const rows = STEM_VARIETY_TRACKS.map((variety) => {
    const c = progress[variety.code] ?? createEmptyVarietyCounts();
    const totalK = c.k_la_non + c.k_la_banh_te + c.k_ngon_cay;
    const totalCr = c.cr_la + c.cr_choi + c.cr_toan_cay;
    return [
      variety.order,
      variety.code,
      variety.name,
      c.k_la_non,
      c.k_la_banh_te,
      c.k_ngon_cay,
      totalK,
      c.cr_la,
      c.cr_choi,
      c.cr_toan_cay,
      totalCr,
      totalK + totalCr,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  return "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
}
