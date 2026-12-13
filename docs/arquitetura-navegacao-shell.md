# Arquitetura do Shell de Navegação Nativo · Papiragram

Este documento formaliza o shell unificado de navegação do **Papiragram** (`core/papiragram-shell.js`), compartilhado entre `reels.html` e `progresso.html`, com barra de abas nativa em toda a largura e separação clara entre **Treinar**, **Simulado**, **Feed**, **Progresso** e **Perfil**.

---

## 1. Anatomia do Topo Enxuto (`reels.html`)

O cabeçalho superior (`.ig-topbar.pg-official-header`) possui **linha única** e altura compacta:

- **Canto Superior Esquerdo (`Papiragram ⌄`):**
  - Botão `.pg-brand-trigger` exibindo o wordmark **Papiragram** (`--font-ig-brand`) acompanhado de um chevron discreto (`⌄`).
  - Ao tocar em `Papiragram ⌄`, abre o menu suspenso `.pg-feed-dropdown` ancorado abaixo da marca para alternar entre:
    - **`Para você`** (algoritmo adaptativo guiado por proficiência e ciclo);
    - **`Feed Personalizado`** (foco estrito em filtros manuais / matérias escolhidas).
  - A opção ativa exibe um ícone de check (`✓`). Fechado ao tocar fora, ao selecionar ou pressionar `Escape`.
- **Canto Superior Direito (sem caixas, ícone + número limpos):**
  - Indicador minimalista de **Nível** (`⚡ Nv. X`, sem borda nem fundo de pílula; abre o modal unificado na aba `XP e Níveis`, onde fica a barra detalhada de progresso).
  - Indicador minimalista de **Ofensiva** (`🔥 N`, sem borda nem fundo de pílula; abre o modal unificado na aba `Ofensivas e Conquistas`).
  - Quando não-Pro, exibe também o indicador compacto de vidas no mesmo padrão limpo.
  - Ambos possuem área de toque `>= 44×44px`, `tabular-nums`, pulso discreto ao ganhar XP/ofensiva e ocultação automática em `body.is-guest-challenge`.
  - **Proibido no topo:** botão solto de alternar tema, botão de grade/hub ou barra secundária de 4 abas (`Para Você / Feed Personalizado / Erros / Simulado`). A troca de tema vive em **Perfil → Preferências**.

---

## 2. Faixa de Stories Limpa (`#pg-official-stories`)

A faixa horizontal de Stories é exibida exclusivamente na rota **`Feed`** quando o usuário está no modo **`Para você`** (fora de onboarding, modo foco, telas de auth ou modo convidado):

1. **1º círculo (`Meu Ciclo`):** avatar circular (`64px`) com anel da marca e badge `+` no canto inferior direito, abrindo o modal de seleção de matérias do ciclo (`Meu Ciclo`).
2. **2º círculo (`Mistura` / `ALL`):** retorna ao fluxo misturado ou embaralha a fila.
3. **Círculos seguintes:** disciplinas ativas no ciclo do usuário (`D. Admin`, `D. Const`, `Portug`, etc.).
- O atalho `Salvos` não aparece nos Stories; o bloco **`Salvos`** tem destaque próprio na rota **`Treinar`**.

---

## 3. Dock Inferior Nativo Full-Width (`.pg-dock`)

Renderizado e gerenciado por `core/papiragram-shell.js` em `reels.html` e `progresso.html`:

- **Posicionamento e Geometria:**
  - Barra fixa ancorada na base (`position: fixed; bottom: 0; left: 50%; transform: translateX(-50%); width: 100%; max-width: var(--pg-reels-max-width);`) ocupando toda a largura útil do shell com `padding-bottom: env(safe-area-inset-bottom, 0px)` e linha superior sutil (`--pg-dock-border`).
  - Tokens dedicados em `design-system/tokens.css` para os temas claro e escuro (`--pg-dock-bg`, `--pg-dock-border`, `--pg-dock-active-bg`).
