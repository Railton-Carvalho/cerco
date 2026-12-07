// Trem de carga: trilho no lugar do túnel, para na Estação Carema, larga 3 bolsas de carga e atropela quem fica no trilho.
// Rodar: node ferramentas/teste-trem.js
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const path = require('path');
const { Sala } = require(path.join(__dirname, '..', 'sala.js'));
const S = require(path.join(__dirname, '..', 'public', 'shared.js'));
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const T = S.TILE, TR = S.TREM, E = S.ESTACAO;

// mapa: leito de brita de borda a borda, plano, e a estação no eixo
const m = S.criarMapa();
let semTrilho = 0; for (let x = 1; x < S.W - 1; x++) for (let y = TR.y0; y <= TR.y1; y++) { const i = S.I(x, y); if (m.floor[i] !== S.CHAO.TRILHO && !m.curva[i]) semTrilho++; }
ok(semTrilho === 0, 'leito do trilho atravessa o mapa inteiro (só a estrada cruza por cima)');
let solido = 0; for (let x = 1; x < S.W - 1; x++) for (let y = TR.y0; y <= TR.y1; y++) if (m.solid[S.I(x, y)]) solido++;
ok(solido === 0, `nada sólido em cima do trilho (${solido})`);
let alto = 0; for (let cx = 0; cx <= S.W; cx++) for (let cy = TR.y0; cy <= TR.y1 + 1; cy++) alto = Math.max(alto, Math.abs(m.alt[cy * (S.W + 1) + cx]));
ok(alto < 0.01, `leito plano no nível 0 (maior desnível ${alto.toFixed(3)} m)`);
ok(S.TUNEL === undefined && !Object.values(S.CHAO).includes(undefined), 'o túnel saiu do mapa');
ok((E.x0 + E.x1 + 1) / 2 * T === S.MW / 2, 'estação no eixo do mapa (mesma distância das duas bases)');
ok(E.portas.every(([x, y]) => !m.solid[S.I(x, y)]) && m.floor[S.I(100, 95)] === S.CHAO.CASA, 'estação com portas abertas e saguão');
ok(E.loot.every(([x, y]) => m.floor[S.I(x, y)] === S.CHAO.CALCADA && !m.solid[S.I(x, y)]), 'pontos de carga em cima da plataforma');

const sala = new Sala(srv, 'T', { nome: 't', criador: 'a', cfg: { tam: 1, meta: 99999, bots: true } }); sala.comecar();
const [vit, outro] = [...sala.jogadores.values()];
for (const p of [vit, outro]) { p.bot = false; p.inp = {}; p.naPartida = true; p.vivo = true; p.estado = ''; p.ws = { send() {} }; }
outro.x = 300; outro.y = 300;
sala.t = Math.max(sala.t, S.PREP + 1);
for (const a of sala.agenda) a.t = 1e9;
const n0 = sala.bolsas.length;
sala.evento('trem');
ok(sala.trem && (sala.trem.dir > 0 ? sala.trem.x < 0 : sala.trem.x > S.MW), 'o trem nasce fora do mapa, atrás de um dos muros');
// alguém parado no trilho no caminho do trem
const dir = sala.trem.dir;
vit.x = dir > 0 ? 2000 : S.MW - 2000; vit.y = TR.yC * T + 10; vit.z = 0;
let parou = -1, morreu = -1, mortoPor = null;
const fx0 = sala.fx.bind(sala); sala.fx = f => { if (f.k === 'kill' && f.idb === vit.id) mortoPor = f.w; fx0(f); };
for (let i = 0; i < 30 * 120 && sala.trem; i++) {
  sala.atualizarTrem(); sala.t += S.DT;
  if (morreu < 0 && !vit.vivo) morreu = i;
  if (parou < 0 && sala.trem && sala.trem.fase === 1) parou = i;
}
ok(morreu >= 0 && mortoPor === 'trem', `quem fica no trilho é atropelado e morre (aparece "${mortoPor}" no feed)`);
ok(parou > 0, `o trem freia e para na estação (${(parou / 30).toFixed(1)} s depois de aparecer)`);
const novas = sala.bolsas.slice(n0).filter(b => b.dono === 'Trem de carga');
ok(novas.length === 3, `largou ${novas.length} bolsas de carga`);
ok(novas.every(b => b.itens.some(x => x && S.ARMAS[x.id]) && b.itens.some(x => x && ['colete', 'capacete', 'mochila'].includes(x.id))), 'cada bolsa tem arma e proteção');
ok(novas.every(b => Math.abs(b.y - (E.py0 + 1) * T - 20) < 1 && b.x > E.px0 * T && b.x < (E.px1 + 1) * T), 'as bolsas ficam na plataforma');
ok(!sala.trem, 'depois da parada ele vai embora e some do outro lado');
// parado não atropela: quem atravessa o trilho com ele parado não morre
sala.evento('trem'); while (sala.trem.fase !== 1) { sala.atualizarTrem(); sala.t += S.DT; }
outro.x = S.MW / 2; outro.y = TR.yC * T; outro.vivo = true; outro.hp = 100; outro.estado = '';
sala.atualizarTrem();
ok(outro.vivo && outro.hp === 100, 'com o trem parado na estação, dá para passar do lado sem morrer');
// carro no trilho explode
const c = sala.carros.find(v => !v.morto); while (sala.trem.fase === 1) { sala.atualizarTrem(); sala.t += S.DT; }
c.x = sala.trem.x + sala.trem.dir * 200; c.y = TR.yC * T; c.vx = c.vy = 0;
for (let i = 0; i < 30 * 5; i++) { sala.atualizarTrem(); sala.t += S.DT; }
ok(c.morto, 'carro parado no trilho explode quando o trem passa');
// snapshot leva o trem para a tela
const snap = []; for (const p of [vit, outro]) { p.vivo = true; p.ws = { send: t => snap.push(t) }; }
sala.nTickSnap = 0; sala.enviarSnapshot();
ok(snap.some(t => t.includes('"Tr":[')), 'o retrato enviado para a tela tem a posição do trem');
process.exit(process.exitCode || 0);
