-- Lote 1 de 8 (25 cards) · Plano Mestre de 200 Conteúdos do Papiragram
-- Escopo: Reforço dos 3 tópicos sub-populados (Excludentes de Ilicitude, Inquérito Policial, Prisões e Flagrante)
-- Distribuição: 16 question (8 certo_errado, 8 multipla_escolha), 4 carousel (6 telas cada), 2 short_post, 2 poll, 1 photo_post.
-- Execute no Supabase SQL Editor (idempotente via ai_batch_id e on conflict do nothing).

do $seed$
declare
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-200-lote-01') then
    raise notice 'Lote papiragram-200-lote-01 já existe em feed_cards. Nenhuma alteração aplicada.';
    return;
  end if;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9300-000000000001",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Nos termos do Código Penal, não há crime quando o agente pratica o fato em estado de necessidade, em legítima defesa, em estrito cumprimento de dever legal ou no exercício regular de direito; contudo, o agente responderá pelo excesso doloso ou culposo em qualquer dessas hipóteses.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "Redação literal do art. 23, caput e parágrafo único, do Código Penal.\n\n• Excludentes legais: estado de necessidade, legítima defesa, estrito cumprimento de dever legal e exercício regular de direito.\n• Excesso: o agente responde tanto pelo excesso DOLOSO quanto pelo CULPOSO.",
      "ponto_chave": "Art. 23 do CP: 4 excludentes; excesso é punível a título de dolo ou culpa."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000002",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "O bombeiro militar em serviço, embora tenha o dever legal de enfrentar o perigo, pode alegar estado de necessidade caso opte por não ingressar em imóvel em chamas para preservar a própria integridade física.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "E",
      "comentario": "Art. 24, § 1º, do Código Penal: NÃO pode alegar estado de necessidade quem tinha o DEVER LEGAL de enfrentar o perigo.\n\n• Atenção à diferença: na legítima defesa não existe essa vedação.",
      "ponto_chave": "Quem tem DEVER LEGAL de enfrentar o perigo não alega estado de necessidade."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000003",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "certo_errado",
      "enunciado": "Observados os requisitos da legítima defesa, considera-se também em legítima defesa o agente de segurança pública que repele agressão ou risco de agressão a vítima mantida refém durante a prática de crimes.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "Art. 25, parágrafo único, do Código Penal (incluído pelo Pacote Anticrime).\n\n• Exige os requisitos do caput: agressão injusta, atual ou iminente, e uso moderado dos meios necessários.\n• Aplica-se ao agente de segurança pública na proteção de refém.",
      "ponto_chave": "Art. 25, parágrafo único: legítima defesa protege vítima mantida refém."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000004",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Durante uma caminhada, Carlos presencia um desconhecido furtando a bicicleta de uma criança e, imediatamente, imobiliza o autor até a chegada da polícia. Ao contrário de um policial militar em patrulhamento que efetua a mesma captura, a conduta de Carlos está amparada pelo:",
      "alternativas": [
        { "id": "A", "texto": "estrito cumprimento de dever legal, pois a lei impõe a todos o dever de prender." },
        { "id": "B", "texto": "exercício regular de direito, pois a captura em flagrante pelo particular é faculdade prevista no CPP." },
        { "id": "C", "texto": "estado de necessidade defensivo, diante do perigo atual ao patrimônio alheio." },
        { "id": "D", "texto": "princípio da insignificância, que exclui a tipicidade material da contenção física." }
      ],
      "gabarito": "B",
      "comentario": "Art. 301 do CPP:\n\n• Particular ('qualquer do povo'): PODE prender quem quer que seja encontrado em flagrante delito -> EXERCÍCIO REGULAR DE DIREITO.\n• Autoridade policial e seus agentes: DEVEM prender -> ESTRITO CUMPRIMENTO DE DEVER LEGAL.",
      "ponto_chave": "Flagrante por particular = exercício regular de direito; por policial = dever legal."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000005",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "No que diz respeito à ponderação de bens jurídicos no estado de necessidade, o Código Penal brasileiro adotou a teoria unitária. Com base nessa teoria, ocorre exclusão da ilicitude quando o bem sacrificado:",
      "alternativas": [
        { "id": "A", "texto": "for exclusivamente de valor inferior ao bem salvo, gerando apenas redução de pena se for de igual valor." },
        { "id": "B", "texto": "for de valor igual ou inferior ao bem protegido, desde que o sacrifício não fosse razoavelmente exigível." },
        { "id": "C", "texto": "pertencer ao causador culposo do perigo, ainda que de valor superior ao bem salvo." },
        { "id": "D", "texto": "tiver natureza estritamente patrimonial, vedada a invocação de estado de necessidade contra pessoas." }
      ],
      "gabarito": "B",
      "comentario": "O Código Penal adotou a TEORIA UNITÁRIA no art. 24:\n\n• Bem salvo de valor SUPERIOR ou IGUAL ao sacrificado: exclui a ilicitude.\n• Bem salvo de valor INFERIOR ao sacrificado (quando razoável exigir o sacrifício): NÃO exclui a ilicitude, apenas reduz a pena de 1/3 a 2/3 (art. 24, § 2º).",
      "ponto_chave": "Teoria Unitária (CP): bem igual ou inferior sacrificado = sem crime; se superior sacrificado = reduz pena."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000006",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "João, acreditando por erro plenamente justificado pelas circunstâncias que Pedro iria sacar uma arma contra si, antecipa-se e o atinge com um golpe, verificando depois que Pedro pegava apenas um celular. Na hipótese descrita, configura-se:",
      "alternativas": [
        { "id": "A", "texto": "legítima defesa sucessiva, com exclusão da ilicitude." },
        { "id": "B", "texto": "legítima defesa real, pois houve agressão iminente objetiva." },
        { "id": "C", "texto": "descriminante putativa, isentando o agente de pena por erro inevitável (culpabilidade)." },
        { "id": "D", "texto": "excesso doloso, respondendo João por lesão corporal qualificada." }
      ],
      "gabarito": "C",
      "comentario": "Art. 20, § 1º, do Código Penal (descriminante putativa por erro de tipo permissivo):\n\n• Não havia agressão real, logo não há legítima defesa real (que exclui ilicitude).\n• Se o erro era inevitável/justificado: isenção de pena.\n• Se evitável: responde por crime culposo, se previsto em lei.",
      "ponto_chave": "Legítima defesa putativa inevitável = isenta de pena (art. 20, § 1º, CP)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000007",
    "card_type": "carousel",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "versus",
      "title": "Estado de Necessidade vs. Legítima Defesa",
      "subtitle": "Como nunca mais trocar as duas excludentes na prova",
      "legal_basis": "Arts. 24 e 25 do Código Penal",
      "handle": "@papiro.penal",
      "slides": [
        {
          "layout": "cover",
          "badge": "DIREITO PENAL • DUELO DE BANCA",
          "heading": "Conflito de interesses ou reação contra agressor?",
          "highlight": "As bancas misturam perigo atual com agressão injusta para derrubar na primeira leitura.",
          "footer_hint": "Deslize 6 telas para dominar sem furos →"
        },
        {
          "layout": "standard",
          "heading": "1. A Origem da Situação",
          "bullets": [
            "**Estado de Necessidade (Art. 24):** nasce de um **perigo atual** (evento da natureza, animal ou ato humano sem agressão dirigida).",
            "**Legítima Defesa (Art. 25):** nasce de uma **agressão injusta**, atual ou iminente, praticada por pessoa humana."
          ],
          "callout": {
            "type": "law",
            "text": "Ataque de animal sem comando humano = estado de necessidade. Animal usado como arma por alguém = legítima defesa."
          }
        },
        {
          "layout": "comparison",
          "heading": "2. Duelo Direto de Requisitos",
          "left": {
            "title": "ESTADO DE NECESSIDADE",
            "items": [
              "Gatilho: Perigo ATUAL",
              "Alvo: Pode atingir terceiro inocente",
              "Dever legal: Veda alegação",
              "Comodidade: Exige que não haja outro meio"
            ]
          },
          "right": {
            "title": "LEGÍTIMA DEFESA",
            "items": [
              "Gatilho: Agressão injusta ATUAL ou IMINENTE",
              "Alvo: Somente o agressor",
              "Dever legal: Permite alegação",
              "Fuga: Não obriga o agredido a fugir"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. Pontos que Derrubam na Prova",
          "bullets": [
            "**Perigo iminente:** o art. 24 fala apenas em **perigo atual** (não iminente), embora parte da doutrina aceite o iminente.",
            "**Culpa pelo perigo:** quem provocou o perigo dolosamente não alega estado de necessidade; na culpa, a jurisprudência majoritária admite.",
            "**Legítima defesa recíproca:** impossível no plano real (um dos dois é agressor injusto), mas admite-se legítima defesa real contra putativa."
          ],
          "callout": {
            "type": "trap",
            "text": "Pegadinha: bombeiro não alega estado de necessidade diante do fogo (dever legal), mas pode agir em legítima defesa contra agressor."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“Aquele que tem o dever legal de enfrentar o perigo não pode invocar legítima defesa nem estado de necessidade.”",
          "verdict": "ERRADO",
          "reason": "A vedação do art. 24, § 1º, vale apenas para o estado de necessidade, jamais impedindo a legítima defesa."
        },
        {
          "layout": "summary",
          "heading": "5. Mapa de Bolso",
          "bullets": [
            "**EN:** Perigo atual + choque de bens inocentes + proibido para quem tem dever legal.",
            "**LD:** Agressão injusta (atual ou iminente) + reação contra o agressor + vale até para segurança pública.",
            "**Ambas:** punem o **excesso** doloso ou culposo."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000008",
    "card_type": "carousel",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "exceptions",
      "title": "Os 4 Furos das Excludentes de Ilicitude",
      "subtitle": "Teoria unitária, excesso, dever legal e ofendículos",
      "legal_basis": "Arts. 20, § 1º, e 23 a 25 do CP",
      "handle": "@papiro.penal",
      "slides": [
        {
          "layout": "cover",
          "badge": "DIREITO PENAL • BLINDAGEM DE EXCEÇÕES",
          "heading": "Todo excesso gera crime doloso?",
          "highlight": "As bancas cobram justamente as exceções do art. 23 e as diferenças entre excesso punível e exculpante.",
          "footer_hint": "Deslize 6 telas para blindar sua prova →"
        },
        {
          "layout": "standard",
          "heading": "1. Regra Geral do Art. 23",
          "bullets": [
            "**Excludentes:** Estado de Necessidade, Legítima Defesa, Estrito Cumprimento de Dever Legal e Exercício Regular de Direito.",
            "**Efeito:** o fato permanece típico, mas **não é ilícito** (não há crime)."
          ],
          "callout": {
            "type": "law",
            "text": "Art. 23, parágrafo único: o agente, em qualquer das hipóteses, responderá pelo excesso doloso ou culposo."
          }
        },
        {
          "layout": "standard",
          "heading": "2. Exceção 1: Excesso Exculpante",
          "bullets": [
            "**Conceito:** quando o excesso decorre de **medo, surpresa ou perturbação de ânimo** invencível durante a reação.",
            "**Consequência:** afasta a **culpabilidade** por inexigibilidade de conduta diversa (causa supralegal)."
          ]
        },
        {
          "layout": "standard",
          "heading": "3. Exceção 2: Ofendículos (Cerca Elétrica)",
          "bullets": [
            "**Antes do acionamento:** exercício regular de direito (instalação visível e lícita de proteção).",
            "**No momento do disparo contra invasor:** passa a ser analisado como **legítima defesa preordenada**."
          ],
          "callout": {
            "type": "trap",
            "text": "Se o ofendículo atingir criança ou terceiro inocente por falta de aviso/cuidado, há responsabilidade penal."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na FGV",
          "statement": "“Reconhecido o excesso na legítima defesa, o agente responderá apenas se tiver agido com dolo na extrapolação dos meios.”",
          "verdict": "ERRADO",
          "reason": "O parágrafo único do art. 23 do CP determina punição tanto pelo excesso DOLOSO quanto pelo CULPOSO."
        },
        {
          "layout": "summary",
          "heading": "5. Checklist Antipegadinha",
          "bullets": [
            "**Excesso:** pune doloso e culposo.",
            "**Particular no flagrante:** exercício regular de direito (não dever legal).",
            "**Consentimento do ofendido:** causa supralegal de exclusão da ilicitude em bens disponíveis."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000009",
    "card_type": "poll",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "handle": "@papiro.penal",
      "pergunta": "Um salva-vidas contratado em clube privado pode alegar estado de necessidade para deixar de socorrer um banhista se correr risco?",
      "opcoes": [
        { "id": "A", "texto": "Não, pois tem dever legal." },
        { "id": "B", "texto": "Sim, pois o CP só veda a quem tem dever LEGAL (não contratual)." }
      ],
      "gabarito": "B",
      "explicacao": "Atenção ao texto literal do art. 24, § 1º, do CP: 'Não pode alegar estado de necessidade quem tinha o DEVER LEGAL de enfrentar o perigo'. Para a doutrina majoritária, o dever contratual gera dever de garantidor (art. 13, § 2º, b), mas a vedação expressa do art. 24, § 1º fala especificamente em dever LEGAL (ex.: bombeiro, policial)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000010",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "O inquérito policial é procedimento administrativo inquisitivo e dispensável para a propositura da ação penal, desde que o titular da ação disponha de outros elementos informativos mínimos quanto à autoria e à materialidade do delito.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "Arts. 12, 27 e 39, § 5º, do CPP.\n\n• Dispensabilidade: o IP não é peça obrigatória se já houver justa causa obtida por outras vias (ex.: CPI, peças de informação).\n• Caráter inquisitivo: não há contraditório pleno nem ampla defesa na fase investigativa.",
      "ponto_chave": "IP é dispensável se já houver elementos de autoria e materialidade."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000011",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Nos termos da regra geral do Código de Processo Penal, o inquérito policial deverá terminar no prazo de 10 dias, se o indiciado estiver solto, ou no prazo de 30 dias, se estiver preso preventivamente.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "E",
      "comentario": "A questão inverteu os prazos do art. 10 do CPP!\n\n• Indiciado PRESO: **10 dias** (contados da execução da prisão).\n• Indiciado SOLTO: **30 dias** (prorrogáveis pelo juiz quando o fato for de difícil elucidação).",
      "ponto_chave": "Art. 10 CPP: 10 dias PRESO / 30 dias SOLTO."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000012",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "certo_errado",
      "enunciado": "Conforme a Súmula Vinculante 14 do STF, é direito do defensor, no interesse do representado, ter acesso amplo aos elementos de prova já documentados em procedimento investigatório, bem como às diligências ainda em andamento cuja publicidade possa frustrar a investigação.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "E",
      "comentario": "Súmula Vinculante 14 do STF:\n\n• Defensor TEM acesso: aos elementos de prova **JÁ DOCUMENTADOS** nos autos.\n• Defensor NÃO tem acesso: às diligências **EM ANDAMENTO** ou sigilosas ainda não documentadas (ex.: interceptação telefônica em curso).",
      "ponto_chave": "SV 14 STF: acesso só ao que JÁ ESTÁ DOCUMENTADO (nunca a diligência em andamento)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000013",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Após o arquivamento judicial de inquérito policial por falta de base para a denúncia (insuficiência de provas), a autoridade policial toma conhecimento de novas provas substanciais sobre o fato. Segundo o art. 18 do CPP e a Súmula 524 do STF, o delegado poderá:",
      "alternativas": [
        { "id": "A", "texto": "reabrir o inquérito e realizar novas pesquisas, dependendo de novas provas para que seja oferecida ação penal." },
        { "id": "B", "texto": "oferecer diretamente a denúncia ao juiz criminal, substituindo o Ministério Público." },
        { "id": "C", "texto": "nada fazer, pois o arquivamento por falta de provas produz coisa julgada material absoluta." },
        { "id": "D", "texto": "reabrir a investigação apenas após autorização expressa do Presidente do Tribunal de Justiça." }
      ],
      "gabarito": "A",
      "comentario": "Art. 18 do CPP + Súmula 524 do STF:\n\n• Arquivamento por **falta de provas**: faz apenas coisa julgada FORMAL; o delegado pode proceder a novas pesquisas (novas provas permitem desarquivamento e denúncia).\n• Arquivamento por **atipicidade** ou **extinção da punibilidade**: faz coisa julgada MATERIAL (não pode reabrir).",
      "ponto_chave": "Falta de provas = reabre com novas provas; Atipicidade = coisa julgada material."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000014",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Quando a autoridade policial toma conhecimento da prática de um crime de ação penal pública incondicionada por meio de requisição do Ministério Público ou do Ministro da Justiça, a doutrina classifica essa forma de instauração como notitia criminis de:",
      "alternativas": [
        { "id": "A", "texto": "cognição imediata (espontânea)." },
        { "id": "B", "texto": "cognição mediata (provocada)." },
        { "id": "C", "texto": "cognição coercitiva." },
        { "id": "D", "texto": "delatio criminis inqualificada." }
      ],
      "gabarito": "B",
      "comentario": "Classificação da notitia criminis:\n\n• **Imediata (espontânea):** delegado descobre por conta própria (ex.: policiamento, imprensa).\n• **Mediata (provocada):** provocada por terceiros (requisição do MP, representação do ofendido, boletim de ocorrência).\n• **Coercitiva:** via auto de prisão em flagrante.",
      "ponto_chave": "Requisição/representação = cognição MEDIATA; Flagrante = COERCITIVA; Própria = IMEDIATA."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000015",
    "card_type": "carousel",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "numbers_map",
      "title": "Prazos do Inquérito Policial Sem Confusão",
      "subtitle": "CPP comum, Justiça Federal e Lei de Drogas lado a lado",
      "legal_basis": "Art. 10 CPP • Art. 66 Lei 5.010/66 • Art. 51 Lei 11.343/06",
      "handle": "@papiro.processopenal",
      "slides": [
        {
          "layout": "cover",
          "badge": "PROCESSO PENAL • PRAZOS E QUÓRUNS",
          "heading": "10, 15, 30 ou 90 dias no Inquérito?",
          "highlight": "As bancas misturam o prazo do CPP comum com o da Polícia Federal e o da Lei de Drogas.",
          "footer_hint": "Deslize 6 telas para fixar todos os prazos →"
        },
        {
          "layout": "standard",
          "heading": "1. Regra Geral: CPP (Art. 10)",
          "bullets": [
            "**Indiciado PRESO:** **10 dias** (contados do dia em que se executar a ordem de prisão).",
            "**Indiciado SOLTO:** **30 dias**, prorrogáveis pelo juiz quando o fato for de difícil elucidação."
          ],
          "callout": {
            "type": "law",
            "text": "Contagem para réu preso: prazo material (inclui o dia do começo e exclui o último, art. 10 CP), ou seja, não se prorroga para o próximo dia útil."
          }
        },
        {
          "layout": "comparison",
          "heading": "2. CPP Comum vs. Polícia Federal",
          "left": {
            "title": "CPP COMUM (ART. 10)",
            "items": [
              "Preso: 10 dias",
              "Solto: 30 dias",
              "Obs.: Prorrogável apenas solto (ou +15d via Juiz das Garantias, art. 3º-B §2º)"
            ]
          },
          "right": {
            "title": "JUSTIÇA FEDERAL (LEI 5.010/66)",
            "items": [
              "Preso: 15 dias (+15 dias)",
              "Solto: 30 dias (regra CPP)",
              "Obs.: Prorrogação do preso depende de decisão judicial fundamentada"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. Lei de Drogas (Lei 11.343/06, Art. 51)",
          "bullets": [
            "**Indiciado PRESO:** **30 dias** (duplicáveis pelo juiz = até 60 dias).",
            "**Indiciado SOLTO:** **90 dias** (duplicáveis pelo juiz = até 180 dias)."
          ],
          "callout": {
            "type": "trap",
            "text": "Pegadinha clássica: na Lei de Drogas, ambos os prazos (preso e solto) podem ser DUPLICADOS mediante pedido justificado."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na prova",
          "statement": "“No inquérito policial que apura tráfico de drogas, estando o investigado preso, o prazo de conclusão é de 10 dias improrrogáveis.”",
          "verdict": "ERRADO",
          "reason": "Na Lei de Drogas (art. 51), o prazo para preso é de 30 dias, podendo ser duplicado (30 + 30)."
        },
        {
          "layout": "summary",
          "heading": "5. Tabela de Bolso",
          "bullets": [
            "**CPP:** 10 dias (preso) / 30 dias (solto).",
            "**Federal:** 15 + 15 dias (preso) / 30 dias (solto).",
            "**Drogas:** 30 + 30 dias (preso) / 90 + 90 dias (solto)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000016",
    "card_type": "short_post",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.processopenal",
      "autor": "Prof. Processo Penal",
      "texto": "Regra de ouro no Inquérito Policial:\n\n• Art. 17 do CPP: o Delegado NÃO pode mandar arquivar autos de inquérito (princípio da INDISPONIBILIDADE).\n• Art. 18 do CPP: arquivado por falta de provas, novas provas permitem novas diligências.\n• SV 14 STF: advogado vê o que JÁ está documentado, nunca diligência em curso.",
      "tag": "Inquérito Policial"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000017",
    "card_type": "photo_post",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.pf",
      "titulo": "Formatura ANP · Polícia Federal",
      "image_url": "assets/reels/pf-formatura.jpg",
      "legenda": "Cada prazo do art. 10 do CPP e cada súmula revisada hoje no intervalo encurtam a distância até a sua posse na Academia.",
      "tag": "Motivação · PF"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000018",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "49295892-1a92-48e6-896e-8b9574cdf2c7",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Considera-se em flagrante delito quem é perseguido, logo após a infração, pela autoridade, pelo ofendido ou por qualquer pessoa, em situação que faça presumir ser o autor da infração.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "Art. 302, III, do CPP (flagrante IMPRÓPRIO ou quase-flagrante).\n\n• Incisos I e II: flagrante PRÓPRIO (está cometendo ou acabou de cometer).\n• Inciso III: flagrante IMPRÓPRIO (perseguido logo após).\n• Inciso IV: flagrante PRESUMIDO/FICTO (encontrado logo depois com instrumentos/armas).",
      "ponto_chave": "Art. 302, III CPP: perseguido logo após = flagrante impróprio."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000019",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "49295892-1a92-48e6-896e-8b9574cdf2c7",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "certo_errado",
      "enunciado": "É válida a prisão em flagrante realizada na modalidade de flagrante preparado quando o agente policial induz o investigado à prática do delito, desde que a consumação seja evitada antes da fuga.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "E",
      "comentario": "Súmula 145 do STF: 'Não há crime quando a preparação do flagrante pela polícia torna impossível a sua consumação.'\n\n• Flagrante PREPARADO (provocado): NULO (crime impossível).\n• Flagrante ESPERADO: VÁLIDO (polícia apenas aguarda sem induzir).",
      "ponto_chave": "Flagrante preparado = crime impossível (Súmula 145 STF). Flagrante esperado = válido."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000020",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "49295892-1a92-48e6-896e-8b9574cdf2c7",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "certo_errado",
      "enunciado": "A prisão em flagrante deverá ser comunicada imediatamente ao juiz competente, ao Ministério Público e à família do preso ou à pessoa por ele indicada, devendo a nota de culpa ser entregue ao preso no prazo máximo de 24 horas.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "Art. 306, caput e § 2º, do CPP.\n\n• Comunicação IMEDIATA: juiz, MP e família/pessoa indicada.\n• Encaminhamento do auto (se não tiver advogado) à Defensoria Pública: até 24h.\n• Nota de culpa ao preso (assinada pela autoridade, com motivo e nome do condutor/testemunhas): até 24h.",
      "ponto_chave": "Comunicação = IMEDIATA; Nota de culpa + Defensoria = até 24h."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000021",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "96d75cbd-fc5a-4f94-88b1-cf2a594fbbb9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Sobre a prisão temporária disciplinada pela Lei nº 7.960/1989, assinale a alternativa correta:",
      "alternativas": [
        { "id": "A", "texto": "Pode ser decretada de ofício pelo juiz durante a instrução processual." },
        { "id": "B", "texto": "Tem prazo de 5 dias prorrogável por igual período em crimes comuns, ou de 30 dias prorrogável por mais 30 em crimes hediondos." },
        { "id": "C", "texto": "Cabível em qualquer crime doloso punido com reclusão, independentemente de previsão no rol legal." },
        { "id": "D", "texto": "Não se computa o dia do cumprimento do mandado na contagem do prazo, prorrogando-se para o primeiro dia útil." }
      ],
      "gabarito": "B",
      "comentario": "Lei 7.960/89 e Lei 8.072/90:\n\n• Prazo: **5 + 5 dias** (comuns) e **30 + 30 dias** (hediondos e equiparados).\n• Só cabe na fase de **investigação** (nunca na ação penal) e **jamais de ofício** pelo juiz (exige representação policial ou requerimento do MP).\n• Rol de crimes é taxativo.",
      "ponto_chave": "Temporária: só no IP, nunca de ofício, rol taxativo, 5+5 ou 30+30 dias."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000022",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "96d75cbd-fc5a-4f94-88b1-cf2a594fbbb9",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Após as alterações promovidas pelo Pacote Anticrime no Código de Processo Penal, a decretação da prisão preventiva pelo juiz:",
      "alternativas": [
        { "id": "A", "texto": "é vedada de ofício tanto na fase de investigação quanto durante o processo penal." },
        { "id": "B", "texto": "é proibida na fase policial, mas permanece permitida de ofício durante a ação penal." },
        { "id": "C", "texto": "depende de requerimento do querelante mesmo em crimes de ação penal pública incondicionada." },
        { "id": "D", "texto": "tem prazo máximo improrrogável de 90 dias, findo o qual gera extinção da punibilidade." }
      ],
      "gabarito": "A",
      "comentario": "Arts. 282, § 2º, e 311 do CPP (Lei 13.964/2019):\n\n• O juiz NÃO pode decretar prisão preventiva de ofício em NENHUMA fase (nem no IP nem na ação penal).\n• Exige requerimento do MP, do querelante, do assistente ou representação da autoridade policial.\n• O prazo de 90 dias (art. 316, parágrafo único) é para **revisão** da necessidade, não gera soltura automática nem extingue punibilidade.",
      "ponto_chave": "Art. 311 CPP: preventiva NUNCA pode ser decretada de ofício pelo juiz."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000023",
    "card_type": "carousel",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "49295892-1a92-48e6-896e-8b9574cdf2c7",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "process_flow",
      "title": "Linha do Tempo da Prisão em Flagrante",
      "subtitle": "Da captura à audiência de custódia sem perder prazos",
      "legal_basis": "Arts. 301 a 310 do CPP",
      "handle": "@papiro.processopenal",
      "slides": [
        {
          "layout": "cover",
          "badge": "PROCESSO PENAL • FLUXO E FASES",
          "heading": "24h para a nota de culpa ou para a custódia?",
          "highlight": "As bancas trocam comunicação imediata, nota de culpa e audiência de custódia na sequência do flagrante.",
          "footer_hint": "Deslize 6 telas para seguir o passo a passo →"
        },
        {
          "layout": "standard",
          "heading": "Passo 1: Captura e Condução",
          "bullets": [
            "**Qualquer do povo:** PODE prender (facultativo = exercício regular de direito).",
            "**Autoridade policial e agentes:** DEVEM prender (obrigatório = estrito cumprimento de dever legal)."
          ]
        },
        {
          "layout": "standard",
          "heading": "Passo 2: Lavratura e Comunicação",
          "bullets": [
            "**Comunicação IMEDIATA:** ao juiz competente, ao Ministério Público e à família do preso (ou pessoa por ele indicada).",
            "**Auto de Prisão em Flagrante (APF):** oitiva do condutor, testemunhas e interrogatório do preso."
          ],
          "callout": {
            "type": "law",
            "text": "Art. 306, § 1º, CPP: se o preso não informar nome de advogado, cópia integral do APF vai para a Defensoria Pública em até 24h."
          }
        },
        {
          "layout": "standard",
          "heading": "Passo 3: Nota de Culpa e Custódia (24h)",
          "bullets": [
            "**Nota de culpa (até 24h):** entregue ao preso com recibo, indicando motivo da prisão, nome do condutor e das testemunhas.",
            "**Audiência de custódia (até 24h):** apresentação do preso ao juiz (com MP e defesa) após a realização da prisão."
          ],
          "callout": {
            "type": "trap",
            "text": "Se o juiz não realizar a audiência em 24h sem motivação idônea, a prisão torna-se ilegal e deve ser relaxada."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“A nota de culpa deve ser entregue ao preso imediatamente no ato da captura, sob pena de relaxamento.”",
          "verdict": "ERRADO",
          "reason": "Imediata é a comunicação da prisão (art. 306, caput). A nota de culpa tem prazo de até 24 horas (art. 306, § 2º)."
        },
        {
          "layout": "summary",
          "heading": "5. Sequência Memorizada",
          "bullets": [
            "**Captura:** Povo (pode) / Polícia (deve).",
            "**Imediato:** Avisa Juiz, MP e Família.",
            "**Até 24h:** Nota de culpa + Defensoria + Audiência de custódia (Juiz pode relaxar, converter em preventiva ou conceder liberdade)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000024",
    "card_type": "short_post",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "49295892-1a92-48e6-896e-8b9574cdf2c7",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.processopenal",
      "autor": "Prof. Processo Penal",
      "texto": "3 tipos de flagrante que caem juntos:\n\n• Flagrante ESPERADO: polícia só aguarda o crime acontecer -> VÁLIDO.\n• Flagrante PREPARADO (provocado): polícia induz e impede consumação -> NULO (Súmula 145 STF).\n• Flagrante PRORROGADO (ação controlada): retarda a prisão para pegar mais provas/comparsas -> VÁLIDO.",
      "tag": "Flagrante"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000025",
    "card_type": "poll",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "96d75cbd-fc5a-4f94-88b1-cf2a594fbbb9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "handle": "@papiro.processopenal",
      "pergunta": "Durante a audiência de instrução e julgamento, o juiz percebe risco de fuga do réu sem que o MP ou a defesa tenham pedido prisão. Ele pode decretar a preventiva de ofício?",
      "opcoes": [
        { "id": "A", "texto": "Sim, pois já existe processo penal em curso." },
        { "id": "B", "texto": "Não, é vedado de ofício em qualquer fase." }
      ],
      "gabarito": "B",
      "explicacao": "Com o Pacote Anticrime (art. 311 do CPP), foi retirada a expressão 'de ofício' tanto no inquérito quanto no curso da ação penal. O juiz só pode decretar preventiva mediante requerimento do MP, querelante, assistente ou representação da autoridade policial."
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-200-lote-01')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
