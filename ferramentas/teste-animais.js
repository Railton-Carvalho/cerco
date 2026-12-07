// Ilha dos caranguejos: caranguejos e porcos selvagens (passeio, tiro, prêmio, porco atacando, renascer).
// Rodar: node ferramentas/teste-animais.js
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const path = require('path');
const { Sala } = require(path.join(__dirname, '..', 'sala.js'));
const S = require(path.join(__dirname, '..', 'public', 'shared.js'));
const ANIM = require(path.join(__dirname, '..', 'animais.js'));
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const T = S.TILE, DT = S.DT;

// ---- mapa: a ilha é terra firme no meio do lago ----
const mapa = S.criarMapa(); mapa.alt = S.calcularAlturas(mapa);
const cx = S.ILHA.cx, cy = S.ILHA.cy, W = S.W;
ok(mapa.floor[cy * W + cx] === S.CHAO.GRAMA, 'o centro da ilha é grama (não é água)');
ok(mapa.floor[(cy - 5) * W + cx] === S.CHAO.AGUA && mapa.floor[(cy + 5) * W + cx] !== S.CHAO.GRAMA, 'em volta da ilha ainda é lago');
ok(S.alturaEm(mapa, cx * T, cy * T) * S.ESC > 0.2, 'o chão da ilha fica acima da água (0,02 m)');
ok(S.alturaEm(mapa, (cx - 14) * T, cy * T) * S.ESC < -0.5, 'o fundo do lago continua fundo longe da ilha');

const sala = new Sala(srv, 'T', { nome: 't', criador: 'a', cfg: { tam: 1, meta: 99999, bots: true } }); sala.comecar();
const jog = [...sala.jogadores.values()][0]; jog.bot = false; jog.inp = {}; jog.naPartida = true; jog.vivo = true; jog.estado = ''; jog.ws = { send() {} };
ok(sala.animais.filter(a => a.tipo === 'caranguejo').length === S.ANIMAIS.caranguejo.n && sala.animais.filter(a => a.tipo === 'porco').length === S.ANIMAIS.porco.n, 'a ilha nasce com os caranguejos e os porcos');
ok(sala.animais.every(a => S.animalPisa(a.tipo, a.x, a.y)), 'todos nascem em cima da terra');

// ---- passeio ----
const ini = sala.animais.map(a => [a.x, a.y]);
jog.x = 500; jog.y = 500; // longe, ninguém provoca
for (let i = 0; i < 30 * 40; i++) { sala.t += DT; ANIM.atualizar(sala); }
ok(sala.animais.every(a => S.animalPisa(a.tipo, a.x, a.y)), 'passeando eles nunca saem da ilha');
ok(sala.animais.filter((a, i) => Math.hypot(a.x - ini[i][0], a.y - ini[i][1]) > 20).length >= 6, 'os bichos andam pela ilha');
ok(sala.animais.every(a => a.alvo === 0), 'ninguém ataca sem ser provocado');
const ret = ANIM.retrato(sala);
ok(ret.length === sala.animais.length && ret.every(r => r.length === 7), 'o retrato leva todos os bichos vivos');

// ---- tiro em caranguejo ----
const bala = (a, dmg, dono) => ({ x: a.x, y: a.y, z: a.z0 + 6, vx: 300, vy: 0, vz: 0, dono, team: 0, dmg, arma: 'pistola', rest: 500, alc0: 500, carro: 0, vidro: -1, atraso: 0, nt: 0, lag: false, rh: 400 });
const cara = sala.animais.find(a => a.tipo === 'caranguejo'), sacos0 = sala.sacos.length;
jog.x = cara.x - 200; jog.y = cara.y;
sala.balas.push(bala(cara, 8, jog.id)); sala.atualizarBalas();
ok(cara.vivo && cara.hp < cara.max && cara.foge > sala.t, 'tiro fraco machuca o caranguejo e ele sai correndo');
ok(sala.fxs.some(f => f.k === 'hit' && f.by === jog.id && f.alvo < 0), 'o atirador recebe o aviso de acerto (número de dano)');
sala.balas.push(bala(cara, 30, jog.id)); sala.atualizarBalas();
const saco = sala.sacos[sala.sacos.length - 1];
ok(!cara.vivo && sala.sacos.length === sacos0 + 1 && saco.v >= 15 && saco.v <= 25, `caranguejo morto solta uma moeda pequena ($${saco.v})`);
ok(sala.balas.length === 0, 'a bala é consumida ao acertar o bicho');

// ---- tiro por cima do bicho não acerta ----
const outro = sala.animais.find(a => a.tipo === 'caranguejo' && a.vivo), z = outro.z0;
sala.balas.push(Object.assign(bala(outro, 30, jog.id), { z: z + 90 })); sala.atualizarBalas();
ok(outro.hp === outro.max, 'bala que passa por cima do caranguejo não acerta');
sala.balas.length = 0;

// ---- renascer ----
for (let i = 0; i < 30 * (S.ANIMAIS.caranguejo.volta + 2); i++) { sala.t += DT; ANIM.atualizar(sala); }
ok(cara.vivo && cara.hp === cara.max, 'o caranguejo renasce depois de um tempo');

