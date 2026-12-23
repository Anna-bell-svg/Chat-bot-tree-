import type * as TfTypes from "@tensorflow/tfjs";
import { ACTIVE_CLASSES, type ActiveClassKey } from "@/src/shared/longan";
import {
  classifyAnomalyFlags,
  computeConfusionAndMetrics,
  type ConfusionSummary,
  type TrainingAnomalyFlag,
  type TrainingEpochPoint,
} from "@/src/shared/training";
import type { TrainingImageRecord } from "@/src/lib/trainingDb";

export const TRAINING_MODEL_IDB_URL =
  "indexeddb://nhan-xanh-training-model-v1";
const MODEL_META_KEY = "nhan_xanh_training_model_meta_v1";

export interface SavedTrainingModelMeta {
  imgSize: number;
  classes: readonly ActiveClassKey[];
  savedAt: string;
  roundNumber: number;
  trainAcc: number;
  valAcc: number;
}

export function loadSavedModelMeta(): SavedTrainingModelMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(MODEL_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedTrainingModelMeta>;
    if (
      typeof parsed.imgSize === "number" &&
      parsed.imgSize >= 32 &&
      parsed.imgSize <= 224 &&
      Array.isArray(parsed.classes)
    ) {
      return {
        imgSize: parsed.imgSize,
        classes: ACTIVE_CLASSES,
        savedAt: parsed.savedAt || new Date().toISOString(),
        roundNumber: parsed.roundNumber || 1,
        trainAcc: Number(parsed.trainAcc) || 0,
        valAcc: Number(parsed.valAcc) || 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveModelMeta(meta: SavedTrainingModelMeta): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MODEL_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota issues.
  }
}

export function clearSavedModelMeta(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(MODEL_META_KEY);
  } catch {
    // Ignore errors.
  }
}

let cachedTrainedModel: {
  model: TfTypes.LayersModel;
  imgSize: number;
  tf: typeof TfTypes;
} | null = null;

function disposeCached() {
  if (cachedTrainedModel) {
    try {
      cachedTrainedModel.model.dispose();
    } catch {
      // Ignore disposal errors.
    }
    cachedTrainedModel = null;
  }
}

export async function clearSavedTrainingModel(): Promise<void> {
  disposeCached();
  clearSavedModelMeta();
  try {
    const tf = await import("@tensorflow/tfjs");
    await tf.io.removeModel(TRAINING_MODEL_IDB_URL);
  } catch {
    // Ignore if model does not exist yet.
  }
}

async function ensureTf() {
  return import("@tensorflow/tfjs");
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không giải mã được ảnh để huấn luyện."));
    img.src = dataUrl;
  });
}

async function rasterizeBatchToTensor(
  tf: typeof TfTypes,
  records: TrainingImageRecord[],
  imgSize: number,
  augmentFlip = false
): Promise<{ xs: TfTypes.Tensor4D; ys: TfTypes.Tensor2D }> {
  const canvas = document.createElement("canvas");
  canvas.width = imgSize;
  canvas.height = imgSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ canvas để tiền xử lý ảnh.");
  }

  const arrays: TfTypes.Tensor3D[] = [];
  const labelIndices: number[] = [];

  for (const rec of records) {
    const img = await loadImageElement(rec.imageDataUrl);
    ctx.save();
    ctx.clearRect(0, 0, imgSize, imgSize);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, imgSize, imgSize);
    if (augmentFlip && Math.random() < 0.5) {
      ctx.translate(imgSize, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, 0, 0, imgSize, imgSize);
    ctx.restore();

    const t = tf.tidy(() =>
      tf.browser.fromPixels(canvas).toFloat().div(255) as TfTypes.Tensor3D
    );
    arrays.push(t);
    const idx = ACTIVE_CLASSES.indexOf(rec.label);
    labelIndices.push(idx >= 0 ? idx : 0);
  }

  const xs = tf.stack(arrays) as TfTypes.Tensor4D;
  arrays.forEach((t) => t.dispose());

  const ys = tf.tidy(() =>
    tf.oneHot(tf.tensor1d(labelIndices, "int32"), ACTIVE_CLASSES.length)
  ) as TfTypes.Tensor2D;

  return { xs, ys };
}

