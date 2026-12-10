-- Seed idempotente de 100 conteúdos do Papiragram (Local + Supabase).
-- Gerado a partir de core/papiragram-test-bank.js.
--
-- ANTES DE EXECUTAR NO SUPABASE SQL EDITOR:
-- 1. Envie as 4 imagens de assets/reels/ para o bucket público "papiragram-media":
--    reels/pf-formatura.jpg, reels/prf-formatura.jpg, reels/academia-treino.jpg, reels/mesa-papiro.jpg.
-- 2. Substitua SEU-PROJETO pelo project ref do seu Supabase (ou mantenha URL https pública válida).
--
-- Distribuição: 65 question, 13 carousel, 11 short_post, 7 poll, 4 photo_post (100 cards, 17 nós).
do $seed$
declare
  v_lvl_schema text;
  v_lvl_udt text;
  v_disc_lvl text;
  v_topic_lvl text;
  n record;
  c record;
begin
  if exists (select 1 from public.feed_cards where ai_batch_id = 'papiragram-seed-100-v1') then
    raise notice 'Lote papiragram-seed-100-v1 já existe em feed_cards. Nenhuma alteração aplicada.';
    return;
  end if;

  select c_col.udt_schema, c_col.udt_name into v_lvl_schema, v_lvl_udt
  from information_schema.columns c_col
  where c_col.table_schema = 'public' and c_col.table_name = 'taxonomy_nodes' and c_col.column_name = 'level';

  select tn.level::text into v_disc_lvl
  from public.taxonomy_nodes tn
  where tn.parent_id is null
  limit 1;

  select tn.level::text into v_topic_lvl
  from public.taxonomy_nodes tn
  where tn.parent_id is not null
    and not exists (select 1 from public.taxonomy_nodes ch where ch.parent_id = tn.id)
  limit 1;

  if v_lvl_udt in ('int2', 'int4', 'int8') then
    v_disc_lvl := coalesce(v_disc_lvl, '1');
    v_topic_lvl := coalesce(v_topic_lvl, '2');
  else
    v_disc_lvl := coalesce(v_disc_lvl, 'disciplina');
    v_topic_lvl := coalesce(v_topic_lvl, 'topico');
  end if;

  for n in
    select * from jsonb_to_recordset($nodes_json$
[
  {
    "id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "parent_id": null,
    "is_disc": true,
    "name": "Português",
    "slug": "pg-seed-portugues",
    "handle": "@papiro.portugues",
    "sort_order": 1
  },
  {
    "id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "parent_id": null,
    "is_disc": true,
    "name": "Direito Constitucional",
    "slug": "pg-seed-direito-constitucional",
    "handle": "@papiro.constitucional",
    "sort_order": 2
  },
  {
    "id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "parent_id": null,
    "is_disc": true,
    "name": "Direito Administrativo",
    "slug": "pg-seed-direito-administrativo",
    "handle": "@papiro.administrativo",
    "sort_order": 3
  },
  {
    "id": "00000000-0000-4000-9001-000000000004",
    "parent_id": null,
    "is_disc": true,
    "name": "Direito Penal",
    "slug": "pg-seed-direito-penal",
    "handle": "@papiro.penal",
    "sort_order": 4
  },
  {
    "id": "00000000-0000-4000-9001-000000000006",
    "parent_id": null,
    "is_disc": true,
    "name": "Direito Processual Penal",
    "slug": "pg-seed-direito-processual-penal",
    "handle": "@papiro.processopenal",
    "sort_order": 5
  },
  {
    "id": "00000000-0000-4000-9001-000000000005",
    "parent_id": null,
    "is_disc": true,
    "name": "Raciocínio Lógico",
    "slug": "pg-seed-raciocinio-logico",
    "handle": "@papiro.logica",
    "sort_order": 6
  },
  {
    "id": "00000000-0000-4000-9101-000000000001",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "is_disc": false,
    "name": "Crase",
    "slug": "pg-seed-crase",
    "handle": null,
    "sort_order": 1
  },
  {
    "id": "00000000-0000-4000-9101-000000000002",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "is_disc": false,
    "name": "Pontuação e Vírgula",
    "slug": "pg-seed-pontuacao-virgula",
    "handle": null,
    "sort_order": 2
  },
  {
    "id": "00000000-0000-4000-9101-000000000003",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "is_disc": false,
    "name": "Concordância Verbal e Nominal",
    "slug": "pg-seed-concordancia",
    "handle": null,
    "sort_order": 3
  },
  {
    "id": "00000000-0000-4000-9101-000000000004",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "is_disc": false,
    "name": "Direitos Fundamentais (Art. 5º)",
    "slug": "pg-seed-direitos-fundamentais",
    "handle": null,
    "sort_order": 1
  },
  {
    "id": "00000000-0000-4000-9101-000000000005",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "is_disc": false,
    "name": "Remédios Constitucionais",
    "slug": "pg-seed-remedios-constitucionais",
    "handle": null,
    "sort_order": 2
  },
  {
    "id": "00000000-0000-4000-9101-000000000006",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "is_disc": false,
    "name": "Nacionalidade e Direitos Sociais",
    "slug": "pg-seed-nacionalidade-sociais",
    "handle": null,
    "sort_order": 3
  },
  {
    "id": "00000000-0000-4000-9101-000000000007",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "is_disc": false,
    "name": "Atos Administrativos",
    "slug": "pg-seed-atos-administrativos",
    "handle": null,
    "sort_order": 1
  },
  {
    "id": "00000000-0000-4000-9101-000000000008",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "is_disc": false,
    "name": "Poderes Administrativos",
    "slug": "pg-seed-poderes-administrativos",
    "handle": null,
    "sort_order": 2
  },
  {
    "id": "00000000-0000-4000-9101-000000000009",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "is_disc": false,
    "name": "Princípios da Administração",
    "slug": "pg-seed-principios-administracao",
    "handle": null,
    "sort_order": 3
  },
  {
    "id": "00000000-0000-4000-9101-000000000013",
    "parent_id": "00000000-0000-4000-9001-000000000004",
    "is_disc": false,
    "name": "Excludentes de Ilicitude",
    "slug": "pg-seed-excludentes-ilicitude",
    "handle": null,
    "sort_order": 1
  },
  {
    "id": "00000000-0000-4000-9101-000000000010",
    "parent_id": "00000000-0000-4000-9001-000000000006",
    "is_disc": false,
    "name": "Inquérito Policial",
    "slug": "pg-seed-inquerito-policial",
    "handle": null,
    "sort_order": 1
  },
  {
    "id": "00000000-0000-4000-9101-000000000011",
    "parent_id": "00000000-0000-4000-9001-000000000006",
    "is_disc": false,
    "name": "Prisões e Flagrante",
    "slug": "pg-seed-prisoes-flagrante",
    "handle": null,
    "sort_order": 2
  },
  {
    "id": "00000000-0000-4000-9101-000000000012",
    "parent_id": "00000000-0000-4000-9001-000000000005",
    "is_disc": false,
    "name": "Proposições e Equivalências",
    "slug": "pg-seed-proposicoes-equivalencias",
    "handle": null,
    "sort_order": 1
  }
]
$nodes_json$::jsonb) as x(id uuid, parent_id uuid, is_disc boolean, name text, slug text, handle text, sort_order int)
  loop
    if not exists (select 1 from public.taxonomy_nodes where id = n.id) then
      execute format(
        'insert into public.taxonomy_nodes (id, parent_id, level, name, slug, handle, sort_order, is_active) values ($1, $2, $3::%I.%I, $4, $5, $6, $7, true) on conflict do nothing',
        v_lvl_schema, v_lvl_udt
      ) using n.id, n.parent_id, case when n.is_disc then v_disc_lvl else v_topic_lvl end, n.name, n.slug, n.handle, n.sort_order;
    end if;
  end loop;

  -- Vincula os 12 tópicos folha aos templates de editais ativos para aparecerem no Para Você.
  insert into public.exam_template_nodes (template_id, node_id)
  select et.id, tn.id
  from public.exam_templates et
  join public.taxonomy_nodes tn on tn.id in (
    '00000000-0000-4000-9101-000000000001'::uuid,
    '00000000-0000-4000-9101-000000000002'::uuid,
    '00000000-0000-4000-9101-000000000003'::uuid,
    '00000000-0000-4000-9101-000000000004'::uuid,
    '00000000-0000-4000-9101-000000000005'::uuid,
    '00000000-0000-4000-9101-000000000006'::uuid,
    '00000000-0000-4000-9101-000000000007'::uuid,
    '00000000-0000-4000-9101-000000000008'::uuid,
    '00000000-0000-4000-9101-000000000009'::uuid,
    '00000000-0000-4000-9101-000000000013'::uuid,
    '00000000-0000-4000-9101-000000000010'::uuid,
    '00000000-0000-4000-9101-000000000011'::uuid,
    '00000000-0000-4000-9101-000000000012'::uuid
  )
  where et.is_active = true
  on conflict do nothing;

  for c in
    select * from jsonb_to_recordset($cards_json$
[
  {
    "id": "00000000-0000-4000-9200-000000000001",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Em 'Entreguei o relatório à coordenadora do projeto', o emprego do acento grave é obrigatório.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Quem entrega algo, entrega A alguém (preposição) + A coordenadora (artigo feminino).\n\nPreposição A + artigo A gera CRASE obrigatória.",
      "ponto_chave": "Troque por palavra masculina: 'ao coordenador' = crase na certa."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000002",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Na frase 'Voltei à casa cedo ontem', o acento indicativo de crase é obrigatório por tratar-se de palavra feminina determinada.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "A palavra CASA só admite artigo (e crase) quando vier especificada.\n\n• Sem especificação: 'Voltei a casa'.\n• Especificada: 'Voltei à casa dos meus pais'.",
      "ponto_chave": "CASA e TERRA sem adjetivo/especificador não levam crase."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000003",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "TSE",
      "formato": "certo_errado",
      "enunciado": "Na oração 'Entreguei a chave à Maria', a retirada do acento grave prejudicaria a correção gramatical do período.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Antes de NOME PRÓPRIO feminino sem especificador, o artigo 'a' é facultativo.\n\nLogo, tanto 'a Maria' quanto 'à Maria' são formas corretas.",
      "ponto_chave": "Crase facultativa: nome próprio feminino, pronome possessivo feminino singular e após 'até'."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000004",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a alternativa em que o uso do acento indicativo de crase está CORRETO.",
      "alternativas": [
        {
          "id": "A",
          "texto": "O evento ocorrerá de segunda à sexta-feira no auditório."
        },
        {
          "id": "B",
          "texto": "O pagamento será feito à prazo, em três parcelas."
        },
        {
          "id": "C",
          "texto": "Serviram um delicioso filé à parmegiana no intervalo."
        },
        {
          "id": "D",
          "texto": "Refiro-me à decisões publicadas no último diário."
        }
      ],
      "gabarito": "C",
      "comentario": "Há crase antes de palavra masculina quando fica subentendida a expressão À MODA DE.\n\nErros das demais:\n• A: falta paralelismo ('de segunda a sexta').\n• B: palavra masculina sem 'à moda de'.\n• D: 'a' no singular antes de plural.",
      "ponto_chave": "Expressão implícita 'à moda de' autoriza crase antes de masculino."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000005",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "FGV",
      "ano": 2024,
      "orgao": "TRT",
      "formato": "multipla_escolha",
      "enunciado": "O atendimento presencial funcionará ____ partir das 8h, com prioridade ____ pessoas idosas e ____ gestantes.",
      "alternativas": [
        {
          "id": "A",
          "texto": "a / a / a"
        },
        {
          "id": "B",
          "texto": "à / à / à"
        },
        {
          "id": "C",
          "texto": "a / à / a"
        },
        {
          "id": "D",
          "texto": "à / a / à"
        }
      ],
      "gabarito": "A",
      "comentario": "Confira cada lacuna:\n• 'a partir': antes de VERBO, crase proibida.\n• 'pessoas' e 'gestantes': 'a' no singular diante de substantivos no PLURAL repele crase.",
      "ponto_chave": "'A' no singular + palavra no plural = só preposição, nunca crase."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000006",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Em 'Dirigi-me até à diretoria para protocolar o pedido', a ocorrência de crase é classificada como:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Obrigatória, devido à regência do verbo dirigir-se."
        },
        {
          "id": "B",
          "texto": "Proibida, porque 'até' já funciona como preposição."
        },
        {
          "id": "C",
          "texto": "Facultativa, por seguir a preposição 'até'."
        },
        {
          "id": "D",
          "texto": "Incorreta, pois 'diretoria' rejeita artigo definido."
        }
      ],
      "gabarito": "C",
      "comentario": "Após a preposição ATÉ, o uso da crase antes de substantivo feminino que admite artigo é FACULTATIVO.\n\nTanto 'até a diretoria' quanto 'até à diretoria' estão corretas.",
      "ponto_chave": "Após ATÉ + substantivo feminino: crase facultativa."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000007",
    "card_type": "carousel",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "titulo": "Guia Completo da Crase sem Decoreba",
      "handle": "@papiro.portugues",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. A fórmula real",
          "corpo": "Crase não é acento mágico: é FUSÃO.\n\n• Preposição 'a' (exigida pelo verbo ou nome) + Artigo 'a' (aceito pela palavra seguinte) = À.\n• Teste infalível: troque a palavra feminina por uma MASCULINA. Se virar AO, há crase."
        },
        {
          "ordem": 2,
          "titulo": "2. Proibições absolutas",
          "corpo": "• Antes de VERBO: 'Começou a chover' (nunca 'à chover').\n• 'A' singular + palavra no PLURAL: 'Refiro-me a decisões'.\n• Palavras repetidas: 'cara a cara', 'dia a dia'.\n• Pronomes de tratamento e pessoais: 'Diga a ela', 'Entreguei a Vossa Excelência'."
        },
        {
          "ordem": 3,
          "titulo": "3. Casa, Terra e Distância",
          "corpo": "Sem especificador, rejeitam artigo e NÃO levam crase:\n• 'Voltei a casa' vs. 'Voltei à casa de meus pais'.\n• 'Os marinheiros desceram a terra' vs. 'à terra natal'.\n• 'A distância de 5 metros' vs. 'À distância de...' (determinada)."
        },
        {
          "ordem": 4,
          "titulo": "4. Os 3 casos facultativos",
          "corpo": "Memorize o trio onde com ou sem acento está CERTO:\n• Nome próprio feminino: 'Entreguei a/à Ana'.\n• Possessivo feminino singular: 'Falei a/à sua chefe'.\n• Após a preposição ATÉ: 'Fui até a/à porta'."
        },
        {
          "ordem": 5,
          "titulo": "5. Como a banca derruba",
          "corpo": "• Paralelismo: 'De segunda a sexta' (sem crase) vs. 'Das 8h às 18h' (com artigo nos dois).\n• Locuções femininas: 'à noite', 'à medida que', 'à proporção que' sempre levam crase.\n• À moda de: 'bife à milanesa' leva crase mesmo ocultando 'moda'."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000008",
    "card_type": "short_post",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.portugues",
      "autor": "Português Direto",
      "texto": "Na dúvida sobre crase antes de cidade ou país?\n\nAplique a regra do VOLTAR:\n• Se volta DA, crase HÁ (Vou à Bahia / Volto da Bahia).\n• Se volta DE, crase PRA QUÊ? (Vou a Brasília / Volto de Brasília).",
      "tag": "Crase · Topônimos"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000009",
    "card_type": "poll",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.portugues",
      "pergunta": "Qual frase traz crase FACULTATIVA?",
      "opcoes": [
        {
          "id": "A",
          "texto": "Entreguei o ofício à minha chefe."
        },
        {
          "id": "B",
          "texto": "O prazo começa a contar hoje."
        }
      ],
      "gabarito": "A",
      "explicacao": "Antes de pronome possessivo feminino singular ('minha'), o artigo é facultativo, logo a crase também é."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000010",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000002",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Em 'Os analistas aprovados no último concurso federal, assumiram seus cargos ontem', a vírgula empregada é obrigatória devido à extensão do sujeito.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Regra absoluta de pontuação: NÃO se separa o sujeito do seu verbo por uma única vírgula, por mais longo que o sujeito seja.",
      "ponto_chave": "Sujeito e verbo nunca se separam por vírgula simples."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000011",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000002",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "No trecho 'Os policiais, que atuavam na fronteira, receberam elogio', a retirada das vírgulas altera o sentido original do período.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "A troca altera o valor da oração adjetiva:\n• COM vírgulas (explicativa): TODOS os policiais atuavam na fronteira.\n• SEM vírgulas (restritiva): APENAS PARTE deles atuava lá.",
      "ponto_chave": "Vírgula em oração adjetiva: com = todos; sem = apenas alguns."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000012",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000002",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "FGV",
      "ano": 2024,
      "orgao": "TJ-SP",
      "formato": "multipla_escolha",
      "enunciado": "Em 'Na manhã de segunda-feira, a equipe iniciou a operação', a vírgula foi empregada para:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Separar o sujeito composto do predicado verbal."
        },
        {
          "id": "B",
          "texto": "Isolar adjunto adverbial deslocado no início da frase."
        },
        {
          "id": "C",
          "texto": "Marcar elipse do verbo principal da oração."
        },
        {
          "id": "D",
          "texto": "Indicar vocativo dirigido ao leitor."
        }
      ],
      "gabarito": "B",
      "comentario": "'Na manhã de segunda-feira' indica tempo (adjunto adverbial). Deslocado para o início da frase, deve ser isolado por vírgula (obrigatória se longo, facultativa se curto).",
      "ponto_chave": "Adjunto adverbial deslocado no início = isolado por vírgula."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000013",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000002",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a alternativa cuja pontuação está TOTALMENTE correta conforme a norma-padrão.",
      "alternativas": [
        {
          "id": "A",
          "texto": "O juiz determinou, que a audiência fosse adiada."
        },
        {
          "id": "B",
          "texto": "A testemunha compareceu ao fórum, porém não prestou depoimento."
        },
        {
          "id": "C",
          "texto": "Os peritos entregaram, ontem à noite, o laudo ao delegado."
        },
        {
          "id": "D",
          "texto": "A servidora, dedicou toda a tarde à revisão dos autos."
        }
      ],
      "gabarito": "C",
      "comentario": "Na alternativa C, as duas vírgulas apenas isolam um adjunto adverbial intercalado ('ontem à noite').\n\nErros das demais:\n• A e D separam verbo do complemento ou sujeito do verbo.\n• B exige vírgula antes de conjunção adversativa ('porém').",
      "ponto_chave": "Cuidado com 'mas/porém/contudo': exigem vírgula antes."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000014",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000002",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Em 'O edital exigiu redação; a prova objetiva, apenas questões de múltipla escolha', a vírgula após 'objetiva' indica:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Separar sujeito de predicado por ênfase estilística."
        },
        {
          "id": "B",
          "texto": "Omissão (zeugma) do verbo 'exigiu'."
        },
        {
          "id": "C",
          "texto": "Intercalação de aposto explicativo."
        },
        {
          "id": "D",
          "texto": "Separação de oração coordenada assindética."
        }
      ],
      "gabarito": "B",
      "comentario": "A vírgula substitui o verbo 'exigiu' já citado na oração anterior (ZEUGMA), evitando repetição desnecessária.",
      "ponto_chave": "Vírgula marcando verbo oculto = zeugma (elipse)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000015",
    "card_type": "carousel",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000002",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Pontuação em Prova: Onde Erra 80% da Galera",
      "handle": "@papiro.portugues",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Ordem direta (SVC)",
          "corpo": "Na ordem direta (Sujeito + Verbo + Complemento), NUNCA use uma vírgula simples separando:\n• Sujeito do verbo: 'Os agentes aprovados, tomaram posse' (ERRADO).\n• Verbo do complemento: 'O juiz decidiu, que haverá audiência' (ERRADO)."
        },
        {
          "ordem": 2,
          "titulo": "2. Regra das duas vírgulas",
          "corpo": "Se você enfiar um elemento no meio da ordem direta (adjunto adverbial, aposto ou conjunção deslocada), isole dos DOIS lados:\n• 'O juiz, ontem à tarde, assinou o mandado.'\n• Arrancar só uma vírgula deixa a frase agramatical."
        },
        {
          "ordem": 3,
          "titulo": "3. Explicativa vs. Restritiva",
          "corpo": "A banca pergunta se 'retirar as vírgulas mantém a correção e o sentido':\n• Mantém a CORREÇÃO gramatical, mas MUDA O SENTIDO!\n• Com vírgula: generaliza (todos do grupo).\n• Sem vírgula: restringe (só uma parte)."
        },
        {
          "ordem": 4,
          "titulo": "4. Conjunções que cobram vírgula",
          "corpo": "• Adversativas (mas, porém, contudo, todavia): vírgula ANTES obrigatória.\n• Se deslocadas no meio da oração ('O edital, porém, mudou'): DUAS vírgulas.\n• Antes do 'E': só quando os sujeitos das duas orações forem DIFERENTES."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000016",
    "card_type": "short_post",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000002",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.portugues",
      "autor": "Português Direto",
      "texto": "Vírgula antes do 'E'?\n\nEm regra é proibida, MAS vira permitida/recomendada quando os sujeitos das duas orações forem DIFERENTES:\n'O delegado representou pela prisão, e o juiz decretou na hora.'",
      "tag": "Vírgula antes do E"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000017",
    "card_type": "poll",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000002",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.portugues",
      "pergunta": "Na frase 'João, assine a ata', a vírgula isola um:",
      "opcoes": [
        {
          "id": "A",
          "texto": "Aposto explicativo"
        },
        {
          "id": "B",
          "texto": "Vocativo (chamamento)"
        }
      ],
      "gabarito": "B",
      "explicacao": "Quando chamamos ou interpelamos alguém ('João'), temos VOCATIVO, sempre isolado por vírgula."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000018",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000003",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Na oração 'Podem haver alterações no cronograma do concurso', o verbo auxiliar concorda corretamente no plural com 'alterações'.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "HAVER no sentido de existir é IMPESSOAL e transmite a impessoalidade ao verbo auxiliar.\n\nForma correta: 'Pode haver alterações'.",
      "ponto_chave": "Haver (= existir) trava o verbo auxiliar no singular."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000019",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000003",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "PF",
      "formato": "certo_errado",
      "enunciado": "Em 'Faz dez anos que aguardo esse edital, mas já existem novas autorizações', a concordância verbal está inteiramente correta.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Confira os dois verbos:\n• FAZER (tempo decorrido): impessoal, sempre no singular ('Faz dez anos').\n• EXISTIR: pessoal, concorda normalmente com o sujeito ('existem novas autorizações').",
      "ponto_chave": "Fazer tempo = singular. Existir = vai ao plural."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000020",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000003",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Na frase 'Precisa-se de novos peritos criminais', o verbo deve permanecer obrigatoriamente na terceira pessoa do singular.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Quando há preposição ('de novos peritos'), o 'SE' é Índice de Indeterminação do Sujeito (IIS).\n\nO verbo fica travado na 3ª pessoa do singular.",
      "ponto_chave": "VTI + SE = verbo sempre no singular ('Precisa-se de...')."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000021",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000003",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a alternativa que apresenta concordância verbal CORRETA segundo a norma-padrão.",
      "alternativas": [
        {
          "id": "A",
          "texto": "Aluga-se salas comerciais no centro da cidade."
        },
        {
          "id": "B",
          "texto": "Vende-se apartamentos novos próximos ao metrô."
        },
        {
          "id": "C",
          "texto": "Publicaram-se hoje os editais de convocação."
        },
        {
          "id": "D",
          "texto": "Houveram muitos recursos contra o gabarito preliminar."
        }
      ],
      "gabarito": "C",
      "comentario": "Em 'Publicaram-se os editais', temos Voz Passiva Sintética (VTD + SE): 'os editais' é sujeito paciente no plural, levando o verbo ao plural.\n\nEm A e B faltou flexionar o verbo; em D, 'haver' (= existir) não vai ao plural.",
      "ponto_chave": "Teste rápido: 'Os editais foram publicados' = sujeito plural = verbo no plural."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000022",
    "card_type": "question",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000003",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "A maioria dos candidatos ____ o edital com antecedência, mas poucos ____ o ritmo até a prova.",
      "alternativas": [
        {
          "id": "A",
          "texto": "lê / mantém"
        },
        {
          "id": "B",
          "texto": "lêem / mantêm"
        },
        {
          "id": "C",
          "texto": "lê / mantêm"
        },
        {
          "id": "D",
          "texto": "leem / mantém"
        }
      ],
      "gabarito": "C",
      "comentario": "Confira as regras:\n• Partitivo + plural ('A maioria dos candidatos'): aceita singular ('lê') ou plural ('leem').\n• 'Poucos' (plural): exige 'mantêm' com acento circunflexo.",
      "ponto_chave": "Verbos ter/vir e derivados (manter, conter): singular = acento agudo (mantém); plural = circunflexo (mantêm)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000023",
    "card_type": "carousel",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000003",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Concordância em Prova: SE, Haver e Partitivos",
      "handle": "@papiro.portugues",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. SE sem preposição (PA)",
          "corpo": "Quando o verbo é transitivo direto (sem preposição obrigatória), o 'SE' é Partícula Apassivadora e o termo seguinte é o SUJEITO.\n• Errado: Aluga-se casas.\n• Certo: Alugam-se casas (Casas são alugadas)."
        },
        {
          "ordem": 2,
          "titulo": "2. SE com preposição (IIS)",
          "corpo": "Se há preposição ('de', 'em', 'a'), NÃO existe sujeito expresso. O verbo trava na 3ª pessoa do singular:\n• Certo: Confia-se em boas equipes.\n• Certo: Precisa-se de peritos."
        },
        {
          "ordem": 3,
          "titulo": "3. Impessoais (Haver e Fazer)",
          "corpo": "• HAVER (= existir) e FAZER (tempo decorrido) são impessoais e ficam no SINGULAR, contaminando o verbo auxiliar: 'Deve haver vagas', 'Vai fazer dez anos'.\n• EXISTIR e OCORRER são pessoais e concordam no plural: 'Devem existir vagas'."
        },
        {
          "ordem": 4,
          "titulo": "4. Expressões partitivas",
          "corpo": "Com 'a maioria de', 'grande parte de' + substantivo plural, TANTO singular quanto plural são aceitos pela norma-padrão:\n• 'A maioria dos alunos passou' ou 'passaram'."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000024",
    "card_type": "short_post",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000003",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.portugues",
      "autor": "Português Direto",
      "texto": "Concordância nominal clássica:\n\n• 'Anexo' concorda: Seguem ANEXAS as cópias.\n• 'Em anexo' é invariável: Seguem EM ANEXO as cópias.\n• 'Menos' e 'Alerta' NUNCA vão para o plural ou feminino!",
      "tag": "Concordância Nominal"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000025",
    "card_type": "poll",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000003",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.portugues",
      "pergunta": "Qual forma está correta com o verbo HAVER?",
      "opcoes": [
        {
          "id": "A",
          "texto": "Devem haver soluções rápidas."
        },
        {
          "id": "B",
          "texto": "Deve haver soluções rápidas."
        }
      ],
      "gabarito": "B",
      "explicacao": "No sentido de existir, o verbo HAVER é impessoal e mantém o verbo auxiliar no singular."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000026",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "A casa é asilo inviolável do indivíduo, ninguém nela podendo penetrar sem consentimento do morador, salvo em caso de flagrante delito ou desastre, ou para prestar socorro, ou, durante o dia, por determinação judicial.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Literalidade exata do art. 5º, XI, da Constituição Federal.",
      "ponto_chave": "Dia = ordem judicial. Qualquer hora = flagrante, desastre ou socorro."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000027",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Em razão da supremacia do interesse público, a autoridade policial pode determinar, por ato próprio, a interceptação de comunicações telefônicas para investigação de crime punido com reclusão.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Art. 5º, XII, CF/88: o sigilo das comunicações telefônicas só pode ser quebrado por ORDEM JUDICIAL (reserva de jurisdição), nunca por delegado ou CPI.",
      "ponto_chave": "Interceptação telefônica = só juiz decreta (nem delegado nem CPI)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000028",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "PF",
      "formato": "certo_errado",
      "enunciado": "No Brasil, a prática do racismo constitui crime inafiançável e imprescritível, sujeito à pena de reclusão, nos termos da lei.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Art. 5º, XLII, da CF/88. Racismo e ação de grupos armados contra a ordem constitucional são crimes INAFÍANÇÁVEIS e IMPRESCRITÍVEIS.",
      "ponto_chave": "Guarde RGA: Racismo e Grupos Armados são Inafiançáveis e Imprescritíveis."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000029",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "A liberdade de associação para fins lícitos independe de autorização estatal, mas a dissolução compulsória de associação legalmente constituída pode ser determinada por ato administrativo do Ministério da Justiça.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Art. 5º, XIX, da CF/88: as associações só podem ser compulsoriamente dissolvidas ou ter atividades suspensas por DECISÃO JUDICIAL.\n\nPara dissolução definitiva, exige-se ainda trânsito em julgado.",
      "ponto_chave": "Suspensão = decisão judicial. Dissolução = decisão judicial transitada em julgado."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000030",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "FGV",
      "ano": 2024,
      "orgao": "TSE",
      "formato": "multipla_escolha",
      "enunciado": "Um grupo de moradores organizou manifestação pacífica e sem armas em praça pública, sem bloquear vias essenciais. A Prefeitura exigiu autorização prévia por escrito para permitir o ato. Conforme a CF/88, a exigência é:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Constitucional, pois o uso de praças públicas exige alvará prévio."
        },
        {
          "id": "B",
          "texto": "Inconstitucional, pois basta aviso prévio à autoridade competente, sem necessidade de autorização."
        },
        {
          "id": "C",
          "texto": "Constitucional apenas se o evento tiver mais de cem participantes."
        },
        {
          "id": "D",
          "texto": "Inconstitucional apenas se houver presença da Defensoria Pública."
        }
      ],
      "gabarito": "B",
      "comentario": "Art. 5º, XVI, CF/88: todos podem reunir-se pacificamente, sem armas, em locais abertos ao público, INDEPENDENTEMENTE DE AUTORIZAÇÃO, exigindo-se apenas prévio aviso (que o STF dispensa até quando houver divulgação pública suficiente).",
      "ponto_chave": "Direito de reunião: exige AVISO prévio, jamais AUTORIZAÇÃO."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000031",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Segundo o Supremo Tribunal Federal, é ilícita a entrada forçada de policiais em domicílio, sem mandado judicial e à noite, quando amparada exclusivamente em:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Flagrante delito confirmado por perícia posterior, mesmo sem fundadas razões prévias."
        },
        {
          "id": "B",
          "texto": "Pedido de socorro vindo do interior da residência."
        },
        {
          "id": "C",
          "texto": "Situação de desastre iminente no imóvel."
        },
        {
          "id": "D",
          "texto": "Consentimento expresso, livre e documentado do morador."
        }
      ],
      "gabarito": "A",
      "comentario": "O STF exige FUNDADAS RAZÕES prévias (justa causa devidamente justificada) para ingresso forçado por flagrante sem mandado.\n\nNão vale justificar a entrada ilegal pelo que se encontrou só depois.",
      "ponto_chave": "Prova ilícita obtida só depois não convalida invasão de domicílio sem justa causa prévia."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000032",
    "card_type": "carousel",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Crimes Inafiançáveis na CF/88 (RGA vs. 3TH)",
      "handle": "@papiro.constitucional",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. O mapa completo",
          "corpo": "O art. 5º divide os crimes graves em dois blocos com regras bem diferentes de fiança, prescrição e graça/anistia.\n\n• Bloco 1 (RGA): Racismo e Grupos Armados.\n• Bloco 2 (3TH): Tortura, Tráfico, Terrorismo e Hediondos."
        },
        {
          "ordem": 2,
          "titulo": "2. Bloco RGA (XLII e XLIV)",
          "corpo": "• Racismo (inclusive injúria racial, conforme STF) e ação de grupos armados contra a ordem constitucional.\n• São INAFIANÇÁVEIS e IMPRESCRITÍVEIS.\n• A CF não fala expressamente em insuscetíveis de graça/anistia aqui."
        },
        {
          "ordem": 3,
          "titulo": "3. Bloco 3TH (XLIII)",
          "corpo": "• Tortura, Tráfico ilícito de drogas, Terrorismo e Crimes Hediondos.\n• São INAFIANÇÁVEIS e INSUSCETÍVEIS de graça ou anistia.\n• ATENÇÃO: eles PRESCREVEM normalmente!"
        },
        {
          "ordem": 4,
          "titulo": "4. Pegadinha nº 1 das bancas",
          "corpo": "• Cebraspe e FGV adoram dizer que tráfico de drogas ou crime hediondo é imprescritível.\n• ERRADO: apenas RGA (Racismo e Grupos Armados) não prescrevem."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000033",
    "card_type": "carousel",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "titulo": "Inviolabilidade de Domicílio e Provas (Art. 5º, XI)",
      "handle": "@papiro.constitucional",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. O que a CF entende por 'casa'",
          "corpo": "Para o STF, o conceito é amplo e protege qualquer espaço privado não aberto ao público:\n• Residência habitual ou de veraneio.\n• Quarto de hotel ocupado e trailer.\n• Escritório profissional ou consultório (área restrita)."
        },
        {
          "ordem": 2,
          "titulo": "2. Entrada COM mandado judicial",
          "corpo": "• Só pode ocorrer DURANTE O DIA.\n• A Lei de Abuso de Autoridade define dia das 5h às 21h (e a doutrina clássica usa critérios físico-astronômicos).\n• Cumprir mandado à noite torna a prova ILÍCITA."
        },
        {
          "ordem": 3,
          "titulo": "3. Entrada SEM mandado (Dia ou Noite)",
          "corpo": "Permitida 24h apenas em:\n• Flagrante delito\n• Desastre\n• Para prestar socorro\n• Consentimento livre e comprovado do morador"
        },
        {
          "ordem": 4,
          "titulo": "4. Exigência do STF no flagrante",
          "corpo": "• Denúncia anônima isolada ou 'atitude suspeita' na rua NÃO autorizam invadir casa à noite.\n• A polícia precisa de FUNDADAS RAZÕES prévias registradas antes do ingresso (Tema 280 STF)."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000034",
    "card_type": "short_post",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "autor": "CF na Veia",
      "texto": "Atenção ao art. 5º, XII:\n\n• Sigilo de DADOS telefônicos (extrato de ligações): CPI e juiz podem quebrar.\n• Sigilo das COMUNICAÇÕES telefônicas (grampo em tempo real): SÓ JUIZ pode autorizar!",
      "tag": "Sigilo · STF"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000035",
    "card_type": "poll",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000004",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "pergunta": "Qual crime é IMPRESCRITÍVEL segundo a CF/88?",
      "opcoes": [
        {
          "id": "A",
          "texto": "Tráfico de drogas"
        },
        {
          "id": "B",
          "texto": "Racismo"
        }
      ],
      "gabarito": "B",
      "explicacao": "Racismo e ação de grupos armados são imprescritíveis; tráfico, tortura, terrorismo e hediondos prescrevem normalmente."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000036",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000005",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "O habeas corpus será concedido sempre que alguém sofrer ou se achar ameaçado de sofrer violência ou coação em sua liberdade de locomoção, por ilegalidade ou abuso de poder.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Redação fiel ao art. 5º, LXVIII, da Constituição Federal.",
      "ponto_chave": "Habeas Corpus protege exclusivamente a liberdade de locomoção (ir e vir)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000037",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000005",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "MPU",
      "formato": "certo_errado",
      "enunciado": "O habeas data é cabível para assegurar o acesso a informações de terceiro constantes de banco de dados público, ainda que o interessado não tenha buscado previamente a via administrativa.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Dois erros clássicos:\n• Caráter personalíssimo: protege apenas informações relativas à PRÓPRIA PESSOA do impetrante.\n• Súmula 2 do STJ: exige prova de recusa prévia administrativa.",
      "ponto_chave": "Habeas Data = dados PRÓPRIOS + recusa administrativa."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000038",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000005",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Qualquer cidadão é parte legítima para propor ação popular que vise anular ato lesivo ao patrimônio público, ficando o autor, salvo comprovada má-fé, isento de custas judiciais e do ônus da sucumbência.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Literalidade do art. 5º, LXXIII, da CF/88.\n\nLembre que 'cidadão' significa pessoa física em pleno gozo dos direitos políticos (título de eleitor ativo).",
      "ponto_chave": "Ação Popular = só CIDADÃO (pessoa jurídica não pode propor, Súmula 365 STF)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000039",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000005",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Maria teve seu direito líquido e certo de tomar posse em cargo público violado por ato ilegal de secretário estadual, comprovado por documentos. Não sendo caso de habeas corpus nem de habeas data, o remédio cabível é:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Mandado de Injunção"
        },
        {
          "id": "B",
          "texto": "Ação Popular"
        },
        {
          "id": "C",
          "texto": "Mandado de Segurança"
        },
        {
          "id": "D",
          "texto": "Reclamação Constitucional"
        }
      ],
      "gabarito": "C",
      "comentario": "Art. 5º, LXIX, CF/88: o Mandado de Segurança protege direito líquido e certo (comprovado de plano por documentos), não amparado por HC ou HD.",
      "ponto_chave": "Direito líquido e certo + prova documental pré-constituída = Mandado de Segurança (120 dias)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000040",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000005",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "FCC",
      "ano": 2024,
      "orgao": "TRT",
      "formato": "multipla_escolha",
      "enunciado": "São ações constitucionais GRATUITAS segundo expressa previsão do art. 5º, LXXVII, da Constituição Federal:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Mandado de Segurança e Ação Popular."
        },
        {
          "id": "B",
          "texto": "Habeas Corpus e Habeas Data."
        },
        {
          "id": "C",
          "texto": "Mandado de Injunção e Habeas Corpus."
        },
        {
          "id": "D",
          "texto": "Ação Civil Pública e Habeas Data."
        }
      ],
      "gabarito": "B",
      "comentario": "São gratuitas para todos as ações de HABEAS CORPUS e HABEAS DATA (além dos atos necessários ao exercício da cidadania).",
      "ponto_chave": "Gratuitos por natureza (para todos): HC e HD. Ação Popular só isenta salvo má-fé."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000041",
    "card_type": "carousel",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000005",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Mapa Completo dos 5 Remédios Constitucionais",
      "handle": "@papiro.constitucional",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Habeas Corpus (LXVIII)",
          "corpo": "• Protege: liberdade de locomoção (ir e vir).\n• Legitimidade: qualquer pessoa (inclusive sem advogado e até pessoa jurídica em favor de pessoa física).\n• Gratuito: sempre."
        },
        {
          "ordem": 2,
          "titulo": "2. Habeas Data (LXXII)",
          "corpo": "• Protege: acesso ou retificação de dados relativos à PRÓPRIA PESSOA em bancos públicos ou de caráter público.\n• Exige: recusa prévia na via administrativa (Súmula 2 STJ).\n• Gratuito: sempre."
        },
        {
          "ordem": 3,
          "titulo": "3. Mandado de Segurança (LXIX)",
          "corpo": "• Protege: direito líquido e certo (comprovado por documento, sem dilação probatória), residual (quando não cabe HC nem HD).\n• Prazo decadencial: 120 dias da ciência do ato.\n• Custa: paga custas (salvo gratuidade de justiça)."
        },
        {
          "ordem": 4,
          "titulo": "4. Mandado de Injunção (LXXI)",
          "corpo": "• Protege: exercício de direito constitucional inviabilizado por FALTA DE NORMA regulamentadora.\n• Atenção: não corrige ato ilegal concreto (isso é MS), corrige OMISSÃO legislativa."
        },
        {
          "ordem": 5,
          "titulo": "5. Ação Popular (LXXIII)",
          "corpo": "• Autor exclusivo: CIDADÃO (pessoa física com título de eleitor ativo). Pessoa jurídica NÃO pode (Súmula 365 STF).\n• Objeto: anular ato lesivo ao patrimônio público, moralidade, meio ambiente ou patrimônio histórico.\n• Custas: isento, SALVO comprovada má-fé."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000042",
    "card_type": "short_post",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000005",
    "difficulty_tier": "fgv",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "autor": "CF na Veia",
      "texto": "Pegadinha clássica em Remédios:\n\n• Omissão de NORMA regulamentadora? Mandado de Injunção.\n• Omissão ou ato ILEGAL concreto com prova documental? Mandado de Segurança.",
      "tag": "MS vs. MI"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000043",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000006",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "São brasileiros natos os nascidos no estrangeiro de pai brasileiro ou de mãe brasileira, desde que qualquer deles esteja a serviço da República Federativa do Brasil.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Art. 12, I, 'b', da CF/88: critério sanguíneo + serviço do Brasil garante a nacionalidade originária (nato) imediatamente.",
      "ponto_chave": "A serviço do Brasil no exterior = brasileiro NATO direto."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000044",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000006",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "STJ",
      "formato": "certo_errado",
      "enunciado": "O cargo de Ministro do Superior Tribunal de Justiça é privativo de brasileiro nato, assim como o de Ministro de Estado da Defesa.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Cuidado com o tribunal!\n\n• Privativo de brasileiro nato (MP3.COM): Ministro do STF.\n• Ministro do STJ pode ser brasileiro naturalizado!",
      "ponto_chave": "No MP3.COM só entra Ministro do STF (não STJ/TSE/TST)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000045",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000006",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "A lei não poderá estabelecer distinção entre brasileiros natos e naturalizados, salvo nos casos previstos na própria Constituição Federal.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Literalidade do art. 12, § 2º, da CF/88. Lei infraconstitucional não pode criar restrições extras contra naturalizados.",
      "ponto_chave": "Distinção nato vs. naturalizado = SOMENTE na Constituição."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000046",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000006",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "FGV",
      "ano": 2024,
      "orgao": "FGV",
      "formato": "multipla_escolha",
      "enunciado": "Um brasileiro nato adquiriu voluntariamente outra nacionalidade em país estrangeiro por conveniência profissional em 2025. Conforme a redação vigente da CF/88 (EC 131/2023), ele:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Perde automaticamente a nacionalidade brasileira."
        },
        {
          "id": "B",
          "texto": "Não perde a nacionalidade brasileira, salvo se fizer pedido expresso de perda perante autoridade brasileira competente."
        },
        {
          "id": "C",
          "texto": "Torna-se brasileiro naturalizado."
        },
        {
          "id": "D",
          "texto": "Fica com os direitos políticos suspensos por cinco anos."
        }
      ],
      "gabarito": "B",
      "comentario": "A EC 131/2023 mudou a regra!\n\nHoje, a aquisição de outra nacionalidade NÃO gera mais perda automática da brasileira. Só perde quem pedir expressamente (desde que não fique apátrida).",
      "ponto_chave": "EC 131/2023: dupla nacionalidade não gera perda automática; só por pedido expresso."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000047",
    "card_type": "question",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000006",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Conforme o art. 6º da CF/88, todos os direitos abaixo são expressamente listados como direitos sociais, EXCETO:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Alimentação e moradia."
        },
        {
          "id": "B",
          "texto": "Transporte e assistência aos desamparados."
        },
        {
          "id": "C",
          "texto": "Propriedade privada e herança."
        },
        {
          "id": "D",
          "texto": "Educação, saúde e segurança."
        }
      ],
      "gabarito": "C",
      "comentario": "Propriedade privada e herança estão no art. 5º (direitos individuais).\n\nArt. 6º (direitos sociais): educação, saúde, alimentação, trabalho, moradia, transporte, lazer, segurança, previdência social, proteção à maternidade/infância e assistência aos desamparados.",
      "ponto_chave": "Art. 6º = direitos sociais (inclui transporte e alimentação)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000048",
    "card_type": "carousel",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000006",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Nacionalidade na CF/88 (Cargos e EC 131/2023)",
      "handle": "@papiro.constitucional",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Cargos do Nato: M · P · 3",
          "corpo": "• M: Ministro do STF (Atenção: STJ, TST, TSE e STM aceitam naturalizado).\n• P3: Presidente e Vice da República, Presidente da Câmara dos Deputados e Presidente do Senado Federal."
        },
        {
          "ordem": 2,
          "titulo": "2. Cargos do Nato: .C .O .M",
          "corpo": "• C: Carreira diplomática.\n• O: Oficial das Forças Armadas.\n• M: Ministro de Estado da Defesa."
        },
        {
          "ordem": 3,
          "titulo": "3. Bônus que derruba em prova",
          "corpo": "Também são privativos de brasileiro nato os 6 cidadãos que integram o Conselho da República (art. 89, VII).\n• Lei ordinária NUNCA pode criar novo cargo exclusivo de nato."
        },
        {
          "ordem": 4,
          "titulo": "4. Nova regra de perda (EC 131/2023)",
          "corpo": "• Brasileiro que adquire outra nacionalidade NÃO perde mais a brasileira automaticamente.\n• Só perde por pedido expresso (se não gerar apatridia) ou cancelamento judicial da naturalização por fraude/atentado contra a ordem constitucional."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000049",
    "card_type": "short_post",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000006",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "autor": "CF na Veia",
      "texto": "Atualização obrigatória (EC 131/2023):\n\nBrasileiro que adquire outra nacionalidade NÃO perde mais a nacionalidade brasileira!\nSó há perda por cancelamento judicial da naturalização ou por PEDIDO EXPRESSO do interessado.",
      "tag": "Nacionalidade · EC 131"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000050",
    "card_type": "poll",
    "discipline_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "primary_node_id": "00000000-0000-4000-9101-000000000006",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.constitucional",
      "pergunta": "Qual cargo pode ser ocupado por brasileiro NATURALIZADO?",
      "opcoes": [
        {
          "id": "A",
          "texto": "Ministro da Defesa"
        },
        {
          "id": "B",
          "texto": "Ministro do STJ"
        }
      ],
      "gabarito": "B",
      "explicacao": "Apenas Ministro do STF está no rol privativo de brasileiro nato (MP3.COM). Ministro do STJ pode ser naturalizado."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000051",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Os atributos da presunção de legitimidade, imperatividade e autoexecutoriedade estão presentes em todos os atos administrativos sem exceção.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Apenas a PRESUNÇÃO DE LEGITIMIDADE (e tipicidade para parte da doutrina) está presente em todos os atos.\n\nImperatividade e autoexecutoriedade faltam, por exemplo, nos atos enunciativos (certidões) e na cobrança de multas.",
      "ponto_chave": "Presente em TODOS os atos = presunção de legitimidade/veracidade."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000052",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "PF",
      "formato": "certo_errado",
      "enunciado": "Pela teoria dos motivos determinantes, se o administrador motivar um ato administrativo discricionário, a validade do ato ficará vinculada à existência e veracidade dos motivos alegados.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Mesmo quando a lei não exigia motivação, se o agente público expôs o motivo, fica VINCULADO a ele.\n\nSe o motivo declarado for falso ou inexistente, o ato será nulo.",
      "ponto_chave": "Teoria dos motivos determinantes: motivou, vinculou."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000053",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "A convalidação de ato administrativo com vício sanável de competência ou forma produz efeitos prospectivos (ex nunc), preservando apenas os atos futuros.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "A convalidação (art. 55 da Lei 9.784/99) corrige defeitos sanáveis de FOrma e COmpetência não exclusiva, produzindo efeitos RETROATIVOS (ex tunc) à data em que o ato nasceu.",
      "ponto_chave": "Convalidação = FO-CO (forma e competência) + efeitos EX TUNC (retroativos)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000054",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "FGV",
      "ano": 2024,
      "orgao": "FGV",
      "formato": "multipla_escolha",
      "enunciado": "Determinado servidor recebeu autorização precária para usar espaço público em feira cultural. Meses depois, a Prefeitura concluiu que o local precisava ser transformado em ponto de ônibus e extinguiu o ato válido. Essa extinção denomina-se:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Anulação, com efeitos ex tunc."
        },
        {
          "id": "B",
          "texto": "Revogação, por conveniência e oportunidade."
        },
        {
          "id": "C",
          "texto": "Cassação, por descumprimento pelo particular."
        },
        {
          "id": "D",
          "texto": "Caducidade, por edição de lei posterior."
        }
      ],
      "gabarito": "B",
      "comentario": "O ato era válido/legal, mas tornou-se inconveniente ao interesse público. A extinção de ato válido por mérito administrativo é a REVOGAÇÃO (efeitos ex nunc).",
      "ponto_chave": "Anulação = ilegalidade. Revogação = mérito. Cassação = culpa do particular. Caducidade = lei nova."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000055",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Sobre os requisitos (elementos) do ato administrativo, assinale os dois que podem ser discricionários quando a lei concede margem de escolha ao administrador:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Competência e finalidade."
        },
        {
          "id": "B",
          "texto": "Forma e competência."
        },
        {
          "id": "C",
          "texto": "Motivo e objeto."
        },
        {
          "id": "D",
          "texto": "Finalidade e objeto."
        }
      ],
      "gabarito": "C",
      "comentario": "Dos 5 requisitos (CO-FI-FO-MO-OB):\n• Sempre vinculados: Competência, Finalidade e Forma (em regra).\n• Podem ser discricionários: MOTIVO e OBJETO (o chamado mérito administrativo).",
      "ponto_chave": "Mérito administrativo mora em MO-OB (Motivo e Objeto)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000056",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Quanto à extinção dos atos administrativos, ocorre a CASSAÇÃO quando:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Sobrevém norma jurídica que torna inadmissível a situação antes permitida."
        },
        {
          "id": "B",
          "texto": "O destinatário descumpre condições exigidas para a manutenção do ato."
        },
        {
          "id": "C",
          "texto": "O ato nasce com vício insanável de finalidade."
        },
        {
          "id": "D",
          "texto": "A Administração retira o ato por razões de oportunidade."
        }
      ],
      "gabarito": "B",
      "comentario": "Diferença clássica:\n• Cassação: beneficiário descumpriu condições (ex.: cassar licença de hotel que virou cassino).\n• Caducidade: lei nova incompatível.\n• Anulação: vício de origem.",
      "ponto_chave": "Cassação = culpa do particular. Caducidade = lei nova."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000057",
    "card_type": "carousel",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Extinção dos Atos Administrativos (5 Hipóteses)",
      "handle": "@papiro.administrativo",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Anulação (Ilegalidade)",
          "corpo": "• Motivo: ato nasceu ILEGAL.\n• Quem faz: Administração (autotutela) ou Judiciário.\n• Efeitos: EX TUNC (retroagem à origem), ressalvados terceiros de boa-fé.\n• Prazo: 5 anos para atos favoráveis ao administrado de boa-fé."
        },
        {
          "ordem": 2,
          "titulo": "2. Revogação (Mérito)",
          "corpo": "• Motivo: ato era VÁLIDO, mas tornou-se inconveniente ou inoportuno.\n• Quem faz: SOMENTE a própria Administração (Judiciário nunca revoga ato administrativo do Executivo).\n• Efeitos: EX NUNC (daqui para frente)."
        },
        {
          "ordem": 3,
          "titulo": "3. Cassação (Culpa do particular)",
          "corpo": "• O ato era legal, mas o beneficiário DESCUMPRIU condições exigidas para mantê-lo.\n• Exemplo: hotel licenciado que passa a funcionar como casa de jogos ilegais tem o alvará cassado."
        },
        {
          "ordem": 4,
          "titulo": "4. Caducidade (Lei nova)",
          "corpo": "• O ato era válido, mas sobrevém LEI NOVA que torna aquela situação incompatível.\n• Exemplo: permissão para banca de jornal em calçada proibida por plano diretor posterior."
        },
        {
          "ordem": 5,
          "titulo": "5. Contraposição (Derrubada)",
          "corpo": "• Um novo ato, emitido com competência diversa, elimina os efeitos do ato anterior.\n• Exemplo clássico: a exoneração derruba automaticamente os efeitos da nomeação."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000058",
    "card_type": "short_post",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "autor": "Direito Direto",
      "texto": "Convalidação cabe em quais elementos?\n\nGuarde o FO-CO:\n• FOrma (quando não essencial à validade)\n• COmpetência (quando não exclusiva)\n\nProibida quando gerar lesão ao interesse público ou prejuízo a terceiros!",
      "tag": "Atos · FO-CO"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000059",
    "card_type": "poll",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000007",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "pergunta": "Onde reside o mérito administrativo (discricionariedade)?",
      "opcoes": [
        {
          "id": "A",
          "texto": "Competência e Finalidade"
        },
        {
          "id": "B",
          "texto": "Motivo e Objeto"
        }
      ],
      "gabarito": "B",
      "explicacao": "Competência, Finalidade e Forma são vinculados; o mérito reside no Motivo e no Objeto."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000060",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "O poder disciplinar autoriza a Administração Pública a apurar infrações e aplicar penalidades tanto aos servidores públicos quanto aos particulares sujeitos a vínculo específico com o Estado.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "O poder disciplinar alcança servidores E particulares com vínculo jurídico específico (como contratados, alunos de escola pública ou concessionários).",
      "ponto_chave": "Poder Disciplinar = vínculo interno/especial. Poder de Polícia = particular em geral."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000061",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "O abuso de poder configura-se apenas na modalidade desvio de finalidade, quando o agente pratica ato visando fim diverso do previsto em lei.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "O abuso de poder ocorre em DUAS modalidades:\n• Excesso de poder: vício de COMPETÊNCIA (agente vai além do limite).\n• Desvio de finalidade: vício de FINALIDADE (fim diverso do interesse público).",
      "ponto_chave": "Abuso de poder = Excesso de poder (competência) + Desvio de poder (finalidade)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000062",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "CGU",
      "formato": "certo_errado",
      "enunciado": "Decorrem do poder hierárquico as prerrogativas de dar ordens, fiscalizar, rever atos, delegar e avocar atribuições entre órgãos e agentes de uma mesma pessoa jurídica.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Correto! E lembre: há relação hierárquica dentro da mesma pessoa jurídica (subordinação), mas NÃO existe hierarquia entre a Administração Direta e as autarquias/estatais (há apenas vinculação/tutela).",
      "ponto_chave": "Entre órgão e superior = hierarquia. Entre União e autarquia = vinculação (sem hierarquia)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000063",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Em fiscalização de trânsito, um agente aplicou multa a motorista particular que estacionou em local proibido. A penalidade decorre diretamente do poder:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Disciplinar, pela infração às normas de trânsito."
        },
        {
          "id": "B",
          "texto": "Hierárquico, pela subordinação do motorista ao órgão."
        },
        {
          "id": "C",
          "texto": "De polícia, por restringir interesse privado em favor da coletividade."
        },
        {
          "id": "D",
          "texto": "Regulamentar, por editar norma de trânsito."
        }
      ],
      "gabarito": "C",
      "comentario": "Não há vínculo funcional nem contratual entre o motorista e o Estado: trata-se de restrição geral imposta pelo PODER DE POLÍCIA.",
      "ponto_chave": "Multa a particular comum = Poder de Polícia."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000064",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "FGV",
      "ano": 2024,
      "orgao": "TSE",
      "formato": "multipla_escolha",
      "enunciado": "De acordo com o art. 13 da Lei nº 9.784/99, NÃO podem ser objeto de delegação administrativa:",
      "alternativas": [
        {
          "id": "A",
          "texto": "A edição de atos de caráter normativo, a decisão de recursos administrativos e as matérias de competência exclusiva."
        },
        {
          "id": "B",
          "texto": "Apenas os atos discricionários praticados por ministros de Estado."
        },
        {
          "id": "C",
          "texto": "Os atos de mero expediente e a assinatura de certidões."
        },
        {
          "id": "D",
          "texto": "Qualquer ato praticado por chefia imediata a subordinado direto."
        }
      ],
      "gabarito": "A",
      "comentario": "Memorize o mnemônico CENORA (art. 13, Lei 9.784/99):\n• CE: Competência Exclusiva\n• NO: atos NOrmativos\n• RA: Recursos Administrativos.",
      "ponto_chave": "Proibidos de delegar = CENORA (Exclusiva, Normativos, Recursos)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000065",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Sobre o ciclo de polícia e a jurisprudência do STF (RE 633.782), a delegação de atos do poder de polícia a pessoa jurídica de direito privado integrante da Administração Indireta:",
      "alternativas": [
        {
          "id": "A",
          "texto": "É vedada para qualquer fase do ciclo de polícia."
        },
        {
          "id": "B",
          "texto": "É admitida nas fases de consentimento, fiscalização e sanção, desde que constituída por capital social majoritariamente público e em regime não concorrencial."
        },
        {
          "id": "C",
          "texto": "É permitida inclusive para empresas privadas contratadas via licitação comum."
        },
        {
          "id": "D",
          "texto": "Abrange a fase de legislação de infrações."
        }
      ],
      "gabarito": "B",
      "comentario": "Tese do STF: consentimento, fiscalização e sanção podem ser delegados a estatal de direito privado com capital majoritariamente público, prestação exclusiva de serviço público e atuação sem concorrência.\n\nA fase de LEGISLAÇÃO é indelegável.",
      "ponto_chave": "Ciclo de polícia (LCFS): Legislação nunca se delega."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000066",
    "card_type": "carousel",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Poder Hierárquico: Delegação, Avocação e CENORA",
      "handle": "@papiro.administrativo",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Regra da Delegação",
          "corpo": "• Pode delegar a subordinado OU a órgão de mesma hierarquia (não exige subordinação).\n• Sempre temporária e revogável a qualquer tempo.\n• Quem responde por eventual ilegalidade é o DELEGADO (Súmula 510 STF)."
        },
        {
          "ordem": 2,
          "titulo": "2. Proibidos de delegar (CENORA)",
          "corpo": "Art. 13 da Lei 9.784/99 proíbe delegar:\n• CE: Competência Exclusiva de órgão ou autoridade.\n• NO: edição de atos NOrmativos.\n• RA: decisão de Recursos Administrativos."
        },
        {
          "ordem": 3,
          "titulo": "3. Regra da Avocação",
          "corpo": "• É chamar de volta atribuição de órgão INFERIOR (exige subordinação).\n• Só cabe em caráter EXCEPCIONAL e por motivos relevantes devidamente justificados."
        },
        {
          "ordem": 4,
          "titulo": "4. Pegadinha: Direta vs. Indireta",
          "corpo": "• Dentro do mesmo ente (Ministro -> Diretor): há HIERARQUIA.\n• Entre União e Autarquia/Estatal: NÃO há hierarquia, apenas VINCULAÇÃO (controle finalístico / tutela)."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000067",
    "card_type": "short_post",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "autor": "Direito Direto",
      "texto": "Avocação x Delegação (Lei 9.784/99):\n\n• DELEGAÇÃO: para subordinado ou órgão de MESMA hierarquia.\n• AVOCAÇÃO: só de órgão inferior, em caráter EXCEPCIONAL e por motivos relevantes justificados!",
      "tag": "Poder Hierárquico"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000068",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000009",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Pelo princípio da legalidade administrativa, ao agente público só é lícito fazer o que a lei expressamente autoriza ou determina.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Diferença entre os dois lados da legalidade:\n• Particular: pode tudo que a lei não proíbe.\n• Administrador Público: só pode o que a lei autoriza.",
      "ponto_chave": "Legalidade pública = só faz o que a lei permite."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000069",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000009",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "A divulgação de obras públicas com o nome, símbolo ou slogan pessoal do prefeito viola diretamente o princípio constitucional da impessoalidade.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Art. 37, § 1º, CF/88: a publicidade oficial deve ter caráter educativo, informativo ou de orientação social, proibida promoção pessoal.",
      "ponto_chave": "Promoção pessoal com dinheiro público = viola impessoalidade."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000070",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000009",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "MPU",
      "formato": "certo_errado",
      "enunciado": "A vedação de aplicação retroativa de nova interpretação administrativa (art. 2º, XIII, Lei 9.784/99) decorre do princípio da segurança jurídica.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "A segurança jurídica protege o cidadão de boa-fé contra mudanças bruscas de entendimento administrativo sobre situações já consolidadas.",
      "ponto_chave": "Nova interpretação não retroage para prejudicar = Segurança Jurídica."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000071",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000009",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Conforme a Súmula Vinculante 13 do STF, a nomeação de cônjuge ou parente até o 3º grau da autoridade nomeante para cargo em comissão viola a Constituição. Segundo o próprio STF, essa proibição em regra NÃO se aplica automaticamente a:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Cargos de chefia em autarquias federais."
        },
        {
          "id": "B",
          "texto": "Cargos políticos (como Secretário Estadual ou Ministro de Estado), salvo fraude ou inaptidão técnica."
        },
        {
          "id": "C",
          "texto": "Cargos de assessoramento no Poder Legislativo."
        },
        {
          "id": "D",
          "texto": "Cargos comissionados no Poder Judiciário."
        }
      ],
      "gabarito": "B",
      "comentario": "O STF entende que a SV 13 (nepotismo) não atinge automaticamente cargos de natureza POLÍTICA (Ministros, Secretários), exceto se houver fraude à lei, nepotismo cruzado ou manifesta ausência de qualificação.",
      "ponto_chave": "SV 13: veda nepotismo em cargos em comissão até 3º grau; exceção = cargos políticos (salvo fraude)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000072",
    "card_type": "question",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000009",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "FCC",
      "ano": 2024,
      "orgao": "TRT",
      "formato": "multipla_escolha",
      "enunciado": "Qual princípio implícito impede que o Poder Judiciário declare nulas soluções administrativas apenas por discordar da conveniência técnica, exigindo análise de adequação e necessidade?",
      "alternativas": [
        {
          "id": "A",
          "texto": "Indisponibilidade do interesse público."
        },
        {
          "id": "B",
          "texto": "Razoabilidade e proporcionalidade."
        },
        {
          "id": "C",
          "texto": "Continuidade dos serviços públicos."
        },
        {
          "id": "D",
          "texto": "Autotutela administrativa."
        }
      ],
      "gabarito": "B",
      "comentario": "A proporcionalidade (adequação, necessidade e proporcionalidade em sentido estrito) e a razoabilidade limitam excessos sem invadir o mérito legítimo.",
      "ponto_chave": "Proporcionalidade: adequação + necessidade + equilíbrio custo/benefício."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000073",
    "card_type": "carousel",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000009",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "titulo": "LIMPE + Princípios Implícitos que Mais Caem",
      "handle": "@papiro.administrativo",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Legalidade e Impessoalidade",
          "corpo": "• Legalidade: particular pode tudo que a lei não proíbe; agente público só faz o que a lei autoriza.\n• Impessoalidade: veda promoção pessoal (art. 37, § 1º) e fundamenta a SV 13 (nepotismo)."
        },
        {
          "ordem": 2,
          "titulo": "2. Moralidade, Publicidade e Eficiência",
          "corpo": "• Moralidade: exige ética e boa-fé objetiva (ato legal pode ser imoral).\n• Publicidade: regra é transparência (sigilo só para segurança/intimidade).\n• Eficiência: entrou com a EC 19/98 (foco em resultados e avaliação de desempenho)."
        },
        {
          "ordem": 3,
          "titulo": "3. Autotutela e Segurança Jurídica",
          "corpo": "• Autotutela (Súmula 473 STF): Administração anula atos ilegais e revoga inconvenientes.\n• Segurança Jurídica: proíbe aplicar nova interpretação retroativamente (art. 2º, XIII, Lei 9.784/99)."
        },
        {
          "ordem": 4,
          "titulo": "4. Nepotismo (SV 13 STF)",
          "corpo": "• Proíbe cônjuge, companheiro ou parente até 3º grau em cargo em comissão ou função de confiança.\n• Exceção: cargos POLÍTICOS (Ministro/Secretário), salvo fraude, nepotismo cruzado ou falta de qualificação."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000074",
    "card_type": "short_post",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000009",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "autor": "Direito Direto",
      "texto": "Atenção ao prazo da Autotutela (art. 54, Lei 9.784/99):\n\nA Administração tem 5 ANOS para anular atos favoráveis ao administrado de boa-fé.\nSe houver MÁ-FÉ comprovada, não corre o prazo decadencial!",
      "tag": "Autotutela · 5 anos"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000075",
    "card_type": "poll",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000009",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.administrativo",
      "pergunta": "Qual princípio foi inserido no art. 37 pela EC 19/1998?",
      "opcoes": [
        {
          "id": "A",
          "texto": "Publicidade"
        },
        {
          "id": "B",
          "texto": "Eficiência"
        }
      ],
      "gabarito": "B",
      "explicacao": "Legalidade, Impessoalidade, Moralidade e Publicidade vêm desde 1988; Eficiência entrou em 1998."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000076",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000010",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "O inquérito policial é procedimento administrativo inquisitório e dispensável ao oferecimento da denúncia quando o Ministério Público já dispõe de elementos mínimos de autoria e materialidade.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Se houver justa causa por outras peças de informação (como CPI ou documentos), o MP pode denunciar sem prévio inquérito policial.",
      "ponto_chave": "Inquérito Policial = escrito, sigiloso, oficial, oficioso, indisponível e DISPENSÁVEL."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000077",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000010",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "PF",
      "formato": "certo_errado",
      "enunciado": "Caso a autoridade policial conclua, ao final das investigações, que o fato apurado é manifestamente atípico, poderá determinar diretamente o arquivamento dos autos do inquérito.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Art. 17 do CPP: a autoridade policial NÃO poderá mandar arquivar autos de inquérito (princípio da indisponibilidade).",
      "ponto_chave": "Delegado instaura e relata; NUNCA arquiva inquérito."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000078",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000010",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Nos crimes de ação penal pública condicionada à representação, a retratação da vítima é cabível apenas até o recebimento da denúncia pelo juiz.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Art. 25 do CPP: a representação será irretratável DEPOIS DE OFERECIDA a denúncia.\n\nA banca trocou 'oferecimento' por 'recebimento'.",
      "ponto_chave": "Retratação da representação = até o OFERECIMENTO da denúncia (salvo Lei Maria da Penha)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000079",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000010",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "FGV",
      "ano": 2024,
      "orgao": "PC",
      "formato": "multipla_escolha",
      "enunciado": "De acordo com o art. 155 do Código de Processo Penal, o juiz NÃO poderá fundamentar sentença condenatória exclusivamente nos elementos informativos colhidos no inquérito policial, RESSALVADAS:",
      "alternativas": [
        {
          "id": "A",
          "texto": "As confissões informais colhidas sem advogado."
        },
        {
          "id": "B",
          "texto": "As provas cautelares, não repetíveis e antecipadas."
        },
        {
          "id": "C",
          "texto": "As declarações de testemunhas ouvidas apenas na delegacia."
        },
        {
          "id": "D",
          "texto": "As interceptações telefônicas não homologadas."
        }
      ],
      "gabarito": "B",
      "comentario": "Literalidade do art. 155, caput, do CPP.\n\nProvas cautelares, não repetíveis e antecipadas submetem-se ao contraditório diferido e podem embasar condenação.",
      "ponto_chave": "Art. 155 CPP: exceção à regra = provas cautelares, não repetíveis e antecipadas."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000080",
    "card_type": "carousel",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000010",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Inquérito Policial: Características e Provas",
      "handle": "@papiro.processopenal",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Dispensável e Inquisitório",
          "corpo": "• Dispensável: se o MP já tiver justa causa (CPI, auditoria, documentos), denuncia direto sem IP.\n• Inquisitório: não há contraditório pleno nem ampla defesa na fase policial."
        },
        {
          "ordem": 2,
          "titulo": "2. Sigilo e Súmula Vinculante 14",
          "corpo": "• O sigilo vale para terceiros e imprensa, mas o ADVOGADO tem acesso amplo aos elementos JÁ DOCUMENTADOS.\n• Diligências em andamento (ex.: escuta telefônica ativa) ficam fora até conclusão."
        },
        {
          "ordem": 3,
          "titulo": "3. Indisponível (Art. 17 CPP)",
          "corpo": "• Delegado NUNCA arquiva inquérito, mesmo convicto de atipicidade ou prescrição.\n• Arquivamento só cabe ao Ministério Público (art. 28 CPP)."
        },
        {
          "ordem": 4,
          "titulo": "4. Valor Probatório (Art. 155 CPP)",
          "corpo": "• O juiz NÃO pode condenar com base EXCLUSIVA nos elementos do inquérito.\n• Exceções da lei: provas CAUTELARES, NÃO REPETÍVEIS e ANTECIPADAS."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000081",
    "card_type": "short_post",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000010",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.processopenal",
      "autor": "Processo Penal Raiz",
      "texto": "Súmula Vinculante 14:\n\nO advogado do investigado tem direito amplo ao que JÁ ESTÁ documentado no inquérito.\nDiligências EM ANDAMENTO (como escuta ativa) permanecem sigilosas para não frustrar a investigação!",
      "tag": "Inquérito · SV 14"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000082",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000004",
    "primary_node_id": "00000000-0000-4000-9101-000000000013",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "De acordo com o Código Penal, não há crime quando o agente pratica o fato em estado de necessidade, em legítima defesa, em estrito cumprimento de dever legal ou no exercício regular de direito.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Literalidade do art. 23 do Código Penal (as 4 excludentes de ilicitude).",
      "ponto_chave": "Excludentes de ilicitude (ELÉ): Estado de necessidade, Legítima defesa, Estrito cumprimento e Exercício regular."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000083",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000011",
    "difficulty_tier": "lei_seca_modificada",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "Considera-se em flagrante presumido o agente que é perseguido, logo após o crime, pela autoridade ou pelo ofendido em situação que faça presumir ser autor da infração.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Troca clássica de bancas policiais (art. 302 do CPP):\n• Perseguido LOGO APÓS = Flagrante IMPRÓPRIO (quase-flagrante).\n• Encontrado LOGO DEPOIS com armas/objetos = Flagrante PRESUMIDO (ficto).",
      "ponto_chave": "Perseguido logo após = IMPRÓPRIO. Encontrado logo depois = PRESUMIDO."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000084",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000011",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "PRF",
      "formato": "certo_errado",
      "enunciado": "Qualquer do povo poderá prender quem quer que seja encontrado em flagrante delito, enquanto as autoridades policiais e seus agentes deverão fazê-lo.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Art. 301 do CPP:\n• Qualquer do povo: flagrante FACULTATIVO ('poderá').\n• Autoridades e agentes: flagrante OBRIGATÓRIO ('deverão').",
      "ponto_chave": "Cidadão = faculdade. Policial = dever legal."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000085",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000004",
    "primary_node_id": "00000000-0000-4000-9101-000000000013",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Durante assalto a uma farmácia, João reagiu usando moderadamente uma barra de ferro disponível no balcão, repelindo agressão injusta e atual contra sua vida e ferindo o assaltante. João agiu sob:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Estado de necessidade, por existir perigo atual sem agressor humano."
        },
        {
          "id": "B",
          "texto": "Legítima defesa, excluindo a ilicitude da conduta."
        },
        {
          "id": "C",
          "texto": "Estrito cumprimento de dever legal."
        },
        {
          "id": "D",
          "texto": "Inexigibilidade de conduta diversa, excluindo apenas a culpabilidade."
        }
      ],
      "gabarito": "B",
      "comentario": "Repelir agressão injusta, atual ou iminente, a direito próprio ou alheio, usando moderadamente os meios necessários, configura LEGÍTIMA DEFESA (art. 25 do CP).",
      "ponto_chave": "Agressão humana injusta = Legítima defesa. Perigo sem agressor = Estado de necessidade."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000086",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000011",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Nos termos do art. 310 do CPP, após receber o auto de prisão em flagrante, o juiz deverá promover audiência de custódia no prazo máximo de:",
      "alternativas": [
        {
          "id": "A",
          "texto": "24 horas."
        },
        {
          "id": "B",
          "texto": "48 horas."
        },
        {
          "id": "C",
          "texto": "72 horas."
        },
        {
          "id": "D",
          "texto": "5 dias úteis."
        }
      ],
      "gabarito": "A",
      "comentario": "Art. 310 do CPP: após receber o auto de prisão em flagrante, no prazo máximo de até 24 HORAS após a realização da prisão, o juiz promoverá audiência de custódia.",
      "ponto_chave": "Audiência de custódia = prazo máximo de 24 horas."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000087",
    "card_type": "carousel",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000011",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Modalidades de Flagrante e Audiência de Custódia",
      "handle": "@papiro.processopenal",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Flagrante Próprio (Real)",
          "corpo": "• Art. 302, I e II, CPP: o agente está cometendo a infração ou acaba de cometê-la no local, sem fuga ou perseguição."
        },
        {
          "ordem": 2,
          "titulo": "2. Flagrante Impróprio (Quase-flagrante)",
          "corpo": "• Art. 302, III, CPP: é PERSEGUIDO, logo após, pela autoridade, pelo ofendido ou por qualquer pessoa, em situação que faça presumir ser autor."
        },
        {
          "ordem": 3,
          "titulo": "3. Flagrante Presumido (Ficto)",
          "corpo": "• Art. 302, IV, CPP: é ENCONTRADO, logo depois, com instrumentos, armas, objetos ou papéis que façam presumir ser ele autor (sem perseguição contínua)."
        },
        {
          "ordem": 4,
          "titulo": "4. Preparado vs. Esperado",
          "corpo": "• Preparado (agente provocador cria o crime): CRIME IMPOSSÍVEL, prisão ilegal (Súmula 145 STF).\n• Esperado (polícia só monitora delito espontâneo): PRISÃO VÁLIDA."
        },
        {
          "ordem": 5,
          "titulo": "5. Prazos pós-prisão",
          "corpo": "• Nota de culpa ao preso: até 24h.\n• Envio do auto ao juiz e MP: até 24h.\n• Audiência de custódia: prazo máximo de 24h (art. 310 CPP)."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000088",
    "card_type": "short_post",
    "discipline_id": "00000000-0000-4000-9001-000000000004",
    "primary_node_id": "00000000-0000-4000-9101-000000000013",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "handle": "@papiro.penal",
      "autor": "Penal Direto",
      "texto": "Legítima Defesa vs. Estado de Necessidade:\n\n• LEGÍTIMA DEFESA: reação a AGRESSÃO HUMANA INJUSTA (atual ou iminente).\n• ESTADO DE NECESSIDADE: sacrifício de bem jurídico diante de PERIGO ATUAL (não exige agressor humano e não cabe a quem tem dever legal de enfrentar o perigo).",
      "tag": "Excludentes · Art. 23 CP"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000089",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000005",
    "primary_node_id": "00000000-0000-4000-9101-000000000012",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "A negação lógica da proposição 'Pedro é agente federal e Ana é escrivã' é 'Pedro não é agente federal ou Ana não é escrivã'.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Lei de De Morgan para o 'E' (conjunção): nega as duas partes e troca o 'E' pelo 'OU'.",
      "ponto_chave": "Negar 'P e Q' = '~P ou ~Q'."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000090",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000005",
    "primary_node_id": "00000000-0000-4000-9101-000000000012",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "A negação de 'Se o edital sair hoje, então farei revisão' é 'Se o edital não sair hoje, então não farei revisão'.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "E",
      "comentario": "Erro clássico! Para negar o 'Se P, então Q', você NUNCA usa outro 'Se... então'.\n\nRegra do MANÉ: MAntém a primeira E NEga a segunda ('O edital saiu hoje E não fiz revisão').",
      "ponto_chave": "Negação de 'Se P, então Q' = P e ~Q (Regra do MANÉ)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000091",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000005",
    "primary_node_id": "00000000-0000-4000-9101-000000000012",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Cebraspe",
      "ano": 2024,
      "orgao": "TSE",
      "formato": "certo_errado",
      "enunciado": "A proposição 'Se estudo todos os dias, então evoluo na matéria' é logicamente equivalente a 'Se não evoluo na matéria, então não estudo todos os dias'.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Contrapositiva do condicional! 'Se P, então Q' equivale a 'Se ~Q, então ~P' (inverte e nega as duas partes).",
      "ponto_chave": "Equivalência 1 do 'Se P, então Q': inverte e nega tudo ('Se ~Q, então ~P')."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000092",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000005",
    "primary_node_id": "00000000-0000-4000-9101-000000000012",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "FGV",
      "ano": 2024,
      "orgao": "SEFAZ",
      "formato": "multipla_escolha",
      "enunciado": "Assinale a alternativa que apresenta uma proposição logicamente EQUIVALENTE a 'Se chove, então levo guarda-chuva'.",
      "alternativas": [
        {
          "id": "A",
          "texto": "Se levo guarda-chuva, então chove."
        },
        {
          "id": "B",
          "texto": "Não chove ou levo guarda-chuva."
        },
        {
          "id": "C",
          "texto": "Chove e não levo guarda-chuva."
        },
        {
          "id": "D",
          "texto": "Se não chove, então não levo guarda-chuva."
        }
      ],
      "gabarito": "B",
      "comentario": "Segunda equivalência do 'Se P, então Q' (Regra do NEYMAR):\nNEga a primeira, troca por OU e MAntém a segunda = 'Não chove ou levo guarda-chuva'.",
      "ponto_chave": "Equivalência 2 do 'Se P, então Q' = '~P ou Q' (Nega a 1ª ou mantém a 2ª)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000093",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000005",
    "primary_node_id": "00000000-0000-4000-9101-000000000012",
    "difficulty_tier": "fgv",
    "content_payload": {
      "banca": "Padrão FGV",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "A negação lógica da afirmação 'Todos os fiscais chegaram no horário' é:",
      "alternativas": [
        {
          "id": "A",
          "texto": "Nenhum fiscal chegou no horário."
        },
        {
          "id": "B",
          "texto": "Todos os fiscais chegaram atrasados."
        },
        {
          "id": "C",
          "texto": "Pelo menos um fiscal não chegou no horário."
        },
        {
          "id": "D",
          "texto": "Se é fiscal, então não chegou no horário."
        }
      ],
      "gabarito": "C",
      "comentario": "Nunca negue 'TODO' usando 'NENHUM'!\n\nA negação de 'Todo A é B' é 'Algum A não é B' (ou 'Pelo menos um / Existe um A que não é B').",
      "ponto_chave": "Negar TODO = PEA + NÃO (Pelo menos um / Existe / Algum ... não)."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000094",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000005",
    "primary_node_id": "00000000-0000-4000-9101-000000000012",
    "difficulty_tier": "fcc_outras",
    "content_payload": {
      "banca": "Padrão FCC",
      "ano": null,
      "orgao": "",
      "formato": "multipla_escolha",
      "enunciado": "Considerando P verdadeiro e Q falso, qual proposição composta tem valor lógico VERDADEIRO?",
      "alternativas": [
        {
          "id": "A",
          "texto": "P e Q"
        },
        {
          "id": "B",
          "texto": "Se P, então Q"
        },
        {
          "id": "C",
          "texto": "P se e somente se Q"
        },
        {
          "id": "D",
          "texto": "P ou Q"
        }
      ],
      "gabarito": "D",
      "comentario": "Confira a tabela-verdade para P=V e Q=F:\n• P e Q: Falso\n• Se P então Q (Vera Fischer): Falso\n• Bicondicional (valores diferentes): Falso\n• P ou Q (basta um V): VERDADEIRO.",
      "ponto_chave": "No 'OU', basta uma parte verdadeira para tudo ser verdadeiro."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000095",
    "card_type": "question",
    "discipline_id": "00000000-0000-4000-9001-000000000005",
    "primary_node_id": "00000000-0000-4000-9101-000000000012",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "banca": "Padrão CEBRASPE",
      "ano": null,
      "orgao": "",
      "formato": "certo_errado",
      "enunciado": "A proposição condicional 'Se 2 + 2 = 5, então Brasília é a capital do Brasil' possui valor lógico verdadeiro.",
      "alternativas": [
        {
          "id": "C",
          "texto": "Certo"
        },
        {
          "id": "E",
          "texto": "Errado"
        }
      ],
      "gabarito": "C",
      "comentario": "Na condicional (Se P, então Q), quando o antecedente (P) é FALSO e o consequente (Q) é VERDADEIRO, o resultado é VERDADEIRO.\n\nA condicional só fica falsa no caso V -> F (Vera Fischer).",
      "ponto_chave": "No 'Se P, então Q', F -> V e F -> F dão VERDADEIRO."
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000096",
    "card_type": "carousel",
    "discipline_id": "00000000-0000-4000-9001-000000000005",
    "primary_node_id": "00000000-0000-4000-9101-000000000012",
    "difficulty_tier": "cebraspe",
    "content_payload": {
      "titulo": "Condicional (Se P, então Q): Guia Definitivo",
      "handle": "@papiro.logica",
      "slides": [
        {
          "ordem": 1,
          "titulo": "1. Tabela-Verdade (Vera Fischer)",
          "corpo": "• 'Se P, então Q' só é FALSO em 1 caso: 1ª Verdadeira e 2ª Falsa (V -> F).\n• Se a 1ª for FALSA, toda a condicional já é VERDADEIRA (F -> V = V e F -> F = V)."
        },
        {
          "ordem": 2,
          "titulo": "2. Negação (Regra do MANÉ)",
          "corpo": "• NUNCA negue 'Se... então' usando outro 'Se... então'.\n• MAntém a 1ª E NEga a 2ª: 'P e ~Q'.\n• Exemplo: Negar 'Se estudo, passo' = 'Estudei E não passei'."
        },
        {
          "ordem": 3,
          "titulo": "3. Equivalência 1: Contrapositiva",
          "corpo": "• Inverte a ordem e nega as duas partes: '~Q -> ~P'.\n• Exemplo: 'Se estudo, passo' equivale a 'Se não passei, não estudei'."
        },
        {
          "ordem": 4,
          "titulo": "4. Equivalência 2: Disjunção (NEYMAR)",
          "corpo": "• NEga a 1ª, troca por OU e MAntém a 2ª: '~P ou Q'.\n• Exemplo: 'Se estudo, passo' equivale a 'Não estudo OU passo'."
        },
        {
          "ordem": 5,
          "titulo": "5. Bônus: Negação de Quantificadores",
          "corpo": "• Negar TODO A é B: 'Pelo menos um / Existe / Algum A NÃO é B' (nunca use 'Nenhum').\n• Negar NENHUM A é B: 'Algum A é B'."
        }
      ]
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000097",
    "card_type": "photo_post",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000010",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.pf",
      "titulo": "Formatura ANP · Polícia Federal",
      "image_url": "https://SEU-PROJETO.supabase.co/storage/v1/object/public/papiragram-media/reels/pf-formatura.jpg",
      "legenda": "Um dia vai ser o seu nome no Diário Oficial. Cada 5 minutos na fila bem aproveitados encurtam a distância até a Academia Nacional de Polícia.",
      "tag": "Motivação · PF"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000098",
    "card_type": "photo_post",
    "discipline_id": "00000000-0000-4000-9001-000000000006",
    "primary_node_id": "00000000-0000-4000-9101-000000000011",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.prf",
      "titulo": "Formatura UNIPRF · PRF",
      "image_url": "https://SEU-PROJETO.supabase.co/storage/v1/object/public/papiragram-media/reels/prf-formatura.jpg",
      "legenda": "Disciplina silenciosa hoje, distintivo no peito amanhã. Enquanto o algoritmo comum rouba seu foco, aqui cada deslize fixa uma regra nova.",
      "tag": "Motivação · PRF"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000099",
    "card_type": "photo_post",
    "discipline_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "primary_node_id": "00000000-0000-4000-9101-000000000008",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.academia",
      "titulo": "Alvorada · Academia",
      "image_url": "https://SEU-PROJETO.supabase.co/storage/v1/object/public/papiragram-media/reels/academia-treino.jpg",
      "legenda": "Ninguém vê o treino das 6h, só veem a posse depois. Constância diária constrói o resultado que parece sorte para quem olha de fora.",
      "tag": "Disciplina"
    }
  },
  {
    "id": "00000000-0000-4000-9200-000000000100",
    "card_type": "photo_post",
    "discipline_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "primary_node_id": "00000000-0000-4000-9101-000000000001",
    "difficulty_tier": "letra_lei",
    "content_payload": {
      "handle": "@papiro.foco",
      "titulo": "Papiro · Madrugada",
      "image_url": "https://SEU-PROJETO.supabase.co/storage/v1/object/public/papiragram-media/reels/mesa-papiro.jpg",
      "legenda": "Café quente, edital aberto e 10 questões antes de sair. O concurso é vencido nos dias normais em que você escolheu revisar.",
      "tag": "Rotina"
    }
  }
]
$cards_json$::jsonb) as x(id uuid, card_type text, discipline_id uuid, primary_node_id uuid, difficulty_tier text, content_payload jsonb)
  loop
    insert into public.feed_cards
      (id, card_type, status, discipline_id, primary_node_id, difficulty_tier, content_payload, ai_batch_id)
    values
      (c.id, c.card_type::public.card_type_enum, 'aprovado', c.discipline_id, c.primary_node_id,
       c.difficulty_tier::public.difficulty_tier_enum, c.content_payload, 'papiragram-seed-100-v1')
    on conflict (id) do nothing;
  end loop;
end;
$seed$;
