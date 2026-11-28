// teste automático do servidor (roda no npm test e na Action do GitHub)
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const { Sala } = require(require('path').join(__dirname, '..', 'sala.js'));
const S = require(require('path').join(__dirname, '..', 'public', 'shared.js'));
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const s = new Sala(srv, 'TESTE', { nome: 't', criador: 'x', cfg: { tam: 2, meta: 99999, bots: true } });
s.comecar();
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const [p, q] = [...s.jogadores.values()].filter(b => b.team === 0).slice(0, 1).concat([...s.jogadores.values()].filter(b => b.team === 1).slice(0, 1));
p.bot = false; q.bot = false;
const D = S.TERRITORIOS[1];
const roda = (n, cada) => { for (let i = 0; i < n; i++) { if (cada) cada(); s.tick(); s.fxs = []; s.tcs = []; } };
const preparar = c => { c.x = D.x; c.y = D.y; c.vf = 0; c.morto = false; c.hp = c.max; c.desm = null; c.assentos.fill(0); for (const o of [p, q]) { o.carro = 0; o.vivo = true; o.estado = ''; } c.assentos[0] = p.id; p.carro = c.id; p.assento = 0; };
// carro da própria base: não deixa
const meu = s.carros.find(c => c.spawn.team === 0); preparar(meu); roda(60, () => { p.inp = { e: true }; meu.vf = 0; meu.x = D.x; meu.y = D.y; });
ok(!meu.desm, 'carro da própria base não é desmanchado');
// carro inimigo: começa, termina em 30 s, paga $1000 no cofre
const dele = s.carros.find(c => c.spawn.team === 1); preparar(dele); const cof = s.mundo.cofre[0];
roda(60, () => { if (p.carro) { p.inp = { e: true }; dele.vf = 0; } });
ok(!!dele.desm && !p.carro, 'desmanche começou e o motorista saiu');
roda(31 * 30, () => { p.inp = {}; });
ok(dele.morto && s.mundo.cofre[0] - cof >= 1000, `desmanchou: cofre +${Math.round(s.mundo.cofre[0] - cof)}`);
// interrompido: dono entra no carro
dele.morto = false; dele.renasce = 0; preparar(dele); roda(60, () => { if (p.carro) { p.inp = { e: true }; dele.vf = 0; } });
ok(!!dele.desm, 'desmanche começou de novo');
roda(150); q.x = dele.x + 40; q.y = dele.y; q.vivo = true; q.estado = ''; q.carro = 0; s.entrarCarro(q);
ok(!dele.desm && q.carro === dele.id, 'dono entrou e recuperou o carro');
// ladrão não consegue entrar no carro que está desmanchando
dele.desm = { team: 0, fim: s.t + 20, por: p.id }; s.sairCarro(q, true); dele.assentos.fill(0); p.carro = 0; p.x = dele.x + 30; p.y = dele.y; s.entrarCarro(p); ok(!p.carro && !!dele.desm, 'ladrão não entra no carro sendo desmanchado');
