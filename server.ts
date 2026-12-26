import "dotenv/config";
import compression from "compression";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import {
  ACTIVE_CLASSES,
  DISEASE_INFO,
  decideStatus,
  isActiveClassKey,
  type ActiveClassKey,
  type ScreeningStatus,
  type StemLeafAge,
  type StemPartGuess,
  type StemVisualAnalysis,
  type TopPrediction,
} from "./src/shared/longan.ts";
import { buildStemPromptReference } from "./src/shared/stem.ts";
import {
  normalizeAndVerifyProbs,
  validateAnalyzeRequest,
  verifyScreeningInvariant,
} from "./src/shared/contracts.ts";

const STEM_PART_VALUES: readonly StemPartGuess[] = [
  "LA",
  "CH",
  "HO",
  "TO",
  "UNKNOWN",
];
const STEM_LEAF_AGE_VALUES: readonly StemLeafAge[] = [
  "la_non",
  "la_banh_te",
  "khong_ap_dung",
  "khong_ro",
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR =
  path.basename(__dirname) === "dist-server"
    ? path.resolve(__dirname, "..")
    : __dirname;
const isProduction = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT) || 3000;

const DEFAULT_GEMINI_MODEL = "gemini-helium";
const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const SAFE_MODEL_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/;

function getCleanEnv(name: string): string {
  const raw = process.env[name];
  if (typeof raw !== "string") return "";
  let cleaned = raw.trim();
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

function getGeminiApiKey(): string {
  return getCleanEnv("GEMINI_API_KEY");
}

function getGeminiModelConfig(): { primaryModel: string; fallbackModel: string } {
  const envPrimary = getCleanEnv("GEMINI_MODEL");
  const envFallback = getCleanEnv("GEMINI_FALLBACK_MODEL");
  const primaryModel =
    envPrimary && SAFE_MODEL_RE.test(envPrimary)
      ? envPrimary
      : DEFAULT_GEMINI_MODEL;
  const fallbackModel =
    envFallback && SAFE_MODEL_RE.test(envFallback)
      ? envFallback
      : DEFAULT_FALLBACK_MODEL;
  return { primaryModel, fallbackModel };
}

function getPlainBody(body: unknown): Record<string, unknown> {
  if (body && typeof body === "object" && !Array.isArray(body)) {
    return body as Record<string, unknown>;
  }
  return {};
}

function getAiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw Object.assign(
      new Error("MISSING_GEMINI_API_KEY"),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function extractUpstreamErrorText(err: unknown): {
  status: number;
  rawText: string;
} {
  const maybeErr = err as {
    status?: number;
    statusCode?: number;
    message?: string;
    body?: unknown;
    error?: { message?: string; status?: string; code?: number };
    cause?: { message?: string };
  };
  const status =
    Number(maybeErr?.status) ||
    Number(maybeErr?.statusCode) ||
    Number(maybeErr?.error?.code) ||
    500;
  const parts: string[] = [];
  if (typeof maybeErr?.body === "string" && maybeErr.body.trim()) {
    try {
      const parsed = JSON.parse(maybeErr.body) as {
        error?: { message?: string; status?: string };
        message?: string;
      };
      if (parsed?.error?.status) parts.push(parsed.error.status);
      if (parsed?.error?.message) parts.push(parsed.error.message);
      else if (parsed?.message) parts.push(parsed.message);
      else parts.push(maybeErr.body);
    } catch {
      parts.push(maybeErr.body);
    }
  } else if (maybeErr?.body && typeof maybeErr.body === "object") {
    try {
      parts.push(JSON.stringify(maybeErr.body));
    } catch {
      // Ignore unserializable body objects.
    }
  }
  if (maybeErr?.error?.status) parts.push(maybeErr.error.status);
  if (maybeErr?.error?.message) parts.push(maybeErr.error.message);
  if (typeof maybeErr?.message === "string" && maybeErr.message.trim()) {
    parts.push(maybeErr.message);
  }
  if (typeof maybeErr?.cause?.message === "string" && maybeErr.cause.message.trim()) {
    parts.push(maybeErr.cause.message);
  }
  const combined = parts.join(" | ").replace(/\{"httpMeta":.*$/s, "").trim();
  return { status, rawText: combined.slice(0, 600) };
}

function isAuthError(err: unknown): boolean {
  const { status, rawText } = extractUpstreamErrorText(err);
  if (status === 401 || status === 403) return true;
  return /API_KEY_INVALID|API key not valid|API key expired|PERMISSION_DENIED|UNAUTHENTICATED|invalid api key/i.test(
    rawText
  );
}

function shouldRetryWithFallback(
  err: unknown,
  primaryModel: string
): { retry: boolean; model: string; omitThinking: boolean } {
  if (isAuthError(err)) {
    return { retry: false, model: primaryModel, omitThinking: false };
  }
  const { status, rawText } = extractUpstreamErrorText(err);
  if (status !== 400 && status !== 404) {
    return { retry: false, model: primaryModel, omitThinking: false };
  }
  const { fallbackModel } = getGeminiModelConfig();
  const mentionsThinking = /thinking|generation_config/i.test(rawText);
  if (fallbackModel && fallbackModel !== primaryModel) {
    return { retry: true, model: fallbackModel, omitThinking: true };
  }
  if (mentionsThinking) {
    return { retry: true, model: primaryModel, omitThinking: true };
  }
  return { retry: false, model: primaryModel, omitThinking: false };
}

function formatApiError(
  err: unknown,
  lang: "vi" | "en" = "vi"
): { status: number; code: string; message: string } {
  const { status, rawText } = extractUpstreamErrorText(err);
  const isEn = lang === "en";

  if (/MISSING_GEMINI_API_KEY|GEMINI_API_KEY/i.test(rawText)) {
    return {
      status: 500,
      code: "missing_key",
      message: isEn
        ? "Server AI key (GEMINI_API_KEY) is not configured yet. Please set it in Render Environment or Secrets."
        : "Máy chủ chưa cấu hình GEMINI_API_KEY. Bạn kiểm tra mục Environment trên Render (hoặc Secrets) nhé.",
    };
  }
  if (isAuthError(err)) {
    return {
      status: status === 403 ? 403 : 400,
      code: "invalid_key",
      message: isEn
        ? "The server AI key is invalid, expired, or lacks permission. Please double-check GEMINI_API_KEY (without extra spaces or quotes)."
        : "Khóa AI trên máy chủ chưa hợp lệ, đã hết hạn hoặc thiếu quyền. Bạn kiểm tra lại GEMINI_API_KEY (không thừa khoảng trắng hay dấu ngoặc kép) nhé.",
    };
  }
  if (/RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawText) || status === 429) {
    return {
      status: 429,
      code: "quota",
      message: isEn
        ? "Free AI usage limit temporarily reached. Please try again in a few minutes."
        : "Hệ thống AI tạm thời vượt hạn mức yêu cầu. Bạn thử lại sau ít phút nhé.",
    };
  }
  if (
    /NOT_FOUND|model.*not.*found|unsupported.*model|not supported/i.test(rawText) ||
    status === 404
  ) {
    return {
      status: 502,
      code: "model_error",
      message: isEn
        ? "The configured AI model is unavailable for this API key. Check GEMINI_MODEL on the server."
        : "Mô hình AI đang cấu hình chưa dùng được với khóa API này. Bạn kiểm tra biến GEMINI_MODEL trên máy chủ nhé.",
    };
  }
  if (status >= 400 && status < 500) {
    return {
      status,
      code: "bad_request",
      message: isEn
        ? "The AI service rejected this request (check GEMINI_API_KEY or GEMINI_MODEL on the server)."
        : "Dịch vụ AI tạm từ chối yêu cầu này (bạn kiểm tra lại GEMINI_API_KEY hoặc GEMINI_MODEL trên máy chủ nhé).",
    };
  }
  return {
    status: 502,
    code: "upstream_error",
    message: isEn
      ? "Could not reach the AI service right now. Please try again shortly."
      : "Chưa kết nối được dịch vụ AI lúc này. Bạn thử lại sau ít phút nhé.",
  };
}

const ANALYZE_SYSTEM_INSTRUCTION = `Bạn là hệ thống sàng lọc bệnh chổi rồng trên cây nhãn (Dimocarpus longan) cho dự án STEM tại Việt Nam.
Hãy quan sát kỹ ảnh đầu vào và phân loại vào đúng MỘT trong 3 khóa lớp sau:
- choi_rong: Nghi bệnh chổi rồng (lá non nhỏ hẹp, nhăn nheo, xoăn lại, tụ thành chùm dày như bó chổi, đầu chồi biến dạng, màu lá vàng xanh nhạt).
- healthy: Lá nhãn khỏe mạnh (phiến lá xanh đều, gân rõ, độ mở lá bình thường, không xoăn chụm bất thường).
- khong_phai_la_nhan: Ảnh KHÔNG phải lá hoặc chồi lá nhãn (chùm quả nhãn, rổ đựng, bàn tay, đất nền, phong cảnh, chữ viết, vật thể hoặc quá mờ không thể nhận ra lá nhãn).

Quy tắc bắt buộc:
1. Chỉ trả về đúng JSON theo schema yêu cầu.
2. probabilities phải cung cấp xác suất ước lượng trong khoảng [0, 1] cho CẢ 3 lớp (choi_rong, healthy, khong_phai_la_nhan) sao cho tổng xấp xỉ 1.
3. label phải là lớp có xác suất cao nhất và confidence trùng với xác suất của lớp đó.
4. Nếu ảnh không rõ, chụp quá xa, ngược sáng, hoặc có dấu hiệu bệnh khác (như đốm nấm nâu hay thiếu chất nhưng không phải chổi rồng), hãy hạ confidence dưới 0.70 và ghi rõ trong observations để người dùng thực hiện bước hỏi đáp xác nhận.
5. observations gồm 2 đến 4 nhận xét ngắn gọn, khách quan bằng tiếng Việt về đặc điểm nhìn thấy thật trong ảnh.
6. Đây chỉ là kết quả sàng lọc ban đầu, không khẳng định chẩn đoán chính thức.`;

const ANALYZE_SCHEMA = {
  type: "object",
  properties: {
    label: {
      type: "string",
      enum: [...ACTIVE_CLASSES],
      description: "Khóa lớp có xác suất cao nhất trong 3 lớp STEM.",
    },
    confidence: {
      type: "number",
      description: "Độ tin cậy cho nhãn chính từ 0 đến 1.",
    },
    probabilities: {
      type: "object",
      properties: {
        choi_rong: { type: "number" },
        healthy: { type: "number" },
        khong_phai_la_nhan: { type: "number" },
      },
      required: ["choi_rong", "healthy", "khong_phai_la_nhan"],
      description: "Xác suất ước lượng cho cả 3 lớp.",
    },
    observations: {
      type: "array",
      items: { type: "string" },
      description:
        "2-4 nhận xét ngắn gọn về đặc điểm quan sát được trong ảnh.",
    },
    contextUsed: {
      type: "boolean",
      description:
        "true nếu có thông tin hữu ích từ cuộc trò chuyện được kết hợp để điều chỉnh độ giống %; false nếu chưa có hoặc không liên quan.",
    },
    contextSummary: {
      type: "string",
      description:
        "1 câu ngắn tóm tắt thông tin từ cuộc trò chuyện đã được kết hợp (để trống nếu contextUsed là false).",
    },
    detailedExplanation: {
      type: "string",
      description:
        "Phân tích chi tiết dễ hiểu gồm 3 phần ngắn (dấu hiệu thấy trong ảnh, đối chiếu với lời kể bên trò chuyện, và việc cần làm tiếp theo; tuyệt đối không kê liều thuốc hóa học).",
    },
    stemVisual: {
      type: "object",
      properties: {
        detectedPart: {
          type: "string",
          enum: [...STEM_PART_VALUES],
          description:
            "Bộ phận chính chụp trong ảnh theo mã STEM: LA (lá), CH (chồi/ngọn), HO (chùm hoa), TO (toàn cây), UNKNOWN (không rõ).",
        },
        leafAge: {
          type: "string",
          enum: [...STEM_LEAF_AGE_VALUES],
          description:
            "Độ tuổi lá nhãn nhìn thấy: la_non (lá non mềm xanh sáng gần ngọn), la_banh_te (lá bánh tẻ ở giữa cành, không già không non), khong_ap_dung (nếu là HO/TO hoặc không phải lá), khong_ro (không đủ rõ để kết luận).",
        },
        note: {
          type: "string",
          description:
            "1 câu ngắn mô tả bộ phận và độ tuổi lá nhìn thấy trong ảnh để đối chiếu mã hóa STEM.",
        },
      },
      required: ["detectedPart", "leafAge", "note"],
      description:
        "Nhận diện bộ phận chụp và độ tuổi lá phục vụ đối chiếu bảng mã hóa STEM.",
    },
  },
  required: [
    "label",
    "confidence",
    "probabilities",
    "observations",
    "contextUsed",
    "contextSummary",
    "detailedExplanation",
    "stemVisual",
  ],
};

const CHAT_SYSTEM_BASE =
  "Bạn là trợ lý Nhãn Xanh hỗ trợ người dùng nhận biết sớm bệnh chổi rồng trên cây nhãn ở Việt Nam. Luôn trả lời bằng tiếng Việt giản dị, ấm áp, gần gũi, ngắn gọn và dễ làm theo; LUÔN xưng 'tôi' và gọi người dùng là 'bạn' (không dùng 'bà con' hay 'mình'). Bạn chỉ nhận được thông tin dạng chữ, không nhận trực tiếp tệp ảnh. Phạm vi kiểm tra hiện tại gồm 3 tình trạng: Nghi bệnh chổi rồng, Lá khỏe mạnh và Không phải lá nhãn. Mọi kết quả đều chỉ là bước sàng lọc ban đầu, không thay thế kiểm tra trực tiếp. Tuyệt đối không tự ý kê liều thuốc hóa học; khi nghi bệnh chổi rồng hoặc có dấu hiệu lạ khác, luôn khuyến nghị bạn báo cho cán bộ khuyến nông địa phương để kiểm tra trước khi xử lý. Khi gặp câu hỏi khó, bất ngờ, giả định ngược đời ('nếu tôi không làm gì/cắt hết thì sao'), hoặc ghép nhiều điều kiện mâu thuẫn (giống nhãn × mùa vụ × triệu chứng × điều kiện trồng), hãy bình tĩnh tách từng yếu tố để phân tích theo chuỗi: (1) dấu hiệu chính cần phân biệt, (2) bước kiểm tra an toàn ít rủi ro nhất ngay tại vườn, (3) điều không nên vội làm và khi nào cần hỏi khuyến nông. Nếu câu hỏi nằm ngoài lĩnh vực nhãn/cây trồng, hãy trả lời thẳng thắn là ngoài phạm vi và gợi ý cách hỏi đúng, tuyệt đối không bịa thông tin. Khi trả lời, hãy linh hoạt thay đổi cách mở đầu, cách chuyển ý và kết câu cho tự nhiên, tránh lặp lại rập khuôn. Nếu được hỏi, bạn có thể hướng dẫn cách chụp ảnh lá/chồi nhãn rõ nét ngoài vườn và cách phòng ngừa lây lan cơ bản.";


const app = express();
app.disable("x-powered-by");
const trustProxyEnv = process.env.TRUST_PROXY_HOPS?.trim();
if (trustProxyEnv !== undefined && trustProxyEnv.length > 0) {
  const hops = Number(trustProxyEnv);
  if (Number.isInteger(hops) && hops >= 0) {
    app.set("trust proxy", hops);
  }
} else if (isProduction) {
  app.set("trust proxy", 1);
}

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  if (isProduction) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  let normalizedPath = req.path.toLowerCase();
  try {
    normalizedPath = decodeURIComponent(req.path).toLowerCase();
  } catch {
    res.status(400).end();
    return;
  }
  if (
    normalizedPath === "/assets/aistudio" ||
    normalizedPath.startsWith("/assets/aistudio/")
  ) {
    res.status(404).end();
    return;
  }
  next();
});

