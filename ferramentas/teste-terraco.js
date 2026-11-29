// Casa com terraço: sobe a escada de fora, anda no telhado sem cair e desce. Rodar: node ferramentas/teste-terraco.js
const path = require('path'); process.chdir(path.join(__dirname, '..'));
const S = require('../public/shared.js'), F = require('../public/fisica.js');
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const DT = 1 / 30;
(async () => {
  const R = await F.carregar();
  const m = S.criarMapa(); m.tTeam = new Int8Array(S.W * S.H).fill(-1); m.prep = false;
  const fis = F.criar(R, S, m), T = S.TILE;
  const andar = (p, inp, seg) => { for (let k = 0; k < Math.round(seg / DT); k++) { fis.passoJogador(p, inp, DT); fis.atualizar(); } };
  for (const e of m.esc.filter(e => e.fora)) {
    const sobe = e.dir === 'x+' ? 1 : -1, yMeio = (e.y0 + e.y1) / 2;
    // começa no pé da escada, um quadrado antes
    const x0 = sobe > 0 ? e.x0 - 20 : e.x1 + 20;
    const p = { id: 1, x: x0, y: yMeio, z: 0, vx: 0, vy: 0, vz: 0, chao: true, team: 0, mult: 1, est: 100 };
    andar(p, { mx: sobe }, 2.2);
    const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T), a = m.andar[ty * S.W + tx];
    ok(p.z > S.LAJE - 6 && (a === 1 || a === 5 || a === 6), `escada (${e.tx0},${e.ty0}) ${e.dir}: chegou no terraço a ${(p.z * S.ESC).toFixed(2)} m (quadrado andar=${a})`);
    // anda no telhado para os lados por 1 s: não pode cair
    // vai até o meio do telhado (4x4 quadrados) e dá uma volta pequena
    const cx = (sobe > 0 ? e.x1 + 2 * T : e.x0 - 2 * T), cy = yMeio - T;
    for (let k = 0; k < 60; k++) { const dx = cx - p.x, dy = cy - p.y, d = Math.hypot(dx, dy) || 1; andar(p, { mx: dx / d * Math.min(1, d / 30), my: dy / d * Math.min(1, d / 30) }, DT); }
    andar(p, { my: 1 }, 0.15); andar(p, { mx: 1 }, 0.15); andar(p, { my: -1 }, 0.15);
    ok(p.z > S.LAJE - 6, `  andando no terraço: continua lá em cima (${(p.z * S.ESC).toFixed(2)} m)`);
  }
  process.exit(0);
})();
