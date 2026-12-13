---
name: update-measurements
description: 견적 계산용 자료를 새로 고칩니다 — K-apt 단지 목록(apts.json), 실측 창 치수(estimates.json), 평면도 확인 창 개수(verified.json), 표준 치수·베이 중앙값 재계산. "실측 자료 넣어줘", "K-apt 업데이트", "견적이 이상해요", "실측 없는 단지 목록" 같은 요청에 사용합니다.
---

# 견적 자료 갱신

견적 화면은 `data/apts.json`(단지·평형) + `data/estimates.json`(창 치수·단가) + `data/verified.json`(평면도로 확인한 창 개수)을 씁니다.
`apts.json` 키는 `단지명|주소` 이고, estimates/verified 는 `apts[키][전용㎡]` 구조입니다.

## 개인정보 원칙 (가장 중요)
실측 엑셀에는 손님 이름·연락처·동호수가 있습니다. **단지·평형·창 치수만** 옮기고, 그 밖의 칸은 읽어서 저장하지도
출력하지도 않습니다. 원본 엑셀(`*.xlsx`)과 중간 파일(`*.jsonl`, `*.csv`)은 커밋하지 않습니다(.gitignore 확인).

## 작업별 순서

### K-apt 단지 목록 (몇 달에 한 번)
```bash
npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz   # 처음 한 번
node tools/convert_kapt.js <기본정보.xlsx> <면적정보.xlsx>
node tools/bump_version.js --apts
```
`node_modules/` 는 커밋하지 않습니다.

### 실측 치수 추가 → 반드시 이 순서로
```bash
node tools/build_measured.js <measured.jsonl>          # 고양 지역
node tools/build_region.js <measured.jsonl> 부천 수원   # 그 밖의 지역 (이미 있는 단지는 그대로 둠)
node tools/build_estimates.js <외부창상세.csv> <단지명 앞부분>   # 단지별 CSV 가 있을 때
node tools/build_standard.js                           # 표준 치수(복도식/계단식 × 평형대) 재계산
node tools/build_bay.js                                # 평형·베이·롱창/하프창 중앙값 재계산
node tools/rule_long_half.js                           # (확인용) 추정 오차 출력
```
`build_standard.js` 와 `build_bay.js` 는 실측이 바뀔 때마다 다시 돌려야 추정값이 맞습니다.

### 평면도로 확인한 창 개수
```bash
node tools/merge_verified.js <조사결과.json> [...]
```
`confidence: "low"` 는 버리고, 이미 실측이 있는 평형은 덮어쓰지 않습니다.

### 실측 없는 단지 목록 뽑기
```bash
node tools/list_unmeasured.js <스크래치패드>/미실측.csv
```
엑셀에서 열리는 CSV(준공 15년 이상, 실측 없음). 사용자에게 파일로 전달합니다.

## 끝나면
1. 몇 단지 몇 평형이 늘었는지 `git diff --stat` 과 간단한 집계로 사용자에게 보고합니다.
2. 실측 단지 하나를 골라 홈페이지에서 견적이 나오는지 확인합니다(`node tools/serve.js` → 단지 검색).
3. `release` 스킬로 버전 올리기·점검·커밋. 메시지 예: `고양 실측 12단지 30평형 추가`.
