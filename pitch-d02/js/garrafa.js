/* A garrafa real (GLB da etapa E14, exportado sem perda): carga única, compartilhada pelas telas 7, 8 e 10.
 * As peças são juntadas por (grupo de movimento, material) para caber na GPU integrada: ~750 peças viram ~150 desenhos.
 * Grupos e deslocamentos da vista explodida e o caminho da energia vêm de js/apresentacao/cena.js (mesmo modelo). */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MM = 0.001;
export const B = (x, y, z) => new THREE.Vector3(x * MM, z * MM, -y * MM);          // Blender (mm) → glTF (m)
const MOV = [
  ['tubo', ['ROV-TUBE'], [-560, 0, 0]],
  ['tampa', ['ROV-FLG', 'ROV-CAP-', 'ROV-PEN', 'ROV-ORING', 'ROV-FST-CAP'], [110, 0, 0]],
  ['placa', ['ROV-PLATE', 'ROV-SLED', 'ROV-TIM', 'ROV-FST-TRV'], [0, 150, 0]],
  ['topo', ['ROV-BCM', 'ROV-LUG-HI', 'ROV-LUG-LO', 'ROV-FST-BCM', 'ROV-PRE', 'ROV-FHI', 'ROV-LUG-ENT', 'ROV-BUS',
    'ROV-CBUS', 'ROV-SUP'], [0, 72, 0]],
  ['dcm', ['ROV-DCM'], [0, -18, 0]],
  ['pcb', ['ROV-PCB', 'ROV-F1-', 'ROV-C1-', 'ROV-CY-', 'ROV-C2-', 'ROV-RD-', 'ROV-RDM-', 'ROV-SIG-', 'ROV-L1-', 'ROV-LBIN-',
    'ROV-LB-', 'ROV-L2-', 'ROV-COUT-', 'ROV-FST-ESP', 'ROV-LUG-SAI'], [0, -125, 0]],
  ['cabos', ['ROV-CBL'], [0, 0, 0]],
];
export const CAMINHO = [
  [240, 11, 31], [205, 11, 31], [190, 11, 32], [176, 12, 35], [-150, 12, 35], [-176, 8, 31], [-188, 5, 20], [-178, 7, 12],
  [-160, 6, 12], [-140, 10, 14], [-112, 32, 13], [-67, 34, 13], [-15, 22, 12],
  [40, 22, 12], [62, 30, 15], [76, 14, 18], [95, -22, 23], [112, -34, 4], [112, -34, -12], [70, -24, -16],
  [-131, -18, -16], [-131, 4, -16], [96, 4, -16], [104, 23, -22], [123, 17, -22], [160, 19, -34], [188, 22.5, -8],
  [205, 22.5, -5.5], [228, 22.5, -5.5]].map(([x, y, z]) => B(x, y, z));
export const ROTULOS_CAMINHO = [[0, '600 V · 2,8 A'], [0.575, '37,5 V · 44 A'], [0.843, '15 V · 100 A']];

let promessa = null;
export function carregarGarrafa(base = '../assets/3d/e13/') {
  if (promessa) return promessa;
  promessa = new Promise((ok, erro) => new GLTFLoader().load(base + 'garrafa_e13_apresentacao.glb', (g) => ok(g.scene), undefined, erro));
  return promessa;
}

const casa = (nome, prefs) => prefs.some((p) => nome.startsWith(p));
function grupoDe(o) {
  let x = o;
  while (x) { const g = MOV.find(([, p]) => casa(x.name || '', p)); if (g) return g; x = x.parent; }
  return null;
}

/** Instância de trabalho da garrafa: { raiz, grupos, explodir(e), cortar(sim), tubo, caixa, BCM/DCM… } */
export async function instanciaGarrafa(materialOverride = null) {
  const original = await carregarGarrafa();
  const fonte = original.clone(true);
  fonte.updateMatrixWorld(true);
  const raiz = new THREE.Group();
  const conts = new Map();               // chave de grupo → contêiner
  const lotes = new Map();               // grupo|material → geometrias
  const planos = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), -0.172), new THREE.Plane(new THREE.Vector3(1, 0, 0), -0.172)];
  const nomes = {};
  fonte.traverse((o) => {
    if (!o.isMesh) return;
    const g = grupoDe(o) || ['outros', [], [0, 0, 0]];
    let delta = new THREE.Vector3(...g[2]).multiplyScalar(MM);
    if (g[0] === 'tampa') { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); if (c.x < 0) delta.x = -delta.x; }
    if (g[0] === 'dcm') { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); delta.x += c.x * 0.12; }
    const chaveG = `${g[0]}|${delta.toArray().map((v) => v.toFixed(5)).join(',')}`;
    if (!conts.has(chaveG)) { const c = new THREE.Group(); c.userData = { grupo: g[0], delta }; raiz.add(c); conts.set(chaveG, c); }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const tubo = (o.name || '').startsWith('ROV-TUBE') || (o.parent && (o.parent.name || '').startsWith('ROV-TUBE'));
    // um material por malha (os GLB da E13 usam um material por primitiva)
    const mat = mats[0];
    const chave = `${chaveG}|${mat.uuid}|${tubo ? 't' : ''}`;
    if (!lotes.has(chave)) lotes.set(chave, { c: conts.get(chaveG), mat, geos: [], tubo, nomes: [] });
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    // mantém só atributos comuns para poder juntar
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'uv1', 'uv2', 'tangent'].includes(k)) geo.deleteAttribute(k);
    lotes.get(chave).geos.push(geo);
    lotes.get(chave).nomes.push(o.name);
  });
  const malhas = [];
  for (const L of lotes.values()) {
    let geo = null;
    try { geo = L.geos.length > 1 ? mergeGeometries(L.geos, false) : L.geos[0]; } catch (e) { geo = null; }
    const lista = geo ? [geo] : L.geos;
    for (const gg of lista) {
      const mat = (materialOverride ? materialOverride(L) : L.mat.clone()) || L.mat.clone();
      if (L.tubo) { mat.clippingPlanes = []; mat.clipIntersection = true; }
      const m = new THREE.Mesh(gg, mat);
      m.userData = { tubo: L.tubo, grupo: L.c.userData.grupo, nomes: L.nomes };
      L.c.add(m); malhas.push(m);
      for (const n of L.nomes) nomes[n] = m;
    }
  }
  const est = { explode: 0, corte: false };
  function explodir(e) {
    est.explode = e;
    for (const c of conts.values()) c.position.copy(c.userData.delta).multiplyScalar(e);
  }
  function cortar(sim) {
    est.corte = sim;
    for (const m of malhas) if (m.userData.tubo) { m.material.clippingPlanes = sim ? planos : []; m.material.needsUpdate = true; }
  }
  const grupo = (k) => malhas.filter((m) => m.userData.grupo === k);
  const caixaDe = (lista) => { const b = new THREE.Box3(); lista.forEach((m) => b.expandByObject(m)); return b; };
  return { raiz, malhas, explodir, cortar, grupo, caixaDe, est, nomes };
}

