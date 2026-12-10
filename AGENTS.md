# AGENTS.md · Papiro IA

Projeto estático offline-first (HTML/CSS/JS puros, sem build) para estudo ativo de concursos (**Papiro IA**, marca do sistema). Estas instruções valem para qualquer agente (Codex, Claude Code, Antigravity) e priorizam precisão e economia de contexto.

## Mapa do repositório (leia só o necessário)

- `index.html`: Acervo principal (filtros, notas por assunto, modal de estatísticas, backup JSON).
- `caderno-erros.html`: Lista e treino focado de erros/chutes salvos.
- `simulado.html`: Montador de simulados multi-assunto.
- `painel.html`: Painel consolidado de evolução e pontos fracos.
- `reels.html`: **Papiragram** (feed oficial, login, onboarding em 3 passos, trilha inicial, e treino do acervo via `?acervo=1`).
- `progresso.html`, `loja.html`, `ligas.html`: Telas satélite do Papiragram.
- `core/bateria-engine.js`: Engine única das baterias (`window.mhInitBateria`).
- `core/mapa-engine.js`: Engine única dos mapas mentais (`window.mhInitMapa`).
- `core/estudos-runtime.js`: Camada de `localStorage` (`mh-estudos-*`), toast e backup.
- `core/sync.js` + `core/sync-config.js`: Sincronização opcional com Supabase (sem SDK). Config vazia = só local. Passo a passo em `docs/supabase.md`.
- `core/papiragram-*.js`: Módulos do Papiragram (`api`, `contracts`, `official`, `study`, `ui`, `paywall`, `checkout`, `economy`, `leagues`, `progress`, `analytics`, `feed`, `onboarding-test`).
- `core/catalog.js`: Catálogo central (`window.ESTUDOS_CATALOG`), consumido por `index.html`, `simulado.html`, `painel.html` e `check-catalog.py`.
- `materias/<Materia>/<Assunto>/`: Páginas de conteúdo (`bateria-XX-*.html`, `mapa-mental-*.html`) e materiais-base opcionais em `fontes/` (`*.pdf`, `*.indice.md`).
- `metodologia/`: Módulos didáticos e templates HTML (leia apenas o necessário pelo roteamento abaixo).
- `design-system/`: `tokens.css`, `componentes.css`, `papiragram-*.css`, `REGRAS.md`, `PADRAO-PAPIRAGRAM.md`, `CHECKLIST.md`, `fonts/`, `icons/lucide.min.js`, `tools/`.

## Roteamento pedagógico e de UI (leia só o módulo necessário)

Interprete a intenção natural do usuário sem exigir comandos técnicos (ele não precisa falar "GrillMe" nem "Extrair o Caldo"):

1. **Explicar assunto do zero, analisar erros colados ou usar PDFs de `fontes/` (ou anexados no chat):**
   - Leia `metodologia/pedagogia-grillme.md`.
2. **Gerar Bateria (`Treino rápido`, `Nível banca` ou `Revisão completa`):**
   - Leia `metodologia/padrao-baterias.md`, `metodologia/perfil-bancas.md` e o template (`metodologia/bateria-treino-rapido-template.html` ou `metodologia/bateria-nivel-banca-template.html`).
3. **Gerar Mapa Mental interativo (`HTML`):**
   - Leia `metodologia/padrao-mapas.md`, `metodologia/perfil-bancas.md` e `metodologia/mapa-mental-template.html`.
4. **Qualquer conteúdo novo (mapas, baterias, carrosséis, posts):** além do módulo acima, leia sempre `metodologia/padrao-formatacao-escaneavel.md`.
5. **Criar ou alterar telas, fluxos, cards, onboarding ou modais do Papiragram (`reels.html`, `core/papiragram-*.js`, `progresso.html`, `loja.html`, `ligas.html`):**
   - Leia obrigatoriamente `docs/METODOLOGIA-PAPIRAGRAM.md`, `docs/METODOLOGIA-CARROSSEIS.md`, `especifica_o_completa_papiragram.md`, `design-system/REGRAS.md` e `design-system/PADRAO-PAPIRAGRAM.md` antes de editar. Reutilize a moldura `.ig-app > .ig-frame`, os componentes `.ig-*`/`.pg-*` e os helpers em `core/papiragram-ui.js` e `core/motion.js` em vez de criar estruturas visuais paralelas. Nunca faça cálculos oficiais de economia/progresso no cliente em produção nem misture métricas do Papiragram com o acervo offline (`user_state`).
   - **Regra obrigatória de carrosséis (`docs/METODOLOGIA-CARROSSEIS.md`):** todo carrossel do Papiragram deve ter de **5 a 7 telas**, seguir um dos **7 arquétipos** (`versus`, `exceptions`, `trap_autopsy`, `process_flow`, `numbers_map`, `case_law`, `mnemonic_deep`) e usar layouts estruturados (`cover`, `standard`, `comparison`, `example`, `summary`) sem furos de conteúdo.

## Regras de arquitetura e prevenção de bugs

