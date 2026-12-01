'use strict';
// CERCO: lobby (abas Jogar, Vestiário, Amigos, Carreira) e Configurações.
(() => {
const LB = window.LB = {};
const e$ = s => document.querySelector(s), eA = s => [...document.querySelectorAll(s)];
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let aba = 'jogar', social = { amigos: [], pedidos: [], grupo: null, convites: [] }, catVest = 'skins';
J.mundoSel = localStorage.getItem('cerco_mundo') || '';

function toast(txt) { const d = document.createElement('div'); d.textContent = txt; e$('#toast').appendChild(d); setTimeout(() => d.remove(), 3500); }
LB.toast = toast;
LB.abrirAba = function (a) {
  aba = a;
  eA('.lbAbas button').forEach(b => b.classList.toggle('on', b.dataset.aba === a));
  eA('#menu .aba').forEach(x => x.classList.toggle('on', x.id === 'aba-' + a));
  L3.modo(a === 'vest' ? 'vest' : 'jogar');
  if (a === 'amigos') J.enviar({ t: 'social' });
  render();
};
eA('.lbAbas button').forEach(b => b.onclick = () => LB.abrirAba(b.dataset.aba));
eA('[data-fechar]').forEach(b => b.onclick = () => e$('#' + b.dataset.fechar).classList.remove('on'));
eA('.modal').forEach(m => m.addEventListener('pointerdown', ev => { if (ev.target === m) m.classList.remove('on'); }));

LB.receber = function (m) {
  if (m.t === 'social') { social = m; render(); }
  else if (m.t === 'aviso') toast(m.txt);
  else if (m.t === 'convite') mostrarConvite(m.de);
};
LB.atualizar = () => render();
function souLider() { return !social.grupo || social.grupo.lider.toLowerCase() === (J.nick || '').toLowerCase(); }
function render() {
  if (!J.perfil) return;
  // monta o mapa do jogo em segundo plano enquanto a pessoa está no lobby (JOGAR fica instantâneo)
  if (!LB._preparou && window.W3 && W3.construir) { LB._preparou = true; setTimeout(() => { if (J.tela === 'menu' || J.tela === 'sala') W3.construir(); else LB._preparou = false; }, 2500); }
  const p = J.perfil;
  const n = social.pedidos.length + social.convites.length; e$('#contAmigos').textContent = n ? n : '';
  e$('#lbPerfil').innerHTML = `<div class="nv">${p.nivel}</div><div><b>${escH(p.nick)}</b> <span title="Trocar de nome" style="cursor:pointer;opacity:.7">✏️</span><div class="sub" style="font-size:12px">${escH(p.titulo)}</div></div>${n ? `<span class="alerta">${n}</span>` : ''}`;
  e$('#lbPerfil').onclick = () => { if (confirm('Quer entrar com outro nome? (o nível fica salvo em cada nome)')) J.trocarNome(); };
  e$('#lbIdChip').innerHTML = p.id ? `<small>ID</small>#${p.id}` : '';
  e$('#lbLink').style.display = J.link ? '' : 'none';
  e$('#meuIdBox').innerHTML = p.id ? `Seu ID: <b>#${escH(p.id)}</b> · passe para os seus amigos te adicionarem` : '';
  const prox = p.xpProx || 0, atual = p.xpAtual != null ? p.xpAtual : null;
  e$('#lbXp').innerHTML = `⭐ ${p.xp.toLocaleString('pt-BR')} XP` + (prox && atual != null ? `<i><u style="width:${Math.min(100, atual / prox * 100)}%"></u></i>` : '');
  e$('#lbNivelBox').innerHTML = `<div><small>NV</small><b>${p.nivel}</b></div>`;
  // personagens no palco: você no meio e o grupo em volta
  const eu = { nick: p.nick, visual: p.visual, nivel: p.nivel, lider: !!social.grupo && souLider(), eu: true };
  const outros = social.grupo ? social.grupo.membros.filter(x => x.nick.toLowerCase() !== p.nick.toLowerCase()).map(x => ({ nick: x.nick, visual: x.visual, nivel: x.nivel, lider: social.grupo.lider === x.nick })) : [];
  L3.grupo([eu, ...outros]);
  // modo / mundo escolhido
  const ms = (J.menu && J.menu.mundos) || [], sel = ms.find(x => x.codigo === J.mundoSel);
  e$('#lbModo').innerHTML = sel ? `<span class="sub">MUNDO · ${sel.cfg.tam}x${sel.cfg.tam} · meta $${sel.cfg.meta.toLocaleString('pt-BR')}</span><b>${escH(sel.nome)}</b><span class="sub">Código ${sel.codigo} · clique para trocar</span>` : `<span class="sub">MUNDO</span><b>Escolher mundo</b><span class="sub">Crie um ou entre com o código de um amigo</span>`;
  e$('#lbModo').onclick = () => e$('#modalMundos').classList.add('on');
  const lider = souLider();
  e$('#btJogar').disabled = !lider;
  e$('#lbGrupoTxt').textContent = social.grupo ? (lider ? `Você é o líder do grupo (${social.grupo.membros.length}/4). Todos entram com você.` : `No grupo de ${social.grupo.lider}. Aguardando o líder apertar JOGAR.`) : 'Clique no + para chamar amigos para o seu grupo.';
  if (aba === 'vest') renderVest();
  if (aba === 'amigos') renderAmigos();
  if (aba === 'carreira') renderCarreira();
}
e$('#btJogar').onclick = () => {
  if (!souLider()) { toast('Só o líder do grupo começa a partida'); return; }
  const ms = (J.menu && J.menu.mundos) || [];
  if (J.mundoSel && ms.some(x => x.codigo === J.mundoSel)) J.enviar({ t: 'sala', codigo: J.mundoSel });
  else e$('#modalMundos').classList.add('on');
};
// quando entra num mundo pelo modal, ele vira o escolhido
const envOrig = J.enviar;
J.enviar = o => { if (o && o.t === 'sala' && o.codigo) { J.mundoSel = String(o.codigo).toUpperCase(); localStorage.setItem('cerco_mundo', J.mundoSel); e$('#modalMundos').classList.remove('on'); } if (o && o.t === 'criar') e$('#modalMundos').classList.remove('on'); envOrig(o); };
LB.aoEntrarSala = codigo => { J.mundoSel = codigo; localStorage.setItem('cerco_mundo', codigo); };

// ---------------- vestiário ----------------
const CATS = [['skins', 'Visuais prontos'], ['corpo', 'Corpo'], ['pele', 'Tom de pele'], ['cabelo', 'Cabelo'], ['corCabelo', 'Cor do cabelo'], ['barba', 'Barba'], ['roupa', 'Roupa'], ['corRoupa', 'Cor da roupa'], ['calca', 'Calça'], ['corCalca', 'Cor da calça'], ['tenis', 'Tênis'], ['chapeu', 'Chapéu'], ['corChapeu', 'Cor do chapéu'], ['acessorio', 'Acessório']];
function renderVest() {
  e$('#vestCats').innerHTML = CATS.map(([k, n]) => `<button data-cat="${k}" class="${k === catVest ? 'on' : ''}">${n}</button>`).join('');
  eA('#vestCats button').forEach(b => b.onclick = () => { catVest = b.dataset.cat; renderVest(); });
  const v = J.perfil.visual, nv = J.perfil.nivel, nomeCat = CATS.find(c => c[0] === catVest)[1];
  let html = `<h3>${nomeCat}</h3>`;
  if (catVest === 'skins') {
    html += '<div class="opGrid" style="grid-template-columns:1fr 1fr">' + S.SKINS.map(s => `<button class="skin ${v.skin === s.id ? 'on' : ''}" data-skin="${s.id}" ${nv < s.nivel ? 'disabled' : ''}>${escH(s.nome)}<small>${nv < s.nivel ? '🔒 nível ' + s.nivel : 'liberado'}</small></button>`).join('') + '</div>';
    html += '<p class="sub" style="margin-top:12px">O visual pronto troca várias peças de uma vez. Depois dá para mudar as cores nas outras abas.</p>';
  } else if (catVest.startsWith('cor') || catVest === 'pele' || catVest === 'tenis') {
    html += '<div class="cores">' + S.VISUAL[catVest].map(c => { const ok = S.liberado(catVest, c, nv); return `<div class="cor ${v[catVest] === c ? 'on' : ''} ${ok ? '' : 'trava'}" data-k="${catVest}" data-v="${c}" style="background:${c}" title="${ok ? '' : '🔒 nível ' + S.NIVEL_VISUAL[catVest + ':' + c]}"></div>`; }).join('') + '</div>';
  } else {
    html += '<div class="opGrid">' + S.VISUAL[catVest].map(x => { const ok = S.liberado(catVest, x, nv); return `<button class="${v[catVest] === x ? 'on' : ''}" data-k="${catVest}" data-v="${x}" ${ok ? '' : 'disabled'}>${S.NOMES_VISUAL[x] || x}${ok ? '' : '<br><small>🔒 nv ' + S.NIVEL_VISUAL[catVest + ':' + x] + '</small>'}</button>`; }).join('') + '</div>';
    if (catVest === 'barba' && v.corpo === 'feminino') html += '<p class="sub">A barba só aparece no corpo masculino.</p>';
  }
  html += '<p class="sub" style="margin-top:14px">Arraste o personagem para girar. Seus amigos veem esse visual dentro do jogo. A braçadeira mostra o seu time.</p>';
  e$('#vestOps').innerHTML = html;
  eA('#vestOps [data-k]').forEach(el => el.onclick = () => { if (el.classList.contains('trava')) return; mudarVisual({ [el.dataset.k]: el.dataset.v }); });
  eA('#vestOps [data-skin]').forEach(el => el.onclick = () => { const s = S.SKINS.find(x => x.id === el.dataset.skin); mudarVisual(Object.assign({}, s.look, { skin: s.id })); });
}
function mudarVisual(parte) {
  const v = Object.assign({}, J.perfil.visual, parte);
  J.perfil.visual = S.validarVisual(v, J.perfil.nivel);
  J.enviar({ t: 'visual', v: J.perfil.visual });
  render();
}

// ---------------- amigos e grupo ----------------
e$('#lbIdChip').onclick = () => { const id = J.perfil && J.perfil.id; if (!id) return; (navigator.clipboard ? navigator.clipboard.writeText('#' + id) : Promise.reject()).then(() => toast(`ID #${id} copiado! Mande para o seu amigo`)).catch(() => toast(`Seu ID é #${id}`)); };
e$('#lbLink').onclick = () => { if (!J.link) return; const ok = () => toast('🔗 Link copiado! Cole no WhatsApp ou no Discord: os amigos clicam e entram no seu jogo'); (navigator.clipboard ? navigator.clipboard.writeText(J.link) : Promise.reject()).then(ok).catch(() => { prompt('Copie o link e mande para os amigos:', J.link); }); };
e$('#lbNovidade').onclick =() => e$('#modalNovidades').classList.add('on');
e$('#btBatePapo').onclick = () => LB.abrirAba('amigos');
e$('#btGesto').onclick = () => { L3.gesto && L3.gesto(); };
e$('#btCfg2').onclick = () => LB.abrirCfg();
e$('#btAddAmigo').onclick = () => { const n = e$('#amigoNick').value.trim(); if (n.length >= 2) { J.enviar({ t: 'amigoPedir', nick: n }); e$('#amigoNick').value = ''; } };
e$('#amigoNick').addEventListener('keydown', ev => { if (ev.key === 'Enter') e$('#btAddAmigo').click(); });
function renderAmigos() {
  e$('#pedidosBox').innerHTML = social.pedidos.length ? '<h3 style="margin-top:14px">Pedidos de amizade</h3>' + social.pedidos.map(n => `<div class="amigo"><b>${escH(n)}</b> quer ser seu amigo<div class="acoes"><button class="prim" data-ac="amigoAceitar" data-n="${escH(n)}">Aceitar</button><button data-ac="amigoRecusar" data-n="${escH(n)}">Recusar</button></div></div>`).join('') : '';
  const g = social.grupo, lider = souLider();
  e$('#grupoBox').innerHTML = g ? g.membros.map(m => `<div class="amigo"><span class="pontoOn on"></span><b>${escH(m.nick)}</b>${g.lider === m.nick ? ' 👑' : ''}<span class="st">Nv ${m.nivel}</span><div class="acoes">${lider && m.nick.toLowerCase() !== J.nick.toLowerCase() ? `<button data-ac="grupoExpulsar" data-n="${escH(m.nick)}">Tirar</button>` : ''}</div></div>`).join('') + '<button data-ac="grupoSair" style="margin-top:4px">Sair do grupo</button>'
    : '<div class="sub">Você está sozinho. Convide amigos online para jogar juntos (até 4 no grupo). O grupo entra junto no mesmo time.</div>';
  e$('#amigosBox').innerHTML = social.amigos.length ? social.amigos.map(a => `<div class="amigo"><span class="pontoOn ${a.online ? 'on' : ''}"></span><div><b>${escH(a.nick)}</b> <span class="st">${a.id ? '#' + escH(a.id) + ' · ' : ''}Nv ${a.nivel}</span><div class="st ${a.online ? 'on' : ''}">${escH(a.onde)}</div></div>
    <div class="acoes">${a.online ? `<button class="prim" data-ac="grupoConvidar" data-n="${escH(a.nick)}">Convidar</button>` : ''}${a.codigo ? `<button data-entrar="${a.codigo}">Entrar no mundo</button>` : ''}<button data-ac="amigoRemover" data-n="${escH(a.nick)}" title="Desfazer amizade">✕</button></div></div>`).join('')
    : '<div class="sub">Nenhum amigo ainda. Peça o ID do seu amigo (aparece no alto do lobby, ex.: #4821) e digite aqui em cima.</div>';
  eA('#aba-amigos [data-ac]').forEach(b => b.onclick = () => { if (b.dataset.ac === 'amigoRemover' && !confirm(`Desfazer amizade com ${b.dataset.n}?`)) return; J.enviar({ t: b.dataset.ac, nick: b.dataset.n }); });
  eA('#aba-amigos [data-entrar]').forEach(b => b.onclick = () => J.enviar({ t: 'sala', codigo: b.dataset.entrar }));
}
function mostrarConvite(de) {
  const d = document.createElement('div'); d.className = 'convite';
  d.innerHTML = `<b>🎮 ${escH(de)} te chamou para o grupo</b><div class="linha"><button class="prim">Entrar</button><button>Recusar</button></div>`;
  const [ok, nao] = d.querySelectorAll('button');
  ok.onclick = () => { J.enviar({ t: 'grupoAceitar', nick: de }); d.remove(); };
  nao.onclick = () => { J.enviar({ t: 'grupoRecusar', nick: de }); d.remove(); };
  e$('#conviteBox').appendChild(d); setTimeout(() => d.remove(), 30000);
  J.som && J.som('evento', 1);
}
// ---------------- carreira ----------------
function renderCarreira() {
  const p = J.perfil;
  e$('#estatBox').innerHTML = `<table><tr><td>Vitórias</td><td><b>${p.vitorias}</b></td></tr><tr><td>Guerras jogadas</td><td><b>${p.partidas}</b></td></tr><tr><td>Abates</td><td><b>${p.abates}</b></td></tr><tr><td>Mortes</td><td><b>${p.mortes}</b></td></tr><tr><td>Dinheiro roubado</td><td><b>$${p.roubado.toLocaleString('pt-BR')}</b></td></tr></table>`;
  e$('#listaMundos2').innerHTML = e$('#listaMundos').innerHTML;
  eA('#listaMundos2 [data-entrar]').forEach(b => b.onclick = () => J.enviar({ t: 'sala', codigo: b.dataset.entrar }));
  eA('#listaMundos2 [data-apagar]').forEach(b => b.remove());
}

// ---------------- configurações ----------------
let cfgAba = 'controles';
e$('#btCfg').onclick = () => { e$('#modalCfg').classList.add('on'); renderCfg(); };
LB.abrirCfg = () => { e$('#modalCfg').classList.add('on'); renderCfg(); };
eA('.cfgAbas button').forEach(b => b.onclick = () => { cfgAba = b.dataset.cfg; eA('.cfgAbas button').forEach(x => x.classList.toggle('on', x === b)); renderCfg(); });
e$('#btCfgPadrao').onclick = () => { if (confirm('Voltar todas as configurações ao padrão?')) { J.cfg = Object.assign({}, J.CFG_PADRAO, { teclas: Object.assign({}, J.TECLAS_PADRAO) }); J.salvarCfg(); renderCfg(); } };
const LINHAS = {
  controles: [
    ['seg', 'mira', 'Tipo de mira', 'Padrão: gruda no inimigo e, arrastando para cima, puxa para a cabeça. Precisa: mira solta, sem ajuda.', [['padrao', 'Padrão'], ['precisa', 'Precisa']]],
    ['range', 'assist', 'Força da mira Padrão', 'Quanto a mira gruda no inimigo', 0, 1, 0.05, v => Math.round(v * 100) + '%'],
    ['range', 'sens', 'Sensibilidade geral', '', 0.2, 3, 0.05, v => v.toFixed(2)],
    ['range', 'sensMira', 'Sensibilidade mirando', 'Multiplica a geral quando segura o botão direito', 0.2, 1.5, 0.05, v => v.toFixed(2)],
    ['range', 'sensLuneta', 'Sensibilidade na luneta', 'Sniper', 0.1, 1.2, 0.05, v => v.toFixed(2)],
    ['range', 'suavizar', 'Suavizar câmera', '0% = resposta crua · mais = movimento mais macio', 0, 0.9, 0.05, v => Math.round(v * 100) + '%'],
    ['seg', 'retic', 'Retículo', '', [['ff', 'Círculo'], ['cruz', 'Cruz'], ['ponto', 'Ponto']]],
    ['seg', 'invY', 'Inverter mouse (cima/baixo)', '', [[false, 'Não'], [true, 'Sim']]],
    ['seg', 'agachar', 'Agachar', '', [['segurar', 'Segurar C'], ['alternar', 'Apertar C (liga/desliga)']]],
  ],
  camera: [
    ['seg', 'camModo', 'Câmera', 'V troca durante o jogo', [['3p', '3ª pessoa'], ['1p', '1ª pessoa']]],
    ['range', 'fov', 'Campo de visão', '', 55, 100, 1, v => v + '°'],
    ['range', 'camDist', 'Distância da câmera', '3ª pessoa', 2, 5, 0.1, v => v.toFixed(1) + ' m'],
    ['seg', 'camLado', 'Ombro', '', [[1, 'Direito'], [-1, 'Esquerdo']]],
    ['seg', 'tremor', 'Tremor da câmera', 'Ao atirar e com explosões', [[true, 'Ligado'], [false, 'Desligado']]],
  ],
  audio: [
    ['range', 'volGeral', 'Volume geral', '', 0, 1, 0.05, v => Math.round(v * 100) + '%'],
    ['range', 'volTiros', 'Tiros e explosões', '', 0, 1, 0.05, v => Math.round(v * 100) + '%'],
    ['range', 'volPassos', 'Passos', 'Os seus e os dos inimigos chegando', 0, 1.5, 0.05, v => Math.round(v * 100) + '%'],
    ['range', 'volCarro', 'Carros', '', 0, 1, 0.05, v => Math.round(v * 100) + '%'],
    ['range', 'volAmbiente', 'Ambiente', 'Vento, pássaros, grilos, cidade', 0, 1, 0.05, v => Math.round(v * 100) + '%'],
    ['range', 'volInterface', 'Mochila, baú e menus', '', 0, 1, 0.05, v => Math.round(v * 100) + '%'],
  ],
  graficos: [
    ['seg', 'qualidade', 'Qualidade', 'Baixa = mais rápido em PC fraco', [['alta', 'Alta'], ['media', 'Média'], ['baixa', 'Baixa']]],
    ['seg', 'autoQualidade', 'Baixar sozinho se travar', '', [[true, 'Sim'], [false, 'Não']]],
    ['range', 'escala', 'Resolução do jogo', 'Menos = muito mais leve (PC fraco: 60%)', 0.4, 1, 0.05, v => Math.round(v * 100) + '%'],
    ['seg', 'sombras', 'Sombras', 'Desligar ajuda muito em PC fraco', [[true, 'Ligadas'], [false, 'Desligadas']]],
    ['seg', 'grama', 'Grama no chão', '', [[true, 'Ligada'], [false, 'Desligada']]],
    ['seg', 'distancia', 'Distância de visão', '', [['curta', 'Curta'], ['media', 'Média'], ['longa', 'Longa']]],
    ['seg', 'limiteFps', 'Limite de FPS', 'Use o Hz do seu monitor (60, 144…). Ilimitado esquenta a placa e os quadros ficam irregulares', [[60, '60'], [120, '120'], [144, '144'], [240, '240'], [0, 'Ilimitado']]],
    ['range', 'brilho', 'Brilho', '', 0.6, 1.6, 0.05, v => Math.round(v * 100) + '%'],
    ['seg', 'fps', 'Mostrar FPS', '', [[false, 'Não'], [true, 'Sim']]],
  ],
};
const ACOES = [['frente', 'Andar para frente'], ['tras', 'Andar para trás'], ['esq', 'Andar para a esquerda'], ['dir', 'Andar para a direita'], ['correr', 'Correr'], ['agachar', 'Agachar (segurar)'], ['agacharAlt', 'Agachar (apertar)'], ['pular', 'Pular / freio de mão'],
  ['recarregar', 'Recarregar'], ['curar', 'Curar'], ['usarE', 'Abrir / interagir'], ['carro', 'Entrar e sair do carro'], ['buzina', 'Buzina'], ['construir', 'Modo construção'], ['trocaObra', 'Trocar parede/porta/mureta'],
  ['camera', '1ª / 3ª pessoa'], ['torreta', 'Controlar a torreta (tablet)'], ['mochila', 'Mochila'], ['loja', 'Loja'], ['mapa', 'Mapa grande'], ['placar', 'Placar (segurar)'], ['graficos', 'Qualidade dos gráficos']];
const nomeK = k => ({ ' ': 'Espaço', control: 'Ctrl', shift: 'Shift', alt: 'Alt', tab: 'Tab', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', enter: 'Enter', capslock: 'Caps Lock' }[k] || (k.length === 1 ? k.toUpperCase() : k));
let esperandoTecla = null;
addEventListener('keydown', ev => {
  if (!esperandoTecla) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  const k = J.nomeTecla(ev);
  if (k !== 'escape') {
    const t = J.cfg.teclas, antiga = t[esperandoTecla];
    for (const [a] of ACOES) if (a !== esperandoTecla && t[a] === k) t[a] = antiga; // troca com quem já usava essa tecla
    t[esperandoTecla] = k; J.salvarCfg();
  }
  esperandoTecla = null; renderCfg();
}, true);
function renderTeclas() {
  const t = J.cfg.teclas;
  e$('#cfgCorpo').innerHTML = '<p class="sub" style="margin:0 0 8px">Clique na ação e aperte a tecla nova. Se a tecla já estava em outra ação, as duas trocam de lugar. Esc cancela. O mouse continua: clique atira, botão direito mira, rodinha troca o item.</p>'
    + ACOES.map(([a, n]) => `<div class="cfgLinha"><span>${n}</span><button class="${esperandoTecla === a ? 'prim' : ''}" data-tecla="${a}" style="min-width:150px">${esperandoTecla === a ? 'Aperte uma tecla…' : nomeK(t[a])}</button></div>`).join('')
    + '<div style="margin-top:10px"><button id="btTeclasPadrao">Voltar as teclas ao padrão</button></div>';
  eA('#cfgCorpo [data-tecla]').forEach(b => b.onclick = () => { esperandoTecla = b.dataset.tecla; renderTeclas(); });
  e$('#btTeclasPadrao').onclick = () => { J.cfg.teclas = Object.assign({}, J.TECLAS_PADRAO); J.salvarCfg(); renderTeclas(); };
}
function renderCfg() {
  const c = J.cfg;
  if (cfgAba === 'teclas') { renderTeclas(); return; }
  e$('#cfgCorpo').innerHTML = LINHAS[cfgAba].map(([tipo, k, nome, desc, ...r]) => {
    if (tipo === 'seg') return `<div class="cfgLinha"><span>${nome}<small>${desc}</small></span><div class="seg">${r[0].map(([v, t]) => `<button data-k="${k}" data-v='${JSON.stringify(v)}' class="${c[k] === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
    const [min, max, passo, fmt] = r;
    return `<div class="cfgLinha"><span>${nome}<small>${desc}</small></span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${passo}" value="${c[k]}"><span class="val" data-val="${k}">${fmt(+c[k])}</span></div>`;
  }).join('');
  eA('#cfgCorpo .seg button').forEach(b => b.onclick = () => { c[b.dataset.k] = JSON.parse(b.dataset.v); J.salvarCfg(); renderCfg(); });
  eA('#cfgCorpo input[type=range]').forEach(i => i.oninput = () => {
    c[i.dataset.k] = +i.value; J.salvarCfg();
    const def = LINHAS[cfgAba].find(l => l[1] === i.dataset.k); e$(`[data-val="${i.dataset.k}"]`).textContent = def[7](+i.value);
  });
}
// tecla Esc no jogo abre as configurações também (quando o mouse já está solto)
addEventListener('keydown', ev => { if (ev.key === 'F10' || (ev.key === 'Escape' && J.tela === 'jogo' && !J.travado && !J.invAberto && !e$('#modalCfg').classList.contains('on'))) { LB.abrirCfg(); } else if (ev.key === 'Escape') e$('#modalCfg').classList.remove('on'); });
})();
