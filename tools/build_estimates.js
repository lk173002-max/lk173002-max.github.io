// 단지별 외부창 치수 CSV -> data/estimates.json
// 사용법: node tools/build_estimates.js <외부창상세.csv> <K-apt 단지명 앞부분> [<CSV> <앞부분> ...]
// 예)     node tools/build_estimates.js 무원마을_외부창상세.csv 행신무원마을
//
// CSV 칸: 단지,평형,전용(㎡),세대수,동,위치,가로(mm),세로(mm),창종류,샷시평수,신뢰도
// "단지" 칸(예: "2단지 삼보")에서 띄어쓰기를 뺀 글자 앞에 앞부분을 붙인 이름("행신무원마을2단지삼보")으로
// data/apts.json 의 단지를 찾고, 전용면적(반올림)으로 평형을 맞춥니다. 이미 있는 다른 단지 자료는 그대로 둡니다.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const apts = JSON.parse(fs.readFileSync(path.join(root, "data", "apts.json"), "utf8")).list;
const outFile = path.join(root, "data", "estimates.json");
const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8"))
  : { unit: 14000, extra: [[500, 3000000], [null, 3500000]], div: 90000, vat: 0.1, apts: {} };

const norm = (s) => String(s || "").replace(/\s/g, "").replace(/아파트$/, "");
function parseCsv(text) {
  const rows = [];
  for (const line of text.replace(/^﻿/, "").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = []; let cur = "", q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === "," && !q) { cells.push(cur); cur = ""; }
      else cur += ch;
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows;
}

const args = process.argv.slice(2);
if (args.length < 2 || args.length % 2) { console.error("사용법: node tools/build_estimates.js <CSV> <단지명 앞부분> ..."); process.exit(1); }
for (let i = 0; i < args.length; i += 2) {
  const [head, ...rows] = parseCsv(fs.readFileSync(args[i], "utf8"));
  const prefix = norm(args[i + 1]);
  const col = (k) => head.findIndex((h) => h.trim().startsWith(k));
  const c = { dj: col("단지"), py: col("평형"), m2: col("전용"), dong: col("동"), pos: col("위치"), w: col("가로"), h: col("세로"), kind: col("창종류") };
  for (const r of rows) {
    const want = prefix + norm(r[c.dj]);
    const apt = apts.find((a) => norm(a[0]) === want) || apts.find((a) => norm(a[0]).startsWith(want));
    if (!apt) { console.warn("K-apt에서 못 찾음:", r[c.dj], "->", want); continue; }
    const m2 = Math.round(parseFloat(r[c.m2]));
    const key = apt[0];
    out.apts[key] = out.apts[key] || {};
    const t = out.apts[key][m2] = out.apts[key][m2] || { py: r[c.py], m2: parseFloat(r[c.m2]), dong: r[c.dong], windows: [], _src: args[i] };
    if (t._src !== args[i] || t._fresh !== true) { t.windows = []; t._src = args[i]; t._fresh = true; }
    t.windows.push({ pos: r[c.pos], w: Number(r[c.w]), h: Number(r[c.h]), kind: r[c.kind] });
  }
}
for (const a of Object.values(out.apts)) for (const t of Object.values(a)) { delete t._fresh; delete t._src; }
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));

// 검산
const calc = (ws) => {
  const tot = Math.round(ws.reduce((s, w) => s + (w.w * w.h) / out.div, 0) * 10) / 10;
  const prod = tot * out.unit, add = tot >= out.extra[0][0] ? out.extra[1][1] : out.extra[0][1];
  const est = Math.round(prod + add);
  return { tot, est, vat: Math.round(est * (1 + out.vat)) };
};
for (const [name, types] of Object.entries(out.apts))
  for (const [m2, t] of Object.entries(types)) {
    const r = calc(t.windows);
    console.log(`${name} ${t.py}(${m2}㎡) 창${t.windows.length} 자평 ${r.tot} / 부가세포함 ${r.vat.toLocaleString()}`);
  }
