'use strict';
// CERCO: código compartilhado entre o servidor (Node) e o navegador.
// Mapa, itens, armas e a física (jogador a pé e carro). Os dois lados rodam a mesma conta,
// assim o seu boneco e o seu carro respondem na hora e o servidor confere.
(function (raiz) {
const S = {};
S.TILE = 40; S.W = 160; S.H = 104; S.TW = 96; S.TH = 64; S.OX = 32; S.OY = 20; S.R = 14; S.TICK = 30; S.DT = 1 / 30; S.ESC = 0.03; // 1 px = 3 cm
S.MW = S.W * S.TILE; S.MH = S.H * S.TILE;
S.MAPA_VER = 4;
// bases nas pontas do mapa: coluna (absoluta) onde começa a base do time da esquerda; a da direita é o espelho
S.BX = 12;
// posto (norte) e desmanche (sul) no meio da cidade: a mesma distância das duas bases
S.POSTO_L = { x0: 38, y0: 11, x1: 57, y1: 20, cx: 48, cy: 16.5 };
S.DESM_L = { x0: 38, y0: 43, x1: 57, y1: 52, cx: 48, cy: 47 };
S.PREP = 45;          // segundos de preparação no começo de cada sessão (bases fechadas)
S.NOMES_TIMES = ['Tubarões', 'Escorpiões'];
// tipos de sólido: 0 livre, 1 parede do mapa, 2 parede construída, 3 porta construída, 4 baixo (sacos, bomba de gasolina: dá para pular), 5 janela
// alturas em px (1 px = 3 cm)
S.ALT = { 1: 120, 2: 83, 3: 83, 4: 30, 5: 120, 6: 110, 7: 0 };  // 6 árvore, 7 água
S.JANELA = [33, 70];  // a bala passa pela janela entre 1,0 m e 2,1 m
// chão: 0 grama, 1 rua, 2 casa, 3 base Tubarões, 4 base Escorpiões, 5 banco, 6 calçada, 7 posto, 8 desmanche, 9 garagem, 10 terra
S.CHAO = { GRAMA: 0, RUA: 1, CASA: 2, BASE0: 3, BASE1: 4, BANCO: 5, CALCADA: 6, POSTO: 7, DESMANCHE: 8, GARAGEM: 9, TERRA: 10, AGUA: 11, AREIA: 12, TUNEL: 13 };

// ---------------- itens ----------------
// cat = categoria (munição própria); base = modelo 3D de partida; rajada = tiros por clique
// m = metros (1 px = 3 cm). ideal = até onde dá 100% do dano; max = onde chega no dano mínimo (minPct);
// depois do max fica no mínimo (as dozes zeram). alc = até onde a bala voa. hs = multiplicador de cabeça.
// cad = segundos entre tiros (tiros/s = 1/cad). Referência: Free Fire, Fortnite, CS2, Battlefield.
const M = m => Math.round(m / 0.03);
S.ARMAS = {
  pistola:      { nome: 'Pistola 9mm',          cat: 'pistola', base: 'pistola',  dmg: 22, cad: 1 / 4.5,  vel: 2600,  pente: 12,  rec: 1.3, disp: 0.022, ideal: 16,  max: 36,  minPct: 0.55, alc: M(200), balas: 1, mun: 'leve',       coice: 0.035, auto: false },
  revolver:     { nome: 'Revólver .357',        cat: 'pistola', base: 'revolver', dmg: 45, cad: 1 / 1.8,  vel: 3000,  pente: 6,   rec: 2.2, disp: 0.012, ideal: 22,  max: 45,  minPct: 0.65, alc: M(200), balas: 1, mun: 'leve',       coice: 0.08,  auto: false, hs: 2.1 },
  pistolaAuto:  { nome: 'Pistola Automática',   cat: 'pistola', base: 'pistola',  dmg: 15, cad: 1 / 11.5, vel: 2500,  pente: 20,  rec: 1.5, disp: 0.045, ideal: 12,  max: 28,  minPct: 0.45, alc: M(200), balas: 1, mun: 'leve',       coice: 0.02,  auto: true },
  smg:          { nome: 'Submetralhadora',      cat: 'smg',     base: 'smg',      dmg: 15, cad: 1 / 12.8, vel: 2600,  pente: 30,  rec: 1.8, disp: 0.05,  ideal: 15,  max: 34,  minPct: 0.45, alc: M(200), balas: 1, mun: 'mun_smg',    coice: 0.016, auto: true },
  smgTatica:    { nome: 'Submetralhadora Tática', cat: 'smg',   base: 'smg',      dmg: 17, cad: 1 / 11.5, vel: 2800,  pente: 35,  rec: 2.0, disp: 0.036, ideal: 20,  max: 40,  minPct: 0.50, alc: M(200), balas: 1, mun: 'mun_smg',    coice: 0.015, auto: true },
  escopeta:     { nome: 'Doze de Bomba',        cat: 'doze',    base: 'escopeta', dmg: 12, cad: 1 / 1.1,  vel: 2200,  pente: 6,   rec: 2.4, disp: 0.11,  ideal: 7,   max: 15,  minPct: 0,    alc: M(15),  balas: 8, mun: 'cartucho',   coice: 0.09,  auto: false },
  escopetaAuto: { nome: 'Doze Automática',      cat: 'doze',    base: 'escopeta', dmg: 9,  cad: 1 / 2.8,  vel: 2200,  pente: 8,   rec: 2.8, disp: 0.13,  ideal: 6,   max: 13,  minPct: 0,    alc: M(13),  balas: 8, mun: 'cartucho',   coice: 0.07,  auto: true },
  rifle:        { nome: 'Fuzil de Assalto',     cat: 'fuzil',   base: 'rifle',    dmg: 26, cad: 1 / 8.5,  vel: 3600,  pente: 30,  rec: 2.2, disp: 0.03,  ideal: 42,  max: 85,  minPct: 0.75, alc: M(230), balas: 1, mun: 'pesada',     coice: 0.024, auto: true },
  fuzilTatico:  { nome: 'Fuzil Tático (rajada)', cat: 'fuzil',  base: 'rifle',    dmg: 29, cad: 1 / 2.8,  vel: 3900,  pente: 30,  rec: 2.3, disp: 0.02,  ideal: 52,  max: 98,  minPct: 0.80, alc: M(230), balas: 1, mun: 'pesada',     coice: 0.02,  auto: false, rajada: 3, intervalo: 0.07 },
  sniper:       { nome: 'Sniper de Ferrolho',   cat: 'sniper',  base: 'sniper',   dmg: 90, cad: 1 / 0.8,  vel: 0,     pente: 5,   rec: 2.8, disp: 0.002, ideal: 140, max: 260, minPct: 0.90, alc: M(300), balas: 1, mun: 'mun_sniper', coice: 0.12,  auto: false, hs: 2.0, quadril: 0.06 },
  sniperPesada: { nome: 'Sniper Pesada',        cat: 'sniper',  base: 'sniper',   dmg: 115, cad: 1 / 0.5, vel: 0,     pente: 4,   rec: 3.4, disp: 0.002, ideal: 160, max: 280, minPct: 0.95, alc: M(320), balas: 1, mun: 'mun_sniper', coice: 0.16,  auto: false, hs: 2.0, quadril: 0.07 },
  metralhadora: { nome: 'Metralhadora',         cat: 'metralhadora', base: 'rifle', dmg: 23, cad: 1 / 10.5, vel: 3400, pente: 100, rec: 5.0, disp: 0.055, ideal: 38,  max: 78,  minPct: 0.70, alc: M(230), balas: 1, mun: 'mun_mg',     coice: 0.02,  auto: true, pesada: true },
  dourada:      { nome: 'Fuzil Dourado',        cat: 'fuzil',   base: 'rifle',    dmg: 36, cad: 1 / 9.5,  vel: 3800,  pente: 40,  rec: 1.9, disp: 0.024, ideal: 55,  max: 105, minPct: 0.80, alc: M(230), balas: 1, mun: 'pesada',     coice: 0.02,  auto: true, rarFixa: 4 },
};
// sniper: vel 0 = instantânea (o tiro percorre todo o alcance no mesmo passo do servidor, igual ao traçante)
for (const a of Object.values(S.ARMAS)) if (!a.vel) a.vel = a.alc / S.DT;
// dano pela distância (metros): 100% até o ideal, cai em linha reta até o mínimo no max; depois fica no mínimo
// (dozes: os chumbos se espalham e não ferem mais depois do max)
S.calcularDanoPorDistancia = function (arma, m) {
  const a = typeof arma === 'string' ? S.ARMAS[arma] : arma; if (!a || a.ideal == null) return 1;
  if (m <= a.ideal) return 1;
  if (m >= a.max) return a.cat === 'doze' ? 0 : a.minPct;
  return 1 - (1 - a.minPct) * (m - a.ideal) / (a.max - a.ideal);
};
// precisão por movimento e mira, por categoria: ads = mirando (sniper parada mirando é exata),
// anda/corre/ar = penalidade andando, correndo e no ar
S.DISP_CAT = {
  sniper:       { ads: 0,    anda: 1.6,  corre: 2.2, ar: 2.2 },
  fuzil:        { ads: 0.30, anda: 1.35, corre: 1.9, ar: 2.0 },
  metralhadora: { ads: 0.40, anda: 1.4,  corre: 2.0, ar: 2.2 },
  smg:          { ads: 0.45, anda: 1.15, corre: 1.4, ar: 1.4 },
  pistola:      { ads: 0.45, anda: 1.2,  corre: 1.5, ar: 1.6 },
  doze:         { ads: 0.80, anda: 1.0,  corre: 1.1, ar: 1.2 },
};
// abertura da mira (radianos) de quem atira agora. p: { inp.ads, vx, vy, chao, agach, correndo, bloom, ultTiroT }
S.dispersao = function (a, p, agora) {
  const c = S.DISP_CAT[a.cat] || S.DISP_CAT.fuzil, vel = Math.hypot(p.vx || 0, p.vy || 0), ads = !!(p.inp && p.inp.ads);
  const parado = vel < 40 && p.chao !== false;
  if (a.cat === 'sniper' && ads && parado) return 0; // luneta parada: 100% no centro da cruz
  let mov = 1;
  if (p.chao === false) mov = c.ar; else if (p.correndo) mov = c.corre; else if (vel >= 40) mov = 1 + (c.anda - 1) * Math.min(1, vel / 200);
  const base = a.cat === 'sniper' && !ads ? (a.quadril || 0.06) : a.disp * (ads ? c.ads : 1);
  const descansado = agora - (p.ultTiroT ?? -9) > S.RAJADA.janela;
  return base * mov * (p.agach ? 0.7 : 1) * (descansado ? 0.5 : 1) + (a.cat === 'sniper' ? 0 : (p.bloom || 0));
};
// margem do corpo para o acerto (px além do raio do boneco)
S.MARGEM_HIT = { sniper: 5, padrao: 8 };
// raridade: muda a cor e melhora a arma (dano, pente, precisão, recarga)
S.RARIDADES = [
  { nome: 'Comum',    cor: '#9ca3af', m: 1 },
  { nome: 'Incomum',  cor: '#22c55e', m: 1.05 },
  { nome: 'Raro',     cor: '#3b82f6', m: 1.10 },
  { nome: 'Épico',    cor: '#a855f7', m: 1.15 },
  { nome: 'Lendário', cor: '#f59e0b', m: 1.20 },
];
S.rarDe = s => { if (!s) return 0; const a = S.ARMAS[s.id]; if (a && a.rarFixa != null) return a.rarFixa; return Math.max(0, Math.min(4, s.r | 0)); };
const cacheStats = {};
// números de verdade da arma, já com a raridade
S.statsArma = function (id, r) {
  const a = S.ARMAS[id]; if (!a) return null; r = a.rarFixa != null ? a.rarFixa : Math.max(0, Math.min(4, r | 0));
  const k = id + r; if (cacheStats[k]) return cacheStats[k];
  const m = S.RARIDADES[r].m;
  return (cacheStats[k] = Object.assign({}, a, { r, dmg: a.dmg * m, pente: Math.round(a.pente * (1 + (m - 1) * 1.4)), disp: a.disp / m, coice: a.coice / m, rec: a.rec / Math.sqrt(m) }));
};
// sorteia a raridade: sorte 0 = perto de casa (quase tudo comum), 1 = lugar perigoso (muito mais raro)
S.sortearRaridade = function (sorte = 0) {
  const pesos = [52 - 40 * sorte, 28, 13 + 10 * sorte, 5 + 12 * sorte, 2 + 8 * sorte], tot = pesos.reduce((a, b) => a + b, 0);
  let x = Math.random() * tot; for (let i = 0; i < 5; i++) { x -= pesos[i]; if (x < 0) return i; } return 0;
};
S.novaArma = (id, r) => ({ id, q: 1, r: S.ARMAS[id].rarFixa != null ? S.ARMAS[id].rarFixa : r | 0, p: S.statsArma(id, r).pente });
S.ITENS = {
  pistola:   { nome: 'Pistola 9mm', tipo: 'arma', pilha: 1, desc: 'Arma inicial, confiável. Munição de pistola.' },
  revolver:  { nome: 'Revólver .357', tipo: 'arma', pilha: 1, desc: 'Lento, mas cada tiro dói muito. Munição de pistola.' },
  pistolaAuto: { nome: 'Pistola Automática', tipo: 'arma', pilha: 1, desc: 'Segura o gatilho: rajada curta de perto. Munição de pistola.' },
  smg:       { nome: 'Submetralhadora', tipo: 'arma', pilha: 1, desc: 'Atira muito rápido. Munição de submetralhadora.' },
  smgTatica: { nome: 'Submetralhadora Tática', tipo: 'arma', pilha: 1, desc: 'Mais precisa e com pente maior. Munição de submetralhadora.' },
  escopeta:  { nome: 'Doze de Bomba', tipo: 'arma', pilha: 1, desc: 'Arrasa de perto. Cartucho 12.' },
  escopetaAuto: { nome: 'Doze Automática', tipo: 'arma', pilha: 1, desc: 'Doze que não precisa bombear. Cartucho 12.' },
  rifle:     { nome: 'Fuzil de Assalto', tipo: 'arma', pilha: 1, desc: 'Automático e preciso. Munição de fuzil.' },
  fuzilTatico: { nome: 'Fuzil Tático', tipo: 'arma', pilha: 1, desc: 'Rajada de 3 tiros por clique, alcance longo. Munição de fuzil.' },
  sniper:    { nome: 'Sniper de Ferrolho', tipo: 'arma', pilha: 1, desc: 'Um tiro na cabeça derruba. Munição de sniper.' },
  sniperPesada: { nome: 'Sniper Pesada', tipo: 'arma', pilha: 1, desc: 'O maior dano do jogo. Lenta. Munição de sniper.' },
  metralhadora: { nome: 'Metralhadora', tipo: 'arma', pilha: 1, desc: 'Pente de 100 balas, recarga bem lenta. Munição de metralhadora.' },
  dourada:   { nome: 'Fuzil Dourado', tipo: 'arma', pilha: 1, desc: 'Sempre lendário. Só vem no pacote. Munição de fuzil.' },
  leve:      { nome: 'Munição de pistola', tipo: 'mun', pilha: 150, desc: 'Pistola 9mm, revólver e pistola automática.' },
  mun_smg:   { nome: 'Munição de submetralhadora', tipo: 'mun', pilha: 180, desc: 'Submetralhadoras.' },
  cartucho:  { nome: 'Cartucho 12', tipo: 'mun', pilha: 40, desc: 'Doze de bomba e doze automática.' },
  pesada:    { nome: 'Munição de fuzil', tipo: 'mun', pilha: 120, desc: 'Fuzil de assalto, fuzil tático e fuzil dourado.' },
  mun_sniper:{ nome: 'Munição de sniper', tipo: 'mun', pilha: 30, desc: 'Snipers.' },
  mun_mg:    { nome: 'Munição de metralhadora', tipo: 'mun', pilha: 300, desc: 'Metralhadora.' },
  bandagem:  { nome: 'Bandagem', tipo: 'cura', pilha: 8, cura: 25, tempo: 2.0, desc: '+25 de vida (2 s).' },
  kit:       { nome: 'Kit médico', tipo: 'cura', pilha: 3, cura: 80, tempo: 4.0, desc: '+80 de vida (4 s).' },
  colete:    { nome: 'Colete', tipo: 'equip', pilha: 1, desc: 'Nível 1/2/3: segura 40/55/70% do dano no corpo. Vestir: clique direito.' },
  capacete:  { nome: 'Capacete', tipo: 'equip', pilha: 1, desc: 'Nível 1/2/3: o tiro na cabeça dói bem menos. Vestir: clique direito.' },
  mochila:   { nome: 'Mochila', tipo: 'equip', pilha: 1, desc: 'Nível 1/2/3: +4/+8/+12 espaços para carregar. Vestir: clique direito.' },
  placa:     { nome: 'Placa de proteção', tipo: 'placa', pilha: 4, desc: 'Conserta o colete que você está vestindo (+50).' },
  adrenalina:{ nome: 'Adrenalina', tipo: 'adrenalina', pilha: 3, desc: 'Corre 25% mais rápido por 12 s e cura +20 aos poucos.' },
  granada:   { nome: 'Granada', tipo: 'arremesso', pilha: 4, desc: 'Segure o clique para mirar (o arco mostra onde cai) e solte para jogar. Botão direito joga curto. Segurando, o pavio corre: solte antes de acabar!' },
  fumaca:    { nome: 'Granada de fumaça', tipo: 'arremesso', pilha: 4, desc: 'Cortina de fumaça por 15 s. Ninguém enxerga através dela.' },
  c4:        { nome: 'C4', tipo: 'explosivo', pilha: 3, desc: 'Clique: gruda no chão à frente. Botão direito: joga e gruda na 1ª parede, portão ou carro. Derruba paredes e arromba portões.' },
  sensor:    { nome: 'Sensor de movimento', tipo: 'sensor', pilha: 4, desc: 'Clique para instalar na sua base. Avisa o time quando um inimigo passa correndo perto (agachado passa).' },
  armadilha: { nome: 'Armadilha de choque', tipo: 'armadilha', pilha: 4, desc: 'Clique para instalar na sua base. Quem pisa fica lento e marcado no mapa por alguns segundos.' },
  material:  { nome: 'Material', tipo: 'recurso', pilha: 300, desc: 'Para construir (tecla B).' },
  reparo:    { nome: 'Kit de reparo', tipo: 'reparo', pilha: 3, desc: 'Conserta o carro perto de você (+300).' },
  galao:     { nome: 'Galão de gasolina', tipo: 'combustivel', pilha: 2, desc: 'Clique perto de um carro: +25 litros. Salva quem ficou sem gasolina no meio do caminho.' },
};
S.LOJA = [
  ['pistolaAuto', 1, 380, 1], ['smg', 1, 450, 1], ['revolver', 1, 420, 2], ['escopeta', 1, 600, 3], ['smgTatica', 1, 700, 4], ['rifle', 1, 950, 5],
  ['escopetaAuto', 1, 900, 6], ['fuzilTatico', 1, 1100, 6], ['sniper', 1, 1250, 7], ['metralhadora', 1, 1500, 8], ['sniperPesada', 1, 1700, 9],
  ['leve', 60, 60, 1], ['mun_smg', 60, 60, 1], ['cartucho', 16, 70, 1], ['pesada', 45, 100, 1], ['mun_sniper', 10, 100, 1], ['mun_mg', 100, 150, 1],
  ['bandagem', 3, 80, 1], ['kit', 1, 160, 1], ['placa', 2, 150, 2], ['adrenalina', 1, 200, 3],
  ['colete', 1, 320, 2, 1], ['colete', 1, 650, 6, 2], ['capacete', 1, 220, 2, 1], ['capacete', 1, 480, 6, 2], ['mochila', 1, 300, 2, 1], ['mochila', 1, 700, 5, 2],
  ['granada', 1, 220, 3], ['fumaca', 1, 150, 2], ['c4', 1, 420, 4], ['sensor', 2, 180, 2], ['armadilha', 2, 220, 3], ['material', 50, 120, 1], ['reparo', 1, 180, 1], ['galao', 1, 140, 1],
]; // [item, quantidade, preço, nível, raridade/nível do item]
// proteção: o nível vem no campo r do item (1, 2 ou 3; item antigo sem r = nível 2)
S.ARMADURA = {
  colete:   [null, { ab: 0.40, d: 80 }, { ab: 0.55, d: 100 }, { ab: 0.70, d: 130 }],
  capacete: [null, { mult: 1.6, d: 60 }, { mult: 1.4, d: 80 }, { mult: 1.2, d: 110 }],
};
S.nivelEq = s => Math.max(1, Math.min(3, s && s.r ? s.r : 2));
S.capInv = eq => S.INV + (eq && eq.mochila ? 4 * S.nivelEq(eq.mochila) : 0);
S.ADREN = { tempo: 12, vel: 1.25, cura: 20 };
S.FUMACA = { tempo: 15, raio: 150 };
// granada: arremesso (servidor e o arco de mira da tela usam a mesma conta)
// v = força (px/s), sobe = quanto o braço levanta acima da mira, g = gravidade, raio/dano da explosão, pavio (s)
// barreira tática (tecla B, estilo parede de gel): sobe na hora a 2,2 m na sua frente, de lado para a mira
// dist (px) · custo de material · hp por bloco · cooldown (s) · largura em blocos · engenheiro paga metade e ganha +30% de vida
S.BARREIRA = { dist: 73, custo: 15, hp: 220, cd: 0.6, larg: 3, tipo: 2, engCusto: 0.5, engHp: 1.3, ajuste: 17 };
// blocos (índices do mapa) que a barreira ocupa: linha de 3 blocos atravessada na frente de quem planta.
// lado/recuo (px) deslocam um pouco quando o lugar exato está ocupado.
S.tilesBarreira = function (x, y, ang, lado = 0, recuo = 0) {
  const B = S.BARREIRA, c = Math.cos(ang), s = Math.sin(ang), d = B.dist - recuo;
  const cx = x + c * d - s * lado, cy = y + s * d + c * lado, T = S.TILE;
  const tx = Math.floor(cx / T), ty = Math.floor(cy / T), r = (B.larg - 1) / 2, out = [];
  // olhando mais para os lados (x) a barreira fica em pé no eixo y, e vice-versa: sem buracos na diagonal
  for (let k = -r; k <= r; k++) { const ax = Math.abs(c) >= Math.abs(s) ? tx : tx + k, ay = Math.abs(c) >= Math.abs(s) ? ty + k : ty; if (ax >= 1 && ay >= 1 && ax < S.W - 1 && ay < S.H - 1) out.push(ay * S.W + ax); }
  return out;
};
// rajada: os 3 primeiros tiros seguidos saem fechados; do 4º em diante a mira abre aos poucos.
// janela = intervalo máximo entre tiros para contar como a mesma rajada; recupera = tempo para a mira fechar ao soltar
S.RAJADA = { livres: 3, janela: 0.3, recupera: 0.18, bloomMax: 0.03 };
S.GRANADA = { v: 640, sobe: 0.3, g: 340, raio: 175, dano: 115, pavio: 2.6,
  curto: { v: 310, sobe: 0.15 },          // botão direito: joga por baixo, cai perto (~12 m)
  restParede: 0.42, restChao: 0.32,       // quanto volta no quique (parede/concreto e chão)
  atritoParede: 0.8, atritoChao: 0.7,     // quanto perde de velocidade de lado ao bater
  arrasto: 0.12,                          // freio do ar por segundo (leve)
  rolar: 0.86,                            // freio rolando no chão, por passo
  preparo: 0.4,                           // segurando a granada de fragmentação: depois disso o pavio começa a correr
  c4v: 380 };                             // C4 jogada: curta, gruda no que bater
// saída da mão: altura do ombro (50 px), 20 px à frente, na direção da mira. modo: '' longo, 'curto', 'c4'
S.lancarGranada = (x, y, z, ang, pitch, vx, vy, modo) => {
  const G = S.GRANADA, v = modo === 'curto' ? G.curto.v : modo === 'c4' ? G.c4v : G.v, sobe = modo === 'curto' ? G.curto.sobe : G.sobe;
  const pt = Math.max(-0.5, Math.min(1.2, pitch + sobe)), cp = Math.cos(pt);
  return { x: x + Math.cos(ang) * 20, y: y + Math.sin(ang) * 20, z: z + 50, vx: cp * Math.cos(ang) * v + (vx || 0) * 0.5, vy: cp * Math.sin(ang) * v + (vy || 0) * 0.5, vz: Math.sin(pt) * v, quiques: 0 };
};
// a granada bate em algo sólido neste ponto (gz = altura acima do terreno)? Árvore: só o tronco; janela: passa pelo vão
S.granadaBate = function (m, x, y, gz) {
  const T = S.TILE, tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H) return true;
  const i = ty * S.W + tx, s = m.solid[i], an = m.andar ? m.andar[i] : 0;
  if (s === 6) return gz < S.ALT[6] && (x - tx * T - T / 2) ** 2 + (y - ty * T - T / 2) ** 2 < (S.TRONCO + 3) ** 2;
  if (an === 3 && gz > S.LAJE) return true;
  if (!s || s === 7 || s === 8) return false;
  const al = an === 4 ? 2 : 1, gj = al === 2 && gz >= S.LAJE ? gz - S.LAJE : gz;
  if (s === 4) return gz < 30;
  if (s === 2 || s === 3) return gz < S.ALT[2];
  if (s === 5) return (gj < 33 || gj > 70) && gz < S.ALT[5] * al;
  return gz < S.ALT[1] * al;
};
// um passo de física (o mesmo no servidor e no arco da tela). g: {x,y,z,vx,vy,vz,quiques,fumaca,c4,preso}
// devolve '' / 'parede' / 'chao' (para o som do quique)
S.passoGranada = function (m, g, dt) {
  if (g.preso) return '';
  const G = S.GRANADA;
  g.vz -= G.g * dt; const ar = 1 - G.arrasto * dt; g.vx *= ar; g.vy *= ar;
  const gz = g.z - S.alturaEm(m, g.x, g.y);
  let ev = '';
  const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt;
  if (S.granadaBate(m, nx, g.y, gz)) { if (g.c4) { g.preso = 1; g.vx = g.vy = g.vz = 0; return 'parede'; } if (Math.abs(g.vx) > 30) ev = 'parede'; g.vx *= -G.restParede; g.vy *= G.atritoParede; g.quiques++; } else g.x = nx;
  if (S.granadaBate(m, g.x, ny, gz)) { if (g.c4) { g.preso = 1; g.vx = g.vy = g.vz = 0; return 'parede'; } if (Math.abs(g.vy) > 30) ev = 'parede'; g.vy *= -G.restParede; g.vx *= G.atritoParede; g.quiques++; } else g.y = ny;
  g.z += g.vz * dt;
  const ter = S.alturaEm(m, g.x, g.y), hg = ter + S.pisoEm(m, g.x, g.y, g.z - ter + 8);
  if (g.z <= hg) {
    g.z = hg;
    if (g.c4) { g.preso = 1; g.vx = g.vy = g.vz = 0; return 'chao'; }
    if (Math.abs(g.vz) > 40) { ev = ev || 'chao'; g.quiques++; }
    g.vz = -g.vz * G.restChao; g.vx *= G.atritoChao; g.vy *= G.atritoChao;
    if (g.fumaca && g.quiques >= 1) { g.vx *= 0.35; g.vy *= 0.35; } // fumaça para logo onde caiu
    if (Math.abs(g.vz) < 25) { g.vz = 0; g.vx *= G.rolar; g.vy *= G.rolar; }
  }
  return ev;
};
// trajetória completa (pontos a cada passo do servidor). seg: 0 até a 1ª batida em parede, 1 depois
S.simularTrajetoriaGranada = function (m, g0, tempoMax, dt) {
  dt = dt || S.DT; const g = Object.assign({}, g0), pts = []; let seg = 0, parou = 0;
  for (let t = 0; t < tempoMax; t += dt) {
    const ev = S.passoGranada(m, g, dt);
    if (ev === 'parede') seg = 1;
    pts.push([g.x, g.y, g.z, seg]);
    if (g.preso || (g.vz === 0 && Math.hypot(g.vx, g.vy) < 4)) { if (++parou > 2) break; }
  }
  return { pts, fim: { x: g.x, y: g.y, z: g.z } };
};
// ---------------- portões da base: abertos no começo; o time tranca/destranca com E (por dentro) ----------------
// trancado = porta do time (o time passa, o inimigo não). Tem vida: tiro, granada e C4 arrombam. O cadeado
// (bloco do meio) é o ponto fraco: dano em dobro. hp cresce com a melhoria "muro" (400 normal, até 800).
S.PORTAO = { hp: 400, hpPorMuro: 200, cd: 6, fraco: 2, voltaQuebrado: 20 };
// [nome, blocos relativos à base (x, y)] — o lado direito é o espelho
S.PORTOES_REL = [
  ['portão da garagem', [[17, 30], [17, 31], [17, 32], [17, 33]]],
  ['portão dos fundos', [[2, 23], [2, 24], [2, 25]]],
  ['porta leste de cima', [[17, 23], [17, 24]]],
  ['porta leste de baixo', [[17, 39], [17, 40]]],
  ['porta norte', [[9, 18], [10, 18]]],
  ['porta sul', [[9, 45], [10, 45]]],
];
S.portoesDoTime = team => S.PORTOES_REL.map(([nome, rel], k) => {
  const tiles = rel.map(([x, y]) => { const ax = S.BX + x; return (S.OY + y) * S.W + (team ? S.espelho(ax) : ax); });
  const cx = tiles.reduce((a, i) => a + (i % S.W), 0) / tiles.length, cy = tiles.reduce((a, i) => a + ((i / S.W) | 0), 0) / tiles.length;
  return { k, nome, team, tiles, x: (cx + 0.5) * S.TILE, y: (cy + 0.5) * S.TILE, fraco: tiles[(tiles.length - 1) >> 1] };
});
// ---------------- sensores e armadilhas leves (informação e atraso, não matam) ----------------
// sensor: avisa o time quando um inimigo passa RÁPIDO perto (agachado/devagar passa); vida baixa, dá para atirar nele.
// armadilha: choque que deixa o invasor lento e marcado no mapa por alguns segundos; some ao disparar.
S.SENSOR = { raio: 150, velMin: 140, hp: 35, aviso: 8, max: 6, marca: 5 };
S.ARMADILHA = { raio: 34, lento: 2.5, fator: 0.45, marca: 4, max: 6 };
S.CLASSES = {
  atirador:   { nome: 'Vini Malvadeza',  nivel: 1, icone: '😈', desc: '+12% de dano e pente 20% maior em todas as armas' },
  engenheiro: { nome: 'Engenheiro',      nivel: 1, icone: '🔧', desc: 'Constrói pela metade do preço, paredes 50% mais fortes e conserta carro mais rápido' },
  medico:     { nome: 'Padre Curador',   nivel: 2, icone: '🙏', desc: 'Cura e usa kit médico bem mais rápido; cada cura dá +20 de vida aos aliados por perto' },
  hacker:     { nome: 'Railtú Hacker',   nivel: 3, icone: '💻', desc: 'Inimigo que você acerta fica marcado no mapa do seu time por 10 s' },
  assaltante: { nome: 'Nathã do Camino', nivel: 4, icone: '💰', desc: 'Rouba o cofre inimigo 2x mais rápido, carrega mais dinheiro e corre mais' },
  blindado:   { nome: 'Mestre Raul',     nivel: 5, icone: '🛡️', desc: 'Colete e capacete gastam 40% menos: duram bem mais' },
  silencioso: { nome: 'Diogo Lua',       nivel: 6, icone: '🌙', desc: 'Fuzis e snipers com silenciador: o tiro quase não faz barulho e não te mostra no mapa' },
};
// armas de longa distância (as que ganham silenciador com o Diogo Lua)
S.LONGA = new Set(['fuzil', 'sniper']);
S.silenciado = (cls, armaId) => cls === 'silencioso' && !!S.ARMAS[armaId] && S.LONGA.has(S.ARMAS[armaId].cat);
// pente com o bônus de classe (Vini Malvadeza: +20%)
S.penteDe = (a, cls) => cls === 'atirador' ? Math.round(a.pente * 1.2) : a.pente;
S.CARROS = {
  sedan:  { nome: 'Sedã',     max: 620, vel: 800, acel: 470, assentos: 4, tanque: 60, consumo: 1 },
  suv:    { nome: 'SUV',      max: 900, vel: 700, acel: 400, assentos: 4, tanque: 70, consumo: 1.3 },
  police: { nome: 'Viatura',  max: 750, vel: 860, acel: 500, assentos: 4, tanque: 55, consumo: 1.15 },
  esportivo: { nome: 'Esportivo (2 portas)', max: 520, vel: 960, acel: 580, assentos: 2, tanque: 50, consumo: 1.25 },
  van:    { nome: 'Van',      max: 1100, vel: 620, acel: 340, assentos: 4, tanque: 80, consumo: 1.4 },
};
S.INV = 24; S.HOTBAR = 6; S.BAU = 30;
S.META = [5000, 10000, 20000];
S.mesmoItem = (a, b) => a && b && a.id === b.id && S.ITENS[a.id].pilha > 1;

// ---------------- mapa ----------------
// A cidade (96x64) fica no meio de um mapa maior (160x104) cheio de campos, estradas, um lago e um túnel.
const I = (x, y) => y * S.W + x;
S.I = I;
S.espelho = x => S.W - 1 - x;
S.criarMapa = function () {
  const W = S.W, H = S.H, OX = S.OX, OY = S.OY, TW = S.TW, solid = new Uint8Array(W * H), floor = new Uint8Array(W * H);
  const gS = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) solid[I(x, y)] = v; };
  const gF = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) floor[I(x, y)] = v; };
  const gRet = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) gF(x, y, f); };
  const gSym = (x0, y0, x1, y1, f) => { gRet(x0, y0, x1, y1, f); gRet(S.espelho(x1), y0, S.espelho(x0), y1, f); };
  // ---- campo aberto em volta ----
  gRet(0, 0, W - 1, H - 1, S.CHAO.GRAMA);
  // avenidas da cidade continuam até o anel
  gRet(8, OY + 4, W - 9, OY + 10, S.CHAO.CALCADA); gRet(8, OY + 5, W - 9, OY + 9, S.CHAO.RUA);
  gRet(8, OY + 53, W - 9, OY + 59, S.CHAO.CALCADA); gRet(8, OY + 54, W - 9, OY + 58, S.CHAO.RUA);
  // estradas curvas no campo: anel em volta de tudo, saída dos fundos das bases, norte (lago) e sul (túnel)
  const curva = new Uint8Array(W * H);
  for (const cv of S.CURVAS) for (const [x, y] of S.amostrarCurva(cv)) {
    const r = cv.larg / 2;
    for (let ty = Math.floor(y - r - 1.5); ty <= Math.ceil(y + r + 1.5); ty++) for (let tx = Math.floor(x - r - 1.5); tx <= Math.ceil(x + r + 1.5); tx++) {
      if (tx < 1 || ty < 1 || tx >= W - 1 || ty >= H - 1) continue;
      const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y), i = I(tx, ty);
      if (d <= r) { floor[i] = S.CHAO.RUA; curva[i] = 1; } else if (d <= r + 1.1 && floor[i] === S.CHAO.GRAMA) { floor[i] = S.CHAO.TERRA; curva[i] = 2; }
    }
  }
  // lago de contorno natural (dá para entrar, mas a mochila afunda)
  for (let y = 6; y <= 24; y++) for (let x = 54; x <= 105; x++) {
    const n = S.lagoForma(x + 0.5, y + 0.5);
    const f0 = floor[I(x, y)], natural = f0 === S.CHAO.GRAMA || f0 === S.CHAO.TERRA || f0 === S.CHAO.AREIA; // nunca por cima de rua/calçada
    if (n < 1 && natural && !curva[I(x, y)]) gF(x, y, S.CHAO.AGUA); else if (n < 1.22 && f0 === S.CHAO.GRAMA) gF(x, y, S.CHAO.AREIA);
  }
  // túnel coberto ao sul (rota escondida)
  for (let x = 54; x <= W - 55; x++) { gF(x, 87, S.CHAO.TUNEL); gF(x, 88, S.CHAO.TUNEL); gF(x, 89, S.CHAO.TUNEL); gF(x, 90, S.CHAO.TUNEL); gS(x, 86, 1); gS(x, 91, 1); }
  // ---- cidade no meio ----
  const setS = (x, y, v) => gS(x + OX, y + OY, v), setF = (x, y, v) => gF(x + OX, y + OY, v);
  const esp = x => TW - 1 - x;
  const ret = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setF(x, y, f); };
  const sym = f => (x0, y0, x1, y1, ...r) => { f(x0, y0, x1, y1, ...r, false); f(esp(x1), y0, esp(x0), y1, ...r, true); };
  const predio = (x0, y0, x1, y1, fl, portas, janelas, e) => {
    if (e) portas = portas.map(([x, y]) => [esp(x), y]);
    if (fl === 3 && e) fl = 4;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      setF(x, y, fl);
      if (x !== x0 && x !== x1 && y !== y0 && y !== y1) continue;
      if (portas.some(([gx, gy]) => gx === x && gy === y)) continue;
      const canto = (x === x0 || x === x1) && (y === y0 || y === y1);
      const lado = (x === x0 || x === x1) ? y - y0 : (e ? x1 - x : x - x0);
      const pertoPorta = portas.some(([gx, gy]) => Math.abs(gx - x) + Math.abs(gy - y) <= 1);
      setS(x, y, (janelas && !canto && !pertoPorta && lado % 3 === 2) ? 5 : 1);
    }
  };
  const P = sym(predio), R = sym((x0, y0, x1, y1, f) => ret(x0, y0, x1, y1, f));
  const parede = (x, y, v = 1) => { setS(x, y, v); setS(esp(x), y, v); };
  R(21, 10, 27, 53, S.CHAO.CALCADA); R(22, 10, 26, 53, S.CHAO.RUA);                // ruas laterais
  R(-2, 29, 32, 34, S.CHAO.CALCADA); R(-2, 30, 32, 33, S.CHAO.RUA);               // estrada da base até a praça
  // ---- PRAÇA CENTRAL (ponto de referência do mapa) ----
  // Antes: parque de grama com árvores soltas, 4 casinhas apertadas e enfeites espalhados no caminho.
  // Agora: o banco no meio de uma praça calçada e aberta (linha de visão limpa em volta dele), com
  // 4 canteiros de grama só nos cantos. Os dois eixos ficam livres: leste-oeste (estrada das bases →
  // portas laterais do banco) e norte-sul (posto → banco → desmanche). Ver S.PRACA e S.ILHAS.
  {
    const [a, b, c, d] = S.PRACA.r;
    ret(a, b, c, d, S.CHAO.CALCADA);
    for (const [x0, y0, x1, y1] of S.PRACA.canteiros) R(x0, y0, x1, y1, S.CHAO.GRAMA);
  }
  // ---- bases, longe da cidade, nas pontas do mapa (portão nos fundos dá no anel) ----
  const BX = S.BX - OX; // deslocamento das coordenadas antigas da base
  const PB = (x0, y0, x1, y1, fl, portas, jan) => {
    for (const e of [false, true]) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const ax = e ? S.espelho(OX + BX + x) : OX + BX + x, ay = OY + y;
      gF(ax, ay, fl === 3 && e ? 4 : fl);
      if (x !== x0 && x !== x1 && y !== y0 && y !== y1) continue;
      if (portas.some(([gx, gy]) => gx === x && gy === y)) continue;
      const canto = (x === x0 || x === x1) && (y === y0 || y === y1), lado = (x === x0 || x === x1) ? y - y0 : x - x0;
      const pertoPorta = portas.some(([gx, gy]) => Math.abs(gx - x) + Math.abs(gy - y) <= 1);
      gS(ax, ay, (jan && !canto && !pertoPorta && lado % 3 === 2) ? 5 : 1);
    }
  };
  const RB = (x0, y0, x1, y1, f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { gF(OX + BX + x, OY + y, f); gF(S.espelho(OX + BX + x), OY + y, f); } };
  const pB = (x, y, v = 1) => { gS(OX + BX + x, OY + y, v); gS(S.espelho(OX + BX + x), OY + y, v); };
  PB(2, 18, 17, 45, 3, [[17, 23], [17, 24], [17, 39], [17, 40], [17, 30], [17, 31], [17, 32], [17, 33], [9, 18], [10, 18], [9, 45], [10, 45], [2, 23], [2, 24], [2, 25]], false);
  RB(10, 29, 16, 34, S.CHAO.GARAGEM);
  PB(3, 28, 8, 35, 3, [[8, 31], [8, 32]], false);   // sala do cofre
  for (const [x, y] of [[13, 22], [13, 25], [13, 38], [13, 41], [6, 41]]) pB(x, y, 4);
  PB(3, 18, 7, 22, 3, [], false);            // cela (grade de ferro do lado da base)
  pB(7, 20, 8); pB(7, 21, 8);
  pB(5, 31); pB(5, 32);                      // o cofre ocupa 2 quadrados
  pB(15, 19, 4); pB(15, 44, 4);              // baú e balcão da loja
  RB(18, 29, 19, 34, S.CHAO.CALCADA); RB(18, 30, 19, 33, S.CHAO.RUA);  // saída da garagem
  RB(0, 22, 1, 26, S.CHAO.CALCADA); RB(0, 23, 1, 25, S.CHAO.RUA);      // portão dos fundos até o anel
  // ---- posto (norte) e desmanche (sul) no meio: a mesma distância das duas bases ----
  ret(38, 11, 57, 20, S.CHAO.POSTO);
  for (const [x, y] of [[44, 14], [44, 15], [51, 14], [51, 15]]) setS(x, y, 4);         // bombas
  predio(46, 11, 49, 13, S.CHAO.CASA, [[47, 13], [48, 13]], true, false);              // lojinha do posto
  ret(38, 43, 57, 52, S.CHAO.DESMANCHE);
  predio(43, 47, 52, 52, S.CHAO.DESMANCHE, [[46, 47], [47, 47], [48, 47], [49, 47]], false, false);
  for (const [x, y] of [[40, 45], [41, 45], [54, 45], [55, 45], [40, 50], [55, 50]]) setS(x, y, 4);  // pneus
  // ---- prédios de loot dos dois lados (espelhados), cheios de caixas ----
  P(2, 19, 15, 26, S.CHAO.CASA, [[8, 26], [9, 26], [15, 22], [2, 23]], true);   // armazéns
  P(2, 37, 15, 44, S.CHAO.CASA, [[8, 37], [9, 37], [15, 40], [2, 41]], true);   // galpões
  P(3, 12, 9, 16, S.CHAO.CASA, [[6, 16], [7, 16]], true);
  P(11, 12, 18, 16, S.CHAO.CASA, [[14, 16], [15, 16], [18, 13]], true);
  P(3, 47, 9, 51, S.CHAO.CASA, [[6, 47], [7, 47]], true);
  P(11, 47, 18, 51, S.CHAO.CASA, [[14, 47], [15, 47], [18, 50]], true);
  R(2, 11, 19, 11, S.CHAO.CALCADA); R(2, 52, 19, 52, S.CHAO.CALCADA); // calçada de 2 quadrados até a avenida
  P(29, 12, 35, 19, S.CHAO.CASA, [[32, 19], [33, 19], [29, 15]], true);
  parede(32, 15); parede(33, 15);
  P(29, 44, 35, 51, S.CHAO.CASA, [[32, 44], [33, 44], [29, 48]], true);
  parede(32, 48); parede(33, 48);
  // (as 4 casinhas que ficavam em x 28-31, entre a rua lateral e o banco, saíram: abriam becos de
  //  1 quadrado e tapavam a visão das portas laterais do banco. O loot delas já cai nas caixas soltas.)
  for (const [x, y] of [[20, 24], [20, 39]]) parede(x, y, 4);
  predio(38, 25, 57, 38, S.CHAO.BANCO, [[47, 25], [48, 25], [47, 38], [48, 38], [38, 31], [38, 32], [57, 31], [57, 32]], true, false);
  for (const [x, y] of [[43, 29], [52, 29], [43, 34], [52, 34]]) setS(x, y, 1);
  for (let x = 45; x <= 50; x++) setS(x, 28, 4);
  for (const [x, y] of [[24, 18], [24, 45]]) parede(x, y, 4);
  // ilhas de detalhe: cada enfeite do centro ocupa o seu quadrado de verdade (cobertura baixa = 4, árvore = 6),
  // então o que se vê é o que bloqueia (bala, granada, bot e câmera usam o mesmo mapa)
  for (const il of S.ILHAS) parede(il.x, il.y, il.tipo === 'arvore' ? 6 : 4);
  // casebres no campo, longe da cidade (loot com mais raridade)
  for (const [x, y] of S.CASEBRES) for (const e of [false, true]) {
    for (let yy = y; yy <= y + 4; yy++) for (let xx = x; xx <= x + 5; xx++) {
      const ax = e ? S.espelho(xx) : xx; gF(ax, yy, S.CHAO.CASA);
      const borda = xx === x || xx === x + 5 || yy === y || yy === y + 4, porta = yy === y + 4 && (xx === x + 2 || xx === x + 3);
      if (borda && !porta) gS(ax, yy, (yy === y && (xx === x + 2)) ? 5 : 1);
    }
  }
  // ---- bosques e fardos no campo (escondem quem flanqueia) ----
  let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const livre = (x, y) => x > 1 && y > 1 && x < W - 2 && y < H - 2 && floor[I(x, y)] === S.CHAO.GRAMA && !solid[I(x, y)];
  // fardos de feno soltos no campo
  const noCentro = S.noCentro; // praça e quarteirões do meio ficam sem enfeite aleatório (a faixa é simétrica)
  for (let k = 0; k < 26; k++) { const x = 12 + Math.floor(rnd() * 64), y = 10 + Math.floor(rnd() * 84); if (!noCentro(x, y) && livre(x, y) && livre(S.espelho(x), y)) { gS(x, y, 4); gS(S.espelho(x), y, 4); } }
  // árvores com cara de natureza: manchas de mata fechada (ruído suave) e árvores soltas no resto do campo.
  // Nunca encostadas em rua, casa ou parede (2 quadrados de folga). Espelhadas para os dois times terem o mesmo.
  {
    const dist = new Int16Array(W * H).fill(99), q = [];
    for (let i = 0; i < W * H; i++) if ((solid[i] && solid[i] !== 6) || (floor[i] !== S.CHAO.GRAMA && floor[i] !== S.CHAO.TERRA)) { dist[i] = 0; q.push(i); }
    for (let k = 0; k < q.length; k++) { const c = q[k], x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = I(nx, ny); if (dist[n] > dist[c] + 1) { dist[n] = dist[c] + 1; q.push(n); } } }
    const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy); return (h2(ix, iy) * (1 - ux) + h2(ix + 1, iy) * ux) * (1 - uy) + (h2(ix, iy + 1) * (1 - ux) + h2(ix + 1, iy + 1) * ux) * uy; };
    const mata = (x, y) => vn(x * 0.11 + 3.1, y * 0.11 + 7.7) * 0.65 + vn(x * 0.27, y * 0.27) * 0.35;
    const pos = [], perto = (x, y, r) => pos.some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < r * r);
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W / 2; x++) {
      const e = S.espelho(x); if (!livre(x, y) || !livre(e, y)) continue;
      if (Math.min(dist[I(x, y)], dist[I(e, y)]) < 2) continue;
      if (noCentro(x, y)) continue; // árvores do centro só as de S.ILHAS (canteiros da praça)
      const cidade = x >= OX - 1 && y >= OY - 1 && y <= OY + S.TH;
      const m = mata(x, y), fechada = m > 0.56 && !cidade;
      const prob = fechada ? 0.6 : cidade ? 0.07 : 0.08;
      if (rnd() > prob || perto(x, y, fechada ? 1.9 : 3.6)) continue;
      pos.push([x, y]); gS(x, y, 6); gS(e, y, 6);
    }
    S._arvoresCentro = pos.length;
  }
  // borda do mundo
  for (let x = 0; x < W; x++) { gS(x, 0, 1); gS(x, H - 1, 1); }
  for (let y = 0; y < H; y++) { gS(0, y, 1); gS(W - 1, y, 1); }
  const mapa = { W, H, solid, floor, curva };
  S.marcarSobrados(mapa);
  mapa.alt = S.calcularAlturas(mapa);
  return mapa;
};
// ---------------- sobrados: prédios de 2 andares com escada ----------------
// andar[i]: 1 = laje do 2º andar (piso de cima), 2 = escada, 3 = porta (no andar de cima vira parede), 4 = parede/janela alta (2 andares)
S.LAJE = 120; // altura do piso de cima (px) = altura de um andar (3,6 m)
// [prédio x0, y0, x1, y1] e [escada x0, y0, x1, y1, sobe para: 'x+','x-','y+','y-'] em coordenadas da cidade (o lado direito é o espelho)
S.SOBRADOS = [
  { r: [2, 19, 15, 26], e: [4, 20, 9, 22, 'x+'] },   // armazém
  { r: [2, 37, 15, 44], e: [4, 41, 9, 43, 'x+'] },   // galpão
  { r: [29, 12, 35, 19], e: [30, 16, 34, 17, 'x+'] },
  { r: [29, 44, 35, 51], e: [30, 46, 34, 47, 'x+'] },
  // casas da cidade viraram sobrados também (escada de 2 quadrados encostada na parede sem porta)
  { r: [3, 12, 9, 16], e: [4, 13, 7, 14, 'x+'] },
  { r: [11, 12, 18, 16], e: [12, 13, 15, 14, 'x+'] },
  { r: [3, 47, 9, 51], e: [4, 49, 7, 50, 'x+'] },
  { r: [11, 47, 18, 51], e: [12, 49, 15, 50, 'x+'] },
];
S.marcarSobrados = function (mapa) {
  const W = S.W, andar = new Uint8Array(W * S.H), esc = [], T = S.TILE;
  for (const sb of S.SOBRADOS) for (const lado of [0, 1]) {
    const X = x => lado ? S.espelho(S.OX + x) : S.OX + x, Y = y => S.OY + y;
    const [a, b, c, d] = sb.r, x0 = Math.min(X(a), X(c)), x1 = Math.max(X(a), X(c)), y0 = Y(b), y1 = Y(d);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, s = mapa.solid[i], bordaP = x === x0 || x === x1 || y === y0 || y === y1;
      if (bordaP) andar[i] = (s === 1 || s === 5) ? 4 : 3;   // parede alta, ou porta (fechada em cima)
      else if (s === 1 || s === 5) andar[i] = 4;              // parede de dentro também vai até o teto
      else andar[i] = 1;                                       // laje
    }
    let [ea, eb, ec, ed, dir] = sb.e;
    if (lado && dir[0] === 'x') dir = dir === 'x+' ? 'x-' : 'x+';
    const ex0 = Math.min(X(ea), X(ec)), ex1 = Math.max(X(ea), X(ec)), ey0 = Y(eb), ey1 = Y(ed);
    for (let y = ey0; y <= ey1; y++) for (let x = ex0; x <= ex1; x++) andar[y * W + x] = 2;
    esc.push({ x0: ex0 * T, y0: ey0 * T, x1: (ex1 + 1) * T, y1: (ey1 + 1) * T, dir, tx0: ex0, ty0: ey0, tx1: ex1, ty1: ey1 });
  }
  mapa.andar = andar; mapa.esc = esc;
};
// altura da escada (px acima do chão) num ponto: 0 no pé, S.LAJE no alto
S.rampaEm = function (mapa, x, y) {
  for (const e of mapa.esc) if (x >= e.x0 && x < e.x1 && y >= e.y0 && y < e.y1) {
    const k = e.dir === 'x+' ? (x - e.x0) / (e.x1 - e.x0) : e.dir === 'x-' ? (e.x1 - x) / (e.x1 - e.x0) : e.dir === 'y+' ? (y - e.y0) / (e.y1 - e.y0) : (e.y1 - y) / (e.y1 - e.y0);
    return Math.max(0, Math.min(1, k)) * S.LAJE;
  }
  return 0;
};
// onde o pé apoia (px acima do terreno), sabendo a altura atual z: laje do 2º andar, escada ou chão
S.pisoEm = function (mapa, x, y, z) {
  if (!mapa.andar) return 0;
  const tx = Math.floor(x / S.TILE), ty = Math.floor(y / S.TILE); if (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H) return 0;
  const a = mapa.andar[ty * S.W + tx];
  if (a === 1) return z >= S.LAJE - 16 ? S.LAJE : 0;
  if (a === 2) { const r = S.rampaEm(mapa, x, y); return z >= r - 46 ? r : 0; }
  return 0;
};
S.andarEm = (mapa, tx, ty) => mapa.andar ? mapa.andar[ty * S.W + tx] : 0;
const C = (x, y) => ({ x: (S.OX + x) * S.TILE, y: (S.OY + y) * S.TILE });
const Cm = (x, y) => ({ x: S.MW - (S.OX + x) * S.TILE, y: (S.OY + y) * S.TILE });
// mesma coisa, mas dentro da base (que fica nas pontas do mapa)
const Cb = (x, y) => ({ x: (S.BX + x) * S.TILE, y: (S.OY + y) * S.TILE });
const Cbm = (x, y) => ({ x: S.MW - (S.BX + x) * S.TILE, y: (S.OY + y) * S.TILE });
S.Cb = Cb; S.Cbm = Cbm;
S.COFRES = [Cb(5.5, 32), Cbm(5.5, 32)];
S.BAUS = [Cb(15.5, 19.5), Cbm(15.5, 19.5)];
S.LOJAS = [Cb(15.5, 44.5), Cbm(15.5, 44.5)];
// cela de cada base: dentro (quadrados livres) e a grade
S.CELAS = [0, 1].map(t => {
  const gx = t ? S.espelho(S.BX + 7) : S.BX + 7, dentro = [];
  for (let y = 19; y <= 21; y++) for (let x = 4; x <= 6; x++) { const tx = t ? S.espelho(S.BX + x) : S.BX + x; dentro.push({ x: tx * S.TILE + 20, y: (S.OY + y) * S.TILE + 20 }); }
  return { dentro, grade: [S.I(gx, S.OY + 20), S.I(gx, S.OY + 21)], porta: { x: gx * S.TILE + 20, y: (S.OY + 21) * S.TILE } };
});
S.ehCofre = (x, y) => (y === S.OY + 31 || y === S.OY + 32) && (x === S.BX + 5 || x === S.espelho(S.BX + 5));
S.TERRITORIOS = [
  Object.assign(C(S.POSTO_L.cx, S.POSTO_L.cy), { nome: 'Posto', icone: '⛽', r: 190, desc: '+$60 no cofre a cada 30 s e conserta carros' }),
  Object.assign(C(S.DESM_L.cx, 45), { nome: 'Desmanche', icone: '🔧', r: 190, desc: '+$60 no cofre a cada 30 s e +20 de material' }),
];
// ---------------- praça central e ilhas de detalhe ----------------
// Coordenadas da cidade (0..95 x 0..63); tudo é espelhado para o lado direito (os dois times veem o mesmo).
// r = área calçada da praça em volta do banco; canteiros = grama só nos 4 cantos (lado esquerdo, espelha sozinho).
S.PRACA = { r: [33, 21, 62, 42], canteiros: [[33, 21, 36, 24], [33, 39, 36, 42]] };
// Enfeites do centro agrupados em "ilhas": encostados em fachada ou canto de muro, nunca no meio dos eixos
// (x 45-50 norte-sul e y 29-34 leste-oeste ficam limpos). Lado esquerdo; o direito é o espelho.
// tipo: vaso/banco/cacamba/cone = cobertura baixa (solid 4); arvore = árvore (solid 6).
S.ILHAS = [
  { x: 37, y: 27, tipo: 'vaso' }, { x: 37, y: 36, tipo: 'vaso' },                    // fachada oeste do banco, longe da porta (y 31-32)
  { x: 41, y: 24, tipo: 'vaso' }, { x: 42, y: 24, tipo: 'banco', ry: 0 },             // fachada norte, longe da porta (x 47-48)
  { x: 41, y: 39, tipo: 'vaso' }, { x: 42, y: 39, tipo: 'banco', ry: Math.PI },       // fachada sul
  { x: 34, y: 22, tipo: 'arvore' }, { x: 34, y: 41, tipo: 'arvore' },                 // canteiros dos cantos
  { x: 36, y: 12, tipo: 'cacamba' }, { x: 36, y: 51, tipo: 'cacamba' },               // canto do sobrado (mercadinho / farmácia)
  { x: 42, y: 50, tipo: 'cone' }, { x: 42, y: 51, tipo: 'cone' },                     // junto dos pneus, na parede do galpão do desmanche
];
// miolo da cidade (tiles absolutos): sem árvore, fardo ou banco aleatório aqui dentro
S.noCentro = (x, y) => x >= S.OX + 28 && x <= S.OX + 67 && y >= S.OY + 10 && y <= S.OY + 53;
// casebres no campo (canto de cima à esquerda, em tiles absolutos; o lado direito é o espelho)
S.CASEBRES = [[26, 13], [36, 84], [17, 69], [3, 3], [40, 13], [16, 80], [22, 86]]; // nenhum em cima de estrada
// áreas que ficam planas (bases e casebres), em tiles absolutos [x0, y0, x1, y1]
S.PLANOS = (() => { const l = [[S.BX + 1, S.OY + 15, S.BX + 21, S.OY + 48]]; for (const [x, y] of S.CASEBRES) l.push([x - 2, y - 2, x + 8, y + 7]); return l.flatMap(([a, b, c, d]) => [[a, b, c, d], [S.W - c, b, S.W - a, d]]); })();
// ---------------- farm ----------------
const Tp = (x, y) => ({ x: x * S.TILE + 20, y: y * S.TILE + 20 }); // tile absoluto
// caixa lendária: aparece num destes lugares de cada vez (todos longe das bases)
S.LENDARIAS = [Object.assign(Tp(80, 88), { nome: 'meio do túnel' }), Object.assign(Tp(38, 7), { nome: 'estrada do lago (oeste)' }), Object.assign(Tp(122, 7), { nome: 'estrada do lago (leste)' }), Object.assign(Tp(24, 79), { nome: 'morro do sudoeste' }), Object.assign(Tp(136, 79), { nome: 'morro do sudeste' })];
// lojas que dá para assaltar (alarme toca para todo mundo)
S.ASSALTOS = [Object.assign(Tp(64, 36), { nome: 'Mercadinho Oeste' }), Object.assign(Tp(96, 36), { nome: 'Mercadinho Leste' }), Object.assign(Tp(63, 67), { nome: 'Farmácia Oeste' }), Object.assign(Tp(96, 67), { nome: 'Farmácia Leste' })];
S.ASSALTO = { tempo: 12, volta: 180, min: 450, max: 750 };
// carga: aparece num canto do mapa; quem levar até o próprio cofre ganha
S.CARGA_PONTOS = [Tp(20, 20), Tp(139, 20), Tp(30, 92), Tp(129, 92)];
S.CARGA = { cofre: 900, portador: 150 };
// oficina de cada base (renda passiva; o inimigo pode sabotar)
S.OFICINAS = [Cb(9.5, 40.5), Cbm(9.5, 40.5)];
S.MELHORIAS = {
  oficina: { nome: 'Oficina', icone: '🏭', precos: [800, 1600, 3000], desc: n => `+$${[0, 40, 80, 130][n]} no cofre a cada 30 s` },
  bau:     { nome: 'Baú maior', icone: '📦', precos: [1000, 2000], desc: n => `+${n * 10} espaços no baú do time` },
  muro:    { nome: 'Muros reforçados', icone: '🧱', precos: [900, 1800], desc: n => `Construções ${n * 40}% mais fortes` },
  alarme:  { nome: 'Alarme da base', icone: '🚨', precos: [600], desc: () => 'Avisa quando um inimigo entra na base' },
};
S.RENDA_OFICINA = [0, 40, 80, 130];
// desmanche: só carro da base inimiga; leva 30 s e paga direto no cofre
S.DESMANCHE = { tempo: 30, cofre: 1000 };
S.BANCO = { x0: (S.OX + 39) * S.TILE, y0: (S.OY + 26) * S.TILE, x1: (S.OX + 57) * S.TILE, y1: (S.OY + 38) * S.TILE, x: (S.OX + 48) * S.TILE, y: (S.OY + 32) * S.TILE };
S.SPAWN_CARROS = [
  Object.assign(Cb(13, 32), { ang: 0, tipo: 'suv', team: 0 }), Object.assign(Cbm(13, 32), { ang: Math.PI, tipo: 'suv', team: 1 }),
  Object.assign(C(24.5, 14), { ang: Math.PI / 2, tipo: 'sedan', team: -1 }), Object.assign(Cm(24.5, 14), { ang: Math.PI / 2, tipo: 'police', team: -1 }),
  Object.assign(C(24.5, 50), { ang: -Math.PI / 2, tipo: 'van', team: -1 }), Object.assign(Cm(24.5, 50), { ang: -Math.PI / 2, tipo: 'sedan', team: -1 }),
  { x: 8.5 * S.TILE, y: 62 * S.TILE, ang: -Math.PI / 2, tipo: 'esportivo', team: -1 }, { x: (S.W - 8.5) * S.TILE, y: 62 * S.TILE, ang: -Math.PI / 2, tipo: 'esportivo', team: -1 },
];
S.CAIXAS = (() => {
  const l = [], T = S.TILE;
  for (const [x, y] of [[4, 12], [8, 15], [12, 12], [17, 15], [4, 51], [8, 48], [12, 51], [17, 48], [30, 13], [34, 18], [30, 50], [34, 45], [29, 23], [29, 40], [20, 21], [20, 42], [39, 12], [39, 51]])
    { l.push({ x: (S.OX + x) * T + 20, y: (S.OY + y) * T + 20 }); l.push({ x: S.espelho(S.OX + x) * T + 20, y: (S.OY + y) * T + 20 }); }
  // caixas no alto dos morros e no campo (mais perigo = mais raridade)
  for (const [x, y] of [[23, 18], [8, 32], [10, 70], [5, 54], [28, 97], [26, 82]])
    { l.push({ x: x * T + 20, y: y * T + 20, fora: 1 }); l.push({ x: S.espelho(x) * T + 20, y: y * T + 20, fora: 1 }); }
  for (const [x, y] of [[14, 28], [45, 15], [47, 93], [28, 92], [64, 21], [15, 80]])
    { l.push({ x: x * T + 20, y: y * T + 20 }); l.push({ x: S.espelho(x) * T + 20, y: y * T + 20 }); }
  // dentro dos casebres do campo (2 cada)
  for (const [x, y] of S.CASEBRES) for (const [dx, dy] of [[1, 1], [4, 2]]) { l.push({ x: (x + dx) * T + 20, y: (y + dy) * T + 20, fora: 1 }); l.push({ x: S.espelho(x + dx) * T + 20, y: (y + dy) * T + 20, fora: 1 }); }
  // prédios de loot da cidade (armazéns e galpões dos dois lados)
  const cid = (x, y) => { l.push({ x: (S.OX + x) * T + 20, y: (S.OY + y) * T + 20 }); l.push({ x: S.espelho(S.OX + x) * T + 20, y: (S.OY + y) * T + 20 }); };
  for (const [x, y] of [[4, 21], [7, 24], [11, 21], [13, 24], [4, 39], [7, 42], [11, 39], [13, 42]]) cid(x, y);
  return l;
})();
S.N_CAIXAS = 16; // caixas especiais por partida: só épicas (roxas) e lendárias (douradas), abrem com E
S.CAIXA_LENDARIA = 0.3; // chance de uma caixa nascer lendária (o resto é épica)
// loot no chão (estilo battle royale): espalhado pelo mapa todo e dentro das casas; chegue perto e aperte F
// n = itens na partida · casa = parte dentro das casas · dist = distância mínima entre itens (px) · volta = segundos
// para um item pego nascer de novo em outro lugar · raio = distância para pegar (px)
S.LOOT_CHAO = { n: 260, casa: 0.5, dist: 110, volta: 45, raio: 60 };
// sorteia um item de chão. sorte 0..1 (longe de casa, alto, fora da cidade = mais raro)
S.sortearLootChao = function (sorte) {
  const r = Math.random(), mun = { leve: 30, pesada: 30, cartucho: 10, mun_smg: 40, mun_sniper: 6, mun_mg: 50 };
  if (r < 0.22) { const ids = Object.keys(S.ARMAS).filter(k => k !== 'dourada'), id = ids[Math.floor(Math.random() * ids.length)], rr = Math.min(3, S.sortearRaridade(sorte * 0.6)); const a = S.novaArma(id, rr); return { id, q: 1, r: a.r, p: a.p }; }
  if (r < 0.48) { const k = Object.keys(mun)[Math.floor(Math.random() * 6)]; return { id: k, q: mun[k] }; }
  if (r < 0.60) return { id: 'bandagem', q: 2 };
  if (r < 0.65) return { id: 'kit', q: 1 };
  if (r < 0.74) { const id = ['colete', 'capacete', 'mochila'][Math.floor(Math.random() * 3)]; return { id, q: 1, r: Math.random() < 0.25 + sorte * 0.3 ? 2 : 1 }; }
  if (r < 0.79) return { id: 'granada', q: 1 };
  if (r < 0.83) return { id: 'fumaca', q: 1 };
  if (r < 0.89) return { id: 'placa', q: 1 };
  if (r < 0.96) return { id: 'material', q: 20 + Math.floor(Math.random() * 16) };
  if (r < 0.98) return { id: 'adrenalina', q: 1 };
  return { id: Math.random() < 0.5 ? 'galao' : 'reparo', q: 1 };
};
S.SPAWNS = (mapa) => {
  const r = [[], []];
  for (let y = 19; y <= 44; y++) for (let x = 9; x <= 15; x++) {
    if (y >= 28 && y <= 35) continue;
    const gx = S.BX + x, gy = S.OY + y;
    if (!mapa.solid[I(gx, gy)]) r[0].push({ x: gx * S.TILE + 20, y: gy * S.TILE + 20 });
    if (!mapa.solid[I(S.espelho(gx), gy)]) r[1].push({ x: S.espelho(gx) * S.TILE + 20, y: gy * S.TILE + 20 });
  }
  return r;
};
// ---------------- estradas curvas, lago e morros ----------------
const espX = p => p.map(([x, y]) => [S.W - x, y]);
S.CURVAS = (() => {
  const anel = { fechada: true, larg: 6, pts: [[24, 6], [40, 8.5], [56, 5], [80, 7], [104, 5], [120, 8.5], [136, 6], [148, 14], [151, 30], [151.5, 52], [151, 74], [148, 90], [136, 97.5], [120, 95], [104, 98], [80, 96.5], [56, 98], [40, 95], [24, 97.5], [12, 90], [9, 74], [8.5, 52], [9, 30], [12, 14]] };
  const lado = [
    { larg: 6, pts: [[56.5, 26], [56, 20], [52, 14], [53, 9], [56, 6]] },
    { larg: 5, pts: [[52, 78], [49, 83], [51.5, 88.5], [55, 88.5]] },
    { larg: 5, pts: [[51.5, 88.5], [49.5, 93], [53, 97.5]] },
  ];
  return [anel, ...lado, ...lado.map(c => ({ larg: c.larg, pts: espX(c.pts) }))];
})();
S.amostrarCurva = function (cv) {
  const p = cv.pts, n = p.length, out = [], seg = cv.fechada ? n : n - 1;
  const g = i => cv.fechada ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < seg; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(L / 0.3));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!cv.fechada) out.push(p[n - 1]);
  return out;
};
// forma do lago: < 1 é água
// encaixado entre o anel (norte), a avenida (sul) e as duas estradas laterais, sem encostar em nenhuma
S.lagoForma = (x, y) => { const dx = (x - 80) / 13.5, dy = (y - 16) / 4.3, a = Math.atan2(dy, dx); return Math.hypot(dx, dy) / (1 + 0.14 * Math.sin(3 * a) + 0.08 * Math.cos(4 * a) + 0.05 * Math.sin(a)); };
// morros: [x, y, raio, altura em metros] (o lado direito é o espelho)
S.MORROS = (() => { const l = [[20, 20, 11, 9.5], [24, 79, 11, 9], [38, 7, 9, 6.5], [28, 97, 8, 6], [6, 30, 7, 6.5], [7, 74, 7, 6], [10, 52, 6, 4.5], [30, 66, 6, 4]]; return l.filter(m => m[2] > 0).flatMap(m => [m, [S.W - m[0], m[1], m[2], m[3]]]); })();
// morrinhos baixos perto do centro: parque do banco e faixas verdes em volta da cidade [x, y, raio, altura em m]
S.MORROS_BAIXOS = (() => { const l = [[67, 43, 3, 1.4], [67, 61, 3, 1.4], [37, 20, 5, 2.6], [58, 81, 5, 2.4]]; return l.flatMap(m => [m, [S.W - m[0], m[1], m[2], m[3]]]); })();
// túnel: começa a descer em x0, chega no fundo depois de "rampa" tiles; o trecho coberto fica no fundo
S.TUNEL = { x0: 48, x1: S.W - 48, rampa: 12, fundo: -3.5 };
S.calcularAlturas = function (mapa) {
  const W = S.W, H = S.H, alt = new Float32Array((W + 1) * (H + 1)), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // distância (em tiles) até qualquer coisa que não seja grama/terra/árvore
  let gramaLonge = null;
  if (mapa && mapa.floor) {
    gramaLonge = new Int16Array(W * H).fill(99); const q = [];
    for (let i = 0; i < W * H; i++) { const f = mapa.floor[i], s = mapa.solid[i]; if ((s && s !== 6) || (f !== S.CHAO.GRAMA && f !== S.CHAO.TERRA)) { gramaLonge[i] = 0; q.push(i); } }
    for (let k = 0; k < q.length; k++) { const c = q[k], x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = ny * W + nx; if (gramaLonge[n] > gramaLonge[c] + 1) { gramaLonge[n] = gramaLonge[c] + 1; q.push(n); } } }
  }
  // distância (em tiles) até a rua mais perto: os morros grandes não sobem em cima de rua
  let ruaLonge = null;
  if (mapa && mapa.floor) {
    ruaLonge = new Int16Array(W * H).fill(99); const q = [];
    for (let i = 0; i < W * H; i++) if (mapa.floor[i] === S.CHAO.RUA || (mapa.curva && mapa.curva[i] === 1)) { ruaLonge[i] = 0; q.push(i); }
    for (let k = 0; k < q.length; k++) { const c = q[k], x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = ny * W + nx; if (ruaLonge[n] > ruaLonge[c] + 1) { ruaLonge[n] = ruaLonge[c] + 1; q.push(n); } } }
  }
  const pertoDe = (arr, cx, cy) => { let g = 99; for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < W && y < H) g = Math.min(g, arr[y * W + x]); } return g; };
  for (let cy = 0; cy <= H; cy++) for (let cx = 0; cx <= W; cx++) {
    let h = 0;
    for (const [mx, my, r, a] of S.MORROS) { const d = Math.hypot(cx - mx, cy - my) / r; if (d < 1) h += a * (0.5 + 0.5 * Math.cos(Math.PI * d)) ** 1.3; }
    const dCid = Math.max(S.OX - 2 - cx, cx - (S.OX + S.TW + 2), S.OY - 2 - cy, cy - (S.OY + S.TH + 2), 0);
    h *= sm(0, 6, dCid) * sm(1, 5, Math.min(cx, cy, W - cx, H - cy));
    if (ruaLonge) h *= sm(1, 7, pertoDe(ruaLonge, cx, cy)); // o morro desce até o nível antes de chegar na rua
    // morrinhos baixos perto do centro: só na grama, longe de rua, casa e calçada
    if (gramaLonge) { let hb = 0; for (const [mx, my, r, a] of S.MORROS_BAIXOS) { const d = Math.hypot(cx - mx, cy - my) / r; if (d < 1) hb += a * (0.5 + 0.5 * Math.cos(Math.PI * d)); } if (hb) { let g = 99; for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < W && y < H) g = Math.min(g, gramaLonge[y * W + x]); } h += hb * sm(0.5, 2.5, g); } }
    // bases e casebres em chão plano (com borda suave)
    for (const [a, b, c, d] of S.PLANOS) { const dd = Math.max(a - cx, cx - c - 1, b - cy, cy - d - 1, 0); h *= sm(0, 4, dd); }
    // túnel no fundo de um vale: ladeiras descem das duas pontas e o meio fica 3,5 m abaixo do chão
    if (cy >= 84 && cy <= 98 && cx >= 46 && cx <= W - 46) {
      const fx = sm(S.TUNEL.x0, S.TUNEL.x0 + S.TUNEL.rampa, cx) * sm(S.TUNEL.x1, S.TUNEL.x1 - S.TUNEL.rampa, cx);
      const fy = cy < 89 ? sm(85, 87, cy) : sm(97, 91, cy);
      h = h * (1 - fy) + S.TUNEL.fundo * fx * fy;
    }
    const lg = S.lagoForma(cx, cy); if (lg < 1.25) h = Math.min(h, -1.4 * sm(1.25, 0.55, lg));
    alt[cy * (W + 1) + cx] = h;
  }
  // sem barranco: nenhuma encosta passa de ~40° (dá para subir andando). Onde passa, os dois vértices se
  // aproximam um pouco de cada vez (o alto desce, o baixo sobe), até ficar no limite. "fixo" = não mexe (ruas).
  const limitarEncostas = (fixo) => {
    const lim = Math.tan(40 * Math.PI / 180) * S.TILE * S.ESC, N = W + 1;
    for (let passo = 0; passo < 40; passo++) {
      let mexeu = 0;
      for (let cy = 0; cy <= H; cy++) for (let cx = 0; cx <= W; cx++) {
        const k = cy * N + cx;
        for (const v of [cx < W ? k + 1 : -1, cy < H ? k + N : -1, cx < W && cy < H ? k + N + 1 : -1]) {
          if (v < 0) continue; const lv = v === k + N + 1 ? lim * Math.SQRT2 : lim, d = alt[k] - alt[v], ex = Math.abs(d) - lv;
          if (ex <= 0.001) continue;
          const fk = fixo && fixo[k], fv = fixo && fixo[v]; if (fk && fv) continue;
          const c = ex * Math.sign(d) * (fk || fv ? 1 : 0.5);
          if (!fk) alt[k] -= c; if (!fv) alt[v] += c; mexeu++;
        }
      }
      if (!mexeu) break;
    }
  };
  limitarEncostas(null);
  // ruas sem calombo: no asfalto o chão é alisado várias vezes, virando ladeira suave (o túnel fica como está)
  if (mapa && mapa.floor) {
    const naRua = (cx, cy) => { for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < W && y < H) { const f = mapa.floor[y * W + x]; if (f === S.CHAO.RUA || (mapa.curva && mapa.curva[y * W + x])) return true; } } return false; };
    const lista = []; for (let cy = 1; cy < H; cy++) for (let cx = 1; cx < W; cx++) if (naRua(cx, cy) && !(cy >= 84 && cy <= 98 && cx >= 46 && cx <= W - 46)) lista.push(cy * (W + 1) + cx);
    const R2 = 3, fixo = new Uint8Array((W + 1) * (H + 1)); for (const k of lista) fixo[k] = 1;
    for (let passo = 0; passo < 6; passo++) {
      const novo = new Float32Array(lista.length);
      lista.forEach((k, i) => { const cx = k % (W + 1), cy = (k / (W + 1)) | 0; let s = 0, n = 0; for (let dy = -R2; dy <= R2; dy++) for (let dx = -R2; dx <= R2; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x > W || y > H) continue; s += alt[y * (W + 1) + x]; n++; } novo[i] = s / n; });
      lista.forEach((k, i) => { alt[k] = novo[i]; });
    }
    limitarEncostas(fixo); // a rua já alisada fica parada; o barranco em volta dela é que se ajeita
  }
  return alt;
};
// altura do chão (em px) no ponto x, y (px)
S.alturaEm = function (mapa, x, y) {
  const a = mapa && mapa.alt; if (!a) return 0;
  const W = S.W, fx = Math.max(0, Math.min(W - 0.001, x / S.TILE)), fy = Math.max(0, Math.min(S.H - 0.001, y / S.TILE)), ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, k = iy * (W + 1) + ix;
  // cada quadrado é 2 triângulos com a diagonal (x+1, y) → (x, y+1): a MESMA do chão desenhado (three.js)
  // e do chão físico (Rapier). Assim o pé fica exatamente no chão que aparece na tela.
  const a00 = a[k], a10 = a[k + 1], a01 = a[k + W + 1], a11 = a[k + W + 2];
  const h = tx + ty < 1 ? a00 + (a10 - a00) * tx + (a01 - a00) * ty : a11 + (a01 - a11) * (1 - tx) + (a10 - a11) * (1 - ty);
  return h / S.ESC;
};
S.naAgua = (mapa, x, y) => S.floorAt(mapa, x, y) === S.CHAO.AGUA;
S.floorAt = (mapa, x, y) => { const tx = Math.floor(x / S.TILE), ty = Math.floor(y / S.TILE); return (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H) ? -1 : mapa.floor[I(tx, ty)]; };
S.naBase = (mapa, x, y, team) => S.floorAt(mapa, x, y) === 3 + team || S.floorAt(mapa, x, y) === S.CHAO.GARAGEM && (x < S.MW / 2) === (team === 0);
S.baseInimiga = (mapa, i, team) => { const f = mapa.floor[i]; if (f === (team === 0 ? 4 : 3)) return true; if (f === S.CHAO.GARAGEM) return ((i % S.W) < S.W / 2) !== (team === 0); return false; };

