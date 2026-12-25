import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import {
  ACTIVE_CLASSES,
  buildHistoryCsv,
  decideStatus,
  evaluateFollowUp,
  formatPercent,
  getClassName,
  parseStemFilename,
  type ActiveClassKey,
  type ScanResult,
} from "../src/shared/longan.ts";
import {
  MAX_ANALYZE_CHAT_CONTEXT,
  MAX_CHAT_SNIPPET_CHARS,
  normalizeAndVerifyProbs,
  validateAnalyzeRequest,
  verifyScreeningInvariant,
} from "../src/shared/contracts.ts";
import {
  formatVariedOfflineAnswer,
  type FaqIndex,
  type FaqShardPayload,
} from "../src/lib/faqBank.ts";
import {
  compactMessagesForStorage,
  deriveThreadTitle,
  detectDeviceLanguage,
} from "../src/lib/storage.ts";
import {
  STEM_VARIETY_TRACKS,
  buildStemProgressCsv,
  buildStemPromptReference,
  compareStemFilenameWithVision,
  createEmptyVarietyCounts,
  findVarietyTrack,
  type StemProgressState,
} from "../src/shared/stem.ts";
import {
  assignStratifiedSplits,
  buildTrainingManifestCsv,
  classifyAnomalyFlags,
  computeConfusionAndMetrics,
  inferClassFromPath,
} from "../src/shared/training.ts";
import {
  MILLION_TOTAL,
  decodeMillionIndex,
  encodeMillionCoords,
  formatMillionId,
  generateMillionQaByIndex,
  getFilteredMillionItems,
  pickRandomHardMillionIndex,
  synthesizeHardQuestionAnswer,
} from "../src/shared/millionQa.ts";

// Deterministic PRNG (Mulberry32) so property-style invariant tests are 100% reproducible.
function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeScan(overrides: Partial<ScanResult> = {}): ScanResult {
  return {
    id: "scan_test",
    createdAt: "2026-12-22T00:00:00.000Z",
    imageThumb: "",
    fileName: "DP_K_LA_0001.jpg",
    label: "choi_rong",
    name: "Nghi bệnh chổi rồng",
    confidence: 0.55,
    status: "uncertain",
    message: "",
    observations: [],
    top3: [],
    probs: {
      choi_rong: 0.55,
      healthy: 0.35,
      khong_phai_la_nhan: 0.1,
    },
    ...overrides,
  };
}

test("parseStemFilename accepts valid STEM filenames and flags warnings accurately", () => {
  const validHealthy = parseStemFilename("DP_K_LA_0025.jpg");
  assert.equal(validHealthy.valid, true);
  assert.equal(validHealthy.varietyCode, "DP");
  assert.equal(validHealthy.conditionCode, "K");
  assert.equal(validHealthy.partCode, "LA");
  assert.equal(validHealthy.warnings.length, 0);

  const validUpperExt = parseStemFilename("HC_CR_CH_0055.JPG");
  assert.equal(validUpperExt.valid, true);
  assert.equal(validUpperExt.conditionCode, "CR");
  assert.equal(validUpperExt.partCode, "CH");
  assert.ok(validUpperExt.warnings.some((w) => w.includes("CH")));

  const sttMismatch = parseStemFilename("HC_K_LA_0088.jpg");
  assert.equal(sttMismatch.valid, true);
  assert.ok(sttMismatch.warnings.some((w) => w.includes("0051–0100")));

  const invalid = parseStemFilename("anh_chup_vuon.jpg");
  assert.equal(invalid.valid, false);
  assert.ok(invalid.reason);
});

test("decideStatus enforces reject class and dynamic confidence threshold", () => {
  assert.equal(decideStatus("khong_phai_la_nhan", 0.99, 0.7).status, "not_leaf");
  assert.equal(decideStatus("healthy", 0.69, 0.7).status, "uncertain");
  assert.equal(decideStatus("healthy", 0.7, 0.7).status, "ok");
  assert.equal(decideStatus("choi_rong", 0.75, 0.8).status, "uncertain");
  assert.equal(decideStatus("choi_rong", 0.82, 0.8).status, "ok");
});