- **5 Rotas Principais (`grid-template-columns: repeat(5, minmax(0, 1fr))`, área de toque `>= 44×44px`):**
  1. **`Treinar`** (`?tab=treinar`, alias retrocompatível `?tab=explorar`, ícone `ICONS.target`) → ativa a visão contínua **`Treinar`** com busca, **Até Errar**, **Caderno de Erros**, **Salvos** e catálogo de **Matérias**.
  2. **`Simulado`** (`?tab=simulado` ou `?modo=simulado`, ícone `ICONS.timer`) → abre diretamente o hub de provas e montagem de **Simulado** (com banner de retomada, filtros, `Código / Link`, `Simulados anteriores` e ponto discreto `.pg-dock-dot` quando há rascunho em `localStorage`). A rota `?simulado=<token>` continua funcionando integralmente.
  3. **`Feed`** (`reels.html`, ícone `ICONS.home`, destaque central `.pg-dock-item--center`) → ativa o feed contínuo ou rola ao topo e atualiza quando já ativo.
  4. **`Progresso`** (`progresso.html`, ícone `ICONS.chart`) → navega para `progresso.html` preservando `?teste-onboarding=1` quando presente.
  5. **`Perfil`** (`?tab=perfil`, avatar/iniciais do usuário ou ícone `ICONS.user`) → ativa a visão de tela cheia **`Perfil`**.
- **Ocultação automática:** oculto durante prova ativa (`is-exam-executing`, `data-exam-active="1"`), corrida ativa em Modo Foco do **Até Errar** (`is-unbeaten-executing`, `data-unbeaten-active="1"`), sessão de recuperação do Caderno de Erros (`is-recovery-executing`), modal de resposta aberta (`is-answer-modal-open` ou `.pg-answer-modal` visível), `body.is-guest-challenge`, `.is-auth` e `.is-setting-up`.
- **Safe Area e Folga de Rolagem:**
  - `#pg-official-deck` e `.pg-subpage-scroll` aplicam folga inferior adequada com `env(safe-area-inset-bottom, 0px)` para que nenhum conteúdo fique encoberto pela barra inferior.

---

## 3.1 Feed Contínuo Real (Prévia Natural do Próximo Card)

No modo de feed normal (usuário autenticado / navegação livre), `#pg-official-stage` e `#pg-official-deck` operam em **rolagem vertical contínua nativa** (`.is-continuous-feed`):

- **Fluxo Vertical sem Travamento:**
  - Sem `height: 100vh`/`100dvh` forçado nos wrappers de cada card e sem `scroll-snap-type: y mandatory`.
  - `#pg-official-deck` usa `display: flex; flex-direction: column; gap: 14px;` sobre `--ig-canvas`.
- **Paginação Infinita em Lotes (`IntersectionObserver`):**
  - Carga inicial de `6` a `8` cards sem duplicação de `card.id` no DOM (`mountedIds`).
  - Troca de matéria nos Stories, alternância `Para você` / `Feed Personalizado`, entrada/saída do `Modo Foco` ou *Pull-to-Refresh* no topo limpam o container e retornam ao topo.
  - Entrar no **Modo Foco** a partir de **Treinar** atua em recorte de sessão (`state.focus`) preservando intactos os filtros salvos de `state.page` do **Feed Personalizado**.
- **Temporizador de flashcards:** usa área rolável com limiar de **65%** e relógio monotônico preservado fora da tela ativa.
- **Blindagem do Modo Convidado (`body.is-guest-challenge`):** mantém o funil de convidado (`1 + 3 + Assinatura`) isolado sem acesso ao feed livre.

---

## 4. Visões Integradas: `Treinar`, `Simulado` e `Perfil`

Todas as rotas do shell seguem `docs/padrao-visual-telas.md` (superfície plana contínua anti-caixas, cabeçalho `.pg-native-header`, faixas `.pg-section-divider` e tokens de `design-system/tokens.css`), preservando o estado do feed em segundo plano e sincronizando a URL via `history.replaceState`.

- **Ocultação do Topo Global do Feed:** quando `Treinar`, `Simulado` ou `Perfil` está ativo (`#papiragram-official.is-shell-overlay`), a barra superior global do feed (`Papiragram ⌄`, Nível, Ofensiva), os Stories e a subbarra ficam ocultos.

