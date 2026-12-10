# Padrão Visual, Criação de Telas e Componentes · Papiragram

Este documento é a referência obrigatória para criar ou alterar qualquer tela, modal, card ou fluxo do **Papiragram** (`reels.html`, `progresso.html`, `loja.html`, `ligas.html`, `studio.html`, `core/papiragram-*.js`, `styles/papiragram*.css`, `design-system/papiragram-*.css`).

Ele existe para evitar que novas telas (como login, onboarding, paywalls ou fluxos futuros) criem estilos soltos fora da identidade visual consolidada do feed.

---

## 1. Os dois contextos visuais do Papiro IA

O projeto possui dois ambientes visuais distintos, ambos alimentados por `design-system/tokens.css` com suporte obrigatório a `data-theme="light"` e `data-theme="dark"` no `<html>`:

1. **Acervo e Telas de Gestão (`body.mh-pro`)**: `index.html`, `caderno-erros.html`, `simulado.html`, `painel.html`, baterias e mapas mentais. Usa superfícies `--surface-page`, `--surface-card`, `--action` e classes `.mh-*` de `design-system/componentes.css` (ver `design-system/REGRAS.md`).
2. **Papiragram (Feed estilo Reels/Instagram)**: `reels.html` (login, configuração em 3 passos, trilha inicial, feed oficial e feed do acervo) e overlays/modais (`papiragram-paywall.js`). Usa superfícies `--ig-*` de `tokens.css` e a anatomia `.ig-*` / `.pg-*`.

**Regra absoluta:** nunca renderize telas do Papiragram usando fundo bege/marfim (`--surface-page`) ou cartões genéricos sem a moldura e os padrões `.ig-*` documentados abaixo.

---

## 2. Tokens oficiais do Papiragram (`design-system/tokens.css`)

Sempre use variáveis CSS (`var(--...)`). Nunca escreva `#hex`, `rgb()`, `hsl()` ou `font-family` literal fora de `tokens.css`.

- **Superfícies e bordas**:
  - `--ig-canvas`: fundo principal do palco (`#000000` dark, `#eff0f3` light), sempre contrastando com a superfície dos cards.
  - `--ig-card`: fundo de cards, cabeçalhos e rodapés (`#121212` dark, `#ffffff` light), enquadrado com respiro e `border-radius: var(--radius-xl)` no stage.
  - `--ig-surface` e `--ig-surface-hover`: superfícies internas de opções, inputs, pills e badges (`#1e1e22` dark, `#f2f3f5` light).
  - `--ig-editorial-bg`: fundo editorial para capas de carrossel, tweet cards, enquetes e hero do paywall (`#16181d` dark, `#f6f4ee` light).
  - `--ig-border`: borda padrão de 1px (`#262626` dark, `#dbdbdb` light).
- **Texto**:
  - `--ig-text`: texto principal.
  - `--ig-text-muted`: subtítulos, metadados e rótulos secundários.
  - `--ig-on-grad`: texto branco sobre fundos coloridos (`#ffffff`).
- **Ação, marca e feedback**:
  - `--ig-verified`: azul oficial para CTA primário (`.ig-demo-btn`, `.pg-next-pill`, `.pg-paywall-cta`), seleção ativa e selo verificado.
  - `--ig-story-grad` e `--ig-story-glow`: gradientes oficiais usados em anéis de avatar, barra de progresso da trilha inicial, banner de combo e badge `PRO`.
  - `--ig-like`: vermelho de curtida e vidas.
  - `--ig-accent-pink`, `--ig-accent-orange`, `--ig-accent-purple`, `--ig-gold`: destaques de tags, ofensiva e XP.
  - `--surface-success` / `--text-success` e `--surface-danger` / `--text-danger`: estados de acerto e erro (sempre acompanhados de texto ou ícone, nunca só cor).
  - `--surface-info` / `--text-info`: pills informativas (`Recomendado`, banners de status).
- **Tipografia**:
  - UI geral: herdada de `--font-sans` (`Inter`).
  - Wordmark `Papiragram`: classe `.ig-wordmark-font` (`--font-ig-brand`, `Grand Hotel`). Usar somente na marca `Papiragram`.

---

## 3. Como estruturar novas telas no Papiragram

### 3.1 Telas dentro do aplicativo principal (`reels.html`)

Toda tela do fluxo principal (login, setup, onboarding, feed, resumo de lote, bloqueio) deve viver dentro da moldura única:

