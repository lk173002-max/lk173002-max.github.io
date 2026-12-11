// 실측 자료가 없는 15년 이상 단지 목록(엑셀에서 열리는 csv). 사용: node tools/list_unmeasured.js <저장할 파일.csv>
const fs = require("fs");
const list = require("../data/apts.json").list, E = require("../data/estimates.json");
const V = fs.existsSync(__dirname + "/../data/verified.json") ? require("../data/verified.json") : {};
const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
const rows = [["시도", "시군구", "단지", "주소", "준공", "구조", "상태"]];
const count = { 평면도확인: 0, 미확인: 0 };
for (const a of list) {
  if (!(a[2] <= 2011)) continue;
  const key = a[0] + "|" + a[1];
  if (Object.values(E.apts[key] || E.apts[a[0]] || {}).some((s) => s.src === "실측")) continue;
  const state = V[key] ? "평면도확인(실측없음)" : "미확인";
  count[V[key] ? "평면도확인" : "미확인"]++;
  const [sido, sgg] = a[1].split(" ");
  rows.push([sido, sgg, a[0], a[1], a[2], a[6], state]);
}
const head = rows.shift();
rows.sort((x, y) => (x[0] + x[1] + x[2]).localeCompare(y[0] + y[1] + y[2], "ko"));
fs.writeFileSync(process.argv[2], "﻿" + [head, ...rows].map((r) => r.map(q).join(",")).join("\r\n"));
console.log(rows.length, JSON.stringify(count));
