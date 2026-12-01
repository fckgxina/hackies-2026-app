/* Telas de explicação direta: 2 (o desafio, com a garrafa real), 3 (por que dois estágios: a garrafa inteira, um estágio
 * aceso de cada vez) e 6 (DCM: os seis módulos dividindo a corrente). Cada visual mostra a ideia do texto. */
import * as THREE from 'three';
import { texturaTexto } from './motor.js';
import { novaTela, irCam, olhar, V, D, coluna, fundoEstudio } from './comum.js';
import { garrafaCompartilhada, ambienteEstudio, pecaReal, garrafaAberta, VISTA_GERAL, BCMS, DCMS } from './garrafa.js';

const { gsap } = window;

export function rotulo3D(linhas, larg, alt, opcoes = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshBasicMaterial({
    map: texturaTexto(linhas, { w: 1024, h: Math.round(1024 * alt / larg), margem: 40, cor: '#ffffff', ...opcoes }), transparent: true, depthWrite: false }));
  m.renderOrder = 5;
  return m;
}
// ============================================================ 2. o desafio (garrafa real)
export function telaDesafio() {
  const tl = novaTela({
    nome: 'O desafio', tempo: '0:20', passos: 1, tema: 'escuro',
    notas: '<i>O guia pede uma conversão de cerca de 600 volts para 15 volts, com 1,5 quilowatt. (clique) Isso dá 100 ampères na saída.</i>',
    html: coluna('o desafio.', [
      { html: 'entra <b>≈ 600 V CC</b> pelo umbilical.', tag: 'guia oficial' },
      { d: 250, html: 'sai <b>15 V</b> — uma única tensão.', tag: 'guia oficial' },
      { p: 0, html: '1.500 W ÷ 15 V = <b>100 A</b> na saída.', tag: 'cálculo', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0f3346, 0x02090d, 0x6fc3ff, 0.32);
  tl.cena.add(new THREE.HemisphereLight(0xcfe8ff, 0x0a1218, 1.0));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.0); k1.position.set(-1, 2, 2); tl.cena.add(k1);
  let g = null;
  const pegar = async () => { g = await garrafaCompartilhada(); tl.cena.add(g.raiz); g.cortar(false); g.explodir(0); g.raiz.rotation.set(0, 0, 0); };
  tl.montar = async (renderer) => { tl.cena.environment = ambienteEstudio(renderer, { intensidade: 1 }); await pegar(); };
  tl.entrar = () => { pegar(); };
  tl.alcas = [{ alvo: () => g && g.caixaDe(g.malhas), rotulo: 'garrafa · Ø 112 × 400 mm · 1.500 W', de: -1, margem: 8 }];
  tl.estado = (p, imediato) => {
    // um movimento só, desde a entrada (o tópico da tampa saiu a pedido do usuário em 01/12/2026)
    if (p < 0) { irCam(tl, V(0.02, 0.16, 0.78), V(0.02, 0, 0), 0, true); irCam(tl, V(0.07, 0.15, 0.7), V(0.04, 0, 0), 7, false, 'sine.inOut'); }
  };
  tl.atualizar = (dt, t) => { if (g) g.raiz.rotation.y = Math.sin(t * 0.25) * 0.18; olhar(tl); };
  return tl;
}

// ============================================================ 3. por que dois estágios: a garrafa inteira, um estágio de cada vez
export function telaDoisEstagios() {
  const tl = novaTela({
    nome: 'Dois estágios', tempo: '0:30', passos: 2, cliques: [1], tema: 'escuro',
    notas: '<i>Baixar de 600 para 15 volts num conversor só é uma relação de 40 para 1, com 100 ampères e isolação ao mesmo tempo: é difícil e perde rendimento. (clique) Por isso separamos as funções. Primeiro, o BCM — os dois módulos em cima da placa: isola e reduz 16 vezes. (clique) Depois, os DCMs — os seis embaixo da placa: regulam os 15 volts e dividem a corrente.</i>',
    html: coluna('por que dois estágios?', [
      { html: 'baixar <b>40 : 1</b> num só conversor, com 100 A e isolação, é difícil e perde rendimento.', tag: 'análise da equipe' },
      { p: 0, html: '1º estágio · <b>BCM</b>: isola e reduz 16 vezes. 600 V → 37,5 V.', tag: 'datasheet Vicor', destaque: true },
      { p: 1, html: '2º estágio · <b>DCM</b>: regula os 15 V e divide os 100 A.', tag: 'datasheet Vicor', destaque: true },
    ]),
  });
  fundoEstudio(tl.cena, 0x0d1726, 0x020306, 0x2a78d6, 0.3);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.9));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(1, 3, 4); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.4); k2.position.set(-2, 2.5, -3); tl.cena.add(k2);
  const k3 = new THREE.DirectionalLight(0xffffff, 1.6); k3.position.set(0.5, -3, 2); tl.cena.add(k3);   // de baixo, para os DCMs
  // a garrafa inteira aberta: no início os dois estágios acesos; depois o BCM (visto de cima) e o DCM (visto de baixo)
  let g = null;
  const cBcm = new THREE.Vector3(), cDcm = new THREE.Vector3();
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 0.9 });
    g = await garrafaAberta(tl, renderer, [...BCMS, ...DCMS]);
    g.raiz.updateMatrixWorld(true);
    g.caixaCat(BCMS).getCenter(cBcm); g.caixaCat(DCMS).getCenter(cDcm);
  };
  let ultimo = -1;
  tl.estado = (p, imediato) => {
    g?.destacar(p < 0 ? [...BCMS, ...DCMS] : p === 0 ? BCMS : DCMS);
    const vBcm = () => irCam(tl, cBcm.clone().add(new THREE.Vector3(0.03, 0.17, 0.27)), cBcm, p < 0 ? 6 : 3.5, false, 'sine.inOut');
    if (p < 0) { irCam(tl, VISTA_GERAL.pos, VISTA_GERAL.alvo, 0, true); vBcm(); }   // um movimento só, desde a entrada
    else if (p === 0 && ultimo === 1) vBcm();                                          // voltou do DCM
    else if (p === 1) irCam(tl, cDcm.clone().add(new THREE.Vector3(0.02, -0.21, 0.44)), cDcm, 4, imediato, 'sine.inOut');
    ultimo = p;
  };
  tl.atualizar = () => olhar(tl);
  return tl;
}

