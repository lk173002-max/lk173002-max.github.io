---
name: release
description: 공간창호 홈페이지를 고친 뒤 올리기 전에 마무리합니다 — 캐시 버전(?v=) 올리기, sitemap·RSS 날짜 갱신, JSON·사진·브라우저 오류 점검, 커밋. index.html, css, js, data 를 바꾼 뒤 "올려줘", "배포", "반영", "마무리", "손님 폰에 안 바뀌어 보여요" 같은 요청에 사용합니다.
---

# 홈페이지 변경 마무리(배포 전 점검)

GitHub Pages 라서 푸시가 곧 배포입니다. 손님 휴대폰은 예전 파일을 캐시하므로
화면 파일을 바꿨으면 반드시 `?v=` 버전을 올려야 합니다.

## 순서
1. **버전 올리기** — css/js/estimates.json/verified.json 을 바꿨을 때
   ```bash
   node tools/bump_version.js          # index.html·js/app.js 의 ?v= 를 함께 올림, sitemap·RSS 날짜 갱신
   node tools/bump_version.js --apts   # data/apts.json(K-apt 자료)을 새로 만들었을 때만
   ```
   - `data/cases.json` 은 버전 없이 불러오므로 사례만 추가했으면 생략해도 됩니다.
   - apts.json 은 용량이 커서 평소에는 버전을 올리지 않습니다(손님이 다시 받게 됨).
2. **점검**
   ```bash
   node tools/check_site.js --shot <스크래치패드>/home.png
   ```
   JSON 문법, 시공사례 사진 파일 존재, `?v=` 버전 일치, index.html 이 가리키는 파일,
   휴대폰 크기(390px) 첫 화면의 콘솔·요청 오류를 봅니다. 외부 주소(글꼴 CDN, 구글 Apps Script)는
   점검에서 제외합니다. 실패하면 고치고 다시 돌립니다. 화면을 바꿨다면 스크린샷을 직접 열어 확인합니다.
3. **커밋** — 메시지는 기존처럼 한국어 한 줄로, 무엇이 손님에게 어떻게 달라지는지 씁니다.
   (예: `시공사례 2건 추가`, `견적 화면 평형 선택 버튼 크기 키움`)
4. 사용자가 원할 때만 푸시합니다. 푸시 후 1~2분 뒤 https://lk173002-max.github.io/ 에 반영됩니다.

## 주의
- `js/config.js` 의 `API_URL` 은 실제 구글 시트로 연결됩니다. 점검 중 견적문의를 실제로 보내지 마세요.
- 손님 이름·전화번호·동호수는 저장소 어디에도 넣지 않습니다.
