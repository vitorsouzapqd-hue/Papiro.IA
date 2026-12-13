# Especificação de Engenharia — Motor de Proficiência v2 (Metodologia, Arquitetura SQL e Correção da Auditoria)

Execute de forma totalmente autônoma a refatoração metodológica, a consolidação da arquitetura SQL, a correção integral dos bugs/brechas levantados na auditoria técnica e a atualização obrigatória da documentação do **Motor de Proficiência do Papiragram** (`supabase/migrations/`, `core/papiragram-analytics.js`, `core/papiragram-feed.js`, `core/papiragram-feed-engine.js`, `core/papiragram-cards.js`, `core/papiragram-shell.js`, `core/papiragram-progresso.js`, `core/papiragram-api.js`, `core/papiragram-offline-queue.js`, `sw.js`, `reels.html`, `progresso.html`, `docs/metodologia-pedagogica.md` e `docs/arquitetura-progresso.md`).

O objetivo é consolidar um motor de proficiência **estritamente por assunto (`user_id, node_id`)** — nunca por card — calibrado para o consumo de alta frequência de concursos públicos (**~1 hora/dia distribuída em micro-sessões, ~85 cards/dia**), com produção de conteúdo em fases de baixo para cima e retenção via FSRS por assunto, eliminando toda divergência entre banco, frontend e documentação.

---

## 0. Regras de Isolamento, Arquitetura Sênior e Validação

1. **Isolamento de dados:** **NÃO edite** `supabase/seeds/` nem pastas `.tmp-batch-*`.
2. **Proibição estrita de E2E:** **PROIBIDO rodar Playwright, Puppeteer, navegador headless ou testes E2E.** Toda validação automatizada limita-se a testes unitários rápidos em Node (isolados em `.tmp-gemini-proficiency-v2/`) e aos validadores estáticos de linha de comando.
3. **Leitura obrigatória antes de editar:** inspecione as migrations de analytics, FSRS, caderno de erros e reportes em `supabase/migrations/`, além de `core/papiragram-analytics.js`, `core/papiragram-feed.js`, `core/papiragram-feed-engine.js`, `core/papiragram-cards.js`, `core/papiragram-shell.js`, `core/papiragram-progresso.js`, `core/papiragram-offline-queue.js`, `docs/metodologia-pedagogica.md` e `docs/arquitetura-progresso.md`.
4. **Fonte Única de Verdade (SSOT) e Paridade:** todas as constantes de regra (cota diária, janela de 20 respostas, tentativas, dias locais, `span_days`, tetos híbridos de cobertura, acurácia de promoção/histerese, trava condicional N2/N3 e critérios de revisão) devem ser centralizadas na função SQL pura `compute_topic_proficiency(...)` e espelhadas com exatidão em `PROFICIENCY_CONFIG` (`core/papiragram-analytics.js`), com teste automatizado de paridade cobrindo cada fronteira.
5. **Limpeza obrigatória:** isole qualquer script temporário em `.tmp-gemini-proficiency-v2/` e remova a pasta integralmente antes de encerrar.

---

## Fase 1 — Nova Metodologia Pedagógica v2 (Calibrada para ~1h/dia)

Implemente a matriz abaixo na função SQL central e em `PROFICIENCY_CONFIG` / `classify()` / `updateTopic()`. A avaliação ocorre sempre do estágio mais alto (`Perito`) para o mais baixo (`Novo`), exigindo o cumprimento **simultâneo** de todas as travas da linha.

### 1.1. Matriz Oficial de Estágios (`(user_id, node_id)`)

| Estágio | Tentativas válidas mín. | Cota diária válida / assunto | Dias distintos (fuso local) | Maturação mínima (`span_days` local) | Cobertura única (regra híbrida sobre catálogo aprovado `N`) | Acurácia para subir (janela de `20`) | Piso de retenção (histerese) | Travas extras |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Novo** | `0` | — | `0` | — | `0` | — | — | Estado inicial |
| **Descoberta** | `>= 1` | até `12/dia` | `>= 1` | `0` dias | `>= 1` | — | — | Primeiro contato válido |
| **Consolidação** | `>= 15` | até `12/dia` | `>= 3` | `>= 5` dias | `LEAST(CEIL(0.50 * N), 8)` | `>= 65%` (`13/20`) | — | `>= 70%` objetivas na janela* |
| **Dominado** | `>= 30` | até `12/dia` | `>= 7` | `>= 14` dias | `LEAST(CEIL(0.75 * N), 18)` | `>= 80%` (`16/20`) | `>= 70%` (`14/20`) | `>= 70%` objetivas na janela* |
| **Perito** | `>= 50` | até `12/dia` | `>= 12` | `>= 30` dias | `LEAST(CEIL(0.80 * N), 25)` | `>= 85%` (`17/20`) | `>= 75%` (`15/20`) | `>= 70%` objetivas* + Trava condicional N2/N3** |

