// K-apt 자료실 엑셀 2개 -> data/apts.json
// 사용법: node tools/convert_kapt.js <단지_기본정보.xlsx> <단지_면적정보.xlsx>
// 필요:   npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz
//
// 결과 한 줄: [단지명, 주소, 사용승인연도, 세대수, 동수, 최고층수, 복도유형, 난방방식, [[전용㎡, 세대수], ...], 관리사무소 연락처]
const XLSX = require("xlsx");
const fs = require("fs");
const path = require("path");

const [basicFile, areaFile] = process.argv.slice(2);
if (!basicFile || !areaFile) { console.error("사용법: node tools/convert_kapt.js <기본정보.xlsx> <면적정보.xlsx>"); process.exit(1); }

function table(file) {
  const ws = XLSX.readFile(file, { dense: true }).Sheets["sheet1"] || XLSX.readFile(file).Sheets[0];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  const h = rows.findIndex((r) => r.includes("단지코드") && r.includes("단지명"));
  if (h < 0) throw new Error(file + ": 단지코드/단지명 칸이 없습니다");
  const head = rows[h];
  return rows.slice(h + 1).map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])));
}
const num = (v) => { const n = parseFloat(String(v).replace(/,/g, "")); return Number.isFinite(n) ? n : 0; };

// 관리사무소 연락처: 숫자만 있는 값에 하이픈을 넣고, 전화번호가 아닌 값은 비웁니다.
function phoneText(v) {
  const d = String(v || "").replace(/\D/g, "");
  if (!/^(0\d{8,10}|1[568]\d{6})$/.test(d)) return "";
  if (d.length === 8) return d.replace(/(\d{4})(\d{4})/, "$1-$2");
  const a = d.startsWith("02") ? 2 : /^050/.test(d) ? 4 : 3;
  return d.slice(0, a) + "-" + d.slice(a, -4) + "-" + d.slice(-4);
}

// 1) 면적: 단지코드 -> {전용㎡(정수): 세대수}
const types = new Map();
for (const r of table(areaFile)) {
  const code = r["단지코드"], m2 = num(r["주거전용면적(세부)"]), hh = num(r["세대수"]);
  if (!code || m2 <= 0) continue;
  const key = Math.round(m2);
  const t = types.get(code) || new Map();
  t.set(key, (t.get(key) || 0) + hh);
  types.set(code, t);
}

// 2) 기본정보
const list = [];
for (const r of table(basicFile)) {
  const name = String(r["단지명"] || "").trim();
  if (!name) continue;
  const addr = [r["시도"], r["시군구"], r["읍면"], r["동리"]].map((s) => String(s || "").trim()).filter(Boolean).join(" ");
  const ymd = String(r["사용승인일"] || "");
  const year = /^\d{8}$/.test(ymd) ? Number(ymd.slice(0, 4)) : null;
  const t = types.get(r["단지코드"]);
  const tl = t ? [...t.entries()].sort((a, b) => a[0] - b[0]).map(([m2, hh]) => [m2, Math.round(hh)]) : [];
  list.push([
    name, addr, year,
    Math.round(num(r["세대수"])) || null,
    Math.round(num(r["동수"])) || null,
    Math.round(num(r["최고층수(건축물대장상)"]) || num(r["최고층수"])) || null,
    String(r["복도유형"] || "").trim(),
    String(r["난방방식"] || "").trim(),
    tl,
    phoneText(r["관리사무소 연락처"])
  ]);
}

const m = path.basename(basicFile).match(/(\d{8})/);
const today = new Date();
const updated = m ? `${m[1].slice(0, 4)}.${m[1].slice(4, 6)}.${m[1].slice(6)}`
  : `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, "0")}.${String(today.getDate()).padStart(2, "0")}`;
const out = path.join(__dirname, "..", "data", "apts.json");
fs.writeFileSync(out, JSON.stringify({ sample: false, updated, source: "K-apt 공동주택관리정보시스템", list }));
const withTypes = list.filter((x) => x[8].length).length;
console.log(`${list.length}개 단지 (평형 정보 있는 단지 ${withTypes}개) -> ${out} ${(fs.statSync(out).size / 1048576).toFixed(1)}MB`);
