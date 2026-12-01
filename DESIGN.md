# Padrões de design · Aplicação HackIES 2026

Regras obrigatórias para qualquer tela nova ou alteração. O objetivo é uma interface de **operação** (painel administrativo): leitura rápida, estrutura previsível, tudo alinhado.

## 1. Grade de cards — nenhum card desalinhado

Toda fileira de cards ou indicadores usa **`<div class="cards cols-N">`**, com N = 2, 3, 4 ou 6.

| Classe | Área larga (≥ 900 px) | Média (640–899 px) | Estreita (< 480 px) | Use quando houver |
|---|---|---|---|---|
| `cols-2` | 2 | 2 | 1 (abaixo de 640 px) | 2, 4 ou 6 cards (painéis lado a lado) |
| `cols-3` | 3 | 3 (≥ 720 px) | 1 (abaixo de 720 px) | 3 ou 6 cards |
| `cols-4` | 4 | 2 | 2 | 4 ou 8 indicadores |
| `cols-6` | 6 | 3 | 2 | 6 atalhos ou indicadores |

Regras:

1. **Nunca use `auto-fill`/`auto-fit` com largura mínima** para cards. É isso que cria sobra à direita e card sozinho na linha de baixo.
2. **A quantidade de cards deve dividir o número de colunas** em todas as larguras. Se não dividir, ajuste o conteúdo, juntando ou separando indicadores, antes de mexer no CSS.
3. **Rede de segurança:** se a conta não fechar (listas dinâmicas), o CSS estica o(s) último(s) card(s) até a borda. A fileira sempre fecha nas duas margens.
4. As larguras são medidas na **área de conteúdo** (*container query* em `.view`), não na janela, porque o menu lateral ocupa espaço.
5. Cards da mesma fileira têm **a mesma altura**.

Contagens atuais: Visão geral com 6 atalhos (`cols-6`; desde 01/12/2026 "Custo da garrafa" no lugar de "Gastos"), 4 indicadores (`cols-4`: solicitações pendentes e custo mínimo, médio e máximo da garrafa) e painéis em `cols-2`. A tela Gastos do projeto saiu do menu em 01/12/2026 (código e dados guardados). Solicitações com 6 indicadores (`cols-6`). Gastos com 8 indicadores (`cols-4`), análise por item em `cols-3`, orçamento em `cols-4` e compras em `cols-2` (5 cards: o último ocupa a linha). Documentos com 4 indicadores (`cols-4`), barra de categorias e lista subdividida por categoria. Entregáveis em `cols-3` (cards com rodapé alinhado: andamento das solicitações + ações). Custo da garrafa com 4 indicadores (`cols-4`), 2 painéis (`cols-2`) e a tabela da lista de materiais.

## 2. Anatomia dos componentes

- **Indicador (KPI)**, via `HK.util.kpi(rótulo, valor, detalhe)`, sempre nesta ordem:
  - **Rótulo**: 1 linha, cortado com "…" e com o texto completo no *tooltip*. No celular pode ocupar 2 linhas, com altura reservada igual em todos.
  - **Valor**: números tabulares.
  - **Detalhe**: 1 linha, sempre presente, mesmo vazio, para alinhar as fileiras.
  - Não monte KPI com HTML próprio.
- **Card de painel** (`.card`): o cabeçalho (`.card-head`) tem ícone, título (h3) e ação opcional à direita, com altura mínima fixa. Assim cards com e sem botão começam o conteúdo na mesma altura.
- **Linha de lista** (`.list li`): elemento à esquerda opcional (tag ou miniatura), bloco central com **título em cima e detalhe embaixo** (nunca na mesma linha) e valor ou status à direita.
- **Título de seção** (`.section-title`): um título de verdade, em frase normal, sem caixa-alta nem rótulo pequeno acima. Tem mais espaço acima (32 px) que abaixo (12 px).
- **Status**: sempre `HK.util.chip(texto)`, com cor de estado mais texto, nunca só cor. O tom de cada status fica na tabela `TONE` em `js/util.js`.

## 2.1 Controles, formulários e tabelas

- **Altura única de controle** (`--h-control`, 36 px): campos, seletores, botões e grupos de botões. Numa mesma linha, todos têm a mesma altura e o mesmo centro.
- **Campo + botão** na mesma linha usa `.inline-row`: o botão alinha com o **campo**, e a ajuda e o erro ficam **embaixo** da linha, nunca ao lado do botão.
- **Tabelas:** coluna numérica tem título **e** valores à direita (`th.right` e `td.right`); texto fica à esquerda. Título e valor de uma coluna nunca divergem.
- **Barra de categorias** (`.cat-bar`): "Todos" + uma pílula por categoria com contagem, mais "Categorias" para gerenciar. Rola na horizontal no celular.

