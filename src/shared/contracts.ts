/**
 * Runtime contracts inspired by Rust's Result<T, E> and Rattle's requires/ensures.
 *
 * NOTE (scientific honesty): These contracts enforce preconditions, postconditions,
 * and probability invariants at runtime in TypeScript — they are NOT formal machine-code
 * proofs like Rattle's AnTT verifier.
 */

import {
  ACTIVE_CLASSES,
  DEFAULT_CONF_THRESHOLD,
  REJECT_CLASS,
  type ActiveClassKey,
  type ScreeningStatus,
} from "./longan.ts";

export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export interface ContractError {
  readonly kind: "requires" | "ensures";
  readonly status: number;
  readonly message: string;
}

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_ANALYZE_IMAGE_BYTES = 8 * 1024 * 1024;
export const MIN_THRESHOLD = 0.5;
export const MAX_THRESHOLD = 0.95;
export const MAX_ANALYZE_CHAT_CONTEXT = 12;
export const MAX_CHAT_SNIPPET_CHARS = 400;

export interface ChatContextSnippet {
  readonly role: "user" | "assistant";
  readonly text: string;
}

export interface ValidatedAnalyzeRequest {
  readonly lang: "vi" | "en";
  readonly mimeType: string;
  readonly base64Payload: string;
  readonly byteLength: number;
  readonly threshold: number;
  readonly chatContext: ChatContextSnippet[];
}

export interface ScreeningInvariantInput {
  readonly label: string;
  readonly confidence: number;
  readonly status: ScreeningStatus;
  readonly probs: Record<ActiveClassKey, number>;
  readonly threshold: number;
}

export function requires(
  condition: boolean,
  status: number,
  message: string
): Result<true, ContractError> {
  return condition ? ok(true) : err({ kind: "requires", status, message });
}

export function ensures(
  condition: boolean,
  message: string
): Result<true, ContractError> {
  return condition ? ok(true) : err({ kind: "ensures", status: 500, message });
}

/**
 * Normalizes arbitrary model/user probabilities into a strictly valid 3-class simplex.
 *
 * requires: any partial map (may contain NaN, negatives, Infinity, or all zeros).
 * ensures : every key in ACTIVE_CLASSES is finite in [0, 1] and sum is within ±0.005 of 1.
 */
export function normalizeAndVerifyProbs(
  rawProbs: Partial<Record<ActiveClassKey, number>> | undefined,
  primaryLabel: ActiveClassKey,
  primaryConf: number
): Record<ActiveClassKey, number> {
  const safePrimaryConf = Number.isFinite(primaryConf)
    ? Math.max(0, Math.min(1, primaryConf))
    : 0;

  const base: Record<ActiveClassKey, number> = {
    choi_rong: 0,
    healthy: 0,
    khong_phai_la_nhan: 0,
  };

  let hasPositive = false;
  if (rawProbs && typeof rawProbs === "object") {
    for (const k of ACTIVE_CLASSES) {
      const n = Number(rawProbs[k]);
      if (Number.isFinite(n) && n >= 0) {
        base[k] = n;
        if (n > 0) hasPositive = true;
      }
    }
  }

  if (!hasPositive) {
    const rest = Math.max(0, 1 - safePrimaryConf) / 2;
    for (const k of ACTIVE_CLASSES) {
      base[k] = k === primaryLabel ? safePrimaryConf : rest;
    }
  }

  const sum = base.choi_rong + base.healthy + base.khong_phai_la_nhan;
  if (!Number.isFinite(sum) || sum <= 0) {
    return {
      choi_rong: 0.3333,
      healthy: 0.3333,
      khong_phai_la_nhan: 0.3334,
    };
  }

  const pChoi = Number((base.choi_rong / sum).toFixed(4));
  const pHealthy = Number((base.healthy / sum).toFixed(4));
  // Anchor the final component so floating-point rounding keeps sum == 1.0000 exactly
  const pReject = Number(
    Math.max(0, Math.min(1, 1 - pChoi - pHealthy)).toFixed(4)
  );

  return {
    choi_rong: pChoi,
    healthy: pHealthy,
    khong_phai_la_nhan: pReject,
  };
}

/**
 * Validates and sanitizes incoming /api/analyze requests.
 *
 * requires: body is an unknown JSON payload.
 * ensures : valid MIME type, non-empty image <= 8 MB, threshold in [0.5, 0.95],
 *           at most 12 non-empty chat snippets capped at 400 chars each.
 */