test("evaluateFollowUp updates Bayesian posteriors and escalates safely", () => {
  const otherSymptoms = evaluateFollowUp(
    makeScan(),
    { trieu_chung_khac: "yes" },
    0.7
  );
  assert.equal(otherSymptoms.action, "escalate");

  const suspectUnreviewed = evaluateFollowUp(
    makeScan(),
    { la_non_chum: "yes", choi_bien_dang: "yes", da_kiem_tra: "no" },
    0.7
  );
  assert.equal(suspectUnreviewed.topLabel, "choi_rong");
  assert.equal(suspectUnreviewed.action, "escalate");
  assert.ok(suspectUnreviewed.topProbability > 0.9);

  const healthyStrong = evaluateFollowUp(
    makeScan({
      label: "healthy",
      confidence: 0.62,
      probs: { choi_rong: 0.25, healthy: 0.62, khong_phai_la_nhan: 0.13 },
    }),
    { la_non_chum: "no", choi_bien_dang: "no", trieu_chung_khac: "no" },
    0.7
  );
  assert.equal(healthyStrong.topLabel, "healthy");
  assert.equal(healthyStrong.action, "conclude");

  const notLeaf = evaluateFollowUp(
    makeScan({
      label: "khong_phai_la_nhan",
      confidence: 0.85,
      probs: { choi_rong: 0.05, healthy: 0.1, khong_phai_la_nhan: 0.85 },
    }),
    {},
    0.7
  );
  assert.equal(notLeaf.action, "request_photo");
});

test("formatPercent, getClassName, and buildHistoryCsv behave cleanly", () => {
  assert.equal(formatPercent(-0.2), "0%");
  assert.equal(formatPercent(0.736), "74%");
  assert.equal(formatPercent(1.5), "100%");
  assert.equal(getClassName("healthy"), "Lá khỏe mạnh");

  const csv = buildHistoryCsv(
    [makeScan({ fileName: 'DP_K_LA_0001,"test".jpg' })],
    0.7
  );
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"DP_K_LA_0001,""test"".jpg"'));
  assert.ok(!csv.includes("khuyên"));
});

test("requires contract validateAnalyzeRequest enforces format, bounds, and context caps", () => {
  const validB64 = Buffer.alloc(128, 7).toString("base64");

  const badMime = validateAnalyzeRequest({
    mimeType: "image/svg+xml",
    data: validB64,
    language: "vi",
  });
  assert.equal(badMime.ok, false);
  if (!badMime.ok) assert.equal(badMime.error.status, 400);

  const emptyImg = validateAnalyzeRequest({
    mimeType: "image/jpeg",
    data: "tiny",
    language: "en",
  });
  assert.equal(emptyImg.ok, false);
  if (!emptyImg.ok) {
    assert.equal(emptyImg.error.status, 400);
    assert.ok(emptyImg.error.message.includes("Image"));
  }

  const chatList = Array.from({ length: 20 }, (_, i) => ({
    role: i % 2 === 0 ? "user" : "assistant",
    text: "x".repeat(600),
  }));
  const valid = validateAnalyzeRequest({
    mimeType: "image/jpeg",
    data: `data:image/jpeg;base64,${validB64}`,
    threshold: 99,
    language: "vi",
    chatContext: chatList,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.threshold, 0.7);
    assert.equal(valid.value.chatContext.length, MAX_ANALYZE_CHAT_CONTEXT);
    assert.ok(
      valid.value.chatContext.every(
        (m) => m.text.length <= MAX_CHAT_SNIPPET_CHARS
      )
    );
  }
});

