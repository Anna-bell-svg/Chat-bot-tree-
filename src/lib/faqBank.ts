import type { AppLanguage } from "@/src/lib/storage";

export interface FaqCategoryMeta {
  id: string;
  labelVi: string;
  labelEn: string;
  count: number;
  file: string;
}

export interface FaqIndex {
  version: string;
  total: number;
  categories: FaqCategoryMeta[];
}

export interface FaqItem {
  id: string;
  c: string;
  qVi: string;
  qEn: string;
  aVi: string;
  aEn: string;
  kw: string[];
}

export interface FaqShardPayload {
  version: string;
  categoryId: string;
  total: number;
  items: FaqItem[];
}

export interface FaqDataset {
  version: string;
  total: number;
  categories: FaqCategoryMeta[];
  items: FaqItem[];
}

interface IndexedFaqItem {
  item: FaqItem;
  searchVi: string;
  searchEn: string;
  kwJoined: string;
}

let cachedIndexMeta: FaqIndex | null = null;
let indexInflight: Promise<FaqIndex> | null = null;
const shardItemsCache = new Map<string, FaqItem[]>();
const shardIndexCache = new Map<string, IndexedFaqItem[]>();
const shardInflight = new Map<string, Promise<FaqItem[]>>();

let lastOpeningVi = -1;
let lastClosingVi = -1;
let lastOpeningEn = -1;
let lastClosingEn = -1;

const VI_OPENINGS = [
  "Theo kinh nghiệm tôi tổng hợp được:",
  "Tôi xin chia sẻ ngắn gọn thế này nhé:",
  "Về câu hỏi của bạn, tôi gợi ý hướng xem nhanh:",
  "Tôi hiểu băn khoăn của bạn — bạn có thể tham khảo ý này:",
  "Điểm chính tôi muốn nhắc bạn trước tiên là:",
  "Để bạn dễ kiểm tra thực tế ngoài vườn:",
] as const;

const VI_CLOSINGS = [
  "Nếu bạn muốn, cứ kể thêm giống nhãn hoặc gửi ảnh gần hơn để tôi đối chiếu cùng bạn nhé.",
  "Khi có ảnh mới hoặc thấy chồi thay đổi, bạn nhắn lại để tôi hỗ trợ tiếp nhé.",
  "Bạn nhớ theo dõi thêm vài ngày tới; nếu nghi bệnh lan rộng hãy báo cán bộ khuyến nông địa phương nhé.",
  "Nếu bạn thấy dấu hiệu khác thường nào nữa, cứ hỏi tiếp để tôi gợi ý bước an toàn nhé.",
  "Chúc vườn nhãn của bạn luôn khỏe; cần kiểm tra lại bất cứ lúc nào bạn cứ nhắn tôi.",
  "Đừng ngại chia sẻ thêm chi tiết thực tế để tôi điều chỉnh gợi ý sát hơn với vườn của bạn.",
] as const;

const EN_OPENINGS = [
  "Based on our reference notes:",
  "Here is a quick summary for you:",
  "To help you check this easily in the orchard:",
  "A helpful starting point for your question:",
  "The main thing I would look at first is:",
  "Here is what I recommend keeping in mind:",
] as const;

const EN_CLOSINGS = [
  "Feel free to share the variety or a closer photo so I can help check further.",
  "If shoots change over the next few days, let me know and I will gladly help review.",
  "Keep an eye on nearby branches and reach out to local extension staff if symptoms spread.",
  "Let me know if you notice any other unusual marks on the leaves or shoots.",
  "Happy to help anytime you want to compare another photo or note.",
  "Share a bit more field context anytime for a more tailored suggestion.",
] as const;