## 3. Espaçamento

Use somente a escala de base 4: `--s1` 4, `--s2` 8, `--s3` 12, `--s4` 16, `--s5` 24, `--s6` 32, `--s7` 48 px.

- Entre cards de uma grade: `--s4`.
- Entre grupos e seções: `--s6`.
- Dentro de um card: `--s4` e `--s5`.

## 4. Tipografia

- Fonte do sistema (Segoe UI, SF, Roboto).
- Tamanhos:
  - título da página: 18 px;
  - título de seção: 15 px, semibold;
  - título de card: 14,5 px;
  - texto: 14 px;
  - detalhes: 12–12,5 px.
- Valores e datas usam números tabulares (`.num`).

## 5. Cor — paleta "Fundo do mar" (desde 01/12/2026; substitui a "Alta tensão")

Preto e azul, **a mesma identidade do pitch** (`pitch-d02`: fundo #0b0d10, azul #2a78d6), a pedido de Willyans Chen em 01/12/2026. O site é **sempre escuro**. O azul é **exclusivo da ação**: botões principais, item ativo do menu, foco e links. Os tokens ficam em `:root`, em `css/styles.css`.

| Papel | Valor | Regra |
|---|---|---|
| Fundo / card / card elevado | #0b0d10 / #13161b / #181c22 | — |
| Texto / secundário / auxiliar | #eceef1 / #a9b0bb / #8a929e | ≥ 4,5:1 sobre os cards |
| `--accent` (preenchimento de ação) | #2a78d6 | sempre com `--accent-ink` (#ffffff) por cima (4,6:1) |
| `--accent-text` (ação como texto, foco) | #7fb5f2 | nunca use `--accent` como cor de texto |
| Atenção | #fb923c | — |
| Sério / crítico | #fb7185 / #f87171 | — |
| Informação / sucesso | ciano #67d4e6 / #5fd35f | a informação é ciano para não se confundir com a ação azul |

- **Marca:** a logo branca da HackIES 2026 (`img/logo-hackies-2026-branca.png`) no menu lateral e na tela de entrada. Com o menu recolhido (64 px), ela encolhe por escala, sem mudar o layout.
- **Estados:** sempre com texto ou ícone, nunca só a cor.
- **Gráficos:** azul #3987e5 e laranja #d95926.
- **Contraste:** os pares principais foram calculados (texto, ação e ação como texto acima de 4,5:1); a varredura completa das telas da seção 6 ainda precisa ser refeita com a paleta nova.

## 5.1 Menu lateral

- **PC com mouse (≥ 861 px):** o menu fica recolhido num trilho de 64 px, só com ícones, e **abre ao passar o mouse** ou ao receber foco pelo teclado, **por cima do conteúdo**, sem empurrar a página.
- **Tablet, celular e telas de toque:** o menu fica escondido e abre pelo botão ☰ como gaveta; toque fora para fechar.
- **Largura:** o conteúdo é fluido (sem largura máxima) e termina na mesma margem do cabeçalho em qualquer zoom.
- **Item sem conteúdo:** fica no menu com a etiqueta "Em breve" e, ao clicar, mostra um aviso.
- **Apresentação (desde 16/11/2026):** a aba contém a apresentação em rolagem do modelo 3D de alta fidelidade (`js/viewer3d/apresentacao-garrafa.js`, classes `.apg-*` e `.v3d-*`): visão geral, componentes em seções próprias, montagem e equipamento completo, com o visualizador fixo ao lado do texto (no celular, no alto). É carregada só ao abrir a aba e destruída ao sair (`HK.onLeave`). O visualizador do modelo conceitual v0 foi retirado. As seções futuras da apresentação entram em `#apr-secoes`. O antigo `apresentacao.html` (slides) continua guardado, sem link.

## 6. Verificação obrigatória

Antes de publicar, rode as checagens de alinhamento, responsividade e contraste no console da aplicação. Use pelo menos 1920, 1366 e 1024 px (PC), 768 px (tablet) e 414 e 360 px (celular), no modo escuro (único desde 01/12/2026). O script percorre todas as rotas, mede cada fileira de `.cards` e acusa sobra à direita, alturas diferentes, título e detalhe na mesma linha e rolagem horizontal. O resultado precisa ser **zero problemas**.
