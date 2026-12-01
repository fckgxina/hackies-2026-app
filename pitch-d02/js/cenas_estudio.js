/* Telas de estúdio: 4 (BCM real), 5 (barramento real), 7 (caminho da energia), 8 (calor), 9 (custos),
 * 10 (por dentro) e 11 (decisões). As peças vêm do modelo 3D (pecaReal), não de formas genéricas. */
import * as THREE from 'three';
import { texturaTexto, GLSL_RUIDO, REDUZIR } from './motor.js';
import { novaTela, irCam, olhar, V, D, coluna, fundoEstudio } from './comum.js';
import { instanciaGarrafa, garrafaCompartilhada, ambienteEstudio, B, pecaReal, garrafaAberta, VISTA_GERAL, BCMS, DCMS } from './garrafa.js';

const { gsap } = window;

// ============================================================ 4. BCM: a garrafa inteira, com o BCM aceso
// partículas que andam em linha reta (de `de` até `ate`), com espalhamento lateral; densidade = corrente
function correnteza(n, de, ate, larg, cor, tam, alt = 0.05) {
  const pos = new Float32Array(n * 3), u = new Float32Array(n), off = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) { u[k] = Math.random(); off[k * 2] = (Math.random() - 0.5) * larg; off[k * 2 + 1] = Math.random() * alt; }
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
    tema: 'escuro', nome: 'BCM', tempo: '0:30', passos: 1,
    notas: '<i>O BCM funciona como um transformador de corrente contínua: a tensão sai dezesseis vezes menor e a corrente, dezesseis vezes maior — vejam as partículas: poucas entrando, muitas saindo. Com 600 volts, ele entrega 37,5. Ele não regula, e por isso chega a cerca de 96 % de rendimento. (clique) Usamos dois em paralelo. Cada um aguenta 35 ampères e vai trabalhar com cerca de 22.</i>',
    html: coluna('BCM: um transformador de CC.', [
      { html: 'a tensão cai <b>16 vezes</b> e a corrente sobe 16 vezes: <b>600 V → 37,5 V</b>.', tag: 'datasheet · BCM4414VH0E5035T02 · K = 1/16' },
      { d: 250, html: 'não regula — por isso chega a <b>≈ 96 %</b> de rendimento.', tag: 'estimativa' },
      { p: 0, html: 'dois em paralelo: <b>44 A</b> no total, ≈ 22 A cada (aguentam 35 A).', tag: 'cálculo' },
    ]),
  });
  // 01/12/2026, a pedido do usuário: saíram os tópicos da isolação e da partida suave, e com eles a faixa de luz
  // sobre os BCMs e a parada das partículas. A cena fica igual do começo ao fim: só a câmera e o texto se movem.
  fundoEstudio(tl.cena, 0x0e1626, 0x04060a, 0x2a78d6, 0.35);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.9));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(0.5, 3, 4); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.2); k2.position.set(-2, 2, -3); tl.cena.add(k2);
  let g = null, hi = null, lo = null;
  const cx = { c1: new THREE.Vector3(), c2: new THREE.Vector3() };
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 1 });
    g = await garrafaAberta(tl, renderer, BCMS);   // os dois BCMs acesos desde a montagem
    const [a, b] = await Promise.all([pecaReal(['ROV-BCM-001', 'ROV-LUG-HI-1', 'ROV-LUG-LO-1'], { centrar: false }),
      pecaReal(['ROV-BCM-002'], { centrar: false })]);
    const caixa1 = a.caixa('ROV-BCM-001');
    caixa1.getCenter(cx.c1); b.caixa('ROV-BCM-002').getCenter(cx.c2);
    const pHi = a.caixa('ROV-LUG-HI').getCenter(new THREE.Vector3()), pLo = a.caixa('ROV-LUG-LO').getCenter(new THREE.Vector3());
    const topo = caixa1.max.y + 0.002, zc = cx.c1.z;
    // poucas partículas grandes no lado HI (≈ 1,4 A); 16 vezes mais no lado LO (≈ 22 A)
    hi = correnteza(36, new THREE.Vector3(pHi.x - 0.04, topo, zc), new THREE.Vector3(pHi.x, topo, zc), 0.005, 0xffc04a, 0.003, 0.002);
    lo = correnteza(576, new THREE.Vector3(pLo.x, topo, zc), new THREE.Vector3(pLo.x + 0.04, topo, zc), 0.022, 0x7fb5f2, 0.0016, 0.002);
    const hi2 = new THREE.Points(hi.geometry, hi.material), lo2 = new THREE.Points(lo.geometry, lo.material);
    for (const q of [hi2, lo2]) { q.position.z = cx.c2.z - zc; q.frustumCulled = false; }
    tl.cena.add(hi, lo, hi2, lo2);
    await renderer.compileAsync(tl.cena, tl.camera);   // partículas já compiladas antes da tela abrir
  };
  tl.estado = (p) => {
    if (p >= 0) return;   // o texto entra sozinho; a cena não muda
    g?.destacar(BCMS);
    // um movimento só: ao entrar, a câmera parte um pouco afastada e se aproxima devagar dos dois BCMs
    const m = cx.c1.clone().lerp(cx.c2, 0.5);
    irCam(tl, m.clone().add(new THREE.Vector3(0.07, 0.27, 0.42)), m, 0, true);
    irCam(tl, m.clone().add(new THREE.Vector3(0.03, 0.17, 0.26)), m, 8, false, 'sine.inOut');
  };
  tl.atualizar = (dt) => {
    hi?.userData.passo(dt, 0.42); lo?.userData.passo(dt, 0.42);
    olhar(tl);
  };
  return tl;
}

