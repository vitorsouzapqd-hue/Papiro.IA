# Estado do Sistema · Papiragram e Papiro IA

## 1. Resumo Técnico e Stack

- O Papiro IA é o acervo de estudo offline-first. O Papiragram acrescenta feed mobile, prática, progresso, economia e edição de conteúdo. As páginas usam HTML, CSS e JavaScript puros.
- **12/12/2026 (Manaus)**. `core/brand.js` reúne o nome, o slogan e a assinatura do Papiragram. A marca aparece na entrada, na abertura, no primeiro passo de configuração, no rodapé de Perfil e nos compartilhamentos. Títulos e descrições das entradas públicas e dos manifests seguem a referência de [marketing e marca](MARKETING_AND_BRANDING.md).
- A Vercel serve `dist/` e mantém os endpoints de desafio em `api/`. O build `node tools/build-public.cjs` aplica versões por hash, prepara o cache inicial da PWA e exclui os scripts de teste do HTML publicado.
- `sw.js` é o modelo do service worker. O build grava a versão e o manifesto em `dist/sw.js` e a versão do cliente em `dist/core/pwa.js`.
- **12/12/2026 (Manaus)**. `core/pwa.js` e `styles/pwa-viewport.css` sincronizam a cor da barra, sinalizam perda de conexão e ajustam os modais à área visível, preservando a posição da página. Os dois manifests têm orientação retrato e ícones adaptativos publicados fora do cache inicial. Referências em `tools/build-public.cjs` e `tests/publication.test.cjs`.
- **12/12/2026 (Manaus)**. A cópia local do Tailwind continua disponível em `dist/` e só entra no precache se uma página publicada a referenciar. O limite de 5 MiB é verificado em `tests/publication.test.cjs`.
- A sincronização opcional do acervo usa chaves `mh-estudos-*` e `user_state`. O navegador chama Auth e PostgREST por `fetch`. A Fábrica usa `@supabase/supabase-js` no Node local.
- O projeto Supabase `Papiro.IA` está em `us-east-1` com PostgreSQL 17. O browser usa a chave pública e, com sessão, o token do usuário. A chave `service_role` da Fábrica é local.
- `package.json` pede Node ≥ 22.13. O CI em `.github/workflows/validate.yml` roda com Node 24 e Python 3.12.

O build empacota o catálogo de arquivos públicos por lista de páginas e diretórios de assets. A documentação, os workflows e os workspaces locais ficam fora de `dist/`.

Na raiz, rode os validadores de `AGENTS.md`. `node tools/build-public.cjs` também é obrigatório se a tarefa alterar HTML, CSS ou `core/*.js`.

```powershell
Get-ChildItem core\*.js | ForEach-Object { node --check $_.FullName }
node --check sw.js
node design-system/tools/check-papiragram-css.js
python design-system/tools/check-design-system.py .
python design-system/tools/check-bateria.py .
python design-system/tools/check-catalog.py .
node --test --test-isolation=none tests/*.test.cjs
```

## 2. Mapa de Arquivos Críticos

| Área | Arquivos principais | Responsabilidade |
| --- | --- | --- |
| Acervo offline | `index.html`, `bateria.html`, `mapa.html`, `caderno-erros.html`, `simulado.html`, `painel.html`, `guia.html` | Catálogo, estudo local e revisão do acervo. Motores em `core/bateria-engine.js`, `core/mapa-engine.js` e `core/estudos-runtime.js`. |
| Feed e navegação | `reels.html`, `core/papiragram-shell.js`, `core/papiragram-official.js`, `core/papiragram-feed.js`, `core/papiragram-feed-engine.js` | Navegação, Stories, busca, modo foco e feed. Explorar, Simulado e Perfil são abas do shell em `reels.html`. O build não tem uma página `explorar.html`. O dock atualiza o Feed ao tocar na aba já ativa, após rolar até o primeiro post. |
| Sessão e dados | `core/sync-config.js`, `core/sync.js`, `core/papiragram-api.js`, `core/papiragram-auth.js`, `core/papiragram-sync.js`, `core/papiragram-guest.js`, `core/papiragram-offline-queue.js` | Configuração pública, sessão, REST/RPC, modo visitante, persistência e fila offline. |
| Cards | `core/papiragram-contracts.js`, `core/papiragram-cards.js`, `core/papiragram-carousel.js`, `core/papiragram-flashcard.js`, `core/papiragram-ui-kit.js`, `core/papiragram-ui-sheets.js` | Normalização, renderização, feedback, parser de texto rico e kit canônico de UI (`chipBar`, `nativeHeader`, `bottomSheet`, `actionButton`). |
| Progresso e revisão | `progresso.html`, `core/papiragram-progresso.js`, `core/papiragram-proficiency.js`, `core/papiragram-analytics.js`, `core/papiragram-notebook.js`, `core/papiragram-exam.js`, `core/papiragram-exam-setup.js`, `core/papiragram-exam-report.js`, `core/papiragram-exam-shared.js`, `core/papiragram-exam-engine.js`, `core/papiragram-unbeaten.js` | O Progresso lista a taxonomia ativa na ordem canônica e associa a proficiência por ID. Assuntos ausentes na RPC aparecem como Novo. O hub de Simulado do shell reúne prova personalizada e Sequência Invicta. Links compartilhados mantêm a entrada `?simulado=<token>`. |
| Economia e ligas | `loja.html`, `ligas.html`, `core/papiragram-economy.js`, `core/papiragram-leagues.js`, `core/papiragram-checkout.js` | Loja, saldo, ranking, ligas e entrada no checkout. |
| Studio | `studio.html`, `core/papiragram-studio.js`, `core/papiragram-studio-catalog.js`, `core/papiragram-studio-curate.js`, `core/papiragram-studio-import.js`, `core/papiragram-studio-factory.js`, `core/papiragram-studio-factory-form.js` | Acesso administrativo, catálogo, curadoria, importação, planejamento editorial e fila de revisão. |
| Fábrica | `factory/scripts/{mrp,ingest,validate,push}.cjs`, `factory/scripts/lib/`, `factory/skills/` | Ordem de produção, extração local, validação e envio de rascunhos. |
| Publicação | `tools/build-public.cjs`, `sw.js`, `core/pwa.js`, `vercel.json`, `api/desafio.js`, `api/og-desafio.js` | Publicação estática, atualização da PWA e links de desafio com prévia. |
| Banco | `supabase/migrations/`, `supabase/seeds/` | Histórico SQL versionado. A lista de migrations remotas e o catálogo ativo foram conferidos via MCP. |

## 3. Mapa do Banco de Dados (Supabase)

