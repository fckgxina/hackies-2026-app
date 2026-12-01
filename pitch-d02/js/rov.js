/* ROV de estrutura aberta para a abertura do pitch (pedido do usuário, 01/12/2026: "faça a versão com ROV").
 * ILUSTRATIVO: é um ROV genérico, montado aqui com formas simples (não é o ROV da BRS nem um modelo comercial). Só a
 * garrafa é a peça real do modelo (GLB da E13). Tudo em metros; a cena escala o grupo inteiro.
 * Arranjo usual de ROV de estrutura aberta: flutuação no topo, chassi vazado, propulsores vetoriais nos cantos e verticais
 * atravessando a flutuação, câmera e luzes na frente (−x), e as garrafas presas ao chassi, em contato com a água. O umbilical
 * termina numa peça mecânica no topo; um cabo curto leva a energia até o conector de 600 V da tampa de serviço. */
import * as THREE from 'three';

// ruído para rugosidade e relevo (espuma e polietileno não são lisos)
const RUIDO = (() => {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), img = x.createImageData(n, n);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) { const v = 190 + r() * 65; img.data.set([v, v, v, 255], i * 4); }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.NoColorSpace;
  return t;
})();
const mat = (cor, rug, met = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: met, roughnessMap: RUIDO, bumpMap: RUIDO, bumpScale: 0.35, ...extra });
const M = {
  espuma: mat(0xe9a21a, 0.78),                       // flutuação em espuma sintática (amarela, como de costume)
  chassi: mat(0x23272b, 0.62),                       // placas de polietileno
  aluminio: mat(0xaeb3b8, 0.42, 1),
  preto: mat(0x0f1113, 0.55),
  anod: mat(0x4a5058, 0.38, 1),                      // alumínio anodizado (motores, câmera)
  cupula: new THREE.MeshStandardMaterial({ color: 0x0a1822, roughness: 0.06, metalness: 0 }),
  led: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff1d6, emissiveIntensity: 2.6, roughness: 0.3 }),
  cabo: new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.5 }),
};
M.duto = Object.assign(M.preto.clone(), { side: THREE.DoubleSide });

function retArred(w, h, r, cx = 0, cy = 0, furo = false) {
  const s = furo ? new THREE.Path() : new THREE.Shape(), x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const circ = (cx, cy, r) => { const p = new THREE.Path(); p.absarc(cx, cy, r, 0, Math.PI * 2, true); return p; };
const malha = (geo, m, pai, pos, rot) => { const o = new THREE.Mesh(geo, m); if (pos) o.position.copy(pos); if (rot) o.rotation.set(...rot); pai.add(o); return o; };
const P = (x, y, z) => new THREE.Vector3(x, y, z);
const cilindroEntre = (a, b, r, m, pai) => {   // cilindro de a até b
  const d = b.clone().sub(a), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 16), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(P(0, 1, 0), d.normalize()); pai.add(o); return o;
};