// ---- porco: só ataca quando atacado ----
const porco = sala.animais.find(a => a.tipo === 'porco'), outroP = sala.animais.filter(a => a.tipo === 'porco')[1];
jog.x = porco.x + 150; jog.y = porco.y; jog.hp = 100; jog.vivo = true; jog.estado = ''; jog.z = 0;
for (let i = 0; i < 90; i++) { sala.t += DT; ANIM.atualizar(sala); }
ok(jog.hp === 100, 'porco passeando ao lado do jogador não ataca');
sala.balas.push(bala(porco, 20, jog.id)); sala.atualizarBalas();
ok(porco.alvo === jog.id && porco.hp < porco.max, 'tiro no porco deixa ele com raiva do atirador');
const bando = sala.animais.filter(a => a.tipo === 'porco' && a !== porco);
ok(bando.length > 0 && bando.every(a => a.alvo === jog.id), 'o bando todo entra na briga contra o mesmo jogador');
for (const a of bando) { a.alvo = 0; a.raiva = 0; a.tem = false; } // o resto dos testes é só com este porco
const hp0 = jog.hp; jog.x = porco.x + 90;
for (let i = 0; i < 30 * 4; i++) { sala.t += DT; jog.x = Math.min(jog.x, porco.x + 90); ANIM.atualizar(sala); }
ok(jog.hp < hp0, `o porco chega e morde o jogador (vida ${Math.round(hp0)} -> ${Math.round(jog.hp)})`);
ok(sala.fxs.some(f => f.k === 'porcoMorde'), 'a mordida avisa os clientes (som e animação)');

// jogador longe e fora do alcance: ele desiste
porco.alvo = jog.id; porco.raiva = sala.t + 1; jog.x = 100; jog.y = 100;
for (let i = 0; i < 30 * 5; i++) { sala.t += DT; ANIM.atualizar(sala); }
ok(porco.alvo === 0 && S.animalPisa('porco', porco.x, porco.y), 'sem alvo a raiva passa e o porco continua no lago/ilha');

// perseguição pelo mapa: o porco sai do lago atrás do jogador e depois volta para casa
{
  const lagoX = S.ILHA.cx * T, lagoY = S.ILHA.cy * T;
  porco.x = lagoX; porco.y = lagoY; porco.tem = false; porco.espera = 0; porco.hp = porco.max;
  jog.x = lagoX; jog.y = lagoY + 1100; jog.hp = 100; jog.estado = ''; jog.vivo = true; // bem fora do lago
  porco.alvo = jog.id; porco.raiva = sala.t + S.ANIMAIS.porco.raiva;
  let saiu = false;
  for (let i = 0; i < 30 * 20; i++) { sala.t += DT; jog.hp = 100; porco.raiva = Math.max(porco.raiva, sala.t + 5); ANIM.atualizar(sala); if (!S.animalPisa('porco', porco.x, porco.y)) saiu = true; }
  ok(saiu, `o porco persegue o jogador para fora do lago (chegou a ${Math.round(Math.hypot(porco.x - lagoX, porco.y - lagoY) / T)} quadrados da ilha)`);
  porco.alvo = 0; porco.raiva = 0; porco.tem = false; jog.x = 100; jog.y = 100;
  for (let i = 0; i < 30 * 60; i++) { sala.t += DT; ANIM.atualizar(sala); }
  ok(S.animalPisa('porco', porco.x, porco.y), 'sem alvo o porco volta para o lago/ilha');
}
const P = S.ANIMAIS.porco; ok(P.hp >= 250 && P.corre >= 270 && P.bando > 0, `porco mais forte e rápido (vida ${P.hp}, corre ${P.corre}, bando ${P.bando})`);
// os porcos também passeiam pela beira da ilha (areia)
{
  const areia = S.ILHA.terra - 0.18; let beira = false;
  for (let i = 0; i < 400 && !beira; i++) { const p = ANIM.pontoNaIlha(1); if (S.ilhaForma(p.x / T, p.y / T) > areia) beira = true; }
  ok(beira, 'o sorteio de pontos do porco alcança a beira da ilha');
}

// jogador no chão (derrubado) não é mordido de novo
jog.x = porco.x + 40; jog.y = porco.y; jog.hp = 50; jog.estado = 'caido'; porco.alvo = jog.id; porco.raiva = sala.t + 10;
for (let i = 0; i < 60; i++) { sala.t += DT; ANIM.atualizar(sala); }
ok(jog.hp === 50 && porco.alvo === 0, 'o porco larga quem já caiu');
jog.estado = ''; jog.hp = 100;

// matar a mordidas: o porco derruba o jogador e a morte mostra o porco no placar
jog.x = porco.x + 40; jog.y = porco.y; jog.hp = 10; porco.alvo = jog.id; porco.raiva = sala.t + 10; porco.morde = 0;
sala.fxs = [];
for (let i = 0; i < 40 && !jog.estado; i++) { sala.t += DT; ANIM.atualizar(sala); }
const caiu = sala.fxs.find(f => f.k === 'caiu');
ok(jog.estado === 'caido' && caiu && /Porco/.test(caiu.a), 'porco derruba o jogador e aparece como "Porco selvagem" no aviso');
jog.estado = ''; jog.hp = 100; jog.vivo = true;

// ---- porco morto: prêmio maior ----
porco.hp = 5; porco.alvo = 0; const s1 = sala.sacos.length;
for (const o of sala.animais) if (o !== porco) { o.x += 4000; o.alvo = 0; } // ninguém na frente da bala (a bala acerta o primeiro bicho que encontra)
sala.balas.push(bala(porco, 40, jog.id)); sala.atualizarBalas();
const sp = sala.sacos[sala.sacos.length - 1];
ok(!porco.vivo && sala.sacos.length === s1 + 1 && sp.v >= 60 && sp.v <= 100, `porco morto solta mais dinheiro que o caranguejo ($${sp.v})`);
// ---- explosão machuca os bichos ----
const c2 = sala.animais.find(a => a.tipo === 'caranguejo' && a.vivo);
sala.explosao(c2.x, c2.y, 120, 80, 40, 0, jog.id, false);
ok(!c2.vivo, 'granada em cima do caranguejo mata');
process.exit(process.exitCode || 0);
