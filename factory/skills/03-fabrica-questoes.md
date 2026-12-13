# Gerar questões

Leia `02-dossier.json`, `03-angles.json` e o `01-sanitized/block-XX.md` correspondente ao dossiê. Grave `04-questions.json` como lista de cards com redação original e fatos ancorados no dossiê.

Siga `batch_plan` de `00-order.json`, com a contagem exata e a receita por estilo e nível. Nas correções, preserve `sub_angle` e trabalhe no mesmo `batch_id`.

Antes de redigir, leia `editorial_memory` em `00-order.json`. Evite repetir as falhas de `top_rejection_patterns` e `recent_corrections`. Use os `gold_examples` para calibrar estilo e concisão e escreva o enunciado com base nos fatos do próprio dossiê.

No card, use `primary_node_id`, `card_type: "question"`, `style`, `difficulty`, `sub_angle`, `cluster_id`, `concept_key`, `legal_refs` (lista) e `trap_type`. O envio atribui `status: "gerado_ia"`.

Use `trap_type` entre `conceito_direto`, `inversao_prazo`, `troca_pode_deve`, `excecao_como_regra`, `generalizacao_indevida`, `troca_institutos`, `literalidade_vs_jurisprudencia` e `calculo_logico`.

• `papiragram`: questão Certo/Errado com enunciado direto, resposta em 4 a 6 segundos e regra definida.
• `cebraspe`: assertiva Certo/Errado. Busque metade dos gabaritos em cada lado do lote.
• `fgv`: múltipla escolha com caso prático curto e dados que orientam a decisão. Para questões jurídicas, siga a rubrica FGV abaixo.
• `fcc`: múltipla escolha com literalidade técnica e diferenças entre institutos.

Em pontos divergentes, declare a fonte no enunciado. Em conflitos constitucionais, explicite o conflito. Em Informática, informe o ambiente e a versão em `software_env` e cite-os no enunciado.

Em `content_payload` use `formato` (`certo_errado` ou `multipla_escolha`), `enunciado`, `alternativas` (`{ id, texto }`), `gabarito` (ID), `commentary` e `cognitive_tier` canônico. O mapeamento nos dois sentidos é `N1 ↔ memorizacao`, `N2 ↔ atencao`, `N3 ↔ caso_concreto`. Se preencher `banca`, use o `style` em maiúsculas.

Use IDs `C` e `E` no binário, com 40% a 60% de cada gabarito quando a quantidade permitir. FGV e FCC exigem exatamente `A`, `B`, `C`, `D` e `E`. Com pelo menos 10 questões de múltipla escolha, cada letra pode responder por até 40% dos gabaritos desse formato no lote.

Faça da explicação comentada o centro do feedback. Organize a regra em `commentary.verdict`, o raciocínio com a referência ou exemplo em `legal_anchor` e a pegadinha em `trap_alert`. Use bullets quando ajudarem a escanear o raciocínio e preencha `distractors_note` na múltipla escolha.

Desenvolva questões complexas em quantos blocos forem necessários. O validador monta `comentario` na ordem de leitura. Feche com o macete em `content_payload.ponto_chave`.

## FGV em questões jurídicas

1. **Caso e fato decisivo.** Construa um caso concreto que exija enquadrar o fato antes de aplicar a norma. Use personagens e lugares fictícios quando ajudarem a definir papéis, competência ou jurisdição.

   Inclua naturalmente o fato que define a resposta, com “Registre-se que…” quando couber. Na revisão, retire esse fato mentalmente e confirme que a resposta muda ou fica indeterminada.

2. **Comando e gabarito.** Use cinco alternativas, de A a E, com uma única resposta defensável. Distribua as letras corretas pelo lote sem padrão previsível.

   Varie o comando conforme a matéria, mantendo a múltipla escolha. Peça para completar uma frase, classificar condutas em ordem, preencher lacunas, combinar itens, selecionar uma sequência V/F ou identificar a exceção.

   Quando couber, use “Nesse cenário, considerando as disposições da Lei nº X, é correto afirmar que…”.

