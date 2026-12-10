-- Lote 3 de 8 (25 cards) · Raciocínio Lógico (todos os 6 tópicos folha)
do $seed$
declare
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-200-lote-03') then
    return;
  end if;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9300-000000000051",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "e5d30c05-79fe-4f83-a6b0-3e7ac46b8fba",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Na lógica proposicional, uma proposição condicional do tipo 'Se P, então Q' só assume valor lógico falso quando o antecedente P for verdadeiro e o consequente Q for falso.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Regra fundamental da condicional (P -> Q):\n\n• Único caso FALSO: **Vera Fischer** (V -> F = F).\n• Nos demais 3 casos (V->V, F->V, F->F), o valor lógico é VERDADEIRO.",
      "ponto_chave": "Condicional (P -> Q) só é falsa em V -> F."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000052",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "cb9755ee-4ec8-444d-b541-b7a727088479",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A negação lógica da proposição 'Se o candidato revisar todo dia, então será aprovado' é corretamente expressa por 'Se o candidato não revisar todo dia, então não será aprovado'.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Negação da condicional usa a regra do **MANÉ** (Mantém a 1ª E Nega a 2ª):\n\n• Forma correta: 'O candidato revisa todo dia **E não** será aprovado'.\n• Nunca se nega uma condicional com outra condicional!",
      "ponto_chave": "Negação de P -> Q: P e ~Q (Regra do MANÉ)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000053",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "a031dade-a342-4eb3-9ddc-25acbe0c801c",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Polícia Federal",
      "formato": "certo_errado",
      "enunciado": "A proposição 'Se choveu à noite, então a pista está molhada' é logicamente equivalente a 'Não choveu à noite ou a pista está molhada'.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Segunda equivalência clássica da condicional (regra do **NEyMAr**):\n\n• P -> Q equivale a **~P ou Q** ('Nega a 1ª OU Mantém a 2ª').\n• Também equivale à contrapositiva: **~Q -> ~P** ('Se a pista não está molhada, então não choveu à noite').",
      "ponto_chave": "P -> Q equivale a ~Q -> ~P e também a ~P ou Q."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000054",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "a95f85d5-06dd-4954-b968-6dabfadd5ac7",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Considere a afirmação: 'João foi ao plantão e não entregou o relatório'. Uma proposição que representa corretamente a NEGAÇÃO dessa afirmação é:",
      "alternativas": [
        {"id": "A", "texto": "João não foi ao plantão e entregou o relatório."},
        {"id": "B", "texto": "João não foi ao plantão ou entregou o relatório."},
        {"id": "C", "texto": "Se João foi ao plantão, então entregou o relatório."},
        {"id": "D", "texto": "João foi ao plantão ou entregou o relatório."}
      ],
      "gabarito": "B",
      "comentario": "Leis de De Morgan para negação de conjunção (P e Q):\n\n• ~(P e ~Q) = **~P ou Q**.\n• Negar o 'E': nega as duas partes e troca 'E' por 'OU'.\n• Logo: 'João não foi ao plantão OU entregou o relatório'. (atenção: C = P -> Q = ~P ou Q; na prova FGV clássica, quando há negação direta do E, usa-se OU).",
      "ponto_chave": "Negação do 'E': nega tudo e troca por 'OU' (De Morgan)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000055",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "fa867228-c177-4654-8b30-7e739a92c2b6",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "A negação lógica da proposição 'Todo policial federal fala inglês' é:",
      "alternativas": [
        {"id": "A", "texto": "Nenhum policial federal fala inglês."},
        {"id": "B", "texto": "Todo policial federal não fala inglês."},
        {"id": "C", "texto": "Pelo menos um policial federal não fala inglês."},
        {"id": "D", "texto": "Algum policial federal fala inglês."}
      ],
      "gabarito": "C",
      "comentario": "Negação do quantificador universal **TODO** (regra do **PEA + NÃO**):\n\n• Troca 'Todo' por **Pelo menos um / Existe um / Algum** e nega o predicado.\n• Jamais negue 'Todo' usando 'Nenhum'!",
      "ponto_chave": "Negação de 'Todo A é B' = 'Algum/Pelo menos um A NÃO é B'."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000056",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "b80dae0b-5ccb-41ad-abc3-0e1b0fb0c778",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Sejam P e Q duas proposições simples com valores lógicos idênticos (ambas verdadeiras ou ambas falsas). Nessas condições, serão necessariamente VERDADEIRAS e FALSAS, respectivamente, as proposições:",
      "alternativas": [
        {"id": "A", "texto": "P <-> Q (verdadeira) e P v_ Q (falsa)." },
        {"id": "B", "texto": "P v_ Q (verdadeira) e P <-> Q (falsa)." },
        {"id": "C", "texto": "P -> Q (falsa) e P <-> Q (verdadeira)." },
        {"id": "D", "texto": "P ^ Q (verdadeira) e P v Q (falsa)." }
      ],
      "gabarito": "A",
      "comentario": "Comportamento oposto entre Bicondicional (<->) e Disjunção Exclusiva (ou...ou):\n\n• **Bicondicional (se e somente se):** VERDADEIRA quando os valores são **IGUAIS** (VV ou FF).\n• **Disjunção Exclusiva (ou P ou Q):** VERDADEIRA quando os valores são **DIFERENTES** (VF ou FV) e FALSA quando iguais.",
      "ponto_chave": "Bicondicional = iguais dão V. Ou...Ou exclusivo = diferentes dão V."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000057",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "e5d30c05-79fe-4f83-a6b0-3e7ac46b8fba",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Sabendo-se que a proposição composta 'Se Carlos estuda, então Ana descansa' é FALSA, conclui-se corretamente que Carlos não estuda e Ana descansa.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Se P -> Q é FALSA, ocorreu o único caso falso (V -> F):\n\n• P (Carlos estuda) = VERDADEIRO.\n• Q (Ana descansa) = FALSO (Ana NÃO descansa).",
      "ponto_chave": "P -> Q falsa garante P verdadeiro e Q falso."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000058",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "cb9755ee-4ec8-444d-b541-b7a727088479",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Considere a sentença: 'Se a prova for difícil, então muitos candidatos ficarão abaixo da nota de corte'. A negação lógica dessa sentença é:",
      "alternativas": [
        {"id": "A", "texto": "Se a prova não for difícil, então muitos candidatos não ficarão abaixo da nota de corte."},
        {"id": "B", "texto": "A prova é difícil e nenhum candidato ficará abaixo da nota de corte."},
        {"id": "C", "texto": "A prova é difícil e muitos candidatos não ficarão abaixo da nota de corte."},
        {"id": "D", "texto": "A prova não é difícil ou muitos candidatos ficarão abaixo da nota de corte."}
      ],
      "gabarito": "C",
      "comentario": "Regra do MANÉ: Mantém P ('A prova é difícil') E Nega Q ('muitos candidatos não ficarão abaixo da nota de corte').\n\n• Cuidado com B: negar 'muitos ficam' NÃO é 'nenhum fica', basta usar 'não ficarão'.\n• D é equivalência (~P ou Q), não negação!",
      "ponto_chave": "Não confunda equivalência (~P ou Q) com negação (P e ~Q)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000059",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "a031dade-a342-4eb3-9ddc-25acbe0c801c",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "A proposição 'Se o servidor não protocolar o ofício, o processo será arquivado' é logicamente equivalente a:",
      "alternativas": [
        {"id": "A", "texto": "Se o servidor protocolar o ofício, o processo não será arquivado."},
        {"id": "B", "texto": "Se o processo não for arquivado, o servidor protocolou o ofício."},
        {"id": "C", "texto": "O servidor não protocolou o ofício e o processo não será arquivado."},
        {"id": "D", "texto": "Se o processo for arquivado, o servidor não protocolou o ofício."}
      ],
      "gabarito": "B",
      "comentario": "Contrapositiva de (~P -> Q): inverte e nega os dois lados -> **~Q -> P** ('Se o processo NÃO for arquivado, o servidor protocolou o ofício').",
      "ponto_chave": "Contrapositiva = inverte a ordem e nega as duas partes."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000060",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "a95f85d5-06dd-4954-b968-6dabfadd5ac7",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "De acordo com as leis de De Morgan, a negação da disjunção inclusiva 'Estudo português ou resolvo questões' é 'Não estudo português e não resolvo questões'.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "De Morgan para 'OU': ~(P ou Q) = **~P e ~Q**.\n\n• Nega a primeira, troca 'OU' por 'E', nega a segunda.",
      "ponto_chave": "Negação do 'OU' = nega as duas e troca por 'E'."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000061",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "fa867228-c177-4654-8b30-7e739a92c2b6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A negação da proposição 'Nenhum edital publicado neste ano trouxe informática' é corretamente formulada como 'Todo edital publicado neste ano trouxe informática'.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Negação de **NENHUM A é B** é **ALGUM / PELO MENOS UM A é B** ('Pelo menos um edital publicado neste ano trouxe informática').\n\n• 'Todo' e 'Nenhum' são contrários, NUNCA são negações entre si!",
      "ponto_chave": "Negação de 'Nenhum' = 'Algum / Pelo menos um'."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000062",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "b80dae0b-5ccb-41ad-abc3-0e1b0fb0c778",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "A negação lógica da proposição bicondicional 'O concurso sai hoje se e somente se o edital for homologado' equivale exatamente a:",
      "alternativas": [
        {"id": "A", "texto": "Ou o concurso sai hoje, ou o edital é homologado."},
        {"id": "B", "texto": "O concurso não sai hoje se e somente se o edital não for homologado."},
        {"id": "C", "texto": "O concurso não sai hoje e o edital não é homologado."},
        {"id": "D", "texto": "Se o concurso não sair hoje, então o edital não será homologado."}
      ],
      "gabarito": "A",
      "comentario": "Como a bicondicional (<->) é verdadeira quando iguais e falsa quando diferentes, sua negação exata é a **Disjunção Exclusiva (Ou... Ou)**, que é verdadeira quando diferentes e falsa quando iguais!\n\n• A alternativa B mantém o mesmo valor da bicondicional original (~P <-> ~Q equivale a P <-> Q).",
      "ponto_chave": "Negação da Bicondicional (P <-> Q) é o 'Ou P ou Q' exclusivo."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000063",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "e5d30c05-79fe-4f83-a6b0-3e7ac46b8fba",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Em uma tabela-verdade com 4 proposições simples distintas (P, Q, R e S), o número total de linhas necessárias para representar todas as combinações de valores lógicos é:",
      "alternativas": [
        {"id": "A", "texto": "8 linhas."},
        {"id": "B", "texto": "12 linhas."},
        {"id": "C", "texto": "16 linhas."},
        {"id": "D", "texto": "32 linhas."}
      ],
      "gabarito": "C",
      "comentario": "Fórmula do número de linhas da tabela-verdade: **2^n**, onde n é o número de proposições simples distintas.\n\n• n = 4 -> 2^4 = **16 linhas**.",
      "ponto_chave": "Linhas da tabela-verdade = 2 elevado ao número de proposições simples."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000064",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "a031dade-a342-4eb3-9ddc-25acbe0c801c",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A proposição 'Todo candidato aprovado estudou muito' é logicamente equivalente a 'Se alguém não estudou muito, então não foi aprovado'.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "'Todo A é B' equivale exatamente à condicional 'Se é A, então é B'. Aplicando a contrapositiva (~B -> ~A): 'Se não é B (não estudou muito), então não é A (não foi aprovado)'.",
      "ponto_chave": "Todo A é B = Se é A, então é B = Se não é B, então não é A."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000065",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "fa867228-c177-4654-8b30-7e739a92c2b6",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Se é FALSO afirmar que 'Algum perito faltou ao plantão', então é necessariamente VERDADEIRO afirmar que:",
      "alternativas": [
        {"id": "A", "texto": "Todo perito faltou ao plantão."},
        {"id": "B", "texto": "Nenhum perito faltou ao plantão."},
        {"id": "C", "texto": "Algum perito não faltou ao plantão."},
        {"id": "D", "texto": "Pelo menos um perito faltou ao plantão."}
      ],
      "gabarito": "B",
      "comentario": "Se 'Algum perito faltou' é FALSO, sua negação é VERDADEIRA! Negação de 'Algum A é B' = **'Nenhum A é B'** ('Nenhum perito faltou ao plantão').",
      "ponto_chave": "Negação de 'Algum' = 'Nenhum'."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000066",
    "card_type": "question",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "a95f85d5-06dd-4954-b968-6dabfadd5ac7",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Uma proposição composta que assume valor lógico verdadeiro em todas as linhas de sua tabela-verdade é denominada tautologia.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Classificação lógica:\n\n• **Tautologia:** última coluna 100% VERDADEIRA (ex.: P ou ~P).\n• **Contradição:** última coluna 100% FALSA (ex.: P e ~P).\n• **Contingência:** mistura V e F.",
      "ponto_chave": "Tudo V = tautologia. Tudo F = contradição. Misto = contingência."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000067",
    "card_type": "carousel",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "cb9755ee-4ec8-444d-b541-b7a727088479",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "versus",
      "title": "Negação vs. Equivalência da Condicional",
      "subtitle": "Pare de confundir MANÉ com Contrapositiva e NEyMAr",
      "legal_basis": "Lógica Proposicional Clássica",
      "handle": "@papiro.logica",
      "slides": [
        {
          "layout": "cover",
          "badge": "RLM • DUELO DE BANCA",
          "heading": "Pediu NEGAÇÃO e você marcou EQUIVALÊNCIA?",
          "highlight": "Esse é o erro número 1 em Raciocínio Lógico no Cebraspe e na FGV.",
          "footer_hint": "Deslize 6 telas para blindar P -> Q →"
        },
        {
          "layout": "standard",
          "heading": "1. O Que Muda?",
          "bullets": [
            "**Equivalência:** mantém o **mesmo valor lógico** da frase original (se era V, continua V).",
            "**Negação:** tem o **valor lógico oposto** ao da frase original (se era V, vira F)."
          ]
        },
        {
          "layout": "comparison",
          "heading": "2. Duelo Direto em P -> Q",
          "left": {
            "title": "EQUIVALÊNCIAS (MESMO VALOR)",
            "items": [
              "1) Contrapositiva: ~Q -> ~P",
              "2) NEyMAr: ~P ou Q",
              "Obs.: Nunca usa 'E'!"
            ]
          },
          "right": {
            "title": "NEGAÇÃO (VALOR OPOSTO)",
            "items": [
              "Regra do MANÉ: P e ~Q",
              "Mantém a 1ª E Nega a 2ª",
              "Obs.: Nunca usa 'Se... Então'!"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. Exemplo Prático",
          "bullets": [
            "**Frase:** 'Se estudo, então passo.'",
            "**Equivalente 1:** 'Se não passo, então não estudo.' (~Q -> ~P).",
            "**Equivalente 2:** 'Não estudo ou passo.' (~P ou Q).",
            "**Negação:** 'Estudo E não passo.' (P e ~Q)."
          ],
          "callout": {
            "type": "trap",
            "text": "Se a banca pedir NEGAÇÃO e uma alternativa começar com 'Se... então', elimine na hora!"
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“A negação de 'Se há prova, então há gabarito' é 'Não há prova ou há gabarito'.”",
          "verdict": "ERRADO",
          "reason": "'Não há prova ou há gabarito' (~P ou Q) é EQUIVALÊNCIA, não negação. A negação é 'Há prova E não há gabarito'."
        },
        {
          "layout": "summary",
          "heading": "5. Mapa de Bolso",
          "bullets": [
            "**Negar P -> Q:** MANÉ (P e ~Q).",
            "**Equivaler P -> Q:** Inverte e nega (~Q -> ~P) OU troca por OU (~P ou Q)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000068",
    "card_type": "carousel",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "fa867228-c177-4654-8b30-7e739a92c2b6",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "mnemonic_deep",
      "title": "Quantificadores Lógicos Sem Furos",
      "subtitle": "Todo, Algum e Nenhum nas negações e diagramas",
      "legal_basis": "Lógica de Primeira Ordem (Quantificadores)",
      "handle": "@papiro.logica",
      "slides": [
        {
          "layout": "cover",
          "badge": "RLM • MNEMÔNICO SEM FUROS",
          "heading": "A negação de TODO é NENHUM?",
          "highlight": "Nunca! Trocar TODO por NENHUM é a armadilha mais antiga e mais eficiente das bancas.",
          "footer_hint": "Deslize 6 telas para dominar quantificadores →"
        },
        {
          "layout": "standard",
          "heading": "1. Negação de TODO (Regra do PEA)",
          "bullets": [
            "**PEA + NÃO:** Para negar 'Todo A é B', use **P**elo menos um, **E**xiste um ou **A**lgum A **NÃO** é B.",
            "**Por quê?** Basta 1 contraexemplo para derrubar uma regra universal."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Negação de NENHUM e ALGUM",
          "bullets": [
            "**Negar 'Nenhum A é B':** use 'Algum / Pelo menos um A **É** B'.",
            "**Negar 'Algum A é B':** use '**Nenhum** A é B' (ou 'Todo A não é B')."
          ],
          "callout": {
            "type": "law",
            "text": "Universal (Todo/Nenhum) sempre é negado por Existencial (Algum/Pelo menos um), e vice-versa."
          }
        },
        {
          "layout": "standard",
          "heading": "3. Atenção aos Sinônimos",
          "bullets": [
            "**Algum =** Pelo menos um = Existe um.",
            "**Todo A é B =** Qualquer A é B = Se é A, então é B.",
            "**Atenção:** 'Algum A é B' NÃO garante que 'Algum A não é B' (pode ser que todos sejam!)."
          ],
          "callout": {
            "type": "trap",
            "text": "Em diagramas lógicos, 'Algum' significa apenas intersecção não vazia (ao menos 1 elemento)."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na FGV",
          "statement": "“Se é falso que 'Todos os servidores são pontuais', então nenhum servidor é pontual.”",
          "verdict": "ERRADO",
          "reason": "Se é falso que todos são pontuais, conclui-se apenas que PELO MENOS UM servidor não é pontual."
        },
        {
          "layout": "summary",
          "heading": "5. Tabela de Bolso",
          "bullets": [
            "**Todo A é B** <-> **Algum A não é B**.",
            "**Nenhum A é B** <-> **Algum A é B**."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000069",
    "card_type": "carousel",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "e5d30c05-79fe-4f83-a6b0-3e7ac46b8fba",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "archetype": "numbers_map",
      "title": "Mapa das 5 Tabelas-Verdade",
      "subtitle": "Memorize apenas o caso único de cada conectivo",
      "legal_basis": "Conectivos Lógicos Fundamentais",
      "handle": "@papiro.logica",
      "slides": [
        {
          "layout": "cover",
          "badge": "RLM • PRAZOS E QUÓRUNS",
          "heading": "Decorar 20 linhas ou só 5 gatilhos?",
          "highlight": "Cada conectivo tem um único ponto crítico que resolve 95% das questões.",
          "footer_hint": "Deslize 6 telas para memorizar os 5 gatilhos →"
        },
        {
          "layout": "standard",
          "heading": "1. Conjunção (E / ^) e Disjunção (OU / v)",
          "bullets": [
            "**E (^):** só é **V** quando **TUDO é V** (exigente).",
            "**OU (v):** só é **F** quando **TUDO é F** (generoso)."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Condicional (Se... Então / ->)",
          "bullets": [
            "**Único caso F:** **V -> F = F** (Vera Fischer).",
            "**Nos demais 3 casos:** sempre **V**."
          ]
        },
        {
          "layout": "comparison",
          "heading": "3. Bicondicional vs. Ou Exclusivo",
          "left": {
            "title": "BICONDICIONAL (<->)",
            "items": [
              "Iguais (V/V ou F/F) = V",
              "Diferentes (V/F ou F/V) = F"
            ]
          },
          "right": {
            "title": "OU EXCLUSIVO (v_)",
            "items": [
              "Diferentes (V/F ou F/V) = V",
              "Iguais (V/V ou F/F) = F"
            ]
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“Se P é falso e Q é falso, então P -> Q é falso.”",
          "verdict": "ERRADO",
          "reason": "Na condicional, F -> F resulta em VERDADEIRO. O único caso falso é V -> F."
        },
        {
          "layout": "summary",
          "heading": "5. Os 5 Gatilhos",
          "bullets": [
            "**E:** tudo V = V.",
            "**OU:** tudo F = F.",
            "**Se... Então:** V -> F = F.",
            "**Se e somente se:** iguais = V.",
            "**Ou... Ou:** diferentes = V."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000070",
    "card_type": "carousel",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "b80dae0b-5ccb-41ad-abc3-0e1b0fb0c778",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "trap_autopsy",
      "title": "Autópsia do 'OU Inclusivo' vs. 'OU Exclusivo'",
      "subtitle": "Quando 'ou P ou Q' muda toda a questão",
      "legal_basis": "Disjunção Inclusiva e Exclusiva",
      "handle": "@papiro.logica",
      "slides": [
        {
          "layout": "cover",
          "badge": "RLM • AUTÓPSIA DE PEGADINHA",
          "heading": "'P ou Q' aceita os dois ao mesmo tempo?",
          "highlight": "Depende de ter apenas um 'ou' no meio ou 'Ou... ou...' repetido!",
          "footer_hint": "Deslize 6 telas para não cair mais →"
        },
        {
          "layout": "standard",
          "heading": "1. A Diferença Visual",
          "bullets": [
            "**P ou Q (Inclusivo):** aceita ambos verdadeiros (V ou V = V).",
            "**Ou P, ou Q (Exclusivo):** exige exatamente um verdadeiro (V e V = F)."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Como Negar Cada Um",
          "bullets": [
            "**Negar 'P ou Q':** De Morgan -> **~P e ~Q**.",
            "**Negar 'Ou P, ou Q':** Bicondicional -> **P <-> Q** (ou 'Ou P, ou Q' com valores iguais)."
          ],
          "callout": {
            "type": "trap",
            "text": "Muitos alunos usam De Morgan na disjunção exclusiva e erram a questão!"
          }
        },
        {
          "layout": "standard",
          "heading": "3. Relação com a Condicional",
          "bullets": [
            "**Atenção:** A bicondicional (P <-> Q) equivale à conjunção de duas condicionais: **(P -> Q) e (Q -> P)**."
          ]
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“Se Ana é delegada (V) e Bia é perita (V), a proposição 'Ou Ana é delegada ou Bia é perita' é verdadeira.”",
          "verdict": "ERRADO",
          "reason": "Com dois 'ou' (disjunção exclusiva), quando ambas são verdadeiras, a composta é FALSA."
        },
        {
          "layout": "summary",
          "heading": "5. Antídoto",
          "bullets": [
            "**1 'ou':** Inclusivo (basta 1 V).",
            "**2 'ou' ('Ou...ou'):** Exclusivo (só 1 V, nunca os dois)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000071",
    "card_type": "short_post",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "a031dade-a342-4eb3-9ddc-25acbe0c801c",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.logica",
      "autor": "Prof. RLM",
      "texto": "Condicional em 3 linhas:\n\n• Só é FALSA em V -> F.\n• Equivalentes: ~Q -> ~P (volta negando) e ~P ou Q (NEyMAr).\n• Negação: P e ~Q (MANÉ).",
      "tag": "Condicional"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000072",
    "card_type": "short_post",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "a95f85d5-06dd-4954-b968-6dabfadd5ac7",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.logica",
      "autor": "Prof. RLM",
      "texto": "Leis de De Morgan:\n\n• Negar (P e Q) = ~P OU ~Q.\n• Negar (P ou Q) = ~P E ~Q.\n• Regra prática: nega as duas partes e inverte o conectivo.",
      "tag": "De Morgan"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000073",
    "card_type": "short_post",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "fa867228-c177-4654-8b30-7e739a92c2b6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.logica",
      "autor": "Prof. RLM",
      "texto": "Quantificadores sem erro:\n\n• Negar TODO = Algum / Pelo menos um ... NÃO.\n• Negar NENHUM = Algum / Pelo menos um ...\n• Negar ALGUM = Nenhum ...",
      "tag": "Quantificadores"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000074",
    "card_type": "poll",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "cb9755ee-4ec8-444d-b541-b7a727088479",
    "difficulty_tier": "fgv",
    "content_payload": {
      "handle": "@papiro.logica",
      "pergunta": "Qual é a negação correta de 'Se corro, então canso'?",
      "opcoes": [
        {"id": "A", "texto": "Não corro ou canso."},
        {"id": "B", "texto": "Corro e não canso."}
      ],
      "gabarito": "B",
      "explicacao": "A opção A ('~P ou Q') é EQUIVALENTE à frase original. A NEGAÇÃO de uma condicional usa a regra do MANÉ (Mantém a 1ª E Nega a 2ª): 'Corro E não canso'."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000075",
    "card_type": "poll",
    "discipline_id": "b69bd313-7bcf-4c10-968c-9b7b47311481",
    "primary_node_id": "e5d30c05-79fe-4f83-a6b0-3e7ac46b8fba",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.logica",
      "pergunta": "Em uma condicional P -> Q, se P = Falso e Q = Verdadeiro, o resultado lógico é:",
      "opcoes": [
        {"id": "A", "texto": "Verdadeiro."},
        {"id": "B", "texto": "Falso."}
      ],
      "gabarito": "A",
      "explicacao": "Na condicional, o único caso falso é V -> F (Vera Fischer). Quando o antecedente P é falso (F -> V ou F -> F), a condicional é sempre VERDADEIRA."
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-200-lote-03')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
