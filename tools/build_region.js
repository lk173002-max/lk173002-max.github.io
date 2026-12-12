// 고양 이외 지역: 실측 엑셀에서 뽑은 창 치수를 data/estimates.json 에 더합니다. (이미 있는 단지는 건드리지 않음)
// 사용: node tools/build_region.js <measured.jsonl> <지역...>   예) node tools/build_region.js m.jsonl 부천 수원
// 단지·평형·창 치수만 씁니다. 이름·연락처·동호수는 읽지도 싣지도 않습니다.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const LIST = require(path.join(ROOT, "data/apts.json")).list;
const E = require(path.join(ROOT, "data/estimates.json"));
const [, , file, ...regions] = process.argv;
const rows = fs.readFileSync(file, "utf8").trim().split("\n").map(JSON.parse);

const VILLAGES = "한아름 반달 사랑 연화 꿈동산 꿈 포도 은하수 은하 중흥 보람 미리내 그린타운 무지개 다정한 진달래 푸른 하얀 라일락 덕유 설악 금강 복사골 한라".split(" ");
const BUILDERS = "건영 서안 대원 쌍용 효성 대우 동부 극동 두산 신동아 영남 삼보 뉴서울 동남 아주 라이프 현대 삼환 동아 동성 한국 동원 삼익 선경 벽산 청구 신안 금호 한양 한신 동신 우성 삼성 풍림 풍산 세라믹 태영 부영 신성 유림 상록 코오롱 롯데 대림 럭키 엘지 LG 신안 성원 우방 진흥 한일 동보 주공 뜨란채 신일 염광 성지 서광 진덕 임광 화성 벽적골 청명 황골 살구골 신나무실 영통".split(" ");
const norm = (s) => s.replace(/\s|,|\.|\(.*?\)|아파트|마을|_/g, "");
const tokens = (s) => {
  let t = norm(s);
  const v = VILLAGES.find((x) => t.includes(x));
  const b = [...new Set(BUILDERS.filter((x) => t.includes(x) && !(x === "동아" && t.includes("신동아") && !t.replace(/신동아/g, "").includes("동아"))))];
  return { v, b, n: (t.match(/(\d+)단지/) || [])[1] };
};
const MAP = process.env.MAP ? JSON.parse(fs.readFileSync(process.env.MAP, "utf8")) : {};
const hasData = (k, name) => E.apts[k] || E.apts[name];

