'use strict';
// CERCO: ferroviários do trem de carga. Rodam no servidor, dentro da Sala.
// Quando o trem para na Estação Carema, dois descem do vagão fechado com as bolsas de carga, levam cada uma até
// o seu ponto da plataforma, largam no chão e voltam para o trem. O trem só parte depois que eles embarcam
// (ou quando a espera passa do limite).
// Se alguém atirar num deles, ele saca a arma e revida; o colega que estiver perto ouve e entra na briga.
// Quando a raiva passa (ou o alvo morre/some), voltam ao serviço. Morreu carregando bolsa: a carga cai ali mesmo,
// junto com a arma dele.
const S = require('./public/shared.js');
const T = S.TILE, DT = S.DT, FV = S.FERROVIARIO;
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const LIMITE_Y = () => S.TREM.y0 * T + 18; // não pisa no leito (o trem está ali)

// porta do vagão de carga, do lado da plataforma
// dinheiro que vem junto com uma bolsa (0 = nenhum)
function sortearGrana(chance = S.TREM.grana) { const [a, b] = S.TREM.granaV; return Math.random() < chance ? Math.round((a + Math.random() * (b - a)) / 10) * 10 : 0; }
// larga uma bolsa de carga no chão e, se ela veio com dinheiro, o saco do lado
function largar(sala, e, x, y, dono) {
  sala.criarBolsa(x, y, e.itens, dono);
  if (e.grana) sala.sacos.push({ id: sala.nObj++, x: x + 28, y: y + 8, v: e.grana });
}
function porta(tr) { return { x: tr.x + tr.dir * S.TREM.carga, y: S.TREM.y0 * T + 12 }; }

// dois ferroviários descem com as 3 bolsas: o do oeste leva as do oeste, o do leste as do leste (a mais perto primeiro)
function descer(sala, tr, cargas) {
  const pt = porta(tr), E = S.ESTACAO;
  const pontos = E.loot.slice().sort(() => Math.random() - 0.5).slice(0, cargas.length).map(([tx, ty], k) => ({ x: tx * T + 20, y: ty * T + 20, itens: cargas[k], grana: sortearGrana() }));  const lados = [pontos.filter(p => p.x < pt.x), pontos.filter(p => p.x >= pt.x)];
  // se um lado ficou sem nada (não acontece com 2+2 pontos, mas por garantia), divide ao meio
  if (!lados[0].length || !lados[1].length) { const todos = pontos.sort((a, b) => a.x - b.x), m = Math.ceil(todos.length / 2); lados[0] = todos.slice(0, m); lados[1] = todos.slice(m); }
  sala.ferroviarios = sala.ferroviarios || [];
  lados.forEach((lista, k) => {
    lista.sort((a, b) => Math.abs(a.x - pt.x) - Math.abs(b.x - pt.x));
    const arma = FV.armas[k % FV.armas.length];
    sala.ferroviarios.push({
      id: -(100000 + sala.nObj++), look: k, x: pt.x + (k ? 30 : -30), y: pt.y, ang: -Math.PI / 2, pitch: 0, hp: FV.hp, vivo: true,
      entregas: lista, fase: 'desce', espera: FV.desce + k * FV.intervalo, arma, alvo: 0, raiva: 0, saca: 0, prox: 0, tiros: 0, recarga: 0, correndo: false, some: 0,
    });
  });
}

const livre = (sala, x, y) => {
  if (x < 10 || y < 10 || x > S.MW - 10 || y > LIMITE_Y()) return false;
  return !sala.mapa.solid[S.I(Math.floor(x / T), Math.floor(y / T))];
};
// anda em linha reta até (tx, ty), contornando um pouco se bater; devolve a distância que falta
const DESVIOS = [0, 0.5, -0.5, 1.1, -1.1];
function andar(sala, n, tx, ty, vel) {
  const dx = tx - n.x, dy = Math.min(ty, LIMITE_Y()) - n.y, d = Math.hypot(dx, dy); if (d < 1) return 0;
  const passo = Math.min(d, vel * DT), a0 = Math.atan2(dy, dx);
  for (const dv of DESVIOS) {
    const a = a0 + dv, nx = n.x + Math.cos(a) * passo, ny = n.y + Math.sin(a) * passo;
    if (livre(sala, nx, ny)) { n.x = nx; n.y = ny; n.ang = a; break; }
  }
  return d - passo;
}

