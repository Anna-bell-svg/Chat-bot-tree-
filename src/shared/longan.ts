export const REJECT_CLASS = "khong_phai_la_nhan";
export const DEFAULT_CONF_THRESHOLD = 0.7;
export const CALIB_TARGET_ACC = 0.95;
export const CALIB_MIN_COVERAGE = 0.5;

// Thứ tự bảng chữ cái khớp ImageFolder và ACTIVE_CLASSES trong longan_ai.py / stem_data.py
export const ACTIVE_CLASSES = [
  "choi_rong",
  "healthy",
  "khong_phai_la_nhan",
] as const;

export type ActiveClassKey = (typeof ACTIVE_CLASSES)[number];
export type ScreeningStatus = "ok" | "uncertain" | "not_leaf";
export type EngineMode = "auto" | "local" | "cloud";
export type PredictionSource = "mobilenet_tfjs" | "cloud_ai";
export type FollowUpAnswer = "yes" | "no" | "unknown";
export type FollowUpAction = "conclude" | "request_photo" | "escalate";

export type FollowUpQuestionId =
  | "la_non_chum"
  | "choi_bien_dang"
  | "trieu_chung_khac"
  | "da_kiem_tra";

export interface FollowUpQuestion {
  id: FollowUpQuestionId;
  prompt: string;
  hint: string;
}

export const FOLLOWUP_QUESTIONS: FollowUpQuestion[] = [
  {
    id: "la_non_chum",
    prompt: "Lá non có bị xoăn nhỏ và tụ thành chùm dày như bó chổi không?",
    hint: "Đây là dấu hiệu dễ nhận ra nhất của bệnh chổi rồng.",
  },
  {
    id: "choi_bien_dang",
    prompt: "Đầu chồi hoặc nhánh non có bị ngắn lại, mọc chụm bất thường không?",
    hint: "Bạn nhìn thêm các chồi ngay cạnh lá vừa chụp.",
  },
  {
    id: "trieu_chung_khac",
    prompt: "Có thấy dấu hiệu lạ khác như đốm nâu, phấn trắng hay cháy mép lá không?",
    hint: "Nếu có dấu hiệu khác, nên nhờ cán bộ khuyến nông xem trực tiếp.",
  },
  {
    id: "da_kiem_tra",
    prompt: "Cây này đã có cán bộ khuyến nông hoặc người có kinh nghiệm xem trực tiếp chưa?",
    hint: "Nên kiểm tra lại thực tế trước khi cắt tỉa hoặc xử lý vườn.",
  },
];

export type FollowUpAnswers = Partial<Record<FollowUpQuestionId, FollowUpAnswer>>;

export interface DiseaseEntry {
  key: ActiveClassKey;
  name: string;
  code: string;
  advice: string;
  symptoms: string[];
  prevention: string;
}

// Khớp DISEASE_INFO và ACTIVE_CLASSES từ bản chỉnh sửa longan_ai.py
export const DISEASE_INFO: Record<ActiveClassKey, DiseaseEntry> = {
  choi_rong: {
    key: "choi_rong",
    name: "Nghi bệnh chổi rồng",
    code: "CR",
    advice:
      "Lá có dấu hiệu nghi bệnh chổi rồng. Bạn nên đánh dấu cây và báo cán bộ khuyến nông xem trực tiếp trước khi cắt tỉa hay phun thuốc.",
    symptoms: [
      "Lá non nhỏ, hẹp, nhăn nheo và xoăn lại bất thường.",
      "Các lá và chồi non mọc chụm dày đặc ở đầu cành giống bó chổi.",
      "Màu lá thường vàng xanh nhạt, cây sinh trưởng chậm.",
    ],
    prevention:
      "Đánh dấu cây nghi bệnh, nhờ cán bộ khuyến nông xác nhận trước khi xử lý để tránh lây lan.",
  },
  healthy: {
    key: "healthy",
    name: "Lá khỏe mạnh",
    code: "K",
    advice:
      "Lá nhãn nhìn khỏe mạnh. Bạn tiếp tục chăm sóc bình thường và theo dõi thêm các đợt chồi non mới.",
    symptoms: [
      "Phiến lá xanh đều, gân lá nổi rõ, độ mở lá tự nhiên.",
      "Không có hiện tượng xoăn nhỏ tụ chùm hay biến dạng chồi non.",
    ],
    prevention:
      "Thăm vườn định kỳ, chú ý quan sát sớm những chồi non vừa nhú.",
  },
  khong_phai_la_nhan: {
    key: "khong_phai_la_nhan",
    name: "Không phải lá nhãn",
    code: "LOẠI",
    advice:
      "Ảnh chưa rõ hoặc không phải lá nhãn. Bạn vui lòng chụp lại gần một chiếc lá hoặc chồi nhãn đủ sáng nhé.",
    symptoms: [
      "Ảnh đang chụp quả, vật dụng, bàn tay, nền đất hoặc loại cây khác.",
      "Hoặc ảnh chụp hơi xa, bị mờ nhòe nên khó nhìn rõ lá nhãn.",
    ],
    prevention:
      "Đưa máy lại gần hơn để lá hoặc chồi nhãn nằm gọn ở giữa khung hình.",
  },
};

