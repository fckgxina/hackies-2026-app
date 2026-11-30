/* Telas de explicação direta: 2 (o desafio, com a garrafa real), 3 (por que dois estágios: o diagrama montado com as
 * peças reais do modelo) e 6 (DCM: os seis módulos reais dividindo a corrente). Cada visual mostra a ideia do texto. */
import * as THREE from 'three';
import { texturaTexto } from './motor.js';
import { novaTela, irCam, olhar, V, D, coluna, fundoEstudio } from './comum.js';
import { garrafaCompartilhada, ambienteEstudio, pecaReal, garrafaAberta, VISTA_GERAL, DCMS } from './garrafa.js';

const { gsap } = window;

export function rotulo3D(linhas, larg, alt, opcoes = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshBasicMaterial({
    map: texturaTexto(linhas, { w: 1024, h: Math.round(1024 * alt / larg), margem: 40, cor: '#ffffff', ...opcoes }), transparent: true, depthWrite: false }));
  m.renderOrder = 5;
  return m;
}
/** peça real em pé, com a face de cima (gravação/etiqueta) voltada para a câmera e um pouco inclinada para trás.
 * `giro` gira a peça no próprio plano antes (π/2 deita o eixo longo do DCM na horizontal). */
function deFrente(peca, escala, { incl = 0.32, giro = 0 } = {}) {
  const g = peca.criar();
  g.rotation.set(Math.PI / 2 - incl, giro, 0);
  g.scale.setScalar(escala);
  return g;
}
// ligação com fluxo animado (traços que andam)
function ligacao(pa, pb, cor) {
  const curva = new THREE.LineCurve3(pa, pb);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color(cor) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; uniform float uT, uA; uniform vec3 uC; void main(){ float tr = step(.45, fract(vUv.x * 14. - uT * 1.6)); gl_FragColor = vec4(uC * (1.2 + 2.2 * tr), uA * (.55 + .45 * tr)); }' });
  const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 1, 0.025, 8, false), mat);
  return m;
}

// ============================================================ 2. o desafio (garrafa real)
export function telaDesafio() {
  const tl = novaTela({
    nome: 'O desafio', tempo: '0:25', passos: 2, tema: 'escuro',
    notas: '<i>O guia pede uma conversão de cerca de 600 volts para 15 volts, com 1,5 quilowatt. (clique) Isso dá 100 ampères na saída. (clique) Tudo dentro de uma garrafa fechada, sem ventilação, que substitui a garrafa de alimentação de um ROV: abre por uma tampa só, e os cabos entram e saem por conectores roscados.</i>',
    html: coluna('o desafio.', [
      { html: 'entra <b>≈ 600 V CC</b> pelo umbilical.', tag: 'guia oficial' },
      { d: 250, html: 'sai <b>15 V</b> — uma única tensão.', tag: 'guia oficial' },
      { p: 0, html: '1.500 W ÷ 15 V = <b>100 A</b> na saída.', tag: 'cálculo', destaque: true },
      { p: 1, html: 'tudo numa garrafa fechada, sem ventilação, que abre por <b>uma tampa só</b>.', tag: 'substitui a garrafa de alimentação de um ROV · DEC-005' },
    ]),
  });
  fundoEstudio(tl.cena, 0x0f3346, 0x02090d, 0x6fc3ff, 0.32);
  tl.cena.add(new THREE.HemisphereLight(0xcfe8ff, 0x0a1218, 1.0));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.0); k1.position.set(-1, 2, 2); tl.cena.add(k1);
  let g = null;
  const pegar = async () => { g = await garrafaCompartilhada(); tl.cena.add(g.raiz); g.cortar(false); g.explodir(0); g.raiz.rotation.set(0, 0, 0); };
  tl.montar = async (renderer) => { tl.cena.environment = ambienteEstudio(renderer, { intensidade: 1 }); await pegar(); };
  tl.entrar = () => { pegar(); };
  const tampa = () => g && g.caixaDe(g.malhas.filter((m) => m.userData.nomes.some((n) => n.startsWith('ROV-PEN') || n.startsWith('ROV-CAP-002'))));
  tl.alcas = [
    { alvo: () => g && g.caixaDe(g.malhas), rotulo: 'garrafa · Ø 112 × 400 mm · 1.500 W', de: -1, ate: 0, margem: 8 },
    { alvo: tampa, rotulo: 'tampa de serviço · entra 600 V · sai 15 V / 100 A', de: 1, margem: 8 }];
  tl.estado = (p, imediato) => {
    if (p < 1) irCam(tl, V(0.02, 0.16, 0.78), V(0.02, 0, 0), imediato ? 0 : 1.6, imediato || p < 0);
    else irCam(tl, V(0.66, 0.06, 0.13), V(0.23, 0, 0.0), 1.8, imediato);
  };
  tl.atualizar = (dt, t) => { if (g) g.raiz.rotation.y = Math.sin(t * 0.25) * 0.18; olhar(tl); };
  return tl;
}

