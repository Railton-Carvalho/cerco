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
// onde cada bicho gosta de ficar (fração do raio da ilha): caranguejo na areia da beira, porco na ilha toda
const FAIXA = { caranguejo: [0.5, 0.74], porco: [0, 0.74] };
const ESPACO = { caranguejo: 55, porco: 110 }; // distância que tentam manter dos outros (px)
// ponto livre para o bicho: na faixa dele, fora da placa e longe dos outros bichos (o mais longe que achar)
function pontoLivre(sala, tipo, eu) {
  const [r0, r1] = FAIXA[tipo], longe = ESPACO[tipo];
  let melhor = null, dm = -1;
  for (let i = 0; i < 30; i++) {
    let x, y;
    if (eu && i < 20) { // passeio: um pulo curto a partir de onde está (não atravessa a ilha toda de uma vez)
      const ang = Math.random() * Math.PI * 2, r = rnd(60, tipo === 'porco' ? 240 : 150);
      x = eu.x + Math.cos(ang) * r; y = eu.y + Math.sin(ang) * r;
      const f = S.ilhaForma(x / T, y / T); if (f < r0 * 0.8 || f > r1) continue;
    } else {
      const ang = Math.random() * Math.PI * 2, r = Math.sqrt(r0 * r0 + Math.random() * (r1 * r1 - r0 * r0));
      x = CX + Math.cos(ang) * r * IL.rx * T; y = CY + Math.sin(ang) * r * IL.ry * T;
    }
    if (!S.animalPisa('caranguejo', x, y) || S.pertoDaPlaca(x, y, 0.3)) continue;
    let d = 1e9;
    for (const o of sala.animais || []) if (o !== eu && o.vivo) d = Math.min(d, Math.hypot(o.x - x, o.y - y), o.tem ? Math.hypot(o.dx - x, o.dy - y) : 1e9);
    if (d >= longe) return { x, y };
    if (d > dm) { dm = d; melhor = { x, y }; }
  }
  return melhor || pontoNaIlha(0.5);
}
const naAgua = (sala, x, y) => S.floorAt(sala.mapa, x, y) === S.CHAO.AGUA;
const solido = (sala, x, y) => !!sala.mapa.solid[S.I(Math.floor(x / T), Math.floor(y / T))];
// altura do pé: no lago o bicho fica na superfície da água (0,02 m), não no fundo
const pe = (sala, x, y) => Math.max(S.alturaEm(sala.mapa, x, y), 0.7);

function novo(sala, tipo) {
  const c = S.ANIMAIS[tipo], p = pontoLivre(sala, tipo, null);
  const a = { id: sala.nObj++, tipo, x: p.x, y: p.y, z0: 0, ang: Math.random() * Math.PI * 2, hp: c.hp, max: c.hp, vivo: true, alvo: 0, raiva: 0, foge: 0, tem: false, dx: 0, dy: 0, espera: rnd(0, 3), volta: 0, morde: 0, incomoda: 0, preso: 0, contorna: 0, lado: 1 };
  a.z0 = pe(sala, a.x, a.y);
  return a;
}
function criar(sala) {
  sala.animais = [];
  for (const tipo of S.ANIMAL_TIPOS) for (let i = 0; i < S.ANIMAIS[tipo].n; i++) sala.animais.push(novo(sala, tipo));
}

