# Arquitetura de Escala e Mapa Oficial do Papiragram

Este documento consolida os pilares técnicos da arquitetura de escala do **Papiragram** (Papiro IA), a organização definitiva de pastas, a ordem de scripts e as migrations aplicadas no Supabase.

---

## 1. Princípio Arquitetural
* **Complexidade nas RPCs (*Zero Trust*):** toda regra de progressão, economia, FSRS-J, Protocolo Sanduíche, agregação de estatísticas e travas de segurança é executada server-side via RPCs `SECURITY DEFINER` no Supabase.
* **Simplicidade orientada à ação na UI:** o frontend consome contratos JSON prontos e foca em fluidez de estudo, resposta otimista (`< 50ms`) com reconciliação em segundo plano e feedback tátil.
* **Isolamento offline garantido:** o Acervo offline (`index.html`, `simulado.html`, `caderno-erros.html`, `painel.html`, `user_state`, `mh-estudos-*`) não mistura métricas nem persistência com as tabelas oficiais do Papiragram.

## 2. Leitura O(1) via Agregação na Escrita
* `get_user_analytics_dashboard` é proibido de varrer `user_card_interactions`.
* Contadores agregados incrementalmente em `submit_card_answer`:
  * `user_node_fsrs`: `attempts_count`, `correct_count`, `last_sandwich_failed`.
  * `user_daily_stats`: `correct_time_sum_ms` (clamping de `1.000 ms` a `120.000 ms` apenas em acertos), `sandwich_total` e `sandwich_recovered`.
* **Contingência:** `recalculate_user_stats(p_user_id)` reconstrói os contadores a partir de `user_card_interactions` (restrita a `is_papiragram_admin()` ou `service_role`).

## 3. Taxonomia Canônica Multi-Edital e Arquivamento Suave
* `exam_template_nodes`: inclui `priority_order`, `weight` e `editorial_tier` (`P1`, `P2`, `P3`).
* `user_active_nodes`: segmentada por `(user_id, template_id, node_id)`, mantendo no máximo 4 nós ativos por edital.
* `feed_cards`: inclui `legal_refs` (array indexado via GIN) e `concept_key` (para pareamento exato no Sanduíche).
* **Arquivamento suave:** cards desativados usam `status = 'arquivado'` em `card_status_enum` (nunca `DELETE`).

## 4. Motor de Fila Anti-Esgotamento (`get_for_you_queue` / `get_sandwich_pair`)
* **Piso técnico:** prioriza nós folha no Piso P3 (`>= 6 questões + >= 2 carrosséis + >= 1 tweet`), com fallback temporário (`>= 3 questões + >= 1 reforço visual`) enquanto o edital não tiver 4 tópicos P3.
* **Pareamento exato no Sanduíche:** prioriza `concept_key` idêntico ao do card errado (excluindo o próprio `card_id`), com fallback para o mesmo `primary_node_id`.
* **Afinidade suave de dificuldade:**
  * `stability < 2`: `facil -> medio -> dificil`
  * `2 <= stability < 5`: `medio -> dificil -> facil`
  * `stability >= 5`: `dificil -> medio -> facil`
* **Cooldown dinâmico e cascata de 4 níveis:** `72h` após acerto, `12h` após erro na mesma questão, `14d` para cards visuais orgânicos (ignorado sob demanda no Sanduíche); cascata por (1) Revisões vencidas (até 40%) -> (2) Janela de Foco (`<= 4`) -> (3) Válvula de Escape por `priority_order` sem inserir em `user_active_nodes` -> (4) Modo Reforço.