// ============================================================ 3. por que dois estágios (diagrama de blocos)
export function telaDoisEstagios() {
  const tl = novaTela({
    nome: 'Dois estágios', tempo: '0:30', passos: 2, tema: 'escuro',
    notas: '<i>Baixar de 600 para 15 volts num conversor só é uma relação de 40 para 1, com 100 ampères e isolação ao mesmo tempo: é difícil e perde rendimento. (clique) Por isso separamos as funções. Primeiro, o BCM: isola e reduz 16 vezes. (clique) Depois, os DCMs: regulam os 15 volts e dividem a corrente.</i>',
    html: coluna('por que dois estágios?', [
      { html: 'baixar <b>40 : 1</b> num só conversor, com 100 A e isolação, é difícil e perde rendimento.', tag: 'análise da equipe' },
      { p: 0, html: '1º estágio · <b>BCM</b>: isola e reduz 16 vezes. 600 V → 37,5 V.', tag: 'datasheet Vicor', destaque: true },
      { p: 1, html: '2º estágio · <b>DCM</b>: regula os 15 V e divide os 100 A.', tag: 'datasheet Vicor', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0d1726, 0x020306, 0x2a78d6, 0.3);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.9));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(1, 3, 4); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.6); k2.position.set(-2, 2.5, -3); tl.cena.add(k2);   // contorno
  // as peças reais do modelo, todas na mesma escala (1 mm → 0,01): entrada, 2 BCM, barramento, 6 DCM, saída
  const S = 10;
  const X = { ent: -2.3, bcm: -1.0, bus: 0.25, dcm: 1.45, sai: 2.75 };
  const suporte = (x) => { const g = new THREE.Group(); g.position.set(x, 0, 0); tl.cena.add(g); return g; };
  const sEnt = suporte(X.ent), sBcm = suporte(X.bcm), sBus = suporte(X.bus), sDcm = suporte(X.dcm), sSai = suporte(X.sai);
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.9 });
    const [pEnt, pBcm, pBus, pDcm, pSai] = await Promise.all([pecaReal(['ROV-PEN-001']), pecaReal(['ROV-BCM-001', 'ROV-BCM-002']),
      pecaReal(['ROV-BUS-001', 'ROV-BUS-002', 'ROV-CBUS']), pecaReal(['ROV-DCM-001']), pecaReal(['ROV-PEN-002'])]);
    // conectores: o lado do cabo fica para fora (entrada à esquerda, saída à direita)
    const ent = pEnt.criar(); ent.scale.setScalar(S); ent.rotation.y = Math.PI; sEnt.add(ent);
    const sai = pSai.criar(); sai.scale.setScalar(S); sSai.add(sai);
    sBcm.add(deFrente(pBcm, S));
    sBus.add(deFrente(pBus, S));
    for (let k = 0; k < 6; k++) {
      const m = deFrente(pDcm, S, { giro: Math.PI / 2 });
      m.position.set(((k % 3) - 1) * 0.425, k < 3 ? 0.15 : -0.15, 0);
      sDcm.add(m);
    }
  };
  const rot = (txt, sub, x, y) => { const r = rotulo3D([{ texto: txt, tam: 112, peso: 400, alinhar: 'center', y: 26 }, { texto: sub, tam: 70, mono: true, alinhar: 'center', cor: '#cfd8e6' }], 1.2, 0.42); r.position.set(x, y, 0); tl.cena.add(r); return r; };
  const rEnt = rot('600 V', 'entrada', X.ent, 0.42), rBcm = rot('BCM × 2', '÷ 16 · isola', X.bcm, 0.7), rBus = rot('37,5 V', 'barramento', X.bus, -0.68),
    rDcm = rot('DCM × 6', 'regula · divide', X.dcm, 0.62), rSai = rot('15 V', '100 A', X.sai, 0.42);
  const l1 = ligacao(V(-1.98, 0, 0), V(-1.67, 0, 0), 0xf5b301), l2 = ligacao(V(-0.33, 0, 0), V(0.07, 0, 0), 0x6fb0ff),
    l3 = ligacao(V(0.44, 0, 0), V(0.82, 0, 0), 0x6fb0ff), l4 = ligacao(V(2.08, 0, 0), V(2.37, 0, 0), 0xffffff);
  // caminho direto (um estágio só): arco vermelho por cima, com "40 : 1"
  const arco = new THREE.QuadraticBezierCurve3(V(X.ent, 0.32, 0), V(0.25, 2.2, 0), V(X.sai, 0.32, 0));
  const direto = new THREE.Mesh(new THREE.TubeGeometry(arco, 80, 0.022, 8, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4433).multiplyScalar(2.5), transparent: true }));
  const rDireto = rotulo3D([{ texto: '40 : 1 de uma vez?', tam: 96, peso: 400, alinhar: 'center', y: 40, cor: '#ff8a7a' }], 1.9, 0.32);
  rDireto.position.set(0.25, 1.55, 0);
  tl.cena.add(l1, l2, l3, l4, direto, rDireto);
  const novos = { bcm: [sBcm, rBcm, l1, l2, sBus, rBus], dcm: [sDcm, rDcm, l3, l4] };
  const mostrar = (lista, sim, d) => lista.forEach((o) => {
    const alvo = sim ? 1 : 0.001;
    if (o.material?.uniforms?.uA) gsap.to(o.material.uniforms.uA, { value: sim ? 1 : 0, duration: d });
    else gsap.to(o.scale, { x: alvo, y: alvo, z: alvo, duration: d, ease: 'saida' });
  });
  tl.estado = (p, imediato) => {
    const d = imediato ? 0 : D(1.1);
    mostrar(novos.bcm, p >= 0, d); mostrar(novos.dcm, p >= 1, d);
    gsap.to(direto.material, { opacity: p < 0 ? 1 : 0, duration: d });
    gsap.to(rDireto.material, { opacity: p < 0 ? 1 : 0, duration: d });
    if (p >= 1) mostrar([l1, l2, l3, l4], true, d);
    irCam(tl, V(0.35, 1.25, 9.4), V(0.25, 0.35, 0), imediato ? 0 : 1.4, imediato);
  };
  tl.atualizar = (dt, t) => {
    for (const l of [l1, l2, l3, l4]) l.material.uniforms.uT.value = t;
    for (const r of [rEnt, rBcm, rBus, rDcm, rSai, rDireto]) r.quaternion.copy(tl.camera.quaternion);
    for (const [k, s] of [sBcm, sBus, sDcm].entries()) s.rotation.y = Math.sin(t * 0.35 + k * 0.9) * 0.14;
    olhar(tl);
  };
  return tl;
}