export function validateAnalyzeRequest(
  body: unknown
): Result<ValidatedAnalyzeRequest, ContractError> {
  const rec = (body && typeof body === "object" ? body : {}) as {
    mimeType?: unknown;
    data?: unknown;
    threshold?: unknown;
    language?: unknown;
    chatContext?: unknown;
  };
  const lang: "vi" | "en" = rec.language === "en" ? "en" : "vi";

  if (
    typeof rec.mimeType !== "string" ||
    !ALLOWED_IMAGE_MIME_TYPES.has(rec.mimeType)
  ) {
    return err({
      kind: "requires",
      status: 400,
      message:
        lang === "en"
          ? "Unsupported image format. Please choose JPEG, PNG, or WEBP."
          : "Định dạng ảnh không hỗ trợ. Vui lòng chọn ảnh JPEG, PNG hoặc WEBP.",
    });
  }

  if (typeof rec.data !== "string" || rec.data.length < 32) {
    return err({
      kind: "requires",
      status: 400,
      message:
        lang === "en"
          ? "Image data is empty or invalid."
          : "Dữ liệu ảnh không hợp lệ hoặc bị trống.",
    });
  }

  const base64Payload = rec.data.replace(
    /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
    ""
  );
  const byteLength = Buffer.byteLength(base64Payload, "base64");
  if (!Number.isFinite(byteLength) || byteLength <= 0) {
    return err({
      kind: "requires",
      status: 400,
      message:
        lang === "en"
          ? "Image data is empty or invalid."
          : "Dữ liệu ảnh không hợp lệ hoặc bị trống.",
    });
  }
  if (byteLength > MAX_ANALYZE_IMAGE_BYTES) {
    return err({
      kind: "requires",
      status: 413,
      message:
        lang === "en"
          ? "Image is too large (max 8MB). Please select a smaller photo."
          : "Kích thước ảnh quá lớn (tối đa 8MB). Vui lòng chọn ảnh nhỏ hơn.",
    });
  }

  const rawThr = Number(rec.threshold);
  const threshold =
    Number.isFinite(rawThr) &&
    rawThr >= MIN_THRESHOLD &&
    rawThr <= MAX_THRESHOLD
      ? rawThr
      : DEFAULT_CONF_THRESHOLD;

  const chatContext: ChatContextSnippet[] = Array.isArray(rec.chatContext)
    ? rec.chatContext
        .filter(
          (m): m is { role: "user" | "assistant"; text: string } =>
            Boolean(m) &&
            typeof m === "object" &&
            ((m as { role?: unknown }).role === "user" ||
              (m as { role?: unknown }).role === "assistant") &&
            typeof (m as { text?: unknown }).text === "string" &&
            (m as { text: string }).text.trim().length > 0
        )
        .slice(-MAX_ANALYZE_CHAT_CONTEXT)
        .map((m) => ({
          role: m.role,
          text: m.text.trim().slice(0, MAX_CHAT_SNIPPET_CHARS),
        }))
    : [];

  return ok({
    lang,
    mimeType: rec.mimeType,
    base64Payload,
    byteLength,
    threshold,
    chatContext,
  });
}

/**
 * Verifies postconditions on a finalized screening result before returning it.
 *
 * ensures:
 * - label belongs to ACTIVE_CLASSES
 * - every probability is finite in [0, 1] and sum is within 0.005 of 1
 * - confidence is finite in [0, 1] and matches probs[label]
 * - reject class ALWAYS maps to status "not_leaf"
 * - non-reject class below threshold ALWAYS maps to status "uncertain"
 */
export function verifyScreeningInvariant(
  input: ScreeningInvariantInput
): Result<true, ContractError> {
  if (!(ACTIVE_CLASSES as readonly string[]).includes(input.label)) {
    return err({
      kind: "ensures",
      status: 500,
      message: `Invalid screening label: ${input.label}`,
    });
  }

  const label = input.label as ActiveClassKey;
  let sum = 0;
  for (const k of ACTIVE_CLASSES) {
    const p = input.probs[k];
    if (!Number.isFinite(p) || p < 0 || p > 1) {
      return err({
        kind: "ensures",
        status: 500,
        message: `Probability out of bounds for ${k}: ${String(p)}`,
      });
    }
    sum += p;
  }

  if (Math.abs(sum - 1) > 0.005) {
    return err({
      kind: "ensures",
      status: 500,
      message: `Probability vector does not sum to 1 (got ${sum.toFixed(4)})`,
    });
  }

  if (
    !Number.isFinite(input.confidence) ||
    input.confidence < 0 ||
    input.confidence > 1 ||
    Math.abs(input.confidence - input.probs[label]) > 0.001
  ) {
    return err({
      kind: "ensures",
      status: 500,
      message: "Confidence does not match primary class probability",
    });
  }

  if (label === REJECT_CLASS && input.status !== "not_leaf") {
    return err({
      kind: "ensures",
      status: 500,
      message: "Reject class must always produce status 'not_leaf'",
    });
  }

  if (
    label !== REJECT_CLASS &&
    input.confidence < input.threshold &&
    input.status !== "uncertain"
  ) {
    return err({
      kind: "ensures",
      status: 500,
      message: "Low-confidence non-reject result must produce status 'uncertain'",
    });
  }

  if (
    label !== REJECT_CLASS &&
    input.confidence >= input.threshold &&
    input.status !== "ok"
  ) {
    return err({
      kind: "ensures",
      status: 500,
      message: "High-confidence non-reject result must produce status 'ok'",
    });
  }

  return ok(true);
}