*\*Regra de Flashcards vs. Questões Objetivas:* flashcards autoavaliados (`Lembrei` / `Esqueci`) contam normalmente para XP, ofensiva, `Descoberta` e volume, mas **não podem sozinhos promover para `Consolidação`, `Dominado` ou `Perito`**. Exija que pelo menos **`70%` da janela recente** seja composta por questões objetivas (`certo_errado` / `multipla_escolha`) sempre que o assunto possuir questões objetivas aprovadas suficientes no catálogo. Carrosséis (`carousel`) permanecem com peso zero na proficiência.

*\*\*Trava condicional de Dificuldade N2/N3 (Proteção da Fase 1):* para `Perito`, exija acurácia mínima de **`>= 75%`** em pelo menos **`3` tentativas válidas de Nível 2 ou Nível 3** **somente quando o assunto possuir `>= 5` questões aprovadas de Nível 2/3 cadastradas**. Enquanto o assunto estiver na Fase 1 (predominantemente Nível 1), essa trava não bloqueia o aluno.

### 1.2. Janela Recente de `20` Tentativas Válidas e Histerese Anti-"Efeito Ioiô"

* **Tamanho da janela:** amplie a janela recente de `10` para **`20` tentativas válidas** (ordenadas por `answered_at DESC, analytics_order DESC`). Enquanto o aluno possuir menos de `20` tentativas válidas no assunto, o denominador é o total disponível.
* **Histerese (usando `previous_stage` confirmado do assunto):**
  * Quem já está em **`Perito`** mantém `Perito` enquanto a acurácia recente permanecer **`>= 75%`** (`15/20`), desde que os demais critérios estruturais continuem atendidos. Abaixo de `75%`, desce para `Dominado` (ou para `Consolidação` se ficar abaixo de `70%`).
  * Quem já está em **`Dominado`** mantém `Dominado` enquanto a acurácia recente permanecer **`>= 70%`** (`14/20`). Abaixo de `70%`, desce para `Consolidação`.

---

## Fase 2 — Política de Cota Diária (`Soft Cap` de `12/dia`) e Modo Treino Livre

### 2.1. Blindagem Anti-*Stat-Padding* no Acumulador

* Cada assunto contabiliza no máximo **`12` tentativas válidas por `study_date` local** do usuário (`daily_valid_count <= 12`).
* **Até a 12ª tentativa elegível no dia (`is_proficiency_counted = true`):** alimenta `valid_attempts`, a janela de `20` respostas, `distinct_days`, `span_days` e o micro-ciclo de revisão.
* **A partir da 13ª tentativa elegível no mesmo dia e assunto (`is_proficiency_counted = false`):**
  * **NÃO** altera a janela de acurácia recente nem a contagem de `valid_attempts` (impede "lavar" a porcentagem respondendo questões fáceis em sequência no mesmo dia);
  * **CONTINUA** valendo normalmente para **XP**, **ofensiva diária**, **cooldown do card** e **Caderno de Erros**.

### 2.2. Comportamento no Motor do Feed (`core/papiragram-feed-engine.js` e `core/papiragram-feed.js`)

* **Feed Principal (`Para Você` / `Mistura`):**
  * A cota diária atua como **rebaixamento de prioridade (*soft cap*)**, nunca como bloqueio que esvazia o feed.
  * Assim que um assunto atingir `12` tentativas válidas no `study_date` atual, o ranqueador aplica penalidade de rotação (**`-350 pontos`**) naquele tópico para girar automaticamente para outros assuntos do ciclo com cota aberta.
  * Se **todos** os assuntos ativos do ciclo já tiverem atingido `12/dia`, o feed entra automaticamente em **Modo Treino Livre** e continua entregando cards espaçados normalmente.
* **Story da Matéria / Modo Foco (estudo direcionado):**
  * Nunca bloqueia ou expulsa o aluno. Prioriza assuntos da matéria que ainda têm cota aberta; quando o assunto focado (ou todos os da matéria) atingir `12/dia`, exibe uma pílula discreta e limpa no topo: **`Meta diária de fixação concluída · Modo treino livre`**, permitindo continuar estudando por XP e Caderno de Erros.

---

## Fase 3 — Unificação do Relógio de Revisão (`Revisar`) e Integração FSRS

1. **Fonte Única para `needs_review`:**
   * Para assuntos em `Dominado` ou `Perito`, `needs_review = true` é ativado quando:
     * Existir registro em `user_node_fsrs` com `due_date <= now()`; **OU**
     * *(Fallback estrito apenas quando não houver registro FSRS)* `now() - last_seen_at` exceder `14` dias (P1), `21` dias (P2) ou `30` dias (P3/padrão).