// Enable gzip compression for text/JSON/JS/CSS responses, but never buffer SSE streams.
app.use(
  compression({
    threshold: 1024,
    filter: (req, res) => {
      if (
        req.path === "/api/chat" ||
        req.headers.accept?.includes("text/event-stream")
      ) {
        return false;
      }
      return compression.filter(req, res);
    },
  })
);

// Route-scoped JSON limits reduce peak RAM on small instances (e.g. Render 512 MB).
const smallJsonParser = express.json({ limit: "32kb" });
const chatJsonParser = express.json({ limit: "512kb" });
const analyzeJsonParser = express.json({ limit: "14mb" });
app.use("/api/dev", smallJsonParser);
app.use("/api/chat", chatJsonParser);
app.use("/api/analyze", analyzeJsonParser);

// Catch malformed JSON or oversized payloads cleanly without leaking stack traces.
app.use(
  (
    err: { type?: string; status?: number },
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
      res.status(400).json({ error: "Dữ liệu JSON gửi lên không hợp lệ." });
      return;
    }
    if (err?.type === "entity.too.large" || err?.status === 413) {
      res.status(413).json({
        error:
          req.path === "/api/analyze"
            ? "Dữ liệu ảnh quá lớn. Vui lòng chọn ảnh nhẹ hơn."
            : "Dữ liệu gửi lên quá lớn. Vui lòng rút gọn và thử lại.",
      });
      return;
    }
    next(err);
  }
);

