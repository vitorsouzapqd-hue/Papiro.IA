-- Lote 5 de 8 (25 cards) · Direito Administrativo (todos os 6 tópicos folha)
do $seed$
declare
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-200-lote-05') then
    return;
  end if;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9300-000000000101",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "aac3127d-0266-4c0f-a8e0-1b92832accc6",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Os cinco requisitos de validade do ato administrativo são competência, finalidade, forma, motivo e objeto, sendo a competência e a finalidade sempre vinculadas, ainda que se trate de ato discricionário.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Mnemônico **CO-FI-FO-MO-OB** (Lei 4.717/65, art. 2º):\n\n• **Sempre vinculados:** Competência, Finalidade (em sentido estrito = interesse público) e Forma (em regra).\n• **Podem ser discricionários:** Motivo e Objeto (mérito administrativo).",
      "ponto_chave": "CO-FI-FO = vinculados em regra; MO-OB = formam o mérito nos atos discricionários."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000102",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "dad9328f-592e-41eb-8bd8-46019af816ec",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Todos os atos administrativos possuem o atributo da autoexecutoriedade, razão pela qual a Administração pode cobrar diretamente suas multas pecuniárias sem recorrer ao Poder Judiciário.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Atributos **PATI** (Presunção de legitimidade, Autoexecutoriedade, Tipicidade, Imperatividade):\n\n• **Presunção e Tipicidade:** presentes em todos os atos (em regra).\n• **Imperatividade e Autoexecutoriedade:** NÃO estão em todos os atos! A cobrança forçada de multas, por exemplo, exige execução fiscal judicial.",
      "ponto_chave": "Multa administrativa NÃO tem autoexecutoriedade para cobrança forçada."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000103",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "177c56d2-5a57-4a38-a2fd-ffc4d5f65562",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Tribunais",
      "formato": "certo_errado",
      "enunciado": "Conforme a Súmula 473 do STF, a Administração pode anular seus próprios atos, quando eivados de vícios que os tornam ilegais, porque deles não se originam direitos, ou revogá-los, por motivo de conveniência ou oportunidade, respeitados os direitos adquiridos.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Texto literal da Súmula 473 do STF (Princípio da Autotutela).\n\n• **Anulação:** vício de legalidade (ex tunc).\n• **Revogação:** mérito administrativo (ex nunc), respeitados direitos adquiridos.",
      "ponto_chave": "Súmula 473 STF: Ilegalidade = anula. Mérito = revoga (respeitando direito adquirido)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000104",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "755d0677-fbc9-44eb-ae8c-e612e8c46fee",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Nos termos do art. 55 da Lei nº 9.784/1999, em decisão na qual se evidencie não acarretarem lesão ao interesse público nem prejuízo a terceiros, os atos que apresentarem defeitos sanáveis poderão ser:",
      "alternativas": [
        {"id": "A", "texto": "revogados com efeitos retroativos pelo Poder Judiciário."},
        {"id": "B", "texto": "convalidados pela própria Administração."},
        {"id": "C", "texto": "cassados independentemente de contraditório."},
        {"id": "D", "texto": "convertidos em atos vinculados por decreto."}
      ],
      "gabarito": "B",
      "comentario": "Art. 55 da Lei 9.784/99:\n\n• **Convalidação (saneamento):** alcança vícios sanáveis (**competência** quanto à pessoa, salvo exclusiva, e **forma**, salvo essencial), sem lesão ao interesse público nem prejuízo a terceiros.\n• Efeitos da convalidação: **ex tunc** (retroage à data do ato).",
      "ponto_chave": "FOCO na convalidação: FOrma (não essencial) e COmpetência (não exclusiva)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000105",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "e048fd16-6a58-4e81-a25f-b8959f709cc2",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a alternativa que apresenta corretamente um exemplo de ato administrativo VINCULADO e um exemplo de ato DISCRICIONÁRIO, respectivamente:",
      "alternativas": [
        {"id": "A", "texto": "Autorização de porte de arma e concessão de aposentadoria compulsória por idade."},
        {"id": "B", "texto": "Licença para construir (preenchidos os requisitos legais) e autorização de uso de bem público."},
        {"id": "C", "texto": "Permissão de uso de bem público e homologação de licitação."},
        {"id": "D", "texto": "Revogação de ato precário e alvará de funcionamento."}
      ],
      "gabarito": "B",
      "comentario": "Classificação clássica dos atos negociais:\n\n• **Licença:** ato **vinculado** e definitivo (se o particular preenche os requisitos legais, tem direito à licença).\n• **Autorização:** ato **discricionário** e precário (Administração avalia conveniência/oportunidade e pode revogar).",
      "ponto_chave": "Licença = vinculada e definitiva. Autorização = discricionária e precária."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000106",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "c6998f08-5d20-4a50-b5e6-5ff0f7eeee27",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Determinado particular recebeu licença regular para explorar um estabelecimento comercial, mas passou a descumprir as condições legais impostas para o funcionamento da atividade. A retirada do ato pela Administração por culpa superveniente do beneficiário denomina-se:",
      "alternativas": [
        {"id": "A", "texto": "caducidade."},
        {"id": "B", "texto": "contraposição."},
        {"id": "C", "texto": "cassação."},
        {"id": "D", "texto": "revogação."}
      ],
      "gabarito": "C",
      "comentario": "Formas de extinção do ato administrativo:\n\n• **Cassação:** beneficiário **descumpre condições** que devia manter (ilegalidade superveniente por culpa do particular).\n• **Caducidade:** **lei nova** torna o ato incompatível (ilegalidade superveniente por mudança normativa).\n• **Contraposição (derrubada):** novo ato com efeitos opostos extingue o anterior (ex.: exoneração extingue nomeação).",
      "ponto_chave": "Particular descumpriu = Cassação. Lei nova proibiu = Caducidade. Ato oposto = Contraposição."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000107",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "aac3127d-0266-4c0f-a8e0-1b92832accc6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A remoção de um servidor público efetivo para localidade distante, praticada formalmente por autoridade competente, mas com o objetivo oculto de puni-lo por desavença pessoal, configura desvio de finalidade e torna o ato nulo.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Vício no elemento **Finalidade** (desvio de finalidade / desvio de poder): o agente tem competência para praticar o ato, mas o utiliza para fim diverso do interesse público previsto na lei (ex.: perseguição ou favorecimento).\n\n• É vício **INSANÁVEL** (não admite convalidação)!",
      "ponto_chave": "Desvio de finalidade = usa competência legal com fim ilícito/pessoal (vício insanável)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000108",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "dad9328f-592e-41eb-8bd8-46019af816ec",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "O atributo pelo qual o ato administrativo se impõe a terceiros, criando obrigações ou restrições unilateralmente, independentemente da concordância do administrado, denomina-se:",
      "alternativas": [
        {"id": "A", "texto": "imperatividade."},
        {"id": "B", "texto": "tipicidade."},
        {"id": "C", "texto": "presunção de veracidade."},
        {"id": "D", "texto": "autoexecutoriedade."}
      ],
      "gabarito": "A",
      "comentario": "Atributos PATI:\n\n• **Imperatividade (poder extroverso):** impõe obrigações unilateralmente sem depender da concordância do particular.\n• **Tipicidade:** ato deve corresponder a figuras definidas previamente em lei.\n• **Autoexecutoriedade:** execução direta sem precisar ir ao Judiciário antes.",
      "ponto_chave": "Imperatividade = impõe obrigação sem concordância do particular (não existe em atos enunciativos/negociais)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000109",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "177c56d2-5a57-4a38-a2fd-ffc4d5f65562",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "O direito da Administração de anular os atos administrativos de que decorram efeitos favoráveis para os destinatários decai em cinco anos, contados da data em que foram praticados, ainda que comprovada má-fé do beneficiário.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Art. 54 da Lei nº 9.784/1999:\n\n• Prazo decadencial de **5 anos** para anular atos favoráveis ao administrado, **SALVO comprovada MÁ-FÉ**!",
      "ponto_chave": "Art. 54 Lei 9.784/99: decadência de 5 anos para anular atos favoráveis, salvo MÁ-FÉ."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000110",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "755d0677-fbc9-44eb-ae8c-e612e8c46fee",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Em regra, não são passíveis de convalidação pela Administração Pública os atos administrativos que contenham vícios nos elementos motivo, objeto ou finalidade.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Somente os vícios de **FOrma** (não essencial) e **COmpetência** (não exclusiva/em razão da matéria) são convalidáveis (FOCO!).\n\n• Vícios em **Finalidade, Motivo e Objeto** são insanáveis (exigem anulação).",
      "ponto_chave": "Vício em Motivo, Objeto ou Finalidade = insanável (não convalida)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000111",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "e048fd16-6a58-4e81-a25f-b8959f709cc2",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "De acordo com a Teoria dos Motivos Determinantes, se uma autoridade pública exonera um ocupante de cargo em comissão (ato livre/dispensável de motivação), mas declara expressamente no ato que o motivo é falta de verba orçamentária:",
      "alternativas": [
        {"id": "A", "texto": "a validade do ato independe da veracidade do motivo, pois a exoneração é livre."},
        {"id": "B", "texto": "a autoridade vincula-se ao motivo declarado, tornando o ato nulo se ficar provado que o motivo era falso ou inexistente."},
        {"id": "C", "texto": "o ato é apenas revogável por conveniência, sem possibilidade de controle judicial."},
        {"id": "D", "texto": "ocorre convalidação tácita do motivo declarado após 30 dias."}
      ],
      "gabarito": "B",
      "comentario": "Teoria dos Motivos Determinantes:\n\n• Mesmo quando a lei não exigia motivação (como exoneração ad nutum), **se o agente motivou**, fica vinculado à veracidade e existência daqueles fatos.\n• Motivo falso ou inexistente -> **ato NULO** (passível de anulação judicial).",
      "ponto_chave": "Teoria dos Motivos Determinantes: motivou, vinculou (motivo falso = ato nulo)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000112",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "c6998f08-5d20-4a50-b5e6-5ff0f7eeee27",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A edição de uma nova lei que passe a proibir atividade anteriormente autorizada por ato administrativo válido provoca a extinção desse ato por caducidade.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "**Caducidade:** retirada do ato administrativo porque sobreveio **norma jurídica superior** (lei nova) que tornou inadmissível a situação antes permitida.",
      "ponto_chave": "Lei nova incompatível com ato anterior válido = caducidade."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000113",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "aac3127d-0266-4c0f-a8e0-1b92832accc6",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Sobre a delegação de competência prevista nos arts. 12 e 13 da Lei nº 9.784/1999, NÃO pode ser objeto de delegação:",
      "alternativas": [
        {"id": "A", "texto": "a prática de atos administrativos ordinatórios por órgãos de mesmo nível hierárquico."},
        {"id": "B", "texto": "a edição de atos de caráter normativo, a decisão de recursos administrativos e as matérias de competência exclusiva."},
        {"id": "C", "texto": "a autorização de férias de servidores subordinados."},
        {"id": "D", "texto": "a assinatura de certidões cadastrais a chefe de setor."}
      ],
      "gabarito": "B",
      "comentario": "Art. 13 da Lei 9.784/99 (Mnemônico **CE-NO-RA** (não podem ser delegados):\n\n• **CE:** Competência **E**xclusiva.\n• **NO:** Atos de caráter **NO**rmativo.\n• **RA:** Decisão de **R**ecursos **A**dministrativos.",
      "ponto_chave": "CE-NO-RA não delega: Competência Exclusiva, Normativo, Recurso Administrativo."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000114",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "dad9328f-592e-41eb-8bd8-46019af816ec",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "A presunção de legitimidade dos atos administrativos produz como consequência processual imediata:",
      "alternativas": [
        {"id": "A", "texto": "a impossibilidade absoluta de o Poder Judiciário anular o ato."},
        {"id": "B", "texto": "a inversão do ônus da prova, cabendo ao particular demonstrar eventual ilegalidade do ato."},
        {"id": "C", "texto": "a dispensa de processo administrativo disciplinar para demissão de servidor estável."},
        {"id": "D", "texto": "a irrevogabilidade automática dos atos discricionários."}
      ],
      "gabarito": "B",
      "comentario": "Presunção de legitimidade/veracidade é **relativa (iuris tantum)**: admite prova em contrário, mas **inverte o ônus da prova** (quem alega a ilegalidade é quem precisa provar).",
      "ponto_chave": "Presunção de legitimidade = relativa (iuris tantum) + inverte o ônus da prova."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000115",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "177c56d2-5a57-4a38-a2fd-ffc4d5f65562",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "NÃO é passível de revogação pela Administração Pública, por já ter exaurido seus efeitos ou por ausência de mérito administrativo, o ato:",
      "alternativas": [
        {"id": "A", "texto": "discricionário precário de autorização de uso de praça pública."},
        {"id": "B", "texto": "vinculado, o ato já consumado ou o que gerou direito adquirido."},
        {"id": "C", "texto": "discricionário pendente de execução em contrato temporário."},
        {"id": "D", "texto": "ordinatório interno de redistribuição de horários."}
      ],
      "gabarito": "B",
      "comentario": "Limites ao poder de revogar (mnemônico **V-I-C-I-D-A**):\n\n• **V**inculados (não há mérito).\n• **I**legais (devem ser anulados).\n• **C**onsumados (já produziram todos os efeitos).\n• **I**ntegrantes de procedimento (preclusos).\n• **D**ireitos **A**dquiridos.",
      "ponto_chave": "Não se revoga: ato vinculado, ilegal, consumado, precluso ou com direito adquirido."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000116",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "755d0677-fbc9-44eb-ae8c-e612e8c46fee",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A convalidação de ato administrativo com vício sanável produz efeitos retroativos à data em que o ato convalidado foi originalmente praticado (efeitos ex tunc).",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Tanto a **anulação** quanto a **convalidação** produzem efeitos **ex tunc** (retroagem à origem do ato).\n\n• Apenas a **revogação** produz efeitos **ex nunc** (daqui para frente).",
      "ponto_chave": "Anulação e Convalidação = ex tunc. Revogação = ex nunc."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000117",
    "card_type": "carousel",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "aac3127d-0266-4c0f-a8e0-1b92832accc6",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "archetype": "mnemonic_deep",
      "title": "CO-FI-FO-MO-OB Sem Furos",
      "subtitle": "Quais requisitos são vinculados e quais aceitam convalidação",
      "legal_basis": "Art. 2º Lei 4.717/65 • Art. 55 Lei 9.784/99",
      "handle": "@papiro.administrativo",
      "slides": [
        {
          "layout": "cover",
          "badge": "ADMINISTRATIVO • MNEMÔNICO SEM FUROS",
          "heading": "Decorou CO-FI-FO-MO-OB, mas erra na prova?",
          "highlight": "Não basta saber a sigla: você precisa saber o que vincula, o que convalida e o que anula.",
          "footer_hint": "Deslize 6 telas para dominar os 5 requisitos →"
        },
        {
          "layout": "standard",
          "heading": "1. Os 3 Sempre Vinculados (CO-FI-FO)",
          "bullets": [
            "**COmpetência:** quem a lei autoriza a praticar (irrenunciável e imprescritível).",
            "**FInalidade:** sempre o interesse público (sentido amplo) ou o fim específico da lei.",
            "**FOrma:** modo de exteriorização (em regra escrita)."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. O Mérito Administrativo (MO-OB)",
          "bullets": [
            "**MOtivo:** situação de fato e de direito que autoriza o ato (não confundir com motivação!).",
            "**OBjeto:** o conteúdo / efeito jurídico imediato do ato.",
            "**Nos atos discricionários:** a margem de escolha (mérito) mora exatamente no **Motivo** e no **Objeto**."
          ],
          "callout": {
            "type": "law",
            "text": "Motivo (o fato que gera o ato) != Motivação (a exposição escrita dos motivos). Motivação integra a FORMA!"
          }
        },
        {
          "layout": "standard",
          "heading": "3. Quais Convalidam? (Regra do FOCO)",
          "bullets": [
            "**FOrma:** se não for essencial à validade do ato.",
            "**COmpetência:** quanto à pessoa, se não for exclusiva em razão da matéria.",
            "**Motivo, Objeto e Finalidade:** NUNCA convalidam!"
          ],
          "callout": {
            "type": "trap",
            "text": "Pegadinha clássica: Usurpador de função (quem nunca foi investido) gera ato INEXISTENTE ou nulo, não convalidável."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“O desvio de finalidade pode ser convalidado pela autoridade superior se não houver prejuízo financeiro.”",
          "verdict": "ERRADO",
          "reason": "Finalidade é vício insanável; só Forma e Competência (não exclusiva) admitem convalidação."
        },
        {
          "layout": "summary",
          "heading": "5. Tabela de Bolso",
          "bullets": [
            "**Vinculados:** CO-FI-FO.",
            "**Mérito:** MO-OB.",
            "**Convalidam:** FOCO (Forma + Competência)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000118",
    "card_type": "carousel",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "177c56d2-5a57-4a38-a2fd-ffc4d5f65562",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "case_law",
      "title": "Súmula 473 STF Decodificada",
      "subtitle": "Autotutela, anulação, revogação e prazo de 5 anos",
      "legal_basis": "Súmula 473 STF • Art. 54 Lei 9.784/99",
      "handle": "@papiro.administrativo",
      "slides": [
        {
          "layout": "cover",
          "badge": "ADMINISTRATIVO • JURISPRUDÊNCIA DECODIFICADA",
          "heading": "O Judiciário pode revogar ato do Executivo?",
          "highlight": "A Súmula 473 parece simples, mas esconde 3 limites que derrubam na hora da prova.",
          "footer_hint": "Deslize 6 telas para decodificar a 473 →"
        },
        {
          "layout": "standard",
          "heading": "1. Texto da Súmula 473 STF",
          "bullets": [
            "A Administração pode **anular** seus próprios atos, quando eivados de vícios que os tornam **ilegais**, porque deles não se originam direitos;",
            "ou **revogá-los**, por motivo de **conveniência ou oportunidade**, respeitados os **direitos adquiridos**, e ressalvada, em todos os casos, a apreciação judicial."
          ]
        },
        {
          "layout": "comparison",
          "heading": "2. Anulação vs. Revogação",
          "left": {
            "title": "ANULAÇÃO",
            "items": [
              "Motivo: Ilegalidade",
              "Quem faz: Adm. OU Judiciário",
              "Efeitos: Ex tunc (retroage)"
            ]
          },
          "right": {
            "title": "REVOGAÇÃO",
            "items": [
              "Motivo: Mérito (conveniência)",
              "Quem faz: SÓ a Administração",
              "Efeitos: Ex nunc (para frente)"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. Limites da Autotutela",
          "bullets": [
            "**Prazo decadencial (Art. 54 Lei 9.784/99):** **5 anos** para anular atos favoráveis ao administrado de boa-fé.",
            "**Contraditório:** se a anulação atingir esfera individual de interesses, exige prévio contraditório e ampla defesa.",
            "**Função atípica:** o Judiciário só revoga seus **próprios atos administrativos**, nunca os de outro Poder."
          ]
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“A Administração tem o prazo prescricional de 5 anos para anular ato favorável ao servidor, ainda que comprovada a má-fé deste.”",
          "verdict": "ERRADO",
          "reason": "O prazo é DECADENCIAL (não prescricional) e não corre quando comprovada a MÁ-FÉ."
        },
        {
          "layout": "summary",
          "heading": "5. Resumo 473",
          "bullets": [
            "**Ilegal:** Anula (Adm ou Juiz) | Ex tunc | 5 anos se boa-fé.",
            "**Inconveniente:** Revoga (só Adm) | Ex nunc | Respeita direito adquirido."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000119",
    "card_type": "carousel",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "c6998f08-5d20-4a50-b5e6-5ff0f7eeee27",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "versus",
      "title": "Cassação vs. Caducidade vs. Contraposição",
      "subtitle": "As 3 extinções que todo mundo confunde",
      "legal_basis": "Doutrina e Regime Jurídico dos Atos Administrativos",
      "handle": "@papiro.administrativo",
      "slides": [
        {
          "layout": "cover",
          "badge": "ADMINISTRATIVO • DUELO DE BANCA",
          "heading": "Culpa do particular ou mudança na lei?",
          "highlight": "FGV e FCC adoram cobrar casos práticos de cassação, caducidade e contraposição.",
          "footer_hint": "Deslize 6 telas para diferenciar as 3 →"
        },
        {
          "layout": "standard",
          "heading": "1. Cassação (Culpa do Beneficiário)",
          "bullets": [
            "O ato nasceu válido, mas o particular **descumpriu as condições** para sua manutenção.",
            "**Exemplo:** cassação de licença de hotel que virou casa de jogos ilegais."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Caducidade (Culpa da Lei Nova)",
          "bullets": [
            "O ato nasceu válido, mas **lei superveniente** tornou incompatível a situação antes permitida.",
            "**Exemplo:** nova lei municipal proíbe estacionamento rotativo onde havia permissão."
          ]
        },
        {
          "layout": "standard",
          "heading": "3. Contraposição (Ato Novo Oposto)",
          "bullets": [
            "Um novo ato administrativo, emitido com competência distinta, tem efeitos contrapostos e **derruba** o anterior.",
            "**Exemplo:** o ato de **exoneração** extingue o antigo ato de **nomeação**."
          ],
          "callout": {
            "type": "trap",
            "text": "Todas as três (cassação, caducidade e contraposição) são extinções de atos originalmente VÁLIDOS!"
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na FGV",
          "statement": "“A retirada de alvará de funcionamento porque o comerciante passou a desrespeitar normas sanitárias caracteriza caducidade.”",
          "verdict": "ERRADO",
          "reason": "Se houve descumprimento pelo beneficiário, o caso é de CASSAÇÃO (e não caducidade)."
        },
        {
          "layout": "summary",
          "heading": "5. Mapa Rápido",
          "bullets": [
            "**Cassação:** Particular descumpriu.",
            "**Caducidade:** Lei nova proibiu.",
            "**Contraposição:** Novo ato oposto derrubou."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000120",
    "card_type": "carousel",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "dad9328f-592e-41eb-8bd8-46019af816ec",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "trap_autopsy",
      "title": "Autópsia do PATI (Atributos do Ato)",
      "subtitle": "Quais atributos faltam em pareceres e multas",
      "legal_basis": "Atributos dos Atos Administrativos",
      "handle": "@papiro.administrativo",
      "slides": [
        {
          "layout": "cover",
          "badge": "ADMINISTRATIVO • AUTÓPSIA DE PEGADINHA",
          "heading": "Todo ato administrativo é autoexecutório?",
          "highlight": "Cuidado: dizer que todos os atos têm os 4 atributos do PATI zera a questão.",
          "footer_hint": "Deslize 6 telas para ver onde mora o furo →"
        },
        {
          "layout": "standard",
          "heading": "1. Os 4 Atributos (PATI)",
          "bullets": [
            "**P**resunção de legitimidade/veracidade: em todos os atos (relativa).",
            "**A**utoexecutoriedade: só quando a lei prevê ou há urgência.",
            "**T**ipicidade: impede atos inominados pela Administração.",
            "**I**mperatividade: impõe obrigações sem concordância do particular."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Onde FALTA Imperatividade",
          "bullets": [
            "**Atos enunciativos:** certidões, atestados, pareceres (não criam obrigações).",
            "**Atos negociais:** licenças, autorizações (o particular pediu o ato!)."
          ]
        },
        {
          "layout": "standard",
          "heading": "3. Onde FALTA Autoexecutoriedade",
          "bullets": [
            "**Cobrança de multas pecuniárias:** o Estado aplica a multa, mas não pode invadir a conta bancária do cidadão sem decisão judicial (execução fiscal).",
            "**Desapropriação sem acordo:** exige ação judicial."
          ],
          "callout": {
            "type": "trap",
            "text": "Autoexecutoriedade se divide em exigibilidade (meios indiretos, como multa) e executoriedade (força direta, como guinchar carro)."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“As certidões emitidas por órgãos públicos possuem o atributo da imperatividade.”",
          "verdict": "ERRADO",
          "reason": "Certidões são atos enunciativos; possuem presunção de veracidade, mas NÃO possuem imperatividade nem autoexecutoriedade."
        },
        {
          "layout": "summary",
          "heading": "5. Antídoto PATI",
          "bullets": [
            "**Em todos:** Presunção e Tipicidade.",
            "**Só nos restritivos/urgentes:** Imperatividade e Autoexecutoriedade."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000121",
    "card_type": "short_post",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "755d0677-fbc9-44eb-ae8c-e612e8c46fee",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "autor": "Prof. Administrativo",
      "texto": "Convalidação em 3 linhas:\n\n• Só convalida FOCO: FOrma (não essencial) e COmpetência (não exclusiva).\n• Exige: ausência de lesão ao interesse público e de prejuízo a terceiros.\n• Efeitos: ex tunc (retroativos).",
      "tag": "Convalidação"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000122",
    "card_type": "short_post",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "e048fd16-6a58-4e81-a25f-b8959f709cc2",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "autor": "Prof. Administrativo",
      "texto": "Licença vs. Autorização:\n\n• LICENÇA: vinculada e definitiva (ex.: CNH, licença para construir).\n• AUTORIZAÇÃO: discricionária e precária (ex.: porte de arma, uso de calçada).",
      "tag": "Atos Negociais"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000123",
    "card_type": "short_post",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "aac3127d-0266-4c0f-a8e0-1b92832accc6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "autor": "Prof. Administrativo",
      "texto": "Não se delega (CE-NO-RA, Art. 13 Lei 9.784/99):\n\n• Competência Exclusiva.\n• Atos de caráter Normativo.\n• Decisão de Recursos Administrativos.",
      "tag": "Competência"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000124",
    "card_type": "poll",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "177c56d2-5a57-4a38-a2fd-ffc4d5f65562",
    "difficulty_tier": "fgv",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "pergunta": "Um ato administrativo legal produziu todos os seus efeitos (ato consumado). A Administração ainda pode revogá-lo?",
      "opcoes": [
        {"id": "A", "texto": "Sim, por motivo de conveniência."},
        {"id": "B", "texto": "Não, atos consumados são irrevogáveis."}
      ],
      "gabarito": "B",
      "explicacao": "Ato consumado já exauriu seus efeitos jurídicos; como a revogação opera ex nunc (para frente), não há mais efeitos futuros a retirar. Portanto, ato consumado é irrevogável."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000125",
    "card_type": "poll",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "dad9328f-592e-41eb-8bd8-46019af816ec",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "pergunta": "A presunção de veracidade de um auto de infração de trânsito impede o motorista de provar em juízo que o radar estava desregulado?",
      "opcoes": [
        {"id": "A", "texto": "Não, a presunção é relativa (iuris tantum)."},
        {"id": "B", "texto": "Sim, por ser presunção absoluta."}
      ],
      "gabarito": "A",
      "explicacao": "A presunção de legitimidade e veracidade dos atos administrativos é RELATIVA (iuris tantum): ela apenas inverte o ônus da prova, permitindo que o particular demonstre o vício ou a inverdade dos fatos."
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-200-lote-05')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
