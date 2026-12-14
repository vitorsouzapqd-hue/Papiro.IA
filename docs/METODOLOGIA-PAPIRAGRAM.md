# Metodologia Oficial · Papiragram

Documento mestre dos **7 pilares interdependentes** que governam o feed vertical, a repetição espaçada, a economia e o isolamento de dados do **Papiragram**. Consulte este arquivo em conjunto com [ESPECIFICACAO-COMPLETA-PAPIRAGRAM.md](ESPECIFICACAO-COMPLETA-PAPIRAGRAM.md) antes de criar ou alterar telas, fluxos ou RPCs.

---

## Os 7 Pilares da Metodologia

### Pilar 1: Onboarding Coreografado (Golden Path de 10 Passos)
Antes de liberar o algoritmo aberto, os 10 primeiros cards seguem uma curva emocional e pedagógica fixa via `get_onboarding_sequence`:
- **Q1 e Q2 (Atrito zero):** questões diretas (~85% de acerto) para ensinar a mecânica de deslize, gerar fluidez e iniciar o combo.
- **Q3 e Q7 (Choque de realidade, `is_trap = true`):** pegadinhas clássicas de banca (~20% a 24% de acerto) que quebram a falsa sensação de facilidade e acionam o Protocolo Sanduíche.
- **Q4 e Q8 (Redenção imediata):** questões de validação (~90% de acerto) sobre o exato ponto da pegadinha anterior, comprovando retenção após o reforço visual.
- **Desvios para alunos avançados:** acertar uma pegadinha de primeira exibe selo de reconhecimento (*"Apenas 20% acertam essa de primeira"*); chegar invicto ao fim da Q5 injeta um **Carrossel Bônus** antes da Q6.
- **Fechamento na Q10:** exibe o **Raio-X de Calibração** (acertos e taxa de recuperação pós-erro) e transiciona para o Paywall / motor FSRS-J.

### Pilar 2: Janela de Foco (Controle de Carga Cognitiva)
- O algoritmo mantém no máximo **4 tópicos folha ativos simultaneamente** (`user_active_nodes`) por aluno.
- Um novo tópico do edital só entra na Janela de Foco quando algum dos 4 tópicos atuais atinge o critério de consolidação (**`stability >= 7`** no FSRS-J).

### Pilar 3: Motor FSRS-J (Repetição Espaçada Calibrada por Tempo + Acerto)
A partir da 11ª questão, a aba **Para Você** é governada pelo **FSRS-J** (`user_node_fsrs`):
- **Priorização:** tópicos com `due_date` vencido têm prioridade máxima sobre conteúdo inédito.
- **Avaliação bidimensional:** cruza acerto + tempo de resposta (`response_time_ms`) para distinguir domínio automático (acerto rápido), hesitação (acerto lento) e lacuna (erro), recalculando `stability`, `difficulty` e `due_date`.

### Pilar 4: Protocolo Sanduíche (Ciclo de Correção Imediata)
No feed **Para Você** (ou quando o toggle estiver ativo no Explorar), todo erro dispara imediatamente uma sequência de **3 etapas** na fila:
1. **O Erro:** feedback imediato com gabarito comentado e ponto-chave.
2. **O Recheio Visual (Reforço):** injeta na próxima posição (`currentIndex + 1`) um `carousel`, `short_post` ou `poll` do mesmo `primary_node_id` (com fallback para o nó pai).
3. **A Validação:** logo após o reforço (`currentIndex + 2`), injeta uma nova `question` inédita do mesmo tópico. O desempenho nessa etapa alimenta o **Índice Sanduíche** no painel de Progresso.

