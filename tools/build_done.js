// 블로그 시공사례(data/blog_cases.json)를 아파트 목록(data/apts.json)과 맞춰
// "실제 시공한 단지" 표시용 data/done.json 을 만듭니다.
// 사용: node tools/build_done.js        (못 맞춘 글 목록도 함께 보여 줍니다)
// 틀린 단지에 "시공했다"고 표시하면 안 되므로, 지역이 맞고 이름이 한 단지로만 좁혀질 때만 넣습니다.
// 사람이 확인한 대응은 tools/done_map.json 에 { "글번호": "단지이름|주소" } 로 적습니다 (빈 값 "" 은 표시 안 함).
const fs = require("fs");
const norm = (s) => String(s || "").toLowerCase().replace(/[\s·\-()]/g, "").replace(/아파트$/, "");
const apts = JSON.parse(fs.readFileSync("data/apts.json", "utf8")).list.map((a) => ({ name: a[0], addr: a[1], key: norm(a[0]), akey: a[1].replace(/\s/g, "") }));
const cases = JSON.parse(fs.readFileSync("data/blog_cases.json", "utf8"));
const MAP = fs.existsSync("tools/done_map.json") ? JSON.parse(fs.readFileSync("tools/done_map.json", "utf8")) : {};
// 블로그 글 속 지도에 표시된 장소(이름·도로명 주소). 글 제목으로 못 맞출 때 이 이름으로 한 번 더 맞춥니다.
// 만드는 법: claude-work/naver/pw/mapof.js 로 읽어 { "글번호": { name, addr } } 로 저장.
const PLACES = fs.existsSync("tools/done_places.json") ? JSON.parse(fs.readFileSync("tools/done_places.json", "utf8")) : {};
const placeCase = (pl) => ({
  complex: pl.name,
  region: pl.addr.replace(/특별시|광역시|특별자치시|특별자치도/g, "").split(/\s+/).filter((t) => /[시군구]$/.test(t) || /^(서울|부산|대구|인천|광주|대전|울산|세종)$/.test(t) || /도$/.test(t)).filter((t) => t !== "경기도").join(" "),
});
const byId = new Map(apts.map((a) => [a.name + "|" + a.addr, a]));

// 숫자가 잘려서 맞는 일(1단지 ↔ 10단지)을 막습니다.
const inside = (big, small) => {
  let i = -1;
  while ((i = big.indexOf(small, i + 1)) >= 0) {
    const before = big[i - 1] || "", after = big[i + small.length] || "";
    if (!(/\d/.test(before) && /^\d/.test(small)) && !(/\d/.test(after) && /\d$/.test(small))) return true;
  }
  return false;
};
function match(c) {
  const toks = c.region.split(/\s+/).filter(Boolean);
  if (!toks.length) return [null, "지역 없음"];
  const pool = apts.filter((a) => toks.every((t) => a.akey.includes(t) || (/[시군]$/.test(t) && a.akey.includes(t.slice(0, -1)))));
  const nc = norm(c.complex);
  const exact = pool.filter((a) => a.key === nc);
  if (exact.length === 1) return [exact[0], ""];
  const part = pool.filter((a) => inside(a.key, nc) || (a.key.length >= 4 && inside(nc, a.key)));
  if (part.length === 1) return [part[0], ""];
  // 표기가 다른 경우(후곡13단지 ↔ 일산후곡마을13단지태영): 낱말과 단지 번호가 모두 들어 있고 한 곳으로만 좁혀질 때.
  const parts = (c.complex.replace(/마을|아파트|관리사무소/g, " ").match(/\d+(?:-\d+)?|[가-힣A-Za-z]+/g) || []).filter((t) => !/^(단지|차)$/.test(t));
  const words = parts.filter((t) => !/^\d/.test(t) && t.length >= 2), nums = parts.filter((t) => /^\d/.test(t));
  const hasDong = /[동면읍리가]$/.test(c.region.split(/\s+/).pop());
  const enough = words.length && (nums.length || words.length > 1 || words[0].length >= 3 || hasDong);
  if (!enough || /^(주택|상가|신축|주택단지)$/.test(c.complex.trim())) return [null, part.length ? `후보 ${part.length}곳` : "이름만으로는 알 수 없음"];
  const loose = pool.filter((a) => words.every((w) => a.key.includes(norm(w))) && nums.every((n) => inside(a.key, n)));
  if (loose.length === 1) return [loose[0], ""];
  return [null, loose.length ? `후보 ${loose.length}곳: ${loose.slice(0, 4).map((a) => a.name).join(", ")}` : "목록에 없음"];
}

const done = {}, miss = [];
for (const c of cases) {
  let a = null, why = "";
  if (c.id in MAP) { a = byId.get(MAP[c.id]) || null; why = MAP[c.id] ? "대응표의 단지를 못 찾음" : "대응표에서 제외"; }
  else {
    [a, why] = match(c);
    if (!a && PLACES[c.id]) { const [a2, why2] = match(placeCase(PLACES[c.id])); if (a2) a = a2; else why += ` / 지도: ${PLACES[c.id].name} (${PLACES[c.id].addr}) → ${why2}`; }
  }
  if (!a) { miss.push(`${c.id}  ${c.region} | ${c.complex}  → ${why}`); continue; }
  // 글이 여러 개면 최신 글부터 (blog_cases.json 이 최신순)
  (done[a.name + "|" + a.addr] ||= []).push({ id: c.id, title: c.title, date: c.date });
}
fs.writeFileSync("data/done.json", JSON.stringify(done));
const n = Object.keys(done).length;
console.log(`시공 글 ${cases.length}개 중 ${cases.length - miss.length}개를 단지 ${n}곳에 맞췄습니다. 못 맞춘 글 ${miss.length}개:`);
console.log(miss.join("\n"));