Inventário do schema da aplicação conferido no catálogo ativo. As **25 tabelas de `public`** têm RLS habilitado, assim como `papiragram_private.portuguese_taxonomy_history` e as tabelas `storage.buckets` e `storage.objects`. `auth`, `storage`, `realtime` e os schemas de extensões e migrations têm objetos gerenciados pela plataforma.

A coluna de acesso resume políticas e grants de `anon` e `authenticated`. **Dono** significa `auth.uid() = user_id`. **Admin** significa `is_papiragram_admin()`, que consulta `papiragram_profiles.is_admin`.

| Tabela | Colunas-chave | Leitura e escrita |
| --- | --- | --- |
| `taxonomy_nodes` | `id`, `parent_id`, `level`, `slug`, `name`, `handle`, `sort_order`, `is_active` | Visitante e aluno leem nós ativos. Admin gerencia a taxonomia. |
| `feed_cards` | `id`, `card_type`, `status`, `discipline_id`, `primary_node_id`, `secondary_node_ids`, `difficulty_tier`, `content_payload`, `legal_refs`, `concept_key`, `style`, `cluster_id`, `dossier_id`, `supersedes_card_id`, `qa_flags`, `quarantine_reason` | Visitante lê aprovados. Aluno lê aprovados e cards que salvou. Admin gerencia todos. |
| `exam_templates` | `id`, `title`, `category`, `career_group`, `is_active` | Autenticados leem ativos. Admin gerencia. |
| `exam_template_nodes` | `template_id`, `node_id`, `priority_order`, `weight`, `editorial_tier` | Autenticados leem os vínculos. Admin gerencia. |
| `onboarding_sequence_cards` | `exam_template_id`, `step_order`, `card_id`, `reinforcement_card_id`, `bonus_card_id`, `is_active` | Autenticados leem sequências ativas. |
| `papiragram_profiles` | `user_id`, `display_name`, `timezone`, `is_admin`, `is_pro`, `lives`, `lives_count`, `coins`, `total_xp`, `weekly_xp`, `is_league_private`, `daily_goal`, `active_exam_template_id` | Dono lê e gerencia a própria linha. `lives_count` é canônica e sincronizada com `lives` (`20261213190000`, aplicada e reconciliada no ativo). Há proteção parcial de colunas em trigger, com lacuna anotada abaixo. |
| `papiragram_profile_photos` | `user_id`, `photo` | Dono lê, insere e atualiza. |
| `user_state` | `user_id`, `key`, `value`, `updated_at` | Isolamento por dono em leitura, inserção, alteração e exclusão. |
| `user_active_nodes` | `user_id`, `node_id`, `discipline_id`, `template_id` | Dono lê e gerencia o próprio ciclo. |
| `user_card_interactions` | `id`, `user_id`, `card_id`, `node_id`, `is_correct`, `selected_option`, `feed_source`, `answered_at`, `client_event_id`, `analytics_order`, `study_date`, `is_proficiency_counted`, `invalidated_at`, `proficiency_kind`, `proficiency_difficulty` | Dono lê próprias tentativas. Grants diretos para aluno são de leitura e a resposta passa por RPC. |
| `user_node_fsrs` | `user_id`, `node_id`, `discipline_id`, `focus_state`, `stability`, `difficulty`, `due_date`, `reps`, `lapses` | Dono lê o agendamento. Grants diretos para aluno são de leitura. |
| `papiragram_topic_progress` | `user_id`, `node_id`, `analytics_topic` | Dono lê o acumulado do assunto. Triggers e rotinas internas mantêm os dados. |
| `papiragram_topic_day` | `user_id`, `node_id`, `study_date`, `valid_count` | Dono lê a contagem diária por assunto. |
| `user_daily_stats` | `user_id`, `stat_date`, `questions_answered`, `questions_correct`, `xp_earned`, `correct_time_sum_ms`, `sandwich_total`, `sandwich_recovered` | Dono lê os agregados diários. |
| `user_error_notebook` | `user_id`, `card_id`, `mistakes`, `consecutive_correct`, `last_error_at`, `resolved_at`, `resolution_id`, `invalidated_at` | Dono lê os erros. O motor mantém as entradas. |
| `user_saved_cards` | `user_id`, `card_id`, `saved_at` | Dono lê e gerencia os salvos. |
| `papiragram_mock_exams` | `id`, `user_id`, `template_id` (nullable na Onda 3A), `mode`, `criterion`, `scoring_rule`, `timer_mode`, `timer_seconds`, `config`, `questions`, `report`, `finished_at` | Acesso por RPC. A tabela está sem política e sem grants diretos para os papéis clientes. |
| `shared_mock_exams` e `shared_mock_exam_attempts` | `token`, `creator_id`, `question_count` (`5`/`10`), `scoring_rule`, `questions`, `creator_score_net`, `creator_elapsed_ms` | RLS habilitada sem leitura pública direta. Criação restrita a Pro (`create_shared_mock_exam`); leitura pública (`get_shared_mock_exam`) via whitelist sem gabarito/comentário; entrega (`submit_shared_mock_exam`) com paywall no Grátis/visitante. |
| `user_unbeaten_records` e `user_unbeaten_sessions` | `user_id`, `scope_key` (`'ALL'` ou disciplina), `discipline_id`, `best_streak`, `current_streak`, `seen_card_ids`, `ended_reason` | Dono lê próprios recordes. Partidas e respostas operadas por RPC server-side (`start_unbeaten_run`, `submit_unbeaten_answer`, `get_unbeaten_records`) com cota diária de 15/dia no Grátis. |
| `card_reports` | `id`, `card_id`, `reporter_key`, `user_id`, `reason`, `card_snapshot`, `credibility_weight`, `status`, `resolved_at` | Visitante e aluno podem registrar denúncias abertas e ler as próprias, por usuário ou chave do relator. Admin gerencia. |
| `editorial_dossiers` | `id`, `primary_node_id`, `block_slug`, `source_title`, `page_range`, `atomic_facts`, `normative_conflicts`, `status`; `batch_id` na Entrega 1A local | Admin lê. Fábrica grava via `factory_stage_batch`. |
| `editorial_mrp_targets` | `primary_node_id`, `density_tier`, `priority`, `target_questions`, `target_carousels`, `target_flashcards`, `target_pills`, `target_polls` | Admin lê, insere e atualiza metas. |
| `editorial_factory_returns` (Etapa 2) | `card_id`, `reviewer_id`, `reason`, `returned_at` | Admin e serviço da Fábrica leem. A RPC administrativa grava a devolução com `auth.uid()`. |
| `editorial_review_decisions` (Entrega 1B local) | `card_id`, `card_version_token`, `decision`, `reason_category`, `payload_before`, `payload_after`, `reviewer_id`, `is_gold_example` | Admin e serviço leem. As decisões humanas são gravadas nas RPCs autenticadas do Studio. |
| `published_challenges` (Entrega 1C local) | `id`, `card_id`, `ticket`, `created_by`, `created_at` | RLS habilitada sem leitura direta pública. Registro via `register_published_challenge` e leitura controlada via `get_published_challenge_card`. |
| `leagues` | `id`, `name`, `is_private`, `tier_level`, `invite_code`, `owner_id` | Autenticado lê liga pública ou privada própria/da qual é membro. Pode criar privada em seu nome. |
| `league_members` | `league_id`, `user_id`, `joined_at` | Autenticados leem associações. A política restringe a escrita ao próprio `user_id`. |
| `store_items` | `id`, `code`, `price_coins`, `category`, `slot`, `max_quantity`, `is_active` | Leitura pública de itens ativos. |
| `user_inventory` | `id`, `user_id`, `item_id`, `quantity`, `slot`, `is_equipped` | Dono lê e gerencia o inventário. |
| `user_daily_quests` | `user_id`, `quest_date`, `quest_code`, `target_value`, `current_value`, `reward_coins`, `is_claimed` | Dono lê e gerencia as metas do dia. |
| `papiragram_private.portuguese_taxonomy_history` | `source_table`, `user_id`, `row_data` | Histórico protegido. `anon` e `authenticated` estão sem acesso ao schema. |
| `storage.buckets` e `storage.objects` | `buckets.id`, `buckets.public`, `objects.bucket_id`, `objects.name` | Bucket `papiragram-media` público, com política de leitura pública de objetos e gestão por admin. |