### Pilar 5: Micro-Lotes de 10 Cards, Combos e Cofre do Papiro
- **Micro-lotes:** o estudo contínuo é dividido em blocos de **10 cards**, com resumo de desempenho ao fechar cada lote.
- **Combos:** acertos consecutivos no *Para Você* acionam marcos em **3x (+3 moedas)**, **5x (+5 moedas)** e **múltiplos de 10 (+10 moedas)**. Quebrar uma sequência de 5 ou mais acertos exibe feedback explícito. Enquetes (`poll`) não entram no cálculo do combo.
- **Cofre do Papiro (`open_papiro_vault`):** completar **3 lotes diários (30 questões no *Para Você*)** libera a abertura diária do Cofre (+25 moedas e +1 fragmento de congelamento de ofensiva).

### Pilar 6: Separação entre Para Você (`for_you`) e Explorar (`explore`)
- **Para Você (`feed_source = 'for_you'`):** estudo guiado (Onboarding seguido de FSRS-J + Sanduíche). Concede **100% do XP (+10 XP)**, moedas, combos, contagem para o Cofre e impacta vidas no plano Free.
- **Explorar (`feed_source = 'explore'`):** treino livre exclusivo Pro com filtros por disciplina, tópico, cobrança, Salvos, Caderno de Erros e Revisão Leve. Opera sob **Trava Anti-Farm**: **+2 XP por acerto (20%)**, **0 moedas**, sem efeito em combos/vidas e sem contagem para os lotes do Cofre, mantendo a ofensiva diária e o histórico do tópico.

### Pilar 7: Governança Server-Side (Zero Trust) e Isolamento Offline
- Toda regra de progressão, economia (`coins`, `total_xp`, `weekly_xp`, `lives_count`, `streak_count`), validação Pro (`is_pro`) e trava de degustação (`trial_questions_limit = 10`) é executada via **RPCs do Supabase** em produção.
- O ecossistema offline do Acervo (**Papiro IA**: `index.html`, `painel.html`, `simulado.html`, `caderno-erros.html`, `user_state` / `mh-estudos-*`) permanece isolado para nunca contaminar métricas oficiais nem depender de rede.

---

## Mapeamento de Implementação (Arquivos e RPCs)

| Pilar | Arquivos no Frontend | RPCs / Estruturas no Supabase |
| :--- | :--- | :--- |
| **1. Onboarding Coreografado** | `core/papiragram-official.js`, `design-system/papiragram-onboarding.css`, `core/papiragram-onboarding-test.js` | `get_onboarding_sequence`, `onboarding_sequence_cards` |
| **2. Janela de Foco (4 tópicos)** | `core/papiragram-study.js` (`FOCUS_SIZE = 4`, `stability >= 7`) | `user_active_nodes`, `exam_template_nodes`, `taxonomy_nodes` |
| **3. Motor FSRS-J** | `core/papiragram-study.js` (`cardRating`, `updateMemory`), `core/papiragram-official.js` | `user_node_fsrs`, `user_card_interactions` |
| **4. Protocolo Sanduíche** | `core/papiragram-study.js` (`sandwich`), `core/papiragram-official.js` (`afterQuestion`) | `feed_cards`, `user_card_interactions`, `get_user_analytics_dashboard` (`sandwich_index`) |
| **5. Micro-lotes, Combos e Cofre** | `core/papiragram-official.js`, `core/papiragram-economy.js` | `submit_card_answer`, `open_papiro_vault`, `user_daily_stats` |
| **6. Para Você vs. Explorar** | `core/papiragram-official.js` (`switchFeed`, `renderExploreControls`), `core/papiragram-api.js` | `get_explore_feed` (`PRO_REQUIRED`, `feed_source`) |
| **7. Zero Trust e Isolamento** | `core/papiragram-api.js`, `core/papiragram-contracts.js`, `core/sync.js`, `core/estudos-runtime.js` | `submit_card_answer`, `purchase_store_item`, `get_user_analytics_dashboard`, `trg_protect_profile_columns`, `user_state` |

---

## Sistema de Progressão em 3 Camadas

A progressão do **Papiragram** combina 3 camadas complementares alimentadas pelas colunas do Supabase:

### 1. Nível Geral do Aluno (Progressão Permanente por `total_xp`)

Usa a coluna **`total_xp`** de `papiragram_profiles`, que **nunca zera**.

- **Entrada de XP (governada pela RPC `submit_card_answer`):**
  - **Acerto no *Para Você* (`for_you`):** `+10 XP` (ou `+20 XP` com *XP em Dobro* ativo).
  - **Cards visuais consumidos (Carrossel / Post curto / Foto):** `+3 XP` (consumo único por card).
  - **Enquete (`poll`):** `+2 XP` (consumo único, fora do combo).
  - **Acerto no *Feed Personalizado* (`explore`):** `+2 XP` (Trava Anti-Farm de 20%).
- **Curva de evolução (calculada em `window.mhPapiragramUi.computeLevel` a partir de `total_xp`):**
  - **Fase de Entrada (Níveis 1 a 5):** a cada **150 XP** (subida rápida logo após o Onboarding).
  - **Fase de Ritmo (Níveis 6 a 15):** a cada **400 XP** (primeiras semanas de meta diária).
  - **Fase de Consistência (Níveis 16 a 30):** a cada **800 XP** (milhares de revisões acumuladas).
  - **Fase de Domínio (Nível 31+):** a cada **1.500 XP** (patamar de longo prazo).
- **Onde aparece:** no cabeçalho do feed (`reels.html`), no modal de Nível e Conquistas, nos cards de conquista do Hub `/progresso` e ao lado do nome na `league_leaderboard`.

### 2. Divisões das Ligas (Ranking Semanal)

Mede o **ritmo atual** no ciclo semanal vigente (segunda `00h00` a domingo `23h59`, horário de Brasília) e alimenta a view **`league_leaderboard`**. A especificação completa da feature (incluindo estado atual legado no código, Fase 1 e Fase 2) está em [Ligas](LIGAS.md).

- **Pontuação:** considera apenas o XP válido acumulado dentro da semana vigente (`weekly_xp` / `league_xp`), com pesos por esforço cognitivo, rendimento decrescente diário no Feed, filtro contra cliques mecânicos (`< 3s`) e isolamento do boost `double_xp_15m`.
- **6 Elos (sem subdivisões):** `1. Bronze` (porta de entrada universal), `2. Prata`, `3. Ouro`, `4. Platina`, `5. Diamante`, `6. Desafiante` (topo).
- **Movimentação no fechamento semanal:**
  - **Zona de Promoção:** sobe para o elo seguinte e recebe bônus em moedas e cosméticos para o Top 3. Para entrar no **Desafiante**, o aluno precisa fechar na zona de promoção do **Diamante** e concluir o **Desafio de Fim de Semana** com aproveitamento `>= 70%`.
  - **Zona de Manutenção:** permanece no mesmo elo e recebe bônus menor de consistência.
  - **Zona de Rebaixamento:** desce um elo (exceto na **Bronze**, que é isenta de rebaixamento).
- **Integração com a Loja e Modo Foco:** projeta o **Nível de XP**, a **moldura de avatar** e o **título/selo** equipados, com opção de **Modo Foco** (`is_league_private`) efetivada na virada da semana seguinte.

### 3. Níveis Técnicos do Algoritmo (Questões e Domínio do Edital)

- **Dificuldade da Questão (`feed_cards.difficulty_tier`):**
  - `facil` (~80 a 90% de acerto): letra de lei direta ou regra básica; abertura do Onboarding (Q1/Q2) e validação pós-erro (Q4/Q8).
  - `medio` (~65 a 75% de acerto): padrão regular de prova; base do feed contínuo.
  - `dificil` (~20 a 30% de acerto): pegadinhas clássicas e inversões sutis; gatilho do Protocolo Sanduíche (Q3/Q7).
- **Domínio por Tópico (`user_node_fsrs`, `level = 2` em `taxonomy_nodes`):**

