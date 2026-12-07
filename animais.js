'use strict';
// CERCO: animais da ilha dos caranguejos (caranguejo e porco selvagem). Rodam no servidor, dentro da Sala.
//  - caranguejo: passeia na ilha, foge quando levar tiro, solta um pouco de dinheiro ao morrer
//  - porco selvagem: passeia em paz pela ilha toda (miolo e beira); se alguém machucar, o BANDO inteiro vai atrás dessa
//    pessoa (nadando e por todo o mapa, contornando parede) e morde. Quando a raiva passa, voltam correndo para a ilha.
// Todos renascem sozinhos depois de um tempo. O dinheiro cai no chão como saco (igual ao de quem morre).
const S = require('./public/shared.js');
const T = S.TILE, DT = S.DT;
const rnd = (a, b) => a + Math.random() * (b - a);
const IL = S.ILHA, CX = IL.cx * T, CY = IL.cy * T;

// um ponto qualquer em cima da terra da ilha (miolo e beira)
function pontoNaIlha(max = 0.7) {
  for (let i = 0; i < 40; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * max;
    const x = CX + Math.cos(a) * r * IL.rx * T, y = CY + Math.sin(a) * r * IL.ry * T;
    if (S.animalPisa('caranguejo', x, y)) return { x, y };
  }
  return { x: CX, y: CY };
}
const naAgua = (sala, x, y) => S.floorAt(sala.mapa, x, y) === S.CHAO.AGUA;
const solido = (sala, x, y) => !!sala.mapa.solid[S.I(Math.floor(x / T), Math.floor(y / T))];
// altura do pé: no lago o bicho fica na superfície da água (0,02 m), não no fundo
const pe = (sala, x, y) => Math.max(S.alturaEm(sala.mapa, x, y), 0.7);

function novo(sala, tipo) {
  const c = S.ANIMAIS[tipo], p = pontoNaIlha(tipo === 'porco' ? 1 : 0.7);
  const a = { id: sala.nObj++, tipo, x: p.x, y: p.y, z0: 0, ang: Math.random() * Math.PI * 2, hp: c.hp, max: c.hp, vivo: true, alvo: 0, raiva: 0, foge: 0, tem: false, dx: 0, dy: 0, espera: rnd(0, 3), volta: 0, morde: 0 };
  a.z0 = pe(sala, a.x, a.y);
  return a;
}
function criar(sala) {
  sala.animais = [];
  for (const tipo of S.ANIMAL_TIPOS) for (let i = 0; i < S.ANIMAIS[tipo].n; i++) sala.animais.push(novo(sala, tipo));
}

// anda em linha reta até (tx, ty); se o caminho estiver fechado tenta só um dos eixos. Devolve a distância que falta.
// onde o bicho pode pisar: caranguejo só na ilha; o porco vai a qualquer lugar do mapa que não seja parede (e nada no lago)
const pisa = (sala, a, x, y) => a.tipo === 'porco' ? x > 10 && y > 10 && x < S.MW - 10 && y < S.MH - 10 && !solido(sala, x, y) : S.animalPisa(a.tipo, x, y) && !solido(sala, x, y);
const DESVIOS = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]; // tenta a direção reta e vai abrindo o ângulo para contornar parede
function andar(sala, a, tx, ty, vel) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy); if (d < 1) return 0;
  const k = a.tipo === 'porco' && naAgua(sala, a.x, a.y) ? 0.85 : 1; // nadando é um pouco mais devagar
  const passo = Math.min(d, vel * k * DT), ang0 = Math.atan2(dy, dx);
  let moveu = false;
  for (const desvio of a.tipo === 'porco' ? DESVIOS : [0]) {
    const ang = ang0 + desvio, nx = a.x + Math.cos(ang) * passo, ny = a.y + Math.sin(ang) * passo;
    if (pisa(sala, a, nx, ny)) { a.x = nx; a.y = ny; moveu = true; break; }
  }
  if (!moveu && a.tipo !== 'porco') for (const [nx, ny] of [[a.x + dx / d * passo, a.y], [a.x, a.y + dy / d * passo]]) if (pisa(sala, a, nx, ny)) { a.x = nx; a.y = ny; break; }
  a.ang = Math.atan2(dy, dx);
  return d - passo;
}

