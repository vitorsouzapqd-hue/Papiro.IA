# Arquitetura do Shell de Navegação Nativo · Papiragram

Este documento formaliza o shell unificado de navegação do **Papiragram** (`core/papiragram-shell.js`), compartilhado entre `reels.html` e `progresso.html`, substituindo a barra antiga de 4 abas e os atalhos soltos do cabeçalho por uma experiência mobile nativa.

---

## 1. Anatomia do Topo Enxuto (`reels.html`)

O cabeçalho superior (`.ig-topbar.pg-official-header`) possui **linha única** e altura compacta:

- **Canto Superior Esquerdo (`Papiragram ⌄`):**
  - Botão `.pg-brand-trigger` exibindo o wordmark **Papiragram** (`--font-ig-brand`) acompanhado de um chevron discreto (`⌄`).
  - Ao tocar em `Papiragram ⌄`, abre o menu suspenso `.pg-feed-dropdown` ancorado abaixo da marca para alternar entre:
    - **`Para você`** (algoritmo adaptativo guiado por proficiência e ciclo);
    - **`Feed Personalizado`** (foco estrito em filtros manuais / matérias escolhidas).
  - A opção ativa exibe um ícone de check (`✓`). Fechado ao tocar fora, ao selecionar ou pressionar `Escape`.
- **Canto Superior Direito (sem caixas — ícone + número limpos):**
  - Indicador minimalista de **Nível** (`⚡ Nv. X`, sem borda nem fundo de pílula; abre o modal unificado na aba `XP e Níveis`, onde fica a barra detalhada de progresso).
  - Indicador minimalista de **Ofensiva** (`🔥 N`, sem borda nem fundo de pílula; abre o modal unificado na aba `Ofensivas e Conquistas`).
  - Quando não-Pro, exibe também o indicador compacto de vidas no mesmo padrão limpo.
  - Ambos possuem área de toque `>= 44×44px`, `tabular-nums`, pulso discreto ao ganhar XP/ofensiva e ocultação automática em `body.is-guest-challenge`.
  - **Proibido no topo:** botão solto de alternar tema, botão de grade/hub ou barra secundária de 4 abas (`Para Você / Feed Personalizado / Erros / Simulado`). A troca de tema passa a viver em **Perfil → Configurações**.

---

## 2. Faixa de Stories Limpa (`#pg-official-stories`)

A faixa horizontal de Stories é exibida exclusivamente na rota **`Feed`** quando o usuário está no modo **`Para você`** (fora de onboarding, modo foco, telas de auth ou modo convidado):

1. **1º círculo — `Meu Ciclo`:** avatar circular (`64px`) com anel gradiente da marca e badge `+` no canto inferior direito (estilo *"Seu story"*), abrindo o modal de seleção de matérias do ciclo (`Meu Ciclo`).
2. **2º círculo — `Mistura` (`ALL`):** retorna ao fluxo misturado ou embaralha a fila.
3. **Círculos seguintes:** disciplinas ativas no ciclo do usuário (`D. Admin`, `D. Const`, `Portug`, etc.).
- O atalho `Salvos` não aparece mais nos Stories; o **Caderno de Ouro** tem destaque próprio na rota **`Explorar`**.

---

## 3. Dock Inferior Flutuante (`.pg-dock`)

Renderizado e gerenciado por `core/papiragram-shell.js` em `reels.html` e `progresso.html`:

- **Posicionamento, Geometria e Glassmorphism Real:**
  - `position: fixed;`
  - `bottom: calc(12px + env(safe-area-inset-bottom, 0px));`
  - `left: 50%; transform: translateX(-50%);`
  - `width: min(420px, 90vw);`
  - `height: 60px; border-radius: var(--radius-pill);`
  - Vidro translúcido real com `-webkit-backdrop-filter: blur(22px) saturate(180%)` e `backdrop-filter: blur(22px) saturate(180%)` (com fallback opaco `0.92` via `@supports not (...)`).
  - Tokens dedicados em `design-system/tokens.css`:
    - `light`: fundo `--pg-dock-bg` (`rgba(255, 255, 255, 0.54)`), borda luminosa `--pg-dock-border` (`rgba(255, 255, 255, 0.72)`), sombra reduzida com brilho interno superior `--pg-dock-shadow` e pílula ativa translúcida `--pg-dock-active-bg` (`rgba(15, 23, 42, 0.08)`).
    - `dark`: fundo `--pg-dock-bg` (`rgba(20, 24, 33, 0.54)`), borda sutil `--pg-dock-border` (`rgba(255, 255, 255, 0.14)`), sombra suave com brilho interno `--pg-dock-shadow` e pílula ativa translúcida `--pg-dock-active-bg` (`rgba(255, 255, 255, 0.12)`).
