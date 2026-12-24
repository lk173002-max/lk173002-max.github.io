// 자주 나오는 평면 틀에 치수만 넣어 설계 파일을 만들고 그림까지 그린다.
// 쓰는 법: node tools/floor_tpl.js jobs.json   (jobs.json = [{t:'A',name,title,sub,...}, ...])
//  A: 복도식 (왼쪽 긴 발코니 · 위 현관 · 방3)  top[발코니,거실,현관,침실,발코니] bot[_,안방,욕실,침실,발코니] left[거실,안방] right[침실,주방,침실]
//  B: 계단식 (위 주방 · 아래 거실+안방 · 왼쪽 현관) top[침실,주방,침실] bot[거실,안방] left[발코니,침실,현관,거실,발코니] right[발코니,침실,욕실,안방,발코니]
const fs = require('fs'), path = require('path'), cp = require('child_process');
const sum = a => a.reduce((s, v) => s + v, 0);

function mirror(s, W) {
  const sw = d => (d === 'L' ? 'R' : d === 'R' ? 'L' : d);
  const fm = { tl: 'tr', tr: 'tl', bl: 'br', br: 'bl', l: 'r', r: 'l' };
  s.rooms = s.rooms.map(r => {
    const o = r[6] ? { ...r[6] } : null;
    if (o) { if (o.f && fm[o.f]) o.f = fm[o.f]; if (o.l) o.l = [-o.l[0], o.l[1]]; }
    const n = [r[0], W - r[1] - r[3], r[2], r[3], r[4], r[5]];
    if (o) n.push(o);
    return n;
  });
  if (s.shaft) s.shaft = s.shaft.map(r => [W - r[0] - r[2], r[1], r[2], r[3]]);
  s.doors = s.doors.map(d => { const n = [W - d[0], d[1], sw(d[2]), sw(d[3]), d[4]]; if (d[5]) n.push(d[5]); return n; });
  for (const k of ['win', 'out']) s[k] = s[k].map(l => [W - l[2], l[1], W - l[0], l[3]]);
  s.entry = [W - s.entry[0], s.entry[1], sw(s.entry[2])];
  for (const k of ['top', 'bottom']) {
    const a = [...s.dims[k]]; const rest = W - sum(a); if (rest > 0) a.push(rest);
    s.dims[k] = a.reverse();
  }
  return s;
}

function vflip(s, H) {
  const sw = d => (d === 'U' ? 'D' : d === 'D' ? 'U' : d);
  const fm = { tl: 'bl', bl: 'tl', tr: 'br', br: 'tr', t: 'b', b: 't' };
  s.rooms = s.rooms.map(r => {
    const o = r[6] ? { ...r[6] } : null;
    if (o) { if (o.f && fm[o.f]) o.f = fm[o.f]; if (o.l) o.l = [o.l[0], -o.l[1]]; }
    const n = [r[0], r[1], H - r[2] - r[4], r[3], r[4], r[5]];
    if (o) n.push(o);
    return n;
  });
  if (s.shaft) s.shaft = s.shaft.map(r => [r[0], H - r[1] - r[3], r[2], r[3]]);
  s.doors = s.doors.map(d => { const n = [d[0], H - d[1], sw(d[2]), sw(d[3]), d[4]]; if (d[5]) n.push(d[5]); return n; });
  for (const k of ['win', 'out']) s[k] = s[k].map(l => [l[0], H - l[3], l[2], H - l[1]]);
  s.entry = [s.entry[0], H - s.entry[1], sw(s.entry[2])];
  const a = [...s.dims.left]; const rest = H - sum(a); if (rest > 0) a.push(rest);
  s.dims = { top: s.dims.bottom, left: a.reverse(), bottom: s.dims.top };
  return s;
}