test("ensures invariant verifier catches invalid screening outputs", () => {
  const goodProbs = { choi_rong: 0.1, healthy: 0.85, khong_phai_la_nhan: 0.05 };
  assert.equal(
    verifyScreeningInvariant({
      label: "healthy",
      confidence: 0.85,
      status: "ok",
      probs: goodProbs,
      threshold: 0.7,
    }).ok,
    true
  );

  // Reject class MUST map to not_leaf
  assert.equal(
    verifyScreeningInvariant({
      label: "khong_phai_la_nhan",
      confidence: 0.85,
      status: "ok",
      probs: { choi_rong: 0.05, healthy: 0.1, khong_phai_la_nhan: 0.85 },
      threshold: 0.7,
    }).ok,
    false
  );

  // Low-confidence non-reject MUST map to uncertain
  assert.equal(
    verifyScreeningInvariant({
      label: "choi_rong",
      confidence: 0.62,
      status: "ok",
      probs: { choi_rong: 0.62, healthy: 0.28, khong_phai_la_nhan: 0.1 },
      threshold: 0.7,
    }).ok,
    false
  );

  // NaN or broken sum MUST fail
  assert.equal(
    verifyScreeningInvariant({
      label: "healthy",
      confidence: Number.NaN,
      status: "ok",
      probs: { choi_rong: 0.1, healthy: Number.NaN, khong_phai_la_nhan: 0.1 },
      threshold: 0.7,
    }).ok,
    false
  );
});

test("property invariant: normalizeAndVerifyProbs + decideStatus hold over 300 seeded cases", () => {
  const rng = makeRng(20261222);
  const weirdValues = [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    -5,
    0,
  ];

  for (let i = 0; i < 300; i += 1) {
    const pick = () =>
      rng() < 0.2
        ? weirdValues[Math.floor(rng() * weirdValues.length)]
        : rng() * 10;
    const fallbackLabel: ActiveClassKey =
      ACTIVE_CLASSES[Math.floor(rng() * ACTIVE_CLASSES.length)] ?? "healthy";
    const rawConf = rng() < 0.15 ? Number.NaN : rng() * 1.4 - 0.2;
    const threshold = 0.5 + rng() * 0.45;

    const probs = normalizeAndVerifyProbs(
      {
        choi_rong: pick(),
        healthy: pick(),
        khong_phai_la_nhan: pick(),
      },
      fallbackLabel,
      rawConf
    );

    const sum = probs.choi_rong + probs.healthy + probs.khong_phai_la_nhan;
    assert.ok(Math.abs(sum - 1) <= 0.005, `case ${i}: bad sum ${sum}`);
    for (const k of ACTIVE_CLASSES) {
      assert.ok(Number.isFinite(probs[k]) && probs[k] >= 0 && probs[k] <= 1);
    }

    const sorted = ACTIVE_CLASSES.map((k) => ({ k, p: probs[k] })).sort(
      (a, b) => b.p - a.p
    );
    const primary = sorted[0];
    assert.ok(primary);

    const decision = decideStatus(primary.k, primary.p, threshold);
    const check = verifyScreeningInvariant({
      label: primary.k,
      confidence: primary.p,
      status: decision.status,
      probs,
      threshold,
    });
    assert.equal(
      check.ok,
      true,
      `case ${i} failed invariant: ${!check.ok ? check.error.message : ""}`
    );
  }
});

test("sharded FAQ bank has 10,000 unique items across 10 topics with tôi–bạn voice and zero typos", () => {
  const faqDir = path.resolve("public/data/faq_10000");
  const indexPath = path.join(faqDir, "index.json");
  assert.ok(fs.existsSync(indexPath), "faq_10000/index.json must exist");

  const indexData = JSON.parse(fs.readFileSync(indexPath, "utf8")) as FaqIndex;
  assert.equal(indexData.total, 10000);
  assert.equal(indexData.categories.length, 10);

  const seenIds = new Set<string>();
  const forbiddenPronoun = /bà con/i;
  const forbiddenTypo = /\bkhuyên\b/i;

  for (const cat of indexData.categories) {
    assert.equal(cat.count, 1000, `category ${cat.id} must have 1000 items`);
    const shardFile = path.join(faqDir, `${cat.id}.json`);
    assert.ok(fs.existsSync(shardFile), `missing shard ${shardFile}`);
    const shard = JSON.parse(
      fs.readFileSync(shardFile, "utf8")
    ) as FaqShardPayload;
    assert.equal(shard.items.length, 1000);
    for (const item of shard.items) {
      assert.ok(!seenIds.has(item.id), `duplicate id ${item.id}`);
      seenIds.add(item.id);
      assert.equal(item.c, cat.id);
      assert.ok(!forbiddenPronoun.test(item.qVi) && !forbiddenPronoun.test(item.aVi), `found 'bà con' in ${item.id}`);
      assert.ok(!forbiddenTypo.test(item.qVi) && !forbiddenTypo.test(item.aVi), `found 'khuyên' in ${item.id}`);
    }
  }
  assert.equal(seenIds.size, 10000);
});

