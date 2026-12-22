// 공간창호 시공사례 목록(cases.html)·상세(case.html)
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pic = (id, i) => `photos/blog/${id}/${String(i).padStart(2, "0")}.jpg`;
  const area = (r) => (r || "").split(" ")[0] || "기타";
  const card = (c) => `<a class="case cs-card" href="cases/${esc(c.id)}.html">
      <div class="case-img"><img src="${pic(c.id, 1)}" alt="${esc(c.title)}" loading="lazy" width="900" height="675"></div>
      <b>${esc(c.title)}</b><small>${esc(c.region)} · 사진 ${c.n}장</small></a>`;

  // 시공 영상: data/case_videos.json 에서 공개 시각(at)이 지난 것만 최신순으로 보여 줍니다.
  if ($("#csVideos")) {
    fetch("data/case_videos.json", { cache: "no-cache" }).then((r) => r.json()).then((list) => {
      const now = Date.now();
      const open = list.filter((v) => Date.parse(v.at) <= now).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
      if (!open.length) return;
      $("#csVideoList").innerHTML = open.map((v) => `<figure class="cs-vcard">
        <video src="${esc(v.mp4)}" poster="${esc(v.poster)}" controls playsinline preload="none" aria-label="${esc(v.title)}"></video>
        <figcaption><b>${esc(v.title)}</b><span>${esc(v.text)}</span><small>${esc(v.note)}</small></figcaption></figure>`).join("");
      $("#csVideos").hidden = false;
    }).catch(() => {});
  }

  fetch("data/blog_cases.json").then((r) => r.json()).then((all) => {
    // 목록
    if ($("#csGrid")) {
      const PAGE = 24; let shown = PAGE, sel = "전체", q = "";
      const areas = [...new Set(all.map((c) => area(c.region)))];
      const cnt = (a) => all.filter((c) => area(c.region) === a).length;
      areas.sort((a, b) => cnt(b) - cnt(a));
      $("#csCount").textContent = `공간창호가 직접 시공한 현장 ${all.length}곳의 사진입니다. 단지를 누르면 현장 사진을 모두 볼 수 있습니다.`;
      $("#csChips").innerHTML = ["전체", ...areas].map((a) => `<button type="button" aria-pressed="${a === sel}" data-a="${esc(a)}">${esc(a)} ${a === "전체" ? all.length : cnt(a)}</button>`).join("");
      const draw = () => {
        const list = all.filter((c) => (sel === "전체" || area(c.region) === sel) && (!q || (c.title + c.region + c.complex).replace(/\s/g, "").includes(q)));
        $("#csGrid").innerHTML = list.slice(0, shown).map(card).join("") || `<p class="cs-empty">찾는 단지가 아직 없습니다. 견적 문의를 남겨 주시면 비슷한 현장을 안내해 드립니다.</p>`;
        $("#csMore").hidden = list.length <= shown;
      };
      $("#csChips").addEventListener("click", (e) => {
        const b = e.target.closest("button"); if (!b) return;
        sel = b.dataset.a; shown = PAGE;
        $("#csChips").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
        draw();
      });
      $("#csQ").addEventListener("input", (e) => { q = e.target.value.replace(/\s/g, ""); shown = PAGE; draw(); });
      $("#csMore").addEventListener("click", () => { shown += PAGE; draw(); });
      draw();
    }
    // 상세
    if ($("#csPost")) {
      const id = new URLSearchParams(location.search).get("id");
      const c = all.find((x) => x.id === id);
      if (c) { location.replace(`cases/${c.id}.html`); return; } // 예전 주소는 글마다 따로 된 새 주소로 보냅니다
      if (!c) { $("#csPost").innerHTML = `<a class="cs-back" href="cases.html">← 시공사례 목록</a><p class="sec-lead">찾는 시공사례가 없습니다.</p>`; return; }
      document.title = `${c.title} | 공간창호 시공사례`;
      const md = document.querySelector('meta[name="description"]');
      if (md) md.content = `${c.region} ${c.complex} 샷시 교체 현장 사진 ${c.n}장. 공간창호 직영 시공팀이 직접 시공했습니다.`;
      const intro = `${c.region} ${c.complex || ""} 현장입니다. ${c.brand ? c.brand + " 창호로 " : ""}샷시를 교체했습니다.`.replace(/\s+/g, " ");
      const text = [intro, ...c.text];
      // 글과 사진을 블로그처럼 번갈아 놓습니다.
      const gap = Math.max(1, Math.ceil(c.n / text.length));
      let html = "", t = 0;
      for (let i = 1; i <= c.n; i++) {
        if ((i - 1) % gap === 0 && t < text.length) html += `<p class="cs-p">${esc(text[t++])}</p>`;
        html += `<figure class="cs-ph"><img src="${pic(c.id, i)}" alt="${esc(c.title)} 시공 사진 ${i}" loading="${i < 3 ? "eager" : "lazy"}"></figure>`;
      }
      while (t < text.length) html += `<p class="cs-p">${esc(text[t++])}</p>`;
      const near = all.filter((x) => x.id !== c.id && area(x.region) === area(c.region)).slice(0, 4);
      $("#csPost").innerHTML = `<a class="cs-back" href="cases.html">← 시공사례 목록</a>
        <h1>${esc(c.title)}</h1>
        <ul class="cs-meta">${[c.date, c.region, c.brand, `사진 ${c.n}장`].filter(Boolean).map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
        ${html}
        <p class="cs-src">이 현장은 공간창호 블로그에도 올라와 있습니다. <a href="${esc(c.url)}" target="_blank" rel="noopener">블로그에서 보기</a></p>
        ${near.length ? `<div class="cs-near"><h2>${esc(area(c.region))} 다른 시공사례</h2><div class="cases">${near.map(card).join("")}</div></div>` : ""}`;
    }
  }).catch(() => { const b = $("#csGrid") || $("#csPost"); if (b) b.innerHTML = `<p class="cs-empty">시공사례를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>`; });
})();
