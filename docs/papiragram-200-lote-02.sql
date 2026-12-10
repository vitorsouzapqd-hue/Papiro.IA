-- Lote 2 de 8 (25 cards) · Plano Mestre de 200 Conteúdos do Papiragram
-- Escopo: Português Base (Crase, Pontuação e Vírgula, Concordância Verbal e Nominal)
-- Distribuição: 16 question (8 certo_errado, 8 multipla_escolha), 3 carousel (6 telas cada), 3 short_post, 2 poll, 1 photo_post.
-- Execute no Supabase SQL Editor (idempotente via ai_batch_id e on conflict do nothing).

do $seed$
declare
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-200-lote-02') then
    raise notice 'Lote papiragram-200-lote-02 já existe em feed_cards. Nenhuma alteração aplicada.';
    return;
  end if;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9300-000000000026",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "16a6cd2b-a378-4ca6-96d8-213f29a502eb",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "No enunciado 'O atendimento ocorre de segunda a sexta-feira, das 8h às 18h', o emprego do acento indicativo de crase está correto em 'às 18h' e sua ausência em 'a sexta-feira' justifica-se pela falta de artigo antes do segundo termo.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "Paralelismo na indicação de intervalo:\n\n• 'de segunda' (sem artigo) exige 'a sexta-feira' (sem crase).\n• 'das 8h' (com artigo 'as') exige 'às 18h' (com crase).\n• Se fosse 'da segunda à sexta', ambos teriam artigo e crase.",
      "ponto_chave": "De... a... (sem crase). Da... à... (com crase). Horas exatas levam crase."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000027",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "16a6cd2b-a378-4ca6-96d8-213f29a502eb",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Na frase 'Voltou à casa exausto após o plantão', o emprego da crase é obrigatório por se tratar do substantivo feminino 'casa' precedido da preposição exigida pelo verbo 'voltar'.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "E",
      "comentario": "Regra clássica das palavras 'casa' e 'terra':\n\n• 'Casa' no sentido de próprio lar, SEM especificador (adjetivo/locução), NÃO admite artigo e NÃO leva crase ('Voltou a casa').\n• 'Casa' ESPECIFICADA leva crase ('Voltou à casa dos pais').",
      "ponto_chave": "Casa sem especificador = sem crase. Casa especificada = com crase."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000028",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f804b261-b409-4c4e-ae42-35ee82ed2a1f",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Tribunais",
      "formato": "certo_errado",
      "enunciado": "Em 'O servidor referiu-se à minha decisão com respeito', a retirada do acento grave mantém a correção gramatical do período.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "Crase FACULTATIVA em 3 casos clássicos:\n\n• Antes de pronome possessivo feminino adjetivo (minha, sua, nossa) no singular.\n• Antes de nome próprio feminino (Entreguei a/à Maria).\n• Depois da preposição 'até' (Fui até a/à porta).",
      "ponto_chave": "Antes de possessivo feminino singular (minha/sua) a crase é facultativa."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000029",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "16a6cd2b-a378-4ca6-96d8-213f29a502eb",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a alternativa em que o acento indicativo de crase foi empregado corretamente segundo a norma-padrão:",
      "alternativas": [
        { "id": "A", "texto": "O edital refere-se à vagas destinadas a candidatos com deficiência." },
        { "id": "B", "texto": "Redigiu a petição à lápis antes de digitalizá-la no sistema." },
        { "id": "C", "texto": "A comissão chegou à conclusão de que houve erro material." },
        { "id": "D", "texto": "Dirigiu-se à Vossa Excelência com extrema cordialidade." }
      ],
      "gabarito": "C",
      "comentario": "Análise das alternativas:\n\n• A) Errado: 'a' no singular antes de plural ('vagas') proíbe crase.\n• B) Errado: 'lápis' é palavra masculina.\n• C) Correto: 'chegar a' + 'a conclusão' = 'à conclusão'.\n• D) Errado: pronomes de tratamento (salvo senhora, senhorita, dona) não admitem artigo.",
      "ponto_chave": "'A' singular antes de palavra no plural nunca leva crase."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000030",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "16a6cd2b-a378-4ca6-96d8-213f29a502eb",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a opção em que a crase é OBRIGATÓRIA mesmo diante de termo que, à primeira vista, parece masculino ou indefinido:",
      "alternativas": [
        { "id": "A", "texto": "Entreguei o ofício à alguém da secretaria." },
        { "id": "B", "texto": "Escreveu um texto à Machado de Assis." },
        { "id": "C", "texto": "Ficou frente à frente com o examinador." },
        { "id": "D", "texto": "Respondeu à cada candidato no prazo legal." }
      ],
      "gabarito": "B",
      "comentario": "Locução subentendendo 'à moda de' / 'à maneira de':\n\n• 'à Machado de Assis' (= à moda de Machado de Assis) leva crase obrigatória.\n• A) 'alguém' (pronome indefinido) proíbe crase.\n• C) Palavras repetidas ('frente a frente') proíbem crase.\n• D) 'cada' (pronome indefinido) proíbe crase.",
      "ponto_chave": "Subentendendo 'à moda de' = crase obrigatória mesmo antes de nome masculino."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000031",
    "card_type": "carousel",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f804b261-b409-4c4e-ae42-35ee82ed2a1f",
    "difficulty_tier": "fgv",
    "content_payload": {
      "archetype": "exceptions",
      "title": "Blindagem Total de Crase",
      "subtitle": "Os 3 casos facultativos e as exceções que derrubam na prova",
      "legal_basis": "Regência Nominal/Verbal e Emprego do Acento Grave",
      "handle": "@papiro.portugues",
      "slides": [
        {
          "layout": "cover",
          "badge": "PORTUGUÊS • BLINDAGEM DE EXCEÇÕES",
          "heading": "Antes de masculino nunca tem crase?",
          "highlight": "Quem decora regra pela metade cai em 'à moda de', 'casa', 'terra' e possessivos.",
          "footer_hint": "Deslize 6 telas para blindar crase →"
        },
        {
          "layout": "standard",
          "heading": "1. A Fórmula da Crase",
          "bullets": [
            "**Crase:** fusão da preposição **a** (exigida pelo termo anterior) + artigo feminino **a(s)** ou **a** inicial de *aquele(s), aquela(s), aquilo*.",
            "**Teste clássico:** troque o termo feminino por um masculino equivalente; se virar **ao**, há crase."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. Os 3 Casos Facultativos",
          "bullets": [
            "**Pronome possessivo feminino singular:** Referiu-se a/à minha nota.",
            "**Nome próprio feminino:** Entregou a/à Ana.",
            "**Após a preposição ATÉ:** Caminhou até a/à delegacia."
          ],
          "callout": {
            "type": "trap",
            "text": "Se o possessivo estiver no PLURAL ou sem substantivo após ele, muda a regra: 'Refiro-me à minha e não à sua' (aqui o segundo é obrigatório!)."
          }
        },
        {
          "layout": "standard",
          "heading": "3. Exceções Famosas",
          "bullets": [
            "**À moda de (oculta):** 'Bife à milanesa', 'Gol à Pelé' -> crase OBRIGATÓRIA.",
            "**Casa / Terra / Distância:** sem especificador -> SEM crase ('Chegou a terra'). Especificada -> COM crase ('À terra dos avós').",
            "**Locuções adverbiais femininas:** à noite, às vezes, à toa, à medida que."
          ]
        },
        {
          "layout": "example",
          "heading": "4. Como cai na FGV",
          "statement": "“O documento foi enviado à sua Excelência, o Secretário.”",
          "verdict": "ERRADO",
          "reason": "Pronomes de tratamento como Vossa/Sua Excelência não aceitam artigo; portanto, não ocorre crase."
        },
        {
          "layout": "summary",
          "heading": "5. Bizu de Bolso",
          "bullets": [
            "**Proibidas:** verbo, masculino (salvo à moda de), repetidas, 'a' singular + plural.",
            "**Facultativas:** Minha/Sua + Nome de mulher + Até.",
            "**Vou a, volto da:** crase há! **Vou a, volto de:** crase pra quê?"
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000032",
    "card_type": "short_post",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f804b261-b409-4c4e-ae42-35ee82ed2a1f",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.portugues",
      "autor": "Prof. Português",
      "texto": "Aquele(a) / Aquilo com crase em 5 segundos:\n\n• Troque por 'a este(a) / a isto'. Se couber a preposição 'a', tem crase!\n• Ex.: 'Assisti àquele filme' -> 'Assisti a este filme' (TEM crase).\n• Ex.: 'Comprei aquele livro' -> 'Comprei este livro' (SEM crase).",
      "tag": "Crase"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000033",
    "card_type": "poll",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "16a6cd2b-a378-4ca6-96d8-213f29a502eb",
    "difficulty_tier": "fgv",
    "content_payload": {
      "handle": "@papiro.portugues",
      "pergunta": "Em 'O parecer foi entregue à duas candidatas', o acento grave está:",
      "opcoes": [
        { "id": "A", "texto": "Correto, pois 'entregar' pede preposição." },
        { "id": "B", "texto": "Errado, pois 'duas' é numeral sem artigo ('às duas')." }
      ],
      "gabarito": "B",
      "explicacao": "No singular, 'à' antes de palavra plural ('à duas candidatas') é erro grave. Além disso, diante de numeral cardinal sem determinante definido, usa-se apenas a preposição: 'a duas candidatas'."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000034",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "d2e8e52d-fb56-4a7b-8849-42729ffef256",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Na frase 'Os peritos criminais, após longa análise técnica no local do crime, elaboraram o laudo oficial', as vírgulas isolam um adjunto adverbial intercalado na oração.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "Ordem direta: 'Os peritos criminais elaboraram o laudo oficial após longa análise técnica no local do crime.'\n\n• Ao intercalar o adjunto adverbial longo entre o sujeito e o verbo, as DUAS vírgulas não separam sujeito e verbo, apenas isolam o termo deslocado.",
      "ponto_chave": "Uma vírgula entre sujeito e verbo = proibido. Duas vírgulas isolando intercalação = correto."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000035",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "a1b41086-55c1-404b-abd0-f56f541f522f",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "A supressão das vírgulas no período 'Os candidatos, que entregaram os documentos no prazo, foram convocados' preserva tanto a correção gramatical quanto o sentido original do texto.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "E",
      "comentario": "Oração subordinada adjetiva:\n\n• **Com vírgulas (explicativa):** TODOS os candidatos entregaram os documentos e todos foram convocados.\n• **Sem vírgulas (restritiva):** APENAS os que entregaram no prazo foram convocados.\n• Mantém a correção gramatical, mas **ALTERA o sentido**.",
      "ponto_chave": "Vírgula em oração adjetiva: tirar/colocar mantém a gramática, mas MUDA O SENTIDO."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000036",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "d2e8e52d-fb56-4a7b-8849-42729ffef256",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Tribunais",
      "formato": "certo_errado",
      "enunciado": "No período 'O edital foi publicado hoje, porém as inscrições só começam na próxima semana', é facultativo o emprego da vírgula antes da conjunção adversativa 'porém'.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "E",
      "comentario": "Conjunções adversativas (mas, porém, contudo, todavia, entretanto, no entanto) ligando orações coordenadas exigem vírgula **OBRIGATÓRIA** antes da conjunção.",
      "ponto_chave": "Antes de conjunção adversativa (mas, porém, contudo) a vírgula é obrigatória."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000037",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "d2e8e52d-fb56-4a7b-8849-42729ffef256",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a alternativa em que o emprego da vírgula está plenamente correto conforme a norma-padrão:",
      "alternativas": [
        { "id": "A", "texto": "O delegado solicitou, que o perito comparecesse imediatamente." },
        { "id": "B", "texto": "Estudamos Direito Penal todos os dias; nosso foco, a aprovação." },
        { "id": "C", "texto": "Todos os aprovados na primeira etapa, receberam a convocação oficial." },
        { "id": "D", "texto": "A banca divulgou, o resultado preliminar nesta manhã." }
      ],
      "gabarito": "B",
      "comentario": "Análise:\n\n• A) Errado: separa verbo ('solicitou') de sua oração objetiva direta.\n• B) Correto: vírgula indica zeugma/elipse do verbo 'é' ('nosso foco [é] a aprovação').\n• C) Errado: uma vírgula separando sujeito do verbo.\n• D) Errado: separa verbo ('divulgou') do objeto direto.",
      "ponto_chave": "Vírgula por elipse verbal (zeugma) é obrigatória e muito cobrada pela FGV."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000038",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "d2e8e52d-fb56-4a7b-8849-42729ffef256",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Em 'O advogado apresentou a petição, e o juiz analisou o pedido no mesmo dia', a vírgula antes do 'e' é considerada:",
      "alternativas": [
        { "id": "A", "texto": "incorreta, pois o 'e' jamais admite vírgula antes de si." },
        { "id": "B", "texto": "recomendada/correta, pois as orações coordenadas possuem sujeitos diferentes." },
        { "id": "C", "texto": "obrigatória por se tratar de oração subordinada substantiva." },
        { "id": "D", "texto": "indicativa de vocativo deslocado no meio do período." }
      ],
      "gabarito": "B",
      "comentario": "Quando a conjunção 'e' liga orações com **sujeitos diferentes** ('O advogado' vs. 'o juiz'), a vírgula antes do 'e' é recomendada/correta para clareza.",
      "ponto_chave": "Vírgula antes do 'e': sujeitos diferentes, valor adversativo ou polissíndeto."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000039",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "d2e8e52d-fb56-4a7b-8849-42729ffef256",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a frase em que a alteração de pontuação cria ambiguidade ou erro por separar termos sintaticamente ligados:",
      "alternativas": [
        { "id": "A", "texto": "Brasília, 15 de maio de 2026." },
        { "id": "B", "texto": "Candidatos, leiam o edital com atenção." },
        { "id": "C", "texto": "O juiz, ouviu a testemunha com serenidade." },
        { "id": "D", "texto": "Ela estudou muito; passou, portanto, no concurso." }
      ],
      "gabarito": "C",
      "comentario": "Análise:\n\n• A) Correto: local e data.\n• B) Correto: vocativo isolado.\n• C) Errado: separa o sujeito ('O juiz') do verbo ('ouviu') com uma vírgula.\n• D) Correto: conjunção conclusiva deslocada ('portanto') entre vírgulas.",
      "ponto_chave": "Conjunção deslocada ('portanto', 'porém') fica entre vírgulas."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000040",
    "card_type": "carousel",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "a1b41086-55c1-404b-abd0-f56f541f522f",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "trap_autopsy",
      "title": "Autópsia da Vírgula em Provas",
      "subtitle": "Por que 80% caem na diferença entre pausa na fala e sintaxe",
      "legal_basis": "Pontuação e Relações Sintáticas",
      "handle": "@papiro.portugues",
      "slides": [
        {
          "layout": "cover",
          "badge": "PORTUGUÊS • AUTÓPSIA DE PEGADINHA",
          "heading": "Se deu vontade de respirar, põe vírgula?",
          "highlight": "Esse erro de intuição derruba candidatos em questões simples de Cebraspe e FGV.",
          "footer_hint": "Deslize 6 telas para operar pela sintaxe →"
        },
        {
          "layout": "standard",
          "heading": "1. A Armadilha Clássica",
          "bullets": [
            "**Enunciado longo:** 'Todos os candidatos inscritos para o cargo de auditor fiscal da receita federal, deverão comparecer.'",
            "**Ilusão:** o sujeito é enorme, então o ouvido pede pausa. Na gramática, essa vírgula é **PROIBIDA**."
          ]
        },
        {
          "layout": "standard",
          "heading": "2. O Corte Cirúrgico (SVC)",
          "bullets": [
            "**Sujeito + Verbo + Complemento:** na ordem direta, **nunca** se coloca vírgula única entre eles.",
            "**Exceção visual:** se houver algo **intercalado** no meio, você usa **DUAS vírgulas** (uma abre, outra fecha)."
          ],
          "callout": {
            "type": "law",
            "text": "Se você apagar o trecho entre duas vírgulas, o restante da frase precisa ficar intacto (Sujeito + Verbo) sem nenhuma vírgula sobrando."
          }
        },
        {
          "layout": "comparison",
          "heading": "3. O 'Que' Explicativo vs. Restritivo",
          "left": {
            "title": "COM VÍRGULA (EXPLICATIVA)",
            "items": [
              "Vale para TODOS do grupo",
              "Funciona como aposto explicativo",
              "Ex.: Os homens, que são mortais..."
            ]
          },
          "right": {
            "title": "SEM VÍRGULA (RESTRITIVA)",
            "items": [
              "Vale para APENAS PARTE do grupo",
              "Delimita um subconjunto",
              "Ex.: Os alunos que estudam passam."
            ]
          }
        },
        {
          "layout": "example",
          "heading": "4. Como a banca repete o golpe",
          "statement": "“A exclusão da vírgula após 'revisão' em 'Após a revisão, o aluno dormiu' torna o período gramaticalmente incorreto.”",
          "verdict": "ERRADO",
          "reason": "Adjunto adverbial curto deslocado (até 2 ou 3 palavras) torna a vírgula FACULTATIVA, não obrigatória."
        },
        {
          "layout": "summary",
          "heading": "5. Antídoto de Prova",
          "bullets": [
            "**Nunca separe:** Sujeito <-> Verbo <-> Objeto.",
            "**Adjunto deslocado:** Longo = obrigatório; Curto = facultativo.",
            "**Porém/Portanto deslocado:** sempre entre vírgulas."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000041",
    "card_type": "short_post",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "d2e8e52d-fb56-4a7b-8849-42729ffef256",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.portugues",
      "autor": "Prof. Português",
      "texto": "Dois pontos de atenção em Vírgula:\n\n• Vírgula única entre sujeito e verbo = ERRO.\n• Adjunto adverbial curto no início ('Ontem, estudei') = FACULTATIVA.\n• Adjunto adverbial longo no início ('Na manhã de ontem, após o café, estudei') = OBRIGATÓRIA.",
      "tag": "Pontuação"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000042",
    "card_type": "photo_post",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "d2e8e52d-fb56-4a7b-8849-42729ffef256",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.foco",
      "titulo": "Papiro · Mesa de Revisão",
      "image_url": "assets/reels/mesa-papiro.jpg",
      "legenda": "Português derruba quem subestima e aprova quem domina a base. Dez minutos por dia aqui mantêm sua sintaxe afiada.",
      "tag": "Constância"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000043",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f760cb84-5c02-4568-b32f-650f2ea0cd75",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Na frase 'Faz cinco meses que o edital foi autorizado', o verbo 'fazer' deve permanecer na terceira pessoa do singular, por indicar tempo transcorrido.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "C",
      "comentario": "O verbo FAZER indicando **tempo decorrido** ou fenômeno natural é **impessoal** (oração sem sujeito) e fica obrigatoriamente na 3ª pessoa do singular ('Faz cinco meses', 'Deve fazer cinco meses').",
      "ponto_chave": "Fazer (tempo decorrido) = impessoal, sempre no singular."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000044",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "415a8b91-3de4-44fc-8762-b3d1eb3d149c",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "certo_errado",
      "enunciado": "Na oração 'Alugam-se salas comerciais no centro da cidade', a substituição de 'Alugam-se' por 'Aluga-se' mantém a correção gramatical, pois o pronome 'se' atua como índice de indeterminação do sujeito.",
      "alternativas": [
        { "id": "C", "texto": "Certo" },
        { "id": "E", "texto": "Errado" }
      ],
      "gabarito": "E",
      "comentario": "VTD ('alugar') + 'se' = **Partícula Apassivadora**!\n\n• 'Salas comerciais' é o **sujeito paciente** ('Salas comerciais são alugadas').\n• Logo, o verbo DEVE ir para o plural: **Alugam-se salas**.",
      "ponto_chave": "VTD + se = concorda com o sujeito ('Alugam-se salas'). VTI/VI + se = singular ('Precisa-se de técnicos')."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000045",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f760cb84-5c02-4568-b32f-650f2ea0cd75",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a alternativa em que a concordância verbal está inteiramente correta segundo a norma-padrão:",
      "alternativas": [
        { "id": "A", "texto": "Precisam-se de novos peritos para o instituto." },
        { "id": "B", "texto": "A maioria dos candidatos compareceram ou compareceu à prova." },
        { "id": "C", "texto": "Houveram muitos recursos contra o gabarito oficial." },
        { "id": "D", "texto": "Devem haver poucas vagas para essa região." }
      ],
      "gabarito": "B",
      "comentario": "Análise:\n\n• A) Errado: 'Precisar de' (VTI) + 'se' exige verbo no singular ('Precisa-se de novos peritos').\n• B) Correto: expressão partitiva ('A maioria dos candidatos') admite concordância no singular (com 'maioria') ou no plural (com 'candidatos').\n• C e D) Errado: 'haver' (= existir) e seu auxiliar permanecem no singular ('Houve', 'Deve haver').",
      "ponto_chave": "Expressão partitiva + plural ('a maioria dos...') admite singular ou plural."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000046",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f760cb84-5c02-4568-b32f-650f2ea0cd75",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a frase em que a concordância nominal do termo destacado contraria a norma-padrão:",
      "alternativas": [
        { "id": "A", "texto": "Seguem anexas ao processo as certidões solicitadas." },
        { "id": "B", "texto": "É proibida a entrada de pessoas sem credencial." },
        { "id": "C", "texto": "Os candidatos estão quites com o serviço eleitoral." },
        { "id": "D", "texto": "As candidatas mesmas disseram: 'Muito obrigado', ao final da entrevista." }
      ],
      "gabarito": "D",
      "comentario": "Regra de concordância nominal:\n\n• 'Obrigado' concorda em gênero e número com quem agradece! Mulheres dizem **'Muito obrigada' / 'Muito obrigadas'**.\n• A) 'Anexo' é adjetivo e concorda ('anexas').\n• B) 'É proibida a entrada' (com determinante 'a', concorda).\n• C) 'Quites' concorda com 'Os candidatos'.",
      "ponto_chave": "'Obrigado/a', 'anexo/a', 'mesmo/a' e 'quite(s)' concordam com o referente."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000047",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f760cb84-5c02-4568-b32f-650f2ea0cd75",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "Treino Direto",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a opção que completa corretamente as lacunas: 'Mais de um candidato _______ o recurso, mas _______ cerca de vinte questões anuladas na banca.'",
      "alternativas": [
        { "id": "A", "texto": "protocolaram / faltou" },
        { "id": "B", "texto": "protocolou / faltaram" },
        { "id": "C", "texto": "protocolaram / faltaram" },
        { "id": "D", "texto": "protocolou / faltou" }
      ],
      "gabarito": "B",
      "comentario": "Regras de concordância verbal:\n\n• 'Mais de um' (sem reciprocidade nem repetição) leva o verbo ao **SINGULAR** ('protocolou').\n• 'Cerca de' + numeral plural leva o verbo ao **PLURAL** ('faltaram cerca de vinte questões').",
      "ponto_chave": "'Mais de um' = singular (salvo reciprocidade); 'Cerca de + plural' = plural."
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000048",
    "card_type": "carousel",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "415a8b91-3de4-44fc-8762-b3d1eb3d149c",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "archetype": "versus",
      "title": "Partícula 'SE': Apassivadora vs. Indeterminadora",
      "subtitle": "O critério definitivo da transitividade verbal",
      "legal_basis": "Concordância Verbal e Voz Passiva Sintética",
      "handle": "@papiro.portugues",
      "slides": [
        {
          "layout": "cover",
          "badge": "PORTUGUÊS • DUELO DE BANCA",
          "heading": "'Aluga-se casas' ou 'Alugam-se casas'?",
          "highlight": "Saber se o verbo vai para o plural depende apenas de identificar o tipo de 'se'.",
          "footer_hint": "Deslize 6 telas para nunca mais errar o 'se' →"
        },
        {
          "layout": "standard",
          "heading": "1. A Chave Está na Preposição",
          "bullets": [
            "**Sem preposição após o verbo (VTD / VTDI):** o 'se' é **Pronome Apassivador (PA)**.",
            "**Com preposição após o verbo (VTI / VI / VL):** o 'se' é **Índice de Indeterminação do Sujeito (IIS)**."
          ]
        },
        {
          "layout": "comparison",
          "heading": "2. Duelo Direto",
          "left": {
            "title": "APASSIVADOR (PA)",
            "items": [
              "Verbo: VTD ou VTDI",
              "Sujeito: EXISTE (paciente)",
              "Concordância: Verbo CONCORDA com o sujeito",
              "Ex.: Vendem-se imóveis"
            ]
          },
          "right": {
            "title": "INDETERMINAÇÃO (IIS)",
            "items": [
              "Verbo: VTI, VI ou VL",
              "Sujeito: INDETERMINADO",
              "Concordância: Verbo TRAVADO no 3º singular",
              "Ex.: Precisa-se de estagiários"
            ]
          }
        },
        {
          "layout": "standard",
          "heading": "3. O Teste da Voz Passiva Analítica",
          "bullets": [
            "**Teste:** tente transformar em 'X é/são + particípio'.",
            "'Vendem-se carros' -> 'Carros são vendidos' (faz sentido = PA = plural!).",
            "'Precisa-se de técnicos' -> 'De técnicos são precisados' (não existe = IIS = singular!)."
          ],
          "callout": {
            "type": "trap",
            "text": "Se o verbo tiver locução ('Devem-se analisar os autos'), o auxiliar também vai para o plural ('Os autos devem ser analisados')."
          }
        },
        {
          "layout": "example",
          "heading": "4. Como cai na questão",
          "statement": "“Em 'Trata-se de questões complexas', o verbo deve ir para o plural para concordar com 'questões'.”",
          "verdict": "ERRADO",
          "reason": "'Tratar-se de' é VTI (tem preposição 'de'). O 'se' é IIS e o verbo fica obrigatoriamente no singular."
        },
        {
          "layout": "summary",
          "heading": "5. Mapa Rápido",
          "bullets": [
            "**VTD + se:** sujeito sem preposição -> **concorda** (singular ou plural).",
            "**VTI/VI/VL + se:** tem preposição ou não tem objeto direto -> **3ª pessoa do singular sempre**."
          ],
          "cta_label": "Dominei o conteúdo • Validar agora"
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000049",
    "card_type": "short_post",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f760cb84-5c02-4568-b32f-650f2ea0cd75",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.portugues",
      "autor": "Prof. Português",
      "texto": "Resumo relâmpago de Concordância:\n\n• HAVER (= existir) e FAZER (tempo): travam no singular (e passam isso ao auxiliar).\n• EXISTIR / OCORRER / ACONTECER: pessoais, vão ao plural.\n• BASTANTE: adjetivo varia ('bastantes provas'); advérbio não varia ('estudou bastante').",
      "tag": "Concordância"
    }
  },
  {
    "id": "00000000-0000-4000-9300-000000000050",
    "card_type": "poll",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "f760cb84-5c02-4568-b32f-650f2ea0cd75",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.portugues",
      "pergunta": "Qual forma está correta? '_______ ser duas horas da tarde quando o resultado saiu.'",
      "opcoes": [
        { "id": "A", "texto": "Devia" },
        { "id": "B", "texto": "Deviam" }
      ],
      "gabarito": "B",
      "explicacao": "Os verbos SER, PARECER e DAR indicando horas, datas ou distâncias concordam com o numeral! 'Eram duas horas' -> 'Deviam ser duas horas'. Só fica no singular se for 'uma hora' ('Devia ser uma hora')."
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-200-lote-02')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