2. **Protocolo de Micro-Revisão para Limpar `Revisar` (Nunca Limpar com Erro):**
   * Uma tentativa incorreta (ou um acerto isolado por chute) **NÃO** apaga o selo `Revisar`.
   * Quando um assunto entra em `needs_review = true`, o acumulador inicia o controle de micro-revisão (`review_streak_attempts` e `review_streak_hits`).
   * O selo `needs_review` só é limpo quando o aluno completar **`3` tentativas válidas com pelo menos `2` acertos (`>= 66,7%`)** após a entrada em revisão (ou `1` acerto confirmado caso o assunto tenha menos de `4` questões aprovadas no catálogo), atualizando então o agendamento FSRS.

---

## Fase 4 — Arquitetura SQL Consolidada, Correção dos 7 Bugs da Auditoria e Backfill

Crie uma nova migration SQL consolidada e idempotente em `supabase/migrations/` (garantindo que uma instalação limpa do zero funcione em ordem cronológica) resolvendo integralmente os 7 pontos críticos da auditoria:

1. **SSOT SQL, Convergência das RPCs e Ordem Limpa de Migrations:**
   * Crie a função pura `compute_topic_proficiency(...)` como única fonte de verdade das regras da Fase 1.
   * Converja `get_user_analytics_snapshot(p_exam_template_id uuid, p_days integer, p_include_catalog boolean)` para uma única implementação SQL, fazendo a assinatura de 2 argumentos delegar diretamente para a de 3 argumentos (zero duplicação).
   * Resolva a dependência invertida entre `20261210182659` e `20261210235000` para garantir replay limpo do banco.
2. **Ocultação Automática de Tópicos Zerados para Alunos:**
   * Na RPC de catálogo voltada ao aluno (`get_user_analytics_snapshot(..., p_include_catalog := true)`) e nas consultas de taxonomia que alimentam `Progresso`, `Montar meu feed` e `Stories`, filtre automaticamente nós folha sem conteúdo aprovado (`approved_questions_count > 0`, e oculte disciplinas que ficarem com `0` tópicos ativos).
   * **Atenção:** o **Studio Editorial** (`get_studio_catalog_summary()`) deve continuar enxergando **100% da árvore**, inclusive tópicos zerados.
3. **Validação de Gabarito no Servidor (`submit_card_answer`):**
   * Para cards objetivos (`certo_errado` / `multipla_escolha`), calcule `is_correct` **exclusivamente no servidor** comparando `p_selected_option` com `feed_cards.content_payload->>'gabarito'`, ignorando `p_is_correct` enviado pelo cliente.
   * Reserve `p_is_correct` enviado pelo cliente exclusivamente para `flashcard`.
4. **Fuso Horário Local do Perfil (`study_date`) e Timestamp da Fila Offline:**
   * Substitua o agrupamento em `UTC` pelo fuso horário do perfil do usuário (`COALESCE(NULLIF(profile.timezone, ''), 'America/Sao_Paulo')`) na contagem de `distinct_days`, `span_days` e cota diária de `12` tentativas.
   * Aceite `p_answered_at` original enviado por `core/papiragram-offline-queue.js` com trava de sanidade no servidor (`p_answered_at <= now() + interval '5 minutes'` e `p_answered_at >= GREATEST(user_created_at, now() - interval '7 days')`), impedindo colapso de dias distintos na sincronização offline.
5. **Estabilidade de Cobertura sob Mutação Editorial:**
   * Na contagem de questões únicas respondidas (`EXISTS`), exija explicitamente `uci.node_id = target_node_id` e `uci.invalidated_at IS NULL`, evitando que a movimentação de um card entre assuntos distorça a cobertura de outro tópico. Mantenha `NULLIF` / `COALESCE` contra divisão por zero.
6. **Expurgo Retroativo Real de Cards Contestados / Anulados:**
   * Adicione suporte a invalidação (`invalidated_at timestamptz`) em `user_card_interactions`.
   * Crie a função `recompute_topic_analytics_for_card(p_card_id uuid)` acionada quando um card entra em quarentena/anulação via curadoria (`v_card_reports_queue`): marca as interações daquele card como invalidadas, remove pendências dele do Caderno de Erros e recalcula deterministicamente o `analytics_topic` dos usuários afetados.
7. **Script de Backfill Determinístico na Migration:**
   * Reprocesse as interações históricas existentes em `user_card_interactions` em ordem cronológica por `(user_id, node_id)` para popular os novos campos do JSONB `analytics_topic` (janela de `20`, cota diária de `12/dia` no fuso do perfil, `previous_stage` e contadores de micro-revisão), garantindo transição 100% consistente sem perda de histórico.

---

## Fase 5 — Sincronização Frontend, Unificação de Superfícies e Cooldown

