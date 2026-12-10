-- Lote 8 de 8 (25 cards) · Contabilidade Geral (todos os 5 tópicos folha)
do $seed$
declare
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-200-lote-08') then
    return;
  end if;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9300-000000000176",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "e97be2e6-f73a-49a4-a3d9-3ce7de81085c",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "Na equação fundamental da contabilidade, o Patrimônio Líquido corresponde à diferença entre o Ativo e o Passivo Exigível, podendo assumir valor negativo quando as obrigações com terceiros superarem o total de bens e direitos.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Equação Fundamental: **PL = Ativo - Passivo**.\n\n• PL > 0: Situação Líquida **Positiva (Superavitária)**.\n• PL = 0: Situação Líquida **Nula (Equilibrada)**.\n• PL < 0: Situação Líquida **Negativa (Passivo a Descoberto)**.",
      "ponto_chave": "Ativo < Passivo = PL negativo = Passivo a Descoberto."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000177",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "2cf49df4-1d83-468e-b80c-806b7ab5760d",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "Pelo regime de competência, uma despesa de aluguel referente ao mês de dezembro de 2025, mas paga apenas em janeiro de 2026, deve ser registrada como despesa na Demonstração do Resultado do Exercício de 2026.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Regime de Competência (CPC 00):\n\n• Receitas e despesas são reconhecidas no período a que se referem (**fato gerador**), **independentemente** do recebimento ou pagamento.\n• Aluguel de dezembro/2025 = despesa de **2025** (com contrapartida em 'Aluguéis a Pagar' no Passivo).",
      "ponto_chave": "Competência olha o FATO GERADOR (dezembro/2025), nunca a data do pagamento."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000178",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "358ee95e-dbd6-4eda-8948-72fa8d366fc6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "A compra de mercadorias a prazo para revenda constitui fato contábil permutativo, pois altera apenas a composição qualitativa do patrimônio sem modificar o valor do Patrimônio Líquido.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Lançamento: D - Estoques (Ativo) / C - Fornecedores (Passivo).\n\n• Aumenta Ativo e aumenta Passivo no mesmo valor -> **Patrimônio Líquido não muda** = **Fato Permutativo (Qualitativo)**.",
      "ponto_chave": "Compra de mercadoria (à vista ou a prazo) sem juros = Fato Permutativo (PL inalterado)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000179",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "d19165d8-ea69-4a5c-b823-743ac81264ee",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Na Demonstração do Resultado do Exercício (DRE), segundo a Lei nº 6.404/1976, para se obter a Receita Líquida de Vendas, devem ser subtraídos da Receita Bruta:",
      "alternativas": [
        {"id": "A", "texto": "apenas o Custo das Mercadorias Vendidas (CMV)."},
        {"id": "B", "texto": "as devoluções e vendas canceladas, os abatimentos incondicionais e os impostos incidentes sobre vendas."},
        {"id": "C", "texto": "as despesas administrativas, financeiras e o Imposto de Renda."},
        {"id": "D", "texto": "exclusivamente os descontos financeiros concedidos após o vencimento."}
      ],
      "gabarito": "B",
      "comentario": "Estrutura inicial da DRE (Art. 187 Lei 6.404/76):\n\n• **Receita Bruta**\n• (-) Devoluções/Vendas Canceladas\n• (-) Abatimentos e Descontos Incondicionais\n• (-) Impostos sobre Vendas (ICMS, PIS, COFINS, ISS)\n• **(=) Receita Líquida**\n• (-) CMV = **Lucro Bruto**.",
      "ponto_chave": "Receita Bruta (-) Deduções (Devoluções, Abatimentos, Impostos s/ vendas) = Receita Líquida."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000180",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "fac5759f-66a1-4229-9f45-bc21d9d3bb42",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Uma máquina industrial foi adquirida por R$ 110.000,00, com valor residual estimado de R$ 10.000,00 e vida útil de 5 anos. Utilizando o método das quotas constantes (linear), a despesa anual de depreciação será de:",
      "alternativas": [
        {"id": "A", "texto": "R$ 22.000,00."},
        {"id": "B", "texto": "R$ 20.000,00."},
        {"id": "C", "texto": "R$ 10.000,00."},
        {"id": "D", "texto": "R$ 25.000,00."}
      ],
      "gabarito": "B",
      "comentario": "Cálculo da Depreciação Linear (CPC 27):\n\n• **Valor depreciável** = Custo - Valor Residual = R$ 110.000 - R$ 10.000 = **R$ 100.000**.\n• **Depreciação anual** = R$ 100.000 / 5 anos = **R$ 20.000,00/ano**.",
      "ponto_chave": "Sempre subtraia o Valor Residual antes de dividir pela vida útil!"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000181",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "e97be2e6-f73a-49a4-a3d9-3ce7de81085c",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Em determinada data, uma sociedade empresária apresenta Ativo Total de R$ 450.000,00 e Patrimônio Líquido de R$ 180.000,00. O valor do seu Passivo Exigível (capital de terceiros) é:",
      "alternativas": [
        {"id": "A", "texto": "R$ 630.000,00."},
        {"id": "B", "texto": "R$ 270.000,00."},
        {"id": "C", "texto": "R$ 180.000,00."},
        {"id": "D", "texto": "R$ 90.000,00."}
      ],
      "gabarito": "B",
      "comentario": "Ativo = Passivo Exigível + PL -> 450.000 = Passivo + 180.000 -> Passivo Exigível = **R$ 270.000,00**.\n\n• Lembrete: Origens de recursos = Passivo (terceiros) + PL (próprio). Aplicações = Ativo.",
      "ponto_chave": "Ativo (Aplicações) = Passivo (Terceiros) + PL (Próprio)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000182",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "358ee95e-dbd6-4eda-8948-72fa8d366fc6",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Uma empresa quita antecipadamente uma duplicata de R$ 10.000,00 pagando R$ 9.200,00 em dinheiro, obtendo R$ 800,00 de desconto financeiro. Esse evento representa um fato contábil:",
      "alternativas": [
        {"id": "A", "texto": "permutativo puro."},
        {"id": "B", "texto": "modificativo diminutivo."},
        {"id": "C", "texto": "misto (composto) aumentativo."},
        {"id": "D", "texto": "misto (composto) diminutivo."}
      ],
      "gabarito": "C",
      "comentario": "Lançamento:\n\n• Baixa Passivo (Duplicata a Pagar): -R$ 10.000.\n• Baixa Ativo (Caixa): -R$ 9.200.\n• Receita Financeira (Desconto Obtido): +R$ 800 no PL!\n• Permuta Ativo/Passivo + aumenta PL = **Fato Misto Aumentativo**.",
      "ponto_chave": "Pagamento de dívida com desconto obtido = Fato Misto Aumentativo."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000183",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "fac5759f-66a1-4229-9f45-bc21d9d3bb42",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "A conta Depreciação Acumulada possui natureza credora e é classificada no Balanço Patrimonial como conta retificadora do Ativo Imobilizado.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Regra clássica das contas retificadoras:\n\n• **Despesa de Depreciação:** conta de **Resultado** (natureza devedora, vai para a DRE).\n• **Depreciação Acumulada:** conta **Patrimonial retificadora do Ativo Imobilizado** (natureza **credora**, reduz o saldo do Ativo no Balanço).",
      "ponto_chave": "Depreciação Acumulada = retificadora do Ativo (natureza credora)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000184",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "2cf49df4-1d83-468e-b80c-806b7ab5760d",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "O recebimento antecipado de uma receita de aluguel pelo locador gera, no momento do recebimento em caixa, aumento imediato do resultado líquido do exercício pelo regime de competência.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "E",
      "comentario": "Se o cliente pagou **antes** do serviço/uso do imóvel, ainda não ocorreu o fato gerador da receita! Pelo regime de competência:\n\n• D - Caixa (Ativo) / C - **Receita Antecipada / Adiantamento de Clientes (Passivo)**.\n• Não afeta a DRE nem o PL no momento do recebimento!",
      "ponto_chave": "Recebimento antecipado de receita = Passivo (não é receita na DRE ainda)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000185",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "d19165d8-ea69-4a5c-b823-743ac81264ee",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Uma empresa comercial apresentou em seu exercício: Receita Bruta de R$ 200.000,00; ICMS sobre vendas de R$ 36.000,00; Devoluções de vendas de R$ 14.000,00; e Custo das Mercadorias Vendidas (CMV) de R$ 90.000,00. O Lucro Bruto apurado na DRE foi de:",
      "alternativas": [
        {"id": "A", "texto": "R$ 150.000,00."},
        {"id": "B", "texto": "R$ 110.000,00."},
        {"id": "C", "texto": "R$ 60.000,00."},
        {"id": "D", "texto": "R$ 74.000,00."}
      ],
      "gabarito": "C",
      "comentario": "Cálculo passo a passo:\n\n• Receita Líquida = 200.000 - 36.000 - 14.000 = **R$ 150.000**.\n• Lucro Bruto = Receita Líquida - CMV = 150.000 - 90.000 = **R$ 60.000,00**.",
      "ponto_chave": "Lucro Bruto = Receita Líquida - CMV."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000186",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "fac5759f-66a1-4229-9f45-bc21d9d3bb42",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Na contabilidade societária, a perda de valor de direitos de propriedade industrial ou comercial (como marcas e patentes com vida útil definida) e a perda de valor de recursos minerais ou florestais em exploração correspondem, respectivamente, a:",
      "alternativas": [
        {"id": "A", "texto": "depreciação e amortização."},
        {"id": "B", "texto": "amortização e exaustão."},
        {"id": "C", "texto": "exaustão e depreciação."},
        {"id": "D", "texto": "amortização e depreciação."}
      ],
      "gabarito": "B",
      "comentario": "Tríade do desgaste no Ativo Não Circulante (Art. 183, § 2º, Lei 6.404/76):\n\n• **Depreciação:** bens tangíveis do Imobilizado (máquinas, veículos, prédios; terrenos NÃO depreciam!).\n• **Amortização:** bens Intangíveis com vida útil definida (marcas, patentes, softwares).\n• **Exaustão:** recursos naturais esgotáveis (minas, jazidas, florestas).",
      "ponto_chave": "Imobilizado = Depreciação. Intangível = Amortização. Recurso Natural = Exaustão."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000187",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "e97be2e6-f73a-49a4-a3d9-3ce7de81085c",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "A conta Capital Social a Integralizar possui natureza devedora e atua como conta retificadora do Patrimônio Líquido no Balanço Patrimonial.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "O PL tem natureza **credora**. Logo, suas contas retificadoras (como **Capital a Integralizar** e **Ações em Tesouraria**) possuem natureza **devedora** e aparecem subtraindo o PL.",
      "ponto_chave": "Capital a Integralizar e Ações em Tesouraria = retificadoras do PL (natureza devedora)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000188",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "358ee95e-dbd6-4eda-8948-72fa8d366fc6",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A integralização de capital social em dinheiro pelos sócios representa um fato contábil modificativo aumentativo, pois eleva o Ativo (Caixa/Bancos) e o Patrimônio Líquido (Capital Social) no mesmo montante.",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Lançamento: D - Caixa/Bancos (+Ativo) / C - Capital Social (+PL).\n\n• Aumenta Ativo e aumenta o PL na mesma quantia = **Fato Modificativo Aumentativo**!",
      "ponto_chave": "Integralização de capital = aumenta Ativo e PL = Fato Modificativo Aumentativo."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000189",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "d19165d8-ea69-4a5c-b823-743ac81264ee",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "certo_errado",
      "enunciado": "Na Demonstração do Resultado do Exercício, os descontos financeiros concedidos a clientes após a emissão da nota fiscal, por antecipação de pagamento, são classificados como despesas financeiras (e não como deduções da receita bruta).",
      "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
      "gabarito": "C",
      "comentario": "Diferença fundamental na DRE:\n\n• **Descontos INCONDICIONAIS (na nota fiscal):** deduzem a Receita Bruta.\n• **Descontos CONDICIONAIS / financeiros (antecipação de pagamento):** são **Despesas Financeiras** (para quem concede) ou **Receitas Financeiras** (para quem obtém).",
      "ponto_chave": "Desconto incondicional = deduz Receita Bruta. Desconto condicional = Despesa/Receita Financeira."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000190",
    "card_type": "question",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "2cf49df4-1d83-468e-b80c-806b7ab5760d",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Área Fiscal",
      "formato": "multipla_escolha",
      "enunciado": "Uma seguradora contrata apólice anual de R$ 12.000,00 com vigência de 1º de julho de 2025 a 30 de junho de 2026, paga integralmente à vista em julho de 2025. O valor a ser apropriado como despesa no resultado de 2025 pelo segurado é:",
      "alternativas": [
        {"id": "A", "texto": "R$ 12.000,00."},
        {"id": "B", "texto": "R$ 6.000,00."},
        {"id": "C", "texto": "R$ 1.000,00."},
        {"id": "D", "texto": "R$ 0,00."}
      ],
      "gabarito": "B",
      "comentario": "Regime de Competência (Despesa Antecipada - Seguros a Vencer):\n\n• R$ 12.000 / 12 meses = R$ 1.000/mês.\n• Em 2025 (julho a dezembro = 6 meses): **R$ 6.000,00** são despesa na DRE; os outros R$ 6.000 ficam no Ativo Circulante ('Seguros a Apropriar') para 2026.",
      "ponto_chave": "Seguro pago à vista vai para o Ativo e vira despesa mês a mês conforme vigência."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000191",
    "card_type": "carousel",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "2cf49df4-1d83-468e-b80c-806b7ab5760d",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "versus",
      "title": "Regime de Competência vs. Regime de Caixa",
      "subtitle": "Seguros a vencer, aluguéis e adiantamentos na prática",
      "legal_basis": "Art. 177 Lei 6.404/76 • CPC 00",
      "handle": "@papiro.contabilidade",
      "slides": [
        {
          "layout": "cover",
          "badge": "CONTABILIDADE • DUELO DE BANCA",
          "heading": "Pagou à vista = já lança na DRE como despesa?",
          "highlight": "Quem mistura pagamento com fato gerador erra todas as questões de Seguros a Vencer e Adiantamentos.",
          "footer_hint": "Deslize 6 telas para dominar Competência →"
        },
        {
          "layout": "comparison",
          "heading": "1. Duelo Direto",
          "left": {
            "title": "REGIME DE COMPETÊNCIA (OBRIGATÓRIO)",
            "items": [
              "Critério: Fato gerador (ocorrência)",
              "Ignora quando entra ou sai dinheiro",
              "Usado na DRE e Balanço Patrimonial"
            ]
          },
          "right": {
            "title": "REGIME DE CAIXA",
            "items": [
              "Critério: Entrada/saída de dinheiro",
              "Aparece na DFC (Fluxo de Caixa)",
              "Não apura lucro contábil societário"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "2. Despesa Paga Antecipadamente (Ativo!)",
          "bullets": [
            "**Exemplo:** pagou hoje o seguro dos próximos 12 meses.",
            "**Registro inicial:** **Ativo Circulante** (Seguros a Vencer) -> ainda é um direito de cobertura!",
            "**Todo mês:** apropria 1/12 como **Despesa de Seguro** na DRE."
          ]
        },
        {
          "layout": "standard",
          "heading": "3. Receita Recebida Antecipadamente (Passivo!)",
          "bullets": [
            "**Exemplo:** recebeu hoje o sinal de um serviço que só será prestado mês que vem.",
            "**Registro inicial:** **Passivo** (Adiantamento de Clientes / Receita Diferida) -> obrigação de prestar ou devolver!"
          ],
          "callout": {
            "type": "trap",
            "text": "Despesa Antecipada = ATIVO. Receita Antecipada = PASSIVO. Nunca jogue direto na DRE!"
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na prova",
          "statement": "“Pelo regime de competência, o recebimento de adiantamento de cliente aumenta o lucro do período imediatamente.”",
          "verdict": "ERRADO",
          "reason": "Adiantamento de cliente é Passivo (obrigação), sem impacto imediato no resultado até a entrega do bem/serviço."
        },
        {
          "layout": "summary",
          "heading": "5. Regra de Bolso",
          "bullets": [
            "**Competência:** olha o mês de referência / entrega.",
            "**Despesa Antecipada:** Ativo (a apropriar).",
            "**Receita Antecipada:** Passivo (a realizar)."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000192",
    "card_type": "carousel",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "d19165d8-ea69-4a5c-b823-743ac81264ee",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "process_flow",
      "title": "Escada da DRE (Art. 187 da Lei 6.404/76)",
      "subtitle": "Da Receita Bruta ao Lucro Líquido passo a passo",
      "legal_basis": "Art. 187 da Lei nº 6.404/1976",
      "handle": "@papiro.contabilidade",
      "slides": [
        {
          "layout": "cover",
          "badge": "CONTABILIDADE • FLUXO E FASES",
          "heading": "Onde entram deduções, CMV e despesas financeiras?",
          "highlight": "Errar um único degrau da DRE altera Receita Líquida, Lucro Bruto e LAIR.",
          "footer_hint": "Deslize 6 telas para subir a escada da DRE →"
        },
        {
          "layout": "standard",
          "heading": "Degrau 1: Receita Bruta -> Receita Líquida",
          "bullets": [
            "**Receita Bruta de Vendas**",
            "(-) Devoluções e Vendas Canceladas",
            "(-) Abatimentos e Descontos **Incondicionais**",
            "(-) Impostos s/ Vendas (ICMS, PIS, COFINS, ISS)",
            "**(=) Receita Líquida**"
          ]
        },
        {
          "layout": "standard",
          "heading": "Degrau 2: Receita Líquida -> Lucro Bruto",
          "bullets": [
            "**Receita Líquida**",
            "(-) Custo das Mercadorias/Produtos/Serviços (CMV / CPV / CSP)",
            "**(=) Lucro Bruto** (Resultado Operacional Bruto)"
          ]
        },
        {
          "layout": "standard",
          "heading": "Degrau 3: Despesas Operacionais -> LAIR -> Lucro Líquido",
          "bullets": [
            "**(-) Despesas Operacionais:** Vendas, Gerais/Administrativas e Financeiras Líquidas.",
            "**(=) LAIR** (Lucro Antes do IR/CSLL).",
            "**(-) Provisão para IR e CSLL** e Participações (Debêntures, Empregados, Adm, Partes Beneficiárias, Fundos = DEAPF).",
            "**(=) Lucro Líquido do Exercício**."
          ],
          "callout": {
            "type": "trap",
            "text": "Desconto CONDICIONAL (por antecipação) fica nas Despesas Financeiras, lá no Degrau 3!"
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na FGV",
          "statement": "“As despesas administrativas são deduzidas da Receita Líquida para apuração do Lucro Bruto.”",
          "verdict": "ERRADO",
          "reason": "Para apurar o Lucro Bruto subtrai-se apenas o CMV/CPV/CSP. Despesas administrativas entram abaixo do Lucro Bruto."
        },
        {
          "layout": "summary",
          "heading": "5. Escada Memorizada",
          "bullets": [
            "**Rec. Bruta - Deduções** = Rec. Líquida.",
            "**Rec. Líquida - CMV** = Lucro Bruto.",
            "**Lucro Bruto - Desp. Operacionais** = LAIR.",
            "**LAIR - IR/CSLL - Participações** = Lucro Líquido."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000193",
    "card_type": "carousel",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "358ee95e-dbd6-4eda-8948-72fa8d366fc6",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "trap_autopsy",
      "title": "Autópsia dos Fatos Contábeis",
      "subtitle": "Permutativos, Modificativos e Mistos sem decoreba",
      "legal_basis": "Teoria Patrimonialista e Escrituração",
      "handle": "@papiro.contabilidade",
      "slides": [
        {
          "layout": "cover",
          "badge": "CONTABILIDADE • AUTÓPSIA DE PEGADINHA",
          "heading": "Pagou juros na dívida: é permutativo?",
          "highlight": "Qualquer centavo de receita ou despesa transforma o fato em modificativo ou misto!",
          "footer_hint": "Deslize 6 telas para classificar em 5 segundos →"
        },
        {
          "layout": "standard",
          "heading": "1. A Pergunta de Ouro: O PL Mudou?",
          "bullets": [
            "**PL NÃO mudou:** Fato **Permutativo** (só trocou elementos entre Ativo e/ou Passivo).",
            "**PL mudou, SÓ com 1 elemento patrimonial:** Fato **Modificativo** (ex.: despesa de salário a pagar = +Passivo e -PL)."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Quando é Fato MISTO (Composto)?",
          "bullets": [
            "Quando há **permuta** entre Ativo/Passivo **MAIS** alteração do **PL** (receita ou despesa) no mesmo lançamento.",
            "**Exemplos clássicos:** pagamento de dívida **com juros** (Misto Diminutivo); venda de estoque **com lucro** (Misto Aumentativo)."
          ],
          "callout": {
            "type": "trap",
            "text": "Compra de mercadoria a prazo = Permutativo. Pagamento da duplicata sem juros = Permutativo. Pagamento COM juros = Misto Diminutivo!"
          }
        },
        {
          "layout": "standard",
          "heading": "3. Atenção à Distribuição de Dividendos",
          "bullets": [
            "**Proposição de dividendos (Lucros Acumulados -> Dividendos a Pagar):** reduz PL e aumenta Passivo -> **Fato Modificativo Diminutivo**.",
            "**Pagamento posterior (Dividendos a Pagar -> Caixa):** reduz Passivo e reduz Ativo -> **Fato Permutativo**."
          ]
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“O recebimento de uma duplicata de R$ 5.000 com juros de R$ 200 caracteriza fato contábil permutativo.”",
          "verdict": "ERRADO",
          "reason": "Os R$ 200 de juros ativos aumentam o Patrimônio Líquido; portanto, trata-se de Fato MISTO AUMENTATIVO."
        },
        {
          "layout": "summary",
          "heading": "5. Mapa Rápido",
          "bullets": [
            "**Sem receita/despesa/PL:** Permutativo.",
            "**Só conta patrimonial + PL:** Modificativo.",
            "**Troca patrimonial + receita/despesa:** Misto."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000194",
    "card_type": "carousel",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "fac5759f-66a1-4229-9f45-bc21d9d3bb42",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "numbers_map",
      "title": "Depreciação Linear e Valor Contábil",
      "subtitle": "Cálculo de valor depreciável, taxa anual e baixa",
      "legal_basis": "CPC 27 • Art. 183 Lei 6.404/76",
      "handle": "@papiro.contabilidade",
      "slides": [
        {
          "layout": "cover",
          "badge": "CONTABILIDADE • PRAZOS E QUÓRUNS",
          "heading": "Você esquece de tirar o Valor Residual antes de dividir?",
          "highlight": "Esse descuido de 2 segundos faz o candidato marcar exatamente a alternativa distratora da FGV.",
          "footer_hint": "Deslize 6 telas para gabaritar depreciação →"
        },
        {
          "layout": "standard",
          "heading": "1. Fórmula da Depreciação Linear",
          "bullets": [
            "**1) Valor Depreciável** = Custo de Aquisição (-) Valor Residual.",
            "**2) Depreciação Anual** = Valor Depreciável / Vida Útil (em anos).",
            "**3) Valor Contábil Líquido** = Custo (-) Depreciação Acumulada (-) Perdas por Recuperabilidade."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Quando Começa e Quando Para?",
          "bullets": [
            "**Início:** quando o ativo está **disponível para uso** (no local e condições operacionais), mesmo que ainda não tenha ligado a máquina!",
            "**Fim:** quando for classificado como mantido para venda ou baixado (NÃO cessa quando fica ocioso!)."
          ],
          "callout": {
            "type": "trap",
            "text": "TERRENOS têm vida útil ilimitada e NÃO sofrem depreciação (em regra)!"
          }
        },
        {
          "layout": "standard",
          "heading": "3. Regra Prática do Mês (RFB)",
          "bullets": [
            "Se a questão usar fração mensal: conta-se a partir do mês em que o bem entrou em condições de uso (em provas FGV/Cebraspe, atenção aos meses exatos de posse no ano!)."
          ]
        },
        {
          "layout": "example",
          "heading": "4. Como cai na FGV",
          "statement": "“Um veículo adquirido por R$ 85.000, com valor residual de R$ 5.000 e vida útil de 4 anos, sofre depreciação de R$ 21.250 ao ano.”",
          "verdict": "ERRADO",
          "reason": "Primeiro subtrai o residual: (85.000 - 5.000) / 4 = R$ 80.000 / 4 = R$ 20.000/ano."
        },
        {
          "layout": "summary",
          "heading": "5. Checklist de Cálculo",
          "bullets": [
            "**1º passo:** Custo (-) Valor Residual.",
            "**2º passo:** Divide pela vida útil (ou aplica %).",
            "**3º passo:** Terreno NÃO deprecia!"
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000195",
    "card_type": "short_post",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "e97be2e6-f73a-49a4-a3d9-3ce7de81085c",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.contabilidade",
      "autor": "Prof. Contabilidade",
      "texto": "Natureza das contas sem errar:\n\n• ATIVO e DESPESA = natureza DEVEDORA (aumentam a débito).\n• PASSIVO, PL e RECEITA = natureza CREDORA (aumentam a crédito).\n• Contas retificadoras têm natureza OPOSTA ao grupo a que pertencem!",
      "tag": "Escrituração"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000196",
    "card_type": "short_post",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "fac5759f-66a1-4229-9f45-bc21d9d3bb42",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.contabilidade",
      "autor": "Prof. Contabilidade",
      "texto": "O que NÃO sofre depreciação (CPC 27):\n\n• Terrenos (em regra).\n• Obras de arte e antiguidades que valorizam com o tempo.\n• Bens em construção (só começam a depreciar quando prontos para uso).",
      "tag": "Imobilizado"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000197",
    "card_type": "short_post",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "d19165d8-ea69-4a5c-b823-743ac81264ee",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.contabilidade",
      "autor": "Prof. Contabilidade",
      "texto": "Ordem das participações na DRE (Art. 187, VI, Lei 6.404/76):\n\n• D - Debêntures\n• E - Empregados\n• A - Administradores\n• P - Partes beneficiárias\n• F - Fundos de assistência/previdência (DEAPF!).",
      "tag": "DRE"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000198",
    "card_type": "poll",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "e97be2e6-f73a-49a4-a3d9-3ce7de81085c",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.contabilidade",
      "pergunta": "A conta 'Provisão para Créditos de Liquidação Duvidosa (PCLD / PECLD)' fica em qual grupo do Balanço?",
      "opcoes": [
        {"id": "A", "texto": "Passivo Circulante."},
        {"id": "B", "texto": "Retificadora do Ativo Circulante (Clientes)."}
      ],
      "gabarito": "B",
      "explicacao": "PECLD (Perdas Estimadas com Créditos de Liquidação Duvidosa) ajusta o valor realizável de Contas a Receber/Clientes; portanto, é conta retificadora do Ativo (natureza credora)."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000199",
    "card_type": "photo_post",
    "discipline_id": "8b8b18de-686f-4de3-9814-03b1b8eb59a6",
    "primary_node_id": "e97be2e6-f73a-49a4-a3d9-3ce7de81085c",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.foco",
      "titulo": "200 Conteúdos · Base Completa",
      "image_url": "assets/reels/mesa-papiro.jpg",
      "legenda": "Cada card resolvido aqui fixa uma regra de prova sem peso morto. Continue rodando o feed e fechando seus lotes diários.",
      "tag": "Constância"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000200",
    "card_type": "photo_post",
    "discipline_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "primary_node_id": "49295892-1a92-48e6-896e-8b9574cdf2c7",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.prf",
      "titulo": "Rumo à Posse · Papiro IA",
      "image_url": "assets/reels/prf-formatura.jpg",
      "legenda": "Disciplina nos dias comuns é o que coloca seu nome na lista de aprovados. Bora para mais um lote!",
      "tag": "Aprovação"
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-200-lote-08')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
