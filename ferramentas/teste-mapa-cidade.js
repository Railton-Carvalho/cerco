// Mapa da cidade e movimento: nada em cima de rua, casebres longe das estradas, carro chega no posto e no desmanche,
// casas com passagem livre (móveis não fecham caminho) e deslizar (correndo + agachar).
// Rodar: node ferramentas/teste-mapa-cidade.js (também roda no npm test e na Action do GitHub)
const path = require('path'); process.chdir(path.join(__dirname, '..')); process.env.CERCO_QUIETO = '1';
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const S = require('../public/shared.js');
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const m = S.criarMapa(), W = S.W, H = S.H, I = (x, y) => y * W + x;
const ehRua = i => m.floor[i] === S.CHAO.RUA || m.curva[i] === 1;

// 1) nada construído em cima de rua (parede, janela, casa, móvel)
{
  let ruim = 0; const ex = [];
  for (let i = 0; i < W * H; i++) if (ehRua(i) && m.solid[i] && m.solid[i] !== 6 && m.floor[i] !== S.CHAO.TUNEL) { const x = i % W, y = (i / W) | 0; if (x > 0 && y > 0 && x < W - 1 && y < H - 1) { ruim++; if (ex.length < 5) ex.push(`${x},${y}`); } }
  ok(!ruim, `nenhuma parede/objeto em cima de rua (${ruim} ${ex.join(' ')})`);
  let base = 0; for (let i = 0; i < W * H; i++) if (m.curva[i] === 1 && [3, 4, 9].includes(m.floor[i])) base++;
  ok(!base, `estrada não passa por dentro das bases (${base})`);
}
// 2) casebres com folga das estradas
{
  let perto = 0;
  for (const [x, y] of S.CASEBRES) for (let yy = y - 2; yy <= y + 6; yy++) for (let xx = x - 2; xx <= x + 7; xx++) if (m.curva[I(xx, yy)] === 1) perto++;
  ok(!perto, `casebres a 2+ quadrados de qualquer estrada (${perto})`);
}
// 3) dá para chegar de carro (3x3 livres) da avenida até o posto e o pátio do desmanche
{
  const livre3 = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = I(x + dx, y + dy); if (m.solid[i] && m.solid[i] !== 7) return false; } return true; };
  const chega = (x0, y0, x1, y1) => {
    const v = new Uint8Array(W * H), f = [I(x0, y0)]; v[f[0]] = 1;
    while (f.length) { const c = f.pop(); if (c === I(x1, y1)) return true; const x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = I(x + dx, y + dy); if (!v[n] && livre3(x + dx, y + dy)) { v[n] = 1; f.push(n); } } }
    return false;
  };
  const OX = S.OX, OY = S.OY, Po = S.POSTO_L, Ds = S.DESM_L;
  ok(chega(OX + 10, OY + 6, OX + Math.round(Po.cx), OY + Po.y0 + 1), 'carro chega no posto saindo da avenida norte');
  ok(chega(OX + 10, OY + 57, OX + Math.round(Ds.cx), OY + Ds.y0 + 3), 'carro chega no pátio do desmanche saindo da avenida sul');
  ok(chega(OX + 10, OY + 31, S.espelho(OX + 10), OY + 31), 'estrada das bases atravessa a cidade (rotatória no centro)');
}
// 4) avenidas e ruas laterais largas
{
  const larg = (x, y, dx, dy) => { let n = 0; while (m.floor[I(x + dx * n, y + dy * n)] === S.CHAO.RUA) n++; return n; };
  const av = larg(S.OX + 10, S.OY + 3, 0, 1), lat = larg(S.OX + 21, S.OY + 20, 1, 0);
  ok(av >= 7 && lat >= 7, `avenida com ${av} faixas e rua lateral com ${lat} (mínimo 7)`);
}
// 5) casas: móveis existem e nenhum cômodo fica sem saída
{
  let nMov = 0; for (let i = 0; i < W * H; i++) if (m.movel[i]) nMov++;
  ok(nMov >= 20, `${nMov} móveis dentro das casas`);
  // todo quadrado livre de casa alcança a rua/campo (andando de quadrado em quadrado)
  const v = new Uint8Array(W * H), f = [];
  for (let i = 0; i < W * H; i++) if (!m.solid[i] && m.floor[i] !== S.CHAO.CASA) { v[i] = 1; f.push(i); }
  while (f.length) { const c = f.pop(), x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = I(x + dx, y + dy); if (n >= 0 && n < W * H && !v[n] && !m.solid[n]) { v[n] = 1; f.push(n); } } }
  let preso = 0; for (let i = 0; i < W * H; i++) if (m.floor[i] === S.CHAO.CASA && !m.solid[i] && !v[i]) preso++;
  ok(!preso, `nenhum canto de casa sem saída (${preso})`);
}
// 6) movimento: arranca rápido, desliza correndo + agachar, pula do carrinho
{
  const p = { x: (S.OX + 10) * S.TILE, y: (S.OY + 6) * S.TILE + 20, z: 0, vx: 0, vy: 0, vz: 0, chao: true, team: 0, mult: 1 };
  S.passoJogador(m, p, { mx: 1, corre: true }, 0.05);
  ok(p.vx >= S.VEL.corre * 0.6, `arranca rápido: ${Math.round(p.vx)} px/s em 0,05 s`);
  for (let i = 0; i < 20; i++) S.passoJogador(m, p, { mx: 1, corre: true }, 1 / 30);
  S.passoJogador(m, p, { mx: 1, corre: true, agacha: true }, 1 / 30);
  ok(p.desliza > 0 && p.vx > S.VEL.corre * 1.3, `correndo + agachar desliza (${Math.round(p.vx)} px/s, correr é ${S.VEL.corre})`);
  for (let i = 0; i < 30; i++) S.passoJogador(m, p, { mx: 1, agacha: true }, 1 / 30);
  ok(!(p.desliza > 0) && p.vx <= S.VEL.agachado + 1, `o carrinho acaba e fica agachado (${Math.round(p.vx)} px/s)`);
  const q = { x: (S.OX + 10) * S.TILE, y: (S.OY + 6) * S.TILE + 20, z: 0, vx: 0, vy: 0, vz: 0, chao: true, team: 0, mult: 1 };
  for (let i = 0; i < 20; i++) S.passoJogador(m, q, { mx: 1, corre: true }, 1 / 30);
  S.passoJogador(m, q, { mx: 1, corre: true, agacha: true }, 1 / 30); S.passoJogador(m, q, { mx: 1, agacha: true, pula: true }, 1 / 30);
  ok(!q.chao && q.vx > S.VEL.corre, 'pula do carrinho levando o embalo');
}
