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
  promessa = new Promise((ok, erro) => new GLTFLoader().load(base + 'garrafa_e13_apresentacao.glb', (g) => ok(corrigirAnisotropia(g.scene)), undefined, erro));
  return promessa;
}
/** O alumínio fresado (placa fria) vem do Blender com anisotropia, mas a placa não tem UV: sem UV o Three.js não tem
 * de onde tirar a direção do brilho, e o reflexo estourava em branco (visto em 01/12/2026). Nesses casos a anisotropia
 * é desligada; o resto do material (cor, metal, rugosidade) fica como veio do .blend. */
function corrigirAnisotropia(cena) {
  const semUV = new Set();
  cena.traverse((o) => { if (o.isMesh && !o.geometry.attributes.uv) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => semUV.add(m)); });
  semUV.forEach((m) => { if (m.anisotropy > 0) { m.anisotropy = 0; m.needsUpdate = true; } });
  return cena;
}

const casa = (nome, prefs) => prefs.some((p) => nome.startsWith(p));
function grupoDe(o) {
  let x = o;
  while (x) { const g = MOV.find(([, p]) => casa(x.name || '', p)); if (g) return g; x = x.parent; }
  return null;
}

// categoria de destaque de cada peça: permite acender só a peça de que se fala (BCM 1, BCM 2, DCM 1–6, barramento)
const REGRAS_CAT = [
  [/^ROV-(BCM|LUG-HI|LUG-LO|TIM-BCM)-0*(\d)/, (m) => 'bcm' + m[2]],
  [/^ROV-DCM-0*(\d)/, (m) => 'dcm' + m[1]],
  [/^ROV-(BUS|CBUS|CBL-LO|CBL-BUS)/, () => 'bus'],
  [/^ROV-(PLATE-ABA|TIM-ABA)/, () => 'abas'],
  [/^ROV-(PLATE|TIM)/, () => 'placa'],
  [/^ROV-(PRE|FHI|LUG-ENT|CBL-ENT|CBL-HI)/, () => 'entrada'],
  [/^ROV-SUP/, () => 'supervisao'],
  [/^ROV-(LUG-SAI|PCB-SAIDA|PCB-BARRA|CBL-SAI)/, () => 'saida'],
  [/^ROV-(PCB|F1|C1|C2|CY|L1|L2|LB|LBIN|RD|RDM|COUT|SIG|CBL-PCB|CBL-SIG)-/, () => 'filtro'],
  [/^ROV-PEN-0*(\d)/, (m) => 'pen' + m[1]],
  [/^ROV-(CAP|FLG)-002/, () => 'tampa'],
  [/^ROV-(CAP|FLG)-001/, () => 'tampacega'],
  [/^ROV-TUBE/, () => 'tubo'],
  [/^ROV-SLED/, () => 'treno'],
];
function categoria(o) {
  // primitivas "…_n" herdam o nome da malha compartilhada (ver pecaReal): o nome que vale é o do nó pai
  let x = /_\d+$/.test(o.name) && o.parent ? o.parent : o;
  while (x) {
    for (const [re, f] of REGRAS_CAT) { const m = re.exec(x.name || ''); if (m) return f(m); }
    x = x.parent;
  }
  return 'geral';
}

