-- Lote 6 de 8 (25 cards) · Penal e Processo Penal (tópicos restantes)
do $seed$
declare
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-200-lote-06') then
    return;
  end if;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9300-000000000126",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "407b5793-cbdb-4842-9e8c-8bdd7c90c017",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Age com dolo eventual o agente que assume o risco de produzir o resultado lesivo, embora não o deseje diretamente; já na culpa consciente, o agente prevê o resultado, mas acredita sinceramente que ele não ocorrerá.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Diferença clássica (Art. 18 do CP):\n\n• **Dolo eventual:** prevê + **assume o risco** ('que se dane se acontecer').\n• **Culpa consciente:** prevê + **acredita sinceramente que não vai acontecer** (confia na própria habilidade).",
      "ponto_chave": "Ambos preveem o resultado: Dolo eventual = assume o risco; Culpa consciente = confia que evita."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000127",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "d655bd98-8425-427d-bb51-de56d56313c6",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Nos crimes cometidos sem violência ou grave ameaça à pessoa, reparado o dano ou restituída a coisa até o recebimento da denúncia ou queixa, por ato voluntário do agente, a pena será reduzida de um a dois terços; contudo, tal instituto só é aplicável se o agente desistir voluntariamente antes de esgotar os atos executórios.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Art. 16 do CP (**Arrependimento Posterior**):\n\n• Ocorre **APÓS a consumação** do crime (e não antes de esgotar a execução!), até o recebimento da denúncia/queixa.\n• Sem violência/grave ameaça -> reduz pena de 1/3 a 2/3.",
      "ponto_chave": "Arrependimento posterior = APÓS consumação + até recebimento da denúncia (reduz 1/3 a 2/3)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000128",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "540eda03-9781-4a5f-aa39-08dd05b1582b",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "certo_errado",
      "enunciado": "O erro sobre elemento constitutivo do tipo legal de crime exclui o dolo, mas permite a punição por crime culposo, se previsto em lei.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Redação literal do art. 20, caput, do Código Penal (**Erro de Tipo Essencial**).\n\n• Inevitável (escusável): exclui dolo e culpa.\n• Evitável (inescusável): exclui o dolo, mas pune por culpa se houver previsão legal.",
      "ponto_chave": "Erro de tipo essencial exclui SEMPRE o dolo (e só pune por culpa se evitável + previsto em lei)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000129",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "c87c6d40-73cf-4d94-b027-a7a3c30104e9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Um servidor público municipal EXIGE vantagem indevida de um comerciante, sob ameaça de interditar indevidamente o estabelecimento se o valor não for pago. A conduta típica praticada pelo servidor é:",
      "alternativas": [
        {"id": "A", "texto": "corrupção passiva (art. 317 CP)."},
        {"id": "B", "texto": "concussão (art. 316 CP)."},
        {"id": "C", "texto": "peculato mediante erro de outrem (art. 313 CP)."},
        {"id": "D", "texto": "prevaricação (art. 319 CP)."}
      ],
      "gabarito": "B",
      "comentario": "Duelo clássico de verbos nucleares:\n\n• **Concussão (art. 316):** **EXIGIR** vantagem indevida (há intimidação/imposição).\n• **Corrupção passiva (art. 317):** **SOLICITAR, RECEBER ou ACEITAR promessa** de vantagem indevida.\n• Ambos são crimes **formais** (consumam-se antes mesmo do recebimento na exigência/solicitação).",
      "ponto_chave": "EXIGIR = Concussão. SOLICITAR/RECEBER = Corrupção Passiva."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000130",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "c87c6d40-73cf-4d94-b027-a7a3c30104e9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "No peculato culposo (art. 312, § 2º e § 3º, do Código Penal), se o funcionário público reparar integralmente o dano ANTES da sentença irrecorrível:",
      "alternativas": [
        {"id": "A", "texto": "a pena será reduzida pela metade."},
        {"id": "B", "texto": "extingue-se a punibilidade."},
        {"id": "C", "texto": "o fato passa a configurar mera infração administrativa."},
        {"id": "D", "texto": "o juiz substitui obrigatoriamente a pena por multa."}
      ],
      "gabarito": "B",
      "comentario": "Art. 312, § 3º, do Código Penal (Peculato Culposo):\n\n• Reparação do dano **ANTES** da sentença irrecorrível: **EXTINGUE a punibilidade**.\n• Reparação do dano **APÓS** a sentença irrecorrível: **REDUZ a pena de METADE**.",
      "ponto_chave": "Peculato culposo: reparou ANTES = extingue; reparou DEPOIS = reduz metade."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000131",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "d655bd98-8425-427d-bb51-de56d56313c6",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "João dispara um tiro contra Pedro com intenção de matar, mas, ao vê-lo ferido e ainda com munição disponível na arma, decide livremente não continuar atirando e o socorre, evitando a morte. Pedro sofre apenas lesões leves. Nesse caso, João:",
      "alternativas": [
        {"id": "A", "texto": "responde por tentativa de homicídio com pena diminuída."},
        {"id": "B", "texto": "responde apenas pelos atos já praticados (lesão corporal leve), por força da desistência voluntária."},
        {"id": "C", "texto": "fica isento de qualquer responsabilidade penal por arrependimento eficaz."},
        {"id": "D", "texto": "responde por homicídio tentado em concurso com omissão de socorro."}
      ],
      "gabarito": "B",
      "comentario": "Art. 15 do Código Penal (Ponte de Ouro):\n\n• **Desistência voluntária:** interrompe a execução antes de esgotar os meios (ainda tinha munição).\n• **Arrependimento eficaz:** esgota os meios e impede o resultado.\n• Em ambos, o agente **só responde pelos atos já praticados** (lesão corporal).",
      "ponto_chave": "Art. 15 CP (Ponte de Ouro): desistência voluntária/arrependimento eficaz = responde só pelo que já fez."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000132",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "540eda03-9781-4a5f-aa39-08dd05b1582b",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Um turista estrangeiro traz para o Brasil pequena quantidade de substância considerada lícita em seu país de origem, acreditando honestamente que a conduta também é permitida pela lei brasileira. Trata-se de hipótese clássica de:",
      "alternativas": [
        {"id": "A", "texto": "erro de tipo acidental, que não isenta de pena."},
        {"id": "B", "texto": "erro de proibição, que, se inevitável, isenta o agente de pena por excluir a culpabilidade."},
        {"id": "C", "texto": "desistência voluntária atípica."},
        {"id": "D", "texto": "crime impossível por ineficácia absoluta do meio."}
      ],
      "gabarito": "B",
      "comentario": "Art. 21 do Código Penal (**Erro de Proibição** - erro sobre a ilicitude do fato):\n\n• O agente sabe o que está fazendo (há dolo), mas erra quanto à proibição pela lei.\n• **Inevitável:** isenta de pena (exclui potencial consciência da ilicitude = culpabilidade).\n• **Evitável:** reduz a pena de **1/6 a 1/3**.",
      "ponto_chave": "Erro de tipo = exclui DOLO. Erro de proibição inevitável = isenta de pena (culpabilidade)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000133",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "407b5793-cbdb-4842-9e8c-8bdd7c90c017",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Salvo os casos expressos em lei, ninguém pode ser punido por fato previsto como crime, senão quando o pratica dolosamente.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Art. 18, parágrafo único, do Código Penal (**Excepcionalidade do crime culposo**): a regra é a punição a título de dolo; a modalidade culposa só é punida quando houver previsão expressa em lei.",
      "ponto_chave": "Crime culposo exige previsão expressa em lei (art. 18, parágrafo único, CP)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000134",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "629fbe6f-462b-4e50-95a0-c6a7965a6e85",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "certo_errado",
      "enunciado": "Nos termos do art. 28 do CPP (com redação do Pacote Anticrime), ordenado o arquivamento do inquérito policial pelo órgão do Ministério Público, a vítima ou seu representante legal poderá submeter a matéria à revisão da instância competente do órgão ministerial no prazo de 30 dias do recebimento da comunicação.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Art. 28, § 1º, do CPP (validado pelo STF nas ADIs 6298/6299/6300/6305): se a vítima não concordar com o arquivamento promovido pelo MP, tem **30 dias** para requerer revisão à instância competente do próprio Ministério Público.",
      "ponto_chave": "Art. 28, § 1º, CPP: vítima tem 30 dias para pedir revisão do arquivamento ao MP."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000135",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "629fbe6f-462b-4e50-95a0-c6a7965a6e85",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "O arquivamento implícito do inquérito policial, caracterizado quando o Ministério Público deixa de incluir algum fato ou investigado na denúncia sem manifestação expressa, é amplamente aceito pela jurisprudência do STF.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "O STF e o STJ **REJEITAM** o chamado 'arquivamento implícito' no processo penal brasileiro. O arquivamento exige sempre promoção expressa e fundamentada do Ministério Público.",
      "ponto_chave": "STF/STJ não admitem arquivamento implícito de inquérito policial."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000136",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "d2f548cb-ea86-4fb4-be1f-929091772b9a",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "São inadmissíveis, devendo ser desentranhadas do processo, as provas ilícitas, assim entendidas as obtidas em violação a normas constitucionais ou legais, bem como as provas derivadas das ilícitas, salvo quando não evidenciado o nexo de causalidade entre umas e outras, ou quando as derivadas puderem ser obtidas por uma fonte independente das primeiras.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Redação literal do art. 157, caput e § 1º, do CPP (Teoria dos Frutos da Árvore Envenenada + exceções da fonte independente e descoberta inevitável).",
      "ponto_chave": "Art. 157 CPP: provas ilícitas e derivadas são inadmissíveis, salvo fonte independente/sem nexo causal."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000137",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "d2f548cb-ea86-4fb4-be1f-929091772b9a",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "multipla_escolha",
      "enunciado": "Durante uma investigação, a polícia realiza busca domiciliar sem mandado judicial e sem situação de flagrante, encontrando um contrato que revela o local de um depósito ilícito. Sobre a prova derivada dessa busca ilegal, o art. 157 do CPP estabelece que:",
      "alternativas": [
        {"id": "A", "texto": "será sempre válida se comprovar a materialidade do crime."},
        {"id": "B", "texto": "é inadmissível por ilicitude por derivação (frutos da árvore envenenada), salvo fonte independente ou descoberta inevitável."},
        {"id": "C", "texto": "pode ser usada exclusivamente para condenar corréus não moradores da casa."},
        {"id": "D", "texto": "convalida-se automaticamente caso o delegado lavre termo circunstanciado posterior."}
      ],
      "gabarito": "B",
      "comentario": "Art. 157, § 1º e § 2º, do CPP: a ilicitude originária contamina as provas dela derivadas (frutos da árvore envenenada), salvo ausência de nexo causal, **fonte independente** ou **descoberta inevitável**.",
      "ponto_chave": "Frutos da árvore envenenada = prova derivada é ilícita, salvo fonte independente/descoberta inevitável."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000138",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "d2f548cb-ea86-4fb4-be1f-929091772b9a",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Considerando o entendimento consolidado sobre provas ilícitas no processo penal, uma gravação clandestina feita por um dos próprios interlocutores sem o conhecimento do outro, para comprovar sua própria inocência em defesa:",
      "alternativas": [
        {"id": "A", "texto": "é sempre ilícita por violar o art. 5º, XII, da CF/88."},
        {"id": "B", "texto": "é admitida como lícita pelo STF, pois gravação ambiental por um dos interlocutores não se confunde com interceptação por terceiro (especialmente em legítima defesa)."},
        {"id": "C", "texto": "só vale se houver autorização prévia do delegado de polícia."},
        {"id": "D", "texto": "depende de homologação do Tribunal do Júri."}
      ],
      "gabarito": "B",
      "comentario": "Distinção do STF:\n\n• **Interceptação telefônica:** terceiro capta conversa sem que os interlocutores saibam (exige ordem judicial).\n• **Gravação clandestina (por um dos interlocutores):** em regra **LÍCITA**, salvo se houver causa legal de sigilo (ex.: advogado/cliente) ou violação à intimidade sem justa causa; e sempre admitida **pro reo** (em favor da defesa).",
      "ponto_chave": "Gravação por um dos próprios interlocutores != interceptação (STF admite como lícita, especialmente para defesa)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000139",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "c87c6d40-73cf-4d94-b027-a7a3c30104e9",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Para fins penais, equipara-se a funcionário público quem trabalha para empresa prestadora de serviço contratada ou conveniada para a execução de atividade típica da Administração Pública.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Redação literal do art. 327, § 1º, do Código Penal.\n\n• O conceito penal de funcionário público é amplo e alcança inclusive quem exerce cargo/função transitoriamente ou sem remuneração, além de contratados para atividade típica da Administração.",
      "ponto_chave": "Art. 327, § 1º CP: contratado/conveniado em atividade típica da Adm. equipara-se a funcionário público."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000140",
    "card_type": "question",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "407b5793-cbdb-4842-9e8c-8bdd7c90c017",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Um motorista avança propositalmente em alta velocidade por uma calçada lotada apenas para fugir rápido da polícia, prevendo a possibilidade de atropelar pedestres e sendo indiferente a isso. Caso atropele e mate uma pessoa, responderá por homicídio:",
      "alternativas": [
        {"id": "A", "texto": "culposo, por culpa consciente."},
        {"id": "B", "texto": "doloso, na modalidade de dolo eventual."},
        {"id": "C", "texto": "preterdoloso, por resultado mais grave não querido."},
        {"id": "D", "texto": "culposo, por erro de tipo evitável."}
      ],
      "gabarito": "B",
      "comentario": "Se o agente prevê o resultado morte e é **indiferente** a ele, **assumindo o risco** de produzi-lo (art. 18, I, segunda parte, CP), configura-se **dolo eventual**.",
      "ponto_chave": "Indiferença diante do risco previsto = dolo eventual (Art. 18, I, CP)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000141",
    "card_type": "question",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "629fbe6f-462b-4e50-95a0-c6a7965a6e85",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Sobre a autoridade competente para promover o arquivamento do inquérito policial, o sistema processual penal brasileiro estabelece que:",
      "alternativas": [
        {"id": "A", "texto": "o delegado de polícia pode arquivar o inquérito quando concluir pela atipicidade do fato."},
        {"id": "B", "texto": "a autoridade policial jamais pode mandar arquivar autos de inquérito (art. 17 CPP)."},
        {"id": "C", "texto": "a vítima pode arquivar diretamente a investigação nos crimes de ação pública condicionada."},
        {"id": "D", "texto": "o escrivão arquiva o inquérito após decorridos 30 dias sem diligências."}
      ],
      "gabarito": "B",
      "comentario": "Art. 17 do CPP: 'A autoridade policial NÃO poderá mandar arquivar autos de inquérito' (Princípio da Indisponibilidade).",
      "ponto_chave": "Art. 17 CPP: Delegado NUNCA arquiva inquérito."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000142",
    "card_type": "carousel",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "d655bd98-8425-427d-bb51-de56d56313c6",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "process_flow",
      "title": "Iter Criminis e Ponte de Ouro (Arts. 14 a 16 CP)",
      "subtitle": "Cogitação, preparação, execução, desistência e arrependimento",
      "legal_basis": "Arts. 14, 15 e 16 do Código Penal",
      "handle": "@papiro.penal",
      "slides": [
        {
          "layout": "cover",
          "badge": "DIREITO PENAL • FLUXO E FASES",
          "heading": "Onde acaba a tentativa e começa a Ponte de Ouro?",
          "highlight": "Trocar desistência voluntária com arrependimento eficaz e posterior custa caro em Direito Penal.",
          "footer_hint": "Deslize 6 telas para seguir a linha do crime →"
        },
        {
          "layout": "standard",
          "heading": "1. As 4 Fases do Iter Criminis",
          "bullets": [
            "**Cogitação:** fase interna (NUNCA é punida).",
            "**Preparação:** em regra impunível, salvo crime autônomo (ex.: posse de arma).",
            "**Execução:** início da realização do verbo nuclear (aqui já cabe tentativa!).",
            "**Consumação:** todos os elementos do tipo reunidos."
          ]
        },
        {
          "layout": "comparison",
          "heading": "2. Ponte de Ouro (Art. 15) vs. Arrependimento Posterior (Art. 16)",
          "left": {
            "title": "ART. 15 (ANTES DA CONSUMAÇÃO)",
            "items": [
              "Desistência voluntária: para no meio",
              "Arrependimento eficaz: evita o resultado",
              "Efeito: Responde SÓ pelos atos já feitos"
            ]
          },
          "right": {
            "title": "ART. 16 (APÓS A CONSUMAÇÃO)",
            "items": [
              "Crime SEM violência/grave ameaça",
              "Repara o dano até receber denúncia",
              "Efeito: Reduz a pena de 1/3 a 2/3"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. Fórmula de Frank na Desistência",
          "bullets": [
            "**Desistência voluntária:** 'Posso prosseguir, mas não quero'.",
            "**Tentativa:** 'Quero prosseguir, mas não posso' (impedimento alheio à vontade)."
          ],
          "callout": {
            "type": "trap",
            "text": "Na desistência voluntária, não precisa ser espontâneo; basta ser voluntário (mesmo após conselho de terceiro)."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na FGV",
          "statement": "“No roubo simples (com grave ameaça), se o autor devolver o celular antes do recebimento da denúncia, terá a pena reduzida pelo arrependimento posterior.”",
          "verdict": "ERRADO",
          "reason": "O art. 16 exige crime cometido SEM violência ou grave ameaça à pessoa. Roubo não admite arrependimento posterior!"
        },
        {
          "layout": "summary",
          "heading": "5. Mapa do Iter Criminis",
          "bullets": [
            "**Antes da consumação:** Art. 15 (responde só pelo que já fez).",
            "**Após a consumação (sem violência):** Art. 16 (reduz 1/3 a 2/3 até receber denúncia)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000143",
    "card_type": "carousel",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "540eda03-9781-4a5f-aa39-08dd05b1582b",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "versus",
      "title": "Erro de Tipo vs. Erro de Proibição",
      "subtitle": "Qual exclui o dolo e qual exclui a culpabilidade",
      "legal_basis": "Arts. 20 e 21 do Código Penal",
      "handle": "@papiro.penal",
      "slides": [
        {
          "layout": "cover",
          "badge": "DIREITO PENAL • DUELO DE BANCA",
          "heading": "O agente não sabia O QUE fazia ou não sabia QUE ERA PROIBIDO?",
          "highlight": "Essa única pergunta separa Erro de Tipo (art. 20) de Erro de Proibição (art. 21).",
          "footer_hint": "Deslize 6 telas para nunca mais confundir →"
        },
        {
          "layout": "standard",
          "heading": "1. Erro de Tipo Essencial (Art. 20)",
          "bullets": [
            "O agente erra sobre os **fatos** (elementos do tipo penal).",
            "**Exemplo:** pega a mala idêntica de outro passageiro na esteira pensando ser a sua (não há dolo de furto)."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Erro de Proibição (Art. 21)",
          "bullets": [
            "O agente sabe exatamente o que faz no mundo real, mas erra sobre a **ilicitude** (acha que é permitido pela lei).",
            "**Exemplo:** idoso do interior acha que encontrar moeda antiga no quintal não exige entrega ou é permitido exportar."
          ]
        },
        {
          "layout": "comparison",
          "heading": "3. Consequências Jurídicas",
          "left": {
            "title": "ERRO DE TIPO (ART. 20)",
            "items": [
              "Sempre exclui o DOLO",
              "Inevitável: sem dolo e sem culpa",
              "Evitável: pune por CULPA (se prevista)"
            ]
          },
          "right": {
            "title": "ERRO DE PROIBIÇÃO (ART. 21)",
            "items": [
              "NÃO exclui o dolo!",
              "Inevitável: isenta de pena (culpabilidade)",
              "Evitável: diminui pena de 1/6 a 1/3"
            ]
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“O erro de proibição inevitável exclui a tipicidade da conduta por afastar o dolo do agente.”",
          "verdict": "ERRADO",
          "reason": "O erro de proibição não afasta o dolo nem a tipicidade; ele exclui a CULPABILIDADE (potencial consciência da ilicitude)."
        },
        {
          "layout": "summary",
          "heading": "5. Mapa Rápido",
          "bullets": [
            "**Erro de Tipo:** exclui DOLO (Art. 20).",
            "**Erro de Proibição:** exclui CULPABILIDADE se inevitável / reduz 1/6 a 1/3 se evitável (Art. 21)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000144",
    "card_type": "carousel",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "c87c6d40-73cf-4d94-b027-a7a3c30104e9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "trap_autopsy",
      "title": "Autópsia dos Crimes Contra a Administração",
      "subtitle": "Peculato, Concussão, Corrupção Passiva e Prevaricação",
      "legal_basis": "Arts. 312, 316, 317 e 319 do CP",
      "handle": "@papiro.penal",
      "slides": [
        {
          "layout": "cover",
          "badge": "DIREITO PENAL • AUTÓPSIA DE PEGADINHA",
          "heading": "O funcionário pediu dinheiro: é concussão?",
          "highlight": "Um único verbo no enunciado muda o tipo penal e derruba quem lê com pressa.",
          "footer_hint": "Deslize 6 telas para dominar os verbos →"
        },
        {
          "layout": "standard",
          "heading": "1. Concussão vs. Corrupção Passiva",
          "bullets": [
            "**Concussão (Art. 316):** verbo **EXIGIR** (há imposição/medo).",
            "**Corrupção Passiva (Art. 317):** verbos **SOLICITAR, RECEBER ou ACEITAR promessa** (há pedido/acordo)."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. E o Particular que Paga?",
          "bullets": [
            "**Na Concussão:** o particular é **vítima** (não comete corrupção ativa!).",
            "**Na Corrupção Passiva:** se o particular oferece ou promete vantagem, comete **Corrupção Ativa** (Art. 333)."
          ],
          "callout": {
            "type": "trap",
            "text": "Se o funcionário SOLICITA e o particular apenas entrega (sem ter oferecido antes), o particular não comete corrupção ativa!"
          }
        },
        {
          "layout": "standard",
          "heading": "3. Prevaricação (Art. 319)",
          "bullets": [
            "Retardar, deixar de praticar ou praticar contra lei **para satisfazer interesse ou sentimento pessoal**.",
            "**Diferença:** aqui NÃO há vantagem indevida negociada com terceiro; há sentimento pessoal (amizade, ódio, preguiça)."
          ]
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“O particular que cede à exigência de servidor público na concussão responde por corrupção ativa.”",
          "verdict": "ERRADO",
          "reason": "Na concussão o particular é constrangido (vítima), não praticando corrupção ativa."
        },
        {
          "layout": "summary",
          "heading": "5. Verbos de Ouro",
          "bullets": [
            "**Exigir** = Concussão.",
            "**Solicitar/Receber/Aceitar** = Corrupção Passiva.",
            "**Apropriar/Desviar/Subtrair bem público** = Peculato.",
            "**Sentimento pessoal** = Prevaricação."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000145",
    "card_type": "carousel",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "d2f548cb-ea86-4fb4-be1f-929091772b9a",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "case_law",
      "title": "Provas Ilícitas e Árvore Envenenada",
      "subtitle": "Art. 157 do CPP e as exceções da jurisprudência",
      "legal_basis": "Art. 5º, LVI, CF/88 • Art. 157 CPP",
      "handle": "@papiro.processopenal",
      "slides": [
        {
          "layout": "cover",
          "badge": "PROCESSO PENAL • JURISPRUDÊNCIA DECODIFICADA",
          "heading": "Prova ilícita contamina tudo para sempre?",
          "highlight": "Conheça as 2 exceções do art. 157 do CPP que salvam as provas derivadas.",
          "footer_hint": "Deslize 6 telas para dominar provas ilícitas →"
        },
        {
          "layout": "standard",
          "heading": "1. Regra Geral (Art. 157 CPP)",
          "bullets": [
            "Provas ilícitas (violação à CF ou à lei) devem ser **desentranhadas** do processo.",
            "**Derivação:** provas lícitas obtidas exclusivamente a partir de uma ilícita também são contaminadas (frutos da árvore envenenada)."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. As 2 Exceções do Art. 157, § 1º",
          "bullets": [
            "**1) Ausência de nexo causal:** a prova derivada não decorreu da ilícita.",
            "**2) Fonte independente / Descoberta inevitável:** a investigação chegaria àquela prova pelos trâmites típicos e lícitos de apuração."
          ]
        },
        {
          "layout": "standard",
          "heading": "3. Atenção ao Juiz que Conheceu a Prova Ilícita",
          "bullets": [
            "**Art. 157, § 5º, CPP (com eficácia suspensa/modulada pelo STF nas ADIs):** a regra básica de prova ilícita exige o desentranhamento dos autos e inutilização após preclusão."
          ],
          "callout": {
            "type": "trap",
            "text": "Prova ilícita PRO REO (em favor da inocência do réu) é admitida pela doutrina e jurisprudência (proporcionalidade)."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“Prova derivada de prova ilícita será sempre inadmissível, mesmo quando puder ser obtida por fonte independente.”",
          "verdict": "ERRADO",
          "reason": "O art. 157, § 1º, do CPP ressalva expressamente a fonte independente e a ausência de nexo causal."
        },
        {
          "layout": "summary",
          "heading": "5. Resumo Art. 157",
          "bullets": [
            "**Ilícita:** desentranha.",
            "**Derivada:** contamina, salvo **sem nexo** ou **fonte independente**.",
            "**Pro reo:** admitida para provar inocência."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000146",
    "card_type": "short_post",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "407b5793-cbdb-4842-9e8c-8bdd7c90c017",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.penal",
      "autor": "Prof. Direito Penal",
      "texto": "Dolo Eventual vs. Culpa Consciente:\n\n• Dolo eventual: prevê e ASSUME O RISCO ('não me importo se acontecer').\n• Culpa consciente: prevê, mas ACREDITA QUE NÃO VAI ACONTECER (confia na habilidade).",
      "tag": "Teoria do Crime"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000147",
    "card_type": "short_post",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "629fbe6f-462b-4e50-95a0-c6a7965a6e85",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.processopenal",
      "autor": "Prof. Processo Penal",
      "texto": "Arquivamento do IP (Art. 28 CPP):\n\n• Delegado NUNCA arquiva (Art. 17 CPP).\n• Arquivamento por falta de provas: reabre com novas provas (Súmula 524 STF).\n• Vítima tem 30 dias para pedir revisão no MP.",
      "tag": "Inquérito"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000148",
    "card_type": "poll",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "c87c6d40-73cf-4d94-b027-a7a3c30104e9",
    "difficulty_tier": "fgv",
    "content_payload": {
      "handle": "@papiro.penal",
      "pergunta": "Um servidor deixa de praticar ato de ofício por pura preguiça/amizade com o interessado, sem pedir nem receber dinheiro. Qual crime cometeu?",
      "opcoes": [
        {"id": "A", "texto": "Corrupção passiva privilegiada."},
        {"id": "B", "texto": "Prevaricação (Art. 319 CP)."}
      ],
      "gabarito": "B",
      "explicacao": "Na prevaricação (art. 319), o móvel é interesse ou sentimento PESSOAL (amizade, preguiça, ódio). Na corrupção passiva privilegiada (art. 317, § 2º), o servidor cede a PEDIDO ou INFLUÊNCIA de outrem."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000149",
    "card_type": "poll",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "d655bd98-8425-427d-bb51-de56d56313c6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.penal",
      "pergunta": "No peculato culposo, o servidor repara o dano integralmente APÓS a sentença condenatória irrecorrível. O que acontece?",
      "opcoes": [
        {"id": "A", "texto": "Extingue a punibilidade."},
        {"id": "B", "texto": "Reduz a pena de metade."}
      ],
      "gabarito": "B",
      "explicacao": "Art. 312, § 3º, do CP: reparação ANTES da sentença irrecorrível extingue a punibilidade; reparação APÓS a sentença irrecorrível reduz a pena imposta de metade."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000150",
    "card_type": "photo_post",
    "discipline_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "primary_node_id": "34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.foco",
      "titulo": "Alvorada · Treino e Foco",
      "image_url": "assets/reels/academia-treino.jpg",
      "legenda": "Corpo preparado, mente treinada e edital fechado passo a passo. Mais um lote concluído no seu ritmo.",
      "tag": "Disciplina"
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-200-lote-06')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
