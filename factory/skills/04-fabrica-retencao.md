# Gerar retenção

Leia `00-order.json`. Nos lotes de questões da Entrega 1A, grave `05-retention.json` como `[]`. A meta automática de estoque de retenção é zero. Se o operador pedir retenção e houver lacuna de meta manual, siga os ângulos aprovados em `03-angles.json` e respeite a lacuna do formato.

Cada card declara `primary_node_id`, `card_type`, `style`, `difficulty`, `sub_angle`, `cluster_id`, `concept_key`, `legal_refs` e `content_payload`.

## Carrossel

Use `card_type` e `style` iguais a `carousel`. Declare `title` com até 60 caracteres, um `archetype` oficial e `slides` conforme a [metodologia](../../docs/METODOLOGIA-CARROSSEIS.md).

Inclua de 8 a 10 telas contando a capa e o micro-check final. Use uma ideia por tela e até 200 caracteres como referência para o corpo.

1. Abra com `slide_type: "hook"` e `layout: "cover"`. Faça uma pergunta curta de prova.
2. Use `rule` e `exception` com `layout: "standard"`. Para comparar, use `comparison` com `layout: "comparison"` e colunas `left` e `right`.
3. Use `example_real` com `layout: "example"` e uma situação prática. Use até dois `example_light` com o mesmo layout e consequência jurídica precisa.
4. Use `mnemonic` com `layout: "standard"` ou `summary` com `layout: "summary"` antes do micro-check. Use `callout: { "type": "law", "text": "..." }` para ressaltar a síntese.
5. Feche com `slide_type: "micro_check"`, `layout: "standard"` e `micro_check: { "question": "...", "correct_option": "C", "feedback_short": "..." }`. Aceita `C` ou `E`. A resposta fica isolada da proficiência e do Caderno de Erros.

Cada slide contém `heading` e o conteúdo correspondente ao layout. Use `ordem` começando em zero ou entregue o array já ordenado.

## Formatos curtos

• Flashcard (`flashcard`): `front` até 80 caracteres, `back` até 140, `explanation` até 160 e `timer_seconds: 10`. Use até 12 palavras na frente como meta de escrita.
• Pílula (`short_post`, `style: "pill"`): `handle`, `autor`, `texto` até 240 caracteres e `tag` opcional.
• Enquete (`poll`): `handle`, `pergunta`, duas ou três `opcoes` (`{ id, texto }`), `gabarito` (ID) e `explicacao` até 200 caracteres.

Em PT-BR, use até duas frases por bloco, uma ideia por bloco e até dois termos em caixa alta. Para listas use `•` ou `1.`. Escreva sem travessões.

Aplique o [Filtro Anti-IA](../../docs/BRAND_AND_VOICE.md#6-filtro-anti-ia-fala-de-gente-vs-fala-de-robô) às explicações e aos exemplos.
