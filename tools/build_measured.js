// 실측 엑셀에서 뽑은 창 치수(measured.jsonl)를 data/estimates.json 에 넣습니다.
// 사용: node tools/build_measured.js <measured.jsonl>
// 단지·평형·창 치수만 씁니다. 이름·연락처·동호수는 읽지도 싣지도 않습니다.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const apts = require(path.join(ROOT, "data/apts.json")).list.filter((a) => a[1].includes("고양"));
const E = require(path.join(ROOT, "data/estimates.json"));
const rows = fs.readFileSync(process.argv[2], "utf8").trim().split("\n").map(JSON.parse);

// 마을 이름 -> 법정동
const VILLAGE = { 무원: "행신동", 소만: "행신동", 신원당: "성사동", 백마: "마두동", 강촌: "마두동", 백송: "백석동", 후곡: "일산동", 호수: "장항동", 강선: "주엽동", 문촌: "주엽동", 중산: "중산동" };
// 이름만으로 못 찾는 단지는 직접 지정
const ALIAS = { "소만6": "소만성원6단지아파트", "소만10": "행신동성아파트입주자대표회의", "신원당1": "성사어울림마을1단지동문", "신원당7": "신원당동신1차" };
// 평면 유형이 섞여 믿기 어려운 파일은 뺍니다.
const SKIP = /구리시|행사|견적서 수정/;

