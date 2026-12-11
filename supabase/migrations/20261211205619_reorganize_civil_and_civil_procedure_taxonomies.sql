-- Reorganiza Direito Civil e Processo Civil preservando as raízes e tópicos já cadastrados.
SET LOCAL lock_timeout = '5s';

LOCK TABLE public.taxonomy_nodes, public.feed_cards, public.user_card_interactions
  IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE civil_taxonomy_spec (
  subject_slug text NOT NULL,
  topic_order integer NOT NULL,
  topic_slug text NOT NULL UNIQUE,
  topic_name text NOT NULL,
  was_present boolean NOT NULL,
  PRIMARY KEY (subject_slug, topic_order)
) ON COMMIT DROP;

INSERT INTO civil_taxonomy_spec VALUES
  ('direito-civil', 1, 'civ-lindb', 'Decreto-Lei nº 4.657 - Lei de Introdução às Normas do Direito Brasileiro (LINDB)', true),
  ('direito-civil', 2, 'civ-pessoas-naturais', 'Pessoas naturais (arts. 1º ao 39)', true),
  ('direito-civil', 3, 'civ-pessoas-juridicas', 'Pessoas jurídicas (arts. 40 a 69)', true),
  ('direito-civil', 4, 'civ-domicilio-e-bens', 'Domicílio (arts. 70 a 78)', true),
  ('direito-civil', 5, 'civ-top-bens', 'Bens (arts. 79 a 103)', false),
  ('direito-civil', 6, 'civ-negocios-juridicos', 'Negócio jurídico e atos jurídicos lícitos e ilícitos (arts. 104 a 188)', true),
  ('direito-civil', 7, 'civ-prescricao-decadencia', 'Prescrição e decadência (arts. 189 a 211)', true),
  ('direito-civil', 8, 'civ-top-prova-dos-fatos-juridicos', 'Prova dos fatos jurídicos (arts. 212 a 232)', false),
  ('direito-civil', 9, 'civ-obrigacoes', 'Direito das obrigações (arts. 233 a 420)', true),
  ('direito-civil', 10, 'civ-contratos', 'Contratos em geral (arts. 421 a 480)', true),
  ('direito-civil', 11, 'civ-top-contratos-em-especie-compra-e-venda-troca-doacao-locacao-e-emprestim', 'Contratos em espécie: compra e venda, troca, doação, locação e empréstimo (arts. 481 a 592)', false),
  ('direito-civil', 12, 'civ-top-contratos-em-especie-prestacao-de-servico-empreitada-deposito-mandat', 'Contratos em espécie: prestação de serviço, empreitada, depósito, mandato e transporte (arts. 593 a 756)', false),
  ('direito-civil', 13, 'civ-top-contratos-em-especie-constituicao-de-renda-fianca-transacao-e-compro', 'Contratos em espécie: constituição de renda, fiança, transação e compromisso (arts. 803 a 853)', false),
  ('direito-civil', 14, 'civ-top-atos-unilaterais', 'Atos unilaterais (arts. 854 a 886)', false),
  ('direito-civil', 15, 'civ-top-titulos-de-credito', 'Títulos de crédito (arts. 887 a 926)', false),
  ('direito-civil', 16, 'civ-responsabilidade-civil', 'Responsabilidade civil (arts. 927 a 954)', true),
  ('direito-civil', 17, 'civ-top-preferencias-e-privilegios-creditorios', 'Preferências e privilégios creditórios (arts. 955 a 965)', false),
  ('direito-civil', 18, 'civ-top-direito-de-empresa', 'Direito de empresa (arts. 966 a 1.195)', false),
  ('direito-civil', 19, 'civ-top-posse', 'Posse (arts. 1.196 a 1.224)', false),
  ('direito-civil', 20, 'civ-direitos-reais', 'Direitos reais, propriedade e vizinhança (arts. 1.225 a 1.313)', true),
  ('direito-civil', 21, 'civ-top-condominio-e-propriedade-fiduciaria', 'Condomínio e propriedade fiduciária (arts. 1.314 a 1.368-F)', false),
  ('direito-civil', 22, 'civ-top-direitos-reais-de-gozo-ou-fruicao-superficie-servidoes-usufruto-uso', 'Direitos reais de gozo ou fruição: superfície, servidões, usufruto, uso, habitação e direito do promitente comprador (arts. 1.369 a 1.418)', false),
  ('direito-civil', 23, 'civ-top-direitos-reais-sobre-a-coisa-alheia-penhor-hipoteca-anticrese-e-laje', 'Direitos reais sobre a coisa alheia: penhor, hipoteca, anticrese e laje (arts. 1.419 a 1.510-E)', false),
  ('direito-civil', 24, 'civ-familia', 'Direito pessoal, casamento e parentesco (arts. 1.511 a 1.638)', true),
  ('direito-civil', 25, 'civ-top-direito-patrimonial-e-regime-de-bens', 'Direito patrimonial e regime de bens (arts. 1.639 a 1.688)', false),
  ('direito-civil', 26, 'civ-top-alimentos-bem-de-familia-uniao-estavel-tutela-e-curatela', 'Alimentos, bem de família, união estável, tutela e curatela (arts. 1.689 a 1.783-A)', false),
  ('direito-civil', 27, 'civ-sucessoes', 'Sucessão, inventário e partilha (arts. 1.784 a 2.027)', true),
  ('direito-civil', 28, 'civ-top-decreto-lei-n-911-alienacao-fiduciaria', 'Decreto-Lei nº 911 - Alienação fiduciária', false),
  ('direito-civil', 29, 'civ-top-lei-n-4-591-condominio-em-edificacoes-e-as-incorporacoes-imobiliaria', 'Lei nº 4.591 - Condomínio em edificações e as incorporações imobiliárias', false),
  ('direito-civil', 30, 'civ-top-lei-n-5-478-alimentos', 'Lei nº 5.478 - Alimentos', false),
  ('direito-civil', 31, 'civ-top-lei-n-6-015-registros-publicos', 'Lei nº 6.015 - Registros públicos', false),
  ('direito-civil', 32, 'civ-top-lei-n-6-766-parcelamento-do-solo-urbano', 'Lei nº 6.766 - Parcelamento do solo urbano', false),
  ('direito-civil', 33, 'civ-top-lei-n-6-969-aquisicao-de-imoveis-rurais-por-usucapiao-especial', 'Lei nº 6.969 - Aquisição de imóveis rurais por usucapião especial', false),
  ('direito-civil', 34, 'civ-top-lei-n-8-009-impenhorabilidade-do-bem-de-familia', 'Lei nº 8.009 - Impenhorabilidade do bem de família', false),
  ('direito-civil', 35, 'civ-top-lei-n-8-078-codigo-de-defesa-do-consumidor', 'Lei nº 8.078 - Código de Defesa do Consumidor', false),
  ('direito-civil', 36, 'civ-top-lei-n-8-245-locacao-de-imoveis-urbanos', 'Lei nº 8.245 - Locação de imóveis urbanos', false),
  ('direito-civil', 37, 'civ-top-decreto-n-8-539-processo-administrativo-em-meio-eletronico', 'Decreto nº 8.539 - Processo administrativo em meio eletrônico', false),
  ('direito-civil', 38, 'civ-top-lei-n-8-560-investigacao-de-paternidade', 'Lei nº 8.560 - Investigação de paternidade', false),
  ('direito-civil', 39, 'civ-top-lei-n-9-434-lei-de-transplantes', 'Lei nº 9.434 - Lei de transplantes', false),
  ('direito-civil', 40, 'civ-top-lei-n-9-514-sistema-de-financiamento-imobiliario-e-alienacao-fiducia', 'Lei nº 9.514 - Sistema de Financiamento Imobiliário e alienação fiduciária de coisa imóvel', false),
  ('direito-civil', 41, 'civ-top-lei-n-9-610-direitos-autorais', 'Lei nº 9.610 - Direitos autorais', false),
  ('direito-civil', 42, 'civ-top-lei-n-10-257-estatuto-da-cidade', 'Lei nº 10.257 - Estatuto da Cidade', false),
  ('direito-civil', 43, 'civ-top-lei-n-10-931-patrimonio-de-afetacao-de-incorporacoes-imobiliarias', 'Lei nº 10.931 - Patrimônio de afetação de incorporações imobiliárias', false),
  ('direito-civil', 44, 'civ-top-lei-n-11-804-alimentos-gravidicos', 'Lei nº 11.804 - Alimentos gravídicos', false),
  ('direito-civil', 45, 'civ-top-lei-n-12-682-elaboracao-e-arquivamento-de-documentos-em-meios-eletro', 'Lei nº 12.682 - Elaboração e arquivamento de documentos em meios eletromagnéticos', false),
  ('direito-civil', 46, 'civ-top-lei-n-12-764-politica-nacional-de-protecao-dos-direitos-da-pessoa-co', 'Lei nº 12.764 - Política Nacional de Proteção dos Direitos da Pessoa com Transtorno do Espectro Autista', false),
  ('direito-civil', 47, 'civ-top-lei-n-12-965-marco-civil-da-internet', 'Lei nº 12.965 - Marco Civil da Internet', false),
  ('direito-civil', 48, 'civ-top-lei-n-13-874-lei-de-liberdade-economica', 'Lei nº 13.874 - Lei de Liberdade Econômica', false),
  ('direito-civil', 49, 'civ-top-decreto-n-22-626-lei-da-usura', 'Decreto nº 22.626 - Lei da Usura', false),
  ('processo-civil', 1, 'cpc-top-conceito-de-direito-processual-civil', 'Conceito de Direito Processual Civil', true),
  ('processo-civil', 2, 'cpc-top-principios-e-aplicacao-das-normas-processuais-arts-1-ao-15', 'Princípios e aplicação das normas processuais (arts. 1º ao 15)', true),
  ('processo-civil', 3, 'cpc-top-jurisdicao-e-acao-arts-16-a-41', 'Jurisdição e Ação (arts. 16 a 41)', true),
  ('processo-civil', 4, 'cpc-top-competencia-arts-42-a-69', 'Competência (arts. 42 a 69)', true),
  ('processo-civil', 5, 'cpc-top-sujeitos-do-processo-pressupostos-capacidade-partes-procuradores-e-gratu', 'Sujeitos do processo, capacidade, partes, procuradores e gratuidade da Justiça (arts. 70 a 112)', true),
  ('processo-civil', 6, 'cpc-top-litisconsorcio-arts-113-a-118', 'Litisconsórcio (arts. 113 a 118)', true),
  ('processo-civil', 7, 'cpc-top-intervencao-de-terceiros-arts-119-a-138', 'Intervenção de terceiros (arts. 119 a 138)', true),
  ('processo-civil', 8, 'cpc-top-juiz-impedimento-e-suspeicao-auxiliares-da-justica-mediacao-e-conciliaca', 'Juiz, impedimento e suspeição, auxiliares da justiça, mediação e conciliação (arts. 139 a 175)', true),
  ('processo-civil', 9, 'cpc-top-ministerio-publico-advocacia-publica-e-defensoria-publica-arts-176-a-187', 'Ministério Público, Advocacia Pública e Defensoria Pública (arts. 176 a 187)', true),
  ('processo-civil', 10, 'cpc-top-atos-processuais-forma-tempo-lugar-e-prazos-arts-188-a-235', 'Atos processuais, forma, tempo, lugar e prazos (arts. 188 a 235)', true),
  ('processo-civil', 11, 'cpc-top-comunicacao-dos-atos-processuais-arts-236-a-275', 'Comunicação dos atos processuais (arts. 236 a 275)', true),
  ('processo-civil', 12, 'cpc-top-nulidades-distribuicao-registro-e-valor-da-causa-arts-276-a-293', 'Nulidades, distribuição e registro e valor da causa (arts. 276 a 293)', true),
  ('processo-civil', 13, 'cpc-top-tutela-provisoria-arts-294-a-311', 'Tutela provisória (arts. 294 a 311)', true),
  ('processo-civil', 14, 'cpc-top-formacao-suspensao-e-extincao-do-processo-arts-312-a-317', 'Formação, suspensão e extinção do processo (arts. 312 a 317)', true),
  ('processo-civil', 15, 'cpc-top-processo-de-conhecimento-procedimento-comum-peticao-inicial-contestacao-', 'Processo de conhecimento, procedimento comum, petição inicial e contestação (arts. 318 a 368)', true),
  ('processo-civil', 16, 'cpc-top-provas-arts-369-a-484', 'Provas (arts. 369 a 484)', true),
  ('processo-civil', 17, 'cpc-top-sentenca-coisa-julgada-e-liquidacao-de-sentenca-arts-485-a-512', 'Sentença, coisa julgada e liquidação de sentença (arts. 485 a 512)', true),
  ('processo-civil', 18, 'cpc-top-cumprimento-de-sentenca-arts-513-a-538', 'Cumprimento de sentença (arts. 513 a 538)', true),
  ('processo-civil', 19, 'cpc-top-acao-de-consignacao-em-pagamento-arts-539-a-549', 'Ação de consignação em pagamento (arts. 539 a 549)', true),
  ('processo-civil', 20, 'cpc-top-acao-de-exigir-contas-arts-550-a-553', 'Ação de exigir contas (arts. 550 a 553)', true),
  ('processo-civil', 21, 'cpc-top-acoes-possessorias-arts-554-a-568', 'Ações possessórias (arts. 554 a 568)', true),
  ('processo-civil', 22, 'cpc-top-acao-de-divisao-e-demarcacao-de-terras-particulares-arts-569-a-598', 'Ação de divisão e da demarcação de terras particulares (arts. 569 a 598)', true),
  ('processo-civil', 23, 'cpc-top-acao-de-dissolucao-parcial-de-sociedade-arts-599-a-609', 'Ação de dissolução parcial de sociedade (arts. 599 a 609)', true),
  ('processo-civil', 24, 'cpc-top-inventario-e-partilha-arts-610-a-673', 'Inventário e partilha (arts. 610 a 673)', true),
  ('processo-civil', 25, 'cpc-top-embargos-de-terceiro-arts-674-a-681', 'Embargos de terceiro (arts. 674 a 681)', true),
  ('processo-civil', 26, 'cpc-top-oposicao-arts-682-a-686', 'Oposição (arts. 682 a 686)', true),
  ('processo-civil', 27, 'cpc-top-habilitacao-arts-687-a-692', 'Habilitação (arts. 687 a 692)', true),
  ('processo-civil', 28, 'cpc-top-acoes-de-familia-arts-693-a-699', 'Ações de família (arts. 693 a 699)', true),
  ('processo-civil', 29, 'cpc-top-acao-monitoria-arts-700-a-702', 'Ação monitória (arts. 700 a 702)', true),
  ('processo-civil', 30, 'cpc-top-homologacao-do-penhor-legal-arts-703-a-706', 'Homologação do penhor legal (arts. 703 a 706)', true),
  ('processo-civil', 31, 'cpc-top-restauracao-de-autos-arts-712-a-718', 'Restauração de autos (arts. 712 a 718)', true),
  ('processo-civil', 32, 'cpc-top-procedimentos-especiais-de-jurisdicao-voluntaria-arts-719-a-770', 'Procedimentos especiais de jurisdição voluntária (arts. 719 a 770)', true),
  ('processo-civil', 33, 'cpc-top-execucao-em-geral-especies-e-embargos-a-execucao-arts-771-a-925', 'Execução em geral, espécies e embargos à execução (arts. 771 a 925)', true),
  ('processo-civil', 34, 'cpc-top-ordem-dos-processos-no-tribunal-arts-926-a-946', 'Ordem dos processos no tribunal (arts. 926 a 946)', true),
  ('processo-civil', 35, 'cpc-top-incidente-de-assuncao-de-competencia-art-947', 'Incidente de assunção de competência (art. 947)', true),
  ('processo-civil', 36, 'cpc-top-incidente-de-arguicao-de-inconstitucionalidade-arts-948-a-950', 'Incidente de arguição de inconstitucionalidade (arts. 948 a 950)', true),
  ('processo-civil', 37, 'cpc-top-conflito-de-competencia-arts-951-a-959', 'Conflito de competência (arts. 951 a 959)', true),
  ('processo-civil', 38, 'cpc-top-homologacao-de-decisao-estrangeira-e-concessao-do-exequatur-a-carta-roga', 'Homologação de decisão estrangeira e concessão do exequatur à carta rogatória (arts. 960 a 965)', true),
  ('processo-civil', 39, 'cpc-top-acao-rescisoria-arts-966-a-975', 'Ação rescisória (arts. 966 a 975)', true),
  ('processo-civil', 40, 'cpc-top-incidente-de-resolucao-de-demandas-repetitivas-arts-976-a-987', 'Incidente de resolução de demandas repetitivas (arts. 976 a 987)', true),
  ('processo-civil', 41, 'cpc-top-reclamacao-arts-988-a-993', 'Reclamação (arts. 988 a 993)', true),
  ('processo-civil', 42, 'cpc-top-recursos-disposicoes-gerais-arts-994-a-1-008', 'Recursos: disposições gerais (arts. 994 a 1.008)', true),
  ('processo-civil', 43, 'cpc-top-apelacao-arts-1-009-a-1-014', 'Apelação (arts. 1.009 a 1.014)', true),
  ('processo-civil', 44, 'cpc-top-agravo-de-instrumento-arts-1-015-a-1-020', 'Agravo de instrumento (arts. 1.015 a 1.020)', true),
  ('processo-civil', 45, 'cpc-top-agravo-interno-art-1-021', 'Agravo interno (art. 1.021)', true),
  ('processo-civil', 46, 'cpc-top-embargos-de-declaracao-arts-1-022-a-1-026', 'Embargos de declaração (arts. 1.022 a 1.026)', true),
  ('processo-civil', 47, 'cpc-top-recursos-para-o-stf-e-stj-arts-1-027-a-1-044', 'Recursos para o STF e STJ (arts. 1.027 a 1.044)', true),
  ('processo-civil', 48, 'cpc-top-decreto-lei-n-3-365-desapropriacao', 'Decreto-Lei nº 3.365 - Desapropriação', true),
  ('processo-civil', 49, 'cpc-top-lei-n-4-717-acao-popular', 'Lei nº 4.717 - Ação Popular', true),
  ('processo-civil', 50, 'cpc-top-lei-n-6-830-cobranca-judicial-da-divida-ativa-lei-de-execucao-fiscal', 'Lei nº 6.830 - Cobrança judicial da Dívida Ativa (Lei de Execução Fiscal)', true),
  ('processo-civil', 51, 'cpc-top-lei-n-7-347-acao-civil-publica', 'Lei nº 7.347 - Ação Civil Pública', true),
  ('processo-civil', 52, 'cpc-top-lei-n-8-437-medidas-cautelares-contra-atos-do-poder-publico', 'Lei nº 8.437 - Medidas cautelares contra atos do Poder Público', true),
  ('processo-civil', 53, 'cpc-top-lei-n-9-099-juizados-especiais-civeis', 'Lei nº 9.099 - Juizados Especiais Cíveis', true),
  ('processo-civil', 54, 'cpc-top-lei-n-9-507-habeas-data', 'Lei nº 9.507 - Habeas Data', true),
  ('processo-civil', 55, 'cpc-top-lei-n-9-868-acao-direta-de-inconstitucionalidade-adi-e-adc', 'Lei nº 9.868 - Ação Direta de Inconstitucionalidade (ADI) e Ação Declaratória de Constitucionalidade (ADC)', true),
  ('processo-civil', 56, 'cpc-top-lei-n-9-882-arguicao-de-descumprimento-de-preceito-fundamental-adpf', 'Lei nº 9.882 - Arguição de Descumprimento de Preceito Fundamental (ADPF)', true),
  ('processo-civil', 57, 'cpc-top-lei-n-10-259-juizados-especiais-federais', 'Lei nº 10.259 - Juizados Especiais Federais', true),
  ('processo-civil', 58, 'cpc-top-lei-n-11-419-informatizacao-do-processo-judicial', 'Lei nº 11.419 - Informatização do processo judicial', true),
  ('processo-civil', 59, 'cpc-top-lei-n-12-016-mandado-de-seguranca', 'Lei nº 12.016 - Mandado de Segurança', true),
  ('processo-civil', 60, 'cpc-top-lei-n-12-153-juizados-especiais-da-fazenda-publica', 'Lei nº 12.153 - Juizados Especiais da Fazenda Pública', true),
  ('processo-civil', 61, 'cpc-top-lei-n-13-140-mediacao', 'Lei nº 13.140 - Mediação', true),
  ('processo-civil', 62, 'cpc-top-lei-n-13-300-mandado-de-injuncao', 'Lei nº 13.300 - Mandado de Injunção', true);

