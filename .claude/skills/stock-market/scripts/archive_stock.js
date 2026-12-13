// 주식 보고서·노트를 .claude/stock/ 아래로 복사합니다.
// 커밋 안전장치가 주소 속 숫자(기사 번호 등)를 휴대폰 번호로 오인하므로,
// 그런 주소만 "〔주소 생략: 도메인〕" 으로 바꿉니다. 원본은 건드리지 않습니다.
const fs = require("fs"), path = require("path");
const PHONE = /01[016789][-. ]?\d{3,4}[-. ]?\d{4}/;
const [,, root, title, day] = process.argv;
const srcNotes = path.join(root, "research_notes", title);
const srcReport = path.join(root, "reports", title + ".md");
const dstReports = path.join(root, ".claude/stock/reports");
const dstNotes = path.join(root, ".claude/stock/notes", day);
fs.mkdirSync(dstReports, { recursive: true }); fs.mkdirSync(dstNotes, { recursive: true });
let changed = 0;
const dom = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "주소"; } };
const clean = (s) => s
  .replace(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, (m, t, u) => PHONE.test(u) ? (changed++, `${t} 〔주소 생략: ${dom(u)}〕`) : m)
  .replace(/https?:\/\/[^\s)<>\]]+/g, (u) => PHONE.test(u) ? (changed++, `〔주소 생략: ${dom(u)}〕`) : u);
const out = [];
const put = (src, dst) => { const t = clean(fs.readFileSync(src, "utf8")); fs.writeFileSync(dst, t); out.push([dst, (t.match(new RegExp(PHONE, "g")) || []).length]); };
put(srcReport, path.join(dstReports, `${day} ${title}.md`));
for (const f of fs.readdirSync(srcNotes).filter((f) => f.endsWith(".md"))) put(path.join(srcNotes, f), path.join(dstNotes, f));
console.log(`주소 ${changed}개 생략`);
for (const [f, n] of out) console.log(`${n === 0 ? "✓" : "✗ 남은 오인 " + n}  ${path.relative(root, f)}`);
