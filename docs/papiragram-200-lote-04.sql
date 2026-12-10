-- Lote 4 de 8 (25 cards) · Direito Constitucional (todos os 6 tópicos folha)
do $seed$
declare
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-200-lote-04') then
    return;
  end if;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9300-000000000076",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "a8563d28-ba60-4c21-9977-dc9bec4e1ccd",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A casa é asilo inviolável do indivíduo, ninguém nela podendo penetrar sem consentimento do morador, salvo em caso de flagrante delito ou desastre, ou para prestar socorro, ou, durante o dia, por determinação judicial.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Redação literal do art. 5º, XI, da CF/88.\n\n• Qualquer hora (dia ou noite): flagrante delito, desastre ou prestar socorro.\n• Somente durante o DIA: determinação judicial.",
      "ponto_chave": "Ordem judicial = só durante o dia. Flagrante/desastre/socorro = qualquer hora."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000077",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "9692f6f6-d118-4abe-ba51-c03efc3415e8",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "certo_errado",
      "enunciado": "O sigilo das comunicações telefônicas pode ser quebrado por ordem judicial para fins de instrução processual administrativa disciplinar, desde que haja indícios razoáveis de autoria.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Art. 5º, XII, da CF/88:\n\n• Interceptação telefônica exige ordem judicial, nas hipóteses da lei, exclusivamente para fins de **investigação criminal** ou **instrução processual penal**.\n• Não pode ser determinada originariamente para processo administrativo ou cível (embora prova emprestada do penal seja admitida pelo STF).",
      "ponto_chave": "Interceptação telefônica (art. 5º, XII): só ordem judicial + só fins penais."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000078",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "df58909e-b2c0-40a5-aa56-891efb13244e",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Tribunais",
      "formato": "certo_errado",
      "enunciado": "Todos podem reunir-se pacificamente, sem armas, em locais abertos ao público, independentemente de autorização, desde que não frustrem outra reunião anteriormente convocada para o mesmo local, sendo apenas exigido prévio aviso à autoridade competente.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Art. 5º, XVI, da CF/88.\n\n• Requisitos: pacífica, sem armas, local aberto ao público, não frustrar outra reunião anterior.\n• Dispensa autorização, exigindo apenas **prévio aviso** (e o STF entende que até a publicação em redes sociais pode suprir o aviso se permitir a organização do trânsito/segurança).",
      "ponto_chave": "Direito de reunião: sem autorização, exige apenas prévio aviso."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000079",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "df58909e-b2c0-40a5-aa56-891efb13244e",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Quanto à dissolução compulsória ou à suspensão das atividades de uma associação civil legalmente constituída, a Constituição Federal estabelece que:",
      "alternativas": [
        {"id": "A", "texto": "ambas exigem decisão judicial transitada em julgado."},
        {"id": "B", "texto": "a dissolução exige decisão judicial com trânsito em julgado, bastando decisão judicial (mesmo sem trânsito) para a suspensão das atividades."},
        {"id": "C", "texto": "ambas podem ser decretadas por ato administrativo fundamentado do Ministério da Justiça."},
        {"id": "D", "texto": "a suspensão depende de trânsito em julgado, enquanto a dissolução pode ocorrer por decisão liminar."}
      ],
      "gabarito": "B",
      "comentario": "Art. 5º, XIX, da CF/88:\n\n• **Dissolução compulsória:** exige decisão judicial **transitada em julgado**.\n• **Suspensão das atividades:** exige decisão **judicial** (não precisa de trânsito em julgado).",
      "ponto_chave": "Art. 5º, XIX CF: Dissolução = trânsito em julgado; Suspensão = decisão judicial."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000080",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "48d32ff2-c2d4-45b0-b597-308cd1e32e60",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Determinado cidadão teve sua certidão de antecedentes criminais negada por erro cadastral em órgão público e deseja impetrar medida judicial gratuita, sem necessidade de advogado, visando garantir a sua liberdade de locomoção ameaçada por mandado de prisão ilegal. O remédio cabível é:",
      "alternativas": [
        {"id": "A", "texto": "Mandado de Segurança, que é gratuito e dispensa advogado."},
        {"id": "B", "texto": "Habeas Data, único remédio gratuito para dados pessoais."},
        {"id": "C", "texto": "Habeas Corpus, que é gratuito e possui capacidade postulatória universal (dispensa advogado)."},
        {"id": "D", "texto": "Mandado de Injunção, diante da omissão administrativa."}
      ],
      "gabarito": "C",
      "comentario": "Art. 5º, LXVIII e LXXVII, da CF/88:\n\n• **Habeas Corpus:** protege a liberdade de locomoção, é **gratuito** e **não exige advogado**.\n• **Mandado de Segurança:** exige advogado e **não é gratuito** (paga custas, salvo justiça gratuita).\n• **Habeas Data:** é gratuito, mas exige advogado e recusa prévia administrativa (Súmula 2 STJ).",
      "ponto_chave": "HC = gratuito + sem advogado. HD = gratuito + exige advogado. MS = custas + exige advogado."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000081",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "22b36795-3e34-4283-a400-b1d3b3b88dc3",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Sobre a extradição prevista no art. 5º, LI e LII, da Constituição Federal, assinale a alternativa correta:",
      "alternativas": [
        {"id": "A", "texto": "O brasileiro nato pode ser extraditado em caso de envolvimento comprovado em tráfico ilícito de entorpecentes."},
        {"id": "B", "texto": "O brasileiro naturalizado pode ser extraditado por crime comum praticado após a naturalização."},
        {"id": "C", "texto": "Não será concedida extradição de estrangeiro por crime político ou de opinião."},
        {"id": "D", "texto": "O brasileiro naturalizado nunca poderá ser extraditado, equiparando-se ao nato."}
      ],
      "gabarito": "C",
      "comentario": "Art. 5º, LI e LII, da CF/88:\n\n• **Brasileiro NATO:** NUNCA é extraditado.\n• **Brasileiro NATURALIZADO:** pode ser extraditado em 2 hipóteses: crime comum praticado **ANTES** da naturalização, ou comprovado envolvimento em **tráfico ilícito de entorpecentes** (a qualquer tempo).\n• **Estrangeiro:** NÃO será extraditado por **crime político ou de opinião**.",
      "ponto_chave": "Nato = nunca. Naturalizado = crime comum ANTES ou tráfico (sempre). Estrangeiro = vedado por crime político/opinião."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000082",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "395967ad-4d0e-4da4-9561-038d582c0c29",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Carreira Policial",
      "formato": "certo_errado",
      "enunciado": "É reconhecida a instituição do júri, com a organização que lhe der a lei, assegurados a plenitude de defesa, o sigilo das votações, a soberania dos veredictos e a competência para o julgamento dos crimes dolosos contra a vida.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Art. 5º, XXXVIII, da CF/88.\n\n• 4 garantias do Tribunal do Júri: plenitude de defesa, sigilo das votações, soberania dos veredictos e competência para crimes **dolosos** contra a vida (tentados ou consumados).",
      "ponto_chave": "Júri (Art. 5º, XXXVIII): crimes DOLOSOS contra a vida (não inclui latrocínio!)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000083",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "395967ad-4d0e-4da4-9561-038d582c0c29",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Nos termos da Constituição Federal, a lei penal não retroagirá, salvo para beneficiar o réu, razão pela qual o crime de latrocínio, por envolver resultado morte doloso, é julgado obrigatoriamente pelo Tribunal do Júri.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Súmula 603 do STF!\n\n• A primeira parte está correta (art. 5º, XL, CF: lei penal retroage só para beneficiar).\n• A segunda parte está ERRADA: **latrocínio** (roubo seguido de morte) é crime contra o **PATRIMÔNIO**, logo é julgado pelo **juiz singular**, e não pelo Tribunal do Júri!",
      "ponto_chave": "Súmula 603 STF: Latrocínio = crime contra o patrimônio = juiz singular (NÃO vai a Júri)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000084",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "a8563d28-ba60-4c21-9977-dc9bec4e1ccd",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Considerando a jurisprudência consolidada do STF sobre o conceito constitucional de 'casa' (art. 5º, XI, CF/88), NÃO está abrangido pela proteção da inviolabilidade domiciliar:",
      "alternativas": [
        {"id": "A", "texto": "o quarto de hotel ocupado por hóspede."},
        {"id": "B", "texto": "o escritório de advocacia ou consultório médico fechado ao público."},
        {"id": "C", "texto": "a boleia de caminhão utilizada como moradia pelo motorista."},
        {"id": "D", "texto": "o salão de um bar ou restaurante aberto ao atendimento do público."}
      ],
      "gabarito": "D",
      "comentario": "Conceito amplo de 'casa' (Art. 150, § 4º, CP + STF):\n\n• Inclui: residência, quarto de hotel ocupado, escritório/consultório (compartimento privado não aberto ao público), trailer/boleia usada como moradia.\n• NÃO inclui: área aberta ao público em bares, restaurantes, lojas ou repartições públicas durante o atendimento.",
      "ponto_chave": "Hotel ocupado e escritório privado = 'casa'. Bar aberto ao público = NÃO é 'casa'."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000085",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "9692f6f6-d118-4abe-ba51-c03efc3415e8",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A proteção constitucional ao sigilo das comunicações telefônicas abrange o acesso às gravações em tempo real (interceptação), mas não impede que uma Comissão Parlamentar de Inquérito (CPI) determine diretamente a quebra do sigilo dos registros telefônicos (extratos de ligações).",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Distinção clássica do STF:\n\n• **Interceptação telefônica** (ouvir a conversa): reserva de jurisdição (SÓ JUIZ pode decretar, nunca CPI).\n• **Quebra de sigilo de dados telefônicos** (extrato de chamadas feitas/recebidas): CPI **PODE** determinar por decisão fundamentada.",
      "ponto_chave": "CPI pode quebrar dados telefônicos, bancários e fiscais; NUNCA pode decretar interceptação telefônica."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000086",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "48d32ff2-c2d4-45b0-b597-308cd1e32e60",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Tribunais",
      "formato": "multipla_escolha",
      "enunciado": "Sobre o Mandado de Segurança Coletivo (art. 5º, LXX, CF/88), possui legitimidade para impetrá-lo a associação que esteja:",
      "alternativas": [
        {"id": "A", "texto": "legalmente constituída e em funcionamento há pelo menos 6 meses."},
        {"id": "B", "texto": "legalmente constituída e em funcionamento há pelo menos 1 ano, em defesa dos interesses de seus membros ou associados."},
        {"id": "C", "texto": "registrada no sindicato da categoria há pelo menos 2 anos, mediante autorização assemblear individual."},
        {"id": "D", "texto": "em funcionamento há 3 anos, dispensada a pertinência temática com os fins sociais."}
      ],
      "gabarito": "B",
      "comentario": "Art. 5º, LXX, da CF/88 (Legitimados do MS Coletivo):\n\n• Partido político com representação no Congresso Nacional.\n• Organização sindical, entidade de classe ou **associação legalmente constituída e em funcionamento há pelo menos 1 ANO** (a exigência de 1 ano só vale para a associação!).",
      "ponto_chave": "MS Coletivo: associação exige mínimo de 1 ano de funcionamento; partido exige representação no CN."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000087",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "22b36795-3e34-4283-a400-b1d3b3b88dc3",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Ao contrário da extradição, que consiste na entrega de indivíduo a outro Estado soberano para responder a processo ou cumprir pena, a expulsão e a deportação decorrem de atos unilaterais de retirada compulsória de estrangeiro do território nacional.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Distinção da Lei de Migração:\n\n• **Extradição:** entrega a pedido de outro país (cooperação penal internacional).\n• **Deportação:** retirada por entrada/estada irregular (não impede retorno após regularização).\n• **Expulsão:** retirada por crime grave ou atentado à segurança nacional.",
      "ponto_chave": "Extradição = pedido de outro país. Deportação/Expulsão = retirada unilateral."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000088",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "df58909e-b2c0-40a5-aa56-891efb13244e",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "A liberdade de associação prevista na Constituição Federal assegura que:",
      "alternativas": [
        {"id": "A", "texto": "ninguém poderá ser compelido a associar-se ou a permanecer associado."},
        {"id": "B", "texto": "a criação de associações depende de prévia autorização do Ministério Público."},
        {"id": "C", "texto": "é lícita a associação de caráter paramilitar, desde que sem fins lucrativos."},
        {"id": "D", "texto": "as entidades associativas representam seus filiados judicialmente mesmo sem autorização."}
      ],
      "gabarito": "A",
      "comentario": "Art. 5º, XVII a XXI, da CF/88:\n\n• A) Correto: art. 5º, XX (ninguém é obrigado a associar-se ou permanecer associado).\n• B) Errado: criação independe de autorização (art. 5º, XVIII).\n• C) Errado: vedada associação de caráter paramilitar (art. 5º, XVII).\n• D) Errado: representação judicial/extrajudicial pelas associações exige **autorização expressa** (art. 5º, XXI).",
      "ponto_chave": "Associação: independe de autorização para criar; depende de autorização expressa para representar filiados."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000089",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "48d32ff2-c2d4-45b0-b597-308cd1e32e60",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "O prazo decadencial para impetração de Mandado de Segurança contra ato de autoridade coatora é de:",
      "alternativas": [
        {"id": "A", "texto": "30 dias contados da ciência do ato impugnado."},
        {"id": "B", "texto": "60 dias contados da publicação no Diário Oficial."},
        {"id": "C", "texto": "120 dias contados da ciência, pelo interessado, do ato impugnado."},
        {"id": "D", "texto": "5 anos, por ser garantia constitucional imprescritível."}
      ],
      "gabarito": "C",
      "comentario": "Art. 23 da Lei nº 12.016/2009 (Lei do MS): o direito de requerer mandado de segurança extinguir-se-á decorridos **120 dias**, contados da ciência, pelo interessado, do ato impugnado.\n\n• Atenção: é prazo **decadencial** (não se suspende nem se interrompe) e o STF já confirmou sua constitucionalidade (Súmula 632 STF).",
      "ponto_chave": "Prazo do MS = 120 dias (decadencial, Súmula 632 STF)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000090",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "395967ad-4d0e-4da4-9561-038d582c0c29",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A prática do racismo constitui crime inafiançável e imprescritível, sujeito à pena de reclusão, nos termos da lei.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Art. 5º, XLII, da CF/88.\n\n• **Inafiançáveis e Imprescritíveis (RGA):** **R**acismo e ação de **G**rupos **A**rmados contra a ordem constitucional e o Estado Democrático.\n• **Inafiançáveis e Insuscetíveis de graça ou anistia (3TH):** Tortura, Tráfico, Terrorismo e Hediondos (mas esses PRESCREVEM!).",
      "ponto_chave": "RGA = Inafiançável + Imprescritível. 3TH = Inafiançável + Sem graça/anistia (mas prescreve)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000091",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "a8563d28-ba60-4c21-9977-dc9bec4e1ccd",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Um fiscal tributário ingressa na residência particular de um contribuinte, às 14h de uma terça-feira, sem consentimento do morador e munido apenas de ordem administrativa da Secretaria da Fazenda. Tal ingresso é:",
      "alternativas": [
        {"id": "A", "texto": "lícito, pois ocorreu durante o dia e em exercício de poder de polícia."},
        {"id": "B", "texto": "ilícito, pois sem consentimento do morador fora de flagrante, desastre ou socorro, exige-se determinação JUDICIAL."},
        {"id": "C", "texto": "lícito se houver suspeita de sonegação fiscal de valor elevado."},
        {"id": "D", "texto": "lícito apenas se acompanhado por duas testemunhas vizinhas."}
      ],
      "gabarito": "B",
      "comentario": "Art. 5º, XI, da CF/88: a Constituição exige **determinação JUDICIAL** (reserva de jurisdição) durante o dia. Ordem de autoridade administrativa, fiscal ou policial (mesmo delegado) não autoriza ingresso forçado fora de flagrante, desastre ou socorro.",
      "ponto_chave": "Mandado de busca domiciliar = SOMENTE determinação JUDICIAL (nunca administrativa)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000092",
    "card_type": "carousel",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "a8563d28-ba60-4c21-9977-dc9bec4e1ccd",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "exceptions",
      "title": "Casa Inviolável: As 4 Únicas Exceções",
      "subtitle": "Art. 5º, XI da CF/88 sem furos de jurisprudência",
      "legal_basis": "Art. 5º, XI, CF/88 • Tema 280 STF",
      "handle": "@papiro.constitucional",
      "slides": [
        {
          "layout": "cover",
          "badge": "CONSTITUCIONAL • BLINDAGEM DE EXCEÇÕES",
          "heading": "Ordem do Delegado autoriza entrar na casa de dia?",
          "highlight": "Nem delegado nem auditor fiscal: só ordem JUDICIAL entra fora de flagrante, desastre ou socorro.",
          "footer_hint": "Deslize 6 telas para dominar o Art. 5º, XI →"
        },
        {
          "layout": "standard",
          "heading": "1. Regra Geral",
          "bullets": [
            "**Inviolabilidade:** ninguém pode entrar na casa sem consentimento do morador.",
            "**Conceito de casa:** residência, quarto de hotel ocupado, escritório/consultório fechado ao público."
          ]
        },
        {
          "layout": "comparison",
          "heading": "2. Horário das Exceções",
          "left": {
            "title": "QUALQUER HORA (DIA OU NOITE)",
            "items": [
              "Flagrante delito",
              "Desastre",
              "Prestar socorro"
            ]
          },
          "right": {
            "title": "SOMENTE DURANTE O DIA",
            "items": [
              "Determinação JUDICIAL",
              "Proibida ordem administrativa",
              "Se iniciar de dia, pode terminar após anoitecer (doutrina)"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. Flagrante em Crime Permanente",
          "bullets": [
            "**Regra do STF (Tema 280):** em crimes permanentes (ex.: tráfico em depósito), o ingresso forçado sem mandado exige **fundadas razões** justificadas a posteriori.",
            "**Consentimento:** se o morador autorizar, deve ser voluntário e sem coação."
          ],
          "callout": {
            "type": "trap",
            "text": "Denúncia anônima isolada NÃO basta para invadir domicílio sem mandado judicial."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na prova",
          "statement": "“Em caso de desastre, a entrada forçada em domicílio alheio sem consentimento só pode ocorrer durante o dia.”",
          "verdict": "ERRADO",
          "reason": "Desastre, flagrante e prestação de socorro autorizam o ingresso a qualquer hora do dia ou da noite."
        },
        {
          "layout": "summary",
          "heading": "5. Bizu de Bolso",
          "bullets": [
            "**Qualquer hora:** Flagrante, Desastre, Socorro.",
            "**Só de dia:** Ordem Judicial.",
            "**Nunca:** Ordem de delegado, fiscal ou CPI."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000093",
    "card_type": "carousel",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "48d32ff2-c2d4-45b0-b597-308cd1e32e60",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "versus",
      "title": "Remédios Constitucionais: HC vs. MS vs. HD",
      "subtitle": "Objeto, gratuidade e necessidade de advogado",
      "legal_basis": "Art. 5º, LXVIII, LXIX, LXXII e LXXVII, CF/88",
      "handle": "@papiro.constitucional",
      "slides": [
        {
          "layout": "cover",
          "badge": "CONSTITUCIONAL • DUELO DE BANCA",
          "heading": "Qual remédio é gratuito e qual dispensa advogado?",
          "highlight": "FGV e Cebraspe trocam os requisitos de gratuidade e capacidade postulatória o tempo todo.",
          "footer_hint": "Deslize 6 telas para comparar os 3 →"
        },
        {
          "layout": "standard",
          "heading": "1. Objeto de Cada Um",
          "bullets": [
            "**Habeas Corpus (HC):** liberdade de **locomoção** (ir, vir e ficar).",
            "**Habeas Data (HD):** acesso ou retificação de dados relativos à **própria pessoa** do impetrante.",
            "**Mandado de Segurança (MS):** direito líquido e certo **não amparado por HC nem HD** (caráter residual)."
          ]
        },
        {
          "layout": "comparison",
          "heading": "2. Duelo: Custas e Advogado",
          "left": {
            "title": "HC E HD (GRATUITOS)",
            "items": [
              "HC: Gratuito + SEM advogado",
              "HD: Gratuito + EXIGE advogado",
              "HD exige recusa prévia (Súmula 2 STJ)"
            ]
          },
          "right": {
            "title": "MS E MI (PAGAM CUSTAS)",
            "items": [
              "MS: Paga custas + EXIGE advogado",
              "MS: Prazo de 120 dias",
              "Não cabe dilação probatória no MS"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. Furos que Derrubam na Prova",
          "bullets": [
            "**Pessoa Jurídica no HC:** PJ NÃO pode ser paciente (não tem liberdade física), mas **pode impetrar HC** em favor de pessoa física!",
            "**Direito de certidão (Art. 5º, XXXIV, b):** negativa ilegal de certidão para defesa de direito usa **Mandado de Segurança** (e não HD!)."
          ],
          "callout": {
            "type": "trap",
            "text": "Se a prova pedir acesso a dados de TERCEIRO ou certidão comum, NÃO cabe Habeas Data!"
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“O Habeas Data dispensa advogado por ser ação constitucional gratuita.”",
          "verdict": "ERRADO",
          "reason": "Embora gratuito, o Habeas Data exige advogado. Apenas o Habeas Corpus dispensa advogado."
        },
        {
          "layout": "summary",
          "heading": "5. Mapa Rápido",
          "bullets": [
            "**HC:** Locomoção | Gratuito | Sem advogado.",
            "**HD:** Dados próprios (+ recusa) | Gratuito | Com advogado.",
            "**MS:** Residual (120 dias) | Custas | Com advogado."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000094",
    "card_type": "carousel",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "9692f6f6-d118-4abe-ba51-c03efc3415e8",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "case_law",
      "title": "Sigilo de Dados vs. Interceptação Telefônica",
      "subtitle": "O que o juiz e a CPI podem quebrar segundo o STF",
      "legal_basis": "Art. 5º, XII e Art. 58, § 3º, CF/88",
      "handle": "@papiro.constitucional",
      "slides": [
        {
          "layout": "cover",
          "badge": "CONSTITUCIONAL • JURISPRUDÊNCIA DECODIFICADA",
          "heading": "CPI pode grampear telefone?",
          "highlight": "Entenda a linha exata do STF entre dados passados e escuta em tempo real.",
          "footer_hint": "Deslize 6 telas para decodificar →"
        },
        {
          "layout": "standard",
          "heading": "1. O Texto Constitucional (Art. 5º, XII)",
          "bullets": [
            "É inviolável o sigilo da correspondência e das comunicações telegráficas, de dados e das comunicações telefônicas.",
            "**Ressalva expressa:** 'no último caso (telefônicas), por **ordem judicial**, nas hipóteses da lei, para **investigação criminal** ou **instrução processual penal**'."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. A Tradução do STF",
          "bullets": [
            "**Comunicação telefônica (conversa em tempo real / grampo):** SÓ JUIZ pode autorizar (reserva de jurisdição absoluta).",
            "**Dados telefônicos (extrato de chamadas, datas, horários):** CPI **PODE** quebrar diretamente, pois tem poderes de investigação próprios de autoridades judiciais."
          ]
        },
        {
          "layout": "standard",
          "heading": "3. O que a CPI NÃO Pode Fazer (Reserva de Jurisdição)",
          "bullets": [
            "Interceptação telefônica (grampo).",
            "Busca e apreensão domiciliar.",
            "Prisão (salvo em flagrante delito!)."
          ],
          "callout": {
            "type": "trap",
            "text": "CPI pode quebrar sigilo BANCÁRIO, FISCAL e DE DADOS TELEFÔNICOS sem pedir ao juiz!"
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“Por possuir poderes de investigação próprios de autoridades judiciais, a CPI pode decretar interceptação telefônica de investigados.”",
          "verdict": "ERRADO",
          "reason": "Interceptação telefônica está sob reserva absoluta de jurisdição (exclusiva do Poder Judiciário)."
        },
        {
          "layout": "summary",
          "heading": "5. Resumo STF",
          "bullets": [
            "**CPI PODE:** quebrar sigilo bancário, fiscal e dados telefônicos; prender em flagrante.",
            "**CPI NÃO PODE:** grampo, busca domiciliar, prisão preventiva."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000095",
    "card_type": "carousel",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "395967ad-4d0e-4da4-9561-038d582c0c29",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "archetype": "numbers_map",
      "title": "Mandados de Criminalização (RGA vs. 3TH)",
      "subtitle": "Inafiançáveis, imprescritíveis e sem graça/anistia",
      "legal_basis": "Art. 5º, XLII, XLIII e XLIV, CF/88",
      "handle": "@papiro.constitucional",
      "slides": [
        {
          "layout": "cover",
          "badge": "CONSTITUCIONAL • PRAZOS E QUÓRUNS",
          "heading": "Crime hediondo é imprescritível?",
          "highlight": "Esse erro de mistura entre os incisos XLII, XLIII e XLIV derruba metade da sala.",
          "footer_hint": "Deslize 6 telas para nunca mais misturar →"
        },
        {
          "layout": "standard",
          "heading": "1. Regra Geral no Brasil",
          "bullets": [
            "No Brasil, a regra é que os crimes **prescrevem** e comportam fiança/benefícios, **salvo** as exceções expressas na Constituição."
          ]
        },
        {
          "layout": "comparison",
          "heading": "2. Duelo RGA vs. 3TH",
          "left": {
            "title": "RGA (IMPRESCRITÍVEIS)",
            "items": [
              "Racismo (XLII)",
              "Grupos Armados contra ordem constitucional (XLIV)",
              "Inafiançáveis + Imprescritíveis"
            ]
          },
          "right": {
            "title": "3TH (PRESCRITÍVEIS!)",
            "items": [
              "Tortura, Tráfico, Terrorismo, Hediondos",
              "Inafiançáveis + Sem graça ou anistia",
              "Atenção: ELES PRESCREVEM!"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. Detalhes de Prova",
          "bullets": [
            "**Indulto no 3TH:** embora a CF cite apenas 'graça ou anistia', o STF e a Lei 8.072 também vedam o indulto aos 3TH.",
            "**Pena do Racismo:** sujeito à pena de **reclusão** (nunca detenção!)."
          ],
          "callout": {
            "type": "trap",
            "text": "Todos os dois grupos (RGA e 3TH) são INAFIANÇÁVEIS!"
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“Os crimes hediondos são imprescritíveis e insuscetíveis de graça ou anistia.”",
          "verdict": "ERRADO",
          "reason": "Hediondos são inafiançáveis e insuscetíveis de graça/anistia, mas NÃO são imprescritíveis (prescrevem normalmente)."
        },
        {
          "layout": "summary",
          "heading": "5. Bizu de Bolso",
          "bullets": [
            "**RGA:** Inafiançável + **Imprescritível**.",
            "**3TH:** Inafiançável + **Sem graça/anistia** (prescreve!)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000096",
    "card_type": "short_post",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "df58909e-b2c0-40a5-aa56-891efb13244e",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "autor": "Prof. Constitucional",
      "texto": "Reunião vs. Associação (Art. 5º):\n\n• Reunião: SEM autorização, exige só PRÉVIO AVISO.\n• Associação: criação SEM autorização, dissolução só com TRÂNSITO EM JULGADO, suspensão por decisão judicial.",
      "tag": "Direitos Fundamentais"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000097",
    "card_type": "short_post",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "22b36795-3e34-4283-a400-b1d3b3b88dc3",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "autor": "Prof. Constitucional",
      "texto": "Extradição em 3 linhas (Art. 5º, LI e LII):\n\n• Brasileiro NATO: NUNCA é extraditado.\n• Brasileiro NATURALIZADO: crime comum ANTES da naturalização, ou tráfico ilícito de drogas a qualquer tempo.\n• Estrangeiro: NÃO por crime político ou de opinião.",
      "tag": "Extradição"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000098",
    "card_type": "poll",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "a8563d28-ba60-4c21-9977-dc9bec4e1ccd",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "pergunta": "Um policial com mandado judicial de busca domiciliar pode ingressar na residência às 23h sem consentimento do morador?",
      "opcoes": [
        {"id": "A", "texto": "Sim, pois possui ordem judicial."},
        {"id": "B", "texto": "Não, ordem judicial só autoriza durante o DIA."}
      ],
      "gabarito": "B",
      "explicacao": "Art. 5º, XI, da CF/88: o cumprimento de determinação judicial sem consentimento do morador é permitido exclusivamente durante o DIA. À noite, só flagrante delito, desastre ou socorro."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000099",
    "card_type": "poll",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "395967ad-4d0e-4da4-9561-038d582c0c29",
    "difficulty_tier": "fgv",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "pergunta": "Homicídio culposo na direção de veículo automotor é julgado pelo Tribunal do Júri?",
      "opcoes": [
        {"id": "A", "texto": "Sim, por envolver vida humana."},
        {"id": "B", "texto": "Não, o Júri julga apenas crimes DOLOSOS contra a vida."}
      ],
      "gabarito": "B",
      "explicacao": "Art. 5º, XXXVIII, d, da CF/88: a competência constitucional mínima do Tribunal do Júri abrange apenas os crimes DOLOSOS contra a vida (homicídio doloso, infanticídio, aborto e induzimento/instigação/auxílio ao suicídio ou automutilação)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000100",
    "card_type": "photo_post",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "a8563d28-ba60-4c21-9977-dc9bec4e1ccd",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.prf",
      "titulo": "Formatura UNIPRF · Polícia Rodoviária Federal",
      "image_url": "assets/reels/prf-formatura.jpg",
      "legenda": "Art. 5º dominado é ponto garantido em quase toda prova do país. Mantenha a ofensiva acesa hoje.",
      "tag": "Motivação · PRF"
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-200-lote-04')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