CREATE TEMP TABLE civil_taxonomy_plan ON COMMIT DROP AS
SELECT s.*, root.id AS subject_id, topic.id AS existing_id,
  topic.parent_id AS previous_parent_id, topic.level AS previous_level
FROM civil_taxonomy_spec s
LEFT JOIN public.taxonomy_nodes root
  ON root.slug = s.subject_slug AND root.parent_id IS NULL AND root.level = 1 AND root.is_active
LEFT JOIN public.taxonomy_nodes topic ON topic.slug = s.topic_slug;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM civil_taxonomy_plan
    WHERE subject_id IS NULL OR was_present <> (existing_id IS NOT NULL)
      OR (was_present AND (previous_parent_id IS DISTINCT FROM subject_id OR previous_level <> 2))
  ) OR EXISTS (
    SELECT 1 FROM public.taxonomy_nodes n
    WHERE n.parent_id IN (SELECT subject_id FROM civil_taxonomy_plan)
      AND NOT EXISTS (SELECT 1 FROM civil_taxonomy_plan p WHERE p.existing_id = n.id)
  ) OR EXISTS (
    SELECT 1 FROM public.taxonomy_nodes n JOIN civil_taxonomy_plan p ON p.existing_id = n.parent_id
  ) THEN
    RAISE EXCEPTION 'O inventário das duas matérias mudou desde a inspeção';
  END IF;
