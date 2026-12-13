// 전화 상담용 견적 계산. 홈페이지와 같은 공식(data/estimates.json)을 씁니다.
// 사용:
//   node tools/quote.js <단지명 일부> [평형]            단지 찾기 + 평형별 실측/확인 자료와 금액
//   node tools/quote.js --wins 2700x2300,1200x1200     창 치수(mm)로 바로 금액 계산
// 실측이 없는 평형은 홈페이지가 비슷한 집으로 "추정"합니다. 그 금액은 홈페이지 화면에서 확인하세요.
const E = require("../data/estimates.json");
const LIST = require("../data/apts.json").list;
const V = require("../data/verified.json");
const KCC_LESS = 300000; // js/app.js 와 같게 유지
const up = (v) => Math.ceil(v / 10000) * 10000;
const won = (n) => n.toLocaleString("ko-KR") + "원";
const toPy = (m2) => Math.round(m2 * 0.4023);

function calc(wins) {
  const tot = Math.round(wins.reduce((s, w) => s + (w.w * w.h) / E.div, 0) * 10) / 10;
  const add = tot >= E.extra[0][0] ? E.extra[1][1] : E.extra[0][1];
  const est = Math.round(tot * E.unit + add);
  return { tot, vat: up(Math.round(est * (1 + E.vat))), est: up(est) };
}
const line = (r) => `샷시 ${r.tot}평(자) → LX하우시스 ${won(r.vat)} / KCC창호 ${won(Math.max(0, r.vat - KCC_LESS))} (부가세 포함, 미포함 ${won(r.est)})`;

const args = process.argv.slice(2);
if (!args.length) { console.log("사용: node tools/quote.js <단지명> [평형]  |  --wins 2700x2300,1200x1200"); process.exit(1); }
if (args[0] === "--wins") {
  const wins = args[1].split(",").map((s) => { const [w, h] = s.toLowerCase().split(/[x×*]/).map(Number); return { w, h }; });
  if (wins.some((w) => !(w.w > 0 && w.h > 0))) { console.error("치수는 가로x세로(mm), 쉼표로 구분: 2700x2300,1200x1200"); process.exit(1); }
  wins.forEach((w, i) => console.log(`  창 ${i + 1}: ${w.w}×${w.h}`));
  console.log(line(calc(wins)));
  process.exit(0);
}
const norm = (s) => String(s).toLowerCase().replace(/[\s·\-()]/g, "").replace(/아파트$/, "");
const q = norm(args[0]), wantPy = args[1] && parseInt(args[1], 10);
const found = LIST.filter((a) => norm(a[0] + a[1]).includes(q) || norm(a[0]).includes(q)).slice(0, 8);
if (!found.length) { console.log("찾는 단지가 없습니다. 이름을 줄이거나 동 이름을 넣어 보세요."); process.exit(1); }
for (const a of found) {
  const key = a[0] + "|" + a[1];
  console.log(`\n■ ${a[0]} (${a[1]}) ${a[2] || "?"}년 준공 · ${a[3]}세대 · ${a[6]} · 관리사무소 ${a[9] || "-"}`);
  const est = E.apts[key] || E.apts[a[0]] || {}, ver = V[key] || {}, base = (E.base || {})[key] || {};
  for (const [m2] of a[8]) {
    const py = toPy(m2);
    if (wantPy && Math.abs(py - wantPy) > 1) continue;
    const k = Object.keys(est).find((x) => Math.abs(Number(x) - m2) <= 1);
    const vk = Object.keys(ver).find((x) => Math.abs(Number(x) - m2) <= 1);
    const bk = Object.keys(base).find((x) => Math.abs(Number(x) - m2) <= 1);
    let txt = `  전용 ${m2}㎡(약 ${py}평): `;
    if (bk) txt += `단지 기준가 ${won(up(base[bk]))} (부가세 포함)`;
    else if (k && est[k].windows && est[k].windows.length) {
      const w = est[k].windows;
      txt += `${est[k].src || "자료"} 창 ${w.length}개 [${w.map((x) => `${x.w}×${x.h}${x.kind === "고정창" ? "(고정)" : ""}`).join(", ")}]\n      ${line(calc(est[k].windows))}`;
    } else if (vk) txt += `평면도 확인: 바깥 창 ${ver[vk].count}개(롱창 ${ver[vk].long}) — 치수는 추정, 홈페이지에서 확인`;
    else txt += "실측 없음 — 홈페이지에서 추정 금액 확인, 정확한 금액은 실측 필요";
    console.log(txt);
  }
}
