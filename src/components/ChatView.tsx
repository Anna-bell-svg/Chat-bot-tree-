import { useEffect, useImperativeHandle, useRef, useState, forwardRef, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudCheck,
  CloudOff,
  HelpCircle,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  X,
} from "lucide-react";
import { FaqBankModal } from "@/src/components/FaqBankModal";
import { getLocalizedClassName, getTranslations } from "@/src/lib/i18n";
import type { AppLanguage, PermissionKind } from "@/src/lib/storage";
import {
  FOLLOWUP_QUESTIONS,
  formatPercent,
  type ChatMessage,
  type FollowUpAnswer,
  type FollowUpAnswers,
  type ScanResult,
} from "@/src/shared/longan";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
}

export interface ChatViewHandle {
  startVoiceRecognition: () => void;
}

interface ChatViewProps {
  language: AppLanguage;
  messages: ChatMessage[];
  isStreaming: boolean;
  chatError: string | null;
  contextResult: ScanResult | null;
  onChangeLanguage: (lang: AppLanguage) => void;
  onClearContext: () => void;
  onSendMessage: (text: string) => void;
  onRequestMediaPermission: (kind: PermissionKind) => void;
  onRequestMicPermission: () => void;
  onShowPermissionStatus: (
    kind: PermissionKind,
    mode: "denied" | "unsupported"
  ) => void;
  onUpdateScanFollowUp: (scanId: string, answers: FollowUpAnswers) => void;
  onRetryScanUpload: (messageId: string) => void;
  onInsertOfflineQa: (question: string, answer: string) => void;
  onClearChat: () => void;
  autoOpenFaq?: boolean;
  onAutoOpenFaqHandled?: () => void;
  devModeActive?: boolean;
}