// ============================================================ 5. barramento de 37,5 V: a garrafa inteira, com as barras acesas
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
    notas: '<i>Entre os dois estágios fica um barramento de 37,5 volts e 44 ampères: as duas barras de cobre acesas na garrafa, alimentadas pelos terminais de saída dos BCMs. (clique) O fabricante limita a capacitância nesse ponto a 470 microfarads para os dois BCMs. Por isso projetamos um filtro com amortecimento em série para cada DCM, que fica em 364 microfarads.</i>',
    html: coluna('o barramento de 37,5 V.', [
      { html: 'liga os 2 BCMs aos 6 DCMs: <b>44 A</b> em duas barras de cobre.', tag: 'cálculo · barras e capacitor do modelo 3D' },
      { p: 0, html: `o fabricante limita a capacitância aqui a <b>470 µF</b>. usamos <b>≈ 364 µF</b>, com amortecimento série em cada DCM.${medidor}`, tag: 'datasheet do BCM · cálculo · nominal de 518 µF a confirmar com a Vicor', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0b1424, 0x020305, 0x2a78d6, 0.3);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.9));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.0); k1.position.set(-1, 4, 3); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.2); k2.position.set(2, 2, -3); tl.cena.add(k2);
  const fluxos = [];
  const alvo = new THREE.Vector3();
  let g = null;
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.9 });
    g = await garrafaAberta(tl, renderer, ['bus']);
    const p = await pecaReal(['ROV-LUG-LO', 'ROV-BUS'], { centrar: false });
    p.caixa('ROV-BUS').getCenter(alvo);
    // correnteza ao longo de cada barra e dos terminais LO até a barra
    for (const nome of ['ROV-BUS-001', 'ROV-BUS-002']) {
      const b = p.caixa(nome), xm = (b.min.x + b.max.x) / 2, yt = b.max.y + 0.0008;
      const f = correnteza(240, new THREE.Vector3(xm, yt, b.max.z), new THREE.Vector3(xm, yt, b.min.z), 0.0018, 0x6fb0ff, 0.0015, 0.0015);
      tl.cena.add(f); fluxos.push(f);
    }
    for (const nome of ['ROV-LUG-LO-1N', 'ROV-LUG-LO-1P', 'ROV-LUG-LO-2N', 'ROV-LUG-LO-2P']) {
      const b = p.caixa(nome), cz = (b.min.z + b.max.z) / 2, bar = p.caixa(nome.endsWith('N') ? 'ROV-BUS-001' : 'ROV-BUS-002');
      const f = correnteza(50, new THREE.Vector3(b.max.x, b.max.y, cz), new THREE.Vector3((bar.min.x + bar.max.x) / 2, bar.max.y, cz), 0.0012, 0x9cc6ff, 0.0015, 0.0012);
      tl.cena.add(f); fluxos.push(f);
    }
  };
  tl.estado = (pp, imediato) => {
    if (pp < 0) {
      irCam(tl, alvo.clone().add(new THREE.Vector3(0.07, 0.17, 0.27)), alvo.clone().add(new THREE.Vector3(-0.03, 0, 0)), 0, true);
      irCam(tl, alvo.clone().add(new THREE.Vector3(0.045, 0.1, 0.15)), alvo, 7, false, 'sine.inOut');
    }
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
    notas: '<i>Resumindo o caminho: entram 600 volts e 2,8 ampères pela tampa de serviço. (clique) A corrente se divide entre os dois BCMs, em paralelo, e eles transformam isso em 37,5 volts e 44 ampères no barramento. (clique) Do barramento, a corrente se divide de novo entre os seis DCMs, também em paralelo, que juntos entregam 15 volts e 100 ampères no conector do ROV. A corrente sobe à medida que a tensão cai: por isso a saída usa barras de cobre e conectores de 250 ampères.</i>',
    html: coluna('o caminho da energia.', [
      // cada valor na cor do seu trecho da linha (pedido do usuário, 01/12/2026)
      { html: '<span class="etapa-600"><b>600 V · 2,8 A</b></span> entram pela tampa de serviço e vão aos BCMs.' },   // sem o rendimento estimado (pedido do usuário, 01/12/2026)
      { p: 0, html: '<span class="etapa-37"><b>37,5 V · 44 A</b></span> no barramento, até os DCMs.' },
      { p: 1, html: '<span class="etapa-15"><b>15 V · 100 A</b></span> pelas barras de cobre até o conector do ROV.', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0b1a26, 0x010204, 0x5ab0ff, 0.22);
  tl.cena.add(new THREE.HemisphereLight(0xbfd8ff, 0x101015, 0.8));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(1, 2, 1.5); tl.cena.add(k1);
  let g = null; const caminho = new THREE.Group(); tl.cena.add(caminho);
  // 01/12/2026, a pedido do usuário: o caminho não é mais uma linha só (que passava pelos módulos um depois do outro, como
  // se estivessem em série). Os módulos estão em PARALELO: um tronco de 600 V se divide em dois ramos (um por BCM), que
  // se juntam no barramento; o barramento desce a um trilho de entrada sob os DCMs, e seis degraus (um por DCM) levam ao
  // trilho de saída, que segue até o conector. Pontos em mm do Blender, tirados das peças reais do modelo (terminais
  // ROV-LUG-HI/LO dos BCMs, barra ROV-BUS, DCM-001…006 em x = −131…96, conector ROV-PEN-001 e ROV-PEN-002).
  const AMB = 0xf5b301, AZU = 0x4a9cff, VER = 0x34d17a;   // 600 V · barramento · 15 V
  const XS = [-131, -86, -40, 5, 51, 96];                   // centro de cada DCM
  const ETAPAS = [   // [peso no tempo, [[pontos], cor inicial, cor final]...]
    [0.24, [[[[240, 11, 31], [205, 11, 31], [190, 11, 32], [176, 12, 35], [-150, 12, 35], [-176, 8, 31], [-188, 5, 20], [-178, 3, 14], [-160, 0, 15], [-130, 0, 16], [-100, 0, 16], [-76, 0, 14]], AMB, AMB]]],
    [0.05, [-1, 1].map((sy) => [[[-76, 0, 14], [-66, 12 * sy, 13.5], [-54, 23 * sy, 14]], AMB, AMB])],
    [0.12, [-1, 1].map((sy) => [[[-54, 23 * sy, 14], [-20, 23 * sy, 14.5], [20, 23 * sy, 14.5], [58, 23 * sy, 14.5]], AMB, AZU])],
    [0.05, [-1, 1].map((sy) => [[[58, 23 * sy, 14.5], [70, 20 * sy, 14], [78, 12 * sy, 13], [80, 0.01 * sy, 13]], AZU, AZU])],
    [0.2, [[[[80, 0, 13], [92, -14, 20], [100, -26, 18], [110, -34, 6], [112, -34, -8], [106, -26, -15], [96, -18, -16], [50, -18, -16], [0, -18, -16], [-50, -18, -16], [-100, -18, -16], [-131, -18, -16]], AZU, AZU]]],
    [0.11, XS.map((x) => [[[x, -18, -16], [x, -7, -17.5], [x, 4, -16]], AZU, VER])],
    [0.23, [[[[-131, 4, -16], [-90, 4, -16], [-40, 4, -16], [10, 4, -16], [60, 4, -16], [96, 4, -16], [104, 23, -22], [123, 17, -22], [160, 19, -34], [188, 22.5, -8], [205, 22.5, -5.5], [228, 22.5, -5.5]], VER, VER]]],
  ];
  const vert = 'attribute vec3 color; varying vec3 vC; varying float vU; void main(){ vC = color; vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
  // a ponta de cada trecho nasce esfumada (6 % do comprimento); com uAte = 1 o trecho fica inteiro e opaco
  const frag = 'varying vec3 vC; varying float vU; uniform float uAte, uT, uOp, uL; void main(){ float ponta = uAte * 1.06; float a = (1. - smoothstep(ponta - .06, ponta, vU)) * uOp; if (a < .004) discard; float p = .65 + .35 * sin(vU * uL * 120. - uT * 9.); gl_FragColor = vec4(vC * 3. * p, .95 * a); }';
  const trechos = [];
  let t0 = 0;
  for (const [peso, lista] of ETAPAS) {
    const ini = t0, fim = t0 + peso; t0 = fim;
    for (const [pts, c0, c1] of lista) {
      const curva = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => B(x, y, z)), false, 'centripetal');
      const n = Math.max(24, Math.round(curva.getLength() * 1500));
      const geo = new THREE.TubeGeometry(curva, n, 0.0016, 8, false);
      const ca = new THREE.Color(c0), cb = new THREE.Color(c1), cores = [];
      for (let i = 0; i <= n; i++) { const c = ca.clone().lerp(cb, THREE.MathUtils.smoothstep(i / n, 0.25, 0.75)); for (let k = 0; k <= 8; k++) cores.push(c.r, c.g, c.b); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
      const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, uniforms: { uAte: { value: 0 }, uT: { value: 0 }, uOp: { value: 0 }, uL: { value: curva.getLength() } }, vertexShader: vert, fragmentShader: frag });   // uL: o pulso tem o mesmo passo em metros em todos os trechos
      const tubo = new THREE.Mesh(geo, mat); tubo.renderOrder = 20; caminho.add(tubo);
      trechos.push({ curva, mat, ini, fim });
    }
  }
  // faíscas: uma por trecho da etapa ativa — uma no tronco, duas nos BCMs, seis nos DCMs
  const faiscas = Array.from({ length: 6 }, () => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.006, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c0).multiplyScalar(8), depthTest: false }));
    f.renderOrder = 21; caminho.add(f); return f;
  });
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.8 });
    await pegar();
  };
  const pegar = async () => { g = await garrafaCompartilhada(); tl.cena.add(g.raiz); g.cortar(true); g.explodir(0); g.raiz.rotation.set(0, 0, 0); };
  tl.entrar = () => { pegar(); };
  // O caminho nasce aos poucos ao entrar na tela, etapa por etapa, com a ponta esfumada e as faíscas na frente; os ramos
  // paralelos crescem juntos. A câmera faz um movimento só, contínuo e lento (16 s); depois as faíscas correm em laço.
  const est = { ate: 0, op: 0, pulso: 0 };
  tl.estado = (p) => {
    if (p < 0) {
      gsap.killTweensOf(est); est.ate = 0; est.op = 0; est.pulso = 0;
      gsap.to(est, { op: 1, duration: D(1.2), ease: 'sine.out' });
      gsap.to(est, { ate: 1, duration: D(7.5), delay: D(0.4), ease: 'sine.inOut' });
      irCam(tl, V(-0.32, 0.25, 0.5), V(-0.04, 0, 0), 0, true);
      irCam(tl, V(0.22, 0.28, 0.62), V(0.04, -0.005, 0), 16, false, 'sine.inOut');
    }
  };
  tl.atualizar = (dt, t) => {
    if (est.ate < 1) est.pulso = est.ate; else est.pulso = (est.pulso + dt / 5.5) % 1;   // as faíscas puxam a linha
    let k = 0;
    for (const tr of trechos) {
      const u = THREE.MathUtils.clamp((est.ate - tr.ini) / (tr.fim - tr.ini), 0, 1);
      tr.mat.uniforms.uAte.value = u; tr.mat.uniforms.uT.value = t; tr.mat.uniforms.uOp.value = est.op;
      if (est.op > 0.02 && est.pulso >= tr.ini && est.pulso < tr.fim && k < faiscas.length) {
        const f = faiscas[k++]; f.visible = true;
        tr.curva.getPointAt((est.pulso - tr.ini) / (tr.fim - tr.ini), f.position);
        f.scale.setScalar(1 + Math.sin(t * 20 + k) * 0.25);
      }
    }
    for (; k < faiscas.length; k++) faiscas[k].visible = false;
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
    if (p < 0) { irCam(tl, V(-0.36, 0.30, 0.36), V(0, 0, 0), 0, true); irCam(tl, V(0.04, 0.16, 0.62), V(0.01, 0, 0), 8, false, 'sine.inOut'); }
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

// ============================================================ 9. custos: só os módulos (BCM e DCM) e a queda de preço em quantidade
// gráfico de preço por quantidade (tabela da Vicor, 30/11/2026): eixo com a escala escrita (não começa em zero)
function graficoPreco(rotulo, pts, eixo, marcas, nomes, tamanho = '') {
  const [ymin, ymax] = eixo;
  const yP = (v) => (120 - (v - ymin) * (100 / (ymax - ymin))).toFixed(1);
  const f = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2 });
  const [p0, p1] = [pts[0], pts[pts.length - 1]];
  const classe = tamanho === 'medio' ? ' grafico-medio' : tamanho ? ' compacto' : '';
  return `<svg class="grafico-reta${classe}" viewBox="0 0 320 150"${classe ? ' preserveAspectRatio="xMinYMid meet"' : ''} aria-label="${rotulo}">
      <line class="eixo" x1="40" y1="120" x2="310" y2="120"/><line class="eixo" x1="40" y1="12" x2="40" y2="120"/>
      <path class="reta" d="M${pts.map(([x, v]) => `${x} ${yP(v)}`).join(' L')}"/>
      ${pts.map(([x, v]) => `<circle cx="${x}" cy="${yP(v)}" r="4"/>`).join('')}
      <text x="0" y="24">${marcas[0]}</text><text x="0" y="124">${marcas[1]}</text>
      <text x="${p0[0] + 6}" y="${(+yP(p0[1]) - 8).toFixed(1)}">${f(p0[1])}</text><text x="${p1[0] - 44}" y="${(+yP(p1[1]) + 22 < 114 ? +yP(p1[1]) + 22 : +yP(p1[1]) - 12).toFixed(1)}">${f(p1[1])}</text>
      ${pts.map(([x], k) => `<text x="${x - 8}" y="138">${nomes[k]}</text>`).join('')}
    </svg>`;
}
export function telaCustos() {
  const grafBcm = graficoPreco('preço do BCM por quantidade: 1.128,73 dólares em 1 unidade, 896,78 em 10, 818,33 em 25 e 767,54 em 100',
    [[60, 1128.73], [130, 896.78], [200, 818.33], [290, 767.54]], [700, 1150], ['1.150', '700'], ['1 un.', '10', '25', '100 un.'], 'medio');
  const grafDcm = graficoPreco('preço do DCM por quantidade: 273,09 dólares a partir de 25 unidades e 256,14 a partir de 100',
    [[90, 273.09], [270, 256.14]], [240, 280], ['280', '240'], ['25 un.', '100 un.'], 'medio');
  const tl = novaTela({
    tema: 'escuro', nome: 'Custos', tempo: '0:25', passos: 0,
    notas: '<i>O que faz a garrafa funcionar são os módulos Vicor: dois BCMs e seis DCMs. Aqui, um de cada, lado a lado. Pela tabela da Vicor, o BCM custa 1.129 dólares na unidade e cai para 768 a partir de 100 unidades: um terço a menos. O DCM a Vicor vende a partir de 25 unidades, por 273 dólares, e por 256 a partir de 100. Ou seja: em produção, o custo dos módulos cai.</i> Preços de tabela (MSRP) do site da Vicor em 30/11/2026, sem frete nem impostos; distribuidores cobram mais em compras pequenas. As duas peças estão na mesma escala.',
    // 01/12/2026, a pedido do usuário: os valores e os gráficos do BCM e do DCM ficam juntos (sem troca no clique), maiores
    // (saíram o tópico "o que faz a garrafa funcionar" e as etiquetas da fonte, que ficam nas notas), e o 3D mostra uma peça de cada, real, girando junto, lado a lado,
    // na mesma escala. Os dois entram em cascata desde a entrada (a tela não tem passos).
    html: coluna('quanto custam os módulos.', [
      { d: 250, html: `BCM: <b>US$ 1.129</b> na unidade, <b>US$ 768</b> a partir de 100 (<b>−32 %</b>).${grafBcm}`, destaque: true },
      { html: `DCM: vendido a partir de 25 unidades, <b>US$ 273</b>; a partir de 100, <b>US$ 256</b> (<b>−6 %</b>).${grafDcm}`, destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0d1726, 0x020306, 0x2a78d6, 0.3);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.9));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(1, 3, 4); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.4); k2.position.set(-2, 2.5, -3); tl.cena.add(k2);
  const k3 = new THREE.DirectionalLight(0xffffff, 0.8); k3.position.set(0.5, -3, 2); tl.cena.add(k3);
  // as duas peças reais, cada uma num pivô que gira em torno do próprio eixo vertical; o conjunto inclina para mostrar o topo
  const mesa = new THREE.Group(); mesa.rotation.x = 0.42; tl.cena.add(mesa);
  const pivos = [];
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.9 });
    const [pb, pd] = await Promise.all([pecaReal(['ROV-BCM-001']), pecaReal(['ROV-DCM-001'])]);
    const bcm = pb.criar(), dcm = pd.criar();
    const rB = Math.hypot(pb.tamanho.x, pb.tamanho.z) / 2, rD = Math.hypot(pd.tamanho.x, pd.tamanho.z) / 2, folga = 0.018;
    const xB = -(rD + folga / 2) + (rD - rB) / 2 - 0.005, xD = xB + rB + rD + folga;
    for (const [peca, x, fase] of [[bcm, xB, 0], [dcm, xD, 0]]) {   // mesma fase: as duas giram juntas
      const pv = new THREE.Group(); pv.position.x = x; pv.userData.fase = fase; pv.add(peca); mesa.add(pv); pivos.push(pv);
    }
    mesa.position.x = -(xB + xD) / 2 + 0.02;   // um pouco à direita: a ponta do BCM, ao girar, não chega à coluna
  };
  tl.estado = (p) => {
    if (p >= 0) return;   // o texto entra sozinho; a cena não muda
    // um movimento só, lento, desde a entrada
    irCam(tl, V(0, 0.025, 0.37), V(0, 0, 0), 0, true);
    irCam(tl, V(0, 0.03, 0.32), V(0, -0.003, 0), 12, false, 'sine.inOut');   // medido: o par cabe entre a coluna e a borda em qualquer giro
  };
  tl.atualizar = (dt, t) => {
    pivos.forEach((pv) => { pv.rotation.y = pv.userData.fase + t * 0.32; });
    olhar(tl);
  };
  return tl;
}

