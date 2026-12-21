import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Cpu,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { AppLanguage } from "@/src/lib/storage";

interface DevStatusData {
  version: string;
  service: string;
  nodeVersion: string;
  uptimeSeconds: number;
  aiConfigured: boolean;
  envPasscodeConfigured: boolean;
  activeSessions: number;
  timestamp: string;
}

interface DeveloperModeModalProps {
  open: boolean;
  language: AppLanguage;
  devToken: string | null;
  threshold: number;
  localModelName: string | null;
  testerImageCount?: number;
  onChangeThreshold: (next: number) => void;
  onOpenWorkbench?: () => void;
  onUnlock: (token: string) => void;
  onLock: () => void;
  onClose: () => void;
}

function formatUptime(seconds: number, isEn: boolean): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return isEn ? `${hrs}h ${mins}m` : `${hrs} giờ ${mins} phút`;
  if (mins > 0) return isEn ? `${mins}m ${secs}s` : `${mins} phút ${secs} giây`;
  return isEn ? `${secs}s` : `${secs} giây`;
}

export function DeveloperModeModal({
  open,
  language,
  devToken,
  threshold,
  localModelName,
  testerImageCount = 0,
  onChangeThreshold,
  onOpenWorkbench,
  onUnlock,
  onLock,
  onClose,
}: DeveloperModeModalProps) {
  const [setupRequired, setSetupRequired] = useState(false);
  const [checkingConfig, setCheckingConfig] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusData, setStatusData] = useState<DevStatusData | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const isEn = language === "en";

  useEffect(() => {
    if (!open) {
      setPasscode("");
      setError(null);
      return;
    }

    if (devToken) {
      setLoadingStatus(true);
      setError(null);
      void fetch("/api/dev/status", {
        headers: { Authorization: `Bearer ${devToken}` },
      })
        .then(async (res) => {
          if (res.status === 401) {
            onLock();
            return;
          }
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = (await res.json()) as DevStatusData;
          setStatusData(data);
        })
        .catch(() => {
          setError(
            isEn
              ? "Could not load server status right now."
              : "Chưa đọc được trạng thái máy chủ lúc này."
          );
        })
        .finally(() => setLoadingStatus(false));
      return;
    }

    setCheckingConfig(true);
    setError(null);
    void fetch("/api/dev/config")
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const cfg = (await res.json()) as {
          envConfigured?: boolean;
          setupRequired?: boolean;
        };
        setSetupRequired(Boolean(cfg.setupRequired));
      })
      .catch(() => {
        setSetupRequired(false);
      })
      .finally(() => setCheckingConfig(false));
  }, [open, devToken, isEn, onLock]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = passcode.trim();
    if (!clean || submitting) return;

    setSubmitting(true);
    setError(null);
    const endpoint = setupRequired ? "/api/dev/setup" : "/api/dev/verify";
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: clean, language }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
        setupRequired?: boolean;
      };
      if (payload.setupRequired) {
        setSetupRequired(true);
      }
      if (!res.ok || !payload.token) {
        setError(
          payload.error ||
            (isEn
              ? "Could not verify passcode."
              : "Chưa xác minh được mật khẩu.")
        );
        return;
      }
      setPasscode("");
      setSetupRequired(false);
      onUnlock(payload.token);
    } catch {
      setError(
        isEn
          ? "Could not reach the server. Please retry."
          : "Không kết nối được máy chủ. Vui lòng thử lại."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F241E]/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Developer Mode" : "Chế độ nhà phát triển"}
    >
      <div className="pb-safe max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#E4DCCB] bg-[#FBF8F1] p-4 shadow-2xl min-[361px]:p-5 sm:rounded-3xl sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5 min-[361px]:gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#24613A] text-white min-[361px]:h-11 min-[361px]:w-11 min-[361px]:rounded-2xl">
              {devToken ? (
                <Cpu className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold leading-tight text-[#1F241E] min-[361px]:text-xl">
                {isEn ? "Developer Mode" : "Chế độ nhà phát triển"}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[#525B50]">
                {devToken
                  ? isEn
                    ? "Active for this browser session"
                    : "Đang bật cho phiên làm việc hiện tại"
                  : isEn
                    ? "Beta developer tools — passcode protected"
                    : "Công cụ kỹ thuật bản beta — cần mật khẩu"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close" : "Đóng"}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4DCCB] bg-white text-[#1F241E] hover:bg-[#F3EDE0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {devToken ? (
          <div className="mt-4 space-y-3.5 min-[361px]:mt-5 min-[361px]:space-y-4">
            {/* Server diagnostics */}
            <div className="space-y-2.5 rounded-2xl border border-[#E4DCCB] bg-white p-3.5 min-[361px]:p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1F241E]">
                <Server className="h-4 w-4 text-[#24613A]" />
                <span>{isEn ? "Server status" : "Trạng thái máy chủ"}</span>
              </div>

              {loadingStatus ? (
                <div className="flex items-center gap-2 py-2 text-sm text-[#525B50]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#24613A]" />
                  <span>{isEn ? "Checking..." : "Đang kiểm tra…"}</span>
                </div>
              ) : statusData ? (
                <dl className="grid grid-cols-1 gap-2 text-xs min-[321px]:grid-cols-2 min-[321px]:gap-2.5">
                  <div className="rounded-xl bg-[#FBF8F1] p-2.5">
                    <dt className="text-[#525B50]">
                      {isEn ? "Version" : "Phiên bản"}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#1F241E]">
                      v{statusData.version}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[#FBF8F1] p-2.5">
                    <dt className="text-[#525B50]">Node.js</dt>
                    <dd className="mt-0.5 font-semibold text-[#1F241E]">
                      {statusData.nodeVersion}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[#FBF8F1] p-2.5">
                    <dt className="text-[#525B50]">
                      {isEn ? "Uptime" : "Thời gian chạy"}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#1F241E]">
                      {formatUptime(statusData.uptimeSeconds, isEn)}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[#FBF8F1] p-2.5">
                    <dt className="text-[#525B50]">
                      {isEn ? "Cloud AI key" : "Khóa AI máy chủ"}
                    </dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#1B4B2C]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#24613A]" />
                      <span>
                        {statusData.aiConfigured
                          ? isEn
                            ? "Configured"
                            : "Đã cấu hình"
                          : isEn
                            ? "Missing"
                            : "Chưa có"}
                      </span>
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[#FBF8F1] p-2.5 min-[321px]:col-span-2">
                    <dt className="text-[#525B50]">
                      {isEn ? "Local TF.js model" : "Mô hình riêng MobileNetV2"}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#1F241E]">
                      {localModelName
                        ? localModelName
                        : isEn
                          ? "Not loaded (using server AI)"
                          : "Chưa nạp (đang dùng AI máy chủ)"}
                    </dd>
                  </div>
                  <div className="rounded-xl bg-[#FBF8F1] p-2.5 min-[321px]:col-span-2">
                    <dt className="text-[#525B50]">
                      {isEn
                        ? "Tester image library (IndexedDB)"
                        : "Thư viện ảnh tester (IndexedDB)"}
                    </dt>
                    <dd className="mt-0.5 flex flex-wrap items-center justify-between gap-2 font-semibold text-[#1F241E]">
                      <span className="tabular-nums">
                        {testerImageCount}{" "}
                        {isEn ? "saved offline" : "ảnh lưu trên máy"}
                      </span>
                      {onOpenWorkbench ? (
                        <button
                          type="button"
                          onClick={onOpenWorkbench}
                          className="min-h-[34px] rounded-lg border border-[#24613A] bg-white px-2.5 text-xs font-semibold text-[#24613A] transition hover:bg-[#E7F1EA]"
                        >
                          {isEn ? "Open workbench" : "Mở bàn kiểm thử"}
                        </button>
                      ) : null}
                    </dd>
                  </div>
                </dl>
              ) : null}

              {error ? (
                <p className="text-xs font-medium text-[#A63A2B]">{error}</p>
              ) : null}

              {statusData && !statusData.envPasscodeConfigured ? (
                <p className="rounded-xl bg-[#FBF0DF] px-3 py-2 text-xs leading-relaxed text-[#8A3F06]">
                  {isEn
                    ? "Tip: Set DEV_MODE_PASSCODE in server Secrets/Env so the passcode persists across restarts."
                    : "Mẹo: Đặt biến DEV_MODE_PASSCODE trong mục Secrets / biến môi trường máy chủ để giữ cố định mật khẩu sau khi khởi động lại."}
                </p>
              ) : null}
            </div>

            {/* Threshold tuning */}
            <div className="space-y-2 rounded-2xl border border-[#E4DCCB] bg-white p-4">
              <div className="flex items-center justify-between text-sm font-semibold text-[#1F241E]">
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[#24613A]" />
                  <span>
                    {isEn
                      ? "Confidence threshold"
                      : "Ngưỡng độ tin cậy sàng lọc"}
                  </span>
                </span>
                <span className="tabular-nums text-[#24613A]">
                  {Math.round(threshold * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={0.95}
                step={0.01}
                value={threshold}
                onChange={(e) => onChangeThreshold(Number(e.target.value))}
                className="w-full accent-[#24613A]"
              />
              <p className="text-xs leading-relaxed text-[#525B50]">
                {isEn
                  ? "Results below this score prompt the 4 symptom confirmation questions."
                  : "Kết quả thấp hơn ngưỡng này sẽ yêu cầu trả lời 4 câu hỏi xác nhận triệu chứng."}
              </p>
            </div>

            {/* Unlocked tools summary */}
            <div className="rounded-2xl border border-[#D4E3D8] bg-[#E7F1EA] p-3.5 text-xs leading-relaxed text-[#1B4B2C]">
              {isEn
                ? "Unlocked: Tester image library (batch upload + labels), 15+3 simulation runner, MobileNetV2 uploader, top-3 probability details, and JSON export in the Q&A bank."
                : "Đã mở khóa: thư viện ảnh tester (nạp hàng loạt & gán nhãn), mô phỏng 15+3 ảnh, nạp MobileNetV2, xác suất 3 lớp và tải JSON trong ngân hàng câu hỏi."}
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onLock}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D4A49B] bg-white px-4 text-sm font-semibold text-[#A63A2B] transition hover:bg-[#FBEAE7]"
              >
                <LogOut className="h-4 w-4" />
                <span>
                  {isEn ? "Exit dev mode" : "Thoát chế độ dev"}
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] flex-1 rounded-xl bg-[#24613A] px-4 text-sm font-semibold text-white transition hover:bg-[#1B4B2C]"
              >
                {isEn ? "Done" : "Xong"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            {checkingConfig ? (
              <div className="flex items-center gap-2 py-4 text-sm text-[#525B50]">
                <Loader2 className="h-4 w-4 animate-spin text-[#24613A]" />
                <span>{isEn ? "Checking configuration..." : "Đang kiểm tra…"}</span>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-[#E4DCCB] bg-[#F3EDE0]/80 p-3.5 text-sm leading-relaxed text-[#525B50]">
                  {setupRequired
                    ? isEn
                      ? "First-time setup: DEV_MODE_PASSCODE is not set on this server yet. Enter your chosen beta passcode (6+ characters) to lock and unlock Developer Mode."
                      : "Thiết lập lần đầu: máy chủ chưa đặt biến DEV_MODE_PASSCODE. Nhập mật khẩu beta bạn muốn dùng (tối thiểu 6 ký tự) để kích hoạt và mở khóa chế độ nhà phát triển."
                    : isEn
                      ? "Enter the developer passcode to reveal diagnostics, threshold tuning, local TF.js model upload, and JSON export."
                      : "Nhập mật khẩu nhà phát triển để mở bảng trạng thái máy chủ, chỉnh ngưỡng tin cậy, nạp mô hình riêng và xuất JSON."}
                </div>

                <label className="block space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F241E]">
                    <KeyRound className="h-4 w-4 text-[#24613A]" />
                    <span>
                      {setupRequired
                        ? isEn
                          ? "Create beta passcode"
                          : "Đặt mật khẩu beta"
                        : isEn
                          ? "Developer passcode"
                          : "Mật khẩu nhà phát triển"}
                    </span>
                  </span>
                  <input
                    type="password"
                    autoFocus
                    autoComplete="off"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={isEn ? "Enter passcode…" : "Nhập mật khẩu…"}
                    className="min-h-[48px] w-full rounded-xl border border-[#CFC4AE] bg-white px-4 text-base text-[#1F241E] focus:border-[#24613A] focus:outline-none"
                  />
                </label>

                {error ? (
                  <div className="flex items-start gap-2 rounded-xl border border-[#E2B9B2] bg-[#FBEAE7] px-3.5 py-2.5 text-sm text-[#7A271C]">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#A63A2B]" />
                    <span>{error}</span>
                  </div>
                ) : null}

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[46px] flex-1 rounded-xl border border-[#CFC4AE] bg-white text-sm font-semibold text-[#1F241E] hover:bg-[#F3EDE0]"
                  >
                    {isEn ? "Cancel" : "Hủy"}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !passcode.trim()}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#24613A] text-sm font-semibold text-white transition hover:bg-[#1B4B2C] disabled:bg-[#CFC4AE]"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : null}
                    <span>
                      {setupRequired
                        ? isEn
                          ? "Save & unlock"
                          : "Lưu & mở khóa"
                        : isEn
                          ? "Unlock"
                          : "Mở khóa"}
                    </span>
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
