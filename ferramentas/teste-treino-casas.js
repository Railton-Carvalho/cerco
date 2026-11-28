// Modo treino, loot nas casas, sobrados novos e lago. Rodar: node ferramentas/teste-treino-casas.js
const path = require('path'); process.chdir(path.join(__dirname, '..')); process.env.CERCO_QUIETO = '1';
const S = require('../public/shared.js');
const { Sala, fisicaPronta } = require('../sala.js');
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
fisicaPronta.then(() => {
  // 1) lago longe das ruas
  { const m = S.criarMapa(), W = S.W; let agua = 0, perto = 0;
    for (let i = 0; i < m.floor.length; i++) if (m.floor[i] === S.CHAO.AGUA) { agua++; const x = i % W, y = (i / W) | 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = (y + dy) * W + x + dx; if (m.floor[j] === S.CHAO.RUA || m.floor[j] === S.CHAO.CALCADA || m.curva[j] === 1) perto++; } }
    ok(agua > 100 && perto === 0, `lago com ${agua} quadrados de água e nenhuma rua a menos de 2 quadrados`); }
  // 2) loot nas casas: ~40% das caixas dentro de casa, parte no 2º andar
  { let casa = 0, cima = 0, tot = 0;
    for (let r = 0; r < 5; r++) { const s = new Sala(srv, 'L', { nome: 't', criador: 'x', cfg: { tam: 1, meta: 99999, bots: false } }); s.comecar();
      for (const c of s.caixas) { tot++; const i = S.I(Math.floor(c.x / 40), Math.floor(c.y / 40)); if (s.mapa.floor[i] === S.CHAO.CASA) casa++; if (c.z) cima++; } }
    ok(casa / tot > 0.35 && cima > 0, `caixas dentro de casa: ${(100 * casa / tot).toFixed(0)}% (${cima} no 2º andar em 5 partidas)`); }
  // 3) caixa do 2º andar só abre de lá de cima
  { const s = new Sala(srv, 'L', { nome: 't', criador: 'x', cfg: { tam: 1, meta: 99999, bots: true } }); s.comecar(); s.t = 60;
    const c = s.caixas.find(c => c.z) || (() => { const c = s.caixas[0]; c.z = S.LAJE; return c; })();
    const [p] = [...s.jogadores.values()]; p.bot = false; Object.assign(p, { x: c.x + 10, y: c.y, z: 0, estado: '', carro: 0 });
    const inv0 = JSON.stringify(p.inv); p.inp = { e: true }; for (let k = 0; k < 60; k++) { s.t += S.DT; s.interagir(p); }
    const abriuEmbaixo = c.volta > s.t;
    p.z = S.LAJE; p.acao = null; for (let k = 0; k < 60; k++) { s.t += S.DT; s.interagir && s.interagir(p); }
    ok(!abriuEmbaixo && c.volta > s.t - 2, `caixa no 2º andar: de baixo não abre (${!abriuEmbaixo}), de cima abre (${c.volta > s.t - 2})`); }
  // 4) modo treino
  { const s = new Sala(srv, 'T', { nome: 't', criador: 'x', cfg: { tam: 2, meta: 5000, bots: true, modo: 'treino' } });
    const p = s.novoJogador('vini', false, 0); p.ws = { send() {} }; s.comecar();
    const armas = p.inv.filter(x => x && S.ARMAS[x.id]).length;
    ok(armas === Object.keys(S.ARMAS).length && p.cash >= 99999 && p.eq.colete && p.eq.colete.r === 3, `kit de treino: ${armas} armas, $${p.cash}, colete nível ${p.eq.colete && p.eq.colete.r}`);
    ok(s.t >= S.PREP, 'sem preparação: dá para sair da base na hora');
    p.sel = p.inv.findIndex(x => x && x.id === 'rifle'); const pente = p.inv[p.sel].p;
    for (let k = 0; k < 30; k++) { p.inp = { f: true }; s.tick(); s.fxs = []; s.tcs = []; }
    ok(p.inv[p.sel].p === pente, `munição infinita: pente ficou em ${p.inv[p.sel].p}/${pente} depois de 1 s atirando`);
    const bot = [...s.jogadores.values()].find(q => q.bot); let atirou = false; const n0 = s.balas.length;
    for (let k = 0; k < 90; k++) { s.tick(); if (bot.inp && bot.inp.f) atirou = true; s.fxs = []; s.tcs = []; }
    ok(!atirou, 'bots do treino não atiram (são alvos)');
    s.matar(p, null, 'teste', false); for (let k = 0; k < 60; k++) { s.tick(); s.fxs = []; s.tcs = []; }
    ok(p.vivo && p.inv.filter(x => x && S.ARMAS[x.id]).length === armas, `morreu e voltou em 2 s com todas as armas (${p.vivo})`);
    const c = s.carros[0]; c.gas = 1; s.combustivel(c, p, 9999); ok(c.gas === c.tanque, 'gasolina não acaba no treino');
    s.mundo.cofre[0] = 999999; s.checarMeta(); ok(s.estado === 'jogo', 'a guerra não termina no treino'); }
});
