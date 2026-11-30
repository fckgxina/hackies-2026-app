/* Telas de estúdio: 4 (BCM real), 5 (barramento real), 7 (caminho da energia), 8 (calor), 9 (custos),
 * 10 (por dentro) e 11 (decisões). As peças vêm do modelo 3D (pecaReal), não de formas genéricas. */
import * as THREE from 'three';
import { texturaTexto, GLSL_RUIDO, REDUZIR } from './motor.js';
import { novaTela, irCam, olhar, V, D, coluna, fundoEstudio } from './comum.js';
import { instanciaGarrafa, garrafaCompartilhada, ambienteEstudio, CAMINHO, pecaReal, caixaMundo } from './garrafa.js';

const { gsap } = window;

// ============================================================ 4. BCM: o módulo real, a relação fixa e a isolação
// partículas que andam em linha reta (de `de` até `ate`), com espalhamento lateral; densidade = corrente
function correnteza(n, de, ate, larg, cor, tam) {
  const pos = new Float32Array(n * 3), u = new Float32Array(n), off = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) { u[k] = Math.random(); off[k * 2] = (Math.random() - 0.5) * larg; off[k * 2 + 1] = Math.random() * 0.05; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: tam, color: cor, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false;
  const dir = ate.clone().sub(de), cima = new THREE.Vector3(0, 1, 0);
  const lat = new THREE.Vector3().crossVectors(dir, cima).normalize();
  pts.userData.passo = (dt, vel) => {
    const a = g.attributes.position.array;
    for (let k = 0; k < n; k++) {
      u[k] = (u[k] + dt * vel) % 1;
      a[k * 3] = de.x + dir.x * u[k] + lat.x * off[k * 2] + cima.x * off[k * 2 + 1];
      a[k * 3 + 1] = de.y + dir.y * u[k] + lat.y * off[k * 2] + cima.y * off[k * 2 + 1];
      a[k * 3 + 2] = de.z + dir.z * u[k] + lat.z * off[k * 2] + cima.z * off[k * 2 + 1];
    }
    g.attributes.position.needsUpdate = true;
  };
  return pts;
}

