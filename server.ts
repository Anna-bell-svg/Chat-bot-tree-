import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import {
  ACTIVE_CLASSES,
  DEFAULT_CONF_THRESHOLD,
  DISEASE_INFO,
  decideStatus,
  isActiveClassKey,
  type ActiveClassKey,
  type ScreeningStatus,
  type TopPrediction,
} from "./src/shared/longan.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT) || 3000;

const GEMINI_MODEL = "gemini-helium";
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error("Chưa cấu hình GEMINI_API_KEY trong môi trường máy chủ."),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const maybeErr = err as {
    status?: number;
    statusCode?: number;
    message?: string;
  };
  const code = maybeErr?.status || maybeErr?.statusCode || 500;
  const rawMessage = maybeErr?.message || "";

  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage) || code === 403) {
    return {
      status: code === 403 ? 403 : 400,
      message:
        "Khóa API không hợp lệ hoặc không có quyền truy cập. Vui lòng kiểm tra trong mục Settings > Secrets.",
    };
  }
  if (/RESOURCE_EXHAUSTED/i.test(rawMessage) || code === 429) {
    return {
      status: 429,
      message:
        "Hệ thống AI tạm thời vượt hạn mức yêu cầu. Vui lòng thử lại sau ít phút.",
    };
  }
  if (/GEMINI_API_KEY/i.test(rawMessage)) {
    return { status: 500, message: rawMessage };
  }
  if (code >= 400 && code < 500) {
    return {
      status: code,
      message:
        rawMessage ||
        "Yêu cầu gửi lên không hợp lệ. Vui lòng kiểm tra lại ảnh.",
    };
  }
  return {
    status: 500,
    message:
      "Không thể kết nối dịch vụ AI vào lúc này. Vui lòng thử lại sau.",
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
  },
  required: [
    "label",
    "confidence",
    "probabilities",
    "observations",
    "contextUsed",
    "contextSummary",
    "detailedExplanation",
  ],
};

const CHAT_SYSTEM_BASE =
  "Bạn là trợ lý Nhãn Xanh hỗ trợ bà con nông dân nhận biết sớm bệnh chổi rồng trên cây nhãn ở Việt Nam. Luôn trả lời bằng tiếng Việt giản dị, ấm áp, gần gũi, ngắn gọn và dễ làm theo; xưng mình/tôi và gọi người dùng là bà con hoặc bạn. Bạn chỉ nhận được thông tin dạng chữ, không nhận trực tiếp tệp ảnh. Phạm vi kiểm tra hiện tại gồm 3 tình trạng: Nghi bệnh chổi rồng, Lá khỏe mạnh và Không phải lá nhãn. Mọi kết quả đều chỉ là bước sàng lọc ban đầu, không thay thế kiểm tra trực tiếp. Tuyệt đối không tự ý kê liều thuốc hóa học; khi nghi bệnh chổi rồng hoặc có dấu hiệu lạ khác, luôn khuyến nghị bà con báo cho cán bộ khuyến nông địa phương để kiểm tra trước khi xử lý. Nếu được hỏi, bạn có thể hướng dẫn cách chụp ảnh lá/chồi nhãn rõ nét ngoài vườn và cách phòng ngừa lây lan cơ bản.";

