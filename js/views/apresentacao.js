/* Apresentação — desde 01/12/2026 mostra o PITCH NOVO (pitch-d02/, o mesmo usado na Etapa 2) num iframe dentro da
 * área, a pedido de Willyans. O iframe é destruído ao sair da aba (libera o WebGL). Clique e setas navegam dentro do
 * pitch; a tecla F do próprio pitch também liga a tela cheia.
 * A apresentação anterior (Reveal.js, js/apresentacao/deck.js, telas.js e cena.js) continua no repositório, sem uso;
 * a de rolagem continua em js/viewer3d/apresentacao-garrafa.js e no histórico do git (7cd14d7).
 * Tela cheia: o site inteiro entra em tela cheia do navegador e a área cobre tudo (menu e barra do topo); onde o
 * navegador não atende, a área cobre a janela inteira (classe .apr-max). Sai com o botão, Esc ou F11. */
(function (HK) {
  'use strict';
  const U = HK.util;

  HK.views.apresentacao = {
    async render(el, route, alive) {
      el.innerHTML = `
        <div class="apr-palco" id="apr-palco">
          <iframe class="apr-pitch" src="pitch-d02/" title="Pitch D02 — garrafa de alimentação" allow="fullscreen" allowfullscreen></iframe>
          <div class="apr-acoes">
            <a class="btn btn-sm" href="pitch-d02/" target="_blank" rel="noopener">${U.icon('external')}<span>Abrir em outra aba</span></a>
            <button class="btn btn-sm apr-tela-cheia" type="button" aria-pressed="false">
              ${U.icon('maximize')}<span>Tela cheia</span>
            </button>
          </div>
        </div>`;
      const palco = el.querySelector('#apr-palco');
      const btn = palco.querySelector('.apr-tela-cheia');
      const raizDoc = document.documentElement;
      const fsElemento = () => document.fullscreenElement || document.webkitFullscreenElement || null;
      let nativoAtivo = false;          // o site entrou de fato em tela cheia do navegador

      const atualizar = () => {
        const ativo = palco.classList.contains('apr-max');
        btn.setAttribute('aria-pressed', String(ativo));
        btn.innerHTML = `${U.icon(ativo ? 'minimize' : 'maximize')}<span>${ativo ? 'Sair da tela cheia' : 'Tela cheia'}</span>`;
        document.body.classList.toggle('apr-max-aberto', ativo);
      };
      const maximizar = (sim) => { palco.classList.toggle('apr-max', sim); atualizar(); };
      const sair = () => {
        maximizar(false);
        if (fsElemento()) {
          try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { /* já saiu */ }
        }
      };
      btn.addEventListener('click', (ev) => {
        setTimeout(() => { try { quadro.contentWindow.focus(); } catch (e) { /* sem foco */ } }, 120);
        ev.stopPropagation();
        if (palco.classList.contains('apr-max')) { sair(); return; }
        maximizar(true);
        const pedir = raizDoc.requestFullscreen || raizDoc.webkitRequestFullscreen;
        if (pedir && !fsElemento()) {
          try {
            const pr = pedir.call(raizDoc, { navigationUI: 'hide' });
            if (pr && pr.catch) pr.catch(() => { /* recusado: fica só a área maximizada */ });
          } catch (e) { /* sem suporte: fica só a área maximizada */ }
        }
      });
      const aoMudar = () => {
        if (fsElemento()) { nativoAtivo = true; return; }
        if (nativoAtivo) { nativoAtivo = false; maximizar(false); }
      };
      const aoTeclar = (ev) => { if (ev.key === 'Escape' && palco.classList.contains('apr-max')) sair(); };
      document.addEventListener('fullscreenchange', aoMudar);
      document.addEventListener('webkitfullscreenchange', aoMudar);
      document.addEventListener('keydown', aoTeclar);

      const quadro = palco.querySelector('.apr-pitch');
      quadro.addEventListener('load', () => { try { quadro.contentWindow.focus(); } catch (e) { /* sem foco */ } });
      HK.onLeave(() => {
        document.removeEventListener('fullscreenchange', aoMudar);
        document.removeEventListener('webkitfullscreenchange', aoMudar);
        document.removeEventListener('keydown', aoTeclar);
        sair();
        document.body.classList.remove('apr-max-aberto');
        quadro.src = 'about:blank';
      });
      if (!alive()) quadro.src = 'about:blank';
    },
  };
})(window.HK = window.HK || {});
