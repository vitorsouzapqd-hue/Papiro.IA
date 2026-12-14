# Especificação Completa de Produto e Engenharia — Papiragram (V1 Definitiva)

> **Status do Documento:** Documento Mestre Único (Fonte Única da Verdade para Engenharia e IA de Código no Antigravity)
>
> **Natureza da Execução:** **Atualização Incremental / Refatoração Controlada** de um aplicativo já existente. **NÃO recrie o projeto do zero**, **NÃO sobrescreva** o design system, as rotas base ou a autenticação que já funcionam, e **NÃO gere nem execute migrações SQL** (o banco de dados no Supabase já está 100% migrado, auditado, indexado para 100k+ questões e blindado).
>
> **Backend:** Supabase (PostgreSQL, Auth, Storage, Realtime, RLS, Triggers, Views e 5 RPCs já provisionados e validados).

---

## 1. Visão Geral, Proposta de Valor e Princípios Inegociáveis

O **Papiragram** é um aplicativo web mobile-first (PWA) de estudo ativo para concursos públicos no formato de **feed vertical contínuo com snap-scroll** (experiência de consumo inspirada em Reels/TikTok/Instagram), operado por um motor de repetição espaçada (**FSRS-J**), remediação imediata de erros (**Protocolo Sanduíche**), hub visual de estatísticas e gamificação de retenção.

### 1.1 Princípios de Arquitetura

1. **Mobile-First e Fricção Zero:** Toda interação principal (responder questão, deslizar carrossel, votar em enquete, avançar para o próximo card) deve ser executável com uma única mão (polegar) em sessões curtas de 2 a 15 minutos.
2. **Integridade Pedagógica Acima da Gamificação:** Nenhum item de loja ou mecânica de jogo pode distorcer o cálculo de retenção do algoritmo FSRS-J. Auxílios como *"50/50"* ou *"pular questão"* são **permanentemente vetados** e qualquer rastro deles deve ser removido.
3. **Segurança Server-Side (Zero Trust no Cliente):** Moedas, status Pro, compras, inventário, sorteios, paywall do Explorar e paywall das Estatísticas são governados por Triggers e RPCs `SECURITY DEFINER` no PostgreSQL. O frontend **nunca** calcula saldo final nem envia `UPDATE` direto para colunas sensíveis.

---

## 2. Arquitetura do Banco de Dados (Supabase — Schema Real Auditado)

Todas as tabelas, ENUMs, políticas RLS, triggers, índices (parciais e GIN para 100k+ questões), views e RPCs abaixo **já existem no banco**. Use **exatamente** estes nomes.

### 2.1 Tipos ENUM Existentes (Usar Valores Exatos)

| ENUM no PostgreSQL | Valores Válidos |
| :--- | :--- |
| `card_status_enum` | `'gerado_ia'`, `'aprovado'`, `'desatualizado'` |
| `card_type_enum` | `'question'`, `'carousel'`, `'short_post'`, `'poll'`, `'photo_post'` |
| `difficulty_tier_enum` | `'letra_lei'`, `'lei_seca_modificada'`, `'cebraspe'`, `'fgv'`, `'fcc_outras'` |

> **Regra Obrigatória de Leitura:** O feed do aluno consome **exclusivamente** registros de `feed_cards` onde `status = 'aprovado'` (nunca `'published'`).

### 2.2 Mapa Exato de Tabelas, Views e Storage

* **`papiragram_profiles`** — Perfil estendido do aluno (`user_id` referencia `auth.users`).
  * Colunas: `user_id`, `display_name`, `avatar_url`, `timezone`, `is_pro`, `is_admin`, `is_league_private`, `lives`, `last_life_lost_at`, `coins`, `streak_count`, `streak_freeze_count`, `freeze_fragments`, `last_goal_completed_date`, `daily_questions_count`, `current_combo_count`, `xp_boost_expires_at`, `total_xp`, `weekly_xp`, `lifetime_questions_count`, `trial_questions_limit`, `career_group`, `unlocked_badges` (`jsonb`), `equipped_badge`, `equipped_title`, `equipped_frame`, `created_at`, `updated_at`.
* **`exam_templates`** e **`exam_template_nodes`** — Templates de editais disponíveis (`id`, `title`, `category`, `description`, `career_group`, `is_active`) e seus nós vinculados (`template_id`, `node_id`).
* **`taxonomy_nodes`** — Árvore hierárquica de disciplinas, assuntos e tópicos folha (`id`, `parent_id`, `level`, `name`, `slug`, `handle`, `avatar_url`, `sort_order`, `is_active`).
* **`user_active_nodes`** — Tópicos do edital ativo do aluno (`user_id`, `node_id`, `discipline_id`, `created_at`).
* **`user_node_fsrs`** — Estado do algoritmo FSRS-J por usuário e por tópico folha (`user_id`, `node_id`, `discipline_id`, `focus_state`, `stability`, `difficulty`, `elapsed_days`, `scheduled_days`, `reps`, `lapses`, `fsrs_state`, `due_date`, `last_review_at`, `last_error_at`, `needs_sandwich_reinforcement`).
* **`feed_cards`** — Repositório de conteúdo pedagógico (`id`, `card_type`, `status`, `discipline_id`, `primary_node_id`, `secondary_node_ids`, `difficulty_tier`, `content_payload`, `ai_batch_id`, `reviewed_by`, `created_at`, `updated_at`).
* **`onboarding_sequence_cards`** — Trilha coreografada das 10 questões iniciais (`id`, `exam_template_id`, `step_order`, `card_id`, `reinforcement_card_id`, `bonus_card_id`, `is_trap`, `trap_accuracy_label`, `is_active`, `created_at`).
* **`user_card_interactions`** — Histórico de respostas e consumo (`id`, `user_id`, `card_id`, `node_id`, `is_correct`, `xp_earned`, `is_liked`, `feed_source` — `'for_you' | 'explore' | 'weekend_challenge'`, `answered_at`, `synced_at`).
  * **Trigger ativo (`trg_sync_user_daily_stats`):** Ao inserir em `user_card_interactions`, o PostgreSQL atualiza automaticamente `user_daily_stats` respeitando o `timezone` do perfil. **Sempre envie `feed_source` corretamente** no `INSERT`.
