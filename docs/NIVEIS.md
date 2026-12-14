# Sistema de Níveis · Papiragram (1 a 100)

O sistema de progressão do Papiragram possui **100 níveis** distribuídos em **12 faixas**, calibrados para **230.000 XP** (cerca de 2 anos de uso contínuo com 1 hora por dia).

## Tabela Canônica (`XP_PHASES`)

| Faixa | Título | Níveis | XP / nível | XP para entrar | Frase |
| :---: | :--- | :---: | :---: | :---: | :--- |
| 1 | Turista de Edital | 1 a 5 | 150 | 0 | Abriu o edital por curiosidade e resolveu ficar. |
| 2 | Chutador Técnico | 6 a 10 | 350 | 750 | Ainda elimina no instinto, mas já acerta com estilo. |
| 3 | Grifador de PDF | 11 a 18 | 550 | 2.500 | Descobriu que só pintar a página de amarelo não aprova. |
| 4 | Sobrevivente da Lei | 19 a 26 | 850 | 6.900 | Lê artigo seco sem chorar e já entende as exceções. |
| 5 | Anti-Pegadinha | 27 a 35 | 1.200 | 13.700 | O "exceto" e o "incorreta" não passam mais batido. |
| 6 | Inimigo do Sono | 36 a 44 | 1.600 | 24.500 | O café acabou e o ritmo continua intacto. |
| 7 | Viciado em Gabarito | 45 a 53 | 2.050 | 38.900 | Vê questão nova e já caça o erro da alternativa. |
| 8 | Pesadelo da Banca | 54 a 62 | 2.550 | 57.350 | O examinador precisa trabalhar dobrado pra te derrubar. |
| 9 | Quase Servidor | 63 a 71 | 3.100 | 80.300 | Já pode ir escolhendo a caneca da repartição. |
| 10 | Cheiro de Posse | 72 a 80 | 3.700 | 108.200 | A concorrência olhou seu histórico e pediu recurso. |
| 11 | Diário Oficial | 81 a 90 | 4.350 | 141.500 | Seu nome já tá esquentando vaga na primeira página. |
| 12 | Lenda do Papiro | 91 a 100 | 5.000 | 185.000 | Se errar agora, é porque o gabarito oficial veio errado. |

## Regra de Teto (Nível 100)

- A Faixa 12 cobre os 9 degraus de `91 -> 92` até `99 -> 100` (`9 × 5.000 = 45.000` XP), atingindo o **Nível 100 exatamente em 230.000 XP**.
- Para qualquer `total_xp >= 230.000`:
  - `level = 100`, `isMaxLevel = true`, `maxLevel = 100`, `pct = 100`, `remaining = 0` e faixa `"Lenda do Papiro"`.
  - O sistema nunca calcula nível `101` ou superior; `total_xp` segue sendo acumulado e exibido normalmente.
- A fonte única de verdade reside em `core/papiragram-core.js` (`XP_PHASES`, `MAX_LEVEL`, `MAX_LEVEL_XP`, `levelFromXp`), com fallback espelhado em `core/papiragram-gamification.js`.
