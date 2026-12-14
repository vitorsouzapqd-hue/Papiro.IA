# Padrão Visual Oficial de Telas Secundárias e Subtelas · Papiragram

Este documento estabelece a regra obrigatória de design system para **todas as telas secundárias, painéis, rotas do shell e configurações** do Papiragram (`progresso.html`, `Explorar`, `Perfil / Configurações` em `core/papiragram-shell.js` e qualquer tela futura).

> **Exceção explícita:** o **Feed Principal** (`reels.html`) mantém o formato de feed contínuo com peças únicas `4:5` destacadas do background, o cabeçalho `Papiragram ⌄` + indicadores limpos de Nível/Ofensiva, o dock inferior flutuante de vidro e o Modo Convidado blindado (`body.is-guest-challenge`).

---

## 1. Princípio Anti-Caixas (Superfície Plana Contínua)

Telas secundárias, painéis, listas e configurações **NÃO** devem empilhar cartões com bordas grossas, sombras pesadas ou caixas aninhadas para cada item.

- **Fundo contínuo *edge-to-edge*:**
  - `light`: `#FFFFFF` (`--pg-native-bg`)
  - `dark`: `#0B0D12` (`--pg-native-bg`)
- **Separação entre blocos:** feita exclusivamente por **faixas divisórias horizontais contínuas** (`.pg-section-divider`: altura `8px`, largura `100%`, `light: #F1F3F5` com bordas `rgba(15, 23, 42, 0.05)`; `dark: #14171F` com bordas `rgba(255, 255, 255, 0.05)`) ou linhas finas (`1px solid var(--ig-border)`), obrigatória entre todos os blocos de seção em `Perfil`, `Explorar` e `Progresso`.
- **Folga para o dock flutuante:** toda `.pg-native-page` aplica `padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px))`.

---

## 2. Kit Canônico e Primitivos CSS Obrigatórios (`.pg-native-*`, `.pg-chip*`, `.pg-btn*`, `.pg-sheet*`)

Fonte única de verdade em `styles/papiragram.css` (com tokens de `design-system/tokens.css`) e construtores puros em `core/papiragram-ui-kit.js` (`Papiragram.uiKit`, complementado por `core/papiragram-ui-sheets.js`):

1. **`.pg-native-page` e superfícies contínuas**
   - Container de rolagem vertical da tela (`100%` largura, superfície `--pg-native-bg`, zero overflow horizontal), sem caixas nem sombras pesadas.
2. **`.pg-native-header`, `.pg-circle-btn` e `uiKit.nativeHeader(...)`**
   - Altura fixa `56px`, título centralizado (`17px`, `font-weight: 700`) em grid `1fr auto 1fr` com slots `.pg-native-header-slot` de `44px` nas laterais para centralização geométrica exata.
   - Botões de voltar (`<`), fechar (`×`) ou ações laterais usam `.pg-circle-btn` (`36px` visual; `44px` de área clicável em touch), construídos obrigatoriamente via `uiKit.nativeHeader({ title, leftAction, rightAction, ... })`.
3. **`.pg-native-search` e `.pg-native-search-input`**
   - Campo arredondado (`border-radius: 12px`), preenchimento neutro suave (`--ig-surface`) sem borda grossa, ícone de lupa à esquerda e botão `×` discreto ao digitar.
4. **`.pg-chip-bar`, `.pg-chip` e `uiKit.chipBar(...)` (Padrão Único de Chips)**
   - Faixa horizontal de linha única (`.pg-chip-bar`, `flex-wrap: nowrap`, `overflow-x: auto`, scrollbar oculta) sem quebra em duas linhas; use `.pg-chip-bar--flush` para sangrar até as bordas em folhas e subpáginas.
   - Todos os chips do app usam `.pg-chip` via `uiKit.chipBar(...)`, com altura visual fixa de `30px` (`height: 30px`, `min-height: 30px`, `max-height: 30px`), `font-size: 12.5px`, `white-space: nowrap`, *Sentence case*, borda fina `1px` e estado ativo via `aria-pressed="true"` / `.is-active`.
   - No mobile (`pointer: coarse` ou `<= 760px`), o alvo de toque de `44px` é garantido via `::after` invisível em `styles/pwa-viewport.css`, sem alterar os `30px` visuais.