END $$;

INSERT INTO papiragram_private.portuguese_taxonomy_history (source_table, user_id, row_data)
SELECT 'taxonomy_nodes', NULL, to_jsonb(n) ||
  jsonb_build_object('_migration', 'reorganize_civil_and_civil_procedure_taxonomies')
FROM public.taxonomy_nodes n JOIN civil_taxonomy_plan p ON p.existing_id = n.id;

UPDATE public.taxonomy_nodes n
SET name = p.topic_name, sort_order = p.topic_order, is_active = true
FROM civil_taxonomy_plan p WHERE n.id = p.existing_id;

INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, sort_order)
SELECT subject_id, 2, topic_name, topic_slug, topic_order
FROM civil_taxonomy_plan WHERE NOT was_present
ORDER BY subject_slug, topic_order;

-- Os assuntos antigos reuniam matérias distintas. As assinaturas identificam os cards
-- revisados pelo conteúdo sem depender de UUIDs gerados no ambiente.
CREATE TEMP TABLE civil_card_spec (
  source_slug text NOT NULL,
  content_fingerprint text NOT NULL,
  target_slug text NOT NULL,
  PRIMARY KEY (source_slug, content_fingerprint)
) ON COMMIT DROP;

INSERT INTO civil_card_spec VALUES
  ('civ-direitos-reais', '099f876a5031d13c6b83ce789193171c', 'civ-direitos-reais'),
  ('civ-direitos-reais', 'fdfe6d8714eee430711f16bf2e166549', 'civ-direitos-reais'),
  ('civ-direitos-reais', '240e7f54cb6cf91e6c699057d290245f', 'civ-top-posse'),
  ('civ-direitos-reais', '4daa46c192e1bbc443cc0fb399039f7a', 'civ-direitos-reais'),
  ('civ-direitos-reais', 'af66e68bad99850f90291747264f5340', 'civ-top-posse'),
  ('civ-direitos-reais', '72a9cf4731a870b0ac409cf6c8d94f7a', 'civ-direitos-reais'),
  ('civ-direitos-reais', 'f1031c75dde87bd14ef5f267d728cd1f', 'civ-top-posse'),
  ('civ-direitos-reais', 'dfff2991dc55b411029bd381d3f26bb2', 'civ-top-posse'),
  ('civ-direitos-reais', '9d52d38778d7b6c339eb283040aff213', 'civ-top-posse'),
  ('civ-domicilio-e-bens', '53ed9ee52fe96572205bcfc6c22f2688', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '2d1998f17f810bb2d286de027664f08e', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '8a1de8dbda7d793047793ddf0624692d', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'e608ba25488661fdc3a684389009a98e', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', 'e2d183df19cc4b6ccaef38cd802122aa', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', 'c4d06bdc0ad958cda1700c060fc6c92e', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'e9fbaccafbae19cc49a4476364bf2030', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'bbd71b360b279eb2bf798e78a7e4b0d3', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '112af044e7cb727a659ebea9c59b705d', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'e045ba82544a9372e0db8ee2f6f7f345', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '8008717006ae2ccf319c3568b2410041', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'd331fd3b4e87e6e2cc61b5b3bf0d15d3', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'bc008910927961dd752dfd8121f16123', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '31518b0fc685a6815e05187ae8baee12', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '4790236426bff042590cf9be3e78809d', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', 'd799ef8a2c0373c8f2bcd3fd8460d438', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '91571495162a26389589ce219d042807', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'f8d80013ca742ee7d89cdba93cdd3ecd', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '3e504374fe227c94d0dc6e2f4fb00c33', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', 'f2f9c5abb1df0ee52797aef0c1bc6b86', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '45041e82aa531f01c6457a2d5331e92a', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '9014c30eae39df76dcf04bec6bf14a04', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '6f71ca365fa9c2b4b1b898dc2ef309d4', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '3ea48403697006bf4868489149ef2827', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '0e4c781437ad2dec0a0d1ce32e7e98e1', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '12148c63be2a262536228b337f8d1e6e', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '8a5ea22f03498cf30803fddaeb302a70', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '0a5e89a78f6043640e4501a315bc2baa', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '2e0a149a5ef9e16261d24c7a43b2d9dc', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'c06c4b26b4fcc26be4d490da26a92cac', 'civ-top-lei-n-8-009-impenhorabilidade-do-bem-de-familia'),
  ('civ-domicilio-e-bens', '915cfb8cb960b4e1a4c767c371bc720e', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '139511c43cb65ed3c96590b56b2c4f6b', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '4d476d67ea404f282d8d4f5d8e29e786', 'civ-top-lei-n-8-009-impenhorabilidade-do-bem-de-familia'),
  ('civ-domicilio-e-bens', '7657d01af4e0710c162a8cf99cf2d71b', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'a117424419adfd9eb2eb5f8764060c04', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', 'ad59da811cc193271899067652d5f979', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '101077de445e62fcced5041ab11a4923', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '2a989dc655a88a00fb976307fea44b7e', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '2c998056da685f2743077bee554cd9e8', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'c3bc8f99f42bd5e3a27393b78852e28d', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '26cda27b5ff714e414ee08d8844bc269', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', 'e57b64d639eff6b6457e0110782ed1ca', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '2ac73c84c3135f0d618ea2080b2e6407', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '6db3d0a2bd11bce9ca833a9290562892', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '8768b9510d979a2cc01e18bf3fb66ea0', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '67e7f2910051074109b12dcedacbaf2b', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '967be8edbca9b283a836f7887bd9310d', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '3e5bf5cb3098ab302e4de7944f4a1a92', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'bcc23329cf9220cfa5d71a0acfd2fd34', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '6c40e0192014da95c67dc8fa2b2737f0', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '296a018ecc21731f711ec4af45ca3658', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '63808514262f9421d70f82c7cc3e39f9', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '37421e0371086af978fab1b8405cd7a2', 'civ-top-bens'),
  ('civ-domicilio-e-bens', '18cddf8c7603aec4cfcf9a6fb62a2555', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '870407f9eef2d0a9b15451ff9b4f99fd', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '5add061f2fd1a64a6c81107e804a93f1', 'civ-domicilio-e-bens'),
  ('civ-domicilio-e-bens', '35fc4237af1cc599043fd9545f612d3c', 'civ-top-bens'),
  ('civ-domicilio-e-bens', 'b22f1b909762e8c136e93bd17f96e186', 'cpc-top-competencia-arts-42-a-69'),
  ('civ-domicilio-e-bens', 'f6147c747fa8137c5461285c16137b1f', 'civ-domicilio-e-bens');

