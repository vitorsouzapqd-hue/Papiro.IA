# Regras do Design System · Central de Estudos

Sistema visual em HTML e CSS puros baseado em `tokens.css` e `componentes.css`. Todas as telas usam a classe `mh-pro` no `<body>` e suportam `data-theme="light"` e `data-theme="dark"` no `<html>`.

## Princípios

1. **Calma e precisão**: fundo marfim (`--surface-page`), texto grafite (`--text-primary`) e números tabulares explícitos (`tabular-nums`).
2. **Azul só para ação e seleção**: `--action` / `--primary` pinta apenas ação primária, seleção ativa e navegação ativa.
3. **Verde só para positivo com ícone/palavra**: nunca dependa só de cor para indicar acerto ou erro.
4. **Bordas no lugar de sombras**: cartões usam `--border-subtle`; apenas modais, popovers e botões flutuantes usam sombra.
5. **Zero valores soltos**: cor, fonte, espaçamento, raio e sombra vêm exclusivamente de `var(--...)` em `tokens.css` ou classes `mh-` de `componentes.css`.
6. **Formatos PT-BR**: milhar com ponto (`1.200`), decimal com vírgula (`1,40`), datas `dd/mm`.

## Telas e Engines

- **Telas de gerenciamento** (`index.html`, `caderno-erros.html`, `simulado.html`): carregam `design-system/tokens.css` e `design-system/componentes.css` com `body.mh-pro`.
- **Telas de foco** (`core/bateria-engine.js`, `core/mapa-engine.js`): usam barra superior dividida em 2 faixas (faixa fina de acento + título discreto no topo; barra de controles abaixo) e Modo Zen que oculta os elementos auxiliares revelando o cabeçalho no hover superior.