- **5 Rotas Principais (`grid-template-columns: repeat(5, 1fr)`, área de toque `>= 44×44px`):**
  1. **`Explorar`** (ícone Lupa) → ativa a visão de tela cheia **`Explorar`** (`?tab=explorar`) sem perder a posição/estado do feed em memória.
  2. **`Simulado`** (ícone Cronômetro, `ICONS.timer`) → abre a gaveta de Treino e Simulados da Onda 3 (abas **`Simulado`** e **`Sequência Invicta`**, com oferta de **"Retomar simulado em andamento"** e indicador discreto `.pg-dock-dot` no botão quando houver rascunho salvo em `localStorage`; rota direta `?tab=simulado` ou `?modo=simulado`).
  3. **`Feed`** (ícone Casa, destaque central `.pg-dock-item--center`) → botão central destacado com pílula `.pg-dock-pill` em tokens da marca (`--surface-info` / `--text-info` em repouso e `--ig-verified` / `--ig-on-grad` quando ativo), ativando o feed em `reels.html` ou rolando ao topo / atualizando quando já ativo.
  4. **`Progresso`** (ícone Gráfico) → navega para `progresso.html` preservando `?teste-onboarding=1` quando presente (ou mantém ativa quando já estiver nela).
  5. **`Perfil`** (Avatar/iniciais do usuário ou ícone Usuário) → ativa a visão de tela cheia **`Perfil`** (`?tab=perfil`).
- **Ocultação automática:** oculto durante prova ativa (`is-exam-executing`, `data-exam-active="1"`, `data-unbeaten-active="1"`), modal de resposta aberta (`is-answer-modal-open` ou `.pg-answer-modal` visível), `body.is-guest-challenge`, `.is-auth` e `.is-setting-up`.
- **Safe Area e Folga de Rolagem:**
  - `width: min(420px, calc(100% - 20px - var(--pwa-inset-left) - var(--pwa-inset-right)));` garante legibilidade dos 5 rótulos em telas de `360px` a `420px` sem cortes.
  - O container do feed contínuo (`#pg-official-deck`) e as subpáginas (`.pg-subpage-scroll`) aplicam `padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px))` para que o último card nunca fique encoberto pela pílula flutuante.

---

## 3.1 Feed Contínuo Real (Prévia Natural do Próximo Card)

No modo de feed normal (usuário autenticado / navegação livre), `#pg-official-stage` e `#pg-official-deck` operam em **rolagem vertical contínua nativa** (`.is-continuous-feed`):

- **Fluxo Vertical sem Travamento:**
  - Sem `height: 100vh`/`100dvh` forçado nos wrappers de cada card e sem `scroll-snap-type: y mandatory`.
  - `#pg-official-deck` usa `display: flex; flex-direction: column; gap: 14px;` sobre o fundo contrastante (`--ig-canvas`).
  - Cada card (`.ig-card`) é uma peça única destacada (`min-height: clamp(460px, 125vw, 560px); height: auto; border-radius: 18px;`), permitindo que em questões curtas a ponta superior do próximo card apareça naturalmente na base da tela passando por trás da pílula de vidro, e que questões longas cresçam livremente sem rolagem interna presa.
- **Paginação Infinita em Lotes (`IntersectionObserver`):**
  - Carga inicial de `6` a `8` cards sem duplicação de `card.id` no DOM (`mountedIds`).
  - Sentinela ao fim do deck (`rootMargin: '400px 0px'`) anexa automaticamente os próximos `6` cards antes do fim da rolagem.
  - Troca de matéria nos Stories, alternância `Para você` / `Feed Personalizado`, entrada/saída do `Modo Foco` ou *Pull-to-Refresh* no topo (`scrollTop <= 0`) limpam o container, resetam os ponteiros de lote e retornam ao topo.