* **`user_daily_stats`** — Agregação diária para gráficos em `< 50ms` (`user_id`, `stat_date`, `questions_answered`, `questions_correct`, `explore_answered`, `explore_correct`, `xp_earned`, `batches_completed`, `study_seconds`). RLS permite apenas `SELECT` pelo próprio usuário.
* **`user_saved_cards`** — Cards salvos pelo usuário (`user_id`, `card_id`, `saved_at`).
* **`user_daily_quests`** — Missões diárias (`id`, `user_id`, `quest_date`, `quest_code`, `target_value`, `current_value`, `reward_coins`, `is_claimed`).
* **`store_items`** — Catálogo da loja interna (5 itens ativos: `id`, `code`, `name`, `description`, `price_coins`, `category`, `slot`, `max_quantity`, `image_url`, `is_active`).
* **`user_inventory`** — Itens adquiridos (`id`, `user_id`, `item_id`, `quantity`, `slot`, `is_equipped`, `created_at`).
  * Índice único parcial `idx_user_equipped_slot` em `(user_id, slot) WHERE is_equipped = true AND slot IS NOT NULL` garante **apenas 1 item equipado por slot cosmético**.
* **`leagues`**, **`league_members`** e **View `league_leaderboard`** — Ranking pronto para leitura (`league_id`, `user_id`, `display_name`, `avatar_url`, `weekly_xp`, `tier_level`, `is_private`, `equipped_frame`, `equipped_title`, `equipped_badge`).
* **`user_state`** — Estado auxiliar chave-valor (`user_id`, `key`, `value`, `updated_at`).
* **Storage Bucket `papiragram-media`** — Bucket público para imagens de `photo_post`, avatares e futuras skins (`/avatars/skins/` na V2).

### 2.3 Blindagem de Segurança e Triggers Ativos

* **Trigger `trg_protect_profile_columns`:** Em qualquer `UPDATE` autenticado em `papiragram_profiles`, o PostgreSQL sobrescreve silenciosamente `NEW.is_pro`, `NEW.coins` e `NEW.freeze_fragments` com os valores `OLD`.
  * **Regra para o Frontend:** Remova qualquer `UPDATE` direto em `is_pro`, `coins` ou `freeze_fragments`.
* **Chaves de Ambiente:** Use **apenas** `SUPABASE_URL` e `SUPABASE_ANON_KEY` no cliente. `SUPABASE_SERVICE_ROLE_KEY` é estritamente proibida no frontend.

### 2.4 Contratos das 5 Funções RPC (Todas usam `auth.uid()` internamente)

1. **`supabase.rpc('get_onboarding_sequence', { p_exam_template_id?: string | null })`**
   * Retorna `{ success, is_onboarding_active, lifetime_questions_count, trial_questions_limit, steps: [{ step_order, is_trap, trap_accuracy_label, already_answered, card, reinforcement_card, bonus_card }] }`.
2. **`supabase.rpc('purchase_store_item', { p_item_code: string })`**
   * **Sucesso:** `{ "success": true, "item_code": "streak_freeze", "remaining_coins": 250 }`
   * **Erros:** `{ "success": false, "error": "Moedas insuficientes." | "Limite máximo atingido." | "Item indisponível." | "Usuário não autenticado." }`
3. **`supabase.rpc('open_papiro_vault')`**
   * **60% Moedas (15–50):** `{ "reward_type": "coins", "amount": 32 }`
   * **25% Dobro de XP (15 min):** `{ "reward_type": "double_xp_15m", "amount": 1 }`
   * **15% Fragmento de Congelamento:** `{ "reward_type": "freeze_fragment", "current_fragments": 2 }` ou `{ "reward_type": "streak_freeze_crafted", "amount": 1 }` (ao completar 3).
4. **`supabase.rpc('get_user_analytics_dashboard', { p_days: 7 | 30 | 90 | 365, p_tz: string })`**
   * Envie `p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone`.
   * **Free (`is_pro = false`):** Retorna `summary` + todos os blocos avançados como `null`.
   * **Pro (`is_pro = true`):** Retorna `summary`, `heatmap` (60 dias), `timeline_series`, `edital_thermometer`, `sandwich_index` (janela de 90 dias), `discipline_radar` e `bottleneck`.
5. **`supabase.rpc('get_explore_feed', { p_mode, p_discipline_id, p_node_id, p_difficulty_tier, p_limit, p_offset })`**
   * `p_mode`: `'browse' | 'saved' | 'errors' | 'light_review'`.
   * **Free (`is_pro = false`):** `{ success: false, code: "PRO_REQUIRED", error: "A aba Explorar é exclusiva do plano Pro." }`.
   * **Pro (`is_pro = true`):** `{ success: true, mode, count, items: [...] }` ordenado por **1º inéditos → 2º errados mais antigos → 3º acertados mais antigos**.

