// 공간창호 홈페이지 설정
// API_URL: 구글 Apps Script 웹앱 주소(…/exec)를 넣으면 견적문의가 구글 시트에 저장됩니다.
// 비워 두면 "시안 모드"로, 이 기기 브라우저에만 임시 저장됩니다.
window.SITE_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyS1MWYJq4kdAEjWv3ZBq3oARqeQN1Oxri1KV_k2f7BuBB-uX-QmOWhrIfAlL9qqTXI/exec",
  PHONE: "010-8988-9723",
  PAGE_SIZE: 10,
  // 견적 금액을 보기 전에 휴대폰 문자 인증을 받습니다. 구글 스크립트에 문자 서비스 키를 넣은 뒤 true 로 바꿉니다.
  PHONE_VERIFY: false
};