// ---------------- física do jogador ----------------
// mapa.solid, mapa.tTeam (dono das construções), mapa.prep (true = bases fechadas)
S.bloqueia = function (mapa, i, team, z) {
  const s = mapa.solid[i];
  if (mapa.andar && s === 0) {
    const a = mapa.andar[i];
    if (a === 3 && z > S.LAJE - 16) return true;
    if (a === 2) { const tx = i % S.W, ty = (i / S.W) | 0, r = S.rampaEm(mapa, (tx + 0.5) * S.TILE, (ty + 0.5) * S.TILE); if (z < r - 46) return true; }
  }
  if (s === 0) return mapa.prep && S.baseInimiga(mapa, i, team);
  if (s === 4) return z < 28;
  if (s === 3) return mapa.tTeam[i] !== team;
  return true;
};
S.bloqueado = function (mapa, px, py, team, z, r = S.R) {
  const T = S.TILE, x0 = Math.floor((px - r) / T), x1 = Math.floor((px + r) / T), y0 = Math.floor((py - r) / T), y1 = Math.floor((py + r) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H) return true;
    if (mapa.solid[I(tx, ty)] === 6) continue; // árvore: tronco redondo, tratado em empurrarArvores
    if (!S.bloqueia(mapa, I(tx, ty), team, z)) continue;
    const cx = Math.max(tx * T, Math.min(px, tx * T + T)), cy = Math.max(ty * T, Math.min(py, ty * T + T));
    if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) return true;
  }
  return false;
};
// tronco das árvores: círculo pequeno no meio do quadrado; quem encosta escorrega em volta (não gruda)
S.TRONCO = 9;
S.empurrarArvores = function (mapa, p, r = S.R) {
  const T = S.TILE, x0 = Math.floor((p.x - r - S.TRONCO) / T), x1 = Math.floor((p.x + r + S.TRONCO) / T), y0 = Math.floor((p.y - r - S.TRONCO) / T), y1 = Math.floor((p.y + r + S.TRONCO) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    if (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H || mapa.solid[I(tx, ty)] !== 6) continue;
    const cx = tx * T + T / 2, cy = ty * T + T / 2, dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy), min = r + S.TRONCO;
    if (d >= min) continue;
    const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0, nx2 = cx + nx * min, ny2 = cy + ny * min;
    if (!S.bloqueado(mapa, nx2, ny2, p.team, p.z || 0, r)) { p.x = nx2; p.y = ny2; }
    // tira só a parte da velocidade que vai contra o tronco
    const vn = (p.vx || 0) * nx + (p.vy || 0) * ny; if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; }
  }
};
S.VEL = { anda: 240, corre: 372, // +20% (era 200 andando e 310 correndo)
  agachado: 105, mira: 145, ar: 0.35 };
