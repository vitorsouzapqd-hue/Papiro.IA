# Estado do Sistema · Papiragram e Papiro IA

## 1. Resumo Técnico e Stack

- O Papiro IA é o acervo offline-first (`index.html`, `bateria.html`, `mapa.html`, `caderno-erros.html`, `simulado.html`, `painel.html`, `guia.html`). O Papiragram acrescenta feed mobile, treino, simulado, progresso e studio (`reels.html`, `progresso.html`, `loja.html`, `ligas.html`, `studio.html`), tudo em HTML, CSS e JS puros sem transpilação.
- `core/brand.js` centraliza marca, slogan (`Dopamina que aprova.`) e assinatura.
- A Vercel serve `dist/` e mantém os endpoints em `api/` (`create-checkout.js`, `desafio.js`, `payment-webhook.js`) e `server/papiragram-billing.js`.
- `node tools/build-public.cjs` aplica hashes de publicação, gera `dist/` e grava o manifesto em `dist/sw.js` e `dist/core/pwa.js` (prefixo vigente em `sw.js`: `papiro-ia-shell-v23-`).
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
- **Migrations de referência:**
  - Última aplicada no remoto: `20261213250000_factory_patch_legal_anchor.sql` (aplicada).
  - Pendentes de aplicação remota: `20261214100000_fix_motores_fsrs_proficiency_feed.sql` e `20261214110000_focus4_e_sanduiche_direto.sql` (apenas locais; aguardando autorização).

## 4. Contratos, Fábrica e Decisões Fechadas

- **Stack e Design System:** JS/Node puro; tokens obrigatórios de `design-system/tokens.css` (claro e escuro), parser único `Papiragram.appendRichText` / `appendInlineBold`, texto PT-BR escaneável sem travessões (`—`).
- **Proficiência e Agregação O(1):** atualização incremental na escrita (`submit_card_answer`); leituras analíticas nunca varrem `user_card_interactions`. Micro-checks, enquetes e motivacionais não pontuam em proficiência nem entram no Caderno de Erros.
- **Simulado:** cronômetro segue correndo ao abrir Mapa ou Confirmação (fiel à prova real); troca de aba no shell pausa e preserva estado local.
- **Fábrica v2 e MRP:** metas automáticas por folha ativa P = 25, M = 50, G = 100 questões objetivas (40% N1 / 40% N2 / 20% N3); carrosséis de 8 a 10 telas com micro-check final.
- **Monetização e marca:** planos R$ 19,90/mês e R$ 199,90/ano; teto de 15 cards/dia no Grátis quando `enforce_freemium = true`; IDs internos de paywall (`filter`, `virada_de_chave`, `caderno_cirurgico`, `daily_limit`, `simulado`) preservados.

## 5. Últimas Atualizações

Histórico anterior consolidado em `docs/arquivo/HISTORICO_ATUALIZACOES.md`.

- **14/12/2026 (Manaus), Foco de 4 Assuntos no Servidor e Sanduíche Direto:** Criada a migration local `20261214110000_focus4_e_sanduiche_direto.sql` (pendente no remoto) mantendo até 4 assuntos `active` em `get_for_you_queue` com giro automático em Consolidação/esgotamento e alimentação contínua via `escape_cards` ao saturar 12/dia, além de coerência de `sandwich_total`/`sandwich_recovered` em `submit_card_answer`. Em `core/papiragram-feed-engine.js` e `core/papiragram-feed.js`, erros com `objectiveOnly = true` agendam validação direta (`+180`, 2 posições à frente) sem conflito com `-350`. Cobertura em `tests/focus4-sanduiche-direto.test.cjs` e cache `papiro-ia-shell-v23-` em `sw.js`.
- **14/12/2026 (Manaus), Correção dos Motores (FSRS, Proficiência e Feed):** Criada a migration local `20261214100000_fix_motores_fsrs_proficiency_feed.sql` (pendente no remoto) e alinhado `core/papiragram-feed-engine.js` para penalizar FSRS sem inflar Proficiência em erros pós-12ª tentativa/dia, re-respostas de `caderno_erros`/`salvos` e repetições na janela de 20, além de filtrar `get_for_you_queue` pelo template ativo e priorizar `concept_key` com erro recente. Cobertura em `tests/fix-motores-fsrs-proficiency-feed.test.cjs`.
- **14/12/2026 (Manaus), Toasts de Sequência de Acertos (Hit Streak):** Corrigido `.ig-combo-banner` fixo em `styles/papiragram.css` e centralizado o catálogo de 115 mensagens com baralho Fisher-Yates (`mh-estudos-papiragram-hit-streak-bags-v1`) em `core/papiragram-celebrations.js`, com disparo imediato e anti-duplicata no Feed, Treinar, Caderno de Erros, Salvos, Até Errar e Acervo. Cobertura em `tests/hit-streak-toast.test.cjs` e cache `papiro-ia-shell-v19-` em `sw.js`.
- **14/12/2026 (Manaus), Ligas Semanais (Documentação):** Especificação oficial registrada em `docs/LIGAS.md` (estado atual, Fase 1 semanal com 6 elos e Fase 2) e seção 7.3 de `docs/ESPECIFICACAO-COMPLETA-PAPIRAGRAM.md` atualizada.