/** "raio-x": as peças fora de foco viram contorno azul translúcido (Fresnel, aditivo); a peça em foco fica real */
function fantasma(cor, forca) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uCor: { value: new THREE.Color(cor) }, uF: { value: forca } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec4 vC;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        vC = projectionMatrix * mv; gl_Position = vC; }`,
    fragmentShader: `uniform vec3 uCor; uniform float uF; varying vec3 vN; varying vec3 vV; varying vec4 vC;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.5);   // só as bordas de verdade (camadas planas empilhadas não se somam)
        float esq = smoothstep(.40, .56, vC.x / vC.w * .5 + .5);   // some antes da coluna de texto
        gl_FragColor = vec4(uCor * (.007 + .38 * f) * uF * esq, 1.); }`,
  });
}
export const FANTASMA = fantasma(0x3f8fff, 1.0);
export const FANTASMA_VERMELHO = fantasma(0xff3b30, 2.2);

// geometria juntada uma vez só, por (grupo de movimento, categoria, material); cada instância só cria malhas novas
let base = null;
function baseGarrafa() {
  if (base) return base;
  base = (async () => {
    const original = await carregarGarrafa();
    original.updateMatrixWorld(true);
    const lotes = new Map();
    original.traverse((o) => {
      if (!o.isMesh) return;
      const g = grupoDe(o) || ['outros', [], [0, 0, 0]];
      const delta = new THREE.Vector3(...g[2]).multiplyScalar(MM);
      if (g[0] === 'tampa') { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); if (c.x < 0) delta.x = -delta.x; }
      if (g[0] === 'dcm') { const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); delta.x += c.x * 0.12; }
      const chaveG = `${g[0]}|${delta.toArray().map((v) => v.toFixed(5)).join(',')}`;
      const tubo = (o.name || '').startsWith('ROV-TUBE') || (o.parent && (o.parent.name || '').startsWith('ROV-TUBE'));
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;   // um material por primitiva (GLB da E13)
      const cat = categoria(o);
      const chave = `${chaveG}|${cat}|${mat.uuid}|${tubo ? 't' : ''}`;
      if (!lotes.has(chave)) lotes.set(chave, { chaveG, grupo: g[0], delta, cat, mat, tubo, geos: [], nomes: [] });
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'uv1', 'uv2', 'tangent'].includes(k)) geo.deleteAttribute(k);
      lotes.get(chave).geos.push(geo);
      lotes.get(chave).nomes.push(o.name);
    });
    const partes = [];
    for (const L of lotes.values()) {
      let geo = null;
      try { geo = L.geos.length > 1 ? mergeGeometries(L.geos, false) : L.geos[0]; } catch (e) { geo = null; }
      // etiquetas e gravações (planos sem espessura) e as camadas internas do DCM (dezenas de planos empilhados) se somam
      // no raio-x e viram retângulos claros: só aparecem quando a peça está acesa
      const decal = /etiqueta|gravacao/i.test(L.mat.name || '') || L.nomes.some((n) => /ETIQUETA|GRAVACAO|CAMADAS|LAMINADO/.test(n));
      for (const gg of geo ? [geo] : L.geos) partes.push({ geo: gg, chaveG: L.chaveG, grupo: L.grupo, delta: L.delta, cat: L.cat, mat: L.mat, tubo: L.tubo, nomes: L.nomes, decal });
    }
    return partes;
  })();
  return base;
}

/** Instância de trabalho da garrafa: { raiz, malhas, explodir(e, fatores), cortar(sim), destacar(cats), caixaCat(cats)… }.
 * As geometrias são as mesmas para todas as instâncias; os materiais são cópias (cada tela pode cortar ou acender as suas). */
export async function instanciaGarrafa(materialOverride = null) {
  const partes = await baseGarrafa();
  const raiz = new THREE.Group();
  const conts = new Map();
  const planos = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), -0.172), new THREE.Plane(new THREE.Vector3(1, 0, 0), -0.172)];
  const nomes = {};
  const malhas = [];
  for (const P of partes) {
    if (!conts.has(P.chaveG)) { const c = new THREE.Group(); c.userData = { grupo: P.grupo, delta: P.delta }; raiz.add(c); conts.set(P.chaveG, c); }
    const mat = (materialOverride ? materialOverride(P) : null) || P.mat.clone();
    if (P.tubo) { mat.clippingPlanes = []; mat.clipIntersection = true; }
    const m = new THREE.Mesh(P.geo, mat);
    m.userData = { tubo: P.tubo, grupo: P.grupo, cat: P.cat, nomes: P.nomes, real: mat, decal: P.decal };
    conts.get(P.chaveG).add(m); malhas.push(m);
    for (const n of P.nomes) nomes[n] = m;
  }
  const est = { explode: 0, corte: false };
  // fatores por grupo: 0 deixa o grupo no lugar (ex.: { tubo: 0 } abre a garrafa sem tirar o tubo)
  function explodir(e, fatores = {}) {
    est.explode = e;
    for (const c of conts.values()) c.position.copy(c.userData.delta).multiplyScalar(e * (fatores[c.userData.grupo] ?? 1));
  }
  function cortar(sim) {
    est.corte = sim;
    for (const m of malhas) if (m.userData.tubo) { m.userData.real.clippingPlanes = sim ? planos : []; m.userData.real.needsUpdate = true; }
  }
  // destaque: as categorias dadas ficam com o material real; o resto vira raio-x (null = tudo real)
  function destacar(cats, { vermelhas = [] } = {}) {
    for (const m of malhas) {
      const c = m.userData.cat;
      m.material = !cats ? m.userData.real : vermelhas.includes(c) ? FANTASMA_VERMELHO : cats.includes(c) ? m.userData.real : FANTASMA;
      if (m.userData.decal) m.visible = m.material === m.userData.real;
    }
  }
  const grupo = (k) => malhas.filter((m) => m.userData.grupo === k);
  const caixaDe = (lista) => { const b = new THREE.Box3(); lista.forEach((m) => b.expandByObject(m)); return b; };
  const caixaCat = (cats) => caixaDe(malhas.filter((m) => cats.includes(m.userData.cat)));
  const categorias = () => [...new Set(malhas.map((m) => m.userData.cat))];
  return { raiz, malhas, explodir, cortar, destacar, grupo, caixaDe, caixaCat, categorias, est, nomes };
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

/** Garrafa inteira "aberta" por transparência, para as telas de peça: tudo montado no lugar real; a peça de que se fala
 * fica com o material real e o resto vira raio-x. Compila antes os dois estados (real e raio-x) para não travar depois. */
export async function garrafaAberta(tl, renderer, foco) {
  const g = await instanciaGarrafa();
  tl.cena.add(g.raiz);
  g.explodir(0);
  g.destacar(null);
  await renderer.compileAsync(tl.cena, tl.camera);
  g.destacar(foco);
  return g;
}
/** vista da garrafa inteira (a tela desenha à direita da coluna de texto) */
export const VISTA_GERAL = { pos: new THREE.Vector3(0.125, 0.242, 0.85), alvo: new THREE.Vector3(0.05, -0.008, 0) };
export const BCMS = ['bcm1', 'bcm2'];
export const DCMS = ['dcm1', 'dcm2', 'dcm3', 'dcm4', 'dcm5', 'dcm6'];
