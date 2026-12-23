// Leitura automática do vídeo: tiros pelo som, subida da mira pela imagem. Sem DOM.
(function (g) {
  const med = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2) : 0; };
  // Zona lida: 200 x 150 px no centro de uma imagem com 592 de largura
  const LW = 592, RW = 200, RH = 150;
  // Som mono -> rajadas [{t:[instantes dos tiros em s]}]
  function tiros(a, sr) {
    const h = Math.round(sr / 200), n = Math.floor(a.length / h), e = new Float32Array(n), on = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = i * h; k < i * h + h; k++) s += a[k] * a[k]; e[i] = Math.sqrt(s / h); }
    const b = e.map((v, i) => ((e[i - 1] || 0) + v + (e[i + 1] || 0)) / 3);
    for (let i = 9; i < n; i++) { let s = 0; for (let k = i - 8; k < i - 1; k++) s += b[k]; on[i] = b[i] - s / 7; }
    const o = [...on].sort((x, y) => x - y), th = Math.max(.25 * (o[Math.floor(n * .997)] || 0), .01), R = [];
    let c = null, u = -9;
    for (let i = 1; i < n - 1; i++) {
      if (on[i] <= th) continue; let mx = true; for (let k = Math.max(0, i - 9); k < Math.min(n, i + 10); k++) if (on[k] > on[i]) { mx = false; break; }
      if (!mx) continue; const t = i * h / sr; if (t - u < .03) continue; if (!c || t - u > .16) { c = { t: [] }; R.push(c); } c.t.push(t); u = t;
    }
    return R;
  }
  // Pontos lidos: dentro da luneta, longe do retículo e do quadro da arma
  function grelha() {
    const P = []; for (let y = 16; y < RH - 15; y += 11) for (let x = 16; x < RW - 15; x += 11) {
      const dx = x - RW / 2, dy = y - RH / 2; if (Math.hypot(dx, dy) > 74) continue;
      if (Math.abs(dx) < 17 && dy > -48 && dy < 62) continue; if (Math.abs(dy) < 13) continue; if (dx > -12 && dy > 28) continue; P.push([x, y]);
    } return P;
  }
  const G = grelha();
  const meia = (a, w, h) => { const W = w >> 1, H = h >> 1, o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 2 * y * w + 2 * x; o[y * W + x] = (a[i] + a[i + 1] + a[i + w] + a[i + w + 1]) / 4; } return o; };
  function lk(A, B, w, h, x0, y0, r, d) {
    let xx = 0, yy = 0, xy = 0; const n = 2 * r + 1, gx = new Float32Array(n * n), gy = new Float32Array(n * n);
    if (x0 - r < 1 || y0 - r < 1 || x0 + r > w - 2 || y0 + r > h - 2) return null;
    for (let y = -r, k = 0; y <= r; y++) for (let x = -r; x <= r; x++, k++) { const i = (y0 + y) * w + x0 + x, a = (A[i + 1] - A[i - 1]) / 2, b = (A[i + w] - A[i - w]) / 2; gx[k] = a; gy[k] = b; xx += a * a; yy += b * b; xy += a * b; }
    const det = xx * yy - xy * xy, me = (xx + yy - Math.sqrt((xx - yy) ** 2 + 4 * xy * xy)) / 2; if (me / (n * n) < .6) return null;
    let [u, v] = d, er = 0;
    for (let q = 0; q < 8; q++) {
      const fx = Math.floor(u), fy = Math.floor(v), ax = u - fx, ay = v - fy; if (x0 + fx - r < 0 || y0 + fy - r < 0 || x0 + fx + r > w - 2 || y0 + fy + r > h - 2) return null;
      let bx = 0, by = 0; er = 0;
      for (let y = -r, k = 0; y <= r; y++) for (let x = -r; x <= r; x++, k++) { const j = (y0 + y + fy) * w + x0 + x + fx, b = (B[j] * (1 - ax) + B[j + 1] * ax) * (1 - ay) + (B[j + w] * (1 - ax) + B[j + w + 1] * ax) * ay, e = A[(y0 + y) * w + x0 + x] - b; bx += e * gx[k]; by += e * gy[k]; er += Math.abs(e); }
      const du = (yy * bx - xy * by) / det, dv = (xx * by - xy * bx) / det; u += du; v += dv; if (Math.abs(du) + Math.abs(dv) < .02) break;
    }
    return [u, v, er / (n * n)];
  }
  // Quanto o cenário andou entre duas imagens (px em 592 de largura); q = parte dos pontos que concorda
  function anda(A, B) {
    const w2 = RW >> 1, h2 = RH >> 1, a2 = meia(A, RW, RH), b2 = meia(B, RW, RH), a4 = meia(a2, w2, h2), b4 = meia(b2, w2, h2), D = [];
    for (const [x, y] of G) {
      let d = lk(a4, b4, w2 >> 1, h2 >> 1, x >> 2, y >> 2, 3, [0, 0]) || [0, 0]; if (Math.hypot(d[0], d[1]) > 6) d = [0, 0];
      d = lk(a2, b2, w2, h2, x >> 1, y >> 1, 5, [d[0] * 2, d[1] * 2]); if (!d) continue;
      d = lk(A, B, RW, RH, x, y, 7, [d[0] * 2, d[1] * 2]); if (d && d[2] < 14 && Math.hypot(d[0], d[1]) < 30) D.push(d);
    }
    if (D.length < 6) return { x: 0, y: 0, q: 0 };
    const mx = med(D.map(d => d[0])), my = med(D.map(d => d[1])), ok = D.filter(d => Math.hypot(d[0] - mx, d[1] - my) < 1.2);
    return ok.length < 4 ? { x: mx, y: my, q: 0 } : { x: med(ok.map(d => d[0])), y: med(ok.map(d => d[1])), q: ok.length / D.length };
  }
  // Subida acumulada em cada tiro, em px de 592, sem compensar. 4x com M416: mediana de 3 carregadores filmados
  const BASE = { '4xM416': [5.4, 15.4, 23.2, 31.5, 42.2, 48.7, 57.6, 65.5, 74.7, 83.9, 93.1, 102.7, 111.8, 121.1, 128.1, 137.4, 146.2, 154.5, 163.9, 171.8, 181.1, 189.3, 197.6, 205.9, 215.9, 223.1, 231.2, 240.3, 250.1, 258.4, 265.3, 274.1, 284.2, 291.4, 299.6, 308.4, 317.2, 321.1, 330.6] };
  // Passo 1: 2 ou mais rajadas longas com o giroscópio desligado -> curva do recoil
  function recoil(rs) {
    const b = rs.filter(r => r.mira !== false && r.y.length >= 10 && r.q >= .5); if (b.length < 2) return { erro: 'poucas', n: b.length };
    const n = Math.min(...b.map(r => r.y.length)), R = []; for (let k = 0; k < n; k++) R.push(+med(b.map(r => r.y[k])).toFixed(1));
    const f = b.map(r => r.y[n - 1]), m = R[n - 1]; if (m < 2 * n) return { erro: 'nada', n: b.length };
    const dif = (Math.max(...f) - Math.min(...f)) / m; return dif > .3 ? { erro: 'difere', dif, n: b.length } : { R, n: b.length, dif, tiros: n, lado: med(b.map(r => Math.abs(r.x))) };
  }
  // Passo 2: que parte do recoil o jogador anulou em cada rajada (1 = tudo, mais de 1 = puxou a mais)
  function puxou(rs, R) {
    const o = { p: [], semMira: 0, curtas: 0, lado: 0, imagem: 0, mexeu: 0 };
    for (const r of rs) {
      if (r.mira === false) { o.semMira++; continue }
      const k = Math.min(r.y.length, 10, R.length); if (k < 5) { o.curtas++; continue } if (r.q < .5) { o.imagem++; continue } if (Math.abs(r.x) > 35) { o.lado++; continue }
      const p = 1 - r.y[k - 1] / R[k - 1]; if (p < -.2 || p > 2) { o.mexeu++; continue } o.p.push(+p.toFixed(3));
    } return o;
  }
  // Sens nova: g = parte anulada por cada 1% de sensibilidade, com este vídeo e os anteriores da mesma mira
  function nova(p, s, antes, rnd) {
    const g = p.map(v => v / s).concat(...(antes || []).slice(-2).map(h => h.p.map(v => v / h.s))), m = med(g), agora = med(p); if (p.length < 5) return { erro: 'poucas', n: p.length };
    const L = rnd || Math.random, B = []; for (let i = 0; i < 400; i++) B.push(med(g.map(() => g[Math.floor(L() * g.length)]))); B.sort((a, b) => a - b);
    const alvo = x => x > 0 ? 1 / x : 999, lim = v => Math.max(1, Math.min(400, Math.round(Math.max(s * .7, Math.min(s * 1.3, v)) / 5) * 5));
    const boa = Math.abs(m * s - 1) < .08 && Math.abs(agora - 1) < .15, v = boa ? s : lim(alvo(m)), c = B.filter(x => v > s ? x * s < 1 : x * s > 1).length / B.length;
    return { v, boa, puxou: agora, ideal: Math.round(alvo(m)), de: Math.round(alvo(B[380])), a: Math.round(alvo(B[20])), certeza: boa ? 1 : c, larga: alvo(B[20]) - alvo(B[380]) > .35 * alvo(m), n: p.length };
  }
  // Bonecos dentro da luneta 4x, contra fundo liso. Imagem RGBA de BN x BN px, no centro de uma imagem com 1184 de largura
  const BN = 352;
  function bonecos(p) {
    const n = BN, c = n / 2, g = new Float32Array(n * n), m = new Uint8Array(n * n), I = new Float64Array((n + 1) * (n + 1)), J = new Float64Array((n + 1) * (n + 1));
    // Círculo vermelho da mira: sobe no ecrã enquanto a arma dispara
    const red = (x, y) => { const i = 4 * (y * n + x); return p[i] > 120 && p[i] - p[i + 1] > 70 && p[i] - p[i + 2] > 55; };
    let best = 0, ry = 0, rx = c; for (let y = c - 60; y < c + 25; y++) for (let x = c - 8; x <= c + 8; x++) { let k = 0; for (let a = 0; a < 16; a++) { const u = Math.round(x + 9 * Math.cos(a * Math.PI / 8)), v = Math.round(y + 9 * Math.sin(a * Math.PI / 8)); if (red(u, v)) k++; } if (k > best) { best = k; ry = y; rx = x; } }
    if (best < 9) return null;
    // O céu é azul e o boneco é cinzento ou rosado: g mede claridade, z mede o azul a mais
    const z = new Float32Array(n * n), K = new Float64Array((n + 1) * (n + 1));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, dx = x - rx, dy = y - ry, R = p[4 * i], G = p[4 * i + 1], A = p[4 * i + 2]; g[i] = .299 * R + .587 * G + .114 * A; z[i] = A - R;
      let ok = Math.hypot(x - c, y - c) < 142; const ax = Math.abs(dx); if (ax > 46 && ax < 130 && Math.abs(dy) < 8) ok = false; if (Math.abs(Math.hypot(dx, dy) - 9) < 3 || (ax < 3 && dy > 0 && dy < 64) || (dx > 0 && dx < 18 && dy > 46 && dy < 64)) ok = false;
      if (R - G > 45 && R > 110) ok = false; if (dx > 0 && dx < 19 && dy > 3 && dy < 64 && R - G > 12) ok = false; if (ax > 42 && ax <= 46 && Math.abs(dy) < 8) ok = false; if (x > c - 3 && y > c + 62) ok = false; if (x > c + 108 && y > c + 18 && y < c + 62) ok = false; m[i] = ok ? 1 : 0;
    }
    for (let y = 0; y < n; y++) { let a = 0, b = 0, e = 0; for (let x = 0; x < n; x++) { const i = y * n + x, o = (y + 1) * (n + 1) + x + 1; if (m[i]) { a += g[i]; b++; e += z[i]; } I[o] = I[o - n - 1] + a; J[o] = J[o - n - 1] + b; K[o] = K[o - n - 1] + e; } }
    const cx = (A, x0, y0, x1, y1) => A[y1 * (n + 1) + x1] - A[y0 * (n + 1) + x1] - A[y1 * (n + 1) + x0] + A[y0 * (n + 1) + x0], d = new Uint8Array(n * n);
    let liso = 0, tot = 0;
    for (let y = 30; y < n - 30; y++) for (let x = 30; x < n - 30; x++) { const i = y * n + x; if (!m[i]) continue; const x0 = x - 28, x1 = x + 29, y0 = Math.max(0, y - 28), y1 = Math.min(n, y + 29), k = cx(J, x0, y0, x1, y1); const e = cx(I, x0, y0, x1, y1) / k - g[i], h = cx(K, x0, y0, x1, y1) / k - z[i]; tot++; if (Math.abs(e) < 12) liso++; if (h > 24 && e > -25 && (h > 34 || e > 10)) d[i] = 1; }
    const L = new Uint8Array(n * n), B = [], q = [];
    for (let i = 0; i < n * n; i++) if (d[i] && !L[i]) { let x0 = n, x1 = 0, y0 = n, y1 = 0, a = 0; q.push(i); L[i] = 1; while (q.length) { const j = q.pop(), x = j % n, y = (j / n) | 0; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let v = -5; v <= 5; v++) for (let u = -2; u <= 2; u++) { const o = (y + v) * n + x + u; if (d[o] && !L[o]) { L[o] = 1; q.push(o); } } } if (a >= 25) B.push({ x: (x0 + x1) / 2 - rx, y0: y0 - ry, y1: y1 - ry, w: x1 - x0 + 1, h: y1 - y0 + 1, a }); }
    return { rx: rx - c, ry: ry - c, liso: liso / tot, b: B.filter(o => o.h >= 12 && o.h < 75 && o.w >= 4 && o.w < 36 && o.h > 1.1 * o.w && o.a > .2 * o.w * o.h) };
  }
  // Segue um boneco ao longo do tempo. Q = [{t, r: bonecos()}], t0 = primeiro tiro. Devolve [{t, x, y0, y1, ry}] em px de 1184, com 0 no círculo da mira
  function trilho(Q, t0) {
    const regua = b => b.x > 0 && b.x < 18 && b.y0 >= 2 && b.y1 <= 66;   // números vermelhos da régua, não é boneco
    let i0 = -1, k0 = null, bd = 1e9; Q.forEach((q, i) => { if (!q.r || Math.abs(q.t - t0) > .25) return; for (const b of q.r.b) { const d = Math.hypot(b.x, Math.max(b.y0, Math.min(0, b.y1))) + 60 * Math.abs(q.t - t0); if (b.h >= 16 && !regua(b) && d < bd) { bd = d; i0 = i; k0 = b; } } });
    if (!k0 || bd > 75) return null;
    const pt = (q, b) => ({ t: q.t, x: b.x, y0: b.y0, y1: b.y1, w: b.w, h: b.h, sy: (b.y0 + b.y1) / 2 + q.r.ry }), out = [pt(Q[i0], k0)];
    for (const s of [1, -1]) {
      let u = out[0], v = [0, 0], H = u.h; const c = [];
      for (let i = i0 + s; i >= 0 && i < Q.length; i += s) {
        const q = Q[i], dt = Math.abs(q.t - u.t); if (dt > .3) break; if (!q.r) continue;
        const px = u.x + v[0] * dt, py = u.sy + v[1] * dt; let m = null, md = 14 + 260 * dt;
        for (const b of q.r.b) { const o = pt(q, b), hh = Math.abs(o.h - H); if (hh > .45 * H) continue; const d = Math.hypot(o.x - px, o.sy - py) + hh + (regua(b) ? 10 : 0); if (d < md) { md = d; m = o; } }
        if (!m) continue; v = [.5 * v[0] + .5 * (m.x - u.x) / dt, .5 * v[1] + .5 * (m.sy - u.sy) / dt]; H = .85 * H + .15 * m.h; u = m; c.push(m);
      }
      if (s > 0) out.push(...c); else out.unshift(...c.reverse());
    }
    // Pontos seguidos imóveis em relação à mira são da régua, não do boneco: a arma a disparar nunca deixa a mira tão quieta
    for (let i = 0; i + 5 < out.length;) { let j = i + 1; while (j < out.length && Math.abs(out[j].x - out[i].x) < 1.6 && Math.abs(out[j].y0 - out[i].y0) < 2.6) j++; if (j - i >= 6 && regua(out[i])) out.splice(i, j - i); else i++; }
    if (out.length < 3) return null;
    // Preso à régua: quase todos os pontos lá dentro, ou parado em relação à mira
    if (out.filter(regua).length > .7 * out.length) return null; const mx = med(out.map(o => o.x)), my = med(out.map(o => o.y0)); if (out.length > 8 && med(out.map(o => Math.abs(o.x - mx) + Math.abs(o.y0 - my))) < 1.5) return null;
    return out;
  }
  // Parte do fundo com textura. Abaixo de LISO (céu) o movimento do cenário não se lê e tem de se seguir o boneco
  const LISO = .45;
  function textura(A) { let k = 0; for (const [x, y] of G) { let s = 0, q = 0; for (let v = -7; v <= 7; v++) for (let u = -7; u <= 7; u++) { const g = A[(y + v) * RW + x + u]; s += g; q += g * g; } if (q / 225 - (s / 225) ** 2 > 16) k++; } return k / G.length; }
  // Subida da mira em cada tiro lida pelo boneco (px de 592) e oscilação para os lados em larguras do boneco
  function doTrilho(T, ts) {
    if (!T) return null; const em = t => { const o = T.filter(o => Math.abs(o.t - t) < .12); return o.length ? med(o.map(o => o.sy)) / 2 : null; }, z = em(ts[0]), y = []; if (z == null) return null;
    for (const t of ts) { const v = em(t + .09); if (v == null) { if (em(t + .19) == null) break; y.push(y.length ? y[y.length - 1] : 0); } else y.push(v - z); }
    const F = T.filter(o => o.t >= ts[0] && o.t <= Math.min(ts[ts.length - 1], ts[0] + 1.5)), L = med(T.map(o => o.w)), mx = med(F.map(o => o.x));
    const os = F.length ? med(F.map(o => Math.abs(o.x - mx))) / Math.max(8, L) : 0; if (F.length >= 12 && os < .12) return null;
    return { y, x: 0, q: 1, osc: F.length >= 12 && y.length >= 5 ? med(F.map(o => Math.abs(o.x - mx))) / Math.max(8, L) : null };
  }
  // Apontar: parte do caminho feita no primeiro movimento (1 = parou no boneco, mais de 1 = passou)
  function aponta(T, t0) {
    if (!T) return null; const P = T.filter(o => o.t > t0 - 1.4 && o.t < t0 + .05); if (P.length < 8) return null;
    let a = 0; P.forEach((o, i) => { if (Math.abs(o.x) > Math.abs(P[a].x)) a = i; }); const D = P[a].x, g = Math.sign(D); if (Math.abs(D) < 40 || P.length - a < 5) return null;
    const v = []; for (let i = a + 1; i < P.length; i++) v.push(-g * (P[i].x - P[i - 1].x) / (P[i].t - P[i - 1].t)); const vs = v.map((_, i) => med(v.slice(Math.max(0, i - 1), i + 2))), mv = Math.max(...vs); if (mv < 80) return null;
    let i = vs.indexOf(mv); while (i < vs.length && vs[i] > .2 * mv) i++; const p = P[Math.min(P.length - 1, a + 1 + i)]; return +((Math.abs(D) - g * p.x) / Math.abs(D)).toFixed(3);
  }
  // Gyroscope: precisa de 5 apontadas; muda no máximo 15% de cada vez
  function apontaSens(p, s) {
    const c = { curto: p.filter(v => v < .85).length, passou: p.filter(v => v > 1.15).length }; c.certo = p.length - c.curto - c.passou; if (p.length < 5) return { ...c, erro: 'poucas', n: p.length };
    const m = med(p), v = Math.abs(m - 1) < .08 ? s : Math.max(1, Math.min(400, Math.round(Math.max(s * .85, Math.min(s * 1.15, s / m)) / 5) * 5)); return { ...c, n: p.length, m, v };
  }
  // Seguir: compara a oscilação de cada sens já filmada e diz a próxima a experimentar
  function seguir(H, s) {
    const T = {}; for (const h of H) if (h.osc?.length) (T[h.s] ??= []).push(...h.osc); const L = Object.keys(T).map(k => ({ s: +k, o: med(T[k]), n: T[k].length })).filter(k => k.n >= 4).sort((a, b) => a.o - b.o);
    const eu = L.find(k => k.s === s); if (!eu) return null; const b = L[0], perto = r => L.some(k => Math.abs(k.s / (b.s * r) - 1) < .04), v = r => Math.round(b.s * r / 5) * 5;
    return { eu, b, L, prox: !perto(1.1) ? v(1.1) : !perto(.9) ? v(.9) : b.s, fim: perto(1.1) && perto(.9) };
  }
  // ---------- Sem mira (hip fire) ----------
  // Bonecos escuros em imagem cinzenta de HW x HH. Posições em px de 1280, com 0 no centro da mira. A própria personagem e o HUD ficam de fora
  const HW = 640, HH = 296;
  function soldados(g) {
    const X0 = 150, X1 = 510, Y0 = 60, Y1 = 206, w = X1 - X0, h = Y1 - Y0, h2 = new Uint32Array(256), d = new Uint8Array(w * h); let n = 0;
    for (let y = Y0; y < Y1; y += 2) for (let x = X0; x < X1; x += 2) { h2[g[y * HW + x] | 0]++; n++; } let m = 0, c = 0; while (c < n / 2) c += h2[m++]; const lim = Math.max(38, Math.min(75, .6 * m));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gx = x + X0, gy = y + Y0; if (gy > 170 && gx > 225 && gx < 335) continue; if (gy > 192 && gx > 318) continue; if (gy < 80 && gx < 250) continue; if (g[gy * HW + gx] < lim) d[y * w + x] = 1; }
    const L = new Uint8Array(w * h), B = [], q = [];
    for (let i = 0; i < w * h; i++) if (d[i] && !L[i]) { let x0 = w, x1 = 0, y0 = h, y1 = 0, a = 0; q.push(i); L[i] = 1; while (q.length) { const j = q.pop(), x = j % w, y = (j / w) | 0; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let v = -2; v <= 2; v++) for (let u = -1; u <= 1; u++) { const a2 = x + u, b2 = y + v; if (a2 < 0 || b2 < 0 || a2 >= w || b2 >= h) continue; const o = b2 * w + a2; if (d[o] && !L[o]) { L[o] = 1; q.push(o); } } }
      const W = x1 - x0 + 1, H = y1 - y0 + 1, corta = y1 + Y0 >= 169 && x0 + X0 < 336 && x1 + X0 > 224; if (y0 < 2 || x0 < 1 || x1 > w - 2 || W < 7 || W > 34 || H > 78 || H < (corta ? 18 : 26) || H < (corta ? 1.1 : 1.25) * W || a < .3 * W * H) continue;
      B.push({ x: (x0 + x1 + 1 + 2 * X0) - HW, y0: 2 * (y0 + Y0) - HH, y1: 2 * (y1 + 1 + Y0) - HH, w: 2 * W, h: 2 * H, corta }); }
    return B;
  }
  // Liga as posições de cada boneco no tempo. Q = [{t, b: soldados()}]
  function percursos(Q) {
    let vivos = [], R = [], cam = 0;
    for (const { t, b } of Q) {
      const P = []; vivos.forEach((r, i) => { const u = r.p[r.p.length - 1], dt = t - u.t; b.forEach((o, j) => { const e = Math.abs(o.x - u.x - (r.v ?? cam) * dt) + .5 * Math.abs(o.y0 - u.y0); if (e < 26 + 700 * dt) P.push([e, i, j]); }); });
      P.sort((a, c) => a[0] - c[0]); const I = new Set(), J = new Set(), vs = [];
      for (const [, i, j] of P) { if (I.has(i) || J.has(j)) continue; I.add(i); J.add(j); const r = vivos[i], u = r.p[r.p.length - 1], v = (b[j].x - u.x) / (t - u.t); r.v = v; vs.push(v); r.p.push({ t, ...b[j] }); }
      cam = vs.length ? med(vs) : cam * .6; b.forEach((o, j) => { if (!J.has(j)) vivos.push({ p: [{ t, ...o }] }); });
      vivos = vivos.filter(r => { if (t - r.p[r.p.length - 1].t < .14) return true; if (r.p.length >= 6) R.push(r.p); return false; });
    } for (const r of vivos) if (r.p.length >= 6) R.push(r.p); return R;
  }
  // Cada vez que a mira vai de longe até um boneco: parte do caminho feita no primeiro movimento (1 = parou nele). a = já a disparar
  function chegadas(R, rs) {
    const fogo = t => rs.some(r => t >= r.t[0] - .02 && t <= r.t[r.t.length - 1] + .05), S = [];
    for (const p of R) {
      const v = p.map((o, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return (b.x - a.x) / (b.t - a.t || 1); });
      for (let i = 0; i < p.length - 3; i++) {
        const D = p[i].x, g = Math.sign(D); if (Math.abs(D) < 60 || -g * v[i] < 150) continue;
        let j = i, mv = 0; while (j < p.length && p[j].t - p[i].t < .8 && -g * v[j] > Math.max(40, .2 * mv)) { mv = Math.max(mv, -g * v[j]); j++; } if (j >= p.length || j - i < 2) { i = j; continue; }
        // Só conta se esse era mesmo o boneco escolhido: a mira fica nele logo a seguir
        const fim = p.filter(o => o.t >= p[j].t && o.t <= p[j].t + .6), perto = fim.some(o => Math.abs(o.x) <= .6 * o.w); const k = (Math.abs(D) - g * p[j].x) / Math.abs(D);
        if (perto && k > .3 && k < 1.9) S.push({ g: +k.toFixed(3), a: fogo(p[i].t), t: p[i].t }); i = j;
      }
    } return S;
  }
  // Em cada tiro: a mira estava em cima do boneco mais próximo? Uma fração por rajada, e a distância no primeiro tiro em meias larguras
  function certeiros(Q, rs) {
    const cima = [], pri = []; let vis = 0, tot = 0, ok = 0;
    for (const r of rs) { let n = 0, k = 0; r.t.forEach((t, i) => { let q = null; for (const o of Q) if (o.b.length && Math.abs(o.t - t) < .05 && (!q || Math.abs(o.t - t) < Math.abs(q.t - t))) q = o; tot++; if (!q) return;
        const b = q.b.reduce((a, c) => Math.abs(c.x) < Math.abs(a.x) ? c : a); n++; if (Math.abs(b.x) <= b.w / 2 && b.y0 <= 4 && (b.corta || b.y1 >= 0)) k++; if (!i) pri.push(+(Math.abs(b.x) / (b.w / 2)).toFixed(2)); });
      vis += n; ok += k; if (n >= 3) cima.push(+(k / n).toFixed(2)); }
    return { cima, pri, vis, tot, ok };
  }
  // Compara combinações de sens: só troca a melhor com 8 rajadas de cada lado e 95% de certeza
  function melhorPerto(A, B, rnd) { if (A.length < 8 || B.length < 8) return false; const L = rnd || Math.random, md = a => a.reduce((x, y) => x + y, 0) / a.length, sorte = a => md(a.map(() => a[Math.floor(L() * a.length)])); let c = 0; for (let i = 0; i < 1000; i++) if (sorte(A) > sorte(B)) c++; return c >= 950; }
  // Só com prova clara: junta os últimos 3 vídeos feitos com a mesma sens
  const junta = (H, s, k) => [].concat(...H.filter(h => h.s === s && !h.velho).slice(-3).map(h => h[k] || [])), MIN = 10;
  const baralha = (a, L) => med(a.map(() => a[Math.floor(L() * a.length)]));
  function decide(H, s, rnd) {
    const L = rnd || Math.random, P = junta(H, s, 'p'), n = P.length, m = med(P); let c = 0; for (let i = 0; i < 1000; i++) { const b = baralha(P, L); if (m > 1 ? b > 1.05 : b < .95) c++; }
    const longe = Math.abs(m - 1) >= .1, claro = n >= MIN && longe && c >= 950, v = claro ? Math.max(1, Math.min(400, Math.round(Math.max(s * .8, Math.min(s * 1.25, s / Math.max(.1, m))) / 5) * 5)) : s;
    return { n, m, longe, muda: v !== s, v, falta: Math.max(0, MIN - n), certeza: c / 1000 };
  }
  // Uma linha por sens filmada
  function resumo(H) { H = H.filter(h => !h.velho && h.p.length); return [...new Set(H.map(h => h.s))].map(s => { const p = [].concat(...H.filter(h => h.s === s).map(h => h.p)), o = [].concat(...H.filter(h => h.s === s).map(h => h.osc || [])); return { s, vid: H.filter(h => h.s === s).length, n: p.length, m: med(p), o: o.length >= 4 ? med(o) : null }; }).sort((a, b) => a.s - b.s); }
  // A melhor só perde o lugar para outra com o recoil controlado que siga o boneco claramente melhor
  function melhor(H, atual, rnd) {
    const L = rnd || Math.random, boa = r => r.n >= MIN && Math.abs(r.m - 1) < .15, C = resumo(H).filter(boa); let b = atual;
    if (b == null) { if (!C.length) return null; b = C.reduce((x, y) => Math.abs(y.m - 1) < Math.abs(x.m - 1) ? y : x).s; }
    for (const r of C) { if (r.s === b) continue; const e = resumo(H).find(x => x.s === b), A = junta(H, r.s, 'osc'), B = junta(H, b, 'osc'); if (e && e.n >= MIN && Math.abs(e.m - 1) >= .15 && decide(H, b, L).muda) { b = r.s; continue; } if (A.length < 8 || B.length < 8) continue; let c = 0; for (let i = 0; i < 1000; i++) if (baralha(A, L) < baralha(B, L)) c++; if (c >= 950) b = r.s; }
    return b;
  }
  // Mira 4x aberta: os cantos da zona lida caem no aro preto da luneta
  function luneta(A) { let c = 0, n = 0; for (const y0 of [0, RH - 14]) for (const x0 of [0, RW - 14]) { let s = 0; for (let y = y0; y < y0 + 14; y++) for (let x = x0; x < x0 + 14; x++) s += A[y * RW + x]; if (s / 196 < 60) n++; c += s / 784; } return { n, c }; }
  const api = { chegadas, certeiros, melhorPerto, HW, HH, soldados, percursos, decide, resumo, melhor, MIN, LISO, textura, doTrilho, aponta, apontaSens, seguir, trilho, BN, bonecos, luneta, LW, RW, RH, tiros, anda, med, BASE, recoil, puxou, nova };
  if (typeof module !== 'undefined') module.exports = api; else g.V = api;
})(typeof window === 'undefined' ? globalThis : window);