### 4.1 Rota `Treinar` (`?tab=treinar`, alias `?tab=explorar`, `?modo=invicta`)
- **Topo:** `.pg-native-header` com título **`Treinar`**.
- **Busca Unificada e Blindada:** `.pg-native-search` com sugestões rápidas quando vazio (`Lei 14.133`, `CF/88`, `8.112`), estado de busca e sequenciador de requisições persistidos fora da reconstrução do DOM (imune a `papiragram:analytics-updated` e respostas antigas fora de ordem), atalho `"Focar em <consulta>"`, seção **`Assuntos`** (gate `Buscar por assunto no Pro` no Free com `access.freemium`; contagens exibidas apenas quando `get_focus_catalog_counts` retorna dados válidos) e **`Leis e enunciados`** (trecho, matéria/assunto, chips de `legal_refs` e cabeçalho com a contagem exata de cards renderizados).
- **Card `Até Errar`:** título, subtítulo (`"Acertou, segue. Errou uma, encerra."`), badge com recorde geral e ações **`Jogar agora`** (inicia imediatamente em Modo Foco com todas as matérias e bancas) e **`Filtrar`** (abre bottom-sheet com Matéria, Banca, mini-métricas de `get_unbeaten_records`, `Compartilhar recorde` e `Iniciar Até Errar`). Execução e encerramento rodam no host de `Treinar` (`#pg-unbeaten`).
- **Cadernos (`1fr 1fr`, ocultos durante busca ativa):**
  - **`Caderno de Erros`:** exibe estado neutro (`—`) enquanto o snapshot analítico não carregar e `N pendentes` ou `Zerado` com dados reais; preserva o paywall interno `virada_de_chave` e retorna para `Treinar` ao fechar quando aberto dessa rota.
  - **`Salvos`:** nomenclatura unificada para `Salvos` (preservando o trigger interno `caderno_cirurgico`), usando exclusivamente `profile.access.saved_count` em cache indexado por `user_id` (estado neutro `—` quando indisponível, atualizado localmente ao salvar ou remover); na tela nativa de `Salvos` (`#pg-saved-view`), o CTA de revisão em fila só habilita quando houver questão elegível salva, com selo explícito **`Pro`** para usuários Free.
- **Catálogo Navegável `Matérias` (acordeão, oculto durante busca ativa):**
  - Sempre populado a partir da taxonomia acessível ao aluno, mesmo quando `get_focus_catalog_counts` retornar `PRO_REQUIRED` (Free), exibindo selo **`Pro`** e acionando o gatilho `filter`.
  - Exibe contagens nos assuntos-folha apenas com retorno válido de `get_focus_catalog_counts`, oculta assuntos com `0` questões somente após carga válida e **nunca** soma contagens dos filhos para calcular a linha da matéria pai.
- Os antigos atalhos **`Sprint 60s`**, **`Revisão Espaçada`** e **`Revisões Rápidas`** foram removidos de `Treinar` (`sprinter` permanece preservado somente como conquista histórica para quem já a concluiu, enquanto **`Até Errar`** recebe conquista própria aos `10` acertos seguidos).

### 4.2 Rota `Simulado` (`?tab=simulado`, `?modo=simulado`)
- **100% Provas:** exibe diretamente `Montar prova` (`Código / Link`, banner de retomada quando houver rascunho ativo, filtros de prova, `Simulados anteriores` e rodapé sticky), mantendo a execução em Modo Foco dentro da rota e histórico em `Resumo | Gabarito`.

### 4.3 Rota `Perfil` e Configurações (`?tab=perfil`)
- **Identidade:** bloco plano limpo com avatar, nome, nível atual, barra de XP, ofensiva e atalhos para **XP, Ofensivas e Conquistas** e **Progresso por Assunto**.
- **Seção `Preferências`:** **Meu Ciclo / Edital**, **Tema escuro** (`mh-estudos-theme`) e **Sons e vibração** (`mh-estudos-papiragram-sound-v1`).
- **Seção `Sua conta`:** **E-mail e senha**, **Assinatura** e **Sair da conta**.

---

## 5. Blindagem de Modo Convidado e Fluxos Imersivos

Quando `body.is-guest-challenge`, `#papiragram-official.is-auth` ou `#papiragram-official.is-setting-up` estiver ativo, `shouldHideShell() === true` oculta `.pg-dock`, o cabeçalho do feed, Stories e as visões `.pg-shell-view` (`Treinar` e `Perfil`).
