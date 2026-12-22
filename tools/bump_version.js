// 화면 파일을 고친 뒤 캐시 버전(?v=)을 올리고 sitemap·RSS 날짜를 오늘로 바꿉니다.
// 사용: node tools/bump_version.js [--apts]
//   --apts : data/apts.json(용량 큼) 버전도 함께 올립니다. K-apt 자료를 새로 만들었을 때만 쓰세요.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const wr = (f, s) => fs.writeFileSync(path.join(ROOT, f), s);

const now = new Date(Date.now() + 9 * 3600e3); // 한국 시간
const day = now.toISOString().slice(0, 10);
const ymd = day.replace(/-/g, "");

const html = rd("index.html");
const cur = (html.match(/\?v=(\d{8}[a-z]*)/) || [])[1];
if (!cur) { console.error("index.html 에서 ?v= 를 찾지 못했습니다."); process.exit(1); }
const next = (() => {
  if (!cur.startsWith(ymd)) return ymd + "a";
  const s = cur.slice(8) || "`";
  const last = s[s.length - 1];
  return ymd + (last === "z" ? s + "a" : s.slice(0, -1) + String.fromCharCode(last.charCodeAt(0) + 1));
})();

let changed = 0;
for (const f of ["index.html", "js/app.js", ...fs.readdirSync(ROOT).filter((n) => n.endsWith(".html") && n !== "index.html"),
  ...(fs.existsSync(path.join(ROOT, "cases")) ? fs.readdirSync(path.join(ROOT, "cases")).filter((n) => n.endsWith(".html")).map((n) => "cases/" + n) : [])]) {
  const s = rd(f), t = s.split("?v=" + cur).join("?v=" + next);
  changed += s.split("?v=" + cur).length - 1;
  if (s !== t) wr(f, t);
}
if (process.argv.includes("--apts")) {
  const s = rd("js/app.js"), t = s.replace(/apts\.json\?v=[0-9a-z]+/, "apts.json?v=" + next);
  if (s !== t) { wr("js/app.js", t); changed++; }
}

wr("sitemap.xml", rd("sitemap.xml").replace(/<lastmod>[^<]*<\/lastmod>/, `<lastmod>${day}</lastmod>`));
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], mons = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const rfc = `${days[now.getUTCDay()]}, ${pad(now.getUTCDate())} ${mons[now.getUTCMonth()]} ${now.getUTCFullYear()} ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:00 +0900`;
wr("rss.xml", rd("rss.xml").replace(/<lastBuildDate>[^<]*<\/lastBuildDate>/, `<lastBuildDate>${rfc}</lastBuildDate>`));

console.log(`버전 ${cur} → ${next} (${changed}곳), sitemap ${day}, RSS ${rfc}`);
