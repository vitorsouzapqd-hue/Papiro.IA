# Gerar questões

Leia `02-dossier.json`, `03-angles.json` e o `01-sanitized/block-XX.md` correspondente ao dossiê. Grave `04-questions.json` como lista de cards com redação original e fatos ancorados no dossiê.

No card, use `primary_node_id`, `card_type: "question"`, `style`, `difficulty`, `sub_angle`, `cluster_id`, `concept_key`, `legal_refs` (lista) e `trap_type`. O envio atribui `status: "gerado_ia"`.

Use `trap_type` entre `conceito_direto`, `inversao_prazo`, `troca_pode_deve`, `excecao_como_regra`, `generalizacao_indevida`, `troca_institutos`, `literalidade_vs_jurisprudencia` e `calculo_logico`.

• `papiragram`: questão Certo/Errado com enunciado direto, resposta em 4 a 6 segundos e regra definida.
• `cebraspe`: assertiva Certo/Errado. Busque metade dos gabaritos em cada lado do lote.
• `fgv`: múltipla escolha com caso prático curto e dados que orientam a decisão.
• `fcc`: múltipla escolha com literalidade técnica e diferenças entre institutos.

Em pontos divergentes, declare a fonte no enunciado. Em conflitos constitucionais, explicite o conflito. Em Informática, informe o ambiente e a versão em `software_env` e cite-os no enunciado.

Em `content_payload` use `formato` (`certo_errado` ou `multipla_escolha`), `enunciado`, `alternativas` (`{ id, texto }`), `gabarito` (ID) e `commentary`. Use IDs `C` e `E` no formato binário ou três a cinco IDs de `A` a `E` na múltipla escolha.

Faça da explicação comentada o centro do feedback. Organize a regra em `commentary.verdict`, o raciocínio com a referência ou exemplo em `legal_anchor` e a pegadinha em `trap_alert`. Use bullets quando ajudarem a escanear o raciocínio e preencha `distractors_note` na múltipla escolha.

Desenvolva questões complexas em quantos blocos forem necessários. O validador monta `comentario` na ordem de leitura. Feche com o macete em `content_payload.ponto_chave`.

## Base normativa opcional

A explicação e o macete sustentam o feedback. Use `content_payload.normative_basis` como comprovação documental entre os dois, exclusivamente após a resposta. Mantenha a transcrição fora do cabeçalho e do enunciado.

• Preencha o objeto somente se a redação exata da fonte oficial constar do material ingerido do tópico em `fontes/` ou no chunk sanitizado. Confira palavra por palavra. Se a fonte só resumir ou parafrasear a regra, cite o dispositivo no comentário e omita o objeto. Jamais reconstrua uma citação de memória.
• Use `kind` igual a `constituicao`, `lei`, `sumula`, `jurisprudencia` ou `normativo`. Use `ref` com a referência objetiva do artigo, inciso, súmula, OJ, decisão ou manual oficial, até 90 caracteres.
• Em `excerpt`, recorte apenas o trecho decisivo do caput, inciso ou parágrafo. Sinalize supressões com `[...]`. Mire de 1 a 5 linhas e até 480 caracteres, incluindo a marcação, sem copiar artigos inteiros.
• Marque com `**...**` somente as 2 a 6 palavras que confirmam ou derrubam a assertiva, como o prazo, a exceção ou a vedação. Preserve os espaços e a pontuação da fonte.
• Omita o campo em tópicos sem texto normativo literal, como gramática teórica, RLM, Informática técnica ou teorias de Administração. Evite placeholders e valores vazios.

Em RLM e Exatas, registre a resolução em `content_payload.scratchpad_math` antes de definir o gabarito. Use `$...$` para fórmulas inline e `$$...$$` para fórmulas em bloco.

Use até duas frases por bloco, uma ideia por bloco, até dois termos em caixa alta e listas com `•` ou `1.`. Escreva sem travessões.
