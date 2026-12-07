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
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    base[k] = { cena: g.scene, pele: tex(pele, true) };
  });
  const cabelo = n => loader.loadAsync(DIR + 'cabelos/' + n + '.gltf').then(g => { base[n] = g.scene; }).catch(() => {});
  M3._carga = Promise.all([
    corpo('masculino', 'Superhero_Male_FullBody.gltf', 'T_Superhero_Male_Ligh.jpg'),
    corpo('feminino', 'Superhero_Female_FullBody.gltf', 'T_Superhero_Female_Light_BaseColor.jpg'),
    ...['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_BuzzedFemale', 'Hair_Long', 'Hair_Buns', 'Hair_Beard'].map(cabelo),
    loader.loadAsync(DIR + 'animacoes.glb').then(g => { clips = {}; for (const c of g.animations) clips[c.name] = c; }),
    ...['masculino', 'feminino'].map(k => loader.loadAsync('modelos/equip/equip_' + k + '.glb?v=2').then(g => { base['equip_' + k] = g.scene; }).catch(e => console.warn('peças do Blender não carregaram', e))),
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
        float trama = 0.9 + 0.1 * hsh(floor(vRest * 400.0));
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
          if (uBermuda < 0.5 || y > calf + 0.1) corPano = uCalca * (uJeans > 0.5 ? (0.9 + 0.12 * sin((vRest.x + vRest.y) * 900.0)) : 1.0);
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
// ---------- peças modeladas no Blender (blender/equip.py): colete e capacete nível 1-3 e as 4 calças ----------
// vêm na pose de T, no mesmo espaço do corpo; os pesos do esqueleto são copiados dos vértices do corpo mais próximos
const cacheSkin = {};
const FILTRO_OSSO = {
  tronco: /^(pelvis|spine_0[123]|neck_01)$/,
  ombro: /^(upperarm_|clavicle_)/,
  perna: /^(pelvis|spine_01|thigh_|calf_|foot_)/,
  pe: /^(foot_|ball_|calf_)/,
};
function partesEquip(fem, nome) {
  const cena = base['equip_' + (fem ? 'feminino' : 'masculino')]; if (!cena) return null;
  const o = cena.getObjectByName(nome); if (!o) return null;
  const partes = []; o.updateMatrixWorld(true);
  o.traverse(m => { if (m.isMesh) partes.push(m); });
  return partes.length ? partes : null;
}
function skinar(geo0, corpo, esq, filtro) {
  const k = corpo.geometry.uuid + geo0.uuid;
  if (cacheSkin[k]) return cacheSkin[k];
  const gb = corpo.geometry, bp = gb.attributes.position, si = gb.attributes.skinIndex, sw = gb.attributes.skinWeight;
  // vértices do corpo que valem para cada filtro (pelo osso que mais manda neles), num grid de 4 cm
  const C = 0.04, grids = {};
  const grade = nomeF => {
    if (grids[nomeF]) return grids[nomeF];
    const re = FILTRO_OSSO[nomeF], g = new Map();
    for (let i = 0; i < bp.count; i++) {
      let mx = 0, bi = 0; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > mx) { mx = w; bi = si.getComponent(i, c); } }
      const bn = esq.bones[bi]; if (!bn || !re.test(bn.name)) continue;
      const ch = Math.floor(bp.getX(i) / C) + ',' + Math.floor(bp.getY(i) / C) + ',' + Math.floor(bp.getZ(i) / C);
      let l = g.get(ch); if (!l) g.set(ch, l = []); l.push(i);
    }
    return (grids[nomeF] = g);
  };
  const g = geo0.clone(), pos = g.attributes.position, n = pos.count;
  const ind = new Uint16Array(n * 4), pes = new Float32Array(n * 4);
  const melhor = [], acc = new Map();
  for (let v = 0; v < n; v++) {
    const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
    const gr = grade(filtro(x, y, z));
    const cx = Math.floor(x / C), cy = Math.floor(y / C), cz = Math.floor(z / C);
    melhor.length = 0;
    for (let r = 1; r <= 4 && melhor.length < 4; r++) {
      melhor.length = 0;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
        const l = gr.get((cx + a) + ',' + (cy + b) + ',' + (cz + c)); if (!l) continue;
        for (const i of l) { const d = (bp.getX(i) - x) ** 2 + (bp.getY(i) - y) ** 2 + (bp.getZ(i) - z) ** 2; melhor.push([d, i]); }
      }
    }
    melhor.sort((p, q) => p[0] - q[0]);
    acc.clear();
    const lim = Math.min(4, melhor.length);
    for (let q = 0; q < lim; q++) {
      const [d, i] = melhor[q], f = 1 / (Math.sqrt(d) + 0.01);
      for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > 0) { const b = si.getComponent(i, c); acc.set(b, (acc.get(b) || 0) + w * f); } }
    }
    const top = [...acc.entries()].sort((p, q) => q[1] - p[1]).slice(0, 4), soma = top.reduce((s, e) => s + e[1], 0) || 1;
    for (let c = 0; c < 4; c++) { ind[v * 4 + c] = top[c] ? top[c][0] : 0; pes[v * 4 + c] = top[c] ? top[c][1] / soma : (c === 0 && !top.length ? 1 : 0); }
  }
  g.setAttribute('skinIndex', new T3.Uint16BufferAttribute(ind, 4));
  g.setAttribute('skinWeight', new T3.Float32BufferAttribute(pes, 4));
  return (cacheSkin[k] = g);
}
// material da peça: tecido ganha a trama; a calça pega a cor escolhida no vestiário
const cacheMatEq = {};
function matEquip(m0, v) {
  const nome = m0.name || '';
  // cores do vestiário: calça (corCalca), camiseta (corRoupa) e tênis (tenis)
  const corV = { calca: 'calca', calcaDet: 'calca', camisa: 'roupa', camisaDet: 'roupa', tenis: 'tenis' }[nome];
  if (corV && v) {
    const cor = new T3.Color(corV === 'calca' ? v.corCalca : corV === 'roupa' ? v.corRoupa : v.tenis);
    if (/Det$/.test(nome)) cor.multiplyScalar(0.82);
    return corV === 'tenis' ? new T3.MeshStandardMaterial({ color: cor, roughness: 0.6 }) : matPeca(cor, 0.9);
  }
  if (cacheMatEq[nome]) return cacheMatEq[nome];
  const m = m0.clone();
  if (/^tec_/.test(nome)) { m.normalMap = tecidoNormal(); m.normalScale = new T3.Vector2(0.4, 0.4); }
  return (cacheMatEq[nome] = m);
}
let texTecido = null;
function tecidoNormal() {
  if (texTecido) return texTecido;
  // trama de tecido (relevo bem fino), serve para todas as peças
  const c = M3.tela2d(128, 128, (g, w, h) => { g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const s = ((x + y) / 4) % 2; g.fillStyle = s ? 'rgb(150,128,240)' : 'rgb(106,128,240)'; g.fillRect(x, y, 4, 2); g.fillStyle = s ? 'rgb(128,150,240)' : 'rgb(128,106,240)'; g.fillRect(x, y + 2, 4, 2); } });
  texTecido = new T3.CanvasTexture(c); texTecido.wrapS = texTecido.wrapT = T3.RepeatWrapping; texTecido.repeat.set(24, 24);
  return texTecido;
}
function matPeca(cor, rug, extra) { return new T3.MeshStandardMaterial(Object.assign({ color: cor, roughness: rug, metalness: 0, normalMap: tecidoNormal(), normalScale: new T3.Vector2(0.35, 0.35) }, extra || {})); }
function vestir(corpo, esq, v, b, fem) {
  const neck = b.y.neck, pelvis = b.y.pelvis, calf = b.y.calf, foot = b.y.foot, up = b.x.upper, hand = b.x.hand;
  const manga = { regata: 0, camiseta: 1, jaqueta: 2, moletom: 2, colete: 2, terno: 2 }[v.roupa] ?? 2;
  const braco = (ax, y) => ax > up * 0.9 && y > neck - 0.26;
  const limManga = manga === 0 ? 0 : manga === 1 ? up + 0.13 : hand - 0.015;
  const calcaB = partesEquip(fem, 'calca_' + v.calca); // calça modelada no Blender (a camisa termina no cinto)
  const ficaCima = (x, y, z) => { const ax = Math.abs(x); if (braco(ax, y)) return ax < limManga; if (v.roupa === 'regata' && y > neck - 0.13 && ax > 0.12) return false; return y > (calcaB ? pelvis + 0.035 : pelvis - 0.05) && y < neck + 0.015; };
  const ficaBaixo = (x, y) => { const ax = Math.abs(x); if (braco(ax, y)) return false; return y < pelvis + 0.06 && y > foot + 0.065 && (v.calca !== 'bermuda' || y > calf + 0.1); };
  const ficaPe = (x, y) => !braco(Math.abs(x), y) && y < foot + 0.075;
  const grosso = { jaqueta: 0.022, moletom: 0.024, colete: 0.02, terno: 0.016, camiseta: 0.009, regata: 0.008 }[v.roupa] || 0.012;
  const pecas = [];
  const peca = (geo, m) => { const s = new T3.SkinnedMesh(geo, m); s.bind(esq, corpo.bindMatrix); s.castShadow = false; s.receiveShadow = true; s.frustumCulled = false; corpo.parent.add(s); pecas.push(s); return s; };
  // parte de cima: couro na jaqueta, malha no moletom, tecido liso na camiseta
  const corCima = v.roupa === 'colete' ? '#2b3036' : v.corRoupa;
  const rugCima = v.roupa === 'jaqueta' ? 0.5 : v.roupa === 'terno' ? 0.65 : 0.9;
  const camisaB = v.roupa === 'camiseta' && partesEquip(fem, 'camiseta');
  const ombroX = b.x.upper - 0.01;
  if (camisaB) for (const m of camisaB) peca(skinar(m.geometry, corpo, esq, x => Math.abs(x) > ombroX ? 'ombro' : 'tronco'), matEquip(m.material, v));
  else peca(casca(corpo, 'cima' + v.roupa, ficaCima, (x, y) => grosso * (braco(Math.abs(x), y) ? 0.8 : 1) + 0.008, 6), matPeca(corCima, rugCima, v.roupa === 'jaqueta' ? { normalScale: new T3.Vector2(0.15, 0.15) } : null));
  // calça e tênis
  const jeans = v.calca === 'jeans';
  if (calcaB) for (const m of calcaB) peca(skinar(m.geometry, corpo, esq, () => 'perna'), matEquip(m.material, v));
  else peca(casca(corpo, 'baixo' + v.calca, ficaBaixo, v.calca === 'cargo' ? 0.022 : 0.016, 5), matPeca(v.corCalca, jeans ? 0.8 : 0.9, jeans ? { normalScale: new T3.Vector2(0.6, 0.6) } : null));
  const tenisB = partesEquip(fem, 'tenis');
  if (tenisB) for (const m of tenisB) peca(skinar(m.geometry, corpo, esq, () => 'pe'), matEquip(m.material, v));
  else peca(casca(corpo, 'pe', ficaPe, (x, y) => y < 0.03 ? 0.018 : 0.012), new T3.MeshStandardMaterial({ color: v.tenis, roughness: 0.55 }));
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
  // cinto e bolsos da calça (a calça do Blender já tem)
  if (!calcaB) add(geo('cinto', () => new T3.CylinderGeometry(1, 1, 0.035, 24, 1, true)), mat('cintoC', { color: 0x1c1410, roughness: 0.45, side: T3.DoubleSide }), 0, pelvis + 0.03, 0.0).scale.set(fem ? 0.165 : 0.17, 1, fem ? 0.115 : 0.12);
  if (!calcaB) add(geo('fivela', () => new T3.BoxGeometry(0.045, 0.032, 0.01)), metal, 0, pelvis + 0.03, (fem ? 0.115 : 0.12) + 0.004);
  prender(esq, 'spine_02', det);
  if (v.calca === 'cargo' && !calcaB) for (const [s, osso] of [[1, 'thigh_l'], [-1, 'thigh_r']]) {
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
function acessorios(v, esq, b, team, corpo, fem) {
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
  try { mascaraCofre(v, add, b, hy, cz, R); } catch (e) { console.warn('máscara', e); }
  // capacete do jogo
  const capMil = add(geo('capMilR', () => new T3.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), mat('capMil', { color: 0x44503c, roughness: 0.7 }), 0, topo - R * 0.6, cz - 0.005, R * 1.12, R * 1.0, R * 1.18);
  capMil.visible = false;
  // capacete modelado no Blender: um por nível, preso no osso da cabeça
  let capNiv = null;
  if (partesEquip(fem, 'capacete1')) {
    capMil.geometry = new T3.BufferGeometry(); capMil.scale.set(1, 1, 1); capMil.position.set(0, 0, 0);
    capNiv = [null];
    for (let n = 1; n <= 3; n++) {
      const gr = new T3.Group(); gr.visible = n === 1;
      for (const m of partesEquip(fem, 'capacete' + n)) { const o = new T3.Mesh(m.geometry, matEquip(m.material)); o.castShadow = true; gr.add(o); }
      capMil.add(gr); capNiv.push(gr);
    }
  }
  prender(esq, 'Head', g);
  // colete do jogo e saco de dinheiro no tronco
  const t = new T3.Group();
  const colete = new T3.Mesh(geo('coleteR', () => new T3.CylinderGeometry(1, 0.92, 1, 20)), mat('coleteBal', { map: M3.texTecido('#3a3f34'), roughness: 0.85 }));
  colete.scale.set(b.x.upper * 0.95, 0.42, 0.15); colete.position.set(0, b.y.pelvis + 0.36, 0.0); colete.castShadow = true; colete.visible = false; t.add(colete);
  // colete modelado no Blender: um por nível, com pesos do esqueleto (dobra com o tronco; ombreira acompanha o braço)
  let coleteB = null, coleteNiv = null;
  if (corpo && partesEquip(fem, 'colete1')) {
    coleteB = new T3.Group(); coleteB.visible = false; corpo.parent.add(coleteB); coleteNiv = [null];
    const ombroX = b.x.upper - 0.01;
    for (let n = 1; n <= 3; n++) {
      const gr = new T3.Group(); gr.visible = n === 1; coleteB.add(gr); coleteNiv.push(gr);
      for (const m of partesEquip(fem, 'colete' + n)) {
        const s = new T3.SkinnedMesh(skinar(m.geometry, corpo, esq, x => Math.abs(x) > ombroX ? 'ombro' : 'tronco'), matEquip(m.material));
        s.bind(esq, corpo.bindMatrix); s.castShadow = true; s.receiveShadow = true; s.frustumCulled = false; gr.add(s);
      }
    }
  }
  const saco = new T3.Mesh(geo('sacoR', () => new T3.SphereGeometry(0.17, 16, 12)), mat('saco', { color: 0x7a5a2a, roughness: 0.95 })); saco.position.set(0, b.y.pelvis + 0.35, -0.22); saco.castShadow = true; saco.visible = false; t.add(saco);
  if (team >= 0) for (const s of [-1, 1]) { const ba = new T3.Mesh(geo('bracR', () => new T3.CylinderGeometry(0.058, 0.058, 0.05, 12)), mat('bracadeira' + team, { color: team ? 0xef4444 : 0x3b82f6, emissive: team ? 0x7f1d1d : 0x1e3a8a, emissiveIntensity: 0.6 })); ba.rotation.z = Math.PI / 2; ba.position.set(s * (b.x.upper + 0.12), b.y.ombro, -0.06); const hh = prender(esq, s > 0 ? 'upperarm_l' : 'upperarm_r', ba); }
  try { mochilaCofre(v, t, b); } catch (e) { console.warn('mochila', e); }
  prender(esq, 'spine_02', t);
  // mochila do jogo (nível 1-3), modelada no Blender, nas costas
  let mochilaB = null, mochilaNiv = null;
  if (corpo && partesEquip(fem, 'mochila1')) {
    mochilaB = new T3.Group(); mochilaB.visible = false; corpo.parent.add(mochilaB); mochilaNiv = [null];
    for (let n = 1; n <= 3; n++) {
      const gr = new T3.Group(); gr.visible = n === 1; mochilaB.add(gr); mochilaNiv.push(gr);
      for (const m of partesEquip(fem, 'mochila' + n)) {
        const s = new T3.SkinnedMesh(skinar(m.geometry, corpo, esq, () => 'tronco'), matEquip(m.material));
        s.bind(esq, corpo.bindMatrix); s.castShadow = true; s.frustumCulled = false; gr.add(s);
      }
    }
  }
  return { capMil, capNiv, chapeu, colete: coleteB || colete, coleteNiv, mochilaB, mochilaNiv, saco };
}
// ---------- peças do Cofre: máscaras (rosto inteiro), mochilas nas costas e pintura das armas ----------
// placa do rosto: pedaço de elipsoide virado para a frente (+z), da testa ao queixo
const geoRosto = () => geo('rostoCofre', () => new T3.SphereGeometry(1, 24, 16, Math.PI * 0.5 - Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.2, Math.PI * 0.62));
function mascaraCofre(v, add, b, hy, cz, R) {
  const tipo = v.mascara; if (!tipo || tipo === 'nenhuma') return;
  const cy = hy + b.cabeca * 0.45, sx = R * 1.1, sy = b.cabeca * 0.66, sz = R * 1.2, frente = cz + sz * 0.93;
  const placa = m => { const o = add(geoRosto(), m, 0, cy, cz, sx, sy, sz); o.material.side = T3.DoubleSide; return o; };
  const olhos = (m, w, h) => { for (const s of [-1, 1]) add(geo('olhoMasc', () => new T3.SphereGeometry(1, 12, 8)), m, 0.036 * s, b.y.olho, frente - 0.006, w, h, 0.012); };
  const preto = mat('mascPreto', { color: 0x050505, roughness: 0.9 });
  if (tipo === 'branca') {
    placa(mat('mascBranca', { color: 0xf4f6f8, roughness: 0.55 }));
    olhos(preto, 0.022, 0.012);
    add(geo('bocaBranca', () => new T3.BoxGeometry(1, 1, 1)), preto, 0, b.y.olho - 0.075, frente - 0.014, 0.03, 0.004, 0.01);
  } else if (tipo === 'bandana') {
    const o = add(geo('rostoBaixo', () => new T3.SphereGeometry(1, 24, 10, Math.PI * 0.5 - Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.5, Math.PI * 0.34)), mat('mascBandana', M3.texTecido ? { map: M3.texTecido('#a11d1d'), roughness: 0.9, side: T3.DoubleSide } : { color: 0xa11d1d, roughness: 0.9, side: T3.DoubleSide }), 0, cy, cz, sx * 1.02, sy, sz * 1.02);
    const n = add(geo('noBandana', () => new T3.ConeGeometry(1, 1, 8)), mat('mascBandana', {}), 0, b.y.olho - 0.1, cz - sz * 0.9, 0.03, 0.08, 0.02); n.rotation.x = Math.PI;
  } else if (tipo === 'caveira') {
    placa(mat('mascCaveira', { color: 0xeeeae0, roughness: 0.7 }));
    olhos(preto, 0.026, 0.024);
    add(geo('narizCav', () => new T3.ConeGeometry(1, 1, 3)), preto, 0, b.y.olho - 0.04, frente, 0.012, 0.022, 0.006).rotation.z = Math.PI;
    for (let i = -3; i <= 3; i++) add(geo('denteCav', () => new T3.BoxGeometry(1, 1, 1)), preto, i * 0.012, b.y.olho - 0.078, frente - 0.012, 0.003, 0.02, 0.01);
  } else if (tipo === 'gas') {
    placa(mat('mascGas', { color: 0x2b2f33, roughness: 0.6, metalness: 0.2 }));
    for (const s of [-1, 1]) { const l = add(geo('lenteGas', () => new T3.CylinderGeometry(1, 1, 1, 18)), mat('vidroGas', { color: 0x9bd3c8, roughness: 0.05, metalness: 0.5, emissive: 0x0b3b34, emissiveIntensity: 0.6 }), 0.037 * s, b.y.olho, frente + 0.004, 0.026, 0.012, 0.026); l.rotation.x = Math.PI / 2; }
    const f = add(geo('filtroGas', () => new T3.CylinderGeometry(1, 1.1, 1, 18)), mat('filtroGas', { color: 0x4b5563, roughness: 0.45, metalness: 0.6 }), 0, b.y.olho - 0.075, frente + 0.02, 0.03, 0.05, 0.03); f.rotation.x = Math.PI / 2;
  } else if (tipo === 'visor') {
    placa(mat('mascVisor', { color: 0x0b0f17, roughness: 0.4, metalness: 0.3 }));
    const faixa = add(geo('faixaVisor', () => new T3.TorusGeometry(1, 0.09, 6, 30, Math.PI * 0.62)), mat('neonVisor', { color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.2, toneMapped: false }), 0, b.y.olho, cz, sx * 1.02, sz * 1.03, 0.14);
    faixa.rotation.x = Math.PI / 2; faixa.rotation.z = Math.PI * 0.19;
  } else if (tipo === 'oni') {
    placa(mat('mascOni', { color: 0xa11d1d, roughness: 0.45 }));
    olhos(mat('olhoOni', { color: 0xfff1c1, emissive: 0xffd166, emissiveIntensity: 1.4 }), 0.024, 0.01);
    for (const s of [-1, 1]) { const c = add(geo('chifre', () => new T3.ConeGeometry(1, 1, 10)), mat('chifreOni', { color: 0xf5f0e6, roughness: 0.5 }), 0.05 * s, cy + sy * 0.78, cz + sz * 0.45, 0.016, 0.06, 0.016); c.rotation.z = -s * 0.35; }
    for (const s of [-1, 1]) add(geo('presa', () => new T3.ConeGeometry(1, 1, 6)), mat('chifreOni', {}), 0.022 * s, b.y.olho - 0.07, frente - 0.006, 0.007, 0.022, 0.007).rotation.z = Math.PI;
  } else if (tipo === 'dourada') {
    placa(mat('mascOuro', { color: 0xd4a017, roughness: 0.2, metalness: 1, emissive: 0x2a1c00, emissiveIntensity: 0.6 }));
    olhos(preto, 0.024, 0.014);
    add(geo('bocaOuro', () => new T3.BoxGeometry(1, 1, 1)), preto, 0, b.y.olho - 0.075, frente - 0.012, 0.035, 0.005, 0.01);
  }
}
let texGrana = null;
function mochilaCofre(v, t, b) {
  const d = S.MOCHILAS && S.MOCHILAS[v.mochila]; if (!d) return;
  const add = (g, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new T3.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; t.add(o); return o; };
  const extra = d.metal ? { metalness: 0.9, roughness: 0.25 } : {};
  const mCorpo = d.metal ? mat('moch' + v.mochila, Object.assign({ color: d.cor }, extra)) : matPeca(d.cor, 0.8);
  const mDet = d.brilho ? mat('mochDetN' + v.mochila, { color: d.detalhe, emissive: d.detalhe, emissiveIntensity: 2, toneMapped: false }) : mat('mochDet' + v.mochila, Object.assign({ color: d.detalhe, roughness: 0.7 }, extra));
  const y0 = b.y.pelvis + 0.36, z0 = -0.2;
  if (d.grana) {
    if (!texGrana && M3.tela2d) texGrana = M3.tex(M3.tela2d(128, 128, (g, w, h) => { g.fillStyle = d.cor; g.fillRect(0, 0, w, h); g.fillStyle = d.detalhe; g.font = 'bold 90px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', w / 2, h / 2 + 4); }), 1, 1);
    add(geo('sacoGrana', () => new T3.SphereGeometry(1, 18, 14)), texGrana ? mat('sacoGranaM', { map: texGrana, roughness: 0.9 }) : mCorpo, 0, y0, z0 - 0.02, 0.17, 0.2, 0.13);
    add(geo('noGrana', () => new T3.CylinderGeometry(1, 1.4, 1, 12)), mDet, 0, y0 + 0.21, z0 - 0.02, 0.035, 0.05, 0.035);
  } else {
    add(geo('mochCorpo', () => new T3.BoxGeometry(1, 1, 1, 2, 2, 2)), mCorpo, 0, y0, z0, 0.3, 0.38, 0.15);
    add(geo('mochTampa', () => new T3.CylinderGeometry(1, 1, 1, 16, 1, false, 0, Math.PI)), mCorpo, 0, y0 + 0.19, z0, 0.15, 0.3, 0.075).rotation.set(0, Math.PI / 2, Math.PI / 2);
    add(geo('mochBolso', () => new T3.BoxGeometry(1, 1, 1)), mDet, 0, y0 - 0.07, z0 - 0.085, 0.22, 0.15, 0.04);
    if (v.mochila === 'tatica') for (const s of [-1, 1]) add(geo('mochBolsoLado', () => new T3.BoxGeometry(1, 1, 1)), mDet, s * 0.17, y0 - 0.03, z0, 0.05, 0.16, 0.11);
    if (d.brilho) for (const s of [-1, 1]) add(geo('mochFaixa', () => new T3.BoxGeometry(1, 1, 1)), mDet, s * 0.152, y0, z0 - 0.02, 0.008, 0.34, 0.012);
  }
  // alças por cima dos ombros
  const mAlca = mat('mochAlca', { color: 0x1a1a1a, roughness: 0.8 });
  for (const s of [-1, 1]) {
    add(geo('alcaTopo', () => new T3.BoxGeometry(1, 1, 1)), mAlca, s * 0.1, b.y.ombro + 0.035, -0.02, 0.045, 0.02, 0.24);
    add(geo('alcaFrente', () => new T3.BoxGeometry(1, 1, 1)), mAlca, s * 0.1, b.y.ombro - 0.1, 0.105, 0.04, 0.25, 0.015);
  }
}
// pinta a arma com a skin escolhida no Cofre (vale para a arma na mão e para a de 1ª pessoa)
M3.pintarArma = function (obj, skin) {
  const d = obj && S.SKINS_ARMA && S.SKINS_ARMA[skin]; if (!d) return;
  obj.traverse(o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.transparent) return;
    const m = o.material.clone(); m.color && m.color.set(d.cor);
    if (m.map) m.color.multiplyScalar(1.6);
    if ('roughness' in m) m.roughness = d.rough; if ('metalness' in m) m.metalness = d.metal;
    if (d.emis && m.emissive) { m.emissive.set(d.emis); m.emissiveIntensity = d.ei || 0.5; }
    o.material = m;
  });
};