function A(j) {
  const [bL, liv, ent, b1, bR] = j.top, [, ms, bw, b3, bR2] = j.bot, [h1, h2] = j.left, [r1, r2] = j.right;
  const H = h1 + h2, entX = bL + liv, b1X = entX + ent, bRx = b1X + b1, bathX = bL + ms, b3X = bathX + bw, bR2x = b3X + b3, yb = r1 + r2;
  const W = Math.max(bRx + bR, bR2x + (bR2 < 900 ? 0 : bR2)), two = j.baths == 2;
  const rooms = [
    ['balcony', 0, 0, bL, H, '발코니'],
    ['living', bL, 0, liv + ent, h1, '거실', { f: 'l' }],
    ['entrance', entX, 0, ent, 1300, '현관'],
    ['bed', b1X, 0, b1, r1, '침실', { f: 'tr' }],
    ['balcony', bRx, 0, bR, r1, '발코니'],
    ['kitchen', bathX, r1, bR2x - bathX, r2, two ? '주방 · 식당' : '주방', two ? { f: 't' } : { f: 't', noTable: 1 }],
    ...(bR2 < 900 ? [] : [['balcony', bR2x, r1, bR2, j.b3open ? r2 : H - r1, '발코니']]),
    ['master', bL, h1, ms, h2, '안방', { f: 'bl' }],
  ];
  const shaft = [], doors = [[b1X, r1 - 100, 'R', 'U', 800], [bathX, h1 + 100, 'L', 'D', 800], [bathX + 200, yb, 'D', 'R', 700], [b3X + 200, yb, 'D', 'R', 800], [entX + 300, 0, 'D', 'R', 900, 1]];
  if (two) {
    rooms.push(['bath', bathX, yb, bw, 1700, '욕실', { f: 'r' }], ['bath', bathX, yb + 1700, bw - 1000, H - yb - 1700, '욕실']);
    shaft.push([bathX + bw - 1000, yb + 1700, 1000, H - yb - 1700]);
    doors.push([bathX, yb + 1800, 'L', 'D', 700]);
  } else {
    rooms.push(['bath', bathX, yb, bw, H - yb - 400, '욕실', { f: 'b' }]);
    shaft.push([bathX, H - 400, bw, 400]);
  }
  rooms.push(['bed', b3X, yb, b3, H - yb, '침실', { f: 'br', c: '#ddd3c3' }]);
  const xr = bRx + bR, xr2 = bR2 < 900 ? bR2x : bR2x + bR2, nb = bR2 < 900;
  return {
    W, H, rooms, shaft, doors,
    win: [[bL, 500, bL, h1 - 500], [bL, h1 + 500, bL, H - 600], [bRx, 400, bRx, r1 - 400], ...(nb ? [] : [[bR2x, r1 + 500, bR2x, yb - 300], ...(j.b3open ? [] : [[bR2x, yb + 400, bR2x, H - 500]])])],
    out: [[0, 500, 0, h1 - 500], [0, h1 + 500, 0, H - 600], [xr, 400, xr, r1 - 400], [xr2, r1 + 500, xr2, yb - 300], [j.b3open ? bR2x : xr2, yb + 400, j.b3open ? bR2x : xr2, H - 500]],
    entry: [entX + 750, 0, 'D'],
    dims: { top: j.top, left: j.left, bottom: [bL, ms, bw, b3, bR2] },
  };
}

function B(j) {
  const [a, b, c] = j.top, [lv, ms] = j.bot, L = j.left, R = j.right;
  const l0 = L[0], l1 = l0 + L[1], l2 = l1 + L[2], l3 = l2 + L[3], H = l3 + L[4];
  const r0 = R[0], r1 = r0 + R[1], r2 = r1 + R[2];
  const xB = a + b, W = a + b + c, b1w = Math.round(c * 0.52 / 100) * 100;
  const rooms = [
    ['balcony', 0, 0, a, l0, '발코니'],
    ['kitchen', a, 0, b, l1, '주방 · 식당', { f: 't' }],
    ['balcony', xB, 0, c, r0, '발코니'],
    ['bed', 0, l0, a, L[1], '침실', { f: 'tl' }],
    ['bed', xB, r0, c, R[1], '침실', { f: 'tr', c: '#ddd3c3' }],
    ...(j.baths == 1 ? [['bath', xB, r1, c - 500, R[2], '욕실', { f: 'r' }]] : [['bath', xB, r1, b1w, R[2], '욕실'],
    ['bath', xB + b1w, r1 + 700, c - b1w, R[2] - 700, '욕실']]),
    ['entrance', 0, l1, 1500, L[2], '현관'],
    ['hall', 1500, l1, xB - 1500, Math.max(L[2], r2 - l1), ''],
    ['living', 0, l2, lv, L[3], '거실', { f: 'l' }],
    ['master', lv, r2, ms, l3 - r2, '안방', { f: 'br' }],
    ['balcony', 0, l3, W, L[4], '발코니', { f: 'l' }],
  ];
  const one = j.baths == 1, doors = [[a, l1 - 100, 'L', 'U', 800], [xB, r1 - 100, 'R', 'U', 800], [xB, r2 - 100, 'R', 'U', 700], [lv + 100, r2, 'D', 'R', 800], [0, l1 + 100, 'R', 'D', 900, 1]];
  if (!one) doors.push([xB + b1w + 300, r2, 'U', 'R', 700]);
  if (j.noA) rooms.shift();
  return {
    W, H, rooms, shaft: one ? [[W - 500, r1, 500, R[2]]] : [[xB + b1w, r1, c - b1w, 700]],
    doors,
    win: [...(j.noA ? [] : [[600, l0, a - 600, l0]]), [xB + 600, r0, W - 600, r0], [800, l3, lv - 800, l3], [lv + 800, l3, W - 800, l3]],
    out: [j.noA ? [500, l0, a - 500, l0] : [400, 0, a - 400, 0], [a + 800, 0, xB - 800, 0], [xB + 400, 0, W - 400, 0], [400, H, W - 400, H]],
    entry: [0, l1 + 550, 'R'],
    dims: { top: j.top, left: L, bottom: j.bot },
  };
}

