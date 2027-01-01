(() => {
  "use strict";
  const CFG = window.SITE_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  // 관리자 메뉴는 손님에게 숨기고, 주소 끝에 #admin 을 붙여 열었을 때만 보입니다 (예: 공간창호.kr/#admin).
  try {
    if (location.hash === "#admin") { sessionStorage.setItem("gg_admin_show", "1"); window.history.replaceState(null, "", location.pathname + location.search); }
    if (sessionStorage.getItem("gg_admin_show") || sessionStorage.getItem("gg_admin_ok")) document.documentElement.classList.add("is-admin");
  } catch {}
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
  // 블로그에 올린 실제 시공 단지 (tools/build_done.js → data/done.json). { "단지이름|주소": [{id,title,date}] }
  let DONE = {};
  const doneReady = fetch("data/done.json?v=20270102a").then((r) => r.json()).then((j) => (DONE = j)).catch(() => null);
  // 평형별 평면도 그림 (data/floor.json). { "단지이름|주소": { "전용㎡": "그림 경로" } }
  let FLOOR = {};
  fetch("data/floor.json?v=20270102a").then((r) => r.json()).then((j) => (FLOOR = j)).catch(() => null);
  function floorImg() {
    const a = state.apt, f = a && FLOOR[a.name + "|" + a.addr];
    const b = $('#qSizes button[aria-checked="true"]');
    if (!f || !b || !b.dataset.min) return "";
    const k = Object.keys(f).find((m) => Number(m) >= Number(b.dataset.min) && Number(m) <= Number(b.dataset.max));
    return k ? f[k] : "";
  }
  const doneOf = (a) => (a && DONE[a.name + "|" + a.addr]) || null;
  const norm = (s) => String(s || "").toLowerCase().replace(/[\s·\-()]/g, "").replace(/아파트$/, "");
  function loadApts() {
    if (aptsReady) return aptsReady;
    aptsReady = fetch("data/apts.json?v=20261212v")
      .then((r) => r.json())
      .then((j) => {
        APTS = j.list.map((a) => ({ name: a[0], addr: a[1], year: a[2], hh: a[3], dong: a[4], floors: a[5], corridor: a[6], heat: a[7], types: a[8] || [], office: a[9] || "", key: norm(a[0]), akey: norm(a[1]) }));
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
    searchApts.total = out.length;
    return out.slice(0, 30).map((x) => x[1]);
  }

  // ---------- 견적 단계 화면 ----------
  const dlg = $("#quote");
  const state = { step: 2, apt: null, size: null, scope: null, when: null, noApt: false, est: null, base: null, wins: null, no: null, phone: null };
  const history = [];

  function showStep(n, push = true) {
    if (push && state.step !== n) history.push(state.step);
    state.step = n;
    $$(".step", dlg).forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
    $("#qBar").style.width = (n / 6) * 100 + "%";
    $("#qBack").hidden = n === 6;
    dlg.scrollTop = 0;
    const focusEl = { 5: '#quoteForm input[name="name"]', 6: "#qResult" }[n];
    // 화면 읽기 사용자가 위치를 잃지 않게: 정해진 칸이 없으면 새 단계의 제목으로 초점을 옮깁니다.
    const head = () => { const h = $$(`.step[data-step="${n}"] h3`, dlg).find((x) => x.offsetParent !== null); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
    setTimeout(() => (focusEl ? $(focusEl, dlg)?.focus() : head()), 60);
    const no = { 2: 2, 4: 3, 5: 4, 6: 5 }[n];
    if (no) $("#qStepSr").textContent = `전체 5단계 중 ${no}단계`;
  }
  // 평형 화면에서 '이전'을 누르면 창을 닫고 첫 화면 검색 목록으로 돌아갑니다.
  $("#qBack").addEventListener("click", () => { const p = history.pop(); if (p) return showStep(p, false); dlg.close(); if (!state.ask) goSearch(); });

  // 첫 화면에서 단지를 고르면 여기서 견적 창이 열립니다. apt 가 없으면 주택·빌라·상가로 시작합니다.
  function openQuote(apt) {
    Object.assign(state, { step: 2, ask: false, admin: false, dimUnsure: false, range: null, inner: null, apt: null, size: null, scope: null, when: null, noApt: false, est: null, base: null, wins: null, no: null, phone: null });
    history.length = 0;
    $$(".choices [aria-checked]", dlg).forEach((b) => b.setAttribute("aria-checked", "false"));
    $("#qToScope").disabled = true; $("#qToContact").disabled = true;
    $("#quoteForm").reset(); $("#quoteMsg").textContent = "";
    $("#qPyeong").value = "";
    $("#qDimUnsure").checked = false;
    $("#qMemoLabel").hidden = false;
    homeWinBox();
    renderBand();
    if (apt) pickApt(apt); else pickNoApt();
    if (!dlg.open) dlg.showModal();
  }
  $$("[data-open-quote]").forEach((b) => b.addEventListener("click", () => goSearch()));

  $$("dialog").forEach((d) => {
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    $$("[data-close]", d).forEach((b) => b.addEventListener("click", () => d.close()));
  });
  // ---------- 관리자: 비밀번호를 넣으면 구글 시트의 견적문의를 그대로 봅니다 (비밀번호 확인은 구글 쪽에서만) ----------
  (() => {
    const dlg = $("#admin"); if (!dlg) return;
    const H = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    let pass = "", page = 1;
    const won = (v) => { const n = Number(String(v || "").replace(/,/g, "")); return v && !isNaN(n) ? n.toLocaleString() + "원" : (v || "-"); };
    async function load() {
      const msg = $("#adMsg"), list = $("#adList");
      msg.textContent = "불러오는 중…";
      try {
        if (!CFG.API_URL) throw new Error("견적 저장소(API_URL)가 설정되지 않았습니다");
        const r = await fetch(CFG.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "admin", pass, page }) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error === "unknown action" ? "구글 Apps Script를 새 코드로 다시 배포해야 합니다" : j.error);
        msg.textContent = "";
        $("#adForm").hidden = true;
        const pages = Math.max(1, Math.ceil(j.total / j.size));
        list.innerHTML = `<p class="admin-total">전체 ${j.total}건 · ${page}/${pages}쪽</p>` + j.items.map((x) => `
          <article class="admin-card">
            <header><b>#${H(x["번호"])}</b> <span class="admin-state">${H(x["상태"])}</span> <time>${H(x["접수일"])}</time></header>
            <p class="admin-who">${H(x["이름"])} · <a href="tel:${H(String(x["전화번호"]).replace(/\D/g, ""))}">${H(x["전화번호"])}</a> · 전화상담 ${H(x["전화상담"] || "-")}</p>
            <p>${H(x["단지명"])} ${H(x["평형"])} · ${H(x["주소"])} ${H(x["동호수"])}</p>
            <p>범위 ${H(x["교체범위"] || "-")} · 희망 ${H(x["희망시기"] || "-")} · 샷시 ${H(x["샷시자평"] || "-")}평</p>
            <p class="admin-price">견적 ${H(won(x["견적(부가세포함)"]))} <small>(부가세 포함)</small></p>
            ${x["문의내용"] ? `<p class="admin-memo">${H(x["문의내용"])}</p>` : ""}
            ${x["창치수"] ? `<details><summary>창 치수</summary><p>${H(x["창치수"])}</p></details>` : ""}
          </article>`).join("") + `<div class="admin-nav">${page > 1 ? '<button type="button" class="btn-line" data-ad="-1">이전</button>' : ""}${page < pages ? '<button type="button" class="btn-line" data-ad="1">다음</button>' : ""}</div>`;
        list.hidden = false;
        list.querySelectorAll("[data-ad]").forEach((b) => b.addEventListener("click", () => { page += Number(b.dataset.ad); load(); }));
      } catch (e) { msg.textContent = e.message || "불러오지 못했습니다"; }
    }
    document.querySelectorAll("[data-open-admin]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $("#adForm").hidden = false; $("#adList").hidden = true; $("#adPass").value = ""; $("#adMsg").textContent = ""; dlg.showModal(); }));
    $("#adForm").addEventListener("submit", (e) => { e.preventDefault(); pass = $("#adPass").value.trim(); page = 1; load(); });
    dlg.addEventListener("close", () => { pass = ""; $("#adList").innerHTML = ""; });
  })();
  $$("[data-open-privacy]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); $("#privacy").showModal(); }));

  // 1단계: 단지 검색. 새 창을 띄우지 않고 첫 화면 검색창 바로 밑에 연관 단지를 보여 주고, 누르면 그 단지로 견적을 시작합니다.
  const goSearch = (() => {
    const find = $("#heroFind"), form = $("#heroSearch"), inp = $("#heroQ"), box = $("#heroSuggest"), sr = $("#heroSuggestSr"), hero = find.closest(".hero2");
    const vv = window.visualViewport;
    let t, list = [];
    const NO_APT = `<li class="more"><button type="button" data-noapt>찾는 아파트가 없어요 (주택·빌라·상가)</button></li>`;
    const note = (text) => `<li class="note">${text}</li>`;
    const hide = () => { clearTimeout(t); box.hidden = true; hero.classList.remove("is-finding"); };
    // 검색창을 화면 위쪽으로 올리고, 목록은 휴대폰 키보드나 아래 버튼에 가려지지 않는 높이까지만 보여 줍니다.
    function place() {
      const top = $(".top").offsetHeight + 10, seen = vv ? vv.height : innerHeight;
      const bottom = seen - (innerHeight - seen > 120 ? 0 : $(".dock").offsetHeight) - 12;
      let y = form.getBoundingClientRect().bottom + 8;
      if (bottom - y < 300 || y < top) {
        window.scrollBy({ top: form.getBoundingClientRect().top - top, behavior: "instant" });
        y = form.getBoundingClientRect().bottom + 8;
      }
      box.style.maxHeight = Math.max(170, Math.min(440, bottom - y)) + "px";
    }
    function open(html, say) {
      box.innerHTML = html; box.hidden = false; box.scrollTop = 0; sr.textContent = say;
      hero.classList.add("is-finding"); place();
    }
    async function show(asked) {
      clearTimeout(t);
      const q = inp.value;
      if (norm(q).length < 2) {
        const say = "아파트 이름을 두 글자 이상 적어 주세요.";
        return asked ? open(note(say) + NO_APT, say) : hide();
      }
      if (!APTS.length) open(note("단지를 찾는 중입니다…"), "단지를 찾는 중입니다.");
      await loadApts(); await doneReady;
      if (inp.value !== q) return;
      list = searchApts(q);
      const total = searchApts.total, n = total.toLocaleString("ko-KR");
      if (!list.length) return open(note(`“${esc(q.trim())}”으로 찾은 단지가 없습니다. 글자를 줄이거나 동 이름으로 찾아보세요.`) + NO_APT, "찾은 단지가 없습니다.");
      open(note(`<b>${n}곳</b>을 찾았습니다. 우리 아파트를 눌러 주세요.`)
        + list.map((a, i) => `<li><button type="button" data-i="${i}"><b>${esc(a.name)}${doneOf(a) ? ' <i class="done-tag">실제 시공</i>' : ""}</b><span>${esc(a.addr)}${a.year ? ` · ${a.year}년` : ""}${a.hh ? ` · ${a.hh.toLocaleString("ko-KR")}세대` : ""}</span></button></li>`).join("")
        + (total > list.length ? note(`${list.length}곳만 보여 드렸습니다. 지역을 함께 적으면 더 좁혀집니다 (예: 고양 주공).`) : "")
        + NO_APT, `단지 ${n}곳을 찾았습니다.`);
    }
    inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(show, 120); });
    inp.addEventListener("click", () => { if (box.hidden) show(); });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      // 휴대폰 키보드를 내려 목록을 넓게 보여 줍니다.
      if (matchMedia("(pointer: coarse)").matches && norm(inp.value).length >= 2) inp.blur();
      show(true);
    });
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      hide();
      openQuote(b.dataset.i ? list[Number(b.dataset.i)] : null);
    });
    // 방향키로 목록 이동, Esc 로 닫기, 바깥을 누르거나 다른 칸으로 넘어가면 닫기
    find.addEventListener("keydown", (e) => {
      if (e.isComposing || box.hidden) return;
      if (e.key === "Escape") { hide(); inp.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const items = [inp, ...$$("button", box)], i = items.indexOf(document.activeElement);
      const next = items[i + (e.key === "ArrowDown" ? 1 : -1)];
      if (i >= 0 && next) { e.preventDefault(); next.focus(); }
    });
    ["pointerdown", "focusin"].forEach((ev) => document.addEventListener(ev, (e) => { if (!box.hidden && !find.contains(e.target)) hide(); }));
    if (vv) vv.addEventListener("resize", () => { if (!box.hidden) place(); });
    return () => { inp.focus({ preventScroll: true }); show(true); };
  })();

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
      <p class="age">${esc([a.year && a.year + "년 준공", a.hh && a.hh.toLocaleString("ko-KR") + "세대"].filter(Boolean).join(" · "))}</p>
      <details class="apt-more"><summary>단지 정보 더 보기</summary>
      <dl>
        ${row("사용승인", a.year && a.year + "년")}
        ${row("세대수", a.hh && a.hh.toLocaleString("ko-KR") + "세대")}
        ${row("동 수", a.dong && a.dong + "개 동")}
        ${row("최고층", a.floors && a.floors + "층")}
        ${row("난방", a.heat)}
        ${row("복도", a.corridor)}
        ${a.office ? `<div class="office"><dt>관리사무소</dt><dd><a href="tel:${esc(a.office.replace(/-/g, ""))}">${esc(a.office)}</a></dd></div>` : ""}
      </dl>
      ${a.corridor ? `<p class="age">${esc(corridorText(a.corridor))}</p>` : ""}
      <p class="age">${esc(ageText(a.year))}</p></details>`;
    // 실제 시공한 단지면 표시와 함께 블로그에 올린 시공 글을 바로 밑에 보여 줍니다.
    const dbox = $("#qDone"), pbox = $("#qDonePosts");
    dbox.hidden = true; pbox.hidden = true;
    doneReady.then(() => {
      const posts = doneOf(a);
      if (state.apt !== a || !posts) return;
      dbox.innerHTML = `<button type="button" class="done-head" id="qDoneGo"><b>공간창호가 실제 시공한 단지입니다</b><span>아래 시공 글을 확인해 보세요 ↓</span></button>`;
      pbox.innerHTML = `<p class="done-sub">이 단지에서 실제 시공한 모습</p>
        <ul>${posts.slice(0, 2).map((p) => `<li><a href="cases/${esc(p.id)}.html" data-case><img src="photos/blog/${esc(p.id)}/01.jpg" alt="" loading="lazy" width="64" height="64"><span><b>${esc(p.title)}</b><small>${esc((p.date || "").replace(/-/g, "."))} 시공 글 보기</small></span></a></li>`).join("")}</ul>`;
      dbox.hidden = false; pbox.hidden = false;
    });
    renderSizes(a.types);
    estReady.then(() => { if (state.apt === a && !state.size) renderSizes(a.types); });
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
      // 견적 자료가 있는 단지는 실제로 부르는 평형(예: 31평)을 씁니다.
      const names = (EST && EST.names && state.apt && EST.names[state.apt.name + "|" + state.apt.addr]) || null;
      let known = false;
      html = groupTypes(types).map((t) => {
        const m2 = t.min === t.max ? `${t.min}㎡` : `${t.min}~${t.max}㎡`;
        const nk = names && Object.keys(names).find((k) => Number(k) >= t.min && Number(k) <= t.max);
        const label = nk ? names[nk] + "형" : `${t.py}평형`;
        if (nk) known = true;
        const py = nk ? String(parseInt(names[nk], 10)) : t.py;
        const v = `${label} (전용 ${m2})`;
        return `<button type="button" role="radio" aria-checked="false" data-v="${esc(v)}" data-py="${py}" data-label="${esc(label)}" data-min="${t.min}" data-max="${t.max}">${esc(label)}<small>전용 ${esc(m2)} · ${t.hh.toLocaleString("ko-KR")}세대</small></button>`;
      }).join("");
      $("#qSizeSub").textContent = known ? "이 단지에 실제로 있는 평형입니다." : "이 단지에 실제로 있는 평형입니다. 평형은 전용면적으로 추정한 값입니다.";
    } else {
      html = SIZES.map((s) => `<button type="button" role="radio" aria-checked="false" data-v="${esc(s.label)}">${esc(s.label)}<small>${esc(s.sub)}</small></button>`).join("");
      $("#qSizeSub").textContent = "평형 정보가 없는 단지입니다. 가까운 평형대를 골라 주세요.";
    }
    box.innerHTML = html + `<button type="button" role="radio" aria-checked="false" data-v="잘 모르겠어요">잘 모르겠어요<small>상담 때 확인</small></button>`;
    $("#qToScope").disabled = true;
    $("#qPlan").hidden = true;
    floorLink("");
    homeWinBox(); state.wins = null; state.est = null; state.base = null;
    state.range = null; $("#qRange").hidden = true;
  }
  // 평형을 누르면 그 평형 평면도를 바로 볼 수 있는 버튼을 보여 줍니다 (네이버 검색 새 창).
  function floorLink(v) {
    const p = $("#qFloor");
    if (!p) return;
    const a = state.apt, ok = a && v && v !== "잘 모르겠어요";
    p.hidden = !ok;
    if (!ok) { p.innerHTML = ""; return; }
    const label = v.split(" ")[0], dong = String(a.addr || "").trim().split(" ").pop();
    const q = encodeURIComponent(`${dong} ${a.name} ${label.replace("형", "")} 평면도`);
    p.innerHTML = `<a href="https://search.naver.com/search.naver?query=${q}" target="_blank" rel="noopener">${esc(label)} 평면도 보기 ↗</a>`;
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
    floorLink(v);
    // 평형을 누르면 안내 상자가 화면 가운데 오도록 내려 줍니다 (단지 정보가 길어 아래에 가려지지 않게).
    loadWins().then(() => { const b = $("#qBand"); if (!b.hidden) b.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  });
  // 평형을 고르면 나오는 안내 상자. 금액은 겉에 보여 주지 않고, 휴대폰 인증 뒤 결과 화면에서만 보입니다.
  function renderBand() {
    const box = $("#qBand");
    if (!box) return;
    const empty = outerOn() && state.wins && !winsUsed().length && !state.base;
    const r = EST && state.size && !empty ? quote() : null;
    const show = !!(r && r.vat > 0) && state.step === 2;
    box.hidden = !show;
    $("#qToScope").textContent = r && r.vat > 0 ? "우리 집 상세 견적 보기" : "다음";
    $("#qPyeong").closest("label").hidden = curPy() > 0;
    if (!show) return;
    logView(state.apt ? state.apt.name : "", state.size.split(" ")[0]);
    box.innerHTML = `<p class="band-label">${esc(state.apt ? state.apt.name : "")} ${esc(state.size.split(" ")[0])} </p>
      <p class="band-big">견적이 준비됐습니다</p>
      <p class="band-sub"><b>LX하우시스 정품 창 · 정품 유리</b>부가세 포함 · ${esc({ out: "외부창만", all: "외부창 + 내부창", part: "고르신 창만" }[state.range] || "외부창")}</p>
      <p class="band-note">아래 버튼을 누르고 연락처를 남기시면 견적 금액과 창별 내역을 바로 보여 드립니다.</p>
      <p class="band-incl"><b>포함</b> 철거 · 폐기물 처리 · 시공비 · 부자재 · 보양 · 샷시 하부 타일 마감 · 내부 몰딩 마감</p>
      <p class="band-extra">최상층 · 확장 세대 · 사다리차를 못 쓰는 세대는 추가금이 있을 수 있습니다.</p>`;
    const fi = floorImg();
    if (fi) box.innerHTML += `<figure class="band-floor"><figcaption>${esc(state.size.split(" ")[0])} 평면도</figcaption><img src="${esc(fi)}" alt="${esc(state.apt.name)} ${esc(state.size.split(" ")[0])} 평면도" loading="lazy"><small>같은 평형이라도 동·타입에 따라 구조가 조금 다를 수 있습니다.</small></figure>`;
    const fl = $("#qFloor"); if (fl && fi) fl.hidden = true;
  }
  // 평형을 고르면 그 평형의 창 치수를 바로 보여 줍니다.
  function homeWinBox() {
    const c = $("#qCount");
    if (c) { c.hidden = true; c.innerHTML = ""; }
    ["#qNoData"].forEach((id) => { if ($(id)) $(id).hidden = true; });
    const box = $("#qWinBox");
    $("#qPlan").after(box);
    // 평형 바로 밑에 교체 범위(외부창·내부창), 그 밑에 금액 범위가 오게 합니다.
    $("#qBand").before($("#qRange"));
    box.hidden = true;
    $("#qResEdit").hidden = true;
  }
  async function loadWins() {
    await estReady;
    const d = findData();
    state.est = d.est; state.base = d.base;
    homeWinBox();
    setupRange();
    renderBand();
    state.removed = [];
    $("#qWinMsg").textContent = "";
    if (!state.est) {
      // 치수 자료가 없는 평형: "자료없음"으로 알리고 손님이 직접 넣게 합니다.
      state.wins = BLANK_WINS.map(([pos, kind]) => ({ pos, kind, w: "", h: "", ow: null, oh: null }));
      $("#qWinTitle").textContent = "바깥 창 치수 (자료없음)";
      $("#qWinSub").textContent = "이 평형은 확인된 창 치수 자료가 없습니다. 아시는 창의 가로·세로(mm)를 직접 적어 주세요. 모르시면 비워 두고 다음으로 넘어가셔도 됩니다.";
      renderWins();
      $("#qWinBox").hidden = false;
      return;
    }
    $("#qWinTitle").textContent = "바깥 창 치수";
    if (state.est.src === "표준") {
      showCountPicker();
      return;
    }
    state.wins = state.est.windows.map((w) => ({ ...w, ow: w.w, oh: w.h }));
    $("#qWinSub").textContent = "아파트 임의 치수입니다. 실제 치수로 바꾸면 더 정확합니다.";
    $("#qWinMsg").textContent = "";
    renderWins();
    $("#qWinBox").hidden = false;
  }
  function showCountPicker() {
    state.wins = [];
    $("#qWinTitle").textContent = "바깥 창 개수 확인";
    const guess = guessCount(state.est.pick);
    $("#qWinSub").textContent = `${verified(state.est.pick) ? "평면도로 확인한" : "비슷한 집 기준으로 예상한"} ${guess}개를 골라 두었습니다. 우리 집 바깥 창 수가 다르면 눌러서 바꿔 주세요(집 안쪽 창·작은 고정창 제외).`;
    $("#qWinMsg").textContent = "";
    if ($("#qNoData")) $("#qNoData").hidden = !state.est.pick.newer;
    const box = $("#qCount");
    box.innerHTML = [2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button" aria-pressed="false" data-n="${n}">${n}개</button>`).join("");
    box.hidden = false;
    const choose = (n) => {
      const on = $('[aria-pressed="true"]', box);
      if (on && Number(on.dataset.n) === n) return;
      const edited = state.removed.length || state.wins.some((w) => w.ow == null || w.w !== w.ow || w.h !== w.oh);
      if (on && edited && !confirm("직접 고친 창 치수가 지워집니다. 창 개수를 바꿀까요?")) return;
      const wins = template(state.est.pick, n) || [];
      $$("button", box).forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.n) === n)));
      state.est.windows = wins;
      state.wins = wins.map((w) => ({ ...w, ow: w.w, oh: w.h }));
      state.removed = [];
      $("#qWinMsg").textContent = "";
      renderWins();
      if ($("#qResPrice")) { renderPrice(); $("#qResSave").disabled = false; }
    };
    $$("button", box).forEach((b) => b.addEventListener("click", () => choose(Number(b.dataset.n))));
    renderWins();
    $("#qWinBox").hidden = false;
    if (guess) choose(guess);
  }
  const BLANK_WINS = [["전면 창 1", "직접 입력"], ["전면 창 2", "직접 입력"], ["후면 창 1", "직접 입력"], ["후면 창 2", "직접 입력"]];
  const filled = () => (state.wins || []).filter((w) => w.w > 0 || w.h > 0);
  // 실제로 견적·저장에 쓰는 창: 자료가 있으면 전부, 없으면 손님이 적은 칸만.
  const winsUsed = () => !state.wins ? [] : state.est ? state.wins : filled();
  function checkWins(msg) {
    // 자료 없는 평형은 비워 둔 칸은 건너뛰고, 적은 칸만 검사합니다.
    if (state.wins && !state.est) {
      const bad0 = state.wins.findIndex((w) => (w.w > 0 || w.h > 0) && !(w.w >= 300 && w.w <= 10000 && w.h >= 300 && w.h <= 3000));
      if (bad0 >= 0) {
        msg.textContent = `${state.wins[bad0].pos}: 가로(300~10,000mm)와 세로(300~3,000mm)를 모두 적어 주세요.`;
        $(`#qWins [data-i="${bad0}"] input`)?.focus();
        return false;
      }
      msg.textContent = "";
      return true;
    }
    if (!state.wins.length) { msg.textContent = state.est && state.est.src === "표준" ? "우리 집 바깥 창 개수를 먼저 골라 주세요." : "바꿀 창을 하나 이상 넣어 주세요."; return false; }
    const bad = state.wins.findIndex((w) => !(w.w >= 300 && w.w <= 10000 && w.h >= 300 && w.h <= 3000));
    if (bad >= 0) {
      msg.textContent = `${state.wins[bad].pos}: 가로는 300~10,000mm, 세로는 300~3,000mm 사이로 적어 주세요.`;
      $(`#qWins [data-i="${bad}"] input`)?.focus();
      return false;
    }
    msg.textContent = "";
    return true;
  }
  // ---------- 단지별 창 치수 자료 (공간창호 견적) ----------
  let EST = null, VERIFIED = {}, INNER = {}, INNER_STD = {};
  // 평면도·로드뷰로 확인한 창 구성 (없어도 동작합니다)
  const verReady = fetch("data/verified.json?v=20270102a").then((r) => r.json()).then((j) => (VERIFIED = j)).catch(() => null);
  // 평면도로 확인한 내부창 개수 (없어도 동작합니다)
  // 평면도로 센 집들로 만든 평형 표준 (tools/build_inner_std.js)
  fetch("data/inner_std.json?v=20270102a").then((r) => r.json()).then((j) => (INNER_STD = j)).catch(() => null);
  fetch("data/inner.json?v=20270102a").then((r) => r.json()).then((j) => (INNER = j)).catch(() => null);
  const estReady = fetch("data/estimates.json?v=20270102a").then((r) => r.json()).then((j) => verReady.then(() => (EST = j))).catch(() => null);
  const won = (n) => Math.round(n).toLocaleString("ko-KR");
  function findData() {
    const none = { est: null, base: null };
    if (!state.apt || !EST) return none;
    const b = $('#qSizes [aria-checked="true"]');
    if (!b || !b.dataset.min) return none;
    const lo = Number(b.dataset.min), hi = Number(b.dataset.max);
    const pick = (o) => { if (!o) return null; const k = Object.keys(o).find((m) => Number(m) >= lo && Number(m) <= hi); return k ? o[k] : null; };
    const key = state.apt.name + "|" + state.apt.addr;
    return { est: pick(EST.apts[key]) || pick(EST.apts[state.apt.name]) || standard(parseInt(b.dataset.py, 10), lo), base: pick((EST.base || {})[key]) };
  }
  // 실측이 없는 수도권 15년 이상 아파트는, 같은 평형대 실측에서 뽑은 대표 치수를 임시로 보여 줍니다.
  // 실측이 없는 집: 손님이 고른 창 개수와 같은 실측 가운데 면적·준공연도가 가까운 집을 참고합니다.
  const SMALL = [{ pos: "앞 외부창 1", w: 2700, h: 2300, kind: "롱창" }, { pos: "뒤 외부창 1", w: 1200, h: 1200, kind: "하프창" }];
  const nearby = (p, pool) => {
    const region = p.apt.addr.split(" ").slice(0, 2).join(" ");
    return pool.map((s) => ({ s, d: Math.abs(Math.log(s[1] / p.m2)) + 0.15 * Math.abs(s[2] - p.apt.year) / 10 + (s[4] === region ? 0 : 0.03) }))
      .sort((x, y) => x.d - y.d).slice(0, 15).map((x) => x.s);
  };
  // 전체 면적은 개수와 상관없이 비슷한 집에서 한 번만 정하고, 창 1개 차이마다 4%만 더하거나 뺍니다.
  // (개수를 늘렸는데 금액이 줄어드는 일이 없게)
  function template(p, count) {
    const v = verified(p);
    if (v && v.windows && v.count === count) return v.windows;
    // 복도식 소형의 복도 쪽은 방창(보통 1500x1500). 복도 새시는 세대 창이 아닙니다.
    if (p.py <= 13 && count === 2) return p.hall === "복도식" ? [SMALL[0], { ...SMALL[1], w: 1500, h: 1500 }] : SMALL;
    const match = sameDesign(p).filter((s) => s[5] === count).sort((x, y) => x[6] - y[6]);
    if (match.length) {
      const s = match[Math.floor(match.length / 2)];
      return EST.apts[s[0]][s[1]].windows.filter((w) => w.kind !== "고정창").map((w) => ({ ...w }));
    }
    // 사장님 규칙: 같은 평형·창 개수(베이)에서 롱창/하프창 구성이 같은 실측 집들의 칸별 중앙값
    const band = (EST.bands.find(([x, y]) => p.py >= x && p.py <= y) || []).join("~");
    const bay = EST.bay && (EST.bay[`${p.hall}|${p.py}|${count}`] || EST.bay[`${p.hall}|${band}|${count}`]);
    if (bay && bay[0].n >= 2) {
      const b = bay[0];
      return b.w.map(([w, h], i) => ({ pos: "외부창 " + (i + 1), w, h, kind: i < b.l ? "롱창" : "하프창" }));
    }
    const ratios = nearby(p, EST.samples.filter((s) => s[3] === p.hall)).map((s) => s[6]).sort((x, y) => x - y);
    const target = ratios[Math.floor(ratios.length / 2)] * p.m2 * (1 + 0.04 * (count - guessCount(p)));
    const same = EST.samples.filter((s) => s[5] === count);
    const close = same.filter((s) => s[1] / p.m2 >= 0.75 && s[1] / p.m2 <= 1.35);
    const inHall = close.filter((s) => s[3] === p.hall);
    const best = nearby(p, inHall.length ? inHall : close.length ? close : same)[0];
    const wins = best && ((EST.apts[best[0]] || {})[best[1]] || {}).windows;
    if (!wins) return null;
    const main = wins.filter((w) => w.kind !== "고정창");
    const k = target / main.reduce((t, w) => t + (w.w * w.h) / EST.div, 0);
    return main.map((w) => ({ ...w, w: Math.round((w.w * k) / 50) * 50 }));
  }
  // 예상 창 개수: 면적·준공연도가 가까운 실측 15집에서 가장 흔한 값
  const verified = (p) => {
    const sizes = VERIFIED[p.apt.name + "|" + p.apt.addr] || {};
    const k = Object.keys(sizes).find((x) => Math.abs(Number(x) - p.m2) <= 1);
    return k ? sizes[k] : null;
  };
  // 주공·LH는 같은 설계를 여러 단지에 반복해 지어, 같은 크기·구조·비슷한 연도의 실측이 가장 잘 맞습니다.
  const PUBLIC = /주공|휴먼시아|LH/;
  const sameDesign = (p) => !PUBLIC.test(p.apt.name) ? [] : EST.samples.filter((s) =>
    PUBLIC.test(s[0].split("|")[0]) && s[3] === p.hall && Math.abs(s[1] - p.m2) <= 1 && Math.abs(s[2] - p.apt.year) <= 3);
  const mostCommon = (list) => {
    const freq = {};
    list.forEach((s) => (freq[s[5]] = (freq[s[5]] || 0) + 1));
    const top = Object.entries(freq).sort((x, y) => y[1] - x[1])[0];
    return top ? Number(top[0]) : 0;
  };
  function guessCount(p) {
    const v = verified(p);
    if (v) return v.count;
    if (p.py <= 13) return 2;
    const design = sameDesign(p);
    if (design.length) return Math.min(10, Math.max(2, mostCommon(design)));
    const a = p.apt, region = a.addr.split(" ").slice(0, 2).join(" ");
    const near = EST.samples.filter((s) => s[3] === p.hall)
      .map((s) => ({ s, d: Math.abs(Math.log(s[1] / p.m2)) + 0.15 * Math.abs(s[2] - a.year) / 10 + (s[4] === region ? 0 : 0.03) }))
      .sort((x, y) => x.d - y.d).slice(0, 15).map((x) => x.s);
    const freq = {};
    near.forEach((s) => (freq[s[5]] = (freq[s[5]] || 0) + 1));
    const top = Object.entries(freq).sort((x, y) => y[1] - x[1])[0];
    return top ? Math.min(10, Math.max(2, Number(top[0]))) : 0;
  }
  function standard(py, m2) {
    const a = state.apt;
    if (!EST.std || !py || !a.year || /주상복합/.test(a.name)) return null;
    const hall = a.corridor === "복도식" || (a.corridor === "혼합식" && py <= 22) ? "복도식" : "계단식";
    return EST.samples ? { src: "표준", m2, py: py + "평", windows: [], pick: { apt: a, m2, hall, py, newer: new Date().getFullYear() - a.year < 15 } } : null;
  }
  // 단지 기준가가 있으면 그 금액을 우선하고, 고객이 고친 창 치수만큼만 더하거나 뺍니다.
  // 금액은 만원 밑 자투리를 올려서 안내하고 저장합니다.
  const up = (v) => Math.ceil(v / 10000) * 10000;
  // 외부창 금액 + 고른 내부창 금액(부가세 별도 단가에 부가세를 붙임).
  function quote() {
    const r = outerOn() ? rawQuote() : null;
    const inn = innerSum();
    if (!r && !inn.n) return null;
    const vat = (r ? r.vat : 0) + inn.vat, est = (r ? r.est : 0) + inn.noVat;
    return { ...(r || { tot: "" }), outer: !!r, inner: inn, vat: up(vat), est: up(est) };
  }
  // ---------- 교체 범위: 외부창만 / 전체 / 부분 ----------
  // 사장님이 정한 내부창 단가 (부가세 별도, 2026-12-19). 평형은 공급 평형 기준.
  const INNER_KINDS = [["거실", "거실 내부창 (분합창)"], ["안방", "안방 내부창"], ["전면방", "앞쪽 방 내부창"], ["뒤방", "뒤쪽 방 내부창"], ["주방", "주방 분합창"]];
  const innerPrice = (py) => py >= 40 ? { 거실: 1500000, 안방: 1400000, 전면방: 1200000, 뒤방: 700000, 주방: 700000 }
    : py >= 30 ? { 거실: 1400000, 안방: 1200000, 전면방: 900000, 뒤방: 700000, 주방: 700000 }
    : { 거실: 1200000, 안방: 1100000, 전면방: 700000, 뒤방: 700000, 주방: 700000 };
  // 평면도로 확인한 내부창 개수가 없으면 평형 기준 기본 개수를 씁니다 (손님이 고칠 수 있음).
  const innerDefault = (py) => py < 20 ? { 거실: 1, 안방: 1, 전면방: 0, 뒤방: 0, 주방: 0 }
    : py < 30 ? { 거실: 1, 안방: 1, 전면방: 0, 뒤방: 1, 주방: 1 }
    : { 거실: 1, 안방: 1, 전면방: 1, 뒤방: 1, 주방: 1 };
  const outerOn = () => state.range !== "part" || state.outerOn;
  const innerOn = () => state.range === "all" || state.range === "part";
  const curPy = () => { const b = $('#qSizes [aria-checked="true"]'); return b && b.dataset.py ? parseInt(b.dataset.py, 10) : 0; };
  function innerSum() {
    const out = { n: 0, noVat: 0, vat: 0, list: [] };
    if (!innerOn() || !state.inner) return out;
    const price = innerPrice(curPy());
    for (const [k, label] of INNER_KINDS) {
      const n = state.inner[k] || 0;
      if (!n) continue;
      out.n += n; out.noVat += n * price[k]; out.list.push(`${label} ${n}개`);
    }
    out.vat = Math.round(out.noVat * (1 + EST.vat));
    return out;
  }
  function innerPlanOf() {
    const a = state.apt, b = $('#qSizes [aria-checked="true"]');
    if (!a || !b || !b.dataset.min) return null;
    const sizes = INNER[a.name + "|" + a.addr] || {};
    const k = Object.keys(sizes).find((m) => Number(m) >= Number(b.dataset.min) - 1 && Number(m) <= Number(b.dataset.max) + 1);
    return k ? sizes[k] : null;
  }
  function innerStd(py) {
    const a = state.apt;
    const hall = a && (a.corridor === "복도식" || (a.corridor === "혼합식" && py <= 22)) ? "복도식" : "계단식";
    const b = [50, 40, 35, 30, 25, 20, 15, 0].find((x) => py >= x);
    const s = INNER_STD[hall + "|" + b] || INNER_STD["|" + b];
    return s && s.n >= 5 ? s : null;
  }
  function setupRange() {
    const box = $("#qRange"), py = curPy();
    box.hidden = !py;
    if (!py) { state.range = null; return; }
    const plan = innerPlanOf();
    // 평면도가 없거나 확신이 낮은 평형은 "평형 표준"(같은 구조·평형대에서 평면도로 센 집들 중 가장 흔한 구성)을 씁니다.
    const std = plan ? null : innerStd(py);
    state.innerSrc = plan ? "평면도" : std ? "표준" : "기본";
    const base = plan || std || innerDefault(py);
    state.inner = Object.fromEntries(INNER_KINDS.map(([k]) => [k, base[k] || 0]));
    state.range = "out"; state.outerOn = true;
    $("#qOuterOn").checked = true;
    $$("button", $("#qRangePick")).forEach((x) => x.setAttribute("aria-checked", String(x.dataset.r === "out")));
    renderInner();
  }
  function renderInner() {
    const on = innerOn();
    $("#qInner").hidden = !on;
    $("#qOuterOn").closest(".inner-out").hidden = state.range !== "part";
    if (!on) return;
    $("#qInnerSub").textContent = state.innerSrc === "평면도"
      ? "평면도로 확인한 내부창 개수입니다. 우리 집과 다르면 고쳐 주세요."
      : state.innerSrc === "표준" ? "비슷한 평형·구조 집들의 평면도로 정한 표준 개수입니다. 우리 집과 다르면 고쳐 주세요 (발코니 확장한 방은 0)."
      : "평형 기준으로 넣은 내부창 개수입니다. 우리 집과 다르면 고쳐 주세요 (발코니 확장한 방은 0).";
    $("#qInnerRows").innerHTML = INNER_KINDS.map(([k, label]) => `
      <div class="inner-row"><span>${esc(label)}</span>
        <span class="stepper"><button type="button" data-k="${k}" data-d="-1" aria-label="${esc(label)} 하나 빼기">−</button><b aria-live="polite">${state.inner[k]}개</b><button type="button" data-k="${k}" data-d="1" aria-label="${esc(label)} 하나 더하기">+</button></span>
      </div>`).join("");
  }
  function rangeText() {
    const n = winsUsed().length, inn = innerSum();
    const out = outerOn() ? (n ? `바깥 창 ${n}개` : "외부창 전체") : "";
    const head = { out: "외부창만", all: "전체", part: "부분" }[state.range] || "";
    return `${head}: ${[out, inn.n ? `내부창 ${inn.n}개 (${inn.list.join(", ")}, ${{ 평면도: "평면도 확인", 표준: "평형 표준" }[state.innerSrc] || "평형 기준"})` : ""].filter(Boolean).join(" + ")}`;
  }
  const rangeChanged = () => {
    renderInner();
    renderBand();
    if (state.step === 4 || state.step === 2) prepareWhenScope();
    if (state.step === 6 && $("#qResPrice")) { renderPrice(); $("#qResSave").disabled = false; $("#qResSaveMsg").textContent = ""; }
  };
  const prepareWhenScope = () => { if (state.range) state.scope = rangeText(); };
  $("#qRangePick").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-r]");
    if (!b) return;
    $$("button", $("#qRangePick")).forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    state.range = b.dataset.r;
    if (state.range !== "part") { state.outerOn = true; $("#qOuterOn").checked = true; }
    rangeChanged();
  });
  $("#qOuterOn").addEventListener("change", (e) => { state.outerOn = e.target.checked; rangeChanged(); });
  $("#qInnerRows").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-k]");
    if (!b) return;
    const k = b.dataset.k;
    state.inner[k] = Math.max(0, Math.min(4, (state.inner[k] || 0) + Number(b.dataset.d)));
    rangeChanged();
    $(`#qInnerRows button[data-k="${k}"][data-d="${b.dataset.d}"]`)?.focus();
  });
  function rawQuote() {
    const own = state.wins && !state.est ? filled() : null;
    if (state.base) {
      let vat = state.base, adj = 0;
      if (state.wins && state.est) adj = calcEst(state.wins).vat - calcEst(state.est.windows).vat;
      vat += adj;
      return { base: state.base, adj, vat, est: Math.round(vat / (1 + EST.vat)), tot: state.wins && state.est ? calcEst(state.wins).tot : own && own.length ? calcEst(own).tot : "" };
    }
    if (own) return own.length ? { ...calcEst(own), own: true } : null;
    return state.wins ? calcEst(state.wins) : null;
  }
  // 자평 300(tierFrom) 까지는 자 × 단가 + 부대비, 그보다 크면 구간 단가(tiers). tools/price.js 와 같은 식.
  // 구간이 바뀌어도 앞 구간의 최고 금액보다 싸지지 않게 합니다.
  function tierPrice(tot) {
    let floor = 0;
    for (const [max, rate] of EST.tiers) {
      if (max === null || tot <= max) return Math.max(tot * rate, floor);
      floor = Math.max(floor, max * rate);
    }
  }
  function calcEst(wins) {
    const tot = Math.round(wins.reduce((s, w) => s + (w.w * w.h) / EST.div, 0) * 10) / 10;
    const big = !!EST.tiers && tot > EST.tierFrom;
    const add = big ? 0 : tot >= EST.extra[0][0] ? EST.extra[1][1] : EST.extra[0][1];
    const prod = Math.round(big ? tierPrice(tot) : tot * EST.unit);
    const est = prod + add;
    return { tot, prod, add, est, vat: Math.round(est * (1 + EST.vat)) };
  }

  $("#qToScope").addEventListener("click", async () => {
    await estReady;
    if (state.wins && !state.dimUnsure && outerOn() && !checkWins($("#qWinMsg"))) return;
    const has = !!(winsUsed().length || state.base || state.range);
    prepareWhen(has);
    if (has) return toContact();
    showStep(4);
  });
  // ---------- 게시판 "견적 문의 글쓰기": 금액 없이 아파트·평형·교체 범위·시기·기타사항만 받습니다 ----------
  const ask = { apt: null, list: [] };
  function askSizes() {
    const types = ask.apt && ask.apt.types && ask.apt.types.length ? groupTypes(ask.apt.types) : null;
    $("#aSizes").innerHTML = (types
      ? types.map((t) => `<button type="button" role="radio" aria-checked="false" data-v="${t.py}평형 (전용 ${t.min === t.max ? t.min : t.min + "~" + t.max}㎡)">${t.py}평형<small>전용 ${t.min === t.max ? t.min : t.min + "~" + t.max}㎡</small></button>`)
      : SIZES.map((s) => `<button type="button" role="radio" aria-checked="false" data-v="${esc(s.label)}">${esc(s.label)}<small>${esc(s.sub)}</small></button>`)
    ).join("") + `<button type="button" role="radio" aria-checked="false" data-v="잘 모르겠어요">잘 모르겠어요<small>상담 때 확인</small></button>`;
    state.size = null;
  }
  function openAsk() {
    Object.assign(state, { step: 1, ask: true, admin: false, dimUnsure: false, range: null, inner: null, apt: null, size: null, scope: null, when: null, noApt: false, est: null, base: null, wins: null, no: null, phone: null });
    history.length = 0; ask.apt = null;
    $$(".choices [aria-checked]", dlg).forEach((b) => b.setAttribute("aria-checked", "false"));
    $("#quoteForm").reset(); $("#quoteMsg").textContent = ""; $("#aMsg").textContent = "";
    $("#aQ").value = ""; $("#aMemo").value = ""; $("#aList").hidden = true; $("#aPicked").hidden = true;
    $("#qToContactHint").before($("#qWhenTitle"), $("#qWhen"));
    askSizes();
    showStep(1, false);
    if (!dlg.open) dlg.showModal();
  }
  $("#boardAsk").addEventListener("click", openAsk);
  let askT;
  $("#aQ").addEventListener("input", () => {
    clearTimeout(askT);
    askT = setTimeout(async () => {
      const q = $("#aQ").value, box = $("#aList");
      if (ask.apt && q !== ask.apt.name) { ask.apt = null; $("#aPicked").hidden = true; askSizes(); }
      if (norm(q).length < 2) { box.hidden = true; return; }
      await loadApts(); await doneReady;
      if ($("#aQ").value !== q) return;
      ask.list = searchApts(q).slice(0, 12);
      box.innerHTML = ask.list.map((a, i) => `<li><button type="button" data-i="${i}"><b>${esc(a.name)}${doneOf(a) ? ' <i class="done-tag">실제 시공</i>' : ""}</b><span>${esc(a.addr)}${a.year ? ` · ${a.year}년` : ""}</span></button></li>`).join("")
        + `<li><button type="button" data-i="-1"><b>목록에 없어요</b><span>적은 이름 그대로 문의합니다 (주택·빌라·상가 포함)</span></button></li>`;
      box.hidden = false;
    }, 150);
  });
  $("#aList").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]");
    if (!b) return;
    const a = ask.list[Number(b.dataset.i)] || null;
    ask.apt = a; $("#aList").hidden = true;
    if (a) $("#aQ").value = a.name;
    $("#aPicked").textContent = a ? `${a.addr} · ${a.name}${doneOf(a) ? " (공간창호가 실제 시공한 단지)" : ""}` : "목록에 없는 곳으로 문의합니다. 다음 화면에서 주소를 적어 주세요.";
    $("#aPicked").hidden = false;
    askSizes();
  });
  radioGroup($("#aSizes"), (v) => { state.size = v; $("#aMsg").textContent = ""; });
  radioGroup($("#aScope"), (v) => { state.scope = v; $("#aMsg").textContent = ""; });
  radioGroup($("#aWhen"), (v) => { state.when = v; $("#aMsg").textContent = ""; });
  $("#aNext").addEventListener("click", () => {
    const msg = $("#aMsg"), name = $("#aQ").value.trim();
    if (!ask.apt && name.length < 2) { msg.textContent = "아파트 이름을 적어 주세요."; $("#aQ").focus(); return; }
    if (!state.size) { msg.textContent = "평형을 골라 주세요. 모르시면 '잘 모르겠어요'를 눌러 주세요."; return; }
    if (!state.scope) { msg.textContent = "교체 범위를 골라 주세요."; return; }
    if (!state.when) { msg.textContent = "교체 시기를 골라 주세요."; return; }
    state.apt = ask.apt; state.noApt = !ask.apt;
    // 기타사항은 문의 내용 칸에 그대로 넣어 저장합니다 (목록에 없는 곳은 적은 이름도 함께).
    $('#quoteForm textarea[name="memo"]').value = [ask.apt ? "" : `문의한 곳: ${name}`, $("#aMemo").value.trim()].filter(Boolean).join(" / ");
    $("#qMemoLabel").hidden = true;
    $('#quoteForm input[name="address"]').value = "";
    toContact();
  });
  // 문의를 올린 뒤 창을 닫으면 게시판으로 내려가 올라간 글을 보여 줍니다.
  dlg.addEventListener("close", () => { if (state.ask && state.no) $("#board").scrollIntoView({ block: "start" }); });

  // 관리자 견적 확인: 단지·평형을 고른 뒤 관리자 비밀번호를 넣으면 연락처 없이 금액과 계산 내역을 봅니다.
  // 확인되면 이 브라우저에는 "확인됨" 표시만 창을 닫을 때까지 남깁니다.
  const ADM = "gg_admin_ok";
  const ADM_KEY = "7a6a7bdfdc75d493c1893ae45b8e74a6f1ef5fad27e63e01e142fc75cc2bbcd5";
  async function showAdminQuote() {
    await estReady;
    if (state.wins && !checkWins($("#qWinMsg"))) return;
    state.admin = true;
    renderResult({ name: "관리자", apt: state.apt ? state.apt.name : "직접 입력", phone: "" }, quote());
    showStep(6);
  }
  $("#qAdminOpen").addEventListener("click", () => {
    const msg = $("#qAdminMsg"), box = $("#qAdminBox");
    if ($("#qToScope").disabled) { box.hidden = false; msg.textContent = "평형을 먼저 골라 주세요."; return; }
    if (sessionStorage.getItem(ADM)) return showAdminQuote();
    box.hidden = !box.hidden;
    $("#qAdminOpen").setAttribute("aria-expanded", String(!box.hidden));
    msg.textContent = "";
    if (!box.hidden) $("#qAdminPass").focus();
  });
  $("#qAdminPass").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#qAdminGo").click(); } });
  $("#qAdminGo").addEventListener("click", async () => {
    const msg = $("#qAdminMsg"), btn = $("#qAdminGo"), pass = $("#qAdminPass").value.trim();
    if ($("#qToScope").disabled) { msg.textContent = "평형을 먼저 골라 주세요."; return; }
    if (!pass) { msg.textContent = "관리번호를 넣어 주세요."; return; }
    btn.disabled = true; msg.textContent = "확인하는 중…";
    try {
      // 견적 확인은 손님 정보가 없는 화면이라 관리번호를 이 화면에서 바로 확인합니다 (번호 자체는 적지 않고 지문값만 둠).
      // 견적문의 목록(손님 이름·전화번호)은 계속 구글 쪽 ADMIN_PASS 로만 열립니다.
      const hex = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pass)))].map((x) => x.toString(16).padStart(2, "0")).join("");
      if (hex !== ADM_KEY) throw new Error("관리번호가 맞지 않습니다");
      sessionStorage.setItem(ADM, "1");
      $("#qAdminPass").value = ""; msg.textContent = ""; $("#qAdminBox").hidden = true;
      showAdminQuote();
    } catch (e) { msg.textContent = e.message || "확인하지 못했습니다"; }
    finally { btn.disabled = false; }
  });
  function pickNoApt() {
    state.apt = null; state.noApt = true; state.size = null;
    $("#qDone").hidden = true; $("#qDonePosts").hidden = true;
    $("#qAptCard").innerHTML = `<p class="nm">주택·빌라·상가 또는 목록에 없는 아파트</p><p class="age">주소를 적어 주시면 현장 확인 후 견적을 드립니다.</p>`;
    renderSizes(0);
    homeWinBox(); state.wins = null; state.est = null; state.base = null;
    showStep(2);
  }

  // 3단계: 창 치수 확인·수정
  function renderWins() {
    const box = $("#qWins");
    box.innerHTML = state.wins.map((w, i) => `
      <div class="win" data-i="${i}">
        <div class="win-head">
          <b>${esc(w.pos)}</b>
          <span class="win-kind">${esc(w.kind)}</span>
          <button type="button" class="win-del" data-del="${i}" aria-label="${esc(w.pos)} 빼기">빼기</button>
        </div>
        <div class="win-dims">
          <label>가로<input type="number" inputmode="numeric" min="300" max="10000" step="10" value="${w.w}" placeholder="가로" data-k="w" data-i="${i}"><span>mm</span></label>
          <span class="x" aria-hidden="true">×</span>
          <label>세로<input type="number" inputmode="numeric" min="300" max="3000" step="10" value="${w.h}" placeholder="세로" data-k="h" data-i="${i}"><span>mm</span></label>
        </div>
        <p class="win-note">${w.ow != null && (w.w !== w.ow || w.h !== w.oh) ? `고친 치수입니다 (처음 ${w.ow} × ${w.oh})` : ""}</p>
      </div>`).join("") || `<p class="b-empty">바꿀 창이 없습니다. 아래에서 창을 넣어 주세요.</p>`;
    updateWinTotal();
  }
  function updateWinTotal() {
    const list = state.est ? state.wins : filled().filter((w) => w.w > 0 && w.h > 0);
    const n = list.length;
    const tot = Math.round(list.reduce((s, w) => s + (w.w * w.h) / EST.div, 0) * 10) / 10;
    // 손님에게는 창 개수만 보여 드립니다 (샷시 자평 합계는 관리자 화면에만).
    $("#qWinTotal").textContent = n ? `바깥 창 ${n}개${state.admin ? ` · 샷시 ${tot}자` : ""}` : "";
    renderBand();
    if (state.step === 6 && n) { renderPrice(); $("#qResSave").disabled = false; $("#qResSaveMsg").textContent = ""; }
  }
  $("#qWins").addEventListener("input", (e) => {
    const el = e.target.closest("input[data-k]");
    if (!el) return;
    const w = state.wins[Number(el.dataset.i)];
    w[el.dataset.k] = Math.round(Number(el.value) || 0);
    const note = el.closest(".win").querySelector(".win-note");
    note.textContent = w.ow != null && (w.w !== w.ow || w.h !== w.oh) ? `고친 치수입니다 (처음 ${w.ow} × ${w.oh})` : "";
    $("#qWinMsg").textContent = "";
    updateWinTotal();
  });
  $("#qWins").addEventListener("click", (e) => {
    const b = e.target.closest("[data-del]");
    if (!b) return;
    const [gone] = state.wins.splice(Number(b.dataset.del), 1);
    if (gone && gone.ow != null) state.removed.push(gone);
    renderWins();
  });
  $("#qAddWin").addEventListener("click", () => {
    state.wins.push({ pos: `추가 창 ${state.wins.filter((w) => w.ow == null).length + 1}`, w: 1500, h: 1250, kind: "직접 추가", ow: null, oh: null });
    renderWins();
    const inputs = $$("#qWins input");
    inputs[inputs.length - 2]?.focus();
  });
  // 4단계: 범위, 시기
  function prepareWhen(hasEst) {
    $("#qToContactHint").before($("#qWhenTitle"), $("#qWhen"));
    $("#qWhenTitle").textContent = "언제쯤 시공하실 예정인가요?";
    $("#qScopeWrap").hidden = hasEst;
    $("#qWhenTitle").classList.toggle("mt", !hasEst);
    if (hasEst && state.range) state.scope = rangeText();
    else if (hasEst) state.scope = winsUsed().length ? `바깥 창 ${winsUsed().length}개 (${state.est ? (state.est.src === "표준" ? "표준 추정치" : "치수 확인") : "직접 입력"})` : "외부창 전체 (앞·뒤)";
    else if (state.scope && /^(바깥 창|외부창 전체)/.test(state.scope)) state.scope = null;
    scopeReady();
  }
  // 다음 버튼이 꺼져 있으면 그 이유(바로 위 안내)를 보여 줍니다.
  ["#qToScope", "#qToContact"].forEach((id) => {
    const b = $(id), hint = $(id + "Hint");
    const sync = () => { hint.hidden = !b.disabled; };
    new MutationObserver(sync).observe(b, { attributes: true, attributeFilter: ["disabled"] });
    sync();
  });
  const scopeReady = () => { $("#qToContact").disabled = !(state.scope && state.when); };
  // 고를 것을 다 고르면 잠깐 뒤 다음 단계로 넘어갑니다 (다음 버튼도 그대로 둡니다).
  const autoNext = () => setTimeout(() => { if (state.step === 4 && !$("#qToContact").disabled) $("#qToContact").click(); }, 350);
  radioGroup($("#qScope"), (v) => { state.scope = v; scopeReady(); autoNext(); });
  radioGroup($("#qWhen"), (v) => { state.when = v; scopeReady(); autoNext(); if (state.step === 5) renderSummary(); });
  $("#qDimUnsure").addEventListener("change", (e) => {
    state.dimUnsure = e.target.checked;
    if (state.dimUnsure) { $("#qWinMore").open = false; $("#qWinMsg").textContent = ""; }
  });
  function renderSummary() {
    const sizeLine = state.size + ($("#qPyeong").value.trim() ? ` (${$("#qPyeong").value.trim()})` : "");
    $("#qSummary").innerHTML = `<b>${esc(state.apt ? state.apt.name : "단지 직접 입력")}</b>
      ${state.apt ? `<span>${esc(state.apt.addr)}</span>` : ""}
      <span>${esc([sizeLine, state.scope, state.when === "미선택" ? "" : state.when].filter(Boolean).join(" / "))}</span>`;
  }
  $("#qToContact").addEventListener("click", () => toContact());
  function toContact() {
    // 금액이 나온 손님은 시기 화면을 건너뛰고, 시기는 연락처 화면에서 골라도 되고 안 골라도 됩니다.
    if (state.step === 2) {
      if (!state.when) state.when = "미선택";
      $("#quoteForm .agree").before($("#qWhenTitle"), $("#qWhen"));
      $("#qWhenTitle").textContent = "언제쯤 시공하실 예정인가요? (선택)";
    }
    renderSummary();
    $("#qContactSub").textContent = quote()
      ? `이름과 전화번호${state.apt ? "" : ", 주소"}만 적으시면 바로 다음 화면에서 정확한 견적 금액과 창별 내역을 보여 드립니다.`
      : `이름과 전화번호${state.apt ? "" : ", 주소"}를 적으시면 접수됩니다. 이 단지는 방문 실측 후 견적을 드립니다.`;
    $("#qSubmit").textContent = quote() ? "견적 금액 보기" : "견적 문의 접수";
    if (state.ask) $("#qContactSub").textContent = `이름과 전화번호${state.apt ? "" : ", 주소"}를 적으시면 견적문의 게시판에 접수됩니다. 확인 후 연락드립니다.`;
    const addr = $('#quoteForm input[name="address"]');
    if (!addr.value) addr.value = state.apt ? state.apt.addr : "";
    $("#qAddrLabel").hidden = !!(state.apt && addr.value);
    showStep(5);
  }
  $("#qDone").addEventListener("click", (e) => { if (e.target.closest("#qDoneGo")) $("#qDonePosts").scrollIntoView({ behavior: "smooth", block: "center" }); });
  // 시공 글은 견적 화면을 떠나지 않고 작은 창으로 봅니다.
  $("#qDonePosts").addEventListener("click", (e) => {
    const a = e.target.closest("a[data-case]");
    if (!a) return;
    e.preventDefault();
    $("#caseFrame").src = a.href;
    $("#caseView").showModal();
  });

  // 5단계: 접수 (이름·전화번호·주소 필수)
  // 손님이 고친 창, 뺀 창, 더한 창만 따로 모읍니다 (시트 "치수수정" 탭에 저장).
  const editsOf = () => !state.wins ? [] : [
    ...winsUsed().filter((w) => w.ow == null || w.w !== w.ow || w.h !== w.oh)
      .map((w) => ({ pos: w.pos, kind: w.ow == null ? "추가" : "수정", ow: w.ow ?? "", oh: w.oh ?? "", w: w.w, h: w.h })),
    ...(state.removed || []).map((w) => ({ pos: w.pos, kind: "삭제", ow: w.ow, oh: w.oh, w: "", h: "" }))
  ];
  const fullWinText = () => [outerOn() && state.wins ? winText(winsUsed()) : "", innerSum().n ? "내부창: " + innerSum().list.join(", ") : ""].filter(Boolean).join(" / ");
  const winText = (wins) => wins.map((w) => `${w.pos} ${w.w}×${w.h}${w.ow == null ? "(추가)" : (w.w !== w.ow || w.h !== w.oh) ? `(고객 수정, 원래 ${w.ow}×${w.oh})` : ""}`).join(" / ");
  // ---------- 휴대폰 문자 인증 (config 의 PHONE_VERIFY 가 true 일 때만) ----------
  const VERIFY = !!(CFG.PHONE_VERIFY && CFG.API_URL);
  const vf = { phone: "", token: "" };
  if (VERIFY) {
    const f = $("#quoteForm"), vmsg = $("#qVerifyMsg"), send = $("#qSmsSend");
    $("#qVerify").hidden = false;
    const say = (t, ok) => { vmsg.textContent = t; vmsg.className = "form-msg" + (ok ? " ok" : ""); };
    f.phone.addEventListener("input", () => {
      if (vf.token && digits(f.phone.value) !== vf.phone) { vf.token = ""; send.hidden = false; say("번호가 바뀌어 다시 인증해 주세요."); }
    });
    send.addEventListener("click", async () => {
      if (!validPhone(f.phone.value)) { say("휴대폰 번호를 먼저 정확히 입력해 주세요."); f.phone.focus(); return; }
      if (!f.agree.checked) { say("개인정보 수집·이용에 동의해 주세요. 인증하신 번호는 견적 상담을 위해 저장됩니다."); f.agree.focus(); return; }
      send.disabled = true; say("인증번호를 보내는 중…", true);
      try {
        await API.call({ action: "sms", phone: fmtPhone(f.phone.value) });
        vf.phone = digits(f.phone.value); vf.token = "";
        $("#qCodeRow").hidden = false; send.textContent = "인증번호 다시 받기";
        say("카카오톡으로 인증번호를 보냈습니다. 10분 안에 입력해 주세요.", true); $("#qCode").focus();
      } catch (err) { say(err.message && err.message !== "fail" ? err.message : `문자를 보내지 못했습니다. ${CFG.PHONE}로 전화 주세요.`); }
      finally { send.disabled = false; }
    });
    $("#qCodeCheck").addEventListener("click", async () => {
      const code = $("#qCode").value.trim();
      if (!/^\d{6}$/.test(code)) { say("인증번호 6자리를 입력해 주세요."); $("#qCode").focus(); return; }
      try {
        const r = await API.call({ action: "verify", phone: fmtPhone(f.phone.value), code, name: f.name.value.trim(), apt: state.apt ? state.apt.name : "", size: (state.size || "").split(" ")[0], agree: f.agree.checked });
        vf.token = r.token; vf.phone = digits(f.phone.value);
        $("#qCodeRow").hidden = true; send.hidden = true; say("✓ 휴대폰 인증이 완료되었습니다.", true);
      } catch (err) { say(err.message && err.message !== "fail" ? err.message : "인증하지 못했습니다. 다시 시도해 주세요."); }
    });
  }

  $("#quoteForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, msg = $("#quoteMsg");
    msg.className = "form-msg";
    if (f.website.value) return; // 자동 등록 차단
    if (!f.name.value.trim()) { msg.textContent = "이름을 입력해 주세요."; f.name.focus(); return; }
    if (!validPhone(f.phone.value)) { msg.textContent = "전화번호를 정확히 입력해 주세요. 전화번호가 있어야 견적이 접수됩니다."; f.phone.focus(); return; }
    if (VERIFY && !(vf.token && vf.phone === digits(f.phone.value))) { msg.textContent = "휴대폰 인증을 먼저 해 주세요. 인증하셔야 견적 금액을 보실 수 있습니다."; $("#qSmsSend").focus(); return; }
    if (!f.address.value.trim()) { msg.textContent = "주소를 입력해 주세요."; f.address.focus(); return; }
    if (!f.agree.checked) { msg.textContent = "개인정보 수집·이용에 동의해 주셔야 접수됩니다."; f.agree.focus(); return; }
    const btn = $("#qSubmit"), label = btn.textContent;
    btn.disabled = true; btn.textContent = "접수하는 중…";
    const r = quote();
    const item = {
      name: f.name.value.trim(),
      phone: fmtPhone(f.phone.value),
      apt: state.apt ? state.apt.name : "직접 입력",
      address: f.address.value.trim(),
      unit: f.unit.value.trim(),
      size: state.size + ($("#qPyeong").value.trim() ? ` (${$("#qPyeong").value.trim()})` : ""),
      scope: state.scope,
      when: state.when,
      memo: [state.dimUnsure ? "창 치수는 실측 때 확인 희망" : "", f.memo.value.trim()].filter(Boolean).join(" / "),
      estVat: r ? r.vat : "",
      estNoVat: r ? r.est : "",
      pyeong: r ? r.tot : "",
      windows: fullWinText(),
      edits: editsOf(),
      verifyToken: VERIFY ? vf.token : ""
    };
    try {
      const res = await API.create(item);
      state.no = res.no; state.phone = item.phone;
      track("inquiry");
      renderResult(item, r);
      showStep(6, false);
      loadBoard(1);
    } catch (err) {
      msg.textContent = `접수하지 못했습니다. 잠시 후 다시 시도하시거나 ${CFG.PHONE}로 전화 주세요.`;
    } finally {
      btn.disabled = false; btn.textContent = label;
    }
  });

  // 6단계: 견적 결과 + 창 치수 수정(금액 바로 다시 계산) + 전화 상담 희망
  // 손님에게는 계산 내역 없이 LX하우시스 가격만 보여 줍니다.
  function priceHtml(r) {
    return `
        <div class="res-brand"><span>LX하우시스 정품 창 · 정품 유리</span><p class="res-big">${won(r.vat)}원<small>부가세 포함${state.est && state.est.src && state.est.src !== "표준" ? '<i class="res-mk" aria-hidden="true">▪</i>' : ""}</small></p></div>`;
  }
  function renderPrice() {
    const r = quote();
    if (!$("#qResPrice")) return;
    $("#qResPrice").innerHTML = r ? priceHtml(r) + (state.admin ? adminDetail(r) : "") : `<p class="res-note">치수 자료없음. 아래에 창 치수를 적으면 예상 금액이 계산됩니다.</p>`;
    const n = winsUsed().length;
    const fixed = winsUsed().filter((w) => w.kind === "고정창").length;
    const inn = innerSum();
    const outTxt = !outerOn() ? "" : n ? `바깥 창 ${n - fixed}개${fixed ? ` + 고정창 ${fixed}개` : ""}` : state.base ? "외부창 전체 (앞·뒤)" : "";
    $("#qResCount").textContent = [outTxt, inn.n ? `내부창 ${inn.n}개` : ""].filter(Boolean).join(" + ") || "치수 자료없음";
  }
  // 관리자 확인용 계산 내역 (손님 화면에는 나오지 않음)
  function adminDetail(r) {
    const row = (k, v) => v === "" || v == null ? "" : `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return `<dl class="admin-detail">
      ${r.outer ? row("샷시 자평", r.tot) : row("외부창", "빼고 계산")}
      ${!r.outer ? "" : r.base ? row("단지 기준가", won(r.base) + "원") + row("치수 수정 반영", (r.adj >= 0 ? "+" : "") + won(r.adj) + "원") : row("제품 금액", won(r.prod) + "원") + row("부대 비용", r.add ? won(r.add) + "원" : "없음 (구간 단가)")}
      ${r.inner && r.inner.n ? row("내부창 (부가세 별도)", `${won(r.inner.noVat)}원 · ${esc(r.inner.list.join(", "))}`) : ""}
      ${row("부가세 제외", won(r.est) + "원")}
      ${row("부가세 포함", won(r.vat) + "원")}
      ${row("치수 출처", state.est ? (state.est.src === "표준" ? "표준 추정치" : "실측·확인 치수") : state.base ? "단지 기준가" : "직접 입력")}
    </dl>`;
  }
  function renderResult(item, r) {
    const box = $("#qResult");
    if (r || state.wins || state.range) {
      box.innerHTML = `
        <p class="res-label">${esc(item.name)}님 예상 견적</p>
        <p class="res-apt">${esc(item.apt)} ${esc(state.size.split(" ")[0])} · <span id="qResCount"></span></p>
        ${state.est && state.est.src === "표준" && state.est.pick && state.est.pick.newer ? `<p class="no-data"><strong>준공 15년 이내 단지입니다</strong>정확한 사이즈가 필요합니다.<br>아래에서 우리 집 창 사이즈를 입력해 주세요.</p>` : ""}
        <div id="qResPrice" aria-live="polite"></div>
        <ul class="res-notice">
          <li>${state.est ? "아래 치수는 <b>아파트 임의 치수</b>입니다. 치수를 바꾸시면 더 정확한 견적이 나옵니다." : "치수를 정확히 적으실수록 더 정확한 견적이 나옵니다."}</li>
          <li><b>추가요금</b>이 생길 수 있는 경우: 최상층 · 15층 이상 · 확장창 · 사다리차 사용 불가</li>
          <li>장비, 확장, 15층 이상 및 최상층 등 <b>현장 상황에 따라 견적은 변동될 수 있습니다.</b> 참고만 해 주세요.</li>
          <li><b>방범창은 별도</b>입니다.</li>
        </ul>`;
      renderPrice();
    } else {
      box.innerHTML = `
        <p class="res-label">${esc(item.name)}님 견적 문의가 접수되었습니다</p>
        <p class="res-apt">${esc(item.apt)}</p>
        <p class="res-note">${state.ask ? "견적문의 게시판에 올라갔습니다. 확인 후" : "이 단지는 아직 창 치수 자료가 없어 방문 실측 후 정확한 견적을 드립니다."} ${esc(item.phone)} 번호로 연락드리겠습니다.</p>`;
    }
    // 창 치수가 있으면 결과 화면 아래로 옮겨 와서 계속 고칠 수 있게 합니다.
    if (state.range) $("#qResEditSlot").append($("#qRange"));
    if (state.wins) {
      $("#qResEditSlot").prepend($("#qWinBox"));
      $("#qWinMore").open = true;
      $("#qWinBox").hidden = false;
      $("#qResEdit").hidden = false;
      $("#qResSave").disabled = true;
      $("#qResSaveMsg").textContent = "";
      $("#qResSaveMsg").className = "form-msg";
    } else if (!state.range) $("#qResEdit").hidden = true;
    if (!state.wins && state.range) { $("#qResEdit").hidden = false; $("#qResSave").disabled = true; $("#qResSaveMsg").textContent = ""; }
    $("#qReport").hidden = !(r || state.wins);
    $("#qReportForm").hidden = true;
    $("#qReportOpen").setAttribute("aria-expanded", "false");
    $("#qReportText").value = "";
    $("#qReportSend").disabled = false;
    $("#qReportMsg").textContent = "";
    $("#qReportMsg").className = "form-msg";
    // 관리자 확인은 접수가 아니므로 신고·저장·전화 상담 칸을 숨깁니다.
    if (state.admin) { $("#qReport").hidden = true; $("#qResSave").hidden = true; $("#qCallback").hidden = true; }
    else { $("#qResSave").hidden = false; $("#qCallback").hidden = false; }
    $$('#qCallback input[name="callback"]').forEach((x) => { x.checked = false; });
    $("#qCallbackSave").disabled = true;
    $("#qCallbackMsg").textContent = "";
    $("#qCallbackMsg").className = "form-msg";
  }
  $("#qReportOpen").addEventListener("click", () => {
    const form = $("#qReportForm");
    form.hidden = !form.hidden;
    $("#qReportOpen").setAttribute("aria-expanded", String(!form.hidden));
  });
  $("#qReportSend").addEventListener("click", async () => {
    const btn = $("#qReportSend"), msg = $("#qReportMsg");
    msg.className = "form-msg";
    btn.disabled = true; btn.textContent = "보내는 중…";
    try {
      await API.report(state.no, state.phone, { message: $("#qReportText").value.trim(), windows: winText(winsUsed()) });
      msg.className = "form-msg ok";
      msg.textContent = "신고가 접수되었습니다. 확인해서 바로잡겠습니다.";
      $("#qReportForm").hidden = true;
    } catch {
      msg.textContent = "보내지 못했습니다. " + CFG.PHONE + "로 알려 주세요.";
      btn.disabled = false;
    } finally {
      btn.textContent = "신고 보내기";
    }
  });
  $("#qResSave").addEventListener("click", async () => {
    const btn = $("#qResSave"), msg = $("#qResSaveMsg");
    msg.className = "form-msg";
    if (state.wins && outerOn() && !checkWins(msg)) return;
    const r = quote();
    if (!r) { msg.textContent = "바꿀 창을 하나 이상 골라 주세요."; return; }
    btn.disabled = true; btn.textContent = "저장하는 중…";
    try {
      await API.update(state.no, state.phone, { estVat: r.vat, estNoVat: r.est, pyeong: r.tot, windows: fullWinText(), edits: editsOf(), scope: state.range ? rangeText() : `바깥 창 ${winsUsed().length}개 (${state.est ? (state.est.src === "표준" ? "표준 추정치" : "치수 확인") : "직접 입력"})` });
      msg.className = "form-msg ok";
      msg.textContent = `고친 치수로 저장했습니다. LX하우시스 ${won(r.vat)}원 (부가세 포함)`;
    } catch {
      msg.textContent = `저장하지 못했습니다. ${CFG.PHONE}로 연락 주셔도 됩니다.`;
      btn.disabled = false;
    } finally {
      btn.textContent = "고친 치수로 견적 저장";
    }
  });
  $("#qCallback").addEventListener("change", () => { $("#qCallbackSave").disabled = false; $("#qCallbackMsg").textContent = ""; });
  $("#qCallbackSave").addEventListener("click", async () => {
    const v = $('#qCallback input[name="callback"]:checked')?.value;
    if (!v) return;
    const btn = $("#qCallbackSave"), msg = $("#qCallbackMsg");
    btn.disabled = true; btn.textContent = "저장하는 중…";
    try {
      await API.callback(state.no, state.phone, v);
      msg.className = "form-msg ok";
      msg.textContent = v === "희망" ? "저장했습니다. 공간창호에서 전화로 연락드리겠습니다." : "저장했습니다. 전화 대신 문자로 안내드리겠습니다.";
    } catch {
      msg.className = "form-msg";
      msg.textContent = `저장하지 못했습니다. ${CFG.PHONE}로 직접 연락 주셔도 됩니다.`;
      btn.disabled = false;
    } finally {
      btn.textContent = "선택 저장";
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
    check(name, phone) { return this.call({ action: "check", name, phone }); },
    callback(no, phone, value) { return this.call({ action: "callback", no, phone, value }); },
    update(no, phone, fields) { return this.call({ action: "update", no, phone, fields }); },
    report(no, phone, fields) { return this.call({ action: "report", no, phone, fields }); },
    visit(first) { return this.call({ action: "visit", first }); },
    view(apt, size) { return this.call({ action: "view", apt, size }); },
    track(src, ev) { return fetch(CFG.API_URL, { method: "POST", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "track", src, ev }) }); }
  } : {
    all() { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch { return []; } },
    async create(item) { const a = this.all(), no = Date.now(); a.unshift({ ...item, no, date: today(), state: "접수완료" }); localStorage.setItem(LS, JSON.stringify(a)); return { ok: true, no }; },
    async update(no, phone, fields) { const a = this.all(); const x = a.find((y) => y.no === no && digits(y.phone) === digits(phone)); if (!x) throw new Error("not found"); Object.assign(x, fields); localStorage.setItem(LS, JSON.stringify(a)); return { ok: true }; },
    async report(no, phone, fields) { return this.update(no, phone, { report: fields }); },
    async callback(no, phone, value) { const a = this.all(); const x = a.find((y) => y.no === no && digits(y.phone) === digits(phone)); if (!x) throw new Error("not found"); x.callback = value; localStorage.setItem(LS, JSON.stringify(a)); return { ok: true }; },
    async list(page) {
      const a = this.all(), s = CFG.PAGE_SIZE;
      return { ok: true, total: a.length, items: a.slice((page - 1) * s, page * s).map((x) => ({ name: maskName(x.name), apt: x.apt, size: x.size, date: x.date, state: x.state })) };
    },
    async check(name, phone) {
      return { ok: true, items: this.all().filter((x) => x.name === name.trim() && digits(x.phone) === digits(phone)).map((x) => ({ ...x, phone: undefined })) };
    }
  };

  // ---------- 게시판 목록 ----------
  // 견적 금액을 확인하면 아래 목록에 "단지·평형 견적 확인" 한 줄이 올라갑니다(이름·전화 없음, 같은 날 같은 단지·평형은 한 번만).
  function logView(apt, size) {
    if (!API.view || !apt || !size || document.documentElement.classList.contains("is-admin")) return;
    const key = "gg_view_" + today() + "_" + apt + "_" + size;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { return; }
    API.view(apt, size).then(() => loadBoard(1)).catch(() => {});
    track("view");
  }
  // 어디서 들어온 손님인지(광고 주소 끝의 ?from=pl 같은 표시)를 날짜별 숫자로만 셉니다. 이름·전화는 보내지 않습니다.
  // 표시는 7일 동안 기억하고, 표시 없이 들어온 손님은 "직접"으로 셉니다.
  function srcOf() {
    try {
      const q = (new URLSearchParams(location.search).get("from") || "").toLowerCase();
      if (/^[a-z0-9_-]{1,12}$/.test(q)) { localStorage.setItem("gg_src", JSON.stringify({ v: q, t: Date.now() })); return q; }
      const s = JSON.parse(localStorage.getItem("gg_src") || "null");
      if (s && Date.now() - s.t < 7 * 864e5) return s.v;
    } catch {}
    return "direct";
  }
  const SRC = srcOf();
  function track(ev) { if (!API.track || document.documentElement.classList.contains("is-admin")) return; try { API.track(SRC, ev).catch(() => {}); } catch {} }
  try { const k = "gg_trk_" + today() + "_" + SRC; if (!localStorage.getItem(k)) { localStorage.setItem(k, "1"); track("visit"); } } catch {}
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[href^="tel:"],a[href^="sms:"],a[href*="pf.kakao.com"]'); if (a) { const u = a.getAttribute("href"); track(u.startsWith("tel:") ? "tel" : u.startsWith("sms:") ? "sms" : "kakao"); } });
  // 오늘 방문자 수(맨 아래 작은 숫자). 같은 날 같은 기기는 한 번만 셉니다.
  if (API.visit) {
    let first = false;
    try { first = localStorage.getItem("gg_visit") !== today(); if (first) localStorage.setItem("gg_visit", today()); } catch {}
    API.visit(first).then((j) => { const el = $("#tdy"); if (el && j.today) el.textContent = " · " + j.today; }).catch(() => {});
  }
  const viewHtml = (x) => `
    <div class="b-row">
      <div class="b-title">${esc(x.apt)} ${esc(x.size || "")} 견적 확인</div>
      <div class="b-meta">${esc(x.date)}</div>
      <div class="b-state">견적 확인</div>
    </div>`;
  const rowHtml = (x, full) => `
    <div class="b-row">
      <div class="b-title"><span class="lock" aria-label="비공개 글"></span>${esc(x.apt)} 견적 문의${full && x.scope ? ` · ${esc(x.scope)}` : ""}</div>
      <div class="b-meta">${esc(x.name)} · ${esc(x.size || "")} · ${esc(x.date)}</div>
      <div class="b-state ${x.state === "상담완료" || x.state === "시공완료" ? "done" : ""}">${esc(x.state)}</div>
    </div>`;
  async function loadBoard(page = 1) {
    const box = $("#boardList"), pager = $("#boardPager");
    // 불러오는 동안 글 대신 빈 줄 모양만 보여 줍니다.
    if (!box.children.length || box.querySelector(".b-empty")) box.innerHTML = `<div class="b-skel" aria-label="문의 목록을 불러오는 중"><i></i><i></i><i></i></div>`;
    try {
      const j = await API.list(page);
      if (!j.items.length) {
        box.innerHTML = `<div class="b-empty">아직 등록된 문의가 없습니다. 첫 견적 문의를 남겨 보세요.</div>`;
        pager.innerHTML = ""; return;
      }
      box.innerHTML = j.items.map((x) => (x.view ? viewHtml(x) : rowHtml(x, false))).join("");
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

  // ---------- 견적문의 옆 "직접 시공한 단지" (blog_cases.json 의 실제 시공사례만) ----------
  function doneFeed(cases) {
    const seen = new Set(), list = $("#doneList"), box = $("#doneBox"), btn = $("#donePause");
    const rows = cases.filter((c) => {
      const k = (c.region + c.complex).replace(/\s/g, "");
      return c.complex && !seen.has(k) && seen.add(k);
    }).slice(0, 30);
    if (rows.length < 6) return;
    list.innerHTML = rows.map((c) => `<li><a href="cases/${esc(c.id)}.html"><img src="photos/blog/${esc(c.id)}/01.jpg" alt="" loading="lazy" width="48" height="48"><span><b>${esc(c.complex)}</b><small>${esc(c.region)}${c.brand ? ` · ${esc(c.brand)}` : ""}</small></span><i>시공 완료</i></a></li>`).join("");
    box.hidden = false;
    let paused = matchMedia("(prefers-reduced-motion: reduce)").matches, hold = false, seenNow = false;
    const label = () => { btn.textContent = paused ? "움직이기" : "멈춤"; btn.setAttribute("aria-pressed", String(paused)); };
    label();
    btn.addEventListener("click", () => { paused = !paused; label(); });
    ["pointerenter", "focusin"].forEach((e) => list.addEventListener(e, () => { hold = true; }));
    ["pointerleave", "focusout"].forEach((e) => list.addEventListener(e, () => { hold = false; }));
    new IntersectionObserver((es) => { seenNow = es[0].isIntersecting; }).observe(box);
    setInterval(() => {
      if (paused || hold || !seenNow || document.hidden) return;
      const h = list.firstElementChild.offsetHeight;
      list.style.transition = "transform .6s ease"; list.style.transform = `translateY(-${h}px)`;
      setTimeout(() => { list.style.transition = "none"; list.append(list.firstElementChild); list.style.transform = "none"; }, 640);
    }, 2800);
  }

  // ---------- 시공사례 ----------
  fetch("data/blog_cases.json").then((r) => r.json()).then((cases) => {
    const box = $("#caseList"), filter = $("#caseFilter");
    if (!cases.length) return;
    // 꼬리표: 평형은 글 제목에 적힌 경우만, 날짜는 블로그 후기를 쓴 달
    const tags = (c) => {
      const py = (c.title.match(/(\d{2,3})\s*평/) || [])[1], ym = /^(\d{4})-(\d{2})/.exec(c.date || "");
      return [py && py + "평", c.brand, ym && `후기 ${ym[1]}.${ym[2]}`].filter(Boolean).map((t) => `<i>${esc(t)}</i>`).join("");
    };
    // 제품을 고르면 전체 글에서 그 제품만 추려 앞 8곳을 보여 줍니다.
    const draw = (brand) => {
      box.innerHTML = cases.filter((c) => !brand || (c.brand || "").includes(brand)).slice(0, 8).map((c) => `
      <a class="case cs-card" href="cases/${esc(c.id)}.html">
        <div class="case-img"><img src="photos/blog/${esc(c.id)}/01.jpg" alt="${esc(c.title)} 시공 사진" loading="lazy" width="900" height="675"></div>
        <b>${esc(c.title)}</b><span>${esc(c.region)} · 사진 ${c.n}장</span><span class="case-tags">${tags(c)}</span>
      </a>`).join("");
    };
    draw("");
    filter.hidden = false;
    filter.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      filter.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
      draw(b.dataset.b);
    });
    $("#caseAll").textContent = `시공사례 전체 보기 (${cases.length}곳)`;
    doneFeed(cases);
  }).catch(() => {});
})();
