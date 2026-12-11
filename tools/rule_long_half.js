// 롱창(높이 2000mm 이상) 개수만 알 때 표준 치수가 얼마나 맞는지 잽니다. 사용: node tools/rule_long_half.js
const E = require("../data/estimates.json");
const info = new Map(require("../data/apts.json").list.map((a) => [a[0] + "|" + a[1], a]));
const med = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const S = [];
for (const [key, sizes] of Object.entries(E.apts)) for (const v of Object.values(sizes)) {
  const a = info.get(key); if (!a || v.src !== "실측") continue;
  const py = parseInt(v.py, 10);
  const hall = a[6] === "복도식" || (a[6] === "혼합식" && py <= 22) ? "복도식" : "계단식";
  const band = hall === "복도식" && py <= 25 ? "~25" : E.bands.find(([x, y]) => py >= x && py <= y).join("~");
  S.push({ key, hall, band, long: v.windows.filter((w) => w.h >= 2000).length, tot: v.windows.reduce((s, w) => s + (w.w * w.h) / E.div, 0) });
}
const loo = (same) => S.map((x) => { const r = S.filter((y) => y.key !== x.key && same(x, y)); return r.length >= 2 ? { x, e: Math.abs(med(r.map((y) => y.tot)) / x.tot - 1) } : null; }).filter(Boolean);
const base = loo((x, y) => x.hall === y.hall && x.band === y.band), withLong = loo((x, y) => x.hall === y.hall && x.band === y.band && x.long === y.long);
const ids = new Set(withLong.map((r) => r.x));
const pct = (l) => (med(l.map((r) => r.e)) * 100).toFixed(1) + "% (평균 " + ((l.reduce((s, r) => s + r.e, 0) / l.length) * 100).toFixed(1) + "%, " + l.length + "건)";
console.log("평형만:", pct(base.filter((r) => ids.has(r.x))));
console.log("평형+롱창 개수:", pct(withLong));
const g = {};
for (const x of S) (g[`${x.hall} ${x.band}`] = g[`${x.hall} ${x.band}`] || {})[x.long] = ((g[`${x.hall} ${x.band}`] || {})[x.long] || []).concat(x.tot);
for (const [k, v] of Object.entries(g).sort()) console.log(k.padEnd(12), Object.entries(v).map(([n, t]) => `롱창${n}개:${Math.round(med(t))}평(${t.length}건)`).join("  "));
