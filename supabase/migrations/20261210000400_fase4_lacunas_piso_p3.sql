INSERT INTO public.feed_cards (
  id, card_type, status, discipline_id, primary_node_id, difficulty_tier, concept_key, legal_refs, ai_batch_id, content_payload
) VALUES
(
  'f4000001-0000-4000-8000-000000000001',
  'carousel',
  'aprovado',
  '63f6275e-95cb-4cbe-8b97-1f9591477901',
  'f760cb84-5c02-4568-b32f-650f2ea0cd75',
  'cebraspe',
  'lp-concordancia-haver',
  ARRAY['GRAM-CONCORDANCIA'],
  'fase4-p3-lacunas',
  '{
    "archetype": "versus",
    "handle": "@papiro.linguaportuguesa",
    "titulo": "HAVER vs. EXISTIR na prova",
    "slides": [
      {"layout": "cover", "badge": "COMPARATIVO DIRETO", "heading": "HAVER vs. EXISTIR", "highlight": "Por que um fica no singular e o outro vai para o plural?"},
      {"layout": "standard", "heading": "Regra do verbo HAVER", "body": "No sentido de existir, ocorrer ou tempo decorrido, o verbo HAVER é impessoal.\n• Fica sempre na 3ª pessoa do singular.\n• Transfere a impessoalidade ao verbo auxiliar."},
      {"layout": "comparison", "heading": "Comparação rápida", "left": {"title": "HAVER (impessoal)", "items": ["Houve muitas questões", "Deve haver motivos", "Faz dez anos"]}, "right": {"title": "EXISTIR (pessoal)", "items": ["Existiram muitas questões", "Devem existir motivos", "Existem provas"]}},
      {"layout": "example", "heading": "Aplicação de prova", "statement": "Devem haver novas vagas no edital.", "verdict": "ERRADO", "reason": "O auxiliar acompanha o principal impessoal: o correto é DEVE HAVER novas vagas."},
      {"layout": "summary", "heading": "Síntese de bolso", "body": "HAVER = existir/tempo -> SINGULAR.\nEXISTIR/OCORRER -> concorda com o sujeito.", "cta_label": "Entendi o macete"}
    ]
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000002',
  'short_post',
  'aprovado',
  'e62e34a2-a287-457a-823c-52179121e3c9',
  '34f4d4fd-2060-4138-b6ea-a8e5ebc9b6f9',
  'cebraspe',
  'dp-excludentes-ilicitude',
  ARRAY['CP-23', 'CP-25'],
  'fase4-p3-lacunas',
  '{
    "autor": "Papiro Penal",
    "handle": "@papiro.direitopenal",
    "tag": "Excludentes · Art. 23 CP",
    "texto": "Na legítima defesa (art. 25 do CP), a agressão precisa ser INJUSTA, atual ou iminente.\n• Contra animal sem dono atacando sozinho: estado de necessidade.\n• Contra animal instigado por alguém: legítima defesa.\n• O excesso pode ser doloso ou culposo."
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000003',
  'question',
  'aprovado',
  '89dbc4c6-3801-44d6-82bb-8ded8e96832c',
  '72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7',
  'letra_lei',
  'dpp-caracteristicas-ip',
  ARRAY['CPP-4-23', 'CPP-17'],
  'fase4-p3-lacunas',
  '{
    "banca": "Padrão CEBRASPE",
    "formato": "certo_errado",
    "enunciado": "A autoridade policial poderá mandar arquivar autos de inquérito quando verificar a atipicidade evidente da conduta investigada.",
    "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
    "gabarito": "E",
    "comentario": "Pelo art. 17 do CPP, a autoridade policial não poderá mandar arquivar autos de inquérito (indisponibilidade).",
    "ponto_chave": "Delegado nunca arquiva inquérito."
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000004',
  'carousel',
  'aprovado',
  '89dbc4c6-3801-44d6-82bb-8ded8e96832c',
  '72ab8cbc-19ea-4114-8cb9-ab64e8b69ed7',
  'cebraspe',
  'dpp-caracteristicas-ip',
  ARRAY['CPP-4-23', 'CPP-17'],
  'fase4-p3-lacunas',
  '{
    "archetype": "process_flow",
    "handle": "@papiro.processopenal",
    "titulo": "Características do Inquérito Policial",
    "slides": [
      {"layout": "cover", "badge": "FLUXO E CARACTERÍSTICAS", "heading": "Inquérito Policial sem mistério", "highlight": "As 6 características que despencam no Cebraspe."},
      {"layout": "standard", "heading": "Dispensável e Inquisitivo", "body": "• Dispensável: o MP pode denunciar sem IP se já tiver prova mínima.\n• Inquisitivo: não há contraditório pleno nem ampla defesa na fase policial."},
      {"layout": "standard", "heading": "Sigiloso e Indisponível", "body": "• Sigiloso: sigilo externo, mas o advogado acessa o que já foi documentado (Súmula Vinculante 14).\n• Indisponível: o delegado não arquiva o IP (art. 17 CPP)."},
      {"layout": "example", "heading": "Pegadinha clássica", "statement": "O IP é peça obrigatória para o oferecimento da denúncia.", "verdict": "ERRADO", "reason": "O IP é dispensável se houver justa causa por outros meios de prova."},
      {"layout": "summary", "heading": "Síntese de bolso", "body": "Escrito, sigiloso, oficial, oficioso, inquisitivo, dispensável e indisponível.", "cta_label": "Fixado"}
    ]
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000005',
  'question',
  'aprovado',
  '63f6275e-95cb-4cbe-8b97-1f9591477901',
  '16a6cd2b-a378-4ca6-96d8-213f29a502eb',
  'cebraspe',
  'lp-crase-proibida',
  ARRAY['GRAM-CRASE'],
  'fase4-p3-lacunas',
  '{
    "banca": "Padrão CEBRASPE",
    "formato": "certo_errado",
    "enunciado": "Na frase \"O edital fez referência à todas as etapas do certame\", o acento indicativo de crase está corretamente empregado.",
    "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
    "gabarito": "E",
    "comentario": "Não ocorre crase antes de pronome indefinido (todas), pois pronomes indefinidos não admitem artigo definido feminino.",
    "ponto_chave": "Antes de \"toda(s)\", crase fora."
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000006',
  'carousel',
  'aprovado',
  '63f6275e-95cb-4cbe-8b97-1f9591477901',
  '16a6cd2b-a378-4ca6-96d8-213f29a502eb',
  'cebraspe',
  'lp-crase-proibida',
  ARRAY['GRAM-CRASE'],
  'fase4-p3-lacunas',
  '{
    "archetype": "exceptions",
    "handle": "@papiro.linguaportuguesa",
    "titulo": "Crase Proibida: Lista Definitiva",
    "slides": [
      {"layout": "cover", "badge": "BLINDAGEM DE EXCEÇÕES", "heading": "Onde NUNCA vai crase", "highlight": "Elimine 80% das pegadinhas de crase em 30 segundos."},
      {"layout": "standard", "heading": "Verbos e Masculinos", "body": "• Antes de verbo no infinitivo: começou a estudar.\n• Antes de palavra masculina: andar a pé, venda a prazo."},
      {"layout": "standard", "heading": "Singular antes de Plural", "body": "• A + palavra no plural = crase PROIBIDA.\n• Exemplo: referiu-se a questões difíceis (sem crase)."},
      {"layout": "example", "heading": "Na prova", "statement": "O candidato dedicou-se à revisar os artigos.", "verdict": "ERRADO", "reason": "Revisar é verbo; verbo não aceita artigo feminino."},
      {"layout": "summary", "heading": "Resumo rápido", "body": "Verbo, masculino, pronome indefinido e \"a\" singular antes de plural: zero crase.", "cta_label": "Blindado"}
    ]
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000007',
  'carousel',
  'aprovado',
  '63f6275e-95cb-4cbe-8b97-1f9591477901',
  '16a6cd2b-a378-4ca6-96d8-213f29a502eb',
  'fgv',
  'lp-crase-proibida',
  ARRAY['GRAM-CRASE'],
  'fase4-p3-lacunas',
  '{
    "archetype": "trap_autopsy",
    "handle": "@papiro.linguaportuguesa",
    "titulo": "Crase com Palavras Repetidas",
    "slides": [
      {"layout": "cover", "badge": "AUTÓPSIA DE PEGADINHA", "heading": "Frente a frente, cara a cara", "highlight": "Por que expressões com palavras repetidas nunca levam crase?"},
      {"layout": "standard", "heading": "A regra clássica", "body": "Expressões formadas pela repetição da mesma palavra não admitem artigo definido.\n• Dia a dia, gota a gota, frente a frente, cara a cara."},
      {"layout": "comparison", "heading": "Não confunda", "left": {"title": "Repetidas (SEM crase)", "items": ["Frente a frente", "Cara a cara", "Gota a gota"]}, "right": {"title": "Locuções femininas (COM crase)", "items": ["Às vezes", "À medida que", "À noite"]}},
      {"layout": "example", "heading": "Teste rápido", "statement": "Ficaram frente à frente na audiência.", "verdict": "ERRADO", "reason": "Palavras repetidas rejeitam crase: frente a frente."},
      {"layout": "summary", "heading": "Macete final", "body": "Repetiu a palavra? Tire a crase na hora.", "cta_label": "Anotado"}
    ]
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000008',
  'short_post',
  'aprovado',
  '63f6275e-95cb-4cbe-8b97-1f9591477901',
  '16a6cd2b-a378-4ca6-96d8-213f29a502eb',
  'letra_lei',
  'lp-crase-proibida',
  ARRAY['GRAM-CRASE'],
  'fase4-p3-lacunas',
  '{
    "autor": "Papiro Português",
    "handle": "@papiro.linguaportuguesa",
    "tag": "Crase · Bizu direto",
    "texto": "Regra de ouro: no singular antes de plural, crase passa mal!\n• \"Referiu-se a provas antigas\" (sem crase).\n• Se colocar artigo plural: \"Referiu-se às provas antigas\" (com crase)."
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000009',
  'question',
  'aprovado',
  '63f6275e-95cb-4cbe-8b97-1f9591477901',
  'd2e8e52d-fb56-4a7b-8849-42729ffef256',
  'letra_lei',
  'lp-virgula-adjunto',
  ARRAY['GRAM-PONTUACAO'],
  'fase4-p3-lacunas',
  '{
    "banca": "Padrão CEBRASPE",
    "formato": "certo_errado",
    "enunciado": "Na frase \"Ontem, o candidato revisou o edital inteiro\", a vírgula após \"Ontem\" é obrigatória.",
    "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
    "gabarito": "E",
    "comentario": "Adjunto adverbial curto (até 2 ou 3 palavras) deslocado no início da frase tem vírgula facultativa, não obrigatória.",
    "ponto_chave": "Adjunto curto = vírgula facultativa."
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000010',
  'carousel',
  'aprovado',
  '63f6275e-95cb-4cbe-8b97-1f9591477901',
  'd2e8e52d-fb56-4a7b-8849-42729ffef256',
  'cebraspe',
  'lp-virgula-adjunto',
  ARRAY['GRAM-PONTUACAO'],
  'fase4-p3-lacunas',
  '{
    "archetype": "versus",
    "handle": "@papiro.linguaportuguesa",
    "titulo": "Vírgula no Adjunto Adverbial",
    "slides": [
      {"layout": "cover", "badge": "COMPARATIVO DIRETO", "heading": "Vírgula: Curto vs. Longo", "highlight": "Quando a vírgula é facultativa e quando ela é obrigatória."},
      {"layout": "standard", "heading": "Adjunto Curto (até 2 palavras)", "body": "Deslocado para o início ou meio da oração: vírgula FACULTATIVA.\n• Exemplo: Hoje, revisei crase / Hoje revisei crase."},
      {"layout": "standard", "heading": "Adjunto Longo (3+ palavras)", "body": "Deslocado para o início ou meio da oração: vírgula OBRIGATÓRIA.\n• Exemplo: Durante toda a semana passada, revisei crase."},
      {"layout": "example", "heading": "Questão real de banca", "statement": "A retirada da vírgula em \"Em 2024, o concurso foi aberto\" gera erro gramatical.", "verdict": "ERRADO", "reason": "\"Em 2024\" tem apenas 2 palavras; a vírgula é facultativa."},
      {"layout": "summary", "heading": "Síntese de bolso", "body": "Curto deslocado = facultativa. Longo deslocado = obrigatória.", "cta_label": "Entendido"}
    ]
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000011',
  'carousel',
  'aprovado',
  '63f6275e-95cb-4cbe-8b97-1f9591477901',
  'd2e8e52d-fb56-4a7b-8849-42729ffef256',
  'fgv',
  'lp-virgula-adjunto',
  ARRAY['GRAM-PONTUACAO'],
  'fase4-p3-lacunas',
  '{
    "archetype": "trap_autopsy",
    "handle": "@papiro.linguaportuguesa",
    "titulo": "Armadilha da Vírgula Única no Meio",
    "slides": [
      {"layout": "cover", "badge": "AUTÓPSIA DE PEGADINHA", "heading": "Uma vírgula só no meio?", "highlight": "Por que esquecer a segunda vírgula derruba você na prova."},
      {"layout": "standard", "heading": "Termo intercalado pede par", "body": "Se o adjunto adverbial longo entra entre o sujeito e o verbo, exige DUAS vírgulas.\n• Deixar só uma separa o sujeito do verbo (erro grave)."},
      {"layout": "example", "heading": "Veja o erro clássico", "statement": "O candidato, após meses de estudo intenso passou na prova.", "verdict": "ERRADO", "reason": "Faltou a vírgula após \"intenso\" para fechar a intercalação."},
      {"layout": "standard", "heading": "Forma correta", "body": "O candidato, após meses de estudo intenso, passou na prova."},
      {"layout": "summary", "heading": "Regra de ouro", "body": "Intercalou no meio da frase? Abre vírgula e fecha vírgula.", "cta_label": "Blindado"}
    ]
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000012',
  'question',
  'aprovado',
  '40a7f1bd-0020-44a4-9089-86f944c9e6e6',
  'a8563d28-ba60-4c21-9977-dc9bec4e1ccd',
  'cebraspe',
  'dc-inviolabilidade-domicilio',
  ARRAY['CF-5-XI'],
  'fase4-p3-lacunas',
  '{
    "banca": "Padrão CEBRASPE",
    "formato": "certo_errado",
    "enunciado": "Com determinação judicial, a polícia pode ingressar no domicílio do morador durante a noite, sem consentimento, para cumprir mandado de busca e apreensão.",
    "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
    "gabarito": "E",
    "comentario": "Pelo art. 5º, XI, da CF, por determinação judicial o ingresso sem consentimento só pode ocorrer DURANTE O DIA.",
    "ponto_chave": "Ordem judicial = somente durante o dia."
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000013',
  'question',
  'aprovado',
  '40a7f1bd-0020-44a4-9089-86f944c9e6e6',
  'a8563d28-ba60-4c21-9977-dc9bec4e1ccd',
  'cebraspe',
  'dc-inviolabilidade-domicilio',
  ARRAY['CF-5-XI'],
  'fase4-p3-lacunas',
  '{
    "banca": "Padrão CEBRASPE",
    "formato": "certo_errado",
    "enunciado": "Para fins de proteção constitucional da inviolabilidade do domicílio, o conceito de casa abrange também o escritório profissional fechado ao público.",
    "alternativas": [{"id": "C", "texto": "Certo"}, {"id": "E", "texto": "Errado"}],
    "gabarito": "C",
    "comentario": "O STF interpreta o termo casa de forma ampla, alcançando compartimento não aberto ao público onde alguém exerce profissão ou atividade.",
    "ponto_chave": "Casa = moradia + espaço profissional reservado."
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000014',
  'carousel',
  'aprovado',
  '40a7f1bd-0020-44a4-9089-86f944c9e6e6',
  'a8563d28-ba60-4c21-9977-dc9bec4e1ccd',
  'cebraspe',
  'dc-inviolabilidade-domicilio',
  ARRAY['CF-5-XI'],
  'fase4-p3-lacunas',
  '{
    "archetype": "case_law",
    "handle": "@papiro.constitucional",
    "titulo": "Entrada em Domicílio sem Mandado (STF)",
    "slides": [
      {"layout": "cover", "badge": "JURISPRUDÊNCIA DECODIFICADA", "heading": "Quando a polícia entra sem mandado?", "highlight": "As 4 exceções do art. 5º, XI + o Tema 280 do STF."},
      {"layout": "standard", "heading": "Dia ou Noite (4 casos)", "body": "• Flagrante delito\n• Desastre\n• Prestar socorro\n• Consentimento do morador"},
      {"layout": "standard", "heading": "Só durante o DIA", "body": "• Por determinação judicial (mandado de busca).\n• À noite com mandado, sem consentimento, é ilícito."},
      {"layout": "example", "heading": "Tema 280 STF", "statement": "Denúncia anônima isolada autoriza ingresso em domicílio sem mandado.", "verdict": "ERRADO", "reason": "Exige fundadas razões prévias que indiquem flagrante delito."},
      {"layout": "summary", "heading": "Síntese de bolso", "body": "Flagrante, desastre, socorro = qualquer hora. Mandado judicial = só de dia.", "cta_label": "Fixado"}
    ]
  }'::jsonb
),
(
  'f4000001-0000-4000-8000-000000000015',
  'short_post',
  'aprovado',
  '40a7f1bd-0020-44a4-9089-86f944c9e6e6',
  'a8563d28-ba60-4c21-9977-dc9bec4e1ccd',
  'letra_lei',
  'dc-inviolabilidade-domicilio',
  ARRAY['CF-5-XI'],
  'fase4-p3-lacunas',
  '{
    "autor": "Papiro Constitucional",
    "handle": "@papiro.constitucional",
    "tag": "Art. 5º, XI · Domicílio",
    "texto": "Regra de prova: mandado judicial = SOMENTE DE DIA.\nFlagrante delito, desastre ou prestar socorro = QUALQUER HORA (dia ou noite)."
  }'::jsonb
)
ON CONFLICT (id) DO NOTHING;