CREATE TEMP TABLE civil_card_plan ON COMMIT DROP AS
SELECT s.*, f.id, src.id AS source_id, dst.id AS target_id,
  dst.parent_id AS target_discipline_id, f.dossier_id
FROM civil_card_spec s
JOIN public.taxonomy_nodes src ON src.slug = s.source_slug
JOIN public.taxonomy_nodes dst ON dst.slug = s.target_slug
LEFT JOIN public.feed_cards f
  ON f.primary_node_id = src.id AND md5(f.content_payload::text) = s.content_fingerprint;

DO $$
BEGIN
  IF (SELECT count(*) FROM civil_card_plan) <> (SELECT count(*) FROM civil_card_spec)
    OR EXISTS (SELECT 1 FROM civil_card_plan WHERE id IS NULL)
    OR EXISTS (
      SELECT 1 FROM public.feed_cards f
      WHERE f.primary_node_id IN (SELECT source_id FROM civil_card_plan)
        AND NOT EXISTS (SELECT 1 FROM civil_card_plan p WHERE p.id = f.id)
    ) OR EXISTS (
      SELECT 1 FROM civil_card_plan p WHERE p.source_id <> p.target_id AND (
        p.dossier_id IS NOT NULL OR EXISTS (
          SELECT 1 FROM public.user_card_interactions i WHERE i.card_id = p.id
        )
      )
    ) THEN
    RAISE EXCEPTION 'Os cards revisados ou seus vínculos mudaram desde a inspeção';
  END IF;