export function telaBCM() {
  const tl = novaTela({
    tema: 'escuro', nome: 'BCM', tempo: '0:40', passos: 3,
    notas: '<i>O BCM funciona como um transformador de corrente contínua: a tensão sai dezesseis vezes menor e a corrente, dezesseis vezes maior — vejam as partículas: poucas entrando, muitas saindo. Com 600 volts, ele entrega 37,5. Ele não regula, e por isso chega a cerca de 96 % de rendimento. (clique) Ele também isola: 4.300 volts de isolação entre a alta tensão e o resto da garrafa. (clique) Usamos dois em paralelo. Cada um aguenta 35 ampères e vai trabalhar com cerca de 22. (clique) A partida é suave, de 1 a 2 milissegundos, e eles informam tensão, corrente e temperatura por PMBus.</i>',
    html: coluna('BCM: um transformador de CC.', [
      { html: 'a tensão cai <b>16 vezes</b> e a corrente sobe 16 vezes: <b>600 V → 37,5 V</b>.', tag: 'datasheet · BCM4414VH0E5035T02 · K = 1/16' },
      { d: 250, html: 'não regula — por isso chega a <b>≈ 96 %</b> de rendimento.', tag: 'estimativa' },
      { p: 0, html: 'isola <b>4.300 V</b> entre a alta tensão e o resto da garrafa.', tag: 'datasheet · carcaça no terra de proteção', destaque: true },
      { p: 1, html: 'dois em paralelo: <b>44 A</b> no total, ≈ 22 A cada (aguentam 35 A).', tag: 'cálculo' },
      { p: 2, html: 'partida suave de 1–2 ms e telemetria por PMBus.', tag: 'datasheet' },
    ]),
  });
  fundoEstudio(tl.cena, 0x0e1626, 0x04060a, 0x2a78d6, 0.35);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.8));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.0); k1.position.set(0.5, 3, 4); tl.cena.add(k1);
  const luzA = new THREE.PointLight(0xffb84a, 14, 7); luzA.position.set(-2.4, 1.2, 1.6); tl.cena.add(luzA);   // lado HI (âmbar)
  const luzB = new THREE.PointLight(0x7fb5f2, 14, 7); luzB.position.set(2.8, 1.2, 1.6); tl.cena.add(luzB);    // lado LO (azul)
  // o BCM real em escala 25:1, com a face gravada para a câmera; o 2º BCM fica na posição real, ao lado
  const S = 25;
  const raiz = new THREE.Group(); raiz.position.set(0.25, 0.05, 0); raiz.rotation.x = Math.PI / 2 - 0.55; tl.cena.add(raiz);
  const m1 = new THREE.Group(), m2 = new THREE.Group(); raiz.add(m1, m2);
  const cx = {};
  // isolação: faixa de luz deitada sobre a face do módulo, entre o lado HI e o lado LO
  const materialParede = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uF: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `${GLSL_RUIDO} varying vec2 vUv; uniform float uT, uF;
      void main(){ float l = sin(vUv.y * 70. + uT * 6. + fbm(vUv * vec2(2., 10.) + uT) * 6.) * .5 + .5;
        float bord = smoothstep(.5, .0, abs(vUv.x - .5));
        float a = (.25 + .75 * pow(l, 8.)) * bord * uF * smoothstep(0., .08, vUv.y) * smoothstep(1., .92, vUv.y);
        gl_FragColor = vec4(vec3(.75, .88, 1.) * a * 2.4, a); }`,
  });
  const faixa = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.2), materialParede);
  faixa.rotation.x = -Math.PI / 2; faixa.renderOrder = 8; raiz.add(faixa);
  let hi = null, lo = null, hi2 = null, lo2 = null;
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 1 });
    const [a, b] = await Promise.all([pecaReal(['ROV-BCM-001', 'ROV-LUG-HI-1', 'ROV-LUG-LO-1'], { centrar: false }),
      pecaReal(['ROV-BCM-002', 'ROV-LUG-HI-2', 'ROV-LUG-LO-2'], { centrar: false })]);
    const c = a.caixa('ROV-BCM-001').getCenter(new THREE.Vector3());
    const g1 = a.criar(), g2 = b.criar();
    g1.position.copy(c).negate(); g2.position.copy(c).negate();
    m1.add(g1); m2.add(g2); m1.scale.setScalar(S); m2.scale.setScalar(S);
    cx.g1 = g1; cx.g2 = g2; cx.hi = a.caixa('ROV-LUG-HI'); cx.lo = a.caixa('ROV-LUG-LO'); cx.bcm2 = b.caixa('ROV-BCM-002');
    // pontos (no referencial da raiz) para as correntezas: entram pelo terminal HI, saem pelo LO
    const loc = (v) => v.clone().sub(c).multiplyScalar(S);
    const pHi = loc(cx.hi.getCenter(new THREE.Vector3())), pLo = loc(cx.lo.getCenter(new THREE.Vector3()));
    const topo = loc(new THREE.Vector3(0, a.caixa('ROV-BCM-001').max.y, 0)).y + 0.04;
    const zc = loc(a.caixa('ROV-BCM-001').getCenter(new THREE.Vector3())).z;
    faixa.position.set(0, topo + 0.02, zc);
    // poucas partículas grandes no lado HI (≈ 1,4 A); 16 vezes mais no lado LO (≈ 22 A)
    hi = correnteza(36, new THREE.Vector3(pHi.x - 1.1, topo, zc), new THREE.Vector3(pHi.x, topo, zc), 0.12, 0xffc04a, 0.075);
    lo = correnteza(576, new THREE.Vector3(pLo.x, topo, zc), new THREE.Vector3(pLo.x + 1.1, topo, zc), 0.55, 0x7fb5f2, 0.04);
    hi2 = new THREE.Points(hi.geometry, hi.material); lo2 = new THREE.Points(lo.geometry, lo.material);
    const dz = loc(cx.bcm2.getCenter(new THREE.Vector3())).z - zc;
    for (const q of [hi2, lo2]) { q.position.z = dz; q.frustumCulled = false; }
    raiz.add(hi, lo, hi2, lo2);
  };
  tl.alcas = [
    { alvo: () => cx.g1 && caixaMundo(cx.g1, cx.hi), rotulo: 'HI · 600 V · ≈ 1,4 A', de: -1, ate: -1, margem: 6 },
    { alvo: () => cx.g1 && caixaMundo(cx.g1, cx.lo), rotulo: 'LO · 37,5 V · ≈ 22 A', de: -1, ate: -1, margem: 6 },
    { alvo: faixa, rotulo: 'isolação · 4.300 V', de: 0, ate: 0, margem: 4 },
    { alvo: () => cx.g2 && caixaMundo(cx.g2, cx.bcm2), rotulo: '2º BCM · em paralelo', de: 1, ate: 1, margem: 6 }];
  const est = { vel: 1, par2: 0, parede: 0 };
  tl.estado = (p, imediato) => {
    const d = imediato ? 0 : D(1.4);
    gsap.to(est, { par2: p >= 1 ? 1 : 0, parede: p === 0 ? 1.3 : p > 0 ? 0.3 : 0, duration: d, ease: 'saida' });
    if (p === 2 && !imediato) { est.vel = 0; gsap.to(est, { vel: 1, duration: D(2.2), ease: 'power2.in' }); } else if (p !== 2) est.vel = 1;
    if (p <= 0) irCam(tl, V(0.3, 0.75, 8.2), V(0.25, 0.1, 0), p < 0 ? 0 : 1.2, p < 0 || imediato);
    else irCam(tl, V(0.4, 0.9, 10.2), V(0.25, -0.35, -0.3), 1.8, imediato);
  };
  tl.atualizar = (dt, t) => {
    const v = 0.42 * est.vel;
    hi?.userData.passo(dt, v); lo?.userData.passo(dt, v);
    m2.visible = est.par2 > 0.01;
    if (hi2) hi2.visible = lo2.visible = m2.visible;
    m2.scale.setScalar(S * Math.max(est.par2, 0.001));
    materialParede.uniforms.uT.value = t; materialParede.uniforms.uF.value = est.parede;
    raiz.rotation.y = Math.sin(t * 0.3) * 0.08;
    olhar(tl);
  };
  return tl;
}