1. **PDFs de cursinho (`fontes/`)**:
   - Não registrar arquivos de `fontes/` em `core/catalog.js`.
   - Nunca ler PDFs inteiros repetidamente: consulte só o tópico/páginas necessárias (ou mantenha um `*.indice.md` leve na mesma pasta, incluindo quadros "Importante/Atenção" e anotações/grifos extraídos do PDF).
   - Use o PDF como base de escopo e linha do curso, cruzando criticamente com pegadinhas de banca e explicações simples (não repita a apostila mecanicamente).
2. **Zero lógica duplicada em `materias/`**:
   - Baterias devem apenas declarar os dados (`BANK`) e chamar `window.mhInitBateria({...})`.
   - Mapas devem apenas declarar os dados e chamar `window.mhInitMapa({...})`.
   - Alterações de comportamento global vão em `core/bateria-engine.js`, `core/mapa-engine.js` ou `core/estudos-runtime.js`.
2. **Catálogo sincronizado**:
   - Todo arquivo novo em `materias/` deve ser registrado em `core/catalog.js`.
3. **Padrão de baterias**:
   - Nomes de arquivo: `bateria-XX-treino-rapido-N.html`, `bateria-XX-nivel-banca-N.html`, `bateria-XX-revisao-completa-N.html`.
   - Equilibrar distribuição de gabaritos (A–E e Certo/Errado) para evitar viés.
4. **Design System e Reutilização de Telas (sem exceções)**:
   - Use apenas tokens `var(--...)` de `design-system/tokens.css` e classes existentes (`mh-` em `design-system/componentes.css` no Acervo/Gestão, e `--ig-*` / `.ig-*` / `.pg-*` descritos em `design-system/PADRAO-PAPIRAGRAM.md` no Papiragram).
   - Nunca invente layouts paralelos quando já existir componente reutilizável (`.ig-frame`, `.ig-topbar`, `.ig-empty-card`, `.ig-card`, `.ig-post-head`, `.ig-post-foot`, `.pg-setup`, `.pg-paywall`) ou helper (`window.mhPapiragramUi`, `window.mhMotion`).
   - Nunca use cores soltas (`#hex`, `rgb()`, `hsl()`), fontes externas ou `font-family` literal.
   - Suporte obrigatório a `data-theme="light"` e `data-theme="dark"` no `<html>`.
   - **Formatos PT-BR.** Milhar com ponto (`1.200`), decimal com vírgula (`1,40`), datas `dd/mm`.
   - **Sem travessões (`—`) em textos corridos:** use vírgula, ponto ou parênteses nas explicações e telas.
5. **Teclado e modais**:
   - Atalhos globais de `keydown` devem ignorar eventos quando o foco estiver em `INPUT`, `TEXTAREA` ou `SELECT`.
6. **Persistência**:
   - Novas chaves em `localStorage` devem começar com `mh-estudos-` para entrar automaticamente no backup/restore.
   - Se a chave nova precisa acompanhar o aluno entre aparelhos, adicione-a à lista `SYNC_KEYS` em `core/sync.js`. Chaves `mh-sync-*` são internas da sincronização e nunca entram no backup.
   - Toda página que lê ou grava progresso deve carregar `estudos-runtime.js`, `sync-config.js` e `sync.js` (nessa ordem).
7. **Tom de comunicação e microcopy**:
   - **Questões e explicações pedagógicas**: seguem padrão técnico, preciso e formal de prova/banca.
   - **Interface, conquistas, avisos, erros e Papiragram**: tom franco de **amigo concurseiro** (zero linguagem institucional ou corporativa). Pode provocar, brincar, usar gírias típicas de concurseiro ("papirar", "banca maldosa", "chute consciente", "fila do banco") e ter humor ácido leve em nomes de conquistas, banners de combo, toasts, estados vazios e mensagens de erro.
8. **Formatação escaneável (todo conteúdo novo)**:
   - Leia `metodologia/padrao-formatacao-escaneavel.md` antes de gerar mapas, baterias, carrosséis ou qualquer texto de conteúdo.
   - Proibido blocão: no máximo 2 frases por parágrafo, uma ideia por bloco, enumeração sempre em lista (`•` ou `1.`) com rótulo antes de `:`, quebras de linha reais (`\n`) e termo-chave em CAIXA ALTA (no máximo 1 ou 2 por bloco).
   - Telas que injetam texto com `\n` devem converter para parágrafos e listas (ver `fmtRich()` em `reels.html`), nunca jogar dentro de um `<p>` cru.

## Validação obrigatória antes de concluir

Rode os 3 scripts a partir da raiz do projeto e corrija qualquer erro até todos retornarem código `0`:

```powershell
python design-system/tools/check-design-system.py .
python design-system/tools/check-bateria.py .
python design-system/tools/check-catalog.py .
```

- **Não abrir navegador para testar automaticamente**: após validar os scripts acima, entregue a alteração para o próprio usuário testar no navegador (só use a subagent `browser` se o usuário pedir explicitamente).
