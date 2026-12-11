// 평면도·로드뷰로 확인한 창 구성을 data/verified.json 으로 모읍니다. 사용: node tools/merge_verified.js <조사결과.json>
const fs = require("fs");
const E = require("../data/estimates.json");
const list = require("../data/apts.json").list;
const out = {};
const found = {};
for (const f of process.argv.slice(2)) if (fs.existsSync(f)) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(f, "utf8")))) found[k] = { ...found[k], ...v };
for (const [key, sizes] of Object.entries(found))
  for (const [m2, v] of Object.entries(sizes))
    if (v.confidence !== "low" && !(E.apts[key] || {})[m2]) (out[key] = out[key] || {})[m2] = { count: v.count, long: v.long, ...(v.hall ? { hall: v.hall } : {}) };
// 등촌주공 소형: 마이홈 평면도(2026-12-12). 폭은 도면 칸 폭, 복도 쪽 방창은 통상 치수.
const two = (w) => ({ count: 2, long: 1, windows: [{ pos: "앞 외부창 1", w, h: 2300, kind: "롱창" }, { pos: "뒤 방창 1", w: 1500, h: 1500, kind: "하프창" }] });
const plans = { 1: [26, 31], 4: [26, 31], 7: [26, 31], 6: [37, 38, 42] };
const width = { 26: 3000, 31: 3300, 37: 3600, 38: 3600, 42: 3000 };
for (const a of list) {
  const m = a[0].match(/^등촌주공(\d+)단지$/);
  if (m && a[1].includes("강서") && plans[m[1]]) for (const m2 of plans[m[1]]) (out[`${a[0]}|${a[1]}`] = out[`${a[0]}|${a[1]}`] || {})[m2] = two(width[m2]);
}
fs.writeFileSync("data/verified.json", JSON.stringify(out));
console.log(Object.keys(out).length, "단지", Object.values(out).reduce((n, s) => n + Object.keys(s).length, 0), "평형");
