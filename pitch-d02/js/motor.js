/* Motor do pitch D02: cada tela é um mundo 3D próprio (THREE.Scene + câmera) com uma camada de texto em HTML.
 * Tudo é desenhado num alvo de render (MSAA) e composto na tela por um passe final que faz tom, vinheta, grão e a
 * transição entre telas (um "rasgo de papel" com borda clara). Passos (cliques) dentro da tela são idempotentes:
 * tela.estado(p) leva o mundo ao estado do passo p, para frente ou para trás. */
import * as THREE from 'three';

const { gsap } = window;
gsap.registerPlugin(window.CustomEase);
window.CustomEase.create('saida', '0.23, 1, 0.32, 1');
window.CustomEase.create('mover', '0.77, 0, 0.175, 1');

export const REDUZIR = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- textura de texto (placas, boias, cartões)
export function texturaTexto(linhas, { w = 1024, h = 512, fundo = null, cor = '#18181b', margem = 64, alinhar = 'left',
  sombra = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (fundo) { g.fillStyle = fundo; g.fillRect(0, 0, w, h); }
  let y = margem;
  for (const l of linhas) {
    const tam = l.tam || 48, peso = l.peso || 400, fam = l.mono ? '"Geist Mono", monospace' : '"Archivo Variable", "Archivo", sans-serif';
    g.font = `${peso} ${tam}px ${fam}`;
    g.fillStyle = l.cor || cor; g.textAlign = l.alinhar || alinhar; g.textBaseline = 'top';
    if (l.espaco) g.letterSpacing = l.espaco;
    if (sombra) { g.shadowColor = sombra; g.shadowBlur = 12; }
    const x = (l.alinhar || alinhar) === 'center' ? w / 2 : (l.alinhar || alinhar) === 'right' ? w - margem : margem;
    if (l.y !== undefined) y = l.y;
    g.fillText(l.texto, x, y);
    y += tam * (l.entre || 1.25);
    g.letterSpacing = '0px';
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- ruído GLSL compartilhado
export const GLSL_RUIDO = `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int k = 0; k < 5; k++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

// ---------------------------------------------------------------- motor
export function criarMotor({ canvas, camada, svgAlcas, hud, notas, aoProgresso }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const PR = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(PR);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = false;
  renderer.localClippingEnabled = true;

  const tam = new THREE.Vector2();
  const opRT = { type: THREE.HalfFloatType, samples: 4, colorSpace: THREE.LinearSRGBColorSpace };
  let rtA = new THREE.WebGLRenderTarget(4, 4, opRT), rtB = new THREE.WebGLRenderTarget(4, 4, opRT);

  // passe final: tom, vinheta, grão, transição
  const comp = new THREE.ShaderMaterial({
    uniforms: { tA: { value: null }, tB: { value: null }, uMix: { value: -1 }, uT: { value: 0 }, uRes: { value: new THREE.Vector2() },
      uSemente: { value: 0 }, uVinheta: { value: 0.28 }, uGrao: { value: 0.035 }, uSatur: { value: 1 }, uContraste: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `${GLSL_RUIDO}
      varying vec2 vUv; uniform sampler2D tA, tB; uniform float uMix, uT, uSemente, uVinheta, uGrao, uSatur, uContraste; uniform vec2 uRes;
      void main(){
        vec3 a = texture2D(tA, vUv).rgb;
        vec3 c = a;
        if (uMix >= 0.) {
          // rasgo: frente irregular que atravessa a tela na diagonal, com borda de papel clara e leve desfoque
          vec2 q = vUv * vec2(uRes.x / uRes.y, 1.);
          float frente = dot(vUv - .5, normalize(vec2(.82, .57))) + .5;
          float borda = (fbm(q * 3.1 + uSemente) - .5) * .34 + (vnoise(q * 38. + uSemente) - .5) * .03;
          float lim = uMix * 1.5 - .25;
          float d = (frente + borda) - lim;
          vec3 b = texture2D(tB, vUv).rgb;
          float m = smoothstep(.004, -.004, d);
          c = mix(a, b, m);
          float fibra = smoothstep(.045, .0, abs(d)) * (.55 + .45 * vnoise(q * 90.));
          c += vec3(1., .97, .92) * fibra * 1.6 * (1. - abs(uMix * 2. - 1.) * .4);
          c *= 1. - .25 * smoothstep(.0, .09, d) * smoothstep(.16, .0, d);
        }
        float vig = smoothstep(.95, .25, length((vUv - .5) * vec2(1.05, 1.)));
        c *= mix(1. - uVinheta, 1., vig);
        float g = hash12(vUv * uRes + fract(uT) * 913.7) - .5;
        c += g * uGrao * (c + .03);
        gl_FragColor = vec4(max(c, 0.), 1.);
        #include <tonemapping_fragment>
        // ajuste por tela depois do AgX (que tira saturação): só as telas de mar usam; nas outras fica neutro
        vec3 tm = clamp(gl_FragColor.rgb, 0., 1.);
        tm = mix(vec3(dot(tm, vec3(.2126, .7152, .0722))), tm, uSatur);
        tm = clamp(tm, 0., 1.);
        gl_FragColor.rgb = mix(tm, tm * tm * (3. - 2. * tm), uContraste);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), comp);
  const cenaComp = new THREE.Scene(); cenaComp.add(quad);
  const camComp = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const telas = [];
  let atual = -1, passo = -1, transicao = null;
  const relogio = new THREE.Clock();
  let t = 0;

  function redimensionar() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(tam);
    rtA.setSize(tam.x, tam.y); rtB.setSize(tam.x, tam.y);
    comp.uniforms.uRes.value.copy(tam);
    for (const tl of telas) {
      tl.camera.aspect = w / h;
      // área visual à direita: desloca o centro da projeção para não desenhar sob a coluna de texto
      if (tl.desloc) tl.camera.setViewOffset(w, h, -tl.desloc * w, 0, w, h); else tl.camera.clearViewOffset();
      tl.camera.updateProjectionMatrix(); tl.redimensionar?.(w, h);
    }
  }
  window.addEventListener('resize', redimensionar);

  function registrar(tela) {
    tela.dom = document.createElement('div');
    tela.dom.className = `tela${tela.tema ? ` tema-${tela.tema}` : ''}`; tela.dom.innerHTML = tela.html || ''; tela.dom.style.display = 'none';
    camada.appendChild(tela.dom);
    tela.alcas = tela.alcas || [];
    tela.navegar = { avancar: () => avancar(), voltar: () => voltar(), ir: (p) => irPasso(p) };   // para telas interativas que tratam o próprio clique
    telas.push(tela);
  }

  // ---------------------------------------------------------------- texto por passo (data-p, data-ate, data-d)
  // itens que entram no mesmo passo aparecem um de cada vez, no ritmo da tela (o título vem junto com o primeiro)
  function aplicarTexto(tela, p, entrando) {
    const ritmo = (tela.ritmo ?? RITMO) * 1000;
    let k = 0;
    tela.dom.querySelectorAll('.t').forEach((el) => {
      const de = Number(el.dataset.p ?? -1), ate = el.dataset.ate !== undefined ? Number(el.dataset.ate) : 1e9;
      const ligado = p >= de && p <= ate;
      if (ligado && !el.classList.contains('on')) {
        const vez = el.classList.contains('titulo') ? 0 : k++;
        const atraso = Number(el.dataset.d || 0) + (entrando ? 350 : 0) + vez * ritmo;
        el.classList.remove('sai'); el.style.transitionDelay = `${atraso}ms`; el.dataset.alvo = '1';
        setTimeout(() => { if (el.dataset.alvo === '1') el.classList.add('on'); }, 16);   // só liga se o passo ainda pedir
      } else if (!ligado) {
        el.dataset.alvo = '0'; if (!el.classList.contains('on')) return;
        el.style.transitionDelay = '0ms'; el.classList.remove('on'); el.classList.add('sai');
      }
    });
  }

  // ---------------------------------------------------------------- alças de seleção
  const NS = 'http://www.w3.org/2000/svg';
  const caixa3 = new THREE.Box3(), v3 = new THREE.Vector3();
  function retTela(alvo, camera) {
    if (typeof alvo === 'function') {
      const r = alvo();
      if (!r) return null;
      if (r.isBox3) caixa3.copy(r); else if (r.isObject3D) caixa3.setFromObject(r); else return r;
    } else { caixa3.setFromObject(alvo); }
    if (caixa3.isEmpty()) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const w = window.innerWidth, h = window.innerHeight;
    for (let k = 0; k < 8; k++) {
      v3.set(k & 1 ? caixa3.max.x : caixa3.min.x, k & 2 ? caixa3.max.y : caixa3.min.y, k & 4 ? caixa3.max.z : caixa3.min.z);
      v3.project(camera);
      if (v3.z > 1) return null;
      const x = (v3.x * .5 + .5) * w, y = (-v3.y * .5 + .5) * h;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  const alcasDom = new Map();
  // desligadas a pedido do usuário (30/11): a borda e o nome da peça poluíam a apresentação
  const MOSTRAR_ALCAS = false;
  function desenharAlcas(tela) {
    const vivas = new Set();
    if (tela) for (const a of tela.alcas) {
      const ligado = passo >= (a.de ?? -1) && passo <= (a.ate ?? 1e9) && (!a.quando || a.quando());
      let g = alcasDom.get(a);
      if (!g) {
        g = document.createElementNS(NS, 'g'); g.style.opacity = 0;
        g.innerHTML = `<rect class="caixa"/>${'<rect class="alca" width="9" height="9" rx="1.5"/>'.repeat(8)}`
          + '<line class="caixa" /><circle class="alca" r="5"/><rect class="rotfundo" height="18" rx="2"/><text class="rot"></text>';
        svgAlcas.appendChild(g); alcasDom.set(a, g);
      }
      if (!ligado) { g.style.opacity = 0; continue; }
      const r = retTela(a.alvo, tela.camera);
      if (!r) { g.style.opacity = 0; continue; }
      const m = a.margem ?? 10;
      const x = r.x - m, y = r.y - m, w = r.w + 2 * m, h = r.h + 2 * m;
      vivas.add(a);
      g.style.opacity = 1;
      const [box, ...rest] = g.children;
      box.setAttribute('x', x); box.setAttribute('y', y); box.setAttribute('width', Math.max(w, 1)); box.setAttribute('height', Math.max(h, 1));
      const pts = [[0, 0], [.5, 0], [1, 0], [1, .5], [1, 1], [.5, 1], [0, 1], [0, .5]];
      for (let k = 0; k < 8; k++) { rest[k].setAttribute('x', x + pts[k][0] * w - 4.5); rest[k].setAttribute('y', y + pts[k][1] * h - 4.5); }
      const linha = rest[8], circ = rest[9], fundo = rest[10], txt = rest[11];
      linha.setAttribute('x1', x + w / 2); linha.setAttribute('x2', x + w / 2); linha.setAttribute('y1', y); linha.setAttribute('y2', y - 22);
      circ.setAttribute('cx', x + w / 2); circ.setAttribute('cy', y - 26);
      txt.textContent = a.rotulo || '';
      txt.setAttribute('x', x + 6); txt.setAttribute('y', y + h + 22);
      fundo.setAttribute('x', x); fundo.setAttribute('y', y + h + 8);
      fundo.setAttribute('width', a.rotulo ? a.rotulo.length * 7.2 + 12 : 0);
    }
    for (const [a, g] of alcasDom) if (!vivas.has(a)) g.style.opacity = 0;
  }

  // ---------------------------------------------------------------- navegação
  function mostrar(i, imediato = false) {
    if (i < 0 || i >= telas.length || i === atual) return;
    const ant = atual >= 0 ? telas[atual] : null;
    const nova = telas[i];
    if (transicao) { transicao.kill(); finalizarTransicao(); }
    nova.dom.style.display = '';
    nova.entrar?.();
    passo = -1;
    nova.estado?.(-1, true);
    aplicarTexto(nova, -1, true);
    if (ant) {
      ant.dom.querySelectorAll('.t.on').forEach((el) => { el.style.transitionDelay = '0ms'; el.classList.remove('on'); el.classList.add('sai'); });
      const de = ant;
      comp.uniforms.uSemente.value = Math.random() * 100;
      const estado = { m: 0 };
      transicao = gsap.to(estado, { m: 1, duration: imediato || REDUZIR ? 0.01 : 1.35, ease: 'mover',
        onUpdate: () => { comp.uniforms.uMix.value = estado.m; },
        onComplete: finalizarTransicao });
      transicao.de = de;
    }
    atual = i;
    hud.querySelector('#hud-cena').textContent = `[ ${String(i + 1).padStart(2, '0')} / ${telas.length} ]`;
    hud.querySelector('#hud-nome').textContent = nova.nome.toUpperCase();
    atualizarNotas();
    agendar(true);
  }
  function finalizarTransicao() {
    if (!transicao) return;
    const de = transicao.de;
    transicao = null;
    comp.uniforms.uMix.value = -1;
    if (de && de !== telas[atual]) { de.dom.style.display = 'none'; de.sair?.(); }
  }
  // Passos automáticos (pedido do usuário): dentro de uma tela, o que vinha por clique aparece sozinho a cada `ritmo`
  // segundos (padrão 0,8, em cascata; o primeiro espera o fim da transição). O clique, as setas e o passador só trocam de tela. A tela interativa (garrafa aberta)
  // continua passo a passo no clique: cada clique vai para a próxima peça.
  const RITMO = 0.8;   // cascata natural: cada item entra logo depois de o anterior aparecer
  let autoT = null;
  function passoSeguinte() {
    const tl = telas[atual];
    if (!tl || passo >= (tl.passos || 0) - 1) return false;
    passo++; tl.estado?.(passo, false); aplicarTexto(tl, passo, false); atualizarNotas();
    return true;
  }
  // passos que TROCAM o assunto na mesma tela (ex.: do BCM para o DCM) esperam o clique: `cliques` lista esses passos
  const pedeClique = (tl, p) => (tl.cliques || []).includes(p);
  function agendar(primeiro = false) {
    clearTimeout(autoT); autoT = null;
    const tl = telas[atual];
    if (!tl || tl.interativa || passo >= (tl.passos || 0) - 1 || pedeClique(tl, passo + 1)) return;
    // o passo seguinte espera o último item deste passo aparecer
    const itens = [...tl.dom.querySelectorAll('.t:not(.titulo)')].filter((el) => Number(el.dataset.p ?? -1) === passo).length;
    // `espera` da tela: tempo mínimo (s) antes de um passo, para uma animação longa terminar sem pedir clique
    const minimo = (tl.espera && tl.espera[passo + 1]) || 0;
    // na hora de disparar, confere de novo: se o passo seguinte pede clique (o passo pode ter mudado), não avança
    autoT = setTimeout(() => { const t2 = telas[atual]; if (t2 === tl && !pedeClique(tl, passo + 1) && passoSeguinte()) agendar(); }, Math.max(minimo, (tl.ritmo ?? RITMO) * Math.max(1, itens) + (primeiro ? 0.8 : 0)) * 1000);
  }
  function avancar() {
    const tl = telas[atual];
    if (!tl) return;   // clique durante o carregamento
    if (tl.interativa && passo < (tl.passos || 0) - 1) { passoSeguinte(); return; }
    // se ainda há uma troca de assunto nesta tela, o clique faz a troca (mostrando antes o que faltava aparecer)
    const prox = (tl.cliques || []).find((c) => c > passo);
    if (prox !== undefined) { clearTimeout(autoT); while (passo < prox && passoSeguinte()); agendar(); return; }
    mostrar(atual + 1);
  }
  function voltar() {
    const tl = telas[atual];
    if (!tl) return;
    if (tl.interativa && passo > -1) { passo--; tl.estado?.(passo, false); aplicarTexto(tl, passo, false); atualizarNotas(); return; }
    // desfaz a última troca de assunto (ex.: volta do DCM para o BCM); sem troca a desfazer, volta uma tela
    const ant = [...(tl.cliques || [])].reverse().find((c) => c <= passo);
    if (ant !== undefined) { clearTimeout(autoT); passo = ant - 1; tl.estado?.(passo, false); aplicarTexto(tl, passo, false); atualizarNotas(); return; }
    if (atual > 0) mostrar(atual - 1);
  }
  // a tela interativa já mostrou o passo p por conta própria (clique numa peça): só acerta o passo, o texto e as notas
  function irPasso(p) {
    const tl = telas[atual];
    if (!tl) return;
    passo = Math.max(-1, Math.min(p, (tl.passos || 0) - 1));
    aplicarTexto(tl, passo, false); atualizarNotas();
  }
  function recomecar() { const i = atual; atual = -1; telas[i].dom.style.display = 'none'; mostrar(i, true); }

  function atualizarNotas() {
    const tl = telas[atual];
    if (!tl) return;
    // nas telas automáticas, o "(clique)" das notas marca o passo que aparece sozinho
    let k = -1;
    const txt = tl.interativa ? (tl.notas || '') : (tl.notas || '')
      .replace(/\(clique\)/g, () => { k++; return pedeClique(tl, k) ? '<b>(clique: troca)</b>' : '<b>(sozinho)</b>'; })
      .replaceAll('(clique:', '<b>(sozinho:</b>');
    notas.innerHTML = `<h4>${String(atual + 1).padStart(2, '0')} · ${tl.nome.toUpperCase()} · ${tl.tempo || ''} · passo ${passo + 2}/${(tl.passos || 0) + 1}</h4>${txt}`;
  }

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const k = ev.key;
    if (k === 'ArrowRight' || k === ' ' || k === 'PageDown' || k === 'Enter') { ev.preventDefault(); avancar(); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { ev.preventDefault(); voltar(); }
    else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }); }
    else if (k === 'n' || k === 'N') { notas.hidden = !notas.hidden; }
    else if (k === 'r' || k === 'R') recomecar();
    else if (/^[0-9]$/.test(k)) mostrar(k === '0' ? 9 : Number(k) - 1);
    else if (k === '-') mostrar(10); else if (k === '=') mostrar(11);
  });
  // clique: metade esquerda da tela volta, metade direita avança (o botão direito do mouse também volta)
  window.addEventListener('pointerdown', (ev) => {
    if (telas[atual]?.interativa) return;   // tela interativa: o mouse gira e escolhe peças; navega-se pelo teclado
    if (ev.button === 2) { voltar(); return; }
    if (ev.button !== 0) return;
    if (ev.clientX < window.innerWidth / 2) voltar(); else avancar();
  });
  window.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // ---------------------------------------------------------------- laço
  // "respiração" da câmera: um deslocamento pequeno e lento, aplicado só na hora de desenhar (a posição animada não
  // muda), para nenhuma tela ficar parada. A tela interativa fica de fora (quem move a câmera é o apresentador).
  const vResp = new THREE.Vector3();
  function desenhar(tela, alvo, dt) {
    tela.atualizar?.(dt, t, passo);
    renderer.setRenderTarget(alvo);
    const cam = tela.camera, a = tela.alvo;
    const respira = !tela.interativa && !tela.parada && a && !REDUZIR;   // parada: câmera fixa (tela Por dentro)
    if (respira) {
      const d = Math.min(cam.position.distanceTo(a), 3) * 0.014;
      vResp.set(Math.sin(t * 0.23) * d, Math.sin(t * 0.17 + 1.3) * d * 0.6, Math.cos(t * 0.19) * d * 0.5);
      cam.position.add(vResp); cam.lookAt(a);
    }
    renderer.render(tela.cena, cam);
    if (respira) { cam.position.sub(vResp); cam.lookAt(a); }
  }
  function laco() {
    requestAnimationFrame(laco);
    quadro(Math.min(relogio.getDelta(), 0.05));
  }
  // um quadro (também usado por script para conferir telas com o navegador em segundo plano)
  function quadro(dt) {
    t += dt;
    const tl = telas[atual];
    if (!tl) return;
    if (transicao) {
      desenhar(transicao.de, rtA, dt);
      desenhar(tl, rtB, dt);
      comp.uniforms.tA.value = rtA.texture; comp.uniforms.tB.value = rtB.texture;
    } else {
      desenhar(tl, rtA, dt);
      comp.uniforms.tA.value = rtA.texture;
    }
    comp.uniforms.uT.value = t;
    comp.uniforms.uVinheta.value = tl.vinheta ? tl.vinheta() : 0.28;
    comp.uniforms.uGrao.value = tl.grao ? tl.grao() : 0.035;
    comp.uniforms.uSatur.value = tl.satur ?? 1; comp.uniforms.uContraste.value = tl.contraste ?? 0;
    renderer.setRenderTarget(null);
    renderer.render(cenaComp, camComp);
    if (MOSTRAR_ALCAS) desenharAlcas(tl);
  }

  // ---------------------------------------------------------------- preparo: compila tudo antes da primeira tela
  async function preparar() {
    redimensionar();
    for (let k = 0; k < telas.length; k++) {
      const tl = telas[k];
      aoProgresso?.(k / telas.length, tl.nome);
      await tl.montar?.(renderer);
      await renderer.compileAsync(tl.cena, tl.camera);
      tl.estado?.(-1, true);
      tl.atualizar?.(0.016, 0, -1);
      renderer.setRenderTarget(rtB); renderer.render(tl.cena, tl.camera);
      await new Promise((ok) => setTimeout(ok, 0));
    }
    await renderer.compileAsync(cenaComp, camComp);
    comp.uniforms.uMix.value = 0.5; comp.uniforms.tA.value = rtA.texture; comp.uniforms.tB.value = rtB.texture;
    renderer.setRenderTarget(null); renderer.render(cenaComp, camComp);
    comp.uniforms.uMix.value = -1;
    aoProgresso?.(1, '');
  }

  // simula `seg` segundos de apresentação (GSAP + quadros), para conferência por script
  async function simular(seg, fps = 30) {
    const n = Math.round(seg * fps);
    let tg = Math.max(gsap.ticker.time, simular.tg || 0);
    for (let k = 0; k < n; k++) {
      tg += 1 / fps;
      gsap.updateRoot(tg);
      quadro(1 / fps);
      if (k % 10 === 0) await new Promise((ok) => setTimeout(ok, 0));
    }
    simular.tg = tg;
  }
  return { THREE, renderer, registrar, preparar, mostrar, avancar, voltar, passoSeguinte, laco, quadro, simular, telas,
    get atual() { return atual; }, get passo() { return passo; }, get t() { return t; } };
}