```html
<div class="ig-app" id="papiragram-official">
  <div class="ig-frame pg-official-frame">
    <header class="ig-topbar pg-official-header">...</header>
    <!-- subbar, bandeja de stories (.ig-stories), barra de progresso e filtros (ocultos em .is-auth e .is-setting-up) -->
    <main class="ig-stage pg-official-stage">
      <div class="ig-combo-banner" aria-live="polite"></div>
      <div class="ig-deck">
        <!-- Telas de conteúdo vão aqui dentro como .ig-slide > .ig-card OU .ig-empty-wrap > .ig-empty-card -->
      </div>
    </main>
  </div>
</div>
```

**Regras de comportamento da moldura:**
1. **Desktop:** `.ig-frame` fica centralizado com `max-width: 470px`, `height: 100dvh` e bordas laterais `1px solid var(--ig-border)`.
2. **Mobile (`max-width: 760px`):** `.ig-frame` ocupa largura total (`max-width: none`, sem bordas laterais) e altura `calc(100dvh - var(--nav-aluno) - env(safe-area-inset-bottom, 0px))` para acomodar a barra inferior de navegação (`core/mobile-nav.js`).
3. **Estados imersivos (`.is-auth` e `.is-setting-up`):** ocultam `.pg-official-subbar`, `#pg-onboarding-progress`, `#pg-official-controls` e a `.mh-mobile-only-nav` no mobile, expandindo `.pg-official-frame` para `height: 100dvh` sem distrações.
4. **Topbar única (`.ig-topbar`, altura `52px`):**
   - Esquerda: botão voltar/sair circular (`.ig-icon-btn`).
   - Centro/Esquerda: `.ig-brand > .ig-brand__word.ig-wordmark-font` (`Papiragram`).
   - Direita (`.ig-top-right`): apenas pílulas compactas (`.ig-daily-count`, `.ig-streak-pill`) e botões circulares (`.ig-icon-btn`, `.ig-dice-btn`, botão de tema). Nunca empilhe parágrafos de texto ou múltiplas linhas de links dentro da `.ig-topbar`.

### 3.2 Modais e Bottom Sheets (`core/papiragram-paywall.js`, `design-system/papiragram-community.css`)

Qualquer modal ou bottom sheet sobreposto ao Papiragram deve seguir o padrão de `dialog.pg-paywall`:
- Fundo `var(--ig-canvas)`, borda `var(--ig-border)`, `border-radius: var(--radius-xl)`, largura `min(100% - var(--space-4), 470px)` (no mobile `<= 440px`, modais completos ocupam `100dvh` sem bordas laterais).
- Bottom sheets secundários usam `.pg-paywall.pg-paywall-sheet` ancorado na base (`margin-block-end: 0`, topo arredondado).
- **Header sticky (`.pg-paywall-heading`)**: marca `Papiragram` + badge `.pg-paywall-pro-tag` à esquerda e botão fechar circular `.pg-paywall-close` com ícone `X` à direita (nunca botão de texto "Fechar").
- **Footer sticky (`.pg-paywall-footer`)**: seleção de planos/ações fixada no rodapé respeitando `env(safe-area-inset-bottom)`.

### 3.3 Páginas satélite (`progresso.html`, `loja.html`, `ligas.html`): CONGELADAS ("Em breve")

> [!NOTE]
> **Status congelado (09/12/2026):** O redesign e o polimento visual das páginas `progresso.html`, `loja.html` e `ligas.html` estão **congelados** para serem retomados em uma etapa futura. Os atalhos na Central do Papiragram (`reels.html`, classe `.pg-hub-soon`) e os cabeçalhos dessas três páginas (`.pg-soon-pill`) devem exibir a sinalização **"Em breve"** enquanto permanecerem nesse estado.

Carregam na ordem: `tokens.css`, `componentes.css`, `papiragram-community.css` e `styles/papiragram.css`. Usam `.pg-subpage-frame` (`max-width: 520px`, cards internos `max-width: 480px`) com navegação `.pg-subpage-tabs` e `.pg-subpage-intro`. Quando disparam o paywall, `papiragram-paywall.js` funciona de forma autônoma sem depender dos estilos de `reels.html`.

---

## 4. Catálogo de componentes reutilizáveis

Antes de criar qualquer classe nova em CSS ou markup novo em JS, procure e reutilize estes padrões já estilizados em `reels.html`, `design-system/papiragram-onboarding.css` e `design-system/papiragram-community.css`:

### 4.1 Estados vazios, Login, Bloqueios e Resumo de Lote
Usar `.ig-empty-wrap > .ig-empty-card`:
- Anel superior com gradiente: `.ig-empty-ring > .ig-empty-ring-in` + ícone SVG (`24px`).
- Título: `.pg-empty-title` e descrição: `.pg-empty-copy`.
- Grade opcional de métricas (ex.: Acertos, XP, Vidas): `.pg-summary-metrics` com filhos `.pg-summary-stat` (`<strong>` + `<span>`).
- Formulário dentro de estado vazio (ex.: login de teste): `.pg-official-form` com `.pg-official-field` e `.mh-input`, mais `.pg-test-hint` e `.pg-form-status`.
- Ações: `.pg-empty-actions` contendo CTA primário `.ig-demo-btn` (pílula azul largura total, `44px`) e ação secundária discreta `.pg-empty-link`.

### 4.2 Assistente de Configuração / Onboarding (`.pg-setup`)
Usar dentro de `.ig-slide > .ig-card.pg-setup`:
- **Stepper superior (`.pg-setup-head > ol.pg-setup-steps`)**: itens `.ig-story` com `data-state="done" | "active" | "pending"` e `aria-current="step"` na etapa atual.
- **Área rolável (`.pg-setup-scroll`)**:
  - `.pg-setup-hero`: tag `.ig-prompt-tag` (`ETAPA X DE 4`), `<h1>`, `.pg-setup-caption`.
  - `.pg-setup-options[data-step="0|1|2|3"]`: `data-step="0"` exibe grid 2x2 com avanço automático ao selecionar uma opção; `1` e `2` exibem lista vertical; `3` exibe a lista visual das matérias do teste inicial com aviso de nivelamento.
  - Card de opção: `label.pg-setup-choice`, mantendo paleta limpa (sem arco-íris por opção) com destaque `--ig-verified` apenas no estado selecionado, contendo `<input type="radio">`, `.pg-setup-choice-badge`, `.pg-setup-choice-copy` (`.pg-setup-choice-title` + opcional `.pg-setup-rec-pill` + `.pg-setup-choice-detail`) e `.pg-setup-marker` com check.
  - Filtro opcional: `label.pg-setup-filter`.
- **Rodapé fixo (`.ig-post-foot.pg-setup-actions`)**: botão `.pg-setup-back` + `.ig-demo-btn.pg-setup-next`.

### 4.3 Cards do Feed (`.ig-slide > .ig-card`)

Todo card do feed (seja no onboarding, `Para Você` ou `Explorar`) deve manter a anatomia de 3 faixas:

1. **Cabeçalho (`.ig-post-head`)**:
   - `.ig-avatar-ring > .ig-avatar-inner` (iniciais de 2 letras).
   - `.ig-author-meta`: `.ig-handle-row` (`.ig-handle` + ícone verificado `.ig-verified`) e `.ig-sub-caption`.
   - `.ig-free-pill` à direita (ex.: `1/10`, `Reforço`, `Bônus`, `Validação`, `Carrossel`, `Enquete`).
2. **Corpo (`.ig-post-body` ou `.ig-post-body.ig-post-body--media`)**:
   - Sempre incluir `.ig-heart-burst` para suportar duplo toque.
   - **Questão (`question`)**: `.ig-prompt-row` (`.ig-prompt-tag` + `.ig-topic-pill`), `.ig-question-text`, `.ig-options` (ou `.ig-options.ig-options--bin` para Certo/Errado) com botões `.ig-opt` (ou `.ig-opt.ig-opt--bin` e `.ig-opt__let` para múltipla escolha) e estados `.ig-opt--right`, `.ig-opt--wrong`, `.ig-opt--dim`. Comentário após resposta usa `.ig-comment` com `.ig-comment__verdict` (`--ok`, `--err`, `--info`), `.pg-xp-pill`, `.pg-trap-badge`, corpo escaneável (`.ig-rich-p`, `.ig-comment__steps`) e `.ig-comment__tip`.
   - **Carrossel (`carousel`)**: `.ig-car-wrap`, `.ig-car-counter`, `.pg-car-nav-btn` (setas no desktop), `.ig-car-track` com primeiro slide `.ig-car-item.ig-car-item--cover` (`.ig-car-cover-tag`, `.ig-car-cover-bar`, `.ig-car-cover-title`, `.ig-car-cover-sub`, `.ig-car-cover-hint`) e slides seguintes `.ig-car-item` (`.ig-car-tag`, `.ig-car-title`, `.ig-car-text`), mais `.ig-car-dots` com `.ig-car-dot.is-active`. **Regra de diagramação:** capa e slides devem formar um bloco único verticalmente centralizado (`justify-content: center` com `gap` equilibrado) e manter `padding-inline: 48px` para não colidir com as setas laterais; é proibido usar `margin-top: auto` no hint criando espaço morto no centro do card.
   - **Post curto (`short_post`)**: `.ig-tweet-wrap > .ig-tweet-card` (`.ig-tweet-top`, `.ig-tweet-av`, `.ig-tweet-id`, `.ig-tweet-x`, `.ig-tweet-text`, `.ig-tweet-meta`, `.ig-tweet-stats`).
   - **Enquete (`poll`)**: `.ig-poll-wrap > .ig-poll-box` (`.ig-poll-kicker`, `.ig-poll-q`, `.ig-poll-opts`, `.ig-poll-opt` com `.ig-poll-bar`, `.ig-poll-lbl`, `.ig-poll-pct`, `.ig-poll-why`).
   - **Foto (`photo_post`)**: `.ig-photo-box` (`.ig-photo-img`, `.ig-photo-badge`) + `.ig-photo-caption`.