function parse(o) {
  const f = o.f.replace(/\\/g, "/"), base = path.basename(f);
  if (SKIP.test(base) && !/\/행신동\/|\/성사동\//.test(f)) return null;
  let s = o.s.replace(/^-/, ""), village, no, m;
  if ((m = s.match(/^(무원|소만|신원당|호수|중산|백마)\s*(\d+)(?:단지)?[_ ]?/))) { village = m[1]; no = m[2]; s = s.slice(m[0].length); }
  else {
    const v = (base.match(/(무원|소만|신원당|백마|강촌|백송|후곡|호수|강선|문촌|중산)/) || [])[1];
    const n = (base.match(/(?:마을|신원당|무원|소만)[ _]*(\d+)\s*단지/) || [])[1];
    if ((m = s.match(/^(\d)(?:-|단지(?:[가-힣]+)?)(?=\d{2})/))) { no = m[1]; s = s.slice(m[0].length); village = v || (/무원/.test(f) ? "무원" : /신원당/.test(f) ? "신원당" : /백마/.test(f) ? "백마" : null); }
    else { village = v; no = n; }
  }
  const t = s.match(/^\s*(\d{2})\s*([AB])?/);
  if (!village || !no || !t) return null;
  const wins = o.wins.filter(([, , w, h]) => w >= 300 && w <= 10000 && h >= 300 && h <= 3000);
  if (wins.length < 3) return null;
  return { village, no: String(Number(no)), py: Number(t[1]), type: t[2] || "", round: /라운드/.test(o.s), wins, f, time: fs.statSync(o.f).mtimeMs };
}

function findApt(village, no) {
  const dong = VILLAGE[village], inDong = apts.filter((a) => a[1].includes(dong));
  const alias = ALIAS[village + no];
  if (alias) return inDong.find((a) => a[0] === alias);
  const key = village === "신원당" ? /신원당/ : new RegExp(village);
  const num = new RegExp(`(?<![\\d])${no}\\s*단지`);
  const hit = inDong.filter((a) => key.test(a[0]) && num.test(a[0]));
  return hit.length === 1 ? hit[0] : null;
}

const best = new Map(), unmatched = new Set();
for (const o of rows) {
  const r = parse(o);
  if (!r) continue;
  const a = findApt(r.village, r.no);
  if (!a) { unmatched.add(r.village + r.no); continue; }
  const k = `${a[0]}|${a[1]}#${r.py}`;
  const cur = best.get(k);
  // 같은 단지·평형이면: 라운드 아닌 것 > A타입 > 가장 최근 파일
  const rank = (x) => [x.round ? 0 : 1, x.type === "B" ? 0 : 1, x.time];
  const better = (x, y) => { const p = rank(x), q = rank(y); return (p[0] - q[0] || p[1] - q[1] || p[2] - q[2]) > 0; };
  if (!cur || better(r, cur.r)) best.set(k, { a, r });
}

// 공급 평형 -> 단지의 전용㎡ (정직한도움 평형 이름이 있으면 그대로, 없으면 전용/평 비율로)
function m2For(a, key, py) {
  const named = Object.entries((E.names || {})[key] || {}).find(([, v]) => String(v).split(/[^\d]+/).map(Number).includes(py));
  if (named) return Number(named[0]);
  let pick = null, err = 99;
  for (const [m2] of a[8]) { const e = Math.abs(m2 * 0.3911 - py); if (e < err) { err = e; pick = m2; } }
  return err <= py * 0.12 ? pick : null;
}

E.names = E.names || {};
const out = {}, taken = {}, dropped = [];
for (const { a, r } of [...best.values()].sort((x, y) => x.r.py - y.r.py)) {
  const key = `${a[0]}|${a[1]}`;
  const m2 = m2For(a, key, r.py);
  if (m2 == null) { dropped.push(`${a[0]} ${r.py}평(맞는 전용면적 없음)`); continue; }
  const err = Math.abs(m2 * 0.3911 - r.py);
  const prev = taken[key + m2];
  if (prev != null && prev <= err) { dropped.push(`${a[0]} ${r.py}평(같은 면적에 다른 평형)`); continue; }
  taken[key + m2] = err;
  // 평당 샷시 자평이 상식 밖이면(양식 잔여값 등) 빼고 알려 줍니다.
  const per = r.wins.reduce((t, [, , w, h]) => t + (w * h) / 90000, 0) / r.py;
  if (per < 4 || per > 14) { dropped.push(`${a[0]} ${r.py}평(치수 합계 이상 ${per.toFixed(1)}/평)`); continue; }
  const count = {};
  const windows = r.wins.map(([sec, side, w, h]) => {
    const fix = /fix/i.test(sec), kind = fix ? "고정창" : /이중/.test(sec) ? "이중창" : "외부창";
    const name = (/^(앞|뒤)/.test(side) ? side[0] + " " : "") + kind;
    count[name] = (count[name] || 0) + 1;
    return { pos: `${name} ${count[name]}`, w, h, kind: fix ? "고정창" : h >= 1800 ? "롱창" : "하프창" };
  });
  (out[key] = out[key] || {})[m2] = { py: r.py + "평", m2, src: "실측", windows };
  const names = (E.names[key] = E.names[key] || {});
  if (!names[m2]) names[m2] = r.py + "평";
}
// 평면도로 어림했던 자료는 실측이 있으면 지웁니다.
for (const key of Object.keys(out)) delete E.apts[key.split("|")[0]];
Object.assign(E.apts, out);
fs.writeFileSync(path.join(ROOT, "data/estimates.json"), JSON.stringify(E));
console.log("실측 단지", Object.keys(out).length, "평형", Object.values(out).reduce((s, v) => s + Object.keys(v).length, 0));
console.log("남은 어림 자료:", Object.keys(E.apts).filter((k) => !k.includes("|")).join(", ") || "없음");
console.log("목록에서 못 찾음:", [...unmatched].join(" "));
console.log("제외:", dropped.join(" / "));
const gu = {}; for (const k of Object.keys(out)) { const g = (k.match(/덕양구|일산동구|일산서구/) || ["?"])[0]; (gu[g] = gu[g] || []).push(`${k.split("|")[0]}(${Object.values(out[k]).map((v) => v.py).join(",")})`); }
for (const [g, v] of Object.entries(gu)) console.log("##", g, v.length, v.join(" "));