---

## 3. Contratos JSONB (`feed_cards.content_payload`) e Renderizadores

Cada `card_type` possui um componente dedicado em tela cheia dentro do feed vertical:

1. **`question`:** `{ banca, ano, orgao, formato: 'certo_errado' | 'multipla_escolha', enunciado, alternativas: [{ id, texto }], gabarito, comentario, ponto_chave }`.
   * Ao tocar em uma alternativa, trava novas seleções, destaca verde/vermelho, expande automaticamente `comentario` + `ponto_chave`, grava em `user_card_interactions` (com `feed_source` correto), atualiza `user_node_fsrs` e dispara Combos, Vidas e Protocolo Sanduíche.
2. **`carousel`:** `{ titulo, handle, slides: [{ ordem, titulo, corpo }] }`.
   * Swipe horizontal com indicador de progresso no topo. Ao chegar ao último slide, marca como consumido (`+3 XP` uma única vez).
3. **`short_post`:** `{ handle, autor, texto, tag }`.
   * Layout estilo tweet com botão *"Anotei"* / *"Salvo"* (`+3 XP` uma única vez).
4. **`poll`:** `{ handle, pergunta, opcoes: [{ id, texto }], gabarito, explicacao }`.
   * Ao votar, revela a correta + `explicacao`. **Não desconta vida em caso de erro.**
5. **`photo_post`:** `{ handle, titulo, image_url, legenda, tag? }`.
   * Exibe imagem do bucket `papiragram-media` com legenda e suporte a zoom leve.

---

## 4. Funil de Cadastro (3 Passos) + Onboarding Coreografado (Golden Path)

### 4.1 Configuração Inicial (3 Passos)

Disparado automaticamente após login/cadastro quando o aluno ainda não possui registros em `user_active_nodes` (ou `career_group` nulo):

1. **Passo 1 — Carreira (`career_group`):** Cards grandes (**Policial**, **Tribunais**, **Fiscal**, **Geral**). Salva `career_group` em `papiragram_profiles`.
2. **Passo 2 — Edital Alvo (`exam_templates`):** Lista editais filtrados por `career_group` (com opção de ver todos). Ao selecionar, copia os nós de `exam_template_nodes` para `user_active_nodes`.
3. **Passo 3 — Meta Diária:** **Leve** (5 min / 5 questões), **Constante** (15 min / 15 questões — recomendado) ou **Intensivo** (30 min / 30 questões).
4. **Inicialização:** Inicializa os **4 primeiros tópicos folha** do edital em `user_node_fsrs` e redireciona imediatamente para a 1ª questão da aba **Para Você**.

### 4.2 Regras Técnicas do Onboarding Coreografado (10 Questões Iniciais)

Enquanto `lifetime_questions_count < trial_questions_limit` (padrão: `10`), a aba **Para Você** **NÃO** usa o sorteio FSRS-J — ela consome **`get_onboarding_sequence(p_exam_template_id)`** para garantir que 100% dos novos usuários vivam a curva emocional completa em menos de 4 minutos: **Fluidez → Choque + Sanduíche → Redenção → Confiança → Raio-X → Paywall**.

* **Retomada automática:** A RPC devolve `already_answered: true/false` por passo, retomando exatamente de onde o usuário parou caso feche o app.
* **Erro em passo com `reinforcement_card` (Q3 e Q7):** Exibe o comentário técnico e injeta imediatamente o `reinforcement_card` (Carrossel visual de 3 telas) antes da questão de validação (Q4 ou Q8).
* **Acerto em passo com `is_trap === true` (Q3 e Q7):** Nunca forçar erro artificial. Exibir selo de reconhecimento usando `trap_accuracy_label` (ex.: *"Apenas 20% acertam essa de primeira"*).
* **Garantia de Respiro Visual (Aluno Invicto até a Q5):** Se o usuário completar a **Q5** sem nenhum erro acumulado nos passos 1 a 5, injetar automaticamente o `bonus_card` do Passo 5 antes de avançar para a Q6.
* **Registro no Banco:** Todas as respostas do onboarding são gravadas em `user_card_interactions` com `feed_source = 'for_you'`.
* **Chaveamento:** Ao concluir a Q10 (`lifetime_questions_count >= 10`), exibe o **Paywall com Raio-X de Calibração**. A partir da questão 11 (usuário Pro), o controle passa 100% para o motor **FSRS-J**.

### 4.3 Roteiro Completo de Conteúdo (Tronco Comum: Português, Constitucional e Administrativo)

