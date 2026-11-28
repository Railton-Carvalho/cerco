// teste automático do servidor (roda no npm test e na Action do GitHub)
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const { Sala } = require(require('path').join(__dirname, '..', 'sala.js'));
const S = require(require('path').join(__dirname, '..', 'public', 'shared.js'));
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const T = S.TILE;
const nova = () => { const s = new Sala(srv, 'T', { nome: 't', criador: 'x', cfg: { tam: 1, meta: 99999, bots: true } }); s.comecar(); s.t = 60; const [a, b] = [...s.jogadores.values()]; for (const p of [a, b]) { p.bot = false; p.inp = {}; p.hp = 10000; p.eq = { colete: null, capacete: null }; } return [s, a, b]; };
const e = S.criarMapa().esc[0]; // armazém da esquerda, sobe para x+
console.log('escada', e.tx0, e.ty0, '->', e.tx1, e.ty1, e.dir);
// 1) anda pela escada até em cima e segue na laje
{
  const [s, a] = nova();
  a.x = e.x0 - 30; a.y = (e.y0 + e.y1) / 2; a.z = 0; a.vz = 0; a.chao = true;
  // entra pela porta? começa já dentro do prédio no pé da escada
  let maxZ = 0; for (let i = 0; i < 30 * 4; i++) { a.inp = { mx: 1, my: 0 }; s.tick(); s.fxs = []; maxZ = Math.max(maxZ, a.z); }
  ok(a.z >= S.LAJE - 1 && a.chao, `subiu a escada e está no 2º andar (z ${a.z.toFixed(0)}, x ${(a.x / T).toFixed(1)})`);
  // anda para o lado no 2º andar: continua em cima
  for (let i = 0; i < 30; i++) { a.inp = { mx: 0, my: 1 }; s.tick(); s.fxs = []; }
  ok(a.z >= S.LAJE - 1, `andando no 2º andar continua em cima (z ${a.z.toFixed(0)})`);
  // desce a escada de volta
  a.x = e.x1 - 10; a.y = (e.y0 + e.y1) / 2; a.z = S.LAJE;
  for (let i = 0; i < 30 * 4; i++) { a.inp = { mx: -1, my: 0 }; s.tick(); s.fxs = []; }
  ok(a.z < 2, `desceu a escada (z ${a.z.toFixed(0)})`);
}
// 2) embaixo, a escada pelo lado alto é parede (não teletransporta para cima)
{
  const [s, a] = nova(); a.x = e.x1 + 25; a.y = (e.y0 + e.y1) / 2; a.z = 0;
  for (let i = 0; i < 30 * 2; i++) { a.inp = { mx: -1, my: 0 }; s.tick(); s.fxs = []; }
  ok(a.z < 2 && a.x > e.x1 - 5, `no térreo a parte alta da escada bloqueia (z ${a.z.toFixed(0)})`);
}
// 3) bala de cima para baixo para na laje; tiro de igual para igual no 2º andar acerta
{
  const [s, a, b] = nova(); const m = s.mapa;
  let lx = 0, ly = 0; for (let i = 0; i < m.andar.length; i++) if (m.andar[i] === 1 && m.andar[i + 1] === 1 && m.andar[i + 2] === 1 && m.andar[i + 3] === 1 && m.andar[i + 4] === 1) { lx = i % S.W; ly = (i / S.W) | 0; break; }
  a.x = lx * T + 20; a.y = ly * T + 20; a.z = S.LAJE; b.x = a.x + 30; b.y = a.y; b.z = 0;
  a.ang = 0; a.pitch = -1.2; a.inv[0] = S.novaArma('sniper', 0); a.sel = 0; a.proxTiro = 0; a.ultTiroT = -9; a.chao = true;
  const hp0 = b.hp; s.atirar(a); for (let i = 0; i < 10; i++) s.atualizarBalas();
  ok(b.hp === hp0, 'tiro de cima para baixo para na laje (não atravessa o piso)');
  b.x = a.x + 3 * T; b.z = S.LAJE; a.pitch = 0; a.proxTiro = 0; a.ultTiroT = -9; const hp1 = b.hp; s.atirar(a); for (let i = 0; i < 10; i++) s.atualizarBalas();
  ok(b.hp < hp1, 'no 2º andar, um acerta o outro');
}
// 4) partida 4x4 de 2 min sem erro
{
  const s = new Sala(srv, 'T', { nome: 't', criador: 'x', cfg: { tam: 4, meta: 99999, bots: true } }); s.comecar(); let erros = 0;
  for (let i = 0; i < 30 * 120; i++) { try { s.tick(); } catch (er) { erros++; if (erros < 2) console.log(er.stack.split('\n').slice(0, 3).join(' | ')); } s.fxs = []; s.tcs = []; }
  ok(!erros, `partida 4x4 de 2 min sem erro (${[...s.jogadores.values()].reduce((x, p) => x + p.stats.abates, 0)} abates)`);
}
