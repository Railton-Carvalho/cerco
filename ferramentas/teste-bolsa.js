// Bolsa de quem morreu: arrastar item para a mochila, "pegar tudo" e bot largando o que carrega.
// Rodar: node ferramentas/teste-bolsa.js
{ const log0 = console.log; console.log = (...a) => { if (String(a[0]).startsWith('ERRO')) process.exitCode = 1; log0(...a); }; }
const path = require('path');
const { Sala } = require(path.join(__dirname, '..', 'sala.js'));
const S = require(path.join(__dirname, '..', 'public', 'shared.js'));
const srv = { nivel: () => 99, xp() {}, missao() {}, contarMorte() {}, contarAbate() {}, contarRoubo() {}, fimDeGuerra() {}, broadcastSala() {}, salvarSala() {}, erro() {} };
const ok = (c, m) => console.log(c ? 'OK  ' : 'ERRO', m);
const sala = new Sala(srv, 'T', { nome: 't', criador: 'a', cfg: { tam: 1, meta: 99999, bots: true } }); sala.comecar();
const [vit, mat] = [...sala.jogadores.values()];
for (const p of [vit, mat]) { p.bot = false; p.inp = {}; p.naPartida = true; p.vivo = true; p.estado = ''; p.ws = { send() {} }; }
vit.inv[1] = S.novaArma('rifle', 2); vit.inv[2] = { id: 'pesada', q: 40 }; vit.inv[3] = { id: 'bandagem', q: 3 };
mat.x = vit.x = 3000; mat.y = vit.y = 2000; vit.z = mat.z = 0; mat.x += 30;
sala.matar(vit, mat, 'rifle', false);
const b = sala.bolsas[sala.bolsas.length - 1];
ok(b && b.itens.some(x => x && x.id === 'rifle'), 'quem morre larga a bolsa com o fuzil');
sala.usarE(mat);
ok(mat.abrindo && mat.abrindo.tipo === 'bolsa', 'E abre a bolsa a ~1 m');
const iR = b.itens.findIndex(x => x && x.id === 'rifle'), livre = mat.inv.findIndex(x => !x);
sala.mover(mat, { de: { c: 'cont', i: iR }, para: { c: 'inv', i: livre } });
ok(mat.inv[livre] && mat.inv[livre].id === 'rifle', `arrastar da bolsa para a mochila funciona (espaço ${livre}: ${mat.inv[livre] && mat.inv[livre].id})`);
sala.pegarTudo(mat);
ok(mat.inv.some(x => x && x.id === 'pesada') && mat.inv.some(x => x && x.id === 'bandagem'), 'PEGAR TUDO leva munição e bandagem');
ok(!sala.bolsas.includes(b), 'bolsa vazia some do chão');
// bot com fuzil larga o fuzil (antes a bolsa era sorteada)
sala.addBot(1); const bot = [...sala.jogadores.values()].pop(); bot.naPartida = true; bot.vivo = true; bot.inv[1] = S.novaArma('rifle', 0); bot.x = 3200; bot.y = 2000;
sala.matar(bot, mat, 'rifle', false);
const bb = sala.bolsas[sala.bolsas.length - 1];
ok(bb && bb.itens.some(x => x && x.id === 'rifle') && bb.itens.some(x => x && x.id === S.ARMAS.rifle.mun), 'bot morto larga o fuzil que tinha e a munição dele');
// largar no chão (arrastar para fora do painel): item, metade da pilha e equipamento vestido
mat.inv.fill(null); mat.inv[0] = S.novaArma('rifle', 1); mat.inv[2] = { id: 'pesada', q: 40 }; mat.sel = 0; mat.x = 5000; mat.y = 3000; mat.vivo = true;
const n0 = sala.bolsas.length;
sala.largar(mat, { i: 0 });
ok(!mat.inv[0] && sala.bolsas.length === n0 + 1 && sala.bolsas[sala.bolsas.length - 1].itens.some(x => x && x.id === 'rifle'), 'largar a arma da mão cria a bolsa no chão');
sala.largar(mat, { i: 2, q: 20 });
ok(mat.inv[2] && mat.inv[2].q === 20, 'largar metade da pilha deixa a outra metade na mochila');
mat.eq.colete = { d: 80, r: 2 };
sala.largar(mat, { eq: 'colete' });
const bc = sala.bolsas.find(o => o.itens.some(x => x && x.id === 'colete'));
ok(!mat.eq.colete && bc && bc.itens.find(x => x && x.id === 'colete').r === 2, 'largar o colete vestido tira do corpo e deixa nível e desgaste no chão');
sala.largar(mat, { eq: 'capacete' }); // não tem capacete: não pode inventar item
ok(!sala.bolsas.some(o => o.itens.some(x => x && x.id === 'capacete')), 'largar equipamento que não está vestido não cria nada');
process.exit(process.exitCode || 0);
