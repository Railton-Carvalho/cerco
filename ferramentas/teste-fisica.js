// R1: o mundo do Rapier bate com a física antiga?
// rodar: node ferramentas/teste-fisica.js
const path = require('path'); process.chdir(path.join(__dirname, '..'));
const S = require('../public/shared.js');
const F = require('../public/fisica.js');
const { Sala } = require('../sala.js');
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
let sem = 12345; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
(async () => {
  const R = await F.carregar();
  const sala = new Sala(srv, 'R1', { nome: 't', criador: 'x', cfg: { tam: 1, meta: 99999, bots: false } });
  const m = sala.mapa; m.prep = false;
  let t0 = performance.now(); const fis = F.criar(R, S, m); const tMonta = performance.now() - t0;
  ok(tMonta < 3000, `mundo físico montado em ${tMonta.toFixed(0)} ms (${fis.nColisores} colisores + chão)`);

  // 1) chão: altura do Rapier = altura do mapa (pontos sem sólido)
  let maxErr = 0, n = 0;
  for (let k = 0; k < 4000; k++) {
    const x = 60 + rnd() * (S.MW - 120), y = 60 + rnd() * (S.MH - 120), i = S.I(Math.floor(x / 40), Math.floor(y / 40));
    // embaixo de telhado o raio de cima bate no telhado (que dá para pisar), não no chão: fica de fora
    const tx = Math.floor(x / 40), ty = Math.floor(y / 40), sobTelhado = (m.telh || []).some(t => tx >= t.x0 - 1 && tx <= t.x1 + 1 && ty >= t.y0 - 1 && ty <= t.y1 + 1);
    if (m.solid[i] || (m.andar && m.andar[i]) || sobTelhado) continue; const h = fis.chaoEm(x, y); if (h == null) continue;
    maxErr = Math.max(maxErr, Math.abs(h - S.alturaEm(m, x, y))); n++;
  }
  ok(maxErr * S.ESC < 0.05, `chão igual ao do mapa: maior diferença ${(maxErr * S.ESC * 100).toFixed(1)} cm em ${n} pontos`);

  // 2) paredes: jogador cabe/não cabe igual à física antiga (fora de árvores e sacos, no chão)
  let iguais = 0, tot = 0, dif = [];
  for (let k = 0; k < 6000; k++) {
    const x = 40 + rnd() * (S.MW - 80), y = 40 + rnd() * (S.MH - 80), team = k & 1;
    let perto = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const s = m.solid[S.I(Math.floor(x / 40) + dx, Math.floor(y / 40) + dy)]; if (s === 6 || s === 4) perto = true; }
    if (perto) continue;
    const z = S.alturaEm(m, x, y);
    const antigo = !S.bloqueado(m, x, y, team, 0), novo = fis.livre(x, y, z + 1, team);
    tot++; if (antigo === novo) iguais++; else if (dif.length < 3) dif.push(`(${x | 0},${y | 0}) antigo=${antigo} novo=${novo}`);
  }
  ok(iguais / tot > 0.97, `colisão com paredes igual à antiga em ${(100 * iguais / tot).toFixed(1)}% de ${tot} pontos ${dif.length ? '· ex.: ' + dif.join(' ') : ''}`);

  // 3) linha de visão: Rapier (3D, altura dos olhos) x antiga (2D + morro)
  let vi = 0, vt = 0, soNovo = 0, soAntigo = 0, arvores = 0;
  for (let k = 0; k < 4000; k++) {
    const x0 = 40 + rnd() * (S.MW - 80), y0 = 40 + rnd() * (S.MH - 80), a = rnd() * 6.28, d = 100 + rnd() * 900, x1 = x0 + Math.cos(a) * d, y1 = y0 + Math.sin(a) * d;
    if (x1 < 40 || y1 < 40 || x1 > S.MW - 40 || y1 > S.MH - 40) continue;
    if (m.solid[S.I(Math.floor(x0 / 40), Math.floor(y0 / 40))] || m.solid[S.I(Math.floor(x1 / 40), Math.floor(y1 / 40))]) continue;
    const z0 = S.alturaEm(m, x0, y0) + 54, z1 = S.alturaEm(m, x1, y1) + 50;
    let arv = false; for (let s = 0; s <= 40; s++) { const xx = x0 + (x1 - x0) * s / 40, yy = y0 + (y1 - y0) * s / 40; if (m.solid[S.I(Math.floor(xx / 40), Math.floor(yy / 40))] === 6) arv = true; } if (arv) { arvores++; continue; }
    const antiga = sala.visao(x0, y0, x1, y1), nova = fis.visao(x0, y0, z0, x1, y1, z1);
    vt++; if (antiga === nova) vi++; else if (nova) soNovo++; else soAntigo++;
  }
  ok(vi / vt > 0.9, `linha de visão igual em ${(100 * vi / vt).toFixed(1)}% de ${vt} pares sem árvore no caminho (só a nova vê: ${soNovo} · só a antiga vê: ${soAntigo}) · ${arvores} pares com árvore no meio: agora só o tronco tapa`);

  // 4) velocidade das consultas
  t0 = performance.now(); let hits = 0;
  for (let k = 0; k < 20000; k++) { const x = 40 + rnd() * (S.MW - 80), y = 40 + rnd() * (S.MH - 80), a = rnd() * 6.28; if (fis.raio(x, y, S.alturaEm(m, x, y) + 50, Math.cos(a), Math.sin(a), (rnd() - 0.5) * 0.2, 1500)) hits++; }
  const tRaio = (performance.now() - t0) / 20000 * 1000;
  t0 = performance.now(); for (let k = 0; k < 20000; k++) fis.livre(40 + rnd() * (S.MW - 80), 40 + rnd() * (S.MH - 80), 0, 0);
  const tCap = (performance.now() - t0) / 20000 * 1000;
  ok(tRaio < 20 && tCap < 20, `raio de bala: ${tRaio.toFixed(2)} µs · cápsula do jogador: ${tCap.toFixed(2)} µs (por consulta)`);

  // 5) mudar um quadrado (construir/destruir parede) reflete na física
  let livreI = -1; for (let i = 0; i < m.solid.length && livreI < 0; i++) { const x = i % S.W, y = (i / S.W) | 0; if (x > 10 && y > 10 && x < S.W - 10 && y < S.H - 10 && !m.solid[i] && !m.solid[i + 1] && !m.solid[i - 1] && !m.solid[i + S.W] && !m.solid[i - S.W]) livreI = i; }
  const cx = (livreI % S.W) * 40 + 20, cy = ((livreI / S.W) | 0) * 40 + 20, cz = S.alturaEm(m, cx, cy);
  const antes = fis.livre(cx, cy, cz + 1, 0);
  m.solid[livreI] = 2; fis.mudou(livreI); fis.atualizar(); const depois = fis.livre(cx, cy, cz + 1, 0);
  m.solid[livreI] = 0; fis.mudou(livreI); fis.atualizar(); const tirou = fis.livre(cx, cy, cz + 1, 0);
  ok(antes && !depois && tirou, `construir e destruir parede atualiza a física (livre ${antes} → bloqueado ${!depois} → livre ${tirou})`);

  // 6) porta do time: o dono passa, o inimigo não
  m.solid[livreI] = 3; m.tTeam[livreI] = 0; fis.mudou(livreI); fis.atualizar();
  ok(fis.livre(cx, cy, cz + 1, 0) && !fis.livre(cx, cy, cz + 1, 1), 'porta do time 0: time 0 passa, time 1 bate');
  m.solid[livreI] = 0; fis.mudou(livreI); fis.atualizar();
  // 7) sobrados: piso de cima, escada e porta do 2º andar iguais às regras da outra sessão (S.pisoEm)
  {
    let lajes = 0, lajeOk = 0, esc = 0, escOk = 0, maxE = 0;
    for (let i = 0; i < m.solid.length; i++) {
      const a = m.andar && m.andar[i]; if (!a || m.solid[i]) continue;
      const x = (i % S.W) * 40 + 20, y = ((i / S.W) | 0) * 40 + 20, g = S.alturaEm(m, x, y);
      if (a === 1) { lajes++; const h = fis.chaoEm(x, y, g + S.LAJE + 60) - g; if (Math.abs(h - S.LAJE) < 3) lajeOk++; }
      if (a === 2) { esc++; const h = fis.chaoEm(x, y, g + S.LAJE + 60) - g, r = S.rampaEm(m, x, y); const e = Math.abs(h - r); maxE = Math.max(maxE, e); if (e < 0.25 / S.ESC) escOk++; }
    }
    ok(lajes > 0 && lajeOk === lajes, `laje do 2º andar no lugar certo: ${lajeOk}/${lajes} quadrados a 3,6 m`);
    ok(esc > 0 && escOk === esc, `escadas: ${escOk}/${esc} quadrados com degrau na altura da rampa (maior diferença ${(maxE * S.ESC * 100).toFixed(0)} cm) · ${fis.degraus} degraus`);
    let portas = 0, portaOk = 0;
    for (let i = 0; i < m.solid.length; i++) if (m.andar && m.andar[i] === 3 && !m.solid[i]) {
      const x = (i % S.W) * 40 + 20, y = ((i / S.W) | 0) * 40 + 20, g = S.alturaEm(m, x, y); portas++;
      if (fis.livre(x, y, g + 1, 0) && !fis.livre(x, y, g + S.LAJE + 1, 0)) portaOk++;
    }
    ok(portas > 0 && portaOk === portas, `portas dos sobrados: ${portaOk}/${portas} passam embaixo e viram parede no 2º andar`);
  }})().catch(e => console.log('ERRO', e.stack));
