import {
  parseStemFilename,
  type ActiveClassKey,
} from "@/src/shared/longan";

export type TesterImageSplit = "ref" | "test";

export interface TesterImageRecord {
  id: string;
  fileName: string;
  mimeType: string;
  imageDataUrl: string;
  sizeBytes: number;
  label: ActiveClassKey;
  split: TesterImageSplit;
  stemValid: boolean;
  varietyName?: string;
  partName?: string;
  autoLabeledFromStem?: boolean;
  createdAt: string;
}

const DB_NAME = "nhan-xanh-tester-lib";
const DB_VERSION = 1;
const STORE_NAME = "tester_images";
const MAX_STORED_EDGE = 800;
const STORED_JPEG_QUALITY = 0.82;
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
      reject(
        new Error(
          "Trình duyệt này không hỗ trợ hoặc đang chặn IndexedDB."
        )
      );
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
        store.createIndex("label", "label", { unique: false });
        store.createIndex("split", "split", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ||
          new Error("Không mở được bộ nhớ thư viện ảnh IndexedDB.")
      );
  });
}

function txPromise<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () =>
          reject(req.error || new Error("Thao tác IndexedDB thất bại."));
        tx.oncomplete = () => db.close();
        tx.onerror = () => {
          db.close();
          reject(tx.error || new Error("Giao dịch IndexedDB gặp lỗi."));
        };
      })
  );
}

export async function listTesterImages(): Promise<TesterImageRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  const all = await txPromise<TesterImageRecord[]>("readonly", (store) =>
    store.getAll()
  );
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function countTesterImages(): Promise<number> {
  if (!isIndexedDbAvailable()) return 0;
  try {
    return await txPromise<number>("readonly", (store) => store.count());
  } catch {
    return 0;
  }
}

export async function putTesterImage(
  record: TesterImageRecord
): Promise<void> {
  await txPromise("readwrite", (store) => store.put(record));
}

export async function updateTesterImageMeta(
  id: string,
  patch: Partial<Pick<TesterImageRecord, "label" | "split" | "autoLabeledFromStem">>
): Promise<TesterImageRecord | null> {
  const db = await openDb();
  return new Promise<TesterImageRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as TesterImageRecord | undefined;
      if (!existing) {
        resolve(null);
        return;
      }
      const updated: TesterImageRecord = { ...existing, ...patch };
      store.put(updated);
      resolve(updated);
    };
    getReq.onerror = () => reject(getReq.error || new Error("Không tìm thấy ảnh."));
    tx.oncomplete = () => db.close();
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("Không cập nhật được thông tin ảnh."));
    };
  });
}

export async function deleteTesterImage(id: string): Promise<void> {
  await txPromise("readwrite", (store) => store.delete(id));
}

export async function clearAllTesterImages(): Promise<void> {
  await txPromise("readwrite", (store) => store.clear());
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] || "";
  return Math.round((base64.length * 3) / 4);
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không giải mã được định dạng ảnh."));
    };
    img.src = objectUrl;
  });
}

export async function buildTesterImageRecord(
  file: File,
  defaultLabel: ActiveClassKey,
  defaultSplit: TesterImageSplit
): Promise<TesterImageRecord> {
  const looksLikeImage =
    file.type.startsWith("image/") || IMAGE_EXT_RE.test(file.name);
  if (!looksLikeImage) {
    throw new Error(`Tệp không phải ảnh: ${file.name}`);
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error(`Ảnh quá lớn (>15 MB): ${file.name}`);
  }

  const img = await loadImageFromFile(file);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) {
    throw new Error(`Kích thước ảnh không hợp lệ: ${file.name}`);
  }

  const scale = Math.min(1, MAX_STORED_EDGE / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * scale));
  const targetH = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Không tạo được bộ nén ảnh trên trình duyệt.");
  }
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const imageDataUrl = canvas.toDataURL("image/jpeg", STORED_JPEG_QUALITY);
  const sizeBytes = estimateDataUrlBytes(imageDataUrl);

  const stem = parseStemFilename(file.name);
  let resolvedLabel: ActiveClassKey = defaultLabel;
  let autoLabeledFromStem = false;
  if (stem.valid && stem.conditionCode === "CR") {
    resolvedLabel = "choi_rong";
    autoLabeledFromStem = true;
  } else if (stem.valid && stem.conditionCode === "K") {
    resolvedLabel = "healthy";
    autoLabeledFromStem = true;
  }

  const id = `timg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    fileName: file.name,
    mimeType: "image/jpeg",
    imageDataUrl,
    sizeBytes,
    label: resolvedLabel,
    split: defaultSplit,
    stemValid: stem.valid,
    varietyName: stem.varietyName,
    partName: stem.partName,
    autoLabeledFromStem,
    createdAt: new Date().toISOString(),
  };
}