### Ordenação e catálogo

- `taxonomy_nodes.sort_order` é inteiro obrigatório com padrão `0`. Irmãos são ordenados por `sort_order`, depois `name` e `id`. `parent_id` liga os níveis. `exam_template_nodes.priority_order` é a prioridade do edital, com outro propósito.
- `papiragram_taxonomy_order` gera `canonical_path` a partir da posição em cada nível. Studio, MRP, fila de revisão e relatórios usam a ordem canônica definida na migration `20261211235110`. O cliente usa `sort_order`, `name` e `id` na consulta da taxonomia.
- `papiragram_student_topics` agrega questões objetivas aprovadas em folhas ativas. `papiragram_student_taxonomy` inclui seus ancestrais ativos. Essas duas views e `papiragram_taxonomy_order` usam `security_invoker` e têm leitura concedida a `authenticated`.
- `league_leaderboard` é a view de ranking, com `security_invoker = true`, `SELECT` restrito a `authenticated` e `service_role` e proteção de ligas privadas aplicada em `20261213220000_fix_league_leaderboard_privacy.sql` (registro remoto `20261213180745`). `v_card_reports_queue` agrega denúncias abertas ou em revisão e está sem grants diretos para `anon` e `authenticated`.
- Em 11/12/2026, o banco tinha 652 nós (574 ativos, incluindo 22 disciplinas), 10 editais ativos, 2.994 cards e zero dossiês. Eram 2.974 cards aprovados e 20 questões em `gerado_ia`.
- A distribuição aprovada era de 2.183 `question` (1.175 Certo/Errado, 944 múltipla escolha e 64 flashcards legados), 446 `carousel`, 281 `short_post`, 58 `poll` e 6 `photo_post`. Nenhum `flashcard` nativo constava nessa fotografia.

Há índices parciais para cards aprovados por nó e disciplina. O histórico de tentativas tem índices para evento do cliente, consulta por usuário/card e recomputação de proficiência.

### Conquistas expandidas (migration 20261212003500 no repositório)

- **12/12/2026**. Desbloqueios confirmados abrem em fila o modal de celebração. A consulta pela coleção usa o mesmo modal em silêncio. Referências: `core/papiragram-achievements-view.js` e `core/papiragram-celebrations.js`.
- **12/12/2026 (Manaus)**. Cada uma das 15 trilhas usa um WebP transparente de `assets/achievements/`, incluído no cache offline. O nível 0 exibe a arte em cinza. Os níveis 1 a 7 aplicam a moldura do nível e o miolo esmaltado na lista, na coleção e no modal. Referências: `core/papiragram-achievements-catalog.js`, `core/papiragram-achievements-view.js` e `design-system/tokens.css`.

