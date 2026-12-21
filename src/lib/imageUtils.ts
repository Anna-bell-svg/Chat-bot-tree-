export interface PreparedImage {
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  base64Data: string;
  previewDataUrl: string;
  thumbDataUrl: string;
  sharePreviewDataUrl: string | null;
}

const MAX_ANALYZE_EDGE = 1024;
const MAX_THUMB_EDGE = 360;
const MAX_SHARE_DATA_URL_LEN = 98000;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Không thể đọc tệp ảnh này. Vui lòng chọn ảnh khác."));
    img.src = src;
  });
}

function drawScaled(
  img: HTMLImageElement,
  maxEdge: number,
  quality: number
): string {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error("Kích thước ảnh không hợp lệ.");
  }
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Thiết bị không hỗ trợ xử lý ảnh.");
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL("image/jpeg", quality);
}

function buildCompactSharePreview(img: HTMLImageElement): string | null {
  const attempts: Array<{ edge: number; quality: number }> = [
    { edge: 360, quality: 0.68 },
    { edge: 320, quality: 0.6 },
    { edge: 280, quality: 0.52 },
    { edge: 220, quality: 0.45 },
  ];

  for (const attempt of attempts) {
    const dataUrl = drawScaled(img, attempt.edge, attempt.quality);
    if (
      dataUrl.length >= 64 &&
      dataUrl.length <= MAX_SHARE_DATA_URL_LEN &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)
    ) {
      return dataUrl;
    }
  }
  return null;
}

export async function prepareImageFromFile(file: File): Promise<PreparedImage> {
  const isImageMime = file.type.startsWith("image/");
  const isImageExt = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name);
  if (!isImageMime && !isImageExt) {
    throw new Error("Vui lòng chọn đúng tệp ảnh (JPEG, PNG hoặc WEBP).");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const analyzeUrl = drawScaled(img, MAX_ANALYZE_EDGE, 0.88);
    const thumbUrl = drawScaled(img, MAX_THUMB_EDGE, 0.72);
    const sharePreviewDataUrl = buildCompactSharePreview(img);
    const base64Data = analyzeUrl.split(",")[1] || "";
    return {
      mimeType: "image/jpeg",
      base64Data,
      previewDataUrl: analyzeUrl,
      thumbDataUrl: thumbUrl,
      sharePreviewDataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareImageFromUrl(url: string): Promise<PreparedImage> {
  const img = await loadImageElement(url);
  const analyzeUrl = drawScaled(img, MAX_ANALYZE_EDGE, 0.88);
  const thumbUrl = drawScaled(img, MAX_THUMB_EDGE, 0.72);
  const sharePreviewDataUrl = buildCompactSharePreview(img);
  const base64Data = analyzeUrl.split(",")[1] || "";
  return {
    mimeType: "image/jpeg",
    base64Data,
    previewDataUrl: analyzeUrl,
    thumbDataUrl: thumbUrl,
    sharePreviewDataUrl,
  };
}
