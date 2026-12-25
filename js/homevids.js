// 첫 화면 시공 영상: data/case_videos.json 에서 공개 시각(at)이 지난 것만 최신순으로 보여 줍니다.
// 영상은 누르기 전에는 내려받지 않고(표지 그림만), 한 번에 하나만 재생합니다.
(() => {
  const box = document.getElementById("vids"), list = document.getElementById("homeVidList");
  if (!box || !list) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  fetch("data/case_videos.json", { cache: "no-cache" }).then((r) => r.json()).then((all) => {
    const now = Date.now();
    const open = all.filter((v) => Date.parse(v.at) <= now).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8);
    if (!open.length) return;
    list.innerHTML = open.map((v) => `<figure class="homevid">
      <video src="${esc(v.mp4)}" poster="${esc(v.poster)}" controls playsinline preload="none" aria-label="${esc(v.title)}"></video>
      <figcaption><b>${esc(v.title)}</b><small>${esc(v.note)}</small></figcaption></figure>`).join("");
    list.addEventListener("play", (e) => list.querySelectorAll("video").forEach((x) => { if (x !== e.target) x.pause(); }), true);
    box.hidden = false;
  }).catch(() => {});
})();
