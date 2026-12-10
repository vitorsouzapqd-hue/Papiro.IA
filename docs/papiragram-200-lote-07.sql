-- Lote 7 de 8 (25 cards) · Direito Tributário (todos os 5 tópicos folha)
do $seed$
declare
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-200-lote-07') then
    return;
  end if;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9300-000000000151",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "583452a4-8271-4881-851e-7a35b39bbee6",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "Conforme a Constituição Federal, é facultado ao Poder Executivo, atendidas as condições e os limites estabelecidos em lei, alterar as alíquotas do Imposto de Importação (II), do Imposto de Exportação (IE), do IPI e do IOF.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Art. 153, § 1º, da CF/88 (Exceções à Legalidade para alteração de alíquotas): II, IE, IPI e IOF podem ter alíquotas alteradas por ato do Executivo (decreto), observados os limites da lei.\n\n• Lembrar também da CIDE-Combustíveis (reduzir e restabelecer) e ICMS-Monofásico sobre combustíveis (Convênio CONFAZ).",
      "ponto_chave": "II, IE, IPI e IOF: Executivo pode alterar alíquotas por decreto."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000152",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "a22189d1-6f01-4297-8320-6ff6e00a9a61",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "A majoração do Imposto sobre Produtos Industrializados (IPI) está dispensada tanto do princípio da anterioridade anual (de exercício) quanto do princípio da anterioridade nonagesimal (noventena).",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Art. 150, § 1º, da CF/88:\n\n• **IPI** é exceção APENAS à anterioridade **ANUAL** (pode ser cobrado no mesmo ano), mas **RESPEITA a NOVENTENA (90 dias)**!\n• Exceções às DUAS (cobrança imediata): **II, IE, IOF, IEG (Guerra) e Empréstimo Compulsório (Guerra/Calamidade)**.",
      "ponto_chave": "IPI fura só a anual, mas RESPEITA a noventena (90 dias)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000153",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "2f917811-62e2-41c6-9c5b-6bc42ba67870",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "A imunidade tributária recíproca prevista na Constituição Federal impede a cobrança de impostos sobre patrimônio, renda ou serviços uns dos outros entre União, Estados, Distrito Federal e Municípios, mas não alcança as taxas nem as contribuições de melhoria.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Art. 150, VI, 'a', da CF/88:\n\n• As imunidades do art. 150, VI, alcançam **EXCLUSIVAMENTE IMPOSTOS** (e não taxas, contribuições de melhoria ou contribuições especiais).",
      "ponto_chave": "Imunidade do art. 150, VI, CF afasta SOMENTE impostos (não afasta taxas)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000154",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "8f891aa8-9fc1-4053-8458-0629908fda1b",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "De acordo com a teoria pentapartite adotada pelo Supremo Tribunal Federal, as cinco espécies tributárias previstas no ordenamento brasileiro são:",
      "alternativas": [
        {"id": "A", "texto": "impostos, taxas, contribuições de melhoria, empréstimos compulsórios e contribuições especiais."},
        {"id": "B", "texto": "impostos, taxas, tarifas públicas, preços públicos e multas fiscais."},
        {"id": "C", "texto": "impostos, taxas, contribuições de melhoria, royalties e empréstimos compulsórios."},
        {"id": "D", "texto": "impostos, taxas, contribuições sociais, pedágios e anuidades."}
      ],
      "gabarito": "A",
      "comentario": "Teoria Pentapartite (STF):\n\n1. Impostos\n2. Taxas\n3. Contribuições de melhoria\n4. Empréstimos compulsórios (art. 148 CF)\n5. Contribuições especiais (art. 149 e 149-A CF).",
      "ponto_chave": "STF adota teoria pentapartite: 3 do CTN + Empréstimos Compulsórios + Contribuições Especiais."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000155",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "1ab96a8e-f760-4d26-bca4-f3e6cdd6abb7",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Nos termos do Código Tributário Nacional, o lançamento tributário em que o sujeito passivo antecipa o pagamento sem prévio exame da autoridade administrativa, ficando sujeito à ulterior verificação, denomina-se lançamento:",
      "alternativas": [
        {"id": "A", "texto": "de ofício (direto)."},
        {"id": "B", "texto": "por declaração (misto)."},
        {"id": "C", "texto": "por homologação (autolançamento)."},
        {"id": "D", "texto": "por arbitramento."}
      ],
      "gabarito": "C",
      "comentario": "Art. 150 do CTN (**Lançamento por Homologação**): contribuinte apura e **antecipa o pagamento** sem exame prévio do Fisco (ex.: IR, ICMS, IPI, ISS).",
      "ponto_chave": "Antecipou o pagamento sem exame prévio = Lançamento por Homologação (Art. 150 CTN)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000156",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "583452a4-8271-4881-851e-7a35b39bbee6",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Segundo o Código Tributário Nacional (art. 97, § 2º), NÃO constitui majoração de tributo para fins do princípio da reserva legal:",
      "alternativas": [
        {"id": "A", "texto": "a alteração da base de cálculo que torne o tributo mais oneroso."},
        {"id": "B", "texto": "a atualização do valor monetário da respectiva base de cálculo."},
        {"id": "C", "texto": "a ampliação da alíquota do Imposto de Renda."},
        {"id": "D", "texto": "a criação de nova hipótese de incidência."}
      ],
      "gabarito": "B",
      "comentario": "Art. 97, § 2º, CTN + Súmula 160 STJ: a mera **correção monetária** da base de cálculo (limitada aos índices oficiais de inflação) pode ser feita por **decreto**.\n\n• Alterar o prazo de vencimento de tributo e atualizar obrigações acessórias também não exigem lei em sentido estrito!",
      "ponto_chave": "Correção monetária da base de cálculo + prazo de pagamento = pode por decreto."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000157",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "a22189d1-6f01-4297-8320-6ff6e00a9a61",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "A alteração na legislação do Imposto de Renda (IR) que aumente suas alíquotas publicada em 15 de dezembro produzirá efeitos:",
      "alternativas": [
        {"id": "A", "texto": "imediatamente, pois o IR é exceção às duas anterioridades."},
        {"id": "B", "texto": "em 1º de janeiro do ano seguinte, pois o IR é exceção apenas à anterioridade nonagesimal."},
        {"id": "C", "texto": "apenas após decorridos 90 dias da publicação, em março do ano seguinte."},
        {"id": "D", "texto": "somente no exercício financeiro subsequente ao da noventena."}
      ],
      "gabarito": "B",
      "comentario": "Art. 150, § 1º, da CF/88:\n\n• **IR** e **fixação da base de cálculo de IPVA e IPTU** são exceções APENAS à **NOVENTENA** (respeitam a anterioridade anual!).\n• Publicado em 15/12 -> vale já em **1º de janeiro**!",
      "ponto_chave": "IR + Base de cálculo do IPTU e IPVA = exceção SÓ à noventena (vale em 1º de janeiro)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000158",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "2f917811-62e2-41c6-9c5b-6bc42ba67870",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "De acordo com a Súmula Vinculante 57 do STF, a imunidade tributária constante do art. 150, VI, d, da CF/88 (livros, jornais, periódicos e o papel destinado a sua impressão) aplica-se à importação e comercialização, no mercado interno, do livro eletrônico (e-book) e dos suportes exclusivamente utilizados para fixá-los.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Texto exato da Súmula Vinculante 57 do STF: a imunidade cultural abrange o e-book e os leitores digitais dedicados (ex.: Kindle), bem como componentes eletrônicos que acompanhem material didático.",
      "ponto_chave": "SV 57 STF: Imunidade cultural alcança e-book e leitores dedicados."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000159",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "8f891aa8-9fc1-4053-8458-0629908fda1b",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "A taxa não poderá ter base de cálculo própria de imposto, sendo legítima, contudo, a adoção de um ou mais elementos da base de cálculo própria de determinado imposto, desde que não haja integral identidade entre uma base e outra.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Súmula Vinculante 29 do STF + art. 145, § 2º, CF/88: é constitucional a adoção, no cálculo do valor de taxa, de um ou mais elementos da base de cálculo própria de imposto, desde que **não haja integral identidade** (ex.: taxa de lixo usando metragem do imóvel).",
      "ponto_chave": "SV 29 STF: Taxa pode usar elemento de base de cálculo de imposto, salvo identidade integral."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000160",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "1ab96a8e-f760-4d26-bca4-f3e6cdd6abb7",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "No que tange à obrigação tributária no Código Tributário Nacional (art. 113), assinale a alternativa correta:",
      "alternativas": [
        {"id": "A", "texto": "A obrigação principal surge apenas com a lavratura do auto de infração."},
        {"id": "B", "texto": "A obrigação acessória tem por objeto prestações positivas ou negativas no interesse da arrecadação ou fiscalização, convertendo-se em obrigação principal pelo seu descumprimento relativamente à penalidade pecuniária."},
        {"id": "C", "texto": "A obrigação acessória depende sempre da existência de obrigação principal válida."},
        {"id": "D", "texto": "O pagamento de tributo extingue apenas a obrigação acessória."}
      ],
      "gabarito": "B",
      "comentario": "Art. 113, § 2º e § 3º, do CTN:\n\n• **Obrigação principal:** pagar tributo ou penalidade pecuniária (multa).\n• **Obrigação acessória:** fazer/não fazer/tolerar (ex.: emitir nota fiscal, declarar IR). Se descumprida, gera multa, que é **obrigação principal**!\n• Entidades imunes ainda precisam cumprir obrigações acessórias.",
      "ponto_chave": "Descumpriu obrigação acessória -> gera multa -> multa é obrigação PRINCIPAL."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000161",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "583452a4-8271-4881-851e-7a35b39bbee6",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Qual dos tributos abaixo exige necessariamente LEI COMPLEMENTAR para sua instituição pela União?",
      "alternativas": [
        {"id": "A", "texto": "Imposto sobre a Renda (IR)."},
        {"id": "B", "texto": "Imposto Extraordinário de Guerra (IEG)."},
        {"id": "C", "texto": "Empréstimo Compulsório e Imposto sobre Grandes Fortunas (IGF)."},
        {"id": "D", "texto": "Contribuição de Melhoria."}
      ],
      "gabarito": "C",
      "comentario": "Os **4 tributos que exigem Lei Complementar** na CF/88:\n\n1. Empréstimo Compulsório (art. 148)\n2. Imposto sobre Grandes Fortunas (art. 153, VII)\n3. Impostos Residuais da União (art. 154, I)\n4. Contribuições Sociais Residuais (art. 195, § 4º).",
      "ponto_chave": "Exigem LC: Empréstimo Compulsório, IGF, Imposto Residual e Contribuição Residual."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000162",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "2f917811-62e2-41c6-9c5b-6bc42ba67870",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Um templo religioso aluga um imóvel de sua propriedade para um estacionamento comercial e aplica integralmente o valor dos aluguéis em suas finalidades essenciais. Segundo a Súmula Vinculante 52 do STF, sobre esse imóvel:",
      "alternativas": [
        {"id": "A", "texto": "incide IPTU normalmente por se tratar de atividade comercial."},
        {"id": "B", "texto": "permanece imune ao IPTU, desde que o valor dos aluguéis seja aplicado nas atividades para as quais a entidade foi constituída."},
        {"id": "C", "texto": "há isenção apenas para a metade do imposto municipal."},
        {"id": "D", "texto": "incide IPTU, mas fica imune ao ITBI."}
      ],
      "gabarito": "B",
      "comentario": "Súmula Vinculante 52 do STF (estendida também aos templos pelo § 4º do art. 150 CF): 'Ainda quando alugado a terceiros, permanece imune ao IPTU o imóvel pertencente a qualquer das entidades referidas pelo art. 150, VI, c, da Constituição Federal, desde que o valor dos aluguéis seja aplicado nas atividades para as quais tais entidades foram constituídas.'",
      "ponto_chave": "SV 52 STF: Imóvel alugado a terceiro continua imune ao IPTU se renda for aplicada nos fins essenciais."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000163",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "8f891aa8-9fc1-4053-8458-0629908fda1b",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Os Estados, o Distrito Federal e os Municípios podem instituir contribuição para o custeio, a expansão e a melhoria do serviço de iluminação pública e de sistemas de monitoramento para segurança e preservação de logradouros públicos.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Art. 149-A da CF/88 (COSIP): competência exclusiva dos **Municípios e do Distrito Federal** (os **Estados** NÃO têm competência para instituir COSIP!).",
      "ponto_chave": "COSIP (Art. 149-A CF): só Municípios e DF (Estados não!)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000164",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "a22189d1-6f01-4297-8320-6ff6e00a9a61",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "O Imposto Extraordinário de Guerra (IEG), instituído na iminência ou no caso de guerra externa pela União:",
      "alternativas": [
        {"id": "A", "texto": "deve respeitar a anterioridade anual e a noventena."},
        {"id": "B", "texto": "é exceção tanto à anterioridade anual quanto à noventena, podendo ser cobrado imediatamente."},
        {"id": "C", "texto": "exige obrigatoriamente lei complementar para sua criação."},
        {"id": "D", "texto": "não pode ter o mesmo fato gerador de impostos estaduais."}
      ],
      "gabarito": "B",
      "comentario": "Art. 154, II, e art. 150, § 1º, da CF/88:\n\n• **IEG** pode ser criado por **lei ordinária**, pode invadir competência de outros entes (bitributação autorizada) e é exceção às **DUAS anterioridades** (anual e nonagesimal).",
      "ponto_chave": "IEG = lei ordinária + cobrança imediata (fura anual e noventena)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000165",
    "card_type": "question",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "1ab96a8e-f760-4d26-bca4-f3e6cdd6abb7",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "A atividade administrativa de lançamento tributário é vinculada e obrigatória, sob pena de responsabilidade funcional.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Redação literal do art. 142, parágrafo único, do CTN. O auditor fiscal não tem discricionariedade para deixar de lançar o tributo devido.",
      "ponto_chave": "Art. 142 CTN: Lançamento = atividade vinculada e obrigatória."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000166",
    "card_type": "carousel",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "a22189d1-6f01-4297-8320-6ff6e00a9a61",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "numbers_map",
      "title": "Tabela Definitiva das Anterioridades",
      "subtitle": "Quem fura a Anual, quem fura a Noventena e quem fura as Duas",
      "legal_basis": "Art. 150, III, b e c, e § 1º, CF/88",
      "handle": "@papiro.tributario",
      "slides": [
        {
          "layout": "cover",
          "badge": "TRIBUTÁRIO • PRAZOS E QUÓRUNS",
          "heading": "Quando o aumento de tributo começa a valer?",
          "highlight": "Dominar as exceções das duas anterioridades garante 1 a 2 questões certas em qualquer prova fiscal.",
          "footer_hint": "Deslize 6 telas para gravar a tabela inteira →"
        },
        {
          "layout": "standard",
          "heading": "1. A Regra Geral (Cumulativa)",
          "bullets": [
            "**Anterioridade Anual (Art. 150, III, b):** só cobra no **exercício financeiro seguinte** (1º de janeiro).",
            "**Anterioridade Nonagesimal (Art. 150, III, c):** só cobra após **90 dias** da publicação da lei.",
            "**Regra:** aplicam-se **AMBAS**, prevalecendo a data que ocorrer por último."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Fura as DUAS (Cobrança Imediata)",
          "bullets": [
            "**II** (Importação) e **IE** (Exportação).",
            "**IOF** (Operações Financeiras).",
            "**IEG** (Imposto Extraordinário de Guerra).",
            "**Empréstimo Compulsório** (Guerra externa ou Calamidade pública)."
          ]
        },
        {
          "layout": "comparison",
          "heading": "3. Fura SÓ UMA Delas",
          "left": {
            "title": "FURA SÓ A ANUAL (RESPEITA 90D)",
            "items": [
              "IPI",
              "Contribuições para Seguridade Social (Art. 195, § 6º)",
              "Restabelecimento de CIDE-Combustíveis e ICMS-Combustíveis"
            ]
          },
          "right": {
            "title": "FURA SÓ A NOVENTENA (VALE EM 01/01)",
            "items": [
              "Imposto de Renda (IR)",
              "Fixação da BASE DE CÁLCULO do IPTU",
              "Fixação da BASE DE CÁLCULO do IPVA"
            ]
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na FGV",
          "statement": "“Lei que aumenta a alíquota do IPVA publicada em 10 de dezembro pode ser cobrada já em 1º de janeiro.”",
          "verdict": "ERRADO",
          "reason": "Apenas a alteração da BASE DE CÁLCULO do IPVA e do IPTU fura a noventena; aumento de ALÍQUOTA respeita os 90 dias!"
        },
        {
          "layout": "summary",
          "heading": "5. Mapa de Bolso",
          "bullets": [
            "**Imediatos:** II, IE, IOF, IEG, EC Guerra/Calamidade.",
            "**Só 90 dias:** IPI, Seguridade, CIDE-Combustível (restab.).",
            "**Só 01/01:** IR e Base de Cálculo de IPTU/IPVA."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000167",
    "card_type": "carousel",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "583452a4-8271-4881-851e-7a35b39bbee6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "exceptions",
      "title": "Legalidade Tributária e Suas Exceções",
      "subtitle": "Quando o Executivo pode mexer por Decreto e quando precisa de Lei",
      "legal_basis": "Art. 150, I e Art. 153, § 1º, CF/88 • Art. 97 CTN",
      "handle": "@papiro.tributario",
      "slides": [
        {
          "layout": "cover",
          "badge": "TRIBUTÁRIO • BLINDAGEM DE EXCEÇÕES",
          "heading": "Medida Provisória pode criar tributo?",
          "highlight": "Saiba o que exige Lei Ordinária, o que exige Lei Complementar e o que cabe em Decreto.",
          "footer_hint": "Deslize 6 telas para blindar Legalidade →"
        },
        {
          "layout": "standard",
          "heading": "1. Regra Geral (Art. 150, I, CF)",
          "bullets": [
            "**Criar ou aumentar tributo:** exige **LEI** (em regra, Lei Ordinária; Medida Provisória pode criar/aumentar tributo de Lei Ordinária).",
            "**Exigem Lei Complementar:** Empréstimo Compulsório, IGF, Imposto Residual e Contribuição Social Residual."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Quando Pode Decreto do Executivo (Alíquota)",
          "bullets": [
            "**II, IE, IPI e IOF:** Poder Executivo pode alterar alíquotas nos limites da lei.",
            "**CIDE-Combustíveis:** Executivo pode **reduzir e restabelecer** a alíquota (nunca elevar além do teto legal!)."
          ]
        },
        {
          "layout": "standard",
          "heading": "3. O que NÃO é Reserva Legal (Art. 97 CTN)",
          "bullets": [
            "**Atualização monetária** da base de cálculo (até o índice oficial de inflação).",
            "**Prazo de pagamento / vencimento** do tributo.",
            "**Obrigações acessórias** (deveres instrumentais de declarar/informar)."
          ],
          "callout": {
            "type": "trap",
            "text": "MP NÃO pode tratar de matéria reservada a Lei Complementar (art. 62, § 1º, III, CF)."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na prova",
          "statement": "“O Presidente da República pode, por decreto, alterar a alíquota do Imposto de Renda dentro dos limites fixados em lei.”",
          "verdict": "ERRADO",
          "reason": "O IR NÃO está na exceção do art. 153, § 1º (que só inclui II, IE, IPI e IOF)."
        },
        {
          "layout": "summary",
          "heading": "5. Bizu de Bolso",
          "bullets": [
            "**Decreto (alíquota):** II, IE, IPI, IOF e CIDE-Comb (reduzir/restabelecer).",
            "**Decreto (outros):** correção monetária + prazo de pagamento.",
            "**Lei Complementar:** EC, IGF, Residuais."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000168",
    "card_type": "carousel",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "8f891aa8-9fc1-4053-8458-0629908fda1b",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "versus",
      "title": "Taxa vs. Tarifa (Preço Público) vs. Contribuição de Melhoria",
      "subtitle": "Súmula 545 STF e os critérios de compulsoriedade",
      "legal_basis": "Art. 145 CF/88 • Arts. 77 a 82 CTN • Súmula 545 STF",
      "handle": "@papiro.tributario",
      "slides": [
        {
          "layout": "cover",
          "badge": "TRIBUTÁRIO • DUELO DE BANCA",
          "heading": "Conta de água e pedágio são taxas ou tarifas?",
          "highlight": "A Súmula 545 do STF resolve em 10 segundos a diferença entre tributo e preço público.",
          "footer_hint": "Deslize 6 telas para diferenciar →"
        },
        {
          "layout": "comparison",
          "heading": "1. Duelo Direto: Taxa vs. Tarifa",
          "left": {
            "title": "TAXA (TRIBUTO)",
            "items": [
              "Regime: Direito Público (Legal)",
              "Compulsória (serviço específico e divisível)",
              "Pode cobrar por utilização POTENCIAL",
              "Sujeita a legalidade e anterioridade"
            ]
          },
          "right": {
            "title": "TARIFA / PREÇO PÚBLICO",
            "items": [
              "Regime: Contratual (Não tributário)",
              "Facultativa (só paga se usar)",
              "Ex.: energia elétrica, água/esgoto, pedágio",
              "Não se sujeita às anterioridades"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "2. Fato Gerador da Taxa (Art. 77 CTN)",
          "bullets": [
            "**Taxa de Polícia:** exercício regular do poder de polícia (ex.: alvará, fiscalização ambiental).",
            "**Taxa de Serviço:** serviço público **específico e divisível**, prestado ou posto à disposição (nunca uti universi, como segurança pública ou iluminação!)."
          ]
        },
        {
          "layout": "standard",
          "heading": "3. Contribuição de Melhoria (Art. 81 CTN)",
          "bullets": [
            "**Gatilho:** **obra pública** que gere **valorização imobiliária**.",
            "**Limite individual:** acréscimo de valor que da obra resultar para cada imóvel beneficiado.",
            "**Limite total:** despesa total realizada com a obra."
          ],
          "callout": {
            "type": "trap",
            "text": "Obra pública sem valorização imobiliária NÃO gera contribuição de melhoria!"
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“É constitucional a cobrança de taxa de segurança pública para custear o policiamento ostensivo municipal.”",
          "verdict": "ERRADO",
          "reason": "Segurança pública é serviço geral (uti universi) e indivisível, devendo ser custeado por IMPOSTOS, jamais por taxa."
        },
        {
          "layout": "summary",
          "heading": "5. Mapa Rápido",
          "bullets": [
            "**Taxa:** compulsória, serviço específico/divisível ou polícia.",
            "**Tarifa:** contratual, só se usar.",
            "**Contribuição de Melhoria:** obra pública + valorização."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000169",
    "card_type": "carousel",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "1ab96a8e-f760-4d26-bca4-f3e6cdd6abb7",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "process_flow",
      "title": "Do Fato Gerador ao Crédito Tributário",
      "subtitle": "Obrigação, lançamento e modalidades do CTN",
      "legal_basis": "Arts. 113, 139, 142 e 147 a 150 do CTN",
      "handle": "@papiro.tributario",
      "slides": [
        {
          "layout": "cover",
          "badge": "TRIBUTÁRIO • FLUXO E FASES",
          "heading": "Quem constitui o crédito tributário?",
          "highlight": "Entenda a sequência exata entre hipótese de incidência, fato gerador, obrigação e lançamento.",
          "footer_hint": "Deslize 6 telas para seguir o fluxo →"
        },
        {
          "layout": "standard",
          "heading": "Passo 1: Hipótese -> Fato Gerador -> Obrigação",
          "bullets": [
            "**Hipótese de incidência:** descrição abstrata na lei.",
            "**Fato gerador:** concretização no mundo real -> faz nascer a **obrigação tributária**."
          ]
        },
        {
          "layout": "standard",
          "heading": "Passo 2: O Lançamento (Art. 142 CTN)",
          "bullets": [
            "Procedimento administrativo **vinculado e obrigatório** que verifica o fato gerador, calcula o montante e identifica o sujeito passivo.",
            "**Efeito:** constitui o **crédito tributário** (torna a obrigação exigível)."
          ]
        },
        {
          "layout": "standard",
          "heading": "Passo 3: As 3 Modalidades de Lançamento",
          "bullets": [
            "**1) De Ofício (Art. 149):** Fisco faz tudo sozinho (ex.: IPTU, IPVA, auto de infração).",
            "**2) Por Declaração (Art. 147):** contribuinte informa fatos e o Fisco calcula e notifica.",
            "**3) Por Homologação (Art. 150):** contribuinte calcula e **antecipa o pagamento** antes de o Fisco conferir."
          ],
          "callout": {
            "type": "law",
            "text": "Súmula 436 STJ: entrega de declaração pelo contribuinte reconhecendo débito fiscal constitui o crédito tributário, dispensando outro lançamento."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na prova",
          "statement": "“A obrigação tributária só nasce após a notificação regular do lançamento pelo auditor fiscal.”",
          "verdict": "ERRADO",
          "reason": "A OBRIGAÇÃO nasce com o FATO GERADOR (art. 113, § 1º). O lançamento constitui o CRÉDITO tributário (art. 142)."
        },
        {
          "layout": "summary",
          "heading": "5. Sequência Memorizada",
          "bullets": [
            "**Fato Gerador** -> nasce a Obrigação.",
            "**Lançamento** -> constitui o Crédito.",
            "**3 tipos:** Ofício (Fisco faz), Declaração (Misto), Homologação (Antecipa)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000170",
    "card_type": "short_post",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "2f917811-62e2-41c6-9c5b-6bc42ba67870",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.tributario",
      "autor": "Prof. Tributário",
      "texto": "Imunidades do Art. 150, VI, CF/88:\n\n• Recíproca (entes federativos, autarquias e fundações públicas).\n• Templos de qualquer culto.\n• Partidos políticos, sindicatos de trabalhadores, educação e assistência social sem fins lucrativos.\n• Livros, jornais, periódicos e papel (inclui e-book, SV 57).\n• Fonogramas e videofonogramas musicais brasileiros.\n• Lembrete: só afastam IMPOSTOS!",
      "tag": "Imunidades"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000171",
    "card_type": "short_post",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "583452a4-8271-4881-851e-7a35b39bbee6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.tributario",
      "autor": "Prof. Tributário",
      "texto": "Isenção vs. Imunidade:\n\n• IMUNIDADE: está na CONSTITUIÇÃO Federal (limitação ao poder de tributar).\n• ISENÇÃO: está na LEI infraconstitucional (dispensa legal do pagamento).",
      "tag": "Limitações"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000172",
    "card_type": "short_post",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "a22189d1-6f01-4297-8320-6ff6e00a9a61",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.tributario",
      "autor": "Prof. Tributário",
      "texto": "Pegadinha clássica de Anterioridade:\n\n• Redução de tributo NÃO respeita anterioridade (vale já!).\n• Alteração de prazo de vencimento NÃO respeita anterioridade (Súmula Vinculante 50 STF!).",
      "tag": "Anterioridade"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000173",
    "card_type": "short_post",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "8f891aa8-9fc1-4053-8458-0629908fda1b",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.tributario",
      "autor": "Prof. Tributário",
      "texto": "Empréstimo Compulsório (Art. 148 CF):\n\n• Competência EXCLUSIVA da União.\n• Exige LEI COMPLEMENTAR.\n• Só por: (1) Guerra externa/calamidade pública (cobrança imediata) OU (2) Investimento público urgente e relevante interesse nacional (respeita as duas anterioridades).",
      "tag": "Espécies"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000174",
    "card_type": "poll",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "2f917811-62e2-41c6-9c5b-6bc42ba67870",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.tributario",
      "pergunta": "Sindicato dos EMPREGADORES (patronal) goza da imunidade tributária prevista no art. 150, VI, 'c', da CF/88?",
      "opcoes": [
        {"id": "A", "texto": "Sim, todos os sindicatos são imunes."},
        {"id": "B", "texto": "Não, apenas sindicatos dos TRABALHADORES."}
      ],
      "gabarito": "B",
      "explicacao": "Atenção à letra da CF (art. 150, VI, c): são imunes 'partidos políticos, inclusive suas fundações, das entidades sindicais dos TRABALHADORES, das instituições de educação e de assistência social, sem fins lucrativos'. Sindicato patronal paga imposto normalmente!"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000175",
    "card_type": "poll",
    "discipline_id": "529a49fb-b227-48a1-94ea-401970d521fd",
    "primary_node_id": "a22189d1-6f01-4297-8320-6ff6e00a9a61",
    "difficulty_tier": "fgv",
    "content_payload": {
      "handle": "@papiro.tributario",
      "pergunta": "Portaria estadual antecipa o prazo de recolhimento do ICMS do dia 20 para o dia 10 do mês seguinte. Ela precisa esperar 90 dias?",
      "opcoes": [
        {"id": "A", "texto": "Não, prazo de pagamento não se sujeita à anterioridade (SV 50 STF)."},
        {"id": "B", "texto": "Sim, por tornar a cobrança mais onerosa."}
      ],
      "gabarito": "A",
      "explicacao": "Súmula Vinculante 50 do STF: 'Norma legal que altera o prazo de recolhimento de obrigação tributária não se sujeita ao princípio da anterioridade.'"
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-200-lote-07')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
