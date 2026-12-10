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
- **Canto Superior Direito (ultracompacto):**
  - Pílula de **Nível / XP** (`.pg-xp-chip` com barra de progresso até o próximo nível; abre o modal unificado na aba `XP e Níveis`).
  - Pílula de **Ofensiva** (`.ig-streak-pill`, `🔥 N`; abre o modal unificado na aba `Ofensivas e Conquistas`).
  - Quando não-Pro, exibe também a pílula compacta de vidas.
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

- **Posicionamento e Geometria:**
  - `position: fixed;`
  - `bottom: calc(12px + env(safe-area-inset-bottom, 0px));`
  - `left: 50%; transform: translateX(-50%);`
  - `width: min(340px, calc(100vw - 32px));`
  - `height: 60px; border-radius: var(--radius-pill);`
  - Fundo translúcido com `backdrop-filter: blur(18px)`, borda `1px solid var(--ig-border)` e sombra elevada nos temas `light` e `dark`.
- **4 Rotas Principais (`grid-template-columns: repeat(4, 1fr)`, área de toque `>= 44×44px`):**
  1. **`Feed`** (ícone Casa) → ativa a visão de feed em `reels.html` (limpando `?tab=...`).
  2. **`Progresso`** (ícone Gráfico) → navega para `progresso.html` (ou mantém ativa quando já estiver nela).
  3. **`Explorar`** (ícone Lupa) → ativa a visão de tela cheia **`Explorar`** (`?tab=explorar`) sem perder a posição/estado do feed em memória.
  4. **`Perfil`** (ícone Avatar / iniciais do usuário) → ativa a visão de tela cheia **`Perfil`** (`?tab=perfil`).
- **Safe Area e Folga de Rolagem:**
  - Containers de rolagem dos cards (`.ig-post-foot` / `.pg-empty-wrap`) e subpáginas (`.pg-subpage-scroll`) aplicam `padding-bottom` suficiente (`calc(84px + env(safe-area-inset-bottom, 0px))`) para que nenhum botão ou último item fique encoberto pela pílula flutuante.

---

## 4. Visões Integradas: `Explorar` e `Perfil`

Ambas são renderizadas por `core/papiragram-shell.js` dentro de `.pg-shell-view` sobre o palco principal de `reels.html`, preservando a instância do feed em segundo plano e sincronizando a URL via `history.replaceState`:

### 4.1 Rota `Explorar` (`?tab=explorar`)
- **Busca Instantânea:** campo de pesquisa no topo (`Buscar assunto, lei ou palavra-chave...`) filtrando `taxonomy_nodes` localmente e consultando cards aprovados por referência legal/palavra-chave; tocar em um resultado aciona o **Modo Foco** e retorna imediatamente para `Feed`.
- **Grade de Atalhos Rápidos (`2×2`):**
  - **Caderno de Ouro (Salvos):** exibe quantidade real de cards salvos e abre os favoritados no feed.
  - **Caderno de Erros:** exibe contagem real de erros pendentes e abre a revisão direcionada (ou estado vazio amigável).
  - **Sprint 60s:** exibe melhor marca pessoal e abre o treino cronometrado de 60 segundos com questões rápidas do ciclo ativo.
  - **Revisão Espaçada:** exibe quantidade de tópicos com `needs_review = true` e leva para `progresso.html?filter=review`.

### 4.2 Rota `Perfil` (`?tab=perfil`)
- **Identidade e Resumo:** avatar com iniciais do usuário, nome (`user_metadata.full_name` / `display_name` / e-mail), nível atual, barra de XP, ofensiva atual e atalhos para o modal detalhado de **XP, Ofensivas e Conquistas** e **Progresso por Assunto**.
- **Configurações Nativas:**
  - **Meu Ciclo / Edital:** abre o configurador de matérias ativas.
  - **Aparência (Claro / Escuro):** switch sincronizado com `mh-estudos-theme`.
  - **Sons e Vibração:** switch sincronizado com `mh-estudos-papiragram-sound-v1` (respeitado por `core/papiragram-celebrations.js` e `core/papiragram-ui-kit.js`).
  - **Conta e Assinatura:** e-mail autenticado, badge de plano, atalho de redefinição de senha (modal de auth na aba de recuperação), acesso ao plano Pro e botão **`Sair da conta`** (ou **`Entrar / Criar conta`** quando sem sessão).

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
