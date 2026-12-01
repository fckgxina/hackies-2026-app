/* Monta as telas do roteiro (latex/roteiro-pitch/) e começa. A 10 (a garrafa, aberta) é livre: o mouse gira e escolhe peças.
 * Saíram da apresentação a pedido do usuário (01/12/2026), com o código preservado fora desta lista: barramento e calor
 * (cenas_estudio.js: telaBarramento, telaCalor), decisões (cenas_estudio.js: telaDecisoes) e o que falta (cenas_mar.js: telaOQueFalta). */
import { criarMotor } from './motor.js';
import { telaAbertura, telaPerguntas } from './cenas_mar.js';
import { telaDesafio, telaSolucao, telaDoisEstagios, telaDCM } from './cenas_logica.js';
import { telaExplorar } from './cena_explorar.js';
import { telaBCM, telaCaminho, telaCustos, telaPorDentro } from './cenas_estudio.js';
// a tela de comparação com a OTPS (telaComparacao, em cenas_estudio.js) saiu a pedido do usuário em 01/12/2026; o código fica guardado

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
[telaAbertura, telaDesafio, telaSolucao, telaDoisEstagios, telaBCM, telaDCM, telaCaminho, telaCustos,
  telaPorDentro, telaExplorar, telaPerguntas].forEach((f) => motor.registrar(f()));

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
