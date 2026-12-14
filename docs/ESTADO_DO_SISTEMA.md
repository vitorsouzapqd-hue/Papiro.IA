# Estado do Sistema · Papiragram e Papiro IA

## 1. Resumo Técnico e Stack

- O Papiro IA é o acervo offline-first (`index.html`, `bateria.html`, `mapa.html`, `caderno-erros.html`, `simulado.html`, `painel.html`, `guia.html`). O Papiragram acrescenta feed mobile, treino, simulado, progresso e studio (`reels.html`, `progresso.html`, `loja.html`, `ligas.html`, `studio.html`), tudo em HTML, CSS e JS puros sem transpilação.
- `core/brand.js` centraliza marca, slogan (`Dopamina que aprova.`) e assinatura.
- A Vercel serve `dist/` e mantém os endpoints em `api/` (`create-checkout.js`, `desafio.js`, `payment-webhook.js`) e `server/papiragram-billing.js`.
- `node tools/build-public.cjs` aplica hashes de publicação, gera `dist/` e grava o manifesto em `dist/sw.js` e `dist/core/pwa.js` (prefixo vigente em `sw.js`: `papiro-ia-shell-v19-`).
- `core/pwa.js` e `styles/pwa-viewport.css` gerenciam offline, barra do sistema e adaptação de teclado em modais.
- O projeto Supabase `Papiro.IA` usa PostgreSQL 17 (`us-east-1`). A sincronização do acervo usa `user_state` (`mh-estudos-*`). A Fábrica local usa `factory/scripts/*.cjs` com `@supabase/supabase-js`.
- `package.json` exige Node >= 22.13; o CI roda em Node 24 e Python 3.12.
- Para localizar símbolos e a última migration de cada RPC com economia de tokens, consulte `docs/MAPA_DE_FUNCOES.md` (atualizado por `node tools/gen-code-map.cjs`).

## 2. Mapa de Arquivos Críticos

| Área | Arquivos principais | Responsabilidade |
| --- | --- | --- |
| Acervo offline | `index.html`, `bateria.html`, `mapa.html`, `caderno-erros.html`, `simulado.html`, `painel.html`, `guia.html` | Catálogo e estudo local (`core/bateria-engine.js`, `core/mapa-engine.js`, `core/estudos-runtime.js`). |
| Feed e navegação | `reels.html`, `core/papiragram-shell.js`, `core/papiragram-official.js`, `core/papiragram-feed.js`, `core/papiragram-feed-engine.js` | Shell de 5 rotas (`Treinar`, `Simulado`, `Feed`, `Progresso`, `Perfil`), Stories, busca em `Treinar`, `Salvos`, `Até Errar` e feed contínuo. |
| Sessão e dados | `core/sync-config.js`, `core/sync.js`, `core/papiragram-api.js`, `core/papiragram-auth.js`, `core/papiragram-sync.js`, `core/papiragram-guest.js`, `core/papiragram-offline-queue.js` | Sessão, REST/RPC, modo visitante, fila offline e limpeza global no `signOut()`. |
| Cards e UI | `core/papiragram-contracts.js`, `core/papiragram-cards.js`, `core/papiragram-carousel.js`, `core/papiragram-flashcard.js`, `core/papiragram-ui-kit.js`, `core/papiragram-ui-sheets.js` | Normalização, renderização, parser rico (`appendRichText`/`appendInlineBold`) e kit canônico (`chipBar`, `nativeHeader`, `bottomSheet`, `actionButton`). |
| Progresso e provas | `progresso.html`, `core/papiragram-progresso.js`, `core/papiragram-proficiency.js`, `core/papiragram-analytics.js`, `core/papiragram-notebook.js`, `core/papiragram-saved.js`, `core/papiragram-exam*.js`, `core/papiragram-unbeaten.js` | Proficiência por assunto, Caderno de Erros, Salvos nativo, Simulados (próprio e compartilhado `?simulado=<token>`) com cronômetro fiel à prova real e Até Errar (`?modo=invicta`). |
| Economia e Studio | `loja.html`, `ligas.html`, `studio.html`, `core/papiragram-economy.js`, `core/papiragram-leagues.js`, `core/papiragram-checkout.js`, `core/papiragram-studio*.js` | Loja, ligas (especificação em `docs/LIGAS.md`), checkout Asaas e painel editorial/MRP/revisão. |
| Fábrica e build | `factory/scripts/{mrp,ingest,validate,push}.cjs`, `tools/build-public.cjs`, `tools/gen-code-map.cjs`, `sw.js`, `api/*.js`, `server/papiragram-billing.js` | Produção de conteúdo, publicação estática e geração do mapa de funções/RPCs. |

## 3. Banco de Dados e Políticas Vigentes (Supabase)