- O painel mostra quanto falta para o próximo nível de cada trilha. A ofensiva exibe o resumo e permite expandir a semana. O mapa de atividade usa cinco intensidades para dias com questões, com a mais forte a partir de 60.
- O catálogo está em `core/papiragram-achievements-catalog.js`, com 15 trilhas de 7 níveis e 30 secretas. O modal usa o catálogo após o cache por conta e o servidor guarda critérios e recompensas em `papiragram_private`. As secretas bloqueadas ficam ocultas no modal, mas suas definições podem ser inspecionadas no JavaScript baixado pelo navegador.
- A migration acrescenta um overload de `submit_card_answer` que transporta contexto da sessão, aplica o bônus em `total_xp` e mantém as três assinaturas anteriores. `get_papiragram_achievements` hidrata o modal, `record_papiragram_achievement_events` aceita lotes de sinais do app, `set_papiragram_card_saved` grava os salvos e `resolve_papiragram_card_report` registra a decisão autenticada do Studio.
- A trilha de teoria conta o último slide e a confirmação de leitura de resumos na Revisão Leve. As janelas horárias usam o fuso IANA declarado pelo dispositivo. O dia da meta segue o fuso do perfil, conserva a meta da primeira resposta do dia e fixa o horário da primeira conclusão confirmada.
- Depois de uma aplicação autorizada, execute `select papiragram_private.backfill_achievements(25);` como operador do banco, uma transação por chamada até retornar zero. Cada conta migrada é ativada sob o bloqueio do perfil. A carga usa evidência do banco, registra XP histórico como zero e deixa metas antigas, fuso da origem, filtro e eventos de interface sem histórico onde não há prova.
- **12/12/2026 (Manaus)**. A carga histórica no Supabase ativo habilitou os 3 perfis pendentes e recuperou 30 conquistas com XP histórico zero. Uma transação revertida no mesmo banco confirmou que a primeira resposta de um perfil novo desbloqueia `cards_1` com 15 XP de bônus e que reenviar o evento não duplica o prêmio.
- **12/12/2026 (Manaus)**. A migration `20261212200504_papiragram_achievement_fcc_targets.sql` foi aplicada e conferida no Supabase ativo. A trilha FCC tem metas de 3, 10, 20, 40, 50, 60 e 65 acertos distintos para um acervo com 75 questões aprovadas da banca na auditoria.
- **12/12/2026 (Manaus)**. Progresso por Assunto exibe o modal de conquista no próprio fluxo. O cache por conta guarda avisos até o modal abrir e consulta a coleção ao receber reenvio de resposta já confirmada. Referências em `core/papiragram-achievements-client.js` e `tests/achievement-announcements.test.cjs`.
- **12/12/2026 (Manaus)**. `tests/achievements-database.test.cjs` verifica 135 desbloqueios e seus valores de XP no Postgres local com respostas, metas, proficiência, interações do feed e moderação simuladas.
- **12/12/2026 (Manaus)**. As 30 secretas têm ilustrações WebP em `assets/achievements/s01.webp` a `assets/achievements/s30.webp`, vinculadas por `badge_image` no catálogo e incluídas no cache offline por `tools/build-public.cjs`. O componente usa as imagens no modal de celebração e na coleção e recorre ao SVG se a imagem falhar.
- **12/12/2026 (Manaus)**. As trilhas com níveis alcançados usam o mesmo chevron dos acordeões de Progresso. Cada nível ocupa uma linha clicável em um painel alinhado à medalha e abre o modal correspondente. Referências em `core/papiragram-achievements-view.js` e `tests/achievements.test.cjs`.
- **12/12/2026 (Manaus)**. O modal de subida de nível e os modais de conquistas desbloqueadas exportam PNG de 1080 × 1920 em Canvas 2D. O app usa a folha nativa quando aceita PNG ou baixa a imagem e tenta copiar a legenda. Referências em `core/papiragram-share-card.js` e `tests/achievement-share-card.test.cjs`.
- **12/12/2026 (Manaus)**. O modal de conquista usa medalha de 136 px, ação principal de compartilhamento e fechamento no topo. Os PNGs de conquista e subida de nível são desenhados em 2160 × 3840 e reduzidos para 1080 × 1920 com suavização alta. Os WebPs de 216 × 216 aparecem com até 162 px no PNG. O rodapé usa a marca em Grand Hotel e a assinatura “PAPIRAGRAM • Dopamina que aprova.” de `core/brand.js`. Referências em `core/papiragram-achievements-view.js`, `core/papiragram-share-card.js` e `tests/achievement-share-card.test.cjs`.
- **12/12/2026 (Manaus)**. O heatmap abre os cards Questões, Acertos e Matérias do dia selecionado e também permite compartilhar o perfil. Os cards de perfil são Calendário, com o heatmap das últimas 12 semanas, e Painel, com nível e XP em destaque. A prévia e o PNG de 1080 × 1920 usam o mesmo canvas. A migration `20261212222144_papiragram_daily_discipline_totals.sql` agrega respostas por matéria na escrita. No Supabase ativo, a carga inicial conferiu 415 respostas e o RPC autenticado retornou apenas os totais da própria conta. Referências em `core/papiragram-progress-share.js` e `tests/achievement-share-card.test.cjs`.
- **12/12/2026 (Manaus)**. As cinco prévias de progresso oferecem os temas Claro e Escuro e exibem o nome e a foto de perfil da conta no topo. O seletor começa no tema do app e afeta somente a prévia e o PNG daquela sessão de compartilhamento. Referências em `core/papiragram-share-card.js`, `core/papiragram-progress-share.js` e `core/papiragram-shell.js`.
- **12/12/2026 (Manaus)**. O seed manual de conquistas usa uma conta de demonstração nova e marcada em banco local. Na mesma sessão, execute `set papiragram.local_demo_seed = 'on';` antes de `supabase/seeds/papiragram-demo-achievements.sql`. O teste local consulta os sete níveis pelo RPC e as secretas S01, S04, S09, S10, S14, S18, S22 e S27.
- **11/12/2026 (Manaus)**. Inspeção remota somente leitura encontrou 2.119 questões objetivas aprovadas, com 422 N3, 1.055 CEBRASPE, 445 FGV e 75 FCC. Das objetivas marcadas `fcc_outras`, 35 têm outra banca explícita. O catálogo editorial foi preservado.

### RPCs em uso e rotinas internas

| Área | RPCs principais presentes no schema ativo |
| --- | --- |
| Feed e descoberta | `get_for_you_queue`, `get_explore_feed`, `get_focus_catalog_counts`, `search_focus_cards`, `get_sandwich_pair`, `get_papiragram_story_disciplines` |
| Trilha e sessão | `get_onboarding_sequence`, `activate_exam_template`, `activate_custom_nodes`, `update_onboarding_preferences`, `sync_user_syllabus`, `sync_user_daily_state` |
| Aprendizado | `submit_card_answer`, `get_latest_card_interactions`, `get_error_notebook`, `set_papiragram_topic_focus`, `get_user_analytics_snapshot`, `get_user_analytics_dashboard` |
| Simulado | `count_mock_exam_candidates`, `start_papiragram_mock_exam`, `finish_papiragram_mock_exam`, `get_papiragram_mock_exams`, `create_shared_mock_exam`, `get_shared_mock_exam`, `submit_shared_mock_exam`, `get_unbeaten_records`, `start_unbeaten_run`, `submit_unbeaten_answer` |
| Economia | `purchase_store_item`, `open_papiro_vault`, `join_private_league` |
| Studio | `is_papiragram_admin`, `get_studio_catalog_summary`, `get_studio_curate_page`, `studio_batch_update_card_status`, `studio_approve_filtered_drafts`, `resolve_papiragram_card_report` |
| Fábrica | `get_mrp_production_order`, `factory_list_mrp`, `factory_stage_batch`, `factory_review_queue`, `factory_approve_batch`, `archive_legacy_node_cards` |

- A API do navegador passa `p_client_event_id`, `p_after_carousel` e `p_answered_at` a `submit_card_answer`. Há três assinaturas dessa RPC no catálogo. O snapshot de analytics também tem três assinaturas, com parâmetros diferentes.
- `factory_stage_batch` é a RPC de envio do CLI com `service_role`. As operações editoriais no Studio usam a sessão do admin. A permissão `EXECUTE` de uma RPC pode coexistir com checagens de autorização na função.

### Etapa 1 do Studio Editorial (arquivo `20261212044949`, registro remoto `20261212050034`)

