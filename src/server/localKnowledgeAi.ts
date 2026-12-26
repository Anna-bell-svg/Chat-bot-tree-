import { readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { stripDiacritics } from "../shared/textUtils.ts";

export type LocalAiLanguage = "vi" | "en";
export interface LocalFaqRecord {
  id?: string; c?: string; qVi?: string; qEn?: string;
  aVi?: string; aEn?: string; kw?: string[];
}
export interface LocalKnowledgeSource {
  id: string; category: string; question: string; score: number;
}
export interface LocalKnowledgeAnswer {
  answer: string; provider: "local_knowledge"; matched: number;
  sources: LocalKnowledgeSource[]; safetyTriggered: boolean; outOfScope: boolean;
}
export interface LocalKnowledgeOptions {
  language?: LocalAiLanguage;
  dataDir?: string;
  references?: Array<{ q?: string; a?: string }>;
  records?: LocalFaqRecord[];
  maxSources?: number;
}
interface IndexedFaq {
  raw: LocalFaqRecord;
  qVi: string; qEn: string;
  questionTerms: Set<string>;
  keywordTerms: Set<string>;
  answerTerms: Set<string>;
}
interface Corpus {
  records: IndexedFaq[];
  df: Map<string, number>;
  total: number;
}
const cache = new Map<string, Corpus>();
const STOP = new Set(("va la cua cho toi minh ban mot nhung cac co the nao sao gi ai nho thi bi do hay duoc khong rat khi tren duoi tu voi ve can nen se da dang nay kia theo is are the a an and or to of in on for with what how can could would should do does i you my your it this that from as").split(" "));

function norm(s: string): string {
  return stripDiacritics(s).replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function terms(s: string): string[] {
  return norm(s).split(" ").filter((x) => x.length > 1 && !STOP.has(x));
}
function makeCorpus(items: LocalFaqRecord[]): Corpus {
  const records = items.filter((x) => x.qVi || x.qEn).map((raw) => ({
    raw,
    qVi: norm(raw.qVi || ""),
    qEn: norm(raw.qEn || ""),
    questionTerms: new Set([...terms(raw.qVi || ""), ...terms(raw.qEn || "")]),
    keywordTerms: new Set((raw.kw || []).flatMap(terms)),
    answerTerms: new Set([...terms(raw.aVi || ""), ...terms(raw.aEn || "")]),
  }));
  const df = new Map<string, number>();
  for (const item of records) {
    for (const t of new Set([...item.questionTerms, ...item.keywordTerms])) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }
  return { records, df, total: records.length };
}
function loadCorpus(dir: string): Corpus {
  const resolved = resolve(dir);
  const found = cache.get(resolved);
  if (found) return found;
  const index = JSON.parse(readFileSync(join(resolved, "index.json"), "utf8")) as {
    categories?: Array<{ file?: string }>;
  };
  if (!Array.isArray(index.categories) || index.categories.length === 0) {
    throw new Error("FAQ index is missing categories.");
  }
  const all: LocalFaqRecord[] = [];
  for (const item of index.categories) {
    const file = basename(item.file || "");
    if (!file.endsWith(".json") || file === "index.json") continue;
    const payload = JSON.parse(readFileSync(join(resolved, file), "utf8")) as { items?: LocalFaqRecord[] };
    if (Array.isArray(payload.items)) all.push(...payload.items);
  }
  if (!all.length) throw new Error("No local FAQ records found.");
  const corpus = makeCorpus(all);
  cache.set(resolved, corpus);
  return corpus;
}
function safeAnswer(lang: LocalAiLanguage): string {
  return lang === "en"
    ? "I could not find a sufficiently close answer in the Nhãn Xanh knowledge base, so I will not guess. Please ask about longan witches' broom signs, longan care, photo screening, or consult a local agricultural extension officer."
    : "Mình chưa tìm thấy tư liệu đủ sát trong kho tri thức Nhãn Xanh nên không muốn đoán. Bạn có thể hỏi về dấu hiệu chổi rồng trên cây nhãn, chăm sóc vườn, cách chụp ảnh sàng lọc hoặc trao đổi với cán bộ khuyến nông địa phương.";
}
function asksChemicalDose(q: string): boolean {
  const asks = /(bao nhieu|lieu|pha|nong do|ml|gram|g l|ml l|phan tram)/.test(q);
  const chemical = /(thuoc|phun|hoa chat|bao ve thuc vat|pesticide|spray|chemical)/.test(q);
  return asks && chemical;
}
function isLonganTopic(q: string): boolean {
  return /(cay nhan|la nhan|vuon nhan|choi rong|benh choi|longan|nhan long|khuyen nong|la non)/.test(q);
}
function expandQueryTerms(query: string): string[] {
  const expanded = terms(query);
  const q = norm(query);
  // "Who should I contact?" is a common way users ask for extension support
  // without using the exact phrase "cán bộ khuyến nông".
  if (/\\b(ai|nguoi nao|lien he|bao ai|chuyen gia|can bo)\\b/.test(q)) {
    expanded.push("khuyen", "nong", "khuyen nong", "extension", "officer");
  }
  return [...new Set(expanded)];
}

function rank(query: string, item: IndexedFaq, corpus: Corpus): number {
  const q = norm(query);
  const ts = expandQueryTerms(query);
  let score = 0;
  let matched = 0;
  for (const t of ts) {
    const idf = Math.log(1 + (corpus.total + 1) / ((corpus.df.get(t) || 0) + 1));
    let contribution = 0;
    if (item.questionTerms.has(t)) contribution += 2 * idf;
    if (item.keywordTerms.has(t)) contribution += 2.35 * idf;
    if (item.answerTerms.has(t)) contribution += 0.12 * idf;
    if (contribution) matched++;
    score += contribution;
  }
  if (q.length >= 8 && (item.qVi.includes(q) || item.qEn.includes(q))) score += 5;
  if (ts.length) score *= 0.65 + 0.35 * matched / ts.length;
  return score;
}

export function answerLocalKnowledge(query: string, options: LocalKnowledgeOptions = {}): LocalKnowledgeAnswer {
  const language: LocalAiLanguage = options.language === "en" ? "en" : "vi";
  const clean = query.trim().slice(0, 2000);
  if (!clean) return { answer: safeAnswer(language), provider: "local_knowledge", matched: 0, sources: [], safetyTriggered: false, outOfScope: true };
  if (asksChemicalDose(norm(clean))) {
    return {
      answer: language === "en"
        ? "I cannot recommend pesticide doses or mixing ratios. Check the exact product label and local approvals, and ask a local plant-protection or agricultural extension officer before spraying. Do not use an unverified mixture."
        : "Mình không thể đề xuất liều hoặc tỷ lệ pha thuốc bảo vệ thực vật. Bạn cần kiểm tra đúng nhãn sản phẩm và danh mục được phép sử dụng, đồng thời hỏi cán bộ bảo vệ thực vật hoặc khuyến nông địa phương trước khi phun. Không pha trộn thuốc theo truyền miệng.",
      provider: "local_knowledge", matched: 0, sources: [], safetyTriggered: true, outOfScope: false,
    };
  }
  let corpus: Corpus;
  try {
    corpus = options.records ? makeCorpus(options.records) : loadCorpus(options.dataDir || "public/data/faq_10000");
  } catch {
    corpus = makeCorpus([]);
  }
  const refs: LocalFaqRecord[] = (options.references || [])
    .filter((r) => typeof r.q === "string" && typeof r.a === "string")
    .slice(0, 4)
    .map((r, i) => ({
      id: "chat-reference-" + (i + 1), c: "chat-reference",
      qVi: language === "vi" ? r.q : "", qEn: language === "en" ? r.q : "",
      aVi: language === "vi" ? r.a : "", aEn: language === "en" ? r.a : "",
    }));
  if (refs.length) corpus = makeCorpus([...corpus.records.map((r) => r.raw), ...refs]);
  const queryTerms = expandQueryTerms(clean);
  if (!queryTerms.length || !corpus.total || !isLonganTopic(norm(clean))) {
    return { answer: safeAnswer(language), provider: "local_knowledge", matched: 0, sources: [], safetyTriggered: false, outOfScope: true };
  }
  const ranked = corpus.records
    .map((record) => ({ record, score: rank(clean, record, corpus) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const best = ranked[0];
  const minimum = queryTerms.length <= 2 ? 1.45 : 1.8;
  if (!best || best.score < minimum) {
    return { answer: safeAnswer(language), provider: "local_knowledge", matched: 0, sources: [], safetyTriggered: false, outOfScope: true };
  }
  const raw = best.record.raw;
  const answer = (language === "en" ? raw.aEn : raw.aVi) || raw.aVi || raw.aEn || "";
  if (!answer.trim()) {
    return { answer: safeAnswer(language), provider: "local_knowledge", matched: 0, sources: [], safetyTriggered: false, outOfScope: true };
  }
  const sources = ranked
    .filter((x, i) => i === 0 || (i < (options.maxSources || 3) && x.score >= best.score * 0.62))
    .slice(0, Math.max(1, Math.min(options.maxSources || 3, 5)))
    .map((x) => ({
      id: x.record.raw.id || "faq-reference",
      category: x.record.raw.c || "faq",
      question: (language === "en" ? x.record.raw.qEn : x.record.raw.qVi) || x.record.raw.qVi || x.record.raw.qEn || "",
      score: Math.round(x.score / best.score * 100) / 100,
    }));
  const safetyNote = /(choi rong|witches broom|trieu chung|dau hieu|xoan|nhan nheo|chom choi|la non)/.test(norm(clean))
    ? language === "en"
      ? "This is preliminary screening information, not an official diagnosis. Ask a local agricultural extension officer to inspect repeated or unusual symptoms."
      : "Đây chỉ là thông tin sàng lọc ban đầu, không phải chẩn đoán chính thức. Hãy nhờ cán bộ khuyến nông địa phương kiểm tra nếu dấu hiệu bất thường lặp lại."
    : "";
  return {
    answer: [answer.trim(), safetyNote].filter(Boolean).join("\n\n"),
    provider: "local_knowledge",
    matched: sources.length,
    sources,
    safetyTriggered: false,
    outOfScope: false,
  };
}