// multiplicador de velocidade: classe, peso do dinheiro, curando, segurando E
S.mult = (cls, cash, curando, lento, adren, pesada) => (cls === 'assaltante' ? 1.06 : 1) * (1 - Math.min(0.25, cash / (cls === 'assaltante' ? 9000 : 6000))) * (curando ? 0.5 : 1) * (lento ? 0.45 : 1) * (adren ? S.ADREN.vel : 1) * (pesada ? 0.88 : 1);
S.alturaOlho = (agach, noCarro) => noCarro ? 44 : agach ? 38 : 54;
S.alturaCorpo = agach => agach ? 42 : 60;
// p: {x,y,z,vx,vy,vz,chao,est(stamina),agach,team,mult}; inp: {mx,my,corre,agacha,pula,ads}
S.passoJogador = function (mapa, p, inp, dt) {
  let mx = inp.mx || 0, my = inp.my || 0; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  p.agach = !!inp.agacha && p.chao !== false;
  const movendo = ml > 0.1;
  const corre = !!inp.corre && movendo && !p.agach && !inp.ads; // sem fôlego: corre quanto quiser
  let alvo = p.agach ? S.VEL.agachado : corre ? S.VEL.corre : inp.ads ? S.VEL.mira : S.VEL.anda;
  p.naAgua = S.naAgua(mapa, p.x, p.y); if (p.naAgua) alvo = S.VEL.agachado * 0.9;
  alvo *= (p.mult || 1);
  const tx = mx * alvo, ty = my * alvo;
  const acc = p.chao ? (movendo ? 2600 : 3000) : 480;
  let dx = tx - p.vx, dy = ty - p.vy; const dl = Math.hypot(dx, dy), mxc = acc * dt;
  if (dl > mxc) { dx = dx / dl * mxc; dy = dy / dl * mxc; }
  p.vx += dx; p.vy += dy;
  // fôlego
  p.est = 100;
  // pulo e gravidade
  let pousou = 0;
  if (p.chao && inp.pula && !p.agach && !p.naAgua && !(p.esperaPulo > 0)) { p.vz = 158; p.chao = false; p.esperaPulo = 0.25; }
  p.esperaPulo = Math.max(0, (p.esperaPulo || 0) - dt);
  let piso = S.pisoEm(mapa, p.x, p.y, p.z);
  if (p.chao && p.z > piso && p.z - piso < 14 && p.vz <= 0) p.z = piso; // degrau para baixo: acompanha
  if (!p.chao || p.z > piso) {
    p.vz -= 340 * dt; p.z += p.vz * dt;
    if (p.z <= piso) { pousou = -p.vz; p.z = piso; p.vz = 0; p.chao = true; } else p.chao = false;
  } else if (p.z < piso) p.z = piso; // subindo a escada
  S.moverCirculo(mapa, p, p.vx * dt, p.vy * dt, p.team, p.z);
  piso = S.pisoEm(mapa, p.x, p.y, p.z); if (p.chao && p.z < piso) p.z = piso;
  p.correndo = corre;
  return pousou;
};
S.moverCirculo = function (mapa, p, dx, dy, team, z) {
  if (S.bloqueado(mapa, p.x, p.y, team, z)) { p.x += dx; p.y += dy; return; } // destrava se ficou preso
  const passos = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 10));
  for (let k = 0; k < passos; k++) {
    const sx = dx / passos, sy = dy / passos;
    if (!S.bloqueado(mapa, p.x + sx, p.y, team, z)) p.x += sx; else { p.vx = 0; dx = 0; }
    if (!S.bloqueado(mapa, p.x, p.y + sy, team, z)) p.y += sy; else { p.vy = 0; dy = 0; }
    S.empurrarArvores(mapa, p);
  }
};