// propulsor com duto: eixo no +y local
function propulsor() {
  const g = new THREE.Group();
  malha(new THREE.CylinderGeometry(0.07, 0.07, 0.11, 40, 1, true), M.duto, g);
  for (const y of [-0.055, 0.055]) malha(new THREE.TorusGeometry(0.07, 0.007, 8, 40), M.preto, g, P(0, y, 0), [Math.PI / 2, 0, 0]);
  malha(new THREE.CylinderGeometry(0.028, 0.03, 0.085, 24), M.anod, g, P(0, -0.012, 0));
  malha(new THREE.SphereGeometry(0.028, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.anod, g, P(0, 0.03, 0));
  for (let k = 0; k < 3; k++) {   // pás, com passo
    const p = malha(new THREE.BoxGeometry(0.058, 0.004, 0.026), M.preto, g, null, [0.5, k * 2 * Math.PI / 3, 0]);
    p.position.set(Math.cos(k * 2 * Math.PI / 3) * 0.045, 0.02, -Math.sin(k * 2 * Math.PI / 3) * 0.045);
  }
  for (const a of [0, Math.PI]) {   // suportes do motor no duto
    const s = malha(new THREE.BoxGeometry(0.04, 0.006, 0.012), M.preto, g, P(Math.cos(a) * 0.05, -0.04, Math.sin(a) * 0.05)); s.rotation.y = -a;
  }
  return g;
}

/** Monta o ROV com a garrafa real `peca` (de pecaReal, centrada; comprimento em x, tampa de serviço em +x).
 *  Retorna { grupo, topo (onde o umbilical entra, em metros), base (y mais baixo), pulso (malha do pulso no cabo de entrada) }. */
export function criarROV(peca, materialPulso) {
  const g = new THREE.Group();

  // flutuação: bloco com cantos arredondados, furado para os dois propulsores verticais
  const b = 0.035, forma = retArred(1.24 - 2 * b, 0.80 - 2 * b, 0.07);
  forma.holes.push(circ(-0.33, 0, 0.09), circ(0.33, 0, 0.09));
  const espuma = new THREE.ExtrudeGeometry(forma, { depth: 0.22 - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 28 });
  espuma.rotateX(-Math.PI / 2); espuma.translate(0, 0.17 + b, 0);
  malha(espuma, M.espuma, g);

  // placas laterais vazadas
  const lado = retArred(1.28, 0.5, 0.05, 0, -0.08);
  lado.holes.push(retArred(0.46, 0.3, 0.05, 0, -0.08, true), retArred(0.2, 0.3, 0.05, -0.44, -0.08, true), retArred(0.2, 0.3, 0.05, 0.44, -0.08, true));
  const placa = new THREE.ExtrudeGeometry(lado, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 16 });
  placa.translate(0, 0, -0.011);
  for (const z of [-0.41, 0.41]) malha(placa, M.chassi, g, P(0, 0, z));

  // travessas, esquis e suportes
  for (const x of [-0.6, 0.6]) for (const y of [0.14, -0.3]) cilindroEntre(P(x, y, -0.41), P(x, y, 0.41), 0.022, M.aluminio, g);
  for (const z of [-0.32, 0.32]) {
    const curva = new THREE.CatmullRomCurve3([P(-0.67, -0.26, z), P(-0.61, -0.355, z), P(-0.46, -0.385, z), P(0.5, -0.385, z), P(0.63, -0.355, z)]);
    malha(new THREE.TubeGeometry(curva, 64, 0.022, 12, false), M.preto, g);
    for (const x of [-0.4, 0.4]) malha(new THREE.BoxGeometry(0.05, 0.05, 0.11), M.preto, g, P(x, -0.35, z + Math.sign(z) * 0.045));
  }

  // propulsores: quatro vetoriais nos cantos (a 45°) e dois verticais na flutuação
  for (const [x, z] of [[-0.5, -0.27], [-0.5, 0.27], [0.5, -0.27], [0.5, 0.27]]) {
    const v = new THREE.Group(); v.position.set(x, -0.17, z); v.rotation.y = Math.sign(x) * Math.sign(z) * Math.PI / 4; g.add(v);
    const t = propulsor(); t.rotation.z = Math.PI / 2; v.add(t);
  }
  for (const x of [-0.33, 0.33]) { const t = propulsor(); t.position.set(x, 0.26, 0); g.add(t); }

  // frente (−x): câmera em cúpula e duas luzes
  cilindroEntre(P(-0.6, -0.3, 0), P(-0.6, 0.14, 0), 0.014, M.aluminio, g);
  malha(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 28), M.anod, g, P(-0.62, 0.0, 0), [0, 0, Math.PI / 2]);
  malha(new THREE.SphereGeometry(0.044, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.cupula, g, P(-0.68, 0.0, 0), [0, 0, Math.PI / 2]);
  for (const z of [-0.2, 0.2]) {
    malha(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 24), M.anod, g, P(-0.625, 0.08, z), [0, 0, Math.PI / 2]);
    malha(new THREE.CircleGeometry(0.024, 24), M.led, g, P(-0.661, 0.08, z), [0, -Math.PI / 2, 0]);
    cilindroEntre(P(-0.6, 0.08, z), P(-0.6, 0.14, z), 0.01, M.aluminio, g);
  }

  // a garrafa de alimentação (peça real), presa ao chassi por duas abraçadeiras sobre um trilho
  const B = P(0.02, -0.075, 0.13);   // no meio do vão maior da placa lateral: a garrafa fica à vista
  const garrafa = peca.criar(); garrafa.position.copy(B); g.add(garrafa);
  const raio = Math.max(peca.tamanho.y, peca.tamanho.z) / 2;
  for (const dx of [-0.11, 0.11]) {
    malha(new THREE.TorusGeometry(raio + 0.006, 0.006, 8, 48), M.aluminio, g, P(B.x + dx, B.y, B.z), [0, Math.PI / 2, 0]);
    malha(new THREE.BoxGeometry(0.035, 0.024, 0.06), M.preto, g, P(B.x + dx, B.y - raio - 0.012, B.z));
  }
  const yTrilho = B.y - raio - 0.03;
  malha(new THREE.BoxGeometry(1.2, 0.02, 0.06), M.aluminio, g, P(0, yTrilho, B.z));
  for (const x of [-0.6, 0.6]) cilindroEntre(P(x, -0.3, B.z), P(x, yTrilho, B.z), 0.014, M.aluminio, g);

  // terminação mecânica do umbilical no topo (o peso vai para o chassi, não para o conector)
  const T = P(0.15, 0.39, -0.08);
  malha(new THREE.BoxGeometry(0.16, 0.02, 0.12), M.aluminio, g, P(T.x, T.y + 0.01, T.z));
  malha(new THREE.TorusGeometry(0.06, 0.011, 10, 32, Math.PI), M.aluminio, g, P(T.x, T.y + 0.02, T.z));
  malha(new THREE.CylinderGeometry(0.012, 0.02, 0.12, 16), M.preto, g, P(T.x, T.y + 0.14, T.z));
  const topo = P(T.x, T.y + 0.2, T.z);

  // cabo de entrada: da terminação, por cima da borda traseira da flutuação, até o conector de 600 V (PEN-001)
  const pen = (pref) => { const c = peca.caixa(pref); if (!c || c.isEmpty()) return null; return P(c.max.x + 0.012, (c.min.y + c.max.y) / 2, (c.min.z + c.max.z) / 2).add(B); };
  const p1 = pen('ROV-PEN-001');
  // a curva começa no conector: o pulso de energia anda de u = 1 (terminação) para u = 0 (garrafa), como no umbilical
  const entrada = new THREE.CatmullRomCurve3([p1, P(p1.x + 0.08, p1.y + 0.02, p1.z), P(0.7, 0.16, 0.14), P(0.64, 0.36, 0.08), P(0.45, 0.42, -0.02), P(T.x + 0.04, T.y + 0.03, T.z)]);
  malha(new THREE.TubeGeometry(entrada, 90, 0.009, 10, false), M.cabo, g);
  const pulso = new THREE.Mesh(new THREE.TubeGeometry(entrada, 90, 0.0125, 10, false), materialPulso());
  g.add(pulso);
  // cabos de saída (15 V) da tampa de serviço para a parte de trás do chassi, onde ficam as cargas
  for (const [pref, z] of [['ROV-PEN-002', 0.2], ['ROV-PEN-003', -0.2]]) {
    const q = pen(pref); if (!q) continue;
    const c = new THREE.CatmullRomCurve3([q, P(q.x + 0.07, q.y - 0.01, q.z), P(0.66, -0.08, (q.z + z) / 2), P(0.6, -0.24, z)]);
    malha(new THREE.TubeGeometry(c, 48, 0.008, 10, false), M.cabo, g);
  }
  return { grupo: g, topo, base: -0.385 - 0.022, pulso };
}