function normalizeProbs(
  rawProbs: Partial<Record<ActiveClassKey, number>> | undefined,
  primaryLabel: ActiveClassKey,
  primaryConf: number
): Record<ActiveClassKey, number> {
  const base: Record<ActiveClassKey, number> = {
    choi_rong: 0,
    healthy: 0,
    khong_phai_la_nhan: 0,
  };

  let hasAny = false;
  if (rawProbs) {
    for (const k of ACTIVE_CLASSES) {
      const n = Number(rawProbs[k]);
      if (Number.isFinite(n) && n >= 0) {
        base[k] = n;
        hasAny = true;
      }
    }
  }

  if (!hasAny) {
    const rest = Math.max(0, 1 - primaryConf) / 2;
    for (const k of ACTIVE_CLASSES) {
      base[k] = k === primaryLabel ? primaryConf : rest;
    }
  }

  const sum = base.choi_rong + base.healthy + base.khong_phai_la_nhan;
  if (sum <= 0) {
    return {
      choi_rong: 0.3333,
      healthy: 0.3333,
      khong_phai_la_nhan: 0.3334,
    };
  }

  return {
    choi_rong: Number((base.choi_rong / sum).toFixed(4)),
    healthy: Number((base.healthy / sum).toFixed(4)),
    khong_phai_la_nhan: Number((base.khong_phai_la_nhan / sum).toFixed(4)),
  };
}

const app = express();
app.use(express.json({ limit: "14mb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "nhan-xanh",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

// Developer Mode authentication (server-verified; no hardcoded client secrets)
const DEV_SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const DEV_RATE_WINDOW_MS = 10 * 60 * 1000;
const DEV_MAX_FAILED_ATTEMPTS = 8;

let claimedDevPasscodeHash: { salt: string; hash: string } | null = null;
const devSessions = new Map<string, number>();
const devFailedAttempts = new Map<string, { count: number; resetAt: number }>();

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
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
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
    setupRequired: !envConfigured && claimedDevPasscodeHash === null,
  });
});