export const ChatView = forwardRef<ChatViewHandle, ChatViewProps>(
  function ChatView(
    {
      language,
      messages,
      isStreaming,
      chatError,
      contextResult,
      onChangeLanguage,
      onClearContext,
      onSendMessage,
      onRequestMediaPermission,
      onRequestMicPermission,
      onShowPermissionStatus,
      onUpdateScanFollowUp,
      onRetryScanUpload,
      onInsertOfflineQa,
      onClearChat,
      autoOpenFaq,
      onAutoOpenFaqHandled,
      devModeActive = false,
    },
    ref
  ) {
    const [draft, setDraft] = useState("");
    const [attachMenuOpen, setAttachMenuOpen] = useState(false);
    const [faqModalOpen, setFaqModalOpen] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
    const [expandedFollowUpIds, setExpandedFollowUpIds] = useState<
      Record<string, boolean>
    >({});

    const endRef = useRef<HTMLDivElement>(null);
    const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
    const attachMenuRef = useRef<HTMLDivElement>(null);
    const baseDraftRef = useRef("");

    const t = getTranslations(language);
    const c = t.chat;
    const answerOptions: Array<{ value: FollowUpAnswer; label: string }> = [
      { value: "yes", label: t.screen.yes },
      { value: "no", label: t.screen.no },
      { value: "unknown", label: t.screen.unknown },
    ];

    useEffect(() => {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      endRef.current?.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
        block: "end",
      });
    }, [messages, isStreaming]);

    useEffect(() => {
      if (autoOpenFaq) {
        setFaqModalOpen(true);
        onAutoOpenFaqHandled?.();
      }
    }, [autoOpenFaq, onAutoOpenFaqHandled]);

    useEffect(() => {
      if (!attachMenuOpen) return;
      const onPointerDown = (e: MouseEvent) => {
        if (
          attachMenuRef.current &&
          !attachMenuRef.current.contains(e.target as Node)
        ) {
          setAttachMenuOpen(false);
        }
      };
      document.addEventListener("mousedown", onPointerDown);
      return () => document.removeEventListener("mousedown", onPointerDown);
    }, [attachMenuOpen]);

    useEffect(() => {
      return () => {
        try {
          recognitionRef.current?.stop();
        } catch {
          // Ignore cleanup stop errors.
        }
      };
    }, []);

    const stopListening = () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors.
      }
      recognitionRef.current = null;
      setIsListening(false);
    };

    const startVoiceRecognition = (langOverride?: AppLanguage) => {
      setVoiceNotice(null);
      setAttachMenuOpen(false);

      const win = window as WindowWithSpeech;
      const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!SpeechCtor) {
        onShowPermissionStatus("microphone", "unsupported");
        return;
      }

      try {
        if (recognitionRef.current) {
          recognitionRef.current.stop();
          recognitionRef.current = null;
        }
        const activeLang = langOverride || language;
        const recognition = new SpeechCtor();
        recognition.lang = activeLang === "en" ? "en-US" : "vi-VN";
        recognition.interimResults = true;
        recognition.continuous = false;
        baseDraftRef.current = draft.trim();

        recognition.onresult = (event) => {
          let spoken = "";
          for (let i = 0; i < event.results.length; i += 1) {
            spoken += event.results[i][0]?.transcript || "";
          }
          const combined = [baseDraftRef.current, spoken.trim()]
            .filter(Boolean)
            .join(" ");
          setDraft(combined);
        };

        recognition.onerror = (event) => {
          if (
            event.error === "not-allowed" ||
            event.error === "service-not-allowed"
          ) {
            onShowPermissionStatus("microphone", "denied");
          } else if (event.error !== "aborted") {
            setVoiceNotice(c.voiceNotClear);
          }
          setIsListening(false);
          recognitionRef.current = null;
        };

        recognition.onend = () => {
          setIsListening(false);
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        setIsListening(true);
        recognition.start();
      } catch {
        setIsListening(false);
        recognitionRef.current = null;
        setVoiceNotice(c.voiceStartError);
      }
    };

    useImperativeHandle(ref, () => ({
      startVoiceRecognition: () => startVoiceRecognition(),
    }));

    const handleMicClick = () => {
      setVoiceNotice(null);
      setAttachMenuOpen(false);
      if (isListening) {
        stopListening();
        return;
      }
      const win = window as WindowWithSpeech;
      if (!win.SpeechRecognition && !win.webkitSpeechRecognition) {
        onShowPermissionStatus("microphone", "unsupported");
        return;
      }
      onRequestMicPermission();
    };

    const handleSwitchVoiceLanguage = (nextLang: AppLanguage) => {
      onChangeLanguage(nextLang);
      if (isListening) {
        stopListening();
        window.setTimeout(() => startVoiceRecognition(nextLang), 150);
      }
    };

    const submitText = (text: string) => {
      const clean = text.trim();
      if (!clean || isStreaming) return;
      if (isListening) stopListening();
      setVoiceNotice(null);
      setAttachMenuOpen(false);
      setDraft("");
      onSendMessage(clean);
    };

    const handleSubmit = (e: FormEvent) => {
      e.preventDefault();
      submitText(draft);
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        submitText(draft);
      }
    };

    const toggleFollowUpForMsg = (msgId: string) => {
      setExpandedFollowUpIds((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
    };

    const getTone = (scan: ScanResult) => {
      const label = scan.followUpSummary?.topLabel || scan.label;
      if (scan.status === "not_leaf" || label === "khong_phai_la_nhan") {
        return {
          box: "bg-[#F3EDE0] text-[#525B50]",
          heading: "text-[#1F241E]",
          bar: "bg-[#7A7568]",
          Icon: HelpCircle,
        };
      }
      if (label === "choi_rong") {
        return {
          box: "bg-[#FBEAE7] text-[#A63A2B]",
          heading: "text-[#7A271C]",
          bar: "bg-[#A63A2B]",
          Icon: AlertTriangle,
        };
      }
      if (scan.status === "uncertain") {
        return {
          box: "bg-[#FBF0DF] text-[#B45309]",
          heading: "text-[#8A3F06]",
          bar: "bg-[#B45309]",
          Icon: HelpCircle,
        };
      }
      return {
        box: "bg-[#E7F1EA] text-[#24613A]",
        heading: "text-[#1B4B2C]",
        bar: "bg-[#24613A]",
        Icon: CheckCircle2,
      };
    };

    const hasDraft = draft.trim().length > 0;

    return (
      <div className="chat-shell-height safe-px mx-auto flex w-full max-w-3xl flex-col pt-3 sm:pt-4 md:pt-6">
        {/* Compact utility bar: 3,000 offline Q&A bank + clear chat */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 sm:mb-3">
          <button
            type="button"
            onClick={() => setFaqModalOpen(true)}
            className="inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-full border border-[#C6D8CB] bg-[#E7F1EA] px-3 text-xs font-semibold text-[#1B4B2C] transition hover:border-[#24613A] hover:bg-[#DCECE1] min-[361px]:min-h-[40px] min-[361px]:gap-2 min-[361px]:px-3.5 min-[361px]:text-sm"
          >
            <BookOpen className="h-4 w-4 shrink-0 text-[#24613A]" />
            <span className="truncate whitespace-nowrap">
              {language === "en"
                ? "3,000 Q&A (offline · free)"
                : "3.000 câu hỏi (0đ · nhanh)"}
            </span>
          </button>
          {messages.length > 0 ? (
            <button
              type="button"
              disabled={isStreaming}
              onClick={onClearChat}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E4DCCB] bg-white px-2.5 text-xs font-medium text-[#525B50] transition hover:bg-[#F3EDE0] hover:text-[#1F241E] disabled:opacity-50 min-[361px]:min-h-[40px] min-[361px]:px-3 min-[361px]:text-sm"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>{language === "en" ? "New chat" : "Cuộc mới"}</span>
            </button>
          ) : null}
        </div>

        {/* Context strip */}
        {contextResult ? (
          <div className="mb-3 flex items-center justify-between gap-2.5 rounded-xl border border-[#D4E3D8] bg-[#E7F1EA] px-3 py-2.5 text-xs text-[#1B4B2C] min-[361px]:mb-4 min-[361px]:gap-3 min-[361px]:px-4 min-[361px]:py-3 min-[361px]:text-sm">
            <div className="min-w-0 break-words">
              <span className="font-medium text-[#525B50]">
                {c.contextPrefix}{" "}
              </span>
              <span className="font-semibold text-[#1B4B2C]">
                {getLocalizedClassName(
                  language,
                  contextResult.label,
                  contextResult.name
                )}
              </span>
              <span className="tabular-nums text-[#525B50]">
                {" "}
                · {formatPercent(contextResult.confidence)}
              </span>
            </div>
            <button
              type="button"
              onClick={onClearContext}
              aria-label={c.detachContextAria}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-white/80 px-2 text-xs font-semibold text-[#1B4B2C] hover:bg-white min-[361px]:min-h-[38px] min-[361px]:px-2.5 min-[361px]:text-sm"
            >
              <X className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{c.detachContext}</span>
            </button>
          </div>
        ) : null}

        {/* Conversation stream */}
        <div className="chat-stream-pad min-w-0 flex-1 space-y-3.5 sm:space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-1 sm:space-y-6 sm:pt-4">
              <div className="space-y-1.5 sm:space-y-2">
                <h1 className="headline-balance hero-fluid-title font-serif font-semibold text-[#1F241E]">
                  {c.emptyTitle}
                </h1>
                <p className="text-sm leading-relaxed text-[#525B50] min-[361px]:text-base sm:text-lg">
                  {c.emptySubtitleBeforePhoto}{" "}
                  <strong>{c.emptySubtitlePhotoWord}</strong>{" "}
                  {c.emptySubtitleMid}{" "}
                  <strong>{c.emptySubtitleMicWord}</strong>{" "}
                  {c.emptySubtitleAfterMic}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2 min-[520px]:grid-cols-2 sm:gap-2.5">
                {c.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => submitText(prompt)}
                    className="card-elevated min-h-[50px] rounded-xl border border-[#E4DCCB] bg-white px-3.5 py-2.5 text-left text-sm font-medium leading-snug text-[#1F241E] transition hover:border-[#24613A] hover:bg-[#E7F1EA]/40 active:scale-[0.99] disabled:opacity-60 min-[361px]:min-h-[56px] min-[361px]:px-4 min-[361px]:py-3 min-[361px]:text-base"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";

              if (isUser && msg.imageThumb) {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[82%] overflow-hidden rounded-2xl border border-[#24613A]/20 bg-[#24613A] p-2 text-white sm:max-w-[65%]">
                      <img
                        src={msg.imageThumb}
                        alt={c.defaultImagePrompt}
                        className="max-h-64 w-full rounded-xl object-cover"
                      />
                      {msg.text ? (
                        <div className="px-2 pb-1 pt-2 text-sm font-medium leading-snug text-white/95">
                          {msg.text}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              }

              if (!isUser && msg.scanLoading) {
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="inline-flex max-w-[90%] items-center gap-3 rounded-2xl border border-[#E4DCCB] bg-[#F3EDE0] px-4 py-3.5 text-base text-[#1F241E]">
                      <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#24613A]" />
                      <span>{c.analyzingBubble}</span>
                    </div>
                  </div>
                );
              }

              if (!isUser && msg.scanError) {
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="flex max-w-[90%] items-start gap-2.5 rounded-2xl border border-[#E2B9B2] bg-[#FBEAE7] px-4 py-3.5 text-base text-[#7A271C]">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#A63A2B]" />
                      <span>{msg.scanError}</span>
                    </div>
                  </div>
                );
              }

              if (!isUser && msg.scanResult) {
                const scan = msg.scanResult;
                const tone = getTone(scan);
                const StatusIcon = tone.Icon;
                const showFollowUp =
                  scan.status === "uncertain" ||
                  Boolean(expandedFollowUpIds[msg.id]);

                const adviceText =
                  language === "en"
                    ? scan.status === "uncertain" &&
                      scan.message &&
                      !/[àáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]/i.test(
                        scan.message
                      )
                      ? scan.message
                      : t.statusDefaultAdvice[scan.label] || scan.message
                    : scan.followUpSummary
                      ? scan.followUpSummary.actionSummary
                      : scan.message;

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="card-elevated w-full max-w-[94%] space-y-3 rounded-2xl border border-[#E4DCCB] bg-white p-4 sm:max-w-[85%]">
                      <div className={`rounded-xl p-3.5 ${tone.box}`}>
                        <div className="flex items-start gap-2.5">
                          <StatusIcon className="mt-0.5 h-6 w-6 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-[#525B50]">
                              {c.resultCardLabel}
                            </div>
                            <div
                              className={`mt-0.5 font-serif text-xl font-semibold leading-snug ${tone.heading}`}
                            >
                              {getLocalizedClassName(
                                language,
                                scan.label,
                                scan.name
                              )}
                            </div>
                            <div className="mt-2 flex items-center justify-between text-sm font-semibold text-[#1F241E]">
                              <span>{c.confidenceLabel}</span>
                              <span className="tabular-nums">
                                {formatPercent(scan.confidence)}
                              </span>
                            </div>
                            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/80">
                              <div
                                className={`h-full rounded-full ${tone.bar}`}
                                style={{
                                  width: `${Math.max(
                                    6,
                                    Math.round(scan.confidence * 100)
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {scan.contextUsed && scan.contextSummary ? (
                        <div className="rounded-xl border border-[#C6D8CB] bg-[#E7F1EA]/70 px-3 py-2 text-xs leading-relaxed text-[#1B4B2C]">
                          <span className="font-semibold text-[#24613A]">
                            {language === "en"
                              ? "Combined with your chat notes: "
                              : "Đã kết hợp thông tin trò chuyện: "}
                          </span>
                          <span className="text-[#1F241E]">
                            {scan.contextSummary}
                          </span>
                        </div>
                      ) : null}

                      <div className="whitespace-pre-wrap text-base leading-relaxed text-[#1F241E]">
                        {scan.detailedExplanation || adviceText}
                      </div>

                      {!scan.detailedExplanation &&
                      scan.observations.length > 0 ? (
                        <ul className="space-y-1.5 border-t border-[#E4DCCB] pt-2.5 text-sm leading-relaxed text-[#525B50]">
                          {scan.observations.map((obs, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span
                                aria-hidden="true"
                                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#24613A]"
                              />
                              <span>{obs}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      {msg.uploadState && msg.uploadState.status !== "idle" ? (
                        <div className="rounded-xl bg-[#F3EDE0]/75 px-3 py-2 text-xs text-[#525B50]">
                          {msg.uploadState.status === "uploading" ? (
                            <span className="inline-flex items-center gap-1.5">
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#24613A]" />
                              <span>{c.uploadUploading}</span>
                            </span>
                          ) : msg.uploadState.status === "sent" ? (
                            <span className="inline-flex items-center gap-1.5 text-[#1B4B2C]">
                              <CloudCheck className="h-3.5 w-3.5 shrink-0" />
                              <span>{c.uploadSent}</span>
                            </span>
                          ) : msg.uploadState.status === "skipped_opt_out" ? (
                            <span>{c.uploadSkippedOptOut}</span>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[#A63A2B]">
                                <CloudOff className="h-3.5 w-3.5 shrink-0" />
                                <span>{msg.uploadState.message}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => onRetryScanUpload(msg.id)}
                                className="min-h-[34px] rounded-lg border border-[#D4A49B] bg-white px-2.5 text-xs font-semibold text-[#A63A2B]"
                              >
                                {c.uploadRetry}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : null}

                      {scan.status !== "uncertain" ? (
                        <button
                          type="button"
                          onClick={() => toggleFollowUpForMsg(msg.id)}
                          className="flex min-h-[44px] w-full items-center justify-between border-t border-[#E4DCCB] pt-2 text-sm font-semibold text-[#24613A]"
                        >
                          <span>{c.followUpToggle}</span>
                          {showFollowUp ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </button>
                      ) : null}

                      {showFollowUp ? (
                        <div className="space-y-3 rounded-xl border border-[#E4DCCB] bg-[#FBF8F1] p-3">
                          {FOLLOWUP_QUESTIONS.map((q, idx) => {
                            const qCopy = t.followUpQuestions[q.id];
                            const picked = scan.followUpAnswers?.[q.id];
                            return (
                              <div
                                key={q.id}
                                className="space-y-1.5 border-b border-[#E4DCCB] pb-3 last:border-b-0 last:pb-0"
                              >
                                <div className="text-sm font-semibold text-[#1F241E]">
                                  {idx + 1}. {qCopy.prompt}
                                </div>
                                <div className="followup-options-grid">
                                  {answerOptions.map((opt) => {
                                    const active = picked === opt.value;
                                    return (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => {
                                          const cur = scan.followUpAnswers || {};
                                          onUpdateScanFollowUp(scan.id, {
                                            ...cur,
                                            [q.id]:
                                              cur[q.id] === opt.value
                                                ? undefined
                                                : opt.value,
                                          });
                                        }}
                                        className={`min-h-[40px] whitespace-nowrap rounded-lg border px-1.5 text-xs font-semibold transition min-[361px]:min-h-[42px] min-[361px]:text-sm ${
                                          active
                                            ? "border-[#24613A] bg-[#24613A] text-white"
                                            : "border-[#CFC4AE] bg-white text-[#1F241E]"
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                          {scan.followUpSummary ? (
                            <div className="rounded-lg bg-white p-3 text-sm">
                              <div className="font-semibold text-[#24613A]">
                                {language === "en"
                                  ? getLocalizedClassName(
                                      language,
                                      scan.followUpSummary.topLabel,
                                      scan.followUpSummary.actionTitle
                                    )
                                  : scan.followUpSummary.actionTitle}
                              </div>
                              <p className="mt-0.5 text-[#525B50]">
                                {language === "en"
                                  ? t.statusDefaultAdvice[
                                      scan.followUpSummary.topLabel
                                    ] || scan.followUpSummary.actionSummary
                                  : scan.followUpSummary.actionSummary}
                              </p>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[94%] break-words whitespace-pre-wrap rounded-2xl px-3.5 py-3 text-sm leading-relaxed min-[361px]:max-w-[90%] min-[361px]:px-4 min-[361px]:py-3.5 min-[361px]:text-base sm:max-w-[82%] sm:px-5 sm:text-[17px] ${
                      isUser
                        ? "bg-[#24613A] text-white"
                        : "border border-[#E4DCCB] bg-[#F3EDE0] text-[#1F241E]"
                    }`}
                  >
                    {msg.text ? (
                      <>
                        {!isUser && msg.fromOfflineFaq ? (
                          <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#24613A]">
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>
                              {language === "en"
                                ? "Instant offline answer"
                                : "Trả lời nhanh từ ngân hàng 3.000 câu hỏi"}
                            </span>
                          </div>
                        ) : null}
                        <div>{msg.text}</div>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-2 text-[#525B50]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#24613A]" />
                        <span>{c.typingLabel}</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {chatError ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#E2B9B2] bg-[#FBEAE7] px-4 py-3 text-base text-[#7A271C]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#A63A2B]" />
              <span>{chatError}</span>
            </div>
          ) : null}

          <div ref={endRef} />
        </div>

        {/* Zalo-style compact chat composer bar */}
        <div className="mobile-composer-offset short-composer-py safe-px fixed inset-x-0 z-20 border-t border-[#E4DCCB] bg-white py-2 md:py-3">
          <div className="mx-auto max-w-3xl">
            {/* Voice status banner with VI/EN toggle */}
            {isListening ? (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4E3D8] bg-[#E7F1EA] px-3 py-2 text-sm font-medium text-[#1B4B2C]">
                <span className="inline-flex items-center gap-2">
                  <Mic className="h-4 w-4 shrink-0" />
                  <span>{c.listeningBanner}</span>
                </span>
                <div className="flex items-center gap-2">
                  <div
                    role="group"
                    aria-label={c.voiceLangLabel}
                    className="inline-flex items-center rounded-lg border border-[#C6D8CB] bg-white p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleSwitchVoiceLanguage("vi")}
                      className={`min-h-[30px] rounded-md px-2 text-xs font-semibold ${
                        language === "vi"
                          ? "bg-[#24613A] text-white"
                          : "text-[#525B50]"
                      }`}
                    >
                      VI
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchVoiceLanguage("en")}
                      className={`min-h-[30px] rounded-md px-2 text-xs font-semibold ${
                        language === "en"
                          ? "bg-[#24613A] text-white"
                          : "text-[#525B50]"
                      }`}
                    >
                      EN
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={stopListening}
                    className="min-h-[34px] shrink-0 rounded-lg bg-[#24613A] px-3 text-xs font-semibold text-white"
                  >
                    {c.stopListening}
                  </button>
                </div>
              </div>
            ) : voiceNotice ? (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-[#FBF0DF] px-3.5 py-2 text-sm text-[#8A3F06]">
                <span>{voiceNotice}</span>
                <button
                  type="button"
                  onClick={() => setVoiceNotice(null)}
                  aria-label={c.dismissNotice}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/5"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            <form
              onSubmit={handleSubmit}
              className="relative flex items-end gap-1.5 min-[361px]:gap-2"
            >
              {/* Image/Camera button with compact 2-option menu */}
              <div ref={attachMenuRef} className="relative shrink-0">
                {attachMenuOpen ? (
                  <div className="card-elevated absolute bottom-14 left-0 z-30 w-60 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[#E4DCCB] bg-white p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        onRequestMediaPermission("camera");
                      }}
                      className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-[#1F241E] transition hover:bg-[#E7F1EA] min-[361px]:min-h-[48px] min-[361px]:text-base"
                    >
                      <Camera className="h-5 w-5 shrink-0 text-[#24613A]" />
                      <span className="truncate">{c.menuCamera}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachMenuOpen(false);
                        onRequestMediaPermission("photos");
                      }}
                      className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-[#1F241E] transition hover:bg-[#E7F1EA] min-[361px]:min-h-[48px] min-[361px]:text-base"
                    >
                      <ImagePlus className="h-5 w-5 shrink-0 text-[#24613A]" />
                      <span className="truncate">{c.menuGallery}</span>
                    </button>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    setVoiceNotice(null);
                    setAttachMenuOpen((prev) => !prev);
                  }}
                  aria-label={c.attachAria}
                  aria-expanded={attachMenuOpen}
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition min-[361px]:h-[46px] min-[361px]:w-[46px] ${
                    attachMenuOpen
                      ? "border-[#24613A] bg-[#E7F1EA] text-[#24613A]"
                      : "border-[#E4DCCB] bg-[#FBF8F1] text-[#525B50] hover:bg-[#F3EDE0] hover:text-[#24613A]"
                  }`}
                >
                  <ImageIcon className="h-5 w-5" />
                </button>
              </div>

              {/* Rounded input */}
              <div className="flex min-h-[44px] min-w-0 flex-1 items-end rounded-3xl border border-[#CFC4AE] bg-[#FBF8F1] px-3 py-1 focus-within:border-[#24613A] focus-within:bg-white min-[361px]:min-h-[46px] min-[361px]:px-4 min-[361px]:py-1.5">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  placeholder={c.inputPlaceholder}
                  className="max-h-24 min-h-[30px] w-full resize-none bg-transparent py-1 text-base leading-snug text-[#1F241E] placeholder:text-[#7A7568] focus:outline-none min-[361px]:min-h-[32px]"
                />
              </div>

              {/* Right action: Mic or Send */}
              {hasDraft ? (
                <button
                  type="submit"
                  disabled={isStreaming}
                  aria-label={c.sendAria}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#24613A] text-white transition hover:bg-[#1B4B2C] disabled:bg-[#CFC4AE] min-[361px]:h-[46px] min-[361px]:w-[46px]"
                >
                  {isStreaming ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-5 w-5" />
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleMicClick}
                  aria-label={isListening ? c.micStopAria : c.micStartAria}
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition min-[361px]:h-[46px] min-[361px]:w-[46px] ${
                    isListening
                      ? "border-[#A63A2B] bg-[#A63A2B] text-white"
                      : "border-[#E4DCCB] bg-[#FBF8F1] text-[#525B50] hover:bg-[#F3EDE0] hover:text-[#24613A]"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-5 w-5" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                </button>
              )}
            </form>
          </div>
        </div>

        <FaqBankModal
          open={faqModalOpen}
          language={language}
          devModeActive={devModeActive}
          onClose={() => setFaqModalOpen(false)}
          onSelectQuestion={onInsertOfflineQa}
        />
      </div>
    );
  }
);
