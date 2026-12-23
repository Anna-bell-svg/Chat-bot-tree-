import type * as TfTypes from "@tensorflow/tfjs";
import {
  ACTIVE_CLASSES,
  DEFAULT_CONF_THRESHOLD,
  DISEASE_INFO,
  REJECT_CLASS,
  decideStatus,
  getClassName,
  isActiveClassKey,
  type ActiveClassKey,
  type TopPrediction,
} from "@/src/shared/longan";

export interface LocalModelLabels {
  classes: string[];
  img_size: number;
  threshold: number;
  reject_class: string;
  disease_info?: Record<string, { name?: string; advice?: string }>;
}

export interface LoadedLocalModel {
  model: TfTypes.GraphModel;
  labels: LocalModelLabels;
  sourceName: string;
  tf: typeof TfTypes;
}

const MODEL_URL = "/model/model.json";
const LABELS_URL = "/labels.json";

const DEFAULT_LABELS: LocalModelLabels = {
  classes: [...ACTIVE_CLASSES],
  img_size: 224,
  threshold: DEFAULT_CONF_THRESHOLD,
  reject_class: REJECT_CLASS,
  disease_info: {
    choi_rong: {
      name: DISEASE_INFO.choi_rong.name,
      advice: DISEASE_INFO.choi_rong.advice,
    },
    healthy: {
      name: DISEASE_INFO.healthy.name,
      advice: DISEASE_INFO.healthy.advice,
    },
    khong_phai_la_nhan: {
      name: DISEASE_INFO.khong_phai_la_nhan.name,
      advice: DISEASE_INFO.khong_phai_la_nhan.advice,
    },
  },
};

let cachedLocal: LoadedLocalModel | null = null;

export function getLoadedLocalModel(): LoadedLocalModel | null {
  return cachedLocal;
}

function validateLabels(raw: unknown): LocalModelLabels {
  if (!raw || typeof raw !== "object") {
    throw new Error("Tệp labels.json không đúng định dạng.");
  }
  const obj = raw as Partial<LocalModelLabels>;
  if (!Array.isArray(obj.classes) || obj.classes.length < 2) {
    throw new Error("labels.json thiếu danh sách lớp hợp lệ.");
  }
  const imgSize = Number(obj.img_size);
  return {
    classes: obj.classes.map(String),
    img_size: Number.isFinite(imgSize) && imgSize >= 32 && imgSize <= 1024 ? imgSize : 224,
    threshold:
      typeof obj.threshold === "number" &&
      Number.isFinite(obj.threshold) &&
      obj.threshold >= 0.5 &&
      obj.threshold <= 0.95
        ? obj.threshold
        : DEFAULT_CONF_THRESHOLD,
    reject_class:
      typeof obj.reject_class === "string" && obj.reject_class
        ? obj.reject_class
        : REJECT_CLASS,
    disease_info: obj.disease_info,
  };
}

function disposeCurrent() {
  if (cachedLocal) {
    try {
      cachedLocal.model.dispose();
    } catch {
      // Ignore disposal errors.
    }
    cachedLocal = null;
  }
}

export async function tryAutoLoadPublicModel(): Promise<LoadedLocalModel | null> {
  if (cachedLocal) return cachedLocal;
  try {
    const labelsRes = await fetch(LABELS_URL, { cache: "no-store" });
    if (!labelsRes.ok) return null;
    const labelsContentType = labelsRes.headers.get("content-type") || "";
    if (!labelsContentType.includes("json")) return null;

    const modelRes = await fetch(MODEL_URL, { method: "HEAD", cache: "no-store" });
    if (!modelRes.ok) return null;
    const modelContentType = modelRes.headers.get("content-type") || "";
    if (modelContentType.includes("text/html")) return null;

    const labels = validateLabels(await labelsRes.json());
    const tf = await import("@tensorflow/tfjs");
    const model = await tf.loadGraphModel(MODEL_URL);

    // Chạy thử một tensor 0 để khởi tạo WebGL/CPU backend nhanh hơn cho lần quét đầu
    tf.tidy(() => {
      model.predict(tf.zeros([1, labels.img_size, labels.img_size, 3]));
    });

    cachedLocal = {
      model,
      labels,
      sourceName: "/model/model.json",
      tf,
    };
    return cachedLocal;
  } catch {
    return null;
  }
}

