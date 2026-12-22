// 검색 노출(네이버·구글·다음) 기본 점검. 사용: node tools/seo_check.js
// 고칠 것은 "✗", 하면 좋은 것은 "△" 로 표시합니다. 결과만 알려 주고 파일은 고치지 않습니다.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const html = rd("index.html");
const SITE = "https://xn--s39awrz46e9li.kr/";
const out = { bad: [], soso: [], good: [] };
const bad = (m) => out.bad.push(m), soso = (m) => out.soso.push(m), good = (m) => out.good.push(m);
const meta = (attr, name) => { const m = html.match(new RegExp(`<meta[^>]+${attr}="${name}"[^>]*content="([^"]*)"`)) || html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]*${attr}="${name}"`)); return m && m[1]; };
const len = (s) => [...(s || "")].length;

// 제목·설명
const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
if (!title) bad("<title> 없음"); else if (len(title) > 40) soso(`제목 ${len(title)}자 — 검색 결과에서 잘릴 수 있음(30~40자 권장): ${title}`); else good(`제목 ${len(title)}자`);
if (!/샷시|창호/.test(title || "")) bad("제목에 '샷시' 또는 '창호'가 없음");
const desc = meta("name", "description");
if (!desc) bad("meta description 없음"); else if (len(desc) < 50 || len(desc) > 120) soso(`설명 ${len(desc)}자 (80~120자 권장)`); else good(`설명 ${len(desc)}자`);
if (!/<link[^>]+rel="canonical"/.test(html)) bad("canonical 링크 없음"); else good("canonical");
if (!/name="viewport"/.test(html)) bad("viewport(모바일) 없음");
if (/name="robots"[^>]*noindex/.test(html)) bad("robots 에 noindex — 검색에서 빠짐!");

// 공유 미리보기(카카오톡·네이버 밴드 등)
for (const p of ["og:title", "og:description", "og:image", "og:url", "og:type"]) if (!meta("property", p)) bad(`${p} 없음 (카톡 공유 미리보기)`);
const ogImg = meta("property", "og:image");
if (ogImg && ogImg.startsWith(SITE) && !fs.existsSync(path.join(ROOT, ogImg.slice(SITE.length)))) bad(`og:image 파일 없음: ${ogImg}`);
if (!meta("name", "twitter:card")) soso("twitter:card 없음 (X·일부 메신저 미리보기용, 선택)");
// 네이버·구글 사이트 소유 확인
if (!meta("name", "naver-site-verification")) soso("naver-site-verification 메타 없음 — 네이버 서치어드바이저 소유확인을 HTML 파일로 했다면 무시");
if (!meta("name", "google-site-verification") && !fs.readdirSync(ROOT).some((f) => /^google[0-9a-f]+\.html$/.test(f))) soso("구글 서치콘솔 소유확인 흔적 없음 — 등록했는지 확인");

// 업체 정보(JSON-LD)
const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch (e) { bad("JSON-LD 문법 오류: " + e.message); return null; } }).filter(Boolean);
const biz = ld.find((x) => /Business|Contractor/.test(x["@type"]));
if (!biz) bad("업체 정보(JSON-LD LocalBusiness 계열) 없음");
else {
  good(`업체 정보 ${biz["@type"]}`);
  for (const k of ["name", "telephone", "address", "url", "image"]) if (!biz[k]) bad(`JSON-LD 에 ${k} 없음`);
  for (const [k, why] of [["openingHoursSpecification", "영업시간"], ["geo", "지도 좌표"], ["priceRange", "가격대"], ["logo", "로고"]]) if (!biz[k]) soso(`JSON-LD 에 ${k}(${why}) 없음 — 알려 주시면 추가`);
  const phone = (rd("js/config.js").match(/PHONE:\s*"([^"]+)"/) || [])[1];
  if (phone && ![].concat(biz.telephone).includes(phone)) bad(`전화번호 불일치: JSON-LD ${biz.telephone} / config.js ${phone}`);
  if (phone && !html.includes(phone)) soso("본문 HTML 에 전화번호 글자가 없음(자바스크립트로만 표시되면 검색로봇이 못 볼 수 있음)");
}
if (!ld.some((x) => x["@type"] === "FAQPage")) soso("자주 묻는 질문(FAQPage) 구조화 데이터 없음 — 질문/답이 있으면 추가 권장");

// 본문 구조
const h1 = (html.match(/<h1/g) || []).length;
if (h1 !== 1) bad(`<h1> 이 ${h1}개 (1개 권장)`); else good("h1 1개");
const noAlt = [...html.matchAll(/<img(?![^>]*\balt=)[^>]*>/g)].length;
if (noAlt) bad(`alt 없는 이미지 ${noAlt}개`);
if (!/<html[^>]+lang="ko"/.test(html)) bad('<html lang="ko"> 아님');

// robots / sitemap / rss
const robots = fs.existsSync(path.join(ROOT, "robots.txt")) ? rd("robots.txt") : "";
if (!robots) bad("robots.txt 없음"); else {
  if (/Disallow:\s*\/\s*$/m.test(robots)) bad("robots.txt 가 사이트 전체를 막음");
  if (!/Sitemap:/i.test(robots)) soso("robots.txt 에 Sitemap 줄 없음"); else good("robots.txt");
}
const sm = fs.existsSync(path.join(ROOT, "sitemap.xml")) ? rd("sitemap.xml") : "";
if (!sm) bad("sitemap.xml 없음"); else {
  const lm = (sm.match(/<lastmod>([^<]+)/) || [])[1];
  const days = lm ? (Date.now() - Date.parse(lm)) / 864e5 : 999;
  if (days > 60) soso(`sitemap lastmod ${lm} — 오래됨 (node tools/bump_version.js)`); else good(`sitemap ${lm}`);
}
if (!fs.existsSync(path.join(ROOT, "rss.xml"))) soso("rss.xml 없음 (네이버 서치어드바이저 RSS 제출용)"); else good("rss.xml");

// 속도: 큰 파일
for (const dir of ["photos/cases", "photos"]) for (const f of fs.readdirSync(path.join(ROOT, dir))) {
  const p = path.join(ROOT, dir, f); if (!fs.statSync(p).isFile()) continue;
  const kb = fs.statSync(p).size / 1024;
  if (/\.(jpe?g|png|webp)$/i.test(f) && kb > 300) soso(`${dir}/${f} ${Math.round(kb)}KB — 300KB 이하로 줄이기 권장`);
}
const cases = JSON.parse(rd("data/cases.json"));
if (cases.length < 8) soso(`시공사례 ${cases.length}건 — 많을수록 검색·신뢰에 유리`); else good(`시공사례 ${cases.length}건`);

console.log(out.good.map((m) => "✓ " + m).join("\n"));
if (out.soso.length) console.log("\n하면 좋은 것\n" + out.soso.map((m) => "△ " + m).join("\n"));
if (out.bad.length) console.log("\n고칠 것\n" + out.bad.map((m) => "✗ " + m).join("\n"));
console.log(`\n결과: 고칠 것 ${out.bad.length} / 하면 좋은 것 ${out.soso.length}`);
process.exit(out.bad.length ? 1 : 0);
