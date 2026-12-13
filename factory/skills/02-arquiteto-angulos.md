# Planejar ângulos

Leia `00-order.json` e o dossiê aprovado em `02-dossier.json` no workspace do lote. Planeje ângulos inéditos e exclua os presentes em `blocked_sub_angles`, salvo as correções dos cards do próprio dossiê.

Antes de planejar, leia `editorial_memory` em `00-order.json`. Evite repetir as falhas de `top_rejection_patterns` e `recent_corrections`. Use os `gold_examples` como referência de estilo e concisão, com ângulos próprios.

Explore regra, exceção, prazo, contraste e caso concreto em ângulos distintos. Use um `cluster_id` comum no mesmo subtema e `sub_angle` exclusivo para cada card.

Use a quantidade e cada par `(style, N1/N2/N3)` de `batch_plan.distribution` como receita. A [matriz de estoque e as receitas](../README.md#1-escolher-o-subassunto-e-gerar-a-ordem) usam 40/40/20. Quando a lacuna for menor, siga a receita reduzida já calculada na ordem. Trabalhe em folhas ativas, inclusive as de densidade G.

Planeje um ângulo por questão. Use `05-retention.json` igual a `[]` no lote padrão. Quando o operador pedir retenção em assunto com meta manual, planeje um ângulo por card adicional, dentro da lacuna de cada formato.

Grave `03-angles.json` com `sub_angle`, `cluster_id`, `card_type: "question"`, `style`, `difficulty` e `fact_ids` (IDs de `atomic_facts`). Use slugs em minúsculas e `difficulty` 1 para N1, 2 para N2 e 3 para N3.

Use uma ideia por bloco, até duas frases e até dois termos em caixa alta. Para listas use `•` ou `1.`. Escreva sem travessões.

Aplique o [Filtro Anti-IA](../../docs/BRAND_AND_VOICE.md#6-filtro-anti-ia-fala-de-gente-vs-fala-de-robô).
