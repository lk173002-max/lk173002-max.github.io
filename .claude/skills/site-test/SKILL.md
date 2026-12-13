---
name: site-test
description: 공간창호 홈페이지를 실제 브라우저(Playwright, 휴대폰·PC 크기)로 열어 눌러 보고 화면을 찍어 확인합니다 — 단지 검색 → 평형 선택 → 창 치수 → 견적 금액 흐름, 메뉴·버튼, 콘솔 오류. "화면 확인해줘", "견적 기능 되는지 봐줘", "폰에서 어떻게 보여", "버튼이 안 눌려" 같은 요청이나 화면·js 를 고친 뒤에 사용합니다.
---

# 홈페이지 브라우저 확인

(Anthropic 공식 `webapp-testing` 스킬의 방식 — 서버 띄우기 → 화면 살펴보기 → 동작 — 을 이 사이트의 Node 환경에 맞게 옮김)

## 1. 기본 점검
```bash
node tools/check_site.js --shot <스크래치패드>/home.png   # 휴대폰 390px 첫 화면 + 오류
```

## 2. 직접 눌러 보기
`node tools/serve.js` 를 백그라운드로 띄우고(http://localhost:5173), 스크래치패드에 짧은 Playwright 스크립트를 써서 실행합니다.
```js
const { chromium, devices } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ ...devices["iPhone 13"] });          // PC 는 { viewport: { width: 1280, height: 800 } }
  await p.route((u) => !u.href.startsWith("http://localhost:5173/"), (r) => r.abort()); // 외부(구글 시트·CDN) 차단
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  // 먼저 화면을 찍고 실제 선택자를 확인한 뒤 누릅니다(추측한 선택자로 바로 누르지 않기).
  await p.screenshot({ path: "<스크래치패드>/1.png" });
  // 예) 견적 흐름: 단지 검색칸에 입력 → 결과 선택 → 평형 선택 → 다음 → 금액 읽기
  console.log(errs);
  await b.close();
})();
```
- 선택자는 `index.html` 의 id(`#qSizes`, `#qWinBox`, `#qToScope` 등)를 먼저 grep 해서 씁니다.
- 기다릴 때는 `sleep` 대신 `await p.waitForSelector(...)`.
- 금액 확인은 `node tools/quote.js <단지> <평형>` 결과와 화면 금액을 비교합니다(실측 평형이면 같아야 함).

## 3. 하지 말 것
- **견적문의 "보내기"를 누르지 않습니다** — `API_URL` 이 실제 구글 시트라 진짜 문의가 쌓입니다.
  보내기까지 시험하려면 `p.route("**/script.google.com/**", ...)` 로 가짜 응답을 주거나, 그 직전까지만 확인합니다.
- 스크린샷은 스크래치패드에 저장하고 저장소에 커밋하지 않습니다.

## 4. 결과 보고
본 화면을 직접 열어 보고(Read), 무엇을 눌렀고 무엇이 보였는지·오류가 있었는지를 사실대로 말합니다.
사용자에게 보여 줄 스크린샷은 deviceScaleFactor 2 로 찍습니다.