- **25 tabelas de `public`** têm RLS habilitado, além de `papiragram_private.portuguese_taxonomy_history` e `storage.{buckets,objects}`. Não há Edge Functions no projeto.
- Principais grupos de tabelas:
  - Taxonomia e catálogo: `taxonomy_nodes`, `feed_cards`, `exam_templates`, `exam_template_nodes`, `onboarding_sequence_cards`, `published_challenges`.
  - Perfil e estudo: `papiragram_profiles` (`lives_count` canônica), `papiragram_profile_photos`, `user_state`, `user_active_nodes`, `user_card_interactions`, `user_node_fsrs`, `papiragram_topic_progress`, `papiragram_topic_day`, `user_daily_stats`, `user_error_notebook`, `user_saved_cards`.
  - Provas e Até Errar: `papiragram_mock_exams`, `shared_mock_exams`, `shared_mock_exam_attempts`, `user_unbeaten_records`, `user_unbeaten_sessions`, `user_unbeaten_answers` (idempotência em `20261213240000`).
  - Curadoria, Fábrica, Economia e Ligas: `card_reports`, `editorial_dossiers`, `editorial_mrp_targets`, `editorial_factory_returns`, `editorial_review_decisions`, `leagues`, `league_members`, `store_items`, `user_inventory`, `user_daily_quests`.
- Views protegidas: `papiragram_student_topics`, `papiragram_student_taxonomy`, `papiragram_taxonomy_order` e `league_leaderboard` (`security_invoker = true`, sem acesso `anon`, filtro de privacidade em ligas privadas).
- **Política de acesso vigente (`papiragram_private.access_policy`):**
  - `objective_questions_only = true`, `factory_v2_catalog_only = false`, `enforce_freemium = false`.
  - Quando `enforce_freemium = false`, contas autenticadas têm acesso livre a `get_explore_feed`, `search_focus_cards`, `get_error_notebook`, `get_papiragram_mock_exams` e `get_user_analytics_dashboard`.
  - **Exceção de produto:** **Simulados Compartilhados** (`create_shared_mock_exam` e `submit_shared_mock_exam`) permanecem exclusivos **Pro** mesmo com `enforce_freemium = false`.
- **Migrations recentes no repositório:**
  - `20261213200000_onda3a_simulados.sql` (aplicada)
  - `20261213210000_onda3b_shared_exams_invicta.sql` (aplicada)
  - `20261213220000_fix_league_leaderboard_privacy.sql` (aplicada no remoto sob registro `20261213180745`)
  - `20261213230000_simulado_invicta_fluxos.sql` (aplicada no remoto sob registro `20261213203001`)
  - `20261213240000_estabilizacao_pre_pausa.sql` (aplicada)
  - `20261213250000_factory_patch_legal_anchor.sql` (aplicada)

## 4. Contratos, Fábrica e Decisões Fechadas

- **Stack e Design System:** JS/Node puro; tokens obrigatórios de `design-system/tokens.css` (claro e escuro), parser único `Papiragram.appendRichText` / `appendInlineBold`, texto PT-BR escaneável sem travessões (`—`).
- **Proficiência e Agregação O(1):** atualização incremental na escrita (`submit_card_answer`); leituras analíticas nunca varrem `user_card_interactions`. Micro-checks, enquetes e motivacionais não pontuam em proficiência nem entram no Caderno de Erros.
- **Simulado:** cronômetro segue correndo ao abrir Mapa ou Confirmação (fiel à prova real); troca de aba no shell pausa e preserva estado local.
- **Fábrica v2 e MRP:** metas automáticas por folha ativa P = 25, M = 50, G = 100 questões objetivas (40% N1 / 40% N2 / 20% N3); carrosséis de 8 a 10 telas com micro-check final.
- **Monetização e marca:** planos R$ 19,90/mês e R$ 199,90/ano; teto de 15 cards/dia no Grátis quando `enforce_freemium = true`; IDs internos de paywall (`filter`, `virada_de_chave`, `caderno_cirurgico`, `daily_limit`, `simulado`) preservados.

## 5. Últimas Atualizações

- **14/12/2026 (Manaus), Toasts de Sequência de Acertos (Hit Streak) e Catálogo de 115 Mensagens.** Corrigido o posicionamento de `.ig-combo-banner` (`position: fixed`, `z-index: 72`, `pointer-events: none`) em `styles/papiragram.css` para não desaparecer com o scroll do Feed Contínuo. Centralizado o tracker, a criação dinâmica do banner e o catálogo `HIT_STREAK_POOLS` (115 mensagens em `3, 5, 8, 10, 15, 20, 25+`) com sorteio em baralho (Fisher-Yates) persistido em `mh-estudos-papiragram-hit-streak-bags-v1` em `core/papiragram-celebrations.js`. Disparo imediato/otimista e anti-duplicata em `core/papiragram-feed.js`, `core/papiragram-official.js`, `core/papiragram-unbeaten.js` e `core/papiragram-acervo.js` (cobrindo Feed, Treinar, Caderno de Erros, Salvos, Até Errar e Acervo). Testes em `tests/hit-streak-toast.test.cjs` e cache `papiro-ia-shell-v19-` em `sw.js`.

- **14/12/2026 (Manaus), Ligas Semanais (Documentação).** Criada a especificação oficial em `docs/LIGAS.md` (separando estado atual, Fase 1 semanal com 6 elos e Fase 2) e atualizada a seção 7.3 de `docs/ESPECIFICACAO-COMPLETA-PAPIRAGRAM.md`.