function atualizar(sala) {
  const t = sala.t;
  for (const a of sala.animais) {
    const c = S.ANIMAIS[a.tipo];
    if (!a.vivo) { if (t >= a.volta) Object.assign(a, novo(sala, a.tipo), { id: a.id }); continue; }
    a.z0 = pe(sala, a.x, a.y);
    // porco com raiva: persegue e morde quem o machucou
    if (a.alvo) {
      const q = sala.jogadores.get(a.alvo);
      if (!q || !q.vivo || !q.naPartida || q.estado || q.carro || t > a.raiva) { a.alvo = 0; a.tem = false; }
      else {
        const d = Math.hypot(q.x - a.x, q.y - a.y);
        if (d > c.alcance * 0.8) andar(sala, a, q.x, q.y, c.corre);
        else a.ang = Math.atan2(q.y - a.y, q.x - a.x);
        if (d <= c.alcance + S.R && t >= a.morde && Math.abs(sala.alt(q) + q.z - a.z0) < 45) {
          a.morde = t + c.cad; a.raiva = t + c.raiva;
          sala.fx({ k: 'porcoMorde', id: a.id, x: Math.round(a.x), y: Math.round(a.y) });
          sala.dano(q, c.dano, 0, 'porco', false);
        }
        continue;
      }
    }
    // caranguejo assustado corre para longe de quem atirou
    if (a.foge > t && a.tem) { if (andar(sala, a, a.dx, a.dy, c.fuga) < 4) { a.tem = false; a.espera = rnd(0.5, 1.5); } continue; }
    // porco longe de casa (perseguiu alguém): volta correndo para a ilha
    if (a.tipo === 'porco' && !S.animalPisa('porco', a.x, a.y)) {
      if (!a.tem) { const p = pontoNaIlha(0.6); a.dx = p.x; a.dy = p.y; a.tem = true; }
      andar(sala, a, a.dx, a.dy, c.corre * 0.6); a.hp = Math.min(a.max, a.hp + 4 * DT); continue;
    }
    // passeio: anda um pouco, para, anda de novo
    if (a.tipo === 'porco') a.hp = Math.min(a.max, a.hp + 4 * DT);
    if (a.espera > 0) { a.espera -= DT; continue; }
    // porco passeia na ilha toda, beira incluída
    if (!a.tem) { const p = pontoNaIlha(a.tipo === 'porco' ? 1 : 0.7); a.dx = p.x; a.dy = p.y; a.tem = true; }
    if (andar(sala, a, a.dx, a.dy, c.vel) < 6) { a.tem = false; a.espera = a.tipo === 'porco' ? rnd(2, 6) : rnd(0.6, 3.5); }
  }
}