const CATEGORY_HINTS: Array<{ id: string; terms: string[] }> = [
  {
    id: "chup_anh_sang_loc",
    terms: ["chup", "anh", "mo", "nguoc sang", "flash", "zoom", "net", "khoang cach", "photo", "blur", "camera", "backlit", "glare", "confidence"],
  },
  {
    id: "su_dung_ung_dung",
    terms: ["ung dung", "nhan xanh", "micro", "csv", "json", "mobilenet", "tai", "offline", "dang nhap", "rieng tu", "quyen", "safari", "chrome", "app", "voice", "login", "privacy", "install", "4g"],
  },
  {
    id: "thoi_tiet_mua_vu",
    terms: ["mua", "nang", "suong", "gio", "giong", "han", "am", "dong nuoc", "chuyen mua", "rain", "heat", "fog", "wind", "drought", "humidity", "weather"],
  },
  {
    id: "phan_biet_giong_va_tinh_huong",
    terms: ["xuong", "tieu da bo", "e-do", "ido", "hung yen", "duong phan", "nhan tim", "trong chau", "san thuong", "xen canh", "variety", "potted", "rooftop", "delta"],
  },
  {
    id: "an_toan_khuyen_nong",
    terms: ["thuoc", "lieu", "hoa hoc", "khuyen nong", "bao ve thuc vat", "tram", "hop tac", "an toan", "stem", "chemical", "dose", "spray", "extension", "officer", "safety"],
  },
  {
    id: "xu_ly_ban_dau",
    terms: ["cat", "tia", "don ha", "danh dau", "day", "tieu huy", "ve sinh keo", "dao", "gang tay", "prune", "dispose", "tag", "ribbon", "sanitize", "shears"],
  },
  {
    id: "nguyen_nhan_lay_lan",
    terms: ["lay", "nguyen nhan", "nhen", "long nhung", "con trung", "mat ghep", "cay giong", "hang xom", "spread", "cause", "mite", "insect", "scion", "sapling", "neighbor"],
  },
  {
    id: "phong_ngua_canh_tac",
    terms: ["phong", "ngua", "co dai", "cach ly", "ghi chep", "lich", "thong thoang", "prevent", "weed", "checklist", "isolate", "canopy"],
  },
  {
    id: "cham_soc_giai_doan",
    terms: ["tuoi", "phan", "bon", "re", "thoat nuoc", "phu huu co", "lam bong", "nuoi trai", "thu hoach", "water", "drain", "fertiliz", "root", "mulch", "flower", "fruit", "harvest"],
  },
  {
    id: "nhan_dien",
    terms: ["xoan", "chum", "choi rong", "nhan dien", "vang", "hep", "gion", "bien dang", "trieu chung", "dau hieu", "curl", "bunch", "broom", "symptom", "pale", "narrow", "stall"],
  },
];

export function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function buildIndexedEntries(items: FaqItem[]): IndexedFaqItem[] {
  return items.map((item) => ({
    item,
    searchVi: stripDiacritics(`${item.qVi} ${item.aVi}`),
    searchEn: stripDiacritics(`${item.qEn} ${item.aEn}`),
    kwJoined: item.kw.join(" "),
  }));
}

function pickNonRepeatingIndex(length: number, lastIndex: number): number {
  if (length <= 1) return 0;
  let next = Math.floor(Math.random() * length);
  if (next === lastIndex) {
    next = (next + 1) % length;
  }
  return next;
}

export function formatVariedOfflineAnswer(
  rawAnswer: string,
  language: AppLanguage,
  explicitVariant?: number
): string {
  const cleanBody = rawAnswer.trim();
  if (!cleanBody) return "";

  if (language === "en") {
    const oIdx =
      explicitVariant !== undefined
        ? Math.abs(explicitVariant) % EN_OPENINGS.length
        : pickNonRepeatingIndex(EN_OPENINGS.length, lastOpeningEn);
    const cIdx =
      explicitVariant !== undefined
        ? Math.abs(explicitVariant * 3 + 1) % EN_CLOSINGS.length
        : pickNonRepeatingIndex(EN_CLOSINGS.length, lastClosingEn);
    if (explicitVariant === undefined) {
      lastOpeningEn = oIdx;
      lastClosingEn = cIdx;
    }
    const opening = EN_OPENINGS[oIdx] ?? EN_OPENINGS[0];
    const closing = EN_CLOSINGS[cIdx] ?? EN_CLOSINGS[0];
    return `${opening} ${cleanBody}\n\n${closing}`;
  }

  const oIdx =
    explicitVariant !== undefined
      ? Math.abs(explicitVariant) % VI_OPENINGS.length
      : pickNonRepeatingIndex(VI_OPENINGS.length, lastOpeningVi);
  const cIdx =
    explicitVariant !== undefined
      ? Math.abs(explicitVariant * 3 + 1) % VI_CLOSINGS.length
      : pickNonRepeatingIndex(VI_CLOSINGS.length, lastClosingVi);
  if (explicitVariant === undefined) {
    lastOpeningVi = oIdx;
    lastClosingVi = cIdx;
  }
  const opening = VI_OPENINGS[oIdx] ?? VI_OPENINGS[0];
  const closing = VI_CLOSINGS[cIdx] ?? VI_CLOSINGS[0];
  return `${opening} ${cleanBody}\n\n${closing}`;
}

