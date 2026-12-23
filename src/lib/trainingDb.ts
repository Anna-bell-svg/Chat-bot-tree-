import {
  parseStemFilename,
  type ActiveClassKey,
} from "@/src/shared/longan";
import { findVarietyTrack } from "@/src/shared/stem";
import type {
  TrainingImageMeta,
  TrainingRoundSnapshot,
  TrainingSplit,
} from "@/src/shared/training";

export interface TrainingImageRecord extends TrainingImageMeta {
  imageDataUrl: string;
}

const DB_NAME = "nhan-xanh-training-hub";
const DB_VERSION = 1;
const STORE_IMAGES = "images";
const STORE_ROUNDS = "rounds";

function isIndexedDbAvailable(): boolean {
  return (
    typeof window !== "undefined" && typeof window.indexedDB !== "undefined"
  );
}

function openTrainingDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(
        new Error("Trình duyệt này không hỗ trợ hoặc đang chặn IndexedDB.")
      );
      return;
    }

    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_IMAGES)) {
        const imgStore = db.createObjectStore(STORE_IMAGES, { keyPath: "id" });
        imgStore.createIndex("label", "label", { unique: false });
        imgStore.createIndex("split", "split", { unique: false });
        imgStore.createIndex("contentHash", "contentHash", { unique: false });
        imgStore.createIndex("reviewStatus", "reviewStatus", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_ROUNDS)) {
        const roundStore = db.createObjectStore(STORE_ROUNDS, {
          keyPath: "id",
        });
        roundStore.createIndex("roundNumber", "roundNumber", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(
        req.error || new Error("Không mở được bộ nhớ dữ liệu huấn luyện.")
      );
  });
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openTrainingDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () =>
          reject(req.error || new Error("Lỗi thao tác IndexedDB."));
        tx.oncomplete = () => db.close();
        tx.onerror = () => {
          db.close();
          reject(tx.error || new Error("Giao dịch IndexedDB gặp lỗi."));
        };
      })
  );
}

export async function listTrainingImages(): Promise<TrainingImageRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  const all = await runTx<TrainingImageRecord[]>(
    STORE_IMAGES,
    "readonly",
    (store) => store.getAll()
  );
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function countTrainingImages(): Promise<number> {
  if (!isIndexedDbAvailable()) return 0;
  try {
    return await runTx<number>(STORE_IMAGES, "readonly", (store) =>
      store.count()
    );
  } catch {
    return 0;
  }
}

export async function saveTrainingImagesBatch(
  records: TrainingImageRecord[]
): Promise<void> {
  if (records.length === 0) return;
  const db = await openTrainingDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_IMAGES, "readwrite");
    const store = tx.objectStore(STORE_IMAGES);
    for (const r of records) {
      store.put(r);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("Không lưu được lô ảnh vào máy."));
    };
  });
}

export async function updateTrainingImage(
  id: string,
  patch: Partial<TrainingImageRecord>
): Promise<TrainingImageRecord | null> {
  const db = await openTrainingDb();
  return new Promise<TrainingImageRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_IMAGES, "readwrite");
    const store = tx.objectStore(STORE_IMAGES);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as TrainingImageRecord | undefined;
      if (!existing) {
        resolve(null);
        return;
      }
      const updated: TrainingImageRecord = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      store.put(updated);
      resolve(updated);
    };
    getReq.onerror = () => reject(getReq.error || new Error("Không thấy ảnh."));
    tx.oncomplete = () => db.close();
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("Không cập nhật được ảnh."));
    };
  });
}

export async function deleteTrainingImage(id: string): Promise<void> {
  await runTx(STORE_IMAGES, "readwrite", (store) => store.delete(id));
}

export async function listTrainingRounds(): Promise<TrainingRoundSnapshot[]> {
  if (!isIndexedDbAvailable()) return [];
  const all = await runTx<TrainingRoundSnapshot[]>(
    STORE_ROUNDS,
    "readonly",
    (store) => store.getAll()
  );
  return all.sort((a, b) => b.roundNumber - a.roundNumber);
}