## 5. Confiabilidade Mobile e PWA (`sw.js`)
* Validação leve de `timezone` via `public.resolve_safe_tz` (evitando varredura em `pg_timezone_names` por resposta) com trava de alteração de `24h` (`timezone_updated_at`).
* Trava dupla do Cofre (`open_papiro_vault`): `last_vault_opened_date < v_today` e `last_vault_opened_at <= now() - interval '18 hours'`.
* Idempotência via `client_event_id` indexado por `(user_id, card_id, answered_at DESC)`.
* `sw.js`: cache isolado por publicação, com hashes gerados em `tools/build-public.cjs`. O worker assume após validar o pré-cache. A página recarrega com trava de 10 segundos. Avatares e fotos entram sob demanda. Veja `docs/arquitetura-pwa-atualizacoes.md`.

---

## 6. Mapa Oficial do Repositório e Camada Modular

### Estrutura de Pastas
```text
Papiro.IA/
├── index.html, bateria.html, mapa.html, caderno-erros.html, simulado.html, painel.html, guia.html  # Acervo offline (Papiro IA)
├── reels.html, progresso.html, loja.html, ligas.html, studio.html                                   # Ecossistema Papiragram
├── AGENTS.md, CLAUDE.md, README.md, manifest.webmanifest, sw.js, favicon.ico
├── assets/               # Marca (brand/) e imagens do feed (reels/)
├── core/                 # Motores compartilhados + módulos domain-scoped do Papiragram
├── styles/               # CSS consolidado do Papiragram (papiragram.css, papiragram-studio.css)
├── design-system/        # tokens.css, componentes.css, papiragram-{onboarding,community}.css, tools/
├── docs/                 # Exclusivamente documentação oficial (.md)
├── metodologia/          # Pedagogia GrillMe, perfil de bancas e templates de baterias/mapas
└── supabase/
    ├── migrations/       # Migrations versionadas aplicadas via Supabase MCP
    └── seeds/            # Seeds históricos de taxonomia e lotes SQL
```

### Ordem Obrigatória de `<script defer>` (Papiragram)
Todos os scripts do Papiragram devem respeitar esta precedência em HTMLs que os carregam:
1. Base offline/auth (sync, síncrono ou antes dos módulos): `estudos-runtime.js` -> `sync-config.js` -> `sync.js`. Carregue `core/brand.js` antes dos módulos do Papiragram que consomem a marca.
2. Contratos e núcleo reativo (sempre primeiros entre `papiragram-*`):
   * `core/papiragram-contracts.js` (`window.mhPapiragramContracts`): normalização e validação de payloads.
   * `core/papiragram-core.js` (`window.Papiragram`): store reativo (`state`, `swr`), helpers DOM (`el`, `clearNode`), parser único de texto rico (`appendRichText`, `appendInlineBold`), curva de nível (`levelFromXp`), fluidez e `generateClientEventId`.
3. Serviços e utilitários:
   * `core/papiragram-api.js` (`window.mhPapiragramApi`): cliente RPC/REST Supabase.
   * `core/papiragram-analytics.js` (`window.mhPapiragramAnalytics`): wrapper de leitura analítica O(1).
   * `core/papiragram-study.js` (`window.mhPapiragramStudy`): fallback de fila FSRS-J e plano de estudo.
   * `core/papiragram-ui.js` (`window.mhPapiragramUi`): `element`, `button`, `httpsUrl`, `localDate`, `dialog`, `bindSubpageChrome`, delegando `computeLevel` para `Papiragram.levelFromXp`.
4. Simulação local / Checkout / Economia / Conquistas:
   * `dev/papiragram-test-bank.js` + `dev/papiragram-onboarding-test.js`: modo local `?teste-onboarding=1`, excluído da publicação.
   * `core/papiragram-checkout-config.js` + `core/papiragram-checkout.js` + `core/papiragram-paywall.js`: interface legada do paywall e polling de checkout. A regra oficial de acesso e preços está em [Monetização e paywall](MONETIZATION_AND_PAYWALL.md).
   * `core/papiragram-economy.js` + `core/papiragram-leagues.js` + `core/papiragram-progresso.js` + `core/papiragram-achievements.js`: Loja/Cofre, Ligas/Desafio FDS, Progresso por assunto e conquistas.
