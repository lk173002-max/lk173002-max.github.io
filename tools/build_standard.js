// 실측 자료에서 "표준 치수"(복도식/계단식 × 평형대)를 만들고, 맞는 정도(오차)를 재서 data/estimates.json 의 std 에 넣습니다.
// 사용: node tools/build_standard.js   (build_measured.js 다음에 실행)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const E = require(path.join(ROOT, "data/estimates.json"));
const info = new Map(require(path.join(ROOT, "data/apts.json")).list.map((a) => [a[0] + "|" + a[1], a]));
const BANDS = [[0, 13], [14, 17], [18, 19], [20, 22], [23, 25], [26, 29], [30, 34], [35, 40], [41, 45], [46, 51], [52, 99]];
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
// 지역마다 집 모양이 달라 지역별 표준을 먼저 만들고, 표본이 없는 칸은 전체 표준을 씁니다.
const REGIONS = ["고양", "부천", "수원", "구리", "남양주", "시흥", "광명", "군포", "서울", "인천", "안양", "의왕", "용인", "오산", "안산", "화성", "평택", "대전", "청주", "공주", "천안", "전주", "원주", "세종", "충주", "계룡", "예산", "익산", "논산", "금산", "아산", "당진", "서산"];
const std = {}, report = [];
for (const region of ["", ...REGIONS]) {
const pool = region ? S.filter((x) => x.key.split("|")[1].includes(region)) : S;
const pre = region ? region + "|" : "";
for (const h of ["복도식", "계단식"]) for (let b = 0; b < BANDS.length; b++) {
  if (b === 0) {
    if (!pre) std[`${h}|0`] = { lo: 0, hi: 13, longs: 1, n: 0, tot: 85, err: null, windows: [{ pos: "앞 외부창 1", w: 2700, h: 2300, kind: "롱창" }, { pos: "뒤 외부창 1", w: 1200, h: 1200, kind: "하프창" }] };
    continue;
  }
  let g = pool.filter((x) => x.hall === h && x.band === b);
  // 복도식 18·21·24평은 앞창 모양(롱창 2개 / 롱창 1개+하프창)끼리 비슷합니다. 표본이 많은 모양을 기본값으로 씁니다.
  let longs = null;
  if (h === "복도식" && b <= 4) {
    const by = {};
    g = g.filter((x) => x.long <= 2);
    for (const x of g) if (x.long <= 2) (by[x.long] = by[x.long] || []).push(x); // 롱창 3개 이상은 계단식 구조가 섞인 것
    const top = Object.entries(by).sort((p, q) => q[1].length - p[1].length || q[0] - p[0])[0];
    if (top && top[1].length >= 2) { longs = Number(top[0]); g = top[1]; }
  }
  if (g.length < 2) continue;
  const m = med(g.map((x) => x.tot));
  // 대표 = 합계가 가운데값에 가장 가까운 실제 한 세트
  const cnt = (x) => x.windows.filter((w) => w.kind !== "고정창").length;
  const freq = {};
  for (const x of g) freq[cnt(x)] = (freq[cnt(x)] || 0) + 1;
  const mode = Number(Object.entries(freq).sort((p, q) => q[1] - p[1] || p[0] - q[0])[0][0]);
  const rep = g.filter((x) => cnt(x) === mode).sort((x, y) => Math.abs(x.tot - m) - Math.abs(y.tot - m))[0];
  // 검증: 한 단지씩 빼고 나머지 가운데값으로 맞혀 본다
  const errs = g.map((x) => { const rest = g.filter((y) => y.key !== x.key); return rest.length ? Math.abs(med(rest.map((y) => y.tot)) / x.tot - 1) : null; }).filter((e) => e != null);
  const err = errs.length ? Math.round(med(errs) * 100) : null;
  std[`${pre}${h}|${b}`] = { lo: BANDS[b][0], hi: BANDS[b][1], longs, n: g.length, tot: Math.round(m), err, windows: rep.windows };
  report.push({ 지역: pre || "전체", h, 평: `${BANDS[b][0]}~${BANDS[b][1]}`, 기본모양: longs, n: g.length, 자평: Math.round(m), 범위: `${Math.round(Math.min(...g.map((x) => x.tot)))}~${Math.round(Math.max(...g.map((x) => x.tot)))}`, 오차: err, 롱창: med(g.map((x) => x.long)), 창수: med(g.map((x) => x.windows.length)) });
}
}
// 가까운 집 찾기용 표본: [단지키, 전용㎡, 준공연도, 복도/계단, 지역, 창 수(고정창 제외), 전용1㎡당 자평]
E.samples = [];
for (const [key, sizes] of Object.entries(E.apts)) {
  const a = info.get(key);
  if (!a) continue;
  for (const [m2, v] of Object.entries(sizes)) {
    if (v.src !== "실측") continue;
    E.samples.push([key, Number(m2), a[2] || 2000, hall(a[6], parseInt(v.py, 10)), a[1].split(" ").slice(0, 2).join(" "), v.windows.filter((w) => w.kind !== "고정창").length, Math.round((tot(v.windows) / Number(m2)) * 1000) / 1000]);
  }
}
E.std = std;
E.bands = BANDS;
fs.writeFileSync(path.join(ROOT, "data/estimates.json"), JSON.stringify(E));
console.log("표본", S.length);
for (const r of report) console.log(JSON.stringify(r));