export async function loadLocalModelFromFiles(
  fileList: FileList | File[]
): Promise<LoadedLocalModel> {
  const files = Array.from(fileList);
  const modelJsonFile = files.find(
    (f) => f.name.toLowerCase().endsWith(".json") && f.name.toLowerCase() !== "labels.json"
  );
  const labelsFile = files.find((f) => f.name.toLowerCase() === "labels.json");
  const weightFiles = files.filter((f) => f.name.toLowerCase().endsWith(".bin"));

  if (!modelJsonFile) {
    throw new Error(
      "Chưa tìm thấy tệp model.json. Hãy chọn cùng lúc model.json, các tệp trọng số (.bin) và labels.json."
    );
  }
  if (weightFiles.length === 0) {
    throw new Error(
      "Thiếu tệp trọng số (.bin). Khi chọn hãy bôi đen cả model.json và tất cả tệp group1-shard*.bin."
    );
  }

  let labels: LocalModelLabels = DEFAULT_LABELS;
  if (labelsFile) {
    const parsed = JSON.parse(await labelsFile.text());
    labels = validateLabels(parsed);
  }

  const tf = await import("@tensorflow/tfjs");
  const modelFilesForTf = [modelJsonFile, ...weightFiles];
  const model = await tf.loadGraphModel(tf.io.browserFiles(modelFilesForTf));

  tf.tidy(() => {
    model.predict(tf.zeros([1, labels.img_size, labels.img_size, 3]));
  });

  disposeCurrent();
  cachedLocal = {
    model,
    labels,
    sourceName: labelsFile
      ? `${modelJsonFile.name} + ${labelsFile.name}`
      : modelJsonFile.name,
    tf,
  };
  return cachedLocal;
}

export function clearLoadedLocalModel(): void {
  disposeCurrent();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không đọc được ảnh để đưa vào mô hình cục bộ."));
    img.src = src;
  });
}

export async function classifyWithLocalModel(
  imageSrc: string,
  threshold: number,
  language: "vi" | "en" = "vi"
): Promise<{
  label: string;
  name: string;
  confidence: number;
  status: "ok" | "uncertain" | "not_leaf";
  message: string;
  observations: string[];
  top3: TopPrediction[];
  probs: Partial<Record<ActiveClassKey, number>>;
}> {
  if (!cachedLocal) {
    throw new Error(
      language === "en"
        ? "No local MobileNetV2 model is loaded."
        : "Chưa nạp mô hình MobileNetV2 cục bộ."
    );
  }

  const { model, labels, tf } = cachedLocal;
  const imgEl = await loadImage(imageSrc);
  const size = labels.img_size;

  // Giữ nguyên tiền xử lý giống app.js và longan_ai.py: resize thẳng về size x size, pixel 0..255
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error(
      language === "en"
        ? "Browser canvas is unavailable for image preprocessing."
        : "Trình duyệt không hỗ trợ canvas để tiền xử lý ảnh."
    );
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(imgEl, 0, 0, size, size);

  const output = tf.tidy(() => {
    const input = tf.browser.fromPixels(canvas).toFloat().expandDims(0);
    return model.predict(input) as TfTypes.Tensor;
  });

  const rawProbs = Array.from(await output.data());
  output.dispose();

  const enNames: Record<string, string> = {
    choi_rong: "Suspected witches' broom",
    healthy: "Healthy leaf",
    khong_phai_la_nhan: "Not a longan leaf",
  };
  const enAdvice: Record<string, string> = {
    choi_rong:
      "Signs point to suspected witches' broom. Mark the tree and ask a local extension officer to inspect before pruning or spraying.",
    healthy:
      "This leaf looks healthy. Continue normal care and monitor new shoots.",
    khong_phai_la_nhan:
      "This image is unclear or not a longan leaf. Please retake closer to a single longan leaf in good light.",
  };

  const ranked = rawProbs
    .map((p, idx) => {
      const key = labels.classes[idx] || `class_${idx}`;
      const infoName = labels.disease_info?.[key]?.name;
      return {
        label: key,
        name:
          language === "en"
            ? enNames[key] || infoName || getClassName(key)
            : infoName || getClassName(key),
        probability: Number(Math.max(0, Math.min(1, p)).toFixed(4)),
      };
    })
    .sort((a, b) => b.probability - a.probability);

  const primary = ranked[0] ?? {
    label: "khong_phai_la_nhan",
    name: language === "en" ? "Not a longan leaf" : "Không phải lá nhãn",
    probability: 0,
  };
  const decision = decideStatus(primary.label, primary.probability, threshold);
  const customAdvice = labels.disease_info?.[primary.label]?.advice;
  const message: string =
    language === "en"
      ? decision.status === "not_leaf"
        ? (enAdvice.khong_phai_la_nhan ?? decision.message)
        : decision.status === "uncertain"
          ? `Confidence is about ${Math.round(primary.probability * 100)}%. Please answer the 4 quick symptom questions below or retake a clearer photo.`
          : enAdvice[primary.label] || decision.message
      : decision.status === "ok" && customAdvice
        ? customAdvice
        : decision.message;

  const probsMap: Partial<Record<ActiveClassKey, number>> = {};
  for (const item of ranked) {
    if (isActiveClassKey(item.label)) {
      probsMap[item.label] = item.probability;
    }
  }

  return {
    label: primary.label,
    name: primary.name,
    confidence: primary.probability,
    status: decision.status,
    message,
    observations:
      language === "en"
        ? [
            `Classified locally on-device with your MobileNetV2 model (${size}×${size}px).`,
            "Image was not sent to the AI server for classification.",
          ]
        : [
            `Phân loại cục bộ ngay trên trình duyệt bằng mô hình MobileNetV2 (${size}×${size}px).`,
            "Ảnh không được gửi lên máy chủ ở chế độ này.",
          ],
    top3: ranked.slice(0, 3),
    probs: probsMap,
  };
}
