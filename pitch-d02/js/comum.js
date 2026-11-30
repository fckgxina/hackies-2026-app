/* Peças comuns das telas: criação da tela, câmera, coluna de texto (sempre à esquerda) e fundo de estúdio. */
import * as THREE from 'three';
import { REDUZIR } from './motor.js';

const { gsap } = window;
export const D = (s) => (REDUZIR ? 0.01 : s);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const olhar = (tl) => tl.camera.lookAt(tl.alvo);

/** tela com área visual à direita (desloc = fração da largura que o centro da cena anda para a direita) */
export function novaTela(def) {
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.02, 2500);
  return { cena, camera, alvo: new THREE.Vector3(), desloc: 0.2, ...def };
}
// câmera mais lenta e suave (pedido do usuário): sem easing dado, o movimento dura 1,7× mais, com aceleração senoidal
export function irCam(tl, pos, alvo, dur, imediato, ease = null) {
  if (imediato) { tl.camera.position.copy(pos); tl.alvo.copy(alvo); return; }
  const dd = D(ease ? dur : dur * 1.7), e = ease || 'sine.inOut';
  gsap.to(tl.camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: dd, ease: e, overwrite: 'auto' });
  gsap.to(tl.alvo, { x: alvo.x, y: alvo.y, z: alvo.z, duration: dd, ease: e, overwrite: 'auto' });
}

/** coluna de texto: título + itens que entram por passo. item = { p, html, tag, destaque } */
export function coluna(titulo, itens, { pTitulo = -1, extra = '' } = {}) {
  const li = itens.map((i) => `<div class="t item${i.destaque ? ' destaque' : ''}" data-p="${i.p ?? -1}"${i.ate !== undefined ? ` data-ate="${i.ate}"` : ''} data-d="${i.d ?? 0}">${i.html}${i.tag ? `<span class="tag">[ ${i.tag} ]</span>` : ''}</div>`).join('');
  return `<div class="coluna"><div class="t titulo" data-p="${pTitulo}">${titulo}</div>${li}${extra}</div>`;
}

/** fundo de estúdio: esfera com gradiente e brilho suave atrás do assunto */
export function fundoEstudio(cena, topo, base, brilho = 0xffffff, forca = 0.25) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { cT: { value: new THREE.Color(topo) }, cB: { value: new THREE.Color(base) }, cL: { value: new THREE.Color(brilho) }, f: { value: forca } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 cT, cB, cL; uniform float f; varying vec3 vD;
      void main(){ vec3 c = mix(cB, cT, smoothstep(-.4, .7, vD.y)); c += cL * f * pow(max(dot(vD, normalize(vec3(.3, .15, -1.))), 0.), 6.);
        gl_FragColor = vec4(c, 1.); }`,
  }));
  m.renderOrder = -10; cena.add(m);
  return m;
}