//  C: 큰 평형 계단식 (왼쪽 현관 · 위 가운데 주방 · 방4~5) top[침실,주방,침실] bot[침실,(침실),거실,안방] left[발코니,침실,틈,현관,침실,발코니] right[발코니,침실,욕실]
function C(j) {
  const [a, b, c] = j.top, L = j.left, R = j.right, bt = j.bot, five = bt.length == 4;
  const bl = bt[0], bl2 = five ? bt[1] : 0, lv = bt[five ? 2 : 1], ms = bt[five ? 3 : 2];
  const l0 = L[0], yG = l0 + L[1], yE = yG + L[2], yR = yE + L[3], yBal = yR + L[4], H = yBal + L[5];
  const r0 = R[0], r1 = r0 + R[1], yM = r1 + R[2];
  const xB = a + b, W = a + b + c, sb = j.sideBath || 0, bw = sb ? Math.min(2800, c) : 2700, xM = bl + bl2 + lv;
  const rooms = [
    ['balcony', 0, 0, a, l0, '발코니'],
    ['kitchen', a, 0, b, yE, '주방 · 식당', { f: 't' }],
    ['balcony', xB, 0, c, r0, '발코니'],
    ['bed', 0, l0, a, L[1], '침실', { f: 'tl' }],
    ['store', 0, yG, Math.round(a * 0.6), L[2], ''],
    ['hall', Math.round(a * 0.6), yG, a - Math.round(a * 0.6), L[2], ''],
    ['bath', a, yE - 1800, 2200, 1800, '욕실'],
    ['bed', xB, r0, c - sb, R[1], '침실', { f: 'tr', c: '#ddd3c3' }],
    ...(sb ? [['bath', W - sb, r0, sb, R[1], '욕실']] : []),
    [sb ? 'store' : 'bath', W - bw, r1, bw, R[2], sb ? '드레스룸' : '욕실'],
    ['hall', xB, r1, c - bw, R[2], ''],
    ['entrance', 0, yE, 1800, L[3], '현관'],
    ['hall', 1800, yE, xB - 1800, L[3], ''],
    ['bed', 0, yR, bl, L[4], '침실', { f: 'bl' }],
    ...(five ? [['bed', bl, yR, bl2, L[4], '침실', { f: 'br' }]] : []),
    ['living', bl + bl2, yR, lv, L[4], '거실', { f: 'l' }],
    ['master', xM, yM, ms, yBal - yM, '안방', { f: 'br' }],
    ['balcony', 0, yBal, W, L[5], '발코니', { f: 'l' }],
  ];
  if (yM < yR) rooms.splice(rooms.length - 2, 0, ['hall', xB, yE, Math.max(0, xM - xB), 0, '']);
  const doors = [[a - 100, yG, 'U', 'L', 800], [a + 300, yE, 'U', 'R', 700], [xB + 200, r1, 'U', 'R', 800], [bl - 200, yR, 'D', 'L', 800], [xM + 200, yM, 'D', 'R', 900], [0, yE + 200, 'R', 'D', 900, 1]];
  if (sb) doors.push([W - sb, r0 + R[1] - 200, 'R', 'U', 700]); else doors.push([W - bw, r1 + 300, 'R', 'D', 700]);
  if (five) doors.push([bl + bl2 - 200, yR, 'D', 'L', 800]);
  const xs = five ? [[0, bl], [bl, bl + bl2], [bl + bl2, xM], [xM, W]] : [[0, bl], [bl, xM], [xM, W]];
  return {
    W, H, rooms: rooms.filter(r => r[3] > 0 && r[4] > 0), doors,
    win: [[500, l0, a - 500, l0], [xB + 500, r0, W - sb - 500, r0], ...xs.map(([x0, x1]) => [x0 + 500, yBal, x1 - 500, yBal])],
    out: [[500, 0, a - 500, 0], [a + 600, 0, xB - 600, 0], [xB + 500, 0, W - 500, 0], ...xs.map(([x0, x1]) => [x0 + 400, H, x1 - 400, H])],
    entry: [0, yE + Math.round(L[3] / 2), 'R'],
    dims: { top: j.top, left: L, bottom: bt },
  };
}