3. **Distratores.** Escreva opções que alguém com conhecimento parcial poderia escolher. Selecione a armadilha que fizer sentido para o ângulo aprovado.

   Varie entre troca de competência, prazo ou número de dispositivo próximo, regra geral aplicada a caso especial, classificação vizinha e requisito acrescido ou omitido. Use também termo absoluto onde há exceção, verbo ou conectivo que altera o sentido, instituto incompatível ou conclusão plausível com fundamento errado.

   Na revisão, identifique em `distractors_note` o fato do caso e a regra que refutam cada alternativa incorreta. Reescreva qualquer item que admita duas respostas defensáveis.

4. **Redação e feedback.** Formule a correta com redação legal ou paráfrase fiel aplicada aos fatos. Mantenha comprimento, nível de detalhe e estrutura semelhantes nas cinco alternativas para evitar pistas de gabarito.

   No comentário, explique como a regra se aplica ao fato decisivo. Feche com o macete do fluxo atual, ligado ao critério que resolveu o caso.

5. **Vigência e fontes.** Priorize alterações legislativas relevantes ao edital que estejam verificadas no dossiê aprovado. Informe a data do caso quando ela definir a vigência, a transição ou a norma aplicável.

   Confira o texto vigente em fonte oficial e exclua dispositivos revogados. Use jurisprudência do STF ou do STJ e cruzamentos com outros diplomas somente quando a fonte oficial estiver verificada, a matéria estiver no recorte do edital e a referência constar do dossiê aprovado.

   Em precedentes, confira a tese aplicável, seus limites e eventual superação. Sinalize fontes faltantes ou conflitos pendentes para a etapa de dossiê antes de usar a matéria.

6. **Vínculo e contrato.** Preserve o vínculo com o fato e o ângulo aprovados, o contrato da Fábrica e a classificação `trap_type` definida acima. Quando couber `content_payload.normative_basis`, siga a regra abaixo para conferir a referência objetiva e o excerto literal exibido no feedback após a resposta.

## Base normativa opcional

A explicação e o macete sustentam o feedback. Use `content_payload.normative_basis` como comprovação documental entre os dois, exclusivamente após a resposta. Mantenha a transcrição fora do cabeçalho e do enunciado.

• Preencha o objeto somente se a redação exata da fonte oficial constar do material ingerido do tópico em `fontes/` ou no chunk sanitizado. Confira palavra por palavra. Se a fonte só resumir ou parafrasear a regra, cite o dispositivo no comentário e omita o objeto. Jamais reconstrua uma citação de memória.
• Use `kind` igual a `constituicao`, `lei`, `sumula`, `jurisprudencia` ou `normativo`. Use `ref` com a referência objetiva do artigo, inciso, súmula, OJ, decisão ou manual oficial, até 90 caracteres.
• Em `excerpt`, recorte apenas o trecho decisivo do caput, inciso ou parágrafo. Sinalize supressões com `[...]`. Mire de 1 a 5 linhas e até 480 caracteres, incluindo a marcação, sem copiar artigos inteiros.
• Marque com `**...**` somente as 2 a 6 palavras que confirmam ou derrubam a assertiva, como o prazo, a exceção ou a vedação. Preserve os espaços e a pontuação da fonte.
• Omita o campo em tópicos sem texto normativo literal, como gramática teórica, RLM, Informática técnica ou teorias de Administração. Evite placeholders e valores vazios.

Em RLM e Exatas, registre a resolução em `content_payload.scratchpad_math` antes de definir o gabarito. Use `$...$` para fórmulas inline e `$$...$$` para fórmulas em bloco.

Use até duas frases por bloco, uma ideia por bloco, até dois termos em caixa alta e listas com `•` ou `1.`. Escreva sem travessões.

Aplique o [Filtro Anti-IA](../../docs/BRAND_AND_VOICE.md#6-filtro-anti-ia-fala-de-gente-vs-fala-de-robô) ao comentário e ao macete. Use termos da matéria e explique a pegadinha com a precisão de uma banca.