const best = new Map();
let seen = 0, nomatch = new Map();
for (const o of rows) {
  const f = o.f.replace(/\\/g, "/").replace(/\/대전\([^/]*\)?[^/]*\//, "/");
  const region = regions.find((r) => path.basename(f).includes(r)) || regions.find((r) => f.includes(r));
  if (!region || /행사/.test(path.basename(f))) continue;
  const base = path.basename(f).replace(/\.\w+$/, "").replace(/^[\d_]+/, "").replace(/(_\d+)+(_KCC|_kcc)?$/, "");
  const sheet = o.s;
  const m = sheet.match(/(?<!\d)([1-7]\d)(?!\d)\s*(평)?\s*([ABab])?/);
  if (!m) continue;
  const wins = o.wins.filter(([, , w, h]) => w >= 300 && w <= 10000 && h >= 300 && h <= 3000);
  if (wins.length < 2) continue;
  const py = Number(m[1]), per = wins.reduce((t, [, , w, h]) => t + (w * h) / 90000, 0) / py;
  if (per < 4 || per > 14) continue;
  seen++;
  const text = (base + " " + sheet.replace(m[0], " ")).replace(/(영통|권선|장안|팔달|덕양|일산동|일산서)구/g, " ");
  const METRO = ["서울", "인천", "대전", "대구", "부산", "광주광역", "울산", "세종"];
  const inRegion = LIST.filter((a) => { const [p, c = ""] = a[1].split(" "); return METRO.includes(region) ? p.startsWith(region) : p !== "서울특별시" && !/광역시$/.test(p) && c.startsWith(region); });
  let cand = [];
  for (const a of inRegion) {
    const t = tokens(a[0]);
    const dong = (a[1].match(/\s(\S+?)\d*동(?=\s|\d|$)/) || [])[1];
    const q = tokens(dong ? text.split(dong + "동").join(" ") : text);
    if (t.v !== q.v && !(!t.v && t.b.filter((x) => q.b.includes(x)).length >= 2)) continue;
    if (t.n && q.n && t.n !== q.n) continue;
    const common = t.b.filter((x) => q.b.includes(x)).length;
    // 건설사 이름이 하나는 맞아야 합니다. (마을 이름만으로는 단지를 정하지 않음)
    if (!common) continue;
    const dongHit = dong && text.includes(dong) ? 1 : 0;
    if (!q.v && !dongHit) continue;
    cand.push({ a, score: common * 4 - (t.b.length - common) - (q.b.length - common) + dongHit + (t.n && t.n === q.n ? 3 : 0) });
  }
  cand.sort((x, y) => y.score - x.score);
  // 건설사 이름으로 못 찾으면: 파일 이름의 동네와 단지 이름이 둘 다 맞는 것 하나만 인정
  if (!cand.length || (cand[1] && cand[1].score === cand[0].score)) {
    const flat = norm(base).replace(/재실측|[-@]/g, "");
    const hits = [];
    for (const a of inRegion) {
      const dong = (a[1].match(/\s(\S+?)\d*(동|읍|면)(?=\s|\d|$)/) || [])[1];
      if (!dong || !flat.includes(dong)) continue;
      const core = norm(a[0]).replace(new RegExp("^" + dong + "동?"), "");
      if (core.length >= 2 && flat.includes(core)) hits.push({ a, score: core.length });
    }
    hits.sort((x, y) => y.score - x.score);
    if (hits.length && !(hits[1] && hits[1].score === hits[0].score)) cand = [hits[0]];
  }
  // 한 파일이 붙어 있는 두 단지(예: 삼보·영남)를 함께 잰 경우에는 둘 다에 넣습니다.
  // 차수·단지 번호가 어긋나거나, 파일에 적힌 동네와 다른 동네의 단지는 버립니다.
  const nums = (t) => [...t.matchAll(/(\d+)(차|단지)/g)].map((x) => x[1]);
  const dongOf = (a) => (a[1].match(/\s([가-힣]{1,4}?)\d*동(?=\s|\d|$)/) || [])[1];
  const named = [...new Set(inRegion.map(dongOf).filter(Boolean))].filter((d) => base.includes(d + "동"));
  const fn = nums(base);
  cand = cand.filter((c) => {
    const an = nums(c.a[0]);
    if (fn.length && an.length && !fn.some((x) => an.includes(x))) return false;
    return !named.length || named.includes(dongOf(c.a));
  });
  // 사람이 확인한 파일 이름 → 단지 대응표(MAP 환경변수)가 있으면 그것을 씁니다.
  if (MAP[base]) { const a = LIST.find((x) => x[0] + "|" + x[1] === MAP[base]); if (a) cand = [{ a, score: 99 }]; }
  const top = cand.filter((c) => c.score === cand[0].score);
  if (!cand.length || top.length > (tokens(text).v ? 3 : 1)) { nomatch.set(base, (nomatch.get(base) || 0) + 1); continue; }
  for (const { a } of top) {
  const k = `${a[0]}|${a[1]}`;
  if (hasData(k, a[0])) continue;
  const r = { py, wins, round: /라운드/.test(sheet), type: (m[3] || "").toUpperCase(), time: fs.statSync(o.f).mtimeMs };
  const rank = (x) => [x.round ? 0 : 1, x.type === "B" ? 0 : 1, x.time];
  const key = `${k}#${py}`, cur = best.get(key);
  const p = rank(r), c = cur && rank(cur.r);
  if (!cur || (p[0] - c[0] || p[1] - c[1] || p[2] - c[2]) > 0) best.set(key, { a, r });
  }
}

const byApt = new Map();
for (const { a, r } of best.values()) { const k = a[0] + "|" + a[1]; (byApt.get(k) || byApt.set(k, { a, list: [] }).get(k)).list.push(r); }
E.names = E.names || {};
let nApt = 0, nSize = 0;
for (const [key, { a, list }] of byApt) {
  const pairs = [], used = new Set(), done = new Set();
  for (const r of list) for (const [m2] of a[8]) { const e = Math.abs(m2 * 0.3911 - r.py); if (e <= r.py * 0.12) pairs.push({ r, m2, e }); }
  pairs.sort((x, y) => x.e - y.e);
  for (const { r, m2 } of pairs) {
    if (used.has(m2) || done.has(r)) continue;
    used.add(m2); done.add(r);
    const count = {};
    const windows = r.wins.map(([sec, side, w, h]) => {
      const fix = /fix/i.test(sec), kind = fix ? "고정창" : /이중/.test(sec) ? "이중창" : "외부창";
      const name = (/^(앞|뒤)/.test(side) ? side[0] + " " : "") + kind;
      count[name] = (count[name] || 0) + 1;
      return { pos: `${name} ${count[name]}`, w, h, kind: fix ? "고정창" : h >= 1800 ? "롱창" : "하프창" };
    });
    (E.apts[key] = E.apts[key] || {})[m2] = { py: r.py + "평", m2, src: "실측", windows };
    (E.names[key] = E.names[key] || {})[m2] = r.py + "평";
    nSize++;
  }
  if (E.apts[key]) nApt++;
}
fs.writeFileSync(path.join(ROOT, "data/estimates.json"), JSON.stringify(E));
console.log(regions.join(","), "읽은 평형표", seen, "→ 새 단지", nApt, "평형", nSize);
const g = {}; for (const [k] of byApt) if (E.apts[k]) { const r = regions.find((x) => k.includes(x)); (g[r] = g[r] || []).push(k.split("|")[0]); }
for (const [r, v] of Object.entries(g)) console.log("##", r, v.join(" / "));
console.log("못 맞춘 파일", nomatch.size, [...nomatch.keys()].slice(0, 40).join(" ; "));