| Passo | Matéria | Assunto | Nível / Acerto | `is_trap` | Papel na Experiência |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **Q1** | Constitucional | Art. 5º, XI — Inviolabilidade de domicílio | Fácil (~85%) | `false` | Quebra de gelo e atrito zero |
| **Q2** | Português | Crase proibida antes de verbo | Fácil (~85%) | `false` | Ritmo e primeiro combo |
| **Q3** | Administrativo | Anulação vs. Revogação (Judiciário) | Difícil (~20%) | **`true`** | **1º Choque** → dispara Carrossel 1 |
| **Q4** | Administrativo | Súmula 473 do STF | Fácil (~90%) | `false` | **1ª Redenção** (validação imediata) |
| **Q5** | Português | Vírgula entre sujeito e verbo | Médio (~70%) | `false` | Estabilização (+ Carrossel Bônus se invicto) |
| **Q6** | Constitucional | Remédios Constitucionais (*Habeas Data*) | Médio (~70%) | `false` | Profundidade de prova real |
| **Q7** | Português | Verbo *haver* impessoal em locução | Difícil (~25%) | **`true`** | **2º Choque** → dispara Carrossel 2 |
| **Q8** | Português | Concordância (*haver* vs. *existir*) | Fácil (~90%) | `false` | **2ª Redenção** (validação imediata) |
| **Q9** | Constitucional | Cargos privativos de brasileiro nato | Médio-Fácil (~80%) | `false` | Aceleração final do combo |
| **Q10** | Administrativo | Poder de Polícia (Autoexecutoriedade) | Médio-Fácil (~80%) | `false` | Clímax → Raio-X de Calibração → Paywall |

#### Textos Oficiais das 10 Questões + 3 Carrosséis (Padrão Cebraspe — Certo/Errado)

* **Passo 1 — Constitucional (`letra_lei`):** *"A casa é asilo inviolável do indivíduo; contudo, em caso de flagrante delito ou desastre, ou para prestar socorro, é permitido nela ingressar sem o consentimento do morador, a qualquer hora do dia ou da noite."* → **CERTO.** (Art. 5º, XI, CF/88. Apenas determinação judicial exige ingresso durante o dia.)
* **Passo 2 — Português (`letra_lei`):** *"No trecho 'O candidato passou à revisar o edital diariamente', o emprego do acento indicativo de crase em 'à' está gramaticalmente correto."* → **ERRADO.** (Crase é proibida antes de verbos.)
* **Passo 3 — Administrativo (`cebraspe` | `is_trap = true` | Selo: `"Apenas 20% acertam essa de primeira"`):** *"O Poder Judiciário, no exercício de sua função jurisdicional típica, pode revogar ato administrativo discricionário editado pelo Poder Executivo quando verificar que ele se tornou inconveniente ao interesse público."* → **ERRADO.** (O Judiciário só pode anular por ilegalidade; revogação por mérito é privativa da Administração.)
  * *Carrossel de Reforço do Passo 3 (`Anulação vs. Revogação em 10 segundos`):*
    * **Slide 1:** *Anular ≠ Revogar.* O Cebraspe troca essas duas palavras o tempo todo para testar os limites do controle judicial.
    * **Slide 2:** **Anulação (Ilegalidade):** Ato com vício de lei. Pode ser feita pela Administração ou pelo Judiciário. Efeitos retroativos (*ex tunc*).
    * **Slide 3:** **Revogação (Mérito):** Ato legal, mas inconveniente. Só a própria Administração faz. O Judiciário nunca revoga ato do Executivo (*ex nunc*).
* **Passo 4 — Administrativo (`letra_lei`):** *"A Administração Pública pode anular seus próprios atos quando eivados de vícios que os tornam ilegais, bem como revogá-los, por motivo de conveniência ou oportunidade, respeitados os direitos adquiridos."* → **CERTO.** (Súmula 473 do STF.)
* **Passo 5 — Português (`cebraspe`):** *"Na frase 'Os servidores aprovados no último concurso nacional, tomaram posse na semana passada', a vírgula empregada é obrigatória para destacar a extensão do sujeito."* → **ERRADO.** (Nunca se separa o sujeito do verbo por uma única vírgula.)
  * *Carrossel Bônus do Passo 5 (`3 regras de vírgula que salvam pontos` — apenas se invicto até a Q5):*
    * **Slide 1:** Em provas da área policial e de tribunais, pontuação raramente cobra exceção rara — cobra estrutura básica.
    * **Slide 2:** **Proibição absoluta:** Nunca separe sujeito do verbo nem verbo do complemento.
    * **Slide 3:** **Explicativa vs. Restritiva:** Com vírgula, refere-se a todos do grupo; sem vírgula, restringe a apenas uma parte.
* **Passo 6 — Constitucional (`letra_lei`):** *"O habeas data é o remédio constitucional adequado para assegurar o conhecimento de informações relativas à pessoa do impetrante constantes de registros ou bancos de dados de entidades governamentais ou de caráter público."* → **CERTO.** (Art. 5º, LXXII, CF/88.)
* **Passo 7 — Português (`cebraspe` | `is_trap = true` | Selo: `"Apenas 24% acertam essa de primeira"`):** *"A oração 'Devem haver soluções mais rápidas para o problema' respeita a norma-padrão da língua portuguesa quanto à concordância verbal, pois o verbo auxiliar concorda com o termo 'soluções'."* → **ERRADO.** (O verbo *haver* impessoal transmite a impessoalidade ao auxiliar: *"Deve haver soluções"*.)
  * *Carrossel de Reforço do Passo 7 (`O efeito do verbo HAVER em 10 segundos`):*
    * **Slide 1:** No sentido de *existir*, *haver* não tem sujeito e fica travado na 3ª pessoa do singular.
    * **Slide 2:** Na locução verbal, o auxiliar herda a impessoalidade. Errado: *"Podem haver erros"*. Certo: **"Pode haver erros"** / **"Deve haver soluções"**.
    * **Slide 3:** O verbo **EXISTIR** é pessoal e vai ao plural normalmente (**"Devem existir soluções"**). Só o *haver* trava no singular.
