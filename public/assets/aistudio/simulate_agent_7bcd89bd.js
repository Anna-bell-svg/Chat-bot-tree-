// Mô phỏng lớp quyết định của trợ lý với một bộ phân loại GIẢ (không phải mô hình thật).
// Giả định: nhãn thật 60% khỏe, 30% chổi rồng, 10% không phải lá.
// Bộ phân loại giả: logit = nhiễu Gauss + mu cho nhãn đúng. mu càng lớn càng chính xác.
// Người dùng giả: 10% "không chắc", 72% trả lời đúng, 18% trả lời sai.
const A = require("./docs/agent.js");

const LABELS = ["choi_rong", "healthy", "khong_phai_la_nhan"];
const THRESHOLD = 0.7;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let R = rng(1);
function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = R();
  while (v === 0) v = R();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function pickTruth() {
  const r = R();
  return r < 0.6 ? "healthy" : r < 0.9 ? "choi_rong" : "khong_phai_la_nhan";
}

function classifierProbs(truth, mu) {
  const logit = {};
  for (const l of LABELS) logit[l] = gauss() + (l === truth ? mu : 0);
  const mx = Math.max(...LABELS.map((l) => logit[l]));
  const ex = {};
  let s = 0;
  for (const l of LABELS) { ex[l] = Math.exp(logit[l] - mx); s += ex[l]; }
  for (const l of LABELS) ex[l] /= s;
  return ex;
}

function top(p) {
  return Object.entries(p).sort((a, b) => b[1] - a[1])[0];
}

function statusOf(p) {
  const [l, c] = top(p);
  if (l === "khong_phai_la_nhan") return "not_leaf";
  return c < THRESHOLD ? "uncertain" : "ok";
}

function answerOf(qid, truth) {
  if (qid === "trieu_chung_khac") return R() < 0.1 ? "yes" : "no";
  if (qid === "da_kiem_tra") return R() < 0.5 ? "yes" : "no";
  if (R() < 0.10) return "unknown";
  const correct = truth === "choi_rong" ? "yes" : "no";
  const wrong = correct === "yes" ? "no" : "yes";
  return R() < 0.8 ? correct : wrong;
}

function episode(truth, mu) {
  let probs = classifierProbs(truth, mu);
  const first = probs;
  let answers = {};
  let photos = 1;
  let asks = 0;
  for (let step = 0; step < 15; step++) {
    const d = A.decide({ status: statusOf(probs), probs, answers, photoCount: photos });
    const act = d.recommended.action;
    if (act === "ask") {
      asks++;
      answers = A.applyAnswer(answers, d.recommended.questionId, answerOf(d.recommended.questionId, truth));
      continue;
    }
    if (act === "request_photo") {
      photos++;
      probs = classifierProbs(truth, mu);
      answers = {};
      continue;
    }
    const [pl, pp] = top(d.posterior);
    return { final: act, pred: pl, pTop: pp, truth, asks, photos, first };
  }
  return { final: "timeout", pred: null, pTop: 0, truth, asks, photos, first };
}

function scenario(mu, N, seed) {
  R = rng(seed);
  let firstCorrect = 0, firstConfWrong = 0;
  const finals = {};
  let concl = 0, conclCorrect = 0, conclConfWrong = 0, asks = 0, photos = 0;
  let crTotal = 0, crMissed = 0, crEscalated = 0, crFound = 0, healthyTotal = 0, healthyAlarm = 0;
  for (let i = 0; i < N; i++) {
    const truth = pickTruth();
    const e = episode(truth, mu);
    const [fl, fc] = top(e.first);
    if (fl === truth) firstCorrect++;
    if (fl !== truth && fc >= 0.85) firstConfWrong++;
    finals[e.final] = (finals[e.final] || 0) + 1;
    asks += e.asks;
    photos += e.photos;
    if (e.final === "conclude") {
      concl++;
      if (e.pred === e.truth) conclCorrect++;
      else if (e.pTop >= 0.85) conclConfWrong++;
    }
    if (truth === "choi_rong") {
      crTotal++;
      if (e.final === "escalate") crEscalated++;
      else if (e.final === "conclude" && e.pred === "choi_rong") crFound++;
      else if (e.final === "conclude" && e.pred === "healthy") crMissed++;
    }
    if (truth === "healthy") {
      healthyTotal++;
      if (e.final === "conclude" && e.pred === "choi_rong") healthyAlarm++;
    }
  }
  const pct = (x) => `${(100 * x).toFixed(1)}%`;
  console.log(`\n--- bộ phân loại giả, mu = ${mu} (N = ${N} ảnh) ---`);
  console.log(`Chỉ dùng ảnh đầu, không hỏi: đúng ${pct(firstCorrect / N)}, sai nhưng tự tin (≥85%) ${pct(firstConfWrong / N)}`);
  console.log(`Trợ lý: kết luận ${pct((finals.conclude || 0) / N)}, chuyển người kiểm tra ${pct((finals.escalate || 0) / N)}, `
    + `hết giờ ${pct((finals.timeout || 0) / N)}`);
  if (concl) {
    console.log(`  trong các kết luận: đúng ${pct(conclCorrect / concl)}, sai nhưng tự tin ${pct(conclConfWrong / concl)}`);
  }
  console.log(`  trung bình ${(asks / N).toFixed(2)} câu hỏi và ${(photos / N).toFixed(2)} ảnh cho mỗi trường hợp`);
  console.log(`  ảnh chổi rồng thật (${crTotal}): kết luận đúng ${pct(crFound / crTotal)}, `
    + `chuyển người kiểm tra ${pct(crEscalated / crTotal)}, BỎ SÓT (kết luận khỏe) ${pct(crMissed / crTotal)}`);
  console.log(`  ảnh lá khỏe thật (${healthyTotal}): báo nhầm chổi rồng ${pct(healthyAlarm / healthyTotal)}`);
}

scenario(2.0, 5000, 2026);
scenario(1.2, 5000, 2026);