// ============================================================ comparação com o produto de mercado (pedido do usuário, 01/12/2026):
// logo depois dos custos. A nossa coluna em destaque; cada número com a origem. A OTPS (Blue Robotics/Outland) é o
// invólucro comercial mais parecido (400 V → 15 V, 1 kW, tubo de 3″, US$ 5.000), dados da página do produto.
const cmp = (k, a, b, cab = false) => `<span class="cmp${cab ? ' cmp-cab' : ''}"><span class="cmp-k">${k}</span><span class="cmp-a">${a}</span><span class="cmp-b">${b}</span></span>`;
export function telaComparacao() {
  const tl = novaTela({
    tema: 'escuro', nome: 'Comparação', tempo: '0:30', passos: 0,
    notas: '<i>O que existe no mercado de mais parecido é a garrafa da OTPS, vendida pela Blue Robotics: ela recebe 400 volts e entrega 1 quilowatt, cerca de 67 ampères. A nossa recebe os 600 volts do desafio e entrega 1,5 quilowatt, 100 ampères: cinquenta por cento a mais. Se um dos seis DCMs parar, os outros cinco ainda seguram até 107 ampères. E a nossa aceita de 500 a 800 volts na entrada, mantendo os 15 volts fixos na saída: se a tensão do umbilical cair com a carga ou subir num transitório, o ROV não percebe. E, em produção, as peças saem por cerca de 3,32 dólares por watt, contra 5 dólares da garrafa pronta. Resumindo: das duas, só a nossa atende o que a BRS pediu.</i> Para as perguntas: (1) a OTPS é produto pronto, testado e com garantia; a nossa é um conceito. (2) A faixa de 500 a 800 V é a faixa contínua do BCM (datasheet da Vicor); fora dela o BCM desliga. A página da OTPS só diz 400 V, sem faixa: não diga que ela não aceita variação. (3) A OTPS é menor (tubo de 3″ contra 4″). (4) A redundância da OTPS não é informada na página; não dizer que ela não tem. (5) Os 3,32 US$/W são só as peças, em lote de produção (cerca de 50 garrafas), sem montagem, testes, frete nem impostos; numa garrafa só, as peças vão a 6,50 US$/W.',
    html: coluna('a nossa, contra a do mercado.', [
      { html: cmp('', 'garrafa da OTPS', 'nossa garrafa', true), tag: 'OTPS: Blue Robotics / Outland · página do produto' },
      { html: cmp('entrada', '400 V', '<b>600 V</b>') },
      { html: cmp('potência', '1,0 kW · ≈ 67 A', '<b>1,5 kW · 100 A</b>') },
      { html: cmp('se um conversor falha', 'não informado', '<b>segue com até 107 A</b>'), tag: 'cálculo · 5 DCM restantes' },
      { html: cmp('faixa de entrada', 'não informada', '<b>500 a 800 V</b>, com 15 V fixos'), tag: 'datasheet do BCM · a saída não muda' },
      { html: cmp('custo por watt', 'US$ 5,00 · pronta', '<b>US$ 3,32</b> · peças'), tag: 'estimativa · em produção, sem frete nem impostos' },
      { html: '<b>só a nossa atende o desafio</b>: 600 V na entrada e 1,5 kW na saída.', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0e1626, 0x04060a, 0x2a78d6, 0.34);
  tl.cena.add(new THREE.HemisphereLight(0xcfe8ff, 0x0a1218, 1.0));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.0); k1.position.set(-1, 2, 2); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.2); k2.position.set(2, 1, -1.5); tl.cena.add(k2);
  let g = null;
  const pegar = async () => { g = await garrafaCompartilhada(); tl.cena.add(g.raiz); g.cortar(false); g.explodir(0); g.raiz.rotation.set(0, 0, 0); };
  tl.montar = async (renderer) => { tl.cena.environment = ambienteEstudio(renderer, { intensidade: 1 }); await pegar(); };
  tl.entrar = () => { pegar(); };
  tl.estado = (p) => {
    if (p >= 0) return;   // o texto entra sozinho; a cena não muda
    irCam(tl, V(-0.04, 0.15, 0.84), V(0.02, 0, 0), 0, true);
    irCam(tl, V(0.08, 0.11, 0.74), V(0.03, 0, 0), 14, false, 'sine.inOut');
  };
  tl.atualizar = (dt, t) => { if (g) g.raiz.rotation.y = 0.35 + t * 0.16; olhar(tl); };
  return tl;
}

// ============================================================ 10. por dentro da garrafa: abre só pela tampa de serviço
// suavização 0→1 entre a e b (smootherstep)
const CAM_DENTRO = V(0.30, 0.40, 1.62), ALVO_DENTRO = V(0.30, -0.02, 0);
const CAM_TAMPA = V(0.66, 0.14, 0.50), ALVO_TAMPA = V(0.18, -0.005, 0.04), GIRO_DENTRO = 0.014;   // rad/s
const fase = (t, a, b) => { const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
export function telaPorDentro() {
  const tl = novaTela({
    // sem clique (pedido do usuário, 01/12/2026): a garrafa abre sozinha e, depois de um tempo aberta, fecha sozinha
    // câmera parada e garrafa com a tampa de serviço para a direita (pedido do usuário, 01/12/2026): a câmera às vezes
    // pegava a garrafa girada pela tela anterior (a comparação gira a garrafa compartilhada) e mostrava a tampa para a frente ou à esquerda
    tema: 'escuro', nome: 'Por dentro', tempo: '0:25', passos: 2, espera: { 1: 4.2 }, parada: true,   // fecha ≈ 1 s depois de aberta (pedido do usuário: demorava demais)
    notas: '<i>Por fora, a garrafa é um tubo comercial de alumínio de 4 polegadas, fechado numa ponta por uma tampa cega. (clique) A outra ponta é a tampa de serviço, que concentra tudo: a entrada de 600 volts, as duas saídas de 100 ampères, os sinais e a válvula, em furos roscados. Por dentro, o conjunto sai inteiro por essa tampa: a placa fria, com os BCMs em cima e os DCMs embaixo. Todas as peças do modelo são reais, com fabricante e datasheet, e a verificação deu zero interferências entre mais de mil pares de peças.</i>',
    // a tela mostra e fala da garrafa por fora e por dentro (pedido do usuário, 01/12/2026); o detalhe de cada peça fica na garrafa aberta
    html: coluna('a garrafa, por fora e por dentro.', [
      { html: '<b>por fora</b>: tubo de alumínio Blue Robotics de 4″, fechado numa ponta por uma tampa cega.', tag: 'Ø 112 mm (103 por dentro) × 400 mm' },
      { p: 0, html: '<b>uma tampa de serviço</b> concentra tudo: 600 V, +15 V, retorno, sinais e válvula, em furos roscados.', tag: 'DEC-005', destaque: true },
      { p: 0, d: 300, html: '<b>por dentro</b>: o conjunto sai inteiro pela tampa de serviço; placa fria com os BCMs em cima e os DCMs embaixo.', tag: 'DEC-005' },
      { p: 0, d: 600, html: '<b>peças reais</b>, com fabricante e datasheet: 0 interferências em 1.068 pares.', tag: 'verificação do modelo 3D · não é ensaio' },
    ]),
  });
  fundoEstudio(tl.cena, 0x0f3346, 0x02090d, 0x6fc3ff, 0.32);
  tl.cena.add(new THREE.HemisphereLight(0xcfe8ff, 0x0a1218, 1.0));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(-1.5, 2.5, 2); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.4); k2.position.set(2, 1, -1.5); tl.cena.add(k2);
  let g = null;
  // Abertura em três fases, sem uma peça atravessar outra:
  // 1) a tampa de serviço (+X) sai e puxa o conjunto interno pela ponta aberta (tubo e tampa cega ficam parados);
  // 2) a tampa de serviço se afasta do conjunto;
  // 3) as camadas se separam na vertical: BCMs e blocos (com os cabos deles) sobem; a placa de baixo desce mais
  //    rápido que os DCMs, para nunca cruzar com eles; placa fria e trenó ficam no meio.
  const SAI = 0.42, AFASTA = 0.1;
  function abrir(t) {
    if (!g) return;
    const f1 = fase(t, 0.1, 0.48), f2 = fase(t, 0.42, 0.66), f3 = fase(t, 0.62, 1), f4 = fase(t, 0.59, 0.93);
    for (const c of g.raiz.children) {
      const { grupo, delta } = c.userData;
      if (!delta) continue;
      c.position.set(0, 0, 0);
      if (grupo === 'tubo' || (grupo === 'tampa' && delta.x < 0)) continue;        // tubo e tampa cega: fixos
      c.position.x = SAI * f1;
      if (grupo === 'tampa') { c.position.x += AFASTA * f2; continue; }           // tampa de serviço
      if (grupo === 'topo') c.position.y = 0.065 * f3;
      else if (grupo === 'dcm') { c.position.y = -0.03 * f3; c.position.x += delta.x * f3; }
      else if (grupo === 'pcb') c.position.y = -0.085 * f4;
      else if (grupo === 'cabos') {
        // cabos acompanham o que ligam: os de cima sobem com os BCMs, os da placa de baixo descem com ela
        for (const m of c.children) {
          const k = m.userData.cat;
          m.position.y = k === 'bus' || k === 'entrada' ? 0.065 * f3 : k === 'filtro' ? -0.085 * f4 : 0;
        }
      }
    }
  }
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 1.1 });
    await pegar();
  };
  const pegar = async () => { g = await garrafaCompartilhada(); tl.cena.add(g.raiz); g.cortar(false); g.raiz.rotation.set(0, 0, 0); abrir(0); };
  let giro = 0;   // segundos nesta tela: a garrafa gira devagar para a esquerda, e a tampa de serviço vai virando para o público
  tl.entrar = () => { giro = 0; pegar(); };
  let ateTampa = null;   // ida até a tampa, agendada para depois de fechar: cancelada ao sair ou voltar
  tl.sair = () => { ateTampa?.kill(); ateTampa = null; abrir(0); };   // a garrafa é compartilhada com outras telas: volta fechada
  const est = { e: 0 };
  tl.estado = (p, imediato) => {
    gsap.killTweensOf(est);
    gsap.to(est, { e: p === 0 ? 1 : 0, duration: imediato ? 0 : D(p === 0 ? 3.0 : 2.4), ease: 'none' });
    ateTampa?.kill(); ateTampa = null;
    // abre e fecha no enquadramento geral (cabe a garrafa fechada e aberta); depois de fechar, a câmera vai devagar até a tampa
    if (p < 0) irCam(tl, CAM_DENTRO, ALVO_DENTRO, 0, true);
    else if (p === 0) irCam(tl, CAM_DENTRO, ALVO_DENTRO, imediato ? 0 : 2.4, imediato, 'sine.inOut');
    else ateTampa = gsap.delayedCall(imediato ? 0 : D(2.0), () => irCam(tl, CAM_TAMPA, ALVO_TAMPA, imediato ? 0 : 5, imediato, 'sine.inOut'));
  };
  // a orientação é desta tela, a cada quadro (a comparação gira a mesma garrafa): tampa de serviço à direita, girando devagar para a esquerda
  tl.atualizar = (dt) => { giro += dt || 0; if (g) g.raiz.rotation.set(0, -GIRO_DENTRO * Math.min(giro, 30), 0); abrir(est.e); olhar(tl); };
  return tl;
}

