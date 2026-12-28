/**
 * 공간창호 견적문의 저장용 (구글 시트 + Apps Script)
 * 1) 새 구글 시트를 만들고 [확장 프로그램 > Apps Script]를 엽니다.
 * 2) 이 파일 내용을 통째로 붙여넣고 저장합니다.
 * 3) [배포 > 새 배포 > 웹 앱] / 실행: 나 / 액세스: 모든 사용자 → 배포 후 나온 …/exec 주소를
 *    홈페이지 js/config.js 의 API_URL 에 넣습니다.
 * 시트의 "상태" 칸을 접수완료 → 상담완료 → 시공완료 로 바꾸면 홈페이지 목록에도 바로 반영됩니다.
 */
const SHEET = "견적문의";
const HEAD = ["번호", "접수일", "상태", "이름", "전화번호", "단지명", "주소", "동호수", "평형", "교체범위", "희망시기", "문의내용", "전화상담", "견적(부가세포함)", "견적(부가세미포함)", "샷시자평", "창치수"];
const NOTIFY_EMAIL = ""; // 새 문의를 메일로 받으려면 받을 주소를 적으세요. 비우면 시트 주인에게 보냅니다.

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) { sh = ss.insertSheet(SHEET); sh.appendRow(HEAD); sh.setFrozenRows(1); }
  const cur = sh.getRange(1, 1, 1, HEAD.length).getValues()[0];
  if (cur.join("|") !== HEAD.join("|")) sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);
  return sh;
}
const out_ = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const clean_ = (v, n) => String(v == null ? "" : v).replace(/[\r\n]+/g, " ").replace(/^[=+\-@]/, "'$&").slice(0, n || 200);
const digits_ = (v) => String(v || "").replace(/\D/g, "");
const mask_ = (n) => { n = String(n || ""); return n.length <= 1 ? n + "*" : n[0] + "*".repeat(Math.min(n.length - 1, 2)); };

function doGet() { return out_({ ok: true, service: "공간창호 견적문의" }); }

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    if (p.action === "sms") return out_(smsSend_(p.phone));
    if (p.action === "verify") return out_(smsVerify_(p.phone, p.code, p));
    if (p.action === "create") return out_(create_(p.item || {}));
    if (p.action === "list") return out_(list_(Number(p.page) || 1, Math.min(Number(p.size) || 10, 30)));
    if (p.action === "check") return out_(check_(p.name, p.phone));
    if (p.action === "callback") return out_(callback_(p.no, p.phone, p.value));
    if (p.action === "update") return out_(update_(p.no, p.phone, p.fields || {}));
    if (p.action === "admin") return out_(admin_(p.pass, Number(p.page) || 1));
    if (p.action === "report") return out_(report_(p.no, p.phone, p.fields || {}));
    if (p.action === "visit") return out_(visit_(!!p.first));
    if (p.action === "view") return out_(view_(p.apt, p.size));
    if (p.action === "track") return out_(track_(p.src, p.ev));
    return out_({ ok: false, error: "unknown action" });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function create_(it) {
  if (!/^01[016789]\d{7,8}$/.test(digits_(it.phone))) return { ok: false, error: "전화번호가 필요합니다" };
  if (!String(it.name || "").trim()) return { ok: false, error: "이름이 필요합니다" };
  if (prop_("VERIFY_ON") === "1" && !tokenOk_(it.phone, it.verifyToken)) return { ok: false, error: "휴대폰 인증이 필요합니다" };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = sheet_();
    const last = sh.getLastRow();
    const no = last < 2 ? 1 : (Number(sh.getRange(last, 1).getValue()) || last - 1) + 1; // 줄을 지워도 번호가 겹치지 않게
    const date = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy.MM.dd HH:mm");
    sh.appendRow([no, date, "접수완료", clean_(it.name, 20), clean_(it.phone, 13), clean_(it.apt, 60), clean_(it.address, 80),
      clean_(it.unit, 20), clean_(it.size, 40), clean_(it.scope, 40), clean_(it.when, 20), clean_(it.memo, 500), "미선택",
      num_(it.estVat), num_(it.estNoVat), num_(it.pyeong), clean_(it.windows, 1500)]);
    sh.getRange(sh.getLastRow(), 5).setNumberFormat("@");
    logEdits_(no, it.name, it.apt, it.size, it.edits, "접수할 때", false);
    const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
    if (to) MailApp.sendEmail(to, `[공간창호] 새 견적문의 - ${it.apt} ${it.name}`,
      `이름: ${it.name}\n전화: ${it.phone}\n단지: ${it.apt}\n주소: ${it.address} ${it.unit}\n평형: ${it.size}\n범위: ${it.scope}\n시기: ${it.when}\n내용: ${it.memo}\n${it.estVat ? `예상 견적: ${Number(it.estVat).toLocaleString()}원 (부가세 포함) / 샷시 ${it.pyeong}평\n창 치수: ${it.windows}\n` : ""}\n시트에서 확인: ${SpreadsheetApp.getActiveSpreadsheet().getUrl()}`);
    return { ok: true, no };
  } finally { lock.releaseLock(); }
}

