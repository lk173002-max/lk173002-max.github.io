// 창호 정보: data/info.json 의 글·영상을 공개 시각(at)이 지난 것만 최신순으로 보여 줍니다.
(function () {
  var box = document.getElementById("infoList");
  if (!box) return;
  var more = document.getElementById("infoMore");
  var PAGE = 4, items = [], shown = 0;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function video(it, card) {
    var btn = el("button", "info-video");
    btn.type = "button";
    btn.setAttribute("aria-label", it.title + " 영상 보기");
    var img = el("img");
    img.src = "https://i.ytimg.com/vi/" + it.yt + "/hqdefault.jpg";
    img.alt = "";
    img.loading = "lazy";
    btn.append(img, el("span", "info-play", "▶"));
    btn.addEventListener("click", function () {
      var f = el("iframe", "info-video");
      f.src = "https://www.youtube-nocookie.com/embed/" + it.yt + "?autoplay=1&playsinline=1&rel=0";
      f.title = it.title;
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      card.classList.add("playing");
      btn.replaceWith(f);
    });
    return btn;
  }

  function card(it) {
    var a = el("article", "info-card" + (it.yt ? "" : " text-only"));
    if (it.yt) a.append(video(it, a));
    var head = el("div", "info-head");
    head.append(el("h3", "", it.title), el("p", "", it.intro));
    var d = el("details", "info-more");
    d.append(el("summary", "", "글로 보기"));
    var ul = el("ul");
    it.list.forEach(function (t) { ul.append(el("li", "", t)); });
    d.append(ul);
    it.sec.forEach(function (s) {
      d.append(el("h4", "", s[0]));
      s[1].forEach(function (t) { d.append(el("p", "", t)); });
    });
    a.append(head, d);
    return a;
  }

  function next() {
    items.slice(shown, shown + PAGE).forEach(function (it) { box.append(card(it)); });
    shown = Math.min(shown + PAGE, items.length);
    more.hidden = shown >= items.length;
  }

  more.addEventListener("click", next);
  fetch("data/info.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (list) {
      var now = Date.now();
      items = list.filter(function (i) { return Date.parse(i.at) <= now; })
        .sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); });
      next();
    })
    .catch(function () { document.getElementById("infoStatus").textContent = "글을 불러오지 못했습니다. 아래 유튜브·블로그에서 보실 수 있습니다."; });
})();