export async function saveTrainingRound(
  round: TrainingRoundSnapshot
): Promise<void> {
  await runTx(STORE_ROUNDS, "readwrite", (store) => store.put(round));
}

export async function saveTrainingRoundsBatch(
  rounds: TrainingRoundSnapshot[]
): Promise<void> {
  if (rounds.length === 0) return;
  const db = await openTrainingDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_ROUNDS, "readwrite");
    const store = tx.objectStore(STORE_ROUNDS);
    for (const r of rounds) {
      store.put(r);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("Không khôi phục được lịch sử vòng train."));
    };
  });
}

export async function clearAllTrainingData(): Promise<void> {
  const db = await openTrainingDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_IMAGES, STORE_ROUNDS], "readwrite");
    tx.objectStore(STORE_IMAGES).clear();
    tx.objectStore(STORE_ROUNDS).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("Không xóa được dữ liệu huấn luyện."));
    };
  });
}

async function hashTextContent(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const out = new Uint8Array(digest);
    let hex = "";
    for (let i = 0; i < 16; i += 1) {
      hex += (out[i] ?? 0).toString(16).padStart(2, "0");
    }
    return hex;
  }
  let h = 2166136261;
  const step = Math.max(1, Math.floor(input.length / 2048));
  for (let i = 0; i < input.length; i += step) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${input.length}_${(h >>> 0).toString(16)}`;
}

export async function saveChatScanToTrainingDb(params: {
  imageDataUrl: string;
  fileName: string;
  label: ActiveClassKey;
  confidence: number;
  probs?: Record<ActiveClassKey, number>;
}): Promise<{ saved: boolean; totalCount: number }> {
  if (!isIndexedDbAvailable()) return { saved: false, totalCount: 0 };
  const { imageDataUrl, fileName, label, confidence, probs } = params;
  if (!imageDataUrl.startsWith("data:image/")) {
    return { saved: false, totalCount: await countTrainingImages() };
  }

  const contentHash = await hashTextContent(imageDataUrl);
  const b64 = imageDataUrl.split(",")[1] ?? "";
  const sizeBytes = Math.round((b64.length * 3) / 4);
  const parsed = parseStemFilename(fileName);
  const track = parsed.valid ? findVarietyTrack(parsed.varietyCode) : null;
  const now = new Date().toISOString();

  // Deterministic ~20% val split based on content hash byte
  const splitByte = parseInt(contentHash.slice(0, 2), 16);
  const split: TrainingSplit =
    Number.isFinite(splitByte) && splitByte % 5 === 0 ? "val" : "train";

  const record: TrainingImageRecord = {
    id: `chat_${Date.now()}_${contentHash.slice(0, 8)}`,
    fileName: fileName || `chat_${Date.now()}.jpg`,
    relativePath: `chat_auto/${label}/${fileName || `chat_${Date.now()}.jpg`}`,
    contentHash,
    sizeBytes,
    label,
    originalLabel: label,
    split,
    labelSource: "chat_auto",
    ...(track ? { varietyCode: track.code } : {}),
    ...(parsed.valid && parsed.partCode ? { partCode: parsed.partCode } : {}),
    stemValid: parsed.valid,
    reviewStatus: "pending",
    lastPredictedLabel: label,
    lastConfidence: confidence,
    ...(probs ? { lastProbs: probs } : {}),
    createdAt: now,
    updatedAt: now,
    imageDataUrl,
  };

  try {
    const db = await openTrainingDb();
    const saved = await new Promise<boolean>((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, "readwrite");
      const store = tx.objectStore(STORE_IMAGES);
      const idx = store.index("contentHash");
      const lookup = idx.getKey(contentHash);
      lookup.onsuccess = () => {
        if (lookup.result !== undefined) {
          resolve(false);
          return;
        }
        store.put(record);
        resolve(true);
      };
      lookup.onerror = () =>
        reject(lookup.error || new Error("Không kiểm tra trùng ảnh chat."));
      tx.oncomplete = () => db.close();
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error("Không lưu ảnh chat vào kho Training."));
      };
    });
    const totalCount = await countTrainingImages();
    return { saved, totalCount };
  } catch {
    return { saved: false, totalCount: await countTrainingImages() };
  }
}