function rows_() {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, HEAD.length).getDisplayValues().reverse();
}

// 목록에는 견적 문의 글과 "견적을 확인한 단지"(이름·전화 없이 단지·평형만)를 날짜순으로 함께 보여 줍니다.
function list_(page, size) {
  const all = rows_().map((r) => ({ t: String(r[1]), name: mask_(r[3]), apt: r[5], size: r[8], state: r[2] }))
    .concat(views_().map((r) => ({ t: String(r[0]), name: "", apt: r[1], size: r[2], state: "견적 확인", view: true })))
    .sort((a, b) => (a.t < b.t ? 1 : a.t > b.t ? -1 : 0));
  const items = all.slice((page - 1) * size, page * size).map((x) => ({ name: x.name, apt: x.apt, size: x.size, date: x.t.slice(0, 10), state: x.state, view: !!x.view }));
  return { ok: true, total: all.length, items };
}

// ── 오늘 방문자 수: "방문자" 시트에 날짜별로 한 줄씩 쌓입니다.
function visit_(first) {
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName("방문자");
    if (!sh) { sh = ss.insertSheet("방문자"); sh.appendRow(["날짜", "방문자"]); sh.setFrozenRows(1); }
    const day = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy.MM.dd"), last = sh.getLastRow();
    const cur = last >= 2 ? sh.getRange(last, 1, 1, 2).getDisplayValues()[0] : null;
    if (cur && cur[0] === day) {
      const n = (Number(cur[1]) || 0) + (first ? 1 : 0);
      if (first) sh.getRange(last, 2).setValue(n);
      return { ok: true, today: n };
    }
    if (!first) return { ok: true, today: 0 };
    sh.appendRow([day, 1]); sh.getRange(sh.getLastRow(), 1).setNumberFormat("@");
    return { ok: true, today: 1 };
  } finally { lock.releaseLock(); }
}