5. **`.pg-btn*` e `uiKit.actionButton(...)` (Papéis Únicos de Botão)**
   - Primário/CTA (`variant: "primary"`): `.pg-btn.pg-btn--primary` (min `46px`, `.pg-btn--block` por padrão, opção `brand: true` -> `.pg-btn--brand`).
   - Secundário discreto (`variant: "secondary"`): `.pg-btn.pg-btn--secondary` (`38px`, borda `var(--pg-hairline)`).
   - Ação de texto/limpar (`variant: "text"`): `.pg-btn.pg-btn--text`.
6. **`.pg-sheet*` e `uiKit.bottomSheet(...)` (Bottom Sheets Unificados)**
   - Moldura única `.pg-sheet` para `<div class="pg-sheet-backdrop"><div class="pg-sheet">` (`mode: "overlay"`) e `<dialog class="pg-sheet">` (`mode: "dialog"`), com `.pg-sheet-handle` (`36×4px`), `.pg-sheet-header`, `.pg-sheet-sub`, `.pg-sheet-body` rolável e `.pg-sheet-footer` *sticky*.
7. **`.pg-section-divider`**
   - Em fluxos internos, folhas e relatórios, usa linha divisória fina (`1px solid var(--pg-hairline)`), evitando faixas grossas desconexas onde não pertencem.
8. **`.pg-section-head`**
   - Título em negrito (`15px–16px`) à esquerda e ação opcional em azul primário (`var(--ig-verified)`, sem sublinhado) ou subtítulo discreto à direita (ex.: `Editar ciclo`, `Ver tudo`).
9. **`.pg-native-row`**
   - Linha de lista/configuração largura total (`min-height: 52px; padding: 12px 16px`), separada por `1px solid var(--pg-hairline)`, ícone SVG fino (`22px–24px`) à esquerda, título + subtítulo no centro e controle/valor à direita.
10. **`.pg-insight-row`**
   - Linha de métrica sem caixa retangular ao redor do número: rótulo à esquerda (`14.5px`) e valor limpo à direita (`tabular-nums`, `font-weight: 600`, seta de tendência e chevron opcionais).
11. **`.pg-native-switch`**
   - Interruptor nativo estilo iOS (`48×28px`): trilha neutra desligada e alto contraste ligado (`light`: preto/texto primário; `dark`: branco/contraste invertido com bolinha contrastante).

---

## 3. Bottom Sheets Informativos e Cabeçalho de Perfil Nativo

- **Bottom Sheets (`.pg-sheet` via `uiKit.bottomSheet`):** no mobile ancorados na base (`border-radius: 20px 20px 0 0`, `max-height: 92dvh`) com `.pg-sheet-handle` (`36×4px`) no topo e `.pg-sheet-header` (`.pg-native-header` com título centralizado + `.pg-circle-btn` `×`); no desktop centralizados (`max-width: 500px`, `border-radius: 20px`). Listas internas usam linhas planas contínuas com *hairlines* `1px` (`var(--pg-hairline)`) e Soft Pills canônicas, proibindo cards/caixas por item e emojis decorativos.
- **Abas com Indicador Inferior (`.pg-gam-tabs`):** botões lado a lado em fundo transparente, separados do conteúdo por *hairline* `1px` e com linha indicadora inferior de `2px` na cor primária sobre a aba ativa.
- **Heatmap Diário Interativo (`.pg-gam-hm-*`):** 84 datas até hoje, alinhadas de segunda a domingo em até 13 colunas. Cinco intensidades de atividade (`--pg-hm-1` a `--pg-hm-5`). O inspetor mostra a contagem real do dia selecionado.
- **Listas Planas de Conquistas (`.pg-gam-ach-flat-row`):** lista vertical contínua separada por *hairlines* `1px`, com ícone circular `40px`, barra ultrafina `3px` quando em andamento e Soft Pill `Concluída` (ou fração `tabular-nums`).
- **Cabeçalho de Perfil (`.pg-profile-flat-head`):** avatar circular `56×56px` à esquerda, nome + selo `PRO` monocromático inline (`20px`, `border-radius: 6px`), grade simétrica de 3 métricas sem caixas (`Nível`, `XP total`, `Ofensiva`), barra ultrafina `4px` e `.pg-section-divider` (`8px`) antes das linhas nativas.

