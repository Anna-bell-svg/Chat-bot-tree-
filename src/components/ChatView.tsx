import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudCheck,
  CloudOff,
  HelpCircle,
  ImagePlus,
  Leaf,
  Loader2,
  Menu,
  Mic,
  MicOff,
  PanelLeftOpen,
  SendHorizontal,
  SquarePen,
  X,
} from "lucide-react";
import { useDevTapTrigger } from "@/src/components/NavShell";
import { OfflineIndicator } from "@/src/components/OfflineIndicator";
import { PWAInstallButton } from "@/src/components/PWAInstallButton";
import { getFarmerSamples, type FarmerSample } from "@/src/lib/farmerSamples";
import { getLocalizedClassName, getTranslations } from "@/src/lib/i18n";
import type { AppLanguage, PermissionKind } from "@/src/lib/storage";
import {
  FOLLOWUP_QUESTIONS,
  formatPercent,
  type ChatMessage,
  type EngineMode,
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
  activeThreadTitle: string;
  messages: ChatMessage[];
  isStreaming: boolean;
  chatError: string | null;
  contextResult: ScanResult | null;
  devModeActive: boolean;
  threshold: number;
  engineMode: EngineMode;
  localModelName: string | null;
  pendingClearChatConfirm: boolean;
  crossCheckingMsgId: string | null;
  crossCheckErrors: Record<string, string>;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeEngineMode: (mode: EngineMode) => void;
  onConfirmClearChat: () => void;
  onCancelClearChat: () => void;
  onClearContext: () => void;
  onSendMessage: (text: string) => void;
  onSelectSample: (sample: FarmerSample) => void;
  onCrossCheckScan: (msgId: string, scan: ScanResult) => void;
  onRequestCameraOpen: () => void;
  onRequestFileOpen: () => void;
  onRequestMicPermission: () => void;
  onShowPermissionStatus: (
    kind: PermissionKind,
    mode: "denied" | "unsupported"
  ) => void;
  onUpdateScanFollowUp: (scanId: string, answers: FollowUpAnswers) => void;
  onRetryScanUpload: (messageId: string) => void;
  onOpenSidebar: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebarCollapse: () => void;
  onNewChat: () => void;
  onOpenGuide: () => void;
  onLogoDevTrigger: () => void;
}