function buildCompactCnn(
  tf: typeof TfTypes,
  imgSize: number,
  numClasses: number
): TfTypes.Sequential {
  const model = tf.sequential();
  model.add(
    tf.layers.conv2d({
      inputShape: [imgSize, imgSize, 3],
      filters: 16,
      kernelSize: 3,
      padding: "same",
      activation: "relu",
    })
  );
  model.add(tf.layers.maxPooling2d({ poolSize: 2 }));

  model.add(
    tf.layers.conv2d({
      filters: 32,
      kernelSize: 3,
      padding: "same",
      activation: "relu",
    })
  );
  model.add(tf.layers.maxPooling2d({ poolSize: 2 }));

  model.add(
    tf.layers.conv2d({
      filters: 48,
      kernelSize: 3,
      padding: "same",
      activation: "relu",
    })
  );
  model.add(tf.layers.globalAveragePooling2d({}));
  model.add(tf.layers.dropout({ rate: 0.25 }));
  model.add(tf.layers.dense({ units: 32, activation: "relu" }));
  model.add(tf.layers.dense({ units: numClasses, activation: "softmax" }));

  model.compile({
    optimizer: tf.train.adam(0.0018),
    loss: "categoricalCrossentropy",
    metrics: ["accuracy"],
  });
  return model;
}

export async function loadTrainedModelIfAvailable(): Promise<{
  model: TfTypes.LayersModel;
  imgSize: number;
  tf: typeof TfTypes;
} | null> {
  if (cachedTrainedModel) return cachedTrainedModel;
  const meta = loadSavedModelMeta();
  if (!meta) return null;
  try {
    const tf = await ensureTf();
    const model = await tf.loadLayersModel(TRAINING_MODEL_IDB_URL);
    cachedTrainedModel = { model, imgSize: meta.imgSize, tf };
    return cachedTrainedModel;
  } catch {
    return null;
  }
}

export async function trainLocalClassifier(params: {
  images: TrainingImageRecord[];
  epochs: number;
  imgSize?: number;
  roundNumber: number;
  onStatus?: (msg: string) => void;
  onEpochEnd?: (point: TrainingEpochPoint) => void;
  shouldStop?: () => boolean;
}): Promise<{
  imgSize: number;
  epochsRun: number;
  history: TrainingEpochPoint[];
  trainCount: number;
  valCount: number;
  finalTrainAcc: number;
  finalValAcc: number;
  finalTrainLoss: number;
  finalValLoss: number;
}> {
  const imgSize = params.imgSize ?? 96;
  const active = params.images.filter((i) => i.reviewStatus !== "excluded");
  const trainSet = active.filter((i) => i.split === "train");
  const valSet = active.filter((i) => i.split === "val");

  if (trainSet.length < 3) {
    throw new Error(
      "Cần tối thiểu 3 ảnh hợp lệ ở tập huấn luyện để bắt đầu vòng train."
    );
  }

  const tf = await ensureTf();
  params.onStatus?.(
    `Đang chuẩn hóa ${trainSet.length} ảnh huấn luyện và ${valSet.length} ảnh kiểm định (${imgSize}×${imgSize}px)...`
  );

  const trainData = await rasterizeBatchToTensor(tf, trainSet, imgSize, true);
  const valData =
    valSet.length > 0
      ? await rasterizeBatchToTensor(tf, valSet, imgSize, false)
      : null;

  disposeCached();
  const model = buildCompactCnn(tf, imgSize, ACTIVE_CLASSES.length);
  const batchSize = Math.max(2, Math.min(16, trainSet.length));
  const history: TrainingEpochPoint[] = [];

  try {
    await model.fit(trainData.xs, trainData.ys, {
      epochs: Math.max(1, Math.min(50, params.epochs)),
      batchSize,
      shuffle: true,
      validationData: valData ? [valData.xs, valData.ys] : undefined,
      callbacks: {
        onEpochEnd: async (epoch, logs) => {
          const loss = Number((logs?.loss ?? 0).toFixed(4));
          const acc = Number((logs?.acc ?? logs?.accuracy ?? 0).toFixed(4));
          const valLoss =
            logs?.val_loss !== undefined
              ? Number(Number(logs.val_loss).toFixed(4))
              : undefined;
          const rawValAcc = logs?.val_acc ?? logs?.val_accuracy;
          const valAcc =
            rawValAcc !== undefined
              ? Number(Number(rawValAcc).toFixed(4))
              : undefined;
          const point: TrainingEpochPoint = {
            epoch: epoch + 1,
            loss,
            acc,
            valLoss,
            valAcc,
          };
          history.push(point);
          params.onEpochEnd?.(point);

          if (params.shouldStop?.()) {
            model.stopTraining = true;
          }
          await tf.nextFrame();
        },
      },
    });

    await model.save(TRAINING_MODEL_IDB_URL);
    cachedTrainedModel = { model, imgSize, tf };

    const last = history[history.length - 1];
    const finalTrainAcc = last?.acc ?? 0;
    const finalValAcc = last?.valAcc ?? finalTrainAcc;
    const finalTrainLoss = last?.loss ?? 0;
    const finalValLoss = last?.valLoss ?? finalTrainLoss;

    saveModelMeta({
      imgSize,
      classes: ACTIVE_CLASSES,
      savedAt: new Date().toISOString(),
      roundNumber: params.roundNumber,
      trainAcc: finalTrainAcc,
      valAcc: finalValAcc,
    });

    return {
      imgSize,
      epochsRun: history.length,
      history,
      trainCount: trainSet.length,
      valCount: valSet.length,
      finalTrainAcc,
      finalValAcc,
      finalTrainLoss,
      finalValLoss,
    };
  } catch (err) {
    model.dispose();
    throw err;
  } finally {
    trainData.xs.dispose();
    trainData.ys.dispose();
    valData?.xs.dispose();
    valData?.ys.dispose();
  }
}

