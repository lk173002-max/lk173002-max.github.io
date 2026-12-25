// 평형별 구조도 그림 만들기.  node tools/floor_gen.js tools/floor_specs/이름.json
// 설계 파일(mm 단위 방 배치) → photos/floor/이름.svg
// 방 종류: bed 침실, master 안방, living 거실, kitchen 주방, hall 복도, bath 욕실, balcony 발코니, entrance 현관, store 창고
const fs = require("fs"), path = require("path");
const OPEN = ["living", "kitchen", "hall", "entrance"];
const FILL = { bed: "#fbf7ee", master: "#fbf7ee", living: "url(#plank)", kitchen: "url(#plank)", hall: "url(#plank)", bath: "url(#wet)", balcony: "url(#tile)", entrance: "url(#stone)", store: "#efe9dc" };
const r1 = (n) => Math.round(n * 10) / 10;

function build(sp) {
  const rooms = sp.rooms.map(([t, x, y, w, h, name, o]) => ({ t, x, y, w, h, name, o: o || {} }));
  const W = Math.max(...rooms.map((r) => r.x + r.w)), H = Math.max(...rooms.map((r) => r.y + r.h));
  const s = 560 / Math.max(W, 8000), ox = 200, oy = 90;
  const X = (v) => r1(ox + v * s), Y = (v) => r1(oy + v * s), L = (v) => r1(v * s);
  const pw = L(W), ph = L(H), x1 = ox + pw, y1 = oy + ph;
  const vw = Math.max(pw + 220, 640), vb = [ox - 110 - (vw - pw - 220) / 2, -84, vw, ph + 90 + 84 + 150];
  const right = vb[0] + vb[2] - 36, left = vb[0] + 36;
  let o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(r1).join(" ")}" font-family="'Pretendard','Noto Sans KR','Malgun Gothic',sans-serif" text-anchor="middle">`);
  o.push(`<defs>
<pattern id="plank" width="90" height="22" patternUnits="userSpaceOnUse"><rect width="90" height="22" fill="#ead9bf"/><path d="M0 11h90M0 22h90M32 0v11M74 11v11" stroke="#dcc8a8" stroke-width="1"/></pattern>
<pattern id="tile" width="13" height="13" patternUnits="userSpaceOnUse"><rect width="13" height="13" fill="#e9ebea"/><path d="M0 0h13v13" fill="none" stroke="#d3d8d6" stroke-width="1"/></pattern>
<pattern id="wet" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#e6eef2"/><path d="M0 0h10v10" fill="none" stroke="#cfdbe2" stroke-width=".9"/></pattern>
<pattern id="stone" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#d8d0c5"/><path d="M0 0h12v12" fill="none" stroke="#c4bbae" stroke-width="1"/></pattern>
<filter id="lift" x="-8%" y="-8%" width="116%" height="120%"><feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#2a211a" flood-opacity=".16"/></filter>
<filter id="soft" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="#2a211a" flood-opacity=".2"/></filter>
</defs>`);
  o.push(`<rect x="${r1(vb[0])}" y="${vb[1]}" width="${r1(vb[2])}" height="${r1(vb[3])}" rx="24" fill="#f4f1eb"/>`);
  o.push(`<text x="${left}" y="-42" text-anchor="start" font-size="12" font-weight="700" fill="#c8102e" letter-spacing="4">평면 구조도</text>`);
  o.push(`<text x="${left}" y="-10" text-anchor="start" font-size="30" font-weight="800" fill="#26221f" letter-spacing="-.8">${sp.title}<tspan dx="12" font-size="14" font-weight="600" fill="#8a8178" letter-spacing=".2">${sp.sub}</tspan></text>`);
  o.push(`<text x="${right}" y="-12" text-anchor="end" font-size="12" font-weight="700" fill="#a39a8f" letter-spacing="5">공간창호</text>`);
  o.push(`<path d="M${left} 4H${right}" stroke="#26221f" stroke-width="1"/>`);
  const rect = (r, extra) => `<rect x="${X(r.x)}" y="${Y(r.y)}" width="${L(r.w)}" height="${L(r.h)}" ${extra}/>`;
  // 바깥 벽(겹쳐 그린 뒤 바닥으로 덮어 바깥쪽 절반만 남김)
  o.push(`<g filter="url(#lift)">` + rooms.map((r) => rect(r, `fill="#26221f" stroke="#26221f" stroke-width="14"`)).join("") + `</g>`);
  o.push(rooms.map((r) => rect(r, `fill="${FILL[r.t] || "#fbf7ee"}"`)).join(""));
  // 가구
  const f = [], ln = [], plants = [];
  for (const r of rooms) {
    const x = X(r.x), y = Y(r.y), w = L(r.w), h = L(r.h), k = r.o.f || "";
    if (r.t === "bed" || r.t === "master") {
      const m = r.t === "master", bw = Math.min(m ? 112 : 62, w - 30), bh = Math.min(m ? 124 : 104, h - 24);
      const c = k || "tl", bx = c.includes("r") ? x + w - bw - 8 : x + 8, top = !c.includes("b"), by = top ? y + 8 : y + h - bh - 8;
      const py = top ? by + 6 : by + bh - 28, qy = top ? by + 38 : by, col = m ? "#c5cdc4" : r.o.c || "#c9d0d2";
      f.push(`<rect x="${r1(bx)}" y="${r1(by)}" width="${r1(bw)}" height="${r1(bh)}" rx="5" fill="#fff"/><rect x="${r1(bx)}" y="${r1(qy)}" width="${r1(bw)}" height="${r1(bh - 38)}" rx="5" fill="${col}"/>`);
      if (m) f.push(`<rect x="${r1(bx + 6)}" y="${r1(py)}" width="${r1(bw / 2 - 9)}" height="22" rx="7" fill="#f6f3ee"/><rect x="${r1(bx + bw / 2 + 3)}" y="${r1(py)}" width="${r1(bw / 2 - 9)}" height="22" rx="7" fill="#f6f3ee"/>`);
      else f.push(`<rect x="${r1(bx + 7)}" y="${r1(py)}" width="${r1(bw - 14)}" height="22" rx="7" fill="#f6f3ee"/>`);
      const nx = c.includes("r") ? bx - 24 : bx + bw + 4;
      if (w - bw > 60) f.push(`<rect x="${r1(nx)}" y="${r1(top ? by : by + bh - 20)}" width="20" height="20" rx="2" fill="#cdb594"/><circle cx="${r1(nx + 10)}" cy="${r1(top ? by + 10 : by + bh - 10)}" r="5" fill="#f6e7b8"/>`);
      ln.push(`M${r1(bx)} ${r1(top ? by + 54 : by + bh - 54)}q${r1(bw / 2)} 9 ${r1(bw)} 0`);
    } else if (r.t === "living") {
      const c = k || "b", rw = Math.min(170, w - 90), rh = Math.min(150, h - 90), rx = x + w / 2 - rw / 2, ry = y + h / 2 - rh / 2;
      f.push(`<rect x="${r1(rx)}" y="${r1(ry)}" width="${r1(rw)}" height="${r1(rh)}" rx="3" fill="#e6dfd2" stroke="none"/><rect x="${r1(rx + rw / 2 - 36)}" y="${r1(ry + rh / 2 - 22)}" width="72" height="44" rx="22" fill="#fff"/>`);
      ln.push(`M${r1(rx + 9)} ${r1(ry + 9)}h${r1(rw - 18)}v${r1(rh - 18)}h${r1(-(rw - 18))}z`);
      const vert = c === "l" || c === "r", sl = Math.min(170, (vert ? h : w) - 60);
      if (vert) {
        const sx = c === "l" ? x + 8 : x + w - 48, tx = c === "l" ? x + w - 18 : x + 6, sy = y + h / 2 - sl / 2;
        f.push(`<rect x="${r1(sx)}" y="${r1(sy)}" width="40" height="${r1(sl)}" rx="9" fill="#c2c7c4"/><rect x="${r1(c === "l" ? sx : sx + 26)}" y="${r1(sy)}" width="14" height="${r1(sl)}" rx="6" fill="#aeb4b1"/>`);
        for (let i = 0; i < 3; i++) f.push(`<rect x="${r1(c === "l" ? sx + 15 : sx + 4)}" y="${r1(sy + 6 + (i * (sl - 12)) / 3)}" width="21" height="${r1((sl - 12) / 3 - 4)}" rx="5" fill="#d3d7d4"/>`);
        f.push(`<rect x="${r1(tx)}" y="${r1(y + h / 2 - 58)}" width="12" height="116" rx="2" fill="#cdb594"/><rect x="${r1(c === "l" ? tx - 5 : tx + 14)}" y="${r1(y + h / 2 - 38)}" width="3.5" height="76" rx="1" fill="#26221f" stroke="none"/>`);
      } else {
        const sy = c === "t" ? y + 8 : y + h - 48, ty = c === "t" ? y + h - 18 : y + 6, sx = x + w / 2 - sl / 2;
        f.push(`<rect x="${r1(sx)}" y="${r1(sy)}" width="${r1(sl)}" height="40" rx="9" fill="#c2c7c4"/><rect x="${r1(sx)}" y="${r1(c === "t" ? sy : sy + 26)}" width="${r1(sl)}" height="14" rx="6" fill="#aeb4b1"/>`);
        for (let i = 0; i < 3; i++) f.push(`<rect x="${r1(sx + 6 + (i * (sl - 12)) / 3)}" y="${r1(c === "t" ? sy + 15 : sy + 4)}" width="${r1((sl - 12) / 3 - 4)}" height="21" rx="5" fill="#d3d7d4"/>`);
        f.push(`<rect x="${r1(x + w / 2 - 58)}" y="${r1(ty)}" width="116" height="12" rx="2" fill="#cdb594"/><rect x="${r1(x + w / 2 - 38)}" y="${r1(c === "t" ? ty - 5 : ty + 14)}" width="76" height="3.5" rx="1" fill="#26221f" stroke="none"/>`);
      }
    } else if (r.t === "kitchen") {
      const c = k || "t";
      if (c === "t" || c === "b") {
        const cy = c === "t" ? y + 6 : y + h - 36;
        f.push(`<rect x="${r1(x + 5)}" y="${r1(cy)}" width="${r1(w - 10)}" height="30" rx="2" fill="#fff"/><rect x="${r1(x + w * 0.3)}" y="${r1(cy + 4)}" width="34" height="22" rx="4" fill="#e6eef2"/><rect x="${r1(x + w * 0.62)}" y="${r1(cy + 4)}" width="36" height="22" rx="3" fill="#3a3531" stroke="none"/><circle cx="${r1(x + w * 0.62 + 10)}" cy="${r1(cy + 15)}" r="5.5" fill="none" stroke="#8a8178"/><circle cx="${r1(x + w * 0.62 + 26)}" cy="${r1(cy + 15)}" r="5.5" fill="none" stroke="#8a8178"/>`);
      } else {
        const cx = c === "l" ? x + 6 : x + w - 36;
        f.push(`<rect x="${r1(cx)}" y="${r1(y + 5)}" width="30" height="${r1(h - 10)}" rx="2" fill="#fff"/><rect x="${r1(cx + 4)}" y="${r1(y + h * 0.25)}" width="22" height="34" rx="4" fill="#e6eef2"/><rect x="${r1(cx + 4)}" y="${r1(y + h * 0.58)}" width="22" height="36" rx="3" fill="#3a3531" stroke="none"/><circle cx="${r1(cx + 15)}" cy="${r1(y + h * 0.58 + 10)}" r="5.5" fill="none" stroke="#8a8178"/><circle cx="${r1(cx + 15)}" cy="${r1(y + h * 0.58 + 26)}" r="5.5" fill="none" stroke="#8a8178"/>`);
      }
      if (!r.o.noTable && w > 120 && h > 150) {
        const tx = x + w / 2 + (c === "l" ? 14 : c === "r" ? -14 : 0) - 34, ty = y + h / 2 + (c === "t" ? 22 : c === "b" ? -22 : 0) - 38;
        for (const [dx, dy] of [[-12, 12], [-12, 50], [68, 12], [68, 50]]) f.push(`<rect x="${r1(tx + dx)}" y="${r1(ty + dy)}" width="12" height="15" rx="3" fill="#d9cfbf"/>`);
        f.push(`<rect x="${r1(tx)}" y="${r1(ty)}" width="68" height="76" rx="7" fill="#cdb594"/>`);
        ln.push(`M${r1(tx + 42)} ${r1(ty + 38)}a8 8 0 1 0 -16 0a8 8 0 1 0 16 0`);
      }
    } else if (r.t === "bath") {
      const c = k || "t", by = c.includes("b") ? y + h - 22 : y + 20;
      f.push(`<circle cx="${r1(x + w * (r.o.sx || 0.3))}" cy="${r1(by)}" r="${Math.min(11, w * 0.13)}" fill="#fff"/><ellipse cx="${r1(x + w * 0.7)}" cy="${r1(by + (c.includes("b") ? -3 : 3))}" rx="10" ry="13" fill="#fff"/>`);
      if (r.o.tub) { const tw = Math.min(34, w * 0.4); f.push(`<rect x="${r1(r.o.tub === "r" ? x + w - tw - 5 : x + 5)}" y="${r1(c.includes("b") ? y + 5 : y + 40)}" width="${r1(tw)}" height="${r1(h - 46)}" rx="12" fill="#fff"/>`); }
      ln.push(`M${r1(x + w / 2 + 2.5)} ${r1(y + h / 2)}a2.5 2.5 0 1 0 -5 0a2.5 2.5 0 1 0 5 0`);
    } else if (r.t === "balcony") {
      const hz = w >= h, c = k || (hz ? "r" : "b");
      const px = hz ? (c === "l" ? x + 28 : x + w - 28) : x + w / 2, py = hz ? y + h / 2 : c === "t" ? y + 28 : y + h - 28;
      if (!r.o.open) plants.push([px, py, Math.min(12, Math.min(w, h) / 3)]);
      if (r.o.wash) f.push(`<rect x="${r1(x + 8)}" y="${r1(y + 8)}" width="30" height="30" rx="4" fill="#fff"/><circle cx="${r1(x + 23)}" cy="${r1(y + 23)}" r="9" fill="#e6eef2"/>`);
    } else if (r.t === "entrance") {
      const hz = k ? "tb".includes(k) : w >= h;
      f.push(hz ? `<rect x="${r1(x + 4)}" y="${r1(k === "t" ? y + 3 : y + h - 16)}" width="${r1(w - 8)}" height="13" fill="#cdb594"/>` : `<rect x="${r1(k === "l" ? x + 3 : x + w - 16)}" y="${r1(y + 4)}" width="13" height="${r1(h - 8)}" fill="#cdb594"/>`);
    }
  }
  o.push(`<g stroke="#a69d92" stroke-width="1" filter="url(#soft)">${f.join("")}</g>`);
  o.push(`<path d="${ln.join("")}" fill="none" stroke="#a69d92" stroke-width=".8"/>`);
  o.push(`<g fill="#8fa98a">${plants.map(([a, b, c]) => `<circle cx="${r1(a)}" cy="${r1(b)}" r="${r1(c)}"/>`).join("")}</g><g fill="#b4c8ae">${plants.map(([a, b, c]) => `<circle cx="${r1(a + c * 0.4)}" cy="${r1(b - c * 0.45)}" r="${r1(c * 0.55)}"/>`).join("")}</g>`);
  // 안쪽 벽
  o.push(`<g fill="none" stroke="#26221f" stroke-width="6">` + rooms.filter((r) => !OPEN.includes(r.t) && !r.o.open).map((r) => rect(r, "")).join("") + (sp.walls || []).map(([a, b, c, d]) => `<path d="M${X(a)} ${Y(b)}L${X(c)} ${Y(d)}"/>`).join("") + `</g>`);
  // 설비 칸
  for (const [a, b, c, d] of sp.shaft || []) o.push(`<rect x="${X(a)}" y="${Y(b)}" width="${L(c)}" height="${L(d)}" fill="#26221f"/><path d="M${X(a) + 3} ${Y(b) + 3}L${r1(X(a) + L(c) - 3)} ${r1(Y(b) + L(d) - 3)}M${r1(X(a) + L(c) - 3)} ${Y(b) + 3}L${X(a) + 3} ${r1(Y(b) + L(d) - 3)}" stroke="#f4f1eb" stroke-width="1.2"/>`);
  // 문: [경첩x, 경첩y, 문짝 방향, 벽 따라 열리는 방향, 폭mm, 바깥문 여부]
  const D = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] };
  for (const [hx, hy, dl, dw, len, ext] of sp.doors || []) {
    const a = D[dl], b = D[dw], n = L(len || 800), px = X(hx), py = Y(hy), t = ext ? 18 : 8;
    const gx = Math.min(px, px + b[0] * n) - (b[0] ? 0 : t / 2 + (ext ? a[0] * 5 : 0)), gy = Math.min(py, py + b[1] * n) - (b[1] ? 0 : t / 2 + (ext ? a[1] * 5 : 0));
    o.push(`<rect x="${r1(gx)}" y="${r1(gy)}" width="${r1(b[0] ? n : t)}" height="${r1(b[1] ? n : t)}" fill="#fbf7ee"/>`);
    const sw = a[0] * b[1] - a[1] * b[0] > 0 ? 1 : 0;
    o.push(`<path d="M${r1(px + a[0] * n)} ${r1(py + a[1] * n)}A${n} ${n} 0 0 ${sw} ${r1(px + b[0] * n)} ${r1(py + b[1] * n)}" fill="none" stroke="#9c948a" stroke-width=".9" stroke-dasharray="2 2.5"/><path d="M${px} ${py}l${r1(a[0] * n)} ${r1(a[1] * n)}" stroke="#5f574f" stroke-width="2.6" stroke-linecap="round"/>`);
  }
  // 창: 안쪽(win), 바깥(out, 샷시 교체)
  const win = ([a, b, c, d], outer) => {
    const hz = b === d, t = outer ? 11 : 9, x = X(Math.min(a, c)), y = Y(Math.min(b, d)), n = L(Math.abs(hz ? c - a : d - b));
    let off = 0;
    if (outer) off = hz ? (b <= 0 ? -3.5 : b >= H ? 3.5 : 0) : a <= 0 ? -3.5 : a >= W ? 3.5 : 0;
    let g = hz ? `<rect x="${x}" y="${r1(y - t / 2 + off)}" width="${n}" height="${t}" fill="#fff" stroke="#26221f" stroke-width="1"/>` : `<rect x="${r1(x - t / 2 + off)}" y="${y}" width="${t}" height="${n}" fill="#fff" stroke="#26221f" stroke-width="1"/>`;
    if (!outer) return g + (hz ? `<path d="M${x} ${y}h${n}" stroke="#8a8178"/>` : `<path d="M${x} ${y}v${n}" stroke="#8a8178"/>`);
    const m = r1(n / 2 + 5), k2 = r1(n / 2 - 9);
    return g + (hz ? `<path d="M${x + 4} ${r1(y + off - 1.7)}h${m - 4}M${r1(x + n - 4 - k2)} ${r1(y + off + 1.7)}h${k2}" stroke="#c8102e" stroke-width="2.4" stroke-linecap="round"/>` : `<path d="M${r1(x + off - 1.7)} ${y + 4}v${m - 4}M${r1(x + off + 1.7)} ${r1(y + n - 4 - k2)}v${k2}" stroke="#c8102e" stroke-width="2.4" stroke-linecap="round"/>`);
  };
  o.push((sp.win || []).map((w) => win(w, false)).join(""));
  o.push((sp.out || []).map((w) => win(w, true)).join(""));
  // 입구
  if (sp.entry) {
    const [ex, ey, d] = sp.entry, a = D[d], px = X(ex) - a[0] * (a[0] > 0 && sp.dims && sp.dims.left ? 96 : 66), py = Y(ey) - a[1] * 26;
    o.push(`<path d="M${r1(px)} ${r1(py)}l${a[0] * 16} ${a[1] * 16}m${-a[0] * 6 - a[1] * 5} ${-a[1] * 6 - a[0] * 5}l${a[0] * 6 + a[1] * 5} ${a[1] * 6 + a[0] * 5}l${-a[0] * 6 + a[1] * 5} ${-a[1] * 6 + a[0] * 5}" fill="none" stroke="#c8102e" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><text x="${r1(px - a[0] * 4 + (a[1] ? -24 : 0))}" y="${r1(py - a[1] * 6 + (a[1] ? (a[1] > 0 ? 18 : 2) : -12))}" font-size="11" font-weight="700" fill="#c8102e" letter-spacing="1">입구</text>`);
  }
  // 방 이름
  const big = [], small = [];
  for (const r of rooms) {
    if (!r.name) continue;
    const x = X(r.x), y = Y(r.y), w = L(r.w), h = L(r.h), isBig = ["bed", "master", "living", "kitchen"].includes(r.t);
    let lx = x + w / 2, ly = y + h / 2 + 5;
    if (r.t === "bed" || r.t === "master") ly = (r.o.f || "tl").includes("b") ? y + 32 : y + h - 20;
    if (r.t === "living") ly = y + 26 + ((r.o.f || "b") === "t" ? h - 44 : 0);
    if (r.t === "kitchen") ly = (r.o.f || "t") === "b" ? y + 24 : y + h - 14;
    if (r.o.l) { lx += r.o.l[0]; ly += r.o.l[1]; }
    (isBig ? big : small).push(`<text x="${r1(lx)}" y="${r1(ly)}"${r.t === "kitchen" ? ' font-size="14" letter-spacing="1"' : ""}>${r.name}</text>`);
  }
  o.push(`<g font-size="17" font-weight="800" letter-spacing="2" fill="#26221f" stroke="#fbf7ee" stroke-width="5" stroke-linejoin="round" paint-order="stroke" stroke-opacity=".9">${big.join("")}</g>`);
  o.push(`<g fill="#857c72" font-size="11.5" font-weight="700" letter-spacing="1" stroke="#fbf7ee" stroke-width="3" stroke-linejoin="round" paint-order="stroke" stroke-opacity=".85">${small.join("")}</g>`);
  // 워터마크
  const cx = r1(ox + pw / 2), cy = r1(oy + ph / 2);
  o.push(`<g transform="rotate(-28 ${cx} ${cy})" font-weight="900" fill="#c8102e" fill-opacity=".17" stroke="#fff" stroke-opacity=".35" stroke-width="1"><text x="${cx}" y="${cy - 8}" font-size="50" letter-spacing="1">시공은 공간창호</text><text x="${cx}" y="${cy + 54}" font-size="54" letter-spacing="3">1577-2728</text></g>`);
  // 치수
  const fmt = (n) => n.toLocaleString("en-US"), d = sp.dims || {};
  let dl = [], dt = [];
  const seq = (arr, hz, pos, tot) => {
    let acc = 0; const sum = arr.reduce((a, b) => a + b, 0);
    if (hz) {
      dl.push(`M${X(0)} ${pos}H${X(sum)}M${X(0)} ${pos - 6}V${pos + 6}`);
      for (const v of arr) { dt.push(`<text x="${r1(X(acc + v / 2))}" y="${pos + (tot === "b" ? 20 : -6)}">${fmt(v)}</text>`); acc += v; dl.push(`M${X(acc)} ${pos - 6}V${pos + 6}`); }
      if (tot === "t") { dl.push(`M${X(0)} ${pos - 24}H${X(sum)}M${X(0)} ${pos - 30}V${pos - 18}M${X(sum)} ${pos - 30}V${pos - 18}`); dt.push(`<text x="${r1(X(sum / 2))}" y="${pos - 30}" font-weight="800" fill="#26221f">${fmt(sum)}</text>`); }
    } else {
      dl.push(`M${pos} ${Y(0)}V${Y(sum)}M${pos - 6} ${Y(0)}H${pos + 6}`);
      for (const v of arr) { dt.push(`<text transform="rotate(-90 ${pos - 6} ${r1(Y(acc + v / 2))})" x="${pos - 6}" y="${r1(Y(acc + v / 2))}"${L(v) < 40 ? ' font-size="10"' : ""}>${fmt(v)}</text>`); acc += v; dl.push(`M${pos - 6} ${Y(acc)}H${pos + 6}`); }
      dl.push(`M${pos - 28} ${Y(0)}V${Y(sum)}M${pos - 34} ${Y(0)}H${pos - 22}M${pos - 34} ${Y(sum)}H${pos - 22}`); dt.push(`<text transform="rotate(-90 ${pos - 34} ${r1(Y(sum / 2))})" x="${pos - 34}" y="${r1(Y(sum / 2))}" font-weight="800" fill="#26221f">${fmt(sum)}</text>`);
    }
  };
  if (d.top) seq(d.top, true, oy - 30, "t");
  if (d.bottom) seq(d.bottom, true, r1(y1 + 32), "b");
  if (d.left) seq(d.left, false, ox - 28);
  if (dl.length) o.push(`<path d="${dl.join("")}" stroke="#8a8178" stroke-width=".9" fill="none"/><g font-size="11.5" font-weight="600" fill="#5f574f" letter-spacing=".3">${dt.join("")}</g>`);
  // 축척 · 설명
  const by = r1(y1 + 78), m1 = r1(1000 * s);
  o.push(`<path d="M${r1(right - 2 * m1)} ${by}h${2 * m1}M${r1(right - 2 * m1)} ${by - 5}v10M${r1(right - m1)} ${by - 3}v6M${right} ${by - 5}v10" stroke="#26221f" fill="none"/><rect x="${r1(right - 2 * m1)}" y="${by - 2}" width="${m1}" height="4" fill="#26221f"/><g font-size="10" font-weight="600" fill="#5f574f"><text x="${r1(right - 2 * m1)}" y="${by + 18}">0</text><text x="${r1(right - m1)}" y="${by + 18}">1m</text><text x="${right}" y="${by + 18}">2m</text></g>`);
  const fy = r1(y1 + 112);
  o.push(`<path d="M${left} ${fy}H${right}" stroke="#d8d2c8"/><rect x="${left}" y="${fy + 11}" width="36" height="11" fill="#fff" stroke="#26221f"/><path d="M${left + 4} ${fy + 16.5}h28" stroke="#c8102e" stroke-width="2.4" stroke-linecap="round"/><text x="${left + 46}" y="${fy + 21}" text-anchor="start" fill="#26221f" font-weight="700" font-size="12.5">샷시 교체 위치 (바깥 창)</text><text x="${right}" y="${fy + 21}" text-anchor="end" fill="#a39a8f" font-size="11">${d.top ? "치수 단위 mm · " : ""}구조 참고용이며 실제와 조금 다를 수 있습니다</text>`);
  o.push(`</svg>`);
  return o.join("\n") + "\n";
}

for (const file of process.argv.slice(2)) {
  const sp = JSON.parse(fs.readFileSync(file, "utf8"));
  const out = path.join(__dirname, "..", "photos", "floor", path.basename(file, ".json") + ".svg");
  fs.writeFileSync(out, build(sp));
  console.log("만듦:", path.relative(path.join(__dirname, ".."), out));
}
