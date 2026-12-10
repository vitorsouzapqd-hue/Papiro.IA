-- Cadastro das 11 materias faltantes (level = 1) e seus assuntos folha essenciais (level = 2)
-- Migration idempotente: preserva todos os nos existentes via ON CONFLICT (slug) DO NOTHING

INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
VALUES
  (NULL, 1, 'Direito Civil', 'direito-civil', '@direitocivil', NULL, 11, true),
  (NULL, 1, 'Direito do Trabalho', 'direito-do-trabalho', '@direitodotrabalho', NULL, 12, true),
  (NULL, 1, 'Direito Processual do Trabalho', 'processo-do-trabalho', '@processodotrabalho', NULL, 13, true),
  (NULL, 1, 'Informática', 'informatica', '@informatica', NULL, 14, true),
  (NULL, 1, 'Direitos Humanos', 'direitos-humanos', '@direitoshumanos', NULL, 15, true),
  (NULL, 1, 'Direitos das Pessoas com Deficiência', 'direitos-pcd', '@direitospcd', NULL, 16, true),
  (NULL, 1, 'Orçamento Público', 'orcamento-publico', '@orcamentopublico', NULL, 17, true),
  (NULL, 1, 'Direito Previdenciário', 'direito-previdenciario', '@direitoprevidenciario', NULL, 18, true),
  (NULL, 1, 'Direito Ambiental e Sustentabilidade', 'direito-ambiental', '@direitoambiental', NULL, 19, true),
  (NULL, 1, 'Redação Imbatível', 'redacao', '@redacao', NULL, 20, true),
  (NULL, 1, 'Legislação Interna (TRT)', 'legislacao-interna-trt', '@legislacaotrt', NULL, 21, true)
ON CONFLICT (slug) DO NOTHING;

-- 1. Direito Civil (12 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Lei de Introdução às Normas do Direito Brasileiro (LINDB)', 'civ-lindb', 1),
    ('Pessoas Naturais e Direitos da Personalidade', 'civ-pessoas-naturais', 2),
    ('Pessoas Jurídicas e Desconsideração da Personalidade', 'civ-pessoas-juridicas', 3),
    ('Domicílio e Bens', 'civ-domicilio-e-bens', 4),
    ('Fatos, Atos e Negócios Jurídicos', 'civ-negocios-juridicos', 5),
    ('Prescrição e Decadência', 'civ-prescricao-decadencia', 6),
    ('Direito das Obrigações', 'civ-obrigacoes', 7),
    ('Teoria Geral dos Contratos e Contratos em Espécie', 'civ-contratos', 8),
    ('Responsabilidade Civil', 'civ-responsabilidade-civil', 9),
    ('Posse, Propriedade e Direitos Reais', 'civ-direitos-reais', 10),
    ('Direito de Família', 'civ-familia', 11),
    ('Direito das Sucessões', 'civ-sucessoes', 12)
) AS v(name, slug, sort_order)
WHERE p.slug = 'direito-civil'
ON CONFLICT (slug) DO NOTHING;

-- 2. Direito do Trabalho (11 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Princípios e Fontes do Direito do Trabalho', 'trab-principios-fontes', 1),
    ('Relação de Trabalho e Relação de Emprego', 'trab-relacao-emprego', 2),
    ('Sujeitos da Relação de Emprego e Terceirização', 'trab-sujeitos-terceirizacao', 3),
    ('Contrato Individual de Trabalho', 'trab-contrato-individual', 4),
    ('Alteração, Suspensão e Interrupção do Contrato', 'trab-alteracao-suspensao-interrupcao', 5),
    ('Duração do Trabalho, Jornada e Repousos', 'trab-jornada-repousos', 6),
    ('Férias Individuais e Coletivas', 'trab-ferias', 7),
    ('Remuneração, Salário e Equiparação Salarial', 'trab-remuneracao-salario', 8),
    ('Aviso Prévio e Extinção do Contrato de Trabalho', 'trab-extincao-contrato', 9),
    ('Estabilidade, Garantia de Emprego e FGTS', 'trab-estabilidade-fgts', 10),
    ('Direito Coletivo do Trabalho e Organização Sindical', 'trab-direito-coletivo', 11)
) AS v(name, slug, sort_order)
WHERE p.slug = 'direito-do-trabalho'
ON CONFLICT (slug) DO NOTHING;