// ---------------- física do carro ----------------
S.CARRO_C = [-46, 0, 46]; S.CARRO_R = 31; // três círculos ao longo do carro (4,2 m x 1,9 m)
S.carroBateEm = function (mapa, c, x, y, ang) {
  const fx = Math.cos(ang), fy = Math.sin(ang), T = S.TILE, r = S.CARRO_R;
  for (const o of S.CARRO_C) {
    const px = x + fx * o, py = y + fy * o;
    const x0 = Math.floor((px - r) / T), x1 = Math.floor((px + r) / T), y0 = Math.floor((py - r) / T), y1 = Math.floor((py + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= S.W || ty >= S.H) return -2;
      const i = I(tx, ty), s = mapa.solid[i];
      const b = s !== 0 || (mapa.prep && c.motTeam >= 0 && S.baseInimiga(mapa, i, c.motTeam));
      if (!b) continue;
      const cx = Math.max(tx * T, Math.min(px, tx * T + T)), cy = Math.max(ty * T, Math.min(py, ty * T + T));
      if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) return i;
    }
  }
  return -1;
};
// c: {x,y,ang,vx,vy,w,tipo}; inp: {acel(-1..1), vira(-1..1), freio}
S.passoCarro = function (mapa, c, inp, dt) {
  const d = S.CARROS[c.tipo] || S.CARROS.sedan;
  const fx = Math.cos(c.ang), fy = Math.sin(c.ang);
  let vf = c.vx * fx + c.vy * fy, vl = -c.vx * fy + c.vy * fx;
  const acel = inp.acel || 0, vira = inp.vira || 0;
  if (acel > 0) { if (vf < -10) vf += 1100 * dt; else vf += d.acel * acel * dt * Math.max(0, 1 - vf / d.vel); }
  else if (acel < 0) { if (vf > 10) vf -= 1100 * dt; else vf -= d.acel * 0.7 * dt * Math.max(0, 1 + vf / 280); }
  else { vf *= Math.pow(0.6, dt); vf -= Math.sign(vf) * Math.min(Math.abs(vf), 60 * dt); }
  const freio = !!inp.freio;
  if (freio) vf *= Math.pow(0.45, dt);
  vl *= Math.exp(-(freio ? 1.6 : 8.5) * dt);
  const vel = Math.abs(vf), fator = Math.min(1, vel / 160) * (2.6 - 1.4 * Math.min(1, vel / d.vel)) * (freio ? 1.35 : 1);
  const wAlvo = vira * fator * (vf >= 0 ? 1 : -1);
  c.w += (wAlvo - c.w) * Math.min(1, dt * 10);
  c.ang += c.w * dt;
  const nfx = Math.cos(c.ang), nfy = Math.sin(c.ang);
  c.vx = nfx * vf - nfy * vl; c.vy = nfy * vf + nfx * vl;
  // movimento com colisão
  const passos = Math.max(1, Math.ceil(Math.hypot(c.vx, c.vy) * dt / 12));
  let batida = null;
  for (let k = 0; k < passos; k++) {
    const sx = c.vx * dt / passos, sy = c.vy * dt / passos;
    let i = S.carroBateEm(mapa, c, c.x + sx, c.y + sy, c.ang);
    if (i === -1) { c.x += sx; c.y += sy; continue; }
    const imp = Math.hypot(c.vx, c.vy);
    if (!batida) batida = { i, imp };
    // tenta deslizar em um eixo
    if (S.carroBateEm(mapa, c, c.x + sx, c.y, c.ang) === -1) { c.x += sx; c.vy *= -0.2; }
    else if (S.carroBateEm(mapa, c, c.x, c.y + sy, c.ang) === -1) { c.y += sy; c.vx *= -0.2; }
    else { c.vx *= -0.25; c.vy *= -0.25; }
    c.w *= 0.5;
    break;
  }
  // se o giro enfiou o carro na parede, desfaz o giro
  if (S.carroBateEm(mapa, c, c.x, c.y, c.ang) !== -1) {
    c.ang -= c.w * dt; c.w = 0;
    if (S.carroBateEm(mapa, c, c.x, c.y, c.ang) !== -1) { c.x -= c.vx * dt * 0.5; c.y -= c.vy * dt * 0.5; }
  }
  c.vf = vf;
  return batida;
};
// gasolina: litros gastos por px andado (1 px = 3 cm) e por segundo com o motor ligado parado
S.GAS = { porPx: 0.0028, parado: 0.02, posto: 9, garagem: 3, galao: 25 };
S.ASSENTOS = [[12, -16], [12, 16], [-26, -16], [-26, 16]]; // frente/trás, esquerda/direita (px)

