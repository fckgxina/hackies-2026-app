/* Telas ao ar livre: 1 (a garrafa desce pelo umbilical ao amanhecer), 12 (o que falta, no pôr do sol)
 * e 13 (alguma pergunta?, à noite, com o umbilical ainda levando energia para o fundo). */
import * as THREE from 'three';
import { texturaTexto, GLSL_RUIDO, REDUZIR } from './motor.js';
import { criarOceano } from './oceano.js';

import { novaTela, irCam, olhar, V, D, coluna } from './comum.js';
import { pecaReal } from './garrafa.js';
import { criarROV } from './rov.js';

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
// Arquitetura selecionada (adaptada da Figura 3 do documento de ideação, elaborada pela equipe): 2 BCMs em paralelo e
// 6 DCMs em arranjo, nas cores das etapas do caminho da energia (600 V · barramento · 15 V). Valores da própria figura.
const DIAGRAMA = `<svg class="diag" viewBox="0 0 1200 412" role="img" aria-label="arquitetura: 600 V CC passam pela proteção, por dois BCM4414 em paralelo, chegam ao barramento de 37,1 V e 43,9 A, seguem por seis DCM3623 e saem em 15 V e 100 A para as cargas do ROV"><g class="et" style="--i:0"><path class="simb" d="M62 195 V235 M74 203 V227"/><text class="val ambar" x="68" y="268" text-anchor="middle">600 V CC</text><text class="m" x="68" y="288" text-anchor="middle">umbilical</text><path class="fio ambar" pathLength="1" d="M74 215 H170"/></g><g class="et" style="--i:1"><rect class="caixa" x="170" y="125" width="140" height="180" rx="10"/><text class="nome" x="240" y="178" text-anchor="middle">proteção</text><text class="p" x="240" y="210" text-anchor="middle">fusível por módulo</text><text class="p" x="240" y="234" text-anchor="middle">filtro EMI</text><text class="p" x="240" y="258" text-anchor="middle">pré-carga</text><path class="fio ambar" pathLength="1" d="M310 165 H360"/><path class="fio ambar" pathLength="1" d="M310 265 H360"/></g><g class="et" style="--i:2"><rect class="caixa" x="360" y="130" width="210" height="70" rx="9"/><text class="nome" x="465" y="160" text-anchor="middle">BCM4414 #1</text><text class="m" x="465" y="184" text-anchor="middle">K = 1/16 · 21,9 A de 35 A</text><rect class="caixa" x="360" y="230" width="210" height="70" rx="9"/><text class="nome" x="465" y="260" text-anchor="middle">BCM4414 #2</text><text class="m" x="465" y="284" text-anchor="middle">K = 1/16 · 21,9 A de 35 A</text><path class="iso" d="M597 98 V334"/><text class="m" x="597" y="402" text-anchor="middle">isolação 4.300 V</text><path class="fio azul" pathLength="1" d="M570 165 H628"/><path class="fio azul" pathLength="1" d="M570 265 H628"/></g><g class="et" style="--i:3"><rect class="barra azul" x="628" y="50" width="8" height="330" rx="3"/><text class="val azul" x="632" y="34" text-anchor="middle">37,1 V · 43,9 A</text></g><g class="et" style="--i:4"><path class="fio azul" pathLength="1" d="M636 72 H690"/><rect class="caixa" x="690" y="52" width="285" height="40" rx="7"/><text class="nome dcm" x="702" y="78">DCM3623 #1</text><text class="m" x="964" y="77" text-anchor="end">16,7 A de 21,4 A</text><path class="fio verde" pathLength="1" d="M975 72 H1010"/><path class="fio azul" pathLength="1" d="M636 126 H690"/><rect class="caixa" x="690" y="106" width="285" height="40" rx="7"/><text class="nome dcm" x="702" y="132">DCM3623 #2</text><text class="m" x="964" y="131" text-anchor="end">16,7 A de 21,4 A</text><path class="fio verde" pathLength="1" d="M975 126 H1010"/><path class="fio azul" pathLength="1" d="M636 180 H690"/><rect class="caixa" x="690" y="160" width="285" height="40" rx="7"/><text class="nome dcm" x="702" y="186">DCM3623 #3</text><text class="m" x="964" y="185" text-anchor="end">16,7 A de 21,4 A</text><path class="fio verde" pathLength="1" d="M975 180 H1010"/><path class="fio azul" pathLength="1" d="M636 234 H690"/><rect class="caixa" x="690" y="214" width="285" height="40" rx="7"/><text class="nome dcm" x="702" y="240">DCM3623 #4</text><text class="m" x="964" y="239" text-anchor="end">16,7 A de 21,4 A</text><path class="fio verde" pathLength="1" d="M975 234 H1010"/><path class="fio azul" pathLength="1" d="M636 288 H690"/><rect class="caixa" x="690" y="268" width="285" height="40" rx="7"/><text class="nome dcm" x="702" y="294">DCM3623 #5</text><text class="m" x="964" y="293" text-anchor="end">16,7 A de 21,4 A</text><path class="fio verde" pathLength="1" d="M975 288 H1010"/><path class="fio azul" pathLength="1" d="M636 342 H690"/><rect class="caixa" x="690" y="322" width="285" height="40" rx="7"/><text class="nome dcm" x="702" y="348">DCM3623 #6</text><text class="m" x="964" y="347" text-anchor="end">16,7 A de 21,4 A</text><path class="fio verde" pathLength="1" d="M975 342 H1010"/><path class="iso" d="M817 40 V376"/><text class="m" x="817" y="402" text-anchor="middle">isolação 2.250 V</text></g><g class="et" style="--i:5"><rect class="barra verde" x="1010" y="50" width="8" height="330" rx="3"/><path class="fio verde" pathLength="1" d="M1018 215 H1036"/><text class="val verde grande-v" x="1116" y="124" text-anchor="middle">15,0–15,2 V</text><text class="val verde" x="1116" y="152" text-anchor="middle">100 A · 1.500 W</text><rect class="caixa" x="1036" y="188" width="160" height="54" rx="9"/><text class="nome carga" x="1116" y="221" text-anchor="middle">cargas do ROV</text><text class="m" x="1116" y="274" text-anchor="middle">η ≈ 88,8 % (típ.)</text><text class="m" x="1116" y="294" text-anchor="middle">perdas ≈ 190 W</text></g></svg>`;

