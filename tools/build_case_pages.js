// 시공사례를 글마다 따로 된 쪽(cases/<글번호>.html)으로 만듭니다. 네이버·구글이 글 하나하나를 읽을 수 있게 하려는 것입니다.
// 사용: node tools/build_case_pages.js   (blog_cases.json 이나 done.json 이 바뀌면 다시 돌립니다)
// 함께 고치는 것: sitemap.xml(전체 글 주소), rss.xml(최근 글 20개), cases.html(전체 목록 링크)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const wr = (f, s) => fs.writeFileSync(path.join(ROOT, f), s.replace(/\r?\n/g, "\r\n"));
const SITE = "https://xn--s39awrz46e9li.kr/";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const all = JSON.parse(rd("data/blog_cases.json"));
const done = JSON.parse(rd("data/done.json"));
const ver = (rd("index.html").match(/\?v=(\d{8}[a-z]*)/) || [])[1];
const aptOf = {}; // 글번호 → 단지 이름(공식 목록의 이름)
for (const [k, v] of Object.entries(done)) for (const p of v) aptOf[p.id] = k.split("|")[0];
const sameApt = {}; // 글번호 → 같은 단지의 다른 글
for (const v of Object.values(done)) for (const p of v) sameApt[p.id] = v.map((x) => x.id).filter((id) => id !== p.id);
const byId = new Map(all.map((c) => [c.id, c]));
const area = (r) => (r || "").split(" ")[0] || "기타";
const pic = (id, i) => `photos/blog/${id}/${String(i).padStart(2, "0")}.jpg`;
const card = (c) => `<a class="case cs-card" href="cases/${c.id}.html">
      <div class="case-img"><img src="${pic(c.id, 1)}" alt="${esc(c.title)}" loading="lazy" width="900" height="675"></div>
      <b>${esc(c.title)}</b><small>${esc(c.region)} · 사진 ${c.n}장</small></a>`;

const dir = path.join(ROOT, "cases");
fs.mkdirSync(dir, { recursive: true });
for (const f of fs.readdirSync(dir)) if (/^\d+\.html$/.test(f)) fs.unlinkSync(path.join(dir, f));

for (const c of all) {
  const where = [c.region, c.complex].filter(Boolean).join(" ");
  const title = `${c.title} | 공간창호 시공사례`;
  const desc = `${where} 샷시 교체 현장 사진 ${c.n}장${c.date ? ` (${c.date})` : ""}. ${c.brand ? c.brand + " 창호로 " : ""}공간창호 직영 시공팀이 직접 시공했습니다.`.replace(/\s+/g, " ");
  const url = `${SITE}cases/${c.id}.html`;
  const intro = `${where} 현장입니다. ${c.brand ? c.brand + " 창호로 " : ""}샷시를 교체했습니다.`.replace(/\s+/g, " ");
  const text = [intro, ...c.text];
  const gap = Math.max(1, Math.ceil(c.n / text.length));
  let body = "", t = 0;
  for (let i = 1; i <= c.n; i++) {
    if ((i - 1) % gap === 0 && t < text.length) body += `<p class="cs-p">${esc(text[t++])}</p>\n`;
    body += `<figure class="cs-ph"><img src="${pic(c.id, i)}" alt="${esc(where)} 샷시 교체 시공 사진 ${i}" loading="${i < 3 ? "eager" : "lazy"}"></figure>\n`;
  }
  while (t < text.length) body += `<p class="cs-p">${esc(text[t++])}</p>\n`;
  const same = (sameApt[c.id] || []).map((id) => byId.get(id)).filter(Boolean).slice(0, 4);
  const near = all.filter((x) => x.id !== c.id && area(x.region) === area(c.region) && !same.includes(x)).slice(0, 4);
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: c.title, datePublished: c.date || undefined, image: Array.from({ length: Math.min(c.n, 3) }, (_, i) => SITE + pic(c.id, i + 1)),
    author: { "@type": "Organization", name: "공간창호", url: SITE }, publisher: { "@type": "Organization", name: "공간창호", url: SITE }, mainEntityOfPage: url, description: desc };
  wr(`cases/${c.id}.html`, `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<base href="../">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#aa2d29">
<meta name="robots" content="index,follow">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="공간창호">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}${pic(c.id, 1)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="css/style.css?v=${ver}">
<link rel="stylesheet" href="css/pro.css?v=${ver}">
<link rel="stylesheet" href="css/cases.css?v=${ver}">
<link rel="stylesheet" href="css/bright.css?v=${ver}">
<link rel="stylesheet" href="css/lx.css?v=${ver}">
</head>
<body class="cs-page">
<header class="top" id="top">
  <div class="wrap top-in">
    <a class="logo" href="./" aria-label="공간창호 처음으로">
      <span class="logo-mark" aria-hidden="true"><i></i><i></i></span>
      <span class="logo-word">공간창호</span>
    </a>
    <nav class="nav" aria-label="주요 메뉴">
      <a href="./#team">직영 시공팀</a>
      <a href="./#factory">직영 공장</a>
      <a href="cases.html">시공사례</a>
      <a href="./#board">견적문의</a>
    </nav>
    <a class="top-call" href="tel:15772728">1577-2728</a>
  </div>
</header>
<main class="wrap cs-post">
<a class="cs-back" href="cases.html">← 시공사례 목록</a>
<h1>${esc(c.title)}</h1>
<ul class="cs-meta">${[c.date, c.region, aptOf[c.id] || c.complex, c.brand, `사진 ${c.n}장`].filter(Boolean).map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
${body}<p class="cs-src">이 현장은 공간창호 블로그에도 올라와 있습니다. <a href="${esc(c.url)}" target="_blank" rel="noopener">블로그에서 보기</a></p>
${same.length ? `<div class="cs-near"><h2>${esc(aptOf[c.id])} 다른 시공사례</h2><div class="cases">${same.map(card).join("")}</div></div>\n` : ""}${near.length ? `<div class="cs-near"><h2>${esc(area(c.region))} 다른 시공사례</h2><div class="cases">${near.map(card).join("")}</div></div>\n` : ""}</main>
<section class="cs-cta">
  <div class="wrap">
    <p class="cs-cta-t">${esc(aptOf[c.id] || "우리 아파트")}도 무료로 견적을 받아 보세요</p>
    <div class="cs-cta-b"><a class="btn" href="./#top">우리 아파트 견적 보기</a><a class="btn btn-line" href="tel:15772728">전화 상담 1577-2728</a><a class="btn btn-line" href="tel:01089889723">휴대폰 010-8988-9723</a></div>
  </div>
</section>
<footer class="foot">
  <div class="wrap">
    <p class="foot-name">공간창호</p>
    <p class="foot-big">전국 시공 가능</p>
    <a class="foot-tel" href="tel:15772728">1577-2728</a>
    <a class="foot-tel" href="tel:01089889723">010-8988-9723</a>
    <p class="foot-small">아파트 샷시·창호 교체 · 원데이 시공 · AS 10년 보증</p>
    <p class="foot-copy">© 공간창호</p>
  </div>
</footer>
<!-- 휴대폰 하단 고정 버튼 -->
<div class="dock">
  <a href="tel:15772728" class="dock-call">전화 상담<small>1577-2728</small></a>
  <a href="sms:01089889723" class="dock-sms">문자 상담<small>편하실 때 답장</small></a>
  <a href="https://pf.kakao.com/_evhDX/chat" class="dock-kakao" target="_blank" rel="noopener">카톡 상담<small>채팅으로 문의</small></a>
  <a href="./#top" class="dock-quote">우리 집 견적 보기</a>
</div>
</body>
</html>
`);
}

