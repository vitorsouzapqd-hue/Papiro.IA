# AGENTS.md · Papiro IA & Papiragram

Projeto estático offline-first (**HTML/CSS/JS puros, sem transpilação TS**) para estudo ativo de concursos (**Papiro IA** + **Papiragram**). Estas instruções valem para qualquer agente (Codex, Claude Code, Antigravity) e priorizam economia extrema de tokens e zero regressão.

## 1. Mapa oficial do repositório (leia apenas os arquivos da tarefa)
- **Marca Papiragram.** O slogan oficial é **Dopamina que aprova.** Consulte [Marketing e marca](docs/MARKETING_AND_BRANDING.md) em tarefas de identidade ou divulgação e use os tokens de `core/brand.js` no código.
- **Acervo offline (Papiro IA):**
  - `index.html`, `caderno-erros.html`, `simulado.html`, `painel.html`, `guia.html`, `bateria.html`, `mapa.html`.
  - `core/bateria-engine.js`, `core/mapa-engine.js`, `core/estudos-runtime.js`, `core/library.js`, `core/catalog.js` (persistência `mh-estudos-*`).
  - `core/sync.js` + `core/sync-config.js`: Sincronização opcional (`user_state`, sem SDK; guia em `docs/supabase.md`).
- **Ecossistema Papiragram (shell mobile 480px):**
  - `reels.html` (feed, onboarding, modo acervo `?acervo=1`), `progresso.html`, `loja.html`, `ligas.html`.
  - `studio.html`: Painel editorial administrativo (`is_papiragram_admin()`), MRP Editorial e fila de revisão.
  - `core/papiragram-shell.js`: Topo e dock inferior de 5 rotas (`Treinar · Simulado · Feed · Progresso · Perfil`, `docs/arquitetura-navegacao-shell.md`).
  - `core/papiragram-*.js`: Módulos coesos de domínio (`contracts -> core -> api -> analytics/study/ui/test-bank/onboarding-test/checkout/paywall/economy/leagues/achievements/ui-kit/carousel/onboarding/cards/feed/saved/notebook/exam*/unbeaten/acervo/official`), detalhados em `docs/ARQUITETURA-ESCALA-PAPIRAGRAM.md` e indexados em `docs/MAPA_DE_FUNCOES.md`.
  - `styles/`: `papiragram.css`, `papiragram-shell.css`, `papiragram-analytics.css`, `papiragram-studio.css`, `pwa-viewport.css`.
  - `api/` e `server/`: Endpoints Vercel (`api/*.js`) e conciliação de billing (`server/papiragram-billing.js`).
- **Infraestrutura, Design System, Banco e Fábrica Local:**
  - `sw.js` + `tools/build-public.cjs`: Cache PWA e build estático em `dist/` para a Vercel.
  - `design-system/`: `tokens.css`, `componentes.css`, `REGRAS.md`, `PADRAO-PAPIRAGRAM.md`, `tools/` (`check-design-system.py`, `check-bateria.py`, `check-catalog.py`, `check-papiragram-css.js`).
  - `supabase/migrations/` e `supabase/seeds/`: Migrations SQL aplicadas via Supabase MCP.
  - `metodologia/`: Módulos didáticos, perfil de bancas e templates HTML.
  - `factory/`: CLI local em Node/JS puro (`scripts/*.cjs`), validadores e skills (`skills/*.md`).
  - `fontes/` e `local-factory/`: PDFs originais e workspaces locais (**ignorados no `.gitignore`; nunca versionar nem enviar ao Storage**).