export const LEGACY_LABEL_NAMES: Record<string, string> = {
  suong_mai: "Nghi bệnh sương mai",
  than_thu: "Nghi bệnh thán thư",
  dom_la: "Nghi bệnh đốm lá",
  thieu_nito: "Nghi thiếu nitơ",
  thieu_bo: "Nghi thiếu bo",
  thieu_kali: "Nghi thiếu kali",
};

export function getClassName(key: string): string {
  if (isActiveClassKey(key)) {
    return DISEASE_INFO[key].name;
  }
  return LEGACY_LABEL_NAMES[key] || key;
}

export function isActiveClassKey(value: string): value is ActiveClassKey {
  return (ACTIVE_CLASSES as readonly string[]).includes(value);
}

// Quy chuẩn đặt tên và mã hóa STEM tháng 12/2026
export const STEM_VARIETIES: Record<string, string> = {
  HC: "Hương chi",
  DP: "Đường phèn",
  CV: "Cùi vân / cùi cổ",
  MT: "Miền thiết",
  SN: "Siêu ngọt",
  T1: "Nhãn T1",
};

export const STEM_CONDITIONS: Record<string, string> = {
  K: "Khỏe mạnh",
  CR: "Bệnh chổi rồng",
};

export const STEM_PARTS: Record<string, string> = {
  LA: "Lá",
  CH: "Chồi / ngọn",
  HO: "Chùm hoa",
  TO: "Toàn cây",
};

export const STEM_ASSIGNMENT_SUMMARY = [
  "Mỗi giống chụp 50 ảnh khỏe mạnh (20 lá non + 20 lá bánh tẻ + 10 ngọn cây).",
  "Mỗi giống chụp 50 ảnh bệnh chổi rồng (20 lá + 20 chồi + 10 toàn cây).",
  "Tối thiểu 50% ảnh chụp thực địa tại vườn nhãn địa phương; tối đa 50% sưu tầm có nguồn.",
  "Bắt buộc kiểm tra xác thực 2 người trước khi đưa vào huấn luyện mô hình.",
];

export interface StemFileInfo {
  valid: boolean;
  varietyCode?: string;
  varietyName?: string;
  conditionCode?: string;
  conditionName?: string;
  partCode?: string;
  partName?: string;
  stt?: string;
  warnings: string[];
  reason?: string;
}

const STEM_FILENAME_RE =
  /^([A-Z0-9]+)_([A-Z]+)_([A-Z]+)_(\d{4})\.(jpg|jpeg|png|webp)$/i;

