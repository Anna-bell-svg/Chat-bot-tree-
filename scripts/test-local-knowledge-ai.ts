import test from "node:test";
import assert from "node:assert/strict";
import { answerLocalKnowledge, type LocalFaqRecord } from "../src/server/localKnowledgeAi.ts";

const records: LocalFaqRecord[] = [
  {
    id: "q-00001", c: "nhan_dien",
    qVi: "Lá non nhãn bị xoăn và nhăn nheo có phải dấu hiệu bệnh chổi rồng không?",
    qEn: "Are young longan leaves curling and wrinkling an early sign of witches broom?",
    aVi: "Lá non bị xoăn và nhăn nheo là dấu hiệu cần theo dõi, nhưng chưa thể khẳng định chỉ bằng mắt thường. Hãy chụp cận cảnh lá và cả chùm chồi.",
    aEn: "Young leaves curling and wrinkling warrant monitoring, but visual checks alone cannot confirm witches broom. Photograph the leaves and shoot cluster.",
    kw: ["nhan", "choi", "rong", "xoan", "nheo", "longan", "curling", "wrinkling"],
  },
  {
    id: "q-00002", c: "an_toan_khuyen_nong",
    qVi: "Khi nghi cây nhãn mắc bệnh chổi rồng thì nên báo ai kiểm tra?",
    qEn: "Who should inspect a longan tree suspected of witches broom?",
    aVi: "Bạn nên nhờ cán bộ khuyến nông địa phương kiểm tra trực tiếp trước khi xử lý.",
    aEn: "Ask a local agricultural extension officer to inspect the tree before taking action.",
    kw: ["khuyen nong", "choi rong", "kiem tra"],
  },
];

test("tìm câu trả lời tiếng Việt có dấu", () => {
  const r = answerLocalKnowledge("Lá non nhãn bị xoăn và nhăn nheo có phải chổi rồng không?", { language: "vi", records });
  assert.equal(r.outOfScope, false);
  assert.match(r.answer, /chưa thể khẳng định/i);
  assert.equal(r.sources[0]?.category, "nhan_dien");
});
test("tìm câu hỏi tiếng Việt không dấu", () => {
  const r = answerLocalKnowledge("la non nhan xoan nheo choi rong", { language: "vi", records });
  assert.equal(r.outOfScope, false);
  assert.equal(r.sources[0]?.id, "q-00001");
});
test("trả lời tiếng Anh", () => {
  const r = answerLocalKnowledge("Are young longan leaves curling an early sign of witches broom?", { language: "en", records });
  assert.equal(r.outOfScope, false);
  assert.match(r.answer, /visual checks alone cannot confirm/i);
});
test("không đưa liều pha thuốc hóa học", () => {
  const r = answerLocalKnowledge("Tôi nên pha bao nhiêu ml thuốc phun trị chổi rồng?", { language: "vi", records });
  assert.equal(r.safetyTriggered, true);
  assert.match(r.answer, /không thể đề xuất liều/i);
});
test("từ chối đoán ngoài phạm vi", () => {
  const r = answerLocalKnowledge("Sao Hỏa có bao nhiêu vệ tinh?", { language: "vi", records });
  assert.equal(r.outOfScope, true);
  assert.match(r.answer, /không muốn đoán/i);
});
test("tìm người có chuyên môn cần liên hệ", () => {
  const r = answerLocalKnowledge("Cây nhãn nghi chổi rồng nên nhờ ai kiểm tra?", { language: "vi", records });
  assert.equal(r.outOfScope, false);
  assert.match(r.answer, /cán bộ khuyến nông/i);
});
test("tìm được tư liệu từ toàn bộ kho FAQ 10.000 câu thực tế", () => {
  const r = answerLocalKnowledge("Lá non nhãn bị xoăn và nhăn nheo có phải bệnh chổi rồng không?", {
    language: "vi",
    dataDir: "public/data/faq_10000",
  });
  assert.equal(r.outOfScope, false);
  assert.equal(r.sources[0]?.category, "nhan_dien");
  assert.match(r.answer, /chưa thể khẳng định/i);
});
test("không crash khi thiếu dữ liệu", () => {
  const r = answerLocalKnowledge("Lá nhãn có dấu hiệu lạ", { language: "vi", records: [] });
  assert.equal(r.outOfScope, true);
});
