const CONSENT_KEY = "nhan_xanh_share_consent_v1";
const LANG_KEY = "nhan_xanh_language_v1";
const PERM_SEEN_PREFIX = "nhan_xanh_perm_seen_v1_";
const CHAT_HISTORY_KEY = "nhan_xanh_chat_history_v1";
const CHAT_THREADS_KEY = "nhan_xanh_chat_threads_v2";
const ACTIVE_THREAD_KEY = "nhan_xanh_active_thread_v2";
const SIDEBAR_COLLAPSED_KEY = "nhan_xanh_sidebar_collapsed_v1";
const GUIDED_TOUR_DONE_KEY = "nhan_xanh_guided_tour_done_v1";
const MAX_SAVED_MESSAGES = 40;
const MAX_SAVED_THREADS = 30;

export type AppLanguage = "vi" | "en";
export type PermissionKind = "microphone" | "camera" | "photos";

export function loadShareConsent(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw === null) return true;
    return raw === "1";
  } catch {
    return true;
  }
}

export function saveShareConsent(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_KEY, enabled ? "1" : "0");
  } catch {
    // Ignore local storage errors.
  }
}

export function detectDeviceLanguage(
  rawLocales?: readonly string[]
): AppLanguage {
  const candidates: readonly string[] =
    rawLocales ??
    (typeof navigator !== "undefined"
      ? navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : []);

  const primary = (candidates[0] || "").trim().toLowerCase();
  if (primary === "vi" || primary.startsWith("vi-") || primary.startsWith("vi_")) {
    return "vi";
  }
  if (primary === "en" || primary.startsWith("en-") || primary.startsWith("en_")) {
    return "en";
  }
  // Any unsupported or undetected device language falls back to English.
  return "en";
}

export function loadLanguage(): AppLanguage {
  if (typeof window === "undefined") return "en";
  try {
    const raw = window.localStorage.getItem(LANG_KEY);
    if (raw === "vi" || raw === "en") return raw;
  } catch {
    // Fall back to device language detection if localStorage is blocked.
  }
  return detectDeviceLanguage();
}

export function saveLanguage(lang: AppLanguage): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore local storage errors.
  }
}

export function loadPermissionPromptSeen(kind: PermissionKind): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(`${PERM_SEEN_PREFIX}${kind}`) === "1";
  } catch {
    return false;
  }
}

export function savePermissionPromptSeen(kind: PermissionKind): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${PERM_SEEN_PREFIX}${kind}`, "1");
  } catch {
    // Ignore local storage errors.
  }
}

export interface SavedChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  fromOfflineFaq?: boolean;
  hasPhoto?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: string;
  hasPhoto?: boolean;
  messages: SavedChatMessage[];
}

export function deriveThreadTitle(
  messages: Array<{ role: "user" | "assistant"; text: string }>,
  language: AppLanguage = "vi"
): string {
  const firstUser = messages.find(
    (m) => m.role === "user" && m.text.trim().length > 0
  );
  if (!firstUser) {
    return language === "en" ? "New conversation" : "Cuộc trò chuyện mới";
  }
  const clean = firstUser.text.replace(/\s+/g, " ").trim();
  if (clean.length <= 42) return clean;
  const sliced = clean.slice(0, 42);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace >= 20 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trim()}…`;
}

export function createChatThread(language: AppLanguage = "vi"): ChatThread {
  const rand = Math.random().toString(36).slice(2, 7);
  return {
    id: `th_${Date.now()}_${rand}`,
    title: language === "en" ? "New conversation" : "Cuộc trò chuyện mới",
    updatedAt: new Date().toISOString(),
    hasPhoto: false,
    messages: [],
  };
}

function sanitizeSavedMessages(rawList: unknown): SavedChatMessage[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter(
      (m): m is SavedChatMessage =>
        Boolean(m) &&
        typeof m === "object" &&
        typeof (m as SavedChatMessage).id === "string" &&
        ((m as SavedChatMessage).role === "user" ||
          (m as SavedChatMessage).role === "assistant") &&
        typeof (m as SavedChatMessage).text === "string" &&
        (m as SavedChatMessage).text.trim().length > 0 &&
        typeof (m as SavedChatMessage).createdAt === "string"
    )
    .slice(-MAX_SAVED_MESSAGES)
    .map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text.slice(0, 4000),
      createdAt: m.createdAt,
      ...(m.fromOfflineFaq ? { fromOfflineFaq: true } : {}),
      ...(m.hasPhoto ? { hasPhoto: true } : {}),
    }));
}

