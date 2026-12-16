// 블로그 대표사진 만들기: 시공 사진 위에 지역·아파트 이름·제품을 글자로 얹습니다.
// 사용: node tools/make_thumb.js 사진파일 "경기도 부천시 상동" "라일락마을 경남아너스빌 33평형" "LX하우시스 정품 · 직영시공" 저장할파일.png
// - 사진파일을 "" 로 두면 어두운 배경만 씁니다.
// - 지역을 "" 로 두면 업체 지역(대전 동구 삼성동)이 들어갑니다.
// - 손님 이름·동호수·상세 주소·전화번호·얼굴·번호판이 보이는 사진은 쓰지 않습니다(사진은 미리 확인된 것만).
const fs = require('fs');
const { chromium } = require('playwright');
const [photo = '', region = '', title = '아파트 샷시 교체', sub = 'LX하우시스 정품 · 직영시공', out = 'thumb.png'] = process.argv.slice(2);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
let bg = 'background:linear-gradient(160deg,#0c1a24,#14303d)';
if (photo) {
  const ext = photo.split('.').pop().toLowerCase().replace('jpg', 'jpeg');
  bg = `background:url(data:image/${ext};base64,${fs.readFileSync(photo).toString('base64')}) center/cover`;
}
const lines = esc(title);
const html = `<html><body style="margin:0"><div style="position:relative;width:1000px;height:1000px;overflow:hidden;${bg};font-family:Pretendard,'Apple SD Gothic Neo','Noto Sans CJK KR','Malgun Gothic',sans-serif;word-break:keep-all">
<div style="position:absolute;top:0;left:0;right:0;height:96px;background:rgba(12,26,36,.88);border-bottom:4px solid #f2b544;color:#fff;font-size:48px;font-weight:800;text-align:center;line-height:96px">${esc(region || '대전 동구 삼성동')}</div>
<div style="position:absolute;left:0;right:0;bottom:0;padding:150px 50px 54px;background:linear-gradient(transparent,rgba(0,0,0,.82) 55%);text-align:center">
<div style="color:#f2b544;font-size:42px;font-weight:700;margin-bottom:14px;text-shadow:0 2px 6px #000">${esc(sub)}</div>
<div style="color:#fff;font-size:100px;font-weight:800;line-height:1.18;text-shadow:0 3px 10px #000">${lines}</div></div></div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 1000 } });
  await p.setContent(html);
  await p.screenshot({ path: out });
  await b.close();
  console.log('저장:', out);
})();