// ============================================================ 6. DCM: a garrafa inteira, com os seis DCMs acesos
export function telaDCM() {
  const grafico = `<svg class="grafico-reta" viewBox="0 0 320 150" aria-label="reta de carga do DCM">
      <line class="eixo" x1="40" y1="120" x2="310" y2="120"/><line class="eixo" x1="40" y1="12" x2="40" y2="120"/>
      <path class="reta" d="M40 22 L300 110"/>
      <line class="eixo" x1="243" y1="120" x2="243" y2="91" stroke-dasharray="3 3"/>
      <circle cx="243" cy="91" r="4.5"/>
      <text x="44" y="16">15,79 V · vazio</text><text x="214" y="84">15,17 V</text><text x="226" y="138">16,7 A</text>
      <text x="282" y="138">21,4 A</text><text x="0" y="124">15 V</text>
    </svg>`;
  const tl = novaTela({
    nome: 'DCM', tempo: '0:35', passos: 2, tema: 'escuro',
    notas: '<i>O DCM é quem regula: aceita de 16 a 50 volts e entrega 15 volts fixos. Se os 600 volts oscilarem, o barramento muda, mas a saída não. São os seis módulos acesos embaixo da placa. (clique) Seis módulos dividem 100 ampères sem fio de comunicação: cada um abaixa um pouco a tensão quando a corrente sobe — é a reta de carga. Cada um fica com 16,7 ampères, 78 % do que aguenta. (clique) Se um falhar em aberto, os outros cinco ainda entregam 107 ampères.</i>',
    html: coluna('DCM: a regulação.', [
      { html: 'aceita <b>16–50 V</b> e entrega <b>15 V fixos</b>: a variação da entrada não chega ao ROV.', tag: 'datasheet · DCM3623T50M17C2T00' },
      { p: 0, html: `6 em paralelo dividem 100 A sozinhos, pela <b>reta de carga</b>: 16,7 A cada (78 %).${grafico}`, tag: 'datasheet · cálculo', destaque: true },
      { p: 1, html: 'se um falhar em aberto, os 5 restantes entregam até <b>107 A</b>.', tag: 'cálculo · redundância N−1' },
    ]),
  });
  fundoEstudio(tl.cena, 0x0e1a2c, 0x020306, 0x5ab0ff, 0.28);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.9));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(1, 4, 5); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.4); k2.position.set(-2, -2.5, 3); tl.cena.add(k2);   // de baixo: os DCMs ficam sob a placa
  let g = null;
  const centro = new THREE.Vector3();
  // corrente de cada módulo, escrita ao lado dele (sem borda nem nome de peça)
  const valor = (txt, cor) => texturaTexto([{ texto: txt, tam: 120, peso: 500, alinhar: 'center', y: 40, cor }], { w: 512, h: 170, margem: 10 });
  const rotulos = [];
  for (let k = 0; k < 6; k++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.0113), new THREE.MeshBasicMaterial({ map: valor('16,7 A', '#ffffff'), transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
    r.renderOrder = 9; tl.cena.add(r); rotulos.push(r);
  }
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.9 });
    g = await garrafaAberta(tl, renderer, DCMS);
    const p = await pecaReal(['ROV-DCM-00'], { centrar: false });
    const caixa = new THREE.Box3();
    rotulos.forEach((r, k) => {
      const b = p.caixa(`ROV-DCM-00${k + 1}`); caixa.union(b);
      const c = b.getCenter(new THREE.Vector3());
      r.position.set(c.x, b.min.y - 0.012, c.z + 0.022);
    });
    caixa.getCenter(centro);
  };
  const mudar = (r, txt, cor) => { r.material.map.dispose(); r.material.map = valor(txt, cor); };
  tl.estado = (p, imediato) => {
    g?.destacar(p >= 1 ? DCMS.filter((c) => c !== 'dcm3') : DCMS, { vermelhas: p >= 1 ? ['dcm3'] : [] });
    rotulos.forEach((r, k) => {
      if (p >= 1) mudar(r, k === 2 ? 'falhou' : '20,0 A', k === 2 ? '#ff8a7a' : '#f5b301');
      else mudar(r, '16,7 A', '#ffffff');
      gsap.to(r.material, { opacity: p >= 0 ? 1 : 0, duration: imediato ? 0 : D(0.7), delay: imediato ? 0 : k * 0.06 });
    });
    if (p < 0) irCam(tl, VISTA_GERAL.pos, VISTA_GERAL.alvo, 0, true);
    else irCam(tl, centro.clone().add(new THREE.Vector3(0.02, 0.06, 0.52)), centro.clone().add(new THREE.Vector3(0, -0.004, 0)), 1.8, imediato);
  };
  tl.atualizar = () => { rotulos.forEach((r) => r.quaternion.copy(tl.camera.quaternion)); olhar(tl); };
  return tl;
}