// ---------------- inventário ----------------
S.novoInv = eq => Array(S.capInv(eq)).fill(null);
S.contar = (inv, id) => inv.reduce((a, s) => a + (s && s.id === id ? s.q : 0), 0);
// põe itens no inventário (empilha, depois slots vazios). Devolve o que sobrou.
S.guardar = function (inv, id, q, extra, ordem) {
  const pil = S.ITENS[id].pilha, idx = ordem || [...Array(inv.length).keys()];
  if (pil > 1) for (const i of idx) { const s = inv[i]; if (s && s.id === id && s.q < pil) { const v = Math.min(q, pil - s.q); s.q += v; q -= v; if (!q) return 0; } }
  for (const i of idx) if (!inv[i]) { const v = Math.min(q, pil); inv[i] = Object.assign({ id, q: v }, extra || {}); q -= v; if (!q) return 0; }
  return q;
};
S.tirar = function (inv, id, q) {
  for (let i = inv.length - 1; i >= 0 && q > 0; i--) { const s = inv[i]; if (s && s.id === id) { const v = Math.min(q, s.q); s.q -= v; q -= v; if (!s.q) inv[i] = null; } }
  return q;
};

// ---------------- visual do personagem (vestiário) ----------------
S.VISUAL = {
  corpo: ['masculino', 'feminino'],
  pele: ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#a96f43', '#8d5524', '#6b4226', '#4a2c1a'],
  cabelo: ['repartido', 'raspado', 'longo', 'coque', 'careca'],
  corCabelo: ['#0f0f0f', '#241a12', '#3b2314', '#5a3a1e', '#7a5a32', '#c9a15a', '#b23a1f', '#e5e5e5'],
  barba: ['nenhuma', 'cheia'],
  roupa: ['jaqueta', 'moletom', 'camiseta', 'regata', 'colete', 'terno'],
  corRoupa: ['#2b5cab', '#1e3a6b', '#60a5fa', '#1f2937', '#e5e7eb', '#1e4f9c', '#a12a24', '#166534', '#7c3aed', '#ea580c', '#facc15', '#0e7490', '#be185d', '#57534e', '#d4a017'],
  calca: ['jeans', 'cargo', 'moletom', 'bermuda'],
  corCalca: ['#27344a', '#3b5b8c', '#1e3050', '#1d2430', '#3d3a33', '#2a2a2a', '#4a5a3a', '#8b7355', '#e5e7eb', '#7f1d1d'],
  tenis: ['#2563eb', '#1e3a8a', '#161616', '#f5f5f5', '#3a2a1a', '#dc2626', '#facc15'],
  chapeu: ['nenhum', 'bone', 'boneTras', 'touca', 'bandana', 'chapeu'],
  corChapeu: ['#111111', '#e5e7eb', '#1e4f9c', '#a12a24', '#166534', '#facc15', '#7c3aed', '#ea580c'],
  acessorio: ['nenhum', 'oculos', 'oculosSol', 'corrente', 'mascara', 'bandanaRosto', 'balaclava'],
};
S.NOMES_VISUAL = {
  masculino: 'Masculino', feminino: 'Feminino', repartido: 'Repartido', raspado: 'Raspado', longo: 'Longo', coque: 'Coques', careca: 'Careca',
  nenhuma: 'Sem barba', cheia: 'Barba cheia',
  jaqueta: 'Jaqueta', moletom: 'Moletom', camiseta: 'Camiseta', regata: 'Regata', colete: 'Colete tático', terno: 'Terno',
  jeans: 'Jeans', cargo: 'Cargo', bermuda: 'Bermuda',
  nenhum: 'Nada', bone: 'Boné', boneTras: 'Boné pra trás', touca: 'Touca', bandana: 'Bandana', chapeu: 'Chapéu',
  oculos: 'Óculos', oculosSol: 'Óculos escuros', corrente: 'Corrente de ouro', mascara: 'Máscara', bandanaRosto: 'Bandana no rosto', balaclava: 'Balaclava',
};
// peças que só liberam com nível
S.NIVEL_VISUAL = { 'cabelo:longo': 2, 'cabelo:coque': 3, 'roupa:colete': 4, 'roupa:terno': 8, 'chapeu:chapeu': 6, 'acessorio:corrente': 5, 'acessorio:balaclava': 4, 'acessorio:oculosSol': 3, 'corRoupa:#d4a017': 12, 'tenis:#facc15': 10 };
S.SKINS = [
  { id: 'padrao', nome: 'Cria da Vila', nivel: 1, look: { cabelo: 'repartido', roupa: 'jaqueta', corRoupa: '#1f2937', calca: 'jeans', corCalca: '#27344a', tenis: '#161616', chapeu: 'nenhum', acessorio: 'nenhum' } },
  { id: 'motoboy', nome: 'Motoboy', nivel: 2, look: { roupa: 'jaqueta', corRoupa: '#ea580c', calca: 'jeans', corCalca: '#1d2430', chapeu: 'boneTras', corChapeu: '#111111', acessorio: 'oculos', tenis: '#161616' } },
  { id: 'rolezeiro', nome: 'Rolezeiro', nivel: 3, look: { roupa: 'regata', corRoupa: '#e5e7eb', calca: 'bermuda', corCalca: '#2a2a2a', chapeu: 'bone', corChapeu: '#a12a24', acessorio: 'oculosSol', tenis: '#f5f5f5' } },
  { id: 'seguranca', nome: 'Segurança', nivel: 4, look: { roupa: 'colete', corRoupa: '#1f2937', calca: 'cargo', corCalca: '#1d2430', chapeu: 'nenhum', acessorio: 'oculosSol', cabelo: 'raspado', tenis: '#161616' } },
  { id: 'assaltante', nome: 'Assaltante', nivel: 5, look: { roupa: 'moletom', corRoupa: '#111111', calca: 'moletom', corCalca: '#2a2a2a', chapeu: 'nenhum', acessorio: 'balaclava', tenis: '#161616' } },
  { id: 'malandro', nome: 'Malandro', nivel: 6, look: { roupa: 'camiseta', corRoupa: '#facc15', calca: 'bermuda', corCalca: '#e5e7eb', chapeu: 'chapeu', corChapeu: '#e5e7eb', acessorio: 'corrente', tenis: '#f5f5f5' } },
  { id: 'chefao', nome: 'Chefão', nivel: 8, look: { roupa: 'terno', corRoupa: '#1f2937', calca: 'jeans', corCalca: '#1d2430', chapeu: 'chapeu', corChapeu: '#111111', acessorio: 'corrente', cabelo: 'repartido', tenis: '#161616' } },
  { id: 'tatico', nome: 'Operação Tática', nivel: 10, look: { roupa: 'colete', corRoupa: '#166534', calca: 'cargo', corCalca: '#4a5a3a', chapeu: 'bandana', corChapeu: '#166534', acessorio: 'bandanaRosto', tenis: '#3a2a1a' } },
  { id: 'dourado', nome: 'Lenda Dourada', nivel: 12, look: { roupa: 'terno', corRoupa: '#d4a017', calca: 'jeans', corCalca: '#111111', chapeu: 'nenhum', acessorio: 'oculosSol', tenis: '#facc15', cabelo: 'longo' } },
];
S.visualPadrao = () => ({ corpo: 'masculino', pele: '#c68642', cabelo: 'repartido', corCabelo: '#241a12', barba: 'nenhuma', roupa: 'camiseta', corRoupa: '#2b5cab', calca: 'jeans', corCalca: '#27344a', tenis: '#2563eb', chapeu: 'nenhum', corChapeu: '#111111', acessorio: 'nenhum', skin: 'padrao' });
S.liberado = (campo, valor, nivel) => nivel >= (S.NIVEL_VISUAL[campo + ':' + valor] || 1);
S.validarVisual = function (v, nivel) {
  const r = S.visualPadrao();
  if (!v || typeof v !== 'object') return r;
  for (const k of Object.keys(S.VISUAL)) if (S.VISUAL[k].includes(v[k]) && S.liberado(k, v[k], nivel)) r[k] = v[k];
  const sk = S.SKINS.find(s => s.id === v.skin); if (sk && nivel >= sk.nivel) r.skin = sk.id;
  return r;
};
S.visualAleatorio = function (seed) {
  let s = (seed * 9301 + 49297) % 233280; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const v = S.visualPadrao();
  for (const k of Object.keys(S.VISUAL)) { const l = S.VISUAL[k].filter(x => S.liberado(k, x, 6)); v[k] = l[Math.floor(rnd() * l.length)]; }
  if (rnd() < 0.5) v.chapeu = 'nenhum'; if (rnd() < 0.6) v.acessorio = 'nenhum'; if (v.roupa === 'terno' && rnd() < 0.7) v.roupa = 'jaqueta';
  return v;
};

// ---------------- nível ----------------
S.TITULOS = [[1, 'Novato'], [3, 'Ladrão de Galinha'], [5, 'Pivete'], [8, 'Assaltante'], [12, 'Chefe da Quadrilha'], [16, 'Mestre do Cofre'], [20, 'Lenda do Bairro']];
S.xpNivel = n => 120 + n * 80;
S.nivelDe = function (xp) { let n = 1, need = S.xpNivel(1); while (xp >= need) { xp -= need; n++; need = S.xpNivel(n); } return { nivel: n, xpAtual: Math.floor(xp), xpProx: need }; };
S.tituloDe = n => { let t = S.TITULOS[0][1]; for (const [l, s] of S.TITULOS) if (n >= l) t = s; return t; };

if (typeof module !== 'undefined' && module.exports) module.exports = S; else raiz.S = S;
})(typeof window !== 'undefined' ? window : globalThis);