- Arquivamento manual e substituição pelo MRP retiram o card do Feed e preservam respostas, Caderno de Erros e proficiência. A quarentena `revisao` preserva o histórico enquanto a denúncia é analisada. `desatualizado` ou denúncia `anulado` invalidam as interações e recalculam a proficiência.
- Os indicadores de assuntos cobertos e zerados usam folhas ativas, definidas pela ausência de filhos ativos. Assuntos inativos com cards seguem visíveis no Catálogo. O MRP mantém a ordem canônica e trata pais ativos com filhos ativos como `G` quando não há meta explícita, sem produção ou arquivamento direto nesse grupo.
- O Catálogo apresenta rascunhos avulsos por assunto e o Radar conta os avulsos em todo o filtro da Curadoria. A aprovação em lote verifica a contagem elegível no banco. A Curadoria usa `dossier_id` e `reviewed_by` para liberar as ações e encaminha rascunhos novos da Fábrica v2 à Fila de revisão.
- Interações acionam `trg_papiragram_analytics_insert`, `trg_papiragram_topic_insert`, `trg_sync_user_daily_stats` e `trg_sync_papiragram_error_notebook`. O caminho normal atualiza agregados na escrita. Invalidação usa `papiragram_private.on_card_invalidated` e recomputação pontual.
- `trg_evaluate_card_report_quarantine` considera denúncias qualificadas de usuários distintos e suas tentativas. `trg_topic_report_annulled` e `trg_topic_card_invalidated` tratam mudanças de validade. `factory_guard_card_update` protege cards com dossiê.
- `trg_auto_promote_owner` roda na inserção de perfil. `trg_protect_profile_columns` roda na atualização. `set_updated_at` mantém carimbos em cards e perfis.
- O MCP retornou **zero Edge Functions** no projeto. O código dos endpoints de desafio roda na Vercel.

### Etapa 2 do Studio Editorial (arquivo `20261212050544`, registro remoto `20261212051755`)

- **12/12/2026 (Manaus)**. Migration validada em Postgres local e aplicada ao Supabase ativo após autorização. A conferência remota confirmou o registro, a proteção da tabela de devoluções, as permissões das novas operações e a permissão de envio do CLI.
- O MRP mostra a lacuna líquida por formato, a distribuição de questões por estilo e dificuldade e a ordenação por lacuna, prioridade e posição canônica. `factory_set_mrp_target` salva densidade, prioridade e metas por formato. Campos de meta vazios usam os padrões da densidade.
- `factory_legacy_archive_preview` detalha o total e os formatos de legado ativo. O arquivamento verifica a cobertura aprovada e o token do conjunto exibido. As respostas, o Caderno de Erros e a proficiência são preservados.
- A Fila mostra os identificadores, os cards com alerta, a amostra obrigatória de 15% e os demais cards sem alerta em páginas. `factory_edit_review_card` e `factory_return_card` verificam o token do card. O token inclui estilo, dificuldade e chave do conceito. Decisões atualizam a Fila, os KPIs e os dados do Catálogo e do MRP.
- Devoluções saem da fila com status `arquivado`. O MRP e `factory:mrp` exibem o motivo enquanto o card aguarda correção. Após corrigir os checkpoints e rodar `factory:validate` e `factory:push`, `factory_stage_batch` recoloca a versão alterada na fila com o mesmo UUID e mantém o histórico da decisão.

### Etapa 3 do Studio Editorial (arquivo `20261212150000`)

- **12/12/2026 (Manaus)**. Migration verificada em Postgres local com `tests/studio-editorial-database.test.cjs` e aplicada ao Supabase ativo sob o registro `20261212053720`. A leitura administrativa confirmou a origem dos cards no Catálogo, a consulta independente da Matriz e a correspondência exata dos filtros do Radar. O papel `anon` não tem permissão de executar as novas consultas da Matriz e do Radar.
- O Catálogo separa o estoque com dossiê da Fábrica v2 e o estoque legado dentro dos filtros ativos. CSV e Markdown registram o recorte. Sem a migration, a origem fica indisponível.
- A Matriz usa `get_studio_exam_coverage`, ordena primeiro pela prioridade do edital e conta apenas questões objetivas, carrosséis e posts curtos aprovados. Sem a RPC, consulta os vínculos do edital e usa os totais do Catálogo quando disponíveis.
- Catálogo, MRP e Radar compartilham o UUID do assunto na URL. A Fila abre cards ou lotes no Radar. Os filtros novos são aplicados no Postgres à listagem e à aprovação de rascunhos avulsos. As denúncias têm páginas de até 20 por card.
- O Importador JSON salva rascunhos por padrão e confirma publicação direta. O payload normalizado da prévia é o mesmo enviado ao banco. A operação segue fora do fluxo de reposição da Fábrica v2.

## 4. Contratos e Fábrica de Conteúdo v2

- O enum do banco contém `gerado_ia`, `aprovado`, `desatualizado`, `arquivado` e `revisao`. A constante `CARD_STATUSES` do JavaScript lista os três primeiros. O feed normaliza cards `aprovado`, incluindo RPCs de aprovados que omitem o campo `status`.
- Tipos do banco e do contrato JS: `question`, `carousel`, `short_post`, `poll`, `photo_post`, `flashcard`. O leitor reconhece flashcard antigo em `question` com `content_payload.formato = flashcard`. A fábrica gera o tipo nativo.
- Questões usam `enunciado`, `formato`, `alternativas`, `gabarito`, `comentario` e `ponto_chave`. A Fábrica compõe `comentario` a partir de `commentary` e valida `normative_basis` quando fornecida.
- O carrossel v2 exige 8 a 10 telas na geração, com gancho, regras, exceção, exemplos, resumo ou mnemônico e micro-check final. O renderizador dá suporte aos cards existentes.
- **13/12/2026 (Manaus), Entrega 1A.** A migration `20261213140841_factory_batch_matrix.sql` (aplicada no Supabase ativo sob registro `20261213160050`) acrescenta identidade de lote ao dossiê e substitui a curva 60/30/10 e as antigas metas automáticas. Folhas ativas P/M/G têm 25/50/100 questões e nível 40/40/20. Agrupadores seguem bloqueados e metas manuais prevalecem.
- **13/12/2026 (Manaus), Entrega 1B.** A migration `20261213160000_factory_individual_review.sql` (aplicada no Supabase ativo sob registro `20261213160145`) vincula o aceite individual a `card_version_token` e à revisão do card, que avança a cada mudança editorial. O gatilho de `feed_cards` protege inserções, transições e restaurações e grava `reviewed_by`, `published_by`, `published_at` e o token publicado.
- **13/12/2026 (Manaus), Entrega 1C.** A migration `20261213180000_catalog_objective_v2_policy.sql` (aplicada no Supabase ativo sob registro `20261213160256`) adiciona `objective_questions_only` (padrão `true`) e `factory_v2_catalog_only` (padrão `false`) em `papiragram_private.access_policy` com leitura via `get_papiragram_catalog_policy` e escrita restrita a admin/serviço via `set_papiragram_catalog_policy`. `papiragram_is_objective_question` e `papiragram_card_matches_catalog_policy` filtram seleção nova, `get_onboarding_sequence`, `get_papiragram_first_card`, `get_papiragram_story_disciplines`, `get_explore_feed`, `search_focus_cards`, `get_focus_catalog_counts` e `start_papiragram_mock_exam` sem alterar `papiragram_student_topics` (protegendo Progresso), salvos nem histórico. `get_catalog_supplement_cards`, `get_study_next_question`, `get_guest_mini_series_questions` e `get_next_challenge_question` movem a seleção para o servidor com cliente fail-closed. `published_challenges` preserva links de desafio já emitidos após arquivamento sem expor `arquivado` publicamente. `factory_legacy_archive_preview` e `archive_legacy_node_cards` restringem o arquivamento apenas a formatos com meta `> 0` e invalidam tokens se a cobertura ou o conjunto mudar.
- A fila usa as RPCs `studio_approve_factory_card`, `studio_edit_and_approve_factory_card`, `studio_reject_factory_card`, `studio_set_factory_gold_example` e `studio_publish_factory_batch`. O MRP usa `production_blocked` para liberar a produção em folhas de qualquer densidade.
- `get_mrp_editorial_memory` consulta os estilos da receita e retorna até seis categorias de reprovação dos últimos 90 dias, oito correções com trechos de 350 caracteres e seis exemplos publicados com trechos de 550 caracteres. O CLI grava a memória uma vez por lote e as skills 02 e 03 consultam a ordem salva.
- `tests/studio-editorial-database.test.cjs` passou com PGlite local ativo e zero skips. Duas sessões no PostgreSQL 17.12 local confirmaram o bloqueio entre edição e publicação nas duas ordens. `tests/studio-editorial.test.cjs` cobre a triagem e os atalhos, as ações de MRP em folhas e agrupadores e a preservação de `00-order.json` na retomada.

