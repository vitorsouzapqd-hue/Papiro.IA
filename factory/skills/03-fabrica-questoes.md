# Gerar questões

Leia `02-dossier.json`, `03-angles.json` e o `01-sanitized/block-XX.md` correspondente ao dossiê. Grave `04-questions.json` como lista de cards com redação original e fatos ancorados no dossiê.

Siga `batch_plan` de `00-order.json`, com a contagem exata e a receita por estilo e nível. Nas correções, preserve `sub_angle` e trabalhe no mesmo `batch_id`.

Antes de redigir qualquer lote, leia obrigatoriamente `factory/skills/estilo-editorial-aprendido.md` e `editorial_memory` em `00-order.json`. Aplique as regras consolidadas e os contrastes Antes vs. Depois do caderno vivo, evite repetir as falhas de `top_rejection_patterns` e `recent_corrections`, use os `gold_examples` (com `comentario` e `ponto_chave` completos) para calibrar estilo e concisão, e escreva o enunciado com base nos fatos do próprio dossiê.

No card, use `primary_node_id`, `card_type: "question"`, `style`, `difficulty`, `sub_angle`, `cluster_id`, `concept_key`, `legal_refs` (lista) e `trap_type`. O envio atribui `status: "gerado_ia"`.

Use `trap_type` entre `conceito_direto`, `inversao_prazo`, `troca_pode_deve`, `excecao_como_regra`, `generalizacao_indevida`, `troca_institutos`, `literalidade_vs_jurisprudencia` e `calculo_logico`.

• `papiragram`: questão Certo/Errado com enunciado direto, resposta em 4 a 6 segundos e regra definida.
• `cebraspe`: assertiva Certo/Errado. Busque metade dos gabaritos em cada lado do lote.
• `fgv`: múltipla escolha com caso prático curto e dados que orientam a decisão. Para questões jurídicas, siga a rubrica FGV abaixo.
• `fcc`: múltipla escolha com literalidade técnica e diferenças entre institutos.

Em pontos divergentes, declare a fonte no enunciado. Em conflitos constitucionais, explicite o conflito. Em Informática, informe o ambiente e a versão em `software_env` e cite-os no enunciado.

Em `content_payload` use `formato` (`certo_errado` ou `multipla_escolha`), `enunciado`, `alternativas` (`{ id, texto }`), `gabarito` (ID), `commentary` e `cognitive_tier` canônico. O mapeamento nos dois sentidos é `N1 ↔ memorizacao`, `N2 ↔ atencao`, `N3 ↔ caso_concreto`. Se preencher `banca`, use o `style` em maiúsculas.

Use IDs `C` e `E` no binário, com 40% a 60% de cada gabarito quando a quantidade permitir. FGV e FCC exigem exatamente `A`, `B`, `C`, `D` e `E`. Com pelo menos 10 questões de múltipla escolha, cada letra pode responder por até 40% dos gabaritos desse formato no lote.

Faça da explicação comentada o centro do feedback. O validador monta `comentario` na ordem de leitura unindo os microblocos com `\n\n`, e `content_payload.ponto_chave` fecha o card.

## Rubrica obrigatória de revisão ativa (toda questão objetiva)