// ============================================================ 5. barramento de 37,5 V (barras de cobre reais)
export function telaBarramento() {
  const medidor = `<svg class="medidor" viewBox="0 0 320 66" aria-label="capacitância no barramento: 364 de 470 microfarads">
      <rect class="fundo" x="0" y="20" width="300" height="14" rx="3"/>
      <rect class="cheio" x="0" y="20" width="232" height="14" rx="3"/>
      <line class="limite" x1="300" y1="12" x2="300" y2="42"/>
      <text x="0" y="58">0</text><text x="232" y="58" text-anchor="middle">364 µF</text>
      <text class="lim" x="300" y="8" text-anchor="end">limite do fabricante · 470 µF</text>
    </svg>`;
  const tl = novaTela({
    tema: 'escuro', nome: 'Barramento', tempo: '0:20', passos: 1,
    notas: '<i>Entre os dois estágios fica um barramento de 37,5 volts e 44 ampères: as duas barras de cobre que vocês veem, alimentadas pelos terminais de saída dos BCMs. (clique) O fabricante limita a capacitância nesse ponto a 470 microfarads para os dois BCMs. Por isso projetamos um filtro com amortecimento em série para cada DCM, que fica em 364 microfarads.</i>',
    html: coluna('o barramento de 37,5 V.', [
      { html: 'liga os 2 BCMs aos 6 DCMs: <b>44 A</b> em duas barras de cobre.', tag: 'cálculo · barras e capacitor do modelo 3D' },
      { p: 0, html: `o fabricante limita a capacitância aqui a <b>470 µF</b>. usamos <b>≈ 364 µF</b>, com amortecimento série em cada DCM.${medidor}`, tag: 'datasheet do BCM · cálculo · nominal de 518 µF a confirmar com a Vicor', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0b1424, 0x020305, 0x2a78d6, 0.3);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.8));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.0); k1.position.set(-1, 4, 3); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.2); k2.position.set(2, 2, -3); tl.cena.add(k2);
  const luz = new THREE.PointLight(0x6fb0ff, 6, 3); luz.position.set(0, 0.7, 0.3); tl.cena.add(luz);
  // as peças reais: saída (LO) dos 2 BCMs, terminais e cabos, as duas barras de cobre e o bloco do capacitor.
  // Vista de cima e de frente: as barras atravessam a tela; os BCMs ficam atrás, o capacitor na frente.
  const S = 16;
  const raiz = new THREE.Group(); raiz.rotation.y = -Math.PI / 2; tl.cena.add(raiz);
  const fluxos = [];
  let g = null, p = null;
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.9 });
    p = await pecaReal(['ROV-BCM-00', 'ROV-LUG-LO', 'ROV-CBL-LO', 'ROV-BUS', 'ROV-CBUS'], { centrar: false });
    const c = p.caixa('ROV-BUS').getCenter(new THREE.Vector3());
    g = p.criar(); g.position.copy(c).negate();
    const esc = new THREE.Group(); esc.scale.setScalar(S); esc.add(g); raiz.add(esc);
    raiz.updateMatrixWorld(true);
    const W = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld);
    // correnteza ao longo de cada barra e dos terminais LO até a barra
    for (const nome of ['ROV-BUS-001', 'ROV-BUS-002']) {
      const b = p.caixa(nome), xm = (b.min.x + b.max.x) / 2, yt = b.max.y + 0.0015;
      const f = correnteza(240, W(xm, yt, b.max.z), W(xm, yt, b.min.z), 0.03, 0x6fb0ff, 0.024);
      tl.cena.add(f); fluxos.push(f);
    }
    for (const nome of ['ROV-LUG-LO-1N', 'ROV-LUG-LO-1P', 'ROV-LUG-LO-2N', 'ROV-LUG-LO-2P']) {
      const b = p.caixa(nome), cz = (b.min.z + b.max.z) / 2, bar = p.caixa(nome.endsWith('N') ? 'ROV-BUS-001' : 'ROV-BUS-002');
      const f = correnteza(50, W(b.max.x, b.max.y, cz), W((bar.min.x + bar.max.x) / 2, bar.max.y, cz), 0.02, 0x9cc6ff, 0.024);
      tl.cena.add(f); fluxos.push(f);
    }
  };
  tl.alcas = [
    { alvo: () => g && caixaMundo(g, p.caixa('ROV-BUS')), rotulo: 'barramento · 37,5 V · 44 A', de: -1, ate: -1, margem: 8 },
    { alvo: () => g && caixaMundo(g, p.caixa('ROV-CBUS')), rotulo: 'capacitor do barramento', de: 0, margem: 6 }];
  tl.estado = (pp, imediato) => {
    if (pp < 0) irCam(tl, V(0.3, 3.05, 1.15), V(0.02, 0, -0.42), 0, true);
    else irCam(tl, V(0.45, 2.9, 1.3), V(0.1, 0, -0.32), 1.6, imediato);
  };
  tl.atualizar = (dt) => {
    for (const f of fluxos) f.userData.passo(dt, 0.32);
    olhar(tl);
  };
  return tl;
}

