import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Download,
  FileJson,
  Loader2,
  Search,
  Send,
  X,
} from "lucide-react";
import {
  downloadFaqCsv,
  downloadFaqJson,
  loadFaqDataset,
  searchFaqItems,
  type FaqDataset,
  type FaqItem,
} from "@/src/lib/faqBank";
import type { AppLanguage } from "@/src/lib/storage";

interface FaqBankModalProps {
  open: boolean;
  language: AppLanguage;
  devModeActive?: boolean;
  onClose: () => void;
  onSelectQuestion: (question: string, answer: string) => void;
}

const PAGE_SIZE = 30;

export function FaqBankModal({
  open,
  language,
  devModeActive = false,
  onClose,
  onSelectQuestion,
}: FaqBankModalProps) {
  const [dataset, setDataset] = useState<FaqDataset | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const isEn = language === "en";

  const fetchDataset = () => {
    setLoading(true);
    setError(null);
    void loadFaqDataset()
      .then((data) => {
        setDataset(data);
        setLoading(false);
      })
      .catch(() => {
        setError(
          isEn
            ? "Could not load the 3,000 Q&A bank right now. Please check your connection and try again."
            : "Chưa tải được ngân hàng 3.000 câu hỏi. Bà con kiểm tra mạng rồi thử lại nhé."
        );
        setLoading(false);
      });
  };

  useEffect(() => {
    if (open && !dataset && !loading) {
      fetchDataset();
    }
  }, [open, dataset, loading]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, category]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const matches = useMemo(() => {
    if (!dataset) return [];
    return searchFaqItems(dataset, query, category, language);
  }, [dataset, query, category, language]);

  const visibleItems = useMemo(
    () => matches.slice(0, visibleCount),
    [matches, visibleCount]
  );

  if (!open) return null;

  const handlePick = (item: FaqItem) => {
    const q = isEn ? item.qEn : item.qVi;
    const a = isEn ? item.aEn : item.aVi;
    onSelectQuestion(q, a);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F241E]/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        isEn ? "3,000 Longan Q&A Library" : "Ngân hàng 3.000 câu hỏi về nhãn"
      }
    >
      <div className="pb-safe flex max-h-[95dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#E4DCCB] bg-[#FBF8F1] shadow-2xl sm:max-h-[88dvh] sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-2.5 border-b border-[#E4DCCB] bg-white px-3.5 py-3 min-[361px]:gap-3 min-[361px]:px-4 min-[361px]:py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-2.5 min-[361px]:gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F1EA] text-[#24613A] min-[361px]:h-11 min-[361px]:w-11 min-[361px]:rounded-2xl">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold leading-tight text-[#1F241E] min-[361px]:text-xl sm:text-2xl">
                {isEn
                  ? "3,000 Longan Q&A Library"
                  : "Ngân hàng 3.000 câu hỏi"}
              </h2>
              <p className="short-hide mt-0.5 text-xs leading-snug text-[#525B50] min-[361px]:text-sm">
                {isEn
                  ? "Instant offline answers — uses zero AI quota."
                  : "Trả lời tức thì ngay trong khung chat — không tốn lượt AI."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close" : "Đóng"}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4DCCB] bg-[#FBF8F1] text-[#1F241E] transition hover:bg-[#F3EDE0] min-[361px]:h-11 min-[361px]:w-11"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search + Export actions */}
        <div className="space-y-2.5 border-b border-[#E4DCCB] bg-white/80 px-3.5 py-2.5 min-[361px]:space-y-3 min-[361px]:px-4 min-[361px]:py-3 sm:px-6">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7366] min-[361px]:left-3.5 min-[361px]:h-5 min-[361px]:w-5" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? "Search symptoms, pruning, rain, photos, varieties..."
                  : "Tìm theo từ khóa: xoăn lá, mùa mưa, ngược sáng, nhãn xuồng..."
              }
              className="min-h-[44px] w-full rounded-xl border border-[#CFC4AE] bg-white pl-9 pr-10 text-base text-[#1F241E] placeholder:text-[#7A7E75] focus:border-[#24613A] focus:outline-none min-[361px]:min-h-[48px] min-[361px]:pl-11"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={isEn ? "Clear search" : "Xóa từ khóa"}
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#525B50] hover:bg-[#F3EDE0]"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {dataset ? (
            <>
              <div className="flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategory("all")}
                  className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-sm font-semibold transition ${
                    category === "all"
                      ? "border-[#24613A] bg-[#24613A] text-white"
                      : "border-[#CFC4AE] bg-white text-[#1F241E] hover:bg-[#F3EDE0]"
                  }`}
                >
                  {isEn
                    ? `All (${dataset.total.toLocaleString("en-US")})`
                    : `Tất cả (${dataset.total.toLocaleString("vi-VN")})`}
                </button>
                {dataset.categories.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`min-h-[38px] shrink-0 rounded-full border px-3.5 text-sm font-semibold transition ${
                        active
                          ? "border-[#24613A] bg-[#24613A] text-white"
                          : "border-[#CFC4AE] bg-white text-[#1F241E] hover:bg-[#F3EDE0]"
                      }`}
                    >
                      {isEn ? cat.labelEn : cat.labelVi}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B50]">
                <span className="font-medium tabular-nums">
                  {isEn
                    ? `Showing ${visibleItems.length.toLocaleString("en-US")} of ${matches.length.toLocaleString("en-US")} matching questions`
                    : `Đang hiện ${visibleItems.length.toLocaleString("vi-VN")} / ${matches.length.toLocaleString("vi-VN")} câu hỏi phù hợp`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadFaqCsv(dataset)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#CFC4AE] bg-[#FBF8F1] px-2.5 text-xs font-semibold text-[#1F241E] transition hover:border-[#24613A] hover:bg-[#E7F1EA]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#24613A]" />
                    <span>{isEn ? "Export CSV" : "Tải CSV (Excel)"}</span>
                  </button>
                  {devModeActive ? (
                    <button
                      type="button"
                      onClick={() => downloadFaqJson(dataset)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#C6D8CB] bg-[#E7F1EA] px-2.5 text-xs font-semibold text-[#1B4B2C] transition hover:border-[#24613A]"
                    >
                      <FileJson className="h-3.5 w-3.5 text-[#24613A]" />
                      <span>JSON</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* List body */}
        <div className="flex-1 overflow-y-auto px-3.5 py-3 min-[361px]:px-4 min-[361px]:py-4 sm:px-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center text-[#525B50]">
              <Loader2 className="h-7 w-7 animate-spin text-[#24613A]" />
              <p className="text-base font-medium">
                {isEn
                  ? "Loading 3,000 bilingual questions..."
                  : "Đang mở ngân hàng 3.000 câu hỏi..."}
              </p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2B9B2] bg-[#FBEAE7] p-6 text-center text-[#7A271C]">
              <AlertTriangle className="h-7 w-7 text-[#A63A2B]" />
              <p className="text-base">{error}</p>
              <button
                type="button"
                onClick={fetchDataset}
                className="min-h-[44px] rounded-xl bg-[#A63A2B] px-5 text-sm font-semibold text-white"
              >
                {isEn ? "Try again" : "Thử lại"}
              </button>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="py-16 text-center text-base text-[#525B50]">
              {isEn
                ? "No matching questions found. Try a shorter keyword."
                : "Chưa thấy câu hỏi khớp từ khóa này. Bà con thử gõ ngắn gọn hơn nhé."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleItems.map((item) => {
                const q = isEn ? item.qEn : item.qVi;
                const a = isEn ? item.aEn : item.aVi;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePick(item)}
                    className="group flex w-full items-start justify-between gap-3 rounded-2xl border border-[#E4DCCB] bg-white p-3.5 text-left transition hover:border-[#24613A] hover:bg-[#E7F1EA]/35 active:scale-[0.995]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-base font-semibold leading-snug text-[#1F241E]">
                        {q}
                      </div>
                      <p className="line-clamp-2 text-sm leading-relaxed text-[#525B50]">
                        {a}
                      </p>
                    </div>
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3EDE0] text-[#24613A] transition group-hover:bg-[#24613A] group-hover:text-white">
                      <Send className="h-4 w-4" />
                    </span>
                  </button>
                );
              })}

              {visibleCount < matches.length ? (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="min-h-[48px] w-full rounded-xl border border-[#CFC4AE] bg-white px-5 text-base font-semibold text-[#24613A] transition hover:border-[#24613A] hover:bg-[#E7F1EA]"
                  >
                    {isEn
                      ? `Load ${Math.min(PAGE_SIZE, matches.length - visibleCount)} more questions`
                      : `Xem thêm ${Math.min(PAGE_SIZE, matches.length - visibleCount)} câu hỏi`}
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
