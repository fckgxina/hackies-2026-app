/* Céu e mar procedurais (sem texturas externas): o cenário das telas abertas.
 * Céu: gradiente, disco do sol com halo e uma faixa de nuvens em fbm. Mar: ondas de Gerstner no vértice, normal por
 * derivada de tela, reflexo do céu por Fresnel, brilho do sol e névoa até o horizonte. */
import * as THREE from 'three';
import { GLSL_RUIDO } from './motor.js';

export const PALETAS = {
  amanhecer: { topo: [0.018, 0.055, 0.2], horiz: [0.66, 0.29, 0.1], sol: [1.0, 0.7, 0.38], fundo: [0.004, 0.02, 0.04], raso: [0.02, 0.09, 0.13], solAlt: 0.035, halo: 0.6, nuvens: 0.12, grad: 0.24 },
  dia: { topo: [0.12, 0.34, 0.72], horiz: [0.80, 0.88, 0.95], sol: [1.0, 0.97, 0.9], fundo: [0.01, 0.07, 0.12], raso: [0.04, 0.30, 0.38], solAlt: 0.35 },
  ocaso: { topo: [0.10, 0.13, 0.30], horiz: [0.95, 0.52, 0.32], sol: [1.0, 0.62, 0.35], fundo: [0.01, 0.03, 0.06], raso: [0.05, 0.14, 0.20], solAlt: 0.03 },
  // noite: o "sol" é a lua (disco frio e pequeno brilho no mar); estrelas e nuvens fracas
  noite: { topo: [0.006, 0.012, 0.035], horiz: [0.045, 0.07, 0.14], sol: [0.62, 0.70, 0.86], fundo: [0.002, 0.006, 0.014], raso: [0.008, 0.03, 0.05], solAlt: 0.16, estrelas: 1, nuvens: 0.0, halo: 0.05, disco: 5, nitidez: 26000 },
};