export function compactMessagesForStorage(
  messages: Array<{
    id: string;
    role: "user" | "assistant";
    text: string;
    createdAt: string;
    imageThumb?: string;
    scanLoading?: boolean;
    scanError?: string;
    fromOfflineFaq?: boolean;
    hasPhoto?: boolean;
  }>
): SavedChatMessage[] {
  return messages
    .filter((m) => !m.scanLoading && !m.scanError && m.text.trim().length > 0)
    .slice(-MAX_SAVED_MESSAGES)
    .map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text.slice(0, 4000),
      createdAt: m.createdAt,
      ...(m.fromOfflineFaq ? { fromOfflineFaq: true } : {}),
      ...(m.hasPhoto || Boolean(m.imageThumb) ? { hasPhoto: true } : {}),
    }));
}

export function loadChatHistory(): SavedChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CHAT_HISTORY_KEY);
    if (!raw) return [];
    return sanitizeSavedMessages(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function loadChatThreads(language: AppLanguage = "vi"): ChatThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CHAT_THREADS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const clean: ChatThread[] = parsed
          .filter(
            (t): t is ChatThread =>
              Boolean(t) &&
              typeof t === "object" &&
              typeof (t as ChatThread).id === "string" &&
              typeof (t as ChatThread).title === "string" &&
              typeof (t as ChatThread).updatedAt === "string"
          )
          .map((t) => {
            const msgs = sanitizeSavedMessages(t.messages);
            return {
              id: t.id,
              title: t.title || deriveThreadTitle(msgs, language),
              updatedAt: t.updatedAt,
              hasPhoto: Boolean(t.hasPhoto) || msgs.some((m) => m.hasPhoto),
              messages: msgs,
            };
          })
          .slice(0, MAX_SAVED_THREADS);
        if (clean.length > 0) return clean;
      }
    }

    // One-time migration from legacy single-thread chat history.
    const legacyMessages = loadChatHistory();
    if (legacyMessages.length > 0) {
      const lastMsg = legacyMessages[legacyMessages.length - 1];
      const migrated: ChatThread = {
        id: `th_legacy_${Date.now()}`,
        title: deriveThreadTitle(legacyMessages, language),
        updatedAt: lastMsg?.createdAt ?? new Date().toISOString(),
        hasPhoto: legacyMessages.some((m) => m.hasPhoto),
        messages: legacyMessages,
      };
      saveChatThreads([migrated]);
      saveActiveThreadId(migrated.id);
      return [migrated];
    }
  } catch {
    // Ignore parse/storage errors.
  }
  return [];
}

export function saveChatThreads(threads: ChatThread[]): void {
  if (typeof window === "undefined") return;
  try {
    const compact = threads.slice(0, MAX_SAVED_THREADS).map((t) => ({
      id: t.id,
      title: t.title.slice(0, 80),
      updatedAt: t.updatedAt,
      ...(t.hasPhoto ? { hasPhoto: true } : {}),
      messages: compactMessagesForStorage(t.messages),
    }));
    window.localStorage.setItem(CHAT_THREADS_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function loadActiveThreadId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACTIVE_THREAD_KEY);
  } catch {
    return null;
  }
}

export function saveActiveThreadId(threadId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_THREAD_KEY, threadId);
  } catch {
    // Ignore local storage errors.
  }
}

export function saveChatHistory(
  messages: Array<{
    id: string;
    role: "user" | "assistant";
    text: string;
    createdAt: string;
    scanLoading?: boolean;
    scanError?: string;
    fromOfflineFaq?: boolean;
  }>
): void {
  if (typeof window === "undefined") return;
  try {
    const compact = compactMessagesForStorage(messages);
    window.localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function clearChatHistory(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CHAT_HISTORY_KEY);
  } catch {
    // Ignore local storage errors.
  }
}

export function loadSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0");
  } catch {
    // Ignore local storage errors.
  }
}

export function loadGuidedTourDone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(GUIDED_TOUR_DONE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveGuidedTourDone(done: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUIDED_TOUR_DONE_KEY, done ? "1" : "0");
  } catch {
    // Ignore local storage errors.
  }
}

