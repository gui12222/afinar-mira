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
    const boa = Math.abs(m * s - 1) < .08, v = boa ? s : lim(alvo(m)), c = B.filter(x => v > s ? x * s < 1 : x * s > 1).length / B.length;
    return { v, boa, puxou: agora, ideal: Math.round(alvo(m)), de: Math.round(alvo(B[380])), a: Math.round(alvo(B[20])), certeza: boa ? 1 : c, larga: alvo(B[20]) - alvo(B[380]) > .35 * alvo(m), n: p.length };
  }
  // Mira 4x aberta: os cantos da zona lida caem no aro preto da luneta
  function luneta(A) { let c = 0, n = 0; for (const y0 of [0, RH - 14]) for (const x0 of [0, RW - 14]) { let s = 0; for (let y = y0; y < y0 + 14; y++) for (let x = x0; x < x0 + 14; x++) s += A[y * RW + x]; if (s / 196 < 60) n++; c += s / 784; } return { n, c }; }
  const api = { luneta, LW, RW, RH, tiros, anda, med, BASE, recoil, puxou, nova };
  if (typeof module !== 'undefined') module.exports = api; else g.V = api;
})(typeof window === 'undefined' ? globalThis : window);
