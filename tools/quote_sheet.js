// 손님에게 보낼 견적서 PDF 를 만듭니다 (홈페이지와 같은 계산식).
// 사용: node tools/quote_sheet.js <저장할.pdf> --apt "단지명" --py 34 --wins 2700x2300,1200x1200 [--name 홍길동] [--memo "철거·폐기물 포함"]
// 치수를 생략하면 그 단지·평형의 실측 치수를 씁니다(없으면 오류).
const fs = require("fs"), path = require("path");
const E = require("../data/estimates.json"), LIST = require("../data/apts.json").list;
const PHONE = (fs.readFileSync(path.join(__dirname, "../js/config.js"), "utf8").match(/PHONE:\s*"([^"]+)"/) || [])[1];
const KCC_LESS = 300000;
const [out, ...rest] = process.argv.slice(2);
const opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, "")] = rest[i + 1];
if (!out || !out.endsWith(".pdf") || !opt.apt) { console.error('사용: node tools/quote_sheet.js 견적서.pdf --apt "단지명" --py 34 [--wins 2700x2300,...] [--name 이름] [--memo 메모]'); process.exit(1); }
const up = (v) => Math.ceil(v / 10000) * 10000, won = (n) => n.toLocaleString("ko-KR") + "원";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
let wins;
if (opt.wins) wins = opt.wins.split(",").map((s, i) => { const [w, h] = s.split(/[x×*]/i).map(Number); return { pos: "창 " + (i + 1), w, h }; });
else {
  const a = LIST.find((x) => x[0].replace(/\s/g, "").includes(opt.apt.replace(/\s/g, "")));
  const sizes = a && (E.apts[a[0] + "|" + a[1]] || E.apts[a[0]]);
  const k = sizes && Object.keys(sizes).find((m) => Math.abs(Math.round(m * 0.4023) - Number(opt.py)) <= 1 || parseInt(sizes[m].py) === Number(opt.py));
  if (!k) { console.error("이 단지·평형의 실측 치수가 없습니다. --wins 로 치수를 넣어 주세요."); process.exit(1); }
  wins = sizes[k].windows;
}
if (wins.some((w) => !(w.w > 0 && w.h > 0))) { console.error("치수 형식: 2700x2300,1200x1200"); process.exit(1); }
const tot = Math.round(wins.reduce((s, w) => s + (w.w * w.h) / E.div, 0) * 10) / 10;
const add = tot >= E.extra[0][0] ? E.extra[1][1] : E.extra[0][1];
const est = Math.round(tot * E.unit + add), vat = up(Math.round(est * (1 + E.vat)));
const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ".");
const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><style>
body{font-family:"Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#12212b;margin:48px;word-break:keep-all}
h1{font-size:28px;margin:0 0 4px;color:#0b6b63}.sub{color:#4a5a66;margin:0 0 28px}
table{width:100%;border-collapse:collapse;margin:12px 0 24px}th,td{border-bottom:1px solid #d8e0e4;padding:9px 6px;text-align:left}th{background:#f2f6f7}
td.n{text-align:right}.big{display:flex;gap:16px}.box{flex:1;border:2px solid #0b6b63;border-radius:10px;padding:14px 18px}
.box b{display:block;font-size:24px}.note{font-size:13px;color:#4a5a66;line-height:1.7}footer{margin-top:36px;border-top:3px solid #12212b;padding-top:10px;font-weight:700}
</style><h1>샷시 교체 견적서</h1><p class="sub">${esc(opt.apt)} ${esc(opt.py ? opt.py + "평" : "")}${opt.name ? " · " + esc(opt.name) + " 고객님" : ""} · ${d}</p>
<table><tr><th>위치</th><th>가로(mm)</th><th>세로(mm)</th></tr>${wins.map((w) => `<tr><td>${esc(w.pos || "")}${w.kind ? " (" + esc(w.kind) + ")" : ""}</td><td>${w.w}</td><td>${w.h}</td></tr>`).join("")}
<tr><td><b>합계</b></td><td colspan="2"><b>샷시 ${tot}평(자)</b></td></tr></table>
<div class="big"><div class="box">LX하우시스 뷰프레임<b>${won(vat)}</b>부가세 포함 (미포함 ${won(up(est))})</div>
<div class="box">KCC창호<b>${won(Math.max(0, vat - KCC_LESS))}</b>부가세 포함</div></div>
<p class="note">${opt.memo ? esc(opt.memo) + "<br>" : ""}· 위 금액은 치수 기준 견적이며, 무료 실측 후 확정됩니다.<br>· 장비, 확장, 15층 이상 및 최상층 등 현장 상황에 따라 견적은 변동될 수 있습니다. 참고만 해 주세요.<br>· 시공은 하루에 끝나며(원데이 시공), AS는 10년입니다.</p>
<footer>공간창호 · ${PHONE} · 공간창호.kr</footer></html>`;
(async () => {
  const { chromium } = require("playwright");
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent(html); await p.pdf({ path: out, format: "A4", printBackground: true });
  await b.close();
  console.log(`${out} 저장 — LX ${won(vat)} / KCC ${won(Math.max(0, vat - KCC_LESS))} (부가세 포함), 샷시 ${tot}평(자)`);
})();