* **Passo 8 — Português (`cebraspe`):** *"Em conformidade com a norma-padrão, está correta a concordância verbal na frase 'Pode haver novas alterações no cronograma, mas devem existir avisos prévios'."* → **CERTO.** (*Pode haver* no singular + *devem existir* no plural.)
* **Passo 9 — Constitucional (`lei_seca_modificada`):** *"O cargo de Ministro de Estado da Defesa é privativo de brasileiro nato, ao passo que o de Presidente do Senado Federal pode ser ocupado por brasileiro naturalizado."* → **ERRADO.** (Ambos são privativos de brasileiro nato — Art. 12, § 3º, CF/88, mnemônico **MP3.COM**.)
* **Passo 10 — Administrativo (`cebraspe`):** *"A autoexecutoriedade, atributo do poder de polícia, permite à Administração Pública executar diretamente determinadas decisões administrativas, independentemente de prévia autorização judicial, quando prevista em lei ou em situações de urgência."* → **CERTO.** (Dispensa ordem judicial prévia, salvo exceções como cobrança forçada de multas.)

---

## 5. Motor Pedagógico: FSRS-J, Janela de Foco e Protocolo Sanduíche

### 5.1 Sessões em Lotes e Janela de Foco

* **1 Lote = 10 cards.** Ao finalizar, exibe **Card de Resumo de Lote** (acertos, XP, combo máximo e progresso rumo ao 3º lote).
* **Janela de Foco:** No modo **Para Você**, mantém exatamente **até 4 tópicos folha ativos simultaneamente** em `user_node_fsrs`.
* **Desbloqueio Progressivo:** Quando um tópico ativo atinge **`stability >= 7`**, ele passa para **Manutenção Espaçada** (retornando apenas quando `due_date <= now()`) e o sistema desbloqueia automaticamente o próximo tópico folha de `user_active_nodes`.

### 5.2 Atualização do FSRS-J (`user_node_fsrs`)

* **Erro (`is_correct = false`):** Rating `1 (Again)` → incrementa `lapses`, reduz `stability`, aumenta `difficulty`, marca `last_error_at = now()` e `needs_sandwich_reinforcement = true`.
* **Acerto > 75s:** Rating `2 (Hard)` → aumento moderado de `stability`.
* **Acerto 15s–75s:** Rating `3 (Good)` → progressão padrão de `stability`.
* **Acerto < 15s (tópico já revisado):** Rating `4 (Easy)` → bônus multiplicador na `stability`.

### 5.3 Protocolo Sanduíche (Remediação Imediata de Erros)

Sempre que o aluno erra uma `question` no modo **Para Você** (ou quando o toggle estiver ativo no *Explorar*):

1. Exibe o comentário técnico normalmente.
2. Injeta dinamicamente na fila em memória logo após `currentIndex`:
   * **`currentIndex + 1`:** 1 card de reforço (`carousel`, `short_post` ou `poll`) do mesmo `primary_node_id`.
   * **`currentIndex + 2`:** 1 nova `question` (diferente da errada) do mesmo `primary_node_id` para validação imediata.
3. **Fallback:** Se não houver reforço inédito no `primary_node_id`, reapresentar o reforço prioritário do nó ou buscar no nó pai (`parent_id`).

---

## 6. Abas do Feed: "Para Você" vs. "Explorar"

### 6.1 Matriz de Regras

| Regra | Aba "Para Você" (`feed_source = 'for_you'`) | Aba "Explorar" (`feed_source = 'explore'`) |
| :--- | :--- | :--- |
| **Acesso legado** | Free (10 questões coreografadas) e Pro (completo) | **Exclusiva Pro** (enforced na RPC `get_explore_feed`) |
| **Abertura do App** | **Sempre abre aqui** | Acessada sob demanda pelo toggle superior |
| **Protocolo Sanduíche** | Obrigatório | Opcional (toggle no topo do feed) |
| **XP por Acerto** | **100% do XP base** (+10 XP) | **Trava Anti-Farm: 20% do XP base** (+2 XP) |
| **Moedas e Cofre** | Conta normalmente | **Zero moedas** e **não conta** para o Cofre do Papiro |
| **Ofensiva Diária** | Conta normalmente | **Conta normalmente** (não pune o assinante Pro) |
| **Janela de Foco** | Controlada automaticamente | **Não bagunça** os 4 tópicos ativos do *Para Você* |

### 6.2 Experiência e Atalhos do Modo "Explorar"

* **Atalhos Inteligentes no Topo:**
  1. **Seus Salvos** (`p_mode: 'saved'` — lê `user_saved_cards`).
  2. **Caderno de Erros** (`p_mode: 'errors'` — questões erradas em `user_card_interactions`).
  3. **Modo Revisão Leve** (`p_mode: 'light_review'` — apenas `carousel`, `short_post` e `photo_post`).
* **Filtros de Estilo de Cobrança (`p_difficulty_tier`):** *Aquecimento* (`letra_lei`), *Caça-Pegadinha* (`lei_seca_modificada`) e *Simulado Seco* (`cebraspe` / `fgv`).
* **Árvore Visual com Termômetro FSRS:** Lista as disciplinas do edital ativo; ao abrir uma disciplina, exibe os tópicos folha com badge de status real de `user_node_fsrs` (**Ponto Crítico**, **Em Fixação**, **Consolidado** ou **Novo**).
* **Pontes Inteligentes:**
  * Se houver revisões vencidas (`due_date <= now()`), exibir pílula discreta no topo do *Explorar*: *"X revisões vencendo no Para Você"*.
  * Se errar 3 questões seguidas de um tópico no *Explorar*, exibir card discreto: *"Esse assunto travou. Quer puxar para a sua fila prioritária do Para Você?"*.

