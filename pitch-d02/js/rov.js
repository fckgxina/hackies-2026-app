/* ROV da abertura do pitch, feito a partir da foto do ROV da BRS Robótica Submarina enviada pelo usuário (01/12/2026,
 * post "visita técnica"): mini ROV de estrutura aberta com placas laterais pretas em arco (a parte de cima serve de alça),
 * carenagem laranja no topo com a câmera numa cúpula transparente embutida na frente, quatro luzes na frente (duas em cima,
 * duas embaixo), propulsores com detalhes azuis e dois cilindros pretos embaixo. O modelo comercial não foi identificado
 * (a busca não achou o nome): as medidas são estimadas pela foto. É ILUSTRATIVO. Como na foto, a logo da BRS fica na frente
 * da carenagem, ao lado da cúpula, e há uma plaquinha laranja "BRS" em cada placa lateral (logo do zip enviado pelo usuário).
 * Só a garrafa é peça real (GLB E13): ela é um dos dois cilindros de baixo; o outro é um invólucro genérico de eletrônica.
 * Tudo em metros; a cena escala o grupo. Frente em −x. O umbilical termina numa peça no alto, atrás; um cabo curto leva a
 * energia ao conector de 600 V da garrafa, e os cabos de 15 V seguem para o outro cilindro. */
import * as THREE from 'three';

