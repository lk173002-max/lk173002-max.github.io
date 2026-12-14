# 공간창호 홈페이지 — Claude 작업 안내

아파트 샷시·창호 교체 업체 "공간창호"의 홈페이지(GitHub Pages, https://공간창호.kr/ , 예전 주소 lk173002-max.github.io 는 새 주소로 넘어감).
사용자는 업체 사장님입니다. **답과 커밋 메시지는 쉬운 한국어로**, 개발 용어는 줄이고 손님에게 무엇이 달라지는지 말합니다.

## 구조
- 빌드 없는 정적 사이트: `index.html`, `css/style.css`·`css/pro.css`, `js/app.js`, `js/config.js`
- 자료: `data/apts.json`(K-apt 전국 단지), `data/estimates.json`(창 치수·단가·추정 규칙), `data/verified.json`(평면도 확인 창 개수), `data/cases.json`(시공사례)
- 견적문의 저장: `apps-script/Code.gs` → 구글 시트 "공간창호 견적문의" (`js/config.js` 의 `API_URL`)
- 도구: `tools/*.js` (Node 22, 의존성 없음; K-apt 변환만 xlsx 필요). 미리보기 `node tools/serve.js` → http://localhost:5173

## 꼭 지킬 것
1. **개인정보**: 손님 이름·전화번호·동호수·주소 상세는 저장소, 커밋, 사진, 홍보 글, 외부 서비스 어디에도 넣지 않습니다.
   실측 엑셀에서는 단지·평형·창 치수만 씁니다. 원본 `*.xlsx`·`*.jsonl`·`*.csv` 는 커밋하지 않습니다.
2. **캐시 버전**: css/js/estimates/verified 를 고치면 `node tools/bump_version.js` 로 `?v=` 를 올립니다.
3. **점검 후 커밋**: `node tools/check_site.js` 가 통과해야 합니다.
4. **실제 견적문의를 보내지 않습니다** (API_URL 은 실제 시트).
5. 금액·실적·후기를 지어내지 않습니다. 모르면 빈칸으로 두거나 묻습니다.
6. main 에 푸시하면 바로 홈페이지에 반영되므로, main 푸시는 사용자가 요청할 때만 합니다.

## 스킬 (`.claude/skills/`)
| 요청 | 스킬 |
|---|---|
| 고친 것 올리기·점검 | `release` |
| 시공사례 사진 추가 | `add-case` |
| 단지·평형 견적 금액 | `quote` (`node tools/quote.js`) |
| 견적문의 현황·상태 변경 | `inquiries` |
| 블로그·인스타 홍보 글 | `promote` |
| K-apt·실측 자료 갱신 | `update-measurements` |
| 견적서 PDF | `quote` (`node tools/quote_sheet.js`) |
| 문자·후기 답글 문구 | `customer-reply` |
| 네이버·구글 검색 노출 | `local-seo` (`node tools/seo_check.js`) |
| 색·글꼴·말투 기준 | `gongan-brand` |
| 브라우저로 눌러 보기 | `site-test` |
| 화면 디자인 새로 만들기 | `frontend-design` (Anthropic 공식, `gongan-brand` 가 우선) |
| 오류 원인 찾기 | `systematic-debugging` (superpowers) |
| "다 됐다"고 말하기 전 확인 | `verification-before-completion` (superpowers) |
| 새 문의 빠른 답장 초안 | `inquiries` (speed-to-lead) |
| 지난 손님 AS 안내·후기·소개 | `past-customers` |
| 홈페이지 문의 늘리기(전환율) | `cro` (marketingskills) |
| 홈페이지·광고 문구 | `copywriting` (marketingskills) |
| ChatGPT·AI 검색에 추천되기 | `ai-seo` (marketingskills) |
| GPT·제미나이 두 번째 의견 | `ask-other-ai` (`node tools/ask_ai.js`) |
| 주식 시장 점검·종목 분석(미장·국장) | `stock-market` (먼저 `.claude/stock-memory.md` 읽기) |

## 공통 참고 파일
- `.claude/product-marketing.md` — 업체 사실(차별점·가격 구조·연락처·모르는 것). **여기 없는 사실은 쓰지 말고 물어봄.**
- `.claude/voice-profile.md` — 사장님 말투. 손님에게 나가는 모든 글이 따름. 사장님이 고친 표현은 여기에 추가.
- `.claude/stock-memory.md` — 주식 기억 노트(사장님이 맡긴 일, 지난 점검 결론, 관심 종목, 예측이 맞았는지). **주식 이야기가 나오면 먼저 읽고, 끝나면 적어 둠.**

## 주식 (홈페이지와 별개의 일)
사장님은 Claude 에게 **주식 전문가 역할**도 맡겼고, 한 번 한 것은 전부 기억해 이어서 하라고 했습니다(미장·국장 현황, 등락 이유, 우상향 후보, 차트·재무제표, 유튜브·구글 검색).
- 주식 이야기가 나오면 `stock-market` 스킬과 `.claude/stock-memory.md` 부터 봅니다. 지난 보고서는 `.claude/stock/reports/`.
- 숫자는 기억이 아니라 그날 검색한 값(날짜·출처)으로 말하고, "반드시 오른다"는 단정은 하지 않습니다.
- 이 저장소는 공개입니다. 보유 종목·수량·금액·계좌 정보는 저장소에 적지 않습니다. 주식 내용은 홈페이지 화면·홍보 글에 넣지 않습니다.

## 도우미 에이전트 (`.claude/agents/`, 읽기 전용 검토)
- `mobile-a11y-reviewer` — 휴대폰·어르신 기준 글자 크기, 버튼 크기, 견적 창 접근성
- `privacy-guard` — 커밋·게시 전 손님 개인정보(번호, 동호수, 얼굴, 번호판, EXIF) 검사

## 자동 안전장치 (`.claude/settings.json` 훅)
- 커밋 직전(`.claude/hooks/guard_commit.js`): 업체 번호가 아닌 휴대폰 번호, `*.xlsx/*.csv/*.jsonl`, 깨진 `data/*.json`, 화면 파일을 고치고 `?v=` 를 안 올린 경우 커밋을 막습니다. 막히면 이유를 고치고 다시 커밋하세요(훅을 끄거나 우회하지 않음).
- 파일 수정 직후(`.claude/hooks/check_json.js`): `data/*.json` 문법 확인.