END $$;

INSERT INTO papiragram_private.portuguese_taxonomy_history (source_table, user_id, row_data)
SELECT 'feed_cards', NULL, jsonb_build_object(
  '_migration', 'reorganize_civil_and_civil_procedure_taxonomies',
  'id', f.id, 'primary_node_id', f.primary_node_id, 'discipline_id', f.discipline_id,
  'secondary_node_ids', f.secondary_node_ids, 'updated_at', f.updated_at
)
FROM public.feed_cards f JOIN civil_card_plan p ON p.id = f.id
WHERE p.source_id <> p.target_id;

CREATE TEMP TABLE civil_data_baseline ON COMMIT DROP AS
SELECT
  (SELECT count(*) FROM public.feed_cards) AS cards,
  (SELECT count(*) FROM public.user_card_interactions) AS interactions,
  (SELECT md5(string_agg(md5(
     ((to_jsonb(f) - 'updated_at') ||
      CASE WHEN p.id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object(
        'primary_node_id', p.target_id, 'discipline_id', p.target_discipline_id
      ) END)::text
   ), '' ORDER BY f.id))
   FROM public.feed_cards f LEFT JOIN civil_card_plan p ON p.id = f.id AND p.source_id <> p.target_id
  ) AS expected_cards_fingerprint,
  (SELECT md5(string_agg(md5(to_jsonb(i)::text), '' ORDER BY i.id))
   FROM public.user_card_interactions i) AS interactions_fingerprint;

