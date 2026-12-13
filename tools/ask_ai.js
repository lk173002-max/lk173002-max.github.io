// 다른 AI(GPT, 제미나이)에게 같은 질문을 보내 답을 받아 옵니다. 두 번째 의견·문구 비교용.
// 사용: node tools/ask_ai.js <gpt|gemini|both> "질문"      (질문 대신 - 를 주면 표준입력에서 읽음)
//       --model <모델 ID>  기본값 대신 다른 모델
// 키는 저장소에 두지 않습니다. 클라우드 환경의 네트워크 비밀(자동 주입) 또는 환경변수
// OPENAI_API_KEY / GEMINI_API_KEY 를 씁니다. 손님 개인정보(휴대폰 번호 등)가 든 질문은 보내지 않습니다.
const MODELS = {
  gpt: process.env.OPENAI_MODEL || "gpt-6.3-astra",      // 2026-12 OpenAI 모델 목록 기준, 바뀌면 여기만 고치기
  gemini: process.env.GEMINI_MODEL || "gemini-4-argon", // 2026-12 Google AI 문서 기준
};
const args = process.argv.slice(2);
const mi = args.indexOf("--model");
const model = mi >= 0 ? args.splice(mi, 2)[1] : null;
const [who, ...rest] = args;
if (!["gpt", "gemini", "both"].includes(who) || !rest.length) {
  console.error('사용: node tools/ask_ai.js <gpt|gemini|both> "질문" [--model 모델ID]');
  process.exit(1);
}

(async () => {
  let prompt = rest.join(" ");
  if (prompt === "-") prompt = require("fs").readFileSync(0, "utf8");
  // 개인정보 차단: 업체 번호(010-8988-9723)가 아닌 휴대폰 번호, 이메일, 동호수가 있으면 보내지 않음
  const phones = (prompt.match(/01[016789][-. ]?\d{3,4}[-. ]?\d{4}/g) || []).filter((p) => p.replace(/\D/g, "") !== "01089889723");
  if (phones.length || /[\w.+-]+@[\w-]+\.[\w.]+/.test(prompt) || /\d{2,4}동\s*\d{2,4}호/.test(prompt)) {
    console.error("보내지 않았습니다: 질문에 전화번호·이메일·동호수 같은 개인정보가 있습니다. 지우고 다시 보내세요.");
    process.exit(2);
  }
  const post = async (url, headers, body) => {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
    const t = await r.text();
    if (!r.ok) throw new Error(`${r.status} ${t.slice(0, 300)}`);
    return JSON.parse(t);
  };
  // 클라우드 환경에서는 프록시가 진짜 키를 넣어 주므로, 키가 없으면 형식만 맞춘 자리표시자를 보냅니다.
  const gpt = async () => {
    const j = await post("https://api.openai.com/v1/responses",
      { authorization: "Bearer " + (process.env.OPENAI_API_KEY || "sk-placeholder") },
      { model: model || MODELS.gpt, input: prompt });
    return j.output_text || (j.output || []).flatMap((o) => o.content || []).map((c) => c.text || "").join("");
  };
  const gemini = async () => {
    const m = model || MODELS.gemini;
    const j = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`,
      { "x-goog-api-key": process.env.GEMINI_API_KEY || "placeholder" },
      { contents: [{ role: "user", parts: [{ text: prompt }] }] });
    return ((j.candidates || [])[0]?.content?.parts || []).map((p) => p.text || "").join("");
  };
  const jobs = who === "both" ? [["GPT", gpt], ["제미나이", gemini]] : [[who === "gpt" ? "GPT" : "제미나이", who === "gpt" ? gpt : gemini]];
  let failed = 0;
  for (const [name, f] of jobs) {
    try { console.log(`===== ${name} =====\n${(await f()).trim()}\n`); }
    catch (e) { failed++; console.log(`===== ${name} (실패) =====\n${e.message}\n`); }
  }
  process.exit(failed === jobs.length ? 1 : 0);
})();
