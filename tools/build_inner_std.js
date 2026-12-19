// 평면도로 센 내부창(data/inner.json)으로 "평형 표준" 개수를 만듭니다 → data/inner_std.json
// 평면도가 없거나 확신이 낮은 집은 견적 화면이 이 표준을 씁니다 (2026-12-19 사장님 지시).
// 묶는 기준: 복도 형태(계단식/복도식) + 공급 평형 구간. 그 구간에서 실제로 가장 흔한 창 구성을 씁니다.
// 사용: node tools/build_inner_std.js
const fs = require("fs");
const K = ["거실", "안방", "전면방", "뒤방", "주방"];
const inner = require("../data/inner.json");
const apts = new Map(require("../data/apts.json").list.map((a) => [a[0] + "|" + a[1], a]));
const toPy = (m2) => Math.round(m2 * 0.4023); // js/app.js 와 같은 식
const BANDS = [[0, 14], [15, 19], [20, 24], [25, 29], [30, 34], [35, 39], [40, 49], [50, 999]];
const band = (py) => BANDS.find(([a, b]) => py >= a && py <= b)[0];
const hallOf = (a, py) => (a && (a[6] === "복도식" || (a[6] === "혼합식" && py <= 22)) ? "복도식" : "계단식");
const groups = {};
const add = (g, v) => { (groups[g] = groups[g] || []).push(K.map((k) => v[k]).join(",")); };
for (const [key, sizes] of Object.entries(inner)) {
  const a = apts.get(key);
  for (const [m2, v] of Object.entries(sizes)) {
    const py = toPy(Number(m2)), b = band(py);
    add(`${hallOf(a, py)}|${b}`, v);
    add(`|${b}`, v);
  }
}
const out = {};
for (const [g, list] of Object.entries(groups)) {
  if (list.length < 3) continue; // 3집 미만은 표준으로 쓰지 않음
  const rows = list.map((s) => s.split(",").map(Number));
  // 방마다 따로 가운데값을 내면 실제로 드문 구성이 나와서(286집 중 26집), 실제로 가장 흔한 구성을 그대로 씁니다.
  const freq = {};
  list.forEach((s) => (freq[s] = (freq[s] || 0) + 1));
  const nums = Object.entries(freq).sort((x, y) => y[1] - x[1])[0][0].split(",").map(Number);
  const tot = rows.map((r) => r.reduce((s, x) => s + x, 0)).sort((x, y) => x - y);
  console.log(g.padEnd(8), "합계 가운데값", tot[Math.floor(tot.length / 2)], "/ 표준 합계", nums.reduce((s, x) => s + x, 0));
  const same = rows.filter((r) => r.join() === nums.join()).length;
  out[g] = { ...Object.fromEntries(K.map((k, i) => [k, nums[i]])), n: list.length, same };
}
fs.writeFileSync("data/inner_std.json", JSON.stringify(out));
for (const [g, v] of Object.entries(out).sort()) console.log(g.padEnd(10), K.map((k) => k + v[k]).join(" "), `(${v.same}/${v.n}집)`);