// 사이트 지도: 원래 있던 주소는 그대로 두고 시공사례 주소를 모두 넣습니다.
let sm = rd("sitemap.xml").replace(/\s*<url><loc>[^<]*\/cases\/\d+\.html<\/loc>.*?<\/url>/g, "");
sm = sm.replace(/\s*<\/urlset>/, "\n" + all.map((c) => `  <url><loc>${SITE}cases/${c.id}.html</loc>${c.date ? `<lastmod>${c.date}</lastmod>` : ""}</url>`).join("\n") + "\n</urlset>");
wr("sitemap.xml", sm);

// RSS: 최근 글 20개
const rfc = (d) => new Date(d + "T09:00:00+09:00").toUTCString().replace("GMT", "+0000");
let rss = rd("rss.xml").replace(/<!-- cases:start -->[\s\S]*?<!-- cases:end -->\r?\n?/, "");
const items = all.filter((c) => c.date).slice(0, 20).map((c) => `<item><title>${esc(c.title)}</title><link>${SITE}cases/${c.id}.html</link><guid>${SITE}cases/${c.id}.html</guid><pubDate>${rfc(c.date)}</pubDate><description>${esc([c.region, c.complex].filter(Boolean).join(" "))} 샷시 교체 현장 사진 ${c.n}장. ${esc(c.text[0] || "")}</description></item>`).join("\n");
rss = rss.replace(/<item>/, `<!-- cases:start -->\n${items}\n<!-- cases:end -->\n<item>`);
wr("rss.xml", rss);

// 시공사례 목록 쪽: 글 전체로 가는 일반 링크 (검색 로봇과 자바스크립트가 꺼진 화면용)
let ch = rd("cases.html").replace(/\s*<!-- all:start -->[\s\S]*?<!-- all:end -->/, "");
const groups = {};
for (const c of all) (groups[area(c.region)] ||= []).push(c);
const list = `\n  <!-- all:start -->\n  <details class="cs-all"><summary>시공사례 전체 목록 (${all.length}곳)</summary>\n${Object.entries(groups).sort((a, b) => b[1].length - a[1].length).map(([g, cs]) => `    <h3>${esc(g)}</h3>\n    <ul>${cs.map((c) => `<li><a href="cases/${c.id}.html">${esc(c.title)}</a></li>`).join("")}</ul>`).join("\n")}\n  </details>\n  <!-- all:end -->`;
if (!/id="csMore"[^\n]*/.test(ch)) throw new Error("cases.html 에서 넣을 자리를 못 찾음");
ch = ch.replace(/(id="csMore"[^\n]*)/, (m) => m.replace(/\r$/, "") + list);
wr("cases.html", ch);
console.log(`시공사례 쪽 ${all.length}개, 사이트 지도 주소 ${(sm.match(/<loc>/g) || []).length}개, RSS 최근 글 ${Math.min(20, all.length)}개`);
