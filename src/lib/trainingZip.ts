import type { ActiveClassKey } from "@/src/shared/longan";
import {
  assignStratifiedSplits,
  buildTrainingManifestCsv,
  inferClassFromPath,
  type PortableTrainingManifest,
  type TrainingImageMeta,
  type TrainingRoundSnapshot,
} from "@/src/shared/training";
import type { TrainingImageRecord } from "@/src/lib/trainingDb";
import {
  exportSavedTrainingModelArtifacts,
  importModelArtifactsFromZip,
} from "@/src/lib/trainingEngine";

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp)$/i;
const MAX_STORED_EDGE = 384;
const STORED_JPEG_QUALITY = 0.82;

/** Guardrails so massive 2–3 GB datasets don't crash the browser tab. */
export const MAX_BROWSER_ZIP_BYTES = 200 * 1024 * 1024;
export const MAX_BROWSER_BATCH_BYTES = 200 * 1024 * 1024;
export const MAX_BROWSER_BATCH_FILES = 500;

function formatMb(bytes: number): string {
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
}

export interface ImportProgress {
  phase: "scanning" | "processing" | "saving" | "done";
  done: number;
  total: number;
  currentName?: string;
}

export interface BulkImportSummary {
  records: TrainingImageRecord[];
  restoredRounds: TrainingRoundSnapshot[];
  restoredModel: boolean;
  duplicatesSkipped: number;
  invalidSkipped: number;
  fromManifest: boolean;
}

function shouldSkipPath(rawPath: string): boolean {
  const norm = rawPath.replace(/\\/g, "/");
  if (!norm || norm.endsWith("/")) return true;
  if (norm.includes("__MACOSX/")) return true;
  const base = norm.split("/").pop() ?? "";
  if (base.startsWith(".") || base.startsWith("~$")) return true;
  return false;
}

async function computeFastHash(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const bytes = new Uint8Array(digest);
    let hex = "";
    for (let i = 0; i < 16; i += 1) {
      hex += (bytes[i] ?? 0).toString(16).padStart(2, "0");
    }
    return hex;
  }
  // Simple fallback hash for restricted HTTP origins
  const bytes = new Uint8Array(buffer);
  let h = 2166136261;
  const step = Math.max(1, Math.floor(bytes.length / 2048));
  for (let i = 0; i < bytes.length; i += step) {
    h ^= bytes[i] ?? 0;
    h = Math.imul(h, 16777619);
  }
  return `${bytes.length}_${(h >>> 0).toString(16)}`;
}

function normalizeImageBlobToDataUrl(blob: Blob): Promise<{
  dataUrl: string;
  sizeBytes: number;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) {
        reject(new Error("Kích thước ảnh không hợp lệ."));
        return;
      }
      const scale = Math.min(1, MAX_STORED_EDGE / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Không tạo được canvas chuẩn hóa ảnh."));
        return;
      }
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const dataUrl = canvas.toDataURL("image/jpeg", STORED_JPEG_QUALITY);
      const b64 = dataUrl.split(",")[1] ?? "";
      resolve({
        dataUrl,
        sizeBytes: Math.round((b64.length * 3) / 4),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không giải mã được định dạng ảnh."));
    };
    img.src = objectUrl;
  });
}

function guessMimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(",")[1] ?? "";
  const binStr = atob(b64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

export async function importDatasetFromFiles(params: {
  files: File[];
  defaultLabel: ActiveClassKey;
  valRatio: number;
  existingHashes: Set<string>;
  language?: "vi" | "en";
  onProgress?: (p: ImportProgress) => void;
}): Promise<BulkImportSummary> {
  const { files, defaultLabel, valRatio, onProgress } = params;
  const isEn = params.language === "en";
  const seenHashes = new Set<string>(params.existingHashes);

  // Guardrail 1: Check raw non-ZIP batch count and total byte size before decoding.
  const nonZipFiles = files.filter((f) => !f.name.toLowerCase().endsWith(".zip"));
  if (nonZipFiles.length > MAX_BROWSER_BATCH_FILES) {
    throw new Error(
      isEn
        ? `This batch has ${nonZipFiles.length} files (browser limit: ${MAX_BROWSER_BATCH_FILES} photos per batch). For 2–3 GB field datasets, run "python scripts/stem_data.py prepare --size 256 --zip", upload to Google Drive, and train on Google Colab (docs/nhan_xanh_colab_mobilenetv2.ipynb).`
        : `Lô ảnh này có ${nonZipFiles.length} tệp (giới hạn trình duyệt: tối đa ${MAX_BROWSER_BATCH_FILES} ảnh/lần để tránh treo máy). Với bộ ảnh 2–3 GB, bạn hãy chạy "python scripts/stem_data.py prepare --size 256 --zip", tải lên Google Drive rồi huấn luyện bằng Google Colab (docs/nhan_xanh_colab_mobilenetv2.ipynb).`
    );
  }
  const nonZipBytes = nonZipFiles.reduce((sum, f) => sum + f.size, 0);
  if (nonZipBytes > MAX_BROWSER_BATCH_BYTES) {
    throw new Error(
      isEn
        ? `Selected photos total ${formatMb(nonZipBytes)} (browser limit: 200 MB per batch). For large real-field sets (2–3 GB), use "python scripts/stem_data.py prepare --size 256 --zip" + Google Drive + Google Colab (docs/nhan_xanh_colab_mobilenetv2.ipynb).`
        : `Tổng dung lượng ảnh đã chọn là ${formatMb(nonZipBytes)} (giới hạn trình duyệt: 200 MB/lần để tránh hết RAM). Với bộ ảnh thực địa 2–3 GB, bạn hãy dùng "python scripts/stem_data.py prepare --size 256 --zip" + Google Drive + Google Colab (docs/nhan_xanh_colab_mobilenetv2.ipynb).`
    );
  }

  // Guardrail 2: Reject oversized ZIP files before invoking JSZip.loadAsync().
  for (const file of files) {
    if (
      file.name.toLowerCase().endsWith(".zip") &&
      file.size > MAX_BROWSER_ZIP_BYTES
    ) {
      throw new Error(
        isEn
          ? `ZIP file "${file.name}" is ${formatMb(file.size)} (browser limit: 200 MB). Opening 2–3 GB archives in a browser tab can crash it. Please compress with "python scripts/stem_data.py prepare --size 256 --zip", upload to Google Drive, and run docs/nhan_xanh_colab_mobilenetv2.ipynb on Colab.`
          : `Tệp ZIP "${file.name}" nặng ${formatMb(file.size)} (giới hạn trình duyệt: 200 MB để tránh sập tab). Bạn hãy nén gọn bằng "python scripts/stem_data.py prepare --size 256 --zip", chép lên Google Drive rồi chạy docs/nhan_xanh_colab_mobilenetv2.ipynb trên Google Colab nhé.`
      );
    }
  }

  let duplicatesSkipped = 0;
  let invalidSkipped = 0;
  let restoredModel = false;
  let fromManifest = false;
  const restoredRounds: TrainingRoundSnapshot[] = [];
  const pendingNew: TrainingImageRecord[] = [];
  const restoredWithSplit: TrainingImageRecord[] = [];

  onProgress?.({ phase: "scanning", done: 0, total: files.length });

  interface CandidateEntry {
    relativePath: string;
    fileName: string;
    loadBytes: () => Promise<ArrayBuffer>;
    manifestItem?: TrainingImageMeta;
  }

  const candidates: CandidateEntry[] = [];

  for (const file of files) {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".zip")) {
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(file);

      // Detect portable Nhãn Xanh manifest if present
      const manifestEntry = zip.file("dataset_manifest.json");
      const manifestByPath = new Map<string, TrainingImageMeta>();
      if (manifestEntry) {
        try {
          const text = await manifestEntry.async("string");
          const parsed = JSON.parse(text) as Partial<PortableTrainingManifest>;
          if (
            parsed.schema === "nhan-xanh-training-pack-v1" &&
            Array.isArray(parsed.items)
          ) {
            fromManifest = true;
            for (const item of parsed.items) {
              if (item.zipPath) {
                manifestByPath.set(item.zipPath.replace(/\\/g, "/"), item);
              }
            }
            if (Array.isArray(parsed.rounds)) {
              for (const r of parsed.rounds) {
                restoredRounds.push(r);
              }
            }
          }
        } catch {
          // Ignore malformed manifest and fall back to folder/STEM inference.
        }
      }

      // Restore bundled trained model weights automatically if present!
      const modelJsonEntry = zip.file("model/model.json");
      const weightsBinEntry = zip.file("model/weights.bin");
      if (modelJsonEntry && weightsBinEntry) {
        try {
          const modelJsonText = await modelJsonEntry.async("string");
          const weightsBin = await weightsBinEntry.async("arraybuffer");
          const labelsEntry = zip.file("model/labels.json");
          const labelsJsonText = labelsEntry
            ? await labelsEntry.async("string")
            : undefined;
          await importModelArtifactsFromZip({
            modelJsonText,
            weightsBin,
            labelsJsonText,
          });
          restoredModel = true;
        } catch {
          // Continue importing images even if bundled model couldn't load.
        }
      }

      zip.forEach((relPath, entry) => {
        if (entry.dir || shouldSkipPath(relPath)) return;
        if (!IMAGE_EXT_RE.test(relPath)) return;
        const cleanRel = relPath.replace(/\\/g, "/");
        const baseName = cleanRel.split("/").pop() ?? cleanRel;
        candidates.push({
          relativePath: cleanRel,
          fileName: baseName,
          loadBytes: () => entry.async("arraybuffer"),
          manifestItem: manifestByPath.get(cleanRel),
        });
      });
    } else {
      const rel = (
        (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
        file.name
      ).replace(/\\/g, "/");
      if (shouldSkipPath(rel)) continue;
      if (!file.type.startsWith("image/") && !IMAGE_EXT_RE.test(file.name)) {
        invalidSkipped += 1;
        continue;
      }
      candidates.push({
        relativePath: rel,
        fileName: file.name,
        loadBytes: () => file.arrayBuffer(),
      });
    }
  }

  const total = candidates.length;
  for (let i = 0; i < total; i += 1) {
    const c = candidates[i]!;
    onProgress?.({
      phase: "processing",
      done: i + 1,
      total,
      currentName: c.fileName,
    });
    try {
      const buf = await c.loadBytes();
      if (buf.byteLength < 64) {
        invalidSkipped += 1;
        continue;
      }
      const hash = await computeFastHash(buf);
      if (seenHashes.has(hash)) {
        duplicatesSkipped += 1;
        continue;
      }
      seenHashes.add(hash);

      const blob = new Blob([buf], { type: guessMimeFromName(c.fileName) });
      const { dataUrl, sizeBytes } = await normalizeImageBlobToDataUrl(blob);
      const now = new Date().toISOString();

      if (c.manifestItem) {
        restoredWithSplit.push({
          ...c.manifestItem,
          id:
            c.manifestItem.id ||
            `tr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          fileName: c.fileName,
          relativePath: c.manifestItem.relativePath || c.relativePath,
          contentHash: hash,
          sizeBytes,
          imageDataUrl: dataUrl,
          updatedAt: now,
        });
      } else {
        const inferred = inferClassFromPath(c.relativePath, defaultLabel);
        pendingNew.push({
          id: `tr_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          fileName: c.fileName,
          relativePath: c.relativePath,
          contentHash: hash,
          sizeBytes,
          label: inferred.label,
          originalLabel: inferred.label,
          split: "train",
          labelSource: inferred.labelSource,
          varietyCode: inferred.varietyCode,
          partCode: inferred.partCode,
          stemValid: inferred.stemValid,
          reviewStatus: "pending",
          imageDataUrl: dataUrl,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch {
      invalidSkipped += 1;
    }
  }

  const splitNew = assignStratifiedSplits(pendingNew, valRatio);
  const allRecords = [...restoredWithSplit, ...splitNew];

  onProgress?.({ phase: "done", done: total, total });
  return {
    records: allRecords,
    restoredRounds,
    restoredModel,
    duplicatesSkipped,
    invalidSkipped,
    fromManifest,
  };
}

function sanitizePathSegment(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim() || "image.jpg";
}

export async function exportPortableTrainingZip(params: {
  images: TrainingImageRecord[];
  rounds: TrainingRoundSnapshot[];
  includeModel: boolean;
  onProgress?: (label: string) => void;
}): Promise<void> {
  const { images, rounds, includeModel, onProgress } = params;
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const usedNames = new Set<string>();

  onProgress?.("Đang đóng gói ảnh theo lớp lớn...");

  const manifestItems: PortableTrainingManifest["items"] = [];
  let includedImages = 0;
  let excludedImages = 0;

  for (const img of images) {
    const isExcluded = img.reviewStatus === "excluded";
    if (isExcluded) excludedImages += 1;
    else includedImages += 1;

    const folder = isExcluded ? `excluded/${img.label}` : `images/${img.label}`;
    const baseName = sanitizePathSegment(
      img.fileName.replace(/\.[^.]+$/, "") + ".jpg"
    );
    let zipPath = `${folder}/${baseName}`;
    let counter = 1;
    while (usedNames.has(zipPath)) {
      zipPath = `${folder}/${baseName.replace(/\.jpg$/, "")}_${counter}.jpg`;
      counter += 1;
    }
    usedNames.add(zipPath);

    zip.file(zipPath, dataUrlToUint8Array(img.imageDataUrl));
    const { imageDataUrl: _omit, ...metaOnly } = img;
    manifestItems.push({ ...metaOnly, zipPath });
  }

  let hasBundledModel = false;
  if (includeModel) {
    onProgress?.("Đang đính kèm trọng số mô hình TF.js...");
    const modelArtifacts = await exportSavedTrainingModelArtifacts();
    if (modelArtifacts) {
      zip.file("model/model.json", modelArtifacts.modelJson);
      zip.file("model/weights.bin", modelArtifacts.weightsBin);
      zip.file("model/labels.json", modelArtifacts.labelsJson);
      hasBundledModel = true;
    }
  }

  const manifest: PortableTrainingManifest = {
    schema: "nhan-xanh-training-pack-v1",
    exportedAt: new Date().toISOString(),
    totalImages: images.length,
    includedImages,
    excludedImages,
    hasBundledModel,
    items: manifestItems,
    rounds,
  };

  zip.file("dataset_manifest.json", JSON.stringify(manifest, null, 2));
  zip.file("dataset_manifest.csv", buildTrainingManifestCsv(manifestItems));
  zip.file("training_rounds.json", JSON.stringify(rounds, null, 2));
  zip.file(
    "README_STANDALONE.md",
    [
      "# Gói dữ liệu huấn luyện di động — Nhãn Xanh",
      "",
      "Gói tệp này không chứa thông tin cá nhân và sẵn sàng cho cả 2 mục đích:",
      "",
      "1. **Nạp lại vào bản web Nhãn Xanh độc lập**:",
      "   Mở bảng **Huấn luyện & Kiểm định** → tab **Nạp dữ liệu** → chọn thẳng tệp ZIP này.",
      "   Hệ thống sẽ tự khôi phục toàn bộ ảnh theo lớp lớn, phân chia train/val, lịch sử kiểm định đúng/sai và trọng số mô hình (nếu có).",
      "",
      "2. **Huấn luyện nâng cao trên Google Colab / PyTorch / MobileNetV2**:",
      "   Thư mục `images/` đã được phân sẵn thành `choi_rong/`, `healthy/`, `khong_phai_la_nhan/`.",
      "   Sau khi train xong, bạn có thể nạp ngược `model.json`, các tệp `.bin` và `labels.json` vào ứng dụng.",
      "",
      `- Tổng số ảnh: ${images.length} (đang dùng: ${includedImages}, loại bỏ: ${excludedImages})`,
      `- Kèm mô hình cục bộ: ${hasBundledModel ? "Có (model/model.json)" : "Chưa có"}`,
      `- Thời điểm xuất: ${manifest.exportedAt}`,
    ].join("\n")
  );

  onProgress?.("Đang nén gói ZIP...");
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nhan_xanh_training_pack_${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadTrainingAuditCsv(images: TrainingImageRecord[]): void {
  const csv = buildTrainingManifestCsv(images);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nhan_xanh_kiem_dinh_du_lieu_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
