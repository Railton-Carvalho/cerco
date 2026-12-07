// Telhados que dá para pisar, escadas de mão e pulo só ao apertar. Rodar: node ferramentas/teste-telhado.js
const path = require('path'); process.chdir(path.join(__dirname, '..'));
const S = require('../public/shared.js'), F = require('../public/fisica.js');
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const DT = 1 / 30;
(async () => {
  const R = await F.carregar();
  const m = S.criarMapa(); m.tTeam = new Int8Array(S.W * S.H).fill(-1); m.prep = false;
  const fis = F.criar(R, S, m);
  const duas = m.telh.filter(t => t.tipo === 'duas');
  ok(fis.telhados === m.telh.length && duas.length > 10, `${fis.telhados} telhados com colisão (${duas.length} de duas águas)`);
  ok(new Set(m.escT.map(e => e.telhado)).size === duas.length, `toda casa com telhado de duas águas tem escada de mão (${m.escT.length})`);
  const jog = (x, y, id) => ({ id, x, y, z: 0, vx: 0, vy: 0, vz: 0, chao: true, team: 0, mult: 1, est: 100 });

  // 1) cada escada leva ao telhado (anda até a parede, sobe e pisa no telhado)
  let subiu = 0, id = 1;
  for (const e of m.escT) {
    const p = jog(e.x + e.nx * 60, e.y + e.ny * 60, id++); let pisou = false;
    for (let k = 0; k < 30 * 6 && !pisou; k++) { fis.passoJogador(p, { mx: -e.nx, my: -e.ny }, DT); fis.atualizar(); if (p.chao && p.z > e.topo - 5) pisou = true; }
    if (pisou) subiu++;
  }
  ok(subiu === m.escT.length, `subiu no telhado por ${subiu}/${m.escT.length} escadas`);

  // 2) no telhado dá para andar até a cumeeira sem cair por dentro; e pulando desce para o chão
  { const e = m.escT[0]; const p = jog(e.x + e.nx * 60, e.y + e.ny * 60, id++);
    for (let k = 0; k < 30 * 6 && !(p.chao && p.z > e.topo - 5); k++) { fis.passoJogador(p, { mx: -e.nx, my: -e.ny }, DT); fis.atualizar(); }
    let zMax = 0; for (let k = 0; k < 15; k++) { fis.passoJogador(p, { mx: -e.nx, my: -e.ny }, DT); zMax = Math.max(zMax, p.z); }
    ok(zMax > e.topo + 20, `andando no telhado sobe pela telha (até ${(zMax * S.ESC).toFixed(2)} m)`);
    for (let k = 0; k < 30 * 3; k++) { fis.passoJogador(p, { mx: e.nx, my: e.ny, pula: k === 0 }, DT); fis.atualizar(); }
    ok(p.z < 5 && p.chao, `pulou do telhado e está no chão (${(p.z * S.ESC).toFixed(2)} m)`); }

  // 3) dentro da casa: pé-direito livre, pulo normal
  { const t = duas.find(q => q.alt === S.LAJE); const p = jog((t.x0 + t.x1 + 1) / 2 * S.TILE, (t.y0 + t.y1 + 1) / 2 * S.TILE, id++);
    let top = 0; fis.passoJogador(p, { pula: true }, DT); for (let k = 0; k < 40; k++) { fis.passoJogador(p, {}, DT); top = Math.max(top, p.z); }
    ok(top > 20 && p.chao && p.z < 2, `dentro da casa o pulo é normal (${(top * S.ESC).toFixed(2)} m)`); }

  // 4) segurar o espaço pula uma vez só; apertar de novo pula de novo
  { const e = m.escT[0]; const p = jog(e.x + e.nx * 200, e.y + e.ny * 200, id++);
    let n = 0, antes = true; for (let k = 0; k < 120; k++) { fis.passoJogador(p, { pula: true }, DT); if (antes && !p.chao) n++; antes = p.chao; }
    ok(n === 1, `segurando espaço 4 s: ${n} pulo`);
    n = 0; antes = true; for (let k = 0; k < 120; k++) { fis.passoJogador(p, { pula: (k % 30) >= 10 && (k % 30) < 13 }, DT); if (antes && !p.chao) n++; antes = p.chao; }
    ok(n === 4, `apertando 4 vezes: ${n} pulos`); }
})();