-- 3. Direito Processual do Trabalho (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Organização e Estrutura da Justiça do Trabalho', 'pt-organizacao-jt', 1),
    ('Competência da Justiça do Trabalho', 'pt-competencia', 2),
    ('Atos, Termos, Prazos Processuais e Nulidades', 'pt-atos-prazos-nulidades', 3),
    ('Partes, Procuradores, Jus Postulandi e Honorários', 'pt-partes-procuradores', 4),
    ('Dissídios Individuais, Petição Inicial e Audiência', 'pt-dissidios-audiencia', 5),
    ('Provas no Processo do Trabalho', 'pt-provas', 6),
    ('Sentença e Coisa Julgada Trabalhista', 'pt-sentenca-coisa-julgada', 7),
    ('Recursos Trabalhistas', 'pt-recursos', 8),
    ('Liquidação e Execução Trabalhista', 'pt-liquidacao-execucao', 9),
    ('Rito Sumaríssimo e Procedimentos Especiais', 'pt-sumarissimo-especiais', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'processo-do-trabalho'
ON CONFLICT (slug) DO NOTHING;

-- 4. Informática (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Sistemas Operacionais (Windows e Linux)', 'inf-sistemas-operacionais', 1),
    ('Editores de Texto (Microsoft Word e LibreOffice Writer)', 'inf-editores-texto', 2),
    ('Planilhas Eletrônicas (Excel e Calc)', 'inf-planilhas-eletronicas', 3),
    ('Apresentações (PowerPoint e Impress)', 'inf-apresentacoes', 4),
    ('Redes de Computadores e Internet', 'inf-redes-internet', 5),
    ('Navegadores, Ferramentas de Busca e Correio Eletrônico', 'inf-navegadores-email', 6),
    ('Segurança da Informação, Malware e Criptografia', 'inf-seguranca-informacao', 7),
    ('Backup, Armazenamento e Autenticação', 'inf-backup-autenticacao', 8),
    ('Computação em Nuvem (Cloud Computing)', 'inf-computacao-nuvem', 9),
    ('Banco de Dados e Noções de Inteligência Artificial', 'inf-banco-dados-ia', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'informatica'
ON CONFLICT (slug) DO NOTHING;

-- 5. Direitos Humanos (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Teoria Geral, Características e Gerações dos Direitos Humanos', 'dh-teoria-geral', 1),
    ('Declaração Universal dos Direitos Humanos (DUDH 1948)', 'dh-dudh-1948', 2),
    ('Pacto Internacional dos Direitos Civis e Políticos (PIDCP)', 'dh-pidcp', 3),
    ('Pacto Internacional dos Direitos Econômicos, Sociais e Culturais (PIDESC)', 'dh-pidesc', 4),
    ('Convenção Americana sobre Direitos Humanos (Pacto de San José)', 'dh-pacto-san-jose', 5),
    ('Sistema Global de Proteção (ONU)', 'dh-sistema-global', 6),
    ('Sistema Interamericano de Proteção (Comissão e Corte IDH)', 'dh-sistema-interamericano', 7),
    ('Incorporação e Hierarquia dos Tratados Internacionais no Brasil', 'dh-incorporacao-tratados', 8),
    ('Programa Nacional de Direitos Humanos (PNDH-3)', 'dh-pndh-3', 9),
    ('Regras de Mandela e Direitos das Pessoas Privadas de Liberdade', 'dh-regras-de-mandela', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'direitos-humanos'
ON CONFLICT (slug) DO NOTHING;

-- 6. Direitos das Pessoas com Deficiência (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Estatuto da Pessoa com Deficiência: Disposições Gerais e Igualdade', 'pcd-disposicoes-gerais', 1),
    ('Convenção sobre os Direitos das Pessoas com Deficiência (Decreto 6.949/2009)', 'pcd-convencao-onu', 2),
    ('Direitos Fundamentais da PCD: Saúde, Educação e Moradia', 'pcd-saude-educacao-moradia', 3),
    ('Direito ao Trabalho, Habilitação e Reabilitação Profissional', 'pcd-trabalho-habilitacao', 4),
    ('Acessibilidade, Desenho Universal e Tecnologia Assistiva', 'pcd-acessibilidade-tecnologia', 5),
    ('Barreiras Arquitetônicas, Comunicacionais e Atitudinais', 'pcd-barreiras', 6),
    ('Capacidade Civil, Curatela e Tomada de Decisão Apoiada', 'pcd-capacidade-civil', 7),
    ('Atendimento Prioritário e Transporte', 'pcd-atendimento-prioritario', 8),
    ('Acesso à Justiça e Tecnologia Assistiva Processual', 'pcd-acesso-justica', 9),
    ('Crimes e Infrações Administrativas contra a Pessoa com Deficiência', 'pcd-crimes-infracoes', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'direitos-pcd'
ON CONFLICT (slug) DO NOTHING;

-- 7. Orçamento Público (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Orçamento Público: Conceito, Espécies e Evolução', 'afo-conceito-especies', 1),
    ('Princípios Orçamentários', 'afo-principios-orcamentarios', 2),
    ('Instrumentos de Planejamento: PPA, LDO e LOA', 'afo-ppa-ldo-loa', 3),
    ('Ciclo Orçamentário e Processo Legislativo Orçamentário', 'afo-ciclo-orcamentario', 4),
    ('Créditos Adicionais (Suplementares, Especiais e Extraordinários)', 'afo-creditos-adicionais', 5),
    ('Receita Pública: Conceito, Classificações e Estágios', 'afo-receita-publica', 6),
    ('Despesa Pública: Conceito, Classificações e Estágios', 'afo-despesa-publica', 7),
    ('Restos a Pagar e Despesas de Exercícios Anteriores (DEA)', 'afo-rap-dea', 8),
    ('Lei de Responsabilidade Fiscal (LC 101/2000): Planejamento e Renúncia', 'afo-lrf-planejamento', 9),
    ('LRF: Despesa com Pessoal, Dívida Pública e Transparência', 'afo-lrf-pessoal-divida', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'orcamento-publico'
ON CONFLICT (slug) DO NOTHING;

-- 8. Direito Previdenciário (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Seguridade Social: Conceito, Princípios e Organização', 'prev-seguridade-principios', 1),
    ('Legislação Previdenciária: Aplicação, Interpretação e Fontes', 'prev-legislacao-fontes', 2),
    ('Regime Geral de Previdência Social (RGPS) e Segurados', 'prev-rgps-segurados', 3),
    ('Dependentes e Filiação Previdenciária', 'prev-dependentes-filiacao', 4),
    ('Manutenção e Perda da Qualidade de Segurado (Período de Graça)', 'prev-qualidade-segurado', 5),
    ('Custeio da Seguridade Social e Contribuições Previdenciárias', 'prev-custeio-contribuicoes', 6),
    ('Salário de Contribuição e Salário de Benefício', 'prev-salario-contribuicao-beneficio', 7),
    ('Carência, Aposentadorias e Regras Pós-EC 103/2019', 'prev-carencia-aposentadorias', 8),
    ('Benefícios por Incapacidade, Pensão por Morte e Auxílios', 'prev-beneficios-risco', 9),
    ('Benefício de Prestação Continuada (BPC/LOAS) e Acumulação', 'prev-bpc-acumulacao', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'direito-previdenciario'
ON CONFLICT (slug) DO NOTHING;

-- 9. Direito Ambiental e Sustentabilidade (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Meio Ambiente na Constituição Federal (Art. 225) e Princípios', 'amb-constituicao-principios', 1),
    ('Competências Constitucionais em Matéria Ambiental (LC 140/2011)', 'amb-competencias', 2),
    ('Política Nacional do Meio Ambiente (Lei 6.938/1981) e SISNAMA', 'amb-pnma-sisnama', 3),
    ('Licenciamento Ambiental e Estudos de Impacto (EIA/RIMA)', 'amb-licenciamento-eia', 4),
    ('Sistema Nacional de Unidades de Conservação (SNUC - Lei 9.985/2000)', 'amb-snuc', 5),
    ('Código Florestal (Lei 12.651/2012): APP e Reserva Legal', 'amb-codigo-florestal', 6),
    ('Responsabilidade Civil, Administrativa e Penal Ambiental', 'amb-responsabilidade', 7),
    ('Crimes Ambientais (Lei 9.605/1998)', 'amb-crimes-ambientais', 8),
    ('Política Nacional de Resíduos Sólidos e Recursos Hídricos', 'amb-residuos-agua', 9),
    ('Sustentabilidade, Agenda 2030 e Logística Sustentável (Res. CNJ 400)', 'amb-sustentabilidade-cnj', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'direito-ambiental'
ON CONFLICT (slug) DO NOTHING;

-- 10. Redação Imbatível (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Estrutura da Dissertação Argumentativa e Expositiva', 'red-estrutura-dissertacao', 1),
    ('Leitura de Proposta, Recorte Temático e Fuga ao Tema', 'red-recorte-tematico', 2),
    ('Tese, Projeto de Texto e Planejamento de Parágrafos', 'red-tese-projeto-texto', 3),
    ('Introdução Estratégica e Contextualização', 'red-introducao', 4),
    ('Desenvolvimento Argumentativo e Tópico Frasal', 'red-desenvolvimento', 5),
    ('Repertório Sociocultural, Dados e Fundamentação Jurídica', 'red-repertorio', 6),
    ('Coesão Referencial, Sequencial e Conectivos', 'red-coesao-conectivos', 7),
    ('Coerência, Progressão Temática e Informatividade', 'red-coerencia-progressao', 8),
    ('Conclusão, Síntese e Proposta de Intervenção', 'red-conclusao', 9),
    ('Estudo de Caso e Questões Discursivas Técnicas (Cebraspe e FGV)', 'red-discursiva-tecnica', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'redacao'
ON CONFLICT (slug) DO NOTHING;

-- 11. Legislação Interna (TRT) (10 assuntos folha)
INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, handle, avatar_url, sort_order, is_active)
SELECT p.id, 2, v.name, v.slug, NULL, NULL, v.sort_order, true
FROM public.taxonomy_nodes p
CROSS JOIN (
  VALUES
    ('Regimento Interno TRT: Organização, Pleno, Turmas e Seções', 'trt-organizacao-orgaos', 1),
    ('Competência Originária e Recursal dos Órgãos do TRT', 'trt-competencia-orgaos', 2),
    ('Atribuições da Presidência, Vice-Presidência e Corregedoria', 'trt-presidencia-corregedoria', 3),
    ('Magistrados do Trabalho: Ingresso, Promoção, Férias e Afastamentos', 'trt-magistrados', 4),
    ('Ordem dos Serviços no Tribunal: Distribuição e Pauta', 'trt-ordem-servicos', 5),
    ('Sessões de Julgamento, Sustentação Oral e Quórum', 'trt-sessoes-julgamento', 6),
    ('Uniformização de Jurisprudência, IRDR e IAC no TRT', 'trt-jurisprudencia-irdr', 7),
    ('Processo Administrativo Disciplinar e Sindicância Interna', 'trt-pad-sindicancia', 8),
    ('Regulamento Geral e Estrutura Administrativa (TRT-4 e TRT-8)', 'trt-regulamento-geral', 9),
    ('Código de Ética e Normas de Conduta dos Servidores do TRT', 'trt-codigo-etica', 10)
) AS v(name, slug, sort_order)
WHERE p.slug = 'legislacao-interna-trt'
ON CONFLICT (slug) DO NOTHING;
