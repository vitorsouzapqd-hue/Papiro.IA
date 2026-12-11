# Gerar questões

Leia `02-dossier.json` e `03-angles.json`. Grave `04-questions.json` como lista de cards com redação original e fatos ancorados no dossiê.

No card, use `primary_node_id`, `card_type: "question"`, `style`, `difficulty`, `sub_angle`, `cluster_id`, `concept_key`, `legal_refs` (lista) e `trap_type`. O envio atribui `status: "gerado_ia"`.

Use `trap_type` entre `conceito_direto`, `inversao_prazo`, `troca_pode_deve`, `excecao_como_regra`, `generalizacao_indevida`, `troca_institutos`, `literalidade_vs_jurisprudencia` e `calculo_logico`.

• `papiragram`: enunciado direto, com resposta em 4 a 6 segundos. Use pontos com regra definida.
• `cebraspe`: assertiva Certo/Errado. Busque metade dos gabaritos em cada lado do lote.
• `fgv`: caso prático curto, com os dados que orientam a decisão.
• `fcc`: literalidade técnica e diferenças entre institutos.

Em pontos divergentes, declare a fonte no enunciado. Em conflitos constitucionais, explicite o conflito. Em Informática, informe o ambiente e a versão em `software_env` e cite-os no enunciado.

Em `content_payload` use `formato` (`certo_errado` ou `multipla_escolha`), `enunciado`, `alternativas` (`{ id, texto }`), `gabarito` (ID) e `commentary`. Use IDs `C` e `E` no formato binário ou três a cinco IDs de `A` a `E` na múltipla escolha.

Distribua 350 a 450 caracteres entre `commentary.verdict`, `legal_anchor` e `trap_alert`. Use `distractors_note` na múltipla escolha. O validador monta `comentario` na ordem de leitura.

Em RLM e Exatas, registre a resolução em `content_payload.scratchpad_math` antes de definir o gabarito. Use `$...$` para fórmulas inline e `$$...$$` para fórmulas em bloco.

Use até duas frases por bloco, uma ideia por bloco, até dois termos em caixa alta e listas com `•` ou `1.`. Escreva sem travessões.
