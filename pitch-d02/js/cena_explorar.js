/* Penúltima tela: a garrafa inteira aberta para explorar ao vivo. Arrastar gira e a roda aproxima; clicar numa peça
 * acende só ela e a coluna diz o que ela é e o que faz. Clicar fora da garrafa navega como nas outras telas
 * (direita avança, esquerda volta), o botão direito volta, e as setas e o passador continuam funcionando. As descrições vêm dos dados do modelo (rovbottle/config/dados_tecnicos.py,
 * montagem/detalhe_e11.py) e das decisões DEC-002 a DEC-008; o que é ilustrativo no modelo está dito como tal. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { novaTela, V, D, fundoEstudio } from './comum.js';
import { ambienteEstudio, garrafaAberta, VISTA_GERAL } from './garrafa.js';

const { gsap } = window;

const BCM = { nome: 'BCM · Vicor BCM4414VH0E5035T02', e: 'conversor de barramento: um "transformador de CC" de relação fixa 1/16.',
  faz: 'recebe os 600 V e entrega 37,5 V, isolando a alta tensão (4.300 V). São 2 em paralelo; cada um aguenta 35 A e trabalha com ≈ 22 A.',
  tag: 'datasheet do BCM, pp. 5–6 · DEC-006' };
const DCM = { nome: 'DCM · Vicor DCM3623T50M17C2T00', e: 'conversor CC-CC regulado, de 320 W.',
  faz: 'aceita de 16 a 50 V e entrega 15 V fixos. São 6 em paralelo dividindo os 100 A pela reta de carga: 16,7 A cada (aguentam 21,4 A).',
  tag: 'datasheet do DCM, p. 7 · DEC-006' };
const INFO = {
  bcm1: BCM, bcm2: BCM,
  dcm1: DCM, dcm2: DCM, dcm3: DCM, dcm4: DCM, dcm5: DCM, dcm6: DCM,
  bus: { nome: 'barramento de 37,5 V', e: 'duas barras de cobre e um bloco com capacitor.',
    faz: 'leva os 44 A da saída dos 2 BCMs à entrada dos 6 DCMs. O fabricante limita a capacitância aqui a 470 µF; o projeto fica em ≈ 364 µF.',
    tag: 'datasheet do BCM, p. 7 · cálculo' },
  filtro: { nome: 'placa dos DCMs: filtros e proteção', e: 'a placa sob os DCMs com os componentes de cada ramo (leiaute ilustrativo).',
    faz: 'na entrada de cada DCM, filtro de 2,2 µH com amortecimento série e fusível; na saída, 2 × 1.500 µF por DCM.',
    tag: 'guia de projeto do DCM · CALC-006 · DEC-002' },
  entrada: { nome: 'bloco de entrada de 600 V', e: 'terminais, fusível e capacitor de alta tensão de cada BCM.',
    faz: 'recebe os 600 V do conector e distribui para os 2 BCMs, protegendo cada um com um fusível de alta tensão.',
    tag: 'DEC-003 · DEC-008 (valor do fusível provisório)' },
  supervisao: { nome: 'bloco de supervisão', e: 'a placa que vai acompanhar o funcionamento dos módulos (ilustrativa no modelo).',
    faz: 'previsto para ler a telemetria dos BCMs (PMBus) e comandar os DCMs. O circuito e o firmware são trabalho futuro.',
    tag: 'hipótese da equipe · ilustrativo' },
  saida: { nome: 'saída de 100 A', e: 'duas barras de cobre de 20 × 3 mm, em pé: + e retorno.',
    faz: 'levam os 15 V e 100 A dos DCMs até os conectores de saída na tampa de serviço.', tag: 'DEC-004' },
  placa: { nome: 'placa fria', e: 'placa de alumínio onde os módulos são fixados, com mantas térmicas entre eles e a placa.',
    faz: 'tira o calor dos BCMs (em cima) e dos DCMs (embaixo) e o leva para o tubo.', tag: 'datasheet do BCM, p. 42 · CALC-007' },
  abas: { nome: 'abas térmicas', e: 'abas nas laterais da placa fria, encostadas no tubo.',
    faz: 'levam o calor da placa para o tubo de alumínio, que troca calor com o mar. Pela estimativa, o BCM fica perto de 48 °C (limite 70).',
    tag: 'DEC-007 · estimativa por rede térmica' },
  tubo: { nome: 'tubo de alumínio · Blue Robotics 4″', e: 'o corpo estanque da garrafa: Ø 112 mm por fora, 400 mm de comprimento.',
    faz: 'protege a eletrônica da água e troca com o mar o calor que vem das abas.', tag: 'Blue Robotics, tubo BR-106279-400' },
  tampa: { nome: 'tampa de serviço · 20 mm', e: 'a única abertura da garrafa, mais grossa que a tampa comum.',
    faz: 'concentra tudo o que entra e sai: 600 V, +15 V, retorno, sinais e a válvula, em furos roscados.', tag: 'DEC-005' },
  tampacega: { nome: 'tampa cega · Blue Robotics BR-102993-999', e: 'tampa sem furos na outra ponta.',
    faz: 'fecha a garrafa; a manutenção é toda pela tampa de serviço.', tag: 'DEC-005' },
  pen1: { nome: 'conector de entrada · SubConn BH2M', e: 'conector submarino de 2 contatos, roscado na tampa de serviço.',
    faz: 'recebe os 600 V do umbilical.', tag: 'MacArtney, catálogo SubConn · DEC-005' },
  pen2: { nome: 'conector de saída · SubConn BH1M', e: 'conector submarino de potência, de 1 contato (são dois: +15 V e retorno).',
    faz: 'leva os 15 V e 100 A para o ROV.', tag: 'MacArtney, catálogo SubConn · DEC-005' },
  pen4: { nome: 'conector de sinais · SubConn MCBH8M', e: 'conector submarino micro, de 8 contatos.',
    faz: 'passa os sinais entre a garrafa e o ROV.', tag: 'MacArtney, catálogo SubConn · DEC-005' },
  pen5: { nome: 'válvula de alívio · Blue Robotics BR-100804', e: 'válvula na tampa de serviço.',
    faz: 'alivia a pressão interna da garrafa.', tag: 'Blue Robotics, válvula BR-100804' },
  treno: { nome: 'trenó', e: 'a estrutura interna que sustenta a placa fria e os blocos.',
    faz: 'segura o conjunto no lugar dentro do tubo.', tag: 'modelo 3D (etapa E13)' },
};
INFO.pen3 = INFO.pen2;
const CONTEINERES = ['tubo', 'tampa', 'tampacega', 'geral'];   // só são escolhidos se o clique não acertar nada dentro
// sequência guiada, pelo caminho da energia: cada clique (ou →, ou o passador) vai para a próxima peça;
// clicar numa peça abre aquela peça, e a sequência continua a partir dela. `de` = de onde olhar (os DCMs, por baixo da placa)
const SEQUENCIA = [{ cats: ['pen1'] }, { cats: ['entrada'] }, { cats: ['bcm1', 'bcm2'] }, { cats: ['bus'] },
  { cats: ['dcm1', 'dcm2', 'dcm3', 'dcm4', 'dcm5', 'dcm6'], de: new THREE.Vector3(0.05, -0.45, 0.89) }, { cats: ['filtro'], de: new THREE.Vector3(0.05, -0.5, 0.86) },
  // começa no conector de entrada e termina na tampa de serviço e nos conectores de saída (pedido do usuário, 01/12/2026)
  { cats: ['supervisao'] }, { cats: ['placa'] }, { cats: ['abas'] }, { cats: ['saida'] }, { cats: ['tampa'] }, { cats: ['pen2', 'pen3'] }];
const passoDe = (cat) => SEQUENCIA.findIndex((s) => s.cats.includes(cat));
// depois da última peça, um passo a mais: a vista geral, livre (pedido do usuário, 01/12/2026). Aí o apresentador gira,
// aproxima e clica numa peça para focar e explicar; clicar fora da peça volta para a vista geral.
const FIM = SEQUENCIA.length;

export function telaExplorar() {
  const tl = novaTela({
    tema: 'escuro', nome: 'Explore a garrafa', tempo: 'livre', passos: SEQUENCIA.length + 1, interativa: true,
    notas: 'Tela livre. Cada clique (ou →, ou o passador) vai para a próxima peça, pelo caminho da energia: conector de entrada, bloco de entrada, BCMs, barramento, DCMs, placa dos filtros, supervisão, placa fria, abas, saída de 100 A, tampa de serviço e conectores de saída. Duplo clique numa peça abre aquela peça; a sequência continua dela. Depois da tampa, o clique volta para a vista geral da garrafa, livre: arraste para girar, use a roda para aproximar e clique numa peça para focar nela e ver a explicação; clique fora da peça volta para a vista geral; na vista geral, clique fora da garrafa (metade direita, ou →) vai para as perguntas. Esquerda ou botão direito volta.',
    // título só na entrada; some enquanto as 12 peças são mostradas; no fim, a vista livre ganha "explore a garrafa."
    // (pedido do usuário, 01/12/2026). Os títulos se recolhem (classe titulo-dobra) para o painel subir sem salto.
    html: `<div class="coluna"><div class="t titulo titulo-dobra" data-p="-1" data-ate="-1">a garrafa, aberta.</div>
      <div class="t titulo titulo-dobra" data-p="${SEQUENCIA.length}">explore a garrafa.</div>
      <div class="t item destaque" data-p="-1" id="explorar-info" style="display:none"></div></div>`,
  });
  fundoEstudio(tl.cena, 0x0e1626, 0x04060a, 0x2a78d6, 0.35);
  tl.cena.add(new THREE.HemisphereLight(0xcfe0ff, 0x0a0f18, 0.9));
  const k1 = new THREE.DirectionalLight(0xffffff, 2.2); k1.position.set(0.5, 3, 4); tl.cena.add(k1);
  const k2 = new THREE.DirectionalLight(0x9cc6ff, 1.2); k2.position.set(-2, 2, -3); tl.cena.add(k2);
  let g = null, controles = null, todas = [];
  const info = () => tl.dom?.querySelector('#explorar-info');
  // painel da peça: posição na sequência, nome em destaque, modelo, "o que é", "o que faz" e a fonte.
  // Ao trocar de peça, as linhas antigas sobem e somem uma a uma; as novas entram em cascata, saindo do desfoque.
  const painel = (i, k) => {
    const [nome, ...resto] = i.nome.split(' · ');
    const pos = k >= 0 ? `${String(k + 1).padStart(2, '0')} / ${SEQUENCIA.length}` : 'peça escolhida';
    return `<div class="peca"><div class="linha peca-pos">[ ${pos} ]</div><div class="linha peca-nome">${nome}</div>`
      + (resto.length ? `<div class="linha peca-modelo">${resto.join(' · ')}</div>` : '')
      + `<div class="linha peca-rotulo">o que é</div><div class="linha peca-texto">${i.e}</div>`
      + `<div class="linha peca-rotulo">o que faz</div><div class="linha peca-texto">${i.faz}</div>`
      + `<div class="linha tag">[ ${i.tag} ]</div></div>`;
  };
  let trocaT = null, htmlAtual = '';
  const mostrarInfo = (cat, k = -1) => {
    const el = info(); if (!el) return;
    const i = cat && INFO[cat];
    const html = i ? painel(i, k) : '';
    if (html === htmlAtual) return;
    htmlAtual = html;
    clearTimeout(trocaT);
    const velhas = [...el.querySelectorAll('.linha')];
    velhas.forEach((l, n) => { l.style.transitionDelay = `${n * 28}ms`; l.classList.remove('on'); l.classList.add('sai'); });
    trocaT = setTimeout(() => {
      el.innerHTML = html; el.style.display = html ? '' : 'none';
      trocaT = setTimeout(() => el.querySelectorAll('.linha').forEach((l, n) => { l.style.transitionDelay = `${n * 95}ms`; l.classList.add('on'); }), 30);
    }, velhas.length ? 300 : 0);
  };
  // aproxima a câmera da peça escolhida, mantendo o ângulo de onde o apresentador está olhando (ou o ângulo `de` da sequência)
  const focar = (caixa, de = null) => {
    if (!controles || caixa.isEmpty()) return;
    const c = caixa.getCenter(new THREE.Vector3()), tam = caixa.getSize(new THREE.Vector3()).length();
    const dir = de ? de.clone().normalize() : tl.camera.position.clone().sub(controles.target).normalize();
    const dist = THREE.MathUtils.clamp(tam * 1.5 + 0.08, controles.minDistance, controles.maxDistance);
    const pos = c.clone().add(dir.multiplyScalar(dist));
    gsap.to(controles.target, { x: c.x, y: c.y, z: c.z, duration: D(2.0), ease: 'sine.inOut', overwrite: 'auto' });
    gsap.to(tl.camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: D(2.0), ease: 'sine.inOut', overwrite: 'auto' });
  };
  const mostrarGrupo = (grupo, de = null, k = -1) => {
    if (!g) return;
    g.destacar(grupo);
    focar(g.caixaCat(grupo), de);
    mostrarInfo(grupo[0], k);
  };
  let passoAtual = -1, focada = null;
  const grupoDe = (cat) => (cat === 'pen2' || cat === 'pen3' ? ['pen2', 'pen3'] : [cat]);
  const escolher = (cat) => {
    if (!g) return;
    if (cat && INFO[cat]) {
      const k = passoDe(cat);
      mostrarGrupo(grupoDe(cat), null, k);
      if (k >= 0) tl.navegar?.ir(k);   // a sequência continua a partir desta peça
    } else { g.destacar(todas); mostrarInfo(null); }
  };
  // vista geral: a garrafa inteira, tudo aceso, sem painel
  const vistaGeral = (imediato) => {
    focada = null;
    gsap.killTweensOf([tl.camera.position, controles?.target].filter(Boolean));
    if (imediato || !controles) {
      tl.camera.position.copy(VISTA_GERAL.pos); tl.alvo.copy(VISTA_GERAL.alvo);
      if (controles) { controles.target.copy(VISTA_GERAL.alvo); controles.update(); }
      tl.camera.lookAt(tl.alvo);
    } else {
      const a = VISTA_GERAL.alvo, q = VISTA_GERAL.pos;
      gsap.to(controles.target, { x: a.x, y: a.y, z: a.z, duration: D(2.4), ease: 'sine.inOut' });
      gsap.to(tl.camera.position, { x: q.x, y: q.y, z: q.z, duration: D(2.4), ease: 'sine.inOut' });
    }
    if (g) { g.destacar(todas); mostrarInfo(null); }
  };
  tl.montar = async (renderer) => {
    tl.cena.environment = ambienteEstudio(renderer, { intensidade: 1 });
    g = await garrafaAberta(tl, renderer, null);
    todas = g.categorias().filter((c) => !CONTEINERES.includes(c));
    g.destacar(todas);
    const canvas = renderer.domElement;
    controles = new OrbitControls(tl.camera, canvas);
    controles.enableDamping = true; controles.dampingFactor = 0.08;
    controles.minDistance = 0.12; controles.maxDistance = 1.6;
    controles.enablePan = false;   // o botão direito fica para voltar, como nas outras telas
    controles.target.copy(VISTA_GERAL.alvo);
    controles.enabled = false;
    // clique sem arrastar: na garrafa, escolhe a peça; fora dela, navega como nas outras telas
    // (metade direita avança, metade esquerda volta); o botão direito volta. Arrastar só gira.
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let ini = null;
    canvas.addEventListener('pointerdown', (ev) => { if (controles.enabled) ini = { x: ev.clientX, y: ev.clientY, t: performance.now(), b: ev.button }; });
    // um clique: próxima peça (na metade esquerda, a anterior); duplo clique numa peça: abre aquela peça.
    // Com a câmera perto, quase todo ponto da tela tem alguma peça atrás; o duplo clique tira a ambiguidade.
    let ultimo = 0, adiado = null;
    const acertar = (ev) => {
      ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, tl.camera);
      const hits = ray.intersectObjects(g.malhas, false);
      return { dentro: hits.find((h) => !CONTEINERES.includes(h.object.userData.cat) && INFO[h.object.userData.cat]), algo: hits.length > 0 };
    };
    const pecaNoPonto = (ev) => { const { dentro } = acertar(ev); if (dentro) escolher(dentro.object.userData.cat); };
    // modo livre (vista geral, depois da sequência): um clique numa peça foca e explica; fora da peça, volta à vista
    // geral; na vista geral, fora da garrafa, navega como nas outras telas. No tubo transparente sem peça, não faz nada.
    const cliqueLivre = (ev) => {
      const { dentro, algo } = acertar(ev);
      if (dentro) { const cat = dentro.object.userData.cat; focada = cat; mostrarGrupo(grupoDe(cat), null, -1); return; }
      if (focada) { vistaGeral(false); return; }
      if (!algo) { if (ev.clientX < innerWidth / 2) tl.navegar?.voltar(); else tl.navegar?.avancar(); }
    };
    canvas.addEventListener('pointerup', (ev) => {
      if (!controles.enabled || !ini || ev.button !== ini.b) return;
      const arrastou = Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) > 6 || performance.now() - ini.t > 450;
      ini = null;
      if (arrastou) return;
      if (ev.button === 2) { tl.navegar?.voltar(); return; }
      if (ev.button !== 0) return;
      if (passoAtual === FIM) { cliqueLivre(ev); return; }
      const agora = performance.now();
      if (adiado && agora - ultimo < 320) { clearTimeout(adiado); adiado = null; pecaNoPonto(ev); return; }
      ultimo = agora;
      const esquerda = ev.clientX < innerWidth / 2;
      clearTimeout(adiado);
      adiado = setTimeout(() => { adiado = null; if (esquerda) tl.navegar?.voltar(); else tl.navegar?.avancar(); }, 320);
    });
  };
  tl.estado = (p, imediato) => {
    passoAtual = p;
    if (p >= 0 && p < FIM) { focada = null; const s = SEQUENCIA[p]; mostrarGrupo(s.cats, s.de || null, p); return; }
    vistaGeral(imediato);   // na entrada e depois da última peça
  };
  tl.entrar = () => { if (controles) controles.enabled = true; mostrarInfo(null); };
  tl.sair = () => { if (controles) controles.enabled = false; };
  tl.atualizar = () => { if (controles?.enabled) controles.update(); else tl.camera.lookAt(tl.alvo); };
  return tl;
}
