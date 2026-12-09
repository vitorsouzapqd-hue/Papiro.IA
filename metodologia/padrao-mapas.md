# Padrão de Mapa Mental Interativo (`HTML`)

Antes de gerar um mapa mental novo, ler o molde visual em `references/mapa-mental-template.html`, além de `design-system/REGRAS.md` e `design-system/CHECKLIST.md`.

## Arquitetura Pedagógica e Sequência Lógica
- **Ordem narrativa/cronológica (não a ordem seca da lei):** organizar os ramos na sequência em que o assunto acontece ou em que um conceito depende do outro (ex.: *O que é → Como funciona por dentro → Como começa → O que faz lá dentro → Prazos → Como termina*).
- **Títulos por imagem mental ("âncoras de memória"):** evitar títulos secos como *"Art. 18 e Súmula 524"*. Preferir perguntas diretas ou imagens concretas (ex.: *"Gaveta aberta × Gaveta trancada"*, *"Carta anônima abre inquérito na hora?"*), deixando o número do artigo apenas como apoio entre parênteses.
- **Carga cognitiva controlada (sem "comer" conteúdo):** ~4 cards por ramo, **1 única ideia por card**, sempre no fluxo: *explicação curta (1–2 frases) + `bullets` estruturados (`{ label, text }`) sempre que houver enumeração (proibido jogar listas `(1)...; (2)...;` em texto corrido!) → exemplos `✓` / `✗` → bolha âmbar de pegadinha*, abrindo com apenas o 1º ramo expandido e fechando com aba **Treino** ativa (10 questões). **Regra de completude:** quando um instituto tiver lista consolidada em edital/doutrina (ex.: as 9 características do IP, os 5 elementos do ato), listar **todos os itens** explicitamente no card, mesmo que algum deles seja aprofundado em outro card.

## Estrutura e Design Obrigatórios
- **Árvore SVG interativa** com conexões Bezier + nós expansíveis coloridos por ramo (`--primary`, `--success`, `--warning`, `--error`, `--chart-*` com `color-mix`).
- **Adaptação por matéria:** manter o mesmo visual, hierarquia e clareza didática, adaptando os ramos à lógica da matéria (ex.: em Crase *Sim / Não / Facultativo / Macetes*; em Direito *Conceito / Elementos / Atributos / Extinção*).
- **Painel de revisão lateral/retrátil** ao clicar em qualquer nó, contendo:
  - Explicação simples sem jargão solto;
  - Exemplos concretos `✓` / `✗`;
  - **Pegadinhas (`trapExamples`)** isoladas em bolhas âmbar (`--warning`) com ícones SVG `--success`/`--error`;
  - Resumo de armadilhas (ex.: Top 10 pegadinhas da banca).
- **Design System oficial (Método Híbrido):**
  - Carregar `tokens.css` (e `componentes.css` quando usar `.mh-*`), usar fonte Inter local (`fonts/`), zero `#hex`/`rgb()`/`hsl()` literal e zero gradiente fora de gráfico.
  - **Paleta Didática de Estudos (no `tokens.css`, claro e escuro):** mapear `--warning: var(--study-warn)` e `--chart-1..6` para os 6 tokens oficiais (`--study-concept` azul, `--study-allow` verde, `--study-warn` âmbar, `--study-trick` roxo, `--study-extra` turquesa, `--study-forbid` vermelho terracota).
  - **Ícones locais (Lucide Icons — 2.105 ícones disponíveis):** carregar `<script src="../../../design-system/icons/lucide.min.js"></script>` e `<script src="../../../core/mapa-engine.js"></script>` (offline, sem CDN externa), usar `<i data-lucide="nome-do-icone"></i>` e inicializar via `window.mhInitMapa(...)`. **Regra anti-repetição:** atribuir um ícone único e temático para o nó central, para cada ramo e para cada card individual do mesmo mapa — nunca repetir ícones iguais dentro do mesmo mapa.
- **Botão de voltar para a Central:** incluir no cabeçalho `← Início` apontando para `../../../index.html`.
- **Validação obrigatória antes de entregar:**
  - `python design-system/tools/check-design-system.py "<arquivo>"` → saída `OK`

## Formatação escaneável (obrigatória)
Todo texto de card segue metodologia/padrao-formatacao-escaneavel.md: nada de blocão, uma ideia por bloco, enumeração sempre em lista com rótulo antes de dois-pontos, quebras de linha reais (\n).
