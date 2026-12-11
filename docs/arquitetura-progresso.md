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
- Ao expandir, cada tópico é uma `.pg-native-row` em 2 linhas respiráveis (nome + selo de proficiência na linha 1; `N tentativas · Z% de acerto` + tag `Revisar` na linha 2; chevron `>` à direita), apontando para `reels.html?node=<uuid>&foco=1`.
- Nos filtros `Revisar` e `Em andamento`, os assuntos são ordenados priorizando os mais acionáveis; em `Todos`, mantêm a ordem natural da taxonomia.

## Snapshot oficial e catálogo

`get_user_analytics_snapshot(p_exam_template_id uuid, p_days integer, p_include_catalog boolean)` é a única implementação do snapshot. A assinatura de dois argumentos delega para ela, e um adaptador mantém o parâmetro legado `p_template_id` disponível durante a atualização do PWA.

A leitura usa os acumuladores por usuário e assunto, a cota do dia e consultas indexadas de cobertura por card. Cada prova de cobertura exige o mesmo `node_id`, o `card_id` aprovado na matéria e uma tentativa válida com `invalidated_at IS NULL`.

`papiragram_student_taxonomy` projeta os assuntos folha com questões objetivas aprovadas e os respectivos ancestrais ativos. O catálogo de Progresso, Montar meu feed e Stories usa esse recorte, enquanto `get_studio_catalog_summary()` continua usando a árvore editorial completa.

## Escrita e replay

`submit_card_answer` confere a alternativa selecionada com `feed_cards.content_payload->>'gabarito'` no servidor. Apenas a autoavaliação do flashcard aceita `p_is_correct`. As assinaturas antigas também passam pela mesma validação.

A fila offline preserva `answeredAt` e a chave de idempotência. A RPC aceita `p_answered_at` até cinco minutos no futuro, a partir da criação da conta e dentro dos últimos sete dias. `study_date` usa o fuso do perfil, com fallback para `America/Sao_Paulo`.

A função pura `compute_topic_proficiency(...)` aplica a matriz da metodologia v2, incluindo cota, janela de 20, retenção de estágio, cobertura híbrida e micro-revisão. A escrita atualiza `papiragram_topic_progress` e `papiragram_topic_day` por chave e grava `analytics_topic` na interação válida. A janela permanece limitada a 20 entradas ordenadas por `answered_at DESC, analytics_order DESC`.

O FSRS guarda o agendamento por assunto. O snapshot usa a data de vencimento para `needs_review`. Durante a micro-revisão, a data segue vencida até que a sequência de acertos permita agendar de novo.

O backfill e `recompute_topic_analytics_for_card(p_card_id uuid)` reaplicam o acumulador em ordem cronológica por usuário e assunto. A curadoria marca `invalidated_at`, invalida o registro do Caderno de Erros e reconstrói apenas os assuntos afetados. A rotina de expurgo roda por trigger e fica indisponível a clientes da API.

As RPCs históricas de snapshot são instaladas em `20261210235000`, depois das colunas e dos índices que elas usam. O replay do diretório `supabase/migrations/` pressupõe o schema-base do Papiragram, usado pela primeira migration versionada.

## Consumo no frontend

`Papiragram.analytics` carrega o snapshot para os selos dos cards, a busca do Feed, o contador de revisão no Shell e Progresso. A busca usa o estágio do snapshot, em substituição a `topicProficiencyLevel()`. Progresso aplica o filtro de ciclo via `Papiragram.cycle.getIds(userId)`.

`PROFICIENCY_CONFIG` e a projeção otimista usam as regras espelhadas em `core/papiragram-proficiency.js`. `getProficiencyGuide()` monta o guia a partir dessa configuração. A resposta aceita pelo servidor corrige a projeção quando o gabarito ou a cota diverge.

O ranqueamento usa a cota local como penalidade de prioridade. Em `prepare()`, `get_latest_card_interactions(uuid[])` retorna a última resposta válida de cada candidato, em lotes de até 200 IDs. A consulta usa o índice por usuário, card e data e mantém o cooldown quando um único card reúne muitas respostas recentes.

A URL de Progresso aceita `discipline` e `node` para expandir a matéria e destacar o assunto. Falhas de rede exibem tentativa de recarregar. Sem sessão, a ação disponível abre o login.