function formatMessageTime(iso: string, isEn: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString(isEn ? "en-US" : "vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export const ChatView = forwardRef<ChatViewHandle, ChatViewProps>(
  function ChatView(
    {
      language,
      activeThreadTitle,
      messages,
      isStreaming,
      chatError,
      contextResult,
      devModeActive,
      threshold,
      engineMode,
      localModelName,
      pendingClearChatConfirm,
      crossCheckingMsgId,
      crossCheckErrors,
      onChangeLanguage,
      onChangeEngineMode,
      onConfirmClearChat,
      onCancelClearChat,
      onClearContext,
      onSendMessage,
      onSelectSample,
      onCrossCheckScan,
      onRequestCameraOpen,
      onRequestFileOpen,
      onRequestMicPermission,
      onShowPermissionStatus,
      onUpdateScanFollowUp,
      onRetryScanUpload,
      onOpenSidebar,
      sidebarCollapsed,
      onToggleSidebarCollapse,
      onNewChat,
      onOpenGuide,
      onLogoDevTrigger,
    },
    ref
  ) {
    const [draft, setDraft] = useState("");
    const [isListening, setIsListening] = useState(false);
    const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
    const [toggledFollowUpIds, setToggledFollowUpIds] = useState<
      Record<string, boolean>
    >({});

    const endRef = useRef<HTMLDivElement>(null);
    const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
    const baseDraftRef = useRef("");

    const isEn = language === "en";
    const t = getTranslations(language);
    const c = t.chat;
    const s = t.screen;
    const samples = getFarmerSamples(language);
    const { tapHint, handleLogoClick } = useDevTapTrigger(
      language,
      devModeActive,
      onLogoDevTrigger
    );
    const answerOptions: Array<{ value: FollowUpAnswer; label: string }> = [
      { value: "yes", label: s.yes },
      { value: "no", label: s.no },
      { value: "unknown", label: s.unknown },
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
            spoken += event.results[i]?.[0]?.transcript || "";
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

    const toggleFollowUpForMsg = (msgId: string, currentlyOpen: boolean) => {
      setToggledFollowUpIds((prev) => ({ ...prev, [msgId]: !currentlyOpen }));
    };

    const getTone = (scan: ScanResult) => {
      const label = scan.followUpSummary?.topLabel || scan.label;
      if (scan.status === "not_leaf" || label === "khong_phai_la_nhan") {
        return {
          box: "bg-[#F0F2F0] text-[#525B50]",
          heading: "text-[#1F241E]",
          bar: "bg-[#7A8478]",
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
    const headerTitle =
      messages.length > 0 ? activeThreadTitle : "Nhãn Xanh";

    return (
      <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-[#F0F2F0]">
        {/* Zalo-style compact conversation top bar */}
        <header className="flex h-[58px] shrink-0 items-center justify-between gap-2 border-b border-[#E3E7E2] bg-white px-2.5 sm:h-[62px] sm:px-4">
          <div className="relative flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label={
                isEn ? "Open conversation history" : "Mở lịch sử trò chuyện"
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#1F241E] transition-colors hover:bg-[#F0F2F0] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {sidebarCollapsed ? (
              <button
                type="button"
                onClick={onToggleSidebarCollapse}
                title={isEn ? "Expand sidebar" : "Mở rộng thanh bên"}
                aria-label={isEn ? "Expand sidebar" : "Mở rộng thanh bên"}
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#525B50] transition-colors hover:bg-[#F0F2F0] hover:text-[#1F241E] md:inline-flex"
              >
                <PanelLeftOpen className="h-[18px] w-[18px]" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleLogoClick}
              aria-label="Nhãn Xanh"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E7F1EA] text-[#24613A] transition hover:bg-[#DCECE1] sm:h-10 sm:w-10"
            >
              <Leaf className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-sm font-semibold leading-tight text-[#1F241E] sm:text-base">
                  {headerTitle}
                </h1>
                {devModeActive ? (
                  <button
                    type="button"
                    onClick={onLogoDevTrigger}
                    className="shrink-0 rounded bg-[#E7F1EA] px-1.5 py-0.5 text-[9px] font-bold text-[#1B4B2C] md:hidden"
                  >
                    DEV
                  </button>
                ) : null}
              </div>
              <p className="truncate text-[11px] leading-tight text-[#525B50] sm:text-xs">
                {contextResult
                  ? `${c.contextPrefix} ${getLocalizedClassName(
                      language,
                      contextResult.label,
                      contextResult.name
                    )} · ${formatPercent(contextResult.confidence)}`
                  : isEn
                    ? "Longan leaf chat & screening"
                    : "Trò chuyện & sàng lọc lá nhãn · Tôi – bạn"}
              </p>
            </div>

            {tapHint ? (
              <span
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute left-10 top-full z-40 mt-1.5 whitespace-nowrap rounded-lg bg-[#1F241E] px-2.5 py-1 text-xs font-medium text-white shadow-md"
              >
                {tapHint}
              </span>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {contextResult ? (
              <button
                type="button"
                onClick={onClearContext}
                title={c.detachContext}
                aria-label={c.detachContextAria}
                className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#525B50] transition-colors hover:bg-[#F0F2F0] hover:text-[#1F241E]"
              >
                <X className="h-4 w-4" />
                <span className="hidden lg:inline">{c.detachContext}</span>
              </button>
            ) : null}

            <PWAInstallButton language={language} />

            <button
              type="button"
              onClick={onOpenGuide}
              title={t.guide.replayLabel}
              aria-label={t.guide.replayAria}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#525B50] transition-colors hover:bg-[#F0F2F0] hover:text-[#24613A] md:hidden"
            >
              <HelpCircle className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              data-tour="lang-mobile"
              onClick={() => onChangeLanguage(isEn ? "vi" : "en")}
              aria-label={t.langSwitchAria}
              className="inline-flex h-9 items-center rounded-lg bg-[#F0F2F0] px-2 text-[11px] font-semibold text-[#525B50] hover:bg-[#E7F1EA] hover:text-[#24613A] md:hidden"
            >
              {isEn ? "EN" : "VI"}
            </button>

            <button
              type="button"
              onClick={onNewChat}
              title={isEn ? "New chat" : "Cuộc mới"}
              aria-label={isEn ? "New chat" : "Cuộc mới"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#525B50] transition-colors hover:bg-[#F0F2F0] hover:text-[#1F241E]"
            >
              <SquarePen className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>

        <OfflineIndicator language={language} />

        {/* Scrollable message canvas */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-5">
          <div className="mx-auto flex w-full max-w-3xl flex-col space-y-3 sm:space-y-3.5">
            {messages.length === 0 ? (
              <div className="nx-fade-in mx-auto flex w-full max-w-2xl flex-col items-center py-5 text-center sm:py-10">
                <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#24613A] text-white shadow-sm">
                  <Leaf className="h-7 w-7" />
                </span>
                <h2 className="headline-balance font-serif text-xl font-semibold text-[#1F241E] sm:text-2xl">
                  {isEn
                    ? "Hello! I am Nhãn Xanh"
                    : "Xin chào! Tôi là Nhãn Xanh"}
                </h2>
                <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#525B50] sm:text-base">
                  {isEn
                    ? "Ask me anything, open the live camera to photograph a leaf, or pick a file here. The 1,000,000 Q&A library is on the side."
                    : "Bạn hỏi tôi, bật camera chụp lá hoặc lấy ảnh từ tệp ngay tại đây. Kho 1.000.000 câu hỏi nằm gọn ở thanh bên nhé."}
                </p>

                <div className="mt-5 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                  {c.quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => submitText(prompt)}
                      className="flex min-h-[48px] items-center rounded-xl border border-[#DCE2DB] bg-white px-4 py-2.5 text-left text-sm font-medium leading-snug text-[#1F241E] transition-colors hover:border-[#24613A]/45 hover:bg-[#E7F1EA]/60 active:scale-[0.99]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {/* Compact real-photo sample cards merged from Screening */}
                <div className="mt-6 w-full text-left">
                  <div className="mb-2 flex items-baseline justify-between gap-2 px-0.5">
                    <span className="text-xs font-semibold text-[#525B50]">
                      {s.samplesTitle}
                    </span>
                    <span className="text-[11px] text-[#6B756A]">
                      {isEn ? "Tap to screen" : "Nhấn để thử sàng lọc"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {samples.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => onSelectSample(sample)}
                        className="group flex min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border border-[#DCE2DB] bg-white p-2 text-left transition hover:border-[#24613A]/55 hover:bg-[#E7F1EA]/40 active:scale-[0.99]"
                      >
                        <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-[#E7F1EA] sm:h-16 sm:w-20">
                          <img
                            src={sample.thumbSrc || sample.src}
                            alt={sample.alt}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-[#1F241E] sm:text-sm">
                            {sample.label}
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#525B50]">
                            {sample.caption}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === "user";
                const msgTime = formatMessageTime(msg.createdAt, isEn);

                if (msg.imageThumb && isUser) {
                  return (
                    <div key={msg.id} className="nx-msg-in flex justify-end">
                      <div className="max-w-[82%] space-y-1.5 rounded-2xl rounded-br-sm bg-[#D8ECDE] p-2 text-[#15241A] shadow-[0_1px_1px_rgba(0,0,0,0.04)] sm:max-w-[68%]">
                        <img
                          src={msg.imageThumb}
                          alt={
                            isEn
                              ? "Longan leaf photo you sent"
                              : "Ảnh lá nhãn bạn gửi"
                          }
                          referrerPolicy="no-referrer"
                          className="max-h-56 w-full rounded-xl object-cover"
                        />
                        <div className="flex items-end justify-between gap-3 px-1.5 pb-0.5">
                          {msg.text ? (
                            <p className="text-sm leading-snug sm:text-[15px]">
                              {msg.text}
                            </p>
                          ) : (
                            <span />
                          )}
                          {msgTime ? (
                            <span className="shrink-0 text-[10px] text-[#355440] tabular-nums">
                              {msgTime}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                }

                if (msg.scanLoading) {
                  return (
                    <div
                      key={msg.id}
                      className="nx-msg-in flex items-end gap-2 justify-start"
                    >
                      <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#24613A] shadow-sm sm:flex">
                        <Leaf className="h-4 w-4" />
                      </span>
                      <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-bl-sm border border-[#E3E7E2] bg-white px-4 py-3 text-sm text-[#525B50] shadow-[0_1px_1px_rgba(0,0,0,0.04)]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#24613A]" />
                        <span>{c.analyzingBubble}</span>
                      </div>
                    </div>
                  );
                }

                if (msg.scanError) {
                  return (
                    <div
                      key={msg.id}
                      className="nx-msg-in flex items-end gap-2 justify-start"
                    >
                      <div className="inline-flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-sm border border-[#E2B9B2] bg-[#FBEAE7] px-4 py-3 text-sm text-[#7A271C]">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63A2B]" />
                        <span>{msg.scanError}</span>
                      </div>
                    </div>
                  );
                }

                if (msg.scanResult) {
                  const scan = msg.scanResult;
                  const tone = getTone(scan);
                  const ToneIcon = tone.Icon;
                  const activeLabel =
                    scan.followUpSummary?.topLabel || scan.label;
                  const activeConf =
                    scan.followUpSummary?.topProbability ?? scan.confidence;
                  const displayClassName = getLocalizedClassName(
                    language,
                    activeLabel,
                    scan.name
                  );
                  const explicitToggle = toggledFollowUpIds[msg.id];
                  const isFollowOpen =
                    explicitToggle !== undefined
                      ? explicitToggle
                      : scan.status === "uncertain";
                  const isCrossCheckingThis = crossCheckingMsgId === msg.id;
                  const crossCheckErr = crossCheckErrors[msg.id];

                  return (
                    <div
                      key={msg.id}
                      className="nx-msg-in flex items-end gap-2 justify-start"
                    >
                      <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#24613A] shadow-sm sm:flex">
                        <Leaf className="h-4 w-4" />
                      </span>
                      <div className="w-full max-w-[92%] space-y-3 rounded-2xl rounded-bl-sm border border-[#E3E7E2] bg-white p-3.5 shadow-[0_1px_1px_rgba(0,0,0,0.04)] sm:max-w-[82%] sm:p-4">
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone.box}`}
                          >
                            <ToneIcon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-medium text-[#6B756A]">
                              {c.resultCardLabel}
                            </div>
                            <div
                              className={`text-base font-bold leading-snug sm:text-lg ${tone.heading}`}
                            >
                              {displayClassName}
                            </div>
                          </div>
                          {msgTime ? (
                            <span className="shrink-0 text-[10px] text-[#6B756A] tabular-nums">
                              {msgTime}
                            </span>
                          ) : null}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between text-xs text-[#525B50]">
                            <span>{c.confidenceLabel}</span>
                            <span className="font-bold text-[#1F241E] tabular-nums">
                              {formatPercent(activeConf)}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0F2F0]">
                            <div
                              className={`h-full rounded-full ${tone.bar}`}
                              style={{
                                width: `${Math.round(activeConf * 100)}%`,
                              }}
                            />
                          </div>
                        </div>

                        {scan.contextUsed && scan.contextSummary ? (
                          <div className="rounded-xl bg-[#E7F1EA]/70 px-3 py-2 text-xs leading-relaxed text-[#1B4B2C]">
                            <span className="font-semibold text-[#24613A]">
                              {isEn
                                ? "Combined with chat notes: "
                                : "Đã kết hợp lời kể trong chat: "}
                            </span>
                            <span className="text-[#1F241E]">
                              {scan.contextSummary}
                            </span>
                          </div>
                        ) : null}

                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1F241E] sm:text-[15px]">
                          {scan.detailedExplanation || scan.message}
                        </p>

                        {scan.observations.length > 0 ? (
                          <div className="space-y-1.5 border-t border-[#F0F2F0] pt-2.5">
                            <div className="text-xs font-semibold text-[#1F241E]">
                              {s.observationsHeading}
                            </div>
                            <ul className="space-y-1 text-xs leading-relaxed text-[#525B50] sm:text-sm">
                              {scan.observations.map((obs, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#24613A]"
                                  />
                                  <span>{obs}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {scan.source === "mobilenet_tfjs" ||
                        localModelName ||
                        scan.crossCheck ? (
                          <div className="rounded-xl border border-[#DCE2DB] bg-[#F5F7F5] p-3">
                            {scan.crossCheck ? (
                              <div className="space-y-1 text-xs sm:text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <span className="font-semibold text-[#24613A]">
                                    {s.crossCheckDone}
                                  </span>
                                  <span
                                    className={`font-semibold ${
                                      scan.label === scan.crossCheck.label
                                        ? "text-[#1B4B2C]"
                                        : "text-[#9A5B0A]"
                                    }`}
                                  >
                                    {scan.label === scan.crossCheck.label
                                      ? isEn
                                        ? "Agreed"
                                        : "Trùng khớp"
                                      : isEn
                                        ? "Differ — check closer"
                                        : "Khác nhau — nên xem kỹ"}
                                  </span>
                                </div>
                                <div className="text-[#1F241E]">
                                  <span className="text-[#525B50]">
                                    {scan.source === "mobilenet_tfjs"
                                      ? isEn
                                        ? "External AI: "
                                        : "AI ngoài: "
                                      : isEn
                                        ? "Local MobileNetV2: "
                                        : "MobileNetV2: "}
                                  </span>
                                  <span className="font-semibold">
                                    {getLocalizedClassName(
                                      language,
                                      scan.crossCheck.label,
                                      scan.crossCheck.name
                                    )}{" "}
                                    ·{" "}
                                    <span className="tabular-nums">
                                      {formatPercent(scan.crossCheck.confidence)}
                                    </span>
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <span className="text-xs text-[#525B50]">
                                  {scan.source === "mobilenet_tfjs"
                                    ? s.crossCheckPrompt
                                    : isEn
                                      ? "Compare with local MobileNetV2 on this device."
                                      : "Đối chiếu thêm với mô hình MobileNetV2 trên máy."}
                                </span>
                                <button
                                  type="button"
                                  data-testid="compare-two-ai-btn"
                                  disabled={isCrossCheckingThis}
                                  onClick={() => onCrossCheckScan(msg.id, scan)}
                                  className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#24613A] bg-white px-3 text-xs font-semibold text-[#24613A] hover:bg-[#E7F1EA] disabled:opacity-60"
                                >
                                  {isCrossCheckingThis ? (
                                    <>
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      <span>{s.crossCheckRunning}</span>
                                    </>
                                  ) : (
                                    <span>
                                      {isEn ? "Compare 2 AIs" : "Đối chiếu 2 AI"}
                                    </span>
                                  )}
                                </button>
                              </div>
                            )}
                            {crossCheckErr ? (
                              <p className="mt-1.5 text-xs text-[#A63A2B]">
                                {crossCheckErr}
                              </p>
                            ) : null}
                          </div>
                        ) : null}

                        {devModeActive ? (
                          <div className="space-y-1.5 rounded-xl border border-[#C6D8CB] bg-[#F5F7F5] p-3 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#1B4B2C]">
                              <span>
                                {isEn
                                  ? "Developer diagnostics"
                                  : "Chi tiết kỹ thuật (Dev)"}
                              </span>
                              <span className="font-mono text-[11px] text-[#525B50]">
                                {scan.source} · thr=
                                {Math.round(threshold * 100)}%
                              </span>
                            </div>
                            {scan.top3.length > 0 ? (
                              <div className="space-y-0.5">
                                {scan.top3.map((item) => (
                                  <div
                                    key={item.label}
                                    className="flex items-center justify-between font-mono text-[11px] text-[#1F241E]"
                                  >
                                    <span>{item.label}</span>
                                    <span className="font-semibold tabular-nums">
                                      {formatPercent(item.probability)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        {msg.uploadState?.status === "uploading" ? (
                          <div className="flex items-center gap-1.5 text-xs text-[#525B50]">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#24613A]" />
                            <span>{c.uploadUploading}</span>
                          </div>
                        ) : msg.uploadState?.status === "sent" ? (
                          <div className="flex items-center gap-1.5 text-xs font-medium text-[#24613A]">
                            <CloudCheck className="h-3.5 w-3.5" />
                            <span>{c.uploadSent}</span>
                          </div>
                        ) : msg.uploadState?.status === "skipped_sample" ? (
                          <div className="flex items-center gap-1.5 text-xs text-[#525B50]">
                            <CloudOff className="h-3.5 w-3.5" />
                            <span>{s.uploadSkippedSample}</span>
                          </div>
                        ) : msg.uploadState?.status === "skipped_opt_out" ? (
                          <div className="flex items-center gap-1.5 text-xs text-[#525B50]">
                            <CloudOff className="h-3.5 w-3.5" />
                            <span>{c.uploadSkippedOptOut}</span>
                          </div>
                        ) : msg.uploadState?.status === "error" ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FBEAE7] px-3 py-2 text-xs text-[#7A271C]">
                            <span>{msg.uploadState.message}</span>
                            <button
                              type="button"
                              onClick={() => onRetryScanUpload(msg.id)}
                              className="font-semibold underline"
                            >
                              {c.uploadRetry}
                            </button>
                          </div>
                        ) : null}

                        <button
                          type="button"
                          onClick={() =>
                            toggleFollowUpForMsg(msg.id, isFollowOpen)
                          }
                          className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-[#DCE2DB] bg-[#F5F7F5] px-3.5 text-left text-xs font-semibold text-[#1F241E] transition-colors hover:bg-[#E7F1EA] sm:text-sm"
                        >
                          <span className="truncate">{c.followUpToggle}</span>
                          {isFollowOpen ? (
                            <ChevronUp className="h-4 w-4 shrink-0" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0" />
                          )}
                        </button>

                        {isFollowOpen ? (
                          <div className="space-y-2.5 rounded-xl bg-[#F5F7F5] p-3">
                            {FOLLOWUP_QUESTIONS.map((q, idx) => {
                              const selected = scan.followUpAnswers?.[q.id];
                              const localQ = t.followUpQuestions[q.id];
                              return (
                                <div key={q.id} className="space-y-1.5">
                                  <div className="text-xs font-semibold text-[#1F241E] sm:text-sm">
                                    {idx + 1}. {localQ.prompt}
                                  </div>
                                  <div className="followup-options-grid">
                                    {answerOptions.map((opt) => {
                                      const active = selected === opt.value;
                                      return (
                                        <button
                                          key={opt.value}
                                          type="button"
                                          onClick={() =>
                                            onUpdateScanFollowUp(scan.id, {
                                              ...(scan.followUpAnswers || {}),
                                              [q.id]:
                                                selected === opt.value
                                                  ? undefined
                                                  : opt.value,
                                            })
                                          }
                                          className={`min-h-[38px] rounded-lg border text-xs font-semibold transition-colors ${
                                            active
                                              ? "border-[#24613A] bg-[#24613A] text-white"
                                              : "border-[#CFD6CE] bg-white text-[#1F241E] hover:bg-[#E7F1EA]"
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
                              <div className="rounded-lg bg-white p-2.5 text-xs sm:text-sm">
                                <div className="font-semibold text-[#24613A]">
                                  {isEn
                                    ? getLocalizedClassName(
                                        language,
                                        scan.followUpSummary.topLabel,
                                        scan.followUpSummary.actionTitle
                                      )
                                    : scan.followUpSummary.actionTitle}
                                </div>
                                <p className="mt-0.5 text-[#525B50]">
                                  {isEn
                                    ? t.statusDefaultAdvice[
                                        scan.followUpSummary.topLabel
                                      ] || scan.followUpSummary.actionSummary
                                    : scan.followUpSummary.actionSummary}
                                </p>
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        <p className="text-[11px] leading-relaxed text-[#6B756A]">
                          {s.disclaimer}
                        </p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`nx-msg-in flex items-end gap-2 ${
                      isUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isUser ? (
                      <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#24613A] shadow-sm sm:flex">
                        <Leaf className="h-4 w-4" />
                      </span>
                    ) : null}

                    <div
                      className={`max-w-[88%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-[0_1px_1px_rgba(0,0,0,0.04)] sm:max-w-[76%] sm:px-4 sm:py-2.5 sm:text-[15px] ${
                        isUser
                          ? "rounded-br-sm bg-[#D8ECDE] text-[#15241A]"
                          : "rounded-bl-sm border border-[#E3E7E2] bg-white text-[#1F241E]"
                      }`}
                    >
                      {msg.text ? (
                        <>
                          {!isUser && msg.fromOfflineFaq ? (
                            <div className="mb-1 text-[11px] font-medium text-[#24613A]">
                              {isEn
                                ? "1,000,000 Q&A offline library"
                                : "Kho 1.000.000 câu hỏi offline"}
                            </div>
                          ) : null}
                          <div className="whitespace-pre-wrap">{msg.text}</div>
                          {msgTime ? (
                            <div
                              className={`mt-1 text-right text-[10px] leading-none tabular-nums ${
                                isUser ? "text-[#355440]" : "text-[#6B756A]"
                              }`}
                            >
                              {msgTime}
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-2 py-0.5 text-[#525B50]">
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
              <div className="flex items-start gap-2 rounded-xl border border-[#E2B9B2] bg-[#FBEAE7] px-3.5 py-2.5 text-sm text-[#7A271C]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63A2B]" />
                <span>{chatError}</span>
              </div>
            ) : null}

            <div ref={endRef} />
          </div>
        </div>

        {/* Zalo-style pinned bottom composer */}
        <div className="pb-safe shrink-0 border-t border-[#E3E7E2] bg-white">
          <div className="mx-auto max-w-4xl">
            {/* Voice status banner */}
            {isListening ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE8DF] bg-[#E7F1EA] px-3 py-2 text-xs font-medium text-[#1B4B2C] sm:px-4 sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <Mic className="h-4 w-4 shrink-0" />
                  <span>{c.listeningBanner}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleSwitchVoiceLanguage(language === "vi" ? "en" : "vi")
                    }
                    className="rounded-md border border-[#C6D8CB] bg-white px-2 py-1 text-xs font-semibold text-[#1B4B2C]"
                  >
                    {language.toUpperCase()}
                  </button>
                  <button
                    type="button"
                    onClick={stopListening}
                    className="rounded-md bg-[#24613A] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    {c.stopListening}
                  </button>
                </div>
              </div>
            ) : voiceNotice ? (
              <div className="flex items-center justify-between gap-2 border-b border-[#F2DEC0] bg-[#FBF0DF] px-3 py-2 text-xs text-[#8A3F06] sm:px-4 sm:text-sm">
                <span>{voiceNotice}</span>
                <button
                  type="button"
                  onClick={() => setVoiceNotice(null)}
                  aria-label={c.dismissNotice}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-black/5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            {pendingClearChatConfirm ? (
              <div
                role="region"
                aria-label={isEn ? "Confirm clearing chat" : "Xác nhận xóa cuộc trò chuyện"}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EED2C9] bg-[#FDF1ED] px-3 py-2 text-xs text-[#8A2F20] sm:px-4 sm:text-sm"
              >
                <span className="font-medium">
                  {isEn
                    ? "Start a fresh empty chat and clear this thread?"
                    : "Bạn muốn xóa cuộc trò chuyện hiện tại và mở đoạn mới?"}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onCancelClearChat}
                    className="rounded-lg border border-[#D8BFB7] bg-white px-2.5 py-1 text-xs font-medium text-[#4A3C38] hover:bg-[#F7F1EE]"
                  >
                    {isEn ? "Cancel" : "Hủy"}
                  </button>
                  <button
                    type="button"
                    onClick={onConfirmClearChat}
                    className="rounded-lg bg-[#A63A2B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#8E2F22]"
                  >
                    {isEn ? "Clear" : "Xóa"}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Quick action toolbar: Camera, File picker, and compact 3-mode screening selector */}
            <div className="flex items-center justify-between gap-2 border-b border-[#F0F2F0] px-2.5 py-1.5 sm:px-4">
              <div
                data-tour="media"
                className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:gap-1.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setVoiceNotice(null);
                    onRequestCameraOpen();
                  }}
                  title={isEn ? "Open live camera" : "Bật camera chụp ảnh"}
                  aria-label={isEn ? "Open live camera" : "Bật camera chụp ảnh"}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[#E7F1EA] px-2.5 text-xs font-semibold text-[#1B4B2C] transition-colors hover:bg-[#DCECE1] sm:px-3"
                >
                  <Camera className="h-[17px] w-[17px] shrink-0" />
                  <span className="whitespace-nowrap">
                    {isEn ? "Camera" : "Camera"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVoiceNotice(null);
                    onRequestFileOpen();
                  }}
                  title={isEn ? "Pick image from files" : "Lấy ảnh từ tệp"}
                  aria-label={isEn ? "Pick image from files" : "Lấy ảnh từ tệp"}
                  className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#1F241E] transition-colors hover:bg-[#F0F2F0] hover:text-[#24613A] sm:px-3"
                >
                  <ImagePlus className="h-[17px] w-[17px] shrink-0 text-[#24613A]" />
                  <span className="whitespace-nowrap">
                    {isEn ? "From files" : "Ảnh từ tệp"}
                  </span>
                </button>

                <div
                  role="group"
                  aria-label={isEn ? "Screening AI mode" : "Chế độ AI sàng lọc"}
                  className="ml-auto inline-flex shrink-0 items-center rounded-lg border border-[#DCE2DB] bg-[#F5F7F5] p-0.5 text-[11px]"
                >
                  {(
                    [
                      { key: "auto", label: isEn ? "Auto" : "Tự động" },
                      { key: "local", label: "MobileNetV2" },
                      { key: "cloud", label: isEn ? "External" : "AI ngoài" },
                    ] as const
                  ).map((opt) => {
                    const active = engineMode === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        data-testid={`engine-mode-${opt.key}`}
                        aria-pressed={active}
                        onClick={() => onChangeEngineMode(opt.key)}
                        className={`min-h-[30px] whitespace-nowrap rounded-md px-2 font-medium transition-colors ${
                          active
                            ? "bg-[#24613A] text-white shadow-xs"
                            : "text-[#495347] hover:bg-white hover:text-[#1B4B2C]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Clean message input row */}
            <form
              data-tour="composer"
              onSubmit={handleSubmit}
              className="flex items-end gap-2 px-3 py-2 sm:px-4 sm:py-2.5"
            >
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder={
                  isEn
                    ? "Enter message for Nhãn Xanh..."
                    : "Nhập tin nhắn cho Nhãn Xanh..."
                }
                className="max-h-28 min-h-[38px] min-w-0 flex-1 resize-none bg-transparent py-1.5 text-base leading-snug text-[#1F241E] placeholder:text-[#7A8478] focus:outline-none"
              />

              {hasDraft ? (
                <button
                  type="submit"
                  disabled={isStreaming}
                  aria-label={c.sendAria}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#24613A] text-white transition-colors hover:bg-[#1B4B2C] disabled:bg-[#CFC4AE]"
                >
                  {isStreaming ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <SendHorizontal className="h-5 w-5" />
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleMicClick}
                  aria-label={isListening ? c.micStopAria : c.micStartAria}
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isListening
                      ? "bg-[#A63A2B] text-white"
                      : "bg-[#F0F2F0] text-[#525B50] hover:bg-[#E7F1EA] hover:text-[#24613A]"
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
      </section>
    );
  }
);
