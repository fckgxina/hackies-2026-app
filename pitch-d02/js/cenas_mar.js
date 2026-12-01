/* Telas ao ar livre: 1 (a garrafa desce pelo umbilical ao amanhecer), 12 (o que falta, no pôr do sol)
 * e 13 (alguma pergunta?, à noite, com o umbilical ainda levando energia para o fundo). */
import * as THREE from 'three';
import { texturaTexto, GLSL_RUIDO, REDUZIR } from './motor.js';
import { criarOceano } from './oceano.js';

import { novaTela, irCam, olhar, V, D, coluna } from './comum.js';
import { pecaReal } from './garrafa.js';
import { criarROV } from './rov.js';
import { DIAGRAMA } from './diagrama.js';

const { gsap } = window;
export { novaTela };

// pulsos de energia descendo por um cabo (uv.x = 0 na ponta de baixo)
function materialPulso(cor = [1.0, 0.62, 0.12]) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uA: { value: 1 }, uC: { value: new THREE.Vector3(...cor) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uT, uA; uniform vec3 uC;
      void main(){ float f = fract(vUv.x * 26. + uT * .9); float p = smoothstep(0., .06, f) * smoothstep(.32, .06, f);
        float a = p * uA * smoothstep(.75, .0, vUv.x);
        gl_FragColor = vec4(uC * 3. * a, a); }` });
}
// umbilical: do ponto `ponta` sobe até sair do quadro (cabo preto + pulsos âmbar)
function umbilical(ponta, subida) {
  const pts = [ponta, ponta.clone().add(V(0, 0.3, 0)), ponta.clone().add(V(0.04, 1.8, -0.06)), ponta.clone().add(V(0.3, 6, -0.8)), ponta.clone().add(subida)];
  const curva = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.Group();
  const cabo = new THREE.Mesh(new THREE.TubeGeometry(curva, 240, 0.026, 10, false), new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.5, metalness: 0 }));
  const pulso = new THREE.Mesh(new THREE.TubeGeometry(curva, 240, 0.034, 10, false), materialPulso());
  g.add(cabo, pulso); g.userData.pulso = pulso;
  return g;
}

// respingos: gotas (ou névoa) lançadas ao entrar na água, sob gravidade; somem ao cair de volta.
// op: G (gravidade), tam [mín, máx] (tamanho no mundo), alfa (opacidade máxima), suave (borda mais macia, para a névoa)
function respingos(N, op = {}) {
  const G = op.G ?? 9, [t0m, t1m] = op.tam ?? [0.035, 0.105], AL = op.alfa ?? 0.85, SU = op.suave ? 1 : 0;
  const pos = new Float32Array(N * 3), alfa = new Float32Array(N), tam = new Float32Array(N);
  const p0 = new Float32Array(N * 3), v = new Float32Array(N * 3), t0 = new Float32Array(N).fill(-100), vida = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aA', new THREE.BufferAttribute(alfa, 1)); geo.setAttribute('aS', new THREE.BufferAttribute(tam, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uEsc: { value: 400 }, uSu: { value: SU } },
    vertexShader: 'attribute float aA; attribute float aS; uniform float uEsc; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = max(aS * uEsc / -mv.z, 1.); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uSu; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = mix(smoothstep(.5, .12, d), pow(max(1. - d * 2., 0.), 2.), uSu) * vA; if (a < .01) discard; gl_FragColor = vec4(vec3(.95, .97, 1.) * 1.25, a); }' });
  const pontos = new THREE.Points(geo, mat); pontos.frustumCulled = false; pontos.renderOrder = 5;
  let prox = 0; const tmp = new THREE.Vector2();
  return {
    pontos,
    zerar() { t0.fill(-100); alfa.fill(0); geo.attributes.aA.needsUpdate = true; },
    // n gotas na borda de uma elipse (rx, rz) girada de `giro` (ou espalhadas dentro dela, com dentro = true);
    // sobem até `vUp` e saem para fora com até `vFora`
    disparar(t, cx, cz, agua, n, rx, rz, giro, vUp, { dentro = false, vFora = 1.3, atraso = 0.3 } = {}) {
      for (let k = 0; k < n; k++) {
        const i = prox; prox = (prox + 1) % N;
        const th = Math.random() * Math.PI * 2, rr = dentro ? Math.sqrt(Math.random()) : 1 + (Math.random() - 0.5) * 0.12;
        const ex = Math.cos(th) * rx * rr, ez = Math.sin(th) * rz * rr;
        const x = ex * Math.cos(giro) + ez * Math.sin(giro), z = -ex * Math.sin(giro) + ez * Math.cos(giro);
        const fora = vFora * (0.3 + Math.random() * 0.7), sobe = vUp * (0.4 + Math.random() * 0.7);
        p0[i * 3] = cx + x; p0[i * 3 + 1] = agua; p0[i * 3 + 2] = cz + z;
        const l = Math.hypot(x, z) || 1;
        v[i * 3] = x / l * fora; v[i * 3 + 1] = sobe; v[i * 3 + 2] = z / l * fora;
        t0[i] = t + Math.random() * atraso; vida[i] = 2 * sobe / G + 0.05; tam[i] = t0m + Math.random() * (t1m - t0m);
      }
      geo.attributes.aS.needsUpdate = true;
    },
    atualizar(t, agua, renderer, camera) {
      renderer.getDrawingBufferSize(tmp);
      mat.uniforms.uEsc.value = tmp.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      for (let i = 0; i < N; i++) {
        const tau = t - t0[i];
        if (tau < 0 || tau > vida[i]) { alfa[i] = 0; continue; }
        pos[i * 3] = p0[i * 3] + v[i * 3] * tau;
        pos[i * 3 + 1] = p0[i * 3 + 1] + v[i * 3 + 1] * tau - 0.5 * G * tau * tau;
        pos[i * 3 + 2] = p0[i * 3 + 2] + v[i * 3 + 2] * tau;
        alfa[i] = AL * Math.min(1, tau * 12) * (1 - tau / vida[i] * 0.6);
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.aA.needsUpdate = true;
    },
  };
}

// ============================================================ 1. abertura: a garrafa desce pelo umbilical
export function telaAbertura() {
  const tl = novaTela({
    nome: 'Abertura', tempo: '0:15', passos: 1, desloc: 0.14, tema: null, satur: 1.45, contraste: 0.45,
    notas: 'Na tela: um mini ROV ilustrativo, feito a partir de uma foto do ROV da BRS (estrutura preta em arco, carenagem laranja, câmera em cúpula), pendurado pelo umbilical sobre o mar, ao amanhecer, com a nossa garrafa presa embaixo, no lugar da bateria; a energia desce pelo umbilical até a terminação no topo e segue por um cabo curto até a tampa de serviço. Fala: <i>Boa tarde. Somos a equipe do desafio D02. Nossa proposta é uma garrafa de alimentação que recebe 600 volts do umbilical e entrega 15 volts e 100 ampères para o ROV.</i> (clique: o ROV desce para o mar e aparecem os nomes da equipe.)',
    html: `
      <div class="t claro" data-p="-1" data-d="500" style="left:5.5vw; top:14vh; max-width:44vw">
        <div class="logos"><img src="img/logo-hackies-2026-branca.png" alt="HackIES 2026"><img src="img/logo-brs-branca.png" alt="BRS Robótica Submarina"></div>
        <div class="gigante" style="font-size:clamp(40px, 5.9vw, 120px); white-space:nowrap">600 V <span style="opacity:.55">→</span> 15 V.</div>
        <div class="medio" style="margin-top:24px; opacity:.94">uma garrafa de alimentação para ROVs.</div>
      </div>
      <div class="t claro" data-p="0" data-d="2400" style="left:5.5vw; bottom:11vh; max-width:44vw">
        <div class="medio">Willyans Chen · Cauã Peixoto · Spencer S. Garcia</div>
        <div class="tag">[ equipe do desafio D02 ]</div>
      </div>`,
  });
  const oc = criarOceano(tl.cena, { paleta: 'amanhecer', solAzimute: 0.42 });
  tl.oceano = oc;
  const sol = new THREE.DirectionalLight(0xfff0dc, 3.2); sol.position.copy(oc.sol).multiplyScalar(50); tl.cena.add(sol);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x203040, 0.8));
  const frente = new THREE.DirectionalLight(0xffd9b0, 2.2); frente.position.set(-4, 2.5, 6); tl.cena.add(frente);   // luz do lado da câmera: mostra a garrafa
  // 01/12/2026, a pedido do usuário: a garrafa não desce sozinha pendurada no cabo; ela vai presa a um ROV (ilustrativo,
  // em js/rov.js), e o umbilical termina numa peça mecânica no topo do ROV. Escala da cena: 1 m = S unidades.
  const S = 4.8, Y0 = 1.55, X0 = 2.6, GIRO = 0.55;   // mini ROV de ≈ 0,5 m
  const suporte = new THREE.Group(); suporte.position.set(X0, Y0, 0); tl.cena.add(suporte);
  let cabo = null, base = -1, rov = null;
  tl.montar = async (renderer) => {
    tl.cena.environment = oc.ambiente(renderer); rend = renderer;
    const p = await pecaReal(['ROV-TUBE', 'ROV-FLG', 'ROV-CAP-', 'ROV-PEN', 'ROV-FST-CAP']);
    rov = criarROV(p, materialPulso);
    rov.grupo.scale.setScalar(S); rov.grupo.rotation.y = GIRO; suporte.add(rov.grupo);
    rov.grupo.updateMatrix();
    const ponta = rov.topo.clone().applyMatrix4(rov.grupo.matrix); pontaCabo.copy(ponta);
    base = rov.base * S;
    cabo = umbilical(ponta, V(0.6, 16, -2.5)); suporte.add(cabo);
  };
  // entrada na água (01/12/2026, pedido do usuário): ondas circulares de verdade na superfície e espuma (no shader do mar,
  // uImp/uCab), respingos moderados (o ROV é baixado devagar), ondinhas em volta do umbilical e a luz do ROV sob a água
  const resp = respingos(1400); tl.cena.add(resp.pontos);
  const nevoa = respingos(260, { G: 2.2, tam: [0.18, 0.42], alfa: 0.28, suave: true }); tl.cena.add(nevoa.pontos);
  const luzAgua = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; uniform float uA, uT; void main(){ float r = length(vUv - .5) * 2.; float a = pow(max(1. - r, 0.), 2.6) * uA * (.9 + .1 * sin(uT * 2.1)); gl_FragColor = vec4(vec3(1., .9, .72) * a, a); }' }));
  luzAgua.rotation.x = -Math.PI / 2; luzAgua.renderOrder = 4; tl.cena.add(luzAgua);
  let mergulhou = false, afundou = false, rend = null, borda = 0, peg = 0;
  const giro = { v: 0 }, pLuz = new THREE.Vector3(), pontaCabo = new THREE.Vector3();
  let yAnt = Y0;
  tl.vinheta = () => 0.22;
  tl.estado = (p, imediato) => {
    gsap.killTweensOf(suporte.position);
    if (p < 0) {
      mergulhou = false; afundou = false; suporte.position.y = Y0;
      oc.u.uImp.value.w = 0; oc.u.uCab.value.z = 0; oc.u.uPeg.value.w = 0; peg = 0; resp.zerar(); nevoa.zerar(); luzAgua.material.uniforms.uA.value = 0;
      gsap.killTweensOf(giro); giro.v = 0;
      irCam(tl, V(0.0, 1.6, 9.6), V(X0 - 0.75, 1.6, 0), 0, true);   // o alvo fica à esquerda do ROV: ele aparece à direita do título
      return;
    }
    // o ROV desce para o mar; a câmera acompanha, devagar, até a linha d'água
    gsap.to(suporte.position, { y: -3.6, duration: D(6.5), ease: 'power2.inOut' });
    gsap.to(giro, { v: 1, duration: D(3), delay: D(1.2), ease: 'sine.inOut' });   // os propulsores ligam ao chegar na água
    irCam(tl, V(0.2, 1.2, 9.0), V(X0 - 0.6, 0.7, 0), 6.5, imediato, 'power2.inOut');
  };
  tl.atualizar = (dt, t) => {
    oc.atualizar(t);
    suporte.rotation.z = Math.sin(t * 0.55) * 0.015;
    if (rov) { rov.grupo.rotation.y = GIRO + Math.sin(t * 0.21) * 0.05; rov.pulso.material.uniforms.uT.value = t * 1.6; }
    if (cabo) cabo.userData.pulso.material.uniforms.uT.value = t;
    const agua = oc.altura(X0, 0), y = suporte.position.y;
    if (rov) {
      for (const r of rov.rotores) r.rotation.y += dt * 26 * giro.v;
      rov.farol.emissiveIntensity = 3 + Math.sin(t * 2.4) * 1.2;   // LED vermelho da câmera, aceso e pulsando de leve
    }
    // 1º contato (esquis): ondas, espuma e respingos; 2º, quando a flutuação afunda: mais respingos e as ondinhas no cabo
    // 1º contato: a água salta em volta do casco (gotas e névoa), nascem as ondas e a espuma
    const RX = 0.25 * S, RZ = 0.21 * S, giroAgora = rov ? rov.grupo.rotation.y : GIRO;
    if (rov && !mergulhou && y + base < agua) {
      mergulhou = true; oc.u.uImp.value.set(X0, 0, t, 0.22);
      resp.disparar(t, X0, 0, agua, 420, RX, RZ, giroAgora, 4.2, { vFora: 1.6, atraso: 0.18 });
      nevoa.disparar(t, X0, 0, agua, 90, RX, RZ, giroAgora, 1.6, { vFora: 0.7, atraso: 0.25 });
    }
    // durante a travessia: respingo contínuo pela borda, proporcional à velocidade de descida
    if (mergulhou && !afundou) {
      borda += dt * 240 * Math.min(1, Math.abs(y - yAnt) / Math.max(dt, 1e-3) / 1.4);
      if (borda >= 1) { const n = Math.floor(borda); borda -= n; resp.disparar(t, X0, 0, agua, n, RX, RZ, giroAgora, 2.6, { vFora: 1.1, atraso: 0.05 }); }
    }
    // a flutuação afunda: a água se fecha por cima e salta de dentro do contorno
    if (mergulhou && !afundou && y + rov.alto * S < agua) {
      afundou = true;
      resp.disparar(t, X0, 0, agua, 300, RX * 0.9, RZ * 0.9, giroAgora, 3.2, { dentro: true, vFora: 0.9, atraso: 0.2 });
      nevoa.disparar(t, X0, 0, agua, 70, RX * 0.8, RZ * 0.8, giroAgora, 1.3, { dentro: true, vFora: 0.5, atraso: 0.3 });
    }
    // água em volta do casco: sobe durante a travessia e assenta depois
    peg += ((mergulhou && !afundou ? 1 : 0) - peg) * Math.min(1, dt * (mergulhou && !afundou ? 6 : 1.4));
    oc.u.uPeg.value.set(RX, RZ, giroAgora, peg);
    yAnt = y;
    // onde o umbilical cruza a água (ele sobe quase reto da terminação, inclinando um pouco para trás)
    if (afundou) oc.u.uCab.value.set(X0 + pontaCabo.x + 0.1, pontaCabo.z - 0.25, Math.min(0.022, oc.u.uCab.value.z + dt * 0.01));
    // a luz das lâmpadas do ROV vista de cima, sob a água, some com a profundidade
    if (rov) { rov.grupo.updateWorldMatrix(true, false); pLuz.copy(rov.luzFrente); rov.grupo.localToWorld(pLuz); }
    const prof = agua - pLuz.y;
    luzAgua.material.uniforms.uA.value = prof > 0 ? 0.95 * Math.exp(-prof * 0.3) * Math.min(1, prof * 3) : 0;
    luzAgua.material.uniforms.uT.value = t;
    luzAgua.position.set(pLuz.x, agua + 0.03, pLuz.z);
    if (rend) { resp.atualizar(t, agua, rend, tl.camera); nevoa.atualizar(t, agua, rend, tl.camera); }
    olhar(tl);
  };
  return tl;
}

// ============================================================ 12. o que falta: subindo do fundo
export function telaOQueFalta() {
  const tl = novaTela({
    nome: 'O que falta', tempo: '0:15', passos: 1, tema: 'escuro', satur: 1.35, contraste: 0.4,
    notas: '<i>O próximo passo é simular: a parte elétrica, com os modelos da Vicor, e a térmica, por elementos finitos. Também precisamos confirmar alguns dados com a BRS e com os fabricantes. (clique) O projeto está pronto para continuar.</i>',
    html: coluna('o que falta.', [
      { html: 'tudo até aqui é <b>cálculo e modelo</b>. nada foi medido.', tag: 'honestidade, como pede o guia' },
      { p: 0, html: 'o projeto está pronto para continuar.', destaque: true },
    ]),
  });
  // os próximos passos como papéis numerados boiando no mar (o papel da abertura, agora com o que falta)
  const oc = criarOceano(tl.cena, { paleta: 'ocaso', solAzimute: 0.55 });
  tl.cena.add(new THREE.HemisphereLight(0xffd2b0, 0x0c1822, 1.2));
  const sol = new THREE.DirectionalLight(0xffc49a, 2.4); sol.position.copy(oc.sol).multiplyScalar(40); tl.cena.add(sol);
  const itens = [['1', 'simulação elétrica', 'modelos da Vicor · partida · falhas'],
    ['2', 'simulação térmica', 'elementos finitos · abas · tubo'],
    ['3', 'confirmações', 'Vicor · BRS · MacArtney'],
    ['4', 'supervisão', 'esquema · firmware · protocolo']];
  const papeis = itens.map(([n, a, b], k) => {
    const tex = texturaTexto([{ texto: n, tam: 120, peso: 300, y: 40, cor: '#eb6834' }, { texto: a, tam: 84, peso: 400, y: 190 },
      { texto: b, tam: 40, mono: true, cor: '#52525b', y: 300 }], { w: 1024, h: 420, fundo: '#f6f3ec', margem: 56 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 }));
    m.rotation.x = -Math.PI / 2 + 0.55;
    m.userData = { x: -0.5 + k * 1.05, z: -3.2 - k * 1.25, fase: k * 1.3 };
    tl.cena.add(m); return m;
  });
  tl.alcas = [{ alvo: papeis[0], rotulo: 'próximo passo', de: -1, ate: -1, margem: 4 }];
  tl.estado = (p, imediato) => {
    if (p < 0) { irCam(tl, V(0.4, 2.0, 2.6), V(0.9, 0.2, -5.0), 0, true); irCam(tl, V(0.8, 3.4, 4.4), V(1.2, 0.6, -8.0), 10, false, 'sine.inOut'); }
  };
  tl.atualizar = (dt, t) => {
    oc.atualizar(t);
    papeis.forEach((m) => { const u = m.userData; m.position.set(u.x, 0.12 + oc.altura(u.x, u.z), u.z); m.rotation.z = Math.sin(t * 0.6 + u.fase) * 0.04; });
    olhar(tl);
  };
  return tl;
}

// ============================================================ 13. alguma pergunta? (à noite)
export function telaPerguntas() {
  const tl = novaTela({
    nome: 'Perguntas', tempo: '0:10', passos: 1, desloc: 0, tema: null, satur: 1.2, contraste: 0.35,
    notas: '<i>Obrigado. Estamos à disposição para perguntas.</i> Embaixo do título fica a arquitetura inteira (adaptada da Figura 3 do documento de ideação, elaborada pela equipe), montada da esquerda para a direita: dá para apontar nela ao responder. Depois aparecem os nomes da equipe e as logos. Para respostas detalhadas, use as telas de reserva do roteiro (PDF).',
    // 01/12/2026, a pedido do usuário: o título fica; as perguntas em laço deram lugar ao diagrama da arquitetura
    html: `
      <div class="t claro" data-p="-1" style="left:0; right:0; top:10vh; text-align:center">
        <div class="grande">Alguma pergunta?</div></div>
      <div class="t claro diagrama" data-p="-1" data-d="500">${DIAGRAMA}</div>
      <div class="t claro rodape" data-p="0">
        <img src="img/logo-hackies-2026-branca.png" alt="HackIES 2026">
        <div><div class="medio">Willyans Chen · Cauã Peixoto · Spencer S. Garcia</div>
          <div class="tag">[ IEEE IES SBC · IFF Campus Macaé · desafio proposto pela BRS Robótica Submarina ]</div></div>
        <img src="img/logo-brs-branca.png" alt="BRS Robótica Submarina"></div>`,
  });
  const oc = criarOceano(tl.cena, { paleta: 'noite', solAzimute: -0.72 });   // a lua e o reflexo dela à esquerda, fora do rodapé
  tl.cena.add(new THREE.HemisphereLight(0x8fa6d8, 0x02040a, 0.35));
  const lua = new THREE.DirectionalLight(0xbcd0ff, 0.8); lua.position.copy(oc.sol).multiplyScalar(50); tl.cena.add(lua);
  // o umbilical entra no mar à direita e continua levando energia para a garrafa lá embaixo
  const ENTRA = V(9.9, 0, -13);   // na borda direita: o cabo não passa atrás do diagrama
  const cabo = umbilical(V(0, -1.2, 0), V(1.2, 34, -6)); cabo.position.copy(ENTRA); tl.cena.add(cabo);
  // luz sob a água em volta do cabo (a garrafa trabalhando no fundo)
  const brilho = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; uniform float uT; void main(){ float r = length(vUv - .5) * 2.; float a = pow(max(1. - r, 0.), 2.2) * (.55 + .12 * sin(uT * 1.3)); gl_FragColor = vec4(vec3(.25, .55, 1.) * a, a); }' }));
  brilho.rotation.x = -Math.PI / 2; brilho.renderOrder = 3; tl.cena.add(brilho);
  tl.vinheta = () => 0.34;
  tl.estado = (p) => {
    if (p < 0) { irCam(tl, V(0, 1.25, 6), V(0, 3.0, -20), 0, true); irCam(tl, V(0, 1.6, 6), V(0, 2.7, -20), 14, false, 'sine.inOut'); }
  };
  tl.atualizar = (dt, t) => {
    oc.atualizar(t);
    const agua = oc.altura(ENTRA.x, ENTRA.z);
    cabo.userData.pulso.material.uniforms.uT.value = t;
    brilho.material.uniforms.uT.value = t;
    brilho.position.set(ENTRA.x, agua + 0.05, ENTRA.z);
    cabo.position.y = agua * 0.4;
    olhar(tl);
  };
  return tl;
}