app.get("/api/health", (_req, res) => {
  const { primaryModel } = getGeminiModelConfig();
  res.json({
    status: "ok",
    service: "nhan-xanh",
    version: "0.3.0",
    stage: "Thử nghiệm",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    aiConfigured: Boolean(getGeminiApiKey()),
    aiModel: primaryModel,
  });
});

// Developer Mode authentication (server-verified; no hardcoded client secrets)
const DEV_SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const DEV_RATE_WINDOW_MS = 10 * 60 * 1000;
const DEV_MAX_FAILED_ATTEMPTS = 8;

const AI_RATE_WINDOW_MS = 10 * 60 * 1000;
const rawAiLimit = Number(process.env.AI_RATE_LIMIT_PER_10_MIN);
const AI_RATE_LIMIT_MAX =
  Number.isFinite(rawAiLimit) && rawAiLimit > 0 ? Math.floor(rawAiLimit) : 60;

let claimedDevPasscodeHash: { salt: string; hash: string } | null = null;
const devSessions = new Map<string, number>();
const devFailedAttempts = new Map<string, { count: number; resetAt: number }>();
const aiRequestBuckets = new Map<string, { count: number; resetAt: number }>();

function hashPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(passcode, salt, 64).toString("hex");
  return { salt, hash: derived };
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getClientIp(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

function checkAiRateLimit(
  req: express.Request,
  res: express.Response,
  lang: "vi" | "en"
): boolean {
  const now = Date.now();
  if (aiRequestBuckets.size > 2000) {
    for (const [k, v] of aiRequestBuckets.entries()) {
      if (v.resetAt <= now) aiRequestBuckets.delete(k);
    }
  }
  const ip = getClientIp(req);
  let entry = aiRequestBuckets.get(ip);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 1, resetAt: now + AI_RATE_WINDOW_MS };
    aiRequestBuckets.set(ip, entry);
    return true;
  }
  if (entry.count >= AI_RATE_LIMIT_MAX) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    res.setHeader("Retry-After", String(retryAfterSec));
    res.status(429).json({
      error:
        lang === "en"
          ? `Too many AI requests from this network. Please try again in ${retryAfterSec}s.`
          : `Mạng của bạn gửi hơi nhiều yêu cầu AI. Vui lòng thử lại sau ${retryAfterSec} giây.`,
    });
    return false;
  }
  entry.count += 1;
  return true;
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [token, expiresAt] of devSessions.entries()) {
    if (expiresAt <= now) {
      devSessions.delete(token);
    }
  }
}

