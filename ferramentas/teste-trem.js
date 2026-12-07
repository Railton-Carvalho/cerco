// Trem de carga: trilho no lugar do túnel, para na Estação Carema, dois ferroviários descem e largam 3 bolsas na
// plataforma, revidam se levarem tiro, e o trem é sólido (gente, carro e bala não atravessam).
// Rodar: node ferramentas/teste-trem.js
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const path = require('path');
const { Sala, fisicaPronta } = require(path.join(__dirname, '..', 'sala.js'));
const S = require(path.join(__dirname, '..', 'public', 'shared.js'));
const FERRO = require(path.join(__dirname, '..', 'ferroviarios.js'));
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
ok(E.janelas.every(([x, y]) => m.solid[S.I(x, y)] === 5), 'janelas da estação nos lugares (frente da cidade e oitões)');
ok(E.loot.every(([x, y]) => m.floor[S.I(x, y)] === S.CHAO.CALCADA && !m.solid[S.I(x, y)]), 'pontos de carga em cima da plataforma');

fisicaPronta.then(R => {
  ok(!!R, 'física 3D (Rapier) carregou');
  const sala = new Sala(srv, 'T', { nome: 't', criador: 'a', cfg: { tam: 1, meta: 99999, bots: true } }); sala.comecar();
  ok(!!sala.fis && typeof sala.fis.posTrem === 'function', 'sala com física 3D e caixa do trem');
  const [vit, outro] = [...sala.jogadores.values()];
  for (const p of [vit, outro]) { p.bot = false; p.inp = {}; p.naPartida = true; p.vivo = true; p.estado = ''; p.ws = { send() {} }; }
  outro.x = 300; outro.y = 300;
  sala.t = Math.max(sala.t, S.PREP + 1);
  for (const a of sala.agenda) a.t = 1e9;
  const passo = () => { sala.atualizarTrem(); FERRO.atualizar(sala); sala.fis.atualizar(); sala.atualizarBalas(); sala.t += S.DT; };
  const n0 = sala.bolsas.length;
  sala.evento('trem');
  ok(sala.trem && (sala.trem.dir > 0 ? sala.trem.x < 0 : sala.trem.x > S.MW), 'o trem nasce fora do mapa, atrás de um dos muros');
  // alguém parado no trilho no caminho do trem
  const dir = sala.trem.dir;
  vit.x = dir > 0 ? 2000 : S.MW - 2000; vit.y = TR.yC * T + 10; vit.z = 0;
  let parou = -1, morreu = -1, mortoPor = null;
  const fx0 = sala.fx.bind(sala); sala.fx = f => { if (f.k === 'kill' && f.idb === vit.id) mortoPor = f.w; fx0(f); };
  for (let i = 0; i < 30 * 60 && sala.trem.fase === 0; i++) {
    passo();
    if (morreu < 0 && !vit.vivo) morreu = i;
    if (parou < 0 && sala.trem.fase === 1) parou = i;
  }
  ok(morreu >= 0 && mortoPor === 'trem', `quem fica no trilho é atropelado e morre (aparece "${mortoPor}" no feed)`);
  ok(parou > 0, `o trem freia e para na estação (${(parou / 30).toFixed(1)} s depois de aparecer)`);
  ok(Math.abs(sala.trem.x + dir * TR.carga - S.MW / 2) < 2, 'para com o vagão de carga bem na frente da estação');
  ok(!sala.bolsas.slice(n0).some(b => b.dono === 'Trem de carga') && sala.ferroviarios.filter(n => n.vivo).length === 2, 'dois ferroviários descem do vagão (as bolsas ainda estão com eles)');

  // ---- trem sólido (parado na estação) ----
  outro.vivo = true; outro.hp = 100; outro.estado = ''; outro.vx = outro.vy = outro.vz = 0; outro.chao = true; outro.zf = 0; outro.z = 0;
  const faceN = TR.yC * T - TR.larg / 2, xLivre = sala.trem.x + 300; // longe da porta do vagão de carga
  outro.x = xLivre; outro.y = faceN - 60;
  for (let i = 0; i < 60; i++) { sala.andarFisica(outro, { my: 1 }); sala.t += S.DT; }
  ok(outro.y < faceN, `andando contra o trem parado, a pessoa para encostada nele (y ${outro.y.toFixed(0)} < ${faceN})`);
  const h = sala.fis.raio(xLivre, faceN - 200, 50, 0, 1, 0, 600);
  ok(h && Math.abs(h.d - 200) < 6, `bala para na lateral do trem (bateu a ${h ? h.d.toFixed(0) : '-'} px, a face está a 200)`);
  ok(!sala.visao(xLivre, faceN - 200, xLivre, TR.yC * T + TR.larg / 2 + 200, false, 50, 50), 'o trem tapa a visão de um lado para o outro');

  // ---- ferroviário revida ----
  const [nA, nB] = sala.ferroviarios;
  // descem com calma: ninguém aparece logo que o trem para; o 1º sai depois de FERROVIARIO.desce s e o 2º um pouco depois
  ok(FERRO.retrato(sala).length === 0, 'logo que o trem para, os ferroviários ainda estão dentro do vagão');
  const FV = S.FERROVIARIO, apareceu = [-1, -1];
  for (let i = 0; i < 30 * 20 && apareceu[1] < 0; i++) { passo(); [nA, nB].forEach((n, k) => { if (apareceu[k] < 0 && n.fase !== 'desce') apareceu[k] = (i + 1) / 30; }); }
  ok(Math.abs(apareceu[0] - FV.desce) < 0.2 && Math.abs(apareceu[1] - FV.desce - FV.intervalo) < 0.2, `descem um de cada vez, sem pressa (${apareceu[0].toFixed(1)} s e ${apareceu[1].toFixed(1)} s depois de parar)`);
  for (let i = 0; i < 30; i++) passo(); // começam a andar
  outro.x = nA.x + 400; outro.y = nA.y - 140; outro.vivo = true; outro.hp = 200; outro.estado = ''; outro.eq = { colete: null, capacete: null, mochila: null };
  FERRO.dano(sala, nA, 10, outro.id, 'pistola', false);
  ok(nA.alvo === outro.id && nB.alvo === outro.id, 'levou tiro: ele e o colega vão para cima de quem atirou');
  const hp0 = outro.hp; let tiros = 0;
  for (let i = 0; i < 30 * 4 && outro.vivo; i++) { const nb = sala.balas.length; passo(); tiros += Math.max(0, sala.balas.length - nb); }
  ok(tiros > 0 && (outro.hp < hp0 || !outro.vivo), `eles atiram de volta (${tiros} balas, vida ${hp0} → ${Math.round(outro.hp)})`);

  // ---- morto com carga: a bolsa cai ali, com a arma dele ----
  const comCarga = sala.ferroviarios.find(n => n.vivo && n.entregas.length);
  const nb0 = sala.bolsas.length;
  outro.vivo = true; outro.hp = 200; outro.estado = '';
  FERRO.dano(sala, comCarga, 999, outro.id, 'rifle', false);
  const caiu = sala.bolsas.slice(nb0);
  ok(!comCarga.vivo && caiu.length >= 1 && caiu.some(b => b.itens.some(x => x && x.id === comCarga.arma)), 'ferroviário morto larga a carga que levava e a arma dele');

  // ---- o outro termina o serviço e o trem parte ----
  outro.vivo = false; // sai da briga
  let partiu = -1; for (let i = 0; i < 30 * 90 && sala.trem; i++) { passo(); if (partiu < 0 && sala.trem && sala.trem.fase === 2) partiu = i; }
  const cargas = sala.bolsas.slice(n0).filter(b => b.dono === 'Trem de carga');
  ok(partiu >= 0 && !sala.trem, `o trem parte depois que o ferroviário embarca e some do outro lado`);
  ok(cargas.length + caiu.length >= 3 && cargas.every(b => b.itens.some(x => x && S.ARMAS[x.id]) && b.itens.some(x => x && ['colete', 'capacete', 'mochila'].includes(x.id))), `as bolsas de carga (${cargas.length} entregues) têm arma e proteção`);
  ok(cargas.every(b => b.y > E.py0 * T && b.y < (E.py1 + 1) * T && b.x > E.px0 * T && b.x < (E.px1 + 1) * T), 'as bolsas entregues ficam na plataforma');
  ok(sala.ferroviarios.every(n => !n.vivo), 'nenhum ferroviário fica para trás andando no mapa');
  ok(!sala.fis.raio(xLivre, faceN - 200, 50, 0, 1, 0, 600), 'depois que o trem vai embora, a caixa física sai do trilho');

  // ---- parado não atropela; carro no trilho explode ----
  sala.evento('trem'); while (sala.trem.fase !== 1) passo();
  outro.x = sala.trem.x + 300; outro.y = faceN - 30; outro.vivo = true; outro.hp = 100; outro.estado = '';
  passo();
  ok(outro.vivo && outro.hp === 100, 'com o trem parado na estação, dá para passar do lado sem morrer');
  const c = sala.carros.find(v => !v.morto);
  sala.trem.ate = 0; sala.trem.limite = 0; passo();
  c.x = sala.trem.x + sala.trem.dir * (TR.comp / 2 + 200); c.y = TR.yC * T; c.vx = c.vy = 0;
  for (let i = 0; i < 30 * 5; i++) passo();
  ok(c.morto, 'carro parado no trilho explode quando o trem passa');
  // raspão: encostado na lateral do trem andando, machuca e empurra, mas não mata
  if (sala.trem && sala.trem.v > 50) {
    outro.vivo = true; outro.hp = 100; outro.estado = ''; outro.z = 0; outro.x = sala.trem.x; outro.y = faceN - S.R + 3;
    for (let i = 0; i < 30; i++) { passo(); if (outro.vivo && outro.y > faceN - S.R) outro.y = faceN - S.R + 3; }
    ok(outro.vivo && outro.hp < 100 && outro.hp > 0, `encostar no lado do trem andando machuca mas não mata (vida 100 → ${Math.round(outro.hp)})`);
  } else ok(false, 'o trem devia estar andando para testar o raspão');
  // retrato leva o trem e os ferroviários para a tela
  while (sala.trem) passo();
  sala.evento('trem');
  while (sala.trem.fase !== 1) passo();
  while (sala.ferroviarios.every(n => n.fase === 'desce')) passo(); // espera o 1º sair do vagão
  const snap = []; for (const p of [vit, outro]) { p.vivo = true; p.ws = { send: t => snap.push(t) }; }
  sala.nTickSnap = 0; sala.enviarSnapshot();
  ok(snap.some(t => t.includes('"Tr":[')) && snap.some(t => t.includes('"Np":[[')), 'o retrato enviado para a tela tem o trem e os ferroviários');
  // carro-forte e trem nunca no mapa ao mesmo tempo, e o carro-forte é o mais raro dos dois
  {
    sala.trem = null; sala.fis.posTrem(null); sala.forte = null; sala.ferroviarios = [];
    const ag = k => sala.agenda.find(a => a.k === k);
    ag('carro').t = sala.t; ag('trem').t = sala.t; sala.atualizarEventos();
    ok(!!sala.forte !== !!sala.trem && ag('trem').t >= sala.t + 59, 'carro-forte e trem marcados juntos: só um sai, o outro fica pelo menos 1 min depois');
    let junto = false; sala.forte = null;
    for (let i = 0; i < 30 * 60 * 20 && !junto; i += 5) { sala.t += S.DT * 5; sala.atualizarEventos(); if (sala.trem) { sala.trem.x += sala.trem.dir * 400 * S.DT * 5; if (Math.abs(sala.trem.x - S.MW / 2) > S.MW) sala.trem = null; } if (sala.forte && sala.trem) junto = true; }
    ok(!junto, 'em 20 min de partida o carro-forte e o trem nunca estão no mapa juntos');
    const r = k => sala.agenda.find(a => a.k === k).r;
    ok(r('carro') > r('trem') * 2, `carro-forte mais raro que o trem (a cada ~${Math.round(r('carro') / 60)} min, o trem a cada ~${Math.round(r('trem') / 60)} min)`);
  }
  process.exit(process.exitCode || 0);
});
