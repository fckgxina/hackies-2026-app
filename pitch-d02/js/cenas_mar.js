/* Telas ao ar livre: 1 (a garrafa desce pelo umbilical ao amanhecer), 12 (o que falta, no pôr do sol)
 * e 13 (alguma pergunta?, à noite, com o umbilical ainda levando energia para o fundo). */
import * as THREE from 'three';
import { texturaTexto, GLSL_RUIDO, REDUZIR } from './motor.js';
import { criarOceano } from './oceano.js';

import { novaTela, irCam, olhar, V, D, coluna } from './comum.js';
import { pecaReal } from './garrafa.js';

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

// ============================================================ 1. abertura: a garrafa desce pelo umbilical
export function telaAbertura() {
  const tl = novaTela({
    nome: 'Abertura', tempo: '0:15', passos: 1, desloc: 0.14, tema: null, satur: 1.45, contraste: 0.45,
    notas: 'Na tela: a garrafa pendurada pelo umbilical sobre o mar, ao amanhecer; a energia desce pelo cabo. Fala: <i>Boa tarde. Somos a equipe do desafio D02. Nossa proposta é uma garrafa de alimentação que recebe 600 volts do umbilical e entrega 15 volts e 100 ampères para o ROV.</i> (clique: a garrafa desce para o mar e aparecem os nomes da equipe.)',
    html: `
      <div class="t claro" data-p="-1" data-d="500" style="left:5.5vw; top:14vh; max-width:44vw">
        <div class="tag" style="margin:0 0 22px">[ HackIES 2026 · Desafio D02 · BRS Robótica Submarina ]</div>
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
  // a garrafa real (só o que se vê por fora), ampliada 5× nesta cena, com a tampa de serviço para cima
  const K = 5, Y0 = 2.15, X0 = 1.05;
  const suporte = new THREE.Group(); suporte.position.set(X0, Y0, 0); tl.cena.add(suporte);
  let cabo = null, base = -1;
  tl.montar = async (renderer) => {
    tl.cena.environment = oc.ambiente(renderer);
    const p = await pecaReal(['ROV-TUBE', 'ROV-FLG', 'ROV-CAP-', 'ROV-PEN', 'ROV-FST-CAP']);
    const g = p.criar(); g.rotation.z = Math.PI / 2; g.scale.setScalar(K); suporte.add(g);
    // ponta de fora do conector de 600 V (PEN-001), depois do giro (x, y, z) → (−y, x, z)
    const pen = p.caixa('ROV-PEN-001');
    const ponta = V(-((pen.min.y + pen.max.y) / 2) * K, pen.max.x * K, ((pen.min.z + pen.max.z) / 2) * K);
    base = -p.tamanho.x / 2 * K;
    cabo = umbilical(ponta, V(0.9, 16, -2.5)); suporte.add(cabo);
  };
  // anéis na água quando a garrafa entra no mar
  const aneis = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 3; tl.cena.add(m); return m;
  });
  let mergulhou = false;
  function ondular() {
    aneis.forEach((m, k) => {
      gsap.killTweensOf([m.scale, m.material]);
      m.scale.setScalar(0.3); m.material.opacity = 0.5;
      gsap.to(m.scale, { x: 3.4, y: 3.4, z: 3.4, duration: D(2.8), delay: k * 0.4, ease: 'power2.out' });
      gsap.to(m.material, { opacity: 0, duration: D(2.8), delay: k * 0.4, ease: 'power1.in' });
    });
  }
  tl.vinheta = () => 0.22;
  tl.estado = (p, imediato) => {
    gsap.killTweensOf(suporte.position);
    if (p < 0) {
      mergulhou = false; suporte.position.y = Y0;
      aneis.forEach((m) => { gsap.killTweensOf([m.scale, m.material]); m.material.opacity = 0; });
      irCam(tl, V(-0.25, 1.3, 6.6), V(X0, 1.75, 0), 0, true);
      return;
    }
    // a garrafa desce para o mar; a câmera acompanha até a linha d'água
    gsap.to(suporte.position, { y: -3.2, duration: D(5.2), ease: 'power2.inOut' });
    irCam(tl, V(-0.1, 1.05, 6.3), V(X0, 0.85, 0), 5.2, imediato, 'power2.inOut');
  };
  tl.atualizar = (dt, t) => {
    oc.atualizar(t);
    suporte.rotation.z = Math.sin(t * 0.55) * 0.02;
    if (cabo) cabo.userData.pulso.material.uniforms.uT.value = t;
    const agua = oc.altura(X0, 0);
    if (!mergulhou && suporte.position.y + base < agua) { mergulhou = true; ondular(); }
    aneis.forEach((m) => m.position.set(X0, agua + 0.04, 0));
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
    if (p < 0) irCam(tl, V(0.4, 2.0, 2.6), V(0.9, 0.2, -5.0), 0, true);
    else irCam(tl, V(0.8, 3.4, 4.4), V(1.2, 0.6, -8.0), 2.2, imediato);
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
    notas: '<i>Obrigado. Estamos à disposição para perguntas.</i> Embaixo do título, perguntas prováveis (do banco do roteiro) vão sendo digitadas e apagadas em laço. Depois de alguns segundos aparecem os nomes da equipe. Para responder, use as telas de reserva do roteiro (PDF).',
    html: `
      <div class="t claro" data-p="-1" style="left:0; right:0; top:19vh; text-align:center">
        <div class="grande">Alguma pergunta?</div></div>
      <div class="t claro" data-p="-1" data-d="700" style="left:0; right:0; top:37vh; text-align:center">
        <span id="digita" class="medio cursor-dig"></span></div>
      <div class="t claro" data-p="0" style="left:0; right:0; bottom:9vh; text-align:center">
        <div class="medio">Willyans Chen · Cauã Peixoto · Spencer S. Garcia</div>
        <div class="tag">[ HackIES 2026 · IEEE IES SBC IFF Macaé · desafio proposto pela BRS Robótica Submarina ]</div></div>`,
  });
  const oc = criarOceano(tl.cena, { paleta: 'noite', solAzimute: -0.4 });
  tl.cena.add(new THREE.HemisphereLight(0x8fa6d8, 0x02040a, 0.35));
  const lua = new THREE.DirectionalLight(0xbcd0ff, 0.8); lua.position.copy(oc.sol).multiplyScalar(50); tl.cena.add(lua);
  // o umbilical entra no mar à direita e continua levando energia para a garrafa lá embaixo
  const ENTRA = V(7.6, 0, -13);
  const cabo = umbilical(V(0, -1.2, 0), V(1.2, 34, -6)); cabo.position.copy(ENTRA); tl.cena.add(cabo);
  // luz sob a água em volta do cabo (a garrafa trabalhando no fundo)
  const brilho = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; uniform float uT; void main(){ float r = length(vUv - .5) * 2.; float a = pow(max(1. - r, 0.), 2.2) * (.55 + .12 * sin(uT * 1.3)); gl_FragColor = vec4(vec3(.25, .55, 1.) * a, a); }' }));
  brilho.rotation.x = -Math.PI / 2; brilho.renderOrder = 3; tl.cena.add(brilho);
  tl.vinheta = () => 0.34;
  // perguntas prováveis (banco de perguntas do roteiro, latex/roteiro-pitch/perguntas.tex): digitadas e apagadas em laço
  const PERGUNTAS = ['Qual é a faixa real da tensão de entrada?', 'Por que não usar um conversor só, de 600 para 15 V?',
    'Como seis DCMs dividem a corrente sem se comunicar?', 'O que acontece se um DCM falhar?', 'Como o calor sai de uma garrafa fechada?',
    'Onde está a isolação galvânica?', 'A garrafa aguenta a pressão?', 'O que foi simulado e o que foi medido?'];
  let fila = null;
  function perguntasEmLaco() {
    const el = tl.dom?.querySelector('#digita'); if (!el) return;
    fila?.kill(); el.textContent = '';
    fila = gsap.timeline({ repeat: -1, delay: 1.4 });
    for (const txt of PERGUNTAS) {
      for (let k = 1; k <= txt.length; k++) fila.add(() => { el.textContent = txt.slice(0, k); }, `+=${0.045 + Math.random() * 0.035}`);
      fila.add(() => {}, '+=1.9');
      for (let k = txt.length - 1; k >= 0; k--) fila.add(() => { el.textContent = txt.slice(0, k); }, '+=0.022');
      fila.add(() => {}, '+=0.35');
    }
  }
  tl.estado = (p, imediato) => {
    if (p < 0 && imediato) perguntasEmLaco();   // ao entrar na tela; continua rodando quando aparecem os nomes
    if (p < 0) irCam(tl, V(0, 1.25, 6), V(0, 3.0, -20), imediato ? 0 : 2.0, imediato);
    else irCam(tl, V(0, 1.6, 6), V(0, 2.7, -20), 3.0, imediato, 'power2.inOut');
  };
  tl.sair = () => fila?.kill();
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