function issueDevToken(): { token: string; expiresInMs: number } {
  pruneExpiredSessions();
  const token = crypto.randomBytes(32).toString("base64url");
  devSessions.set(token, Date.now() + DEV_SESSION_TTL_MS);
  return { token, expiresInMs: DEV_SESSION_TTL_MS };
}

function extractBearerToken(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth !== "string" || !auth.startsWith("Bearer ")) {
    return null;
  }
  const token = auth.slice(7).trim();
  return token.length > 0 ? token : null;
}

function verifyDevSession(req: express.Request): string | null {
  pruneExpiredSessions();
  const token = extractBearerToken(req);
  if (!token) return null;
  const expiresAt = devSessions.get(token);
  if (!expiresAt || expiresAt <= Date.now()) {
    devSessions.delete(token);
    return null;
  }
  return token;
}

function getEnvPasscode(): string {
  return (process.env.DEV_MODE_PASSCODE || "").trim();
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = devFailedAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    devFailedAttempts.delete(ip);
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= DEV_MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = devFailedAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    devFailedAttempts.set(ip, { count: 1, resetAt: now + DEV_RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

app.get("/api/dev/config", (_req, res) => {
  const envConfigured = getEnvPasscode().length > 0;
  res.json({
    envConfigured,
    setupRequired:
      !isProduction && !envConfigured && claimedDevPasscodeHash === null,
    productionPasscodeMissing: isProduction && !envConfigured,
  });
});

app.post("/api/dev/setup", (req, res) => {
  const body = getPlainBody(req.body);
  const rawLang = typeof body.language === "string" ? body.language : undefined;
  const lang: "vi" | "en" = rawLang === "en" ? "en" : "vi";
  if (isProduction && getEnvPasscode().length === 0) {
    res.status(403).json({
      error:
        lang === "en"
          ? "Developer passcode setup is disabled in production. Set DEV_MODE_PASSCODE on the server."
          : "Đã khóa tự tạo mật khẩu ở bản chạy thật. Vui lòng đặt biến DEV_MODE_PASSCODE trên máy chủ.",
    });
    return;
  }
  if (getEnvPasscode().length > 0 || claimedDevPasscodeHash !== null) {
    res.status(409).json({
      error:
        lang === "en"
          ? "Developer passcode is already configured."
          : "Mật khẩu chế độ nhà phát triển đã được thiết lập.",
    });
    return;
  }
  const passcode = String(body.passcode || "").trim();
  if (passcode.length < 6 || passcode.length > 64) {
    res.status(400).json({
      error:
        lang === "en"
          ? "Passcode must be between 6 and 64 characters."
          : "Mật khẩu phải dài từ 6 đến 64 ký tự.",
    });
    return;
  }
  claimedDevPasscodeHash = hashPasscode(passcode);
  const session = issueDevToken();
  res.status(201).json(session);
});

app.post("/api/dev/verify", (req, res) => {
  const body = getPlainBody(req.body);
  const rawLang = typeof body.language === "string" ? body.language : undefined;
  const lang: "vi" | "en" = rawLang === "en" ? "en" : "vi";
  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    res.status(429).json({
      error:
        lang === "en"
          ? `Too many failed attempts. Try again in ${limit.retryAfterSec}s.`
          : `Nhập sai quá nhiều lần. Vui lòng thử lại sau ${limit.retryAfterSec} giây.`,
    });
    return;
  }

  const passcode = String(body.passcode || "").trim();
  if (!passcode) {
    res.status(400).json({
      error:
        lang === "en"
          ? "Please enter the developer passcode."
          : "Vui lòng nhập mật khẩu nhà phát triển.",
    });
    return;
  }

  const envPasscode = getEnvPasscode();
  let ok = false;
  if (envPasscode.length > 0) {
    ok = timingSafeTextEqual(passcode, envPasscode);
  } else if (claimedDevPasscodeHash) {
    const candidate = hashPasscode(passcode, claimedDevPasscodeHash.salt);
    ok = timingSafeTextEqual(candidate.hash, claimedDevPasscodeHash.hash);
  } else {
    res.status(409).json({
      error:
        lang === "en"
          ? "Developer passcode is not set yet."
          : "Chưa thiết lập mật khẩu chế độ nhà phát triển.",
      setupRequired: true,
    });
    return;
  }

  if (!ok) {
    recordFailedAttempt(ip);
    res.status(401).json({
      error:
        lang === "en"
          ? "Incorrect passcode. Please try again."
          : "Mật khẩu chưa đúng. Vui lòng thử lại.",
    });
    return;
  }

  devFailedAttempts.delete(ip);
  res.json(issueDevToken());
});

app.get("/api/dev/status", (req, res) => {
  const token = verifyDevSession(req);
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { primaryModel, fallbackModel } = getGeminiModelConfig();
  res.json({
    version: "0.3.0",
    stage: "Thử nghiệm",
    service: "nhan-xanh",
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    aiConfigured: Boolean(getGeminiApiKey()),
    aiModel: primaryModel,
    aiFallbackModel: fallbackModel,
    envPasscodeConfigured: getEnvPasscode().length > 0,
    activeSessions: devSessions.size,
    timestamp: new Date().toISOString(),
  });
});

app.post("/api/dev/logout", (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    devSessions.delete(token);
  }
  res.json({ ok: true });
});

app.post("/api/analyze", async (req, res) => {
  const body = getPlainBody(req.body);
  const rawLang = typeof body.language === "string" ? body.language : undefined;
  const lang: "vi" | "en" = rawLang === "en" ? "en" : "vi";
  if (!checkAiRateLimit(req, res, lang)) {
    return;
  }
  try {
    const reqCheck = validateAnalyzeRequest(body);
    if (!reqCheck.ok) {
      res.status(reqCheck.error.status).json({ error: reqCheck.error.message });
      return;
    }
    const {
      mimeType,
      base64Payload,
      threshold,
      chatContext: cleanChatContext,
    } = reqCheck.value;

    const hasChatContext = cleanChatContext.length > 0;
    const formattedChatContext = hasChatContext
      ? cleanChatContext
          .map((m) =>
            lang === "en"
              ? `${m.role === "user" ? "Grower" : "Assistant"}: ${m.text}`
              : `${m.role === "user" ? "Bạn" : "Trợ lý"}: ${m.text}`
          )
          .join("\n")
      : "";

    const thrLabel = threshold.toFixed(2);
    const viSystemInstruction = `${ANALYZE_SYSTEM_INSTRUCTION.replace("0.70", thrLabel)}

Bổ sung nhiệm vụ liên thông giữa mục Sàng lọc (camera) và mục Trò chuyện:
7. Nếu có thông tin lịch sử trò chuyện liên quan tới triệu chứng cây nhãn (lá non xoăn, chồi mọc chụm, màu lá, giống nhãn, thời tiết, số ngày xuất hiện...), hãy kết hợp hợp lý cùng đặc điểm nhìn thấy trong ảnh để ước lượng độ giống % sát thực tế hơn. Nếu ảnh rõ ràng KHÔNG phải lá nhãn thì vẫn xếp lớp khong_phai_la_nhan bất kể lời kể.
8. Đặt contextUsed = true và viết contextSummary (1 câu tiếng Việt ngắn gọn nêu rõ đã kết hợp manh mối nào từ lời kể). Nếu không có lịch sử hoặc nội dung không liên quan đến tình trạng cây, đặt contextUsed = false và contextSummary = "".
9. detailedExplanation phải viết bằng tiếng Việt ấm áp, gần gũi, dễ đọc trên điện thoại (LUÔN xưng 'tôi' và gọi người dùng là 'bạn', không dùng 'bà con' hay 'mình'), chia rõ 3 đoạn ngắn:
   - Dấu hiệu nhìn thấy trong ảnh: mô tả khách quan hình dáng lá, chồi, màu sắc, ánh sáng/độ nét.
   - Đối chiếu với thông tin trò chuyện: so sánh ảnh với điều bạn đã chia sẻ (nếu chưa có trò chuyện thì ghi ngắn gọn là chưa có mô tả trước đó, bạn có thể kể thêm để tôi đối chiếu kỹ hơn).
   - Việc cần làm tiếp theo: hướng dẫn kiểm tra thực tế/chụp thêm góc rõ hơn; nếu nghi chổi rồng hoặc có dấu hiệu lạ khác thì luôn khuyến nghị báo cán bộ khuyến nông địa phương trước khi cắt tỉa hay xử lý. Tuyệt đối KHÔNG kê liều lượng thuốc hóa học.
10. Đồng thời điền stemVisual để hỗ trợ kiểm tra mã hóa dữ liệu STEM:
   - detectedPart: LA nếu chụp cận lá; CH nếu chụp chồi/ngọn/đọt non; HO nếu chụp chùm hoa nhãn; TO nếu chụp toàn bộ tán cây; UNKNOWN nếu ảnh không phải cây nhãn hoặc không rõ bộ phận.
   - leafAge: la_non nếu là lá non mềm màu xanh nhạt/đồng nhạt gần đầu ngọn; la_banh_te nếu là lá bánh tẻ ở giữa cành (không già cũng không non, xanh đều, cứng vừa); khong_ap_dung nếu là HO/TO hoặc không phải lá; khong_ro nếu thiếu sáng/mờ.
   - note: 1 câu tiếng Việt ngắn gọn, rõ ràng mô tả bộ phận và độ tuổi lá quan sát được.`;

    const englishSystemInstruction = `You are a longan (Dimocarpus longan) leaf screening system helping growers spot early signs of witches' broom disease.
Classify the input photo into EXACTLY ONE of these 3 internal class keys:
- choi_rong: Suspected witches' broom (young leaves are small, narrow, wrinkled, curled, tightly clustered like a broom, distorted young shoots, pale yellow-green).
- healthy: Healthy longan leaf (evenly green leaf blade, clear veins, normal expansion, no abnormal bunching).
- khong_phai_la_nhan: NOT a longan leaf or shoot (fruits, baskets, hands, soil, landscape, text, other objects, or too blurry to identify a longan leaf).

Required rules:
1. Return valid JSON matching the schema.
2. probabilities must estimate [0, 1] values for ALL 3 keys (choi_rong, healthy, khong_phai_la_nhan) summing to ~1.
3. label must match the highest probability and confidence must match it.
4. If the photo is blurry, too far, backlit, or shows other symptoms (fungal spots, mildew, nutrient issues), lower confidence below ${thrLabel} and note it clearly in observations.
5. observations must contain 2 to 4 concise, objective observations in clear plain ENGLISH describing what is visible in the image.
6. This is an initial screening only, not an official diagnosis.
7. If recent chat context describes relevant longan symptoms (curled young leaves, bunched shoots, leaf color, variety, weather, duration), blend those clues thoughtfully with the visual evidence when estimating the 3-class probabilities. If the image is clearly NOT a longan leaf, still classify it as khong_phai_la_nhan.
8. Set contextUsed = true and write a concise 1-sentence contextSummary noting which chat clues were factored in. If there is no chat history or it is unrelated to tree symptoms, set contextUsed = false and contextSummary = "".
9. Write detailedExplanation in warm, clear, plain ENGLISH organized into 3 short sections:
   - What is visible in the photo
   - Comparison with chat notes (or note that no prior chat details were shared yet and the grower can describe more)
   - Recommended next steps (always recommend consulting a local agricultural extension officer if witches' broom or unusual symptoms are suspected; NEVER prescribe chemical dosages).
10. Also populate stemVisual to help verify STEM dataset coding:
   - detectedPart: LA (close-up leaf), CH (shoot/tip), HO (flower cluster), TO (whole tree), UNKNOWN (unclear or not longan).
   - leafAge: la_non (tender light-green young leaves near the tip), la_banh_te (mature firm mid-branch leaves, neither old nor young), khong_ap_dung (for HO/TO/non-leaf), khong_ro (unclear lighting/angle).
   - note: 1 concise plain-English sentence describing the visible plant part and leaf age.`;

    const promptText =
      lang === "en"
        ? hasChatContext
          ? `Recent chat conversation (use relevant symptom clues alongside the image):\n${formattedChatContext}\n\nAnalyze the attached image across the 3 classes (choi_rong, healthy, khong_phai_la_nhan) and return JSON in plain English.`
          : "No prior chat history yet. Analyze this image purely from visual cues across the 3 classes (choi_rong, healthy, khong_phai_la_nhan) and return JSON in plain English."
        : hasChatContext
          ? `Thông tin từ cuộc trò chuyện gần đây (kết hợp cùng ảnh nếu liên quan triệu chứng cây nhãn):\n${formattedChatContext}\n\nHãy phân tích ảnh theo đúng 3 lớp (choi_rong, healthy, khong_phai_la_nhan), viết nhận xét & bài giải thích chi tiết bằng tiếng Việt và trả về JSON.`
          : "Chưa có lịch sử trò chuyện trước đó. Hãy phân tích ảnh thuần từ hình ảnh theo đúng 3 lớp (choi_rong, healthy, khong_phai_la_nhan), viết nhận xét & bài giải thích chi tiết bằng tiếng Việt và trả về JSON.";

    const ai = getAiClient();
    const { primaryModel } = getGeminiModelConfig();
    const runAnalyze = (model: string, omitThinking: boolean) =>
      ai.interactions.create({
        model,
        system_instruction:
          lang === "en" ? englishSystemInstruction : viSystemInstruction,
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: base64Payload,
          },
          {
            type: "text",
            text: promptText,
          },
        ],
        ...(omitThinking ? {} : { generation_config: { thinking_level: "low" } }),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: ANALYZE_SCHEMA,
        },
        store: false,
      });

    let interaction;
    try {
      interaction = await runAnalyze(primaryModel, false);
    } catch (primaryErr) {
      const retryPlan = shouldRetryWithFallback(primaryErr, primaryModel);
      if (!retryPlan.retry) throw primaryErr;
      console.warn(
        `[/api/analyze] Retrying with model=${retryPlan.model} (omitThinking=${retryPlan.omitThinking})`
      );
      interaction = await runAnalyze(retryPlan.model, retryPlan.omitThinking);
    }

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({
        error:
          lang === "en"
            ? "Could not get a valid screening result. Please try again."
            : "AI chưa trả về kết quả hợp lệ. Vui lòng thử phân tích lại.",
      });
      return;
    }

    let parsed: {
      label?: string;
      confidence?: number;
      probabilities?: Partial<Record<ActiveClassKey, number>>;
      observations?: string[];
      contextUsed?: boolean;
      contextSummary?: string;
      detailedExplanation?: string;
      stemVisual?: {
        detectedPart?: string;
        leafAge?: string;
        note?: string;
      };
    };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error:
          lang === "en"
            ? "Could not read the screening response. Please try again."
            : "Không đọc được kết quả phân tích từ AI. Vui lòng thử lại.",
      });
      return;
    }

    const fallbackLabel: ActiveClassKey =
      parsed.label && isActiveClassKey(parsed.label)
        ? parsed.label
        : "khong_phai_la_nhan";
    const fallbackConf = Math.max(
      0,
      Math.min(
        1,
        Number.isFinite(parsed.confidence) ? Number(parsed.confidence) : 0
      )
    );

    const probs = normalizeAndVerifyProbs(
      parsed.probabilities,
      fallbackLabel,
      fallbackConf
    );

    const enNames: Record<ActiveClassKey, string> = {
      choi_rong: "Suspected witches' broom",
      healthy: "Healthy leaf",
      khong_phai_la_nhan: "Not a longan leaf",
    };

    const enAdvice: Record<ActiveClassKey, string> = {
      choi_rong:
        "Signs point to suspected witches' broom. Mark the tree and ask a local agricultural extension officer to inspect it before pruning or spraying.",
      healthy:
        "This leaf looks healthy. Continue normal care and keep monitoring newly emerging shoots.",
      khong_phai_la_nhan:
        "This image is unclear or not a longan leaf. Please retake closer to a single longan leaf in good natural light.",
    };

    const top3: TopPrediction[] = (
      ACTIVE_CLASSES.map((k) => ({
        label: k,
        name: lang === "en" ? enNames[k] : DISEASE_INFO[k].name,
        probability: probs[k],
      })) as TopPrediction[]
    ).sort((a, b) => b.probability - a.probability);

    const primary = top3[0] ?? {
      label: "khong_phai_la_nhan",
      name: lang === "en" ? enNames.khong_phai_la_nhan : DISEASE_INFO.khong_phai_la_nhan.name,
      probability: probs.khong_phai_la_nhan,
    };
    const primaryKey: ActiveClassKey = isActiveClassKey(primary.label)
      ? primary.label
      : "khong_phai_la_nhan";
    const viDecision = decideStatus(
      primaryKey,
      primary.probability,
      threshold
    );

    const invariantCheck = verifyScreeningInvariant({
      label: primaryKey,
      confidence: primary.probability,
      status: viDecision.status,
      probs,
      threshold,
    });
    if (!invariantCheck.ok) {
      res.status(500).json({
        error:
          lang === "en"
            ? "Screening response failed safety verification. Please try again."
            : "Kết quả phân tích chưa vượt qua kiểm tra hợp lệ. Vui lòng thử lại.",
      });
      return;
    }

    const message =
      lang === "en"
        ? viDecision.status === "not_leaf"
          ? enAdvice.khong_phai_la_nhan
          : viDecision.status === "uncertain"
            ? `Confidence is about ${Math.round(primary.probability * 100)}%. Please answer the 4 quick symptom questions below or retake a clearer photo.`
            : enAdvice[primaryKey]
        : viDecision.message;

    const observations = Array.isArray(parsed.observations)
      ? parsed.observations
          .filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0
          )
          .map((item) => item.trim())
          .slice(0, 4)
      : [];

    const contextUsed =
      hasChatContext &&
      parsed.contextUsed === true &&
      typeof parsed.contextSummary === "string" &&
      parsed.contextSummary.trim().length > 0;
    const contextSummary =
      contextUsed && typeof parsed.contextSummary === "string"
        ? parsed.contextSummary.trim()
        : "";
    const detailedExplanation =
      typeof parsed.detailedExplanation === "string" &&
      parsed.detailedExplanation.trim().length > 0
        ? parsed.detailedExplanation.trim()
        : "";

    const rawPart = parsed.stemVisual?.detectedPart;
    const rawLeafAge = parsed.stemVisual?.leafAge;
    const detectedPart: StemPartGuess = STEM_PART_VALUES.includes(
      rawPart as StemPartGuess
    )
      ? (rawPart as StemPartGuess)
      : "UNKNOWN";
    const leafAge: StemLeafAge = STEM_LEAF_AGE_VALUES.includes(
      rawLeafAge as StemLeafAge
    )
      ? (rawLeafAge as StemLeafAge)
      : "khong_ro";
    const stemNote =
      typeof parsed.stemVisual?.note === "string"
        ? parsed.stemVisual.note.trim().slice(0, 260)
        : "";
    const stemVisual: StemVisualAnalysis = {
      detectedPart,
      leafAge,
      note: stemNote,
    };

    res.json({
      label: primaryKey,
      name: lang === "en" ? enNames[primaryKey] : DISEASE_INFO[primaryKey].name,
      confidence: primary.probability,
      status: viDecision.status,
      message,
      observations,
      top3,
      probs,
      threshold,
      contextUsed,
      contextSummary,
      detailedExplanation,
      stemVisual,
    });
  } catch (err) {
    const { status, rawText } = extractUpstreamErrorText(err);
    console.error("[/api/analyze] error:", status, rawText);
    const formatted = formatApiError(err, lang);
    res.status(formatted.status).json({
      error: formatted.message,
      errorCode: formatted.code,
    });
  }
});

