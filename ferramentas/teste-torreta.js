// Torreta controlada remotamente: montar, vigia automática (cone, trava, fumaça), controle pelo tablet,
// queda do controle com dano no corpo, fim por tempo/munição/vida, conserto do Engenheiro e partida inteira.
// Rodar: node ferramentas/teste-torreta.js (também roda no npm test e na Action do GitHub)
const path = require('path'); process.chdir(path.join(__dirname, '..')); process.env.CERCO_QUIETO = '1';
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const S = require('../public/shared.js');
const { Sala, fisicaPronta } = require('../sala.js');
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const T = S.TILE, TT = S.TORRETA;

// corredor reto, plano e livre de leste a oeste (para a torreta ver o alvo)
const corredor = (mapa, n = 50) => {
  const livre = (tx, ty) => tx > 1 && ty > 1 && tx < S.W - 2 && ty < S.H - 2 && !mapa.solid[S.I(tx, ty)] && !(mapa.andar && mapa.andar[S.I(tx, ty)]) && mapa.floor[S.I(tx, ty)] !== S.CHAO.AGUA && !S.naBase(mapa, tx * T + 20, ty * T + 20, 0) && !S.naBase(mapa, tx * T + 20, ty * T + 20, 1);
  for (let ty = 8; ty < S.H - 8; ty++) for (let tx = 8; tx < S.W - n - 8; tx++) {
    let bom = true; const h0 = S.alturaEm(mapa, tx * T + 20, ty * T + 20);
    for (let k = 0; k <= n && bom; k++) for (const dy of [-1, 0, 1]) { if (!livre(tx + k, ty + dy) || Math.abs(S.alturaEm(mapa, (tx + k) * T + 20, (ty + dy) * T + 20) - h0) > 3) { bom = false; break; } }
    if (bom) return [tx, ty];
  }
  return null;
};