export async function loadFaqIndex(): Promise<FaqIndex> {
  if (cachedIndexMeta) return cachedIndexMeta;
  if (indexInflight) return indexInflight;

  indexInflight = fetch("/data/faq_10000/index.json")
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as FaqIndex;
      cachedIndexMeta = data;
      return data;
    })
    .finally(() => {
      indexInflight = null;
    });

  return indexInflight;
}

export async function loadFaqShard(categoryId: string): Promise<FaqItem[]> {
  const existing = shardItemsCache.get(categoryId);
  if (existing) return existing;
  const inflight = shardInflight.get(categoryId);
  if (inflight) return inflight;

  const index = await loadFaqIndex();
  const meta = index.categories.find((c) => c.id === categoryId);
  if (!meta) {
    throw new Error(`Unknown FAQ category: ${categoryId}`);
  }

  const promise = fetch(meta.file)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const payload = (await res.json()) as FaqShardPayload;
      const items = Array.isArray(payload.items) ? payload.items : [];
      shardItemsCache.set(categoryId, items);
      shardIndexCache.set(categoryId, buildIndexedEntries(items));
      return items;
    })
    .finally(() => {
      shardInflight.delete(categoryId);
    });

  shardInflight.set(categoryId, promise);
  return promise;
}

export async function loadAllFaqShards(
  onProgress?: (loaded: number, total: number) => void
): Promise<FaqDataset> {
  const index = await loadFaqIndex();
  const totalCats = index.categories.length;
  let loaded = 0;

  const allItems: FaqItem[] = [];
  for (const cat of index.categories) {
    const items = await loadFaqShard(cat.id);
    allItems.push(...items);
    loaded += 1;
    onProgress?.(loaded, totalCats);
  }

  return {
    version: index.version,
    total: index.total,
    categories: index.categories,
    items: allItems,
  };
}

export function getCachedFaqIndex(): FaqIndex | null {
  return cachedIndexMeta;
}

export function getLoadedShardCount(): number {
  return shardItemsCache.size;
}

export function getCachedFaqItems(categoryId?: string): FaqItem[] {
  if (categoryId && categoryId !== "all") {
    return shardItemsCache.get(categoryId) ?? [];
  }
  const merged: FaqItem[] = [];
  for (const items of shardItemsCache.values()) {
    merged.push(...items);
  }
  return merged;
}