---

## 7. Gamificação, Economia, Loja e Ligas

### 7.1 Vidas e Combos

* **Free:** 5 vidas (recarga +1 a cada 4h via `last_life_lost_at`). **Pro:** Vidas Infinitas (`∞`).
* **Combos de Precisão:**
  * 3 acertos: *"Tá papirando bonito"* (`+2 XP`).
  * 5 acertos: *"Nem a banca maldosa segura"* (`+5 XP`).
  * 10 acertos (Lote Perfeito): *"Aposenta a caneta, gabaritou!"* (`+15 XP` + `10 moedas`).
  * Quebra de combo (5+): *"Caiu na pegadinha clássica. Respira e segue o jogo."*

### 7.2 Cofre do Papiro e Loja (`store_items` + `user_inventory`)

* **Cofre do Papiro:** Disparado ao concluir o **3º lote do dia** no modo *Para Você*. Chama `supabase.rpc('open_papiro_vault')`.
* **5 Itens Oficiais da Loja (chamar exclusivamente `purchase_store_item`):**
  1. `streak_freeze` (150 moedas, consumível, máx 2)
  2. `double_xp_15m` (100 moedas, consumível, máx 5 — timer visível no topo quando ativo)
  3. `frame_gold` (300 moedas, cosmético, slot `'moldura'`, máx 1)
  4. `title_concurseiro_raiz` (450 moedas, cosmético, slot `'titulo'`, máx 1)
  5. `title_terror_banca` (800 moedas, cosmético, slot `'titulo'`, máx 1)
* **Regra de Equipar Cosméticos:** Antes de marcar `is_equipped = true` em `user_inventory`, desmarcar qualquer outro item do mesmo `slot` (para respeitar `idx_user_equipped_slot`) e sincronizar `equipped_frame` ou `equipped_title` em `papiragram_profiles`.
* **V2 (NÃO implementar agora):** Manter compatibilidade com `slot = 'skin'` e pasta `/avatars/skins/` no bucket `papiragram-media`.

### 7.3 Ligas com Ranking e Desafio de Fim de Semana

> A especificação oficial da feature está em [Ligas](LIGAS.md), separando estado atual do repositório e do banco, Fase 1 e Fase 2.

* **Ligas Semanais (`/ligas`):** Consome `league_leaderboard` exibindo avatar, `equipped_frame`, `equipped_title`, `equipped_badge` e `weekly_xp`. O modelo aprovado para a Fase 1 adota **Ligas Semanais com 6 elos** (`Bronze`, `Prata`, `Ouro`, `Platina`, `Diamante` e `Desafiante`), ciclo de segunda `00h00` a domingo `23h59` (Brasília), economia anti-"farm", Modo Foco (`is_league_private`) e fechamento semanal idempotente. Como registro histórico, a implementação atual de `core/papiragram-leagues.js` ainda opera no formato mensal legado até a execução da Fase 1.
* **Desafio de Fim de Semana:** Ativo de **Sexta 18h00 a Domingo 22h00** (`feed_source = 'weekend_challenge'`).
  * **Modo Cebraspe:** 10 itens Certo/Errado (1 erro anula 1 acerto).
  * **Modo FGV:** 10 questões de múltipla escolha com cronômetro de 90s/questão.
  * Na especificação da Fase 1 em [Ligas](LIGAS.md), atua como prova oficial ranqueada com bônus de `+150 XP` (`>= 60%` de acurácia) e requisito (`>= 70%` + zona de promoção do Diamante) para acesso ao elo **Desafiante** (registro legado atual: saldo positivo concede `+100 XP` + Troféu da Banca).

---

## 8. Hard Paywall, Copywriting e Fluxo de Pagamento (legado)

> A especificação oficial de acesso e preços está em [Monetização e paywall](MONETIZATION_AND_PAYWALL.md). O fluxo de 10 questões e os valores abaixo ficam como referência histórica. Consulte [Marca e tom de voz](BRAND_AND_VOICE.md) para a copy, [Público e copywriting](AUDIENCE_AND_COPY.md) para conversão e [Crescimento e distribuição](GROWTH_AND_DISTRIBUTION.md) para compartilhamento.

O plano gratuito é uma **degustação fechada (Hard Paywall)** de **10 questões vitalícias** (`lifetime_questions_count >= trial_questions_limit`) e **5 vidas**.

### 8.1 Estrutura Visual da Tela Principal de Paywall (Pós-Q10)

Layout mobile-first em 3 blocos verticais, mantendo o seletor de planos e o botão de compra **fixos no rodapé (*sticky*)**:

#### Bloco 1 — Topo: Raio-X de Calibração (Dinâmico conforme a Q10)
* **Cenário A (Errou ao menos 1 pegadinha e ativou o Protocolo Sanduíche):**
  * **Headline:** `Seu perfil de memória foi calibrado.`
  * **Subtítulo:** `Você acertou {{acertos}}/10 e recuperou {{taxa_sanduiche}}% dos erros imediatamente após o reforço visual. O algoritmo já mapeou exatamente o que você precisa revisar amanhã para não esquecer na prova.`