/** caixa local (coordenadas de `obj`) levada para o mundo — para alças sobre partes de uma peça real */
export const caixaMundo = (obj, caixa) => caixa.clone().applyMatrix4(obj.matrixWorld);

/** Peças reais isoladas do GLB (por prefixo de nome), na mesma escala (metros) e posição relativa do modelo,
 * juntadas por material e centradas na origem. Geometrias e materiais ficam em cache: cada chamada de criar()
 * devolve um grupo novo que reaproveita os mesmos dados (várias cópias e várias telas sem custo extra de GPU).
 * Retorna { criar(), caixa(prefixo) → Box3 local, tamanho: Vector3 }. */
const cachePecas = new Map();
export function pecaReal(prefixos, { centrar = true } = {}) {
  const chave = prefixos.join('|') + (centrar ? '|c' : '');
  if (cachePecas.has(chave)) return cachePecas.get(chave);
  const pr = (async () => {
    const original = await carregarGarrafa();
    original.updateMatrixWorld(true);
    const lotes = new Map();
    const caixas = [];
    original.traverse((o) => {
      if (!o.isMesh) return;
      // primitivas de uma malha com vários materiais herdam o nome da malha do glTF (que pode ser compartilhada
      // entre peças: os pinos de todos os DCMs se chamam "ROV-DCM-001-PINOS-…_1"); o nome que vale é o do nó pai
      let x = /_\d+$/.test(o.name) && o.parent ? o.parent : o, dono = null;
      while (x && !dono) { if (x.name && prefixos.some((p) => x.name.startsWith(p))) dono = x.name; x = x.parent; }
      if (!dono) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'uv1', 'uv2', 'tangent'].includes(k)) geo.deleteAttribute(k);
      geo.computeBoundingBox();
      caixas.push([dono, geo.boundingBox.clone()]);
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!lotes.has(mat.uuid)) lotes.set(mat.uuid, { mat, geos: [] });
      lotes.get(mat.uuid).geos.push(geo);
    });
    const total = new THREE.Box3(); caixas.forEach(([, b]) => total.union(b));
    const centro = centrar ? total.getCenter(new THREE.Vector3()) : new THREE.Vector3();
    const partes = [];
    for (const L of lotes.values()) {
      L.geos.forEach((g) => g.translate(-centro.x, -centro.y, -centro.z));
      let lista;
      try { lista = [L.geos.length > 1 ? mergeGeometries(L.geos, false) : L.geos[0]]; } catch (e) { lista = null; }
      if (!lista || !lista[0]) lista = L.geos;
      lista.forEach((g) => partes.push([g, L.mat]));
    }
    caixas.forEach(([, b]) => b.translate(centro.clone().negate()));
    total.translate(centro.clone().negate());
    return {
      tamanho: total.getSize(new THREE.Vector3()),
      caixa: (pref) => { const b = new THREE.Box3(); caixas.forEach(([n, c]) => { if (n.startsWith(pref)) b.union(c); }); return b; },
      criar: () => { const g = new THREE.Group(); partes.forEach(([geo, mat]) => g.add(new THREE.Mesh(geo, mat))); return g; },
    };
  })();
  cachePecas.set(chave, pr);
  return pr;
}

/** Instância compartilhada pelas telas 2, 7 e 10 (não vizinhas): cada uma a leva para a sua cena ao entrar. */
let compartilhada = null;
export function garrafaCompartilhada() { compartilhada = compartilhada || instanciaGarrafa(); return compartilhada; }

/** Ambiente de estúdio simples (PMREM de cena de luzes): reflexos para os metais sem HDRI externo. */
export function ambienteEstudio(renderer, { intensidade = 1, cor = 0xffffff } = {}) {
  const amb = new THREE.Scene();
  const luz = (w, h, pos, int, c = cor) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(int), side: THREE.DoubleSide }));
    m.position.copy(pos); m.lookAt(0, 0, 0); amb.add(m);
  };
  amb.background = new THREE.Color(0x0b0e13);
  luz(6, 2, new THREE.Vector3(0, 5, 2), 6 * intensidade);
  luz(3, 4, new THREE.Vector3(-6, 1.5, -2), 3 * intensidade, 0xbcd4ff);
  luz(3, 4, new THREE.Vector3(6, 1, 1), 2.5 * intensidade, 0xffe2b8);
  luz(10, 1, new THREE.Vector3(0, -4, 0), 0.6 * intensidade);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(amb, 0.03).texture;
  pm.dispose();
  return env;
}
