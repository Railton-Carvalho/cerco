'use strict';
// CERCO 3D: bonecos realistas (Quaternius, CC0) com esqueleto e animações de verdade.
// As roupas são pintadas por shader em cima do corpo, nas cores do vestiário.
(() => {
const T3 = window.THREE, { geo, mat } = M3;
const DIR = 'modelos/personagens/';
const base = {}; let clips = null, pronto = false;
const procedural = { criar: M3.criarBoneco, animar: M3.animarBoneco, pose: M3.poseLobby, trocar: M3.trocarItem };
const loader = new T3.GLTFLoader(), texLoader = new T3.TextureLoader();
const CABELOS = { repartido: 'Hair_SimpleParted', raspado: 'Hair_Buzzed', longo: 'Hair_Long', coque: 'Hair_Buns' };
const SUPERIOR = /^(spine_02|spine_03|neck_01|Head|clavicle_|upperarm_|lowerarm_|hand_|index_|middle_|pinky_|ring_|thumb_)/;
function tex(nome, srgb) { const t = texLoader.load(DIR + nome); t.flipY = false; if (srgb) t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t; }

M3.carregarPersonagens = function () {
  if (M3._carga) return M3._carga;
  const corpo = (k, arq, pele) => loader.loadAsync(DIR + arq).then(g => {
    // recebe sombra no próprio corpo = acne que “treme” na roupa ao correr (casca + pele)
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
    base[k] = { cena: g.scene, pele: tex(pele, true) };
  });
  const cabelo = n => loader.loadAsync(DIR + 'cabelos/' + n + '.gltf').then(g => { base[n] = g.scene; }).catch(() => {});
  M3._carga = Promise.all([
    corpo('masculino', 'Superhero_Male_FullBody.gltf', 'T_Superhero_Male_Ligh.jpg'),
    corpo('feminino', 'Superhero_Female_FullBody.gltf', 'T_Superhero_Female_Light_BaseColor.jpg'),
    ...['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_BuzzedFemale', 'Hair_Long', 'Hair_Buns', 'Hair_Beard'].map(cabelo),
    loader.loadAsync(DIR + 'animacoes.glb').then(g => { clips = {}; for (const c of g.animations) clips[c.name] = c; }),
  ]).then(() => { pronto = true; M3.real = true; }).catch(e => { console.warn('Bonecos realistas não carregaram, usando os simples.', e); });
  return M3._carga;
};
M3.real = false;

// clona um modelo com esqueleto (SkeletonUtils não vem no pacote: refaz os ossos na mão)
function clonarComEsqueleto(src) {
  const c = src.clone(true), mapa = new Map();
  const a = [], b = []; src.traverse(o => a.push(o)); c.traverse(o => b.push(o)); a.forEach((o, i) => mapa.set(o, b[i]));
  c.traverse(o => { if (o.isSkinnedMesh) { const s = o.skeleton; o.bind(new T3.Skeleton(s.bones.map(bn => mapa.get(bn)), s.boneInverses.map(m => m.clone())), o.bindMatrix.clone()); } });
  return c;
}
function filtrar(clip, superior) {
  const c = clip.clone(); c.tracks = c.tracks.filter(t => SUPERIOR.test(t.name.split('.')[0]) === superior); return c;
}
// shader das roupas: decide a cor de cada ponto do corpo pela posição em pose de T
function materialRoupa(orig, v, b) {
  const m = orig.clone();
  m.map = b.pele; m.roughness = 1; m.metalness = 0;
  // o modelo vem com o traje de super-herói em cores de vértice e mapas de rugosidade/metal: o three.js aplica
  // essas cores DEPOIS da cor da roupa, e apareciam manchas e "rasgos" na camisa e na pele. Só a pele e o relevo ficam.
  m.vertexColors = false; m.roughnessMap = null; m.metalnessMap = null; m.metalness = 0;
  if (m.normalScale) m.normalScale.set(0.6, 0.6);
  const c = x => new T3.Color(x);
  const manga = { regata: 0, camiseta: 1, jaqueta: 2, moletom: 2, colete: 2, terno: 2 }[v.roupa] ?? 2;
  const tipo = { jaqueta: 1, moletom: 2, camiseta: 3, regata: 4, colete: 5, terno: 6 }[v.roupa] || 1;
  const u = {
    uRoupa: { value: c(v.roupa === 'colete' ? '#2b3036' : v.corRoupa) }, uVest: { value: c(v.roupa === 'colete' ? v.corRoupa : '#3f4a3a') }, uCalca: { value: c(v.corCalca) }, uTenis: { value: c(v.tenis) },
    uPele: { value: (() => { const r = c('#f2c9a8'), k = c(v.pele); return new T3.Color(k.r / r.r, k.g / r.g, k.b / r.b); })() },
    uManga: { value: manga }, uTipo: { value: tipo }, uBermuda: { value: v.calca === 'bermuda' ? 1 : 0 }, uJeans: { value: v.calca === 'jeans' ? 1 : 0 },
    uY: { value: new T3.Vector4(b.y.neck, b.y.pelvis, b.y.calf, b.y.foot) }, uX: { value: new T3.Vector3(b.x.upper, b.x.lower, b.x.hand) },
  };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; uniform vec3 uRoupa, uVest, uCalca, uTenis, uPele, uX; uniform vec4 uY; uniform float uManga, uTipo, uBermuda, uJeans;
      float hsh(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      float pano;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        float ax = abs(vRest.x), y = vRest.y, z = vRest.z;
        float neck = uY.x, pelvis = uY.y, calf = uY.z, foot = uY.w;
        vec3 corPano = vec3(-1.0);
        bool braco = ax > uX.x * 0.9 && y > neck - 0.26;
        // sem ruído por ponto: o corpo fica embaixo da casca da roupa e qualquer granulado aqui
        // aparece piscando nas dobras (cotovelo, ombro) quando o boneco anda
        float trama = 1.0;
        if (!braco && y > pelvis - 0.05 && y < neck + 0.015) {
          corPano = uRoupa;
          if (uTipo == 4.0 && y > neck - 0.13 && ax > 0.12) corPano = vec3(-1.0);
          if (uTipo == 1.0 && ax < 0.006 && z > 0.0) corPano = vec3(0.6);
          if (uTipo == 2.0 && z > 0.0 && ax < 0.11 && y < pelvis + 0.2 && y > pelvis + 0.06) corPano *= 0.82;
          if (uTipo == 5.0 && y < neck - 0.03 && y > pelvis + 0.04) { corPano = uVest; if (z > 0.05 && ax > 0.04 && ax < 0.13 && y > pelvis + 0.2 && y < pelvis + 0.32) corPano *= 0.75; }
          if (uTipo == 6.0 && z > 0.0 && ax < max(0.0, (y - (neck - 0.3)) * 0.4) && y > neck - 0.3) { corPano = vec3(0.95); if (ax < 0.012) corPano = vec3(0.45, 0.05, 0.05); }
          if (y > neck - 0.025) corPano *= 0.85;
        }
        if (braco && corPano.x < 0.0) {
          float lim = uManga == 0.0 ? 0.0 : uManga == 1.0 ? uX.x + 0.13 : uX.z - 0.015;
          if (ax < lim) corPano = uTipo == 5.0 ? uRoupa : uRoupa;
          if (uManga == 2.0 && ax > uX.z - 0.05 && ax < lim) corPano *= 0.8;
        }
        if (y < pelvis + 0.06 && y > foot + 0.065 && !braco) {
          if (uBermuda < 0.5 || y > calf + 0.1) corPano = uCalca;
          if (abs(y - (pelvis + 0.035)) < 0.016) corPano = vec3(0.08, 0.06, 0.05);
        }
        if (y < foot + 0.07 && !braco) { corPano = uTenis; if (y < 0.022) corPano = vec3(0.9); }
        pano = corPano.x < 0.0 ? 0.0 : 1.0;
        if (pano > 0.5) diffuseColor.rgb = corPano * trama;
        else diffuseColor.rgb = clamp(diffuseColor.rgb * uPele, 0.0, 1.0);
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.93, pano);');
  };
  m.customProgramCacheKey = () => 'roupa';
  m.userData.u = u;
  return m;
}
// ---------- roupas com volume ----------
// cada peça é uma "casca" copiada do próprio corpo (mesmos ossos, então mexe junto), só nas partes que a peça cobre,
// empurrada um pouco para fora. O corpo continua pintado por baixo, então não aparece buraco.
const cacheCasca = {};
function casca(corpo, chave, fica, grossura, alisar = 0) {
  const k = corpo.geometry.uuid + chave + alisar;
  if (cacheCasca[k]) return cacheCasca[k];
  const g0 = corpo.geometry, pos = g0.attributes.position, nor = g0.attributes.normal, n = pos.count;
  const ok = new Uint8Array(n); for (let i = 0; i < n; i++) ok[i] = fica(pos.getX(i), pos.getY(i), pos.getZ(i)) ? 1 : 0;
  const g = new T3.BufferGeometry();
  for (const nome of Object.keys(g0.attributes)) g.setAttribute(nome, g0.attributes[nome].clone());
  const p = g.attributes.position, idx = g0.index ? g0.index.array : null, tri = [];
  // alisa a peça (tecido não marca músculo): vértices iguais na mesma posição andam juntos, para não abrir costura
  if (alisar) {
    const chave = i => Math.round(pos.getX(i) * 2000) + ',' + Math.round(pos.getY(i) * 2000) + ',' + Math.round(pos.getZ(i) * 2000);
    const grupo = new Int32Array(n), mapa = new Map(); let ng = 0;
    for (let i = 0; i < n; i++) { const k2 = chave(i); let gi = mapa.get(k2); if (gi === undefined) { gi = ng++; mapa.set(k2, gi); } grupo[i] = gi; }
    const viz = Array.from({ length: ng }, () => new Set()), gp = new Float32Array(ng * 3), gok = new Uint8Array(ng);
    for (let i = 0; i < n; i++) { const gi = grupo[i]; gp[gi * 3] = pos.getX(i); gp[gi * 3 + 1] = pos.getY(i); gp[gi * 3 + 2] = pos.getZ(i); if (ok[i]) gok[gi] = 1; }
    const nt0 = idx ? idx.length : n; for (let i = 0; i < nt0; i += 3) { const v3 = [idx ? idx[i] : i, idx ? idx[i + 1] : i + 1, idx ? idx[i + 2] : i + 2].map(j => grupo[j]); for (const a of v3) for (const b of v3) if (a !== b) viz[a].add(b); }
    for (let it = 0; it < alisar; it++) {
      const novo = gp.slice();
      for (let gi = 0; gi < ng; gi++) { if (!gok[gi] || !viz[gi].size) continue; let sx = 0, sy = 0, sz = 0; for (const o of viz[gi]) { sx += gp[o * 3]; sy += gp[o * 3 + 1]; sz += gp[o * 3 + 2]; } const c = viz[gi].size; novo[gi * 3] = gp[gi * 3] * 0.4 + sx / c * 0.6; novo[gi * 3 + 1] = gp[gi * 3 + 1] * 0.7 + sy / c * 0.3; novo[gi * 3 + 2] = gp[gi * 3 + 2] * 0.4 + sz / c * 0.6; }
      gp.set(novo);
    }
    for (let i = 0; i < n; i++) if (ok[i]) { const gi = grupo[i]; p.setXYZ(i, gp[gi * 3], gp[gi * 3 + 1], gp[gi * 3 + 2]); }
    // luz do tecido: normais da forma alisada, somadas por posição (costuras ficam lisas)
    const gn = new Float32Array(ng * 3), a = new T3.Vector3(), b = new T3.Vector3(), c = new T3.Vector3(), e1 = new T3.Vector3(), e2 = new T3.Vector3();
    for (let i = 0; i < nt0; i += 3) {
      const ia = idx ? idx[i] : i, ib = idx ? idx[i + 1] : i + 1, ic = idx ? idx[i + 2] : i + 2;
      a.fromArray(gp, grupo[ia] * 3); b.fromArray(gp, grupo[ib] * 3); c.fromArray(gp, grupo[ic] * 3);
      e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
      for (const j of [ia, ib, ic]) { const gi = grupo[j]; gn[gi * 3] += e1.x; gn[gi * 3 + 1] += e1.y; gn[gi * 3 + 2] += e1.z; }
    }
    const nn = g.attributes.normal;
    for (let i = 0; i < n; i++) if (ok[i]) { const gi = grupo[i]; a.set(gn[gi * 3], gn[gi * 3 + 1], gn[gi * 3 + 2]).normalize(); if (a.dot(b.set(nor.getX(i), nor.getY(i), nor.getZ(i))) < 0) a.negate(); nn.setXYZ(i, a.x, a.y, a.z); }
  }
  for (let i = 0; i < n; i++) if (ok[i]) { const t = typeof grossura === 'function' ? grossura(pos.getX(i), pos.getY(i), pos.getZ(i)) : grossura; p.setXYZ(i, p.getX(i) + nor.getX(i) * t, p.getY(i) + nor.getY(i) * t, p.getZ(i) + nor.getZ(i) * t); }
  const nt = idx ? idx.length : n; for (let i = 0; i < nt; i += 3) { const a = idx ? idx[i] : i, b = idx ? idx[i + 1] : i + 1, c = idx ? idx[i + 2] : i + 2; if (ok[a] && ok[b] && ok[c]) tri.push(a, b, c); }
  g.setIndex(tri);
  return (cacheCasca[k] = g);
}
let texTecido = null;
function tecidoNormal() {
  if (texTecido) return texTecido;
  // trama de tecido suave (ondas, sem degrau de pixel). A antiga era um xadrez de 4 px repetido 24x: na tela
  // isso virava serrilhado e brilho piscando na roupa quando o boneco andava (“textura tremendo”)
  const c = M3.tela2d(128, 128, (g, w, h) => {
    const img = g.createImageData(w, h), d = img.data, k = Math.PI * 2 / 16;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = Math.sin((x + y) * k) * 0.3, nx = t, ny = t, i = (y * w + x) * 4; // sarja: diagonais suaves
      d[i] = 128 + nx * 127; d[i + 1] = 128 + ny * 127; d[i + 2] = 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  texTecido = new T3.CanvasTexture(c); texTecido.wrapS = texTecido.wrapT = T3.RepeatWrapping; texTecido.repeat.set(10, 10);
  texTecido.anisotropy = 8; // de lado (perna, braço) a trama não vira chuvisco
  return texTecido;
}
function matPeca(cor, rug, extra) { return new T3.MeshStandardMaterial(Object.assign({ color: cor, roughness: rug, metalness: 0, normalMap: tecidoNormal(), normalScale: new T3.Vector2(0.15, 0.15) }, extra || {})); }
function vestir(corpo, esq, v, b, fem) {
  const neck = b.y.neck, pelvis = b.y.pelvis, calf = b.y.calf, foot = b.y.foot, up = b.x.upper, hand = b.x.hand;
  const manga = { regata: 0, camiseta: 1, jaqueta: 2, moletom: 2, colete: 2, terno: 2 }[v.roupa] ?? 2;
  const braco = (ax, y) => ax > up * 0.9 && y > neck - 0.26;
  const limManga = manga === 0 ? 0 : manga === 1 ? up + 0.13 : hand - 0.015;
  const ficaCima = (x, y, z) => { const ax = Math.abs(x); if (braco(ax, y)) return ax < limManga; if (v.roupa === 'regata' && y > neck - 0.13 && ax > 0.12) return false; return y > pelvis - 0.05 && y < neck + 0.015; };
  const ficaBaixo = (x, y) => { const ax = Math.abs(x); if (braco(ax, y)) return false; return y < pelvis + 0.06 && y > foot + 0.065 && (v.calca !== 'bermuda' || y > calf + 0.1); };
  const ficaPe = (x, y) => !braco(Math.abs(x), y) && y < foot + 0.075;
  const grosso = { jaqueta: 0.022, moletom: 0.024, colete: 0.02, terno: 0.016, camiseta: 0.009, regata: 0.008 }[v.roupa] || 0.012;
  const pecas = [];
  // sem polygonOffset: a casca já fica 0,8 cm+ por fora do corpo, e o offset fazia a roupa passar
  // por cima do colete, dos bolsos e da arma que estivessem perto
  const peca = (geo, m) => { const s = new T3.SkinnedMesh(geo, m); s.bind(esq, corpo.bindMatrix); s.castShadow = false; s.receiveShadow = false; s.frustumCulled = false; corpo.parent.add(s); pecas.push(s); return s; };
  // parte de cima: couro na jaqueta, malha no moletom, tecido liso na camiseta
  const corCima = v.roupa === 'colete' ? '#2b3036' : v.corRoupa;
  // couro menos espelhado: brilho fino demais pisca (aliasing de especular) com o boneco em movimento
  const rugCima = v.roupa === 'jaqueta' ? 0.68 : v.roupa === 'terno' ? 0.72 : 0.9;
  // na cintura a camisa fica por fora da calça (mais grossa ali): as duas cascas no mesmo lugar brigavam e a barra parecia rasgada
  peca(casca(corpo, 'cima' + v.roupa, ficaCima, (x, y) => grosso * (braco(Math.abs(x), y) ? 0.8 : 1) + 0.008 + (y < pelvis + 0.1 ? 0.012 : 0), 6), matPeca(corCima, rugCima, v.roupa === 'jaqueta' ? { normalScale: new T3.Vector2(0.15, 0.15) } : null));
  // calça e tênis
  const jeans = v.calca === 'jeans';
  peca(casca(corpo, 'baixo' + v.calca, ficaBaixo, v.calca === 'cargo' ? 0.022 : 0.016, 5), matPeca(v.corCalca, jeans ? 0.8 : 0.9, jeans ? { normalScale: new T3.Vector2(0.25, 0.25) } : null));
  peca(casca(corpo, 'pe', ficaPe, (x, y) => y < 0.03 ? 0.018 : 0.012), new T3.MeshStandardMaterial({ color: v.tenis, roughness: 0.55 }));
  // detalhes presos nos ossos (feitos na pose de T)
  const det = new T3.Group(), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new T3.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = false; det.add(o); return o; };
  const escuro = new T3.Color(corCima).multiplyScalar(0.7);
  const metal = mat('zipMetal', { color: 0xb8bcc4, roughness: 0.3, metalness: 0.9 });
  const pz = fem ? 0.095 : 0.11; // frente do peito
  if (v.roupa === 'jaqueta') {
    add(geo('gola', () => new T3.TorusGeometry(0.072, 0.018, 8, 24, Math.PI * 1.5)), matPeca(escuro, 0.5), 0, neck - 0.005, 0.0, Math.PI / 2, 0, Math.PI * 0.25 + Math.PI / 2);
    add(geo('ziper', () => new T3.BoxGeometry(0.008, 1, 0.006)), metal, 0, (neck + pelvis) / 2, pz + 0.02).scale.y = (neck - pelvis) * 0.92;
  } else if (v.roupa === 'moletom') {
    add(geo('capuz', () => new T3.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)), matPeca(corCima, 0.92), 0, neck - 0.02, -0.07, -1.9, 0, 0).scale.set(1, 0.7, 0.9);
    add(geo('bolsoCang', () => new T3.BoxGeometry(0.2, 0.09, 0.02)), matPeca(escuro, 0.92), 0, pelvis + 0.13, pz + 0.025);
    for (const s of [-1, 1]) add(geo('cordao', () => new T3.CylinderGeometry(0.004, 0.004, 0.12, 6)), mat('cordaoB', { color: 0xf1f5f9, roughness: 0.8 }), s * 0.03, neck - 0.08, pz + 0.03);
  } else if (v.roupa === 'colete') {
    const mv = matPeca(v.corRoupa, 0.8);
    add(geo('placaF', () => new T3.BoxGeometry(0.28, 0.3, 0.05)), mv, 0, pelvis + 0.32, pz + 0.035);
    add(geo('placaT', () => new T3.BoxGeometry(0.28, 0.32, 0.05)), mv, 0, pelvis + 0.32, -0.12);
    for (const x of [-0.09, 0, 0.09]) add(geo('bolsoColete', () => new T3.BoxGeometry(0.075, 0.09, 0.04)), matPeca(new T3.Color(v.corRoupa).multiplyScalar(0.8), 0.85), x, pelvis + 0.2, pz + 0.07);
  } else if (v.roupa === 'terno') {
    add(geo('gravata', () => new T3.BoxGeometry(0.035, 0.26, 0.008)), mat('gravataV', { color: 0x7f1d1d, roughness: 0.5 }), 0, neck - 0.17, pz + 0.025);
  }
  // cinto e bolsos da calça
  add(geo('cinto', () => new T3.CylinderGeometry(1, 1, 0.035, 24, 1, true)), mat('cintoC', { color: 0x1c1410, roughness: 0.45, side: T3.DoubleSide }), 0, pelvis + 0.03, 0.0).scale.set(fem ? 0.165 : 0.17, 1, fem ? 0.115 : 0.12);
  add(geo('fivela', () => new T3.BoxGeometry(0.045, 0.032, 0.01)), metal, 0, pelvis + 0.03, (fem ? 0.115 : 0.12) + 0.004);
  prender(esq, 'spine_02', det);
  if (v.calca === 'cargo') for (const [s, osso] of [[1, 'thigh_l'], [-1, 'thigh_r']]) {
    const i = esq.bones.findIndex(bn => bn.name === osso); if (i < 0) continue;
    const pt = new T3.Vector3().setFromMatrixPosition(esq.boneInverses[i].clone().invert());
    const bolso = new T3.Mesh(geo('bolsoCargo', () => new T3.BoxGeometry(0.03, 0.11, 0.1)), matPeca(new T3.Color(v.corCalca).multiplyScalar(0.85), 0.9));
    bolso.position.set(pt.x + s * 0.085, pt.y - 0.2, pt.z + 0.0); bolso.castShadow = true; prender(esq, osso, bolso);
  }
  return pecas;
}
// prende um objeto (feito na pose de T, em metros do modelo) num osso
function prender(esq, nome, obj) {
  const i = esq.bones.findIndex(b => b.name === nome); if (i < 0) return;
  const h = new T3.Group(); h.matrixAutoUpdate = false; h.matrix.copy(esq.boneInverses[i]);
  esq.bones[i].add(h); h.add(obj); return h;
}
function acessorios(v, esq, b, team) {
  const hy = b.y.head, g = new T3.Group(), add = (geom, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new T3.Mesh(geom, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  const topo = hy + b.cabeca, cz = 0.02;
  const mChap = mat('chap' + v.corChapeu, { color: v.corChapeu, roughness: 0.85 });
  const R = b.raio;
  const chapeu = new T3.Group(); g.add(chapeu);
  const ch = (geom, m, x, y, z, sx, sy, sz) => { const o = add(geom, m, x, y, z, sx, sy, sz); g.remove(o); chapeu.add(o); return o; };
  if (v.chapeu === 'bone' || v.chapeu === 'boneTras') {
    const s = new T3.Group(); chapeu.add(s); s.position.set(0, topo - R * 0.55, cz); if (v.chapeu === 'boneTras') s.rotation.y = Math.PI;
    const c1 = new T3.Mesh(geo('boneR', () => new T3.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), mChap); c1.scale.set(R * 1.02, R * 0.85, R * 1.08); s.add(c1);
    const aba = new T3.Mesh(geo('abaR', () => new T3.CylinderGeometry(1, 1, 0.012, 20, 1, false, -Math.PI / 2, Math.PI)), mChap); aba.scale.set(R * 0.8, 1, R * 0.95); aba.position.set(0, 0.0, R * 0.85); aba.rotation.x = 0.12; s.add(aba);
  } else if (v.chapeu === 'touca') ch(geo('toucaR', () => new T3.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)), mChap, 0, topo - R * 0.62, cz, R * 1.05, R * 1.05, R * 1.1);
  else if (v.chapeu === 'bandana') ch(geo('bandR', () => new T3.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42)), mChap, 0, topo - R * 0.5, cz, R * 1.03, R * 0.9, R * 1.08);
  else if (v.chapeu === 'chapeu') { ch(geo('copaR', () => new T3.CylinderGeometry(0.85, 1, 1, 22)), mChap, 0, topo - 0.01, cz, R * 0.95, 0.11, R * 0.95); ch(geo('abaChR', () => new T3.CylinderGeometry(1, 1, 0.012, 26)), mChap, 0, topo - 0.065, cz, R * 1.75, 1, R * 1.75); }
  if (v.acessorio === 'oculos' || v.acessorio === 'oculosSol') {
    const lente = v.acessorio === 'oculosSol' ? mat('lenteEsc', { color: 0x0a0a0a, roughness: 0.05, metalness: 0.6 }) : mat('lenteClara', { color: 0xbfd7ea, roughness: 0.05, transparent: true, opacity: 0.35 });
    const arm = mat('armacao', { color: 0x111111, roughness: 0.4 });
    for (const s of [-1, 1]) { add(geo('lenteR', () => new T3.CylinderGeometry(0.024, 0.024, 0.005, 16)), lente, 0.033 * s, b.y.olho, b.z.olho + 0.012).rotation.x = Math.PI / 2; add(geo('haste', () => new T3.BoxGeometry(0.004, 0.006, 0.1)), arm, 0.072 * s, b.y.olho + 0.004, b.z.olho - 0.045); }
    add(geo('ponteR', () => new T3.BoxGeometry(0.11, 0.006, 0.006)), arm, 0, b.y.olho + 0.016, b.z.olho + 0.014);
  }
  if (v.acessorio === 'mascara') add(geo('mascR', () => new T3.SphereGeometry(1, 16, 10, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.45, Math.PI * 0.4)), mat('mascaraB', { color: 0xe8f1f5, roughness: 0.8, side: T3.DoubleSide }), 0, b.y.olho - 0.035, b.z.olho - 0.07, R * 0.9, R * 0.9, R * 0.95);
  if (v.acessorio === 'bandanaRosto') add(geo('bandRostoR', () => new T3.SphereGeometry(1, 18, 10, -Math.PI * 0.6, Math.PI * 1.2, Math.PI * 0.5, Math.PI * 0.4)), mChap, 0, b.y.olho - 0.02, b.z.olho - 0.075, R * 0.92, R * 0.95, R * 1.0);
  if (v.acessorio === 'balaclava') add(geo('balaR', () => new T3.SphereGeometry(1, 22, 16)), mat('balaclava', { color: 0x141414, roughness: 0.95 }), 0, hy + b.cabeca * 0.45, cz - 0.01, R * 1.04, b.cabeca * 0.62, R * 1.12);
  if (v.acessorio === 'corrente') { const o = add(geo('correnteR', () => new T3.TorusGeometry(0.09, 0.008, 6, 24)), mat('ouro', { color: 0xd4a017, roughness: 0.25, metalness: 1 }), 0, b.y.neck - 0.05, 0.03); o.rotation.x = Math.PI / 2.4; }
  // capacete do jogo: casco largo o bastante para cobrir o cabelo (o antigo era do tamanho da cabeça e o
  // cabelo atravessava), aba de borracha em volta
  const capMil = new T3.Group(); g.add(capMil); capMil.visible = false;
  {
    const mCap = mat('capMil2', { color: 0x46523d, roughness: 0.78, metalness: 0.05 }), mBorda = mat('capBorda', { color: 0x23271f, roughness: 0.9 });
    const rx = R * 1.32, rz = R * 1.42, ry = b.cabeca * 0.8, cy = hy + b.cabeca * 0.42, zc = cz - 0.01, CORTE = 0.56;
    const casco = new T3.Mesh(geo('capCasco', () => new T3.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * CORTE)), mCap);
    casco.scale.set(rx, ry, rz); casco.position.set(0, cy, zc); capMil.add(casco);
    const yb = cy + Math.cos(Math.PI * CORTE) * ry, rb = Math.sin(Math.PI * CORTE);
    const borda = new T3.Mesh(geo('capAba', () => new T3.TorusGeometry(1, 0.07, 6, 32)), mBorda);
    borda.rotation.x = Math.PI / 2; borda.scale.set(rx * rb * 1.01, rz * rb * 1.01, 0.12); borda.position.set(0, yb, zc); capMil.add(borda);
    capMil.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  prender(esq, 'Head', g);
  if (team >= 0) for (const s of [-1, 1]) { const ba = new T3.Mesh(geo('bracR', () => new T3.CylinderGeometry(0.058, 0.058, 0.05, 12)), mat('bracadeira' + team, { color: team ? 0xef4444 : 0x3b82f6, emissive: team ? 0x7f1d1d : 0x1e3a8a, emissiveIntensity: 0.6 })); ba.rotation.z = Math.PI / 2; ba.position.set(s * (b.x.upper + 0.12), b.y.ombro, -0.06); const hh = prender(esq, s > 0 ? 'upperarm_l' : 'upperarm_r', ba); }
  return { capMil, chapeu };
}
// ---------- colete e mochila do jogo ----------
// medidas reais do tronco (pose de T): onde fica a frente, as costas, a lateral e o topo do ombro em cada altura.
// Com isso colete e mochila encostam por FORA da roupa em vez de afundar no corpo
const cacheTronco = {};
function medirTronco(corpo, neck) {
  const k = corpo.geometry.uuid; if (cacheTronco[k]) return cacheTronco[k];
  const pos = corpo.geometry.attributes.position, N = 120, P = 0.02; // faixas de 2 cm
  const fr = new Float32Array(N).fill(-9), co = new Float32Array(N).fill(9), la = new Float32Array(N).fill(0);
  let ombroTopo = -9;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), f = Math.floor(y / P); if (f < 0 || f >= N) continue;
    const ax = Math.abs(x);
    if (ax < 0.07) { if (z > fr[f]) fr[f] = z; if (z < co[f]) co[f] = z; }
    if (Math.abs(z) < 0.06 && ax > la[f] && ax < 0.24) la[f] = ax;
    // topo do ombro: fora do pescoço e abaixo dele (senão pega a cabeça)
    if (ax > 0.09 && ax < 0.14 && Math.abs(z) < 0.07 && y < neck - 0.01 && y > ombroTopo) ombroTopo = y;
  }
  const amostra = (arr, y, vazio) => { const f = Math.max(0, Math.min(N - 1, Math.floor(y / P))); for (let d = 0; d < 6; d++) { for (const g of [f - d, f + d]) if (g >= 0 && g < N && arr[g] !== vazio) return arr[g]; } return 0; };
  return (cacheTronco[k] = { frente: y => amostra(fr, y, -9), costas: y => amostra(co, y, 9), lado: y => amostra(la, y, 0), ombroTopo });
}
// caixa com cantos arredondados (mochila, bolsos) a partir de uma caixa subdividida
function caixaRedonda(w, h, d, r) {
  const g = new T3.BoxGeometry(w, h, d, 6, 6, 4), p = g.attributes.position, v = new T3.Vector3(), c = new T3.Vector3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
    v.sub(c); if (v.lengthSq() > 1e-10) v.setLength(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
function equipamento(corpo, esq, v, b) {
  const neck = b.y.neck, pelvis = b.y.pelvis, up = b.x.upper, tr = medirTronco(corpo, neck);
  const braco = (ax, y) => ax > up * 0.9 && y > neck - 0.26;
  // grossura da roupa de cima (casca do vestir), para tudo ficar por fora dela
  const tCima = ({ jaqueta: 0.022, moletom: 0.024, colete: 0.02, terno: 0.016, camiseta: 0.009, regata: 0.008 }[v.roupa] || 0.012) + 0.008;
  const tCol = tCima + 0.032; // colete: ~3 cm por fora da roupa
  // colete à prova de balas: casca do próprio corpo (mexe junto, sem atravessar), só no tronco, bem alisada
  const ficaColete = (x, y) => !braco(Math.abs(x), y) && y > pelvis + 0.03 && y < neck - 0.01 && Math.abs(x) < up * 0.95;
  const mCol = matPeca('#3b4233', 0.85), cas = new T3.SkinnedMesh(casca(corpo, 'colete' + v.roupa, ficaColete, tCol, 3), mCol);
  cas.bind(esq, corpo.bindMatrix); cas.castShadow = true; cas.frustumCulled = false; cas.visible = false; corpo.parent.add(cas);
  // bolsos de carregador na frente e placa de identificação
  const det = new T3.Group(); det.visible = false;
  const yb = pelvis + 0.2, zF = tr.frente(yb) + tCol;
  const mBolso = matPeca('#2f3529', 0.88);
  for (const x of [-0.085, 0, 0.085]) { const o = new T3.Mesh(geo('bolsoCol', () => caixaRedonda(0.075, 0.1, 0.045, 0.012)), mBolso); o.position.set(x, yb, zF + 0.018); o.castShadow = true; det.add(o); }
  const yp = neck - 0.13, pl = new T3.Mesh(geo('placaCol', () => caixaRedonda(0.12, 0.05, 0.012, 0.004)), mat('placaCol', { color: 0x1d2119, roughness: 0.7 }));
  pl.position.set(0, yp, tr.frente(yp) + tCol + 0.004); det.add(pl);
  prender(esq, 'spine_02', det);
  const colete = { get visible() { return cas.visible; }, set visible(x) { cas.visible = x; det.visible = x; } };
  // mochila (com dinheiro): corpo, bolso da frente, tampa, zíper, alças em curva por cima do ombro
  const saco = new T3.Group(); saco.visible = false;
  const mLona = matPeca('#4a3f2c', 0.92), mEsc = matPeca('#2e271b', 0.9), metal = mat('zipMetal', { color: 0xb8bcc4, roughness: 0.3, metalness: 0.9 });
  const W = 0.3, H = 0.36, D = 0.13, yc = neck - 0.25;
  const zCostas = y => tr.costas(y) - tCima; // costas da roupa
  const mochila = new T3.Group(); saco.add(mochila);
  const zc = zCostas(yc) - D / 2 - 0.006;
  const parte = (g, m, x, y, z) => { const o = new T3.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; mochila.add(o); return o; };
  parte(geo('mochCorpo', () => caixaRedonda(W, H, D, 0.045)), mLona, 0, yc, zc);
  parte(geo('mochBolso', () => caixaRedonda(W * 0.72, H * 0.42, 0.05, 0.02)), mEsc, 0, yc - H * 0.18, zc - D / 2 - 0.012);
  parte(geo('mochTampa', () => caixaRedonda(W * 0.94, 0.05, D * 0.9, 0.02)), mEsc, 0, yc + H / 2 - 0.01, zc - 0.01);
  parte(geo('mochZip', () => new T3.BoxGeometry(W * 0.62, 0.006, 0.004)), metal, 0, yc - H * 0.06, zc - D / 2 - 0.038);
  // maço de notas aparecendo pela tampa
  const nota = parte(geo('mochNota', () => new T3.BoxGeometry(0.13, 0.05, 0.06)), mat('notaDin', { color: 0x5f8f4a, roughness: 0.8 }), 0.04, yc + H / 2 + 0.02, zc + 0.01); nota.rotation.z = 0.12;
  parte(geo('mochCinta', () => new T3.BoxGeometry(0.02, 0.052, 0.062)), mat('cintaDin', { color: 0xe8dcb0, roughness: 0.7 }), 0.04, yc + H / 2 + 0.02, zc + 0.01).rotation.z = 0.12;
  // alças: do topo da mochila, por cima do ombro, descendo pela frente e voltando por baixo do braço.
  // Duas versões (sem e com colete), para a alça nunca entrar no colete
  const alcas = folga => {
    const g = new T3.Group(), m = mEsc;
    for (const s of [-1, 1]) {
      const yTop = tr.ombroTopo + tCima + folga + 0.016, yF = tr.ombroTopo - 0.1, yBaixo = yc - H * 0.38;
      const pts = [
        new T3.Vector3(s * 0.075, yc + H * 0.36, zCostas(yc + H * 0.36) - folga - 0.004),
        new T3.Vector3(s * 0.085, yTop - 0.03, zCostas(yTop - 0.05) - folga - 0.004),
        new T3.Vector3(s * 0.095, yTop, (tr.frente(yTop - 0.04) + tr.costas(yTop - 0.04)) / 2),
        new T3.Vector3(s * 0.1, yF, tr.frente(yF) + tCima + folga + 0.006),
        new T3.Vector3(s * 0.12, yF - 0.12, tr.frente(yF - 0.12) + tCima + folga + 0.006),
        new T3.Vector3(s * (tr.lado(yBaixo + 0.04) + tCima + folga + 0.008), yBaixo + 0.04, 0),
        new T3.Vector3(s * 0.12, yBaixo, zCostas(yBaixo) - folga - 0.01),
      ];
      const tubo = new T3.TubeGeometry(new T3.CatmullRomCurve3(pts), 40, 0.011, 6, false);
      const o = new T3.Mesh(tubo, m); o.castShadow = true; g.add(o);
    }
    saco.add(g); return g;
  };
  const alcaSem = alcas(0), alcaCom = alcas(tCol - tCima);
  saco.userData = { mochila, alcaSem, alcaCom, dz: tCol - tCima };
  prender(esq, 'spine_02', saco);
  return { colete, saco };
}
// por cima do colete a mochila vai um pouco para trás e usa as alças compridas
function ajustarMochila(b) {
  const u = b.saco && b.saco.userData; if (!u || !u.mochila || !b.saco.visible) return;
  const com = b.colete.visible; if (u.com === com) return; u.com = com;
  u.mochila.position.z = com ? -u.dz : 0; u.alcaSem.visible = !com; u.alcaCom.visible = com;
}

M3.criarBoneco = function (id, team, cls, look) {
  if (!pronto) { const b = procedural.criar(id, team, cls, look); b.real = false; return b; }
  const v = Object.assign(S.visualPadrao(), look && typeof look === 'object' ? look : S.visualAleatorio(id * 31 + 7));
  const fem = v.corpo === 'feminino', B = base[fem ? 'feminino' : 'masculino'];
  const modelo = clonarComEsqueleto(B.cena);
  let corpo = null, esq = null;
  modelo.traverse(o => { if (o.isSkinnedMesh && /Superhero/.test(o.material.name)) { corpo = o; esq = o.skeleton; } if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  if (!corpo) { modelo.traverse(o => { if (o.isSkinnedMesh && !corpo) { corpo = o; esq = o.skeleton; } }); }
  // medidas do corpo na pose de T
  const p = n => { const i = esq.bones.findIndex(b => b.name === n); const m = esq.boneInverses[i].clone().invert(); return new T3.Vector3().setFromMatrixPosition(m); };
  const med = { y: { neck: p('neck_01').y, pelvis: p('pelvis').y, calf: p('calf_l').y, foot: p('foot_l').y, head: p('Head').y, ombro: p('upperarm_l').y }, x: { upper: p('upperarm_l').x, lower: p('lowerarm_l').x, hand: p('hand_l').x }, z: {} };
  med.cabeca = fem ? 0.22 : 0.21; med.raio = fem ? 0.105 : 0.11;
  med.y.olho = med.y.head + (fem ? 0.105 : 0.11); med.z.olho = fem ? 0.075 : 0.085;
  corpo.material = materialRoupa(corpo.material, v, Object.assign({ pele: B.pele }, med));
  try { vestir(corpo, esq, v, med, fem); } catch (e) { console.warn('roupa', e); }
  // cabelo, barba e sobrancelha na cor escolhida
  const corCab = new T3.Color(v.corCabelo).multiplyScalar(2.2);
  modelo.traverse(o => { if (o.isMesh && o !== corpo && /Hair/.test(o.material.name)) { o.material = o.material.clone(); o.material.color.copy(corCab); } });
  const hairs = [];
  if (v.acessorio !== 'balaclava') {
    let nh = CABELOS[v.cabelo]; if (nh === 'Hair_Buzzed' && fem) nh = 'Hair_BuzzedFemale';
    if (nh && base[nh] && !(v.chapeu === 'chapeu' && nh === 'Hair_Buns')) hairs.push(base[nh]);
    if (v.barba === 'cheia' && !fem && base.Hair_Beard) hairs.push(base.Hair_Beard);
  }
  const coque = [];
  for (const h of hairs) { const o = h.clone(true); if (h === base.Hair_Buns) coque.push(o); o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.copy(corCab); m.castShadow = true; } }); prender(esq, 'Head', o); }
  const ac = acessorios(v, esq, med, team);
  const eq = equipamento(corpo, esq, v, med);
  // recorte pela câmera (frustum culling): antes todo boneco era desenhado e animado na GPU sempre, até fora da
  // tela e no mapa de sombra. A esfera vem do corpo em pose de T (braços abertos) com folga para as animações
  corpo.geometry.boundingSphere || corpo.geometry.computeBoundingSphere();
  const esfCorpo = corpo.geometry.boundingSphere.clone(); esfCorpo.radius *= 1.3;
  modelo.traverse(o => {
    if (!o.isSkinnedMesh) return;
    if (o === corpo || o.bindMatrix.equals(corpo.bindMatrix)) o.boundingSphere = esfCorpo.clone();
    else { o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); o.boundingSphere = o.geometry.boundingSphere.clone(); o.boundingSphere.radius *= 1.3; }
    o.frustumCulled = true;
  });
  const raiz = new T3.Group(), giro = new T3.Group(); raiz.add(giro); giro.add(modelo);
  const hit = new T3.Mesh(geo('hit', () => new T3.CylinderGeometry(0.45, 0.45, 1.85, 8)), new T3.MeshBasicMaterial({ visible: false })); hit.position.y = 0.92; raiz.add(hit);
  const mixer = new T3.AnimationMixer(modelo), acts = {};
  const ac1 = (nome, k, sup, once) => { const c = clips[nome]; if (!c) return; const a = mixer.clipAction(sup === undefined ? c : filtrar(c, sup)); a.enabled = true; a.setEffectiveWeight(0); if (once) { a.setLoop(T3.LoopOnce); a.clampWhenFinished = true; } a.play(); acts[k] = a; a.alvo = 0; };
  const LOC = { idle: 'Idle_Loop', walk: 'Walk_Loop', jog: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', cIdle: 'Crouch_Idle_Loop', cWalk: 'Crouch_Fwd_Loop', jump: 'Jump_Loop', drive: 'Driving_Loop', sit: 'Sitting_Idle_Loop' };
  for (const [k, n] of Object.entries(LOC)) { ac1(n, k); ac1(n, k + '_low', false); }
  ac1('Pistol_Idle_Loop', 'hold', true); ac1('Pistol_Aim_Neutral', 'aimN', true); ac1('Pistol_Aim_Up', 'aimU', true); ac1('Pistol_Aim_Down', 'aimD', true);
  ac1('Pistol_Reload', 'reload', true); ac1('Interact', 'cura', true);
  ac1('Death01', 'morte', undefined, true); ac1('Pistol_Shoot', 'tiro', true, true);
  ac1('Idle_Talking_Loop', 'conversa'); ac1('Dance_Loop', 'danca');
  // caído esperando socorro: corpo deitado de bruços + braçada/perna do nado = rastejando no chão
  ac1('Swim_Fwd_Loop', 'rasteja'); ac1('Swim_Idle_Loop', 'rastejaP');
  const mao = esq.bones.find(b => b.name === 'hand_r');
  const holder = prender(esq, 'hand_r', new T3.Group());
  const b = { raiz, giro, modelo, mixer, acts, esq, hit, med, holder, maoGrupo: holder.children[0], item: null, itemK: '', queda: 0, ultTiro: -9, team, cls, real: true, passo: 0, fase: 0, x: 0, z: 0, vx: 0, vz: 0, giroV: 0, up: 0, lookKey: JSON.stringify(v), mortoAnim: false, ...ac, ...eq, coque };
  return b;
};
// arma na mão: na pose de T a mão direita aponta para -x
M3.armaAjuste = { x: 0.07, y: -0.015, z: -0.03 };
function trocarItemReal(b, k) {
  if (b.itemK === k) return;
  if (b.item) b.maoGrupo.remove(b.item.userData.piv);
  b.itemK = k; b.item = k ? M3.criarItemMao(k) : null;
  if (b.item) {
    const A = M3.armaAjuste;
    const piv = new T3.Group(); piv.position.set(-(b.med.x.hand + A.x), b.med.y.ombro + A.y, A.z); piv.quaternion.set(0.5, -0.5, -0.5, 0.5);
    piv.add(b.item); b.maoGrupo.add(piv); b.item.userData.piv = piv;
  }
}
const lerp = (a, c, t) => a + (c - a) * t;
function pesos(b, alvos, dt) {
  for (const [k, a] of Object.entries(b.acts)) { const alvo = alvos[k] || 0; a.peso = lerp(a.peso || 0, alvo, Math.min(1, dt * 10)); a.setEffectiveWeight(a.peso); }
}
M3.animarBoneco = function (b, p, dt, agora, ehEu, alturaChao) {
  if (!b.real) return procedural.animar(b, p, dt, agora, ehEu, alturaChao);
  const x = p.x * S.ESC, z = p.y * S.ESC, y = (p.z || 0) * S.ESC + (alturaChao || 0) + (J.altM ? J.altM(p.x, p.y) : 0);
  if (b.x === 0 && b.z === 0) { b.x = x; b.z = z; }
  const vx = (x - b.x) / Math.max(dt, 1e-3), vz = (z - b.z) / Math.max(dt, 1e-3);
  if (p.vpx !== undefined) { b.vx = p.vpx * S.ESC; b.vz = p.vpy * S.ESC; } else { b.vx = lerp(b.vx, vx, Math.min(1, dt * 10)); b.vz = lerp(b.vz, vz, Math.min(1, dt * 10)); }
  b.x = x; b.z = z;
  // morte: o corpo é jogado ~0,7 m para trás enquanto cai (antes ficava preso no lugar)
  if (!p.vivo) { b.tMorte = (b.tMorte || 0) + dt; const k = 0.7 * Math.sqrt(Math.min(1, b.tMorte / 0.55)) * (b.deitado0 ? 0.2 : 1); b.raiz.position.set(x - Math.cos(p.ang) * k, y, z - Math.sin(p.ang) * k); }
  else { b.tMorte = 0; b.deitado0 = (b.deita || 0) > 0.5; b.raiz.position.set(x, y, z); }
  const fl = p.fl || 0, caidoE = fl & 128, presoE = fl & 256, celaE = fl & 512, escoltadoE = fl & 1024, agach = fl & 1, correndo = fl & 2, ads = fl & 4, recarregando = fl & 8, curando = fl & 16, noChao = (fl & 32) || !p.z;
  b.capMil.visible = !!(fl & 64); b.chapeu.visible = !(fl & 64); b.colete.visible = p.colete > 0;
  if (b.coque) for (const o of b.coque) o.visible = !(fl & 64); // coque atravessaria o casco
  b.saco.visible = p.cash >= 250;
  ajustarMochila(b);
  const sentado = !!p.carro, motorista = sentado && p.motorista;
  const vel = sentado ? 0 : Math.hypot(b.vx, b.vz);
  const fw = b.vx * Math.cos(p.ang) + b.vz * Math.sin(p.ang), st = -b.vx * Math.sin(p.ang) + b.vz * Math.cos(p.ang);
  let giro = vel > 0.6 ? Math.atan2(st, Math.abs(fw)) * 0.7 : 0; giro = Math.max(-0.9, Math.min(0.9, giro));
  b.giroV = lerp(b.giroV, giro, Math.min(1, dt * 8));
  b.raiz.rotation.y = Math.PI / 2 - p.ang; b.giro.rotation.y = -b.giroV;
  const comArma = !!S.ARMAS[p.item], atirando = agora - b.ultTiro < 1.0;
  // locomoção
  let loc = 'idle', esc = 1;
  const rastejando = p.vivo && caidoE && !sentado;
  if (!p.vivo || caidoE) loc = null;
  else if (presoE && !escoltadoE && !sentado) loc = 'cIdle'; // na cela anda normal (sem arma na mão)
  else if (sentado) loc = motorista ? 'drive' : 'sit';
  else if (!noChao) loc = 'jump';
  else if (agach) { loc = vel > 0.5 ? 'cWalk' : 'cIdle'; esc = Math.max(0.6, vel / 2.6); }
  else if (vel > 7.0) { loc = 'sprint'; esc = vel / 8.2; }
  else if (vel > 3.4) { loc = 'jog'; esc = vel / 5.4; }
  else if (vel > 0.4) { loc = 'walk'; esc = vel / 1.9; }
  const tras = fw < -0.4 && vel > 0.4 ? -1 : 1;
  // parte de cima: segurando arma, mirando, recarregando, curando
  let up = 0; const alvos = {};
  if (p.vivo && !caidoE && !presoE && !celaE && !motorista && loc !== 'sprint') {
    if (curando) { up = 1; alvos.cura = 1; }
    else if (comArma && recarregando) { up = 1; alvos.reload = 1; }
    else if (comArma && (ads || atirando)) {
      // medido no modelo: o cano fica a 10° + 98° x peso da mira (cima/baixo). Antes 34° de mira viravam 66°
      // de cano (o boneco apontava para o céu/chão); agora o cano aponta para onde a mira está
      up = 1; const pt = Math.max(-1, Math.min(1, ((p.pitch || 0) * 57.3 - 10) / 98));
      alvos.aimU = Math.max(0, pt); alvos.aimD = Math.max(0, -pt); alvos.aimN = 1 - Math.abs(pt);
    } else if (comArma) { up = 1; alvos.hold = 1; }
  }
  if (loc) { alvos[loc] = up ? 0 : 1; alvos[loc + '_low'] = up ? 1 : 0; }
  if (rastejando && b.acts.rasteja) {
    // anda devagar de bruços: braçadas mais rápidas quando se mexe, respiração parada quando não
    // parado: a mesma braçada deitada, bem lenta (o "nado parado" do modelo é em pé e ficava enterrado no chão)
    alvos.rasteja = 1; b.acts.rasteja.timeScale = vel > 0.25 ? Math.max(0.45, Math.min(1.2, vel / 1.1)) : 0.12;
  } else if (!p.vivo || caidoE) alvos.morte = 1;
  // a animação de nado já vem deitada (quadril a -8 cm): sobe o boneco para o peito encostar no chão
  b.deita = lerp(b.deita || 0, rastejando ? 1 : 0, Math.min(1, dt * 6));
  b.giro.position.y = b.deita * 0.2;
  if (rastejando) { b.giroV = 0; b.giro.rotation.y = 0; }
  if (alvos.tiro === undefined && b.acts.tiro) alvos.tiro = b.tiroPeso || 0;
  b.tiroPeso = Math.max(0, (b.tiroPeso || 0) - dt * 4);
  pesos(b, alvos, dt);
  for (const k of ['walk', 'jog', 'sprint', 'cWalk']) for (const s of ['', '_low']) { const a = b.acts[k + s]; if (a) a.timeScale = (k === loc ? esc : 1) * tras; }
  const noChaoMorto = !p.vivo || (caidoE && !rastejando);
  if (noChaoMorto && !b.mortoAnim) {
    b.mortoAnim = true;
    // morreu já caído no chão: pula o começo da queda (antes ele levantava e caía de novo)
    if (b.acts.morte) { b.acts.morte.reset().play(); if (b.deita > 0.5) { b.acts.morte.time = Math.max(0, b.acts.morte.getClip().duration - 0.45); b.acts.morte.peso = 1; } }
  }
  if (!noChaoMorto) b.mortoAnim = false;
  // longe da câmera a animação roda a 1/2 ou 1/4 dos quadros (somando o tempo, então a velocidade não muda)
  let passoAnim = 1; const cam = window.W3 && W3.camera;
  if (cam && !ehEu) { const d2 = (x - cam.position.x) ** 2 + (z - cam.position.z) ** 2; passoAnim = d2 > 3600 ? 4 : d2 > 900 ? 2 : 1; }
  b.mixDt = (b.mixDt || 0) + dt; b.mixN = ((b.mixN || 0) + 1) % passoAnim;
  if (b.mixN === 0) { b.mixer.update(b.mixDt); b.mixDt = 0; }
  b.queda = p.vivo ? 0 : Math.min(1, b.queda + dt * 1.2);
  trocarItemReal(b, (p.vivo && !caidoE && !presoE && !celaE && !motorista && !curando) ? (p.item || '') : '');
  if (ehEu && vel > 0.5 && noChao && !sentado) { b.fase += vel * dt / (loc === 'sprint' ? 1.55 : loc === 'jog' ? 1.3 : 0.75); const passo = Math.floor(b.fase); if (passo !== b.passo) { b.passo = passo; J.som && J.som('passo', agach ? 0.25 : loc === 'sprint' ? 1.15 : loc === 'jog' ? 0.95 : 0.7, window.AU ? AU.superficie(p.x, p.y) : ''); } }
};
// coice: em rajada a animação recomeçava a cada tiro (0,1 s) e os braços tremiam; agora só recomeça depois do
// trancão inicial, e mais leve nas armas automáticas
M3.disparou = function (b, auto) { if (!b || !b.real || !b.acts.tiro) return; const a = b.acts.tiro; if (!a.isRunning() || a.time > 0.16) a.reset().play(); b.tiroPeso = auto ? 0.55 : 0.9; };
M3.trocarItem = function (b, k) { if (b.real) trocarItemReal(b, k); else if (procedural.trocar) procedural.trocar(b, k); };
M3.poseLobby = function (b, t, fase, dt, anim) {
  if (!b.real) return procedural.pose(b, t, fase);
  const alvos = { [anim || 'idle']: 1 }; pesos(b, alvos, dt || 0.016);
  b.mixer.update(dt || 0.016);
};
M3.carregarPersonagens();
})();
