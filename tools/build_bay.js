// 사장님 규칙: 평형 → 베이(창 개수) → 롱창/하프창 개수가 같은 실측 집끼리 칸별 중앙값을 data/estimates.json 의 bay 에 넣습니다.
// 사용: node tools/build_standard.js 다음에 node tools/build_bay.js
const fs = require("fs");
const file = __dirname + "/../data/estimates.json";
const E = JSON.parse(fs.readFileSync(file, "utf8"));
const info = new Map(require("../data/apts.json").list.map((a) => [a[0] + "|" + a[1], a]));
const med = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const groups = {};
for (const [key, sizes] of Object.entries(E.apts)) for (const v of Object.values(sizes)) {
  const a = info.get(key); if (!a || v.src !== "실측") continue;
  const py = parseInt(v.py, 10), main = v.windows.filter((w) => w.kind !== "고정창");
  const hall = a[6] === "복도식" || (a[6] === "혼합식" && py <= 22) ? "복도식" : "계단식";
  const band = E.bands.find(([x, y]) => py >= x && py <= y).join("~");
  const L = main.filter((w) => w.kind === "롱창").sort((x, y) => y.w - x.w), H = main.filter((w) => w.kind !== "롱창").sort((x, y) => y.w - x.w);
  for (const scope of [String(py), band]) ((groups[`${hall}|${scope}|${main.length}|${L.length}|${H.length}`] ||= []).push({ L, H }));
}
const bay = {};
for (const [k, list] of Object.entries(groups)) {
  if (list.length < 2) continue;
  const pick = (t, i) => [Math.round(med(list.map((x) => x[t][i].w)) / 50) * 50, Math.round(med(list.map((x) => x[t][i].h)) / 50) * 50];
  const [hall, scope, n, nl, nh] = k.split("|");
  const w = []; for (let i = 0; i < +nl; i++) w.push(pick("L", i)); for (let i = 0; i < +nh; i++) w.push(pick("H", i));
  (bay[`${hall}|${scope}|${n}`] ||= []).push({ l: +nl, h: +nh, n: list.length, w });
}
for (const v of Object.values(bay)) v.sort((a, b) => b.n - a.n);
E.bay = bay;
fs.writeFileSync(file, JSON.stringify(E));
console.log("bay 그룹", Object.keys(bay).length);
