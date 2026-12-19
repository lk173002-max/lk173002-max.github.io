---
name: ask-other-ai
description: GPT(OpenAI)·제미나이(Google)에게 같은 질문을 보내 두 번째 의견을 받습니다 — 블로그 제목·광고 문구 여러 안 비교, 홈페이지 문구 다른 시각, 사실 확인 교차 점검, "GPT는 뭐래?", "제미나이한테도 물어봐", "세 AI 의견 비교" 같은 요청에 사용합니다.
---

# 다른 AI에게 물어보기 (GPT·제미나이)

```bash
node tools/ask_ai.js both "질문"            # 둘 다
node tools/ask_ai.js gpt "질문"              # GPT 만
node tools/ask_ai.js gemini "질문" --model gemini-4-argon
cat 긴글.txt | node tools/ask_ai.js both -    # 긴 글은 표준입력으로
```
- 키: 클라우드 환경의 네트워크 비밀(api.openai.com, generativelanguage.googleapis.com)이 자동으로 들어갑니다. 내 컴퓨터에서는 환경변수 `OPENAI_API_KEY`, `GEMINI_API_KEY`. 키를 파일·커밋·채팅에 쓰지 않습니다.
- 기본 모델은 `tools/ask_ai.js` 맨 위 `MODELS` (또는 환경변수 `OPENAI_MODEL`, `GEMINI_MODEL`). "모델 없음" 오류가 나면 각 회사 모델 목록에서 최신 ID 를 확인해 바꿉니다.

## 규칙
- **손님 개인정보는 보내지 않습니다.** 이름·전화·동호수·주소 상세·견적문의 원문은 빼고 보냅니다(도구도 번호·이메일·동호수가 있으면 거부).
- 외부 AI 사용 요금은 사장님 계정에 청구됩니다. 같은 질문을 여러 번 반복하지 않습니다.
- 다른 AI 답은 **참고 의견**입니다. 업체 사실은 `.claude/product-marketing.md` 와 맞는지 확인하고, 틀린 사실(가격·보증 기간 등)은 버립니다.
- 네이버 API HUB 로 받은 결과는 다른 AI 에 넣지 않습니다(약관이 AI 입력을 금지).
- **네이버 관련 검색은 셋 다 Playwright 로만** (2026-12-19 사장님 지시): Claude 가 Playwright 로 검색한 결과를 질문에 붙이고, GPT·제미나이에게는 "네이버는 직접 검색하지 말고 붙인 결과만 근거로" 라고 적습니다. GPT 는 `~/.codex/AGENTS.md` 에도 같은 규칙이 있습니다. 네이버 부동산은 막혀 있어 쓰지 않고, 평면도는 KB부동산을 씁니다.

## 비교해서 보여 주는 법
1. 같은 질문을 `both` 로 보냅니다(질문에 업체 사실·말투 기준을 짧게 함께 넣기).
2. Claude 안 + GPT 안 + 제미나이 안을 표로 나란히 놓고, 각 안의 장점 한 줄씩.
3. 사실 오류·과장 표현은 표시하고, 추천안 하나를 이유와 함께 고릅니다.