// ============================================================ 7. o caminho da energia (garrafa real)
export function telaCaminho() {
  const tl = novaTela({
    tema: 'escuro', nome: 'O caminho', tempo: '0:20', passos: 2,
    notas: '<i>Resumindo o caminho: entram 600 volts e 2,8 ampères pela tampa de serviço. (clique) Os BCMs transformam isso em 37,5 volts e 44 ampères. (clique) Os seis DCMs entregam 15 volts e 100 ampères no conector do ROV. A corrente sobe à medida que a tensão cai: por isso a saída usa barras de cobre e conectores de 250 ampères.</i>',
    html: coluna('o caminho da energia.', [
      { html: '<span class="ambar"><b>600 V · 2,8 A</b></span> entram pela tampa de serviço e vão aos BCMs.', tag: 'rendimento estimado de 88,8 %' },
      { p: 0, html: '<span class="azul"><b>37,5 V · 44 A</b></span> no barramento, até os DCMs.' },
      { p: 1, html: '<b>15 V · 100 A</b> pelas barras de cobre até o conector do ROV.', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0b1a26, 0x010204, 0x5ab0ff, 0.22);
  tl.cena.add(new THREE.HemisphereLight(0xbfd8ff, 0x101015, 0.8));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(1, 2, 1.5); tl.cena.add(k1);
  let g = null; const caminho = new THREE.Group(); tl.cena.add(caminho);
  const curva = new THREE.CatmullRomCurve3(CAMINHO, false, 'catmullrom', 0.2);
  const cores = [];
  const tuboGeo = new THREE.TubeGeometry(curva, 600, 0.0016, 8, false);
  for (let i = 0; i <= 600; i++) {
    const u = i / 600; const c = u < 0.575 ? new THREE.Color(0xf5b301) : u < 0.843 ? new THREE.Color(0x4a9cff) : new THREE.Color(0xffffff);
    for (let j = 0; j <= 8; j++) cores.push(c.r, c.g, c.b);
  }
  tuboGeo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  const tuboMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { uAte: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'attribute vec3 color; varying vec3 vC; varying float vU; void main(){ vC = color; vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 vC; varying float vU; uniform float uAte, uT; void main(){ if (vU > uAte) discard; float p = .65 + .35 * sin(vU * 160. - uT * 9.); gl_FragColor = vec4(vC * 3. * p, .95); }' });
  const tubo = new THREE.Mesh(tuboGeo, tuboMat); tubo.renderOrder = 20; caminho.add(tubo);
  const faisca = new THREE.Mesh(new THREE.SphereGeometry(0.006, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c0).multiplyScalar(8), depthTest: false }));
  faisca.renderOrder = 21; caminho.add(faisca);
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.8 });
    await pegar();
  };
  const pegar = async () => { g = await garrafaCompartilhada(); tl.cena.add(g.raiz); g.cortar(true); g.explodir(0); g.raiz.rotation.set(0, 0, 0); };
  tl.entrar = () => { pegar(); };
  const est = { ate: 0.0, pulso: 0 };
  const limites = [0.575, 0.843, 1.0];
  tl.estado = (p, imediato) => {
    gsap.to(est, { ate: limites[p + 1] ?? 1, duration: imediato ? 0 : D(1.6), ease: 'mover' });
    if (p < 0) irCam(tl, V(-0.42, 0.24, 0.42), V(-0.05, 0, 0), 0, true);
    else if (p === 0) irCam(tl, V(0.02, 0.36, 0.62), V(0.0, 0.0, 0), 1.6, imediato);
    else irCam(tl, V(0.52, 0.18, 0.46), V(0.10, -0.01, 0), 1.6, imediato);
  };
  tl.atualizar = (dt, t) => {
    tuboMat.uniforms.uAte.value = est.ate; tuboMat.uniforms.uT.value = t;
    est.pulso = (est.pulso + dt / 4.8) % 1;
    const u = Math.min(est.pulso, est.ate);
    curva.getPointAt(u, faisca.position);
    faisca.scale.setScalar(1 + Math.sin(t * 20) * 0.25);
    olhar(tl);
  };
  return tl;
}