* **Cenário B (Passou invicto ou acertou as pegadinhas de primeira):**
  * **Headline:** `Base forte. Agora é hora de subir o nível.`
  * **Subtítulo:** `Você fechou o lote inicial com {{acertos}}/10 — acima da média nas questões de banca. Libere o algoritmo completo para focar apenas nos pontos cegos do seu edital, sem perder tempo com o que já domina.`

#### Bloco 2 — Meio: Carrossel Horizontal de Valor (6 Slides com *snap-scroll*, troca automática a cada 4s e pausa ao toque)
1. **Slide 1 — Algoritmo FSRS-J (*Para Você*):**
   * **Título:** `Estude o que você está prestes a esquecer.`
   * **Texto:** `Abra o app na fila, no intervalo ou antes de dormir. Sem montar filtros: o algoritmo já entrega a questão exata que salva sua retenção hoje.`
2. **Slide 2 — Protocolo Sanduíche:**
   * **Título:** `Errou a pegadinha? Ela não te derruba duas vezes.`
   * **Texto:** `Cada erro ativa um resumo visual de 10 segundos seguido de uma nova questão de validação. Menos leitura passiva, mais ponto líquido.`
3. **Slide 3 — Aba Explorar:**
   * **Título:** `Controle total para a matéria que você viu hoje.`
   * **Texto:** `Filtre por disciplina, tópico, estilo de cobrança, Caderno de Erros ou Revisão Leve — sempre começando por questões inéditas.`
4. **Slide 4 — Hub de Estatísticas:**
   * **Título:** `Pare de achar que está evoluindo. Veja os dados.`
   * **Texto:** `Acompanhe seu Heatmap de constância, o Termômetro do Edital e o gargalo exato que mais tira pontos da sua nota.`
5. **Slide 5 — Ligas Mensais com Ranking:**
   * **Título:** `Constância vira jogo com as Ligas Mensais.`
   * **Texto:** `Dispute divisões com outros concurseiros, suba no ranking mantendo seu ritmo diário e desbloqueie molduras e títulos exclusivos no seu perfil.`
6. **Slide 6 — Vidas Infinitas + Cofre do Papiro:**
   * **Título:** `Vidas infinitas para errar no treino e acertar na prova.`
   * **Texto:** `Estude sem interrupções, abra o Cofre do Papiro ao bater sua meta diária e use suas moedas na Loja para proteger sua ofensiva nos dias corridos.`

#### Bloco 3 — Rodapé Fixo (*Sticky*): Planos, Ancoragem e CTA
* **Plano Anual (Pré-selecionado | Tag: `ECONOMIZE 43% • MAIS ESCOLHIDO`):**
  * **12x de R$ 19,90** *(ou **R$ 197,00 à vista**)*
  * Microcopy: `Menos de R$ 0,66 por dia para revisar no celular.`
* **Plano Mensal:**
  * **R$ 34,90 / mês**
  * Microcopy: `Renovação mensal. Cancele quando quiser.`
* **CTA Dinâmico:**
  * Anual: **`Liberar acesso anual por R$ 19,90/mês`**
  * Mensal: **`Liberar acesso mensal por R$ 34,90`**
* **Linha de segurança abaixo do CTA:** `Pix ou Cartão • Acesso imediato • 7 dias de garantia incondicional`

### 8.2 Paywalls Secundários (*Bottom Sheet* Contextual)

* **Clicou na aba *Explorar*:**
  * Título: `Escolha exatamente o que revisar hoje.` | Texto: `O filtro por disciplina, Caderno de Erros, Salvos e Modo Revisão Leve faz parte do Papiragram Pro.` | CTA: `Desbloquear Modo Explorar`
* **Clicou nos gráficos bloqueados do `/progresso`:**
  * Título: `Descubra onde você está perdendo pontos.` | Texto: `Libere o Termômetro do Edital, o Heatmap de constância e o Radar por Disciplina para direcionar seu estudo com dados reais.` | CTA: `Ver minhas estatísticas completas`
* **Zerou as 5 vidas antes da Q10:**
  * Título: `Suas 5 vidas do teste acabaram.` | Texto: `No plano Pro você tem vidas infinitas para errar, ativar o Protocolo Sanduíche e corrigir suas lacunas sem interrupção.` | CTA: `Continuar com vidas infinitas`

### 8.3 Arquitetura de Checkout e Ativação Automática

* O frontend **nunca** altera `is_pro`.
* O botão de compra redireciona para o checkout externo (enviando `user_id` nos metadados e e-mail pré-preenchido).
* O webhook do gateway chama uma **Supabase Edge Function** com `service_role_key` para atualizar `papiragram_profiles.is_pro = true` (e revogar em caso de estorno/cancelamento).
* A tela pós-checkout escuta a linha do perfil via **Supabase Realtime** para fechar o Paywall automaticamente no instante em que `is_pro` virar `true`.

---

## 9. Hub de Estatísticas, Ofensiva e Conquistas (`/progresso`)