// ── 유입 기록: "광고유입" 시트에 날짜·출처별 숫자만 셉니다 (이름·전화 없음, 하루 3,000번까지)
// 출처: 광고 주소 끝의 ?from=pl 같은 표시, 표시가 없으면 direct. 열: 방문 / 견적확인 / 문의 / 전화 / 문자 / 카톡
const TRACK_EV = { visit: 3, view: 4, inquiry: 5, tel: 6, sms: 7, kakao: 8 };
function track_(src, ev) {
  src = String(src || "").toLowerCase(); const col = TRACK_EV[String(ev || "")];
  if (!/^[a-z0-9_-]{1,12}$/.test(src) || !col) return { ok: false, error: "bad value" };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties(), key = "track_" + today_(), n = Number(props.getProperty(key) || 0);
    if (n >= 3000) return { ok: true, skipped: true };
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName("광고유입");
    if (!sh) { sh = ss.insertSheet("광고유입"); sh.appendRow(["날짜", "출처", "방문", "견적확인", "문의", "전화", "문자", "카톡"]); sh.setFrozenRows(1); }
    const day = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy.MM.dd"), last = sh.getLastRow();
    let row = 0;
    if (last >= 2) { const from = Math.max(2, last - 29), v = sh.getRange(from, 1, last - from + 1, 2).getDisplayValues(); for (let i = v.length - 1; i >= 0; i--) if (v[i][0] === day && v[i][1] === src) { row = from + i; break; } }
    if (!row) { sh.appendRow([day, src, 0, 0, 0, 0, 0, 0]); row = sh.getLastRow(); sh.getRange(row, 1).setNumberFormat("@"); }
    const c = sh.getRange(row, col); c.setValue((Number(c.getValue()) || 0) + 1);
    props.setProperty(key, String(n + 1));
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// ── 견적을 확인한 단지·평형 기록: "견적확인" 시트 (이름·전화 없음, 하루 300건까지)
const VIEW_KEEP = 200;
function views_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("견적확인");
  if (!sh) return [];
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const from = Math.max(2, n + 2 - VIEW_KEEP);
  return sh.getRange(from, 1, n + 2 - from, 3).getDisplayValues();
}
function view_(apt, size) {
  apt = clean_(apt, 60).trim(); size = clean_(size, 40).trim();
  if (!apt || !size) return { ok: false, error: "bad value" };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties(), key = "view_" + today_(), n = Number(props.getProperty(key) || 0);
    if (n >= 300) return { ok: true, skipped: true };
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName("견적확인");
    if (!sh) { sh = ss.insertSheet("견적확인"); sh.appendRow(["일시", "단지명", "평형"]); sh.setFrozenRows(1); }
    sh.appendRow([Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy.MM.dd HH:mm"), apt, size]);
    sh.getRange(sh.getLastRow(), 1).setNumberFormat("@");
    props.setProperty(key, String(n + 1));
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function check_(name, phone) {
  const d = digits_(phone), nm = String(name || "").trim();
  if (!nm || d.length < 10) return { ok: true, items: [] };
  const items = rows_().filter((r) => r[3] === nm && digits_(r[4]) === d)
    .map((r) => ({ name: r[3], apt: r[5], size: r[8], scope: r[9], date: String(r[1]).slice(0, 10), state: r[2] }));
  return { ok: true, items };
}

// 외부 서비스(솔라피) 연결 권한을 허용할 때 한 번 실행합니다.
function authorize() { UrlFetchApp.fetch("https://api.solapi.com", { muteHttpExceptions: true }); }

// 처음 한 번 실행해서 권한을 허용하고 '견적문의' 시트를 만듭니다.
function setup() {
  sheet_();
  editSheet_();
  MailApp.getRemainingDailyQuota();
}

const num_ = (v) => (v === "" || v == null || isNaN(Number(v))) ? "" : Number(v);

// 결과 화면에서 고객이 고른 전화 상담 희망 여부를 저장합니다.
function callback_(no, phone, value) {
  if (["희망", "원하지 않음"].indexOf(value) < 0) return { ok: false, error: "bad value" };
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return { ok: false, error: "not found" };
  const rows = sh.getRange(2, 1, n, 5).getDisplayValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]) === String(no) && digits_(rows[i][4]) === digits_(phone)) {
      sh.getRange(i + 2, HEAD.indexOf("전화상담") + 1).setValue(value);
      if (value === "희망") {
        const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
        if (to) MailApp.sendEmail(to, "[공간창호] 전화 상담 희망 - " + rows[i][5] + " " + rows[i][3], rows[i][3] + "님이 전화 상담을 원합니다. 전화: " + rows[i][4]);
      }
      return { ok: true };
    }
  }
  return { ok: false, error: "not found" };
}

// 결과 화면에서 고객이 창 치수를 다시 고쳐 저장하면 견적 칸을 새 값으로 바꿉니다.
function update_(no, phone, f) {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return { ok: false, error: "not found" };
  const rows = sh.getRange(2, 1, n, 5).getDisplayValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]) === String(no) && digits_(rows[i][4]) === digits_(phone)) {
      const r = i + 2, col = (k) => HEAD.indexOf(k) + 1;
      const full = sh.getRange(r, 1, 1, 9).getDisplayValues()[0];
      logEdits_(no, full[3], full[5], full[8], f.edits, "결과 화면에서 다시 고침", true);
      sh.getRange(r, col("교체범위")).setValue(clean_(f.scope, 40));
      sh.getRange(r, col("견적(부가세포함)"), 1, 4).setValues([[num_(f.estVat), num_(f.estNoVat), num_(f.pyeong), clean_(f.windows, 1500)]]);
      return { ok: true };
    }
  }
  return { ok: false, error: "not found" };
}

