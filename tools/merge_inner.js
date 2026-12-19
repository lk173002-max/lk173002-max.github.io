// 평면도로 센 내부창 개수를 data/inner.json 으로 모읍니다.
// 사용: node tools/merge_inner.js <조사결과.json> [...]
// 조사결과 모양: { "단지|주소": { "84": { 거실, 안방, 전면방, 뒤방, 주방, confidence, source, url, note } } }
// confidence 가 low·none 인 것은 버립니다. 견적 화면에는 개수만 넣습니다.
const fs = require("fs");
const K = ["거실", "안방", "전면방", "뒤방", "주방"];
const out = fs.existsSync("data/inner.json") ? JSON.parse(fs.readFileSync("data/inner.json", "utf8")) : {};
const n = { 넣음: 0, 버림: 0 };
for (const f of process.argv.slice(2)) {
  for (const [key, sizes] of Object.entries(JSON.parse(fs.readFileSync(f, "utf8")))) {
    for (const [m2, v] of Object.entries(sizes)) {
      if (!v || !["high", "mid"].includes(v.confidence) || K.some((k) => !Number.isInteger(v[k]))) { n.버림++; continue; }
      (out[key] = out[key] || {})[m2] = Object.fromEntries(K.map((k) => [k, v[k]]));
      n.넣음++;
    }
  }
}
fs.writeFileSync("data/inner.json", JSON.stringify(out));
console.log(`${Object.keys(out).length}단지, 넣음 ${n.넣음}평형, 버림 ${n.버림}평형`);
