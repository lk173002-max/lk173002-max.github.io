// 창호 정보: data/info.json 의 글·영상을 공개 시각(at)이 지난 것만 최신순으로 보여 줍니다.
(function () {
  var box = document.getElementById("infoList");
  if (!box) return;
  var more = document.getElementById("infoMore");
  var PAGE = 6, items = [], shown = 0;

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

  // 영상이 없는 글에 쓰는 작은 사진(직접 시공한 현장)
  var PHOTOS = [[/라벨|유리|등급/, "224511467611/05"], [/결로|확장|발코니/, "224507725855/03"], [/시공해요|순서|철거/, "224510136768/05"], [/관리|AS/, "224507725855/02"]];
  function photo(t) {
    var m = PHOTOS.filter(function (x) { return x[0].test(t); })[0];
    return "photos/blog/" + (m ? m[1] : "224501439841/03") + ".jpg";
  }

  // 블로그 목록처럼 작은 사진 + 제목 한 줄, 누르면 그 자리에서 열립니다.
  function card(it) {
    var d = el("details", "info-item");
    var s = el("summary");
    var th = el("span", "info-thumb" + (it.yt ? " yt" : ""));
    var img = el("img");
    img.src = it.yt ? "https://i.ytimg.com/vi/" + it.yt + "/hqdefault.jpg" : it.poster || photo(it.title);
    img.alt = "";
    img.loading = "lazy";
    th.append(img);
    if (it.yt || it.mp4) th.append(el("span", "info-tag", "영상"));
    var tx = el("span", "info-tx");
    tx.append(el("b", "", it.title.split(" | ")[0]), el("small", "", it.intro));
    s.append(th, tx);
    d.append(s);
    d.addEventListener("toggle", function () {
      if (!d.open || d.dataset.ready) return;
      d.dataset.ready = "1";
      var body = el("div", "info-body");
      if (it.yt) body.append(video(it, body));
      else if (it.mp4) {
        var v = el("video", "info-video");
        v.src = it.mp4;
        v.poster = it.poster || "";
        v.controls = true;
        v.preload = "none";
        v.playsInline = true;
        body.append(v);
      }
      var t = el("div", "info-text"), ul = el("ul");
      it.list.forEach(function (x) { ul.append(el("li", "", x)); });
      t.append(ul);
      it.sec.forEach(function (x) {
        t.append(el("h4", "", x[0]));
        x[1].forEach(function (y) { t.append(el("p", "", y)); });
      });
      body.append(t);
      d.append(body);
    });
    return d;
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