O plano usa receitas de 10, 20 ou 25 questões, limitadas à lacuna em estoque. A validação confere o nível canônico, a banca, a receita e as cinco opções A–E de FGV/FCC. A distribuição de gabaritos C/E fora de 40–60% gera alerta. Com pelo menos dez questões A–E, uma letra acima de 40% bloqueia o lote.

- **12/12/2026 (Manaus)**. A rubrica jurídica FGV em `factory/skills/03-fabrica-questoes.md` exige caso com fato decisivo, cinco alternativas com gabarito único e refutação dos quatro distratores. A revisão confere as fontes aplicáveis e encaminha lacunas e conflitos à etapa de dossiê.

O campo `content_payload.normative_basis` é opcional. Quando presente, o contrato valida `kind`, `ref` e `excerpt`, incluindo o destaque literal de duas a seis palavras.

| Etapa | Entrada e saída verificadas |
| --- | --- |
| Ordem (`npm run factory:mrp`) | O CLI grava metas, lacunas, ângulos, devoluções, receita, `batch_id` e memória editorial em `00-order.json`. A retomada reaproveita o mesmo arquivo. |
| Ingestão (`npm run factory:ingest`) | Extrai um intervalo do PDF ou sanitiza Markdown/texto em `01-sanitized`. Preserva recortes visuais do PDF, títulos e referências normativas. |
| Geração (`factory/skills/01` a `04`) | Gera o dossiê para aprovação local, o plano de ângulos e as questões. O checkpoint `05-retention.json` fica `[]` nos lotes de questões. |
| Validação (`npm run factory:validate`) | Confere o lote, os checkpoints e a receita. Emite `06-validation-report.json` com erros, alertas e fingerprints dos arquivos e payloads. |
| Envio (`npm run factory:push`) | Exibe o host Supabase, revalida o relatório e chama `factory_stage_batch` com IDs estáveis. A RPC grava dossiê e rascunhos juntos e confere a lacuna atual para novas questões. |
| Revisão (`studio.html`) | `factory_review_queue` apresenta estado individual, alertas e totais do lote. A publicação parcial exige aceite vigente da versão em cada card. `factory_approve_batch` aplica a mesma trava aos clientes legados. |
| Legado | `archive_legacy_node_cards` arquiva cards antigos após verificar a cobertura aprovada dos novos formatos no assunto. |

Os PDFs ficam em `fontes/` e os checkpoints em `local-factory/workspaces/<UUID>/<BATCH_ID>/`. Ambos são locais e ignorados pelo Git. A correção usa o `--batch` original e mantém o UUID do card por assunto, `block_slug` e `sub_angle`.

## 5. Decisões Fechadas de Produto e Arquitetura

- Preservar FGV como múltipla escolha com caso prático, FCC como múltipla escolha com literalidade técnica, CEBRASPE como assertiva Certo/Errado e Papiragram como Certo/Errado direto.
- A explicação comentada e o macete sustentam o feedback. A base normativa literal, quando conferida na fonte, entra entre a explicação e o macete após a resposta.
- `taxonomy_nodes` é a referência de ordem das disciplinas e assuntos. Preserve os vínculos com cards, editais e progresso ao reorganizar assuntos.
- Preserve o app mobile e o acervo offline, o parser compartilhado de texto rico e o texto em PT-BR claro, escaneável, sem travessões ou jargão militar.
- Mantenha agregação no caminho de escrita das tentativas e use os agregados nas leituras analíticas. Micro-check de carrossel, enquete e card motivacional ficam fora da proficiência e do Caderno de Erros. Flashcards têm classificação própria.
- Preserve o histórico de conteúdo por arquivamento suave (`arquivado`). Na Fábrica, use o plano da folha ativa e a receita gravada no lote.

