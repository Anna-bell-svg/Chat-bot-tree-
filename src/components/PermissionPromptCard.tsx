import { useEffect } from "react";
import {
  Camera,
  ImagePlus,
  Mic,
  ShieldCheck,
  X,
} from "lucide-react";
import { getTranslations } from "@/src/lib/i18n";
import type { AppLanguage, PermissionKind } from "@/src/lib/storage";

export type PermissionDialogMode = "ask" | "denied" | "unsupported";

export interface PermissionDialogState {
  kind: PermissionKind;
  mode: PermissionDialogMode;
}

interface PermissionPromptCardProps {
  dialog: PermissionDialogState | null;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  onConfirm: (kind: PermissionKind) => void;
  onClose: () => void;
}

export function PermissionPromptCard({
  dialog,
  language,
  onChangeLanguage,
  onConfirm,
  onClose,
}: PermissionPromptCardProps) {
  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog, onClose]);

  if (!dialog) return null;

  const t = getTranslations(language);
  const copy = t.permissions[dialog.kind];

  const Icon =
    dialog.kind === "microphone"
      ? Mic
      : dialog.kind === "camera"
        ? Camera
        : ImagePlus;

  const isAsk = dialog.mode === "ask";
  const isDenied = dialog.mode === "denied";

  const title = isAsk
    ? copy.askTitle
    : isDenied
      ? copy.deniedTitle
      : copy.unsupportedTitle;

  const body = isAsk
    ? copy.askBody
    : isDenied
      ? copy.deniedBody
      : copy.unsupportedBody;

  const iconWrapClass = isAsk
    ? "bg-[#E7F1EA] text-[#24613A]"
    : "bg-[#FBF0DF] text-[#B45309]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F241E]/45 p-3 backdrop-blur-[2px] sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="permission-dialog-title"
      onClick={onClose}
    >
      <div
        className="card-elevated pb-safe max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E4DCCB] bg-[#FBF8F1] p-4 text-[#1F241E] min-[361px]:p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar: icon + VI/EN switcher + close */}
        <div className="flex items-start justify-between gap-3">
          <div
            className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl ${iconWrapClass}`}
          >
            <Icon className="h-6 w-6" />
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={t.langSwitchAria}
              className="inline-flex items-center rounded-xl border border-[#E4DCCB] bg-[#F3EDE0] p-0.5"
            >
              <button
                type="button"
                onClick={() => onChangeLanguage("vi")}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition ${
                  language === "vi"
                    ? "bg-[#24613A] text-white"
                    : "text-[#525B50] hover:text-[#1F241E]"
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage("en")}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition ${
                  language === "en"
                    ? "bg-[#24613A] text-white"
                    : "text-[#525B50] hover:text-[#1F241E]"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.permClose}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#525B50] transition hover:bg-[#F3EDE0] hover:text-[#1F241E]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="mt-4 space-y-2.5">
          <h2
            id="permission-dialog-title"
            className="font-serif text-2xl font-semibold leading-snug text-[#1F241E]"
          >
            {title}
          </h2>
          <p className="text-base leading-relaxed text-[#525B50]">{body}</p>
        </div>

        {/* Ask privacy note or Denied recovery steps */}
        {isAsk ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#E4DCCB] bg-white p-3.5 text-sm leading-relaxed text-[#525B50]">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#24613A]" />
            <div>
              <span className="font-semibold text-[#1F241E]">
                {t.permPrivacyLabel}:{" "}
              </span>
              <span>{copy.askNote}</span>
            </div>
          </div>
        ) : isDenied ? (
          <ol className="mt-4 space-y-2 rounded-2xl border border-[#E4DCCB] bg-white p-4 text-sm leading-relaxed text-[#1F241E]">
            {copy.deniedSteps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E7F1EA] text-xs font-semibold text-[#24613A]">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        ) : null}

        {/* Actions */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {dialog.mode === "unsupported" ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[50px] w-full items-center justify-center rounded-xl bg-[#24613A] px-5 text-base font-semibold text-white transition hover:bg-[#1B4B2C] sm:col-span-2"
            >
              {t.permClose}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="order-2 inline-flex min-h-[50px] w-full items-center justify-center rounded-xl border border-[#CFC4AE] bg-white px-5 text-base font-semibold text-[#1F241E] transition hover:bg-[#F3EDE0] sm:order-1"
              >
                {t.permLater}
              </button>
              <button
                type="button"
                onClick={() => onConfirm(dialog.kind)}
                className="order-1 inline-flex min-h-[50px] w-full items-center justify-center rounded-xl bg-[#24613A] px-5 text-base font-semibold text-white transition hover:bg-[#1B4B2C] sm:order-2"
              >
                {isAsk ? copy.askConfirm : t.permRetry}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
