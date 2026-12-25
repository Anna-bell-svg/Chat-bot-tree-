import { useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  FlaskConical,
  Image as ImageIcon,
  Leaf,
  PanelLeftClose,
  Search,
  ShieldCheck,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import type { AppLanguage, ChatThread } from "@/src/lib/storage";

interface ChatSidebarProps {
  language: AppLanguage;
  threads: ChatThread[];
  activeThreadId: string;
  mobileOpen: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  consentEnabled: boolean;
  devModeActive: boolean;
  localModelName: string | null;
  testerImageCount: number;
  trainingImageCount: number;
  onToggleConsent: (next: boolean) => void;
  onOpenSharingInfo: () => void;
  onCloseMobile: () => void;
  onSelectThread: (threadId: string) => void;
  onNewThread: () => void;
  onDeleteThread: (threadId: string) => void;
  onOpenFaq: () => void;
  onOpenDevTools: () => void;
}

type ThreadFilter = "all" | "photo";

function formatShortTime(iso: string, isEn: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isSameDay) {
    return date.toLocaleTimeString(isEn ? "en-US" : "vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) {
    return isEn ? "Yest." : "Hôm qua";
  }
  return date.toLocaleDateString(isEn ? "en-US" : "vi-VN", {
    day: "2-digit",
    month: "2-digit",
  });
}

function getLastPreview(thread: ChatThread, isEn: boolean): string {
  const last = thread.messages[thread.messages.length - 1];
  if (!last) {
    return isEn ? "No messages yet" : "Chưa có tin nhắn";
  }
  const singleLine = last.text.replace(/\s+/g, " ").trim();
  const prefix =
    last.role === "user" ? (isEn ? "You: " : "Bạn: ") : "";
  return `${prefix}${singleLine}`;
}

function SidebarContent({
  language,
  threads,
  activeThreadId,
  consentEnabled,
  devModeActive,
  localModelName,
  testerImageCount,
  trainingImageCount,
  onToggleConsent,
  onOpenSharingInfo,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onOpenFaq,
  onOpenDevTools,
  onToggleCollapse,
  onCloseMobile,
  showCloseButton,
}: Omit<ChatSidebarProps, "mobileOpen" | "collapsed"> & {
  showCloseButton: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ThreadFilter>("all");
  const isEn = language === "en";

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((thread) => {
      if (filter === "photo" && !thread.hasPhoto) return false;
      if (!q) return true;
      if (thread.title.toLowerCase().includes(q)) return true;
      return thread.messages.some((m) => m.text.toLowerCase().includes(q));
    });
  }, [threads, search, filter]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-white">
      {/* Search + New Conversation Row (Zalo style) */}
      <div className="flex items-center gap-2 border-b border-[#E3E7E2] px-3 py-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B756A]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isEn ? "Search chats..." : "Tìm cuộc trò chuyện..."
            }
            aria-label={isEn ? "Search conversations" : "Tìm cuộc trò chuyện"}
            className="h-9 w-full rounded-lg bg-[#F0F2F0] pl-9 pr-8 text-sm text-[#1F241E] placeholder:text-[#6B756A] focus:bg-[#E7F1EA]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#24613A]/40"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={isEn ? "Clear search" : "Xóa tìm kiếm"}
              className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-[#525B50] hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => {
            onNewThread();
            onCloseMobile();
          }}
          title={isEn ? "New conversation" : "Cuộc trò chuyện mới"}
          aria-label={isEn ? "New conversation" : "Cuộc trò chuyện mới"}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#1F241E] transition-colors hover:bg-[#E7F1EA] hover:text-[#24613A]"
        >
          <SquarePen className="h-[18px] w-[18px]" />
        </button>
        {showCloseButton ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={isEn ? "Close sidebar" : "Đóng danh sách"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#525B50] transition-colors hover:bg-[#F0F2F0]"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={isEn ? "Collapse sidebar" : "Thu gọn thanh bên"}
            aria-label={isEn ? "Collapse sidebar" : "Thu gọn thanh bên"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#525B50] transition-colors hover:bg-[#F0F2F0] hover:text-[#1F241E]"
          >
            <PanelLeftClose className="h-[18px] w-[18px]" />
          </button>
        )}
      </div>

      {/* Interactive filter tabs */}
      <div className="flex items-center justify-between border-b border-[#E3E7E2] px-3">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`relative whitespace-nowrap py-2.5 text-xs font-semibold transition-colors ${
              filter === "all"
                ? "text-[#24613A]"
                : "text-[#525B50] hover:text-[#1F241E]"
            }`}
          >
            {isEn ? "All chats" : "Tất cả"}
            {filter === "all" ? (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#24613A]" />
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setFilter("photo")}
            className={`relative whitespace-nowrap py-2.5 text-xs font-semibold transition-colors ${
              filter === "photo"
                ? "text-[#24613A]"
                : "text-[#525B50] hover:text-[#1F241E]"
            }`}
          >
            {isEn ? "With photos" : "Có ảnh"}
            {filter === "photo" ? (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#24613A]" />
            ) : null}
          </button>
        </div>
        <span className="text-[11px] text-[#6B756A] tabular-nums">
          {filteredThreads.length} {isEn ? "items" : "cuộc"}
        </span>
      </div>

      {/* Conversation list */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {filteredThreads.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[#6B756A]">
            {search.trim()
              ? isEn
                ? "No matching conversations."
                : "Chưa tìm thấy cuộc trò chuyện nào."
              : filter === "photo"
                ? isEn
                  ? "No photo conversations yet."
                  : "Chưa có cuộc trò chuyện kèm ảnh nào."
                : isEn
                  ? "Start your first conversation."
                  : "Bạn bắt đầu cuộc trò chuyện đầu tiên nhé."}
          </div>
        ) : (
          <ul role="list" className="divide-y divide-[#F0F2F0]">
            {filteredThreads.map((thread) => {
              const isActive = thread.id === activeThreadId;
              const canDelete = threads.length > 1 || thread.messages.length > 0;
              return (
                <li key={thread.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectThread(thread.id);
                      onCloseMobile();
                    }}
                    className={`flex w-full items-center gap-3 px-3 py-3 text-left transition-colors ${
                      isActive
                        ? "bg-[#E7F1EA]"
                        : "bg-white hover:bg-[#F5F7F5]"
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                        thread.hasPhoto
                          ? "bg-[#DCECE1] text-[#1B4B2C]"
                          : "bg-[#F0F2F0] text-[#24613A]"
                      }`}
                    >
                      {thread.hasPhoto ? (
                        <ImageIcon className="h-5 w-5" />
                      ) : (
                        <Leaf className="h-5 w-5" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1 pr-5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`truncate text-sm ${
                            isActive
                              ? "font-semibold text-[#15241A]"
                              : "font-semibold text-[#1F241E]"
                          }`}
                        >
                          {thread.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-[#6B756A] tabular-nums">
                          {formatShortTime(thread.updatedAt, isEn)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#525B50]">
                        {getLastPreview(thread, isEn)}
                      </p>
                    </div>
                  </button>

                  {canDelete ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteThread(thread.id);
                      }}
                      title={isEn ? "Delete conversation" : "Xóa cuộc trò chuyện"}
                      aria-label={
                        isEn ? "Delete conversation" : "Xóa cuộc trò chuyện"
                      }
                      className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B756A] opacity-100 transition hover:bg-[#FBEAE7] hover:text-[#A63A2B] md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Pinned side tools: 1M Q&A, anonymous sharing consent, and dev tools */}
      <div className="space-y-1.5 border-t border-[#E3E7E2] p-2.5">
        <div className="px-2 pb-0.5 pt-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#6B756A]">
          {isEn ? "Tools & Data" : "Tiện ích & Dữ liệu"}
        </div>
        <button
          type="button"
          data-tour="faq-sidebar"
          onClick={() => {
            onOpenFaq();
            onCloseMobile();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#E7F1EA]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E7F1EA] text-[#24613A]">
            <BookOpen className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-[#1F241E]">
              {isEn ? "1,000,000 Q&A Library" : "Kho 1.000.000 câu hỏi"}
            </div>
            <div className="truncate text-[11px] text-[#525B50]">
              {isEn
                ? "10k base + smart synthesis"
                : "10k gốc + tổ hợp thông minh"}
            </div>
          </div>
        </button>

        {/* Renamed anonymous sample contribution switch with ! explanation button */}
        <div
          data-tour="privacy"
          className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F7F5] px-2.5 py-2"
        >
          <div className="flex min-w-0 items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#24613A]" />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="truncate text-xs font-semibold text-[#1F241E]">
                  {isEn
                    ? "Contribute samples (anon)"
                    : "Đóng góp mẫu ẩn danh"}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenSharingInfo()}
                  title={
                    isEn
                      ? "Explain how anonymous sample contribution works"
                      : "Giải thích cơ chế đóng góp mẫu ẩn danh"
                  }
                  aria-label={
                    isEn
                      ? "Explain anonymous sample contribution"
                      : "Giải thích cơ chế đóng góp mẫu ẩn danh"
                  }
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E7F1EA] text-[#1B4B2C] transition hover:bg-[#24613A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#24613A]/50"
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="truncate text-[11px] text-[#525B50]">
                {consentEnabled
                  ? isEn
                    ? "Small photo & label, no name"
                    : "Gửi ảnh nén & nhãn, không kèm tên"
                  : isEn
                    ? "Kept private on your device"
                    : "Chỉ lưu riêng trên máy bạn"}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={consentEnabled}
            aria-label={
              isEn
                ? "Toggle anonymous sample contribution"
                : "Bật tắt đóng góp mẫu ẩn danh"
            }
            onClick={() => onToggleConsent(!consentEnabled)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
              consentEnabled
                ? "border-[#24613A] bg-[#24613A]"
                : "border-[#CFC4AE] bg-white"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition ${
                consentEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {/* Dev tools entry — visible only when Developer Mode is unlocked */}
        {devModeActive ? (
          <button
            type="button"
            onClick={() => {
              onOpenDevTools();
              onCloseMobile();
            }}
            className="flex w-full items-center gap-3 rounded-xl border border-[#C6D8CB] bg-[#E7F1EA]/70 px-2.5 py-2 text-left transition-colors hover:bg-[#E7F1EA]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#24613A] text-white">
              <FlaskConical className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-[#1B4B2C]">
                {isEn
                  ? "Dev: Training, STEM & Model"
                  : "Dev: Huấn luyện, STEM & Mô hình"}
              </div>
              <div className="truncate text-[11px] tabular-nums text-[#355440]">
                {localModelName
                  ? localModelName
                  : isEn
                    ? `${trainingImageCount} train · ${testerImageCount} tester`
                    : `${trainingImageCount} ảnh train · ${testerImageCount} ảnh test`}
              </div>
            </div>
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function ChatSidebar(props: ChatSidebarProps) {
  return (
    <>
      {/* Desktop / Tablet docked collapsible Zalo-style conversation list */}
      <aside
        aria-label={
          props.language === "en"
            ? "Conversation history"
            : "Lịch sử cuộc trò chuyện"
        }
        aria-hidden={props.collapsed}
        className={`hidden h-full min-h-0 shrink-0 overflow-hidden transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none md:block ${
          props.collapsed
            ? "pointer-events-none invisible w-0 border-r-0 opacity-0"
            : "w-[290px] border-r border-[#E3E7E2] opacity-100 lg:w-[320px]"
        }`}
      >
        <div className="h-full w-[290px] lg:w-[320px]">
          <SidebarContent {...props} showCloseButton={false} />
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {props.mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={
            props.language === "en"
              ? "Conversation history"
              : "Lịch sử cuộc trò chuyện"
          }
        >
          <div
            className="nx-fade-in fixed inset-0 bg-[#1F241E]/40 backdrop-blur-[1px]"
            onClick={props.onCloseMobile}
            aria-hidden="true"
          />
          <aside className="nx-drawer-in pb-safe relative z-10 flex h-full w-[84vw] max-w-[320px] flex-col shadow-2xl">
            <SidebarContent {...props} showCloseButton={true} />
          </aside>
        </div>
      ) : null}
    </>
  );
}
