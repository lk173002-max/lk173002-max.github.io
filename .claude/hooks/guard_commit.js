// PreToolUse(Bash) 훅: git commit 직전에 개인정보·원본 파일·캐시 버전·JSON 을 검사합니다.
// 문제가 있으면 exit 2 로 커밋을 막고 이유를 Claude 에게 알려 줍니다.
const { execSync } = require("child_process");
const fs = require("fs"), path = require("path");
let input = "";
process.stdin.on("data", (d) => (input += d)).on("end", () => {
  let cmd = "";
  try { cmd = JSON.parse(input).tool_input.command || ""; } catch { process.exit(0); }
  if (!/\bgit\b[^|;&]*\bcommit\b/.test(cmd)) process.exit(0);
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const git = (a) => { try { return execSync("git " + a, { cwd: root, encoding: "utf8", maxBuffer: 64 << 20 }); } catch { return ""; } };
  // 같은 명령 안의 git add 까지 생각해, HEAD 이후 바뀐 모든 파일(추적 안 된 파일 포함)을 봅니다.
  const files = [...new Set((git("diff --name-only HEAD") + git("diff --name-only --cached") + git("ls-files --others --exclude-standard")).split("\n").filter(Boolean))];
  const why = [];

  const raw = files.filter((f) => /\.(xlsx|xls|jsonl|csv|hwp)$/i.test(f) || f.startsWith("node_modules/"));
  if (raw.length) why.push("원본·중간 파일은 커밋하지 않습니다(개인정보 가능): " + raw.join(", "));

  // 업체 번호가 아닌 휴대폰 번호가 새로 들어가는지
  const added = (git("diff HEAD -U0") + git("diff --cached -U0")).split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++")).join("\n")
    + files.filter((f) => !git("ls-files " + JSON.stringify(f)).trim() && /\.(js|json|html|md|txt|xml|css|gs)$/i.test(f))
        .map((f) => { try { return fs.readFileSync(path.join(root, f), "utf8"); } catch { return ""; } }).join("\n");
  const phones = [...new Set((added.match(/01[016789][-. ]?\d{3,4}[-. ]?\d{4}/g) || []).map((p) => p.replace(/\D/g, "")))].filter((p) => p !== "01089889723");
  if (phones.length) why.push(`업체 번호가 아닌 휴대폰 번호 ${phones.length}개가 추가됨 — 손님 연락처는 저장소에 넣지 않습니다.`);

  // data/*.json 문법
  for (const f of files.filter((f) => /^data\/.*\.json$/.test(f) && fs.existsSync(path.join(root, f))))
    try { JSON.parse(fs.readFileSync(path.join(root, f), "utf8")); } catch (e) { why.push(`${f} JSON 오류: ${e.message}`); }

  // 화면 파일을 바꿨는데 ?v= 를 안 올렸는지
  const screen = files.filter((f) => /^(css\/|js\/|data\/(estimates|verified)\.json)/.test(f));
  const vChanged = /^[-+].*\?v=/m.test(git("diff HEAD -U0 -- index.html") + git("diff --cached -U0 -- index.html"));
  if (screen.length && !vChanged) why.push(`화면 파일(${screen.join(", ")})이 바뀌었는데 index.html 의 ?v= 가 그대로입니다 → node tools/bump_version.js`);

  if (why.length) { process.stderr.write("커밋을 멈췄습니다:\n- " + why.join("\n- ") + "\n"); process.exit(2); }
  process.exit(0);
});