const LOCO_PE = ['walk', 'jog', 'sprint', 'cWalk']; // animações de passo: o tempo é controlado à mão (pé sincronizado)
M3.criarBoneco = function (id, team, cls, look) {
  if (!pronto) { const b = procedural.criar(id, team, cls, look); b.real = false; return b; }
  const v = Object.assign(S.visualPadrao(), look && typeof look === 'object' ? look : S.visualAleatorio(id * 31 + 7));
  const fem = v.corpo === 'feminino', B = base[fem ? 'feminino' : 'masculino'];
  const modelo = clonarComEsqueleto(B.cena);
  let corpo = null, esq = null;
  modelo.traverse(o => { if (o.isSkinnedMesh && /Superhero/.test(o.material.name)) { corpo = o; esq = o.skeleton; } if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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
  for (const h of hairs) { const o = h.clone(true); o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.copy(corCab); m.castShadow = true; } }); prender(esq, 'Head', o); }
  const ac = acessorios(v, esq, med, team, corpo, fem);
  const raiz = new T3.Group(), giro = new T3.Group(); raiz.add(giro); giro.add(modelo);
  const hit = new T3.Mesh(geo('hit', () => new T3.CylinderGeometry(0.45, 0.45, 1.85, 8)), new T3.MeshBasicMaterial({ visible: false })); hit.position.y = 0.92; raiz.add(hit);
  const mixer = new T3.AnimationMixer(modelo), acts = {};
  const ac1 = (nome, k, sup, once) => { const c = clips[nome]; if (!c) return; const a = mixer.clipAction(sup === undefined ? c : filtrar(c, sup)); a.enabled = true; a.setEffectiveWeight(0); if (once) { a.setLoop(T3.LoopOnce); a.clampWhenFinished = true; } a.play(); acts[k] = a; a.alvo = 0; };
  const LOC = { idle: 'Idle_Loop', walk: 'Walk_Loop', jog: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', cIdle: 'Crouch_Idle_Loop', cWalk: 'Crouch_Fwd_Loop', jump: 'Jump_Loop', drive: 'Driving_Loop', sit: 'Sitting_Idle_Loop' };
  for (const [k, n] of Object.entries(LOC)) { ac1(n, k); ac1(n, k + '_low', false); }
  ac1('Pistol_Idle_Loop', 'hold', true); ac1('Pistol_Aim_Neutral', 'aimN', true); ac1('Pistol_Aim_Up', 'aimU', true); ac1('Pistol_Aim_Down', 'aimD', true);
  ac1('Pistol_Reload', 'reload', true, true); ac1('Interact', 'cura', true);
  ac1('Death01', 'morte', undefined, true); ac1('Pistol_Shoot', 'tiro', true, true);
  ac1('Idle_Talking_Loop', 'conversa'); ac1('Dance_Loop', 'danca');
  // caído esperando socorro: corpo deitado de bruços + braçada/perna do nado = rastejando no chão
  ac1('Swim_Fwd_Loop', 'rasteja'); ac1('Swim_Idle_Loop', 'rastejaP');
  const mao = esq.bones.find(b => b.name === 'hand_r');
  const holder = prender(esq, 'hand_r', new T3.Group());
  // ossos que recebem ajuste por código depois da animação (mira, recuo, inclinação, quadril)
  const osso = n => esq.bones.find(o => o.name === n) || null;
  const ossos = { pelvis: osso('pelvis'), s1: osso('spine_01'), s2: osso('spine_02'), s3: osso('spine_03'), clav: osso('clavicle_r'), braco: osso('upperarm_r') };
  // movimento: o tempo das animações de passo é controlado à mão (todas no mesmo passo, sem patinar)
  for (const k of LOCO_PE) for (const s of ['', '_low']) if (acts[k + s]) acts[k + s].timeScale = 0;
  const b = { raiz, giro, modelo, mixer, acts, esq, hit, med, holder, maoGrupo: holder.children[0], item: null, itemK: '', queda: 0, ultTiro: -9, team, cls, real: true, passo: 0, fase: 0, x: 0, z: 0, vx: 0, vz: 0, giroV: 0, up: 0, lookKey: JSON.stringify(v), mortoAnim: false, ossos,
    armaSkin: v.armaSkin, fasePe: 0, upM: 0, quota: { hold: 0, aimN: 0, aimU: 0, aimD: 0, reload: 0, cura: 0 }, rcX: 0, rcV: 0, inclina: 0, miraP: 0, pouso: 0, noAr: 0, headAnt: null, giroRate: 0, recAnt: false, ...ac };
  return b;
};
// arma na mão: na pose de T a mão direita aponta para -x
M3.armaAjuste = { x: 0.07, y: -0.015, z: -0.03 };
function trocarItemReal(b, k) {
  if (b.itemK === k) return;
  if (b.item) b.maoGrupo.remove(b.item.userData.piv);
  b.itemK = k; b.item = k ? M3.criarItemMao(k) : null;
  if (b.item && b.armaSkin && S.ARMAS[k]) M3.pintarArma(b.item, b.armaSkin);
  if (b.item) {
    const A = M3.armaAjuste;
    const piv = new T3.Group(); piv.position.set(-(b.med.x.hand + A.x), b.med.y.ombro + A.y, A.z); piv.quaternion.set(0.5, -0.5, -0.5, 0.5);
    piv.add(b.item); b.maoGrupo.add(piv); b.item.userData.piv = piv;
  }
}
const lerp = (a, c, t) => a + (c - a) * t;
const clamp = (x, a, c) => Math.max(a, Math.min(c, x));
const difAng = (a, c) => { let d = c - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
// pesos: cada animação vai para o alvo; as da lista "diretos" já chegam suavizadas (recebem o valor na hora)
const TAXA_PESO = { idle: 14, walk: 14, jog: 14, sprint: 14, cIdle: 14, cWalk: 14, idle_low: 14, walk_low: 14, jog_low: 14, sprint_low: 14, cIdle_low: 14, cWalk_low: 14, jump: 12, jump_low: 12 };
function pesos(b, alvos, dt, diretos) {
  for (const k in b.acts) {
    const a = b.acts[k], alvo = alvos[k] || 0;
    a.peso = diretos && diretos.has(k) ? alvo : lerp(a.peso || 0, alvo, Math.min(1, dt * (TAXA_PESO[k] || 10)));
    a.setEffectiveWeight(a.peso);
  }
}
// ---- ajuste de ossos depois da animação (gira no espaço do mundo, sem alocar nada por quadro) ----
const _qp = new T3.Quaternion(), _qa = new T3.Quaternion(), _qt = new T3.Quaternion();
const EIXO_Y = new T3.Vector3(0, 1, 0), _dir = new T3.Vector3(), _lado = new T3.Vector3();
function girarOsso(o, eixo, ang) {
  if (!o || !o.parent || Math.abs(ang) < 1e-5) return;
  o.parent.getWorldQuaternion(_qp);
  _qa.setFromAxisAngle(eixo, ang);
  _qt.copy(_qp).invert().multiply(_qa).multiply(_qp); // giro do mundo levado para o espaço do pai
  o.quaternion.premultiply(_qt);
}
// ---- movimento: mistura contínua por velocidade (m/s de referência de cada animação) ----
const PE_EM_PE = [['idle', 0], ['walk', 1.9], ['jog', 5.4], ['sprint', 8.2]];
const PE_AGACHADO = [['cIdle', 0], ['cWalk', 2.6]];
const DIRETOS = new Set(['hold', 'aimN', 'aimU', 'aimD', 'reload', 'cura', 'tiro']);
function misturaVel(tabela, v, w) {
  for (const [k] of tabela) w[k] = 0;
  if (v <= 0) { w[tabela[0][0]] = 1; return; }
  for (let i = 0; i < tabela.length - 1; i++) {
    const [ka, va] = tabela[i], [kb, vb] = tabela[i + 1];
    if (v < vb) { const t = (v - va) / (vb - va); w[ka] = 1 - t; w[kb] = t; return; }
  }
  w[tabela[tabela.length - 1][0]] = 1;
}
const _w = {};
M3.animarBoneco = function (b, p, dt, agora, ehEu, alturaChao) {
  if (!b.real) return procedural.animar(b, p, dt, agora, ehEu, alturaChao);
  const x = p.x * S.ESC, z = p.y * S.ESC, y = (p.z || 0) * S.ESC + (alturaChao || 0) + (J.altM ? J.altM(p.x, p.y) : 0);
  if (b.x === 0 && b.z === 0) { b.x = x; b.z = z; }
  const vx = (x - b.x) / Math.max(dt, 1e-3), vz = (z - b.z) / Math.max(dt, 1e-3);
  if (p.vpx !== undefined) { b.vx = p.vpx * S.ESC; b.vz = p.vpy * S.ESC; } else { b.vx = lerp(b.vx, vx, Math.min(1, dt * 10)); b.vz = lerp(b.vz, vz, Math.min(1, dt * 10)); }
  b.x = x; b.z = z;
  b.raiz.position.set(x, y, z);
  const fl = p.fl || 0, caidoE = fl & 128, presoE = fl & 256, celaE = fl & 512, escoltadoE = fl & 1024, agach = fl & 1, ads = fl & 4, recarregando = fl & 8, curando = fl & 16, noChao = (fl & 32) || !p.z;
  b.capMil.visible = !!(fl & 64); b.chapeu.visible = !(fl & 64); b.colete.visible = p.colete > 0;
  // nível do capacete e do colete (bits 12-13 e 14-15 do fl): mostra o modelo certo
  if (b.capNiv) { const n = (fl >> 12) & 3 || 1; if (b.capN !== n) { b.capN = n; for (let i = 1; i <= 3; i++) b.capNiv[i].visible = i === n; } }
  if (b.mochilaNiv) { const n = (fl >> 16) & 3; b.mochilaB.visible = n > 0; if (n && b.mocN !== n) { b.mocN = n; for (let i = 1; i <= 3; i++) b.mochilaNiv[i].visible = i === n; } }
  if (b.coleteNiv) { const n = (fl >> 14) & 3 || 1; if (b.colN !== n) { b.colN = n; for (let i = 1; i <= 3; i++) b.coleteNiv[i].visible = i === n; } }
  b.saco.visible = p.cash >= 250;
  const sentado = !!p.carro, motorista = sentado && p.motorista;
  const vel = sentado ? 0 : Math.hypot(b.vx, b.vz);
  const comArma = !!S.ARMAS[p.item], atirando = agora - b.ultTiro < 1.0;
  const rastejando = p.vivo && caidoE && !sentado;
  const emPe = p.vivo && !caidoE && !sentado && !(presoE && !escoltadoE);
  // movimento livre (estilo battle royale de celular): andando sem mirar nem atirar, o corpo encara a direção
  // do movimento na hora (indo para a câmera, mostra o rosto); mirando/atirando/recarregando, encara a mira.
  // Parado e sem combate, fica virado para onde estava.
  const combate = comArma && (ads || atirando || recarregando);
  const livre = emPe && !combate && vel > 0.6;
  if (b.angS === undefined) b.angS = p.ang;
  const alvoAng = livre ? Math.atan2(b.vz, b.vx) : (combate || !emPe || sentado || rastejando) ? p.ang : b.angS;
  if (ehEu && combate) b.angS = p.ang; // a sua mira é direta
  else b.angS += difAng(b.angS, alvoAng) * (1 - Math.exp(-dt * (livre ? 30 : 18))); // ~0,1 s para virar: sem atraso visível
  const angV = b.angS, ca = Math.cos(angV), sa = Math.sin(angV);
  const fw = b.vx * ca + b.vz * sa, st = -b.vx * sa + b.vz * ca; // velocidade para a frente e para o lado (em relação ao corpo)
  // ---------- parte de cima: segurar, mirar, recarregar, curar (entra rápido 0,08 s, sai devagar 0,22 s) ----------
  let upAlvo = 0; const q = b.quota, qa = { hold: 0, aimN: 0, aimU: 0, aimD: 0, reload: 0, cura: 0 };
  const correndoForte = vel > 3.4 && noChao && !combate;
  if (p.vivo && !caidoE && !presoE && !celaE && !motorista && !correndoForte) {
    if (curando) { upAlvo = 1; qa.cura = 1; }
    else if (comArma && recarregando) { upAlvo = 1; qa.reload = 1; }
    else if (comArma && (ads || atirando)) {
      upAlvo = 1; const pt = clamp((p.pitch || 0) / 0.9, -1, 1);
      qa.aimU = Math.max(0, pt); qa.aimD = Math.max(0, -pt); qa.aimN = 1 - Math.abs(pt);
    } else if (comArma) { upAlvo = 1; qa.hold = 1; }
  }
  b.upM = upAlvo > b.upM ? Math.min(upAlvo, b.upM + dt / 0.08) : Math.max(upAlvo, b.upM - dt / 0.22);
  // recarga: começa no início do clipe e na velocidade exata da recarga da arma; cancelou = sai em 0,08 s
  if (recarregando && !b.recAnt && b.acts.reload) {
    const dur = (ehEu && J.eu && J.eu.recDur) || (S.ARMAS[p.item] ? S.statsArma(p.item, 0).rec : 1.5);
    b.acts.reload.reset().play(); b.acts.reload.timeScale = b.acts.reload.getClip().duration / Math.max(0.3, dur);
  }
  b.recAnt = !!recarregando;
  for (const k in q) {
    const alvo = qa[k];
    if (k === 'reload' || k === 'cura') q[k] = alvo > q[k] ? Math.min(alvo, q[k] + dt / 0.08) : Math.max(alvo, q[k] - dt / 0.08);
    else q[k] = lerp(q[k], alvo, Math.min(1, dt * 14));
  }
  const soma = q.hold + q.aimN + q.aimU + q.aimD + q.reload + q.cura || 1;
  // ---------- pernas: mistura por velocidade + passo sincronizado com o deslocamento real ----------
  const alvos = {};
  let pernas = null;
  if (!p.vivo || caidoE) pernas = null;
  else if (presoE && !escoltadoE && !sentado) pernas = 'cIdle';
  else if (sentado) pernas = motorista ? 'drive' : 'sit';
  else if (!noChao) pernas = 'jump';
  const tabela = agach ? PE_AGACHADO : PE_EM_PE;
  if (pernas) { alvos[pernas] = 1 - b.upM; alvos[pernas + '_low'] = b.upM; }
  else if (emPe) {
    misturaVel(tabela, vel, _w);
    let cps = 0, wm = 0;
    for (const [k, ref] of tabela) { const w = _w[k]; alvos[k] = w * (1 - b.upM); alvos[k + '_low'] = w * b.upM; if (ref > 0 && w > 0 && b.acts[k]) { cps += w * (vel / ref) / b.acts[k].getClip().duration; wm += w; } }
    if (wm > 0) cps /= wm;
    const tras = fw < -0.4 && vel > 0.4 ? -1 : 1;
    b.fasePe = (b.fasePe + cps * dt * tras + 1000) % 1;
    for (const [k, ref] of tabela) if (ref > 0) for (const s of ['', '_low']) { const a = b.acts[k + s]; if (a) a.time = b.fasePe * a.getClip().duration; }
  }
  // tronco por cima das pernas, com a fatia de cada pose
  for (const k in q) alvos[k] = b.upM * q[k] / soma;
  if (b.acts.tiro) alvos.tiro = (b.tiroPeso || 0) * b.upM * 0.6;
  b.tiroPeso = Math.max(0, (b.tiroPeso || 0) - dt * 4);
  if (rastejando && b.acts.rasteja) {
    if (vel > 0.25) { alvos.rasteja = 1; b.acts.rasteja.timeScale = clamp(vel / 1.1, 0.45, 1.2); } else { alvos.rastejaP = 1; b.acts.rastejaP && (b.acts.rastejaP.timeScale = 0.35); }
  } else if (!p.vivo || caidoE) alvos.morte = 1;
  // ---------- quadril: andando de lado/diagonal as pernas viram até 45° e o tronco continua na mira ----------
  let giro = vel > 0.6 && emPe ? Math.atan2(st, Math.abs(fw)) * 0.7 : 0; giro = clamp(giro, -0.8, 0.8);
  if (rastejando) giro = 0;
  b.giroV = lerp(b.giroV, giro, Math.min(1, dt * 8));
  b.raiz.rotation.y = Math.PI / 2 - angV; b.giro.rotation.y = -b.giroV;
  // ---------- pouso: os joelhos dobram de leve por 0,12 s ----------
  if (!noChao && emPe) b.noAr += dt; else { if (b.noAr > 0.25 && emPe) b.pouso = 1; b.noAr = 0; }
  b.pouso = Math.max(0, b.pouso - dt / 0.16);
  const agach2 = Math.sin(Math.PI * (1 - b.pouso)) * (b.pouso > 0 ? 1 : 0);
  b.deita = lerp(b.deita || 0, rastejando ? 1 : 0, Math.min(1, dt * 6));
  b.giro.position.y = b.deita * 0.26 - agach2 * 0.07;
  pesos(b, alvos, dt, DIRETOS);
  const noChaoMorto = !p.vivo || (caidoE && !rastejando);
  if (noChaoMorto && !b.mortoAnim) { b.mortoAnim = true; b.acts.morte && b.acts.morte.reset().play(); }
  if (!noChaoMorto) b.mortoAnim = false;
  b.mixer.update(dt);
  // ---------- ajustes por código depois da animação ----------
  const o = b.ossos;
  if (emPe && o.s1) {
    _dir.set(ca, 0, sa); _lado.set(-sa, 0, ca); // frente e direita do boneco no mundo
    b.raiz.updateMatrixWorld(true);
    // tronco volta para a mira quando o quadril gira (combate)
    const contra = b.giroV * b.upM;
    girarOsso(o.s1, EIXO_Y, contra * 0.3); girarOsso(o.s2, EIXO_Y, contra * 0.35); girarOsso(o.s3, EIXO_Y, contra * 0.35);
    // inclinação nas curvas e no strafe (3° a 6°), suave
    const head = vel > 1 ? Math.atan2(b.vz, b.vx) : null;
    if (head !== null && b.headAnt !== null) b.giroRate = lerp(b.giroRate, clamp(difAng(b.headAnt, head) / Math.max(dt, 1e-3), -6, 6), Math.min(1, dt * 8));
    else b.giroRate = lerp(b.giroRate, 0, Math.min(1, dt * 8));
    b.headAnt = head;
    const incAlvo = noChao ? clamp(b.giroRate * vel * 0.006 + (st / Math.max(vel, 1)) * Math.min(1, vel / 6) * 0.06, -0.105, 0.105) : 0;
    b.inclina = lerp(b.inclina, incAlvo, Math.min(1, dt * 6));
    girarOsso(o.s1, _dir, b.inclina * 0.6); girarOsso(o.s2, _dir, b.inclina * 0.4);
    // mira: a coluna acompanha o olhar para cima/baixo além do que a animação já faz
    b.miraP = lerp(b.miraP, comArma ? clamp(p.pitch || 0, -1.1, 1.1) * 0.28 * b.upM : 0, Math.min(1, dt * 14));
    girarOsso(o.s2, _lado, b.miraP * 0.45); girarOsso(o.s3, _lado, b.miraP * 0.55);
    // recuo: mola com amortecimento (sobe o braço, joga o ombro para trás, volta elástico), vale correndo também
    b.rcV += (-260 * b.rcX - 26 * b.rcV) * dt; b.rcX += b.rcV * dt;
    if (Math.abs(b.rcX) > 1e-4) { girarOsso(o.s3, _lado, b.rcX * 0.35); girarOsso(o.clav, _lado, b.rcX * 0.25); girarOsso(o.braco, _lado, b.rcX * 0.9); }
    // pouso: tronco dobra um pouco para a frente
    if (agach2 > 0) girarOsso(o.s1, _lado, -agach2 * 0.12);
  } else { b.rcX = 0; b.rcV = 0; b.inclina = 0; b.miraP = 0; b.headAnt = null; }
  b.queda = p.vivo ? 0 : Math.min(1, b.queda + dt * 1.2);
  trocarItemReal(b, (p.vivo && !caidoE && !presoE && !celaE && !motorista && !curando) ? (p.item || '') : '');
  // passos: um som por pisada, no compasso da animação
  if (ehEu && vel > 0.5 && noChao && !sentado) { const passo = Math.floor(b.fasePe * 2); if (passo !== b.passo) { b.passo = passo; J.som && J.som('passo', agach ? 0.25 : vel > 7.6 ? 1.15 : vel > 3.4 ? 0.95 : 0.7, window.AU ? AU.superficie(p.x, p.y) : ''); } }
};
// tiro: animação curta + chute da mola (mais forte nas armas de coice alto)
M3.disparou = function (b) {
  if (!b || !b.real) return;
  if (b.acts.tiro) { b.acts.tiro.reset().play(); b.tiroPeso = 1; }
  const a = S.ARMAS[b.itemK]; b.rcV += 5 + (a ? a.coice : 0.04) * 70;
};
M3.trocarItem = function (b, k) { if (b.real) trocarItemReal(b, k); else if (procedural.trocar) procedural.trocar(b, k); };
M3.poseLobby = function (b, t, fase, dt, anim) {
  if (!b.real) return procedural.pose(b, t, fase);
  const alvos = { [anim || 'idle']: 1 }; pesos(b, alvos, dt || 0.016);
  b.mixer.update(dt || 0.016);
};
M3.carregarPersonagens();
})();