- **14/12/2026 (Manaus), Treinar e Simulado.** Treinar usa os retratos de Progresso nos acordeões, abre o treino por assunto e dá destaque ao Até Errar. No histórico, o Simulado se identifica pela quantidade de questões. Referências: `core/papiragram-shell.js`, `core/papiragram-ui-kit.js` e `core/papiragram-exam-setup.js`.

- **13/12/2026 (Manaus), Upgrade Pedagógico e Técnico do Motor de Comentários:** Rubrica de revisão ativa em `factory/skills/03-fabrica-questoes.md` e `metodologia/padrao-formatacao-escaneavel.md`; pisos mínimos (`verdict` >= 45, `legal_anchor` >= 120, `trap_alert` >= 50, `ponto_chave` 25..200, `distractors_note` >= 140 com todas as incorretas em múltipla escolha, total >= 300/480) e fim do bug de `**verdict**` em `factory/scripts/lib/domain-rules.cjs`; trava >= 80 chars em `core/papiragram-studio-import.js`; edição de `legal_anchor` em `core/papiragram-studio-factory-form.js` e `20261213250000_factory_patch_legal_anchor.sql`; unificação de `normativeBasisBlock` e prefixo `Macete: ` em `core/papiragram-exam-report.js` e `core/papiragram-unbeaten.js`. Testes em `tests/commentary-upgrade.test.cjs` e cache `papiro-ia-shell-v16-` em `sw.js`.

- **13/12/2026 (Manaus), Unificação Visual Anti-Caixas (`Treinar`, `Até Errar`, `Caderno de Erros`, `Salvos` e `Simulado`):** Alinhamento das 5 telas de estudo ao padrão plano contínuo *edge-to-edge* de `Progresso` e `Perfil` usando `uiKit` (`nativeHeader`, `chipBar`, `actionButton`), `.pg-section-head`, `.pg-section-divider`, `.pg-insight-row`, `.pg-native-row`, `.pg-profile-stats` e `.pg-soft-pill` em `core/papiragram-shell.js`, `core/papiragram-unbeaten.js`, `core/papiragram-notebook.js`, `core/papiragram-saved.js`, `core/papiragram-exam-{setup,run-view,report,shared}.js`, `styles/papiragram-shell.css` e `styles/papiragram-analytics.css`, preservando `Feed`, `Progresso` e `Perfil` intactos. Cache `papiro-ia-shell-v15-` em `sw.js`.
- **13/12/2026 (Manaus), Pacote 2 de Fechamento Pré-Pausa (Edge Cases P2, Higiene e Economia de Tokens):** Visibilidade de `unbeaten_10` no Perfil mesmo antes da conclusão (com carga automática de `loadUnbeatenRecords()` ao abrir Perfil direto), preservação de `sprinter` como histórica, retentativa de catálogo em falha de rede, limpeza imediata da busca vazia em `Treinar`, proteção em `summarizeTopics()`, navegação sem disparo paralelo de `for_you` ao abrir `Caderno de Erros`, remoção de `?retomar=1` após consumo, `< Pausar` e checkbox `checked` completo no `Simulado`. Removidos `.aiignore.gitignore`, `api/og-desafio.js` e código morto em `papiragram-official.js` e `papiragram-shell.css`; movidos 3 docs históricos para `docs/arquivo/`; criado `tools/gen-code-map.cjs` gerando `docs/MAPA_DE_FUNCOES.md`; cache `papiro-ia-shell-v11-` em `sw.js`.
- **13/12/2026 (Manaus), Pacote 1 de Fechamento Pré-Pausa (Migration Cirúrgica, Bugs P0/P1 e CI Verde):** Criada `20261213240000_estabilizacao_pre_pausa.sql` (`search_focus_cards` por `discipline_id`, guarda corrigida de `freemium_enabled()` em `get_explore_feed`, `get_error_notebook`, `get_papiragram_mock_exams` e `get_user_analytics_dashboard`, idempotência + lock em `submit_unbeaten_answer`, `p_only_evolving` no `get_error_notebook`). Corrigidos `openFilterModal()`, `cardMatchesNode()`, `exitRun()` offline e quota/UI do `Até Errar`, progresso `1/5..5/5` e `is-recovery-executing` na recuperação, estado neutro do Caderno, `normative_basis` + `_itálico_` + exclusão de arquivados em `Salvos`, limpeza global no `signOut()`, z-index/frestas mobile, copy residual e `SKIP` condicional de `@electric-sql/pglite` nos testes de banco. Referências em `tests/estabilizacao-pre-pausa.test.cjs`.
- **13/12/2026 (Manaus), Etapa 2 (`Treinar`, `Cadernos`, `Matérias` e Conquistas):** Busca blindada fora do DOM em `Treinar`, bloco `1fr 1fr` com `Caderno de Erros` e `Salvos` nativos, acordeão `Matérias` acessível no Free e remoção de atalhos antigos (`Sprint 60s`, `Revisão Espaçada`, `Revisões Rápidas`). Referências em `tests/papiragram-dock.test.cjs` e `tests/achievements.test.cjs`.