function atualizar(sala) {
  const lista = sala.ferroviarios; if (!lista || !lista.length) return;
  const t = sala.t, tr = sala.trem;
  for (let i = lista.length - 1; i >= 0; i--) {
    const n = lista[i];
    if (!n.vivo) { if (t >= n.some) lista.splice(i, 1); continue; }
    n.correndo = false;
    // ainda dentro do vagão, se preparando para descer (abre a porta, pega as bolsas): não aparece nem briga
    if (n.fase === 'desce') {
      if ((n.espera -= DT) > 0) continue;
      n.fase = 'leva'; n.espera = 0; sala.fx({ k: 'desce', id: n.id, x: Math.round(n.x), y: Math.round(n.y) });
    }
    // briga: encara quem atirou e revida enquanto durar a raiva
    if (n.alvo) {
      const q = sala.jogadores.get(n.alvo);
      if (!q || !q.vivo || !q.naPartida || q.estado || t > n.raiva || Math.hypot(q.x - n.x, q.y - n.y) > FV.desiste) n.alvo = 0;
      else { brigar(sala, n, q); continue; }
    }
    if (n.espera > 0) { n.espera -= DT; continue; }
    if (n.fase === 'leva') {
      const e = n.entregas[0];
      if (!e) { n.fase = 'volta'; continue; }
      if (andar(sala, n, e.x, e.y, FV.vel) < 4) {
        largar(sala, e, e.x, e.y, 'Trem de carga');
        sala.fx({ k: 'larga', x: Math.round(e.x), y: Math.round(e.y) });
        n.entregas.shift(); n.espera = 0.7;
      }
    } else if (n.fase === 'volta') {
      if (!tr) { lista.splice(i, 1); continue; }
      const pt = porta(tr);
      if (andar(sala, n, pt.x + (n.look ? 30 : -30), pt.y, FV.vel) < 6) lista.splice(i, 1); // embarcou
    }
  }
}

function brigar(sala, n, q) {
  const t = sala.t, a = S.statsArma(n.arma, 1);
  const alvoZ = sala.alt(q) + (q.z || 0) + S.alturaCorpo(q.agach) * 0.62;
  const olho = S.alturaEm(sala.mapa, n.x, n.y) + S.alturaOlho(false, false);
  const d = Math.hypot(q.x - n.x, q.y - n.y);
  const ve = d < FV.alcance && sala.visao(n.x, n.y, q.x, q.y, false, olho, alvoZ);
  const perto = a.cat === 'doze' ? 320 : a.alc * 0.85; // com a doze ele chega perto antes de atirar
  if (!ve || d > perto) { n.correndo = true; andar(sala, n, q.x, q.y, FV.corre); if (!ve || d > perto * 1.5) return; } // vai atrás; de meia distância já atira andando
  n.ang = Math.atan2(q.y - n.y, q.x - n.x); n.pitch = Math.atan2(alvoZ - olho, d);
  if (t < n.saca || t < n.prox) return;
  if (n.recarga) { if (t < n.recarga) return; n.recarga = 0; n.tiros = 0; }
  // um tiro: mesma bala dos jogadores, um pouco menos precisa e mais lenta de cadência
  n.prox = t + a.cad * FV.cadencia;
  const disp = a.disp + FV.erro, ox = n.x + Math.cos(n.ang) * 16, oy = n.y + Math.sin(n.ang) * 16;
  for (let k = 0; k < a.balas; k++) {
    const yaw = n.ang + gauss() * disp, pt = n.pitch + gauss() * disp * 0.7, cp = Math.cos(pt);
    sala.balas.push({ x: ox, y: oy, z: olho, vx: cp * Math.cos(yaw) * a.vel, vy: cp * Math.sin(yaw) * a.vel, vz: Math.sin(pt) * a.vel, dono: n.id, team: -1, npc: 1, dmg: a.dmg * FV.dano, arma: n.arma, rest: a.alc, alc0: a.alc, carro: 0, vidro: -1, atraso: 0, nt: sala.nTicks || 0, lag: false, rh: (S.R + 3) ** 2 });
  }
  sala.fx({ k: 'tiro', id: n.id, x: Math.round(n.x), y: Math.round(n.y), z: Math.round(olho), a: +n.ang.toFixed(3), p: +n.pitch.toFixed(3), w: n.arma });
  if (++n.tiros >= a.pente) n.recarga = t + a.rec;
}

