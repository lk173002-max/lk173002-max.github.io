// 블로그 대표사진(글자 사진) 만들기
// 사용: node tools/make_thumb.js "시공 아파트 이름" "한 줄 제목" 저장할파일.png
// 아파트 이름이 없으면 두 번째 줄에 업체 지역(대전 동구 삼성동)이 들어갑니다.
// 손님 이름·동호수·상세 주소는 넣지 않습니다.
const { chromium } = require('playwright');
const [apt = '', title = '아파트 샷시 교체', out = 'thumb.png'] = process.argv.slice(2);
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const place = apt ? esc(apt) : '대전 동구 삼성동';
const html = `<html><body style="margin:0"><div style="width:1000px;height:1000px;box-sizing:border-box;padding:90px;background:linear-gradient(160deg,#0c1a24,#14303d);color:#fff;font-family:Pretendard,'Apple SD Gothic Neo','Noto Sans CJK KR','Malgun Gothic',sans-serif;word-break:keep-all;display:flex;flex-direction:column;justify-content:space-between;border-left:24px solid #12a396">
<div style="font-size:44px;font-weight:700;color:#12a396;letter-spacing:2px">공간창호 · 샷시 시공</div>
<div><div style="font-size:64px;font-weight:600;color:#f2b544;margin-bottom:28px">${place}</div>
<div style="font-size:92px;font-weight:800;line-height:1.25">${esc(title)}</div></div>
<div style="font-size:40px;font-weight:500;color:#cfe2e0">직영 시공 · 하루 한 집 · AS 2년</div></div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 1000 } });
  await p.setContent(html);
  await p.screenshot({ path: out });
  await b.close();
  console.log('저장:', out);
})();