* **Fonte de Dados:** Consome exclusivamente `supabase.rpc('get_user_analytics_dashboard', { p_days, p_tz })`, com cache no frontend (`staleTime: 5 min`), invalidando apenas após resposta de questão ou fechamento de lote.
* **Paywall Server-Side:** Se `is_pro === false`, os blocos avançados vêm como `null` do servidor; o frontend renderiza preview ilustrativo borrado com cadeado e abre o *Bottom Sheet* do Paywall.
* **4 Blocos Verticais Mobile-First:**
  1. **Ofensiva e Consistência:** Ofensiva atual, fragmentos de congelamento e **Heatmap contínuo de 60 dias** (SVG/CSS puro).
  2. **Evolução Temporal:** Gráfico combinado (barras de volume + linha de % de acerto) com seletor `7D | 30D | 90D | 365D`, separando precisão oficial (*Para Você*) de *Treino Livre* (*Explorar*).
  3. **Termômetro do Edital FSRS-J + Índice Sanduíche:** Distribuição de `edital_thermometer` (**Consolidados**, **Janela de Foco**, **Ponto Crítico**, **Não Vistos**) + card de destaque `sandwich_index.recovery_rate_pct`.
  4. **Radar por Disciplina + Conquistas:** Barras horizontais de `discipline_radar`, card acionável de `bottleneck` (**"Revisar esse ponto"** → abre o tópico direto no *Explorar*) e grade de selos (`unlocked_badges`).
* **Estados Especiais:**
  * **Calibração (`summary.is_calibrating === true`):** Enquanto `< 10` questões respondidas, exibe barra de progresso (*"Faltam X questões do seu primeiro lote para gerar seu Raio-X inicial"*).
  * **Card Compartilhável 9:16:** Botão *"Compartilhar evolução"* gerando imagem vertical limpa (ofensiva, volume semanal, precisão e selo equipado) pronta para TikTok/Stories.

---

## 10. Régua de Comunicação e Microcopy (Dualidade de Tom)

* **Dentro dos Cards:** Rigor técnico absoluto, linguagem formal de banca.
* **Na Interface do App:** Tom franco de **amigo concurseiro** (zero corporativismo, **zero jargões militares/guerra**).
* **Frases Oficiais:**
  * Combo 3: *"Tá papirando bonito"* | Combo 5: *"Nem a banca maldosa segura"* | Combo 10: *"Aposenta a caneta, gabaritou!"*
  * Quebra de Combo: *"Caiu na pegadinha clássica. Respira e segue o jogo."*
  * Cofre do Papiro: *"Três lotes na conta. Abre o cofre antes que o fiscal passe."*
  * Sem Revisões: *"Tudo revisado por aqui. Seu cérebro agradece — volte amanhã ou puxe um lote extra."*
  * Erro de Rede: *"A conexão deu aquela travada igual site de inscrição no último dia. Tenta de novo."*

---

## 11. Roteiro de Execução Passo a Passo para a IA (Antigravity)

Execute esta atualização na ordem exata abaixo. **Pare após o Passo 1 e aguarde aprovação antes de editar arquivos.**

1. **Passo 1 — Auditoria de Lacunas (Obrigatório antes de codar):**
   * Inspecione o repositório atual e liste: (a) o que será mantido intacto, (b) arquivos que precisam de ajuste e (c) componentes novos a criar. Aguarde confirmação do usuário.
2. **Passo 2 — Alinhamento de Schema e Segurança:**
   * Garanta que todas as queries usem `user_node_fsrs`, `user_active_nodes`, `user_daily_stats` e `status = 'aprovado'`.
   * Remova qualquer `UPDATE` direto em `is_pro`, `coins` ou `freeze_fragments`.
   * Garanta que todo `INSERT` em `user_card_interactions` envie `feed_source` (`'for_you' | 'explore' | 'weekend_challenge'`).
3. **Passo 3 — Feed ("Para Você", Onboarding Coreografado e "Explorar"):**
   * Valide os 5 renderizadores (`question`, `carousel`, `short_post`, `poll`, `photo_post`) e o **Protocolo Sanduíche**.
   * Implemente o chaveamento do **Onboarding Coreografado** via `get_onboarding_sequence` enquanto `lifetime_questions_count < trial_questions_limit` (incluindo `reinforcement_card`, `trap_accuracy_label` e `bonus_card` na Q5 se invicto).
   * Plugue a aba **Explorar** na RPC `get_explore_feed` com os 3 atalhos (*Salvos*, *Caderno de Erros*, *Revisão Leve*), filtros de `difficulty_tier`, badges FSRS e trava anti-farm (20% XP, 0 moedas, mantém ofensiva).
4. **Passo 4 — Loja, Cofre, Ligas e Paywall Completo:**
   * Remova qualquer rastro de "50/50". Plugue `purchase_store_item` e `open_papiro_vault`.
   * Atualize `/ligas` para exibir `equipped_frame`, `equipped_title` e `equipped_badge` da view `league_leaderboard` sob o conceito de **Ligas Mensais com Ranking**.
   * Implemente a tela principal de **Paywall** (Raio-X dinâmico + Carrossel de 6 slides + Rodapé fixo com planos e CTAs dinâmicos), os 3 *Bottom Sheets* secundários e o listener Realtime para `is_pro`.
5. **Passo 5 — Hub de Estatísticas (`/progresso`):**
   * Plugue `get_user_analytics_dashboard`, implemente os 4 blocos visuais (Heatmap SVG/CSS, Curva Temporal, Termômetro FSRS + Índice Sanduíche, Radar + Gargalo acionável + Selos), o estado de calibração e o card compartilhável 9:16.
6. **Passo 6 — Revisão Final de Microcopy e Checklist:**
   * Aplique as frases da Seção 10 em toda a interface e valide cada fluxo contra o Supabase real.