export function parseStemFilename(filename: string): StemFileInfo {
  const base = filename.split(/[/\\]/).pop() || filename;
  const match = STEM_FILENAME_RE.exec(base.trim());
  if (
    !match ||
    match[1] === undefined ||
    match[2] === undefined ||
    match[3] === undefined ||
    match[4] === undefined
  ) {
    return {
      valid: false,
      warnings: [],
      reason:
        "Tên tệp chưa theo mẫu Giống_TìnhTrạng_BộPhận_STT.jpg (ví dụ: DP_K_LA_0025.jpg).",
    };
  }

  const varietyCode = match[1].toUpperCase();
  const conditionCode = match[2].toUpperCase();
  const partCode = match[3].toUpperCase();
  const stt = match[4];
  const sttNum = Number(stt);

  const varietyName = STEM_VARIETIES[varietyCode];
  const conditionName = STEM_CONDITIONS[conditionCode];
  const partName = STEM_PARTS[partCode];

  if (!varietyName || !conditionName || !partName) {
    return {
      valid: false,
      warnings: [],
      reason:
        "Mã giống, tình trạng hoặc bộ phận không nằm trong bảng quy chuẩn STEM.",
    };
  }

  const warnings: string[] = [];
  if (sttNum < 1 || sttNum > 100) {
    warnings.push(`STT ${stt} nằm ngoài khoảng 0001–0100 của bảng nhiệm vụ.`);
  }
  if (conditionCode === "K" && sttNum > 50) {
    warnings.push(
      `STT ${stt} thường dành cho CR (0051–0100); cần xác nhận lại theo nhóm phân công.`
    );
  }
  if (conditionCode === "CR" && sttNum <= 50) {
    warnings.push(
      `STT ${stt} thường dành cho K (0001–0050); cần xác nhận lại theo nhóm phân công.`
    );
  }
  if (partCode !== "LA") {
    warnings.push(
      `Bộ phận ${partCode} (${partName}) được kiểm tra dữ liệu nhưng mô hình lá chỉ huấn luyện trên ảnh LA.`
    );
  }

  return {
    valid: true,
    varietyCode,
    varietyName,
    conditionCode,
    conditionName,
    partCode,
    partName,
    stt,
    warnings,
  };
}

export interface TopPrediction {
  label: string;
  name: string;
  probability: number;
}

export interface FollowUpEvaluation {
  posterior: Record<ActiveClassKey, number>;
  topLabel: ActiveClassKey;
  topProbability: number;
  action: FollowUpAction;
  actionTitle: string;
  actionSummary: string;
  answeredCount: number;
}

export interface CrossCheckResult {
  label: string;
  name: string;
  confidence: number;
  status: ScreeningStatus;
  observations: string[];
  checkedAt: string;
}

export type StemPartGuess = "LA" | "CH" | "HO" | "TO" | "UNKNOWN";
export type StemLeafAge = "la_non" | "la_banh_te" | "khong_ap_dung" | "khong_ro";

export interface StemVisualAnalysis {
  detectedPart: StemPartGuess;
  leafAge: StemLeafAge;
  note: string;
}

export interface ScanResult {
  id: string;
  createdAt: string;
  imageThumb: string;
  fileName: string;
  label: string;
  name: string;
  confidence: number;
  status: ScreeningStatus;
  message: string;
  observations: string[];
  top3: TopPrediction[];
  probs?: Partial<Record<ActiveClassKey, number>>;
  stemInfo?: StemFileInfo;
  stemVisual?: StemVisualAnalysis;
  stemLoggedInfo?: {
    varietyCode: string;
    varietyName: string;
    bucketLabel: string;
  };
  source?: PredictionSource;
  crossCheck?: CrossCheckResult;
  followUpAnswers?: FollowUpAnswers;
  followUpSummary?: FollowUpEvaluation;
  contextUsed?: boolean;
  contextSummary?: string;
  detailedExplanation?: string;
  chatSynced?: boolean;
}

export type ChatUploadStatus =
  | { status: "idle" }
  | { status: "uploading" }
  | { status: "sent" }
  | { status: "skipped_sample" }
  | { status: "skipped_opt_out" }
  | { status: "error"; message: string };

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  imageThumb?: string;
  scanResult?: ScanResult;
  scanLoading?: boolean;
  scanError?: string;
  uploadState?: ChatUploadStatus;
  fromOfflineFaq?: boolean;
}

export interface SampleLeaf {
  id: string;
  fileName: string;
  title: string;
  subtitle: string;
  src: string;
  alt: string;
}

export const PHOTO_TIPS = [
  "Chụp gần để một chiếc lá hoặc chồi lá nhãn chiếm phần lớn khung hình.",
  "Chọn nơi đủ sáng tự nhiên, tránh ngược sáng và bóng đổ gắt.",
  "Giữ máy ổn định và lấy nét rõ vào lá non/mép lá để tránh nhầm chổi rồng.",
  "Với ảnh nghiên cứu STEM, đặt tên theo mẫu Giống_TìnhTrạng_BộPhận_STT.jpg.",
];