// anda em linha reta até (tx, ty); se o caminho estiver fechado tenta só um dos eixos. Devolve a distância que falta.
// onde o bicho pode pisar: caranguejo só na ilha; o porco vai a qualquer lugar do mapa que não seja parede (e nada no lago)
const pisa = (sala, a, x, y) => !S.pertoDaPlaca(x, y) && (a.tipo === 'porco' ? x > 10 && y > 10 && x < S.MW - 10 && y < S.MH - 10 && !solido(sala, x, y) : S.animalPisa(a.tipo, x, y) && !solido(sala, x, y));
const DESVIOS = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]; // tenta a direção reta e vai abrindo o ângulo para contornar parede
function andar(sala, a, tx, ty, vel) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy); if (d < 1) return 0;
  const porco = a.tipo === 'porco', t = sala.t;
  const k = porco && naAgua(sala, a.x, a.y) ? 0.85 : 1; // nadando é um pouco mais devagar
  // preso num canto (parede em U): por um tempo vai de lado, sempre pro mesmo lado, até sair do canto
  const passo = Math.min(d, vel * k * DT), ang0 = Math.atan2(dy, dx) + (a.contorna > t ? a.lado * 1.4 : 0);
  let moveu = false;
  for (const desvio of porco ? DESVIOS : [0]) {
    const ang = ang0 + desvio, nx = a.x + Math.cos(ang) * passo, ny = a.y + Math.sin(ang) * passo;
    if (pisa(sala, a, nx, ny)) { a.x = nx; a.y = ny; moveu = true; a.ang = ang; break; }
  }
  if (!moveu && !porco) for (const [nx, ny] of [[a.x + dx / d * passo, a.y], [a.x, a.y + dy / d * passo]]) if (pisa(sala, a, nx, ny)) { a.ang = Math.atan2(ny - a.y, nx - a.x); a.x = nx; a.y = ny; moveu = true; break; }
  if (!moveu) a.ang = Math.atan2(dy, dx);
  // de frente para onde anda (não desliza de lado); sem sair do lugar por meio segundo = preso
  a.preso = moveu ? Math.max(0, a.preso - DT) : a.preso + DT;
  if (porco && a.preso > 0.5 && a.contorna <= t) { a.contorna = t + rnd(0.8, 1.6); a.lado = Math.random() < 0.5 ? -1 : 1; a.preso = 0; }
  return d - passo;
}
// bichos não se atravessam: quem encosta é empurrado para fora (cada um metade)
function separar(sala) {
  const L = sala.animais;
  for (let i = 0; i < L.length; i++) {
    const a = L[i]; if (!a.vivo) continue;
    for (let j = i + 1; j < L.length; j++) {
      const b = L[j]; if (!b.vivo) continue;
      const min = S.ANIMAIS[a.tipo].raio + S.ANIMAIS[b.tipo].raio, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0, f = (min - d) / 2;
      if (pisa(sala, a, a.x - ux * f, a.y - uy * f)) { a.x -= ux * f; a.y -= uy * f; }
      if (pisa(sala, b, b.x + ux * f, b.y + uy * f)) { b.x += ux * f; b.y += uy * f; }
    }
  }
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
    // porco é bravo e defende o território: quem chega perto é encarado e ouve o rosnado; se não se afastar, apanha
    if (a.tipo === 'porco') {
      let perto = null, dp = c.territorio;
      for (const q of sala.jogadores.values()) {
        if (!q.vivo || !q.naPartida || q.estado || q.carro || Math.abs(sala.alt(q) + (q.z || 0) - a.z0) > 60) continue;
        const d = Math.hypot(q.x - a.x, q.y - a.y); if (d < dp) { dp = d; perto = q; }
      }
      if (perto) {
        if (!a.incomoda) sala.fx({ k: 'porcoRosna', id: a.id, x: Math.round(a.x), y: Math.round(a.y) });
        a.incomoda += DT * (dp < c.territorio * 0.5 ? 2 : 1);
        a.ang = Math.atan2(perto.y - a.y, perto.x - a.x); a.tem = false; a.espera = 0.6;
        if (a.incomoda >= c.paciencia) { a.incomoda = 0; enfurecer(sala, a, perto); }
        continue;
      }
      a.incomoda = Math.max(0, a.incomoda - DT * 0.7);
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
    if (!a.tem) { const p = pontoLivre(sala, a.tipo, a); a.dx = p.x; a.dy = p.y; a.tem = true; a.ate = t + 12; }
    // chegou (ou demorou demais: alguém no caminho) → para um pouco e escolhe outro ponto
    if (andar(sala, a, a.dx, a.dy, c.vel) < 6 || t > a.ate) { a.tem = false; a.espera = a.tipo === 'porco' ? rnd(2, 6) : rnd(0.6, 3.5); }
  }
  separar(sala);
}

// dano em um animal (tiro, explosão). atkId = quem machucou.
function dano(sala, a, amt, atkId, arma, cabeca) {
  if (!a.vivo || !(amt > 0)) return;
  const c = S.ANIMAIS[a.tipo], t = sala.t, atk = sala.jogadores.get(atkId);
  a.hp -= amt;
  sala.fx({ k: 'hit', x: Math.round(a.x), y: Math.round(a.y), z: Math.round(a.z0 + c.alt * 0.7), d: Math.round(amt), by: atkId, alvo: -a.id, hs: cabeca ? 1 : 0 });
  if (a.hp <= 0) { morrer(sala, a, atk); return; }
  if (a.tipo === 'porco') {
    if (atk && atk.vivo) enfurecer(sala, a, atk);
  } else {
    // foge para o ponto da ilha mais longe de quem atirou
    let melhor = null, dm = -1;
    for (let i = 0; i < 6; i++) { const p = pontoNaIlha(), d = atk ? Math.hypot(p.x - atk.x, p.y - atk.y) : Math.random(); if (d > dm) { dm = d; melhor = p; } }
    a.dx = melhor.x; a.dy = melhor.y; a.tem = true; a.foge = t + 3.5; a.espera = 0;
  }
}

// porco com raiva de alguém; o bando por perto ouve o grito e ataca junto, o mesmo alvo
function enfurecer(sala, a, atk) {
  const c = S.ANIMAIS.porco, t = sala.t;
  for (const o of sala.animais) {
    if (o.tipo !== 'porco' || !o.vivo || (o !== a && (o.alvo === atk.id || Math.hypot(o.x - a.x, o.y - a.y) > c.bando))) continue;
    if (!o.alvo) sala.fx({ k: 'porcoGrita', id: o.id, x: Math.round(o.x), y: Math.round(o.y) });
    o.alvo = atk.id; o.raiva = t + c.raiva; o.tem = false; o.espera = 0; o.incomoda = 0;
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

// retrato para os jogadores: [id, tipo (0 caranguejo, 1 porco), x, y, ângulo, vida %, correndo, humor (0 calmo, 1 incomodado, 2 com raiva)]
function retrato(sala) {
  const t = sala.t, r = [];
  for (const a of sala.animais) if (a.vivo) r.push([a.id, S.ANIMAL_TIPOS.indexOf(a.tipo), Math.round(a.x), Math.round(a.y), +a.ang.toFixed(2), Math.max(1, Math.round(a.hp / a.max * 100)), a.alvo || a.foge > t ? 1 : 0, a.alvo ? 2 : a.incomoda > 0.05 ? 1 : 0]);
  return r;
}

module.exports = { criar, atualizar, dano, balaAcerta, explosao, retrato, pontoNaIlha };
