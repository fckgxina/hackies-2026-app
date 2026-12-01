/* Monta as telas do roteiro (latex/roteiro-pitch/) e começa. A 11 (a garrafa, aberta) é livre: o mouse gira e escolhe peças.
 * As telas do barramento e do calor saíram da apresentação a pedido do usuário (01/12/2026); o código delas continua em
 * cenas_estudio.js (telaBarramento, telaCalor), fora desta lista. */
import { criarMotor } from './motor.js';
import { telaAbertura, telaOQueFalta, telaPerguntas } from './cenas_mar.js';
import { telaDesafio, telaDoisEstagios, telaDCM } from './cenas_logica.js';
import { telaExplorar } from './cena_explorar.js';
import { telaBCM, telaCaminho, telaCustos, telaPorDentro, telaDecisoes } from './cenas_estudio.js';

const $ = (s) => document.querySelector(s);
// as texturas de texto do 3D são desenhadas ao montar as telas: espera as fontes (senão saem na fonte reserva)
try { await Promise.all(['400 48px "Archivo Variable"', '700 48px "Archivo Variable"', '400 48px "Geist Mono"'].map((f) => document.fonts.load(f))); } catch (e) { /* segue com a reserva */ }
const carga = $('#carga');
const motor = criarMotor({
  canvas: $('#gl'), camada: $('#camada'), svgAlcas: $('#alcas'), hud: $('#hud'), notas: $('#notas'),
  aoProgresso: (p, nome) => {
    carga.querySelector('.carga-num').textContent = Math.round(p * 100);
    carga.querySelector('.carga-rot').textContent = nome ? `[ preparando · ${nome.toLowerCase()} ]` : '[ pronto ]';
  },
});
[telaAbertura, telaDesafio, telaDoisEstagios, telaBCM, telaDCM, telaCaminho, telaCustos,
  telaPorDentro, telaDecisoes, telaOQueFalta, telaExplorar, telaPerguntas].forEach((f) => motor.registrar(f()));

try {
  await motor.preparar();
  const ini = Number(new URLSearchParams(location.search).get('tela') || 1) - 1;
  motor.mostrar(Math.max(0, Math.min(ini, motor.telas.length - 1)), true);
  motor.laco();
  carga.classList.add('fim');
} catch (e) {
  console.error(e);
  carga.querySelector('.carga-rot').textContent = `[ erro: ${e.message} ]`;
}
window.__pitch = motor;