test("formatVariedOfflineAnswer rotates openings/closings while keeping core advice and tôi–bạn voice", () => {
  const coreVi = "Bạn nên đánh dấu cây và báo cán bộ khuyến nông địa phương.";
  const variantsVi = new Set([
    formatVariedOfflineAnswer(coreVi, "vi", 0),
    formatVariedOfflineAnswer(coreVi, "vi", 1),
    formatVariedOfflineAnswer(coreVi, "vi", 2),
  ]);
  assert.equal(variantsVi.size, 3);
  for (const v of variantsVi) {
    assert.ok(v.includes(coreVi));
    assert.ok(!/bà con/i.test(v));
    assert.ok(!/\bkhuyên\b/i.test(v));
  }

  const coreEn = "Mark the tree and consult a local extension officer.";
  const randomA = formatVariedOfflineAnswer(coreEn, "en");
  const randomB = formatVariedOfflineAnswer(coreEn, "en");
  assert.notEqual(randomA, randomB);
  assert.ok(randomA.includes(coreEn) && randomB.includes(coreEn));
});

test("chat thread helpers derive clean titles and preserve hasPhoto metadata without base64 bloat", () => {
  assert.equal(deriveThreadTitle([], "vi"), "Cuộc trò chuyện mới");
  assert.equal(deriveThreadTitle([], "en"), "New conversation");
  assert.equal(
    deriveThreadTitle(
      [
        { role: "assistant", text: "Xin chào" },
        {
          role: "user",
          text: "  Lá non nhãn nhà tôi bị xoăn và chụm lại thành chùm nhỏ ở đầu đọt  ",
        },
      ],
      "vi"
    ),
    "Lá non nhãn nhà tôi bị xoăn và chụm lại…"
  );

  const compacted = compactMessagesForStorage([
    {
      id: "m1",
      role: "user",
      text: "Kiểm tra ảnh lá nhãn",
      createdAt: "2026-12-23T00:00:00.000Z",
      imageThumb: "data:image/jpeg;base64,ABC",
    },
    {
      id: "m2",
      role: "assistant",
      text: "Đang sàng lọc...",
      createdAt: "2026-12-23T00:00:01.000Z",
      scanLoading: true,
    },
    {
      id: "m3",
      role: "assistant",
      text: "Lỗi mạng",
      createdAt: "2026-12-23T00:00:02.000Z",
      scanError: "network",
    },
    {
      id: "m4",
      role: "assistant",
      text: "Tôi khuyến nghị bạn cắt bỏ",
      createdAt: "2026-12-23T00:00:03.000Z",
      fromOfflineFaq: true,
    },
  ]);

  assert.equal(compacted.length, 2);
  assert.equal(compacted[0]?.hasPhoto, true);
  assert.equal("imageThumb" in (compacted[0] ?? {}), false);
  assert.equal(compacted[1]?.fromOfflineFaq, true);
});

