// regra: não dá para prender o time todo + tempo da cela (1:45). Rodar: node ferramentas/teste-prisao.js
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const { Sala } = require(require('path').join(__dirname, '..', 'sala.js'));
const S = require(require('path').join(__dirname, '..', 'public', 'shared.js'));
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const s = new Sala(srv, 'TESTE', { nome: 't', criador: 'x', cfg: { tam: 2, meta: 99999, bots: true } });
s.comecar();
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
ok(s.cfg.prisao === 1.75, `tempo padrão da prisão: ${s.cfg.prisao} min (1:45)`);

const time1 = [...s.jogadores.values()].filter(b => b.team === 1), time0 = [...s.jogadores.values()].filter(b => b.team === 0);
const [a1, a2] = time1, capt = time0[0];
ok(!!a1 && !!a2 && !!capt, 'tem 2 inimigos e 1 captor');
for (const o of [a1, a2, capt]) { o.vivo = true; o.carro = 0; o.estado = ''; }

// os dois livres: dá para render o primeiro
ok(!s.ultimoLivre(a1), 'com os dois livres, nenhum é o último');
s.render(a1, capt);
ok(a1.estado === 'preso', 'primeiro inimigo foi rendido');

// agora o a2 é o último livre: não pode ser rendido
a2.estado = 'caido'; a2.hp = 0;
ok(s.ultimoLivre(a2), 'o outro virou o último livre');
s.render(a2, capt);
ok(a2.estado === 'caido', 'último livre NÃO foi rendido');

// chegando na cela com o colega já preso, o primeiro é solto (só ele sobrou livre)
a2.estado = 'cela';
a1.captorTeam = 0; a1.escoltadoPor = capt.id;
s.prender(a1);
ok(a1.estado === '', 'quem sobrou livre não é preso na cela');

// com o colega livre, a cela funciona e dura 1:45 (105 s)
a2.estado = ''; a1.estado = 'preso'; a1.captorTeam = 0; a1.escoltadoPor = capt.id;
const t0 = s.t; s.prender(a1);
ok(a1.estado === 'cela' && Math.abs(a1.fimCela - t0 - 105) < 0.5, `preso na cela por ${Math.round(a1.fimCela - t0)} s (esperado 105)`);