// ---------- 손님이 바꾼 창 치수 기록 (시트 "치수수정" 탭) ----------
// 창 하나당 한 줄씩 쌓입니다. "검토" 칸에 확인/반영/무시 등을 적어 두고, 자주 고쳐지는 창은 치수 자료를 고치는 데 씁니다.
const EDIT_SHEET = "치수수정";
const EDIT_HEAD = ["기록일시", "문의번호", "이름", "단지명", "평형", "위치", "구분", "원래 가로", "원래 세로", "고친 가로", "고친 세로", "자평 차이", "언제", "검토", "메모"];
function editSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(EDIT_SHEET);
  if (!sh) { sh = ss.insertSheet(EDIT_SHEET); sh.appendRow(EDIT_HEAD); sh.setFrozenRows(1); }
  return sh;
}
function logEdits_(no, name, apt, size, edits, when, replace) {
  if (!Array.isArray(edits)) return;
  const sh = editSheet_();
  if (replace) { // 같은 문의를 결과 화면에서 다시 고치면 그 문의의 예전 기록은 지우고 최신으로 바꿉니다.
    const n = sh.getLastRow() - 1;
    if (n > 0) {
      const nos = sh.getRange(2, 2, n, 1).getDisplayValues();
      for (let i = nos.length - 1; i >= 0; i--) if (String(nos[i][0]) === String(no)) sh.deleteRow(i + 2);
    }
  }
  if (!edits.length) return;
  const date = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy.MM.dd HH:mm");
  const n_ = (v) => (v === "" || v == null || isNaN(Number(v))) ? "" : Math.round(Number(v));
  const rows = edits.slice(0, 30).map((e) => {
    const ow = n_(e.ow), oh = n_(e.oh), w = n_(e.w), h = n_(e.h);
    const before = ow !== "" && oh !== "" ? ow * oh / 90000 : 0, after = w !== "" && h !== "" ? w * h / 90000 : 0;
    const kind = ["수정", "추가", "삭제"].indexOf(e.kind) >= 0 ? e.kind : "수정";
    return [date, no, clean_(name, 20), clean_(apt, 60), clean_(size, 40), clean_(e.pos, 40), kind, ow, oh, w, h, Math.round((after - before) * 10) / 10, when, "", ""];
  });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, EDIT_HEAD.length).setValues(rows);
}

// ---------- 손님이 보낸 "창 개수·사이즈가 틀려요" 신고 (시트 "오류신고" 탭) ----------
function report_(no, phone, f) {
  const sh = sheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return { ok: false, error: "not found" };
  const rows = sh.getRange(2, 1, n, 9).getDisplayValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]) === String(no) && digits_(rows[i][4]) === digits_(phone)) {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      let rs = ss.getSheetByName("오류신고");
      if (!rs) { rs = ss.insertSheet("오류신고"); rs.appendRow(["신고일시", "문의번호", "이름", "전화번호", "단지명", "평형", "신고내용", "화면에 보인 창 치수", "처리"]); rs.setFrozenRows(1); }
      const date = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy.MM.dd HH:mm");
      rs.appendRow([date, no, rows[i][3], rows[i][4], rows[i][5], rows[i][8], clean_(f.message, 500), clean_(f.windows, 1500), ""]);
      rs.getRange(rs.getLastRow(), 4).setNumberFormat("@").setValue(rows[i][4]);
      const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
      if (to) MailApp.sendEmail(to, "[공간창호] 창 치수 오류 신고 - " + rows[i][5] + " " + rows[i][8],
        "단지: " + rows[i][5] + "\n평형: " + rows[i][8] + "\n이름: " + rows[i][3] + "\n전화: " + rows[i][4] + "\n신고내용: " + clean_(f.message, 500) + "\n화면 치수: " + clean_(f.windows, 1500));
      return { ok: true };
    }
  }
  return { ok: false, error: "not found" };
}