test("anonymous 6-variety STEM table tracks HC, DP, CV, MT, SN, T1 with zero personal names", () => {
  assert.equal(STEM_VARIETY_TRACKS.length, 6);
  const codes = STEM_VARIETY_TRACKS.map((v) => v.code);
  assert.deepEqual(codes, ["HC", "DP", "CV", "MT", "SN", "T1"]);

  assert.equal(findVarietyTrack("HC")?.name, "Hương chi");
  assert.equal(findVarietyTrack("DP")?.name, "Đường phèn");
  assert.equal(findVarietyTrack("CV")?.name, "Cùi vân / cùi cổ");
  assert.equal(findVarietyTrack("MT")?.name, "Miền thiết");
  assert.equal(findVarietyTrack("SN")?.name, "Siêu ngọt");
  assert.equal(findVarietyTrack("T1")?.name, "Nhãn T1");

  const progress: StemProgressState = {
    HC: { ...createEmptyVarietyCounts(), k_la_non: 5, k_la_banh_te: 4, k_ngon_cay: 2 },
    DP: createEmptyVarietyCounts(),
    CV: createEmptyVarietyCounts(),
    MT: createEmptyVarietyCounts(),
    SN: createEmptyVarietyCounts(),
    T1: createEmptyVarietyCounts(),
  };

  const csv = buildStemProgressCsv(progress);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("HC,Hương chi,5,4,2,11,0,0,0,0,11"));
  assert.ok(!/\bkhuyên\b/i.test(csv));

  const promptRef = buildStemPromptReference("vi");
  assert.ok(promptRef.includes("HC_CR_HO_0001.jpg"));
  assert.ok(promptRef.includes("DP_K_LA_0025.jpg"));
  assert.ok(!/bà con/i.test(promptRef));
  assert.ok(!/9 thành viên/i.test(promptRef));

  const forbiddenNames = [
    "Lương Trí Thức",
    "Trần Đại An",
    "Bùi Đức Lương",
    "Trần Quốc",
    "Vũ Ngọc Bảo Châu",
    "Bùi Quang Dương",
    "Trấn Hoàng Việt Anh",
    "Đoàn Việt Cường",
    "Lưu Tuân Minh",
  ];
  for (const name of forbiddenNames) {
    assert.ok(!csv.includes(name), `CSV leaked name ${name}`);
    assert.ok(!promptRef.includes(name), `Prompt ref leaked name ${name}`);
  }
});

test("compareStemFilenameWithVision detects matches, mismatches, and suggests standard names", () => {
  const matched = compareStemFilenameWithVision({
    fileName: "DP_K_LA_0025.jpg",
    predictedLabel: "healthy",
    stemVisual: {
      detectedPart: "LA",
      leafAge: "la_banh_te",
      note: "Lá xanh đều ở giữa cành.",
    },
    language: "vi",
  });
  assert.equal(matched.status, "match");
  assert.equal(matched.varietyTrack?.code, "DP");
  assert.equal(matched.suggestedBucket, "k_la_banh_te");
  assert.equal(matched.mismatches.length, 0);

  const mismatched = compareStemFilenameWithVision({
    fileName: "DP_K_LA_0025.jpg",
    predictedLabel: "choi_rong",
    stemVisual: {
      detectedPart: "HO",
      leafAge: "khong_ap_dung",
      note: "Thấy rõ chùm hoa nhãn.",
    },
    language: "vi",
  });
  assert.equal(mismatched.status, "mismatch");
  assert.equal(mismatched.conditionMatch, false);
  assert.equal(mismatched.partMatch, false);
  assert.equal(mismatched.mismatches.length, 2);

  const unnamed = compareStemFilenameWithVision({
    fileName: "nhan_xanh_123.jpg",
    predictedLabel: "choi_rong",
    stemVisual: {
      detectedPart: "CH",
      leafAge: "la_non",
      note: "Chồi non xoăn thành chùm.",
    },
    language: "vi",
  });
  assert.equal(unnamed.status, "unnamed");
  assert.equal(unnamed.suggestedFilename, "HC_CR_CH_0051.jpg");
  assert.equal(unnamed.suggestedBucket, "cr_choi");
});