export function criarOceano(cena, { paleta = 'amanhecer', solAzimute = 0.0 } = {}) {
  const P = PALETAS[paleta];
  const sol = new THREE.Vector3();
  const definirSol = (alt, az) => sol.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)).normalize();
  definirSol(P.solAlt, solAzimute);
  const u = {
    uT: { value: 0 }, uSol: { value: sol },
    uTopo: { value: new THREE.Color(...P.topo) }, uHoriz: { value: new THREE.Color(...P.horiz) },
    uCorSol: { value: new THREE.Color(...P.sol) }, uFundo: { value: new THREE.Color(...P.fundo) },
    uRaso: { value: new THREE.Color(...P.raso) }, uNuvens: { value: P.nuvens ?? 1.0 }, uOnda: { value: 1.0 },
    uEstrelas: { value: P.estrelas ?? 0 }, uHalo: { value: P.halo ?? 1 },
    uDisco: { value: P.disco ?? 18 }, uNitidez: { value: P.nitidez ?? 900 }, uGrad: { value: P.grad ?? 0.55 },
    // entrada de um objeto na água (x, z, instante, amplitude) e ondinhas contínuas em volta de um cabo (x, z, amplitude);
    // com amplitude 0 não fazem nada (as outras telas de mar não usam)
    uImp: { value: new THREE.Vector4(0, 0, -100, 0) }, uCab: { value: new THREE.Vector3(0, 0, 0) },
    // contorno do objeto que atravessa a superfície: meio-eixos (rx, rz), giro em torno de y e intensidade (0 a 1)
    uPeg: { value: new THREE.Vector4(1, 1, 0, 0) },
  };
  const CEU = `
    vec3 ceu(vec3 d){
      float h = clamp(d.y, -1., 1.);
      vec3 c = mix(uHoriz, uTopo, pow(max(h, 0.), uGrad));
      c = mix(c, uHoriz * .6, smoothstep(0., -.25, h));
      float s = max(dot(d, uSol), 0.);
      c += uCorSol * (pow(s, uNitidez) * uDisco + (pow(s, 24.) * .55 + pow(s, 4.) * .18) * uHalo);
      vec2 q = d.xz / max(d.y + .12, .05);
      float n = fbm(q * .55 + vec2(uT * .006, 0.));
      float nuv = smoothstep(.52, .78, n) * smoothstep(.0, .18, d.y) * smoothstep(.75, .25, d.y) * uNuvens;
      vec3 corNuv = mix(uHoriz * 1.05, vec3(1.), .35) * (.75 + .5 * pow(s, 3.));
      c = mix(c, corNuv, nuv * .75);
      if (uEstrelas > 0.) {
        vec3 dq = d * 420.; vec3 cel = floor(dq);
        float hs = fract(sin(dot(cel, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        float est = step(.9968, hs) * smoothstep(.45, .0, length(fract(dq) - .5)) * (.5 + .5 * sin(uT * 1.7 + hs * 90.));
        c += vec3(.85, .9, 1.) * est * uEstrelas * 1.4 * smoothstep(.03, .25, h) * (1. - nuv);
      }
      return c;
    }`;

  // céu
  const matCeu = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `${GLSL_RUIDO} uniform float uT, uNuvens, uEstrelas, uHalo, uDisco, uNitidez, uGrad; uniform vec3 uSol, uTopo, uHoriz, uCorSol; varying vec3 vD; ${CEU}
      void main(){ gl_FragColor = vec4(ceu(normalize(vD)), 1.); }`,
  });
  const ceuMalha = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), matCeu);
  ceuMalha.renderOrder = -10; ceuMalha.frustumCulled = false;
  cena.add(ceuMalha);

  // mar
  const ONDAS = `
    vec3 gerstner(vec2 p, vec2 dir, float amp, float k, float vel, inout vec3 T, inout vec3 B){
      float f = k * (dot(dir, p) - vel * uT);
      float a = amp * uOnda;
      T += vec3(-dir.x*dir.x*a*k*sin(f), dir.x*a*k*cos(f), -dir.x*dir.y*a*k*sin(f));
      B += vec3(-dir.x*dir.y*a*k*sin(f), dir.y*a*k*cos(f), -dir.y*dir.y*a*k*sin(f));
      return vec3(dir.x*a*cos(f), a*sin(f), dir.y*a*cos(f));
    }`;
  const matMar = new THREE.ShaderMaterial({
    uniforms: u, extensions: {},
    vertexShader: `uniform float uT, uOnda; uniform vec4 uImp, uPeg; uniform vec3 uCab; varying vec3 vP; varying vec3 vN; ${ONDAS}
      void main(){
        vec3 p = (modelMatrix * vec4(position, 1.)).xyz;
        vec3 T = vec3(1,0,0), B = vec3(0,0,1);
        vec3 d = vec3(0.);
        d += gerstner(p.xz, normalize(vec2(1., .3)), .32, .16, 2.2, T, B);
        d += gerstner(p.xz, normalize(vec2(-.4, 1.)), .18, .31, 1.6, T, B);
        d += gerstner(p.xz, normalize(vec2(.7, -.6)), .09, .62, 1.2, T, B);
        d += gerstner(p.xz, normalize(vec2(-.9, -.2)), .05, 1.1, .9, T, B);
        // ondas circulares a partir do ponto de entrada: frente que avança a 2,4 u/s, somem com a distância e o tempo
        vec2 di = p.xz - uImp.xy; float ri = length(di) + 1e-4; float ti = uT - uImp.z;
        if (uImp.w > 0. && ti > 0.) {
          float k = 6.2832 / 1.5, c = 2.2;
          // só num raio em volta da entrada (≈ 5 u): o resto do mar não muda (pedido do usuário, 01/12/2026)
          float env = uImp.w * exp(-ti / 3.) * exp(-ri * .35) * smoothstep(c * ti + .3, c * ti - 2.2, ri) * smoothstep(5., 2.5, ri);
          float f = k * (ri - c * ti);
          d.y += env * sin(f); float dh = env * k * cos(f);
          T.y += dh * di.x / ri; B.y += dh * di.y / ri;
        }
        // enquanto o objeto atravessa a superfície, a água sobe um pouco em volta do contorno dele
        if (uPeg.w > 0. && uImp.w > 0.) {
          float cg = cos(uPeg.z), sg = sin(uPeg.z);
          vec2 ql = vec2(di.x * cg - di.y * sg, di.x * sg + di.y * cg) / uPeg.xy;
          float e = length(ql);
          d.y += uPeg.w * .16 * exp(-pow((e - 1.08) / .28, 2.));
        }
        // ondinhas contínuas em volta do cabo que entra na água
        vec2 dc = p.xz - uCab.xy; float rc = length(dc) + 1e-4;
        if (uCab.z > 0.) {
          float kc = 6.2832 / .5, ec = uCab.z * exp(-rc * 1.4), fc = kc * (rc - .55 * uT);
          d.y += ec * sin(fc); float dc2 = ec * kc * cos(fc);
          T.y += dc2 * dc.x / rc; B.y += dc2 * dc.y / rc;
        }
        p += d;
        vN = normalize(cross(B, T));
        vP = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `${GLSL_RUIDO} uniform float uT, uNuvens, uEstrelas, uHalo, uDisco, uNitidez, uGrad; uniform vec3 uSol, uTopo, uHoriz, uCorSol, uFundo, uRaso;
      uniform vec4 uImp, uPeg; uniform vec3 uCab;
      varying vec3 vP; varying vec3 vN; ${CEU}
      void main(){
        vec3 v = normalize(vP - cameraPosition);
        vec2 q = vP.xz * .9 + vec2(uT * .35, uT * .2);
        vec3 nd = vec3(fbm(q) - .5, 0., fbm(q + 31.7) - .5) * .35;
        vec3 n = normalize(vN + nd);
        vec3 r = reflect(v, n); r.y = abs(r.y);
        float fr = .02 + .98 * pow(1. - max(dot(-v, n), 0.), 5.);
        vec3 agua = mix(uFundo, uRaso, clamp(.5 + .5 * n.y * 0. + .25 * (vP.y + .3), 0., 1.));
        float sss = pow(max(dot(v, uSol), 0.), 4.) * max(vP.y + .2, 0.) * .6;
        vec3 c = mix(agua + uRaso * sss, ceu(r), fr);
        float s = max(dot(r, uSol), 0.);
        c += uCorSol * pow(s, 380.) * 14.;
        // espuma: no ponto de entrada (a água fervilha e se desfaz aos poucos), na crista da 1ª onda e em volta do cabo
        float esp = 0.;
        vec2 di = vP.xz - uImp.xy; float ri = length(di); float ti = uT - uImp.z;
        if (uImp.w > 0. && ti > 0.) {
          // a espuma nasce no contato e cresce para fora (não aparece pronta); o desenho dela também escorre para fora
          float raio = .5 + 2.4 * (1. - exp(-ti * 1.1));
          vec2 q = vP.xz - di / (ri + .6) * ti * .35;
          float nz = fbm(q * 2.3 + vec2(uT * .17, -uT * .11));
          float nucleo = smoothstep(raio, raio - .7, ri) * smoothstep(0., .4, ti) * exp(-ti / 7.) * smoothstep(.32, .66, nz + .35 * exp(-ti * .5));
          float frente = exp(-pow((ri - 2.2 * ti + .5) / .6, 2.)) * exp(-ti / 2.6) * smoothstep(.38, .68, nz) * smoothstep(0., .5, ti) * smoothstep(4.5, 2.5, ri);
          esp = max(nucleo * 1.5, frente * .9);
          // faixa de espuma colada ao casco enquanto ele atravessa a superfície
          if (uPeg.w > 0.) {
            float cg = cos(uPeg.z), sg = sin(uPeg.z);
            vec2 ql = vec2(di.x * cg - di.y * sg, di.x * sg + di.y * cg) / uPeg.xy;
            float e = length(ql);
            float anel = exp(-pow((e - 1.04) / .2, 2.)) * smoothstep(.3, .62, fbm(vP.xz * 3.4 + uT * .6));
            esp = max(esp, anel * uPeg.w * 1.3);
          }
        }
        if (uCab.z > 0.) { float rc = length(vP.xz - uCab.xy); esp = max(esp, exp(-rc * 3.2) * smoothstep(.45, .72, fbm(vP.xz * 4. + uT * .4)) * uCab.z * 28.); }
        // a espuma fica sempre mais clara que a água em volta (no amanhecer o mar já é claro)
        vec3 corEsp = max(c * 1.35, vec3(1.02, .98, .94) * (.8 + .45 * max(uSol.y, 0.))) + uCorSol * .08;
        c = mix(c, corEsp, clamp(esp, 0., .92));
        float dist = length(vP.xz - cameraPosition.xz);
        float neb = 1. - exp(-dist * .0045);
        c = mix(c, ceu(normalize(vec3(v.x, .015, v.z))), clamp(neb, 0., 1.));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const geo = new THREE.PlaneGeometry(1200, 1200, 320, 320); geo.rotateX(-Math.PI / 2);
  const mar = new THREE.Mesh(geo, matMar); mar.frustumCulled = false;
  cena.add(mar);

  // altura da onda num ponto (para boiar objetos): mesma soma do vértice, só a componente y aproximada
  const ondas = [[1, .3, .32, .16, 2.2], [-.4, 1, .18, .31, 1.6], [.7, -.6, .09, .62, 1.2], [-.9, -.2, .05, 1.1, .9]].map(
    ([x, z, a, k, v]) => { const l = Math.hypot(x, z); return { x: x / l, z: z / l, a, k, v }; });
  function altura(x, z) {
    let y = 0; const tt = u.uT.value;
    for (const o of ondas) y += o.a * u.uOnda.value * Math.sin(o.k * (o.x * x + o.z * z - o.v * tt));
    return y;
  }
  // reflexo do céu nos metais (PMREM do próprio céu; o mar não entra)
  function ambiente(renderer) {
    const sc = new THREE.Scene(); sc.add(new THREE.Mesh(ceuMalha.geometry, matCeu));
    const pm = new THREE.PMREMGenerator(renderer);
    const env = pm.fromScene(sc, 0.04, 0.1, 1000).texture;
    pm.dispose();
    return env;
  }
  return { ceu: ceuMalha, mar, u, sol, definirSol, altura, ambiente, atualizar: (t) => { u.uT.value = t; } };
}
