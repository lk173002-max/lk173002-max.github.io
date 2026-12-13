---
name: add-case
description: 공간창호 홈페이지에 시공사례(사진+설명)를 추가합니다. 사진 크기 줄이기, 파일 이름 짓기, data/cases.json 항목 추가, RSS 소식 추가까지. "시공사례 올려줘", "사진 추가", "현장 사진" 같은 요청에 사용합니다.
---

# 시공사례 추가

## 1. 사진 준비
- 파일 이름: `지역-구-단지` 영문 소문자와 하이픈 (예: `seoul-songpa-helio.jpg`). 기존 `photos/cases/` 이름을 따릅니다.
- 가로 1200px, JPG 품질 82, 메타데이터(GPS 등) 제거:
  ```bash
  convert 원본.jpg -auto-orient -resize '1200x1200>' -strip -quality 82 photos/cases/<이름>.jpg
  ```
  HEIC·PNG 도 같은 명령으로 JPG 가 됩니다. 결과는 보통 80~200KB 입니다.
- 사진은 반드시 직접 열어 확인합니다: 손님 얼굴, 동호수·현관 번호, 차량 번호판, 집 안 개인 물건이
  보이면 사용자에게 알리고 잘라내거나 빼자고 제안합니다.

## 2. data/cases.json 에 추가
맨 앞에 넣으면 홈페이지에서 먼저 보입니다.
```json
{ "title": "송파 헬리오시티아파트", "area": "서울 송파구", "size": "34평", "scope": "외부창 전체", "photo": "photos/cases/seoul-songpa-helio.jpg" }
```
- `title` 은 "지역 + 단지명" (손님 이름·동호수 금지). 단지명은 `data/apts.json` 의 표기를 참고합니다.
- `size`, `scope` 는 모르면 빈 문자열 `""` 로 둡니다. 지어내지 않습니다.

## 3. (선택) RSS 소식
네이버 검색 노출용으로 `rss.xml` 의 `<channel>` 첫 `<item>` 앞에 추가할 수 있습니다:
```xml
<item><title>송파 헬리오시티 샷시 교체 시공사례</title><link>https://lk173002-max.github.io/#cases</link><guid isPermaLink="false">case-seoul-songpa-helio</guid><pubDate>(RFC822, +0900)</pubDate><description>한 줄 설명</description></item>
```

## 4. 마무리
`release` 스킬로 점검(`node tools/check_site.js`)하고 커밋합니다. 메시지 예: `시공사례 추가: 송파 헬리오시티`.
