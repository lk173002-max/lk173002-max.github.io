(() => {
  "use strict";
  const CFG = window.SITE_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- 평형 구분 (K-apt 전용면적별 세대 구분 기준) ----------
  const SIZES = [
    { bit: 1, label: "24평 이하", sub: "전용 60㎡ 이하" },
    { bit: 2, label: "25~34평", sub: "전용 60~85㎡" },
    { bit: 4, label: "35~52평", sub: "전용 85~135㎡" },
    { bit: 8, label: "53평 이상", sub: "전용 135㎡ 초과" }
  ];

  // ---------- 전화번호 ----------
  const digits = (v) => String(v || "").replace(/\D/g, "");
  const validPhone = (v) => /^01[016789]\d{7,8}$/.test(digits(v));
  const fmtPhone = (v) => {
    const d = digits(v).slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + "-" + d.slice(3);
    return d.slice(0, 3) + "-" + d.slice(3, d.length - 4) + "-" + d.slice(-4);
  };
  $$('input[type="tel"]').forEach((el) => el.addEventListener("input", () => { el.value = fmtPhone(el.value); }));

  // ---------- 모바일 메뉴 ----------
  const menuBtn = $(".menu-btn"), mnav = $("#mnav");
  menuBtn.addEventListener("click", () => {
    const open = mnav.hidden;
    mnav.hidden = !open;
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "닫기" : "메뉴";
  });
  $$("#mnav a").forEach((a) => a.addEventListener("click", () => { mnav.hidden = true; menuBtn.setAttribute("aria-expanded", "false"); menuBtn.textContent = "메뉴"; }));

  // ---------- 아파트 자료 ----------
  let APTS = [];      // [이름, 주소, 사용승인연도, 세대수, 동수, 평형비트]
  let aptsReady = null;
  const norm = (s) => String(s || "").toLowerCase().replace(/[\s·\-()]/g, "").replace(/아파트$/, "");
  function loadApts() {
    if (aptsReady) return aptsReady;
    aptsReady = fetch("data/apts.json")
      .then((r) => r.json())
      .then((j) => {
        APTS = j.list.map((a) => ({ name: a[0], addr: a[1], year: a[2], hh: a[3], dong: a[4], floors: a[5], corridor: a[6], heat: a[7], types: a[8] || [], key: norm(a[0]), akey: norm(a[1]) }));
        const n = APTS.length.toLocaleString("ko-KR");
        $("#aptCount").textContent = j.sample
          ? `시안용 샘플 단지 ${n}곳이 들어 있습니다.`
          : `전국 아파트 ${n}개 단지에서 찾을 수 있습니다. (${j.updated} 기준 공공자료)`;
        return APTS;
      })
      .catch(() => { $("#aptCount").textContent = "단지 정보를 불러오지 못했습니다. 이름을 입력하고 다음으로 넘어가셔도 접수됩니다."; return []; });
    return aptsReady;
  }
  loadApts();

  function searchApts(q) {
    const k = norm(q);
    if (k.length < 2) return [];
    const parts = q.trim().split(/\s+/).map(norm).filter(Boolean);
    const out = [];
    for (const a of APTS) {
      let score = -1;
      if (a.key.startsWith(k)) score = 3;
      else if (a.key.includes(k)) score = 2;
      else if (parts.length > 1 && parts.every((p) => a.key.includes(p) || a.akey.includes(p))) score = 1;
      else if (a.akey.includes(k)) score = 0;
      if (score >= 0) out.push([score, a]);
    }
    out.sort((x, y) => y[0] - x[0] || y[1].hh - x[1].hh);
    return out.slice(0, 30).map((x) => x[1]);
  }

  // ---------- 견적 단계 화면 ----------
  const dlg = $("#quote");
  const state = { step: 1, apt: null, size: null, scope: null, when: null, noApt: false };
  const history = [];

  function showStep(n, push = true) {
    if (push && state.step !== n) history.push(state.step);
    state.step = n;
    $$(".step", dlg).forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
    $("#qBar").style.width = (n / 5) * 100 + "%";
    $("#qBack").hidden = n === 1 || n === 5;
    dlg.scrollTop = 0;
    const focusEl = { 1: "#qSearch", 4: '#quoteForm input[name="name"]' }[n];
    if (focusEl) setTimeout(() => $(focusEl, dlg)?.focus(), 60);
  }
  $("#qBack").addEventListener("click", () => { const p = history.pop(); if (p) showStep(p, false); });

  function openQuote(query = "") {
    Object.assign(state, { apt: null, size: null, scope: null, when: null, noApt: false });
    history.length = 0;
    $$(".choices [aria-checked]", dlg).forEach((b) => b.setAttribute("aria-checked", "false"));
    $("#qToScope").disabled = true; $("#qToContact").disabled = true;
    $("#quoteForm").reset(); $("#quoteMsg").textContent = "";
    $("#qPyeong").value = "";
    $("#qSearch").value = query;
    renderResults(query);
    showStep(1, false);
    if (!dlg.open) dlg.showModal();
  }
  $$("[data-open-quote]").forEach((b) => b.addEventListener("click", () => openQuote()));
  $("#heroSearch").addEventListener("submit", (e) => { e.preventDefault(); openQuote($("#heroQ").value.trim()); });

  $$("dialog").forEach((d) => {
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    $$("[data-close]", d).forEach((b) => b.addEventListener("click", () => d.close()));
  });
  $$("[data-open-privacy]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $("#privacy").showModal(); }));

  // 1단계: 검색
  let searchTimer;
  $("#qSearch").addEventListener("input", (e) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => renderResults(e.target.value), 120); });
  async function renderResults(q) {
    const ul = $("#qResults");
    if (norm(q).length < 2) { ul.innerHTML = ""; return; }
    await loadApts();
    const list = searchApts(q);
    if (!list.length) {
      ul.innerHTML = `<li class="none">“${esc(q)}”으로 찾은 단지가 없습니다. 글자를 줄이거나 동 이름으로 찾아보세요. 없으면 아래 버튼으로 직접 입력할 수 있습니다.</li>`;
      return;
    }
    ul.innerHTML = list.map((a, i) => `<li><button type="button" role="option" data-i="${i}"><b>${esc(a.name)}</b><span>${esc(a.addr)}${a.year ? ` · ${a.year}년 사용승인` : ""}${a.hh ? ` · ${a.hh.toLocaleString("ko-KR")}세대` : ""}</span></button></li>`).join("");
    $$("button", ul).forEach((b) => b.addEventListener("click", () => pickApt(list[Number(b.dataset.i)])));
  }

  // 2단계: 단지 확인 + 평형
  function ageText(year) {
    if (!year) return "";
    const age = new Date().getFullYear() - year;
    if (age >= 20) return `${age}년 된 단지입니다. 처음 지을 때 들어간 창이라면 단열과 기밀이 많이 떨어졌을 시기입니다.`;
    if (age >= 10) return `${age}년 된 단지입니다. 창틀은 멀쩡해 보여도 바퀴, 잠금장치, 기밀재가 먼저 닳는 시기입니다.`;
    return `${age}년 된 단지입니다. 부분 교체나 발코니 창 위주로 상담받으시는 경우가 많습니다.`;
  }
  const corridorText = (c) => ({ "계단식": "계단식 (양쪽으로 창이 많은 편)", "복도식": "복도식 (복도 쪽 창 확인 필요)", "혼합식": "혼합식 (동마다 창 구성이 다름)" }[c] || c);
  const planUrl = (name, py) => "https://search.naver.com/search.naver?query=" + encodeURIComponent(`${name} ${py ? py + "평 " : ""}평면도`);
  function pickApt(a) {
    state.apt = a; state.noApt = false; state.size = null;
    const row = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : "";
    $("#qAptCard").innerHTML = `
      <p class="addr">${esc(a.addr)}</p>
      <p class="nm">${esc(a.name)}</p>
      <dl>
        ${row("사용승인", a.year && a.year + "년")}
        ${row("세대수", a.hh && a.hh.toLocaleString("ko-KR") + "세대")}
        ${row("동 수", a.dong && a.dong + "개 동")}
        ${row("최고층", a.floors && a.floors + "층")}
        ${row("난방", a.heat)}
        ${row("복도", a.corridor)}
      </dl>
      ${a.corridor ? `<p class="age">${esc(corridorText(a.corridor))}</p>` : ""}
      <p class="age">${esc(ageText(a.year))}</p>
      <a class="plan-link" href="${planUrl(a.name)}" target="_blank" rel="noopener">이 단지 평면도 보기 (네이버)</a>`;
    renderSizes(a.types);
    showStep(2);
  }
  // 전용㎡ -> 공급 평형 추정 (전용 84㎡ ≒ 34평형)
  const toPy = (m2) => Math.round(m2 * 0.4023);
  function groupTypes(types) {
    const g = new Map();
    for (const [m2, hh] of types) {
      const py = toPy(m2);
      const x = g.get(py) || { py, min: m2, max: m2, hh: 0 };
      x.min = Math.min(x.min, m2); x.max = Math.max(x.max, m2); x.hh += hh;
      g.set(py, x);
    }
    return [...g.values()].sort((a, b) => a.py - b.py);
  }
  function renderSizes(types) {
    const box = $("#qSizes");
    let html;
    if (types && types.length) {
      html = groupTypes(types).map((t) => {
        const m2 = t.min === t.max ? `${t.min}㎡` : `${t.min}~${t.max}㎡`;
        const v = `${t.py}평형 (전용 ${m2})`;
        return `<button type="button" role="radio" aria-checked="false" data-v="${esc(v)}" data-py="${t.py}">${t.py}평형<small>전용 ${esc(m2)} · ${t.hh.toLocaleString("ko-KR")}세대</small></button>`;
      }).join("");
      $("#qSizeSub").textContent = "이 단지에 실제로 있는 평형입니다. 평형은 전용면적으로 추정한 값입니다.";
    } else {
      html = SIZES.map((s) => `<button type="button" role="radio" aria-checked="false" data-v="${esc(s.label)}">${esc(s.label)}<small>${esc(s.sub)}</small></button>`).join("");
      $("#qSizeSub").textContent = "평형 정보가 없는 단지입니다. 가까운 평형대를 골라 주세요.";
    }
    box.innerHTML = html + `<button type="button" role="radio" aria-checked="false" data-v="잘 모르겠어요">잘 모르겠어요<small>상담 때 확인</small></button>`;
    $("#qToScope").disabled = true;
    $("#qPlan").hidden = true;
  }
  function radioGroup(box, onPick) {
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b) return;
      $$("button", box).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      onPick(b.dataset.v);
    });
  }
  radioGroup($("#qSizes"), (v) => {
    state.size = v; $("#qToScope").disabled = false;
    const b = $('#qSizes [aria-checked="true"]'), link = $("#qPlan");
    if (state.apt && b && b.dataset.py) {
      link.href = planUrl(state.apt.name, b.dataset.py);
      link.textContent = `${b.dataset.py}평형 평면도 보기 (네이버)`;
      link.hidden = false;
    } else link.hidden = true;
  });
  $("#qToScope").addEventListener("click", () => showStep(3));
  $("#qNoApt").addEventListener("click", () => {
    state.apt = null; state.noApt = true; state.size = null;
    $("#qAptCard").innerHTML = `<p class="nm">주택·빌라·상가 또는 목록에 없는 아파트</p><p class="age">주소를 적어 주시면 현장 확인 후 견적을 드립니다.</p>`;
    renderSizes(0);
    showStep(2);
  });

  // 3단계: 범위, 시기
  const scopeReady = () => { $("#qToContact").disabled = !(state.scope && state.when); };
  radioGroup($("#qScope"), (v) => { state.scope = v; scopeReady(); });
  radioGroup($("#qWhen"), (v) => { state.when = v; scopeReady(); });
  $("#qToContact").addEventListener("click", () => {
    const sizeLine = state.size + ($("#qPyeong").value.trim() ? ` (${$("#qPyeong").value.trim()})` : "");
    $("#qSummary").innerHTML = `<b>${esc(state.apt ? state.apt.name : "단지 직접 입력")}</b>
      ${state.apt ? `<span>${esc(state.apt.addr)}</span>` : ""}
      <span>${esc(sizeLine)} / ${esc(state.scope)} / ${esc(state.when)}</span>`;
    const addr = $('#quoteForm input[name="address"]');
    addr.required = state.noApt;
    addr.value = state.apt ? state.apt.addr : "";
    $("#qAddrWrap").firstChild.textContent = state.noApt ? "주소 (필수)" : "주소 또는 지역";
    showStep(4);
  });

  // 4단계: 접수 (전화번호 필수)
  $("#quoteForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, msg = $("#quoteMsg");
    msg.className = "form-msg";
    if (f.website.value) return; // 자동 등록 차단
    if (!f.name.value.trim()) { msg.textContent = "이름을 입력해 주세요."; f.name.focus(); return; }
    if (!validPhone(f.phone.value)) { msg.textContent = "전화번호를 정확히 입력해 주세요. 전화번호가 있어야 견적이 접수됩니다."; f.phone.focus(); return; }
    if (f.address.required && !f.address.value.trim()) { msg.textContent = "주소를 입력해 주세요."; f.address.focus(); return; }
    if (!f.agree.checked) { msg.textContent = "개인정보 수집·이용에 동의해 주셔야 접수됩니다."; return; }
    const btn = $('button[type="submit"]', f);
    btn.disabled = true; btn.textContent = "접수하는 중…";
    const item = {
      name: f.name.value.trim(),
      phone: fmtPhone(f.phone.value),
      apt: state.apt ? state.apt.name : "직접 입력",
      address: f.address.value.trim(),
      unit: f.unit.value.trim(),
      size: state.size + ($("#qPyeong").value.trim() ? ` (${$("#qPyeong").value.trim()})` : ""),
      scope: state.scope,
      when: state.when,
      memo: f.memo.value.trim()
    };
    try {
      await API.create(item);
      $("#qDoneText").textContent = `${item.name}님, ${item.phone} 번호로 공간창호에서 연락드립니다.`;
      showStep(5, false);
      loadBoard(1);
    } catch (err) {
      msg.textContent = `접수하지 못했습니다. 잠시 후 다시 시도하시거나 ${CFG.PHONE}로 전화 주세요.`;
    } finally {
      btn.disabled = false; btn.textContent = "견적 문의 접수";
    }
  });

  // ---------- 저장소: 구글 시트(Apps Script) 또는 시안 모드(이 브라우저) ----------
  const LS = "gg_board_demo";
  const maskName = (n) => { n = String(n || ""); return n.length <= 1 ? n + "*" : n[0] + "*".repeat(Math.min(n.length - 1, 2)); };
  const today = () => { const d = new Date(); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };
  const API = CFG.API_URL ? {
    async call(payload) {
      const r = await fetch(CFG.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "fail");
      return j;
    },
    create(item) { return this.call({ action: "create", item }); },
    list(page) { return this.call({ action: "list", page, size: CFG.PAGE_SIZE }); },
    check(name, phone) { return this.call({ action: "check", name, phone }); }
  } : {
    all() { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch { return []; } },
    async create(item) { const a = this.all(); a.unshift({ ...item, id: Date.now(), date: today(), state: "접수완료" }); localStorage.setItem(LS, JSON.stringify(a)); return { ok: true }; },
    async list(page) {
      const a = this.all(), s = CFG.PAGE_SIZE;
      return { ok: true, total: a.length, items: a.slice((page - 1) * s, page * s).map((x) => ({ name: maskName(x.name), apt: x.apt, size: x.size, date: x.date, state: x.state })) };
    },
    async check(name, phone) {
      return { ok: true, items: this.all().filter((x) => x.name === name.trim() && digits(x.phone) === digits(phone)).map((x) => ({ ...x, phone: undefined })) };
    }
  };

  // ---------- 게시판 목록 ----------
  const rowHtml = (x, full) => `
    <div class="b-row">
      <div class="b-title"><span class="lock" aria-label="비공개 글"></span>${esc(x.apt)} 견적 문의${full && x.scope ? ` · ${esc(x.scope)}` : ""}</div>
      <div class="b-meta">${esc(x.name)} · ${esc(x.size || "")} · ${esc(x.date)}</div>
      <div class="b-state ${x.state === "상담완료" || x.state === "시공완료" ? "done" : ""}">${esc(x.state)}</div>
    </div>`;
  async function loadBoard(page = 1) {
    const box = $("#boardList"), pager = $("#boardPager");
    box.innerHTML = `<div class="b-empty">문의 목록을 불러오는 중입니다.</div>`;
    try {
      const j = await API.list(page);
      if (!j.items.length) {
        box.innerHTML = `<div class="b-empty">아직 등록된 문의가 없습니다. 첫 견적 문의를 남겨 보세요.</div>`;
        pager.innerHTML = ""; return;
      }
      box.innerHTML = j.items.map((x) => rowHtml(x, false)).join("");
      const pages = Math.ceil(j.total / CFG.PAGE_SIZE);
      pager.innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => `<button type="button" ${i + 1 === page ? 'aria-current="page"' : ""} data-p="${i + 1}">${i + 1}</button>`).join("") : "";
      $$("button", pager).forEach((b) => b.addEventListener("click", () => loadBoard(Number(b.dataset.p))));
    } catch {
      box.innerHTML = `<div class="b-empty">목록을 불러오지 못했습니다. 잠시 후 다시 열어 주세요.</div>`;
    }
  }
  loadBoard(1);

  // ---------- 접수확인 ----------
  $("#checkForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, msg = $("#checkMsg"), out = $("#checkResult");
    msg.className = "form-msg"; out.innerHTML = "";
    if (!f.name.value.trim()) { msg.textContent = "이름을 입력해 주세요."; return; }
    if (!validPhone(f.phone.value)) { msg.textContent = "전화번호를 정확히 입력해 주세요."; return; }
    msg.className = "form-msg ok"; msg.textContent = "확인하는 중입니다.";
    try {
      const j = await API.check(f.name.value, f.phone.value);
      if (!j.items.length) { msg.className = "form-msg"; msg.textContent = "이 이름과 전화번호로 접수된 문의가 없습니다."; return; }
      msg.textContent = `접수된 문의 ${j.items.length}건이 있습니다.`;
      out.innerHTML = j.items.map((x) => rowHtml(x, true)).join("");
    } catch {
      msg.className = "form-msg"; msg.textContent = `확인하지 못했습니다. ${CFG.PHONE}로 전화 주세요.`;
    }
  });

  // ---------- 시공사례 ----------
  fetch("data/cases.json").then((r) => r.json()).then((cases) => {
    const box = $("#caseList");
    const real = cases.filter((c) => c.photo);
    const empty = Math.max(0, 8 - real.length);
    box.innerHTML = real.map((c) => `
      <figure class="case" style="margin:0">
        <div class="case-img"><img src="${esc(c.photo)}" alt="${esc(c.title)} 시공 사진" loading="lazy"></div>
        <b>${esc(c.title)}</b><span>${esc([c.area, c.size, c.scope].filter(Boolean).join(" · "))}</span>
      </figure>`).join("")
      + Array.from({ length: real.length ? 0 : empty }, () => `
      <div class="case case-empty"><div class="case-img">시공 사진 준비 중</div><b>&nbsp;</b></div>`).join("");
  }).catch(() => {});
})();