- **Regra Anti-Redundância (obrigatória):** cada bloco do comentário deve acrescentar informação nova. É proibido repetir a mesma regra, tese ou frase entre `verdict`, `legal_anchor`, `trap_alert` e `ponto_chave`.
- **Proibido comentário circular ou telegráfico:** jamais abra com fórmulas vazias (*"Item correto/errado pois..."*, *"Conforme a legislação..."*). O comentário precisa ensinar e relembrar o instituto antes de julgar o caso.
- **`commentary.verdict` (1 frase objetiva; alvo 45–150 chars, piso 40):** resposta objetiva + tese central que resolve a questão. **Não envolva o texto inteiro em `**...**`**; use `**negrito**` apenas em 1 ou 2 termos-chave.
- **`commentary.legal_anchor` (1 a 2 parágrafos curtos; alvo 120–260 chars, piso 110):** relembra o instituto, requisitos ou exceção da matéria aplicados ao caso, sem repetir o `verdict`.
- **`commentary.trap_alert` (1 frase curta; alvo 45–140 chars, piso 40):** aponta o contraste ou pegadinha exata da banca sem parafrasear o `verdict`.
- **`commentary.distractors_note` (obrigatório em TODA `multipla_escolha`, tanto FGV quanto FCC, e em qualquer disciplina, não apenas Direito; piso 120 chars):** lista em bullets (`• **A:** ...`, `• **B:** ...`, etc., um por linha), **1 linha seca por alternativa incorreta** (`45–95` chars por alternativa) com o motivo específico do erro.
- **`content_payload.ponto_chave` (obrigatório em todas as questões objetivas):** regra de bolso ultra-enxuta (`35–120` chars; aceito de `30` a `130` chars) para fixação rápida, sem repetir o primeiro parágrafo.
- **`normative_basis`:** regra estrita de veracidade literal: preencha sempre que o dossiê/fonte trouxer o dispositivo exato; omita apenas quando a questão não tiver base normativa literal no material ingerido.
- **Faixas-alvo de extensão do `comentario` montado:**
  - `certo_errado`: **300 a 500 caracteres** (validador aceita `280` a `560`).
  - `multipla_escolha`: **450 a 850 caracteres** para 4 ou 5 alternativas (validador aceita `430` a `960`).

## Tom de Voz e Fluidez Didática

1. **Voz de professor direto (sem tom de acórdão ou bula):** escreva como um mentor experiente explicando a matéria logo após o aluno resolver a questão. Seja claro, natural e didático, falando direto com "você" quando ajudar, sem clichês motivacionais nem frieza jurídica.
2. **Tradução imediata do termo técnico:** sempre que usar uma expressão típica de banca (ex.: *dilação probatória*, *efeito ex tunc*, *preclusão*, *competência delegável*), explique logo em seguida, em linguagem simples e entre parênteses ou na mesma frase, o que aquilo significa na prática.
3. **Costura orgânica entre `verdict`, `legal_anchor` e `trap_alert`:** conecte os parágrafos com transições naturais (*"Na prática..."*, *"Isso acontece porque..."*, *"O cuidado aqui é..."*) para que o comentário montado flua como um raciocínio único, e não como três frases soltas coladas.
4. **Aberturas variadas e diretas em `distractors_note`:** nos bullets das alternativas incorretas (`• **A:** ...`), proíba repetir a muleta mecânica *"erra ao..."* ou *"incorreta pois..."* no início de cada linha. Vá direto ao ponto específico que invalida aquela opção.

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

