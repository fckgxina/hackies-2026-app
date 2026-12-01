/* Custo estimado da garrafa (lista de materiais por garrafa, em dólares).
 * NÃO é gasto da equipe: não entra no banco, nos gastos nem no rateio. Dados fixos, de consultas públicas de preço
 * de 30/11/2026 (DigiKey, tabela da Vicor, loja Blue Robotics), sem frete nem impostos. Mesma lista do roteiro do pitch
 * (latex/roteiro-pitch/custos-detalhe.tex); o mínimo dos módulos usa a faixa de 100+ da tabela da Vicor.
 * Valores em centavos de dólar (inteiros). "tipo": 'quantidade' = faixa de preço por quantidade publicada;
 * 'estimativa' = faixa de incerteza (sem preço público); 'fixo' = preço único publicado. */
(function (HK) {
  'use strict';
  const U = HK.util;

  // [nome, qtd por garrafa, unit. pouca qtd, unit. em quantidade, subtotal mín., subtotal máx., tipo, origem e faixas]
  const ITENS = [
    ['Vicor BCM4414VH0E5035T02 (1.º estágio, 600 → 37,5 V)', 2, 159918, 76754, 153508, 319836, 'quantidade', 'DigiKey 1 un. US$ 1.599,18 · Vicor: 1 un. US$ 1.128,73, 100+ US$ 767,54'],
    ['Vicor DCM3623T50M17C2T00 (2.º estágio, 15 V)', 6, 38635, 25614, 153684, 231810, 'quantidade', 'DigiKey: 1 un. US$ 386,35, 25 un. US$ 357,99 · Vicor: 25+ US$ 273,09 (compra mínima), 100+ US$ 256,14'],
    ['Tubo de alumínio 4″ × 400 mm (BR-106279-400)', 1, 28000, 28000, 28000, 28000, 'fixo', 'Blue Robotics · sem estoque na consulta'],
    ['Flange 4″ (BR-100665)', 2, 5400, 5400, 10800, 10800, 'fixo', 'Blue Robotics'],
    ['Tampa cega 4″ (BR-102993-999)', 1, 3800, 3800, 3800, 3800, 'fixo', 'Blue Robotics'],
    ['Válvula de alívio (BR-100804)', 1, 3600, 3600, 3600, 3600, 'fixo', 'Blue Robotics'],
    ['Conector SubConn MCBH8M (sinais)', 1, 25000, 14700, 14700, 25000, 'estimativa', 'MacArtney vende só por cotação'],
    ['Conector SubConn BH2M', 1, 25000, 10000, 10000, 25000, 'estimativa', 'MacArtney vende só por cotação'],
    ['Conector SubConn BH1M 1 kV 250 A (potência)', 2, 80000, 30000, 60000, 160000, 'estimativa', 'MacArtney vende só por cotação · maior incerteza'],
    ['Fusível de entrada Littelfuse 0SPF005.T (5 A, 1 kV CC)', 2, 2240, 2240, 4480, 4480, 'fixo', 'DigiKey'],
    ['Fusível do ramo Littelfuse 0456030.ER (30 A)', 6, 643, 534, 3203, 3858, 'quantidade', 'DigiKey'],
    ['Indutor Vishay IHLP4040DZER2R2M01', 6, 132, 132, 792, 792, 'fixo', 'DigiKey'],
    ['Indutor Vishay IHLP4040DZEER56M01', 6, 150, 90, 540, 900, 'estimativa', 'DigiKey vende só em bobina de 900'],
    ['Resistor Vishay WSL2512R1300FEA', 6, 109, 109, 654, 654, 'fixo', 'DigiKey'],
    ['Capacitor Murata GRM32EC72A106KE05L', 72, 117, 59, 4247, 8424, 'quantidade', 'DigiKey · sem estoque na consulta'],
    ['Capacitor Nichicon UHE1E152MHD (saída)', 12, 152, 98, 1172, 1824, 'quantidade', 'DigiKey · sem estoque na consulta'],
    ['Capacitor Nichicon UHE2A101MPD', 1, 95, 95, 95, 95, 'fixo', 'DigiKey'],
    ['Capacitor Murata GA355DR7GF472KW01L', 24, 124, 80, 1930, 2976, 'quantidade', 'DigiKey'],
    ['Capacitor Vishay MKP1848C51010JK2', 2, 163, 163, 325, 325, 'fixo', 'DigiKey · pedido mínimo de 160 un.'],
    ['Supervisão: TI MSPM0G3507, ISO1640 e ISO7731 (1 de cada)', 3, 398, 250, 953, 953, 'fixo', 'DigiKey · preços diferentes por peça, total fixo'],
    ['Manta térmica Gap Pad TGP 5000 (folha 8″ × 16″)', 1, 21329, 11432, 11432, 21329, 'quantidade', 'DigiKey'],
    ['Placa fria com abas (usinagem CNC)', 1, 80000, 20000, 20000, 80000, 'estimativa', 'sem cotação'],
    ['Tampa de serviço de 20 mm (usinagem CNC)', 1, 40000, 10000, 10000, 40000, 'estimativa', 'sem cotação'],
  ].map(([nome, qtd, uMax, uMin, sMin, sMax, tipo, origem]) => ({ nome, qtd, uMax, uMin, sMin, sMax, tipo, origem }));

  const PEDIDOS_MINIMOS = 173800; // MKP1848 (160 un.), bobina do IHLP R56 e 4 folhas de TGP 5000, fora do total

  /** Dólar em pt-BR a partir de centavos inteiros. */
  const usd = (c, casas = 2) => 'US$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const pct = (x) => `${(x * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} %`;

  /** Resumo: totais, média e a queda de preço com a quantidade (só itens com faixa de quantidade publicada). */
  function resumo() {
    const soma = (k, f = () => true) => ITENS.filter(f).reduce((s, i) => s + i[k], 0);
    const min = soma('sMin'), max = soma('sMax');
    const q = ITENS.filter((i) => i.tipo === 'quantidade');
    const quedas = q.map((i) => (i.sMax - i.sMin) / i.sMax);
    const mediaSimples = quedas.reduce((s, x) => s + x, 0) / quedas.length;
    const qMax = soma('sMax', (i) => i.tipo === 'quantidade'), qMin = soma('sMin', (i) => i.tipo === 'quantidade');
    return { min, max, media: Math.round((min + max) / 2), nQ: q.length, mediaSimples, quedaPonderada: (qMax - qMin) / qMax, qMax, qMin,
      estMin: soma('sMin', (i) => i.tipo === 'estimativa'), estMax: soma('sMax', (i) => i.tipo === 'estimativa') };
  }
  HK.custosGarrafa = { ITENS, resumo };

  const TIPO = { quantidade: ['faixa por quantidade', 'info'], estimativa: ['estimativa', 'warning'], fixo: ['preço único', 'neutral'] };

  function draw(el) {
    const r = resumo();
    const linha = (i) => {
      const queda = i.tipo === 'quantidade' ? pct((i.sMax - i.sMin) / i.sMax) : '—';
      const unit = i.uMax === i.uMin ? usd(i.uMax) : `${usd(i.uMax)} → ${usd(i.uMin)}`;
      const sub = i.sMin === i.sMax ? usd(i.sMin) : `${usd(i.sMin)} a ${usd(i.sMax)}`;
      return `<tr><td>${U.esc(i.nome)}<br><small class="muted">${U.esc(i.origem)}</small></td>
        <td class="right num">${i.qtd}</td><td class="right num nowrap">${unit}</td>
        <td class="right num nowrap">${queda}</td><td class="right num nowrap">${sub}</td>
        <td>${U.chip(TIPO[i.tipo][0], TIPO[i.tipo][1])}</td></tr>`;
    };
    el.innerHTML = `
      <div class="toolbar"><p class="muted" style="margin:0">Custo estimado de <b>uma garrafa</b>, em dólares, com preços públicos consultados em 30/11/2026 (DigiKey, tabela da Vicor e loja Blue Robotics), <b>sem frete nem impostos de importação</b>. Não é gasto da equipe: não entra em <a href="#/gastos">Gastos do projeto</a> nem no rateio.</p></div>
      <div class="cards cols-4">
        ${U.kpi('Mínimo por garrafa', usd(r.min, 0), 'lote de produção (módulos na faixa de 100+)', { icon: 'wallet' })}
        ${U.kpi('Média', usd(r.media, 0), 'ponto médio entre mínimo e máximo', { icon: 'wallet' })}
        ${U.kpi('Máximo por garrafa', usd(r.max, 0), 'uma garrafa só (módulos por unidade)', { icon: 'wallet' })}
        ${U.kpi('Queda média com a quantidade', pct(r.mediaSimples), `média dos ${r.nQ} itens com faixa publicada`, { icon: 'info' })}
      </div>
      <div class="cards cols-2">
        <div class="card"><div class="card-head"><h3>O que a quantidade muda</h3></div>
          <p style="margin:0 0 var(--s2)">Nos ${r.nQ} itens com preço por faixa publicado, comprar em quantidade reduz o preço unitário em <b>${pct(r.mediaSimples)}</b> na média simples entre os itens. Pesando pelo valor de cada item, o conjunto cai de <b>${usd(r.qMax, 0)}</b> para <b>${usd(r.qMin, 0)}</b> (<b>${pct(r.quedaPonderada)}</b>).</p>
          <p class="muted" style="margin:0;font-size:12.5px">Nos módulos, parte da diferença é de quantidade e parte é de canal: a DigiKey cobra mais por unidade que a tabela da Vicor. Só pela tabela da Vicor, o BCM cai 32 % (1 un. → 100+) e o DCM cai 6,2 % (25+ → 100+).</p></div>
        <div class="card"><div class="card-head"><h3>O que ainda é incerto</h3></div>
          <p style="margin:0 0 var(--s2)">Conectores, usinagem e um indutor não têm preço público: somam de <b>${usd(r.estMin, 0)}</b> a <b>${usd(r.estMax, 0)}</b>, e é daí que vem a maior parte da diferença entre o mínimo e o máximo que não é de quantidade.</p>
          <p class="muted" style="margin:0;font-size:12.5px">Fora do total: pedidos mínimos de alguns componentes, que podem somar até ${usd(PEDIDOS_MINIMOS, 0)} num único protótipo (sobram peças). Prazo de entrega dos módulos Vicor: 52 semanas na consulta.</p></div>
      </div>
      <div class="table-wrap" style="margin-top:var(--s4)"><table class="table">
        <thead><tr><th>Item</th><th class="right">Qtd.</th><th class="right">Unitário (1 un. → quantidade)</th><th class="right">Queda</th><th class="right">Subtotal por garrafa</th><th>Tipo</th></tr></thead>
        <tbody>${ITENS.map(linha).join('')}</tbody>
        <tfoot><tr><th>Total por garrafa</th><th></th><th></th><th class="right num">${pct(r.mediaSimples)}</th><th class="right num nowrap">${usd(r.min)} a ${usd(r.max)}</th><th></th></tr></tfoot>
      </table></div>`;
  }

  HK.views.custos = {
    async render(el, route, alive) { if (!alive()) return; draw(el); },
  };
})(window.HK = window.HK || {});