UPDATE public.feed_cards f
SET primary_node_id = p.target_id, discipline_id = p.target_discipline_id
FROM civil_card_plan p WHERE p.id = f.id AND p.source_id <> p.target_id;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM civil_taxonomy_plan p LEFT JOIN public.taxonomy_nodes n ON n.slug = p.topic_slug
    WHERE n.id IS NULL OR n.parent_id IS DISTINCT FROM p.subject_id OR n.level <> 2
      OR n.sort_order <> p.topic_order OR n.name <> p.topic_name OR NOT n.is_active
      OR (p.was_present AND n.id <> p.existing_id)
  ) OR EXISTS (
    SELECT 1 FROM civil_taxonomy_plan p
    GROUP BY p.subject_id
    HAVING count(*) <> (SELECT count(*) FROM public.taxonomy_nodes n
      WHERE n.parent_id = p.subject_id AND n.is_active)
  ) OR EXISTS (
    SELECT 1 FROM public.feed_cards f LEFT JOIN public.taxonomy_nodes n ON n.id = f.primary_node_id
    WHERE f.primary_node_id IS NOT NULL AND n.id IS NULL
  ) THEN
    RAISE EXCEPTION 'Falha na validação da taxonomia ou dos cards órfãos';
  END IF;

  IF EXISTS (
    SELECT 1 FROM civil_data_baseline b
    WHERE b.cards <> (SELECT count(*) FROM public.feed_cards)
      OR b.interactions <> (SELECT count(*) FROM public.user_card_interactions)
      OR b.expected_cards_fingerprint IS DISTINCT FROM (
        SELECT md5(string_agg(md5((to_jsonb(f) - 'updated_at')::text), '' ORDER BY f.id))
        FROM public.feed_cards f
      ) OR b.interactions_fingerprint IS DISTINCT FROM (
        SELECT md5(string_agg(md5(to_jsonb(i)::text), '' ORDER BY i.id))
        FROM public.user_card_interactions i
      )
  ) THEN
    RAISE EXCEPTION 'Houve perda ou alteração inesperada de cards ou interações';
  END IF;
END $$;