// 관리자 견적 보기: 비밀번호는 코드에 적지 않고 [프로젝트 설정 > 스크립트 속성]의 ADMIN_PASS 에 넣습니다.
// 10분 동안 5번 틀리면 잠시 막아 비밀번호 맞히기를 어렵게 합니다.
function admin_(pass, page) {
  const want = PropertiesService.getScriptProperties().getProperty("ADMIN_PASS");
  if (!want) return { ok: false, error: "관리자 비밀번호가 아직 설정되지 않았습니다" };
  const cache = CacheService.getScriptCache(), fails = Number(cache.get("adminFail") || 0);
  if (fails >= 5) return { ok: false, error: "비밀번호를 여러 번 틀렸습니다. 10분 뒤 다시 시도해 주세요" };
  if (String(pass || "") !== want) { cache.put("adminFail", String(fails + 1), 600); return { ok: false, error: "비밀번호가 맞지 않습니다" }; }
  const size = 30, all = rows_();
  const items = all.slice((page - 1) * size, page * size).map((r) => {
    const o = {}; HEAD.forEach((h, i) => { o[h] = r[i]; }); return o;
  });
  return { ok: true, total: all.length, page, size, items };
}


// ---------- 휴대폰 인증 (솔라피: 카카오 알림톡, 또는 문자) ----------
// [프로젝트 설정 > 스크립트 속성]에 넣는 값 (코드나 홈페이지에는 적지 않습니다)
//   SOLAPI_KEY, SOLAPI_SECRET : 솔라피에서 받은 API 키와 비밀 키
//   KAKAO_PFID                : 솔라피에 연결한 카카오 채널 ID (넣으면 알림톡으로 보냄)
//   KAKAO_TEMPLATE_ID         : 심사 통과한 인증번호 템플릿 ID (문구 안에 #{인증번호})
//   SMS_FROM                  : (문자로 보낼 때만) 솔라피에 등록한 보내는 번호
//   ※ 솔라피 문자 키는 고정 IP가 필요해서 구글 스크립트로는 못 보냅니다. 알림톡 키를 쓰세요.
//   SMS_DAILY_MAX             : 하루 최대 발송 건수 (비우면 500건, 요금 폭탄 방지)
// 규칙: 같은 번호는 하루 1번만 인증번호를 받습니다. 인증번호를 5번 틀리면 그날 1번만 더 받을 수 있습니다.
//       인증번호는 10분 동안 유효합니다.
//   VERIFY_ON                 : "1" 로 하면 인증 없는 견적 접수를 막습니다 (홈페이지 쪽 인증을 켠 뒤에 넣으세요)
const prop_ = (k) => PropertiesService.getScriptProperties().getProperty(k);
const today_ = () => Utilities.formatDate(new Date(), "Asia/Seoul", "yyyyMMdd");