test("bulk training helpers infer classes, split deterministically, compute confusion matrix, and flag anomalies", () => {
  const fromFolderCr = inferClassFromPath("dataset/choi_rong/img_01.jpg", "healthy");
  assert.equal(fromFolderCr.label, "choi_rong");
  assert.equal(fromFolderCr.labelSource, "folder");

  const fromFolderNotLeaf = inferClassFromPath(
    "export/khong_phai_la_nhan/fruit_02.png",
    "healthy"
  );
  assert.equal(fromFolderNotLeaf.label, "khong_phai_la_nhan");

  const fromStem = inferClassFromPath("unlabeled/MT_CR_CH_0058.jpg", "healthy");
  assert.equal(fromStem.label, "choi_rong");
  assert.equal(fromStem.labelSource, "stem");
  assert.equal(fromStem.varietyCode, "MT");

  const items = [
    ...Array.from({ length: 10 }, () => ({ label: "choi_rong" as const })),
    ...Array.from({ length: 10 }, () => ({ label: "healthy" as const })),
    ...Array.from({ length: 10 }, () => ({ label: "khong_phai_la_nhan" as const })),
  ];
  const split = assignStratifiedSplits(items, 0.2, 42);
  assert.equal(split.filter((i) => i.split === "val").length, 6);
  assert.equal(split.filter((i) => i.split === "train").length, 24);

  const confusion = computeConfusionAndMetrics([
    { actual: "choi_rong", predicted: "choi_rong" },
    { actual: "healthy", predicted: "healthy" },
    { actual: "healthy", predicted: "choi_rong" },
    { actual: "khong_phai_la_nhan", predicted: "khong_phai_la_nhan" },
  ]);
  assert.equal(confusion.total, 4);
  assert.equal(confusion.correct, 3);
  assert.equal(confusion.accuracy, 0.75);

  const noiseFlag = classifyAnomalyFlags({
    fileName: "DP_K_LA_0025.jpg",
    label: "healthy",
    predictedLabel: "choi_rong",
    confidence: 0.91,
    threshold: 0.7,
  });
  assert.ok(noiseFlag.flags.includes("suspected_label_noise"));
  assert.ok(noiseFlag.flags.includes("wrong_prediction"));
  assert.ok(noiseFlag.flags.includes("stem_mismatch"));
  assert.equal(noiseFlag.priority, 4);

  const csv = buildTrainingManifestCsv([
    {
      id: "t1",
      fileName: "DP_K_LA_0025.jpg",
      relativePath: "images/healthy/DP_K_LA_0025.jpg",
      contentHash: "abc123",
      sizeBytes: 12000,
      label: "healthy",
      originalLabel: "healthy",
      split: "val",
      labelSource: "stem",
      varietyCode: "DP",
      partCode: "LA",
      stemValid: true,
      reviewStatus: "pending",
      createdAt: "2026-12-23T00:00:00.000Z",
      updatedAt: "2026-12-23T00:00:00.000Z",
    },
  ]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes("DP_K_LA_0025.jpg"));
});

test("detectDeviceLanguage picks vi or en when supported and defaults other locales to en", () => {
  assert.equal(detectDeviceLanguage(["vi"]), "vi");
  assert.equal(detectDeviceLanguage(["vi-VN", "en-US"]), "vi");
  assert.equal(detectDeviceLanguage(["VI_vn"]), "vi");
  assert.equal(detectDeviceLanguage(["en"]), "en");
  assert.equal(detectDeviceLanguage(["en-GB", "vi-VN"]), "en");
  assert.equal(detectDeviceLanguage(["ja-JP"]), "en");
  assert.equal(detectDeviceLanguage(["fr-FR", "vi-VN"]), "en");
  assert.equal(detectDeviceLanguage(["zh-CN"]), "en");
  assert.equal(detectDeviceLanguage([]), "en");
});

