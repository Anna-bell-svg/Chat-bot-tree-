import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  RotateCcw,
  SwitchCamera,
  X,
} from "lucide-react";
import type { AppLanguage } from "@/src/lib/storage";

interface LiveCameraModalProps {
  open: boolean;
  language: AppLanguage;
  onCaptureFile: (file: File) => void;
  onFallbackNativeCamera: () => void;
  onFallbackFilePicker: () => void;
  onClose: () => void;
}

type FacingMode = "environment" | "user";

type CameraErrorKind = "unsupported" | "denied" | "unavailable" | null;

function stopStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore track stop errors.
    }
  }
}

export function LiveCameraModal({
  open,
  language,
  onCaptureFile,
  onFallbackNativeCamera,
  onFallbackFilePicker,
  onClose,
}: LiveCameraModalProps) {
  const isEn = language === "en";
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const requestIdRef = useRef(0);

  const [facingMode, setFacingMode] = useState<FacingMode>("environment");
  const [starting, setStarting] = useState(false);
  const [errorKind, setErrorKind] = useState<CameraErrorKind>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [capturing, setCapturing] = useState(false);

  const clearCaptured = useCallback(() => {
    setCapturedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setCapturedFile(null);
  }, []);

  const shutdownCamera = useCallback(() => {
    requestIdRef.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: FacingMode) => {
      shutdownCamera();
      const myReq = requestIdRef.current;
      setErrorKind(null);

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        setErrorKind("unsupported");
        setStarting(false);
        return;
      }

      setStarting(true);
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          });
        } catch (firstErr) {
          const errName =
            firstErr instanceof DOMException ? firstErr.name : "";
          if (
            errName === "NotAllowedError" ||
            errName === "PermissionDeniedError"
          ) {
            throw firstErr;
          }
          // Retry with relaxed video constraint (e.g. desktop webcams without facingMode).
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (requestIdRef.current !== myReq) {
          stopStream(stream);
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          try {
            await video.play();
          } catch {
            // Autoplay may resolve on loadedmetadata.
          }
        }
        setStarting(false);
      } catch (err) {
        if (requestIdRef.current !== myReq) return;
        const errName = err instanceof DOMException ? err.name : "";
        if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
          setErrorKind("denied");
        } else {
          setErrorKind("unavailable");
        }
        setStarting(false);
      }
    },
    [shutdownCamera]
  );

  useEffect(() => {
    if (!open) {
      shutdownCamera();
      clearCaptured();
      setErrorKind(null);
      setStarting(false);
      return;
    }

    if (!capturedUrl) {
      void startCamera(facingMode);
    }

    return () => {
      shutdownCamera();
    };
  }, [open, facingMode, capturedUrl, startCamera, shutdownCamera, clearCaptured]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleFlipCamera = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleTakePhoto = () => {
    const video = videoRef.current;
    if (!video || capturing) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return;

    setCapturing(true);
    try {
      const canvas = canvasRef.current ?? document.createElement("canvas");
      canvasRef.current = canvas;
      const maxEdge = 1280;
      const scale = Math.min(1, maxEdge / Math.max(w, h));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setCapturing(false);
        return;
      }

      if (facingMode === "user") {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob(
        (blob) => {
          setCapturing(false);
          if (!blob) return;
          const fileName = `nhan_xanh_${Date.now()}.jpg`;
          const file = new File([blob], fileName, { type: "image/jpeg" });
          const previewUrl = URL.createObjectURL(blob);
          shutdownCamera();
          setCapturedFile(file);
          setCapturedUrl(previewUrl);
        },
        "image/jpeg",
        0.9
      );
    } catch {
      setCapturing(false);
    }
  };

  const handleRetake = () => {
    clearCaptured();
  };

  const handleConfirmSend = () => {
    if (!capturedFile) return;
    const fileToSend = capturedFile;
    clearCaptured();
    onClose();
    onCaptureFile(fileToSend);
  };

  const handleUseNativeCamera = () => {
    shutdownCamera();
    clearCaptured();
    onClose();
    onFallbackNativeCamera();
  };

  const handleUseFilePicker = () => {
    shutdownCamera();
    clearCaptured();
    onClose();
    onFallbackFilePicker();
  };

  const errorMessage =
    errorKind === "denied"
      ? isEn
        ? "Camera permission is blocked. Allow camera access in your browser settings, or pick a photo directly below."
        : "Trình duyệt đang chặn quyền camera. Bạn mở quyền camera trong cài đặt hoặc chọn ảnh/camera máy ở bên dưới nhé."
      : errorKind === "unsupported"
        ? isEn
          ? "Live in-app camera is not supported in this browser. You can still use your device camera or pick an image file."
          : "Trình duyệt này chưa hỗ trợ mở camera trực tiếp trong app. Bạn có thể mở camera máy hoặc chọn ảnh từ tệp ngay bên dưới."
        : isEn
          ? "I could not open the camera right now. Please try again or pick a photo from your device."
          : "Tôi chưa mở được camera lúc này. Bạn thử lại hoặc chọn ảnh trực tiếp từ thiết bị nhé.";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Take longan leaf photo" : "Chụp ảnh lá nhãn"}
      className="fixed inset-0 z-[60] flex flex-col bg-[#0F1410] text-white"
    >
      {/* Top translucent camera bar */}
      <div className="safe-px flex h-14 shrink-0 items-center justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent">
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? "Close camera" : "Đóng camera"}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>

        <span className="truncate text-sm font-semibold text-white/95">
          {capturedUrl
            ? isEn
              ? "Review photo"
              : "Xem lại ảnh"
            : isEn
              ? "Frame a longan leaf"
              : "Đưa lá nhãn vào khung"}
        </span>

        {!capturedUrl && !errorKind ? (
          <button
            type="button"
            onClick={handleFlipCamera}
            title={isEn ? "Switch camera" : "Đổi camera"}
            aria-label={isEn ? "Switch camera" : "Đổi camera"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition hover:bg-white/25"
          >
            <SwitchCamera className="h-5 w-5" />
          </button>
        ) : (
          <span className="h-11 w-11 shrink-0" />
        )}
      </div>

      {/* Center viewport */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black">
        {capturedUrl ? (
          <img
            src={capturedUrl}
            alt={isEn ? "Captured longan leaf preview" : "Ảnh lá nhãn vừa chụp"}
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain"
          />
        ) : errorKind ? (
          <div className="mx-4 flex max-w-sm flex-col items-center rounded-3xl border border-white/15 bg-[#1B221C] p-6 text-center shadow-xl">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#A63A2B]/25 text-[#F4B4AA]">
              <AlertTriangle className="h-6 w-6" />
            </span>
            <h2 className="text-base font-semibold text-white">
              {isEn ? "Camera unavailable" : "Chưa bật được camera"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/80">
              {errorMessage}
            </p>
            <div className="mt-5 flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={handleUseNativeCamera}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#24613A] px-4 text-sm font-semibold text-white transition hover:bg-[#1B4B2C]"
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span>
                  {isEn ? "Open device camera" : "Mở camera của máy"}
                </span>
              </button>
              <button
                type="button"
                onClick={handleUseFilePicker}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <ImagePlus className="h-4 w-4 shrink-0" />
                <span>
                  {isEn ? "Choose from files" : "Chọn ảnh từ tệp"}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${
                facingMode === "user" ? "-scale-x-100" : ""
              }`}
            />

            {/* Subtle corner framing guide */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 sm:p-14"
            >
              <div className="relative aspect-[4/3] w-full max-w-md">
                <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-2 border-t-2 border-white/80" />
                <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-2 border-t-2 border-white/80" />
                <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-2 border-l-2 border-white/80" />
                <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-2 border-r-2 border-white/80" />
              </div>
            </div>

            {starting ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-black/55 backdrop-blur-[2px]">
                <Loader2 className="h-8 w-8 animate-spin text-white" />
                <span className="text-sm font-medium text-white/90">
                  {isEn ? "Opening camera…" : "Đang bật camera…"}
                </span>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Bottom thumb-zone control bar */}
      <div className="pb-safe shrink-0 bg-gradient-to-t from-black/85 via-black/65 to-transparent px-5 pt-4">
        {capturedUrl ? (
          <div className="mx-auto flex max-w-md items-center gap-3 pb-3">
            <button
              type="button"
              onClick={handleRetake}
              className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>{isEn ? "Retake" : "Chụp lại"}</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmSend}
              className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#24613A] px-4 text-sm font-semibold text-white shadow-lg transition hover:bg-[#1B4B2C]"
            >
              <Check className="h-5 w-5 shrink-0" />
              <span>{isEn ? "Send & screen" : "Gửi sàng lọc"}</span>
            </button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-md flex-col items-center gap-2.5 pb-3">
            {!errorKind ? (
              <>
                <p className="text-xs text-white/75">
                  {isEn
                    ? "Hold steady in good daylight for clearer results"
                    : "Giữ chắc tay nơi đủ ánh sáng để tôi nhìn rõ lá hơn"}
                </p>
                <div className="flex w-full items-center justify-between px-4">
                  <button
                    type="button"
                    onClick={handleUseFilePicker}
                    title={isEn ? "Choose from files" : "Lấy ảnh từ tệp"}
                    aria-label={isEn ? "Choose from files" : "Lấy ảnh từ tệp"}
                    className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <ImagePlus className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    disabled={starting || capturing}
                    onClick={handleTakePhoto}
                    aria-label={isEn ? "Take photo" : "Chụp ảnh"}
                    className="flex h-[74px] w-[74px] items-center justify-center rounded-full border-4 border-white bg-white/15 p-1 transition active:scale-95 disabled:opacity-50"
                  >
                    <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-[#1F241E]">
                      {capturing ? (
                        <Loader2 className="h-6 w-6 animate-spin" />
                      ) : null}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleFlipCamera}
                    title={isEn ? "Flip camera" : "Đổi camera"}
                    aria-label={isEn ? "Flip camera" : "Đổi camera"}
                    className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <SwitchCamera className="h-5 w-5" />
                  </button>
                </div>
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
