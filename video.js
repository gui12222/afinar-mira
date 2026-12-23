// Leitura de vídeos de jogo real: tiros pelo som, balas, X de acerto e subida da mira pela imagem. Sem DOM.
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
  // Passo 2: que parte do recoil o jogador anulou em cada rajada (1 = tudo, mais de 1 = puxou a mais)
  function puxou(rs, R) {
    const o = { p: [], semMira: 0, curtas: 0, lado: 0, imagem: 0, mexeu: 0 };
    for (const r of rs) {
      if (r.mira === false) { o.semMira++; continue }
      const k = Math.min(r.y.length, 10, R.length); if (k < 5) { o.curtas++; continue } if (r.q < .5) { o.imagem++; continue } if (Math.abs(r.x) > 35) { o.lado++; continue }
      const p = 1 - r.y[k - 1] / R[k - 1]; if (p < -.2 || p > 2) { o.mexeu++; continue } o.p.push(+p.toFixed(3));
    } return o;
  }
  function melhorPerto(A, B, rnd) { if (A.length < 8 || B.length < 8) return false; const L = rnd || Math.random, md = a => a.reduce((x, y) => x + y, 0) / a.length, sorte = a => md(a.map(() => a[Math.floor(L() * a.length)])); let c = 0; for (let i = 0; i < 1000; i++) if (sorte(A) > sorte(B)) c++; return c >= 950; }
  const junta = (H, s, k) => [].concat(...H.filter(h => h.s === s && !h.velho).slice(-3).map(h => h[k] || [])), MIN = 10;
  const baralha = (a, L) => med(a.map(() => a[Math.floor(L() * a.length)]));
  function decide(H, s, rnd) {
    const L = rnd || Math.random, P = junta(H, s, 'p'), n = P.length, m = med(P); let c = 0; for (let i = 0; i < 1000; i++) { const b = baralha(P, L); if (m > 1 ? b > 1.05 : b < .95) c++; }
    const longe = Math.abs(m - 1) >= .1, claro = n >= MIN && longe && c >= 950, v = claro ? Math.max(1, Math.min(400, Math.round(Math.max(s * .8, Math.min(s * 1.25, s / Math.max(.1, m))) / 5) * 5)) : s;
    return { n, m, longe, muda: v !== s, v, falta: Math.max(0, MIN - n), certeza: c / 1000 };
  }
  function luneta(A) { let c = 0, n = 0; for (const y0 of [0, RH - 14]) for (const x0 of [0, RW - 14]) { let s = 0; for (let y = y0; y < y0 + 14; y++) for (let x = x0; x < x0 + 14; x++) s += A[y * RW + x]; if (s / 196 < 60) n++; c += s / 784; } return { n, c }; }
  const XN = 64;   // recorte de XN x XN no centro do ecrã
  // X de acerto: 4 traços na diagonal à volta do centro. Devolve 0 (nada), 1 (branco) ou 2 (vermelho) e o raio onde acaba
  const DIR = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  function marcaX(p) {
    const c = XN / 2, px = (x, y) => { const i = 4 * (Math.round(y) * XN + Math.round(x)); return [p[i], p[i + 1], p[i + 2]]; };
    const br = [], ve = [], fr = []; let fora = 0;
    for (const [sx, sy] of DIR) {
      let b = 0, v = 0, f = 0, mb = 0, mv = 0, mf = 0, rb = 0;
      for (let r = 5; r <= 27; r++) {
        const u = r * .7071, best = [-1, 0, 1].map(k => px(c + sx * (u + k * .5), c + sy * (u - k * .5))), a1 = px(c + sx * r * .92, c + sy * r * .39), a2 = px(c + sx * r * .39, c + sy * r * .92);
        const cl = q => Math.min(q[0], q[1], q[2]), re = q => q[0] - Math.max(q[1], q[2]);
        const kb = Math.max(...best.map(cl)) - Math.max(cl(a1), cl(a2)), kv = Math.max(...best.map(re)) - Math.max(re(a1), re(a2));
        if (kb > 28) { b++; mb = Math.max(mb, b); rb = r; } else b = 0; if (kv > 34) { v++; mv = Math.max(mv, v); rb = r; } else v = 0; if (kv > 16) { f++; mf = Math.max(mf, f); } else f = 0;
      } br.push(mb); ve.push(mv); fr.push(mf); fora = Math.max(fora, rb);
    }
    const n = (a, lim = 4) => a.filter(k => k >= lim).length; return { cor: n(ve) >= 3 || n(ve, 3) === 4 || n(fr, 4) === 4 ? 2 : n(br) >= 3 ? 1 : 0, r: fora, nb: n(br), nv: n(ve) };
  }
  // X pequeno do hip fire: quatro pontos avermelhados nos cantos (6 px na diagonal), à volta do ponto branco da mira
  function pequeno(p) {
    const c = XN / 2 - 1, re = (x, y) => { let s = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const i = 4 * ((y + v) * XN + x + u); s += p[i] - Math.max(p[i + 1], p[i + 2]); } return s / 9; };
    const o = 4 * ((c + 1) * XN + c + 1); if (Math.min(p[o], p[o + 1], p[o + 2]) < 190) return false;
    const d = DIR.map(([x, y]) => re(c + 5 * x, c + 5 * y)), f = [[12, 0], [-12, 0], [0, 12], [0, -12], [12, 12], [-12, 12], [12, -12], [-12, -12]].map(([x, y]) => re(c + x, c + y));
    const m = Math.max(...f); return Math.min(...d) > m + 1 && (d[0] + d[1] + d[2] + d[3]) / 4 > m + 6;
  }
  // Contador de balas: zona com os números das duas armas, BW x BH px a partir de (BX, BY)
  const BX = 640, BY = 393, BW = 36, BH = 104, CX = [[8, 1, 21, 17], [1, 82, 21, 19]];
  // Só os números (branco puro) de cada arma; o fundo que se vê por trás não conta
  function balas(p) { return CX.map(([x, y, w, h]) => { const o = new Uint8Array(w * h); let n = 0; for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const i = 4 * ((y + v) * BW + x + u); if (Math.min(p[i], p[i + 1], p[i + 2]) > 175 || (p[i] > 165 && p[i + 1] < 95 && p[i + 2] < 95)) { o[v * w + u] = 1; n++; } } return { o, n }; }); }
  // 0 = os números são os mesmos, 1 = mudaram por completo
  function mudou(A, B) { let i = 0, u = 0; for (let k = 0; k < A.o.length; k++) { if (A.o[k] && B.o[k]) i++; if (A.o[k] || B.o[k]) u++; } return u < 12 ? null : 1 - i / u; }
  // Uma rajada é tua se os números das balas mudaram de antes para depois. f(t) = balas() no instante t
  const M = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
  function minha(r, f) {
    const v = [0, 1].map(k => { const q = []; for (const d of [.05, .1, .15]) for (const e of [.12, .2, .28]) { const A = f(r.t[0] - d), B = f(r.t[r.t.length - 1] + e), z = A && B && mudou(A[k], B[k]); if (z != null && z !== undefined && z !== false) q.push(z); } return M(q); });
    if (v[0] == null && v[1] == null) return null; return v[0] > .6 || v[1] > .4;
  }
  // Mira de uma rajada: 'com' = luneta aberta, 'sem' = ponto branco do hip fire
  const aberta = (aros, pontos) => med(aros) >= 3 ? 'com' : med(pontos) > 180 ? 'sem' : 'outra';
  const ponto = p => { const o = 4 * (XN / 2 * XN + XN / 2); return Math.min(p[o], p[o + 1], p[o + 2]); };
  // Retículo vermelho da 4x: número de pontos bem vermelhos no centro
  const rubro = p => { let n = 0; for (let i = 0; i < p.length; i += 4) if (p[i] > 130 && p[i] - p[i + 1] > 70 && p[i] - p[i + 2] > 55) n++; return n; };
  // S = [[instante, há X]] por ordem. Devolve em que tiro apareceu o primeiro acerto, ou 0 se não houve
  function acerto(S, t) { for (let i = 1; i < S.length; i++) if (S[i][1] && S[i - 1][1]) return Math.max(1, t.filter(v => v <= S[i - 1][0]).length); return 0; }
  // Recoil do hip fire com a M416, em px de 592: 23 ao 10.º tiro (2 carregadores filmados), a subir por igual
  BASE['hipM416'] = Array.from({ length: 10 }, (_, i) => 2.31 * (i + 1));
  const passo = (v, k, mx) => Math.max(1, Math.min(mx, Math.round(v * k / 5) * 5));
  // Próxima sens do hip fire com giro e dedo juntos. at = sens atual {g,a,c,d}; G = [{s, n, c}] já jogadas; p = recoil anulado em cada rajada
  // Devolve {s, por}: 'melhor', 'desce', 'sobe' (o que a mira fez) ou 'teste' (uma mudança de cada vez a partir da melhor)
  function sugere(at, G, p) {
    const ig = (x, y) => ['g', 'a', 'c', 'd'].every(k => x[k] === y[k]), ch = G.filter(q => q.n >= 8).sort((a, b) => b.c / b.n - a.c / a.n), feita = s => ig(s, at) || ch.some(q => ig(q.s, s)), eu = ch.find(q => ig(q.s, at));
    if (ch.length > 1 && !ig(ch[0].s, at) && eu && eu.c / eu.n < ch[0].c / ch[0].n && melhorPerto(...[ch[0], eu].map(q => Array.from({ length: q.n }, (_, i) => i < q.c ? 1 : 0)))) return { s: { ...ch[0].s }, por: 'melhor' };
    const m = med(p); if (p.length >= 4 && Math.abs(m - 1) >= .15) { const k = m > 1 ? .9 : 1.1, s = { ...at, a: passo(at.a, k, 400), d: passo(at.d, k, 300) }; if (!feita(s)) return { s, por: m > 1 ? 'desce' : 'sobe' }; }
    const b = ch.length ? ch[0].s : G.length ? [...G].sort((x, y) => y.n - x.n)[0].s : at;
    for (const f of [1, 2]) for (const [ks, k] of [[['c', 'd'], 1 + .1 * f], [['c', 'd'], 1 - .1 * f], [['a'], 1 - .1 * f], [['g'], 1 - .1 * f], [['a'], 1 + .1 * f], [['g'], 1 + .1 * f]]) { const s = { ...b }; for (const q of ks) s[q] = passo(b[q], k, q === 'g' || q === 'a' ? 400 : 300); if (!feita(s) && !ig(s, b)) return { s, por: 'teste', ks, sobe: k > 1 }; }
    return { s: { ...b }, por: 'fim' };
  }
  const api = { med, tiros, anda, BASE, puxou, decide, melhorPerto, luneta, MIN, LW, RW, RH, XN, marcaX, pequeno, BX, BY, BW, BH, balas, minha, aberta, ponto, rubro, acerto, sugere };
  if (typeof module !== 'undefined') module.exports = api; else g.V = api;
})(typeof window === 'undefined' ? globalThis : window);
