/* Monta as 13 telas do roteiro (latex/roteiro-pitch/) e começa. */
import { criarMotor } from './motor.js';
import { telaAbertura, telaOQueFalta, telaPerguntas } from './cenas_mar.js';
import { telaDesafio, telaDoisEstagios, telaDCM } from './cenas_logica.js';
import { telaBCM, telaBarramento, telaCaminho, telaCalor, telaCustos, telaPorDentro, telaDecisoes } from './cenas_estudio.js';

const $ = (s) => document.querySelector(s);
const carga = $('#carga');
const motor = criarMotor({
  canvas: $('#gl'), camada: $('#camada'), svgAlcas: $('#alcas'), hud: $('#hud'), notas: $('#notas'),
  aoProgresso: (p, nome) => {
    carga.querySelector('.carga-num').textContent = Math.round(p * 100);
    carga.querySelector('.carga-rot').textContent = nome ? `[ preparando · ${nome.toLowerCase()} ]` : '[ pronto ]';
  },
});
[telaAbertura, telaDesafio, telaDoisEstagios, telaBCM, telaBarramento, telaDCM, telaCaminho, telaCalor, telaCustos,
  telaPorDentro, telaDecisoes, telaOQueFalta, telaPerguntas].forEach((f) => motor.registrar(f()));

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