export function formatPercent(value: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return `${Math.round(clamped * 100)}%`;
}

// Đồng bộ decide_status() trong longan_ai.py với ngưỡng động từ thanh hiệu chỉnh
export function decideStatus(
  label: string,
  confidence: number,
  threshold: number = DEFAULT_CONF_THRESHOLD
): { status: ScreeningStatus; message: string } {
  if (label === REJECT_CLASS) {
    return {
      status: "not_leaf",
      message:
        "Ảnh chưa rõ hoặc không phải lá nhãn. Bạn vui lòng chụp lại gần một chiếc lá nhãn đủ sáng nhé.",
    };
  }
  if (confidence < threshold) {
    return {
      status: "uncertain",
      message: `Kết quả mới chắc khoảng ${formatPercent(confidence)}. Bạn trả lời thêm vài câu hỏi nhanh bên dưới để kiểm tra kỹ hơn nhé.`,
    };
  }
  const advice = isActiveClassKey(label)
    ? DISEASE_INFO[label].advice
    : "Chưa có khuyến nghị cho tình trạng này.";
  return { status: "ok", message: advice };
}

export function statusTitle(status: ScreeningStatus): string {
  if (status === "ok") return "Kết quả sàng lọc";
  if (status === "uncertain") return "Chưa đủ chắc chắn";
  return "Không phải lá nhãn";
}

function normalizeProbsFromScan(scan: ScanResult): Record<ActiveClassKey, number> {
  const out: Record<ActiveClassKey, number> = {
    choi_rong: 0.01,
    healthy: 0.01,
    khong_phai_la_nhan: 0.01,
  };

  if (scan.probs) {
    for (const k of ACTIVE_CLASSES) {
      const val = Number(scan.probs[k]);
      if (Number.isFinite(val) && val >= 0) {
        out[k] = Math.max(0.005, val);
      }
    }
  } else {
    for (const item of scan.top3) {
      if (isActiveClassKey(item.label)) {
        out[item.label] = Math.max(0.005, item.probability);
      }
    }
  }

  const sum = out.choi_rong + out.healthy + out.khong_phai_la_nhan;
  return {
    choi_rong: out.choi_rong / sum,
    healthy: out.healthy / sum,
    khong_phai_la_nhan: out.khong_phai_la_nhan / sum,
  };
}