// alguém machucou um ferroviário: ele (e o colega que ouvir) vai para cima de quem foi
function irritar(sala, n, atk) {
  if (!atk || !atk.vivo || n.fase === 'desce') return;
  if (!n.alvo) { n.saca = sala.t + FV.reacao; sala.fx({ k: 'grito', id: n.id, x: Math.round(n.x), y: Math.round(n.y) }); }
  n.alvo = atk.id; n.raiva = sala.t + FV.raiva; n.espera = 0;
}
function dano(sala, n, amt, atkId, arma, cabeca) {
  if (!n.vivo || !(amt > 0)) return;
  const atk = sala.jogadores.get(atkId);
  n.hp -= amt;
  sala.fx({ k: 'hit', x: Math.round(n.x), y: Math.round(n.y), z: Math.round(S.alturaEm(sala.mapa, n.x, n.y) + 50), d: Math.round(amt), by: atkId, alvo: n.id, hs: cabeca ? 1 : 0 });
  if (n.hp <= 0) { morrer(sala, n, atk, arma, cabeca); return; }
  irritar(sala, n, atk);
  for (const o of sala.ferroviarios) if (o !== n && o.vivo && Math.hypot(o.x - n.x, o.y - n.y) < FV.ouve) irritar(sala, o, atk);
}
function morrer(sala, n, atk, arma, cabeca) {
  n.vivo = false; n.hp = 0; n.alvo = 0; n.some = sala.t + 6;
  // a carga que ainda não foi entregue cai aqui, com a arma do ferroviário na primeira bolsa
  const resto = n.entregas.splice(0);
  const minha = [S.novaArma(n.arma, 1), { id: S.ARMAS[n.arma].mun, q: n.arma === 'escopeta' ? 12 : 24 }];
  if (resto.length) resto[0].itens.push(...minha); else resto.push({ itens: minha });
  resto.forEach((e, k) => largar(sala, e, n.x + (k - (resto.length - 1) / 2) * 26, n.y, 'Ferroviário'));
  sala.fx({ k: 'kill', a: atk ? atk.nick : '', b: '👷 ' + FV.nome, w: arma || '', ta: atk ? atk.team : -1, tb: atk ? 1 - atk.team : 1, ida: atk ? atk.id : 0, idb: n.id, hs: cabeca ? 1 : 0, x: Math.round(n.x), y: Math.round(n.y) });
  // o colega vê e vai atrás de quem matou
  if (atk) for (const o of sala.ferroviarios) if (o !== n && o.vivo) irritar(sala, o, atk);
}

// a bala acertou algum ferroviário? (chamado a cada passo da bala; aplica o dano e devolve true)
function balaAcerta(sala, b) {
  if (b.npc || !sala.ferroviarios || !sala.ferroviarios.length) return false;
  for (const n of sala.ferroviarios) {
    if (!n.vivo || n.fase === 'desce' || (n.x - b.x) ** 2 + (n.y - b.y) ** 2 > (S.R + 4) ** 2) continue;
    const zz = b.z - S.alturaEm(sala.mapa, n.x, n.y), alt = S.alturaCorpo(false);
    if (zz < -2 || zz > alt + 4) continue;
    const cabeca = zz > alt - 11, fd = S.calcularDanoPorDistancia(b.arma, ((b.alc0 || b.rest) - b.rest) * S.ESC);
    dano(sala, n, b.dmg * Math.max(fd, 0.2) * (cabeca ? 2 : 1), b.dono, b.arma, cabeca);
    return true;
  }
  return false;
}
function explosao(sala, x, y, raio, dmg, donoId) {
  for (const n of sala.ferroviarios || []) {
    if (!n.vivo || n.fase === 'desce') continue;
    const d = Math.hypot(n.x - x, n.y - y); if (d < raio) dano(sala, n, dmg * (1 - d / raio * 0.6), donoId, 'boom', false);
  }
}

// o trem vai partir: quem ainda está fora embarca na hora; a carga que faltava entregar fica no ponto dela
function embarcarTodos(sala) {
  const lista = sala.ferroviarios || [];
  for (const n of lista) if (n.vivo) for (const e of n.entregas.splice(0)) largar(sala, e, e.x, e.y, 'Trem de carga');
  sala.ferroviarios = lista.filter(n => !n.vivo);
}
const ocupados = sala => (sala.ferroviarios || []).some(n => n.vivo);

// retrato: [id, x, y, ângulo, pitch, vivo, vida %, visual, arma na mão ('' guardada), carregando bolsa, correndo]
// (quem ainda está dentro do vagão esperando para descer não aparece)
function retrato(sala) {
  return (sala.ferroviarios || []).filter(n => n.fase !== 'desce').map(n => [n.id, Math.round(n.x), Math.round(n.y), +n.ang.toFixed(2), +n.pitch.toFixed(2), n.vivo ? 1 : 0, Math.max(0, Math.round(n.hp / FV.hp * 100)), n.look, n.alvo ? n.arma : '', n.entregas.length ? 1 : 0, n.correndo ? 1 : 0]);
}

module.exports = { descer, atualizar, dano, balaAcerta, explosao, embarcarTodos, ocupados, retrato, porta };
