import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "@/src/lib/firebase";
import {
  isActiveClassKey,
  type ActiveClassKey,
  type FollowUpAnswers,
  type PredictionSource,
  type ScreeningStatus,
} from "@/src/shared/longan";

export type SubmissionKind = "initial" | "follow_up" | "cross_check";
export type DeviceKind = "mobile" | "tablet" | "desktop";

export interface SubmissionPayload {
  submissionKind: SubmissionKind;
  parentSubmissionId?: string;
  label: string;
  confidence: number;
  status: ScreeningStatus;
  source?: PredictionSource;
  observations: string[];
  followUpAnswers?: FollowUpAnswers;
  finalLabelAfterFollowUp?: string;
  crossCheckLabel?: string;
  crossCheckConfidence?: number;
  previewDataUrl?: string | null;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_PARENT_ID_RE = /^[a-zA-Z0-9_-]{4,128}$/;
const VALID_PREVIEW_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const MAX_PREVIEW_LEN = 105000;
const ALLOWED_FOLLOW_KEYS = new Set([
  "la_non_chum",
  "choi_bien_dang",
  "trieu_chung_khac",
  "da_kiem_tra",
]);
const ALLOWED_FOLLOW_VALS = new Set(["yes", "no", "unknown"]);

function createSubmissionId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const id = `nx_${Date.now()}_${rand}`;
  return VALID_ID_RE.test(id) ? id : `nx_${Date.now()}`;
}

export function detectDeviceKind(): DeviceKind {
  if (typeof window === "undefined") return "desktop";
  const w = window.innerWidth;
  if (w < 768) return "mobile";
  if (w <= 1024) return "tablet";
  return "desktop";
}

function clampConfidence(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Number(Math.max(0, Math.min(1, val)).toFixed(4));
}

function sanitizeLabel(label: string): ActiveClassKey {
  if (isActiveClassKey(label)) return label;
  return "khong_phai_la_nhan";
}

function sanitizeObservations(list: string[]): string[] {
  return list
    .map((item) => String(item || "").trim().slice(0, 280))
    .filter((item) => item.length > 0)
    .slice(0, 6);
}

function sanitizeFollowUpAnswers(
  answers?: FollowUpAnswers
): Record<string, "yes" | "no" | "unknown"> | undefined {
  if (!answers) return undefined;
  const out: Record<string, "yes" | "no" | "unknown"> = {};
  for (const [k, v] of Object.entries(answers)) {
    if (ALLOWED_FOLLOW_KEYS.has(k) && typeof v === "string" && ALLOWED_FOLLOW_VALS.has(v)) {
      out[k] = v as "yes" | "no" | "unknown";
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function getFriendlyUploadError(rawError: unknown): string {
  const text = rawError instanceof Error ? rawError.message : String(rawError);
  if (/Quota exceeded/i.test(text)) {
    return "Kho lưu trữ tạm đầy lượt gửi hôm nay. Kết quả kiểm tra vẫn dùng bình thường.";
  }
  if (/offline|network|unavailable/i.test(text)) {
    return "Chưa có mạng để gửi mẫu. Bà con bấm Thử gửi lại khi có sóng nhé.";
  }
  if (/permission/i.test(text)) {
    return "Chưa gửi được mẫu lên máy chủ lúc này. Kết quả vẫn hiển thị bình thường.";
  }
  return "Chưa gửi được mẫu đóng góp lúc này. Bà con có thể bấm thử lại sau.";
}

export async function submitScreeningContribution(
  payload: SubmissionPayload
): Promise<string> {
  const submissionId = createSubmissionId();
  const collectionPath = "screening_submissions";
  const docPath = `${collectionPath}/${submissionId}`;

  const docData: Record<string, unknown> = {
    submissionKind: payload.submissionKind,
    label: sanitizeLabel(payload.label),
    confidence: clampConfidence(payload.confidence),
    status:
      payload.status === "ok" ||
      payload.status === "uncertain" ||
      payload.status === "not_leaf"
        ? payload.status
        : "uncertain",
    engine:
      payload.submissionKind === "cross_check"
        ? "hybrid"
        : payload.source === "mobilenet_tfjs"
          ? "mobilenet_tfjs"
          : "cloud_ai",
    observations: sanitizeObservations(payload.observations || []),
    consentGiven: true,
    isSample: false,
    deviceKind: detectDeviceKind(),
    createdAt: serverTimestamp(),
  };

  if (
    payload.parentSubmissionId &&
    VALID_PARENT_ID_RE.test(payload.parentSubmissionId)
  ) {
    docData.parentSubmissionId = payload.parentSubmissionId;
  }

  const cleanAnswers = sanitizeFollowUpAnswers(payload.followUpAnswers);
  if (cleanAnswers) {
    docData.followUpAnswers = cleanAnswers;
  }

  if (
    payload.finalLabelAfterFollowUp &&
    isActiveClassKey(payload.finalLabelAfterFollowUp)
  ) {
    docData.finalLabelAfterFollowUp = payload.finalLabelAfterFollowUp;
  }

  if (payload.crossCheckLabel && isActiveClassKey(payload.crossCheckLabel)) {
    docData.crossCheckLabel = payload.crossCheckLabel;
  }

  if (
    typeof payload.crossCheckConfidence === "number" &&
    Number.isFinite(payload.crossCheckConfidence)
  ) {
    docData.crossCheckConfidence = clampConfidence(payload.crossCheckConfidence);
  }

  if (
    payload.submissionKind === "initial" &&
    typeof payload.previewDataUrl === "string" &&
    payload.previewDataUrl.length >= 64 &&
    payload.previewDataUrl.length <= MAX_PREVIEW_LEN &&
    VALID_PREVIEW_RE.test(payload.previewDataUrl)
  ) {
    docData.previewDataUrl = payload.previewDataUrl;
  }

  try {
    await setDoc(doc(db, collectionPath, submissionId), docData);
    return submissionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}