// Cập nhật xác suất kiểu Bayesian nhẹ theo câu trả lời xác nhận của người dùng
export function evaluateFollowUp(
  scan: ScanResult,
  answers: FollowUpAnswers,
  threshold: number = DEFAULT_CONF_THRESHOLD
): FollowUpEvaluation {
  const posterior = normalizeProbsFromScan(scan);

  const applyLikelihood = (
    choiRongFactor: number,
    healthyFactor: number,
    rejectFactor: number
  ) => {
    posterior.choi_rong *= choiRongFactor;
    posterior.healthy *= healthyFactor;
    posterior.khong_phai_la_nhan *= rejectFactor;
    const sum =
      posterior.choi_rong + posterior.healthy + posterior.khong_phai_la_nhan;
    if (sum > 0) {
      posterior.choi_rong /= sum;
      posterior.healthy /= sum;
      posterior.khong_phai_la_nhan /= sum;
    }
  };

  const laNon = answers.la_non_chum;
  if (laNon === "yes") applyLikelihood(3.2, 0.35, 0.6);
  else if (laNon === "no") applyLikelihood(0.45, 2.0, 0.9);

  const choi = answers.choi_bien_dang;
  if (choi === "yes") applyLikelihood(2.8, 0.4, 0.7);
  else if (choi === "no") applyLikelihood(0.5, 1.85, 0.9);

  const sorted = (ACTIVE_CLASSES.map((k) => [k, posterior[k]]) as Array<
    [ActiveClassKey, number]
  >).sort((a, b) => b[1] - a[1]);
  const topEntry = sorted[0] ?? ["khong_phai_la_nhan", posterior.khong_phai_la_nhan];
  const [topLabel, topProbability] = topEntry;

  const answeredCount = Object.values(answers).filter(Boolean).length;
  const hasOtherSymptoms = answers.trieu_chung_khac === "yes";
  const alreadyReviewed = answers.da_kiem_tra === "yes";

  if (hasOtherSymptoms) {
    return {
      posterior,
      topLabel,
      topProbability,
      action: "escalate",
      actionTitle: "Nên nhờ cán bộ khuyến nông kiểm tra trực tiếp",
      actionSummary:
        "Vì lá có dấu hiệu khác ngoài bệnh chổi rồng (như đốm nâu, phấn trắng hoặc cháy mép lá), bạn nên nhờ người có chuyên môn xem tận vườn.",
      answeredCount,
    };
  }

  if (topLabel === REJECT_CLASS) {
    return {
      posterior,
      topLabel,
      topProbability,
      action: "request_photo",
      actionTitle: "Bạn thử chụp lại gần lá nhãn nhé",
      actionSummary:
        "Ảnh chưa nhìn rõ lá hoặc chồi nhãn. Đưa điện thoại lại gần nơi đủ sáng để kiểm tra chính xác hơn.",
      answeredCount,
    };
  }

  if (topLabel === "choi_rong" && topProbability >= Math.min(threshold, 0.6) && !alreadyReviewed) {
    return {
      posterior,
      topLabel,
      topProbability,
      action: "escalate",
      actionTitle: "Nên báo cán bộ khuyến nông xác nhận nghi bệnh chổi rồng",
      actionSummary:
        "Có dấu hiệu nghi bệnh chổi rồng nhưng chưa có người có kinh nghiệm xem trực tiếp. Bạn nên đánh dấu cây và kiểm tra kỹ trước khi xử lý.",
      answeredCount,
    };
  }

  if (topProbability >= threshold) {
    return {
      posterior,
      topLabel,
      topProbability,
      action: "conclude",
      actionTitle:
        topLabel === "choi_rong"
          ? "Nhận định sau xác nhận: Nghi bệnh chổi rồng"
          : "Nhận định sau xác nhận: Lá khỏe mạnh",
      actionSummary: DISEASE_INFO[topLabel].advice,
      answeredCount,
    };
  }

  return {
    posterior,
    topLabel,
    topProbability,
    action: "request_photo",
    actionTitle: "Cần chụp thêm ảnh rõ hơn để chắc chắn",
    actionSummary: `Mức độ chắc chắn sau khi trả lời là ${formatPercent(topProbability)}. Bạn có thể chụp thêm cả mặt trên, mặt dưới lá hoặc chồi non dưới ánh sáng tự nhiên.`,
    answeredCount,
  };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getSourceLabel(source?: PredictionSource): string {
  if (source === "mobilenet_tfjs") return "MobileNetV2 (của bạn)";
  return "AI trực tuyến";
}

export function buildHistoryCsv(
  items: ScanResult[],
  threshold: number
): string {
  const headers = [
    "thoi_gian",
    "ten_file",
    "nguon_phan_loai",
    "hop_le_stem",
    "giong_nhan",
    "tinh_trang_ghi_nhan",
    "bo_phan",
    "nhan_du_doan",
    "ten_nhan",
    "do_tin_cay_ban_dau",
    "trang_thai_theo_nguong",
    "nguong_ap_dung",
    "xac_suat_sau_hoi",
    "quyet_dinh_de_xuat",
    "doi_chieu_ai",
    "ghi_chu_khuyen_nghi",
  ];

  const rows = items.map((item) => {
    const decision = decideStatus(item.label, item.confidence, threshold);
    const stem = item.stemInfo;
    const crossText = item.crossCheck
      ? `${item.crossCheck.name} (${formatPercent(item.crossCheck.confidence)})`
      : "";
    return [
      item.createdAt,
      item.fileName,
      getSourceLabel(item.source),
      stem?.valid ? "Co" : "Khong",
      stem?.varietyName || "",
      stem?.conditionName || "",
      stem?.partName || "",
      item.label,
      item.name,
      item.confidence.toFixed(4),
      statusTitle(decision.status),
      threshold.toFixed(2),
      item.followUpSummary ? item.followUpSummary.topProbability.toFixed(4) : "",
      item.followUpSummary ? item.followUpSummary.actionTitle : "",
      crossText,
      decision.message,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  // Thêm UTF-8 BOM để mở tiếng Việt đúng dấu trên Microsoft Excel
  return "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
}
