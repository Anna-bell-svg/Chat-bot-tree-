import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { AnonymousSharingInfoModal } from "@/src/components/AnonymousSharingInfoModal";
import { ChatSidebar } from "@/src/components/ChatSidebar";
import { ChatView, type ChatViewHandle } from "@/src/components/ChatView";
import { DeveloperModeModal } from "@/src/components/DeveloperModeModal";
import { DevToolsModal } from "@/src/components/DevToolsModal";
import { ErrorBoundary } from "@/src/components/ErrorBoundary";
import { FaqBankModal } from "@/src/components/FaqBankModal";
import {
  GuidedTourOverlay,
  type GuidedTourMode,
} from "@/src/components/GuidedTourOverlay";
import { LiveCameraModal } from "@/src/components/LiveCameraModal";
import { DesktopSideRail } from "@/src/components/NavShell";
import { TrainingHubModal } from "@/src/components/TrainingHubModal";
import {
  PermissionPromptCard,
  type PermissionDialogState,
} from "@/src/components/PermissionPromptCard";
import {
  findBestFaqMatchesAsync,
  formatVariedOfflineAnswer,
} from "@/src/lib/faqBank";
import { synthesizeHardQuestionAnswer } from "@/src/shared/millionQa";
import type { FarmerSample } from "@/src/lib/farmerSamples";
import { testConnection } from "@/src/lib/firebase";
import { getTranslations } from "@/src/lib/i18n";
import {
  prepareImageFromFile,
  prepareImageFromUrl,
  type PreparedImage,
} from "@/src/lib/imageUtils";
import {
  clearChatHistory,
  compactMessagesForStorage,
  createChatThread,
  deriveThreadTitle,
  loadActiveThreadId,
  loadChatThreads,
  loadGuidedTourDone,
  loadLanguage,
  loadPermissionPromptSeen,
  loadShareConsent,
  loadSidebarCollapsed,
  saveActiveThreadId,
  saveChatHistory,
  saveChatThreads,
  saveGuidedTourDone,
  saveLanguage,
  savePermissionPromptSeen,
  saveShareConsent,
  saveSidebarCollapsed,
  type AppLanguage,
  type ChatThread,
  type PermissionKind,
} from "@/src/lib/storage";
import {
  getFriendlyUploadError,
  submitScreeningContribution,
} from "@/src/lib/submissions";
import { countTesterImages } from "@/src/lib/testerLibraryDb";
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
  isActiveClassKey,
  parseStemFilename,
  type ActiveClassKey,
  type ChatMessage,
  type CrossCheckResult,
  type FollowUpAnswers,
  type ScanResult,
} from "@/src/shared/longan";
import {
  STEM_VARIETY_TRACKS,
  createEmptyVarietyCounts,
  type StemBucketKey,
  type StemProgressState,
  type StemVarietyCode,
} from "@/src/shared/stem";
import {
  createInitialStemProgress,
  getVarietyTotals,
  loadStemProgress,
  saveStemProgress,
  updateVarietyBucket,
} from "@/src/lib/stemProgress";
import {
  countTrainingImages,
  saveChatScanToTrainingDb,
} from "@/src/lib/trainingDb";