export interface AuditInferenceItemResult {
  id: string;
  predictedLabel: ActiveClassKey;
  confidence: number;
  probs: Record<ActiveClassKey, number>;
  flags: TrainingAnomalyFlag[];
  priority: number;
  questionVi: string;
  questionEn: string;
}

export async function runSelfAuditInference(params: {
  images: TrainingImageRecord[];
  scope: "val" | "all";
  threshold: number;
  onProgress?: (done: number, total: number) => void;
}): Promise<{
  results: AuditInferenceItemResult[];
  confusion: ConfusionSummary;
  flaggedCount: number;
}> {
  const loaded = await loadTrainedModelIfAvailable();
  if (!loaded) {
    throw new Error(
      "Chưa có mô hình cục bộ đã huấn luyện. Bạn chạy huấn luyện một vòng trước hoặc nạp gói ZIP kèm mô hình nhé."
    );
  }

  const targets = params.images.filter(
    (img) =>
      img.reviewStatus !== "excluded" &&
      (params.scope === "all" || img.split === "val")
  );

  if (targets.length === 0) {
    return {
      results: [],
      confusion: computeConfusionAndMetrics([]),
      flaggedCount: 0,
    };
  }

  const { model, imgSize, tf } = loaded;
  const canvas = document.createElement("canvas");
  canvas.width = imgSize;
  canvas.height = imgSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ canvas để chạy suy luận.");
  }

  const results: AuditInferenceItemResult[] = [];
  const pairs: Array<{ actual: ActiveClassKey; predicted: ActiveClassKey }> =
    [];
  let flaggedCount = 0;

  for (let i = 0; i < targets.length; i += 1) {
    const rec = targets[i]!;
    const imgEl = await loadImageElement(rec.imageDataUrl);
    ctx.clearRect(0, 0, imgSize, imgSize);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, imgSize, imgSize);
    ctx.drawImage(imgEl, 0, 0, imgSize, imgSize);

    const probsArray = tf.tidy(() => {
      const input = tf.browser.fromPixels(canvas).toFloat().div(255).expandDims(0);
      const output = model.predict(input) as TfTypes.Tensor;
      return Array.from(output.dataSync());
    });

    const probs: Record<ActiveClassKey, number> = {
      choi_rong: Number((probsArray[0] ?? 0).toFixed(4)),
      healthy: Number((probsArray[1] ?? 0).toFixed(4)),
      khong_phai_la_nhan: Number((probsArray[2] ?? 0).toFixed(4)),
    };

    let predictedLabel: ActiveClassKey = ACTIVE_CLASSES[0];
    let confidence = probs[predictedLabel];
    for (const cls of ACTIVE_CLASSES) {
      if (probs[cls] > confidence) {
        confidence = probs[cls];
        predictedLabel = cls;
      }
    }

    const anomaly = classifyAnomalyFlags({
      fileName: rec.fileName,
      label: rec.label,
      predictedLabel,
      confidence,
      threshold: params.threshold,
    });
    if (anomaly.flags.length > 0) flaggedCount += 1;

    pairs.push({ actual: rec.label, predicted: predictedLabel });
    results.push({
      id: rec.id,
      predictedLabel,
      confidence,
      probs,
      flags: anomaly.flags,
      priority: anomaly.priority,
      questionVi: anomaly.questionVi,
      questionEn: anomaly.questionEn,
    });

    if ((i + 1) % 4 === 0 || i + 1 === targets.length) {
      params.onProgress?.(i + 1, targets.length);
      await tf.nextFrame();
    }
  }

  return {
    results,
    confusion: computeConfusionAndMetrics(pairs),
    flaggedCount,
  };
}

