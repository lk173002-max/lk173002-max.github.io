# 공간창호 홈페이지 — Claude 작업 안내

아파트 샷시·창호 교체 업체 "공간창호"의 홈페이지(GitHub Pages, https://lk173002-max.github.io/).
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