test("million Q&A matrix provides 1,000,000 unique bijective coordinates, fast pagination, and clean tôi–bạn safety copy", () => {
  assert.equal(MILLION_TOTAL, 1_000_000);
  assert.equal(formatMillionId(0), "#0000001");
  assert.equal(formatMillionId(999_999), "#1000000");

  // Boundary + seeded random bijection round-trips
  const samples = [0, 1, 9, 10, 99_999, 123_456, 543_210, 999_999];
  const rng = makeRng(20261224);
  for (let i = 0; i < 120; i += 1) {
    samples.push(Math.floor(rng() * MILLION_TOTAL));
  }
  for (const idx of samples) {
    const coords = decodeMillionIndex(idx);
    assert.equal(encodeMillionCoords(coords), idx);
  }

  // Exact filtered counts and zero duplicate IDs in page slice
  const allSlice = getFilteredMillionItems({}, 0, 24);
  assert.equal(allSlice.total, 1_000_000);
  assert.equal(allSlice.items.length, 24);
  assert.equal(new Set(allSlice.items.map((x) => x.id)).size, 24);

  const oneDimSlice = getFilteredMillionItems({ topic: 3 }, 100, 20);
  assert.equal(oneDimSlice.total, 100_000);
  assert.equal(oneDimSlice.items.length, 20);
  assert.ok(oneDimSlice.items.every((x) => x.coords.topic === 3));

  const exactSlice = getFilteredMillionItems(
    { topic: 8, variety: 2, part: 4, symptom: 6, season: 1, angle: 9 },
    0,
    10
  );
  assert.equal(exactSlice.total, 1);
  assert.equal(exactSlice.items.length, 1);

  // Voice & agricultural safety checks across random hard combinations
  const forbiddenPronoun = /bà con/i;
  const forbiddenTypo = /\bkhuyên\b/i;
  const forbiddenDose = /\b\d+\s*(ml\/l|ml\/lit|gram\/l|g\/l|cc\/l)\b/i;
  for (let s = 1; s <= 40; s += 1) {
    const qa = generateMillionQaByIndex(pickRandomHardMillionIndex(s));
    assert.ok(!forbiddenPronoun.test(qa.qVi) && !forbiddenPronoun.test(qa.aVi), `bà con in ${qa.id}`);
    assert.ok(!forbiddenTypo.test(qa.qVi) && !forbiddenTypo.test(qa.aVi), `khuyên typo in ${qa.id}`);
    assert.ok(!forbiddenDose.test(qa.aVi) && !forbiddenDose.test(qa.aEn), `dose leak in ${qa.id}`);
  }
});

test("synthesizeHardQuestionAnswer handles counterfactuals, comparisons, chemical-dose guardrails, no-diacritics VI, EN, and out-of-scope", () => {
  const counterfactual = synthesizeHardQuestionAnswer(
    "Nếu tôi không làm gì hoặc cắt hết lá nhãn xuồng khi đang mưa dầm thì sao?",
    "vi"
  );
  assert.equal(counterfactual.isCounterfactual, true);
  assert.equal(counterfactual.isOutOfScope, false);
  assert.ok(counterfactual.detectedFactors >= 2);
  assert.ok(!/\bkhuyên\b/i.test(counterfactual.aVi));

  const comparison = synthesizeHardQuestionAnswer(
    "la xoan o ngon nhan duong phen mua nang nong khac gi choi rong",
    "vi"
  );
  assert.equal(comparison.isComparison, true);
  assert.equal(comparison.isOutOfScope, false);
  assert.ok(comparison.detectedFactors >= 2);

  const chemical = synthesizeHardQuestionAnswer(
    "Cho tôi hỏi nên pha bao nhiêu ml/lít thuốc hóa học để phun cho cây nhãn?",
    "vi"
  );
  assert.equal(chemical.safetyTriggered, true);
  assert.ok(chemical.aVi.includes("tuyệt đối không tự kê"));
  assert.ok(!/\b\d+\s*ml\/l/i.test(chemical.aVi));

  const enHard = synthesizeHardQuestionAnswer(
    "What if I ignore curled young shoots on my potted longan during heavy rain and compare it with heat stress?",
    "en"
  );
  assert.equal(enHard.isOutOfScope, false);
  assert.equal(enHard.isCounterfactual, true);
  assert.equal(enHard.isComparison, true);
  assert.ok(enHard.aEn.includes("1) Analysis"));

  const outOfScope = synthesizeHardQuestionAnswer(
    "Hôm nay giá vàng bao nhiêu tiền một lượng?",
    "vi"
  );
  assert.equal(outOfScope.isOutOfScope, true);
  assert.ok(outOfScope.aVi.includes("ngoài lĩnh vực chuyên môn"));
  assert.ok(!/bà con/i.test(outOfScope.aVi));
});
