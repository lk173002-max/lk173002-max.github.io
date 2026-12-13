// 네이버 블로그 시공사례(blog_cases.json) → data/blog_cases.json (홈페이지 시공사례 목록·상세용)
// 사용: node tools/build_cases.js <blog_cases.json>
// 블로그 글 중 사장님이 확인하지 않은 문구(공식 대리점, 본사 보증, 공장 번지 등)는 옮기지 않습니다.
const fs = require("fs"), path = require("path");
const src = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const BAD = /공식|대리점|보증|\d+\s*년|내국인|외국인|감일|번지|%|최고|완벽|독보|획기|AI 활용|010|전화|문의|혜택|무상|할인|이벤트|업그레이드|중간 마진|하청|비슷한 간판|업체가|아래\s?사진|사진은|📌|한눈에|소개해 드릴게요|보여드릴게요|다녀왔습니다/;
const region = (r) => (r || "").replace(/특별시|광역시|특별자치시|특별자치도/g, "").replace(/^경기도 /, "").trim();
const out = [];
for (const c of src.cases) {
  const dir = path.join("photos/blog", c.id);
  const n = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".jpg")).length : 0;
  if (!n) continue;
  const sents = (c.summary || "").replace(/\s+/g, " ").split(/(?<=[.!?]|습니다|했어요|어요|해요)\s+/)
    .map((s) => s.trim().replace(c.title.replace(/\s*\|.*$/, "").trim(), "").trim()).filter((s) => s.length > 8 && s !== c.title && !c.title.includes(s) && !BAD.test(s));
  out.push({
    id: c.id, title: c.title.replace(/\s*\|.*$/, "").replace(/-\s*(공간인테리어|공간창호)\s*-/g, "").trim(), date: c.date,
    region: region(c.region), complex: c.complex || "", brand: (c.brand || []).join(" · "),
    text: sents.slice(0, 4), n, url: c.url,
  });
}
out.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
fs.writeFileSync("data/blog_cases.json", JSON.stringify(out));
console.log("cases", out.length, "photos", out.reduce((a, c) => a + c.n, 0));
