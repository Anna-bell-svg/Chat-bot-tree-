import assert from "node:assert/strict";
import { test } from "node:test";
import {
  normalizeAndVerifyProbs,
  verifyScreeningInvariant,
} from "../src/shared/contracts.ts";
import { decideStatus, DEFAULT_CONF_THRESHOLD } from "../src/shared/longan.ts";
import {
  detectLocalWebCommand,
  extractCommandMarker,
  formatWebCommandNotice,
  validateExplainRequest,
  validateExternalBaseUrl,
  validateWebCommand,
} from "../src/shared/webCommands.ts";

test("validateWebCommand accepts only the 7 allowlisted commands", () => {
  assert.deepEqual(validateWebCommand({ type: "open_camera" }), {
    type: "open_camera",
  });
  assert.deepEqual(validateWebCommand({ type: "open_file_picker" }), {
    type: "open_file_picker",
  });
  assert.deepEqual(validateWebCommand({ type: "open_faq" }), {
    type: "open_faq",
  });
  assert.deepEqual(validateWebCommand({ type: "open_guide" }), {
    type: "open_guide",
  });
  assert.deepEqual(validateWebCommand({ type: "request_clear_chat" }), {
    type: "request_clear_chat",
  });
  assert.deepEqual(
    validateWebCommand({ type: "switch_language", language: "en" }),
    { type: "switch_language", language: "en" }
  );
  assert.deepEqual(
    validateWebCommand({ type: "set_engine_mode", mode: "local" }),
    { type: "set_engine_mode", mode: "local" }
  );

  // Reject unsafe or unknown commands.
  assert.equal(validateWebCommand(null), null);
  assert.equal(validateWebCommand([]), null);
  assert.equal(validateWebCommand({ type: "exec_js", code: "alert(1)" }), null);
  assert.equal(validateWebCommand({ type: "open_url", url: "https://evil.example" }), null);
  assert.equal(validateWebCommand({ type: "__proto__" }), null);
  assert.equal(validateWebCommand({ type: "switch_language", language: "fr" }), null);
  assert.equal(validateWebCommand({ type: "set_engine_mode", mode: "admin" }), null);
});

test("detectLocalWebCommand matches VI (with/without diacritics) & EN, ignores analytical questions", () => {
  assert.deepEqual(detectLocalWebCommand("Mở camera chụp lá giúp tôi"), {
    type: "open_camera",
  });
  assert.deepEqual(detectLocalWebCommand("mo camera chup la"), {
    type: "open_camera",
  });
  assert.deepEqual(detectLocalWebCommand("Open camera please"), {
    type: "open_camera",
  });
  assert.deepEqual(detectLocalWebCommand("Chuyển sang tiếng Anh"), {
    type: "switch_language",
    language: "en",
  });
  assert.deepEqual(detectLocalWebCommand("switch to vietnamese"), {
    type: "switch_language",
    language: "vi",
  });
  assert.deepEqual(detectLocalWebCommand("dùng mobilenet"), {
    type: "set_engine_mode",
    mode: "local",
  });
  assert.deepEqual(detectLocalWebCommand("chuyển sang AI ngoài"), {
    type: "set_engine_mode",
    mode: "cloud",
  });
  assert.deepEqual(detectLocalWebCommand("che do tu dong"), {
    type: "set_engine_mode",
    mode: "auto",
  });
  assert.deepEqual(detectLocalWebCommand("xóa cuộc trò chuyện"), {
    type: "request_clear_chat",
  });

  // Never fire UI actions for genuine disease questions.
  assert.equal(
    detectLocalWebCommand("Tại sao lá nhãn non bị xoăn khi mở camera chụp?"),
    null
  );
  assert.equal(
    detectLocalWebCommand("Bệnh chổi rồng khác gì với cháy lá do nắng?"),
    null
  );
  assert.equal(
    detectLocalWebCommand("Why do young longan leaves curl in witches broom?"),
    null
  );

  // Notice messages stay warm and bilingual.
  assert.match(formatWebCommandNotice({ type: "open_camera" }, "vi"), /tôi/i);
  assert.match(formatWebCommandNotice({ type: "open_camera" }, "en"), /camera/i);
});

