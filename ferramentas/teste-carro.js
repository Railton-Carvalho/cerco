// R3b: carros com a física do Rapier. Rodar: node ferramentas/teste-carro.js
const path = require('path'); process.chdir(path.join(__dirname, '..')); process.env.CERCO_QUIETO = '1';
const S = require('../public/shared.js');
const { Sala, fisicaPronta } = require('../sala.js');
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const T = S.TILE, DT = S.DT;
fisicaPronta.then(R => {
  if (!R) { ok(false, 'Rapier não carregou'); return; }
  const s = new Sala(srv, 'C', { nome: 't', criador: 'x', cfg: { tam: 1, meta: 99999, bots: false } }); s.comecar(); s.t = 60;
  const m = s.mapa, fis = s.fis; m.prep = false;
  const livre = (tx, ty) => tx > 1 && ty > 1 && tx < S.W - 2 && ty < S.H - 2 && !m.solid[S.I(tx, ty)] && !m.andar[S.I(tx, ty)] && m.floor[S.I(tx, ty)] !== S.CHAO.AGUA;
  const area = (tx, ty, w, h) => { for (let y = ty - h; y <= ty + h; y++) for (let x = tx - w; x <= tx + w; x++) if (!livre(x, y)) return false; return true; };
  const plano = (tx, ty, w) => Math.abs(S.alturaEm(m, (tx - w) * T, ty * T) - S.alturaEm(m, (tx + w) * T, ty * T)) < 3;
  let nid = 900;
  const carro = (x, y, ang = 0) => { const c = s.novoCarro(nid++, { x, y, ang, tipo: 'sedan', team: -1 }); c.motTeam = -1; return c; };
  const dirigir = (c, inp, seg) => { let bat = null; for (let k = 0; k < Math.round(seg / DT); k++) { const b = fis.passoCarro(c, inp, DT); if (b && !bat) bat = b; fis.atualizar(); } return bat; };

  // 1) reta: acelera no plano como o carro antigo
  { let p0 = null; for (let ty = 10; ty < S.H - 10 && !p0; ty++) for (let tx = 10; tx < S.W - 40 && !p0; tx++) if (area(tx + 12, ty, 14, 2) && plano(tx + 12, ty, 14)) p0 = [tx, ty];
    const a = carro(p0[0] * T + 20, p0[1] * T + 20), b = Object.assign({}, carro(p0[0] * T + 20, p0[1] * T + 20));
    dirigir(a, { acel: 1 }, 2); for (let k = 0; k < 60; k++) S.passoCarro(m, b, { acel: 1 }, DT);
    ok(Math.abs(a.x - b.x) < 20, `aceleração igual à antiga: nova ${((a.x - p0[0] * T - 20) * S.ESC).toFixed(1)} m, antiga ${((b.x - p0[0] * T - 20) * S.ESC).toFixed(1)} m em 2 s`); }

  // 2) parede: bate, para e avisa a batida (para o dano)
  { let alvo = null; for (let i = 0; i < m.solid.length && !alvo; i++) { const tx = i % S.W, ty = (i / S.W) | 0; if (m.solid[i] === 1 && !m.andar[i] && [-1, 0, 1].every(d => m.solid[S.I(tx, ty + d)] === 1) && area(tx - 8, ty, 6, 2) && plano(tx - 8, ty, 6)) alvo = [tx, ty]; }
    const c = carro((alvo[0] - 12) * T, alvo[1] * T + 20); const bat = dirigir(c, { acel: 1 }, 3);
    ok(bat && bat.imp > 100 && c.x + 72 < alvo[0] * T + 8, `bateu na parede a ${(bat ? bat.imp * S.ESC * 3.6 : 0).toFixed(0)} km/h e parou antes dela (frente a ${((alvo[0] * T - c.x - 72) * S.ESC).toFixed(2)} m)`); }

  // 3) árvore: passa raspando ao lado do tronco (o carro antigo batia no quadrado inteiro)
  { let ar = null; for (let i = 0; i < m.solid.length && !ar; i++) { const tx = i % S.W, ty = (i / S.W) | 0; if (m.solid[i] === 6 && area(tx - 8, ty + 2, 7, 1) && area(tx + 8, ty + 2, 7, 1) && livre(tx, ty + 1) && livre(tx, ty + 2) && livre(tx, ty + 3) && plano(tx, ty + 2, 8)) ar = [tx, ty]; }
    if (!ar) ok(false, 'sem árvore boa para o teste');
    else { const y = ar[1] * T + 20 + 52; // centro do carro a 1,56 m do tronco: lateral a 0,61 m do tronco, dentro do quadrado vizinho
      const a = carro((ar[0] - 8) * T, y), b = Object.assign({}, carro((ar[0] - 8) * T, y));
      dirigir(a, { acel: 1 }, 2.5); let batAnt = null; for (let k = 0; k < 75; k++) { const r = S.passoCarro(m, b, { acel: 1 }, DT); if (r && !batAnt) batAnt = r; }
      ok(a.x > (ar[0] + 3) * T, `passou ao lado do tronco (nova: ${a.x > (ar[0] + 3) * T ? 'passou' : 'bateu'} · antiga: ${batAnt ? 'batia no quadrado' : 'passava'})`); } }

  // 4) saco de areia segura o carro
  { let sx = null; for (let i = 0; i < m.solid.length && !sx; i++) { const tx = i % S.W, ty = (i / S.W) | 0; if (m.solid[i] === 4 && !m.andar[i] && [-1, 0, 1].every(d => m.solid[S.I(tx, ty + d)] === 4 || area(tx - 6, ty, 4, 1)) && area(tx - 7, ty, 5, 1) && plano(tx - 6, ty, 5)) sx = [tx, ty]; }
    if (!sx) ok(true, 'sem saco de areia isolado (pulado)');
    else { const c = carro((sx[0] - 9) * T, sx[1] * T + 20); dirigir(c, { acel: 1 }, 2.5); ok(c.x < sx[0] * T + 40, `saco de areia segura o carro (${c.x < sx[0] * T + 40})`); } }

  // 5) morro: devagar sobe e desce colado no chão; rápido pode decolar na crista e pousa de volta
  { let mx0, my0, rr, x0 = null; for (const mo of S.MORROS) { [mx0, my0, rr] = mo; for (let k = rr + 6; k > rr - 2 && !x0; k--) if (area(Math.round(mx0 - k), my0, 3, 1) && [0, 1, 2, 3, 4, 5, 6].every(j => livre(Math.round(mx0 - k) + j, my0))) x0 = Math.round(mx0 - k); if (x0) break; }
    { const c = carro(x0 * T, my0 * T + 20); let maxZ = 0, subiu = 0;
      for (let k = 0; k < 150; k++) { fis.passoCarro(c, { acel: 0.3 }, DT); fis.atualizar(); maxZ = Math.max(maxZ, c.z); subiu = Math.max(subiu, S.alturaEm(m, c.x, c.y) * S.ESC); }
      ok(c.x > (x0 + 6) * T && maxZ < 15, `morro devagar: andou ${((c.x - x0 * T) * S.ESC).toFixed(1)} m, subiu até ${subiu.toFixed(1)} m, colado no chão (folga máx ${(maxZ * S.ESC).toFixed(2)} m)`); }
    { const c = carro(x0 * T, my0 * T + 20); let maxZ = 0, ar = 0;
      for (let k = 0; k < 150; k++) { fis.passoCarro(c, { acel: k < 90 ? 1 : 0 }, DT); fis.atualizar(); maxZ = Math.max(maxZ, c.z); if (c.chao === false) ar++; }
      ok(isFinite(c.x) && c.chao !== false && c.z === 0, `morro rápido: ${ar ? "decolou (" + (ar / 30).toFixed(1) + " s no ar, até " + (maxZ * S.ESC).toFixed(2) + " m)" : "não decolou"} e terminou no chão`); } }

  // 6) quem está a pé esbarra no carro parado
  { let p0 = null; for (let ty = 10; ty < S.H - 10 && !p0; ty++) for (let tx = 10; tx < S.W - 20 && !p0; tx++) if (area(tx, ty, 6, 3) && plano(tx, ty, 6)) p0 = [tx, ty];
    const c = carro(p0[0] * T + 20, p0[1] * T + 20, Math.PI / 2); fis.posCarro(c); fis.atualizar();
    const p = { id: 7777, x: (p0[0] - 4) * T, y: p0[1] * T + 20, z: 0, vx: 0, vy: 0, vz: 0, chao: true, team: 0, mult: 1 };
    for (let k = 0; k < 60; k++) { fis.passoJogador(p, { mx: 1 }, DT); fis.atualizar(); }
    ok(p.x < c.x - 30, `jogador a pé parou no carro (a ${((c.x - p.x) * S.ESC).toFixed(2)} m do centro)`); fis.tirarCarro(c.id); }

  // 7) partida com carros andando e batendo: sem erro e custo baixo
  { let erros = 0; const t0 = performance.now();
    for (let k = 0; k < 30 * 30; k++) { for (const c of s.carros) { c.assentos[0] = 0; } try { s.tick(); } catch (e) { erros++; if (erros < 2) console.log(e.stack.split('\n').slice(0, 3).join(' | ')); } s.fxs = []; s.tcs = []; }
    ok(!erros, `30 s de partida com ${s.carros.length} carros: sem erro (${((performance.now() - t0) / 900).toFixed(3)} ms por passo)`); }
});
