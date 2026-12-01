/* ROV da abertura do pitch: mini ROV de estrutura aberta, no estilo do BlueROV2 (Blue Robotics).
 * Por que esse estilo (01/12/2026, pedido do usuário: "semelhante ao da BRS"): a BRS Robótica Submarina é parceira da
 * Blue Robotics e trabalha com mini ROVs; e a garrafa do D02 foi pensada para substituir o invólucro de fonte OTPS da
 * Blue Robotics, que entra no lugar da bateria do BlueROV2 e entrega 15 V (H-03). O modelo do ROV da BRS NÃO foi
 * confirmado: isto é ILUSTRATIVO, com formas simples, sem marca nem logotipo de terceiros. Só a garrafa é peça real (GLB E13).
 * Tudo em metros; a cena escala o grupo. Frente em −x. A garrafa fica embaixo do tubo principal, no lugar da bateria; o
 * umbilical termina numa peça na traseira e um cabo curto leva a energia ao conector de 600 V da tampa de serviço; os cabos
 * de 15 V seguem da tampa de serviço para o tubo principal. */
import * as THREE from 'three';

// ruído para rugosidade e relevo (espuma e polietileno não são lisos)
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
  espuma: mat(0x16181b, 0.86),                       // flutuação preta
  chassi: mat(0x1d2024, 0.6),                        // placas de polietileno pretas
  aluminio: mat(0xaeb3b8, 0.42, 1),
  anodPreto: mat(0x25292e, 0.4, 1),                  // alumínio anodizado preto (flanges, tampas)
  preto: mat(0x0f1113, 0.55),
  anod: mat(0x4a5058, 0.38, 1),
  acrilico: new THREE.MeshStandardMaterial({ color: 0xcfe3ef, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false }),
  placaEletr: mat(0x1f5f3a, 0.55),                   // placa de eletrônica dentro do tubo
  led: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff1d6, emissiveIntensity: 2.6, roughness: 0.3 }),
  cabo: new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.5 }),
};
M.duto = Object.assign(M.preto.clone(), { side: THREE.DoubleSide });
M.farol = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xfff4e0, emissiveIntensity: 0, roughness: 0.3 });
// halo das luzes: textura radial, somada à cena
const HALO = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,246,228,1)'); gr.addColorStop(0.18, 'rgba(255,236,200,.55)'); gr.addColorStop(1, 'rgba(255,220,170,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
// letreiro pintado na flutuação
function letreiro(txt, cor = 'rgba(236,236,236,.9)') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192; const x = c.getContext('2d');
  x.fillStyle = cor; x.font = '800 150px "Archivo Variable", Arial, sans-serif'; x.textBaseline = 'middle';
  x.fillText(txt, 10, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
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
const blocoArred = (w, h, d, r, b = 0.008) => {   // caixa de cantos arredondados (w em x, h em y, d em z)
  const g = new THREE.ExtrudeGeometry(retArred(w - 2 * b, h - 2 * b, r), { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 12 });
  g.translate(0, 0, -(d - 2 * b) / 2); return g;
};

// propulsor com duto (do tamanho de um propulsor de mini ROV): eixo no +y local
function propulsor() {
  const g = new THREE.Group();
  malha(new THREE.CylinderGeometry(0.048, 0.048, 0.075, 36, 1, true), M.duto, g);
  for (const y of [-0.0375, 0.0375]) malha(new THREE.TorusGeometry(0.048, 0.005, 8, 36), M.preto, g, P(0, y, 0), [Math.PI / 2, 0, 0]);
  malha(new THREE.CylinderGeometry(0.02, 0.022, 0.06, 20), M.anod, g, P(0, -0.008, 0));
  const rotor = new THREE.Group(); g.add(rotor); g.userData.rotor = rotor;   // pás e ponta giram juntas
  malha(new THREE.SphereGeometry(0.02, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), M.anod, rotor, P(0, 0.022, 0));
  for (let k = 0; k < 3; k++) {   // pás, com passo
    const p = malha(new THREE.BoxGeometry(0.04, 0.003, 0.018), M.preto, rotor, null, [0.5, k * 2 * Math.PI / 3, 0]);
    p.position.set(Math.cos(k * 2 * Math.PI / 3) * 0.031, 0.014, -Math.sin(k * 2 * Math.PI / 3) * 0.031);
  }
  for (const a of [0, Math.PI]) {   // suportes do motor no duto
    const s = malha(new THREE.BoxGeometry(0.028, 0.005, 0.009), M.preto, g, P(Math.cos(a) * 0.034, -0.028, Math.sin(a) * 0.034)); s.rotation.y = -a;
  }
  return g;
}

/** Monta o mini ROV com a garrafa real `peca` (de pecaReal, centrada; comprimento em x, tampa de serviço em +x).
 *  Retorna { grupo, topo (onde o umbilical entra), base e alto (y mais baixo e mais alto), pulso, rotores, brilhos, farol, luzFrente }. */
export function criarROV(peca, materialPulso) {
  const g = new THREE.Group();
  const ZP = 0.19;   // placas laterais

  // placas laterais vazadas
  const lado = retArred(0.5, 0.27, 0.045, 0, 0);
  lado.holes.push(retArred(0.17, 0.1, 0.025, 0, -0.035, true), circ(-0.165, -0.04, 0.048), circ(0.165, -0.04, 0.048), retArred(0.3, 0.05, 0.02, 0, 0.075, true));
  const placa = new THREE.ExtrudeGeometry(lado, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 16 });
  placa.translate(0, 0, -0.006);
  for (const z of [-ZP, ZP]) malha(placa, M.chassi, g, P(0, 0, z));
  // travessas (em cima e embaixo, na frente e atrás)
  for (const x of [-0.215, 0.215]) for (const y of [0.115, -0.115]) malha(new THREE.BoxGeometry(0.022, 0.022, 2 * ZP), M.chassi, g, P(x, y, 0));

  // flutuação: dois blocos pretos no topo, com "D02" pintado em branco no lado de fora
  for (const z of [-0.115, 0.115]) malha(blocoArred(0.44, 0.075, 0.115, 0.025), M.espuma, g, P(0, 0.164, z));
  malha(new THREE.PlaneGeometry(0.14, 0.052), letreiro('D02'), g, P(-0.08, 0.164, 0.115 + 0.0576));

  // tubo principal de acrílico (eletrônica), com cúpula da câmera na frente e tampa de alumínio atrás
  const YT = 0.06, RT = 0.057;
  const tubo = malha(new THREE.CylinderGeometry(RT, RT, 0.3, 40, 1, true), M.acrilico, g, P(0, YT, 0), [0, 0, Math.PI / 2]); tubo.renderOrder = 6;
  const cupula = malha(new THREE.SphereGeometry(RT, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.acrilico, g, P(-0.15, YT, 0), [0, 0, Math.PI / 2]); cupula.renderOrder = 6;
  for (const x of [-0.15, 0.15]) malha(new THREE.CylinderGeometry(RT + 0.005, RT + 0.005, 0.016, 40), M.anodPreto, g, P(x, YT, 0), [0, 0, Math.PI / 2]);
  malha(new THREE.CylinderGeometry(RT + 0.003, RT + 0.003, 0.012, 40), M.anodPreto, g, P(0.164, YT, 0), [0, 0, Math.PI / 2]);
  for (const [dy, dz] of [[0.025, 0.02], [0.025, -0.02], [-0.02, 0.025], [-0.02, -0.025]]) malha(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 12), M.aluminio, g, P(0.178, YT + dy, dz), [0, 0, Math.PI / 2]);
  malha(new THREE.BoxGeometry(0.26, 0.003, 0.085), M.anodPreto, g, P(0, YT - 0.012, 0));
  malha(new THREE.BoxGeometry(0.1, 0.002, 0.07), M.placaEletr, g, P(0.02, YT - 0.009, 0));
  malha(new THREE.BoxGeometry(0.07, 0.002, 0.06), M.placaEletr, g, P(-0.07, YT - 0.009, 0));
  malha(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 20), M.preto, g, P(-0.14, YT, 0), [0, 0, Math.PI / 2]);   // câmera

  // propulsores: quatro horizontais vetoriais nos cantos e quatro verticais por fora das placas
  const rotores = [];
  for (const [x, z] of [[-0.165, -0.125], [-0.165, 0.125], [0.165, -0.125], [0.165, 0.125]]) {
    const v = new THREE.Group(); v.position.set(x, -0.045, z); v.rotation.y = Math.sign(x) * Math.sign(z) * Math.PI / 4; g.add(v);
    const t = propulsor(); t.rotation.z = Math.PI / 2; v.add(t); rotores.push(t.userData.rotor);
  }
  for (const x of [-0.15, 0.15]) for (const sz of [-1, 1]) {
    const t = propulsor(); t.position.set(x, 0.06, sz * (ZP + 0.062)); g.add(t); rotores.push(t.userData.rotor);
    malha(new THREE.BoxGeometry(0.03, 0.02, 0.016), M.chassi, g, P(x, 0.06, sz * (ZP + 0.012)));   // suporte na placa
  }

  // frente (−x): duas luzes
  const brilhos = [];
  for (const z of [-0.1, 0.1]) {
    malha(new THREE.CylinderGeometry(0.019, 0.019, 0.04, 20), M.anod, g, P(-0.232, 0.06, z), [0, 0, Math.PI / 2]);
    malha(new THREE.CircleGeometry(0.015, 20), M.led, g, P(-0.2525, 0.06, z), [0, -Math.PI / 2, 0]);
    malha(new THREE.BoxGeometry(0.012, 0.055, 0.02), M.chassi, g, P(-0.215, 0.09, z));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO, color: 0xfff1d6, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
    h.position.set(-0.258, 0.06, z); h.scale.setScalar(0.07); g.add(h); brilhos.push(h);
  }

  // a garrafa de alimentação (peça real) embaixo do tubo principal, no lugar da bateria, presa por duas cintas
  const B = P(0.0, -0.062, 0);
  const garrafa = peca.criar(); garrafa.position.copy(B); g.add(garrafa);
  const raio = Math.max(peca.tamanho.y, peca.tamanho.z) / 2;
  for (const dx of [-0.11, 0.11]) {
    malha(new THREE.TorusGeometry(raio + 0.005, 0.005, 8, 48), M.anodPreto, g, P(B.x + dx, B.y, B.z), [0, Math.PI / 2, 0]);
    malha(new THREE.BoxGeometry(0.03, 0.01, 2 * ZP), M.chassi, g, P(B.x + dx, B.y - raio - 0.01, 0));
  }

  // terminação do umbilical na traseira (o peso vai para o chassi, não para o conector)
  const T = P(0.215, 0.13, 0);
  malha(new THREE.BoxGeometry(0.05, 0.016, 0.08), M.aluminio, g, P(T.x, T.y, T.z));
  malha(new THREE.TorusGeometry(0.028, 0.006, 8, 24, Math.PI), M.aluminio, g, P(T.x, T.y + 0.008, T.z));
  malha(new THREE.CylinderGeometry(0.008, 0.013, 0.07, 14), M.preto, g, P(T.x, T.y + 0.07, T.z));
  const topo = P(T.x, T.y + 0.105, T.z);

  // cabo de entrada: da terminação até o conector de 600 V (PEN-001); o pulso anda da terminação para a garrafa
  const pen = (pref) => { const c = peca.caixa(pref); if (!c || c.isEmpty()) return null; return P(c.max.x + 0.008, (c.min.y + c.max.y) / 2, (c.min.z + c.max.z) / 2).add(B); };
  const p1 = pen('ROV-PEN-001');
  const entrada = new THREE.CatmullRomCurve3([p1, P(p1.x + 0.035, p1.y + 0.01, p1.z), P(0.27, 0.0, p1.z * 0.5), P(0.255, 0.1, 0), P(T.x + 0.02, T.y + 0.012, 0)]);
  malha(new THREE.TubeGeometry(entrada, 60, 0.0055, 10, false), M.cabo, g);
  const pulso = new THREE.Mesh(new THREE.TubeGeometry(entrada, 60, 0.008, 10, false), materialPulso());
  g.add(pulso);
  // cabos de 15 V: da tampa de serviço da garrafa para a tampa traseira do tubo principal
  for (const [pref, dz] of [['ROV-PEN-002', 0.02], ['ROV-PEN-003', -0.02]]) {
    const q = pen(pref); if (!q) continue;
    const c = new THREE.CatmullRomCurve3([q, P(q.x + 0.03, q.y + 0.005, q.z), P(0.235, 0.02, dz * 1.5), P(0.2, YT + 0.0, dz), P(0.186, YT + 0.0, dz)]);
    malha(new THREE.TubeGeometry(c, 40, 0.005, 10, false), M.cabo, g);
  }
  return { grupo: g, topo, base: -0.135, alto: 0.205, pulso, rotores, brilhos, farol: M.farol, luzFrente: P(-0.26, 0.06, 0) };
}