// ============================================================ 6. DCM: a garrafa inteira, com os seis DCMs acesos
export function telaDCM() {
  // janela do barramento (adaptado de latex/proposta-d02/figuras/graf-janela.tex): o BCM divide por 16, e toda a faixa
  // de entrada dele (500–800 V) cai dentro da janela de entrada do DCM (16–50 V). Ponto de projeto: 600 V → 37,1 V
  // com 2 BCMs a ≈ 22 A (estimativa, REF-078). Eixos: V_HI 480–820 → x 40–310; barramento 10–56 V → y 112–12.
  const janela = `<svg class="grafico-reta grafico-janela compacto" viewBox="0 0 320 132" preserveAspectRatio="xMinYMid meet" aria-label="tensão do barramento em função da entrada: de 31,3 V com 500 V a 50 V com 800 V, sempre dentro da janela do DCM de 16 a 50 V; com 600 V, 37,1 V">
      <rect class="janela" x="40" y="25" width="270" height="74"/>
      <line class="eixo" x1="40" y1="25" x2="310" y2="25" stroke-dasharray="4 3"/><line class="eixo" x1="40" y1="99" x2="310" y2="99" stroke-dasharray="4 3"/>
      <line class="eixo" x1="55.9" y1="12" x2="55.9" y2="112" stroke-dasharray="1.5 3"/><line class="eixo" x1="294.1" y1="12" x2="294.1" y2="112" stroke-dasharray="1.5 3"/>
      <line class="eixo" x1="40" y1="112" x2="310" y2="112"/><line class="eixo" x1="40" y1="12" x2="40" y2="112"/>
      <path class="reta" d="M55.9 65.8 L294.1 25"/>
      <circle cx="135.3" cy="53.1" r="4.5"/>
      <text x="46" y="18">barramento = entrada ÷ 16</text>
      <text x="141" y="69">600 V → 37,1 V</text>
      <text x="166" y="93">janela do DCM</text>
      <text x="0" y="29">50 V</text><text x="0" y="103">16 V</text>
      <text x="40" y="127">500 V</text><text x="120" y="127">entrada do BCM</text><text x="276" y="127">800 V</text>
    </svg>`;
  const grafico = `<svg class="grafico-reta compacto" viewBox="0 0 320 150" preserveAspectRatio="xMinYMid meet" aria-label="reta de carga do DCM">
      <line class="eixo" x1="40" y1="120" x2="310" y2="120"/><line class="eixo" x1="40" y1="12" x2="40" y2="120"/>
      <path class="reta" d="M40 22 L300 110"/>
      <line class="eixo" x1="243" y1="120" x2="243" y2="91" stroke-dasharray="3 3"/>
      <circle cx="243" cy="91" r="4.5"/>
      <text x="44" y="16">15,79 V · vazio</text><text x="214" y="84">15,17 V</text><text x="226" y="138">16,7 A</text>
      <text x="282" y="138">21,4 A</text><text x="0" y="124">15 V</text>
    </svg>`;
  const tl = novaTela({
    nome: 'DCM', tempo: '0:35', passos: 2, cliques: [1], tema: 'escuro',
    notas: '<i>O DCM é quem regula: aceita de 16 a 50 volts e entrega 15 volts fixos. O gráfico mostra o barramento: o BCM divide a entrada por 16, então qualquer valor entre 500 e 800 volts cai dentro da janela do DCM; com 600 volts, são 37,1. Se os 600 volts oscilarem, o barramento muda, mas a saída não. São os seis módulos acesos embaixo da placa. (clique) Seis módulos dividem 100 ampères sem fio de comunicação: cada um abaixa um pouco a tensão quando a corrente sobe — é a reta de carga. Cada um fica com 16,7 ampères, 78 % do que aguenta. (clique) Se um falhar em aberto, os outros cinco ainda entregam 107 ampères.</i>',
    html: coluna('DCM: a regulação.', [
      { html: `aceita <b>16–50 V</b> e entrega <b>15 V fixos</b>: a variação da entrada não chega ao ROV.${janela}`, tag: 'datasheets Vicor · BCM K = 1/16 · DCM3623T50M17C2T00' },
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
    r.userData.txt = '16,7 A';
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
      r.position.set(c.x, b.min.y - 0.034, c.z + 0.03);   // abaixo do módulo (a câmera vê os DCMs de baixo)
    });
    caixa.getCenter(centro);
  };
  const mudar = (r, txt, cor) => { if (r.userData.txt === txt) return; r.userData.txt = txt; r.material.map.dispose(); r.material.map = valor(txt, cor); };
  tl.estado = (p, imediato) => {
    g?.destacar(p >= 1 ? DCMS.filter((c) => c !== 'dcm3') : DCMS, { vermelhas: p >= 1 ? ['dcm3'] : [] });
    rotulos.forEach((r, k) => {
      const [txt, cor] = p >= 1 ? (k === 2 ? ['falhou', '#ff8a7a'] : ['20,0 A', '#f5b301']) : ['16,7 A', '#ffffff'];
      const alvo = p >= 0 ? 1 : 0;
      gsap.killTweensOf([r.material, r.scale]);
      if (imediato || r.material.opacity < 0.05 || r.userData.txt === txt) {
        mudar(r, txt, cor); r.scale.x = 1;
        gsap.to(r.material, { opacity: alvo, duration: imediato ? 0 : D(0.7), delay: imediato ? 0 : k * 0.06 });
      } else {
        // o valor antigo é apagado e o novo é escrito no mesmo lugar
        gsap.timeline({ delay: k * 0.07 })
          .to(r.scale, { x: 0.04, duration: D(0.26), ease: 'power2.in' }, 0)
          .to(r.material, { opacity: 0, duration: D(0.26) }, 0)
          .add(() => mudar(r, txt, cor))
          .to(r.scale, { x: 1, duration: D(0.5), ease: 'saida' })
          .to(r.material, { opacity: alvo, duration: D(0.5) }, '<');
      }
    });
    if (p < 0) {
      irCam(tl, VISTA_GERAL.pos, VISTA_GERAL.alvo, 0, true);
      irCam(tl, centro.clone().add(new THREE.Vector3(0.02, -0.22, 0.46)), centro.clone().add(new THREE.Vector3(0, -0.004, 0)), 6, false, 'sine.inOut');
    }
  };
  tl.atualizar = () => { rotulos.forEach((r) => r.quaternion.copy(tl.camera.quaternion)); olhar(tl); };
  return tl;
}

