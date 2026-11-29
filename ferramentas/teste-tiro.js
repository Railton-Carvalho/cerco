// teste automático do servidor (roda no npm test e na Action do GitHub)
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const { Sala } = require(require('path').join(__dirname, '..', 'sala.js'));
const S = require(require('path').join(__dirname, '..', 'public', 'shared.js'));
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const T = S.TILE;
const nova = () => { const s = new Sala(srv, 'T', { nome: 't', criador: 'x', cfg: { tam: 1, meta: 99999, bots: true } }); s.comecar(); const [a, b] = [...s.jogadores.values()]; for (const p of [a, b]) { p.bot = false; p.inp = {}; } return [s, a, b]; };
// corredor E–O livre (mapa ampliado moveu morro/árvore para cima das coords fixas antigas 40,27)
const corredorEO = (mapa, n = 28) => {
  const livre = (tx, ty) => tx > 1 && ty > 1 && tx < S.W - 2 && ty < S.H - 2 && !mapa.solid[S.I(tx, ty)] && !(mapa.andar && mapa.andar[S.I(tx, ty)]) && mapa.floor[S.I(tx, ty)] !== S.CHAO.AGUA;
  for (let ty = 8; ty < S.H - 8; ty++) for (let tx = 8; tx < S.W - n - 8; tx++) {
    let bom = true, h0 = S.alturaEm(mapa, tx * T + 20, ty * T + 20);
    for (let k = 0; k <= n && bom; k++) { if (!livre(tx + k, ty) || !livre(tx + k, ty - 1) || !livre(tx + k, ty + 1)) bom = false; else if (Math.abs(S.alturaEm(mapa, (tx + k) * T + 20, ty * T + 20) - h0) > 4) bom = false; }
    if (bom) return [tx, ty];
  }
  return [10, 10];
};
// 1) segurar o botão: pistola (semiautomática) atira várias vezes sozinha
{
  const [s, a] = nova(); a.inv[0] = S.novaArma('pistola', 0); a.sel = 0; S.guardar(a.inv, 'leve', 60);
  const p0 = a.inv[0].p; for (let i = 0; i < 30; i++) { a.inp = { f: true }; s.tick(); s.fxs = []; }
  ok(p0 - a.inv[0].p >= 3, `pistola segurando 1 s: ${p0 - a.inv[0].p} tiros (cadência 0,24 s)`);
}
// 2) precisão: 40 tiros de fuzil parado num alvo a 25 m -> quantos acertam
{
  let acertos = 0, total = 0;
  for (let rep = 0; rep < 40; rep++) {
    const [s, a, b] = nova();
    const [tx, ty] = corredorEO(s.mapa, 28);
    a.x = tx * T + 20; a.y = ty * T + 20; b.x = a.x + 830; b.y = a.y; a.ang = 0; a.pitch = 0; a.vx = a.vy = 0; b.vx = b.vy = 0; b.hp = 10000; b.eq = { colete: null, capacete: null };
    a.inv[0] = S.novaArma('rifle', 0); a.sel = 0; a.proxTiro = 0; a.ultTiroT = -9;
    const hp0 = b.hp; s.atirar(a); for (let i = 0; i < 20; i++) { a.inp = {}; b.inp = {}; s.atualizarBalas(); }
    total++; if (b.hp < hp0) acertos++;
  }
  ok(acertos >= 34, `fuzil parado a 25 m: ${acertos}/${total} acertos`);
}
// 3) compensação de atraso: alvo correndo; quem atira com ping de 150 ms mira onde via o alvo (no passado)
{
  const [s, a, b] = nova();
  const [tx, ty] = corredorEO(s.mapa, 28);
  a.ws = { rtt: 150, send() {} }; a.x = tx * T + 20; a.y = ty * T + 20; b.x = a.x + 600; b.y = a.y - 90; b.hp = 10000; b.eq = { colete: null, capacete: null };
  a.inv[0] = S.novaArma('sniper', 0); a.sel = 0;
  // o alvo corre para cima (+y); guardamos onde ele estava 4 passos atrás e o atirador mira lá
  const passado = []; for (let i = 0; i < 10; i++) { b.inp = { mx: 1, corre: true }; b.vivo = true; s.tick(); s.fxs = []; passado.push({ x: b.x, y: b.y }); }
  const alvo = passado[passado.length - 1 - 4]; a.ang = Math.atan2(alvo.y - a.y, alvo.x - a.x); a.pitch = -0.02; a.proxTiro = 0; a.ultTiroT = -9;
  const hp0 = b.hp; s.atirar(a); for (let i = 0; i < 10; i++) s.atualizarBalas();
  ok(b.hp < hp0, `alvo correndo, atirador com ping 150 ms mirando onde via: ${b.hp < hp0 ? 'acertou' : 'errou'}`);
}
// 3b) inimigo CORRENDO de lado, com ping e folga de interpolação reais da tela (100 a 300 ms): o atirador mira
// exatamente onde a tela dele mostrava o inimigo. Antes o servidor supunha 70 ms fixos de folga e a bala passava atrás.
{
  // faixa larga e plana (o alvo corre de lado e não pode bater em parede)
  const faixa = mapa => { const livre = (x, y) => !mapa.solid[S.I(x, y)] && !(mapa.andar && mapa.andar[S.I(x, y)]) && mapa.floor[S.I(x, y)] !== S.CHAO.AGUA;
    for (let y = 10; y < S.H - 10; y++) for (let x = 8; x < S.W - 40; x++) { let bom = true; const h0 = S.alturaEm(mapa, x * T + 20, y * T + 20);
      for (let k = 0; k <= 18 && bom; k++) for (let dy = -5; dy <= 5; dy++) if (!livre(x + k, y + dy) || Math.abs(S.alturaEm(mapa, (x + k) * T + 20, (y + dy) * T + 20) - h0) > 3) { bom = false; break; }
      if (bom) return [x, y]; } return [10, 10]; };
  const caso = (rtt, folga, comComp, arma = 'sniper') => {
    let acertos = 0;
    for (let rep = 0; rep < 8; rep++) {
      const [s, a, b] = nova();
      const [tx, ty] = faixa(s.mapa);
      a.ws = { rtt, send() {} }; a.folga = folga; a.x = tx * T + 20; a.y = ty * T + 20; a.inp = {};
      b.x = a.x + 600; b.y = a.y - 190; b.hp = 10000; b.eq = { colete: null, capacete: null }; b.cls = 'atirador';
      a.inv[0] = S.novaArma(arma, 0); a.sel = 0;
      const pas = []; for (let i = 0; i < 20 + rep; i++) { b.inp = { my: 1, corre: true }; a.inp = {}; s.tick(); pas.push({ x: b.x, y: b.y, z: s.alt(b) + b.z }); }
      // onde a tela do atirador mostrava o inimigo quando ele clicou: ping + folga atrás (entre dois passos)
      const d = (rtt + folga) / (S.DT * 1000), i0 = pas.length - 1 - Math.floor(d), i1 = Math.max(0, i0 - 1), k = d - Math.floor(d);
      const vx = pas[i0].x + (pas[i1].x - pas[i0].x) * k, vy = pas[i0].y + (pas[i1].y - pas[i0].y) * k;
      const olho = s.alt(a) + a.z + S.alturaOlho(false, false), dist = Math.hypot(vx - a.x, vy - a.y);
      a.ang = Math.atan2(vy - a.y, vx - a.x); a.pitch = Math.atan2(pas[i0].z + 40 - olho, dist); a.proxTiro = 0; a.ultTiroT = -9; a.bloom = 0; a.inp = { ads: true }; a.agach = true;
      const hp0 = b.hp; s.atirar(a); if (!comComp) for (const bl of s.balas) bl.lag = false; for (let i = 0; i < 12; i++) { b.inp = { my: 1, corre: true }; a.inp = {}; s.tick(); }
      if (b.hp < hp0) acertos++;
    }
    return acertos;
  };
  for (const [rtt, folga, arma] of [[40, 100, 'sniper'], [150, 200, 'sniper'], [250, 300, 'sniper'], [150, 200, 'rifle'], [150, 200, 'smg']]) {
    const novo = caso(rtt, folga, true, arma), velho = caso(rtt, folga, false, arma);
    ok(novo >= 7, `${S.ITENS[arma].nome}: inimigo correndo, ping ${rtt} ms + folga ${folga} ms: ${novo}/8 acertos (sem a compensação: ${velho}/8)`);
  }
}
// 4) árvore: bala passa do lado do tronco (dentro do quadrado antigo) e acerta o alvo
{
  const [s, a, b] = nova(); const m = s.mapa;
  let t = null; for (let i = 0; i < S.W * S.H && !t; i++) if (m.solid[i] === 6) { const x = i % S.W, y = (i / S.W) | 0; if (!m.solid[i - 1] && !m.solid[i + 1] && !m.solid[i - S.W] && !m.solid[i + S.W] && !m.solid[i - 2] && !m.solid[i + 2] && x > 5 && x < S.W - 6) t = [x, y]; }
  const cy = t[1] * 40 + 20 + 15; // passa 15 px ao lado do centro do tronco (antes batia no quadrado invisível)
  a.x = t[0] * 40 + 20 - 120; a.y = cy; b.x = t[0] * 40 + 20 + 120; b.y = cy; a.ang = 0; a.pitch = 0; b.hp = 10000; b.eq = { colete: null, capacete: null };
  a.inv[0] = S.novaArma('sniper', 0); a.sel = 0; a.proxTiro = 0; a.ultTiroT = -9;
  const hp0 = b.hp; s.atirar(a); for (let i = 0; i < 10; i++) s.atualizarBalas();
  ok(b.hp < hp0, `tiro passando ao lado do tronco: ${b.hp < hp0 ? 'acertou o alvo' : 'parou na árvore'}`);
}
// 5) partida 4x4 rápida para ver se nada quebrou
{
  const s = new Sala(srv, 'T', { nome: 't', criador: 'x', cfg: { tam: 4, meta: 99999, bots: true } }); s.comecar(); let erros = 0;
  for (let i = 0; i < 30 * 120; i++) { try { s.tick(); } catch (e) { erros++; if (erros < 2) console.log(e.stack.split('\n').slice(0, 3).join(' | ')); } s.fxs = []; s.tcs = []; }
  ok(!erros, `partida 4x4 de 2 min sem erro (abates: ${[...s.jogadores.values()].reduce((x, p) => x + p.stats.abates, 0)})`);
}