| Estágio | Critério Técnico no Banco | Comportamento no Feed *Para Você* |
| :--- | :--- | :--- |
| **0. Não iniciado** | Sem registro em `user_active_nodes` | Aguarda na fila do edital até abrir vaga na Janela de Foco. |
| **1. Em Foco (Novo)** | Ativo na Janela (máx. 4 tópicos) com `stability < 3` | Alta frequência de aparição; erros disparam o **Protocolo Sanduíche**. |
| **2. Em Fixação** | Ativo na Janela com `3 <= stability < 7` | Intervalos espaçados crescem conforme acerto e `response_time_ms`. |
| **3. Consolidado** | `stability >= 7` | Libera vaga na Janela de Foco para um tópico novo e retorna só na `due_date`. |


---

## 8. Granularidade de Nó Folha e Régua Editorial (P1 / P2 / P3)

* **Regra de granularidade de nó folha:** cada tópico folha deve ser uma unidade coesa consolidável em 1 a 2 semanas; assuntos que exijam mais de 15 questões e 4 carrosséis devem ser desmembrados em nós menores.
* **Régua Editorial P1 / P2 / P3:**
  * **P3 (Satélite e Piso de Entrada):** `6 questões (2F / 3M / 1D) + 2 carrosséis + 1 tweet`.
  * **P2 (Padrão):** `9 questões (3F / 4M / 2D) + 3 carrosséis + 2 tweets`.
  * **P1 (Tronco / Alta Incidência):** `12 questões (4F / 5M / 3D) + 4 carrosséis + 2 tweets`.
* **Publicação em ondas:** libera o tópico no Piso P3 e aprofunda para P2/P1 em ondas posteriores.
* **Papel funcional por formato:** `question` (aferição ativa), `carousel` (recheio visual / síntese de pegadinhas), `short_post` (alerta rápido de lei seca/jurisprudência) e `poll` (engajamento sem impacto no combo), sempre pareados por `concept_key` e com afinidade suave de dificuldade.

---

## 9. Cadência Leve, Complexidade e Redução de Fadiga Cognitiva (`core/papiragram-feed-engine.js`)

Para manter o feed **Para Você** fluido e evitar exaustão precoce nas sessões de estudo (detalhes canônicos em [metodologia-pedagogica.md](metodologia-pedagogica.md)):

* **Classificação automática de complexidade das questões (`getQuestionComplexity`):**
  * **Nível 1 (Fixação Rápida / `memorizacao`):** `difficulty_tier` em `letra_lei` / `facil` / `memorizacao` ou enunciado curto (`<= 200` caracteres, faixa recomendada `70` a `200`). Exibe a tag discreta **`Fixação rápida`** no cabeçalho do card.
  * **Nível 2 (Atenção e Pegadinha / `atencao`):** `difficulty_tier` em `cebraspe` / `lei_seca_modificada` / `media` / `atencao` / `fcc_outras` com enunciado intermediário (`201` a `400` caracteres).
  * **Nível 3 (Caso Concreto e Alta Complexidade / `caso_concreto`):** `difficulty_tier` em `fgv` / `dificil` / `caso_concreto` ou enunciado longo (`> 400` caracteres).
* **Peso por nível de proficiência do tópico (`proficiency_level`):**
  * `novo` ou `descoberta`: bônus alto para questões Nível 1 (`+34`) e penalidade forte em Nível 3 (`-65`), priorizando memorização antes de casos longos.
  * `consolidacao`: balanceamento progressivo mirando **50% Nível 1 / 35% Nível 2 / 15% Nível 3**.
  * `dominado` ou `perito`: liberação livre de Nível 2 e Nível 3, mantendo Nível 1 para revisão rápida.
* **Trava de Cadência Leve (Anti-Exaustão):**
  * Nunca agenda duas questões **Nível 3** em sequência no feed principal.
  * Garante em cada bloco de **5 cards** no mínimo **3 cards leves** (questões Nível 1, carrosséis, `short_post` ou `poll`).