- **Valores monetários no padrão de prova (`R$ 5.000,00`):** escreva valores monetários normalmente no formato oficial de banca (`R$ 5.000,00`, `US$ 100,00`), sem precisar escrever por extenso. O parser do aplicativo ignora indicadores monetários e preserva `$...$` apenas para fórmulas KaTeX.
- **`ponto_chave` em texto simples (sem Markdown):** proibido usar marcações Markdown (`**`, `*`, `_`, `` ` ``) dentro de `content_payload.ponto_chave`, pois esse campo é exibido como texto plano na linha `"Macete: ..."` e imprimiria asteriscos literais na tela.

Use até duas frases por bloco, uma ideia por bloco, até dois termos em caixa alta e listas com `•` ou `1.`. Escreva sem travessões.

Aplique o [Filtro Anti-IA](../../docs/BRAND_AND_VOICE.md#6-filtro-anti-ia-fala-de-gente-vs-fala-de-robô) ao comentário e ao macete. Use termos da matéria e explique a pegadinha com a precisão de uma banca.

## Contraste de Estilo e Exemplos Calibrados

### Contraste rápido de tom
- **Evitar (tom duro e mecânico):**
  - `verdict`: `"O mandado de segurança exige **prova pré-constituída** e observância do prazo decadencial de 120 dias."`
  - `distractors_note`: `"• **A:** erra ao admitir oitiva de testemunhas.\n• **B:** erra ao fixar prazo de 180 dias."`
- **Preferir (tom de professor claro e fluido):**
  - `verdict`: `"Para impetrar **mandado de segurança**, você precisa de **prova pré-constituída** e deve respeitar o prazo de **120 dias**."`
  - `distractors_note`: `"• **A:** Não cabe ouvir testemunhas no MS; toda prova deve ser documental desde o início.\n• **B:** O prazo é de 120 dias (não 180) e o rito não comporta perícia técnica."`

### Exemplo 1: `certo_errado` (Direito Administrativo)
```json
{
  "commentary": {
    "verdict": "Estatais exploradoras de atividade econômica respondem de forma **subjetiva**, e o regresso contra o agente exige **dolo ou culpa**.",
    "legal_anchor": "A responsabilidade objetiva do art. 37, § 6º, da CF alcança apenas as estatais prestadoras de serviço público. Quem atua explorando atividade econômica segue a regra privada comum, na qual a vítima precisa provar culpa ou dolo da empresa.",
    "trap_alert": "A banca mistura os dois regimes e ainda tenta limitar a ação regressiva apenas ao dolo, apagando a culpa em sentido estrito."
  },
  "ponto_chave": "Estatal econômica responde subjetivamente; regresso contra o agente vale para dolo ou culpa."
}
```

### Exemplo 2: `multipla_escolha` (Direito Constitucional, 5 alternativas, gabarito `C`)
```json
{
  "commentary": {
    "verdict": "Para impetrar **mandado de segurança**, você precisa de **prova pré-constituída** e deve respeitar o prazo de **120 dias**.",
    "legal_anchor": "Como esse remédio protege direito líquido e certo (art. 5º, **LXIX**, da CF), o rito é sumário e não admite **dilação probatória** (não cabe pedir perícia nem ouvir testemunhas no processo). A demonstração do direito precisa vir pronta nos documentos iniciais.",
    "trap_alert": "O enunciado tenta confundir você ao juntar documentos suficientes com um pedido descabido de prova testemunhal.",
    "distractors_note": "• **A:** Não cabe ouvir testemunhas no MS; toda prova deve ser documental desde o início.\n• **B:** O prazo é de 120 dias (não 180) e o rito não comporta perícia técnica.\n• **D:** Por ser decadencial, o prazo de 120 dias não se suspende nem se interrompe.\n• **E:** Não é preciso esgotar a via administrativa antes de acionar o Judiciário."
  },
  "ponto_chave": "Mandado de segurança: 120 dias (decadencial), prova documental de cara e zero testemunha ou perícia."
}
```

### Exemplo 3: `multipla_escolha` (Língua Portuguesa, 5 alternativas, gabarito `D`)
```json
{
  "commentary": {
    "verdict": "Não ocorre **crase** antes de verbos no infinitivo, pois verbos não admitem artigo definido feminino.",
    "legal_anchor": "A crase é a fusão da preposição **a** com o artigo feminino **a(s)** (ou com o **a** inicial de pronomes demonstrativos). Como verbos nunca vêm acompanhados de artigo, o **a** que antecede infinitivos funciona apenas como preposição simples.",
    "trap_alert": "A banca coloca um verbo transitivo que exige preposição (como começar ou passar) para induzir você a colocar o acento grave.",
    "distractors_note": "• **A:** Pronomes pessoais retos (ela, nós) repelem artigo definido, inviabilizando a fusão.\n• **B:** Palavras masculinas no singular não aceitam artigo feminino, mesmo havendo preposição.\n• **C:** Termos no plural precedidos de **a** no singular indicam preposição isolada, sem artigo.\n• **E:** Pronomes indefinidos (toda, qualquer) dispensam artigo definido antes de si."
  },
  "ponto_chave": "Antes de verbo, palavra masculina e pronome indefinido, o 'a' é só preposição: zero crase."
}
```
