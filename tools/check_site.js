// 올리기 전 점검: JSON 문법, 시공사례 사진 파일, ?v= 버전 일치, 브라우저에서 첫 화면 오류.
// 사용: node tools/check_site.js [--no-browser] [--shot 저장할.png]
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const ROOT = path.join(__dirname, "..");
const args = process.argv.slice(2);
const problems = [];
const ok = (m) => console.log("✓ " + m);

for (const f of fs.readdirSync(path.join(ROOT, "data")).filter((f) => f.endsWith(".json"))) {
  try { JSON.parse(fs.readFileSync(path.join(ROOT, "data", f), "utf8")); ok(`data/${f} 문법`); }
  catch (e) { problems.push(`data/${f} JSON 오류: ${e.message}`); }
}
try {
  const cases = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cases.json"), "utf8"));
  for (const c of cases) {
    if (!c.title) problems.push(`cases.json: 제목 없는 항목 ${JSON.stringify(c)}`);
    if (c.photo && !fs.existsSync(path.join(ROOT, c.photo))) problems.push(`cases.json: 사진 없음 ${c.photo}`);
  }
  ok(`시공사례 ${cases.length}건 사진 확인`);
} catch {}

const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const app = fs.readFileSync(path.join(ROOT, "js/app.js"), "utf8");
const vers = new Set([...(html + app.replace(/apts\.json\?v=[0-9a-z]+/, "")).matchAll(/\?v=([0-9a-z]+)/g)].map((m) => m[1]));
if (vers.size > 1) problems.push(`?v= 버전이 섞여 있습니다: ${[...vers].join(", ")} → node tools/bump_version.js`);
else ok(`?v= 버전 ${[...vers][0]}`);
for (const m of html.matchAll(/(?:src|href)="((?:css|js|photos)\/[^"?#]+)/g))
  if (!fs.existsSync(path.join(ROOT, m[1]))) problems.push(`index.html 이 없는 파일을 가리킵니다: ${m[1]}`);

(async () => {
  if (!args.includes("--no-browser")) {
    const srv = spawn(process.execPath, [path.join(__dirname, "serve.js")], { stdio: "ignore" });
    try {
      await new Promise((r) => setTimeout(r, 800));
      const { chromium } = require("playwright");
      const b = await chromium.launch();
      const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
      const errs = [];
      p.on("pageerror", (e) => errs.push(e.message));
      // 외부 주소(글꼴 CDN, 구글 스크립트 등)는 막고 사이트 자체 파일만 봅니다.
      const local = (u) => u.startsWith("http://localhost:5173/");
      await p.route((u) => !local(u.href), (r) => r.abort());
      p.on("console", (m) => m.type() === "error" && local(m.location().url || "http://localhost:5173/") && !/net::ERR_FAILED/.test(m.text()) && errs.push(m.text()));
      p.on("requestfailed", (r) => local(r.url()) && errs.push("요청 실패 " + r.url()));
      p.on("response", (r) => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`));
      await p.goto("http://localhost:5173/", { waitUntil: "networkidle" });
      const i = args.indexOf("--shot");
      if (i >= 0) { await p.screenshot({ path: args[i + 1], fullPage: true }); ok(`화면 저장 ${args[i + 1]}`); }
      await b.close();
      errs.forEach((e) => problems.push("브라우저: " + e));
      if (!errs.length) ok("휴대폰 화면(390px)에서 오류 없음");
    } catch (e) { problems.push("브라우저 점검 실패: " + e.message); }
    finally { srv.kill(); }
  }
  if (problems.length) { console.log("\n문제 " + problems.length + "건"); problems.forEach((p) => console.log("✗ " + p)); process.exit(1); }
  console.log("\n모두 정상");
})();