## 2. Roteamento cirúrgico (NÃO leia docs fora da rota abaixo)
- **Economia de tokens:** Consulte `docs/MAPA_DE_FUNCOES.md` antes de abrir arquivos grandes ou migrations antigas; rode `node tools/gen-code-map.cjs` após alterações estruturais.
- **Explicar assunto, analisar erros ou ler PDFs de `fontes/`:** leia `metodologia/pedagogia-grillme.md`.
- **Gerar Bateria ou Mapa Mental:** leia `metodologia/padrao-baterias.md` (ou `padrao-mapas.md`), `metodologia/perfil-bancas.md`, `metodologia/padrao-formatacao-escaneavel.md` e o template HTML correspondente.
- **Operar ou evoluir a Fábrica de Conteúdo / MRP:** leia `factory/skills/*.md` (apenas a skill da etapa) e `core/papiragram-contracts.js`.
- **Editar Telas/UI do Papiragram (`reels.html`, `progresso.html`, `studio.html`, `loja.html`, `ligas.html`):** leia **apenas** `docs/padrao-visual-telas.md` e `design-system/PADRAO-PAPIRAGRAM.md` (mais `docs/ARQUITETURA-ESCALA-PAPIRAGRAM.md` somente se adicionar novo script `<script>`).
- **Aconselhamento técnico:** `/aconselhador` no Antigravity e `$aconselhador` no Codex. Se a interface receber `/aconselhador`, `$aconselhador` ou `Ative o aconselhador` como texto, trate a frase como ativação explícita. Leia `.agents/skills/aconselhador/SKILL.md`, comece por `docs/ESTADO_DO_SISTEMA.md` e mantenha o modo somente leitura durante o chat.

## Documentação Obrigatória de Produto e Marca

- Texto de interface, notificações, conquistas, mensagens de erro e revisão de tom: consulte [Marca e tom de voz](docs/BRAND_AND_VOICE.md), incluindo o Filtro Anti-IA e os termos proibidos.
- Landing page, onboarding persuasivo, anúncios e respostas a objeções: consulte [Público e copywriting](docs/AUDIENCE_AND_COPY.md).
- Limite de 15 cards por dia no Grátis, paywall, planos de R$ 19,90/mês e R$ 199,90/ano e regras de acesso: consulte [Monetização e paywall](docs/MONETIZATION_AND_PAYWALL.md).
- Cards compartilháveis em 9:16, Web Share API e crescimento orgânico: consulte [Crescimento e distribuição](docs/GROWTH_AND_DISTRIBUTION.md).

## 3. Regras permanentes de arquitetura e domínio
1. **Stack JS/Node pura:** Todo código de frontend (`core/*.js`) e CLI local (`factory/scripts/*.cjs`) deve ser JavaScript puro compatível com Node e navegador sem etapa de transpilação. Mantenha módulos JS abaixo de ~500 linhas.
2. **Motor de Proficiência e Integridade de Dados:**
   - Respeitar os contratos de `core/papiragram-contracts.js` e os valores de `status` já existentes no banco (usar arquivamento suave `'arquivado'`, nunca `DELETE` em massa).
   - Agregação O(1) na escrita (proibido varrer `user_card_interactions` em leituras analíticas).
   - Micro-checks do último slide de Carrosséis, Enquetes e cards Motivacionais não pontuam no cálculo de proficiência nem entram no Caderno de Erros.
3. **Expansão MRP e Carrosséis v2:**
   - A Entrega 1A substitui a curva editorial de estoque `60/30/10` e as metas antigas de `P/M/G`. As metas automáticas por folha ativa são **P = 25, M = 50, G = 100 questões objetivas**, com **40% N1 / 40% N2 / 20% N3**. Os outros formatos têm meta automática zero. Metas manuais prevalecem e nós agrupadores seguem bloqueados para produção direta.
   - A receita do lote é definida em `00-order.json` a partir de `--quantity 10 | 20 | 25` (padrão `20`) e da lacuna líquida. Consulte [Fábrica v2](factory/README.md) para o mix por estilo e nível e o uso de `--batch` nas etapas locais.
   - **Carrosséis (`docs/METODOLOGIA-CARROSSEIS.md`):** todo carrossel deve ter de **8 a 10 telas**, estruturadas em HTML/CSS nativo com gancho, regras agrupadas, exceção/pegadinha, exemplos práticos/leves (máx. 2 telas leves mantendo rigor técnico), resumo/mnemônico e micro-check interativo de 1 clique na última tela.
4. **PDFs de cursinho (`fontes/`):**
   - Nunca registrar arquivos de `fontes/` em `core/catalog.js` nem ler PDFs inteiros de uma vez (extrair por intervalo de páginas sanitizando rodapés/topos de copyright, dados pessoais e páginas em branco de anotação).
