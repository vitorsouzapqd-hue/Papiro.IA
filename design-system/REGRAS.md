# Regras do Design System · Papiro IA

Sistema visual em HTML e CSS puros baseado em `tokens.css` e `componentes.css`, com suporte obrigatório a `data-theme="light"` e `data-theme="dark"` no `<html>`.

## Dois contextos visuais (não misturar)

1. **Acervo e Telas de Gestão/Foco (`body.mh-pro`)**: `index.html`, `caderno-erros.html`, `simulado.html`, `painel.html`, baterias e mapas. Usa superfícies `--surface-*` e classes `.mh-*` de `componentes.css`.
2. **Papiragram (`reels.html`, modais de Paywall, onboarding e páginas satélite)**: usa superfícies `--ig-*` de `tokens.css` e a anatomia `.ig-*` / `.pg-*`. Para criar ou editar qualquer tela do Papiragram, leia obrigatoriamente `design-system/PADRAO-PAPIRAGRAM.md`.

## Princípios

1. **Calma e precisão (Acervo/Gestão)**: fundo marfim (`--surface-page`), texto grafite (`--text-primary`) e números tabulares explícitos (`tabular-nums`).
2. **Azul só para ação e seleção**: `--action` (Acervo) e `--ig-verified` (Papiragram) pintam apenas ação primária, seleção ativa e navegação ativa.
3. **Verde só para positivo com ícone/palavra**: nunca dependa só de cor para indicar acerto ou erro.
4. **Bordas no lugar de sombras**: cartões usam `--border-subtle` ou `--ig-border`; apenas modais, popovers e banners flutuantes usam sombra.
5. **Zero valores soltos**: cor, fonte, espaçamento, raio e sombra vêm exclusivamente de `var(--...)` em `tokens.css` ou classes já definidas em `componentes.css` e nos CSS do Papiragram.
6. **Formatos PT-BR e microcopy**: milhar com ponto (`1.200`), decimal com vírgula (`1,40`), datas `dd/mm`, sem travessões em textos corridos.

## Telas e Engines

- **Telas de gerenciamento** (`index.html`, `caderno-erros.html`, `simulado.html`, `painel.html`): carregam `design-system/tokens.css` e `design-system/componentes.css` com `body.mh-pro`.
- **Telas de foco** (`core/bateria-engine.js`, `core/mapa-engine.js`): usam barra superior dividida em 2 faixas e Modo Zen que oculta os elementos auxiliares revelando o cabeçalho no hover superior.
- **Telas e modais do Papiragram** (`reels.html`, `core/papiragram-*.js`, `design-system/papiragram-*.css`): seguem `design-system/PADRAO-PAPIRAGRAM.md` (`.ig-app > .ig-frame`, `.ig-topbar`, `.ig-card`, `.ig-empty-card`, `.pg-setup`, `.pg-paywall`).