export default function App() {
  const [faqModalOpen, setFaqModalOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("faq") === "1";
  });
  const [trainingHubOpen, setTrainingHubOpen] = useState(false);
  const [sharingInfoOpen, setSharingInfoOpen] = useState(false);
  const [trainingImageCount, setTrainingImageCount] = useState<number>(0);
  const [stemProgress, setStemProgress] = useState<StemProgressState>(() =>
    loadStemProgress()
  );
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    loadSidebarCollapsed()
  );
  const [guideMode, setGuideMode] = useState<GuidedTourMode>(() => {
    if (typeof window === "undefined") return "closed";
    const pathname = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    if (params.get("guide") === "1") return "welcome";
    const isEasyRoute =
      pathname === "/de-dung" || pathname.startsWith("/de-dung/");
    if (!isEasyRoute) return "closed";
    return loadGuidedTourDone() ? "closed" : "welcome";
  });
  const [guideStepIndex, setGuideStepIndex] = useState<number>(0);
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(() => loadLanguage());

  // Held strictly in React memory (never persisted to localStorage/sessionStorage).
  const [devToken, setDevToken] = useState<string | null>(null);
  const [permissionDialog, setPermissionDialog] =
    useState<PermissionDialogState | null>(null);

  const [consentEnabled, setConsentEnabled] = useState<boolean>(() =>
    loadShareConsent()
  );

  const [localModelName, setLocalModelName] = useState<string | null>(null);
  const [localModelLoading, setLocalModelLoading] = useState(false);
  const [localModelError, setLocalModelError] = useState<string | null>(null);
  const [threshold, setThreshold] = useState<number>(DEFAULT_CONF_THRESHOLD);
  const [testerImageCount, setTesterImageCount] = useState<number>(0);

  const [chatContextResult, setChatContextResult] = useState<ScanResult | null>(
    null
  );
  const [crossCheckingMsgId, setCrossCheckingMsgId] = useState<string | null>(
    null
  );
  const [crossCheckErrors, setCrossCheckErrors] = useState<
    Record<string, string>
  >({});

  const followUpTimersRef = useRef<Map<string, number>>(new Map());
  const chatScanMetaRef = useRef<
    Map<string, { img: PreparedImage; docId: string | null; isSample: boolean }>
  >(new Map());

  const [initialChatBoot] = useState<{
    threads: ChatThread[];
    activeId: string;
  }>(() => {
    const initialLang = loadLanguage();
    const existing = loadChatThreads(initialLang);
    if (existing.length > 0) {
      const savedActive = loadActiveThreadId();
      const matched = existing.find((t) => t.id === savedActive);
      const chosen = matched ?? existing[0];
      if (chosen) {
        return { threads: existing, activeId: chosen.id };
      }
    }
    const fresh = createChatThread(initialLang);
    return { threads: [fresh], activeId: fresh.id };
  });

  const [threads, setThreads] = useState<ChatThread[]>(initialChatBoot.threads);
  const [activeThreadId, setActiveThreadId] = useState<string>(
    initialChatBoot.activeId
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const found = initialChatBoot.threads.find(
      (t) => t.id === initialChatBoot.activeId
    );
    return found ? found.messages : [];
  });
  const messagesThreadIdRef = useRef<string>(initialChatBoot.activeId);

  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCamInputRef = useRef<HTMLInputElement>(null);
  const chatViewRef = useRef<ChatViewHandle>(null);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    saveActiveThreadId(activeThreadId);
  }, [activeThreadId]);

  useEffect(() => {
    saveStemProgress(stemProgress);
  }, [stemProgress]);

  useEffect(() => {
    saveSidebarCollapsed(sidebarCollapsed);
  }, [sidebarCollapsed]);

  useEffect(() => {
    void countTrainingImages().then(setTrainingImageCount);
  }, []);

  useEffect(() => {
    if (messagesThreadIdRef.current !== activeThreadId) return;
    const compact = compactMessagesForStorage(messages);
    const derivedTitle = deriveThreadTitle(compact, language);
    const hasPhoto = compact.some((m) => Boolean(m.hasPhoto));
    const latestTime = compact[compact.length - 1]?.createdAt;

    saveChatHistory(messages);
    setThreads((prev) => {
      const exists = prev.some((t) => t.id === activeThreadId);
      let next: ChatThread[];
      if (exists) {
        next = prev.map((t) =>
          t.id === activeThreadId
            ? {
                ...t,
                title: derivedTitle,
                hasPhoto: Boolean(t.hasPhoto) || hasPhoto,
                updatedAt: latestTime ?? t.updatedAt,
                messages: compact,
              }
            : t
        );
      } else {
        next = [
          {
            id: activeThreadId,
            title: derivedTitle,
            hasPhoto,
            updatedAt: latestTime ?? new Date().toISOString(),
            messages: compact,
          },
          ...prev,
        ];
      }
      saveChatThreads(next);
      return next;
    });
  }, [messages, activeThreadId, language]);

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

  const handleOpenGuide = useCallback(() => {
    setFaqModalOpen(false);
    setSharingInfoOpen(false);
    setCameraModalOpen(false);
    setGuideStepIndex(0);
    setGuideMode("welcome");
  }, []);

  const handleStartGuide = useCallback(() => {
    setGuideStepIndex(0);
    setGuideMode("active");
  }, []);

  const handleCloseGuide = useCallback((dontShowAgain: boolean) => {
    if (dontShowAgain) {
      saveGuidedTourDone(true);
    }
    setGuideMode("closed");
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarMobileOpen(false);
    }
  }, []);

  const handleGuideSidebarState = useCallback((needsSidebar: boolean) => {
    if (typeof window === "undefined") return;
    if (window.innerWidth < 768) {
      setSidebarMobileOpen(needsSidebar);
    } else if (needsSidebar) {
      setSidebarCollapsed(false);
    }
  }, []);

  const handleDevLogout = () => {
    const token = devToken;
    setDevToken(null);
    setDevToolsOpen(false);
    setTrainingHubOpen(false);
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
    setDevToolsOpen(true);
  };

  const handleRequestCameraOpen = () => {
    // Open live camera modal directly on click so getUserMedia stays tied to user gesture.
    savePermissionPromptSeen("camera");
    setCameraModalOpen(true);
  };

  const handleRequestFileOpen = () => {
    // Open file picker directly without capture attribute so users always pick from files.
    savePermissionPromptSeen("photos");
    fileInputRef.current?.click();
  };

  const handleRequestMicPermission = () => {
    if (loadPermissionPromptSeen("microphone")) {
      chatViewRef.current?.startVoiceRecognition();
      return;
    }
    setPermissionDialog({ kind: "microphone", mode: "ask" });
  };

  const handlePermissionConfirm = (kind: PermissionKind) => {
    savePermissionPromptSeen(kind);
    setPermissionDialog(null);
    if (kind === "microphone") {
      chatViewRef.current?.startVoiceRecognition();
    } else if (kind === "camera") {
      setCameraModalOpen(true);
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleToggleConsent = (next: boolean) => {
    setConsentEnabled(next);
    saveShareConsent(next);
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
    const parsedStem = parseStemFilename(fileName);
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
        stemInfo: parsedStem,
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
      stemInfo: parsedStem,
      stemVisual: payload.stemVisual,
      source: "cloud_ai",
      contextUsed: Boolean(payload.contextUsed),
      contextSummary: payload.contextSummary || "",
      detailedExplanation: payload.detailedExplanation || "",
    };
  };

  const uploadChatScan = async (
    msgId: string,
    scan: ScanResult,
    img: PreparedImage,
    isSample: boolean
  ) => {
    if (isSample) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, uploadState: { status: "skipped_sample" } }
            : m
        )
      );
      return;
    }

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
      chatScanMetaRef.current.set(msgId, { img, docId: id, isSample: false });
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
    isSample: boolean,
    updated: ScanResult,
    answers: FollowUpAnswers
  ) => {
    if (!consentEnabled || isSample) return;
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

  const runPreparedImageInChat = async (
    img: PreparedImage,
    fileName: string,
    isSample: boolean,
    promptLabel?: string
  ) => {
    setChatError(null);
    const userMsgId = `uimg_${Date.now()}`;
    const assistantMsgId = `ascan_${Date.now() + 1}`;
    const now = new Date().toISOString();
    const t = getTranslations(language);

    const userImgMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      text:
        promptLabel ||
        (isSample
          ? `${t.chat.defaultImagePrompt} (${fileName})`
          : t.chat.defaultImagePrompt),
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

    const contextSnapshot = buildChatContextForAnalyze(messages);
    setMessages((prev) => [...prev, userImgMsg, loadingMsg]);
    chatScanMetaRef.current.set(assistantMsgId, {
      img,
      docId: null,
      isSample,
    });

    try {
      const scan = await classifyImageShared(img, fileName, contextSnapshot);
      setChatContextResult(scan);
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
      void uploadChatScan(assistantMsgId, scan, img, isSample);
      if (!isSample) {
        const storedUrl = img.previewDataUrl || img.sharePreviewDataUrl;
        if (storedUrl) {
          const safeLabel: ActiveClassKey = isActiveClassKey(scan.label)
            ? scan.label
            : "khong_phai_la_nhan";
          const safeProbs: Record<ActiveClassKey, number> | undefined =
            scan.probs
              ? {
                  choi_rong: Number(scan.probs.choi_rong ?? 0),
                  healthy: Number(scan.probs.healthy ?? 0),
                  khong_phai_la_nhan: Number(
                    scan.probs.khong_phai_la_nhan ?? 0
                  ),
                }
              : undefined;
          void saveChatScanToTrainingDb({
            imageDataUrl: storedUrl,
            fileName,
            label: safeLabel,
            confidence: scan.confidence,
            probs: safeProbs,
          }).then(({ totalCount }) => {
            setTrainingImageCount(totalCount);
          });
        }
      }
    } catch (err) {
      const errText =
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not check this photo. Please send it again."
            : "Tôi chưa kiểm tra được ảnh này. Bạn gửi lại nhé.";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? { ...m, scanLoading: false, scanError: errText }
            : m
        )
      );
    }
  };

  const handleChatImageFile = async (file: File) => {
    setChatError(null);
    try {
      const img = await prepareImageFromFile(file);
      await runPreparedImageInChat(img, file.name, false);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not read this image file."
            : "Không thể đọc tệp ảnh này."
      );
    }
  };

  const handleSelectSample = async (sample: FarmerSample) => {
    setChatError(null);
    try {
      const img = await prepareImageFromUrl(sample.src);
      await runPreparedImageInChat(img, sample.label, true);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not load sample photo."
            : "Không thể tải ảnh mẫu."
      );
    }
  };

  const handleRetryChatUpload = (messageId: string) => {
    const msg = messages.find((m) => m.id === messageId);
    const meta = chatScanMetaRef.current.get(messageId);
    if (!msg?.scanResult || !meta) return;
    void uploadChatScan(messageId, msg.scanResult, meta.img, meta.isSample);
  };

  const handleCrossCheckScan = async (msgId: string, scan: ScanResult) => {
    setCrossCheckingMsgId(msgId);
    setCrossCheckErrors((prev) => {
      const next = { ...prev };
      delete next[msgId];
      return next;
    });

    try {
      const meta = chatScanMetaRef.current.get(msgId);
      const imgToCheck = meta?.img ?? (await prepareImageFromUrl(scan.imageThumb));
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

      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, scanResult: updated } : m))
      );
      setChatContextResult((prev) => (prev?.id === scan.id ? updated : prev));

      if (!meta?.isSample && consentEnabled) {
        void submitScreeningContribution({
          submissionKind: "cross_check",
          parentSubmissionId: meta?.docId || undefined,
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
      const errText =
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not cross-check right now. Please try again later."
            : "Tôi chưa đối chiếu được lúc này. Bạn thử lại sau nhé.";
      setCrossCheckErrors((prev) => ({ ...prev, [msgId]: errText }));
    } finally {
      setCrossCheckingMsgId(null);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void handleChatImageFile(file);
  };

  const handleUpdateFollowUp = (scanId: string, answers: FollowUpAnswers) => {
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
          Boolean(meta?.isSample),
          finalUpdated,
          answers
        );
      }
    }
  };

  const handleSelectThread = (threadId: string) => {
    if (isStreaming) return;
    const target = threads.find((t) => t.id === threadId);
    if (!target) return;
    setChatError(null);
    setChatContextResult(null);
    messagesThreadIdRef.current = target.id;
    setActiveThreadId(target.id);
    setMessages(target.messages);
  };

  const handleNewChat = () => {
    if (isStreaming) return;
    const current = threads.find((t) => t.id === activeThreadId);
    if (current && current.messages.length === 0 && messages.length === 0) {
      setChatError(null);
      return;
    }
    const fresh = createChatThread(language);
    setChatError(null);
    setChatContextResult(null);
    chatScanMetaRef.current.clear();
    messagesThreadIdRef.current = fresh.id;
    setThreads((prev) => {
      const next = [fresh, ...prev];
      saveChatThreads(next);
      return next;
    });
    setActiveThreadId(fresh.id);
    setMessages([]);
  };

  const handleDeleteThread = (threadId: string) => {
    if (isStreaming) return;
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== threadId);
      if (remaining.length === 0) {
        const fresh = createChatThread(language);
        messagesThreadIdRef.current = fresh.id;
        setActiveThreadId(fresh.id);
        setMessages([]);
        clearChatHistory();
        saveChatThreads([fresh]);
        return [fresh];
      }
      if (threadId === activeThreadId) {
        const nextActive = remaining[0];
        if (nextActive) {
          messagesThreadIdRef.current = nextActive.id;
          setActiveThreadId(nextActive.id);
          setMessages(nextActive.messages);
        }
      }
      saveChatThreads(remaining);
      return remaining;
    });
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

    const synthesized = synthesizeHardQuestionAnswer(text, language);
    const preferSynthesized =
      synthesized.detectedFactors >= 2 ||
      synthesized.isCounterfactual ||
      synthesized.isComparison ||
      synthesized.safetyTriggered ||
      synthesized.isOutOfScope;

    try {
      const matchedFaqs = await findBestFaqMatchesAsync(text, language, 3).catch(
        () => []
      );
      const faqReferences = [
        ...matchedFaqs.map((item) => ({
          q: language === "en" ? item.qEn : item.qVi,
          a: language === "en" ? item.aEn : item.aVi,
        })),
        {
          q: language === "en" ? synthesized.qEn : synthesized.qVi,
          a: language === "en" ? synthesized.aEn : synthesized.aVi,
        },
      ];

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          messages: historyForApi,
          faqReferences,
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
          const best = matchedFaqs[0];
          const useSynth = preferSynthesized || !best;
          const offlineAnswer = useSynth
            ? language === "en"
              ? synthesized.aEn
              : synthesized.aVi
            : formatVariedOfflineAnswer(
                language === "en" ? best.aEn : best.aVi,
                language
              );
          const prefix =
            language === "en"
              ? useSynth
                ? "(Free AI limit temporarily reached — multi-factor reasoning from the 1,000,000 Q&A engine)\n\n"
                : "(Free AI limit temporarily reached — sharing a varied answer from the 1,000,000 Q&A library)\n\n"
              : useSynth
                ? "(AI miễn phí tạm hết lượt — tôi phân tích theo ma trận 1.000.000 tổ hợp nhé)\n\n"
                : "(AI miễn phí tạm hết lượt trong ít phút — tôi gửi câu trả lời gần nhất từ kho 1.000.000 câu hỏi nhé)\n\n";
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
                      : "Tôi chưa kịp soạn câu trả lời. Bạn hỏi lại giúp tôi nhé.",
                }
              : m
          )
        );
      }
    } catch (err) {
      const isOfflineNow =
        typeof navigator !== "undefined" && navigator.onLine === false;
      if (isOfflineNow) {
        const offlineAnswer = language === "en" ? synthesized.aEn : synthesized.aVi;
        const prefix =
          language === "en"
            ? "(Offline mode — instant reasoning from the 1,000,000 Q&A engine)\n\n"
            : "(Đang mất mạng — tôi suy luận offline từ kho 1.000.000 tổ hợp nhé)\n\n";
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
      const errText =
        err instanceof Error
          ? err.message
          : language === "en"
            ? "Could not send your message. Please check your connection and retry."
            : "Tôi chưa gửi được câu hỏi. Bạn kiểm tra mạng và thử lại nhé.";
      setChatError(errText);
      setMessages((prev) =>
        prev.filter((m) => m.id !== assistantId || m.text.length > 0)
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const stemTotalLogged = STEM_VARIETY_TRACKS.reduce((sum, v) => {
    const totals = getVarietyTotals(
      stemProgress[v.code] ?? createEmptyVarietyCounts()
    );
    return sum + totals.totalAll;
  }, 0);

  const handleUpdateStemBucket = (
    varietyCode: StemVarietyCode,
    bucket: StemBucketKey,
    delta: number
  ) => {
    setStemProgress((prev) =>
      updateVarietyBucket(prev, varietyCode, bucket, delta)
    );
  };

  const handleResetStemProgress = () => {
    setStemProgress(createInitialStemProgress());
  };

  const activeThreadTitle =
    threads.find((t) => t.id === activeThreadId)?.title ||
    (language === "en" ? "New conversation" : "Cuộc trò chuyện mới");

  return (
    <ErrorBoundary>
      <div className="flex h-dvh min-w-0 flex-col overflow-hidden bg-[#F0F2F0] text-[#1F241E] md:flex-row">
        {/* Direct file picker (NO capture attribute so it always opens files/gallery) */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          onChange={handleInputChange}
          className="sr-only"
          tabIndex={-1}
        />
        {/* Native camera fallback if getUserMedia is unavailable or denied */}
        <input
          ref={nativeCamInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleInputChange}
          className="sr-only"
          tabIndex={-1}
        />

        {/* Zalo-style slim green left icon rail (desktop & tablet) */}
        <DesktopSideRail
          language={language}
          devModeActive={Boolean(devToken)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={() => setSidebarCollapsed((prev) => !prev)}
          onChangeLanguage={handleChangeLanguage}
          onOpenFaq={() => setFaqModalOpen(true)}
          onOpenGuide={handleOpenGuide}
          onOpenDevTools={() => setDevToolsOpen(true)}
          onResetToChat={() => {
            setFaqModalOpen(false);
            setTrainingHubOpen(false);
          }}
          onLogoDevTrigger={() => setDevModalOpen(true)}
        />

        <main className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <ChatSidebar
            language={language}
            threads={threads}
            activeThreadId={activeThreadId}
            mobileOpen={sidebarMobileOpen}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
            consentEnabled={consentEnabled}
            devModeActive={Boolean(devToken)}
            localModelName={localModelName}
            testerImageCount={testerImageCount}
            trainingImageCount={trainingImageCount}
            onToggleConsent={handleToggleConsent}
            onOpenSharingInfo={() => setSharingInfoOpen(true)}
            onCloseMobile={() => setSidebarMobileOpen(false)}
            onSelectThread={handleSelectThread}
            onNewThread={handleNewChat}
            onDeleteThread={handleDeleteThread}
            onOpenFaq={() => setFaqModalOpen(true)}
            onOpenDevTools={() => setDevToolsOpen(true)}
          />
          <ChatView
            ref={chatViewRef}
            language={language}
            activeThreadTitle={activeThreadTitle}
            messages={messages}
            isStreaming={isStreaming}
            chatError={chatError}
            contextResult={chatContextResult}
            devModeActive={Boolean(devToken)}
            threshold={threshold}
            crossCheckingMsgId={crossCheckingMsgId}
            crossCheckErrors={crossCheckErrors}
            onChangeLanguage={handleChangeLanguage}
            onClearContext={() => setChatContextResult(null)}
            onSendMessage={(text) => void sendChatMessage(text)}
            onSelectSample={(sample) => void handleSelectSample(sample)}
            onCrossCheckScan={(msgId, scan) =>
              void handleCrossCheckScan(msgId, scan)
            }
            onRequestCameraOpen={handleRequestCameraOpen}
            onRequestFileOpen={handleRequestFileOpen}
            onRequestMicPermission={handleRequestMicPermission}
            onShowPermissionStatus={(kind, mode) =>
              setPermissionDialog({ kind, mode })
            }
            onUpdateScanFollowUp={handleUpdateFollowUp}
            onRetryScanUpload={handleRetryChatUpload}
            onOpenSidebar={() => setSidebarMobileOpen(true)}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebarCollapse={() => setSidebarCollapsed((prev) => !prev)}
            onNewChat={handleNewChat}
            onOpenGuide={handleOpenGuide}
            onLogoDevTrigger={() => setDevModalOpen(true)}
          />
        </main>

        <LiveCameraModal
          open={cameraModalOpen}
          language={language}
          onCaptureFile={(file) => void handleChatImageFile(file)}
          onFallbackNativeCamera={() => nativeCamInputRef.current?.click()}
          onFallbackFilePicker={() => fileInputRef.current?.click()}
          onClose={() => setCameraModalOpen(false)}
        />

        <FaqBankModal
          open={faqModalOpen}
          language={language}
          devModeActive={Boolean(devToken)}
          onClose={() => setFaqModalOpen(false)}
          onSelectQuestion={handleInsertOfflineQa}
        />

        <AnonymousSharingInfoModal
          open={sharingInfoOpen}
          language={language}
          consentEnabled={consentEnabled}
          onToggleConsent={handleToggleConsent}
          onClose={() => setSharingInfoOpen(false)}
        />

        {devToken ? (
          <TrainingHubModal
            open={trainingHubOpen}
            language={language}
            threshold={threshold}
            stemProgress={stemProgress}
            onUpdateStemBucket={handleUpdateStemBucket}
            onResetStemProgress={handleResetStemProgress}
            onImageCountChange={setTrainingImageCount}
            onClose={() => setTrainingHubOpen(false)}
          />
        ) : null}

        <DevToolsModal
          open={devToolsOpen && Boolean(devToken)}
          language={language}
          threshold={threshold}
          testerImageCount={testerImageCount}
          trainingImageCount={trainingImageCount}
          stemTotalLogged={stemTotalLogged}
          localModelName={localModelName}
          localModelLoading={localModelLoading}
          localModelError={localModelError}
          onLoadLocalModelFiles={(files) =>
            void handleLoadLocalModelFiles(files)
          }
          onUnloadLocalModel={handleUnloadLocalModel}
          onSelectSample={(sample) => void handleSelectSample(sample)}
          onTesterCountChange={setTesterImageCount}
          onOpenTrainingHub={() => {
            setDevToolsOpen(false);
            setTrainingHubOpen(true);
          }}
          onClose={() => setDevToolsOpen(false)}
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

        <GuidedTourOverlay
          mode={guideMode}
          stepIndex={guideStepIndex}
          language={language}
          onStart={handleStartGuide}
          onStepChange={setGuideStepIndex}
          onClose={handleCloseGuide}
          onRequestSidebarState={handleGuideSidebarState}
        />
      </div>
    </ErrorBoundary>
  );
}
