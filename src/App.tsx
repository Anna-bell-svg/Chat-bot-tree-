import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { DeveloperModeModal } from "@/src/components/DeveloperModeModal";
import { ErrorBoundary } from "@/src/components/ErrorBoundary";
import {
  MobileBottomNav,
  TopHeader,
  type MainTab,
} from "@/src/components/NavShell";
import { OfflineIndicator } from "@/src/components/OfflineIndicator";
import {
  PermissionPromptCard,
  type PermissionDialogState,
} from "@/src/components/PermissionPromptCard";
import {
  ScreeningView,
  type FarmerSample,
  type UploadState,
} from "@/src/components/ScreeningView";
import { ChatView, type ChatViewHandle } from "@/src/components/ChatView";
import { testConnection } from "@/src/lib/firebase";
import { getTranslations } from "@/src/lib/i18n";
import {
  prepareImageFromFile,
  prepareImageFromUrl,
  type PreparedImage,
} from "@/src/lib/imageUtils";
import { countTesterImages } from "@/src/lib/testerLibraryDb";
import {
  clearChatHistory,
  loadChatHistory,
  loadLanguage,
  loadPermissionPromptSeen,
  loadShareConsent,
  saveChatHistory,
  saveLanguage,
  savePermissionPromptSeen,
  saveShareConsent,
  type AppLanguage,
  type PermissionKind,
} from "@/src/lib/storage";
import { findBestFaqMatches, loadFaqDataset } from "@/src/lib/faqBank";
import {
  getFriendlyUploadError,
  submitScreeningContribution,
} from "@/src/lib/submissions";
import {
  classifyWithLocalModel,
  clearLoadedLocalModel,
  getLoadedLocalModel,
  loadLocalModelFromFiles,
  tryAutoLoadPublicModel,
} from "@/src/lib/tfjsClassifier";
import {
  DEFAULT_CONF_THRESHOLD,
  evaluateFollowUp,
  formatPercent,
  type ChatMessage,
  type CrossCheckResult,
  type FollowUpAnswers,
  type ScanResult,
} from "@/src/shared/longan";

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>(() => {
    if (typeof window === "undefined") return "screening";
    const params = new URLSearchParams(window.location.search);
    if (params.get("faq") === "1" || params.get("tab") === "chat") {
      return "chat";
    }
    return "screening";
  });
  const [autoOpenFaq, setAutoOpenFaq] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("faq") === "1";
  });
  const [language, setLanguage] = useState<AppLanguage>(() => loadLanguage());
  // Held strictly in React memory (never persisted to localStorage/sessionStorage).
  const [devToken, setDevToken] = useState<string | null>(null);
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [permissionDialog, setPermissionDialog] =
    useState<PermissionDialogState | null>(null);
  const pendingTargetRef = useRef<MainTab>("screening");

  const [consentEnabled, setConsentEnabled] = useState<boolean>(() =>
    loadShareConsent()
  );

  const [localModelName, setLocalModelName] = useState<string | null>(null);
  const [localModelLoading, setLocalModelLoading] = useState(false);
  const [localModelError, setLocalModelError] = useState<string | null>(null);
  const [threshold, setThreshold] = useState<number>(DEFAULT_CONF_THRESHOLD);
  const [testerImageCount, setTesterImageCount] = useState<number>(0);

  const [preparedImage, setPreparedImage] = useState<PreparedImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [activeFileName, setActiveFileName] = useState<string | null>(null);
  const [isSamplePreview, setIsSamplePreview] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCrossChecking, setIsCrossChecking] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [crossCheckError, setCrossCheckError] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<ScanResult | null>(null);
  const [chatContextResult, setChatContextResult] = useState<ScanResult | null>(
    null
  );

  const [uploadState, setUploadState] = useState<UploadState>({ status: "idle" });
  const initialDocIdRef = useRef<string | null>(null);
  const followUpTimersRef = useRef<Map<string, number>>(new Map());
  const chatScanMetaRef = useRef<
    Map<string, { img: PreparedImage; docId: string | null }>
  >(new Map());
  const captureTargetRef = useRef<MainTab>("screening");

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadChatHistory()
  );
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const camInputRef = useRef<HTMLInputElement>(null);
  const chatViewRef = useRef<ChatViewHandle>(null);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    saveChatHistory(messages);
  }, [messages]);

  useEffect(() => {
    if (!devToken) return;
    let active = true;
    void countTesterImages().then((count) => {
      if (active) setTesterImageCount(count);
    });
    return () => {
      active = false;
    };
  }, [devToken]);

  useEffect(() => {
    if (activeTab === "chat" && unreadChatCount > 0) {
      setUnreadChatCount(0);
    }
  }, [activeTab, unreadChatCount]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    let cancelled = false;
    void tryAutoLoadPublicModel().then((loaded) => {
      if (!cancelled && loaded) {
        setLocalModelName(loaded.sourceName);
        if (
          typeof loaded.labels.threshold === "number" &&
          loaded.labels.threshold >= 0.5 &&
          loaded.labels.threshold <= 0.95
        ) {
          setThreshold(Number(loaded.labels.threshold.toFixed(2)));
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timers = followUpTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const handleChangeLanguage = (next: AppLanguage) => {
    setLanguage(next);
    saveLanguage(next);
  };

  const handleChangeTab = (next: MainTab) => {
    setActiveTab(next);
    if (next === "chat") {
      setUnreadChatCount(0);
    }
  };

  const handleDevLogout = () => {
    const token = devToken;
    setDevToken(null);
    if (token) {
      void fetch("/api/dev/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {
        // Ignore network errors on logout cleanup.
      });
    }
  };

  const handleOpenDevWorkbench = () => {
    setDevModalOpen(false);
    setActiveTab("screening");
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      const el = document.getElementById("dev-testing-workbench");
      el?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }, 80);
  };

  const openPickerImmediate = (kind: "camera" | "photos", target: MainTab) => {
    captureTargetRef.current = target;
    if (kind === "camera") {
      camInputRef.current?.click();
    } else {
      fileInputRef.current?.click();
    }
  };

  const requestPermission = (kind: PermissionKind, target: MainTab) => {
    pendingTargetRef.current = target;
    if (loadPermissionPromptSeen(kind)) {
      if (kind === "microphone") {
        chatViewRef.current?.startVoiceRecognition();
      } else {
        openPickerImmediate(kind, target);
      }
      return;
    }
    setPermissionDialog({ kind, mode: "ask" });
  };

  const handlePermissionConfirm = (kind: PermissionKind) => {
    savePermissionPromptSeen(kind);
    const target = pendingTargetRef.current;
    setPermissionDialog(null);

    if (kind === "microphone") {
      chatViewRef.current?.startVoiceRecognition();
      return;
    }
    openPickerImmediate(kind, target);
  };

  const handleToggleConsent = (next: boolean) => {
    setConsentEnabled(next);
    saveShareConsent(next);
    if (!next && uploadState.status === "error") {
      setUploadState({ status: "skipped_opt_out" });
    }
  };

  const handleLoadLocalModelFiles = async (files: FileList) => {
    setLocalModelLoading(true);
    setLocalModelError(null);
    try {
      const loaded = await loadLocalModelFromFiles(files);
      setLocalModelName(loaded.sourceName);
      if (
        typeof loaded.labels.threshold === "number" &&
        loaded.labels.threshold >= 0.5 &&
        loaded.labels.threshold <= 0.95
      ) {
        setThreshold(Number(loaded.labels.threshold.toFixed(2)));
      }
    } catch (err) {
      setLocalModelError(
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not load the model from the selected files."
            : "Không nạp được mô hình từ các tệp đã chọn."
      );
    } finally {
      setLocalModelLoading(false);
    }
  };

  const handleUnloadLocalModel = () => {
    clearLoadedLocalModel();
    setLocalModelName(null);
    setLocalModelError(null);
  };

  const buildChatContextForAnalyze = (sourceMessages: ChatMessage[]) =>
    sourceMessages
      .filter(
        (m) => !m.scanLoading && !m.scanError && m.text.trim().length > 0
      )
      .slice(-12)
      .map((m) => ({
        role: m.role,
        text: m.text.trim().slice(0, 400),
      }));

  const callCloudAnalyze = async (
    img: PreparedImage,
    chatContext: Array<{ role: "user" | "assistant"; text: string }> = []
  ) => {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mimeType: img.mimeType,
        data: img.base64Data,
        threshold,
        language,
        chatContext,
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as Partial<ScanResult> & {
      error?: string;
    };

    if (!response.ok) {
      throw new Error(
        payload.error ||
          (language === "en"
            ? "Could not connect to the screening service right now."
            : "Không thể kết nối dịch vụ kiểm tra ảnh lúc này.")
      );
    }
    return payload;
  };

  const classifyImageShared = async (
    img: PreparedImage,
    fileName: string,
    chatContext: Array<{ role: "user" | "assistant"; text: string }> = []
  ): Promise<ScanResult> => {
    const localReady = Boolean(getLoadedLocalModel());
    if (localReady) {
      const localRes = await classifyWithLocalModel(
        img.previewDataUrl,
        threshold,
        language
      );
      return {
        id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        imageThumb: img.thumbDataUrl,
        fileName,
        label: localRes.label,
        name: localRes.name,
        confidence: localRes.confidence,
        status: localRes.status,
        message: localRes.message,
        observations: localRes.observations,
        top3: localRes.top3,
        probs: localRes.probs,
        source: "mobilenet_tfjs",
      };
    }

    const payload = await callCloudAnalyze(img, chatContext);
    return {
      id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      imageThumb: img.thumbDataUrl,
      fileName,
      label: payload.label!,
      name: payload.name!,
      confidence: payload.confidence!,
      status: payload.status!,
      message: payload.message!,
      observations: payload.observations || [],
      top3: payload.top3 || [],
      probs: payload.probs,
      source: "cloud_ai",
      contextUsed: Boolean(payload.contextUsed),
      contextSummary: payload.contextSummary || "",
      detailedExplanation: payload.detailedExplanation || "",
    };
  };

  const uploadInitialScan = async (
    scan: ScanResult,
    img: PreparedImage,
    isSample: boolean
  ) => {
    initialDocIdRef.current = null;
    if (isSample) {
      setUploadState({ status: "skipped_sample" });
      return;
    }
    if (!consentEnabled) {
      setUploadState({ status: "skipped_opt_out" });
      return;
    }

    setUploadState({ status: "uploading" });
    try {
      const id = await submitScreeningContribution({
        submissionKind: "initial",
        label: scan.label,
        confidence: scan.confidence,
        status: scan.status,
        source: scan.source,
        observations: scan.observations,
        previewDataUrl: img.sharePreviewDataUrl,
      });
      initialDocIdRef.current = id;
      setUploadState({ status: "sent" });
    } catch (err) {
      setUploadState({
        status: "error",
        message: getFriendlyUploadError(err),
      });
    }
  };

  const uploadChatScan = async (
    msgId: string,
    scan: ScanResult,
    img: PreparedImage
  ) => {
    if (!consentEnabled) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, uploadState: { status: "skipped_opt_out" } }
            : m
        )
      );
      return;
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, uploadState: { status: "uploading" } } : m
      )
    );

    try {
      const id = await submitScreeningContribution({
        submissionKind: "initial",
        label: scan.label,
        confidence: scan.confidence,
        status: scan.status,
        source: scan.source,
        observations: scan.observations,
        previewDataUrl: img.sharePreviewDataUrl,
      });
      chatScanMetaRef.current.set(msgId, { img, docId: id });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, uploadState: { status: "sent" } } : m
        )
      );
    } catch (err) {
      const friendly = getFriendlyUploadError(err);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, uploadState: { status: "error", message: friendly } }
            : m
        )
      );
    }
  };

  const scheduleFollowUpUpload = (
    key: string,
    parentDocId: string | null,
    updated: ScanResult,
    answers: FollowUpAnswers
  ) => {
    if (!consentEnabled) return;
    const prevTimer = followUpTimersRef.current.get(key);
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer);
    }
    const timer = window.setTimeout(() => {
      void submitScreeningContribution({
        submissionKind: "follow_up",
        parentSubmissionId: parentDocId || undefined,
        label: updated.label,
        confidence: updated.confidence,
        status: updated.status,
        source: updated.source,
        observations: updated.observations,
        followUpAnswers: answers,
        finalLabelAfterFollowUp: updated.followUpSummary?.topLabel,
      }).catch(() => {
        // Keep incremental follow-up quiet so users stay uninterrupted.
      });
      followUpTimersRef.current.delete(key);
    }, 1500);
    followUpTimersRef.current.set(key, timer);
  };

  const runAnalysis = async (
    img: PreparedImage,
    fileName: string,
    isSample: boolean
  ) => {
    setIsAnalyzing(true);
    setAnalyzeError(null);
    setCrossCheckError(null);
    setCurrentResult(null);
    setUploadState({ status: "idle" });
    initialDocIdRef.current = null;

    try {
      const chatContext = buildChatContextForAnalyze(messages);
      const rawScan = await classifyImageShared(img, fileName, chatContext);
      const scan: ScanResult = { ...rawScan, chatSynced: true };
      const t = getTranslations(language);
      const now = new Date().toISOString();
      const userMsgId = `simg_${Date.now()}`;
      const assistantMsgId = `sres_${Date.now() + 1}`;
      const summaryHeader = `${t.chat.resultCardLabel}: ${scan.name} (${formatPercent(scan.confidence)}).`;
      const contextLine =
        scan.contextUsed && scan.contextSummary
          ? `\n${language === "en" ? "Combined with chat notes" : "Kết hợp thông tin trò chuyện"}: ${scan.contextSummary}`
          : "";
      const bodyText = scan.detailedExplanation || scan.message;

      const syncedUserMsg: ChatMessage = {
        id: userMsgId,
        role: "user",
        text: isSample
          ? `${t.chat.defaultImagePrompt} (${fileName})`
          : t.chat.defaultImagePrompt,
        imageThumb: img.thumbDataUrl,
        createdAt: now,
      };
      const syncedBotMsg: ChatMessage = {
        id: assistantMsgId,
        role: "assistant",
        text: `${summaryHeader}${contextLine}\n\n${bodyText}`,
        createdAt: now,
        scanResult: scan,
      };

      setCurrentResult(scan);
      setChatContextResult(scan);
      setMessages((prev) => [...prev, syncedUserMsg, syncedBotMsg]);
      setUnreadChatCount((prev) => prev + 1);
      setIsAnalyzing(false);
      void uploadInitialScan(scan, img, isSample);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not check this photo. Please try again."
            : "Chưa kiểm tra được ảnh. Bà con vui lòng thử lại nhé."
      );
      setIsAnalyzing(false);
    }
  };

  const handleChatImageSelected = async (file: File) => {
    setActiveTab("chat");
    setChatError(null);

    const userMsgId = `uimg_${Date.now()}`;
    const assistantMsgId = `ascan_${Date.now() + 1}`;
    const now = new Date().toISOString();
    const t = getTranslations(language);

    let img: PreparedImage;
    try {
      img = await prepareImageFromFile(file);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not read this image file."
            : "Không thể đọc tệp ảnh này."
      );
      return;
    }

    const userImgMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      text: t.chat.defaultImagePrompt,
      imageThumb: img.thumbDataUrl,
      createdAt: now,
    };

    const loadingMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      text: "",
      createdAt: now,
      scanLoading: true,
    };

    setMessages((prev) => [...prev, userImgMsg, loadingMsg]);
    chatScanMetaRef.current.set(assistantMsgId, { img, docId: null });

    try {
      const chatContext = buildChatContextForAnalyze(messages);
      const scan = await classifyImageShared(img, file.name, chatContext);
      setChatContextResult(scan);
      setCurrentResult(scan);
      const contextLine =
        scan.contextUsed && scan.contextSummary
          ? `\n${language === "en" ? "Combined with chat notes" : "Kết hợp thông tin trò chuyện"}: ${scan.contextSummary}`
          : "";
      const bodyText = scan.detailedExplanation || scan.message;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                scanLoading: false,
                scanResult: scan,
                text: `${t.chat.resultCardLabel}: ${scan.name} (${formatPercent(scan.confidence)}).${contextLine}\n\n${bodyText}`,
                uploadState: { status: "idle" },
              }
            : m
        )
      );
      void uploadChatScan(assistantMsgId, scan, img);
    } catch (err) {
      const errText =
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not check this photo. Please send it again."
            : "Chưa kiểm tra được ảnh này. Bà con gửi lại nhé.";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, scanLoading: false, scanError: errText }
            : m
        )
      );
    }
  };

  const handleRetryChatUpload = (messageId: string) => {
    const msg = messages.find((m) => m.id === messageId);
    const meta = chatScanMetaRef.current.get(messageId);
    if (!msg?.scanResult || !meta) return;
    void uploadChatScan(messageId, msg.scanResult, meta.img);
  };

  const handleCrossCheckWithAi = async (scan: ScanResult) => {
    setIsCrossChecking(true);
    setCrossCheckError(null);
    try {
      const imgToCheck =
        preparedImage || (await prepareImageFromUrl(scan.imageThumb));
      const chatContext = buildChatContextForAnalyze(messages);
      const payload = await callCloudAnalyze(imgToCheck, chatContext);
      const crossCheck: CrossCheckResult = {
        label: payload.label!,
        name: payload.name!,
        confidence: payload.confidence!,
        status: payload.status!,
        observations: payload.observations || [],
        checkedAt: new Date().toISOString(),
      };

      const updated: ScanResult = {
        ...scan,
        crossCheck,
        ...(payload.detailedExplanation
          ? { detailedExplanation: payload.detailedExplanation }
          : {}),
        ...(typeof payload.contextUsed === "boolean"
          ? {
              contextUsed: payload.contextUsed,
              contextSummary: payload.contextSummary || "",
            }
          : {}),
      };
      setCurrentResult(updated);
      setChatContextResult(updated);

      if (!isSamplePreview && consentEnabled) {
        void submitScreeningContribution({
          submissionKind: "cross_check",
          parentSubmissionId: initialDocIdRef.current || undefined,
          label: scan.label,
          confidence: scan.confidence,
          status: scan.status,
          source: scan.source,
          observations: payload.observations || scan.observations,
          crossCheckLabel: crossCheck.label,
          crossCheckConfidence: crossCheck.confidence,
        }).catch(() => {
          // Non-blocking.
        });
      }
    } catch (err) {
      setCrossCheckError(
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not cross-check right now. Please try again later."
            : "Chưa đối chiếu được lúc này. Bà con thử lại sau nhé."
      );
    } finally {
      setIsCrossChecking(false);
    }
  };

  const handleFileSelected = async (file: File) => {
    setActiveTab("screening");
    setAnalyzeError(null);
    setCrossCheckError(null);
    setCurrentResult(null);
    setIsSamplePreview(false);
    setActiveFileName(file.name);
    setUploadState({ status: "idle" });

    try {
      const img = await prepareImageFromFile(file);
      setPreparedImage(img);
      setPreviewUrl(img.previewDataUrl);
      await runAnalysis(img, file.name, false);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not read this image file."
            : "Không thể đọc tệp ảnh này."
      );
    }
  };

  const handleSelectSample = async (sample: FarmerSample) => {
    setActiveTab("screening");
    setAnalyzeError(null);
    setCrossCheckError(null);
    setCurrentResult(null);
    setIsSamplePreview(true);
    setActiveFileName(sample.label);
    setPreviewUrl(sample.src);
    setUploadState({ status: "idle" });
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? "auto" : "smooth",
    });

    try {
      const img = await prepareImageFromUrl(sample.src);
      setPreparedImage(img);
      await runAnalysis(img, sample.label, true);
    } catch (err) {
      setAnalyzeError(
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not load sample photo."
            : "Không thể tải ảnh mẫu."
      );
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (captureTargetRef.current === "chat") {
      void handleChatImageSelected(file);
    } else {
      void handleFileSelected(file);
    }
  };

  const handleResetScan = () => {
    setPreparedImage(null);
    setPreviewUrl(null);
    setActiveFileName(null);
    setIsSamplePreview(false);
    setAnalyzeError(null);
    setCrossCheckError(null);
    setCurrentResult(null);
    setUploadState({ status: "idle" });
    initialDocIdRef.current = null;
  };

  const handleRetryAnalyze = () => {
    if (preparedImage && activeFileName) {
      void runAnalysis(preparedImage, activeFileName, isSamplePreview);
    }
  };

  const handleRetryUpload = () => {
    if (currentResult && preparedImage && !isSamplePreview) {
      void uploadInitialScan(currentResult, preparedImage, false);
    }
  };

  const handleUpdateFollowUp = (scanId: string, answers: FollowUpAnswers) => {
    if (currentResult && currentResult.id === scanId) {
      const hasAnswers = Object.values(answers).some(Boolean);
      const summary = hasAnswers
        ? evaluateFollowUp(currentResult, answers, threshold)
        : undefined;
      const updated: ScanResult = {
        ...currentResult,
        followUpAnswers: answers,
        followUpSummary: summary,
      };
      setCurrentResult(updated);
      setChatContextResult((prev) => (prev?.id === scanId ? updated : prev));

      if (hasAnswers && !isSamplePreview) {
        scheduleFollowUpUpload(
          `screen_${scanId}`,
          initialDocIdRef.current,
          updated,
          answers
        );
      }
      return;
    }

    let updatedScanForUpload: ScanResult | null = null;
    let parentMsgId: string | null = null;

    setMessages((prev) =>
      prev.map((m) => {
        if (m.scanResult?.id !== scanId) return m;
        const hasAnswers = Object.values(answers).some(Boolean);
        const summary = hasAnswers
          ? evaluateFollowUp(m.scanResult, answers, threshold)
          : undefined;
        const updated: ScanResult = {
          ...m.scanResult,
          followUpAnswers: answers,
          followUpSummary: summary,
        };
        updatedScanForUpload = updated;
        parentMsgId = m.id;
        return { ...m, scanResult: updated };
      })
    );

    if (updatedScanForUpload && parentMsgId) {
      const finalUpdated: ScanResult = updatedScanForUpload;
      const hasAnswers = Object.values(answers).some(Boolean);
      setChatContextResult((prev) =>
        prev?.id === scanId ? finalUpdated : prev
      );
      if (hasAnswers) {
        const meta = chatScanMetaRef.current.get(parentMsgId);
        scheduleFollowUpUpload(
          `chat_${scanId}`,
          meta?.docId || null,
          finalUpdated,
          answers
        );
      }
    }
  };

  const handleAskAboutResult = () => {
    if (currentResult) {
      setChatContextResult(currentResult);
    }
    handleChangeTab("chat");
  };

  const handleInsertOfflineQa = (question: string, answer: string) => {
    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: `ufaq_${Date.now()}`,
      role: "user",
      text: question,
      createdAt: now,
    };
    const botMsg: ChatMessage = {
      id: `afaq_${Date.now() + 1}`,
      role: "assistant",
      text: answer,
      createdAt: now,
      fromOfflineFaq: true,
    };
    setChatError(null);
    setMessages((prev) => [...prev, userMsg, botMsg]);
  };

  const handleClearChat = () => {
    setMessages([]);
    setChatError(null);
    chatScanMetaRef.current.clear();
    clearChatHistory();
  };

  const sendChatMessage = async (text: string) => {
    const contextToUse = chatContextResult;
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      text,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `a_${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      text: "",
      createdAt: new Date().toISOString(),
    };

    const historyForApi = [...messages, userMsg]
      .filter((m) => !m.scanLoading && !m.scanError && m.text.trim().length > 0)
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));

    setChatError(null);
    setIsStreaming(true);
    setMessages((prev) => [...prev, userMsg, placeholderMsg]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          messages: historyForApi,
          lastResult: contextToUse
            ? {
                label: contextToUse.label,
                name: contextToUse.name,
                confidence: contextToUse.confidence,
                status: contextToUse.status,
                observations: contextToUse.observations,
                followUpAction: contextToUse.followUpSummary?.actionTitle,
              }
            : null,
        }),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        if (response.status === 429) {
          await loadFaqDataset().catch(() => null);
          const fallbackMatches = findBestFaqMatches(text, language, 1);
          if (fallbackMatches.length > 0) {
            const best = fallbackMatches[0];
            const offlineAnswer = language === "en" ? best.aEn : best.aVi;
            const prefix =
              language === "en"
                ? "(Free AI limit temporarily reached — sharing the closest answer from the 3,000 Q&A library)\n\n"
                : "(AI miễn phí tạm hết lượt trong ít phút — mình gửi câu trả lời gần nhất từ ngân hàng 3.000 câu hỏi nhé)\n\n";
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      text: prefix + offlineAnswer,
                      fromOfflineFaq: true,
                    }
                  : m
              )
            );
            return;
          }
        }
        throw new Error(
          errPayload.error ||
            (language === "en"
              ? "Could not connect to the assistant right now."
              : "Chưa kết nối được trợ lý lúc này.")
        );
      }

      if (!response.body) {
        throw new Error(
          language === "en"
            ? "Did not receive a response stream from the server."
            : "Không nhận được câu trả lời từ máy chủ."
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() || "";

        for (const chunk of chunks) {
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;

          let event: {
            delta?: string;
            done?: boolean;
            error?: string;
          };
          try {
            event = JSON.parse(jsonStr) as {
              delta?: string;
              done?: boolean;
              error?: string;
            };
          } catch {
            continue;
          }

          if (event.error) {
            throw new Error(event.error);
          }
          if (event.delta) {
            accumulated += event.delta;
            const snapshot = accumulated;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: snapshot } : m
              )
            );
          }
        }
      }

      if (!accumulated.trim()) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text:
                    language === "en"
                      ? "I could not prepare a reply yet. Please try asking again."
                      : "Mình chưa kịp soạn câu trả lời. Bà con hỏi lại giúp mình nhé.",
                }
              : m
          )
        );
      }
    } catch (err) {
      const errText =
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not send your message. Please check your connection and retry."
            : "Chưa gửi được câu hỏi. Bà con kiểm tra mạng và thử lại nhé.";
      setChatError(errText);
      setMessages((prev) =>
        prev.filter((m) => m.id !== assistantId || m.text.length > 0)
      );
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <ErrorBoundary>
      <div className="flex min-h-dvh min-w-0 flex-col overflow-x-clip bg-[#FBF8F1] text-[#1F241E]">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          onChange={handleInputChange}
          className="sr-only"
          tabIndex={-1}
        />
        <input
          ref={camInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleInputChange}
          className="sr-only"
          tabIndex={-1}
        />

        <TopHeader
          activeTab={activeTab}
          hasScanContext={Boolean(chatContextResult)}
          unreadChatCount={unreadChatCount}
          language={language}
          devModeActive={Boolean(devToken)}
          onChangeTab={handleChangeTab}
          onChangeLanguage={handleChangeLanguage}
          onLogoDevTrigger={() => setDevModalOpen(true)}
        />

        <OfflineIndicator language={language} />

        <main className="min-w-0 flex-1">
          {activeTab === "screening" ? (
            <ScreeningView
              language={language}
              previewUrl={previewUrl}
              isSamplePreview={isSamplePreview}
              isAnalyzing={isAnalyzing}
              isCrossChecking={isCrossChecking}
              analyzeError={analyzeError}
              crossCheckError={crossCheckError}
              result={currentResult}
              consentEnabled={consentEnabled}
              uploadState={uploadState}
              localModelName={localModelName}
              localModelLoading={localModelLoading}
              localModelError={localModelError}
              onToggleConsent={handleToggleConsent}
              onTriggerCamera={() => requestPermission("camera", "screening")}
              onTriggerFile={() => requestPermission("photos", "screening")}
              onSelectSample={(sample) => void handleSelectSample(sample)}
              onRetryAnalyze={handleRetryAnalyze}
              onRetryUpload={handleRetryUpload}
              onResetScan={handleResetScan}
              onCrossCheckWithAi={(scan) => void handleCrossCheckWithAi(scan)}
              onUpdateFollowUp={handleUpdateFollowUp}
              onAskAboutResult={handleAskAboutResult}
              onLoadLocalModelFiles={(files) =>
                void handleLoadLocalModelFiles(files)
              }
              onUnloadLocalModel={handleUnloadLocalModel}
              devModeActive={Boolean(devToken)}
              threshold={threshold}
              testerImageCount={testerImageCount}
              onTesterCountChange={setTesterImageCount}
            />
          ) : (
            <ChatView
              ref={chatViewRef}
              language={language}
              messages={messages}
              isStreaming={isStreaming}
              chatError={chatError}
              contextResult={chatContextResult}
              onChangeLanguage={handleChangeLanguage}
              onClearContext={() => setChatContextResult(null)}
              onSendMessage={(text) => void sendChatMessage(text)}
              onRequestMediaPermission={(kind) =>
                requestPermission(kind, "chat")
              }
              onRequestMicPermission={() =>
                requestPermission("microphone", "chat")
              }
              onShowPermissionStatus={(kind, mode) =>
                setPermissionDialog({ kind, mode })
              }
              onUpdateScanFollowUp={handleUpdateFollowUp}
              onRetryScanUpload={handleRetryChatUpload}
              onInsertOfflineQa={handleInsertOfflineQa}
              onClearChat={handleClearChat}
              autoOpenFaq={autoOpenFaq}
              onAutoOpenFaqHandled={() => setAutoOpenFaq(false)}
              devModeActive={Boolean(devToken)}
            />
          )}
        </main>

        <MobileBottomNav
          activeTab={activeTab}
          unreadChatCount={unreadChatCount}
          language={language}
          onChangeTab={handleChangeTab}
        />

        <PermissionPromptCard
          dialog={permissionDialog}
          language={language}
          onChangeLanguage={handleChangeLanguage}
          onConfirm={handlePermissionConfirm}
          onClose={() => setPermissionDialog(null)}
        />

        <DeveloperModeModal
          open={devModalOpen}
          language={language}
          devToken={devToken}
          threshold={threshold}
          localModelName={localModelName}
          testerImageCount={testerImageCount}
          onChangeThreshold={setThreshold}
          onOpenWorkbench={handleOpenDevWorkbench}
          onUnlock={(token) => setDevToken(token)}
          onLock={handleDevLogout}
          onClose={() => setDevModalOpen(false)}
        />
      </div>
    </ErrorBoundary>
  );
}
