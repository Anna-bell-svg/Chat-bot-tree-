import type { AppLanguage } from "@/src/lib/storage";

export interface FaqCategory {
  id: string;
  labelVi: string;
  labelEn: string;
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

export interface FaqDataset {
  version: string;
  total: number;
  categories: FaqCategory[];
  items: FaqItem[];
}

interface IndexedFaqItem {
  item: FaqItem;
  searchVi: string;
  searchEn: string;
  kwJoined: string;
}

let cachedDataset: FaqDataset | null = null;
let cachedIndex: IndexedFaqItem[] | null = null;
let inflightPromise: Promise<FaqDataset> | null = null;

export function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export async function loadFaqDataset(): Promise<FaqDataset> {
  if (cachedDataset) return cachedDataset;
  if (inflightPromise) return inflightPromise;

  inflightPromise = fetch("/data/faq_3000.json")
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as FaqDataset;
      cachedDataset = data;
      cachedIndex = data.items.map((item) => ({
        item,
        searchVi: stripDiacritics(`${item.qVi} ${item.aVi}`),
        searchEn: stripDiacritics(`${item.qEn} ${item.aEn}`),
        kwJoined: item.kw.join(" "),
      }));
      return data;
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function getCachedFaqDataset(): FaqDataset | null {
  return cachedDataset;
}

function tokenizeQuery(query: string): string[] {
  const stop = new Set([
    "co",
    "khong",
    "la",
    "gi",
    "cho",
    "toi",
    "minh",
    "voi",
    "cua",
    "khi",
    "thi",
    "nhu",
    "the",
    "nao",
    "va",
    "hay",
    "de",
    "is",
    "are",
    "the",
    "and",
    "for",
    "how",
    "what",
    "when",
    "can",
    "my",
    "to",
    "of",
    "in",
  ]);
  return stripDiacritics(query)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !stop.has(tok));
}

export function searchFaqItems(
  dataset: FaqDataset,
  query: string,
  categoryId: string,
  language: AppLanguage
): FaqItem[] {
  const trimmed = query.trim();
  const baseIndex =
    cachedIndex && cachedIndex.length === dataset.items.length
      ? cachedIndex
      : dataset.items.map((item) => ({
          item,
          searchVi: stripDiacritics(`${item.qVi} ${item.aVi}`),
          searchEn: stripDiacritics(`${item.qEn} ${item.aEn}`),
          kwJoined: item.kw.join(" "),
        }));

  const filtered =
    categoryId && categoryId !== "all"
      ? baseIndex.filter((entry) => entry.item.c === categoryId)
      : baseIndex;

  if (!trimmed) {
    return filtered.map((entry) => entry.item);
  }

  const normalizedQuery = stripDiacritics(trimmed);
  const tokens = tokenizeQuery(trimmed);

  const scored: Array<{ item: FaqItem; score: number }> = [];
  for (const entry of filtered) {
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

export function findBestFaqMatches(
  query: string,
  language: AppLanguage,
  limit = 3
): FaqItem[] {
  if (!cachedDataset) return [];
  return searchFaqItems(cachedDataset, query, "all", language).slice(0, limit);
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
  const catMap = new Map<string, FaqCategory>();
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
    "nhan_xanh_3000_cau_hoi.csv"
  );
}

export function downloadFaqJson(dataset: FaqDataset): void {
  const blob = new Blob([JSON.stringify(dataset, null, 2)], {
    type: "application/json;charset=utf-8;",
  });
  triggerDownload(blob, "nhan_xanh_3000_cau_hoi.json");
}