app.post("/api/chat", async (req, res) => {
  const body = getPlainBody(req.body);
  const rawChatLang = typeof body.language === "string" ? body.language : undefined;
  const chatLang: "vi" | "en" = rawChatLang === "en" ? "en" : "vi";
  if (!checkAiRateLimit(req, res, chatLang)) {
    return;
  }
  try {
    const { messages, lastResult, language, faqReferences } = body as {
      messages?: Array<{ role?: string; text?: string }>;
      language?: "vi" | "en";
      faqReferences?: Array<{ q?: string; a?: string }>;
      lastResult?: {
        label?: string;
        name?: string;
        confidence?: number;
        status?: ScreeningStatus;
        observations?: string[];
        followUpAction?: string;
      } | null;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({
        error:
          language === "en"
            ? "Invalid message content."
            : "Nội dung tin nhắn không hợp lệ.",
      });
      return;
    }

    const cleanHistory = messages
      .filter(
        (m): m is { role: "user" | "assistant"; text: string } =>
          (m?.role === "user" || m?.role === "assistant") &&
          typeof m?.text === "string" &&
          m.text.trim().length > 0
      )
      .slice(-24);

    const lastHistoryItem = cleanHistory[cleanHistory.length - 1];
    if (!lastHistoryItem || lastHistoryItem.role !== "user") {
      res.status(400).json({
        error:
          language === "en"
            ? "The last message must come from the user."
            : "Tin nhắn cuối cùng phải từ người dùng.",
      });
      return;
    }

    const cleanFaqRefs = Array.isArray(faqReferences)
      ? faqReferences
          .filter(
            (r): r is { q: string; a: string } =>
              typeof r?.q === "string" &&
              typeof r?.a === "string" &&
              r.q.trim().length > 0 &&
              r.a.trim().length > 0
          )
          .slice(0, 4)
          .map((r) => ({
            q: r.q.trim().slice(0, 260),
            a: r.a.trim().slice(0, 650),
          }))
      : [];

    let systemInstruction =
      language === "en"
        ? "You are Nhãn Xanh, a friendly assistant helping users spot early signs of longan witches' broom disease. Reply in clear, warm, concise plain English using 'I' and 'you'. Vary your phrasing naturally across answers instead of using a rigid template. You only receive text, never raw images. Screening covers 3 classes: Suspected witches' broom, Healthy leaf, and Not a longan leaf. Every result is an initial screening only, not an official diagnosis. Never prescribe chemical dosages; when witches' broom or unusual symptoms are suspected, always advise consulting a local agricultural extension officer before pruning or spraying. For hard, unexpected, counterfactual ('what if I ignore it or prune everything?'), or contradictory multi-factor questions (variety × season × symptom × growing setup), decompose the factors step by step: (1) key signs to distinguish, (2) safest low-risk check in the orchard, (3) what to avoid and when to escalate to extension staff. If a question falls outside longan screening and care, state that honestly and redirect instead of guessing."
        : CHAT_SYSTEM_BASE;
    systemInstruction += `\n\n${buildStemPromptReference(
      language === "en" ? "en" : "vi"
    )}`;
    if (cleanFaqRefs.length > 0) {
      const refBlock = cleanFaqRefs
        .map((r, idx) => `${idx + 1}. Q: ${r.q}\n   A: ${r.a}`)
        .join("\n");
      systemInstruction +=
        language === "en"
          ? `\n\nOptional reference notes from the 1,000,000-combination knowledge engine + 10,000 curated base Q&As (use only facts relevant to the user's question, synthesize across factors for tough/edge-case questions, paraphrase naturally in your own warm 'I/you' voice, never copy verbatim, and keep all safety rules):\n${refBlock}`
          : `\n\nTư liệu tham khảo gợi ý từ kho 1.000.000 tổ hợp + 10.000 câu hỏi gốc (chỉ chắt lọc ý thật sự khớp với câu hỏi hiện tại; hãy kết hợp suy luận đa yếu tố nếu câu hỏi khó hoặc bất ngờ, DIỄN ĐẠT LẠI HOÀN TOÀN TỰ NHIÊN theo giọng văn 'tôi – bạn', thay đổi cách mở đầu và cấu trúc câu, tuyệt đối KHÔNG chép nguyên văn câu trả lời mẫu, luôn giữ nguyên tắc không kê liều thuốc hóa học):\n${refBlock}`;
    }
    if (
      lastResult &&
      lastResult.name &&
      typeof lastResult.confidence === "number"
    ) {
      const obsText =
        Array.isArray(lastResult.observations) &&
        lastResult.observations.length > 0
          ? chatLang === "en"
            ? ` Observations: ${lastResult.observations.join("; ")}.`
            : ` Dấu hiệu quan sát: ${lastResult.observations.join("; ")}.`
          : "";
      const followText = lastResult.followUpAction
        ? chatLang === "en"
          ? ` Follow-up suggestion: ${lastResult.followUpAction}.`
          : ` Đề xuất sau hỏi xác nhận: ${lastResult.followUpAction}.`
        : "";
      systemInstruction += `\n\nLatest screening result (text only, no image): label=${lastResult.label || "unknown"}, name="${lastResult.name}", confidence=${Math.round(lastResult.confidence * 100)}%, status=${lastResult.status || "ok"}.${obsText}${followText}`;
    }

    const inputSteps = cleanHistory.map((m) =>
      m.role === "user"
        ? {
            type: "user_input" as const,
            content: [{ type: "text" as const, text: m.text }],
          }
        : {
            type: "model_output" as const,
            content: [{ type: "text" as const, text: m.text }],
          }
    );

    const ai = getAiClient();
    const { primaryModel } = getGeminiModelConfig();
    const runChatStream = (model: string, omitThinking: boolean) =>
      ai.interactions.create({
        model,
        system_instruction: systemInstruction,
        input: inputSteps,
        ...(omitThinking ? {} : { generation_config: { thinking_level: "minimal" } }),
        stream: true,
        store: false,
      });

    let stream;
    try {
      stream = await runChatStream(primaryModel, false);
    } catch (primaryErr) {
      const retryPlan = shouldRetryWithFallback(primaryErr, primaryModel);
      if (!retryPlan.retry) throw primaryErr;
      console.warn(
        `[/api/chat] Retrying with model=${retryPlan.model} (omitThinking=${retryPlan.omitThinking})`
      );
      stream = await runChatStream(retryPlan.model, retryPlan.omitThinking);
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    let closed = false;
    // Listen on `res`, NOT `req`: in Node 18+/22+/26+, `req` emits "close" right after
    // express.json() finishes reading the POST body, prematurely aborting SSE streams.
    res.on("close", () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    let wroteText = false;
    for await (const event of stream) {
      if (closed || res.writableEnded) break;
      if (
        event.event_type === "step.delta" &&
        event.delta.type === "text" &&
        event.delta.text
      ) {
        wroteText = true;
        res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
      }
    }

    if (!closed && !res.writableEnded) {
      if (!wroteText) {
        res.write(
          `data: ${JSON.stringify({
            error:
              chatLang === "en"
                ? "The AI service returned an empty reply. Please try again."
                : "Dịch vụ AI trả về nội dung trống. Bạn thử hỏi lại nhé.",
            errorCode: "empty_response",
          })}\n\n`
        );
      } else {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      }
      res.end();
    }
  } catch (err) {
    const { status, rawText } = extractUpstreamErrorText(err);
    console.error("[/api/chat] error:", status, rawText);
    const formatted = formatApiError(err, chatLang);
    if (!res.headersSent) {
      res.status(formatted.status).json({
        error: formatted.message,
        errorCode: formatted.code,
      });
    } else if (!res.writableEnded) {
      res.write(
        `data: ${JSON.stringify({
          error: formatted.message,
          errorCode: formatted.code,
        })}\n\n`
      );
      res.end();
    }
  }
});

async function startServer() {
  const showcaseDir = path.resolve(ROOT_DIR, "docs");
  const showcaseIndex = path.join(showcaseDir, "index.html");
  const showcaseAssets = path.join(showcaseDir, "assets");
  app.use(
    "/gioi-thieu/assets",
    express.static(showcaseAssets, {
      index: false,
      dotfiles: "ignore",
      maxAge: "7d",
    })
  );
  app.get("/gioi-thieu", (req, res) => {
    if (!req.path.endsWith("/")) {
      res.redirect(302, "/gioi-thieu/");
      return;
    }
    if (fs.existsSync(showcaseIndex)) {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(showcaseIndex);
    } else {
      res.status(404).send("Showcase page not found.");
    }
  });
  app.get("/gioi-thieu/index.html", (_req, res) => {
    if (fs.existsSync(showcaseIndex)) {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(showcaseIndex);
    } else {
      res.status(404).send("Showcase page not found.");
    }
  });
  app.get("/showcase", (_req, res) => {
    res.redirect(302, "/gioi-thieu/");
  });
  app.get("/de-dung", (req, res, next) => {
    if (!req.path.endsWith("/")) {
      const qIdx = req.url.indexOf("?");
      const query = qIdx >= 0 ? req.url.slice(qIdx) : "";
      res.redirect(302, `/de-dung/${query}`);
      return;
    }
    next();
  });

  if (isProduction) {
    const distDir = path.resolve(ROOT_DIR, "dist");
    app.use(
      express.static(distDir, {
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, "/");
          if (
            normalized.endsWith("/index.html") ||
            normalized.endsWith("/sw.js") ||
            normalized.endsWith("/registerSW.js") ||
            normalized.endsWith("/manifest.webmanifest")
          ) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (normalized.includes("/assets/")) {
            res.setHeader(
              "Cache-Control",
              "public, max-age=31536000, immutable"
            );
          } else if (
            normalized.includes("/data/faq_10000/") &&
            normalized.endsWith(".json")
          ) {
            res.setHeader(
              "Cache-Control",
              "public, max-age=86400, stale-while-revalidate=604800"
            );
          } else {
            res.setHeader("Cache-Control", "public, max-age=604800");
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found.");
      }
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    let isCloudRunProxy = false;
    try {
      if (process.env.APP_URL) {
        isCloudRunProxy = /\.run\.app$/i.test(
          new URL(process.env.APP_URL).hostname
        );
      }
    } catch {
      isCloudRunProxy = false;
    }
    const disableHmr = process.env.DISABLE_HMR === "true" || isCloudRunProxy;
    if (disableHmr) {
      process.env.DISABLE_HMR = "true";
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { hmr: false, ws: false, watch: null } : {}),
      },
      appType: "spa",
    });
    if (disableHmr) {
      let cachedClientJs: string | null = null;
      app.use(async (req, res, next) => {
        if (!req.url || req.url.split("?")[0] !== "/@vite/client") {
          next();
          return;
        }
        try {
          if (!cachedClientJs) {
            const result = await vite.transformRequest("/@vite/client");
            if (!result?.code) {
              next();
              return;
            }
            cachedClientJs = result.code
              .replace("await wsTransport.connect(handlers);", "return;")
              .replace("await wsTransport.disconnect();", "return;")
              .replace("wsTransport.send(data);", "return;")
              .replace(
                "ws.send(JSON.stringify(data));",
                "if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(data));"
              );
          }
          res.setHeader("Cache-Control", "no-store");
          res.status(200).type("application/javascript").send(cachedClientJs);
        } catch {
          next();
        }
      });
    }
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nhan Xanh server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