function smsSend_(phone) {
  const d = digits_(phone);
  if (!/^01[016789]\d{7,8}$/.test(d)) return { ok: false, error: "휴대폰 번호를 정확히 입력해 주세요" };
  const key = prop_("SOLAPI_KEY"), secret = prop_("SOLAPI_SECRET"), from = digits_(prop_("SMS_FROM") || "");
  const pfId = prop_("KAKAO_PFID"), tplId = prop_("KAKAO_TEMPLATE_ID");
  if (!key || !secret || !((pfId && tplId) || from)) return { ok: false, error: "문자 인증이 아직 준비되지 않았습니다" };
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties(), day = today_(), dayKey = "smsDay_" + day, phoneKey = "smsP_" + day + "_" + d;
    if (!props.getProperty(dayKey)) props.getKeys().forEach((k) => { if (/^sms(Day|P)_/.test(k) && k.indexOf(day) < 0) props.deleteProperty(k); }); // 지난 날 기록 정리
    const perPhone = Number(props.getProperty(phoneKey) || 0);
    if (perPhone >= 2 || (perPhone === 1 && props.getProperty(phoneKey + "_lock") !== "1"))
      return { ok: false, error: perPhone === 1 && cache.get("otp_" + d) ? "이미 보낸 인증번호를 입력해 주세요 (10분 동안 유효)" : "오늘은 이 번호로 인증번호를 더 받을 수 없습니다. 전화로 문의해 주세요" };
    const sent = Number(props.getProperty(dayKey) || 0), max = Number(prop_("SMS_DAILY_MAX") || 500);
    if (sent >= max) return { ok: false, error: "지금은 인증번호를 보낼 수 없습니다. 전화로 문의해 주세요" };
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const date = new Date().toISOString(), salt = Utilities.getUuid().replace(/-/g, "");
    const sig = Utilities.computeHmacSha256Signature(date + salt, secret).map((b) => ("0" + (b & 255).toString(16)).slice(-2)).join("");
    const res = UrlFetchApp.fetch("https://api.solapi.com/messages/v4/send", {
      method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: { Authorization: `HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${sig}` },
      payload: JSON.stringify({ message: pfId && tplId
        ? { to: d, kakaoOptions: { pfId, templateId: tplId, variables: { "#{인증번호}": code }, disableSms: true } }
        : { to: d, from, text: `[공간창호] 인증번호 ${code} (10분 안에 입력해 주세요)` } })
    });
    if (res.getResponseCode() >= 300) { console.error("인증번호 발송 실패", res.getResponseCode(), res.getContentText()); return { ok: false, error: "인증번호를 보내지 못했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요" }; }
    props.setProperty(dayKey, String(sent + 1)); props.setProperty(phoneKey, String(perPhone + 1)); props.deleteProperty(phoneKey + "_lock");
    cache.put("otp_" + d, code, 600); cache.remove("otpFail_" + d);
    return { ok: true, last: perPhone + 1 >= 2 };
  } finally { lock.releaseLock(); }
}

// ── 휴대폰 인증을 마친 손님 기록: "인증기록" 시트 (동의한 경우에만, 문의를 안 남겨도 번호가 남음)
function verified_(d, p) {
  try {
    if (!p || !p.agree) return;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName("인증기록");
    if (!sh) { sh = ss.insertSheet("인증기록"); sh.appendRow(["일시", "전화번호", "이름", "단지명", "평형"]); sh.setFrozenRows(1); }
    sh.appendRow([Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy.MM.dd HH:mm"), d.replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3"), clean_(p.name, 20), clean_(p.apt, 60), clean_(p.size, 40)]);
    sh.getRange(sh.getLastRow(), 1, 1, 2).setNumberFormat("@");
  } catch (err) { console.error("인증기록 저장 실패", err); }
}

function smsVerify_(phone, code, p) {
  const d = digits_(phone), cache = CacheService.getScriptCache();
  const props = PropertiesService.getScriptProperties(), phoneKey = "smsP_" + today_() + "_" + d;
  const again = () => Number(props.getProperty(phoneKey) || 0) < 2 ? "인증번호를 5번 틀렸습니다. 인증번호를 1번 더 받을 수 있습니다" : "인증번호를 여러 번 틀렸습니다. 오늘은 더 받을 수 없으니 전화로 문의해 주세요";
  const want = cache.get("otp_" + d);
  if (!want) return { ok: false, error: Number(props.getProperty(phoneKey) || 0) ? "인증 시간이 지났습니다. 전화로 문의해 주세요" : "인증번호를 먼저 받아 주세요" };
  if (String(code || "").trim() !== want) {
    const fails = Number(cache.get("otpFail_" + d) || 0) + 1;
    if (fails >= 5) { cache.remove("otp_" + d); cache.remove("otpFail_" + d); props.setProperty(phoneKey + "_lock", "1"); return { ok: false, error: again(), resend: Number(props.getProperty(phoneKey) || 0) < 2 }; }
    cache.put("otpFail_" + d, String(fails), 600);
    return { ok: false, error: `인증번호가 맞지 않습니다 (${5 - fails}번 남음)` };
  }
  cache.remove("otp_" + d);
  const token = Utilities.getUuid();
  cache.put("tok_" + d, token, 1800);
  verified_(d, p);
  return { ok: true, token };
}

function tokenOk_(phone, token) {
  const t = CacheService.getScriptCache().get("tok_" + digits_(phone));
  return !!t && t === String(token || "");
}