- **Temporizador de flashcards**
  - A interface rende o tipo `flashcard` a partir de `feed_cards.content_payload.formato`. O observador usa a área rolável do feed com limiar de **65%**.
  - O tempo restante usa um relógio monotônico e é preservado quando o card sai da área ativa, durante a pressão e enquanto a aba está oculta. A troca do lote desconecta os observadores e pausa os temporizadores dos cards removidos.
- **Blindagem do Modo Convidado (`body.is-guest-challenge`):**
  - O funil de convidado (`1 + 3 + Assinatura`) permanece travado etapa a etapa, sem acesso à rolagem livre do feed contínuo aberto antes de responder cada questão.

---

## 4. Visões Integradas: `Explorar` e `Perfil`

Ambas são renderizadas por `core/papiragram-shell.js` dentro de `.pg-shell-view.pg-native-page` seguindo rigorosamente o padrão de `docs/padrao-visual-telas.md` (superfície plana contínua anti-caixas, cabeçalho `.pg-native-header`, faixas `.pg-section-divider` e linhas `.pg-native-row`), preservando o feed em segundo plano e sincronizando a URL via `history.replaceState`.

- **Ocultação do Topo Global do Feed:** quando `Explorar` ou `Perfil` está ativo (`#papiragram-official.is-shell-overlay`), a barra superior global do feed (`Papiragram ⌄`, Nível, Ofensiva), os Stories e a subbarra ficam ocultos, deixando o `.pg-native-header` próprio da rota encostado limpo no topo (`env(safe-area-inset-top)`). Ao voltar para `Feed`, o topo global reaparece normalmente.

### 4.1 Rota `Explorar` (`?tab=explorar`)
- **Topo:** `.pg-native-header` com título centralizado **`Explorar`**.
- **Busca Instantânea:** `.pg-native-search` (`Buscar assunto, lei ou palavra-chave...`) filtrando `taxonomy_nodes` localmente e consultando cards aprovados por referência legal/palavra-chave; tocar em um resultado aciona o **Modo Foco** e retorna imediatamente para `Feed`.
- **Faixa divisória + Seção `Modos de treino`:** lista plana `.pg-native-row` com ícones de linha fina (`22px`), subtítulo curto, contagem à direita e chevron `>`:
  - **Caderno de Ouro (Salvos)**
  - **Caderno de Erros**
  - **Sprint 60s**
  - **Revisão Espaçada**

### 4.2 Rota `Perfil` e Configurações (`?tab=perfil`)
- **Topo:** `.pg-native-header` com título centralizado **`Perfil`**.
- **Identidade:** bloco plano limpo com avatar, nome, nível atual, barra de XP, ofensiva e atalhos para **XP, Ofensivas e Conquistas** e **Progresso por Assunto**.
- **Faixa divisória + Seção `Preferências` (`.pg-native-row`):**
  - **Meu Ciclo / Edital** (com contagem/estado à direita e chevron `>`)
  - **Tema escuro** (com switch nativo `.pg-native-switch` sincronizado com `mh-estudos-theme`)
  - **Sons e vibração** (com switch nativo `.pg-native-switch` sincronizado com `mh-estudos-papiragram-sound-v1`)
- **Faixa divisória + Seção `Sua conta` (`.pg-native-row`):**
  - **E-mail e senha** (e-mail atual + recuperação/acesso ao modal de autenticação)
  - **Assinatura** (status `PRO` / `Gratuito` à direita + chevron `>`)
  - **Sair da conta** (em destaque discreto de saída quando autenticado)

---

## 5. Blindagem de Modo Convidado e Fluxos Imersivos

Quando qualquer uma das classes abaixo estiver ativa:
- `body.is-guest-challenge` (Modo Convidado / funil de desafio)
- `#papiragram-official.is-auth` (tela de entrada/login)
- `#papiragram-official.is-setting-up` (onboarding inicial de configuração)

O shell aplica ocultação absoluta (`display: none` + `shouldHideShell() === true`) sobre:
- O dock inferior flutuante (`.pg-dock`);
- O chevron e menu suspenso `Papiragram ⌄`;
- As pílulas de XP/Nível e Ofensiva;
- A faixa de Stories (`#pg-official-stories`);
- As visões `.pg-shell-view` (`Explorar` e `Perfil`).