5. UI do Feed e Orquestração (apenas em `reels.html` / `progresso.html` / `studio.html`):
   * `core/papiragram-ui-kit.js` (`Papiragram.uiKit`): ícones, cores de avatar, som/háptica, wrapper para `Papiragram.appendRichText` e kit canônico único (`chipBar`, `nativeHeader`, `bottomSheet`, `actionButton`).
   * `core/papiragram-ui-sheets.js` (`Papiragram.uiSheets`): bottom sheets compartilhados de ciclo, denúncia e escolha de compartilhamento construídos sobre o `uiKit`.
   * `core/papiragram-carousel.js` (`Papiragram.carousel`): carrosséis 5 a 7 telas nos 5 layouts.
   * `core/papiragram-onboarding.js` (`Papiragram.onboarding`): wizard de 4 etapas + sequência inicial.
   * `core/papiragram-feed-engine.js` (`Papiragram.feedEngine`): motor de ranqueamento adaptativo por `proficiency_level` (escala de 5 níveis documentada em `docs/metodologia-pedagogica.md`), lendo as constantes canônicas de `core/papiragram-contracts.js` (níveis cognitivos 1/2/3, faixas `<= 200` / `201..400` / `> 400` e trava de cadência leve: sem 2 Nível 3 seguidas e mínimo de 3 cards de baixo atrito a cada janela de 5).
   * `core/papiragram-flashcard.js` (`Papiragram.flashcard`) conecta os gestos e a autoavaliação ao temporizador do motor do feed. Carregue o módulo depois do motor e antes do renderizador de cards.
   * `core/papiragram-cards.js` (`Papiragram.cards`): renderizador de `question`, `poll`, `carousel`, `short_post`, `photo_post` e `flashcard` (incluindo selo `Fixação rápida` para questões Nível 1).
   * `core/papiragram-feed.js` (`Papiragram.feed`): fila oficial *Para Você*/*Explorar*, clique otimista e Sanduíche paralelo.
   * `core/papiragram-acervo.js`: modo legado/offline `?acervo=1` (contém `mhCreatePapiragramFeed`, deve preceder `papiragram-official.js`).
   * `core/papiragram-official.js`: orquestrador fino da sessão em `reels.html`.
   * `core/papiragram-studio.js`: painel editorial em `studio.html`. Carregue `papiragram-studio-factory-form.js` antes de `papiragram-studio-factory.js`, e ambos antes do painel.

---

## 7. Migrations Oficiais Aplicadas no Supabase (`supabase/migrations/`)

1. `20261209235500_fase1_papiragram.sql`: Agregação O(1) na escrita, `legal_refs` + `concept_key`, `status = 'arquivado'`, `recalculate_user_stats` e `get_user_analytics_dashboard` v2.
2. `20261210000100_fase2_motor_fila.sql`: `get_for_you_queue` (cascata de 4 níveis, piso P3 e afinidade por `stability`) e `get_sandwich_pair` (pareamento por `concept_key`).
3. `20261210000200_fase3_studio_rls.sql`: Políticas RLS administrativas (`is_papiragram_admin()`) para `feed_cards` e `exam_template_nodes`.
4. `20261210000300_fase4_classificacao_e_metadados.sql`: Classificação P1/P2/P3 e metadados nos editais e cards existentes.
5. `20261210000400_fase4_lacunas_piso_p3.sql`: Carga de lacunas para cobertura de Piso P3/P2 na matriz PRF.
6. `20261210000500_fase5_performance_rpcs.sql`: Índice composto `idx_interactions_user_card_answered`, helper `resolve_safe_tz` e eliminação de leituras em `pg_timezone_names`.

---

## 8. Validação Obrigatória antes de Commit / Deploy

```powershell
Get-ChildItem core\*.js | ForEach-Object { node --check $_.FullName }
node --check sw.js
node design-system/tools/check-papiragram-css.js
python design-system/tools/check-design-system.py .
python design-system/tools/check-bateria.py .
python design-system/tools/check-catalog.py .
```