- Os quatro [documentos de produto e marca](../README.md#documentação-obrigatória-de-produto-e-marca) definem posicionamento, tom, conversão, acesso e distribuição do Papiragram. A oferta visível usa R$ 19,90/mês e R$ 199,90/ano. O teto diário de 15 cards e o checkout Asaas estão versionados na entrega local de 13/12/2026. A política inicia desativada e o gateway aguarda validação no sandbox.

### Freemium, Asaas, primeiro card e funil

- **13/12/2026 (Manaus)**. As migrations `20261212233000` a `20261212233400` foram aplicadas no Supabase ativo (registros `20261213155906` a `20261213160031`), acrescentando vigência, cota, recibos de respostas, pedidos e eventos de pagamento, conclusão do onboarding e funil privado. Em `papiragram_private.access_policy`, as flags conferidas após aplicação são `enforce_freemium = false`, `objective_questions_only = true` e `factory_v2_catalog_only = false`.
- **13/12/2026 (Manaus)**. `api/create-checkout.js` e `api/payment-webhook.js` implementam checkout hospedado, conciliação e vigência. A interface integra paywall, primeiro card, salvos e convite de instalação. O build exclui a simulação local da publicação.
- **13/12/2026 (Manaus)**. Validadores, suíte local com PGlite e teste de concorrência com duas conexões no Postgres 17 passaram. A configuração do sandbox e a revisão em dispositivos estão pendentes. Consulte [Checkout, acesso e funil](papiragram-checkout.md) para variáveis, consultas e detalhes.

## 6. Pendências Conhecidas e Pontos de Atenção

- **12/12/2026 · Privilégio administrativo corrigido.** A migration de conquistas restringiu a criação e a edição de `papiragram_profiles` aos campos autorizados. A inspeção posterior confirmou que `authenticated` perdeu a permissão de atualizar `is_admin` e de alterar denúncias diretamente.
- **11/12/2026 · Compatibilidade de status.** `arquivado` e `revisao` são válidos no banco e usados no Studio e na quarentena. `CARD_STATUSES` é uma lista menor. Antes de ampliar o uso do validador JS, confira se a tela precisa aceitar o enum completo.
- **11/12/2026 · Publicação da Fábrica.** As RPCs e a fila de revisão estão presentes. A contagem remota de zero dossiês deixa sem evidência, nesta fotografia, um lote novo publicado pelo fluxo v2.

Os achados de segurança acima foram avaliados por permissões e definições ativas. A inspeção não executou operações de escrita nem consultou registros pessoais.

## 7. Última Atualização

- **13/12/2026 (Manaus), Hub unificado e execução do Simulado.** `?tab=simulado` abre a montagem diretamente na aba Montar prova, ao lado de Sequência Invicta. Os filtros rolam dentro da tela e o CTA fica acima do dock. O histórico mostra data, aproveitamento e duração a partir do resumo existente. Na execução, o contador abre o mapa de questões e a entrega fica no cabeçalho e na última questão, com confirmação. O fluxo da rota, o riscador e os atalhos de execução têm cobertura em `tests/papiragram-dock.test.cjs`. Cache público identificado pelo prefixo `papiro-ia-shell-v4-`.

- **13/12/2026 (Manaus), Tab bar e tela de Simulado.** `reels.html` e `core/papiragram-shell.js` integram o hub à rota `?tab=simulado`. Configuração, execução e resultado usam a mesma tela, com Simulado ativo no dock. Trocar de aba pausa o cronômetro e preserva a questão, as respostas e o tempo, verificados em `tests/papiragram-dock.test.cjs`. A grade do dock segue a largura do feed no desktop e o fundo fosco usa os tokens dos dois temas. O build público atualiza os hashes de precache e usa o prefixo `papiro-ia-shell-v3-`.

- **13/12/2026 (Manaus), Blindagem UI/CSS, Privacidade de `league_leaderboard` e Produção Vercel.** `core/papiragram-paywall.js`, `core/papiragram-official.js` (instalação PWA e salvos), `core/papiragram-leagues.js`, `ligas.html`, `loja.html` e `design-system/papiragram-community.css` alinhados ao kit canônico (`uiKit.bottomSheet`, `uiKit.actionButton`, `.pg-sheet`), preservando o visual "Em breve" de Loja/Ligas. `design-system/tools/check-papiragram-css.js` passou a bloquear seletores concorrentes (`.pg-nf-chip`, `.pg-native-chip`, `.pg-exam-chips-scroll`), chips com altura > `32px` e overrides de chip em `styles/pwa-viewport.css`. No Supabase ativo (`nihjxbanrzihdkffnluu`), aplicada a migration `20261213220000_fix_league_leaderboard_privacy.sql` (registro remoto `20261213180745`), recriando `public.league_leaderboard` com `security_invoker = true`, bloqueando `anon` (`REVOKE ALL`) e mantendo `SELECT` apenas para `authenticated` e `service_role` com filtro de participação/autoria em ligas privadas via `papiragram_league_leaderboard_rows()` e RLS de `leagues`. Build estático gerado (`Publicação 2205ce9dbfffe52a: 182 arquivos em dist/`) e publicado em produção na Vercel (`https://papiroia.vercel.app`, deployment `dpl_4B8vkHTpPrrLupcytDrnrZi5WSjZ`).

- **13/12/2026 (Manaus), Consolidação do Kit Único de UI Papiragram.** `styles/papiragram.css` passou a centralizar a fonte única de verdade para chips (`.pg-chip-bar` + `.pg-chip` com `30px` visuais, `12.5px` e `white-space: nowrap`, com alvo vertical mobile via `::after` em `styles/pwa-viewport.css`), botões (`.pg-btn*`), cabeçalhos (`.pg-native-header`) e bottom sheets (`.pg-sheet*` para `<div>` e `<dialog>`), removendo famílias/overrides concorrentes em `styles/papiragram-shell.css` e `styles/papiragram-analytics.css`. `core/papiragram-ui-kit.js` exporta `chipBar`, `nativeHeader`, `bottomSheet` e `actionButton` (com extração das folhas compartilhadas para `core/papiragram-ui-sheets.js`), consumidos por `shell`, `feed`, `exam`, `exam-setup`, `exam-report`, `unbeaten`, `progresso`, `achievements-view`, `share-card`, `reels.html`, `progresso.html` e `studio.html`. Sem alteração de banco/migrations/RPCs. Build estático gerado em `dist/` (`Publicação 82d768c5fe42cbeb: 182 arquivos em dist/`).

- **13/12/2026 (Manaus), Sincronização Onda 3A/3B e Produção Vercel.** As migrations `20261213200000_onda3a_simulados.sql` (registro remoto `20261213170250`) e `20261213210000_onda3b_shared_exams_invicta.sql` (registro remoto `20261213170455`) foram aplicadas e conferidas no Supabase ativo (`nihjxbanrzihdkffnluu`). Verificadas as 4 novas tabelas com RLS habilitada (`shared_mock_exams`, `shared_mock_exam_attempts`, `user_unbeaten_records`, `user_unbeaten_sessions`), os grants das 9 RPCs de Simulado/Invicta e `papiragram_private.access_policy` preservado (`enforce_freemium = false`). Branch `main` atualizada via fast-forward (`fed118d`), build `dist/` gerado (`Publicação 727450be4280058e: 181 arquivos`) e versão publicada em produção na Vercel (`https://papiroia.vercel.app`, deployment `dpl_4gKyRXpfm8H9QJfvnZxDsm7cugmz`).

- **13/12/2026 (Manaus), Consolidação do Dock de 5 rotas.** `core/papiragram-shell.js`, `core/papiragram-ui-kit.js`, `core/papiragram-official.js` e `styles/papiragram-shell.css` consolidam a entrada de Simulado no `.pg-dock` (`grid-template-columns: repeat(5, 1fr)`) na ordem `Explorar` (`?tab=explorar`), `Simulado` (ícone `ICONS.timer`, ponto `.pg-dock-dot` quando há prova em `localStorage`, gaveta de 2 abas `Simulado` + `Sequência Invicta` e suporte a `?tab=simulado`/`?modo=simulado`), `Feed` destacado no centro (`.pg-dock-item--center`), `Progresso` (preservando `?teste-onboarding=1`) e `Perfil`, removendo por completo o FAB flutuante separado e preservando ocultação em prova ativa, modal de resposta, `body.is-guest-challenge`, `.is-auth` e `.is-setting-up`. Build `dist/` gerado (`Publicação d614bab9660692fb: 181 arquivos`), sem alteração de banco nem deploy na Vercel.

- **13/12/2026 (Manaus), Onda 3B (Simulado Compartilhado + Sequência Invicta).** A migration `20261213210000_onda3b_shared_exams_invicta.sql` (aplicada no Supabase ativo sob registro `20261213170455`) adiciona `shared_mock_exams`, `shared_mock_exam_attempts`, `user_unbeaten_records` e `user_unbeaten_sessions`. No compartilhamento por link (`create_shared_mock_exam`, `get_shared_mock_exam`, `submit_shared_mock_exam`), apenas Pro cria links de 5 ou 10 questões; o payload público passa pela whitelist `papiragram_private.public_exam_questions` sem gabarito/comentário/normative_basis; visitante/Grátis cai no paywall na entrega (`PRO_REQUIRED` + `locked_preview`) e Pro vê placar, gabarito comentado e comparação direta. Na Sequência Invicta (`start_unbeaten_run`, `submit_unbeaten_answer`, `get_unbeaten_records`), a corrida encerra no 1º erro, persiste recorde geral (`'ALL'`) e por disciplina e consome cota diária de 15/dia no Grátis (`enforce_freemium = true`). No cliente, `core/papiragram-exam-shared.js`, `core/papiragram-unbeaten.js`, `core/papiragram-official.js` (`?simulado=` / `?modo=invicta`), `core/papiragram-paywall.js` e `core/papiragram-story-templates.js` integram link compartilhado, desbloqueio após assinatura e card 9:16 do recorde Invicta.

- **13/12/2026 (Manaus), Onda 3A (Simulados).** A migration `20261213200000_onda3a_simulados.sql` (aplicada no Supabase ativo sob registro `20261213170250`) adiciona `papiragram_normalize_cognitive_tier`, `count_mock_exam_candidates(p_filters)` (leitura leve com política 1C, banca normalizada, N1/N2/N3, taxonomia e origem), estende `start_papiragram_mock_exam` (filtros personalizados, quantidade `1..50`, regra CEBRASPE automática, cronômetro `free`/`exam`/`manual` e validação Pro quando `enforce_freemium = true`) e atualiza `finish_papiragram_mock_exam` (cards arquivados durante a prova pontuados sem ir ao Caderno de Erros/proficiência, `tempo_ms` e `doubt` no snapshot, `lost_time_radar` top 3 e envio idempotente de erros). No cliente, `core/papiragram-official.js` remove o bloqueio WIP e `core/papiragram-exam-{engine,setup,report}.js` + `core/papiragram-exam.js` implementam montagem personalizada sem presets, execução silenciosa (riscador em ME, dúvida, Deixar em branco no CEBRASPE e mapa 1..N de 3 estados) e pós-prova com Story 9:16 via `core/papiragram-share-card.js`.

- **13/12/2026 (Manaus), Onda 2 e sincronização remota.** As 9 migrations `20261212233000` a `20261213190000` foram aplicadas e conferidas no Supabase ativo (`nihjxbanrzihdkffnluu`, registros `20261213155906` a `20261213160401`), mantendo `access_policy` com `enforce_freemium = false`, `objective_questions_only = true` e `factory_v2_catalog_only = false`, `get_explore_feed` com assinatura única de 8 parâmetros (`p_bancas text[]`, `p_exclude_ids uuid[]`), `EXECUTE` restrito a `authenticated` em `get_for_you_queue`, `get_sandwich_pair`, `submit_card_answer` (9 parâmetros), `sync_user_daily_state` e `get_explore_feed`, e `lives`/`lives_count` reconciliadas em `papiragram_profiles`. A migration `20261213190000_onda2_feed_banca_metricas.sql` adiciona `papiragram_normalize_banca`, filtro real por `p_bancas text[]` e paginação estável por `p_exclude_ids uuid[]` em `get_explore_feed`, prioridade pelas bancas do onboarding e cooldown no Balde 4 em `get_for_you_queue`, `last_seen` determinístico, `xp_earned` real em `user_card_interactions` e unificação de `lives_count` com `lives`. Build estático gerado em `dist/` (`Publicação a03d278bf559e99f: 177 arquivos`); deploy na Vercel permanece bloqueado até reautenticação da CLI (`vercel login`).

- **12/12/2026 (Manaus).** Marca em `core/brand.js`, metadados em `index.html` e `reels.html` e assinatura das conquistas e subidas de nível em `core/papiragram-share-card.js`.

- **12/12/2026 (Manaus)**. Retorno ao topo do Feed conferido em `core/papiragram-shell.js` e `core/papiragram-official.js`. Metas das trilhas e faixas do mapa de atividade verificadas em `tests/achievements.test.cjs`.
- **11/12/2026 (Manaus)**. Código verificado no commit `ba41389` (`Add normative basis rendering and align taxonomy ordering`).
- **11/12/2026 (Manaus)**. Catálogo do Progresso conferido em `taxonomy_nodes` e na RPC `get_user_analytics_snapshot`: Raciocínio Lógico tem 18 assuntos ativos e a RPC retorna proficiência para 1.
- **12/12/2026 (Manaus)**. Após a validação em Postgres local com `tests/achievements-database.test.cjs` e `tests/studio-editorial-database.test.cjs`, o Supabase ativo registrou `papiragram_achievements` em `20261212050025` (arquivo `20261212003500`) e `studio_editorial_stage_one` em `20261212050034` (arquivo `20261212044949`).
- **12/12/2026 (Manaus)**. A verificação posterior no Supabase ativo confirmou a RPC de resolução, as permissões de moderação e os gatilhos de quarentena e invalidação. A árvore tinha 550 folhas ativas, dois agrupamentos automáticos no MRP e uma denúncia pendente.
- O inventário remoto foi conferido por metadados de tabelas, colunas, RLS, grants, views, funções, triggers, Storage, migrations e Edge Functions, mais contagens agregadas de catálogo. A inspeção foi somente leitura.
