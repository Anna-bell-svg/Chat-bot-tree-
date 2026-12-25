import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FileJson,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  Send,
  Shuffle,
  Sparkles,
  X,
} from "lucide-react";
import {
  downloadFaqCsv,
  downloadFaqJson,
  formatVariedOfflineAnswer,
  getCachedFaqItems,
  getLoadedShardCount,
  loadAllFaqShards,
  loadFaqIndex,
  loadFaqShard,
  searchFaqItems,
  type FaqDataset,
  type FaqIndex,
  type FaqItem,
} from "@/src/lib/faqBank";
import type { AppLanguage } from "@/src/lib/storage";
import {
  MILLION_ANGLES,
  MILLION_PARTS,
  MILLION_SEASONS,
  MILLION_SYMPTOMS,
  MILLION_TOPICS,
  MILLION_TOTAL,
  MILLION_VARIETIES,
  generateMillionQaByIndex,
  getFilteredMillionItems,
  pickRandomHardMillionIndex,
  synthesizeHardQuestionAnswer,
  type MillionDimItem,
  type MillionFilters,
  type MillionQaItem,
} from "@/src/shared/millionQa";

interface FaqBankModalProps {
  open: boolean;
  language: AppLanguage;
  devModeActive?: boolean;
  onClose: () => void;
  onSelectQuestion: (question: string, answer: string) => void;
}

type ModalTab = "million" | "base10k";

const BASE_PAGE_SIZE = 30;
const MILLION_PAGE_SIZE = 24;