export function guessRelevantCategories(query: string, limit = 2): string[] {
  const norm = stripDiacritics(query);
  const scored: Array<{ id: string; score: number }> = [];
  for (const hint of CATEGORY_HINTS) {
    let score = 0;
    for (const term of hint.terms) {
      if (norm.includes(term)) {
        score += term.includes(" ") ? 3 : 1.5;
      }
    }
    if (score > 0) {
      scored.push({ id: hint.id, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const picks = scored.slice(0, limit).map((s) => s.id);
  if (picks.length === 0) {
    return ["nhan_dien", "xu_ly_ban_dau"];
  }
  return picks;
}

function tokenizeQuery(query: string): string[] {
  const stop = new Set([
    "co", "khong", "la", "gi", "cho", "toi", "minh", "ban", "voi", "cua",
    "khi", "thi", "nhu", "the", "nao", "va", "hay", "de",
    "is", "are", "the", "and", "for", "how", "what", "when", "can", "my",
    "to", "of", "in", "you", "your",
  ]);
  return stripDiacritics(query)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !stop.has(tok));
}

function scoreIndexedEntries(
  entries: IndexedFaqItem[],
  query: string,
  language: AppLanguage
): FaqItem[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return entries.map((entry) => entry.item);
  }

  const normalizedQuery = stripDiacritics(trimmed);
  const tokens = tokenizeQuery(trimmed);

  const scored: Array<{ item: FaqItem; score: number }> = [];
  for (const entry of entries) {
    const primary = language === "en" ? entry.searchEn : entry.searchVi;
    const secondary = language === "en" ? entry.searchVi : entry.searchEn;
    let score = 0;

    if (primary.includes(normalizedQuery)) {
      score += 12;
    } else if (secondary.includes(normalizedQuery)) {
      score += 6;
    }

    if (tokens.length > 0) {
      let matched = 0;
      for (const tok of tokens) {
        if (entry.kwJoined.includes(tok)) {
          score += 4;
          matched += 1;
        } else if (primary.includes(tok)) {
          score += 2.5;
          matched += 1;
        } else if (secondary.includes(tok)) {
          score += 1;
          matched += 1;
        }
      }
      if (score === 0) continue;
      if (matched === tokens.length) {
        score += 5;
      }
    } else if (score === 0) {
      continue;
    }

    scored.push({ item: entry.item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.item);
}

export function searchFaqItems(
  dataset: FaqDataset,
  query: string,
  categoryId: string,
  language: AppLanguage
): FaqItem[] {
  if (categoryId && categoryId !== "all") {
    const cached = shardIndexCache.get(categoryId);
    if (cached) {
      return scoreIndexedEntries(cached, query, language);
    }
    const subset = dataset.items.filter((item) => item.c === categoryId);
    return scoreIndexedEntries(buildIndexedEntries(subset), query, language);
  }

  const allCachedShardsLoaded =
    cachedIndexMeta !== null &&
    shardIndexCache.size === cachedIndexMeta.categories.length;
  if (allCachedShardsLoaded) {
    const merged: IndexedFaqItem[] = [];
    for (const entries of shardIndexCache.values()) {
      merged.push(...entries);
    }
    return scoreIndexedEntries(merged, query, language);
  }

  return scoreIndexedEntries(buildIndexedEntries(dataset.items), query, language);
}

export function findBestFaqMatches(
  query: string,
  language: AppLanguage,
  limit = 3
): FaqItem[] {
  const merged: IndexedFaqItem[] = [];
  for (const entries of shardIndexCache.values()) {
    merged.push(...entries);
  }
  if (merged.length === 0) return [];
  return scoreIndexedEntries(merged, query, language).slice(0, limit);
}

export async function findBestFaqMatchesAsync(
  query: string,
  language: AppLanguage,
  limit = 3
): Promise<FaqItem[]> {
  try {
    const candidateIds = guessRelevantCategories(query, 2);
    await Promise.all(candidateIds.map((id) => loadFaqShard(id)));
    return findBestFaqMatches(query, language, limit);
  } catch {
    return findBestFaqMatches(query, language, limit);
  }
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadFaqCsv(dataset: FaqDataset): void {
  const catMap = new Map<string, FaqCategoryMeta>();
  for (const cat of dataset.categories) {
    catMap.set(cat.id, cat);
  }

  const header = [
    "ID",
    "Ma chu de",
    "Chu de (VI)",
    "Topic (EN)",
    "Cau hoi (VI)",
    "Tra loi (VI)",
    "Question (EN)",
    "Answer (EN)",
  ]
    .map(escapeCsvCell)
    .join(",");

  const rows = dataset.items.map((item) => {
    const cat = catMap.get(item.c);
    return [
      item.id,
      item.c,
      cat?.labelVi || item.c,
      cat?.labelEn || item.c,
      item.qVi,
      item.aVi,
      item.qEn,
      item.aEn,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  // Add UTF-8 BOM so Microsoft Excel displays Vietnamese diacritics properly.
  const csv = "\uFEFF" + [header, ...rows].join("\r\n");
  triggerDownload(
    new Blob([csv], { type: "text/csv;charset=utf-8;" }),
    "nhan_xanh_10000_cau_hoi.csv"
  );
}

export function downloadFaqJson(dataset: FaqDataset): void {
  const blob = new Blob([JSON.stringify(dataset, null, 2)], {
    type: "application/json;charset=utf-8;",
  });
  triggerDownload(blob, "nhan_xanh_10000_cau_hoi.json");
}
