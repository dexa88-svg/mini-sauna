// Расчёт бани: размеры, раскладка паллет, 3D-детали и количество материалов. Все размеры в мм.
const C = { base: 45, clad: 40, line: 34, roof: 117, rise: 44, floor: 18, raft: 94, over: 60, stoveW: 280, stoveD: 295, stoveH: 505, guard: 30 };
const PH = ['Основание', 'Пол', 'Стены', 'Крыша', 'Мембрана', 'Обожжённая обшивка', 'Дверь', 'Кабель и отверстия', 'Утеплитель', 'Фольга', 'Вагонка и доски пола', 'Полок', 'Печь, свет, решётки'];
const VAR = {
  full: { name: 'Целые паллеты', w: 1400, d: 1550, h: 2300 },
  slim: { name: 'Тонкие паллеты', w: 1400, d: 1550, h: 2300 },
  stud: { name: 'Каркас из бруска, советую', w: 1400, d: 1550, h: 2300 },
  mini: { name: 'Компакт 110', w: 1100, d: 1550, h: 2300 },
  solid: { name: 'Строганый брус', w: 1200, d: 1550, h: 2300 }
};
const phase = (v, i) => (v === 'solid' && { 3: 'Стены из бруса и шпильки', 5: 'Уголки снаружи', 6: 'Обжиг и масло снаружи', 9: 'Утеплитель крыши', 10: 'Фольга на потолке', 11: 'Потолок и доски пола' }[i + 1]) || PH[i];
const wallT = s => s.v === 'solid' ? +s.tim : s.v === 'full' ? s.H : s.v === 'slim' ? 88 : 69;

// сколько паллет уходит на набор кусков {a: вдоль длины, b: вдоль ширины}; обрезки идут в дело
function packPallets(ps, L, P) {
  const pal = [];
  for (const p of [...ps].sort((x, y) => y.a * y.b - x.a * x.b)) {
    let ok = false;
    for (const q of pal) {
      const sh = q.find(k => k.a >= p.a - 1 && k.b + p.b <= P + 1);
      if (sh) { sh.b += p.b; ok = true; break; }
      if (q.reduce((n, k) => n + k.a, 0) + p.a <= L + 1) { q.push({ a: p.a, b: p.b }); ok = true; break; }
    }
    if (!ok) pal.push([{ a: p.a, b: p.b }]);
  }
  return pal.length;
}
// раскладка паллет на прямоугольник A × B, перебор рядов стоя / лёжа
function tile(A, B, L, P) {
  let best = null;
  const go = (y, out) => {
    if (B - y < 80) {
      const n = packPallets(out, L, P), cost = n * 100 + out.length;
      if (!best || cost < best.cost) best = { cost, out };
      return;
    }
    for (const up of [true, false]) {
      const rh = up ? L : P, tw = up ? P : L, h = Math.min(rh, B - y), row = [];
      for (let x = 0; A - x >= 80; x += tw) { const w = Math.min(tw, A - x); row.push({ x, y, w, h, up, a: up ? h : w, b: up ? w : h }); }
      go(y + rh, out.concat(row));
      if (L === P) break;
    }
  };
  if (A >= 80) go(0, []); 
  return best ? best.out : [];
}
function combo(max, L, P) {
  let b = 0;
  for (let i = 0; i * L <= max; i++) for (let j = 0; i * L + j * P <= max; j++) b = Math.max(b, i * L + j * P);
  return b || max;
}
// раскрой досок: сколько заготовок длиной S нужно
function boards(cuts, S) {
  const left = [];
  let n = 0;
  for (let c of [...cuts].sort((a, b) => b - a)) {
    while (c > S) { n++; c -= S; }
    const i = left.findIndex(l => l >= c);
    if (i >= 0) left[i] -= c + 4; else { left.push(S - c - 4); n++; }
  }
  return n;
}