---

### Bottom sheets de seleção e filtros

**Montar meu feed** e **Meu ciclo de matérias** compartilham a moldura, o cabeçalho, os chips, as linhas e o rodapé do mesmo kit de seleção.

- **Moldura**. Construída por `uiKit.bottomSheet` (`.pg-sheet` + `.pg-filter-sheet`), usando superfície opaca do tema, `.pg-sheet-handle` (`36 × 4px`), `.pg-sheet-header` (`.pg-native-header` com `.pg-circle-btn`), `.pg-sheet-sub` curto, `.pg-sheet-body` rolável e `.pg-sheet-footer` *sticky* com recuo da área segura inferior.
- **Filtros e chips**. Separe blocos internos com `.pg-section-divider` (`1px solid var(--pg-hairline)`). Use títulos em *sentence case*, ajuda inline de `18px` com alvo de toque de `36px` onde houver explicação e chips monocromáticos `.pg-chip` via `uiKit.chipBar` (altura visual de `30px` em faixa horizontal única rolável).
- **Lista**. Separe as linhas planas por *hairlines* de `1px`. Cada matéria usa o avatar de Progresso (`38px`) e o checkbox circular de `22px`. No ciclo, a linha alterna a matéria inteira. No feed, o chevron expande os tópicos e o checkbox aceita seleção parcial, inclusive com a busca ativa.
- **Proficiência:** use a Soft Pill `.pg-proficiency-badge` de Progresso, renderizada por `Papiragram.charts.renderProficiencyBadge` com os rótulos de `PROFICIENCY_CONFIG`. No modal de filtros, omita a pílula em tópicos no estágio `Novo`.
- **Rodapé**. Os seletores usam `uiKit.actionButton` nos papéis `variant: "text"` (**Limpar**) e `variant: "primary"` monocromático (`.pg-nf-apply`). Com zero seleções, o CTA fica desabilitado. No feed, o rótulo passa a ser **Selecione ao menos 1 tópico**.

---

## 4. Regras de Proibição

Fica proibido em qualquer tela secundária ou subtela do Papiragram:
- Botões de filtro em `ALL CAPS` com sombras pesadas;
- Cartões empilhados com bordas grossas (`1.5px+`) ou `border-radius` em volta de listas de configurações/insights;
- Topbars legadas com `← FEED` ou alternador de tema solto no cabeçalho.

## 5. Flashcard no feed contínuo

- A peça tem proporção **4:5**, uma superfície contínua e o mesmo cabeçalho e rodapé de ações dos demais cards. Use os tokens do feed nos temas claro e escuro e mantenha o núcleo da resposta em destaque, sem emojis decorativos.
- A trilha interna de **3 px** tem pontas arredondadas e um contador em segundos com numerais tabulares. A contagem começa com **65%** do card visível, pausa ao sair da área ativa ou ao minimizar o app e volta do ponto em que parou.
- Toques de menos de **180 ms** revelam a resposta. A pressão pausa na hora e, se durar pelo menos **180 ms**, a contagem retoma ao soltar. Um deslocamento de mais de **10 px** cancela o gesto para preservar a rolagem.
- Ao tocar ou chegar a zero, o verso aparece com uma transição curta de opacidade e posição. A indicação de gestos dá lugar aos botões simétricos **Esqueci** e **Lembrei**, com coral ou esmeralda na opção selecionada.
- O controle de revelar também responde ao teclado. A preferência de movimento reduzido desativa a transição de revelação, e a barra de ações mantém o salvamento e os contadores durante toda a tentativa.