5. **Design System e Padrão Visual (`docs/padrao-visual-telas.md`):**
   - Superfície plana contínua anti-caixas (`.pg-native-*`, divisores horizontais sutis, `.pg-native-header`, `.pg-native-row`). Proibido botões em CAIXA ALTA, cards pesados empilhados ou topbars legadas com `← FEED`.
   - Use apenas tokens `var(--...)` de `design-system/tokens.css` e classes `.ig-*` / `.pg-*` / `mh-*`. Proibido `#hex`, `rgb()`, `hsl()` ou fontes externas. Suporte obrigatório a `data-theme="light"` e `data-theme="dark"`.
   - Parser único `Papiragram.appendRichText` / `fmtRich()` sem `innerHTML` dinâmico.
6. **Formatação Escaneável e Microcopy:**
   - Proibido blocão: no máximo 2 frases por parágrafo, uma ideia por bloco, listas com `•` ou `1.` e no máximo 1–2 termos em CAIXA ALTA por bloco.
   - **Proibido usar travessões (—)** em textos corridos, explicações, questões ou telas (use vírgula, ponto ou parênteses).
   - Formatos PT-BR (`1.200`, `1,40`, `dd/mm`). UI em tom franco de amigo concurseiro; enunciados e comentários técnicos em padrão formal de banca.
7. **Persistência e Teclado:**
   - Chaves `localStorage` começam com `mh-estudos-` (adicionar em `SYNC_KEYS` de `core/sync.js` se precisarem sincronizar). Atalhos de `keydown` ignoram `INPUT`, `TEXTAREA` e `SELECT`.

## Regra obrigatória de UI · Reutilização e Design System

Esta regra vale para toda tarefa de UI no Papiro IA e no Papiragram.

- Antes de editar, consulte `docs/padrao-visual-telas.md` e `design-system/PADRAO-PAPIRAGRAM.md`. Procure um equivalente nas telas e nos módulos relevantes para a tarefa.
- Quando existir um componente ou renderizador compartilhado para a mesma função, use-o diretamente, com as classes, tokens e estados já adotados. Para um padrão existente apenas em outra tela, siga a mesma composição e reaproveite as classes. Extraia um componente compartilhado se isso evitar duplicar comportamento e preservar os usos atuais.
- Aplique a regra a modais, drawers, chips, botões, badges, barras de progresso, estados vazios e compartilhamento. Para cards de Stories, procure pelo fluxo de prévia e exportação, além da aparência da tela.
- Se faltar um equivalente, componha o novo elemento com as classes e os tokens oficiais. Confirme os temas claro e escuro, o layout mobile e, quando aplicável, foco e teclado. Rode `check-papiragram-css.js`, `check-design-system.py` e os demais validadores exigidos pelo `AGENTS.md`.
- No relatório final, cite cada componente reaproveitado com seu arquivo de origem. Para cada elemento novo, explique qual necessidade os padrões existentes não atendiam e como ele foi validado.

## 4. Validação obrigatória antes de concluir
- Toda mudança em `.html`, `.css` ou `core/*.js` exige rodar `node tools/build-public.cjs` para atualizar hashes/versão em `sw.js` e `dist/`.
- Rode todos os validadores a partir da raiz e corrija qualquer erro até todos retornarem código 0:

Get-ChildItem core\*.js | ForEach-Object { node --check $_.FullName }
node --check sw.js
node design-system/tools/check-papiragram-css.js
python design-system/tools/check-design-system.py .
python design-system/tools/check-bateria.py .
python design-system/tools/check-catalog.py .
node --test --test-isolation=none tests/*.test.cjs

- **Proibido rodar testes E2E autônomos** (Playwright, Puppeteer ou navegador headless) sem pedido explícito do usuário.

## 5. Manutenção do Mapa Vivo
- Antes de concluir uma tarefa que altere schema do banco (migrations, tabelas, RPCs ou RLS), contratos de dados, telas principais, build ou fluxos da Fábrica de Conteúdo, o agente executor atualiza apenas as seções afetadas de `docs/ESTADO_DO_SISTEMA.md` e registra a data e a referência verificadas. Mantenha o arquivo abaixo de 300 linhas.
- Alterações visuais menores e correções pontuais de texto dispensam atualização. Em `/aconselhador`, a manutenção cabe ao agente executor em outro chat.