// dano em um animal (tiro, explosão). atkId = quem machucou.
function dano(sala, a, amt, atkId, arma, cabeca) {
  if (!a.vivo || !(amt > 0)) return;
  const c = S.ANIMAIS[a.tipo], t = sala.t, atk = sala.jogadores.get(atkId);
  a.hp -= amt;
  sala.fx({ k: 'hit', x: Math.round(a.x), y: Math.round(a.y), z: Math.round(a.z0 + c.alt * 0.7), d: Math.round(amt), by: atkId, alvo: -a.id, hs: cabeca ? 1 : 0 });
  if (a.hp <= 0) { morrer(sala, a, atk); return; }
  if (a.tipo === 'porco') {
    if (atk && atk.vivo) {
      if (!a.alvo) sala.fx({ k: 'porcoGrita', id: a.id, x: Math.round(a.x), y: Math.round(a.y) });
      a.alvo = atk.id; a.raiva = t + c.raiva; a.tem = false; a.espera = 0;
      // bando: os outros porcos por perto ouvem o grito e atacam junto, o mesmo alvo
      for (const o of sala.animais) {
        if (o === a || o.tipo !== 'porco' || !o.vivo || o.alvo === atk.id || Math.hypot(o.x - a.x, o.y - a.y) > c.bando) continue;
        if (!o.alvo) sala.fx({ k: 'porcoGrita', id: o.id, x: Math.round(o.x), y: Math.round(o.y) });
        o.alvo = atk.id; o.raiva = t + c.raiva; o.tem = false; o.espera = 0;
      }
    }
  } else {
    // foge para o ponto da ilha mais longe de quem atirou
    let melhor = null, dm = -1;
    for (let i = 0; i < 6; i++) { const p = pontoNaIlha(), d = atk ? Math.hypot(p.x - atk.x, p.y - atk.y) : Math.random(); if (d > dm) { dm = d; melhor = p; } }
    a.dx = melhor.x; a.dy = melhor.y; a.tem = true; a.foge = t + 3.5; a.espera = 0;
  }
}

function morrer(sala, a, atk) {
  const c = S.ANIMAIS[a.tipo];
  a.vivo = false; a.alvo = 0; a.tem = false; a.volta = sala.t + c.volta;
  sala.fx({ k: 'animalMorre', id: a.id, tp: S.ANIMAL_TIPOS.indexOf(a.tipo), x: Math.round(a.x), y: Math.round(a.y) });
  // o dinheiro cai no lugar; se o bicho morreu na água, o saco vai para a ilha (no fundo do lago ninguém veria)
  const v = Math.round(rnd(c.premio[0], c.premio[1]) / 5) * 5;
  const p = naAgua(sala, a.x, a.y) ? pontoNaIlha(0.5) : { x: a.x, y: a.y };
  sala.sacos.push({ id: sala.nObj++, x: p.x, y: p.y, v });
  if (atk && atk.naPartida) sala.aviso(atk, `${c.icone} ${c.nome} abatido`);
}

// a bala acertou algum animal? (chamado a cada passo da bala; aplica o dano e devolve true)
function balaAcerta(sala, b) {
  for (const a of sala.animais) {
    if (!a.vivo) continue;
    const c = S.ANIMAIS[a.tipo], r = c.raio + 5;
    if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > r * r) continue;
    const zz = b.z - a.z0; if (zz < -3 || zz > c.alt + 4) continue;
    const cabeca = a.tipo === 'porco' && zz > c.alt * 0.72;
    // mesma queda de dano por distância que vale contra jogador
    const fd = S.calcularDanoPorDistancia ? S.calcularDanoPorDistancia(b.arma, ((b.alc0 || b.rest) - b.rest) * S.ESC) : 1;
    dano(sala, a, b.dmg * (cabeca ? 1.5 : 1) * Math.max(fd, 0.2), b.dono, b.arma, cabeca);
    return true;
  }
  return false;
}

function explosao(sala, x, y, raio, dmg, donoId) {
  for (const a of sala.animais) {
    if (!a.vivo) continue;
    const d = Math.hypot(a.x - x, a.y - y); if (d >= raio) continue;
    dano(sala, a, dmg * (1 - d / raio * 0.6), donoId, 'boom', false);
  }
}

// retrato para os jogadores: [id, tipo (0 caranguejo, 1 porco), x, y, ângulo, vida %, correndo]
function retrato(sala) {
  const t = sala.t, r = [];
  for (const a of sala.animais) if (a.vivo) r.push([a.id, S.ANIMAL_TIPOS.indexOf(a.tipo), Math.round(a.x), Math.round(a.y), +a.ang.toFixed(2), Math.max(1, Math.round(a.hp / a.max * 100)), a.alvo || a.foge > t ? 1 : 0]);
  return r;
}

module.exports = { criar, atualizar, dano, balaAcerta, explosao, retrato, pontoNaIlha };