1. **Paridade Estrita (`core/papiragram-analytics.js`):**
   * Atualize `PROFICIENCY_CONFIG`, `classify()` e `updateTopic()` para refletir exatamente a janela de `20`, a cota de `12/dia` (`is_proficiency_counted`), a histerese, a trava de `70%` objetivas, a trava condicional N2/N3 e o protocolo de micro-revisão na projeção otimista.
2. **Fim das Divergências entre Superfícies (`core/papiragram-feed.js`, `core/papiragram-cards.js`, `core/papiragram-shell.js`, `core/papiragram-progresso.js`):**
   * Remova a heurística paralela `topicProficiencyLevel()` na busca do Feed que convertia `FSRS mastered` direto em `Dominado` ou usava `1` e `8` repetições brutas.
   * Garanta que **cabeçalho do card**, **busca do Feed**, **contador de revisão no Shell** e **tela de `Progresso`** consumam exclusivamente o mesmo snapshot oficial (`get_user_analytics_snapshot`), mantendo `user_node_fsrs` dedicado ao agendamento.
3. **Correção do Cooldown Local em `prepare()` (`core/papiragram-feed-engine.js`):**
   * Substitua a busca genérica das últimas `100` interações recentes por uma consulta/RPC enxuta que retorne **apenas a última interação de cada `card_id` candidato** no lote, eliminando perda silenciosa de cooldown quando há repetições concentradas em poucos cards.

---

## Fase 6 — Matriz de Testes de Fronteira, Documentação Obrigatória e Cache PWA

1. **Bateria de Testes Unitários em Node (`.tmp-gemini-proficiency-v2/test-proficiency-v2.js`):**
   * **Fronteiras de estágio:** valide todas as transições `Novo → Descoberta → Consolidação → Dominado → Perito` com a janela de `20` respostas;
   * **Cota diária (`12/dia`) e Anti-*Stat-Padding*:** confirme que a 13ª tentativa no mesmo `study_date` local não altera a acurácia recente nem a contagem de `valid_attempts`;
   * **Fuso horário local:** confirme que `19h55` e `20h05` em `America/Manaus` (`UTC-4`) contam como **`1` único dia** (e não `2` dias UTC);
   * **Expansão do catálogo em fases (`12 → 50 → 100` questões):** confirme que o teto híbrido (`18` para `Dominado`, `25` para `Perito`) impede rebaixamento automático quando novos lotes são publicados;
   * **Histerese:** confirme que `Perito` caindo para `78%` (`16/20` → `15.6`) / `75%` (`15/20`) mantém `Perito`, e caindo para `70%` (`14/20`) rebaixa para `Dominado`;
   * **Flashcards e Trava N2/N3:** confirme o bloqueio com `< 70%` de objetivas na janela e a ativação condicional da trava N2/N3 apenas quando `n2_n3_catalog >= 5`;
   * **Micro-revisão `Revisar`:** confirme que `1` erro ou `1` acerto isolado não limpa `needs_review`, e que `2/3` acertos (`>= 66,7%`) limpa o selo;
   * **Expurgo de card anulado:** confirme que invalidar um card recalcula a janela de `20` sem penalizar o aluno.
2. **Atualização Completa da Documentação do Projeto (OBRIGATÓRIO):**
   * **`docs/metodologia-pedagogica.md`:** documente a tabela v2 completa calibrada para ~1h/dia, cota de `12/dia` + Modo Treino Livre, janela de `20` respostas, teto híbrido, histerese, regra de flashcards e N2/N3 condicional, unificação `Revisar` + FSRS com micro-revisão de 3 questões, ocultação de tópicos zerados e política de expurgo de questões anuladas.
   * **`docs/arquitetura-progresso.md`:** documente `compute_topic_proficiency(...)`, a RPC unificada `get_user_analytics_snapshot`, a validação server-side de gabarito, `study_date` no fuso do perfil, suporte a `p_answered_at` offline, `recompute_topic_analytics_for_card`, o backfill determinístico, a remoção de `topicProficiencyLevel()` e o novo cooldown por `card_id` em `prepare()`.
   * **`core/papiragram-analytics.js` (`getProficiencyGuide()`):** atualize os textos curtos do Bottom Sheet explicativo no app para refletir fielmente a metodologia v2 em linguagem clara para o estudante.
3. **Cache PWA e Encerramento Limpo:**
   * Incremente a versão de cache em `sw.js` e sincronize os `?v=` em `reels.html` e `progresso.html`.
   * Remova `.tmp-gemini-proficiency-v2/` integralmente, confirme `git status -s` limpo de arquivos temporários e execute **apenas** os 5 validadores estáticos de linha de comando (`node --check` em `core/*.js` e `sw.js`, `check-papiragram-css.js`, `check-design-system.py`, `check-bateria.py`, `check-catalog.py`) confirmando código `0`.