3. **Rodapé (`.ig-post-foot`)**:
   - Esquerda: `.ig-actions-left` com botões `.ig-act-btn` (Curtir `.is-liked`, Comentário, Salvar `.is-saved`).
   - Direita: `.pg-scroll-tip` quando o card estiver resolvido (orientando a rolar/deslizar para o próximo, sem botão azul que quebre o gesto estilo Instagram Reels), ou `.pg-foot-hint` antes da resposta/leitura.

---

## 5. Helpers JS e utilitários que devem ser reutilizados

1. **DOM e utilitários (`core/papiragram-ui.js` -> `window.mhPapiragramUi`)**:
   - `element(tag, text, className)`: criação segura de elementos com `textContent`.
   - `button(text, action, primary)`: botão padrão.
   - `httpsUrl(value)`: validação segura de URLs HTTPS (imagens e checkout).
   - `localDate(timeZone, now)`: data local `AAAA-MM-DD` para metas e cofre.
   - `dialog(className, title)`: abertura e limpeza automática de `<dialog>`.
2. **Animações e tema (`core/motion.js` -> `window.mhMotion`)**:
   - `window.mhMotion.toggleTheme(button, onApply)`: troca de tema com efeito de véu radial e persistência em `mh-estudos-theme`.
   - `window.mhMotion.pop(el, kind)`: feedback elástico em botões (`"success"`, `"shake"`, `"pop"`), respeitando `prefers-reduced-motion`.
3. **Formatação escaneável segura (sem `innerHTML` com dados externos)**:
   - Use `window.Papiragram.appendRichText` / `window.Papiragram.appendInlineBold` (em `core/papiragram-core.js`) ou `richInto()` (em `core/papiragram-ui-kit.js`) para converter quebras de linha `\n`, listas `•`/`1.`, negrito `**...**` e código `` `...` `` com segurança via DOM sem risco de XSS.
4. **Ícones**:
   - Prefira `window.lucide.icons` quando disponível (`setupIcon`) ou crie SVGs inline usando `stroke="currentColor"` / `fill="currentColor"` (nunca fixe cores hex dentro de `<svg>`).
5. **Teste local offline do Onboarding**:
   - Sempre valide alterações de onboarding e paywall abrindo `reels.html?teste-onboarding=1` em servidor HTTP local (`core/papiragram-onboarding-test.js`), mantendo as fixtures e contratos compatíveis com `core/papiragram-contracts.js`.

---

## 6. Checklist antes de concluir qualquer tela nova

1. Testar a jornada completa em viewport mobile (`390x844`) e desktop (`> 760px`), verificando ausência de overflow horizontal (`scrollWidth <= clientWidth`).
2. Testar alternância entre `data-theme="dark"` e `data-theme="light"`.
3. Conferir que não há cores soltas, fontes literais, gradientes fora da exceção nem classes `mh-*` ou `.pg-*/.ig-*` inexistentes rodando os validadores (`check-design-system.py`, `check-bateria.py`, `check-catalog.py`, `check-papiragram-css.js`).
4. Se alterar qualquer arquivo listado no `FILES` do `sw.js`, incrementar a constante `CACHE` em `sw.js`.
5. Manter tom franco de amigo concurseiro na interface (sem travessões `—` em textos corridos e sem jargões corporativos/militares), preservando rigor técnico dentro de questões e comentários de gabarito. Nunca exponha nomes internos da metodologia (como "Protocolo Sanduíche" ou "FSRS-J") em controles ou avisos voltados ao aluno.