export async function exportSavedTrainingModelArtifacts(): Promise<{
  modelJson: string;
  weightsBin: ArrayBuffer;
  labelsJson: string;
} | null> {
  const loaded = await loadTrainedModelIfAvailable();
  const meta = loadSavedModelMeta();
  if (!loaded || !meta) return null;

  let capturedTopology: unknown = null;
  let capturedManifest: unknown = null;
  let capturedWeightData: ArrayBuffer | null = null;

  const handler: TfTypes.io.IOHandler = {
    save: async (artifacts) => {
      capturedTopology = artifacts.modelTopology;
      capturedManifest = artifacts.weightSpecs;
      const raw = artifacts.weightData;
      if (raw instanceof ArrayBuffer) {
        capturedWeightData = raw.slice(0);
      } else if (Array.isArray(raw)) {
        const totalBytes = raw.reduce((s, b) => s + b.byteLength, 0);
        const merged = new Uint8Array(totalBytes);
        let offset = 0;
        for (const buf of raw) {
          merged.set(new Uint8Array(buf), offset);
          offset += buf.byteLength;
        }
        capturedWeightData = merged.buffer;
      }
      return {
        modelArtifactsInfo: {
          dateSaved: new Date(),
          modelTopologyType: "JSON",
        },
      };
    },
  };

  await loaded.model.save(handler);
  if (!capturedTopology || !capturedManifest || !capturedWeightData) {
    return null;
  }

  const modelJson = JSON.stringify({
    modelTopology: capturedTopology,
    weightsManifest: [
      {
        paths: ["weights.bin"],
        weights: capturedManifest,
      },
    ],
  });

  const labelsJson = JSON.stringify(
    {
      classes: [...ACTIVE_CLASSES],
      img_size: meta.imgSize,
      threshold: 0.7,
      reject_class: "khong_phai_la_nhan",
      roundNumber: meta.roundNumber,
      savedAt: meta.savedAt,
      trainAcc: meta.trainAcc,
      valAcc: meta.valAcc,
    },
    null,
    2
  );

  return {
    modelJson,
    weightsBin: capturedWeightData,
    labelsJson,
  };
}

export async function importModelArtifactsFromZip(params: {
  modelJsonText: string;
  weightsBin: ArrayBuffer;
  labelsJsonText?: string;
}): Promise<SavedTrainingModelMeta> {
  const tf = await ensureTf();
  const parsedModel = JSON.parse(params.modelJsonText) as {
    modelTopology?: unknown;
    weightsManifest?: Array<{ weights?: TfTypes.io.WeightsManifestEntry[] }>;
  };

  const weightSpecs = parsedModel.weightsManifest?.[0]?.weights;
  if (!parsedModel.modelTopology || !Array.isArray(weightSpecs)) {
    throw new Error("Tệp model.json trong gói ZIP không đúng cấu trúc TF.js.");
  }

  let imgSize = 96;
  let roundNumber = 1;
  let trainAcc = 0;
  let valAcc = 0;
  if (params.labelsJsonText) {
    try {
      const parsedLabels = JSON.parse(params.labelsJsonText) as {
        img_size?: number;
        roundNumber?: number;
        trainAcc?: number;
        valAcc?: number;
      };
      if (
        typeof parsedLabels.img_size === "number" &&
        parsedLabels.img_size >= 32 &&
        parsedLabels.img_size <= 224
      ) {
        imgSize = parsedLabels.img_size;
      }
      if (typeof parsedLabels.roundNumber === "number") {
        roundNumber = parsedLabels.roundNumber;
      }
      if (typeof parsedLabels.trainAcc === "number") {
        trainAcc = parsedLabels.trainAcc;
      }
      if (typeof parsedLabels.valAcc === "number") {
        valAcc = parsedLabels.valAcc;
      }
    } catch {
      // Fall back to default metadata values.
    }
  }

  const artifacts: TfTypes.io.ModelArtifacts = {
    modelTopology: parsedModel.modelTopology,
    weightSpecs,
    weightData: params.weightsBin,
  };

  const model = await tf.loadLayersModel(tf.io.fromMemory(artifacts));
  await model.save(TRAINING_MODEL_IDB_URL);

  disposeCached();
  cachedTrainedModel = { model, imgSize, tf };

  const meta: SavedTrainingModelMeta = {
    imgSize,
    classes: ACTIVE_CLASSES,
    savedAt: new Date().toISOString(),
    roundNumber,
    trainAcc,
    valAcc,
  };
  saveModelMeta(meta);
  return meta;
}