fisicaPronta.then(() => {
  const nova = (tam = 1) => {
    const s = new Sala(srv, 'T', { nome: 't', criador: 'x', cfg: { tam, meta: 99999, bots: true } }); s.comecar(); s.t = 60;
    const ps = [...s.jogadores.values()];
    for (const p of ps) { p.bot = false; p.inp = {}; p.vx = p.vy = p.vz = 0; p.eq = { colete: null, capacete: null }; p.hp = 100; p.chao = true; p.z = 0; p.cls = 'atirador'; }
    // o servidor limpa s.fxs a cada retrato: guarda todos os efeitos em s.log
    s.log = []; const fx0 = s.fx.bind(s); s.fx = o => { s.log.push(o); fx0(o); };
    return [s, ps];
  };
  const passo = (s, n, antes) => { for (let i = 0; i < n; i++) { if (antes) antes(); s.tick(); s.fxs = []; s.tcs = []; } };
  const lugar = corredor(nova()[0].mapa);
  if (!lugar) { ok(false, 'não achei um corredor livre no mapa para o teste'); return; }
  const [cx, cy] = lugar, X0 = cx * T + 20, Y0 = cy * T + 20;
  // a (dono) no começo do corredor olhando para leste; b (inimigo) mais à frente
  const montar = (s, a, b) => {
    a.x = X0; a.y = Y0; a.ang = 0; a.pitch = 0; a.z = 0; a.chao = true;
    b.x = X0 + 40 * T; b.y = Y0; b.z = 0; // bem longe, fora do alcance da vigia
    a.inv[1] = null; S.guardar(a.inv, 'torreta', 1); a.sel = a.inv.findIndex(x => x && x.id === 'torreta');
    s.usarItem(a); return s.torretas.find(o => o.dono === a.id);
  };

  // 1) loja, item e montagem
  {
    ok(S.ITENS.torreta && S.LOJA.some(l => l[0] === 'torreta' && l[2] === 1000 && l[3] === 1), 'torreta na loja por $1.000, liberada para qualquer nível');
    const [s, [a, b]] = nova();
    const tt = montar(s, a, b);
    ok(!!tt && !a.inv.some(x => x && x.id === 'torreta'), `montou a torreta à frente (${tt ? Math.round(Math.hypot(tt.x - a.x, tt.y - a.y)) : '-'} px) e gastou o item`);
    ok(tt && tt.hp === TT.hpMax && tt.mun === TT.municao && Math.abs(tt.fim - s.t - TT.duracao) < 0.01, `vida ${TT.hpMax}, ${TT.municao} balas, ${TT.duracao} s`);
    // limite de 1 por jogador
    S.guardar(a.inv, 'torreta', 1); a.sel = a.inv.findIndex(x => x && x.id === 'torreta'); a.ang = Math.PI / 2; s.usarItem(a);
    ok(s.torretas.length === 1 && a.inv.some(x => x && x.id === 'torreta'), 'só 1 torreta por jogador (a segunda não monta e o item fica)');
  }
  // 2) limite de 2 por time e lugares proibidos
  {
    const [s, ps] = nova(3), meu = ps.filter(p => p.team === 0);
    let n = 0;
    meu.forEach((p, k) => { p.x = X0 + k * 6 * T; p.y = Y0; p.ang = Math.PI / 2; p.z = 0; p.chao = true; S.guardar(p.inv, 'torreta', 1); p.sel = p.inv.findIndex(x => x && x.id === 'torreta'); s.usarItem(p); n = s.torretas.length; });
    ok(n === TT.porTime, `no máximo ${TT.porTime} torretas por time (montou ${n} com 3 jogadores)`);
    const cofre = S.COFRES[0];
    ok(S.lugarTorreta(s.mapa, cofre.x, cofre.y) !== '', `no cofre não pode ("${S.lugarTorreta(s.mapa, cofre.x, cofre.y)}")`);
    let parede = -1; for (let i = 0; i < s.mapa.solid.length && parede < 0; i++) if (s.mapa.solid[i] === 1) parede = i;
    ok(S.lugarTorreta(s.mapa, (parede % S.W) * T + 20, Math.floor(parede / S.W) * T + 20) !== '', 'em cima de parede não pode');
    // porta/portão: vão com parede dos dois lados
    let porta = null; for (let i = S.W * 2; i < s.mapa.solid.length - S.W * 2 && !porta; i++) { const m = s.mapa.solid; if (!m[i] && m[i - 1] === 1 && m[i + 1] === 1) porta = i; }
    ok(porta && S.lugarTorreta(s.mapa, (porta % S.W) * T + 20, Math.floor(porta / S.W) * T + 20) !== '', 'no vão de porta não pode');
  }
  // 3) vigia automática: cone, trava de 0,6 s com bip, depois atira e acerta
  {
    const [s, [a, b]] = nova(); const tt = montar(s, a, b);
    a.x = X0 - 3 * T; // dono sai do caminho
    b.x = tt.x + 15 / S.ESC; b.y = tt.y; b.hp = 10000;
    let trava = 0, primeiroTiro = -1; const t0 = s.t; s.log = [];
    for (let i = 0; i < 60; i++) { b.inp = {}; s.tick(); for (const f of s.log) { if (f.k === 'trava') trava++; if (f.k === 'tiroT' && primeiroTiro < 0) primeiroTiro = s.t - t0; } s.log = []; }
    ok(trava === 1, 'travou no inimigo a 15 m (1 bip de trava)');
    ok(primeiroTiro >= TT.auto.travar - 0.01, `só atira depois de travar ${TT.auto.travar} s (1º tiro em ${primeiroTiro.toFixed(2)} s)`);
    ok(b.hp < 10000, `acertou o inimigo (${Math.round(10000 - b.hp)} de dano em 2 s)`);
    // fora do cone (atrás da torreta): não vê
    const [s2, [a2, b2]] = nova(); const t2 = montar(s2, a2, b2); a2.x = X0 - 3 * T; a2.y = Y0 + 3 * T;
    b2.x = t2.x - 12 / S.ESC; b2.y = t2.y; b2.hp = 10000; let tiros2 = 0;
    s2.log = []; for (let i = 0; i < 60; i++) { b2.inp = {}; s2.tick(); } tiros2 = s2.log.filter(f => f.k === 'tiroT').length;
    ok(tiros2 === 0 && b2.hp === 10000, 'inimigo atrás da torreta (fora do cone de 110°): não atira');
    // longe demais (35 m): não atira
    const [s3, [a3, b3]] = nova(); const t3 = montar(s3, a3, b3); a3.x = X0 - 3 * T; b3.x = t3.x + 35 / S.ESC; b3.y = t3.y; let tiros3 = 0;
    s3.log = []; for (let i = 0; i < 60; i++) { b3.inp = {}; s3.tick(); } tiros3 = s3.log.filter(f => f.k === 'tiroT').length;
    ok(tiros3 === 0, 'inimigo a 35 m (alcance da vigia é 28 m): não atira');
  }
  // 4) granada de fumaça esconde o alvo
  {
    const [s, [a, b]] = nova(); const tt = montar(s, a, b); a.x = X0 - 3 * T;
    b.x = tt.x + 15 / S.ESC; b.y = tt.y; b.hp = 10000;
    s.fumacas.push({ x: (tt.x + b.x) / 2, y: tt.y, fim: s.t + 30 });
    s.log = []; for (let i = 0; i < 60; i++) { b.inp = {}; s.tick(); } const tiros = s.log.filter(f => f.k === 'tiroT').length, trava = s.log.filter(f => f.k === 'trava').length;
    ok(tiros === 0 && trava === 0, 'fumaça entre a torreta e o inimigo: não trava nem atira');
  }
  // 5) controle pelo tablet: 360°, corpo parado, não atira com a própria arma
  {
    const [s, [a, b]] = nova(); const tt = montar(s, a, b);
    a.x = X0 - 3 * T; a.y = Y0 + 3 * T; a.inv[0] = S.novaArma('pistola', 0); a.sel = 0; S.guardar(a.inv, 'leve', 60); const pente0 = a.inv[0].p;
    s.onMsg(a, { t: 'torreta' });
    ok(a.ctlTorreta === tt.id && tt.ctl === a.id, 'T entra no controle da torreta');
    // inimigo atrás (fora do cone automático): no manual dá para girar 360°
    tt.x = X0 + 30 * T; tt.base = 0; // torreta no meio do corredor, vigiando para leste
    b.x = tt.x - 20 / S.ESC; b.y = tt.y; b.hp = 10000;
    const z0 = S.alturaEm(s.mapa, tt.x, tt.y) + tt.z + TT.cano, pt = Math.atan2(S.alturaEm(s.mapa, b.x, b.y) + 36 - z0, Math.hypot(b.x - tt.x, b.y - tt.y));
    const ax = a.x, ay = a.y; s.log = [];
    for (let i = 0; i < 30; i++) { s.onMsg(a, { t: 'in', a: Math.PI, pt, f: true, mx: 1, my: 1 }); b.inp = {}; s.tick(); }
    const tiros = s.log.filter(f => f.k === 'tiroT').length;
    ok(tiros >= 7 && tiros <= 10, `manual atira ~${TT.manual.cadencia}/s (${tiros} tiros em 1 s)`);
    ok(b.hp < 10000, `girou 180° e acertou o inimigo atrás (${Math.round(10000 - b.hp)} de dano)`);
    ok(Math.hypot(a.x - ax, a.y - ay) < 2, 'o corpo do operador fica parado (WASD não anda)');
    ok(a.inv[0].p === pente0, 'não atira com a própria arma enquanto controla');
    // tiro manual vai até 48 m (o automático só 28 m)
    ok(TT.manual.alcance > TT.auto.alcance && Math.round(TT.manual.alcance * S.ESC) === 48, 'alcance manual 48 m');
    // dano no corpo derruba o controle
    s.dano(a, 5, b.id, 'pistola', false);
    ok(!a.ctlTorreta && !tt.ctl && s.log.some(f => f.k === 'operador'), 'corpo do operador levou tiro: o controle cai e avisa (alerta vermelho)');
    s.fxs = [];
    // T de novo entra; T outra vez sai
    s.onMsg(a, { t: 'torreta' }); s.onMsg(a, { t: 'torreta' });
    ok(!a.ctlTorreta, 'T outra vez sai do controle');
  }
  // 6) tiro e explosão destroem a torreta inimiga; tempo e munição acabam
  {
    const [s, [a, b]] = nova(); const tt = montar(s, a, b);
    b.x = tt.x + 6 / S.ESC; b.y = tt.y + 2 * T; b.inv[0] = S.novaArma('rifle', 0); b.sel = 0; b.proxTiro = 0; b.ultTiroT = -9; b.bloom = 0; b.inp = { ads: true }; b.agach = false;
    const olho = s.alt(b) + b.z + S.alturaOlho(false, false), alvoZ = S.alturaEm(s.mapa, tt.x, tt.y) + tt.z + TT.cano - 12, d = Math.hypot(tt.x - b.x, tt.y - b.y);
    b.ang = Math.atan2(tt.y - b.y, tt.x - b.x); b.pitch = Math.atan2(alvoZ - olho, d);
    const hp0 = tt.hp; s.atirar(b); for (let k = 0; k < 10; k++) s.atualizarBalas();
    ok(tt.hp < hp0, `bala inimiga acerta a torreta (${Math.round(hp0 - tt.hp)} de dano)`);
    s.explosao(tt.x + 20, tt.y, S.GRANADA.raio, S.GRANADA.dano, 0, b.team, b.id, false, 0);
    s.explosao(tt.x + 20, tt.y, S.GRANADA.raio, S.GRANADA.dano, 0, b.team, b.id, false, 0);
    ok(!s.torretas.includes(tt) && s.log.some(f => f.k === 'torretaFim' && f.boom), 'granadas destroem a torreta (explode e some)');
    const [s2, [a2, b2]] = nova(); const t2 = montar(s2, a2, b2); t2.fim = s2.t; passo(s2, 1);
    ok(!s2.torretas.length, `some quando acaba o tempo (${TT.duracao} s)`);
    const [s3, [a3, b3]] = nova(); const t3 = montar(s3, a3, b3); t3.mun = 0; passo(s3, 1);
    ok(!s3.torretas.length, 'some quando acaba a munição');
    // tablet: torreta sumiu enquanto controlava -> operador solta sozinho
    const [s4, [a4, b4]] = nova(); const t4 = montar(s4, a4, b4); s4.onMsg(a4, { t: 'torreta' }); t4.fim = s4.t; passo(s4, 2);
    ok(!a4.ctlTorreta, 'controlando e a torreta acabou: volta para o corpo');
  }
  // 7) Engenheiro conserta a torreta aliada segurando E
  {
    const [s, [a, b]] = nova(); const tt = montar(s, a, b); a.cls = 'engenheiro'; tt.hp = 100;
    passo(s, 30, () => { a.inp = { e: true }; });
    ok(tt.hp > 150, `Engenheiro segurando E: +${Math.round(tt.hp - 100)} de vida em 1 s`);
    const [s2, [a2, b2]] = nova(); const t2 = montar(s2, a2, b2); a2.cls = 'atirador'; t2.hp = 100;
    passo(s2, 30, () => { a2.inp = { e: true }; });
    ok(t2.hp === 100, 'outras classes não consertam');
  }
  // 8) partida 4x4 de 2 min com torretas e bots, sem erro
  {
    const s = new Sala(srv, 'T', { nome: 't', criador: 'x', cfg: { tam: 4, meta: 99999, bots: true } }); s.comecar();
    const ps = [...s.jogadores.values()];
    for (const tm of [0, 1]) { const p = ps.find(q => q.team === tm); p.x = X0 + (tm ? 20 : 0) * T; p.y = Y0; p.ang = tm ? Math.PI : 0; p.z = 0; p.chao = true; S.guardar(p.inv, 'torreta', 1); p.sel = p.inv.findIndex(x => x && x.id === 'torreta'); s.usarItem(p); }
    const montadas = s.torretas.length;
    let erros = 0, tiros = 0;
    for (let i = 0; i < 30 * 120; i++) { try { s.tick(); } catch (e) { erros++; if (erros < 2) console.log(e.stack.split('\n').slice(0, 4).join(' | ')); } tiros += s.fxs.filter(f => f.k === 'tiroT').length; s.fxs = []; s.tcs = []; }
    ok(montadas === 2 && !erros, `partida 4x4 de 2 min com ${montadas} torretas sem erro (${tiros} tiros de torreta)`);
  }
});
