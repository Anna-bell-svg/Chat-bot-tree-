const CONSENT_KEY = "nhan_xanh_share_consent_v1";
const LANG_KEY = "nhan_xanh_language_v1";
const PERM_SEEN_PREFIX = "nhan_xanh_perm_seen_v1_";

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

export function loadLanguage(): AppLanguage {
  if (typeof window === "undefined") return "vi";
  try {
    const raw = window.localStorage.getItem(LANG_KEY);
    return raw === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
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

const CHAT_HISTORY_KEY = "nhan_xanh_chat_history_v1";
const MAX_SAVED_MESSAGES = 40;

export interface SavedChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  fromOfflineFaq?: boolean;
}

export function loadChatHistory(): SavedChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CHAT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is SavedChatMessage =>
          Boolean(m) &&
          typeof m.id === "string" &&
          (m.role === "user" || m.role === "assistant") &&
          typeof m.text === "string" &&
          m.text.trim().length > 0 &&
          typeof m.createdAt === "string"
      )
      .slice(-MAX_SAVED_MESSAGES);
  } catch {
    return [];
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
    const compact: SavedChatMessage[] = messages
      .filter((m) => !m.scanLoading && !m.scanError && m.text.trim().length > 0)
      .slice(-MAX_SAVED_MESSAGES)
      .map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text.slice(0, 4000),
        createdAt: m.createdAt,
        ...(m.fromOfflineFaq ? { fromOfflineFaq: true } : {}),
      }));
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
