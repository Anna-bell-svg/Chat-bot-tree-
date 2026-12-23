import {
  STEM_BUCKETS,
  STEM_VARIETY_TRACKS,
  buildStemProgressCsv,
  createEmptyVarietyCounts,
  type StemBucketKey,
  type StemProgressState,
  type StemVarietyCode,
  type StemVarietyCounts,
} from "@/src/shared/stem";

const STEM_PROGRESS_KEY_V2 = "nhan_xanh_stem_varieties_v2";
const LEGACY_STEM_PROGRESS_KEY_V1 = "nhan_xanh_stem_progress_v1";

// Anonymous key-only mapping to migrate any old localStorage records without storing names.
const LEGACY_KEY_TO_VARIETY: Record<string, StemVarietyCode> = {
  m1_hc_1_50: "HC",
  m2_hc_51_100: "HC",
  m3_dp_1_50: "DP",
  m4_dp_51_100: "DP",
  m5_cv_1_50: "CV",
  m6_cv_51_100: "CV",
  m7_mt_all: "MT",
  m8_sn_all: "SN",
  m9_t1_all: "T1",
};

function sanitizeCounts(raw: unknown): StemVarietyCounts {
  const empty = createEmptyVarietyCounts();
  if (!raw || typeof raw !== "object") return empty;
  const obj = raw as Record<string, unknown>;
  for (const b of STEM_BUCKETS) {
    const val = Number(obj[b.key]);
    if (Number.isFinite(val) && val >= 0) {
      empty[b.key] = Math.min(9999, Math.floor(val));
    }
  }
  return empty;
}

function addCounts(
  target: StemVarietyCounts,
  addition: StemVarietyCounts
): StemVarietyCounts {
  const next = createEmptyVarietyCounts();
  for (const b of STEM_BUCKETS) {
    next[b.key] = Math.min(9999, target[b.key] + addition[b.key]);
  }
  return next;
}

export function createInitialStemProgress(): StemProgressState {
  return {
    HC: createEmptyVarietyCounts(),
    DP: createEmptyVarietyCounts(),
    CV: createEmptyVarietyCounts(),
    MT: createEmptyVarietyCounts(),
    SN: createEmptyVarietyCounts(),
    T1: createEmptyVarietyCounts(),
  };
}

export function loadStemProgress(): StemProgressState {
  const fallback = createInitialStemProgress();
  if (typeof window === "undefined") return fallback;
  try {
    const rawV2 = window.localStorage.getItem(STEM_PROGRESS_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Record<string, unknown>;
      if (parsed && typeof parsed === "object") {
        for (const v of STEM_VARIETY_TRACKS) {
          fallback[v.code] = sanitizeCounts(parsed[v.code]);
        }
        return fallback;
      }
    }

    // One-time migration from legacy v1 keys, then delete v1 immediately.
    const rawV1 = window.localStorage.getItem(LEGACY_STEM_PROGRESS_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as Record<string, unknown>;
      if (parsedV1 && typeof parsedV1 === "object") {
        for (const [legacyKey, code] of Object.entries(LEGACY_KEY_TO_VARIETY)) {
          if (parsedV1[legacyKey]) {
            fallback[code] = addCounts(
              fallback[code],
              sanitizeCounts(parsedV1[legacyKey])
            );
          }
        }
      }
      window.localStorage.setItem(
        STEM_PROGRESS_KEY_V2,
        JSON.stringify(fallback)
      );
      window.localStorage.removeItem(LEGACY_STEM_PROGRESS_KEY_V1);
      return fallback;
    }

    return fallback;
  } catch {
    return fallback;
  }
}

export function saveStemProgress(state: StemProgressState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STEM_PROGRESS_KEY_V2, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function updateVarietyBucket(
  state: StemProgressState,
  varietyCode: StemVarietyCode,
  bucket: StemBucketKey,
  delta: number
): StemProgressState {
  const current = state[varietyCode] ?? createEmptyVarietyCounts();
  const nextVal = Math.max(0, Math.min(9999, current[bucket] + delta));
  return {
    ...state,
    [varietyCode]: {
      ...current,
      [bucket]: nextVal,
    },
  };
}

export function getVarietyTotals(counts: StemVarietyCounts): {
  totalK: number;
  totalCr: number;
  totalAll: number;
} {
  const totalK = counts.k_la_non + counts.k_la_banh_te + counts.k_ngon_cay;
  const totalCr = counts.cr_la + counts.cr_choi + counts.cr_toan_cay;
  return { totalK, totalCr, totalAll: totalK + totalCr };
}

export function downloadStemProgressCsv(state: StemProgressState): void {
  const csv = buildStemProgressCsv(state);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "nhan_xanh_tien_do_stem_6_giong.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