// ============================================================ 8. calor
export function telaCalor() {
  const tl = novaTela({
    tema: 'escuro', nome: 'Calor', tempo: '0:25', passos: 1,
    notas: '<i>O conjunto tem rendimento estimado de 89 %. Sobram cerca de 190 watts de calor numa garrafa fechada. (clique) O calor sai por condução: os módulos ficam numa placa fria com abas laterais que encostam no tubo de alumínio, que troca calor com o mar. Pela nossa estimativa, os BCMs ficam perto de 48 graus, abaixo do limite de 70. Isso é estimativa por rede térmica, não simulação.</i>',
    html: coluna('190 W de calor.', [
      { html: 'rendimento <b>≈ 89 %</b>: o que sobra vira calor numa garrafa fechada.', tag: 'estimativa · 59 W nos BCMs · 130 W nos DCMs' },
      { p: 0, html: 'o calor sai por condução: módulos → manta → placa fria → <b>abas</b> → tubo → mar.', tag: 'DEC-007' },
      { p: 0, d: 300, html: 'BCM <b>≈ 48 °C</b> (limite 70) · DCM <b>≈ 52 °C</b> (limite 95).', tag: 'estimativa por rede térmica · falta elementos finitos', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x1a0f0c, 0x040202, 0xeb6834, 0.3);
  tl.cena.add(new THREE.HemisphereLight(0xffd8c0, 0x100808, 0.7));
  const k1 = new THREE.DirectionalLight(0xffffff, 1.6); k1.position.set(-1, 2, 1.5); tl.cena.add(k1);
  const calorMat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP; uniform float uT, uK;
      vec3 rampa(float t){ return t < .5 ? mix(vec3(.16,.42,.72), vec3(.96,.70,.0), t*2.) : mix(vec3(.96,.70,.0), vec3(.86,.18,.10), t*2.-1.); }
      void main(){ float hx = exp(-pow((vP.x+.02)/.11, 2.)) * .8 + .2 * exp(-pow(vP.z / .05, 2.));
        float borda = smoothstep(.040, .052, abs(vP.z));
        float t = clamp(hx * uK * (1. - .55 * borda) + .03 * sin(vP.x * 140. + uT * 2.), 0., 1.);
        gl_FragColor = vec4(rampa(t) * 1.4, 1.); }` });
  // ondas de calor saindo pelas abas para o mar
  const N = 1400, pos = new Float32Array(N * 3), sem = new Float32Array(N);
  for (let k = 0; k < N; k++) { sem[k] = Math.random(); pos[k * 3] = (Math.random() - 0.5) * 0.26; }
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const ondas = new THREE.Points(gp, new THREE.PointsMaterial({ size: 0.004, color: 0xff8a50, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
  tl.cena.add(ondas);
  let g = null, placas = [];
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.7, cor: 0xffe8d8 });
    g = await instanciaGarrafa();
    g.cortar(true);
    tl.cena.add(g.raiz);
    placas = g.malhas.filter((m) => m.userData.nomes.some((n) => n.startsWith('ROV-PLATE')));
    placas.forEach((m) => { m.userData.matOrig = m.material; m.material = calorMat; });
  };
  const est = { k: 0, ondas: 0 };
  tl.alcas = [{ alvo: () => g && g.caixaDe(placas), rotulo: 'placa fria + abas · DEC-007', de: 0, margem: 6 }];
  tl.estado = (p, imediato) => {
    gsap.to(est, { k: p >= 0 ? 0.9 : 0.55, ondas: p >= 0 ? 0.85 : 0.15, duration: imediato ? 0 : D(1.6), ease: 'saida' });
    if (p < 0) irCam(tl, V(-0.36, 0.30, 0.36), V(0, 0, 0), 0, true);
    else irCam(tl, V(0.04, 0.16, 0.62), V(0.01, 0, 0), 1.8, imediato);
  };
  tl.atualizar = (dt, t) => {
    calorMat.uniforms.uT.value = t; calorMat.uniforms.uK.value = est.k;
    ondas.material.opacity = est.ondas;
    const a = gp.attributes.position.array;
    for (let k = 0; k < N; k++) {
      sem[k] = (sem[k] + dt * 0.18) % 1;
      const r = 0.045 + sem[k] * 0.12, lado = k % 2 ? 1 : -1, ang = (k % 7) * 0.08 - 0.24;
      a[k * 3 + 1] = Math.sin(ang) * r + Math.sin(t * 2 + k) * 0.003;
      a[k * 3 + 2] = lado * Math.cos(ang) * r;
    }
    gp.attributes.position.needsUpdate = true;
    olhar(tl);
  };
  return tl;
}

// ============================================================ 9. custos
export function telaCustos() {
  const tl = novaTela({
    tema: 'claro', nome: 'Custos', tempo: '0:25', passos: 2,
    notas: '<i>Uma garrafa custa entre 7 e 10 mil dólares, sem impostos de importação. (clique) Mais de 80 % disso são os módulos Vicor: é o preço de usar módulos comerciais, e em troca ganhamos rendimento, isolação e paralelismo garantidos pelo fabricante. (clique) Em quantidade o preço cai: o DCM fica 7 % mais barato a partir de 25 unidades; o BCM sai por cotação direta com a Vicor.</i> Preços de 30/11/2026 (DigiKey e loja Blue Robotics); SubConn e usinagem são estimativas.',
    html: coluna('quanto custa.', [
      { html: '<b>≈ US$ 7.250–9.750</b> por garrafa, sem frete nem impostos.', tag: 'DigiKey e Blue Robotics · 30/11/2026 · conectores e usinagem estimados' },
      { p: 0, html: 'os módulos Vicor são <b>≈ 82 %</b> do custo publicado.', tag: '2 × BCM US$ 1.599 · 6 × DCM US$ 358–386', destaque: true },
      { p: 1, html: 'em quantidade o preço cai: DCM <b><span id="preco-dcm">US$ 386</span></b> <span class="mono" id="preco-qtd" style="opacity:.7">1 unidade</span>', tag: '−7,3 % em 25 un. · BCM só por cotação' },
    ]),
  });
  tl.cena.background = new THREE.Color(0xf1efea);
  tl.cena.add(new THREE.HemisphereLight(0xffffff, 0xb8b2a6, 1.6));
  const k1 = new THREE.DirectionalLight(0xffffff, 1.8); k1.position.set(-2, 5, 4); tl.cena.add(k1);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0xece9e2, roughness: 1 }));
  chao.rotation.x = -Math.PI / 2; tl.cena.add(chao);
  const grupos = [['módulos Vicor', 5346, 5516, 0x18181b], ['conectores SubConn', 847, 2100, 0x2a78d6], ['usinagem', 300, 1200, 0x52525b],
    ['garrafa Blue Robotics', 462, 462, 0xeb6834], ['eletrônica', 298, 466, 0x1f7a3a]];
  const esc = 1 / 2300;
  const barras = grupos.map(([nome, mn, mx, cor], k) => {
    const g = new THREE.Group(); g.position.set(-1.9 + k * 1.2, 0, 0);
    const solido = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.9), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.5 }));
    solido.scale.y = mn * esc; solido.position.y = mn * esc / 2;
    const faixa = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.9), new THREE.MeshStandardMaterial({ color: cor, transparent: true, opacity: 0.28, roughness: 0.5, depthWrite: false }));
    faixa.scale.y = Math.max((mx - mn) * esc, 0.001); faixa.position.y = mn * esc + (mx - mn) * esc / 2;
    const rot = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.36), new THREE.MeshBasicMaterial({
      map: texturaTexto([{ texto: nome, tam: 46, y: 20 }, { texto: mn === mx ? `US$ ${mn}` : `US$ ${mn}–${mx}`, tam: 40, mono: true, cor: '#52525b' }], { w: 768, h: 256, margem: 16 }),
      transparent: true }));
    rot.position.set(0, k % 2 ? 0.62 : 0.2, 0.62);
    g.add(solido, faixa, rot); g.userData = { solido, faixa, alt: mx * esc };
    g.scale.y = 0.001;
    tl.cena.add(g); return g;
  });
  tl.alcas = [{ alvo: barras[0], rotulo: '≈ 82 % do custo', de: 0, margem: 8 }];
  const preco = { v: 386.35, q: 1 };
  let anim = null;
  tl.estado = (p, imediato) => {
    barras.forEach((b, k) => gsap.to(b.scale, { y: 1, duration: imediato ? 0 : D(1.2), delay: imediato ? 0 : 0.25 + k * 0.08, ease: 'saida' }));
    anim?.kill();
    if (p >= 1) {
      preco.v = 386.35; preco.q = 1;
      anim = gsap.to(preco, { v: 357.99, q: 25, duration: imediato ? 0 : D(2.4), ease: 'power2.inOut',
        onUpdate: () => {
          const el = tl.dom.querySelector('#preco-dcm'), q = tl.dom.querySelector('#preco-qtd');
          if (el) el.textContent = `US$ ${preco.v.toFixed(2).replace('.', ',')}`;
          if (q) q.textContent = `${Math.round(preco.q)} unidade${Math.round(preco.q) > 1 ? 's' : ''}`;
        } });
    }
    irCam(tl, V(0, 2.6, 9.2), V(0, 1.15, 0), 0, true);
  };
  tl.entrar = () => barras.forEach((b) => { b.scale.y = 0.001; });
  tl.atualizar = () => olhar(tl);
  return tl;
}

// ============================================================ 10. por dentro da garrafa
export function telaPorDentro() {
  const tl = novaTela({
    tema: 'claro', nome: 'Por dentro', tempo: '0:25', passos: 2,
    notas: '<i>A garrafa é um tubo comercial de alumínio de 4 polegadas. (clique) Todas as peças do modelo são reais, com fabricante e datasheet, e a verificação deu zero interferências entre mais de mil pares de peças. (clique) Ela abre por uma única tampa de serviço, que concentra tudo: a entrada de 600 volts, as duas saídas de 100 ampères, os sinais e a válvula, em furos roscados.</i>',
    html: coluna('por dentro da garrafa.', [
      { html: 'tubo Blue Robotics de 4″. <b>peças reais</b>, cada uma com fabricante e datasheet.', tag: 'Ø 103 × 400 mm' },
      { p: 0, html: '<b>0 interferências</b> em 1.084 pares de peças.', tag: 'verificação do modelo 3D · não é ensaio' },
      { p: 1, html: '<b>uma tampa de serviço</b>: 600 V, +15 V, retorno, sinais e válvula, em furos roscados.', tag: 'DEC-005', destaque: true },
    ]),
  });
  tl.cena.background = new THREE.Color(0xe9e7e2);
  tl.cena.add(new THREE.HemisphereLight(0xffffff, 0x9a958c, 1.2));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.0); k1.position.set(-1.5, 2.5, 2); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0xdfe8ff, 1.0); k2.position.set(2, 1, -1.5); tl.cena.add(k2);
  let g = null;
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 1.1 });
    await pegar();
  };
  const pegar = async () => { g = await garrafaCompartilhada(); tl.cena.add(g.raiz); g.cortar(false); g.raiz.rotation.set(0, 0, 0); };
  tl.entrar = () => { pegar(); };
  const est = { e: 0 };
  tl.alcas = [
    { alvo: () => g && g.caixaDe(g.grupo('topo')), rotulo: 'BCM · entrada · barramento', de: 0, ate: 0, margem: 4 },
    { alvo: () => g && g.caixaDe(g.grupo('dcm')), rotulo: '6 × DCM', de: 0, ate: 0, margem: 4 },
    { alvo: () => g && g.caixaDe(g.malhas.filter((m) => m.userData.nomes.some((n) => n.startsWith('ROV-CAP-002') || n.startsWith('ROV-PEN')))), rotulo: 'tampa de serviço · 20 mm', de: 1, margem: 6 }];
  tl.estado = (p, imediato) => {
    gsap.to(est, { e: p === 0 ? 1 : 0, duration: imediato ? 0 : D(p === 0 ? 2.2 : 1.6), ease: 'saida' });
    if (p < 0) irCam(tl, V(-0.35, 0.22, 0.62), V(0, 0, 0), 0, true);
    else if (p === 0) irCam(tl, V(-0.05, 0.62, 1.8), V(0.02, 0.02, 0), 2.0, imediato);
    else irCam(tl, V(0.62, 0.06, 0.16), V(0.22, 0, 0), 2.0, imediato);
  };
  tl.atualizar = (dt, t) => { if (g) g.explodir(est.e); olhar(tl); };
  return tl;
}

// ============================================================ 11. decisões e o que já foi verificado
export function telaDecisoes() {
  const tl = novaTela({
    tema: 'claro', nome: 'Decisões', tempo: '0:25', passos: 1,
    notas: '<i>Registramos cada decisão com as alternativas e a justificativa. (clique) O que já está verificado é por cálculo e por modelo: as tensões dos dois estágios se encaixam em toda a faixa de entrada, o filtro de cada DCM atende o critério de estabilidade do fabricante, e tudo cabe na garrafa.</i>',
    html: coluna('cada escolha, registrada.', [
      { html: 'sete decisões com alternativas, critérios, fontes e justificativa.', tag: 'DEC-002 a DEC-008 · provisórias' },
      { p: 0, html: '31–50 V do BCM dentro dos 16–50 V do DCM.', tag: 'cálculo' },
      { p: 0, d: 200, html: '|Z| do filtro = <b>0,20 Ω</b> ≤ 0,26 Ω.', tag: 'critério do fabricante' },
      { p: 0, d: 400, html: '<b>0 interferências</b> no modelo 3D.', tag: 'modelo 3D' },
    ]),
  });
  tl.cena.background = new THREE.Color(0xd9d4ca);
  tl.cena.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.5));
  const k1 = new THREE.DirectionalLight(0xfff6ea, 2.2); k1.position.set(-2, 6, 3); tl.cena.add(k1);
  const mesa = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0xcfc8bb, roughness: 0.95 }));
  mesa.rotation.x = -Math.PI / 2; tl.cena.add(mesa);
  const decs = [['DEC-002', 'filtro de entrada', 'amortecimento série · C_OUT 2 × 1.500 µF'], ['DEC-003', 'entrada de 600 V', 'sem partida externa · terminais REDCUBE'],
    ['DEC-004', 'saída de 100 A', 'barras 20 × 3 · isoladores TI'], ['DEC-005', 'uma tampa de serviço', 'passagens roscadas · tampa cega'],
    ['DEC-006', 'arquitetura', '2 × BCM4414 + 6 × DCM3623'], ['DEC-007', 'caminho térmico', 'abas laterais na placa fria'],
    ['DEC-008', 'proteções', 'fusível 5 A SPF · fio 1,5 mm² · R série']];
  const cartoes = decs.map(([id, tit, sub], k) => {
    const tex = texturaTexto([{ texto: id, tam: 40, mono: true, cor: '#2a78d6', y: 40 }, { texto: tit, tam: 66, peso: 500, y: 100 },
      { texto: sub, tam: 34, cor: '#52525b', y: 200 }, { texto: 'PROVISÓRIA', tam: 34, mono: true, cor: '#b42323', y: 300 }], { w: 1024, h: 400, fundo: '#fbfaf7', margem: 48 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.5), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2;
    const col = k % 4, lin = Math.floor(k / 4);
    m.userData.fim = { x: -1.55 + col * 1.4 + (lin ? 0.7 : 0), z: -0.55 + lin * 0.78, rz: (Math.random() - 0.5) * 0.12, y: 0.002 + k * 0.0005 };
    tl.cena.add(m); return m;
  });
  tl.alcas = [{ alvo: cartoes[3], rotulo: 'DEC-005 · uma abertura', de: -1, ate: -1, margem: 4, quando: () => cartoes[3].position.y < 0.05 }];
  tl.estado = (p, imediato) => {
    cartoes.forEach((m, k) => {
      const f = m.userData.fim;
      gsap.killTweensOf([m.position, m.rotation]);
      if (imediato) { m.position.set(f.x + (Math.random() - 0.5) * 2, 3 + k * 0.4, f.z - 1.5); m.rotation.set(-Math.PI / 2 + 0.6, 0, f.rz + 0.8); }
      gsap.to(m.position, { x: f.x, y: f.y, z: f.z, duration: D(1.1), delay: imediato ? 0.25 + k * 0.16 : 0, ease: 'power3.out' });
      gsap.to(m.rotation, { x: -Math.PI / 2, y: 0, z: f.rz, duration: D(1.1), delay: imediato ? 0.25 + k * 0.16 : 0, ease: 'power3.out' });
    });
    irCam(tl, V(0, 6.2, 3.0), V(0, 0, -0.1), 0, true);
  };
  tl.atualizar = () => olhar(tl);
  return tl;
}