//  D: 복도식 소형 (왼쪽 현관 · 왼쪽 방 2 · 오른쪽 거실+안방) top[침실,주방,거실,발코니] bot[침실,욕실,안방,발코니] left[침실,현관,침실] right[거실,안방]
function D(j) {
  const [bW, kW, lW, balW] = j.top, [b2W, baW, mW] = j.bot, [bH, eH, b2H] = j.left, [lH, mH] = j.right;
  const H = bH + eH + b2H, xL = bW + kW, xM = b2W + baW, xB = Math.max(xL + lW, xM + mW), W = xB + balW, y2 = bH + eH, two = j.baths == 2, baH = two ? b2H : Math.min(b2H, 2300);
  const rooms = [
    ['bed', 0, 0, bW, bH, '침실', { f: 'tl' }],
    ['kitchen', bW, 0, kW, bH, '주방', { f: 't', noTable: 1 }],
    ['living', xL, 0, xB - xL, lH, '거실', { f: 't' }],
    ['entrance', 0, bH, 1300, eH, '현관'],
    ['hall', 1300, bH, xM - 1300, eH, ''],
    ['hall', bW, bH, Math.max(0, xL - bW), Math.max(0, lH - bH), ''],
    ['bed', 0, y2, b2W, b2H, '침실', { f: 'bl', c: '#ddd3c3' }],
    ['hall', b2W, y2, baW, b2H - baH, ''],
    ...(two ? [['bath', b2W, y2, baW, b2H / 2, '욕실'], ['bath', b2W, y2 + b2H / 2, baW, b2H / 2, '욕실', { f: 'b' }]] : [['bath', b2W, H - baH, baW, baH, '욕실', { f: 'b' }]]),
    ['master', xM, lH, xB - xM, H - lH, '안방', { f: 'br' }],
    ['balcony', xB, 0, balW, H - 800, '발코니'],
    ['store', xB, H - 800, balW, 800, ''],
  ].filter(r => r[3] > 0 && r[4] > 0);
  return {
    W, H, rooms,
    doors: [[bW - 100, bH, 'U', 'L', 800], [b2W - 100, y2, 'D', 'L', 800], [xM - 200, H - baH, 'D', 'L', 700], [xM, lH + 100, 'R', 'D', 800], ...(two ? [[xM, H - 300, 'L', 'U', 700]] : []), [0, bH + 200, 'R', 'D', 900, 1]],
    win: [[xB, 300, xB, lH - 300], [xB, lH + 400, xB, H - 1200]],
    out: [[0, 500, 0, bH - 500], [0, y2 + 500, 0, H - 500], [W, 300, W, lH - 300], [W, lH + 400, W, H - 1200]],
    entry: [0, bH + Math.round(eH / 2) + 100, 'R'],
    dims: { top: j.top, left: j.left, bottom: j.bot },
  };
}

const T = { A, B, C, D };
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
for (const j of jobs) {
  let s = T[j.t](j);
  const W = s.W, H = s.H; delete s.W; delete s.H;
  if (j.flip) s = vflip(s, H);
  if (j.mirror) s = mirror(s, W);
  if (j.noDims) delete s.dims; else for (const h of j.hide || []) delete s.dims[h];
  const spec = { title: j.title, sub: j.sub, ...s };
  const file = path.join(__dirname, 'floor_specs', j.name + '.json');
  fs.writeFileSync(file, JSON.stringify(spec).replace(/\],\[/g, '],\n[') + '\n');
  process.stdout.write(cp.execFileSync('node', [path.join(__dirname, 'floor_gen.js'), file]).toString());
}