function build(s) {
  const L = Math.max(s.L, s.P), P = Math.min(s.L, s.P), H = s.H, T = wallT(s), pw = s.v === 'full' || s.v === 'slim', solid = s.v === 'solid';
  const lin = solid ? 0 : C.line, ce = solid ? 0 : C.clad, gt = solid ? -12 : -48;
  const mD = s.d - 2 * ce, mW = s.w - 2 * ce;
  let D = mD, W = mW;
  if (s.fit === 'whole') { D = combo(mD, L, P); W = pw ? combo(mW - 2 * T, L, P) + 2 * T : combo(mW, L, P); }
  const tan = C.rise / W, yp = C.base + H, yf = yp + C.floor;
  const hb = s.h - C.roof - yp, hf = hb - C.rise, top = z => yp + hb - z * tan;
  const Li = D - 2 * (T + lin), Wi = W - 2 * (T + lin);
  const Hb = hb - C.line - C.floor - (T + lin) * tan, Hf = hf - C.line - C.floor + (T + lin) * tan, Ha = (Hb + Hf) / 2;
  const parts = [], cuts = { s94: [], s69: [], s44: [], tim: [], clad: [], lath: [], line: [], floor: [], slat: [] }, pcs = [];
  const add = (ph, side, mat, x, y, z, w, h, d, o) => { if (w > 1 - 1e-6 && h > .5 && d > .5) parts.push({ ph, side, mat, x: x + w / 2, y: y + h / 2, z: z + d / 2, w, h, d, ...o }); };
  // брусок стены: u вдоль стены, t вглубь от наружной плоскости каркаса
  const wb = (side, u0, u1, y0, y1, t0, t1, mat, ph, o) => {
    const du = u1 - u0, dy = y1 - y0, dt = t1 - t0;
    if (side === 'back') add(ph, side, mat, u0, y0, t0, du, dy, dt, o);
    if (side === 'front') add(ph, side, mat, u0, y0, W - t1, du, dy, dt, o);
    if (side === 'left') add(ph, side, mat, t0, y0, u0, dt, dy, du, o);
    if (side === 'right') add(ph, side, mat, D - t1, y0, u0, dt, dy, du, o);
  };
  // дощечки одной паллеты, обрезанные до a × b; put(a0,a1,b0,b1,t0,t1)
  const pallet = (a, b, slim, put) => {
    const c = (a0, a1, b0, b1, t0, t1) => { a1 = Math.min(a1, a); b1 = Math.min(b1, b); if (a1 - a0 > 8 && b1 - b0 > 8) put(a0, a1, b0, b1, t0, t1); };
    const k = P / 800, dk = [[0, 145], [186, 286], [327, 472], [514, 614], [655, 800]], bl = [[0, 100], [327, 472], [700, 800]], st = [0, L / 2 - 72, L - 145];
    dk.forEach(q => c(0, L, q[0] * k, q[1] * k, 0, 22));
    st.forEach(q => c(q, q + 145, 0, P, 22, 44));
    if (slim) return;
    st.forEach(q => bl.forEach(r => c(q, q + 145, r[0] * k, r[1] * k, 44, H - 22)));
    bl.forEach(r => c(0, L, r[0] * k, r[1] * k, H - 22, H));
  };
  // 1. основание
  const n1 = Math.ceil(D / 750) + 1, n2 = Math.ceil(W / 750) + 1;
  for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) add(1, '', 'stone', i * (D - 300) / (n1 - 1), 0, j * (W - 300) / (n2 - 1), 300, C.base, 300);
  for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) add(1, '', 'epdm', i * (D - 300) / (n1 - 1), C.base - 3, j * (W - 300) / (n2 - 1), 300, 3, 300);
  add(1, '', 'gravel', -150, -10, -ce - 75 - 40, D + 300, 22, ce + 105);
  // 2. пол
  const fl = tile(D, W, L, P);
  fl.forEach(p => { pcs.push(p); pallet(p.a, p.b, false, (a0, a1, b0, b1, t0, t1) => p.up ? add(2, 'floor', 'pal', p.x + b0, yp - t1, p.y + a0, b1 - b0, t1 - t0, a1 - a0) : add(2, 'floor', 'pal', p.x + a0, yp - t1, p.y + b0, a1 - a0, t1 - t0, b1 - b0)); });
  // проём двери: у правого края передней стены
  const glass = s.door === 'glass', dw = glass ? 710 : 620, want = glass ? 1910 : 1820;
  const d1 = D - T - lin - 10, d0 = d1 - dw, dh = Math.min(want, hf - 69), doorOk = want <= hf - 69;
  const seg = [[0, d0], [d1, D]];
  // 3. стены
  const post = (side, u, t0, t1, w, h) => { wb(side, u, u + w, yp, yp + h, t0, t1, 'stud', 3); cuts[t1 - t0 > 50 || w > 50 ? 's69' : 's44'].push(h); };
  let nLog = 0, nRod = 0;
  if (solid) {
    const log = (side, u0, u1, y, h) => { if (u1 - u0 < 60) return; wb(side, u0, u1, y, y + h - 1.5, 0, T, 'stud', 3); cuts.tim.push(u1 - u0); nLog++; };
    for (let i = 0, y = yp; y < yp + hb - 8; i++, y += 44) {
      const h = Math.min(44, yp + hb - y), e = i % 2 ? T : 0;
      if (y >= yp + hf - 8) break;
      log('back', e, D - e, y, Math.min(h, yp + hf - y));
      for (const side of ['left', 'right']) log(side, T - e, W - T + e, y, Math.min(h, yp + hf - y));
      const fh = Math.min(h, yp + hf - y);
      if (y < yp + dh + 69) { log('front', e, d0 - 44, y, fh); log('front', d1 + 44, D - e, y, fh); } else log('front', e, D - e, y, fh);
    }
    nRod = 8;
    for (const [x, z] of [[T / 2, T / 2], [D - T / 2, T / 2], [T / 2, W - T / 2], [D - T / 2, W - T / 2], [D / 2, T / 2], [T / 2, W / 2], [D - T / 2, W / 2], [d0 - 90, W - T / 2]]) {
      const yt = yp + hf;
      add(3, z > W - T ? 'front' : '', 'steel', x - 6, yp, z - 6, 12, yt - yp + 14, 12); add(3, z > W - T ? 'front' : '', 'steel', x - 20, yt, z - 20, 40, 8, 40);
    }
  } else if (pw) {
    const wall = (side, u0, u1) => tile(u1 - u0, hf, L, P).forEach(p => {
      pcs.push(p);
      pallet(p.a, p.b, s.v === 'slim', (a0, a1, b0, b1, t0, t1) => p.up ? wb(side, u0 + p.x + b0, u0 + p.x + b1, yp + p.y + a0, yp + p.y + a1, t0, t1, 'pal', 3) : wb(side, u0 + p.x + a0, u0 + p.x + a1, yp + p.y + b0, yp + p.y + b1, t0, t1, 'pal', 3));
    });
    wall('back', 0, D); wall('left', T, W - T); wall('right', T, W - T); seg.forEach(q => wall('front', q[0], q[1]));
    if (s.v === 'slim') for (const [side, u0, u1] of [['back', 0, D], ['left', T, W - T], ['right', T, W - T], ['front', 0, d0], ['front', d1, D]]) {
      const n = Math.max(1, Math.ceil((u1 - u0 - 44) / 420));
      if (u1 - u0 > 90) for (let i = 0; i <= n; i++) post(side, u0 + i * (u1 - u0 - 44) / n, 44, 88, 44, hf);
    }
      } else {
    for (const [side, u0, u1] of [['back', 0, D], ['front', 0, D], ['left', T, W - T], ['right', T, W - T]]) {
      const hs = hf, sl = side === 'left' || side === 'right', n = Math.ceil((u1 - u0 - 44) / 420);
      if (side === 'front') seg.forEach(q => { wb(side, q[0], q[1], yp, yp + 44, 0, 69, 'stud', 3); cuts.s69.push(q[1] - q[0]); });
      else { wb(side, u0, u1, yp, yp + 44, 0, 69, 'stud', 3); cuts.s69.push(u1 - u0); }
      wb(side, u0, u1, yp + hs - 44, yp + hs, 0, 69, 'stud', 3);
      cuts.s69.push(u1 - u0);
      for (let i = 0; i <= n; i++) {
        const u = u0 + i * (u1 - u0 - 44) / n;
        if (side === 'front' && u > d0 - 88 && u < d1 + 44 && i < n) continue;
        const e = yp + hs - 44;
        wb(side, u, u + 44, yp + 44, e, 0, 69, 'stud', 3); cuts.s69.push(e - yp - 44);
      }
    }
  }
  // все стены одной высоты; уклон даёт один брусок на задней стене у сарая
  wb('back', 0, D, yp + hf, yp + hb, 0, 44, 'stud', 4); cuts.s44.push(D);
  const jt = pw || solid ? T : 69;
  for (const u of [d0 - 44, d1]) { wb('front', u, u + 44, yp, yp + hf - (pw || solid ? 0 : 44), pw ? -.5 : 0, jt, 'stud', 3); cuts.s69.push(hf); if (s.v === 'full') cuts.s69.push(hf); }
  wb('front', d0, d1, yp + dh, yp + dh + 69, 0, jt, 'stud', 3); cuts.s69.push(dw, dw);
  if (pw && hf - dh > 80) { wb('front', d0, d1, yp + hf - 44, yp + hf, 0, jt, 'stud', 3); cuts.s69.push(dw); }
  // закладные под печь на двух возможных стенах: у двери и на боковой
  const mounts = [['front', T + lin, d0 - 44], ['left', W - T - lin - 700, W - T - lin]], mh = [C.floor + 250, C.floor + 600];
  // вставки режутся между стойками, а не идут сквозь них
  const gaps = (side, u0, u1) => {
    let p;
    if (pw && s.v !== 'slim') { const um = (u0 + u1) / 2; return [[u0, um - 22], [um + 22, u1]]; }
    const [a, z] = side === 'front' ? (pw ? [0, d0] : [0, D]) : [T, W - T], n = pw ? Math.max(1, Math.ceil((z - a - 44) / 420)) : Math.ceil((z - a - 44) / 420);
    p = Array.from({ length: n + 1 }, (_, i) => a + i * (z - a - 44) / n);
    if (side === 'front') p = [...p.filter(u => u < d0 - 88), d0 - 44];
    return p.slice(1).map((q, i) => [p[i] + 44, q]).filter(([x, y]) => y - x > 60 && Math.min(y, u1) - Math.max(x, u0) > 100);
  };
  if (!solid) for (const [side, u0, u1] of mounts) for (const [x, y] of gaps(side, u0, u1)) for (const h of mh) { wb(side, x, y, yp + h - 35, yp + h + 34, T - 44, T, 'brace', 3); cuts.s69.push(y - x); wb(side, x, y, yp + h - 24, yp + h + 24, T + 1.5, T + 22, 'brace', 11); cuts.lath.push(y - x); }
  // 4. крыша: координаты местные, от задней верхней кромки, наклон 3°
  const rz = -C.clad, rl = W + 2 * C.clad + C.over, x0 = -C.clad, xl = D + 2 * C.clad, nr = Math.ceil(D / 480);
  for (let i = 0; i <= nr; i++) { add(4, 'roof', 'stud', i * (D - 44) / nr, 0, rz, 44, C.raft, rl, { r: 1 }); cuts.s94.push(rl); }
  add(4, 'roof', 'ply', x0, C.raft, rz, xl, 18, rl, { r: 1 }); add(4, 'roof', 'epdm', x0 - 4, C.raft + 18, rz - 4, xl + 8, 3, rl + 8, { r: 1 });
  add(4, 'roof', 'steel', x0 - 6, C.raft - 12, rz + rl, xl + 12, 34, 6, { r: 1 });
  for (const x of [x0 - 6, x0 + xl]) add(4, 'roof', 'steel', x, C.raft - 12, rz, 6, 34, rl, { r: 1 });
  add(4, 'roof', 'lead', x0 - 20, C.raft + 21, -115, xl + 40, 4, 260, { r: 1 });
  add(4, '', 'lead', x0 - 20, yp + hb + C.raft + 15, -117, xl + 40, 160, 4);
  // 5. мембрана и 6. обшивка
  const bw = 144, ex = 119, y5 = 70;
  const skin = (side, u0, u1, y0, yt) => wb(side, u0, u1, y0, yt, -4, -1, 'memb', 5);
  if (!solid) { skin('back', 0, D, y5, yp + hb); skin('left', 0, W, y5, yp + hf); skin('right', 0, W, y5, yp + hf);
  seg.forEach(q => skin('front', q[0], q[1], y5, yp + hf)); skin('front', d0, d1, yp + dh, yp + hf); skin('front', d0, d1, y5, yp); }
  let cladA = 0;
  const plank = (side, u0, u1, y, h) => { if (u1 - u0 < 30) return; wb(side, u0, u1, y, y + h - 3, -36, -14, 'char', 6); cuts.clad.push(u1 - u0); cladA += (u1 - u0) * h / 1e6; };
  if (solid) {
    for (const x of [-22, D - 22]) for (const [z, yt] of [[-22, yp + hb], [W - 22, yp + hf]]) { add(5, z > 0 ? 'front' : 'back', 'char2', x, yp, z, 44, yt - yp, 44); cuts.s44.push(yt - yp); }
    const soot = (side, u0, u1, y, y1) => wb(side, u0, u1, y, y1, -3, -.5, 'char', 6);
    soot('back', 0, D, yp, yp + hb); soot('left', 0, W, yp, yp + hf); soot('right', 0, W, yp, yp + hf); seg.forEach(q => soot('front', q[0], q[1], yp, yp + hf)); soot('front', d0, d1, yp + dh, yp + hf);
  } else for (const side of ['back', 'left', 'right', 'front']) {
    const sl = side === 'left' || side === 'right', ym = side === 'back' ? yp + hb : yp + hf, e = C.clad;
    for (let y = y5; y < ym - 20; y += ex) {
      const h = Math.min(ex, ym - y);
      if (sl) plank(side, 0, W, y, h);
      else if (side === 'front' && y + h > yp + 20 && y < yp + dh - 10) { plank(side, 0, d0, y, h); plank(side, d1, D, y, h); if (y + h > yp + dh + 12) plank(side, d0, d1, yp + dh, y + h - yp - dh); }
      else plank(side, 0, D, y, h);
    }
    if (side === 'back' || side === 'front') for (const x of [-e, D]) { add(6, side, 'char2', x, y5, side === 'back' ? -e : W, e, ym - y5, e); cuts.s44.push(ym - y5); }
  }
  // доска под крышей по бокам: прямая, прибита с уклоном и закрывает клиновидный зазор
  for (const side of ['left', 'right']) { const y = top(W / 2) - 70; wb(side, -ce, W + ce, y - 70, y + 70, solid ? -22 : -54, solid ? -4 : -36, 'char2', 6, { rx: 1 }); (solid ? cuts.floor : cuts.clad).push(W + 2 * ce); }
  // 7. дверь
  const doorY = yp + 8, dH = dh - 16;
  if (glass) {
    wb('front', d0 + 6, d1 - 6, doorY, doorY + dH, 10, 18, 'glass', 7);
    for (const u of [d0, d1 - 40]) wb('front', u, u + 40, yp, yp + dh, -10, 45, 'pine', 7);
    wb('front', d0, d1, yp + dh - 40, yp + dh, -10, 45, 'pine', 7);
  } else {
    const n = Math.round((dw - 10) / 88), w = (dw - 10) / n;
    for (let i = 0; i < n; i++) { wb('front', d0 + 5 + i * w, d0 + 5 + (i + 1) * w - 3, doorY, doorY + dH, -22, -8, 'pine', 7); cuts.line.push(dH, dH); }
    for (const y of [.12, .5, .84]) wb('front', d0 + 30, d1 - 30, doorY + dH * y, doorY + dH * y + 90, -34, -22, 'pine2', 7);
    cuts.s44.push(dH, dH, dw, dw, dw); 
    for (const y of [.14, .86]) wb('front', d1 - 290, d1 + 60, doorY + dH * y, doorY + dH * y + 36, -42, -35, 'steel', 7);
  }
  wb('front', d0 + 50, d0 + 80, yp + dh * .48, yp + dh * .48 + 260, -78, -48, 'pine2', 7);
  // 8. кабель и отверстия
  const hx = (T + lin + d0) / 2, cy = yf + 150;
  add(8, 'left', 'cable', -1500, 4, W * .62, 1500 - ce - 12, 22, 22); add(8, 'left', 'cable', -ce - 24, 4, W * .62, 22, 420, 22);
  add(8, 'left', 'box', -ce - 62, 400, W * .62 - 60, 62, 150, 140);
  const ventY = yf + 600, vz = T + lin + 160;
  wb('front', hx - 55, hx + 55, yf + 60, yf + 170, -44, T + 40, 'hole', 8); wb('right', vz - 55, vz + 55, ventY - 55, ventY + 55, -44, T + 40, 'hole', 8);
  // 9. утеплитель
  const [i0, i1] = solid ? [0, 0] : s.v === 'full' ? [46, H - 24] : s.v === 'slim' ? [24, 86] : [3, 66];
  let insA = 0;
  const ins = (side, u0, u1, y0, y1) => { if (!solid && u1 - u0 > 60 && y1 - y0 > 40) { wb(side, u0 + 2, u1 - 2, y0 + 2, y1 - 2, i0, i1, 'wool', 9); insA += (u1 - u0) * (y1 - y0) / 1e6; } };
  ins('back', 0, D, yp, yp + hb); ins('left', T, W - T, yp, yp + hf); ins('right', T, W - T, yp, yp + hf); seg.forEach(q => ins('front', q[0], q[1], yp, yp + hf)); ins('front', d0, d1, yp + dh + 69, yp + hf);
  add(9, 'roof', 'wool', 0, 2, 0, D, 80, W, { r: 1 });
  const roofA = D * W / 1e6, floorA = roofA, doorA = glass ? 0 : dw * dh / 1e6;
  // 10. фольга
  const inn = (side, ph, mat, t0, t1) => {
    wb(side, T, (side === 'back' || side === 'front' ? D : W) - T, yp, yp + (side === 'back' ? hb : hf) - 2, t0, t1, mat, ph);
  };
  if (!solid) { inn('back', 10, 'foil', T, T + 1.5); inn('left', 10, 'foil', T, T + 1.5); inn('right', 10, 'foil', T, T + 1.5);
  wb('front', T, d0, yp, yp + hf, T, T + 1.5, 'foil', 10); wb('front', d0, d1, yp + dh, yp + hf, T, T + 1.5, 'foil', 10); }
  add(10, 'roof', 'foil', T, -3, T, D - 2 * T, 2, W - 2 * T, { r: 1 });
  const foilA = ((solid ? 0 : 2 * (D - 2 * T + W - 2 * T) * (hf + hb) / 2) + (D - 2 * T) * (W - 2 * T)) / 1e6;
  // 11. рейка, вагонка, доски пола
  const a = T + 1.5, b = T + 22, c = T + lin;
  const panel = (side, u0, u1, y0, h) => {
    const m = Math.max(2, Math.round(h / 550) + 1);
    for (let i = 0; i < m; i++) { const y = y0 + 10 + i * (h - 68) / (m - 1); wb(side, u0, u1, y, y + 48, a, b, 'lath', 11); cuts.lath.push(u1 - u0); }
    const n = Math.max(1, Math.ceil((u1 - u0) / 88)), w = (u1 - u0) / n;
    for (let i = 0; i < n; i++) { wb(side, u0 + i * w, u0 + (i + 1) * w - 3, y0, y0 + h, b, c, 'pine', 11); cuts.line.push(h); }
  };
  if (!solid) { panel('back', c, D - c, yf, hb - 18 - 34); panel('left', c, W - c, yf, hf - 18 - 34); panel('right', c, W - c, yf, hf - 18 - 34);
  panel('front', c, d0, yf, hf - 52); if (hf - dh > 110) panel('front', d0, d1, yp + dh, hf - dh - 34); }
  const nc = Math.ceil(Li / 88);
  for (let i = 0; i < nc; i++) { add(11, 'roof', 'pine', c + i * Li / nc, -34, c, Li / nc - 3, 12, Wi, { r: 1 }); cuts.line.push(Wi); }
  for (let i = 0; i < 3; i++) { add(11, 'roof', 'lath', c, -22, c + 20 + i * (Wi - 90) / 2, Li, 20, 48, { r: 1 }); cuts.lath.push(Li); }
  const nf = Math.ceil(Wi / 147);
  for (let i = 0; i < nf; i++) { add(11, 'floor', 'pine2', T, yp, T + i * (W - 2 * T) / nf, D - 2 * T, 18, (W - 2 * T) / nf - 4); cuts.floor.push(D - 2 * T); }
  // 12. полок
  const bd = Wi < 1000 ? 450 : 500, by = yf + 800, ns = Math.floor((bd + 12) / 92), g = (bd - ns * 80) / (ns - 1);
  for (let i = 0; i < ns; i++) { add(12, '', 'aspen', c, by - 22, c + i * (80 + g), Li, 22, 80); cuts.slat.push(Li); }
  for (const z of [c, c + bd - 44]) { add(12, '', 'stud', c, by - 91, z, Li, 69, 44); cuts.s69.push(Li); }
  for (const x of [c, D / 2 - 22, D - c - 44]) { add(12, '', 'stud', x, yf, c + bd - 88, 44, by - 91 - yf, 44); cuts.s69.push(by - 91 - yf); }
  for (const y of [260, 380]) { add(12, '', 'aspen', c, by + y, c + 24, Li, 80, 22); cuts.slat.push(Li); }
  // ступенька-табурет, задвигается под полок
  for (let i = 0; i < 3; i++) { add(12, '', 'aspen', D - c - 480, yf + 378, c + bd - 200 + i * 92, 440, 22, 80); cuts.slat.push(440); }
  for (const x of [D - c - 470, D - c - 94]) for (const z of [c + bd - 196, c + bd + 20]) { add(12, '', 'stud', x, yf, z, 44, 378, 44); cuts.s44.push(378); }
  // 13. печь, свет, решётки
  const sz = W - c - C.guard - C.stoveD, room = d0 - (T + lin) - C.stoveW, sx = T + lin + (room >= 240 ? room / 2 : Math.max(0, Math.min(120, room - 20)));
  add(13, '', 'stove', sx, cy, sz, C.stoveW, C.stoveH - 60, C.stoveD); add(13, '', 'stove2', sx + 30, cy + 60, sz - 4, C.stoveW - 60, 120, 6);
  for (let i = 0; i < 15; i++) add(13, '', 'rock', sx + 8 + (i % 5) * 53, cy + C.stoveH - 66 + (i * 7 % 4) * 5, sz + 10 + Math.floor(i / 5) * 92, 48, 48, 78, { ry: i });
  for (const y of [260, 480]) add(13, '', 'aspen', sx - 40, cy + y - 60, sz - 28, C.stoveW + 80, 60, 20);
  add(13, '', 'stone', sx + C.stoveW / 2 - 150, yf, W - c - 300, 300, 12, 300);
  add(13, '', 'led', c, by - 36, c + bd - 14, Li, 10, 10); add(13, '', 'led', c, by + 235, c + 6, Li, 10, 10);
  wb('right', vz - 70, vz + 70, ventY - 63, ventY + 63, c, c + 16, 'pine2', 13); wb('front', hx - 80, hx + 80, yf + 40, yf + 200, gt, gt + 8, 'steel', 13); wb('right', vz - 80, vz + 80, ventY - 80, ventY + 80, gt, gt + 8, 'steel', 13);

  // печь и электричество
  const vol = Li * Wi * Ha / 1e9, eff = vol * (solid ? 1.5 : 1) + (glass ? 1.31 * 1.2 : 0), stove = eff < 2 ? 'BC23' : 'BC35', kw = eff < 2 ? 2.3 : 3.5;
  const amp = kw * 1000 / 230, drop = 2 * s.cable * .0175 * amp / 2.5 / 230 * 100;
  const pass = Wi - bd - C.stoveD - C.guard, seat = Li / 2, stoveRoom = d0 - c - C.stoveW;
  const warn = [];
  if (Li < 1000) warn.push(['bad', `Полок всего ${Math.round(Li / 10)} см: двое не сядут рядом (нужно от 100 см).`]);
  else if (Li < 1100) warn.push(['mid', `На человека ${Math.round(seat / 10)} см полка: двое сидят плотно.`]);
  if (pass < 100) warn.push(['bad', pass > 0 ? `Между полком и ограждением печи всего ${Math.round(pass / 10)} см: ногам слишком близко к печи.` : 'Печь напротив полка не помещается.']);
  else if (pass < 200) warn.push(['mid', `Между полком и ограждением печи ${Math.round(pass / 10)} см: проходить боком, ограждение обязательно.`]);
  if (stoveRoom < 60) warn.push(['bad', 'Печь не помещается рядом с дверью.']);
  else if (stoveRoom < 140) warn.push(['mid', 'У стены с дверью печь не встаёт с отступом 12 см от угла: вешайте на боковую стену.']);
  if (Hf < 1700) warn.push(['bad', `Высота внутри ${Math.round(Hf / 10)} см, а печи нужно минимум 170 см.`]);
  if (!doorOk) warn.push([glass ? 'bad' : 'mid', glass ? `Стеклянная дверь 69 × 189 не влезает по высоте: не хватает ${Math.ceil((want - hf + 69) / 10)} см. Поднимите высоту или возьмите самодельную.` : `Проём двери получается ${Math.round(dh / 10)} см высотой.`]);
  if (eff > 4.5) warn.push(['bad', (solid ? 'Для бруса без утепления Harvia считает объём × 1,5, и выходит больше 4,5 м³: печь 3,5 кВт не справится. Уменьшите баню.' : 'Объём больше 4,5 м³: печь 3,5 кВт не справится.')]);
  const verdict = warn.some(w => w[0] === 'bad') ? 'bad' : warn.length ? 'mid' : 'ok';

  // зеркалим по длине: дверь слева, печь, кабель и приток справа, вытяжка слева
  for (const p of parts) p.x = D - p.x;
  // паллеты
  const nPal = packPallets(pcs, L, P), nClad = s.clad === 'pallet' && !solid ? Math.ceil(cladA / (.6 * L * P / 1e6)) : 0;
  // покупки
  const n = (k, S) => boards(cuts[k], S), up = Math.ceil, hb_ = 'https://www.hornbach.nl/p/', items = [];
  const it = (ph, cat, name, qty, unit, price, shop, url, note = '') => { if (qty > 0) items.push({ ph, cat, name, qty, unit, price, shop, url, note, sum: qty * price }); };
  const H_ = 'Hornbach', A_ = 'Azalp';
  it(1, 'Основание', 'Плитка бетонная 30 × 30 × 4,5 см', n1 * n2 + 1, 'шт', 1.15, H_, hb_ + 'excluton-betontegel-met-facet-grijs-30-x-30-x-4-5-cm/8114780/', 'Плюс одна под печь. Только в магазине.');
  it(3, 'Дерево', 'Брусок строганый 44 × 69 × 2400', n('s69', 2400), 'шт', 4.3, H_, hb_ + 'konsta-vuren-balk-geschaafd-44-x-69-x-ca-2400-mm/5185888/', pw || solid ? 'Стойки двери, обвязка, опоры полка' + (solid ? '.' : ', закладные под печь.') : 'Каркас стен, дверь, опоры полка, закладные под печь.');
  it(3, 'Дерево', 'Брусок строганый 44 × 44 × 2400', n('s44', 2400), 'шт', 3.55, H_, hb_ + 'konsta-vuren-balk-geschaafd-44-x-44-x-ca-2400-mm/5185884/', 'Углы обшивки, рама двери, ступенька' + (s.v === 'slim' ? ', стойки к паллетам.' : '.'));
  if (solid) {
    const tu = { 44: ['44-x-44-x-ca-2400-mm/5185884/', 3.55], 69: ['44-x-69-x-ca-2400-mm/5185888/', 4.3], 94: ['44-x-94-x-ca-2400-mm/5185894/', 6.4] }[T];
    it(3, 'Дерево', `Брус стен строганый 44 × ${T} × 2400`, n('tim', 2400), 'шт', tu[1], H_, hb_ + 'konsta-vuren-balk-geschaafd-' + tu[0], `Стена толщиной ${T / 10} см, ряд высотой 4,4 см. Выбирайте прямые и сухие.`);
    it(3, 'Крепёж', 'Шпилька M10, 2 м', nRod * 2, 'шт', 3.6, H_, hb_ + 'dresselhaus-draadeind-m10x2-m-din-976-galv-verzinkt/7420219/', 'По две на высоту, соединить длинной гайкой или нарастить гайками. Только онлайн.');
    it(3, 'Крепёж', 'Гайка M10, 100 шт', 1, 'пач.', 6, H_, hb_ + 'reyher-zeskantmoer-m10-din-934-galv-verzinkt-100-stuks/10316867/');
    it(3, 'Крепёж', 'Шайба широкая 10,5 × 30, 100 шт', 1, 'пач.', 6.35, H_, hb_ + 'reyher-carrosseriering-o10-5x30-mm-galv-verzinkt-100-stuks/10317074/');
    const metres = cuts.tim.reduce((a, b) => a + b, 0) / 1000;
    it(3, 'Тепло', 'Уплотнительная лента Soudaband BG1 15/3-7, 8 м', up(metres / 8), 'рул.', 6.45, H_, hb_ + 'soudal-soudaband-bg1-15-3-7/12731243/', 'Между рядами с наружной стороны, чтобы не дуло. Внутрь клей и ленту не ставить.');
  }
  it(1, 'Стык с сараем', 'Полоса EPDM 0,30 × 20 м', 1, 'рул.', 37.9, H_, hb_ + 'premiumfol-epdm-0-5mm-0-30-x-20-meter/6851138/', 'Отсечка на плитках под паллетами и фартук по низу задней стены.');
  it(1, 'Стык с сараем', 'Пропитка для кирпича Bostik A505, паропроницаемая, 5 л', 1, 'шт', 34.35, H_, hb_ + 'bostik-tec-a505-gevel-impregneermiddel-5-l/10724891/');
  it(4, 'Стык с сараем', 'Заменитель свинца Fast Flash 0,28 × 5 м', 1, 'рул.', 95.8, H_, hb_ + 'premiumfol-fast-flash-loodvervanger-0-28-x-5-m/6851139/', 'Фартук от кирпича на крышу. Остаток большой: если продают метрами, возьмите 2 м.');
  it(4, 'Крыша', 'Стропила 44 × 94 × 2400', n('s94', 2400), 'шт', 6.4, H_, hb_ + 'konsta-vuren-balk-geschaafd-44-x-94-x-ca-2400-mm/5185894/');
  it(4, 'Крыша', 'Фанера underlayment 18 мм, 244 × 122', up(xl * rl / 1e6 / 2.5), 'лист', 53.5, H_, hb_ + 'stabiofloor-underlayment-tong-groef-244x122-cm-18-mm/12630362/', 'Только снаружи, под кровлю.');
  it(4, 'Крыша', 'EPDM 1,2 мм, рулон 3,5 м шириной', up((Math.min(xl, rl) + 150) / 100) / 10, 'пог. м', 47.08, H_, hb_ + 'premiumfol-epdm-1-20mm-dakbedekking-breedte-350cm-van-de-rol/10469419/', 'Одно полотно без швов. Клей спросите к этой же плёнке.');
  it(4, 'Крыша', 'Клей для EPDM, 1 л', 1, 'шт', 19.95, H_, hb_ + 'premiumfol-epdm-bonding-adhesive-1-liter/12218370/');
  it(4, 'Крыша', 'Кромка алюминиевая 35 × 35, 2,5 м', up((xl + 2 * rl) / 2500), 'шт', 7.8, H_, hb_ + 'daktrim-aluminium-35-x-35-mm-lengte-2500-mm/5578647/');
  if (!solid) it(5, 'Наружные стены', 'Мембрана паропроницаемая Miofol 125G, 1,5 × 25 м', 1, 'рул.', 60.95, H_, hb_ + 'miofol-125g-waterkerende-dampdoorlatende-folie-1-5x25m/7049802/');
  if (!solid && s.clad === 'buy') it(6, 'Наружные стены', 'Доска еловая без пропитки 18 × 144 × 3600', n('clad', 3600), 'шт', 11.88, H_, hb_ + 'konsta-vuren-plank-geschaafd-18-x-144-x-ca-3600-mm/5185872/', 'Продаётся как внутренняя: снаружи её защищают обжиг и масло.');
  it(6, 'Наружные стены', 'Горелка CFH CW3300', 1, 'шт', 29.95, H_, hb_ + 'cfh-onkruidbrander-cw3300-inclusief-opzetstuk/10206624/', 'Баллон докупается отдельно.');
  it(6, 'Наружные стены', 'Льняное масло варёное, 1 л', 1, 'шт', 8.95, H_, hb_ + 'bleko-gekookte-lijnolie-1-l/4139243/', 'Промасленные тряпки сушите расправленными на улице: в комке они самовозгораются.');
  if (glass) it(7, 'Дверь', 'Дверь стеклянная Sawo Mica 69 × 189', 1, 'шт', 441.1, 'BouwJeEigenSauna', 'https://www.bouwjeeigensauna.com/products/saunadeur-mica-diverse-kleuren-glas');
  else it(7, 'Дверь', 'Петля накладная 300 мм', 2, 'шт', 2.6, H_, hb_ + 'kruisheng-300-mm-verzinkt/5506119/', 'Само полотно собирается из бруска, ваты и вагонки.');
  const wall = insA + doorA;
  if (s.v === 'full' ) it(9, 'Тепло', 'Каменная вата Rockwool 80 мм, пачка 4,32 м²', up((wall + roofA) * 1.05 / 4.32), 'пач.', 40.39, H_, hb_ + 'rockwool-steenwol-vario-next-dakplaat-1200-x-600-x-80-mm-rd-2-10/12740787/', 'Стены и крыша.');
  if (s.v === 'slim') { it(9, 'Тепло', 'Каменная вата Rockwool 50 мм, пачка 8,64 м²', up(wall * 1.05 / 8.64), 'пач.', 53.14, H_, hb_ + 'rockwool-steenwol-rocksono-base-next-1200-x-600-x-50-mm-rd-1-35/12740783/', 'Стены.'); it(9, 'Тепло', 'Каменная вата Rockwool 80 мм, пачка 4,32 м²', up(roofA * 1.05 / 4.32), 'пач.', 40.39, H_, hb_ + 'rockwool-steenwol-vario-next-dakplaat-1200-x-600-x-80-mm-rd-2-10/12740787/', 'Крыша.'); }
  if (!pw) it(9, 'Тепло', 'Стекловата Isover Rollisol 80 мм, рулон 5,4 м²', up((wall + roofA) * 1.05 / 5.4), 'рул.', 38.15, H_, hb_ + 'isover-rollisol-plus-glaswol-isolatiedeken-rd-2-00-9000x600x80-mm/5995839/', 'Мягкая, поджимается в брусок 69 мм. Бумажную облицовку снимите: рядом печь.');
  it(10, 'Тепло', 'Фольга для сауны, рулон 30 м²', up(foilA * 1.1 / 30), 'рул.', 69.48, A_, 'https://www.azalp.nl/azalp-dampscherm-aluminiumfolie-rol-30-m2.htm');
  it(10, 'Тепло', 'Скотч алюминиевый 50 мм × 50 м', 1, 'шт', 4.15, H_, hb_ + 'maclean-aluminium-tape-50-m-x-50-mm/4111574/', 'Температура на странице не указана: у печи лучше взять скотч для дымоходов.');
  it(11, 'Внутри', 'Рейка 22 × 48 × 3600', n('lath', 3600), 'шт', 2.3, H_, hb_ + 'konsta-vuren-panlat-ruw-22-x-48-x-3600-mm/5185383/', solid ? '' : 'В том числе подкладки под крепление печи.');
  it(11, 'Внутри', 'Вагонка еловая 12 × 88 × 2100, пачка 10 шт', up(n('line', 2100) / 10), 'пач.', 36.91, H_, hb_ + 'konsta-schroten-vuren-d-x-b-x-l-12-x-88-x-2100-mm-10-stuks/5140402/', 'Отберите доски без смоляных сучков для стены за спиной.');
  it(11, 'Внутри', 'Доска пола 18 × 144 × 3600', n('floor', 3600), 'шт', 11.88, H_, hb_ + 'konsta-vuren-plank-geschaafd-18-x-144-x-ca-3600-mm/5185872/');
  it(12, 'Внутри', 'Планка осиновая для полка 80 × 22 × 2400', n('slat', 2400), 'шт', 19.85, 'BouwJeEigenSauna', 'https://www.bouwjeeigensauna.com/products/banklat-espen-80x22mm', 'Цена на сайте одна на все длины: проверьте в корзине. Срок 2–5 недель.');
  it(13, 'Печь и свет', stove === 'BC23' ? 'Печь Harvia Vega Compact BC23, 2,3 кВт' : 'Печь Harvia Vega Compact BC35, 3,5 кВт', 1, 'шт', stove === 'BC23' ? 307 : 294.49, stove === 'BC23' ? 'eSaunashop' : A_, stove === 'BC23' ? 'https://www.esaunashop.de/harvia-vega-compact-bc23-mit-steuergerate' : 'https://www.azalp.nl/harvia-vega-compact-saunakachel-bc35.htm', 'Управление встроено. Версия с буквой E дешевле, но без пульта не работает.');
  it(13, 'Печь и свет', 'Камни Harvia, 20 кг (до 10 см)', 1, 'шт', 26.49, A_, 'https://www.azalp.nl/harvia-sauna-stenen-20-kg-o-tot-10-cm/', 'Печи нужно около 12 кг.');
  it(13, 'Печь и свет', 'LED-лента до 100 °C, 24 В, IP67', 5, 'м', 12.95, 'Ampul', 'https://ampul.eu/en/led-strips/6690-led-strip-up-to-100c-24-v-dc-6w-m-ip67-suitable-for-sauna', 'Минимум 5 м. Цена пересчитана с НДС 21 %.');
  it(13, 'Печь и свет', 'Блок питания 24 В, 60 Вт', 1, 'шт', 42.95, H_, hb_ + 'paulmann-maxled-transformator-230v-24v-60w-wit/10309938/', 'Ставится в доме, до сауны идёт только 24 В.');
  it(13, 'Вентиляция', 'Заслонка деревянная 140 × 125', 2, 'шт', 19, A_, 'https://www.azalp.nl/hot-orange-ventilatie-140x125x16-mm-125-140/');
  it(13, 'Вентиляция', 'Решётка алюминиевая наружная 160 × 160', 2, 'шт', 3.15, H_, hb_ + 'rotheigner-schoepenrooster-aluminium-160-x-160-mm/4152702/');
  if (s.el === 'cable') it(8, 'Электрика', 'Кабель для земли XMvK-as 3 × 2,5, 10 м', 1, 'рул.', 34.4, H_, hb_ + 'grondkabel-xmvk-as-3x2-5-mm-grijs-10-meter/12108935/', 'Участок двора. Длину и сечение подтверждает электрик.');
  else { it(8, 'Электрика', 'Удлинитель CEE 16 А, 3 × 2,5 мм², 10 м', 1, 'шт', 36.4, 'Vekto', 'https://www.vekto.nl/cee-verlengkabel-3-polig-16a-3x2-5mm-10-meter-ip44-h07rn-f'); it(8, 'Электрика', 'Розетка CEE 3-полюсная 16 А', 1, 'шт', 5.95, H_, hb_ + 'pce-cee-wandcontactdoos-3-polig-16a/2723764/'); it(8, 'Электрика', 'Вилка приборная CEE 16 А на сауну', 1, 'шт', 5.5, H_, hb_ + 'pce-cee-apparatenstekker-16a-3-polig/8047923/'); }
  if (s.v === 'full') it(3, 'Крепёж', 'Шуруп 8 × 160, 50 шт', 2, 'пач.', 26.95, H_, hb_ + 'heco-topix-plus-universele-schroef-8-0x160-mm-tellerkop-torx-t40-deeldraad-blauw-verzinkt-50-stuks/10434515/', 'Стягивать паллеты между собой.');
  if (s.v === 'slim') it(3, 'Крепёж', 'Шуруп 8 × 100, 50 шт', 1, 'пач.', 15.95, H_, hb_ + 'heco-topix-plus-universele-schroef-8-0x100-mm-tellerkop-torx-t40-voldraad-blauw-verzinkt-50-stuks/10434656/');
  it(3, 'Крепёж', 'Шуруп 5 × 80, 100 шт', solid ? up(nLog * 3 / 100) : pw ? 1 : 2, 'пач.', 13.8, H_, hb_ + 'heco-topix-plus-universele-schroef-5-0x80-mm-platverzonken-kop-met-freesholtes-torx-t20-deeldraad-blauw-verzinkt-100-stuks/10660048/');
  if (!solid) it(3, 'Крепёж', 'Уголок усиленный 90 × 90 × 60', 16, 'шт', 1.15, H_, hb_ + 'gb-hoekanker-met-ril-90x90x60-mm-verzinkt/4118508/');
  if (!solid) it(6, 'Крепёж', 'Шуруп нержавеющий 4 × 50, 200 шт', up(cuts.clad.length * 4 / 200), 'пач.', 31.75, H_, hb_ + 'heco-topix-plus-universele-schroef-4-0x50-mm-platverzonken-kop-met-freesholtes-torx-t20-deeldraad-rvs-a2-200-stuks/10434563/', 'Наружная обшивка.');
  it(11, 'Крепёж', 'Шуруп нержавеющий 4 × 40, 200 шт', 2, 'пач.', 15.4, H_, hb_ + 'schafer-peters-universele-schroef-4-0x40-mm-platverzonken-kop-met-freesholtes-torx-t20-deeldraad-rvs-a2-200-stuks/12051707/', 'Рейка, вагонка, пол, полок (снизу).');
  return { s, T, D, W, outD: D + 2 * ce, outW: W + 2 * ce, outH: s.h, Li, Wi, Hb, Hf, Ha, vol, eff, stove, kw, amp, drop, pass, seat, bd, dh, dw, doorOk, warn, verdict, ang: Math.atan(tan), nPal, nClad, nFloor: packPallets(fl, L, P), parts, cuts, items, total: items.reduce((q, i) => q + i.sum, 0), yp, hb, hf, hx, cladA };
}
if (typeof module !== 'undefined') module.exports = { build, VAR, PH, C, phase };
