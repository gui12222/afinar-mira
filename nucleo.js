// Lógica pura da app (sem DOM): perfis, geometria, eixos do sensor e estatística.
(function (g) {
  const R = Math.PI / 180;
  // salto = graus que a mira sobe na luneta a partir do 1.º tiro: medido em 10 rajadas de vídeo do jogo (4x, M416).
  // Só a 4x foi medida; o ângulo depende do campo de visão aproximado (fov)
  // dist em metros; off = afastamento inicial do alvo em graus; vel em m/s; fov = graus na largura do ecrã
  const MIRAS = {
    '4x': { nome: '4x', dist: [150, 250], off: [1.2, 3.2], vel: 0.6, fov: 19, salto: 0.445, tempo: 3.5, armas: ['M416'] },
    '3x': { nome: '3x', dist: [100, 225], off: [1.5, 4.2], vel: 0.9, fov: 25, tempo: 3.2, armas: ['M416', 'UMP45'] },
    red: { nome: 'Red dot', dist: [20, 50], off: [5, 12], vel: 2, fov: 55, tempo: 2.6, armas: ['M416', 'UMP45'] },
    hip: { nome: 'Hip fire', dist: [6, 16], off: [8, 24], vel: 3, fov: 80, tempo: 2.4, armas: ['M416', 'UMP45', 'Caçadeira'] }
  };
  // Aproximações de treino, não são os valores internos do jogo
  const ARMAS = {
    M416: { ms: 105, sobe: 0.13, lado: 0.05, hip: 0.8 },
    UMP45: { ms: 92, sobe: 0.10, lado: 0.04, hip: 0.6 },
    'Caçadeira': { ms: 750, sobe: 0.9, lado: 0.2, hip: 1.1, bagos: 9 }
  };
  // Graus por tiro. 4x com M416 (coronha, compensador, pente estendido, punho horizontal): medido em 3 carregadores sem compensar, ~51 px em 592 aos 0,5 s
  const RECUO = { '4xM416': 0.28 };
  // Graus por tiro que o gesto puxou por cada 100% de sensibilidade, nos mesmos vídeos (120% e 140%, 24 rajadas; variam muito entre si). Supõe o mesmo gesto na app
  // Os primeiros tiros sobem menos (3 carregadores filmados); a partir do 5.º a subida é constante
  const RAMPA = [0.33, 0.7, 0.9, 0.95];
  // Graus por segundo que o gesto puxou por cada 100% nos primeiros 0,4 s (24 rajadas no PUBG; varia entre 0,7 e 1,4)
  const PUXA = { '4xM416': 1.08 };
  const PUXAO = { '4xM416': 0.15 };
  // Graus que a câmara roda se o dedo atravessar o ecrã todo, a 100%, num arrasto lento. Lido na bússola num vídeo do jogo a 300%:
  // arrastos rápidos 400 a 720 graus, lentos 145 a 250. O dedo não se vê no vídeo, por isso a distância e a curva são estimativas
  const DEDO = 180;
  // Quanto mais depressa anda o dedo (ecrãs por segundo), mais roda a câmara: até 1 ecrã/s nada muda, a partir de 3,5 roda 2,3 vezes mais
  const acel = v => 1 + 1.3 * Math.max(0, Math.min(1, (v - 1) / 2.5));
  const TIROS = 10, K0 = 0.5, MIN = 20;
  const passo = b => Math.max(5, Math.round(b * 0.07 / 5) * 5);
  // Junto aos limites (1 e 400) os três valores ficam todos do mesmo lado, sem repetidos
  const valores = (b, p) => b + p > 400 ? [b - 2 * p, b - p, b] : b - p < 1 ? [b, b + p, b + 2 * p] : [b - p, b, b + p];
  const baralha = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ganho = (bussola, rodou, sens) => (bussola / rodou) / (sens / 100);
  const cm = (graus, dist) => Math.tan(graus * R) * dist * 100;
  // x,y em metros a partir do centro do corpo (0,9 m acima dos pés)
  const acerta = (x, y) => (Math.hypot(x, y - 0.74) < 0.14) ? 'cabeça' : (Math.abs(x) < 0.23 && y > -0.9 && y < 0.62) ? 'corpo' : '';
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const uni = a => { const n = Math.hypot(...a); return n ? a.map(v => v / n) : a; };
  // Eixos fixos no iPhone (Safari: alpha = x, beta = y, gamma = z do aparelho).
  // Deitado com o topo para a esquerda: o lado direito do aparelho (x) aponta para cima e o topo (y) para a esquerda.
  // y = virar para a direita, p = apontar para cima, r = rodar como um volante para a direita
  function eixos(topoDireita, invY, invP) {
    const s = topoDireita ? -1 : 1, a = invY ? -1 : 1, b = invP ? -1 : 1;
    return { y: [-s * a, 0, 0], p: [0, -s * b, 0], r: [0, 0, -a] };
  }
  const media = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
  // Erro-padrão com duas pseudo-observações (0 e 1), para não dar zero em amostras pequenas
  const ep = a => { const b = a.concat(0, 1), m = media(b); return Math.sqrt(media(b.map(v => (v - m) ** 2)) / b.length); };
  const chave = r => [r.ctl, r.mira, r.tipo, r.vals.join('/'), (+r.k).toFixed(3)].join('|');
  function resumo(runs) {
    if (!runs.length) return null;
    const base = runs[0].base, vals = runs[0].vals, al = runs.flatMap(r => r.alvos);
    const l = vals.map(v => {
      const a = al.filter(t => t.v === v), s = a.map(t => t.s), c = a.filter(t => t.dy != null);
      return { v, n: a.length, m: media(s), ep: ep(s), curto: c.length ? c.filter(t => t.c < 0 && !t.s).length / c.length : 0,
        passou: a.length ? a.filter(t => t.o).length / a.length : 0, t: media(c.map(t => t.t)), dy: media(c.map(t => t.dy)), sem: a.filter(t => t.dy == null).length };
    });
    const b = l.find(x => x.v === base), min = Math.min(...l.map(x => x.n));
    // 2 comparações contra o valor atual: z = 2,24 mantém ~5% de falsos alarmes no total
    const cand = l.filter(x => x.v !== base && x.m - b.m > 2.24 * Math.hypot(x.ep, b.ep)).sort((p, q) => q.m - p.m)[0];
    const cal = runs.every(r => r.cal);
    const estado = min < MIN ? 'poucos' : cand ? 'muda' : 'mantem';
    return { l, base, min, cal, estado, valor: estado === 'muda' ? cand.v : base, melhor: l.slice().sort((p, q) => q.m - p.m)[0] };
  }
  // Próxima sensibilidade a partir das contagens: a = ficou aquém, n = no alvo, pa = passou, c = disparou cedo
  // Só mexe com desequilíbrio claro (|a-pa| >= 2 desvios-padrão); quando a direção inverte, o passo cai para metade
  function decide(v, p, dir, c, min) {
    const t = c.a + c.n + c.pa, m = c.a + c.pa, d = c.a - c.pa, r = { v, p, dir };
    if (t + c.c < min) return { ...r, res: 'poucos' };
    if (c.c * 2 >= t + c.c) return { ...r, res: 'cedo' };
    if (!m || d * d < 4 * m || Math.abs(d) < 0.3 * t) return { ...r, res: 'fica' };
    const nd = Math.sign(d), vira = dir && nd !== dir, np = vira ? Math.max(1, Math.round(p / 2)) : p;
    if (vira && np < Math.max(2, v * 0.02)) return { ...r, res: 'fica' };
    const nv = Math.max(1, Math.min(400, v + nd * np));
    return nv === v ? { ...r, res: 'limite' } : { v: nv, p: np, dir: nd, res: nd > 0 ? 'sobe' : 'desce' };
  }
  // ---- Teste de seguir: 30 s em 20 janelas de 1,5 s ----
  const SEG = { jan: 1.5, n: 20, aq: 3, V: { '4x': 4, '3x': 4, red: 3.5, hip: 3 } };
  // Boneco que corre e troca de lado sem aviso; x em metros, travagem suave
  function anda(o, dt, V, lim, rnd = Math.random) {
    o.falta -= dt; o.desde += dt;
    if (o.falta <= 0 || Math.abs(o.x) > lim && o.x * o.s > 0) { o.s = -o.s; o.falta = 0.9 + 1.5 * rnd(); o.desde = 0; o.m = 0.7 + 0.3 * rnd(); }
    o.v += (o.s * V * o.m - o.v) * Math.min(1, dt * 9); o.x += o.v * dt; return o;
  }
  // am: {l: erro lateral em cm (mira - alvo), v: velocidade do alvo em m/s, desde: s desde a troca de lado}
  // Todos seguem com ~0,12 s de atraso, por isso só conta como atraso o que passa disso
  function janela(am, tol) {
    let sinal = 0, cruza = 0;
    for (const q of am) { const k = q.l > tol ? 1 : q.l < -tol ? -1 : 0; if (k && k !== sinal) { if (sinal && q.desde > 0.35) cruza++; sinal = k; } }
    const u = am.filter(q => q.desde > 0.45 && Math.abs(q.v) > 0.5);
    if (cruza >= 2) return 'pa';
    if (u.length < am.length * 0.2) return 'n';
    const e = media(u.map(q => q.l * Math.sign(q.v) + 12 * Math.abs(q.v)));
    return e > tol + 12 * media(u.map(q => Math.abs(q.v))) ? 'pa' : e < -tol ? 'a' : 'n';
  }
  // ---- Rajada: meta de 3 tiros na cabeça nos primeiros 7; o jogador larga quando quiser ----
  const META = { tiros: 7, cab: 3, y: 74 };
  // ys: altura de cada tiro em cm face ao centro do corpo. Compara os tiros 4 a 7 com o arranque da rajada.
  // Subir do peito para a cabeça de propósito não conta como erro, desde que acabe na cabeça
  function rajada(ys, d, salto) {
    if (ys.length < 4) return 'c';
    const tol = Math.max(14, cm(0.12, d)), f = media(ys.slice(3, META.tiros)), i = media(salto ? ys.slice(1, 3) : ys.slice(0, 2)); // com salto, o 1.º tiro sai mais baixo e não serve de referência
    if (Math.abs(f - META.y) < tol) return 'n';
    return f - i > tol ? 'a' : f - i < -tol ? 'pa' : 'n';
  }
  // Onde mirar: altura média dos tiros 2 a 7 face ao ponto a acertar, em graus (positivo = tiros altos, é preciso começar mais abaixo)
  const mirou = (ys, d, ref) => ys.length < 4 ? null : Math.atan((media(ys.slice(1, META.tiros)) - ref) / 100 / d) / R;
  const mediana = a => { const b = a.slice().sort((x, y) => x - y), n = b.length; return n ? (b[(n - 1) >> 1] + b[n >> 1]) / 2 : 0; };
  // ---- Metas de perto: caçadeira com 1 tiro, as outras em 5 a 6. Conta acertos, porque não há danos oficiais confirmados ----
  const PERTO = { tiros: 6, pontos: 5, bagos: 7 };
  const perto = m => m === 'hip' || m === 'red';
  // ls: por tiro, desvio lateral em cm no sentido em que o alvo corre (negativo = atrás), já com 0,12 s de reação descontados
  function rajadaPerto(ys, ls, d) {
    const r = rajada(ys, d); if (r !== 'n') return r;
    const e = media(ls.slice(1, PERTO.tiros)); return e < -23 ? 'a' : e > 35 ? 'pa' : 'n';
  }
  // Recuo por tiro em graus: a mira subiu n bonecos (1,8 m) em t tiros a d metros
  const recuo = (n, d, t) => Math.atan(n * 1.8 / d) / R / t;
  // ---- Estabilidade: quanto a mira se espalha dentro da rajada (tiros 2 a 7), em cada eixo. Não depende de acertar ----
  const desvio = a => { const m = media(a); return Math.sqrt(media(a.map(x => (x - m) ** 2))); };
  function estaveis(alvos) {
    const r = { n: 0, ok: 0, x: 0, y: 0 };
    for (const a of alvos) {
      const b = (a.b || []).filter(q => q[0] >= 2 && q[0] <= META.tiros); if (b.length < 3) continue;
      const tol = Math.max(14, cm(0.08, a.d || 183)), x = desvio(b.map(q => q[1])) <= tol, y = desvio(b.map(q => q[2])) <= tol;
      r.n++; r.x += x; r.y += y; r.ok += x && y;
    }
    return r;
  }
  // ---- Comparação real no PUBG: êxito = eliminar em até 3 tiros. Contas só às 20, 40 e 60 rajadas por valor ----
  const REAL = [20, 40, 60];
  // Blocos de 5 rajadas; a ordem dos valores roda, para o cansaço e o treino não favorecerem nenhum
  const vez = (v, i) => { const b = Math.floor(i / 5), c = Math.floor(b / v.length), k = b % v.length; return v[(c + k * (c % 2 ? v.length - 1 : 1)) % v.length]; };
  const lf = n => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s; };
  // Teste exato de Fisher, bilateral
  function fisher(a, n, b, m) {
    const k = a + b, p = x => Math.exp(lf(n) - lf(x) - lf(n - x) + lf(m) - lf(k - x) - lf(m - k + x) - lf(n + m) + lf(k) + lf(n + m - k)), p0 = p(a) * (1 + 1e-9);
    let s = 0; for (let x = Math.max(0, k - m); x <= Math.min(n, k); x++) { const q = p(x); if (q <= p0) s += q; } return Math.min(1, s);
  }
  function compara(v, j) {
    const g = v.map(x => j.filter(q => q[0] === x)), min = Math.min(...g.map(q => q.length)), l = v.map((x, i) => ({ v: x, n: g[i].length, ok: g[i].filter(q => q[1] === 1).length }));
    const c = REAL.filter(x => x <= min).at(-1), prox = REAL.find(x => x > min);
    if (!c) return { l, estado: 'poucos', faltam: g.reduce((s, q) => s + Math.max(0, REAL[0] - q.length), 0), pior: [] };
    const lim = 0.05 / (v.length * (v.length - 1) / 2) / REAL.length, w = v.map((x, i) => ({ v: x, ok: g[i].slice(0, c).filter(q => q[1] === 1).length })).sort((a, b) => b.ok - a.ok);
    const pior = w.slice(1).filter(q => fisher(w[0].ok, c, q.ok, c) < lim).map(q => q.v);
    return { l, estado: pior.length === v.length - 1 ? 'melhor' : 'sem', melhor: pior.length === v.length - 1 ? w[0].v : null, pior, prox };
  }
  // ---- Guião: o que falta fazer, por ordem ----
  const guia = e => [['cal', e.cal], ...(e.ra ? [['rec', e.rec]] : []), ['app', e.fase !== 'app' && !e.pc], ['jogo', e.fase === 'fim'], ...(e.ra ? [['cmp', e.cmp]] : [])].map(([id, ok]) => ({ id, ok: !!ok }));
  // Três leituras da bússola [antes, depois], rodando para a direita; devolve o ganho a 100%
  function medicao(l, rodou, sens) {
    if (l.some(x => x.some(v => v === '' || v == null || isNaN(v)))) return { erro: 'vazio' };
    if (l.some(x => x.some(v => +v < 0 || +v > 360))) return { erro: 'fora' };
    const d = l.map(([a, b]) => Math.round((((+b - +a) % 360) + 360) % 360 * 10) / 10), o = d.slice().sort((a, b) => a - b);
    if (o[0] < 5) return { erro: 'pouco', d };
    if (o[2] - o[0] > Math.max(6, o[1] * 0.12)) return { erro: 'difere', d };
    return { k: ganho(o[1], rodou, sens), d };
  }
  // Inclinação da rajada (graus por tiro), do 2.º ao 7.º tiro
  function inclina(a) {
    const p = (a.b || []).filter(q => q[0] >= 2 && q[0] <= META.tiros).map(q => [q[0], Math.atan(q[2] / 100 / (a.d || 183)) / R]); if (p.length < 4) return null;
    const mx = media(p.map(q => q[0])), my = media(p.map(q => q[1])); return p.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / p.reduce((s, q) => s + (q[0] - mx) ** 2, 0);
  }
  // Velocidade do giroscópio com que este gesto puxa o mesmo que no PUBG
  function acerto(alvos, k, base, rec, pux) {
    if (!rec || !pux || !base) return null; const i = alvos.map(inclina).filter(x => x != null); if (i.length < 8) return null;
    const p = rec - mediana(i); return p < 0.04 ? null : Math.max(0.1, Math.min(2, k * pux * base / 100 / p));
  }
  // Volta a classificar uma rajada como se a app já tivesse a velocidade certa
  // Valor que anula o recuo com o gesto medido; l = [{a: rajada, k: velocidade usada}], kn = velocidade acertada
  const MINIMO = { '4xM416': 120 };
  function alvo(l, kn, base, rec) {
    const i = l.map(q => { const x = inclina(q.a); return x == null ? null : (rec - x) * (kn ? kn / q.k : 1); }).filter(x => x != null); if (i.length < 8) return null;
    const p = mediana(i), v = p > 0.02 ? base * rec / p : 400;
    return Math.max(1, Math.min(400, Math.round(Math.max(base * .75, Math.min(base * 1.25, v)) / 5) * 5));
  }
  function refaz(a, k, kn, rec, salto) {
    const i = inclina(a); if (i == null) return a.r; const d = a.d || 183, g = (rec - i) * (kn / k - 1);
    return rajada(a.b.map(q => q[2] - cm(g * (q[0] - 1), d)), d, salto);
  }
  // Tiro em que o boneco morre: 3 na cabeça ou 5 acertos ao todo. É a regra da app (metas do jogador), não os danos oficiais do PUBG
  const MATA = { cab: 3, tot: 5 };
  function morte(b) { let c = 0, t = 0; for (const q of b.slice().sort((x, y) => x[0] - y[0])) { if (q[3]) t++; if (q[3] === 2) c++; if (c >= MATA.cab || t >= MATA.tot) return q[0]; } return 0; }
  // ---- Cobertura na 4x e na 3x: o inimigo espreita, mexe-se e esconde-se. Medidas em metros face ao centro do corpo ----
  // Tempos e tamanhos escolhidos por nós para imitar o vídeo de combate; não são valores oficiais
  const COB = { w: 3.2, y: 0.6 }; // a pedra tapa tudo até ao queixo: só a cabeça fica à vista
  function abrigo(tipo, rnd = Math.random) {
    const ap = tipo === 'ap';
    return { w: COB.w, ap, y: COB.y, x: (rnd() - 0.5) * 3, v: 0, e: ap ? 1 : 0, s: rnd() < 0.5 ? -1 : 1, modo: 'espreita', falta: 1.8 + 1.4 * rnd(), anda: rnd() < 0.6 };
  }
  function espreita(o, dt, rnd = Math.random) {
    o.falta -= dt;
    if (o.falta <= 0) {
      if (o.modo === 'espreita') {
        if (o.ap) { o.s = -o.s; o.falta = 0.6 + 0.8 * rnd(); o.anda = rnd() < 0.7; }
        else { o.modo = 'baixa'; o.falta = 0.6 + 0.4 * rnd(); }
      } else { o.modo = 'espreita'; o.falta = 1.8 + 1.4 * rnd(); o.s = rnd() < 0.5 ? -1 : 1; o.anda = rnd() < 0.6; }
    }
    const fora = Math.abs(o.x) > o.w - 0.6;
    if (fora) o.s = o.x > 0 ? -1 : 1;
    o.q = o.modo === 'baixa' ? 1.2 * o.s : o.anda || fora ? 0.45 * o.s : 0;
    o.v += (o.q - o.v) * Math.min(1, dt * 9); o.x += o.v * dt;
    const alvo = o.modo === 'baixa' ? 0 : 1; o.e += Math.sign(alvo - o.e) * Math.min(Math.abs(alvo - o.e), dt * 4.5); return o;
  }
  const baixo = o => (1 - o.e) * 1.2;
  const tapa = (o, x, y) => Math.abs(x) < o.w && y < o.y;
  // Junta todas as rajadas, também as curtas (3 ou mais tiros): quanto sobe a mira por tiro e que valor anula isso
  // l como em alvo(); devolve null se houver poucas balas; er = erro-padrão do valor
  function estima(l, kn, base, rec) {
    let W = 0, S = 0; const g = [];
    for (const { a, k } of l) {
      const p = (a.b || []).filter(q => q[0] >= 2 && q[0] <= META.tiros).map(q => [q[0], Math.atan(q[2] / 100 / (a.d || 183)) / R]); if (p.length < 2) continue;
      const mx = media(p.map(q => q[0])), my = media(p.map(q => q[1])), w = p.reduce((s, q) => s + (q[0] - mx) ** 2, 0), i = p.reduce((s, q) => s + (q[0] - mx) * (q[1] - my), 0) / w, u = (rec - i) * (kn ? kn / k : 1);
      g.push([w, u]); W += w; S += w * u;
    }
    if (g.length < 6) return null; const m = S / W, ep = Math.sqrt(g.reduce((s, q) => s + (q[0] * (q[1] - m)) ** 2, 0)) / W;
    if (m < 0.02) return { v: 400, er: 400 };
    return { v: base * rec / m, er: base * rec / m * ep / m };
  }
  // Próximo valor quando ainda não está boa. t = [{v, m}] já testados; e = estima(); dir = lado das contagens
  function proximo(b, t, e, dir, p, min) {
    const lim = v => Math.max(min, Math.min(400, Math.round(v / 5) * 5)), visto = v => t.some(x => Math.abs(x.v - v) < 4);
    if (e) { const v = lim(Math.max(b * .75, Math.min(b * 1.25, e.v))); if (Math.abs(v - b) >= 5 && Math.abs(e.v - b) > 2 * e.er && !visto(v)) return { v, por: 'balas' }; if (Math.abs(e.v - b) > e.er) dir = Math.sign(e.v - b); }
    const m = t.slice().sort((x, y) => y.m - x.m || Math.abs(x.v - b) - Math.abs(y.v - b))[0] || { v: b }, d = dir || 1;
    for (const v of [lim(m.v + d * p), lim(m.v - d * p)]) if (!visto(v) && v !== b) return { v, por: 'lado' };
    if (m.v - p < min || m.v + p > 400) { const v = lim(m.v + (m.v - p < min ? 2 : -2) * p); if (!visto(v) && v !== b) return { v, por: 'lado' }; }
    return m.v === b ? { v: b, por: 'fim' } : { v: m.v, por: 'volta' };
  }
  // Velocidade da app: o mesmo gesto tem de puxar aqui o que puxou no PUBG
  function velocidade(al, k, base, pux, ms) {
    if (!pux || !base) return null; const p = al.map(a => { const i = Math.min(5, (a.g || []).length); return i < 3 ? null : -a.g[i - 1][1] / ((i - 1) * ms / 1000); }).filter(x => x != null);
    const m = mediana(p); return p.length < 5 || m < 0.2 ? null : Math.max(0.1, Math.min(2, k * pux * base / 100 / m));
  }
  // Repete as rajadas gravadas com outras sensibilidades: a parte da mira que veio do gesto cresce ou encolhe, o recuo fica igual.
  // Para cada valor procura também a melhor altura de começo, igual para todas. Supõe o mesmo gesto, por isso não sai de 30% à volta
  // al: rajadas com b (tiros), g (gesto acumulado em graus), d (metros) e f (correção da velocidade da app)
  function simula(al, base, min, rnd = Math.random) {
    const V = [], H = []; for (let v = Math.ceil(Math.max(min, base * 0.7) / 5) * 5; v <= Math.min(400, base * 1.3); v += 5) V.push(v); if (!V.includes(base)) V.push(base);
    for (let h = -0.3; h < 0.31; h += 0.03) H.push(+h.toFixed(2));
    const M = al.map(a => { const q = a.b.map((t, i) => [t, a.g[i] || [0, 0]]).filter(x => x[0][0] <= META.tiros), f0 = a.f || 1, m = cm(1, a.d);
      return V.map(v => { const f = f0 * v / base - 1; return H.map(h => { let s = 0; for (const [t, g] of q) s += 1 / (1 + Math.exp((Math.hypot(t[1] + f * g[0] * m, t[2] + (f * g[1] + h) * m - 74) - 14) / 4)); return s / q.length; }); }); });
    const melhor = ix => { let o = null; const por = V.map((v, i) => { let r = null; H.forEach((h, j) => { let s = 0; for (const x of ix) s += M[x][i][j]; s /= ix.length; if (!r || s > r.m) r = { v, h, m: s }; }); return r; }); for (const x of por) if (!o || x.m > o.m) o = x; return { o, b: por[V.indexOf(base)] }; };
    const t = melhor(al.map((_, i) => i)), d = Math.sign(t.o.v - base); let c = 0; const B = 120;
    if (d) for (let z = 0; z < B; z++) { const r = melhor(al.map(() => Math.floor(rnd() * al.length))); if (Math.sign(r.o.v - base) === d) c++; }
    return { v: t.o.v, h: t.o.h, m: t.o.m, mb: t.b.m, certeza: c / B, n: V.length };
  }
  // Junta a simulação e os testes já feitos. t = [{v, m}]; ao fim de 5 valores fica com o melhor, para não andar às voltas
  function escolhe(s, b, t, p, min) {
    const m = t.slice().sort((x, y) => y.m - x.m || Math.abs(x.v - b) - Math.abs(y.v - b))[0] || { v: b };
    if (t.length >= 5) return m.v === b ? { v: b, por: 'fim' } : { v: m.v, por: 'volta' };
    if (s.v !== b && s.certeza >= 0.7 && !t.some(x => x.v !== b && Math.abs(x.v - s.v) < 8)) return { v: s.v, por: 'simula' };
    return proximo(b, t, null, Math.sign(s.v - b), p, min);
  }
  const api = { escolhe, RAMPA, PUXA, velocidade, simula, estima, proximo, COB, abrigo, espreita, baixo, tapa, MINIMO, alvo, MATA, morte, PUXAO, inclina, acerto, refaz, guia, medicao, estaveis, REAL, vez, fisher, compara, RECUO, mirou, mediana, PERTO, perto, rajadaPerto, recuo, META, rajada, SEG, anda, janela, decide, MIRAS, ARMAS, TIROS, K0, DEDO, acel, MIN, R, passo, valores, baralha, ganho, cm, acerta, eixos, dot, media, chave, resumo };
  if (typeof module !== 'undefined') module.exports = api; else g.N = api;
})(this);