// ============================================================ 11. decisões e o que já foi verificado
export function telaDecisoes() {
  const tl = novaTela({
    tema: 'escuro', nome: 'Decisões', tempo: '0:25', passos: 1,
    notas: '<i>Registramos cada decisão com as alternativas e a justificativa. (clique) O que já está verificado é por cálculo e por modelo: as tensões dos dois estágios se encaixam em toda a faixa de entrada, o filtro de cada DCM atende o critério de estabilidade do fabricante, e tudo cabe na garrafa.</i>',
    html: coluna('cada escolha, registrada.', [
      { html: 'sete decisões com alternativas, critérios, fontes e justificativa.', tag: 'DEC-002 a DEC-008 · provisórias' },
      { p: 0, html: '31–50 V do BCM dentro dos 16–50 V do DCM.', tag: 'cálculo' },
      { p: 0, d: 200, html: '|Z| do filtro = <b>0,20 Ω</b> ≤ 0,26 Ω.', tag: 'critério do fabricante' },
      { p: 0, d: 400, html: '<b>0 interferências</b> no modelo 3D.', tag: 'modelo 3D' },
    ]),
  });
  // mesa escura com uma poça de luz azul; cartões grandes, em grade de 2 colunas, vistos quase de cima (leitura fácil)
  tl.cena.background = new THREE.Color(0x020408);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x05080d, 0.5));
  const k1 = new THREE.DirectionalLight(0xffffff, 1.2); k1.position.set(-2, 6, 3); tl.cena.add(k1);
  const poca = new THREE.PointLight(0x6fa8ff, 10, 8, 1.6); poca.position.set(0, 2.8, 0); tl.cena.add(poca);
  const mesa = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x0b1626, roughness: 0.85 }));
  mesa.rotation.x = -Math.PI / 2; tl.cena.add(mesa);
  const decs = [['DEC-002', 'filtro de entrada', 'amortecimento série · C_OUT 2 × 1.500 µF'], ['DEC-003', 'entrada de 600 V', 'sem partida externa · terminais REDCUBE'],
    ['DEC-004', 'saída de 100 A', 'barras 20 × 3 · isoladores TI'], ['DEC-005', 'uma tampa de serviço', 'passagens roscadas · tampa cega fixa'],
    ['DEC-006', 'arquitetura', '2 × BCM4414 + 6 × DCM3623'], ['DEC-007', 'caminho térmico', 'abas laterais na placa fria'],
    ['DEC-008', 'proteções', 'fusível 5 A SPF · fio 1,5 mm² · R série']];
  const cartoes = decs.map(([id, tit, sub], k) => {
    const tex = texturaTexto([{ texto: id, tam: 52, mono: true, cor: '#7fb5f2', y: 58 }, { texto: tit, tam: 88, peso: 700, y: 150 },
      { texto: sub, tam: 44, cor: '#b8c8dc', y: 252 }, { texto: 'PROVISÓRIA', tam: 42, mono: true, cor: '#f5b301', y: 342 }],
    { w: 1024, h: 410, fundo: '#11213a', cor: '#ffffff', margem: 52 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.62 }));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x2a78d6, transparent: true, opacity: 0.85 })));
    m.rotation.x = -Math.PI / 2;
    const col = k % 2, lin = Math.floor(k / 2), so = k === decs.length - 1 && decs.length % 2 === 1;   // o último, sozinho, fica no meio
    m.userData.fim = { x: so ? 0 : (col ? 0.8 : -0.8), z: -1.05 + lin * 0.7, rz: (Math.random() - 0.5) * 0.04, y: 0.002 + k * 0.0005 };
    tl.cena.add(m); return m;
  });
  tl.estado = (p, imediato) => {
    cartoes.forEach((m, k) => {
      const f = m.userData.fim;
      gsap.killTweensOf([m.position, m.rotation]);
      if (imediato) { m.position.set(f.x + (Math.random() - 0.5) * 2, 3 + k * 0.4, f.z - 1.5); m.rotation.set(-Math.PI / 2 + 0.6, 0, f.rz + 0.8); }
      gsap.to(m.position, { x: f.x, y: f.y, z: f.z, duration: D(1.1), delay: imediato ? 0.25 + k * 0.14 : 0, ease: 'power3.out' });
      gsap.to(m.rotation, { x: -Math.PI / 2, y: 0, z: f.rz, duration: D(1.1), delay: imediato ? 0.25 + k * 0.14 : 0, ease: 'power3.out' });
    });
    if (p < 0) { irCam(tl, V(0, 6.1, 0.95), V(0, 0, 0.02), 0, true); irCam(tl, V(0, 5.5, 0.75), V(0, 0, 0.02), 9, false, 'sine.inOut'); }
  };
  tl.atualizar = () => olhar(tl);
  return tl;
}