app.post("/api/dev/setup", (req, res) => {
  const rawLang = (req.body as { language?: string } | undefined)?.language;
  const lang: "vi" | "en" = rawLang === "en" ? "en" : "vi";
  if (getEnvPasscode().length > 0 || claimedDevPasscodeHash !== null) {
    res.status(409).json({
      error:
        lang === "en"
          ? "Developer passcode is already configured."
          : "Mật khẩu chế độ nhà phát triển đã được thiết lập.",
    });
    return;
  }
  const passcode = String(
    (req.body as { passcode?: unknown } | undefined)?.passcode || ""
  ).trim();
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
  const rawLang = (req.body as { language?: string } | undefined)?.language;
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

  const passcode = String(
    (req.body as { passcode?: unknown } | undefined)?.passcode || ""
  ).trim();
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
  res.json({
    version: "0.2.0",
    service: "nhan-xanh",
    nodeVersion: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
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
  const rawLang = (req.body as { language?: string } | undefined)?.language;
  const lang: "vi" | "en" = rawLang === "en" ? "en" : "vi";
  try {
    const {
      mimeType,
      data,
      threshold: rawThreshold,
      chatContext: rawChatContext,
    } = req.body as {
      mimeType?: string;
      data?: string;
      threshold?: number;
      language?: "vi" | "en";
      chatContext?: Array<{ role?: string; text?: string }>;
    };

    if (typeof mimeType !== "string" || !ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error:
          lang === "en"
            ? "Unsupported image format. Please choose JPEG, PNG, or WEBP."
            : "Định dạng ảnh không hỗ trợ. Vui lòng chọn ảnh JPEG, PNG hoặc WEBP.",
      });
      return;
    }
    if (typeof data !== "string" || data.length < 32) {
      res.status(400).json({
        error:
          lang === "en"
            ? "Image data is empty or invalid."
            : "Dữ liệu ảnh không hợp lệ hoặc bị trống.",
      });
      return;
    }

    const threshold =
      typeof rawThreshold === "number" &&
      Number.isFinite(rawThreshold) &&
      rawThreshold >= 0.5 &&
      rawThreshold <= 0.95
        ? rawThreshold
        : DEFAULT_CONF_THRESHOLD;

    const cleanChatContext = Array.isArray(rawChatContext)
      ? rawChatContext
          .filter(
            (m): m is { role: "user" | "assistant"; text: string } =>
              (m?.role === "user" || m?.role === "assistant") &&
              typeof m?.text === "string" &&
              m.text.trim().length > 0
          )
          .slice(-12)
          .map((m) => ({
            role: m.role,
            text: m.text.trim().slice(0, 400),
          }))
      : [];

    const hasChatContext = cleanChatContext.length > 0;
    const formattedChatContext = hasChatContext
      ? cleanChatContext
          .map((m) =>
            lang === "en"
              ? `${m.role === "user" ? "Grower" : "Assistant"}: ${m.text}`
              : `${m.role === "user" ? "Bà con" : "Trợ lý"}: ${m.text}`
          )
          .join("\n")
      : "";

    const base64Payload = data.replace(
      /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
      ""
    );
    const byteLength = Buffer.byteLength(base64Payload, "base64");
    if (byteLength > MAX_IMAGE_BYTES) {
      res.status(413).json({
        error:
          lang === "en"
            ? "Image is too large (max 8MB). Please select a smaller photo."
            : "Kích thước ảnh quá lớn (tối đa 8MB). Vui lòng chọn ảnh nhỏ hơn.",
      });
      return;
    }

    const thrLabel = threshold.toFixed(2);
    const viSystemInstruction = `${ANALYZE_SYSTEM_INSTRUCTION.replace("0.70", thrLabel)}

Bổ sung nhiệm vụ liên thông giữa mục Sàng lọc (camera) và mục Trò chuyện:
7. Nếu có thông tin lịch sử trò chuyện liên quan tới triệu chứng cây nhãn (lá non xoăn, chồi mọc chụm, màu lá, giống nhãn, thời tiết, số ngày xuất hiện...), hãy kết hợp hợp lý cùng đặc điểm nhìn thấy trong ảnh để ước lượng độ giống % sát thực tế hơn. Nếu ảnh rõ ràng KHÔNG phải lá nhãn thì vẫn xếp lớp khong_phai_la_nhan bất kể lời kể.
8. Đặt contextUsed = true và viết contextSummary (1 câu tiếng Việt ngắn gọn nêu rõ đã kết hợp manh mối nào từ lời kể). Nếu không có lịch sử hoặc nội dung không liên quan đến tình trạng cây, đặt contextUsed = false và contextSummary = "".
9. detailedExplanation phải viết bằng tiếng Việt ấm áp, gần gũi, dễ đọc trên điện thoại cho bà con (xưng mình, gọi bà con), chia rõ 3 đoạn ngắn:
   - Dấu hiệu nhìn thấy trong ảnh: mô tả khách quan hình dáng lá, chồi, màu sắc, ánh sáng/độ nét.
   - Đối chiếu với thông tin trò chuyện: so sánh ảnh với điều bà con đã chia sẻ (nếu chưa có trò chuyện thì ghi ngắn gọn là chưa có mô tả trước đó, bà con có thể kể thêm để mình đối chiếu kỹ hơn).
   - Việc cần làm tiếp theo: hướng dẫn kiểm tra thực tế/chụp thêm góc rõ hơn; nếu nghi chổi rồng hoặc có dấu hiệu lạ khác thì luôn khuyến nghị báo cán bộ khuyến nông địa phương trước khi cắt tỉa hay xử lý. Tuyệt đối KHÔNG kê liều lượng thuốc hóa học.`;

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
   - Recommended next steps (always recommend consulting a local agricultural extension officer if witches' broom or unusual symptoms are suspected; NEVER prescribe chemical dosages).`;

    const promptText =
      lang === "en"
        ? hasChatContext
          ? `Recent chat conversation (use relevant symptom clues alongside the image):\n${formattedChatContext}\n\nAnalyze the attached image across the 3 classes (choi_rong, healthy, khong_phai_la_nhan) and return JSON in plain English.`
          : "No prior chat history yet. Analyze this image purely from visual cues across the 3 classes (choi_rong, healthy, khong_phai_la_nhan) and return JSON in plain English."
        : hasChatContext
          ? `Thông tin từ cuộc trò chuyện gần đây (kết hợp cùng ảnh nếu liên quan triệu chứng cây nhãn):\n${formattedChatContext}\n\nHãy phân tích ảnh theo đúng 3 lớp (choi_rong, healthy, khong_phai_la_nhan), viết nhận xét & bài giải thích chi tiết bằng tiếng Việt và trả về JSON.`
          : "Chưa có lịch sử trò chuyện trước đó. Hãy phân tích ảnh thuần từ hình ảnh theo đúng 3 lớp (choi_rong, healthy, khong_phai_la_nhan), viết nhận xét & bài giải thích chi tiết bằng tiếng Việt và trả về JSON.";

    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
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
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: ANALYZE_SCHEMA,
      },
      store: false,
    });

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

    const probs = normalizeProbs(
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

    const primary = top3[0];
    const primaryKey = primary.label as ActiveClassKey;
    const viDecision = decideStatus(
      primary.label,
      primary.probability,
      threshold
    );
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
    const contextSummary = contextUsed ? parsed.contextSummary!.trim() : "";
    const detailedExplanation =
      typeof parsed.detailedExplanation === "string" &&
      parsed.detailedExplanation.trim().length > 0
        ? parsed.detailedExplanation.trim()
        : "";

    res.json({
      label: primary.label,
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
    });
  } catch (err) {
    const formatted = formatApiError(err);
    const errMsg =
      lang === "en" && formatted.status === 429
        ? "Free AI usage limit temporarily reached. Please try again in a few minutes."
        : lang === "en" && formatted.status >= 500
          ? "Could not connect to the AI service right now. Please try again shortly."
          : formatted.message;
    res.status(formatted.status).json({ error: errMsg });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    const { messages, lastResult, language } = req.body as {
      messages?: Array<{ role?: string; text?: string }>;
      language?: "vi" | "en";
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

    if (
      cleanHistory.length === 0 ||
      cleanHistory[cleanHistory.length - 1].role !== "user"
    ) {
      res.status(400).json({
        error:
          language === "en"
            ? "The last message must come from the user."
            : "Tin nhắn cuối cùng phải từ người dùng.",
      });
      return;
    }

    let systemInstruction =
      language === "en"
        ? "You are Nhãn Xanh, a friendly assistant helping longan growers spot early signs of witches' broom disease. Reply in clear, warm, concise plain English. You only receive text, never raw images. Screening covers 3 classes: Suspected witches' broom, Healthy leaf, and Not a longan leaf. Every result is an initial screening only, not an official diagnosis. Never prescribe chemical dosages; when witches' broom or unusual symptoms are suspected, always advise consulting a local agricultural extension officer before pruning or spraying."
        : CHAT_SYSTEM_BASE;
    if (
      lastResult &&
      lastResult.name &&
      typeof lastResult.confidence === "number"
    ) {
      const obsText =
        Array.isArray(lastResult.observations) &&
        lastResult.observations.length > 0
          ? ` Dấu hiệu quan sát: ${lastResult.observations.join("; ")}.`
          : "";
      const followText = lastResult.followUpAction
        ? ` Đề xuất sau hỏi xác nhận: ${lastResult.followUpAction}.`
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
    const stream = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: inputSteps,
      generation_config: {
        thinking_level: "minimal",
      },
      stream: true,
      store: false,
    });

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    let closed = false;
    req.on("close", () => {
      closed = true;
    });

    for await (const event of stream) {
      if (closed) break;
      if (
        event.event_type === "step.delta" &&
        event.delta.type === "text" &&
        event.delta.text
      ) {
        res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
      }
    }

    if (!closed) {
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    }
  } catch (err) {
    const formatted = formatApiError(err);
    if (!res.headersSent) {
      res.status(formatted.status).json({ error: formatted.message });
    } else {
      res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
      res.end();
    }
  }
});

async function startServer() {
  if (isProduction) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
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
