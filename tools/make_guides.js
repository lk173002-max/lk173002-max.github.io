// "샷시 안내" 페이지(질문 하나에 페이지 하나)를 만듭니다. 글을 고치려면 data/guides.json 을 고친 뒤 실행하세요.
// 사용: node tools/make_guides.js
// 업체 사실은 .claude/product-marketing.md 에 있는 것만 씁니다. 가격·통계·후기를 지어내지 않습니다.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SITE = "https://xn--s39awrz46e9li.kr/";
const guides = JSON.parse(fs.readFileSync(path.join(ROOT, "data/guides.json"), "utf8"));
const ver = (fs.readFileSync(path.join(ROOT, "index.html"), "utf8").match(/\?v=(\d{8}[a-z]*)/) || [])[1] || "";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const strip = (s) => String(s).replace(/<[^>]+>/g, "");

for (const g of guides) {
  const url = SITE + g.file;
  const faq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: strip(a) } })) };
  const art = { "@context": "https://schema.org", "@type": "Article", headline: g.h1, description: g.desc, inLanguage: "ko", mainEntityOfPage: url, dateModified: g.updated,
    author: { "@type": "Organization", name: "공간창호", url: SITE }, publisher: { "@type": "Organization", name: "공간창호", url: SITE } };
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "공간창호", item: SITE }, { "@type": "ListItem", position: 2, name: g.h1, item: url }] };
  const others = guides.filter((o) => o.file !== g.file).map((o) => `<li><a href="${o.file}">${esc(o.h1)}</a></li>`).join("");
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(g.title)}</title>
<meta name="description" content="${esc(g.desc)}">
<meta name="theme-color" content="#12212b">
<meta name="robots" content="index,follow">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="공간창호">
<meta property="og:title" content="${esc(g.title)}">
<meta property="og:description" content="${esc(g.desc)}">
<meta property="og:image" content="${SITE}photos/cases/bucheon-wonmi-doosan.jpg">
<script type="application/ld+json">${JSON.stringify(art)}</script>
<script type="application/ld+json">${JSON.stringify(faq)}</script>
<script type="application/ld+json">${JSON.stringify(crumbs)}</script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="css/style.css?v=${ver}">
<link rel="stylesheet" href="css/pro.css?v=${ver}">
<link rel="stylesheet" href="css/cases.css?v=${ver}">
<link rel="stylesheet" href="css/bright.css?v=${ver}">
</head>
<body class="cs-page gd-page">
<header class="top" id="top">
  <div class="wrap top-in">
    <a class="logo" href="./" aria-label="공간창호 처음으로">
      <span class="logo-mark" aria-hidden="true"><i></i><i></i></span>
      <span class="logo-word">공간창호</span>
    </a>
    <nav class="nav" aria-label="주요 메뉴">
      <a href="./#team">직영 시공팀</a>
      <a href="cases.html">시공사례</a>
      <a href="./#faq">자주 묻는 질문</a>
      <a href="./#board">견적문의</a>
    </nav>
    <a class="top-call" href="tel:15772728">1577-2728</a>
  </div>
</header>
<main class="wrap gd">
  <nav class="gd-crumb" aria-label="현재 위치"><a href="./">공간창호</a> › 샷시 안내</nav>
  <p class="kicker">샷시 안내</p>
  <h1 class="cs-h1">${esc(g.h1)}</h1>
  <p class="gd-answer">${g.answer}</p>
  <p class="gd-cta"><a class="btn" href="./#top">우리 아파트 샷시 견적 보기</a></p>
${g.sections.map((s) => `  <section class="gd-sec">
    <h2>${esc(s.h2)}</h2>
${s.body.map((b) => b.startsWith("<") ? "    " + b : `    <p>${b}</p>`).join("\n")}
  </section>`).join("\n")}
  <section class="gd-sec">
    <h2>자주 묻는 질문</h2>
    <div class="faq">
${g.faq.map(([q, a]) => `      <details><summary>${esc(q)}</summary><p>${a}</p></details>`).join("\n")}
    </div>
  </section>
  <section class="gd-sec gd-more">
    <h2>다른 샷시 안내</h2>
    <ul>${others}</ul>
  </section>
  <p class="gd-date">공간창호 작성 · ${g.updated} 기준</p>
</main>
<section class="cs-cta">
  <div class="wrap">
    <p class="cs-cta-t">우리 아파트 이름만 검색하면 예상 견적이 바로 나옵니다</p>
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
`;
  fs.writeFileSync(path.join(ROOT, g.file), html);
  console.log("만듦:", g.file);
}
