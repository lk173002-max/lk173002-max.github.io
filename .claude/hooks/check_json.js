// PostToolUse(Edit|Write) 훅: data/*.json 이나 .claude/settings.json 을 고친 직후 JSON 문법을 확인합니다.
const fs = require("fs");
let input = "";
process.stdin.on("data", (d) => (input += d)).on("end", () => {
  let f = "";
  try { f = JSON.parse(input).tool_input.file_path || ""; } catch { process.exit(0); }
  if (!/(\/data\/[^/]+\.json|\.claude\/settings(\.local)?\.json)$/.test(f) || !fs.existsSync(f)) process.exit(0);
  try { JSON.parse(fs.readFileSync(f, "utf8")); }
  catch (e) { process.stderr.write(`${f} JSON 문법 오류: ${e.message} — 홈페이지가 이 파일을 못 읽습니다. 바로 고치세요.\n`); process.exit(2); }
});
