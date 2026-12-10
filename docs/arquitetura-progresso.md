# Progresso por Assunto

Após o login, o shell abre o Feed. O endereço do Feed conserva os parâmetros de assunto e desafio que motivaram a entrada.

`progresso.html` segue estritamente o **Padrão Visual Nativo** definido em `docs/padrao-visual-telas.md` (`.pg-native-page`, superfície plana contínua *edge-to-edge*, sem caixas pesadas empilhadas).

## Cabeçalho e navegação

- Cabeçalho padrão `.pg-native-header` (`56px`) sem botão de voltar nem alternador de tema:
  - **Centro:** título **Progresso** (`17px`, `font-weight: 700`).
  - **Direita:** botão circular `.pg-circle-btn` **`?`** (abre `<dialog id="pg-topic-guide">` com os critérios dos 5 níveis).
- O container principal (`.pg-native-page`) aplica `padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px))` para manter a última matéria acima do dock flutuante.

## Resumo do ciclo e filtros

- A seção **Resumo do ciclo** usa `.pg-section-head` com **Resumo do ciclo** à esquerda e ação azul **`Editar ciclo`** à direita (abre `Papiragram.uiKit.openCycleModal` e recarrega a lista ao salvar).
- Três linhas planas `.pg-insight-row` (sem caixas retangulares):
  1. `Assuntos dominados` → `X de Y`
  2. `Em andamento` → contagem em `Descoberta` + `Consolidação`
  3. `Precisão geral` → média ponderada (`—` quando sem tentativas)
- Logo abaixo: barra segmentada fina (`8px`, `border-radius: 999px`) nas 5 cores oficiais + legenda compacta com bolinha colorida, nome e contagem real.
- Dividida por `.pg-section-divider` seguida pelos filtros em pílulas `.pg-native-chips` (*Sentence case*): `Todos`, `Revisar (N)` (oculto se `0`) e `Em andamento (N)`.

## Matérias e assuntos (lista plana *edge-to-edge*)

- Cada matéria em `#pg-topic-list` é um `<details class="pg-topic-discipline">` plano de largura total separado por hairline sutil (`1px solid var(--ig-border)`): avatar circular (`40px`), nome (`15px`, `font-weight: 600`), subtítulo informativo (`3 em andamento · 0/56 dominados` ou `X de Y dominados · Z% acerto`), badge discreto de revisão quando aplicável, chevron que rotaciona `180deg` ao abrir e barra segmentada fina (`5px`) alinhada abaixo do texto.
- Ao expandir, cada tópico é uma `.pg-native-row` em 2 linhas respiráveis (nome + selo de proficiência na linha 1; `N questões · Z% de acerto` + tag `Revisar` na linha 2; chevron `>` à direita), apontando para `reels.html?node=<uuid>&foco=1`.
- Nos filtros `Revisar` e `Em andamento`, os assuntos são ordenados priorizando os mais acionáveis; em `Todos`, mantêm a ordem natural da taxonomia.

## Dados, estágios e estados

- **Fonte Única de Verdade (`PROFICIENCY_CONFIG` e `getProficiencyGuide()`):** `core/papiragram-analytics.js` centraliza todos os thresholds (`attempts`, `days`, `span`, `coverage`, `accuracy`, `recentWindow` e `reviewDays`) usados tanto por `classify()` quanto pela geração dinâmica dos textos do Bottom Sheet `<dialog id="pg-topic-guide">`. Alterações futuras na metodologia atualizam cálculo e interface automaticamente sem editar HTML.
- `core/papiragram-progresso.js` carrega os nós ativos de `taxonomy_nodes`, consulta `analytics.loadTopicProgress()` e filtra por `Papiragram.cycle.getIds(userId)`.
- Os 5 estágios (`Novo`, `Descoberta`, `Consolidação`, `Dominado`, `Perito`) seguem `PROFICIENCY_CONFIG.stages`.
- Abertura direta via `progresso.html?discipline=<uuid>&node=<uuid>` abre o acordeão correspondente, destaca a linha e rola suavemente até ela.
- Falhas de rede exibem botão de repetição; ausência de sessão convida para o modal de autenticação (`mh-auth-changed` recarrega os dados).
