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

## 2. Primitivos CSS Obrigatórios (`.pg-native-*`)

Implementados em `styles/papiragram.css` com tokens de `design-system/tokens.css`:

1. **`.pg-native-page`**
   - Container de rolagem vertical da tela (`100%` largura, superfície `--pg-native-bg`, zero overflow horizontal).
2. **`.pg-native-header` e `.pg-circle-btn`**
   - Altura fixa `56px`, título centralizado (`17px`, `font-weight: 700`) em grid `1fr auto 1fr` (ou slots de `44px` nas laterais para centralização geométrica exata).
   - `.pg-circle-btn`: círculo visual `38×38px` com área de toque `>= 44×44px`, borda fina `1px`, usado à esquerda (`<` apenas em subtelas empurradas, omitido nas 4 rotas raiz do dock) e à direita (ação contextual como `+`, engrenagem ou `?`).
3. **`.pg-native-search`**
   - Campo arredondado (`border-radius: 12px`), preenchimento neutro suave (`--ig-surface`) sem borda grossa, ícone de lupa à esquerda e botão `×` discreto ao digitar.
4. **`.pg-native-chips`**
   - Faixa horizontal rolável de filtros em pílulas (`border-radius: 999px`, *Sentence case*, nunca `ALL CAPS` nem sombras grossas).
   - Pílula ativa com preenchimento neutro/contraste limpo; inativas com borda fina `1px`.
5. **`.pg-section-divider`**
   - Faixa divisória horizontal obrigatória entre blocos de seção (`display: block; width: 100%; height: 8px; flex-shrink: 0; background: var(--pg-native-divider); border-top: 1px solid var(--pg-native-divider-line); border-bottom: 1px solid var(--pg-native-divider-line);`).
   - `light`: `#F1F3F5` + bordas `rgba(15, 23, 42, 0.05)`.
   - `dark`: `#14171F` + bordas `rgba(255, 255, 255, 0.05)`.
6. **`.pg-section-head`**
   - Título em negrito (`15px–16px`) à esquerda e ação opcional em azul primário (`var(--ig-verified)`, sem sublinhado) ou subtítulo discreto à direita (ex.: `Editar ciclo`, `Ver tudo`).
7. **`.pg-native-row`**
   - Linha de lista/configuração largura total (`min-height: 52px; padding: 12px 16px`), ícone SVG de linha fina (`22px–24px`, `stroke-width: 1.75`) à esquerda, título (`15px`, `font-weight: 500/600`) + subtítulo secundário opcional (`13px`) no centro, e à direita valor numérico (`tabular-nums`), pílula de status (`Novo`, `Revisar`), `.pg-native-switch` ou chevron fino (`>`).
8. **`.pg-insight-row`**
   - Linha de métrica sem caixa retangular ao redor do número: rótulo à esquerda (`14.5px`) e valor limpo à direita (`tabular-nums`, `font-weight: 600`, seta de tendência opcional e chevron opcional).
9. **`.pg-native-switch`**
   - Interruptor nativo estilo iOS (`48×28px`): trilha neutra desligada e alto contraste ligado (`light`: preto/texto primário; `dark`: branco/contraste invertido com bolinha contrastante).

---

## 3. Bottom Sheets Informativos e Cabeçalho de Perfil Nativo

- **Bottom Sheets (`.pg-sheet-dialog` / `.pg-gam-sheet`):** no mobile ancorados na base (`border-radius: 20px 20px 0 0`, `max-height: 88dvh`–`90dvh`) com *grab handle* (`36×4px`) no topo e `.pg-native-header` com título centralizado + `.pg-circle-btn` `×`; no desktop centralizados (`max-width: 460px`–`480px`, `border-radius: 20px`). Listas internas usam linhas planas contínuas com *hairlines* `1px` (`--pg-hairline`) e Soft Pills canônicas, proibindo cards/caixas por item e emojis decorativos.
- **Abas com Indicador Inferior (`.pg-gam-tabs`):** botões lado a lado em fundo transparente, separados do conteúdo por *hairline* `1px` e com linha indicadora inferior de `2px` na cor primária sobre a aba ativa.
- **Heatmap Diário Interativo (`.pg-gam-hm-*`):** grade de 12 semanas × 7 dias com 5 intensidades (`--pg-hm-0`..`4`) e inspetor interativo por toque exibindo a contagem real do dia selecionado.
- **Listas Planas de Conquistas (`.pg-gam-ach-flat-row`):** lista vertical contínua separada por *hairlines* `1px`, com ícone circular `40px`, barra ultrafina `3px` quando em andamento e Soft Pill `Concluída` (ou fração `tabular-nums`).
- **Cabeçalho de Perfil (`.pg-profile-flat-head`):** avatar circular `56×56px` à esquerda, nome + selo `PRO` monocromático inline (`20px`, `border-radius: 6px`), grade simétrica de 3 métricas sem caixas (`Nível`, `XP total`, `Ofensiva`), barra ultrafina `4px` e `.pg-section-divider` (`8px`) antes das linhas nativas.

---

### Bottom sheets de seleção e filtros

**Montar meu feed** e **Meu ciclo de matérias** compartilham a moldura, o cabeçalho, os chips, as linhas e o rodapé do mesmo kit de seleção.

- **Moldura**. `.pg-filter-sheet` usa a superfície opaca do tema. No mobile fica colada à base, ocupa toda a largura e tem altura máxima de `92dvh`, com raio de `20px` nos cantos superiores. No desktop fica centralizada, com largura máxima de `500px`, altura máxima de `88dvh` e raio de `20px`.
- **Cabeçalho e filtros**. Use *grab handle* de `36 × 4px`, título centralizado em `.pg-native-header`, `.pg-circle-btn` de `32 × 32px` para fechar e subtítulo curto. Separe os blocos com `.pg-section-divider` de `8px`. Use títulos em *sentence case*, ajuda inline de `18px` com alvo de toque de `36px` onde houver explicação e chips monocromáticos de `34px` com os tokens `--pg-nf-chip-*`.
- **Lista**. Separe as linhas planas por *hairlines* de `1px`. Cada matéria usa o avatar de Progresso (`38px`) e o checkbox circular de `22px`. No ciclo, a linha alterna a matéria inteira. No feed, o chevron expande os tópicos e o checkbox aceita seleção parcial, inclusive com a busca ativa.
- **Proficiência:** use a Soft Pill `.pg-proficiency-badge` de Progresso, renderizada por `Papiragram.charts.renderProficiencyBadge` com os rótulos de `PROFICIENCY_CONFIG`. No modal de filtros, omita a pílula em tópicos no estágio `Novo`.
- **Rodapé**. Deixe a rolagem no corpo e mantenha o rodapé visível com *hairline* superior e recuo da área segura inferior. Os seletores usam a ação de texto **Limpar** e o CTA monocromático `.pg-nf-apply`. Com zero seleções, o CTA fica desabilitado. No feed, o rótulo passa a ser **Selecione ao menos 1 tópico**.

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
