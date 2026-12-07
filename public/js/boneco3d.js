'use strict';
// CERCO 3D: boneco personalizável (visual escolhido no vestiário).
(() => {
const T3 = window.THREE, { geo, mat, tela2d, tex, grao } = M3;
const cacheTec = {};
const tecido = (cor, jeans) => cacheTec[cor + jeans] || (cacheTec[cor + jeans] = M3.texTecido(cor, jeans));
const matTec = (cor, jeans, rough = 0.85) => mat('tec' + cor + (jeans ? 'j' : ''), { map: tecido(cor, jeans), roughness: rough });
const cacheRosto = {};
function texRosto(pele, barba, corCab) {
  const k = pele + barba + corCab; if (cacheRosto[k]) return cacheRosto[k];
  return (cacheRosto[k] = tex(tela2d(256, 128, (g, w, h) => {
    g.fillStyle = pele; g.fillRect(0, 0, w, h);
    const cx = w * 0.25;
    const gr = g.createRadialGradient(cx, 70, 5, cx, 70, 60); gr.addColorStop(0, 'rgba(255,190,170,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (const s of [-1, 1]) {
      const ex = cx + s * 9.5;
      g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(ex, 57, 4.2, 2.6, 0, 0, 7); g.fill();
      g.fillStyle = '#3a2614'; g.beginPath(); g.arc(ex + s * 0.3, 57, 2.1, 0, 7); g.fill();
      g.fillStyle = '#000'; g.beginPath(); g.arc(ex + s * 0.3, 57, 1, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(ex + s * 0.3 - 1.2, 55.6, 1, 1);
      g.strokeStyle = corCab; g.globalAlpha = 0.9; g.lineWidth = 2; g.beginPath(); g.moveTo(ex - 5, 51.5); g.quadraticCurveTo(ex, 48.8, ex + 5, 51.5); g.stroke(); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(ex - 4, 59.5); g.quadraticCurveTo(ex, 61, ex + 4, 59.5); g.stroke();
    }
    g.strokeStyle = 'rgba(90,40,35,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx - 6, 79); g.quadraticCurveTo(cx, 81, cx + 6, 79); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(cx - 1, 60, 2, 12);
    if (barba !== 'nenhuma') {
      g.fillStyle = corCab;
      if (barba === 'bigode') { g.globalAlpha = 0.9; g.beginPath(); g.ellipse(cx, 75.5, 8, 2.2, 0, 0, 7); g.fill(); }
      else { g.globalAlpha = barba === 'cheia' ? 0.85 : 0.35; g.beginPath(); g.ellipse(cx, 86, 16, 10, 0, 0, 7); g.fill(); g.fillRect(cx - 17, 72, 5, 14); g.fillRect(cx + 12, 72, 5, 14); g.beginPath(); g.ellipse(cx, 75.5, 8, 2.4, 0, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    grao(g, w, h, 6);
  })));
}
function perfil(pontos, seg = 22) { return new T3.LatheGeometry(pontos.map(([r, y]) => new T3.Vector2(r, y)), seg); }
const TORSO = [[0.0, 0], [0.135, 0.0], [0.15, 0.06], [0.155, 0.16], [0.17, 0.27], [0.195, 0.37], [0.205, 0.43], [0.19, 0.48], [0.14, 0.515], [0.07, 0.535], [0.0, 0.54]];
const torsoGeo = (esc = 1) => geo('torsoV' + esc, () => perfil(TORSO.map(([r, y]) => [r * esc, y])));

// look: objeto do vestiário (S.VISUAL). team: -1 no lobby (sem braçadeira)
M3.criarBoneco = function (id, team, cls, look) {
  const v = Object.assign(S.visualPadrao(), look && typeof look === 'object' ? look : S.visualAleatorio(id * 31 + 7));
  const mPele = mat('pele' + v.pele, { color: v.pele, roughness: 0.58 });
  const mRoupa = matTec(v.corRoupa, false), mCal = matTec(v.corCalca, v.calca === 'jeans', 0.9);
  const mCab = mat('cab' + v.corCabelo, { color: v.corCabelo, roughness: 0.95 });
  const mSap = mat('tenis' + v.tenis, { color: v.tenis, roughness: 0.5 }), mSola = mat('sola', { color: 0xdedede, roughness: 0.8 });
  const mChap = matTec(v.corChapeu, false);
  const balaclava = v.acessorio === 'balaclava';
  const mRosto = balaclava ? mat('balaclava', { color: 0x141414, roughness: 0.95 }) : mat('rosto' + v.pele + v.barba + v.corCabelo, { map: texRosto(v.pele, v.barba, v.corCabelo), roughness: 0.6 });
  const raiz = new T3.Group(), corpo = new T3.Group(); corpo.rotation.order = 'YXZ'; raiz.add(corpo);
  const quadril = new T3.Group(); quadril.position.y = 0.95; corpo.add(quadril);
  const tronco = new T3.Group(); tronco.position.y = 0.06; quadril.add(tronco);
  const m = (g, mt, pai, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new T3.Mesh(g, mt); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; pai.add(o); return o; };
  // tronco e roupa
  const mTorso = v.roupa === 'regata' || v.roupa === 'camiseta' ? mRoupa : mRoupa;
  m(geo('pelvis', () => new T3.SphereGeometry(0.16, 18, 12)), mCal, quadril, 0, 0.02, 0, 1.05, 0.62, 0.72);
  m(geo('cinto', () => new T3.TorusGeometry(0.15, 0.018, 6, 22)), mat('cinto', { color: 0x1a1410, roughness: 0.5 }), quadril, 0, 0.08, 0, 1, 0.72, 1).rotation.x = Math.PI / 2;
  m(torsoGeo(1), v.roupa === 'colete' ? matTec('#2a2f36') : mTorso, tronco, 0, 0, 0, 1, 1, 0.68);
  if (v.roupa === 'regata') { for (const s of [-1, 1]) m(geo('ombroNu', () => new T3.SphereGeometry(0.068, 12, 10)), mPele, tronco, 0.17 * s, 0.46, 0, 1, 0.8, 0.9); m(geo('decote', () => new T3.SphereGeometry(0.07, 12, 8)), mPele, tronco, 0, 0.5, 0.07, 1, 0.6, 0.5); }
  if (v.roupa === 'jaqueta') m(geo('ziper', () => new T3.BoxGeometry(0.008, 0.42, 0.006)), mat('ziper', { color: 0x9ca3af, metalness: 0.8, roughness: 0.3 }), tronco, 0, 0.27, 0.137);
  if (v.roupa === 'moletom') {
    m(geo('capuz', () => new T3.TorusGeometry(0.1, 0.045, 8, 18)), mRoupa, tronco, 0, 0.53, -0.04, 1.1, 1, 1).rotation.x = Math.PI / 2.4;
    m(geo('bolsoCanguru', () => new T3.BoxGeometry(0.2, 0.09, 0.02)), mRoupa, tronco, 0, 0.12, 0.112);
    for (const s of [-1, 1]) m(geo('cordao', () => new T3.CylinderGeometry(0.005, 0.005, 0.12, 5)), mat('cordao', { color: 0xeeeeee }), tronco, 0.03 * s, 0.44, 0.125);
  }
  if (v.roupa === 'colete') {
    m(torsoGeo(1.1), matTec('#3f4a3a'), tronco, 0, 0.1, 0, 1, 0.78, 0.74);
    for (const s of [-1, 1]) m(geo('bolsoTat', () => new T3.BoxGeometry(0.08, 0.09, 0.04)), matTec('#2f3a2a'), tronco, 0.08 * s, 0.24, 0.145);
  }
  if (v.roupa === 'terno') {
    m(geo('camisaBranca', () => new T3.BoxGeometry(0.09, 0.3, 0.01)), mat('camisaB', { color: 0xf5f5f5, roughness: 0.6 }), tronco, 0, 0.36, 0.138);
    m(geo('gravata', () => new T3.BoxGeometry(0.03, 0.22, 0.012)), mat('gravata', { color: 0x7f1d1d, roughness: 0.4 }), tronco, 0, 0.36, 0.146);
  }
  m(geo('gola', () => new T3.TorusGeometry(0.07, 0.025, 8, 18)), v.roupa === 'regata' ? mPele : mRoupa, tronco, 0, 0.52, 0.0, 1, 1, 0.9).rotation.x = Math.PI / 2;
  // colete do jogo (quando tem colete na mochila vestido)
  const colete = m(torsoGeo(1.12), mat('coleteBal', { map: tecido('#3a3f34'), roughness: 0.85 }), tronco, 0, 0.1, 0, 1, 0.8, 0.76); colete.visible = false;
  if (v.acessorio === 'corrente') m(geo('corrente', () => new T3.TorusGeometry(0.085, 0.009, 6, 24)), mat('ouro', { color: 0xd4a017, roughness: 0.25, metalness: 1 }), tronco, 0, 0.48, 0.04, 1, 1, 0.9).rotation.x = Math.PI / 2.3;
  m(geo('pesc', () => new T3.CylinderGeometry(0.048, 0.055, 0.13, 12)), balaclava ? mRosto : mPele, tronco, 0, 0.58, 0.005);
  // cabeça
  const cabeca = new T3.Group(); cabeca.position.y = 0.72; tronco.add(cabeca);
  m(geo('cabeca', () => new T3.SphereGeometry(0.115, 28, 20)), mRosto, cabeca, 0, 0, 0, 0.88, 1.06, 0.98);
  m(geo('queixo', () => new T3.SphereGeometry(0.07, 14, 10)), mRosto, cabeca, 0, -0.065, 0.035, 1.05, 0.7, 0.9);
  m(geo('nariz', () => new T3.CapsuleGeometry(0.014, 0.03, 3, 8)), mRosto, cabeca, 0, -0.012, 0.11).rotation.x = 0.35;
  for (const s of [-1, 1]) m(geo('orelha', () => new T3.SphereGeometry(0.026, 8, 8)), mRosto, cabeca, 0.1 * s, 0, 0, 0.45, 1, 0.8);
  if (balaclava) m(geo('fendaOlho', () => new T3.BoxGeometry(0.12, 0.03, 0.02)), mPele, cabeca, 0, 0.022, 0.101);
  const extras = new T3.Group(); cabeca.add(extras); // chapéu (some quando o jogador põe capacete)
  const temChapeu = v.chapeu !== 'nenhum';
  if (!balaclava) {
    const cobre = temChapeu && v.chapeu !== 'bandana';
    if (v.cabelo === 'curto') m(geo('cabCurto', () => new T3.SphereGeometry(0.121, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), mCab, cobre ? extras.parent : cabeca, 0, 0.012, -0.008, 0.92, 1.1, 1.03);
    else if (v.cabelo === 'alto') { const o = m(geo('cabAlto', () => new T3.SphereGeometry(0.124, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), mCab, cabeca, 0, 0.022, -0.012, 0.95, 1.22, 1.05); }
    else if (v.cabelo === 'raspado') m(geo('cabRasp', () => new T3.SphereGeometry(0.118, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.47)), mat('rasp' + v.corCabelo, { color: v.corCabelo, roughness: 1, transparent: true, opacity: 0.8 }), cabeca, 0, 0.008, -0.004, 0.9, 1.07, 1.0);
    else if (v.cabelo === 'black') m(geo('cabBlack', () => new T3.IcosahedronGeometry(0.16, 3)), mCab, cabeca, 0, 0.06, -0.025, 1.02, 0.92, 1.0);
    else if (v.cabelo === 'coque') { m(geo('cabCurto', () => new T3.SphereGeometry(0.121, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), mCab, cabeca, 0, 0.012, -0.008, 0.92, 1.1, 1.03); m(geo('coque', () => new T3.SphereGeometry(0.05, 12, 10)), mCab, cabeca, 0, 0.1, -0.08); }
    else if (v.cabelo === 'trancas') { m(geo('cabCurto', () => new T3.SphereGeometry(0.121, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)), mCab, cabeca, 0, 0.012, -0.008, 0.92, 1.1, 1.03); for (let k = -2; k <= 2; k++) { const t = m(geo('tranca', () => new T3.CapsuleGeometry(0.014, 0.2, 3, 6)), mCab, cabeca, k * 0.03, -0.08, -0.1); t.rotation.x = 0.25; } }
  }
  if (v.chapeu === 'bone' || v.chapeu === 'boneTras') {
    const g = new T3.Group(); extras.add(g); if (v.chapeu === 'boneTras') g.rotation.y = Math.PI;
    m(geo('bone', () => new T3.SphereGeometry(0.127, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.47)), mChap, g, 0, 0.028, -0.004, 0.93, 1, 1.04);
    m(geo('aba', () => new T3.CylinderGeometry(0.085, 0.085, 0.012, 20, 1, false, -Math.PI / 2, Math.PI)), mChap, g, 0, 0.05, 0.085, 1, 1, 0.9).rotation.x = 0.12;
  } else if (v.chapeu === 'touca') {
    m(geo('touca', () => new T3.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), mChap, extras, 0, 0.03, -0.005, 0.95, 1.15, 1.04);
    m(geo('dobraTouca', () => new T3.TorusGeometry(0.115, 0.02, 8, 22)), mChap, extras, 0, 0.02, 0, 0.95, 1.05, 1).rotation.x = Math.PI / 2;
  } else if (v.chapeu === 'bandana') {
    m(geo('bandana', () => new T3.SphereGeometry(0.125, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42)), mChap, extras, 0, 0.03, -0.004, 0.93, 1.02, 1.04);
    m(geo('noBandana', () => new T3.SphereGeometry(0.025, 8, 6)), mChap, extras, 0, 0.02, -0.12);
  } else if (v.chapeu === 'chapeu') {
    m(geo('copaChapeu', () => new T3.CylinderGeometry(0.1, 0.115, 0.1, 22)), mChap, extras, 0, 0.1, 0);
    m(geo('abaChapeu', () => new T3.CylinderGeometry(0.19, 0.19, 0.012, 26)), mChap, extras, 0, 0.055, 0);
    m(geo('fitaChapeu', () => new T3.CylinderGeometry(0.117, 0.117, 0.022, 22)), mat('fitaChap', { color: 0x111111 }), extras, 0, 0.065, 0);
  }
  // acessórios do rosto
  if (v.acessorio === 'oculos' || v.acessorio === 'oculosSol') {
    const lente = v.acessorio === 'oculosSol' ? mat('lenteEsc', { color: 0x0a0a0a, roughness: 0.05, metalness: 0.6 }) : mat('lenteClara', { color: 0xbfd7ea, roughness: 0.05, transparent: true, opacity: 0.35 });
    const arm = mat('armacao', { color: 0x111111, roughness: 0.4 });
    for (const s of [-1, 1]) { m(geo('lente', () => new T3.CylinderGeometry(0.026, 0.026, 0.006, 16)), lente, cabeca, 0.036 * s, 0.022, 0.106).rotation.x = Math.PI / 2; m(geo('aro', () => new T3.TorusGeometry(0.026, 0.004, 6, 16)), arm, cabeca, 0.036 * s, 0.022, 0.108); m(geo('haste', () => new T3.BoxGeometry(0.004, 0.006, 0.11)), arm, cabeca, 0.095 * s, 0.025, 0.05); }
    m(geo('ponte', () => new T3.BoxGeometry(0.02, 0.004, 0.004)), arm, cabeca, 0, 0.026, 0.11);
  }
  if (v.acessorio === 'mascara') m(geo('mascara', () => new T3.SphereGeometry(0.085, 16, 10, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.45, Math.PI * 0.4)), mat('mascaraB', { color: 0xe8f1f5, roughness: 0.8, side: T3.DoubleSide }), cabeca, 0, 0.0, 0.04, 1.15, 1.1, 1.1);
  if (v.acessorio === 'bandanaRosto') m(geo('bandRosto', () => new T3.SphereGeometry(0.105, 18, 10, -Math.PI * 0.6, Math.PI * 1.2, Math.PI * 0.48, Math.PI * 0.42)), mChap.isMaterial ? mChap : mChap, cabeca, 0, -0.005, 0.01, 0.95, 1.1, 1.06);
  // capacete do jogo
  const capMil = m(geo('capMil', () => new T3.SphereGeometry(0.138, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), mat('capMil', { color: 0x44503c, roughness: 0.7 }), cabeca, 0, 0.03, -0.005, 0.98, 0.95, 1.06);
  capMil.visible = false;
  const saco = m(geo('saco', () => new T3.SphereGeometry(0.17, 16, 12)), mat('saco', { color: 0x7a5a2a, roughness: 0.95 }), tronco, 0, 0.3, -0.24, 1.1, 1.2, 0.8);
  saco.visible = false;
  // braços (manga conforme a roupa) e braçadeira do time
  const mangaCima = v.roupa === 'regata' ? mPele : v.roupa === 'colete' ? matTec('#2a2f36') : mRoupa;
  const mangaBaixo = v.roupa === 'regata' || v.roupa === 'camiseta' ? mPele : v.roupa === 'colete' ? matTec('#2a2f36') : mRoupa;
  const mTime = team >= 0 ? mat('bracadeira' + team, { color: team ? 0xef4444 : 0x3b82f6, emissive: team ? 0x7f1d1d : 0x1e3a8a, emissiveIntensity: 0.6, roughness: 0.5 }) : null;
  const braco = lado => {
    const ombro = new T3.Group(); ombro.position.set(0.2 * lado, 0.47, 0); ombro.rotation.order = 'YXZ'; tronco.add(ombro);
    m(geo('ombro', () => new T3.SphereGeometry(0.07, 14, 10)), v.roupa === 'regata' ? mPele : mangaCima, ombro, 0, 0, 0);
    m(geo('braco', () => new T3.CapsuleGeometry(0.055, 0.2, 6, 12)), mangaCima, ombro, 0, -0.14, 0);
    if (v.roupa === 'camiseta') m(geo('mangaCurta', () => new T3.CylinderGeometry(0.062, 0.066, 0.12, 12)), mRoupa, ombro, 0, -0.07, 0);
    if (mTime) m(geo('bracadeira', () => new T3.CylinderGeometry(0.06, 0.06, 0.05, 12)), mTime, ombro, 0, -0.16, 0);
    const cot = new T3.Group(); cot.position.y = -0.28; ombro.add(cot);
    m(geo('cotovelo', () => new T3.SphereGeometry(0.05, 10, 8)), mangaBaixo, cot, 0, 0, 0);
    m(geo('antebraco', () => new T3.CapsuleGeometry(0.046, 0.17, 6, 12)), mangaBaixo, cot, 0, -0.11, 0);
    m(geo('punho', () => new T3.CylinderGeometry(0.038, 0.04, 0.04, 10)), mPele, cot, 0, -0.225, 0);
    const mao = new T3.Group(); mao.position.y = -0.27; cot.add(mao);
    m(geo('palma', () => new T3.SphereGeometry(0.042, 12, 10)), mPele, mao, 0, 0, 0, 0.75, 1.05, 0.95);
    m(geo('dedos', () => new T3.CapsuleGeometry(0.02, 0.035, 3, 8)), mPele, mao, 0, -0.045, 0.012, 1.7, 1, 0.9);
    m(geo('polegar', () => new T3.CapsuleGeometry(0.014, 0.03, 3, 8)), mPele, mao, -0.03 * lado, -0.01, 0.03).rotation.z = 0.6 * lado;
    return { ombro, cot, mao };
  };
  const perna = lado => {
    const coxa = new T3.Group(); coxa.position.set(0.092 * lado, -0.01, 0); quadril.add(coxa);
    m(geo('coxa', () => new T3.CapsuleGeometry(0.078, 0.3, 6, 12)), mCal, coxa, 0, -0.21, 0);
    if (v.calca === 'cargo') m(geo('bolsoCargo', () => new T3.BoxGeometry(0.03, 0.1, 0.09)), mCal, coxa, 0.075 * lado, -0.25, 0);
    const joelho = new T3.Group(); joelho.position.y = -0.43; coxa.add(joelho);
    const mCanela = v.calca === 'bermuda' ? mPele : mCal;
    m(geo('joelho', () => new T3.SphereGeometry(0.066, 10, 8)), v.calca === 'bermuda' ? mCal : mCal, joelho, 0, 0, 0);
    m(geo(v.calca === 'bermuda' ? 'canelaNua' : 'canela', () => new T3.CapsuleGeometry(v.calca === 'bermuda' ? 0.052 : 0.062, 0.31, 6, 12)), mCanela, joelho, 0, -0.2, 0);
    if (v.calca === 'moletom') m(geo('punhoCalca', () => new T3.CylinderGeometry(0.058, 0.058, 0.05, 12)), mCal, joelho, 0, -0.38, 0);
    const pe = new T3.Group(); pe.position.y = -0.43; joelho.add(pe);
    const ten = m(geo('tenis', () => new T3.CapsuleGeometry(0.052, 0.15, 4, 12)), mSap, pe, 0, -0.025, 0.05); ten.rotation.x = Math.PI / 2; ten.scale.set(1.05, 1, 0.8);
    m(geo('sola', () => new T3.BoxGeometry(0.1, 0.02, 0.25)), mSola, pe, 0, -0.06, 0.05);
    return { coxa, joelho, pe };
  };
  const bD = braco(-1), bE = braco(1), pD = perna(-1), pE = perna(1);
  const hit = new T3.Mesh(geo('hit', () => new T3.CylinderGeometry(0.45, 0.45, 1.85, 8)), new T3.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.92; raiz.add(hit);
  return { raiz, corpo, quadril, tronco, cabeca, extras, colete, capMil, bD, bE, pD, pE, saco, hit, item: null, itemK: '', fase: 0, mira: 0, giro: 0, queda: 0, agach: 0, ar: 0, x: 0, z: 0, vx: 0, vz: 0, ultTiro: -9, team, cls, passo: 0, sentado: 0, recarga: 0, lookKey: JSON.stringify(v) };
};
function pulsoPasso(u, centro) {
  let d = u - centro; d -= Math.round(d / 6) * 6;
  if (Math.abs(d) >= 0.48) return 0;
  return Math.cos(d / 0.48 * Math.PI * 0.5);
}
function zerarPose(b) {
  b.quadril.position.x = 0; b.quadril.rotation.z = 0; b.tronco.rotation.z = 0; b.tronco.rotation.y = 0;
  b.cabeca.rotation.z = 0; b.corpo.position.x = 0; b.corpo.rotation.z = 0; b.corpo.rotation.y = 0;
}
// 67: cotovelos na frente do peito, palmas para cima, uma mão sobe enquanto a outra desce
function pose67(b, t) {
  zerarPose(b);
  const osc = Math.sin(t * Math.PI * 2 / 1.45);
  b.quadril.position.y = 0.95 + Math.abs(osc) * 0.012;
  b.tronco.rotation.x = 0.08; b.tronco.scale.set(1, 1, 1);
  b.cabeca.rotation.set(0.08, osc * 0.18, osc * 0.1);
  b.bE.ombro.rotation.set(-1.05, 0.25, 0.5); b.bD.ombro.rotation.set(-1.05, -0.25, -0.5);
  b.bE.cot.rotation.x = -1.25 + osc * 0.5; b.bD.cot.rotation.x = -1.25 - osc * 0.5;
  b.bE.mao.rotation.set(0.4, 0, 0.8); b.bD.mao.rotation.set(0.4, 0, -0.8);
  b.pD.coxa.rotation.set(0.04, 0, -0.06); b.pE.coxa.rotation.set(0.04, 0, 0.06);
  b.pD.joelho.rotation.x = 0.08; b.pE.joelho.rotation.x = 0.08;
  b.pD.pe.rotation.x = 0; b.pE.pe.rotation.x = 0;
  b.corpo.position.y = Math.abs(osc) * 0.015;
}
// passinho do Jamal: três batidas, anda de lado, braço junto da perna, quadril ao contrário
function poseJamal(b, t) {
  zerarPose(b);
  const u = (t * 2.55) % 6;
  const rd = Math.min(1, pulsoPasso(u, 0.5) + pulsoPasso(u, 4.5));
  const le = Math.min(1, pulsoPasso(u, 1.5) + pulsoPasso(u, 3.5));
  const lado = Math.sin((u - 1) / 6 * Math.PI * 2);
  const quadril = rd - le;
  b.corpo.position.set(lado * 0.1, (rd + le) * 0.025, 0);
  b.quadril.position.y = 0.95; b.quadril.rotation.z = quadril * 0.14;
  b.tronco.rotation.set(0.04, lado * 0.12, -quadril * 0.16); b.tronco.scale.set(1, 1, 1);
  b.cabeca.rotation.set(0, lado * 0.2, 0);
  b.pD.coxa.rotation.set(-0.12 - rd * 0.85, 0, -0.06); b.pE.coxa.rotation.set(-0.12 - le * 0.85, 0, 0.06);
  b.pD.joelho.rotation.x = 0.12 + rd * 1.05; b.pE.joelho.rotation.x = 0.12 + le * 1.05;
  b.pD.pe.rotation.x = -rd * 0.35; b.pE.pe.rotation.x = -le * 0.35;
  b.bD.ombro.rotation.set(-0.2 - rd * 0.95 + le * 0.35, 0, -0.16);
  b.bE.ombro.rotation.set(-0.2 - le * 0.95 + rd * 0.35, 0, 0.16);
  b.bD.cot.rotation.x = -0.4 - rd * 0.15; b.bE.cot.rotation.x = -0.4 - le * 0.15;
  b.bD.mao.rotation.set(0, 0, 0); b.bE.mao.rotation.set(0, 0, 0);
}
// pose parada do lobby: respira, mexe os braços e olha em volta
M3.poseLobby = function (b, t, fase = 0, anim) {
  if (anim === '67') return pose67(b, t);
  if (anim === 'jamal') return poseJamal(b, t);
  zerarPose(b);
  const r = Math.sin(t * 1.6 + fase);
  b.quadril.position.y = 0.95 + r * 0.006; b.tronco.rotation.x = 0.02 + r * 0.015; b.tronco.scale.set(1, 1 + r * 0.008, 1);
  b.cabeca.rotation.y = Math.sin(t * 0.37 + fase) * 0.35; b.cabeca.rotation.x = Math.sin(t * 0.5 + fase) * 0.06;
  b.bD.ombro.rotation.set(0.05 + r * 0.03, 0, -0.12); b.bE.ombro.rotation.set(0.05 - r * 0.03, 0, 0.12);
  b.bD.cot.rotation.x = -0.15; b.bE.cot.rotation.x = -0.15;
  b.bD.mao.rotation.set(0, 0, 0); b.bE.mao.rotation.set(0, 0, 0);
  b.pD.coxa.rotation.set(0, 0, -0.06); b.pE.coxa.rotation.set(0, 0, 0.06); b.pD.joelho.rotation.x = 0.03; b.pE.joelho.rotation.x = 0.03;
  b.pD.pe.rotation.x = 0; b.pE.pe.rotation.x = 0; b.corpo.rotation.x = 0; b.corpo.position.y = 0;
};
})();