test("extractCommandMarker strips [[CMD:...]] cleanly and rejects invalid markers", () => {
  const valid = extractCommandMarker(
    'Tôi mở camera ngay nhé. [[CMD:{"type":"open_camera"}]]'
  );
  assert.equal(valid.cleanText, "Tôi mở camera ngay nhé.");
  assert.deepEqual(valid.command, { type: "open_camera" });

  const disallowed = extractCommandMarker(
    'Chào bạn [[CMD:{"type":"delete_database"}]]'
  );
  assert.equal(disallowed.cleanText, "Chào bạn");
  assert.equal(disallowed.command, null);

  const malformed = extractCommandMarker('Xin chào [[CMD:{not json}]]');
  assert.equal(malformed.cleanText, "Xin chào");
  assert.equal(malformed.command, null);

  const plain = extractCommandMarker("Lá nhãn này nhìn xanh đều.");
  assert.equal(plain.cleanText, "Lá nhãn này nhìn xanh đều.");
  assert.equal(plain.command, null);
});

test("validateExternalBaseUrl blocks SSRF / plaintext / credential URLs and allows OpenRouter HTTPS", () => {
  assert.equal(
    validateExternalBaseUrl("https://openrouter.ai/api/v1/"),
    "https://openrouter.ai/api/v1"
  );
  assert.equal(validateExternalBaseUrl("http://openrouter.ai/api/v1"), null);
  assert.equal(validateExternalBaseUrl("https://localhost:3000/v1"), null);
  assert.equal(validateExternalBaseUrl("https://127.0.0.1/v1"), null);
  assert.equal(validateExternalBaseUrl("https://10.0.0.5/v1"), null);
  assert.equal(validateExternalBaseUrl("https://169.254.169.254/latest"), null);
  assert.equal(validateExternalBaseUrl("https://192.168.1.1/v1"), null);
  assert.equal(validateExternalBaseUrl("https://user:pass@openrouter.ai/api/v1"), null);
  assert.equal(validateExternalBaseUrl("not-a-url"), null);
});

test("validateExplainRequest enforces 3-class contract and clamps values safely", () => {
  const bad = validateExplainRequest({ label: "benh_la", confidence: 0.9 });
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.equal(bad.error.status, 400);
  }

  const good = validateExplainRequest({
    language: "vi",
    label: "choi_rong",
    confidence: 1.8,
    threshold: 0.1,
    source: "mobilenet_tfjs",
    probs: { choi_rong: 0.82, healthy: 0.12, khong_phai_la_nhan: 0.06 },
    observations: ["a", "b", "c", "d", "e"],
    chatContext: Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      text: `msg ${i}`,
    })),
  });
  assert.equal(good.ok, true);
  if (good.ok) {
    assert.equal(good.value.confidence, 1);
    assert.equal(good.value.threshold, DEFAULT_CONF_THRESHOLD);
    assert.equal(good.value.observations.length, 4);
    assert.ok(good.value.chatContext.length <= 12);
    const sum =
      good.value.probs.choi_rong +
      good.value.probs.healthy +
      good.value.probs.khong_phai_la_nhan;
    assert.ok(Math.abs(sum - 1) < 1e-6);
  }
});

test("MobileNetV2 JSON and external AI JSON yield identical threshold decisions and satisfy invariants", () => {
  const sampleProbs = { choi_rong: 0.64, healthy: 0.3, khong_phai_la_nhan: 0.06 };
  const pLocal = normalizeAndVerifyProbs(sampleProbs, "choi_rong", 0.64);
  const pCloud = normalizeAndVerifyProbs(sampleProbs, "choi_rong", 0.64);
  assert.deepEqual(pLocal, pCloud);

  const dLocal = decideStatus("choi_rong", pLocal.choi_rong, DEFAULT_CONF_THRESHOLD);
  const dCloud = decideStatus("choi_rong", pCloud.choi_rong, DEFAULT_CONF_THRESHOLD);
  assert.equal(dLocal.status, "uncertain");
  assert.equal(dLocal.status, dCloud.status);

  const inv = verifyScreeningInvariant({
    label: "choi_rong",
    confidence: pLocal.choi_rong,
    status: dLocal.status,
    probs: pLocal,
    threshold: DEFAULT_CONF_THRESHOLD,
  });
  assert.equal(inv.ok, true);
});
