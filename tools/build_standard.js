// 실측 자료에서 "표준 치수"(복도식/계단식 × 평형대)를 만들고, 맞는 정도(오차)를 재서 data/estimates.json 의 std 에 넣습니다.
// 사용: node tools/build_standard.js   (build_measured.js 다음에 실행)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const E = require(path.join(ROOT, "data/estimates.json"));
const info = new Map(require(path.join(ROOT, "data/apts.json")).list.map((a) => [a[0] + "|" + a[1], a]));
const BANDS = [[0, 18], [19, 22], [23, 25], [26, 29], [30, 34], [35, 40], [41, 45], [46, 51], [52, 99]];
const tot = (w) => w.reduce((s, x) => s + (x.w * x.h) / E.div, 0);
const med = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const hall = (c, py) => c === "복도식" || (c === "혼합식" && py <= 22) ? "복도식" : "계단식";

const S = [];
for (const [key, sizes] of Object.entries(E.apts)) {
  const a = info.get(key);
  if (!a) continue;
  for (const v of Object.values(sizes)) {
    if (v.src !== "실측") continue;
    const py = parseInt(v.py, 10), band = BANDS.findIndex(([lo, hi]) => py >= lo && py <= hi);
    S.push({ key, py, band, hall: hall(a[6], py), year: a[2], tot: tot(v.windows), windows: v.windows, long: v.windows.filter((w) => w.h >= 2000).length });
  }
}
const std = {}, report = [];
for (const h of ["복도식", "계단식"]) for (let b = 0; b < BANDS.length; b++) {
  // 복도식 18~24평(밴드 0~2)은 창 크기가 거의 같아 한 묶음으로 씁니다.
  const merged = h === "복도식" && b <= 2;
  const g = S.filter((x) => x.hall === h && (merged ? x.band <= 2 : x.band === b));
  if (g.length < 2) continue;
  const m = med(g.map((x) => x.tot));
  // 대표 = 합계가 가운데값에 가장 가까운 실제 한 세트
  const rep = [...g].sort((x, y) => Math.abs(x.tot - m) - Math.abs(y.tot - m))[0];
  // 검증: 한 단지씩 빼고 나머지 가운데값으로 맞혀 본다
  const errs = g.map((x) => { const rest = g.filter((y) => y.key !== x.key); return rest.length ? Math.abs(med(rest.map((y) => y.tot)) / x.tot - 1) : null; }).filter((e) => e != null);
  const err = errs.length ? Math.round(med(errs) * 100) : null;
  std[`${h}|${b}`] = { lo: merged ? 0 : BANDS[b][0], hi: merged ? 25 : BANDS[b][1], n: g.length, tot: Math.round(m), err, windows: rep.windows };
  report.push({ h, 평: merged ? "~25" : `${BANDS[b][0]}~${BANDS[b][1]}`, n: g.length, 자평: Math.round(m), 범위: `${Math.round(Math.min(...g.map((x) => x.tot)))}~${Math.round(Math.max(...g.map((x) => x.tot)))}`, 오차: err, 롱창: med(g.map((x) => x.long)), 창수: med(g.map((x) => x.windows.length)) });
}
E.std = std;
E.bands = BANDS;
fs.writeFileSync(path.join(ROOT, "data/estimates.json"), JSON.stringify(E));
console.log("표본", S.length);
for (const r of report) console.log(JSON.stringify(r));