export function telaAbertura() {
  const tl = novaTela({
    nome: 'Abertura', tempo: '0:15', passos: 1, desloc: 0.14, tema: null, satur: 1.45, contraste: 0.45,
    notas: 'Na tela: um ROV (ilustrativo, genérico) pendurado pelo umbilical sobre o mar, ao amanhecer, com a nossa garrafa presa ao chassi; a energia desce pelo umbilical até a terminação no topo e segue por um cabo curto até a tampa de serviço. Fala: <i>Boa tarde. Somos a equipe do desafio D02. Nossa proposta é uma garrafa de alimentação que recebe 600 volts do umbilical e entrega 15 volts e 100 ampères para o ROV.</i> (clique: o ROV desce para o mar e aparecem os nomes da equipe.)',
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
  const S = 2.5, Y0 = 2.0, X0 = 2.55, GIRO = 0.55;
  const suporte = new THREE.Group(); suporte.position.set(X0, Y0, 0); tl.cena.add(suporte);
  let cabo = null, base = -1, rov = null;
  tl.montar = async (renderer) => {
    tl.cena.environment = oc.ambiente(renderer);
    const p = await pecaReal(['ROV-TUBE', 'ROV-FLG', 'ROV-CAP-', 'ROV-PEN', 'ROV-FST-CAP']);
    rov = criarROV(p, materialPulso);
    rov.grupo.scale.setScalar(S); rov.grupo.rotation.y = GIRO; suporte.add(rov.grupo);
    rov.grupo.updateMatrix();
    const ponta = rov.topo.clone().applyMatrix4(rov.grupo.matrix);
    base = rov.base * S;
    cabo = umbilical(ponta, V(0.6, 16, -2.5)); suporte.add(cabo);
  };
  // anéis na água quando a garrafa entra no mar
  const aneis = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 128), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 3; tl.cena.add(m); return m;
  });
  let mergulhou = false;
  function ondular() {
    aneis.forEach((m, k) => {
      gsap.killTweensOf([m.scale, m.material]);
      m.scale.setScalar(1.2); m.material.opacity = 0.5;
      gsap.to(m.scale, { x: 4.6, y: 4.6, z: 4.6, duration: D(3.2), delay: k * 0.45, ease: 'power2.out' });
      gsap.to(m.material, { opacity: 0, duration: D(2.8), delay: k * 0.4, ease: 'power1.in' });
    });
  }
  tl.vinheta = () => 0.22;
  tl.estado = (p, imediato) => {
    gsap.killTweensOf(suporte.position);
    if (p < 0) {
      mergulhou = false; suporte.position.y = Y0;
      aneis.forEach((m) => { gsap.killTweensOf([m.scale, m.material]); m.material.opacity = 0; });
      irCam(tl, V(0.0, 1.75, 9.6), V(X0 - 0.75, 1.95, 0), 0, true);   // o alvo fica à esquerda do ROV: ele aparece à direita do título
      return;
    }
    // o ROV desce para o mar; a câmera acompanha, devagar, até a linha d'água
    gsap.to(suporte.position, { y: -3.6, duration: D(6.5), ease: 'power2.inOut' });
    irCam(tl, V(0.2, 1.2, 9.0), V(X0 - 0.6, 0.7, 0), 6.5, imediato, 'power2.inOut');
  };
  tl.atualizar = (dt, t) => {
    oc.atualizar(t);
    suporte.rotation.z = Math.sin(t * 0.55) * 0.015;
    if (rov) { rov.grupo.rotation.y = GIRO + Math.sin(t * 0.21) * 0.05; rov.pulso.material.uniforms.uT.value = t * 1.6; }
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