function DimensionSelect({
  id,
  label,
  value,
  items,
  isEn,
  onChange,
}: {
  id: string;
  label: string;
  value: number | null;
  items: readonly MillionDimItem[];
  isEn: boolean;
  onChange: (next: number | null) => void;
}) {
  return (
    <label htmlFor={id} className="flex min-w-0 flex-col gap-1">
      <span className="truncate text-[11px] font-semibold text-[#525B50]">
        {label}
      </span>
      <select
        id={id}
        value={value === null ? "" : String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(raw === "" ? null : Number(raw));
        }}
        className="h-9 w-full min-w-0 rounded-lg border border-[#CFC4AE] bg-white px-2 text-xs font-medium text-[#1F241E] focus:border-[#24613A] focus:outline-none"
      >
        <option value="">{isEn ? "All (10)" : "Tất cả (10)"}</option>
        {items.map((item, idx) => (
          <option key={item.id} value={String(idx)}>
            {isEn ? item.labelEn : item.labelVi}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FaqBankModal({
  open,
  language,
  devModeActive = false,
  onClose,
  onSelectQuestion,
}: FaqBankModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>("million");

  // --- Tab 1: 1,000,000 combination engine state ---
  const [millionQuery, setMillionQuery] = useState("");
  const [filters, setFilters] = useState<MillionFilters>({});
  const [millionPage, setMillionPage] = useState(0);
  const [randomCard, setRandomCard] = useState<MillionQaItem | null>(null);

  // --- Tab 2: 10,000 curated base bank state ---
  const [indexMeta, setIndexMeta] = useState<FaqIndex | null>(null);
  const [itemsVersion, setItemsVersion] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState<{
    loaded: number;
    total: number;
  } | null>(null);
  const [exporting, setExporting] = useState<"csv" | "json" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("nhan_dien");
  const [visibleCount, setVisibleCount] = useState(BASE_PAGE_SIZE);

  const isEn = language === "en";
  const locale = isEn ? "en-US" : "vi-VN";

  const ensureIndexAndCategory = (targetCategory: string) => {
    setLoading(true);
    setError(null);
    void loadFaqIndex()
      .then(async (idx) => {
        setIndexMeta(idx);
        if (targetCategory === "all") {
          setLoadingProgress({
            loaded: getLoadedShardCount(),
            total: idx.categories.length,
          });
          await loadAllFaqShards((loaded, total) => {
            setLoadingProgress({ loaded, total });
          });
        } else {
          setLoadingProgress(null);
          await loadFaqShard(targetCategory);
        }
        setItemsVersion((v) => v + 1);
        setLoading(false);
        setLoadingProgress(null);
      })
      .catch(() => {
        setError(
          isEn
            ? "Could not load the 10,000 base Q&A bank right now. Please check your connection and try again."
            : "Tôi chưa tải được 10.000 câu hỏi gốc. Bạn kiểm tra mạng rồi thử lại nhé."
        );
        setLoading(false);
        setLoadingProgress(null);
      });
  };

  useEffect(() => {
    if (open && activeTab === "base10k" && !indexMeta && !loading) {
      ensureIndexAndCategory(category);
    }
  }, [open, activeTab, indexMeta, loading, category]);

  useEffect(() => {
    if (!open || activeTab !== "base10k" || !indexMeta) return;
    const isAllLoaded = getLoadedShardCount() === indexMeta.categories.length;
    if (category === "all" && !isAllLoaded) {
      ensureIndexAndCategory("all");
      return;
    }
    if (category !== "all" && getCachedFaqItems(category).length === 0) {
      ensureIndexAndCategory(category);
    }
  }, [open, activeTab, indexMeta, category]);

  useEffect(() => {
    if (!open || activeTab !== "base10k" || !indexMeta) return;
    if (
      query.trim().length > 0 &&
      category === "all" &&
      getLoadedShardCount() < indexMeta.categories.length &&
      !loading
    ) {
      ensureIndexAndCategory("all");
    }
  }, [query, category, open, activeTab, indexMeta, loading]);

  useEffect(() => {
    setVisibleCount(BASE_PAGE_SIZE);
  }, [query, category]);

  useEffect(() => {
    setMillionPage(0);
  }, [filters]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const activeFilterCount = useMemo(
    () =>
      Object.values(filters).filter(
        (v) => v !== undefined && v !== null && v >= 0 && v <= 9
      ).length,
    [filters]
  );

  const millionSlice = useMemo(
    () =>
      getFilteredMillionItems(
        filters,
        millionPage * MILLION_PAGE_SIZE,
        MILLION_PAGE_SIZE
      ),
    [filters, millionPage]
  );

  const totalMillionPages = Math.max(
    1,
    Math.ceil(millionSlice.total / MILLION_PAGE_SIZE)
  );

  const synthesizedPreview = useMemo(() => {
    const trimmed = millionQuery.trim();
    if (!trimmed) return null;
    return synthesizeHardQuestionAnswer(trimmed, language);
  }, [millionQuery, language]);

  const activeDataset = useMemo<FaqDataset | null>(() => {
    if (!indexMeta) return null;
    const items = getCachedFaqItems(category);
    return {
      version: indexMeta.version,
      total: indexMeta.total,
      categories: indexMeta.categories,
      items,
    };
  }, [indexMeta, category, itemsVersion]);

  const matches = useMemo(() => {
    if (!activeDataset) return [];
    return searchFaqItems(activeDataset, query, category, language);
  }, [activeDataset, query, category, language]);

  const visibleItems = useMemo(
    () => matches.slice(0, visibleCount),
    [matches, visibleCount]
  );

  if (!open) return null;

  const updateFilter = (key: keyof MillionFilters, next: number | null) => {
    setRandomCard(null);
    setFilters((prev) => {
      if (next === null) {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      }
      return { ...prev, [key]: next };
    });
  };

  const handleResetFilters = () => {
    setFilters({});
    setMillionQuery("");
    setRandomCard(null);
    setMillionPage(0);
  };

  const handleRandomHardQuestion = () => {
    const idx = pickRandomHardMillionIndex();
    const card = generateMillionQaByIndex(idx);
    setRandomCard(card);
    setMillionQuery("");
  };

  const handlePickMillion = (item: MillionQaItem) => {
    const q = isEn ? item.qEn : item.qVi;
    const a = isEn ? item.aEn : item.aVi;
    onSelectQuestion(q, a);
    onClose();
  };

  const handlePickSynthesized = () => {
    if (!synthesizedPreview) return;
    const q = isEn ? synthesizedPreview.qEn : synthesizedPreview.qVi;
    const a = isEn ? synthesizedPreview.aEn : synthesizedPreview.aVi;
    onSelectQuestion(q, a);
    onClose();
  };

  const handlePickBase = (item: FaqItem) => {
    const q = isEn ? item.qEn : item.qVi;
    const rawA = isEn ? item.aEn : item.aVi;
    onSelectQuestion(q, formatVariedOfflineAnswer(rawA, language));
    onClose();
  };

  const handleExport = async (kind: "csv" | "json") => {
    if (!indexMeta || exporting) return;
    setExporting(kind);
    setError(null);
    try {
      setLoadingProgress({
        loaded: getLoadedShardCount(),
        total: indexMeta.categories.length,
      });
      const fullDataset = await loadAllFaqShards((loaded, total) => {
        setLoadingProgress({ loaded, total });
      });
      setItemsVersion((v) => v + 1);
      if (kind === "csv") {
        downloadFaqCsv(fullDataset);
      } else {
        downloadFaqJson(fullDataset);
      }
    } catch {
      setError(
        isEn
          ? "Could not finish loading all 10 topics for export. Please retry."
          : "Chưa tải đủ 10 chủ đề để xuất tệp. Bạn thử lại nhé."
      );
    } finally {
      setExporting(null);
      setLoadingProgress(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-[#1F241E]/40 p-0 sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label={
        isEn ? "1,000,000 Longan Q&A Library" : "Ngân hàng 1.000.000 câu hỏi"
      }
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pb-safe flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-[#E3E7E2] bg-[#F5F7F5] shadow-2xl sm:h-full sm:max-h-none sm:max-w-xl sm:rounded-none sm:border-l sm:border-t-0 lg:max-w-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-2.5 border-b border-[#E3E7E2] bg-white px-3.5 py-3 min-[361px]:gap-3 min-[361px]:px-4 min-[361px]:py-4 sm:px-5">
          <div className="flex min-w-0 items-start gap-2.5 min-[361px]:gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E7F1EA] text-[#24613A] min-[361px]:h-11 min-[361px]:w-11 min-[361px]:rounded-2xl">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold leading-tight text-[#1F241E] min-[361px]:text-xl sm:text-2xl">
                {isEn
                  ? "1,000,000 Longan Q&A Library"
                  : "Ngân hàng 1.000.000 câu hỏi"}
              </h2>
              <p className="short-hide mt-0.5 text-xs leading-snug text-[#525B50] min-[361px]:text-sm">
                {isEn
                  ? "1M instant offline matrix + 10k curated base notes — zero extra storage bloat."
                  : "Ma trận 1.000.000 tổ hợp siêu nhẹ + 10.000 câu gốc — suy luận câu hỏi khó offline."}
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

        {/* Mode tabs */}
        <div
          role="tablist"
          aria-label={isEn ? "Q&A modes" : "Chế độ ngân hàng câu hỏi"}
          className="grid grid-cols-2 gap-1.5 border-b border-[#E3E7E2] bg-white px-3.5 py-2 sm:px-5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "million"}
            onClick={() => setActiveTab("million")}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition sm:text-sm ${
              activeTab === "million"
                ? "bg-[#24613A] text-white shadow-sm"
                : "bg-[#F0F2F0] text-[#1F241E] hover:bg-[#E7F1EA]"
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {isEn ? "1,000,000 matrix" : "1.000.000 tổ hợp"}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "base10k"}
            onClick={() => setActiveTab("base10k")}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition sm:text-sm ${
              activeTab === "base10k"
                ? "bg-[#24613A] text-white shadow-sm"
                : "bg-[#F0F2F0] text-[#1F241E] hover:bg-[#E7F1EA]"
            }`}
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {isEn ? "10,000 base Q&A" : "10.000 câu gốc"}
            </span>
          </button>
        </div>

        {activeTab === "million" ? (
          <>
            {/* Free-text hard-question input + 6D filter grid */}
            <div className="space-y-2.5 border-b border-[#E3E7E2] bg-white/90 px-3.5 py-2.5 sm:px-5 sm:py-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7366]" />
                <input
                  type="search"
                  value={millionQuery}
                  onChange={(e) => {
                    setMillionQuery(e.target.value);
                    if (randomCard) setRandomCard(null);
                  }}
                  placeholder={
                    isEn
                      ? "Type any tricky/unexpected question (what-if, compare, dose, variety)..."
                      : "Gõ bất kỳ câu hỏi khó/bất ngờ nào (giả định, so sánh, liều thuốc, giống...)"
                  }
                  className="min-h-[44px] w-full rounded-xl border border-[#CFC4AE] bg-white pl-9 pr-10 text-sm text-[#1F241E] placeholder:text-[#7A7E75] focus:border-[#24613A] focus:outline-none sm:text-[15px]"
                />
                {millionQuery ? (
                  <button
                    type="button"
                    onClick={() => setMillionQuery("")}
                    aria-label={isEn ? "Clear query" : "Xóa câu hỏi"}
                    className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#525B50] hover:bg-[#F3EDE0]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>

              {/* 6-dimension matrix controls */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <DimensionSelect
                  id="m-dim-topic"
                  label={isEn ? "Topic" : "Chủ đề"}
                  value={filters.topic ?? null}
                  items={MILLION_TOPICS}
                  isEn={isEn}
                  onChange={(v) => updateFilter("topic", v)}
                />
                <DimensionSelect
                  id="m-dim-variety"
                  label={isEn ? "Variety / setup" : "Giống / vườn"}
                  value={filters.variety ?? null}
                  items={MILLION_VARIETIES}
                  isEn={isEn}
                  onChange={(v) => updateFilter("variety", v)}
                />
                <DimensionSelect
                  id="m-dim-part"
                  label={isEn ? "Plant part" : "Bộ phận"}
                  value={filters.part ?? null}
                  items={MILLION_PARTS}
                  isEn={isEn}
                  onChange={(v) => updateFilter("part", v)}
                />
                <DimensionSelect
                  id="m-dim-symptom"
                  label={isEn ? "Edge symptom" : "Tình trạng khó"}
                  value={filters.symptom ?? null}
                  items={MILLION_SYMPTOMS}
                  isEn={isEn}
                  onChange={(v) => updateFilter("symptom", v)}
                />
                <DimensionSelect
                  id="m-dim-season"
                  label={isEn ? "Weather / season" : "Thời tiết / mùa"}
                  value={filters.season ?? null}
                  items={MILLION_SEASONS}
                  isEn={isEn}
                  onChange={(v) => updateFilter("season", v)}
                />
                <DimensionSelect
                  id="m-dim-angle"
                  label={isEn ? "Question angle" : "Góc hỏi"}
                  value={filters.angle ?? null}
                  items={MILLION_ANGLES}
                  isEn={isEn}
                  onChange={(v) => updateFilter("angle", v)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B50]">
                <span className="font-semibold text-[#1B4B2C] tabular-nums">
                  {isEn
                    ? `${millionSlice.total.toLocaleString(locale)} / ${MILLION_TOTAL.toLocaleString(locale)} combinations`
                    : `${millionSlice.total.toLocaleString(locale)} / ${MILLION_TOTAL.toLocaleString(locale)} tổ hợp`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRandomHardQuestion}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#C6D8CB] bg-[#E7F1EA] px-2.5 text-xs font-semibold text-[#1B4B2C] transition hover:border-[#24613A] hover:bg-[#DCECE1]"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>
                      {isEn ? "Random hard Q" : "Câu khó ngẫu nhiên"}
                    </span>
                  </button>
                  {activeFilterCount > 0 || millionQuery || randomCard ? (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#CFC4AE] bg-white px-2.5 text-xs font-semibold text-[#1F241E] transition hover:bg-[#F3EDE0]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{isEn ? "Clear" : "Xóa lọc"}</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Matrix body */}
            <div className="flex-1 overflow-y-auto px-3.5 py-3 sm:px-5 sm:py-4">
              <div className="space-y-3">
                {/* Live hard-question synthesis card */}
                {synthesizedPreview ? (
                  <div className="rounded-2xl border-2 border-[#24613A] bg-[#E7F1EA]/65 p-3.5 shadow-sm">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4B2C]">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          {isEn
                            ? "Live reasoning for your question"
                            : "Suy luận trực tiếp theo câu hỏi của bạn"}
                        </span>
                      </span>
                      <span className="rounded-md bg-white/85 px-2 py-0.5 text-[11px] font-semibold text-[#24613A]">
                        {isEn
                          ? synthesizedPreview.confidenceLabelEn
                          : synthesizedPreview.confidenceLabelVi}
                      </span>
                    </div>

                    <div className="mb-2 flex flex-wrap gap-1">
                      {(isEn
                        ? synthesizedPreview.tagsEn
                        : synthesizedPreview.tagsVi
                      ).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[#C6D8CB] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#1B4B2C]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#1F241E] sm:text-sm">
                      {isEn ? synthesizedPreview.aEn : synthesizedPreview.aVi}
                    </p>

                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={handlePickSynthesized}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#24613A] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1B4B2C]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>
                          {isEn
                            ? "Send answer to chat"
                            : "Đưa câu trả lời vào chat"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* Spotlight random hard question card */}
                {randomCard ? (
                  <div className="rounded-2xl border-2 border-[#B45309]/50 bg-[#FBF0DF]/70 p-3.5 shadow-sm">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8A3F06]">
                        <Shuffle className="h-3.5 w-3.5" />
                        <span>
                          {isEn ? "Random hard scenario" : "Câu hỏi khó gợi ý"} ·{" "}
                          <span className="font-mono">{randomCard.id}</span>
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={handleRandomHardQuestion}
                        className="text-[11px] font-semibold text-[#8A3F06] underline hover:text-[#5F2C04]"
                      >
                        {isEn ? "Another" : "Đổi câu khác"}
                      </button>
                    </div>
                    <div className="text-sm font-semibold leading-snug text-[#1F241E]">
                      {isEn ? randomCard.qEn : randomCard.qVi}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#3B3328] sm:text-sm">
                      {isEn ? randomCard.aEn : randomCard.aVi}
                    </p>
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handlePickMillion(randomCard)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#8A3F06] px-3.5 text-xs font-semibold text-white transition hover:bg-[#6E3205]"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>
                          {isEn ? "Send to chat" : "Gửi vào cuộc chat"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* Paginated 1M items */}
                <div className="space-y-2">
                  {millionSlice.items.map((item) => {
                    const q = isEn ? item.qEn : item.qVi;
                    const a = isEn ? item.aEn : item.aVi;
                    const tags = isEn ? item.tagsEn : item.tagsVi;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handlePickMillion(item)}
                        className="group flex w-full items-start justify-between gap-3 rounded-2xl border border-[#DCE2DB] bg-white p-3 text-left transition hover:border-[#24613A] hover:bg-[#E7F1EA]/35 active:scale-[0.995]"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#F0F2F0] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#24613A]">
                              {item.id}
                            </span>
                            {tags.slice(0, 4).map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-[#F5F7F5] px-1.5 py-0.5 text-[10px] font-medium text-[#525B50]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                          <div className="text-sm font-semibold leading-snug text-[#1F241E]">
                            {q}
                          </div>
                          <p className="line-clamp-2 text-xs leading-relaxed text-[#525B50]">
                            {a}
                          </p>
                        </div>
                        <span className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F0F2F0] text-[#24613A] transition group-hover:bg-[#24613A] group-hover:text-white">
                          <Send className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Pagination bar */}
                {totalMillionPages > 1 ? (
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      disabled={millionPage === 0}
                      onClick={() => setMillionPage((p) => Math.max(0, p - 1))}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#CFC4AE] bg-white px-3 text-xs font-semibold text-[#1F241E] transition hover:bg-[#E7F1EA] disabled:opacity-45"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span>{isEn ? "Prev" : "Trước"}</span>
                    </button>
                    <span className="text-xs font-semibold text-[#525B50] tabular-nums">
                      {isEn
                        ? `Page ${(millionPage + 1).toLocaleString(locale)} / ${totalMillionPages.toLocaleString(locale)}`
                        : `Trang ${(millionPage + 1).toLocaleString(locale)} / ${totalMillionPages.toLocaleString(locale)}`}
                    </span>
                    <button
                      type="button"
                      disabled={millionPage + 1 >= totalMillionPages}
                      onClick={() =>
                        setMillionPage((p) =>
                          Math.min(totalMillionPages - 1, p + 1)
                        )
                      }
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#CFC4AE] bg-white px-3 text-xs font-semibold text-[#1F241E] transition hover:bg-[#E7F1EA] disabled:opacity-45"
                    >
                      <span>{isEn ? "Next" : "Sau"}</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Tab 2: Original 10,000 curated base bank */}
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

              {indexMeta ? (
                <>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {indexMeta.categories.map((cat) => {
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
                        ? `All (${indexMeta.total.toLocaleString("en-US")})`
                        : `Tất cả (${indexMeta.total.toLocaleString("vi-VN")})`}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525B50]">
                    <span className="font-medium tabular-nums">
                      {loadingProgress
                        ? isEn
                          ? `Loading topics ${loadingProgress.loaded}/${loadingProgress.total}...`
                          : `Đang tải chủ đề ${loadingProgress.loaded}/${loadingProgress.total}...`
                        : isEn
                          ? `Showing ${visibleItems.length.toLocaleString("en-US")} of ${matches.length.toLocaleString("en-US")} matching questions`
                          : `Đang hiện ${visibleItems.length.toLocaleString("vi-VN")} / ${matches.length.toLocaleString("vi-VN")} câu hỏi phù hợp`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={exporting !== null}
                        onClick={() => void handleExport("csv")}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#CFC4AE] bg-[#FBF8F1] px-2.5 text-xs font-semibold text-[#1F241E] transition hover:border-[#24613A] hover:bg-[#E7F1EA] disabled:opacity-60"
                      >
                        {exporting === "csv" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#24613A]" />
                        ) : (
                          <Download className="h-3.5 w-3.5 text-[#24613A]" />
                        )}
                        <span>{isEn ? "Export CSV" : "Tải CSV (Excel)"}</span>
                      </button>
                      {devModeActive ? (
                        <button
                          type="button"
                          disabled={exporting !== null}
                          onClick={() => void handleExport("json")}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#C6D8CB] bg-[#E7F1EA] px-2.5 text-xs font-semibold text-[#1B4B2C] transition hover:border-[#24613A] disabled:opacity-60"
                        >
                          {exporting === "json" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#24613A]" />
                          ) : (
                            <FileJson className="h-3.5 w-3.5 text-[#24613A]" />
                          )}
                          <span>JSON</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <div className="flex-1 overflow-y-auto px-3.5 py-3 min-[361px]:px-4 min-[361px]:py-4 sm:px-6">
              {loading ? (
                <div className="flex flex-col items-center justify-center gap-3 py-16 text-center text-[#525B50]">
                  <Loader2 className="h-7 w-7 animate-spin text-[#24613A]" />
                  <p className="text-base font-medium">
                    {loadingProgress
                      ? isEn
                        ? `Loading topic ${loadingProgress.loaded}/${loadingProgress.total} of 10,000 base Q&A...`
                        : `Đang tải chủ đề ${loadingProgress.loaded}/${loadingProgress.total} trong 10.000 câu gốc...`
                      : isEn
                        ? "Loading topic questions..."
                        : "Đang tải câu hỏi theo chủ đề..."}
                  </p>
                </div>
              ) : error ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#E2B9B2] bg-[#FBEAE7] p-6 text-center text-[#7A271C]">
                  <AlertTriangle className="h-7 w-7 text-[#A63A2B]" />
                  <p className="text-base">{error}</p>
                  <button
                    type="button"
                    onClick={() => ensureIndexAndCategory(category)}
                    className="min-h-[44px] rounded-xl bg-[#A63A2B] px-5 text-sm font-semibold text-white"
                  >
                    {isEn ? "Try again" : "Thử lại"}
                  </button>
                </div>
              ) : visibleItems.length === 0 ? (
                <div className="py-16 text-center text-base text-[#525B50]">
                  {isEn
                    ? "No matching questions found. Try a shorter keyword or switch to the 1,000,000 matrix tab."
                    : "Tôi chưa thấy câu hỏi gốc khớp từ khóa này. Bạn thử gõ ngắn hơn hoặc chuyển sang tab 1.000.000 tổ hợp nhé."}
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
                        onClick={() => handlePickBase(item)}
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
                        onClick={() =>
                          setVisibleCount((prev) => prev + BASE_PAGE_SIZE)
                        }
                        className="min-h-[48px] w-full rounded-xl border border-[#CFC4AE] bg-white px-5 text-base font-semibold text-[#24613A] transition hover:border-[#24613A] hover:bg-[#E7F1EA]"
                      >
                        {isEn
                          ? `Load ${Math.min(BASE_PAGE_SIZE, matches.length - visibleCount)} more questions`
                          : `Xem thêm ${Math.min(BASE_PAGE_SIZE, matches.length - visibleCount)} câu hỏi`}
                      </button>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
