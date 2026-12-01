// R3a: balas por raio no mundo 3D do Rapier. Rodar: node ferramentas/teste-tiro3d.js
const path = require('path'); process.chdir(path.join(__dirname, '..')); process.env.CERCO_QUIETO = '1';
const S = require('../public/shared.js');
const { Sala, fisicaPronta } = require('../sala.js');
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const T = S.TILE;
fisicaPronta.then(R => {
  if (!R) { ok(false, 'Rapier não carregou'); return; }
  const nova = () => { const s = new Sala(srv, 'T', { nome: 't', criador: 'x', cfg: { tam: 1, meta: 99999, bots: true } }); s.comecar(); s.t = 60; const [a, b] = [...s.jogadores.values()]; for (const p of [a, b]) { p.bot = false; p.inp = {}; p.vx = p.vy = p.vz = 0; p.eq = { colete: null, capacete: null }; p.hp = 10000; } return [s, a, b]; };
  const tiro = (s, a, b, arma = 'sniper') => { a.inv[0] = S.novaArma(arma, 0); a.sel = 0; a.proxTiro = 0; a.ultTiroT = -9; a.bloom = 0;
    const olho = s.alt(a) + a.z + S.alturaOlho(false, false), alvo = s.alt(b) + b.z + 40, d = Math.hypot(b.x - a.x, b.y - a.y);
    a.ang = Math.atan2(b.y - a.y, b.x - a.x); a.pitch = Math.atan2(alvo - olho, d); a.inp = { ads: true }; a.agach = true; const hp0 = b.hp; s.atirar(a); for (let k = 0; k < 20; k++) { s.atualizarBalas(); s.fxs = []; } return b.hp < hp0; };
  const m0 = nova()[0].mapa;
  const sob = [], esc = [];
  for (let i = 0; i < m0.solid.length; i++) { if (m0.andar && m0.andar[i] === 1 && !m0.solid[i]) sob.push(i); }

  // 1) laje: quem está no 2º andar não leva tiro de quem está embaixo, atirando para cima através do piso
  { let feitos = 0, bloqueou = 0;
    for (const i of sob.filter((_, k) => k % 37 === 0).slice(0, 6)) {
      const [s, a, b] = nova(); const x = (i % S.W) * T + 20, y = ((i / S.W) | 0) * T + 20;
      b.x = x; b.y = y; b.z = S.LAJE; a.x = x - 60; a.y = y; a.z = 0;
      if (!s.fis.livre(a.x, a.y, s.alt(a) + 1, a.team)) continue; feitos++;
      if (!tiro(s, a, b)) bloqueou++;
    }
    ok(feitos > 0 && bloqueou === feitos, `laje segura bala de baixo para cima: ${bloqueou}/${feitos}`); }

  // 2) mesmo andar: lá em cima, dois jogadores se acertam normalmente
  { let feitos = 0, acertou = 0;
    const sobS = new Set(sob), pares = sob.filter(i => sobS.has(i + 1) && sobS.has(i + 2) && sobS.has(i + 3)); // os dois na laje, sem parede no meio
    for (const i of pares.filter((_, k) => k % Math.max(1, Math.floor(pares.length / 6)) === 0).slice(0, 6)) {
      const [s, a, b] = nova(); const x = (i % S.W) * T + 20, y = ((i / S.W) | 0) * T + 20;
      a.x = x; a.y = y; a.z = S.LAJE; b.x = x + 3 * T; b.y = y; b.z = S.LAJE; feitos++;
      if (tiro(s, a, b)) acertou++;
    }
    ok(feitos > 0 && acertou === feitos, `no 2º andar, tiro entre dois jogadores acerta: ${acertou}/${feitos}`); }

  // 3) parede construída leva dano do tiro; parede do mapa segura sem dano
  { const [s, a, b] = nova(); let alvo = -1;
    for (let i = 0; i < s.mapa.solid.length && alvo < 0; i++) { const tx = i % S.W, ty = (i / S.W) | 0; if (tx > 10 && ty > 10 && tx < S.W - 10 && ty < S.H - 10 && !s.mapa.solid[i] && !s.mapa.andar[i] && [-3, -2, -1, 1, 2, 3].every(k => !s.mapa.solid[i + k] && !s.mapa.andar[i + k]) && Math.abs(S.alturaEm(s.mapa, (tx - 3) * T, ty * T) - S.alturaEm(s.mapa, (tx + 3) * T, ty * T)) < 3) alvo = i; }
    s.mapa.solid[alvo] = 2; s.mapa.tTeam[alvo] = 1; s.tHP[alvo] = 300; s.tMax[alvo] = 300; s.mudouTile(alvo); s.fis.atualizar();
    const x = (alvo % S.W) * T + 20, y = ((alvo / S.W) | 0) * T + 20; a.x = x - 3 * T; a.y = y; b.x = x + 3 * T; b.y = y;
    const passou = tiro(s, a, b, 'rifle');
    ok(!passou && s.tHP[alvo] < 300, `parede construída segura a bala e leva dano (vida ${Math.round(s.tHP[alvo])}/300)`); }

  // 4) explosão: atrás de parede não fere; em campo aberto fere
  { const [s, a, b] = nova(); let i0 = -1;
    for (let i = 0; i < s.mapa.solid.length && i0 < 0; i++) { const tx = i % S.W, ty = (i / S.W) | 0; if (tx > 10 && ty > 10 && tx < S.W - 10 && ty < S.H - 10 && s.mapa.solid[i] === 1 && !s.solidBase[i - 2] === false) {} if (tx > 10 && ty > 10 && tx < S.W - 10 && ty < S.H - 10 && s.mapa.solid[i] === 1 && !s.mapa.andar[i] && !s.mapa.solid[i - 1] && !s.mapa.solid[i - 2] && !s.mapa.solid[i + 1] && !s.mapa.solid[i + 2] && !s.mapa.andar[i - 1] && !s.mapa.andar[i + 1] && !s.mapa.andar[i - 2] && !s.mapa.andar[i + 2]) i0 = i; }
    const x = (i0 % S.W) * T + 20, y = ((i0 / S.W) | 0) * T + 20; b.x = x + 60; b.y = y; b.hp = 100;
    s.explosao(x - 60, y, S.GRANADA.raio, S.GRANADA.dano, 0, a.team, a.id, false); const atras = b.hp;
    b.hp = 100; s.explosao(x + 60, y + 90, S.GRANADA.raio, S.GRANADA.dano, 0, a.team, a.id, false);
    ok(atras === 100 && (b.hp < 100 || b.estado), `granada: atrás da parede não fere (vida ${atras}), aberto fere (vida ${Math.round(b.hp)})`); }

  // 5) custo: 200 balas voando ao mesmo tempo
  { const [s, a] = nova(); a.inv[0] = S.novaArma('smg', 0); a.sel = 0;
    for (let k = 0; k < 200; k++) { a.proxTiro = 0; a.ang = k * 0.031; a.pitch = -0.02; s.disparo(a, a.inv[0], S.statsArma('smg', 0)); a.inv[0].p = 30; }
    const t0 = performance.now(); for (let k = 0; k < 10; k++) { s.atualizarBalas(); s.fxs = []; } const ms = (performance.now() - t0) / 10;
    ok(ms < 5, `200 balas voando: ${ms.toFixed(2)} ms por passo`); }
});