// ruído para rugosidade e relevo (polietileno e pintura não são lisos)
const RUIDO = (() => {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), img = x.createImageData(n, n);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) { const v = 190 + r() * 65; img.data.set([v, v, v, 255], i * 4); }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.colorSpace = THREE.NoColorSpace;
  return t;
})();
const mat = (cor, rug, met = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: met, roughnessMap: RUIDO, bumpMap: RUIDO, bumpScale: 0.3, ...extra });
const M = {
  laranja: mat(0xe8741c, 0.5),                       // carenagem laranja
  chassi: mat(0x18191c, 0.62),                       // placas de polietileno pretas
  aluminio: mat(0xaeb3b8, 0.42, 1),
  anodPreto: mat(0x202328, 0.42, 1),                 // alumínio anodizado preto (cilindros, flanges)
  preto: mat(0x0f1113, 0.55),
  anod: mat(0x4a5058, 0.38, 1),
  azul: mat(0x2f6fd8, 0.42),                         // pás e anel interno dos propulsores
  cupula: new THREE.MeshStandardMaterial({ color: 0xd9e8f0, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false }),
  led: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff6ea, emissiveIntensity: 3.2, roughness: 0.3 }),
  ledVermelho: new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 4, roughness: 0.3 }),
  cabo: new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.5 }),
};
M.duto = Object.assign(M.preto.clone(), { side: THREE.DoubleSide });
M.farol = M.ledVermelho;   // o ponto vermelho da câmera pisca devagar (antes era o sinalizador)
// halo das luzes: textura radial, somada à cena
const HALO = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,248,236,1)'); gr.addColorStop(0.2, 'rgba(255,240,215,.55)'); gr.addColorStop(1, 'rgba(255,225,180,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
// letreiro pintado na carenagem
function letreiro(txt, cor = 'rgba(27,78,104,.95)') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192; const x = c.getContext('2d');
  x.fillStyle = cor; x.font = 'italic 800 150px "Archivo Variable", Arial, sans-serif'; x.textBaseline = 'middle';
  x.textAlign = 'center'; x.fillText(txt, 256, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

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

// propulsor com duto (do tamanho de um propulsor de mini ROV), pás azuis: eixo no +y local
function propulsor() {
  const g = new THREE.Group();
  malha(new THREE.CylinderGeometry(0.048, 0.048, 0.075, 36, 1, true), M.duto, g);
  for (const y of [-0.0375, 0.0375]) malha(new THREE.TorusGeometry(0.048, 0.005, 8, 36), M.preto, g, P(0, y, 0), [Math.PI / 2, 0, 0]);
  malha(new THREE.TorusGeometry(0.041, 0.004, 8, 36), M.azul, g, P(0, 0.02, 0), [Math.PI / 2, 0, 0]);   // anel azul interno
  malha(new THREE.CylinderGeometry(0.02, 0.022, 0.06, 20), M.anod, g, P(0, -0.008, 0));
  const rotor = new THREE.Group(); g.add(rotor); g.userData.rotor = rotor;   // pás e ponta giram juntas
  malha(new THREE.SphereGeometry(0.02, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), M.anod, rotor, P(0, 0.022, 0));
  for (let k = 0; k < 3; k++) {   // pás azuis, com passo
    const p = malha(new THREE.BoxGeometry(0.04, 0.003, 0.018), M.azul, rotor, null, [0.5, k * 2 * Math.PI / 3, 0]);
    p.position.set(Math.cos(k * 2 * Math.PI / 3) * 0.031, 0.014, -Math.sin(k * 2 * Math.PI / 3) * 0.031);
  }
  for (const a of [0, Math.PI]) {
    const s = malha(new THREE.BoxGeometry(0.028, 0.005, 0.009), M.preto, g, P(Math.cos(a) * 0.034, -0.028, Math.sin(a) * 0.034)); s.rotation.y = -a;
  }
  return g;
}

/** Monta o ROV com a garrafa real `peca` (de pecaReal, centrada; comprimento em x, tampa de serviço em +x).
 *  Retorna { grupo, topo (onde o umbilical entra), base e alto (y mais baixo e mais alto), pulso, rotores, brilhos, farol, luzFrente }. */
export function criarROV(peca, materialPulso) {
  const g = new THREE.Group();
  const ZP = 0.19, YB = -0.17;   // placas laterais; fundo

  // placas laterais pretas: corpo retangular e, em cima, um arco que serve de alça (com o vão da mão)
  const lado = new THREE.Shape();
  lado.moveTo(-0.2, YB); lado.lineTo(0.2, YB); lado.quadraticCurveTo(0.235, YB, 0.235, YB + 0.035);
  lado.lineTo(0.235, 0.095); lado.quadraticCurveTo(0.0, 0.31, -0.235, 0.095);
  lado.lineTo(-0.235, YB + 0.035); lado.quadraticCurveTo(-0.235, YB, -0.2, YB);
  const alca = new THREE.Path();
  alca.moveTo(-0.165, 0.118); alca.lineTo(0.165, 0.118); alca.quadraticCurveTo(0.0, 0.245, -0.165, 0.118);
  lado.holes.push(alca, retArred(0.3, 0.15, 0.03, 0, -0.06, true), circ(-0.17, 0.03, 0.03), circ(0.17, 0.03, 0.03));
  const placa = new THREE.ExtrudeGeometry(lado, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 24 });
  placa.translate(0, 0, -0.006);
  for (const z of [-ZP, ZP]) malha(placa, M.chassi, g, P(0, 0, z));
  // plaquinha laranja "BRS" na frente de cada placa, abaixo do vão da alça (como na foto)
  const plaqueta = letreiro('BRS', 'rgba(27,78,104,.95)');
  for (const sz of [-1, 1]) {
    malha(new THREE.BoxGeometry(0.052, 0.021, 0.002), M.laranja, g, P(-0.115, 0.097, sz * (ZP + 0.009)));
    malha(new THREE.PlaneGeometry(0.046, 0.0172), plaqueta, g, P(-0.115, 0.097, sz * (ZP + 0.0102)), [0, sz > 0 ? 0 : Math.PI, 0]);
  }
  // travessas pretas embaixo (frente e trás) e no meio
  for (const x of [-0.21, 0.21]) malha(new THREE.BoxGeometry(0.024, 0.02, 2 * ZP), M.chassi, g, P(x, YB + 0.012, 0));
  malha(new THREE.BoxGeometry(0.3, 0.012, 0.03), M.chassi, g, P(0, YB + 0.008, 0));

  // carenagem laranja no topo (por cima dos propulsores verticais, com os furos deles)
  const b = 0.018, pegada = retArred(0.38 - 2 * b, 0.34 - 2 * b, 0.025);
  pegada.holes.push(circ(-0.07, 0.085, 0.052), circ(-0.07, -0.085, 0.052), circ(0.11, 0.085, 0.052), circ(0.11, -0.085, 0.052));
  const carenagem = new THREE.ExtrudeGeometry(pegada, { depth: 0.1 - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 24 });
  carenagem.rotateX(-Math.PI / 2); carenagem.translate(0.01, 0.06 + b, 0);
  malha(carenagem, M.laranja, g);
  // logo da BRS na frente da carenagem, entre a cúpula e a luz de cima (lado +z, à direita de quem olha de frente)
  const texLogo = new THREE.TextureLoader().load(new URL('../img/logo-brs-cor.png', import.meta.url).href);
  texLogo.colorSpace = THREE.SRGBColorSpace; texLogo.anisotropy = 4;
  const matLogo = new THREE.MeshStandardMaterial({ map: texLogo, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  malha(new THREE.PlaneGeometry(0.058, 0.035), matLogo, g, P(-0.1805, 0.113, 0.099), [0, -Math.PI / 2, 0]);

  // câmera: cúpula transparente embutida na frente da carenagem, com a câmera e um LED vermelho dentro
  const YC = 0.075, RC = 0.055;
  const cup = malha(new THREE.SphereGeometry(RC, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), M.cupula, g, P(-0.17, YC, 0), [0, 0, Math.PI / 2]); cup.renderOrder = 6;
  malha(new THREE.TorusGeometry(RC + 0.003, 0.006, 10, 40), M.anodPreto, g, P(-0.17, YC, 0), [0, Math.PI / 2, 0]);
  malha(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 24), M.anodPreto, g, P(-0.165, YC, 0), [0, 0, Math.PI / 2]);
  malha(new THREE.CircleGeometry(0.016, 24), M.preto, g, P(-0.186, YC, 0), [0, -Math.PI / 2, 0]);
  malha(new THREE.SphereGeometry(0.006, 12, 8), M.ledVermelho, g, P(-0.2, YC + 0.022, 0.026));

  // quatro luzes na frente: duas em cima, ao lado da carenagem, e duas embaixo
  const brilhos = [];
  for (const [y, z] of [[0.085, -0.155], [0.085, 0.155], [-0.125, -0.155], [-0.125, 0.155]]) {
    malha(new THREE.CylinderGeometry(0.021, 0.021, 0.045, 22), M.preto, g, P(-0.215, y, z), [0, 0, Math.PI / 2]);
    malha(new THREE.CircleGeometry(0.017, 22), M.led, g, P(-0.2385, y, z), [0, -Math.PI / 2, 0]);
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO, color: 0xfff6ea, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
    h.position.set(-0.243, y, z); h.scale.setScalar(0.075); g.add(h); brilhos.push(h);
    cilindroEntre(P(-0.2, y, z), P(-0.2, y, Math.sign(z) * (ZP - 0.006)), 0.008, M.chassi, g);   // suporte até a placa
  }

  // propulsores: quatro horizontais vetoriais nos cantos e quatro verticais sob a carenagem
  const rotores = [];
  for (const [x, z] of [[-0.15, -0.12], [-0.15, 0.12], [0.15, -0.12], [0.15, 0.12]]) {
    const v = new THREE.Group(); v.position.set(x, -0.005, z); v.rotation.y = Math.sign(x) * Math.sign(z) * Math.PI / 4; g.add(v);
    const t = propulsor(); t.rotation.z = Math.PI / 2; v.add(t); rotores.push(t.userData.rotor);
  }
  for (const [x, z] of [[-0.06, 0.085], [-0.06, -0.085], [0.12, 0.085], [0.12, -0.085]]) {
    const t = propulsor(); t.position.set(x, 0.09, z); g.add(t); rotores.push(t.userData.rotor);
  }

  // embaixo, dois cilindros pretos: a garrafa de alimentação (peça real) e um invólucro de eletrônica
  const B = P(0.0, -0.105, 0.058);
  const garrafa = peca.criar(); garrafa.position.copy(B); g.add(garrafa);
  const raio = Math.max(peca.tamanho.y, peca.tamanho.z) / 2;
  const E = P(-0.01, -0.105, -0.058);
  malha(new THREE.CylinderGeometry(raio * 0.92, raio * 0.92, 0.36, 36), M.anodPreto, g, E, [0, 0, Math.PI / 2]);
  for (const dx of [-0.18, 0.18]) malha(new THREE.CylinderGeometry(raio, raio, 0.022, 36), M.anodPreto, g, P(E.x + dx, E.y, E.z), [0, 0, Math.PI / 2]);
  for (const dx of [-0.11, 0.11]) {   // cintas que prendem os dois cilindros na travessa de baixo
    for (const c of [B, E]) malha(new THREE.TorusGeometry(raio + 0.004, 0.004, 8, 40), M.preto, g, P(c.x + dx, c.y, c.z), [0, Math.PI / 2, 0]);
    malha(new THREE.BoxGeometry(0.026, 0.01, 2 * ZP), M.chassi, g, P(dx, B.y - raio - 0.008, 0));
  }

  // terminação do umbilical no alto, atrás (o peso vai para o chassi, não para o conector)
  const T = P(0.17, 0.165, 0);
  malha(new THREE.BoxGeometry(0.06, 0.014, 0.07), M.aluminio, g, P(T.x, T.y, T.z));
  malha(new THREE.TorusGeometry(0.026, 0.006, 8, 24, Math.PI), M.aluminio, g, P(T.x, T.y + 0.007, T.z));
  malha(new THREE.CylinderGeometry(0.008, 0.013, 0.07, 14), M.preto, g, P(T.x, T.y + 0.065, T.z));
  const topo = P(T.x, T.y + 0.1, T.z);

  // cabo de entrada: da terminação, pela traseira, até o conector de 600 V (PEN-001); o pulso anda da terminação para a garrafa
  const pen = (pref) => { const c = peca.caixa(pref); if (!c || c.isEmpty()) return null; return P(c.max.x + 0.008, (c.min.y + c.max.y) / 2, (c.min.z + c.max.z) / 2).add(B); };
  const p1 = pen('ROV-PEN-001');
  const entrada = new THREE.CatmullRomCurve3([p1, P(p1.x + 0.03, p1.y + 0.01, p1.z), P(0.265, 0.02, 0.04), P(0.24, 0.13, 0.01), P(T.x + 0.025, T.y + 0.01, 0)]);
  malha(new THREE.TubeGeometry(entrada, 60, 0.0055, 10, false), M.cabo, g);
  const pulso = new THREE.Mesh(new THREE.TubeGeometry(entrada, 60, 0.008, 10, false), materialPulso());
  g.add(pulso);
  // cabos de 15 V: da tampa de serviço da garrafa para o outro cilindro
  for (const [pref, dy] of [['ROV-PEN-002', 0.015], ['ROV-PEN-003', -0.015]]) {
    const q = pen(pref); if (!q) continue;
    const c = new THREE.CatmullRomCurve3([q, P(q.x + 0.03, q.y, q.z), P(0.24, E.y + dy, 0.0), P(E.x + 0.2, E.y + dy, E.z)]);
    malha(new THREE.TubeGeometry(c, 40, 0.005, 10, false), M.cabo, g);
  }
  return { grupo: g, topo, base: YB, alto: 0.205, pulso, rotores, brilhos, farol: M.farol, luzFrente: P(-0.24, -0.02, 0) };
}
