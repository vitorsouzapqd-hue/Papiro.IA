-- Reorganiza quatro matérias existentes e mantém os UUIDs dos tópicos correspondentes.
SET LOCAL lock_timeout = '5s';

LOCK TABLE public.taxonomy_nodes, public.feed_cards, public.user_card_interactions,
  public.papiragram_topic_progress, public.papiragram_topic_day, public.user_node_fsrs,
  public.exam_template_nodes, public.user_active_nodes, public.editorial_mrp_targets,
  public.editorial_dossiers IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE taxonomy_batch_spec (
  subject_slug text NOT NULL,
  topic_order integer NOT NULL,
  topic_slug text NOT NULL UNIQUE,
  topic_name text NOT NULL,
  previous_parent_slug text,
  PRIMARY KEY (subject_slug, topic_order)
) ON COMMIT DROP;

INSERT INTO taxonomy_batch_spec VALUES
  ('direito-constitucional', 1, 'dc-top-conceito-de-constituicao', 'Conceito de Constituição', 'direito-constitucional'),
  ('direito-constitucional', 2, 'dc-top-poder-constituinte', 'Poder Constituinte', 'direito-constitucional'),
  ('direito-constitucional', 3, 'dc-top-classificacao-das-constituicoes', 'Classificação das Constituições', 'direito-constitucional'),
  ('direito-constitucional', 4, 'dc-top-eficacia-e-aplicabilidade-das-normas-constitucionais', 'Eficácia e aplicabilidade das normas constitucionais', 'direito-constitucional'),
  ('direito-constitucional', 5, 'dc-top-interpretacao-constitucional', 'Interpretação Constitucional', 'direito-constitucional'),
  ('direito-constitucional', 6, 'dc-top-principios-fundamentais-arts-1-a-4', 'Princípios fundamentais (arts. 1º a 4º)', 'direito-constitucional'),
  ('direito-constitucional', 7, 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5', 'Direitos e deveres individuais e coletivos (art. 5º)', 'direito-constitucional'),
  ('direito-constitucional', 8, 'dc-top-direitos-sociais-arts-6-a-11', 'Direitos sociais (arts. 6º a 11)', 'direito-constitucional'),
  ('direito-constitucional', 9, 'dc-top-nacionalidade-arts-12-e-13', 'Nacionalidade (arts. 12 e 13)', 'direito-constitucional'),
  ('direito-constitucional', 10, 'dc-top-direitos-politicos-arts-14-a-16', 'Direitos políticos (arts. 14 a 16)', 'direito-constitucional'),
  ('direito-constitucional', 11, 'dc-top-partidos-politicos-art-17', 'Partidos políticos (art. 17)', 'direito-constitucional'),
  ('direito-constitucional', 12, 'dc-top-uniao-estados-e-municipios-arts-18-a-31', 'União, Estados e Municípios (arts. 18 a 31)', 'direito-constitucional'),
  ('direito-constitucional', 13, 'dc-top-distrito-federal-e-territorios-arts-32-e-33', 'Distrito Federal e Territórios (arts. 32 e 33)', 'direito-constitucional'),
  ('direito-constitucional', 14, 'dc-top-intervencao-arts-34-a-36', 'Intervenção (arts. 34 a 36)', 'direito-constitucional'),
  ('direito-constitucional', 15, 'dc-top-administracao-publica-e-servidores-publicos-arts-37-a-41', 'Administração Pública e servidores públicos (arts. 37 a 41)', 'direito-constitucional'),
  ('direito-constitucional', 16, 'dc-top-militares-art-42', 'Militares (art. 42)', 'direito-constitucional'),
  ('direito-constitucional', 17, 'dc-top-congresso-nacional-camara-dos-deputados-e-senado-federal-arts-44-a-52', 'Congresso Nacional, Câmara dos Deputados e Senado Federal (arts. 44 a 52)', 'direito-constitucional'),
  ('direito-constitucional', 18, 'dc-top-deputados-e-senadores-arts-53-a-56', 'Deputados e Senadores (arts. 53 a 56)', 'direito-constitucional'),
  ('direito-constitucional', 19, 'dc-top-reunioes-art-57', 'Reuniões (art. 57)', 'direito-constitucional'),
  ('direito-constitucional', 20, 'dc-top-comissoes-art-58', 'Comissões (art. 58)', 'direito-constitucional'),
  ('direito-constitucional', 21, 'dc-top-processo-legislativo-arts-59-a-69', 'Processo legislativo (arts. 59 a 69)', 'direito-constitucional'),
  ('direito-constitucional', 22, 'dc-top-fiscalizacao-contabil-financeira-e-orcamentaria-arts-70-a-75', 'Fiscalização contábil, financeira e orçamentária (arts. 70 a 75)', 'direito-constitucional'),
  ('direito-constitucional', 23, 'dc-top-presidente-e-vice-presidente-atribuicoes-e-responsabilidades-arts-76-a-8', 'Presidente e Vice-Presidente: atribuições e responsabilidades (arts. 76 a 86)', 'direito-constitucional'),
  ('direito-constitucional', 24, 'dc-top-ministros-de-estado-e-conselhos-arts-87-a-91', 'Ministros de Estado e Conselhos (arts. 87 a 91)', 'direito-constitucional'),
  ('direito-constitucional', 25, 'dc-top-poder-judiciario-disposicoes-gerais-arts-92-a-100', 'Poder Judiciário: disposições gerais (arts. 92 a 100)', 'direito-constitucional'),
  ('direito-constitucional', 26, 'dc-top-supremo-tribunal-federal-stf-arts-101-a-103-a', 'Supremo Tribunal Federal - STF (arts. 101 a 103-A)', 'direito-constitucional'),
  ('direito-constitucional', 27, 'dc-top-conselho-nacional-de-justica-cnj-art-103-b', 'Conselho Nacional de Justiça - CNJ (art. 103-B)', 'direito-constitucional'),
  ('direito-constitucional', 28, 'dc-top-superior-tribunal-de-justica-stj-arts-104-e-105', 'Superior Tribunal de Justiça - STJ (arts. 104 e 105)', 'direito-constitucional'),
  ('direito-constitucional', 29, 'dc-top-justica-federal-arts-106-a-110', 'Justiça Federal (arts. 106 a 110)', 'direito-constitucional'),
  ('direito-constitucional', 30, 'dc-top-justica-do-trabalho-arts-111-a-117', 'Justiça do Trabalho (arts. 111 a 117)', 'direito-constitucional'),
  ('direito-constitucional', 31, 'dc-top-justica-eleitoral-arts-118-a-121', 'Justiça Eleitoral (arts. 118 a 121)', 'direito-constitucional'),
  ('direito-constitucional', 32, 'dc-top-justica-militar-arts-122-a-124', 'Justiça Militar (arts. 122 a 124)', 'direito-constitucional'),
  ('direito-constitucional', 33, 'dc-top-justica-estadual-arts-125-e-126', 'Justiça Estadual (arts. 125 e 126)', 'direito-constitucional'),
  ('direito-constitucional', 34, 'dc-top-funcoes-essenciais-a-justica-arts-127-a-135', 'Funções essenciais à Justiça (arts. 127 a 135)', 'direito-constitucional'),
  ('direito-constitucional', 35, 'dc-top-controle-de-constitucionalidade', 'Controle de constitucionalidade', 'direito-constitucional'),
  ('direito-constitucional', 36, 'dc-top-defesa-do-estado-e-das-instituicoes-democraticas-arts-136-a-144', 'Defesa do Estado e das instituições democráticas (arts. 136 a 144)', 'direito-constitucional'),
  ('direito-constitucional', 37, 'dc-top-sistema-tributario-nacional-arts-145-a-162', 'Sistema Tributário Nacional (arts. 145 a 162)', 'direito-constitucional'),
  ('direito-constitucional', 38, 'dc-top-financas-publicas-e-orcamentos-arts-163-a-169', 'Finanças Públicas e Orçamentos (arts. 163 a 169)', 'direito-constitucional'),
  ('direito-constitucional', 39, 'dc-top-principios-gerais-da-atividade-economica-arts-170-a-181', 'Princípios Gerais da Atividade Econômica (arts. 170 a 181)', 'direito-constitucional'),
  ('direito-constitucional', 40, 'dc-top-politica-urbana-agraria-e-fundiaria-arts-182-a-192', 'Política urbana, agrária e fundiária (arts. 182 a 192)', 'direito-constitucional'),
  ('direito-constitucional', 41, 'dc-top-seguridade-social-arts-193-a-195', 'Seguridade Social (arts. 193 a 195)', 'direito-constitucional'),
  ('direito-constitucional', 42, 'dc-top-saude-arts-196-a-200', 'Saúde (arts. 196 a 200)', 'direito-constitucional'),
  ('direito-constitucional', 43, 'dc-top-previdencia-social-arts-201-e-202', 'Previdência Social (arts. 201 e 202)', 'direito-constitucional'),
  ('direito-constitucional', 44, 'dc-top-assistencia-social-arts-203-e-204', 'Assistência Social (arts. 203 e 204)', 'direito-constitucional'),
  ('direito-constitucional', 45, 'dc-top-educacao-cultura-e-desporto-arts-205-a-217', 'Educação, cultura e desporto (arts. 205 a 217)', 'direito-constitucional'),
  ('direito-constitucional', 46, 'dc-top-ciencia-tecnologia-e-inovacao-arts-218-e-219', 'Ciência, tecnologia e inovação (arts. 218 e 219)', 'direito-constitucional'),
  ('direito-constitucional', 47, 'dc-top-comunicacao-social-arts-220-a-224', 'Comunicação social (arts. 220 a 224)', 'direito-constitucional'),
  ('direito-constitucional', 48, 'dc-top-meio-ambiente-art-225', 'Meio ambiente (art. 225)', 'direito-constitucional'),
  ('direito-constitucional', 49, 'dc-top-familia-crianca-adolescente-e-idoso-arts-226-a-230', 'Família, criança, adolescente e idoso (arts. 226 a 230)', 'direito-constitucional'),
  ('direito-constitucional', 50, 'dc-top-indios-arts-231-e-232', 'Índios (arts. 231 e 232)', 'direito-constitucional'),
  ('direito-administrativo', 1, 'da-top-conceitos-e-principios-explicitos-e-implicitos', 'Conceitos e princípios explícitos e implícitos', 'direito-administrativo'),
  ('direito-administrativo', 2, 'da-top-administracao-direta-e-indireta-orgaos-e-entidades-descentralizacao-e-de', 'Administração Direta e Indireta, órgãos e entidades, descentralização e desconcentração', 'direito-administrativo'),
  ('direito-administrativo', 3, 'da-top-agencias-reguladoras-e-agencias-executivas', 'Agências Reguladoras e Agências Executivas', 'direito-administrativo'),
  ('direito-administrativo', 4, 'da-top-consorcios-publicos-lei-n-11-107', 'Consórcios públicos (Lei nº 11.107)', 'direito-administrativo'),
  ('direito-administrativo', 5, 'da-top-decreto-n-6-017-regulamenta-a-lei-de-consorcios', 'Decreto nº 6.017 - Regulamenta a Lei de Consórcios', 'direito-administrativo'),
  ('direito-administrativo', 6, 'da-top-paraestatais', 'Paraestatais', 'direito-administrativo'),
  ('direito-administrativo', 7, 'da-top-lei-n-9-637-organizacoes-sociais', 'Lei nº 9.637 - Organizações Sociais', 'direito-administrativo'),
  ('direito-administrativo', 8, 'da-top-lei-n-9-790-organizacoes-da-sociedade-civil-de-interesse-publico', 'Lei nº 9.790 - Organizações da Sociedade Civil de Interesse Público', 'direito-administrativo'),
  ('direito-administrativo', 9, 'da-top-poderes-administrativos', 'Poderes administrativos', 'direito-administrativo'),
  ('direito-administrativo', 10, 'da-top-atos-administrativos-parte-1', 'Atos administrativos: conceito, requisitos e atributos', 'direito-administrativo'),
  ('direito-administrativo', 11, 'da-top-atos-administrativos-parte-2', 'Atos administrativos: classificação, espécies, extinção e convalidação', 'direito-administrativo'),
  ('direito-administrativo', 12, 'da-top-controle-da-administracao-publica', 'Controle da Administração Pública', 'direito-administrativo'),
  ('direito-administrativo', 13, 'da-top-controle-externo-e-procedimentos-de-tomada-de-contas', 'Controle externo e procedimentos de tomada de contas', 'direito-administrativo'),
  ('direito-administrativo', 14, 'da-top-responsabilidade-civil-do-estado', 'Responsabilidade civil do Estado', 'direito-administrativo'),
  ('direito-administrativo', 15, 'da-top-intervencao-do-estado-na-propriedade', 'Intervenção do Estado na propriedade', 'direito-administrativo'),
  ('direito-administrativo', 16, 'da-top-bens-publicos', 'Bens públicos', 'direito-administrativo'),
  ('direito-administrativo', 17, 'da-top-agentes-publicos', 'Agentes públicos', 'direito-administrativo'),
  ('direito-administrativo', 18, 'da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-1-a-39', 'Regime dos servidores públicos (Lei nº 8.112): provimento, vacância e movimentação (arts. 1º a 39)', 'direito-administrativo'),
  ('direito-administrativo', 19, 'da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-40-a-80', 'Regime dos servidores públicos (Lei nº 8.112): direitos, remuneração, vantagens e férias (arts. 40 a 80)', 'direito-administrativo'),
  ('direito-administrativo', 20, 'da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-81-a-115', 'Regime dos servidores públicos (Lei nº 8.112): licenças, afastamentos, concessões e direito de petição (arts. 81 a 115)', 'direito-administrativo'),
  ('direito-administrativo', 21, 'da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-116-a-142', 'Regime dos servidores públicos (Lei nº 8.112): regime disciplinar, deveres, proibições e penalidades (arts. 116 a 142)', 'direito-administrativo'),
  ('direito-administrativo', 22, 'da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-143-a-253', 'Regime dos servidores públicos (Lei nº 8.112): processo administrativo disciplinar (PAD) e seguridade social (arts. 143 a 253)', 'direito-administrativo'),
  ('direito-administrativo', 23, 'da-top-licitacoes-lei-n-14-133-arts-1-a-17', 'Licitações (Lei nº 14.133): âmbito de aplicação, princípios, agentes públicos e fases (arts. 1º a 17)', 'direito-administrativo'),
  ('direito-administrativo', 24, 'da-top-licitacoes-lei-n-14-133-arts-18-a-71', 'Licitações (Lei nº 14.133): fase preparatória, modalidades, critérios de julgamento e encerramento (arts. 18 a 71)', 'direito-administrativo'),
  ('direito-administrativo', 25, 'da-top-licitacoes-lei-n-14-133-arts-72-a-88', 'Licitações (Lei nº 14.133): contratação direta e procedimentos auxiliares (arts. 72 a 88)', 'direito-administrativo'),
  ('direito-administrativo', 26, 'da-top-contratos-administrativos-lei-n-14-133-arts-89-a-154', 'Contratos Administrativos (Lei nº 14.133): formalização, garantias, execução, alteração e extinção (arts. 89 a 154)', 'direito-administrativo'),
  ('direito-administrativo', 27, 'da-top-contratos-administrativos-lei-n-14-133-arts-155-a-194', 'Contratos Administrativos (Lei nº 14.133): infrações, sanções, impugnações, recursos e controle (arts. 155 a 194)', 'direito-administrativo'),
  ('direito-administrativo', 28, 'da-top-gestao-e-fiscalizacao-de-contratos-decreto-n-11-246', 'Gestão e fiscalização de contratos (Decreto nº 11.246)', 'direito-administrativo'),
  ('direito-administrativo', 29, 'da-top-sistema-de-registro-de-precos-decreto-n-11-462', 'Sistema de Registro de Preços (Decreto nº 11.462)', 'direito-administrativo'),
  ('direito-administrativo', 30, 'da-top-convenios-decreto-n-11-531', 'Convênios (Decreto nº 11.531)', 'direito-administrativo'),
  ('direito-administrativo', 31, 'da-top-credenciamento-decreto-n-11-878', 'Credenciamento (Decreto nº 11.878)', 'direito-administrativo'),
  ('direito-administrativo', 32, 'da-top-parcerias-com-as-organizacoes-da-sociedade-civil-lei-n-13-019', 'Parcerias com as organizações da sociedade civil (Lei nº 13.019)', 'direito-administrativo'),
  ('direito-administrativo', 33, 'da-top-prorrogacao-e-relicitacao-dos-contratos-de-parceria-lei-n-13-448', 'Prorrogação e relicitação dos contratos de parceria (Lei nº 13.448)', 'direito-administrativo'),
  ('direito-administrativo', 34, 'da-top-resolucao-cnj-n-347-politica-de-governanca-das-contratacoes', 'Resolução CNJ nº 347 - Política de Governança das Contratações', 'direito-administrativo'),
  ('direito-administrativo', 35, 'da-top-servicos-publicos-lei-n-8-987', 'Serviços públicos (Lei nº 8.987)', 'direito-administrativo'),
  ('direito-administrativo', 36, 'da-top-parcerias-publico-privadas-lei-n-11-079', 'Parcerias público-privadas (Lei nº 11.079)', 'direito-administrativo'),
  ('direito-administrativo', 37, 'da-top-direitos-dos-usuarios-de-servicos-publicos-lei-n-13-460', 'Direitos dos usuários de serviços públicos (Lei nº 13.460)', 'direito-administrativo'),
  ('direito-administrativo', 38, 'da-top-processo-administrativo-federal-lei-n-9-784', 'Processo administrativo federal (Lei nº 9.784)', 'direito-administrativo'),
  ('direito-administrativo', 39, 'da-top-improbidade-administrativa-lei-n-8-429', 'Improbidade administrativa (Lei nº 8.429)', 'direito-administrativo'),
  ('direito-administrativo', 40, 'da-top-decreto-lei-n-4-657-lei-de-introducao-as-normas-do-direito-brasileiro-li', 'Aplicação da LINDB no Direito Público (Decreto-Lei nº 4.657, arts. 20 a 30, e Decreto nº 9.830)', 'direito-administrativo'),
  ('direito-administrativo', 41, 'da-top-lei-n-11-416-plano-de-carreira-no-judiciario-federal', 'Lei nº 11.416 - Plano de Carreira no Judiciário Federal', 'direito-administrativo'),
  ('direito-administrativo', 42, 'da-top-lei-n-12-527-lei-de-acesso-a-informacao-lai', 'Lei nº 12.527 - Lei de Acesso à Informação (LAI)', 'direito-administrativo'),
  ('direito-administrativo', 43, 'da-top-lei-anticorrupcao-lei-n-12-846', 'Lei Anticorrupção (Lei nº 12.846)', 'direito-administrativo'),
  ('direito-administrativo', 44, 'da-top-lei-geral-de-protecao-de-dados-lgpd-lei-n-13-709', 'Lei Geral de Proteção de Dados - LGPD (Lei nº 13.709)', 'direito-administrativo'),
  ('direito-administrativo', 45, 'da-top-desburocratizacao-e-simplificacao-lei-n-13-726', 'Desburocratização e simplificação (Lei nº 13.726)', 'direito-administrativo'),
  ('direito-do-trabalho', 1, 'trab-principios-fontes', 'Conceito e fontes do direito do trabalho', 'direito-do-trabalho'),
  ('direito-do-trabalho', 2, 'trab-top-principios-do-direito-do-trabalho', 'Princípios do direito do trabalho', NULL),
  ('direito-do-trabalho', 3, 'trab-top-direitos-constitucionais-dos-trabalhadores', 'Direitos constitucionais dos trabalhadores', NULL),
  ('direito-do-trabalho', 4, 'trab-relacao-emprego', 'Relação de trabalho e relação de emprego', 'direito-do-trabalho'),
  ('direito-do-trabalho', 5, 'trab-sujeitos-terceirizacao', 'Empregador, grupo econômico, sucessão, sócio retirante e terceirização', 'direito-do-trabalho'),
  ('direito-do-trabalho', 6, 'trab-top-identificacao-profissional-e-carteira-de-trabalho-ctps', 'Identificação profissional e Carteira de Trabalho (CTPS)', NULL),
  ('direito-do-trabalho', 7, 'trab-contrato-individual', 'Contrato de trabalho (características, prazo determinado e trabalho intermitente)', 'direito-do-trabalho'),
  ('direito-do-trabalho', 8, 'trab-alteracao-suspensao-interrupcao', 'Alteração do contrato', 'direito-do-trabalho'),
  ('direito-do-trabalho', 9, 'trab-top-suspensao-e-interrupcao-do-contrato', 'Suspensão e interrupção do contrato', NULL),
  ('direito-do-trabalho', 10, 'trab-top-formas-de-extincao-e-verbas-rescisorias', 'Formas de extinção e verbas rescisórias', NULL),
  ('direito-do-trabalho', 11, 'trab-extincao-contrato', 'Aviso prévio', 'direito-do-trabalho'),
  ('direito-do-trabalho', 12, 'trab-top-estabilidade-da-gestante', 'Estabilidade da gestante', NULL),
  ('direito-do-trabalho', 13, 'trab-estabilidade-fgts', 'CIPA e outros casos de estabilidade', 'direito-do-trabalho'),
  ('direito-do-trabalho', 14, 'trab-jornada-repousos', 'Jornada e horas extras', 'direito-do-trabalho'),
  ('direito-do-trabalho', 15, 'trab-top-intervalos-e-trabalho-noturno', 'Intervalos e trabalho noturno', NULL),
  ('direito-do-trabalho', 16, 'trab-top-teletrabalho', 'Teletrabalho', NULL),
  ('direito-do-trabalho', 17, 'trab-top-disposicoes-especiais-profissoes-regulamentadas', 'Disposições especiais (profissões regulamentadas)', NULL),
  ('direito-do-trabalho', 18, 'trab-ferias', 'Férias', 'direito-do-trabalho'),
  ('direito-do-trabalho', 19, 'trab-top-salario-minimo', 'Salário mínimo', NULL),
  ('direito-do-trabalho', 20, 'trab-remuneracao-salario', 'Salário, remuneração, gorjetas, salário in natura, 13º salário e descontos', 'direito-do-trabalho'),
  ('direito-do-trabalho', 21, 'trab-top-equiparacao-salarial', 'Equiparação salarial', NULL),
  ('direito-do-trabalho', 22, 'trab-top-adicionais-de-insalubridade-e-periculosidade', 'Adicionais de insalubridade e periculosidade', NULL),
  ('direito-do-trabalho', 23, 'trab-top-fundo-de-garantia-por-tempo-de-servico-fgts', 'Fundo de Garantia por Tempo de Serviço - FGTS', NULL),
  ('direito-do-trabalho', 24, 'trab-direito-coletivo', 'Organização sindical', 'direito-do-trabalho'),
  ('direito-do-trabalho', 25, 'trab-top-negociacoes-coletivas-acordo-coletivo-de-trabalho-act-e-convencao-coleti', 'Negociações coletivas (Acordo Coletivo de Trabalho - ACT e Convenção Coletiva de Trabalho - CCT)', NULL),
  ('direito-do-trabalho', 26, 'trab-top-prescricao-e-decadencia', 'Prescrição e decadência', NULL),
  ('direito-do-trabalho', 27, 'trab-top-protecao-do-trabalho-da-mulher', 'Proteção do trabalho da mulher', NULL),
  ('direito-do-trabalho', 28, 'trab-top-protecao-do-trabalho-do-menor', 'Proteção do trabalho do menor', NULL),
  ('direito-do-trabalho', 29, 'trab-top-comissoes-de-conciliacao-previa', 'Comissões de Conciliação Prévia', NULL),
  ('direito-do-trabalho', 30, 'trab-top-indenizacao-por-dano-moral-dano-extrapatrimonial', 'Indenização por dano moral (dano extrapatrimonial)', NULL),
  ('direito-do-trabalho', 31, 'trab-top-acidente-de-trabalho-e-responsabilidade-civil-trabalhista', 'Acidente de trabalho e responsabilidade civil trabalhista', NULL),
  ('direito-do-trabalho', 32, 'trab-top-meio-ambiente-do-trabalho', 'Meio ambiente do trabalho', NULL),
  ('direito-do-trabalho', 33, 'trab-top-trabalho-por-plataformas', 'Trabalho por plataformas', NULL),
  ('direito-do-trabalho', 34, 'trab-top-trabalho-escravo-contemporaneo', 'Trabalho escravo contemporâneo', NULL),
  ('direito-do-trabalho', 35, 'trab-top-lei-n-14-457-programa-emprega-mulheres', 'Lei nº 14.457 - Programa Emprega + Mulheres', NULL),
  ('direito-do-trabalho', 36, 'trab-top-lei-n-7-783-greve-e-atividades-essenciais', 'Lei nº 7.783 - Greve e atividades essenciais', NULL),
  ('direito-do-trabalho', 37, 'trab-top-lei-n-6-019-trabalho-temporario-e-terceirizacao', 'Lei nº 6.019 - Trabalho Temporário e Terceirização', NULL),
  ('direito-do-trabalho', 38, 'trab-top-lei-n-12-023-trabalho-avulso-nao-portuario', 'Lei nº 12.023 - Trabalho Avulso Não Portuário', NULL),
  ('processo-do-trabalho', 1, 'pt-top-formas-de-solucao-de-conflitos', 'Formas de solução de conflitos', NULL),
  ('processo-do-trabalho', 2, 'pt-competencia', 'Organização e Competência da Justiça do Trabalho', 'processo-do-trabalho'),
  ('processo-do-trabalho', 3, 'pt-top-ministerio-publico-do-trabalho-mpt', 'Ministério Público do Trabalho - MPT', NULL),
  ('processo-do-trabalho', 4, 'pt-top-fontes-e-principios', 'Fontes e princípios', NULL),
  ('processo-do-trabalho', 5, 'pt-atos-prazos-nulidades', 'Atos, termos, prazos e distribuição', 'processo-do-trabalho'),
  ('processo-do-trabalho', 6, 'pt-top-custas-e-emolumentos', 'Custas e emolumentos', NULL),
  ('processo-do-trabalho', 7, 'pt-partes-procuradores', 'Partes e procuradores', 'processo-do-trabalho'),
  ('processo-do-trabalho', 8, 'pt-top-nulidades', 'Nulidades', NULL),
  ('processo-do-trabalho', 9, 'pt-top-excecoes', 'Exceções', NULL),
  ('processo-do-trabalho', 10, 'pt-top-conflitos-de-jurisdicao', 'Conflitos de jurisdição', NULL),
  ('processo-do-trabalho', 11, 'pt-top-audiencias', 'Audiências', NULL),
  ('processo-do-trabalho', 12, 'pt-provas', 'Provas', 'processo-do-trabalho'),
  ('processo-do-trabalho', 13, 'pt-sentenca-coisa-julgada', 'Decisão', 'processo-do-trabalho'),
  ('processo-do-trabalho', 14, 'pt-dissidios-audiencia', 'Dissídios individuais (reclamação, notificação, audiência e procedimento sumaríssimo)', 'processo-do-trabalho'),
  ('processo-do-trabalho', 15, 'pt-top-incidente-de-desconsideracao-da-personalidade-juridica-idpj', 'Incidente de Desconsideração da Personalidade Jurídica - IDPJ', NULL),
  ('processo-do-trabalho', 16, 'pt-top-homologacao-de-acordo-extrajudicial', 'Homologação de acordo extrajudicial', NULL),
  ('processo-do-trabalho', 17, 'pt-top-inquerito-para-apuracao-de-falta-grave-iafg', 'Inquérito para Apuração de Falta Grave - IAFG', NULL),
  ('processo-do-trabalho', 18, 'pt-top-acao-rescisoria', 'Ação Rescisória', NULL),
  ('processo-do-trabalho', 19, 'pt-top-mandado-de-seguranca', 'Mandado de Segurança', NULL),
  ('processo-do-trabalho', 20, 'pt-top-acao-civil-publica', 'Ação Civil Pública', NULL),
  ('processo-do-trabalho', 21, 'pt-top-consignacao-em-pagamento', 'Consignação em Pagamento', NULL),
  ('processo-do-trabalho', 22, 'pt-top-acao-monitoria', 'Ação Monitória', NULL),
  ('processo-do-trabalho', 23, 'pt-top-dissidios-coletivos-e-sentenca-normativa', 'Dissídios coletivos e sentença normativa', NULL),
  ('processo-do-trabalho', 24, 'pt-liquidacao-execucao', 'Execução trabalhista (liquidação, penhora, embargos, arrematação e leilão)', 'processo-do-trabalho'),
  ('processo-do-trabalho', 25, 'pt-top-execucao-contra-a-fazenda-publica', 'Execução contra a Fazenda Pública', NULL),
  ('processo-do-trabalho', 26, 'pt-top-execucao-contra-a-massa-falida', 'Execução contra a massa falida', NULL),
  ('processo-do-trabalho', 27, 'pt-top-teoria-geral-dos-recursos', 'Teoria geral dos recursos', NULL),
  ('processo-do-trabalho', 28, 'pt-recursos', 'Recursos em espécie', 'processo-do-trabalho'),
  ('processo-do-trabalho', 29, 'pt-top-resolucao-cnj-n-185-pje', 'Resolução CNJ nº 185 - PJE', NULL),
  ('processo-do-trabalho', 30, 'pt-top-resolucao-csjt-n-185-pje', 'Resolução CSJT nº 185 - PJE', NULL),
  ('processo-do-trabalho', 31, 'pt-top-instrucoes-normativas-do-tst-n-s-38-39-e-40', 'Instruções Normativas do TST nºs 38, 39 e 40', NULL);

CREATE TEMP TABLE taxonomy_batch_merge_spec (
  source_slug text PRIMARY KEY,
  source_subject_slug text NOT NULL,
  target_slug text NOT NULL
) ON COMMIT DROP;

-- Consolidate legacy topics and redirect LAI to its existing Direito Administrativo topic.
INSERT INTO taxonomy_batch_merge_spec VALUES
  ('dc-direitos-fundamentais', 'direito-constitucional', 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5'),
  ('dc-art-5', 'direito-constitucional', 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5'),
  ('dc-inviolabilidade-domicilio', 'direito-constitucional', 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5'),
  ('dc-sigilo-comunicacoes', 'direito-constitucional', 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5'),
  ('dc-reuniao-associacao', 'direito-constitucional', 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5'),
  ('dc-hc-mandado-seguranca', 'direito-constitucional', 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5'),
  ('dc-extradicao', 'direito-constitucional', 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5'),
  ('dc-tribunal-juri', 'direito-constitucional', 'dc-top-direitos-e-deveres-individuais-e-coletivos-art-5'),
  ('da-atos-administrativos', 'direito-administrativo', 'da-top-atos-administrativos-parte-1'),
  ('da-atos-estrutura', 'direito-administrativo', 'da-top-atos-administrativos-parte-1'),
  ('da-elementos-ato', 'direito-administrativo', 'da-top-atos-administrativos-parte-1'),
  ('da-atributos-ato', 'direito-administrativo', 'da-top-atos-administrativos-parte-1'),
  ('da-anulacao-revogacao', 'direito-administrativo', 'da-top-atos-administrativos-parte-2'),
  ('da-convalidacao', 'direito-administrativo', 'da-top-atos-administrativos-parte-2'),
  ('da-vinculado-discric', 'direito-administrativo', 'da-top-atos-administrativos-parte-2'),
  ('da-outras-extincoes', 'direito-administrativo', 'da-top-atos-administrativos-parte-2'),
  ('da-top-decreto-n-10-024-pregao-eletronico', 'direito-administrativo', 'da-top-licitacoes-lei-n-14-133-arts-18-a-71'),
  ('da-top-decreto-n-9-830-regulamenta-a-lindb', 'direito-administrativo', 'da-top-decreto-lei-n-4-657-lei-de-introducao-as-normas-do-direito-brasileiro-li'),
  ('da-top-lei-n-13-869-abuso-de-autoridade', 'direito-administrativo', 'dp-top-lei-n-13-869-abuso-de-autoridade'),
  ('pt-organizacao-jt', 'processo-do-trabalho', 'pt-competencia'),
  ('pt-sumarissimo-especiais', 'processo-do-trabalho', 'pt-dissidios-audiencia');

CREATE TEMP TABLE taxonomy_batch_plan ON COMMIT DROP AS
SELECT s.*, root.id AS subject_id, topic.id AS existing_id, parent.slug AS actual_parent_slug
FROM taxonomy_batch_spec s
JOIN public.taxonomy_nodes root ON root.slug = s.subject_slug
  AND root.parent_id IS NULL AND root.level = 1 AND root.is_active
LEFT JOIN public.taxonomy_nodes topic ON topic.slug = s.topic_slug
LEFT JOIN public.taxonomy_nodes parent ON parent.id = topic.parent_id;

CREATE TEMP TABLE taxonomy_batch_tree ON COMMIT DROP AS
WITH RECURSIVE descendants AS (
  SELECT DISTINCT subject_id AS id, subject_slug FROM taxonomy_batch_plan
  UNION ALL
  SELECT n.id, d.subject_slug FROM public.taxonomy_nodes n JOIN descendants d ON d.id = n.parent_id
)
SELECT n.id, n.slug, d.subject_slug
FROM descendants d JOIN public.taxonomy_nodes n ON n.id = d.id
WHERE n.parent_id IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM taxonomy_batch_plan
    WHERE (existing_id IS NULL) <> (previous_parent_slug IS NULL)
      OR actual_parent_slug IS DISTINCT FROM previous_parent_slug
  ) OR EXISTS (
    SELECT 1 FROM taxonomy_batch_tree t
    LEFT JOIN taxonomy_batch_plan p ON p.existing_id = t.id
    LEFT JOIN taxonomy_batch_merge_spec m ON m.source_slug = t.slug AND m.source_subject_slug = t.subject_slug
    WHERE p.existing_id IS NULL AND m.source_slug IS NULL
  ) THEN
    RAISE EXCEPTION 'O inventário dos tópicos mudou desde a inspeção';
  END IF;

END $$;

INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, sort_order)
SELECT subject_id, 2, topic_name, topic_slug, topic_order
FROM taxonomy_batch_plan WHERE existing_id IS NULL;

CREATE TEMP TABLE taxonomy_batch_merge ON COMMIT DROP AS
SELECT source.id AS src, target.id AS dst, root.id AS discipline_id
FROM taxonomy_batch_tree source
JOIN taxonomy_batch_merge_spec m ON m.source_slug = source.slug AND m.source_subject_slug = source.subject_slug
LEFT JOIN public.taxonomy_nodes target ON target.slug = m.target_slug AND target.is_active
LEFT JOIN taxonomy_batch_plan p ON p.topic_slug = m.target_slug
LEFT JOIN public.taxonomy_nodes root ON root.id = coalesce(p.subject_id, target.parent_id)
  AND root.parent_id IS NULL AND root.is_active;

CREATE TEMP TABLE taxonomy_batch_affected ON COMMIT DROP AS
SELECT src AS id FROM taxonomy_batch_merge
UNION SELECT dst FROM taxonomy_batch_merge
UNION SELECT existing_id FROM taxonomy_batch_plan WHERE existing_id IS NOT NULL;

CREATE TEMP TABLE taxonomy_batch_replay ON COMMIT DROP AS
SELECT DISTINCT i.user_id, m.dst
FROM public.user_card_interactions i
JOIN taxonomy_batch_merge m ON m.src = i.node_id;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM taxonomy_batch_merge WHERE dst IS NULL OR discipline_id IS NULL)
    OR EXISTS (SELECT 1 FROM taxonomy_batch_merge m JOIN taxonomy_batch_merge target ON target.src = m.dst)
    OR EXISTS (SELECT 1 FROM public.feed_cards f JOIN taxonomy_batch_merge m ON m.src = f.primary_node_id
               WHERE f.dossier_id IS NOT NULL)
    OR EXISTS (SELECT 1 FROM public.editorial_mrp_targets t JOIN taxonomy_batch_merge m ON m.src = t.primary_node_id)
    OR EXISTS (SELECT 1 FROM public.editorial_dossiers t JOIN taxonomy_batch_merge m ON m.src = t.primary_node_id)
    OR EXISTS (
      SELECT 1 FROM public.user_card_interactions i
      JOIN public.feed_cards f ON f.id = i.card_id
      LEFT JOIN taxonomy_batch_merge card_map ON card_map.src = f.primary_node_id
      LEFT JOIN taxonomy_batch_merge event_map ON event_map.src = i.node_id
      WHERE (card_map.src IS NOT NULL OR event_map.src IS NOT NULL)
        AND i.node_id IS DISTINCT FROM f.primary_node_id
    ) OR EXISTS (
      SELECT 1 FROM public.papiragram_topic_progress t JOIN taxonomy_batch_merge m ON m.src = t.node_id
      WHERE NOT EXISTS (
        SELECT 1 FROM public.user_card_interactions i
        WHERE i.user_id = t.user_id AND i.node_id = m.src
          AND i.proficiency_kind IS NOT NULL AND i.invalidated_at IS NULL
      )
    ) THEN
    RAISE EXCEPTION 'Há destinos inválidos ou vínculos que precisam de tratamento adicional';
  END IF;
END $$;

-- Tópicos amplos mantêm o UUID. Os cards revisados por conteúdo podem ganhar um tópico mais específico.
CREATE TEMP TABLE taxonomy_batch_card_spec (
  source_slug text NOT NULL,
  fingerprint text NOT NULL,
  target_slug text,
  PRIMARY KEY (source_slug, fingerprint)
) ON COMMIT DROP;

INSERT INTO taxonomy_batch_card_spec VALUES
  ('pt-atos-prazos-nulidades', '4d533af40df5e92f6b96ca0b3d647395', 'pt-top-nulidades'),
  ('pt-atos-prazos-nulidades', '87fca213f59e0f528d8459e636860355', NULL),
  ('pt-atos-prazos-nulidades', '580583469df8f65a582d67abea59c221', 'pt-top-nulidades'),
  ('pt-atos-prazos-nulidades', '02008691c0bbff6c7df20d476928fec6', NULL),
  ('pt-atos-prazos-nulidades', 'f31efe45cc58f62380d028c20b6326e5', NULL),
  ('pt-atos-prazos-nulidades', '71d787b20e7365c1542b453d6be1e2cf', NULL),
  ('pt-atos-prazos-nulidades', '8ee661721ffbcecd72b32804d0ecad61', 'pt-top-nulidades'),
  ('pt-atos-prazos-nulidades', '308e84f69608cd7786fca5f12c2f7a2e', 'pt-top-nulidades'),
  ('pt-atos-prazos-nulidades', 'fdf971c9d76d3ae5e2ddc05556a602fe', NULL),
  ('pt-dissidios-audiencia', 'd2099f59f49f6f997d83587672fab00d', 'pt-top-audiencias'),
  ('pt-dissidios-audiencia', 'fa6931acbdd435cba199cd318aa79311', NULL),
  ('pt-dissidios-audiencia', '22c742972f583a5d2c71d1056eb3cf5d', NULL),
  ('pt-dissidios-audiencia', 'a935733cc802412c94310a4ff5a67e70', NULL),
  ('pt-dissidios-audiencia', '64fa34945833d5746a9a23089cf45624', 'pt-top-audiencias'),
  ('pt-dissidios-audiencia', '08ad516470b507edde8d8be69538ca60', 'pt-top-audiencias'),
  ('pt-dissidios-audiencia', '77b7bcb78ece18575bcfe55ba99da908', 'pt-top-audiencias'),
  ('pt-dissidios-audiencia', 'b69484d7a16d35fbb6c1ffa6db906a98', NULL),
  ('pt-dissidios-audiencia', '773c089fdd5e8b2eaf59eaa99ccbedc9', NULL),
  ('trab-jornada-repousos', '8c67743f374b6c53ed4e092ca8c4e44e', 'trab-top-intervalos-e-trabalho-noturno'),
  ('trab-jornada-repousos', '506a57f87193ab62b292d12ad7aa328d', NULL),
  ('trab-jornada-repousos', '351a24c63a4cda1a2539ed19e6a427f5', 'trab-top-intervalos-e-trabalho-noturno'),
  ('trab-jornada-repousos', '1f3899f4a479e3d9564d2f0368619a8e', 'trab-top-intervalos-e-trabalho-noturno'),
  ('trab-jornada-repousos', '8a1a5962c0173bb4113b3ce1cc3c0e34', NULL),
  ('trab-jornada-repousos', '55e26ce490726a96f1b3fb68046c96eb', NULL),
  ('trab-jornada-repousos', '1c6799b3ac61236f1d7abdee38bffae6', NULL),
  ('trab-jornada-repousos', 'fe3ed2b17d149e9d024451ca98cd9e9b', NULL),
  ('trab-jornada-repousos', '022f751221c6df992977926b64576b76', 'trab-top-intervalos-e-trabalho-noturno'),
  ('trab-remuneracao-salario', '8a1ef51274e166bcb09008efa3d8ec5d', 'trab-top-equiparacao-salarial'),
  ('trab-remuneracao-salario', '8c42d22ce894ed4c8aca9d62cbb9cf3a', NULL),
  ('trab-remuneracao-salario', '00cfd5f0a981ff6fb638d966bdcde61a', 'trab-top-equiparacao-salarial'),
  ('trab-remuneracao-salario', '593f58ad9518f7d7bc5b805aa2a90c5c', 'trab-top-equiparacao-salarial'),
  ('trab-remuneracao-salario', '7b271d4720ee1f8bfccd85e149d08c5a', 'trab-top-equiparacao-salarial'),
  ('trab-remuneracao-salario', '88e330a0903a4ba5979135debea0616e', NULL),
  ('trab-remuneracao-salario', '8678bc1a437b3c44248ba18c7e846202', NULL),
  ('trab-remuneracao-salario', '14393d2c0f37f02b2a836a4d82bb9025', NULL),
  ('trab-remuneracao-salario', 'c6982fa904800f096874d7bbf83afebc', NULL);

CREATE TEMP TABLE taxonomy_batch_card_plan ON COMMIT DROP AS
SELECT f.id, old.existing_id AS src, spec.fingerprint, target.id AS dst,
  spec.target_slug IS NOT NULL AS moves
FROM taxonomy_batch_card_spec spec
JOIN taxonomy_batch_plan old ON old.topic_slug = spec.source_slug
LEFT JOIN taxonomy_batch_plan p ON p.topic_slug = spec.target_slug
LEFT JOIN public.taxonomy_nodes target ON target.slug = p.topic_slug
LEFT JOIN public.feed_cards f ON f.primary_node_id = old.existing_id
  AND md5(f.content_payload::text) = spec.fingerprint;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM taxonomy_batch_card_plan
    GROUP BY src, fingerprint HAVING count(id) <> 1
  ) OR EXISTS (
    SELECT 1 FROM public.feed_cards f
    WHERE f.primary_node_id IN (SELECT src FROM taxonomy_batch_card_plan)
      AND NOT EXISTS (SELECT 1 FROM taxonomy_batch_card_plan p WHERE p.id = f.id)
  ) OR EXISTS (
    SELECT 1 FROM taxonomy_batch_card_plan p
    JOIN public.feed_cards f ON f.id = p.id
    WHERE p.moves AND (p.dst IS NULL OR f.dossier_id IS NOT NULL
      OR EXISTS (SELECT 1 FROM public.user_card_interactions i WHERE i.card_id = f.id))
  ) THEN
    RAISE EXCEPTION 'Os cards dos tópicos divididos ou os seus vínculos mudaram desde a inspeção';
  END IF;
END $$;

-- Fingerprint every card and interaction, excluding only fields changed by remapping or replay.
CREATE TEMP TABLE taxonomy_batch_before ON COMMIT DROP AS
SELECT
  (SELECT count(*) FROM public.feed_cards) AS cards,
  (SELECT count(*) FROM public.user_card_interactions) AS interactions,
  (SELECT md5(string_agg(md5((to_jsonb(f) - ARRAY[
    'primary_node_id', 'secondary_node_ids', 'discipline_id', 'updated_at'
  ])::text), '' ORDER BY f.id)) FROM public.feed_cards f) AS card_fingerprint,
  (SELECT md5(string_agg(md5((to_jsonb(i) - ARRAY[
    'node_id', 'analytics_topic', 'is_proficiency_counted'
  ])::text), '' ORDER BY i.id)) FROM public.user_card_interactions i) AS event_fingerprint;

INSERT INTO papiragram_private.portuguese_taxonomy_history (source_table, user_id, row_data)
SELECT source_table, user_id, row_data || jsonb_build_object('_migration', 'reorganize_four_legal_taxonomies')
FROM (
  SELECT 'taxonomy_nodes' AS source_table, NULL::uuid AS user_id, to_jsonb(n) AS row_data
  FROM public.taxonomy_nodes n JOIN taxonomy_batch_affected a ON a.id = n.id
  UNION ALL
  SELECT 'feed_cards', NULL, jsonb_build_object('id', f.id, 'discipline_id', f.discipline_id,
    'primary_node_id', f.primary_node_id, 'secondary_node_ids', f.secondary_node_ids, 'updated_at', f.updated_at)
  FROM public.feed_cards f
  WHERE EXISTS (SELECT 1 FROM taxonomy_batch_merge m WHERE m.src = f.primary_node_id OR m.src = ANY(f.secondary_node_ids))
    OR EXISTS (SELECT 1 FROM taxonomy_batch_card_plan p WHERE p.id = f.id AND p.moves)
  UNION ALL
  SELECT 'user_card_interactions', i.user_id, jsonb_build_object('id', i.id, 'node_id', i.node_id,
    'analytics_topic', i.analytics_topic, 'is_proficiency_counted', i.is_proficiency_counted)
  FROM public.user_card_interactions i JOIN taxonomy_batch_affected a ON a.id = i.node_id
  UNION ALL
  SELECT 'papiragram_topic_progress', t.user_id, to_jsonb(t)
  FROM public.papiragram_topic_progress t JOIN taxonomy_batch_affected a ON a.id = t.node_id
  UNION ALL
  SELECT 'papiragram_topic_day', t.user_id, to_jsonb(t)
  FROM public.papiragram_topic_day t JOIN taxonomy_batch_affected a ON a.id = t.node_id
  UNION ALL
  SELECT 'user_node_fsrs', t.user_id, to_jsonb(t)
  FROM public.user_node_fsrs t JOIN taxonomy_batch_affected a ON a.id = t.node_id
  UNION ALL
  SELECT 'exam_template_nodes', NULL, to_jsonb(t)
  FROM public.exam_template_nodes t JOIN taxonomy_batch_affected a ON a.id = t.node_id
  UNION ALL
  SELECT 'user_active_nodes', t.user_id, to_jsonb(t)
  FROM public.user_active_nodes t JOIN taxonomy_batch_affected a ON a.id = t.node_id
) snapshot;

UPDATE public.taxonomy_nodes n
SET name = p.topic_name, sort_order = p.topic_order, parent_id = p.subject_id, level = 2, is_active = true
FROM taxonomy_batch_plan p WHERE n.id = p.existing_id;

UPDATE public.feed_cards f
SET primary_node_id = m.dst, discipline_id = m.discipline_id
FROM taxonomy_batch_merge m WHERE f.primary_node_id = m.src;

UPDATE public.feed_cards f
SET primary_node_id = p.dst
FROM taxonomy_batch_card_plan p WHERE p.id = f.id AND p.moves;

UPDATE public.feed_cards f SET secondary_node_ids = ARRAY(
  SELECT coalesce(m.dst, a.id)
  FROM unnest(f.secondary_node_ids) WITH ORDINALITY AS a(id, ord)
  LEFT JOIN taxonomy_batch_merge m ON m.src = a.id
  GROUP BY coalesce(m.dst, a.id) ORDER BY min(a.ord)
)
WHERE EXISTS (SELECT 1 FROM taxonomy_batch_merge m WHERE m.src = ANY(f.secondary_node_ids));

UPDATE public.user_card_interactions i SET node_id = m.dst
FROM taxonomy_batch_merge m WHERE i.node_id = m.src;

INSERT INTO public.exam_template_nodes (template_id, node_id, priority_order, weight, editorial_tier)
SELECT t.template_id, m.dst, min(t.priority_order), max(t.weight), min(t.editorial_tier)
FROM public.exam_template_nodes t JOIN taxonomy_batch_merge m ON t.node_id = m.src
GROUP BY t.template_id, m.dst
ON CONFLICT (template_id, node_id) DO UPDATE SET
  priority_order = least(exam_template_nodes.priority_order, excluded.priority_order),
  weight = greatest(exam_template_nodes.weight, excluded.weight),
  editorial_tier = least(exam_template_nodes.editorial_tier, excluded.editorial_tier);

DELETE FROM public.exam_template_nodes t USING taxonomy_batch_merge m WHERE t.node_id = m.src;

INSERT INTO public.user_active_nodes (user_id, node_id, discipline_id, created_at, template_id)
SELECT DISTINCT ON (t.user_id, t.template_id, m.dst)
  t.user_id, m.dst, m.discipline_id, t.created_at, t.template_id
FROM public.user_active_nodes t JOIN taxonomy_batch_merge m ON t.node_id = m.src
ORDER BY t.user_id, t.template_id, m.dst, t.created_at, t.node_id
ON CONFLICT (user_id, template_id, node_id) DO UPDATE SET
  created_at = least(user_active_nodes.created_at, excluded.created_at);

DELETE FROM public.user_active_nodes t USING taxonomy_batch_merge m WHERE t.node_id = m.src;

-- Preserve existing destination schedules. Otherwise seed the most recently reviewed schedule.
WITH source AS (
  SELECT DISTINCT ON (f.user_id, m.dst) f.*, m.dst, m.discipline_id AS target_discipline_id
  FROM public.user_node_fsrs f JOIN taxonomy_batch_merge m ON f.node_id = m.src
  ORDER BY f.user_id, m.dst, f.last_review_at DESC NULLS LAST, f.due_date, f.node_id
)
INSERT INTO public.user_node_fsrs (
  user_id, node_id, discipline_id, focus_state, stability, difficulty, elapsed_days,
  scheduled_days, reps, lapses, fsrs_state, due_date, last_review_at, last_error_at,
  needs_sandwich_reinforcement, attempts_count, correct_count, last_sandwich_failed
)
SELECT user_id, dst, target_discipline_id, focus_state, stability, difficulty, elapsed_days,
  scheduled_days, reps, lapses, fsrs_state, due_date, last_review_at, last_error_at,
  needs_sandwich_reinforcement, attempts_count, correct_count, last_sandwich_failed
FROM source
ON CONFLICT (user_id, node_id) DO NOTHING;

DO $$
DECLARE pair record;
BEGIN
  FOR pair IN SELECT user_id, dst FROM taxonomy_batch_replay ORDER BY user_id, dst LOOP
    PERFORM papiragram_private.replay_topic(pair.user_id, pair.dst);
  END LOOP;
END $$;

-- Archived derived rows are already in the audit snapshot. Day rows cascade from progress.
DELETE FROM public.papiragram_topic_progress t USING taxonomy_batch_merge m WHERE t.node_id = m.src;
DELETE FROM public.user_node_fsrs t USING taxonomy_batch_merge m WHERE t.node_id = m.src;

UPDATE public.taxonomy_nodes n SET is_active = false
FROM taxonomy_batch_merge m WHERE n.id = m.src AND n.is_active;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM taxonomy_batch_plan p LEFT JOIN public.taxonomy_nodes n ON n.slug = p.topic_slug
    WHERE n.id IS NULL OR n.parent_id IS DISTINCT FROM p.subject_id
      OR n.name <> p.topic_name OR n.sort_order <> p.topic_order OR n.level <> 2 OR NOT n.is_active
      OR (p.existing_id IS NOT NULL AND n.id <> p.existing_id)
  ) OR EXISTS (
    SELECT 1 FROM taxonomy_batch_merge m JOIN public.taxonomy_nodes n ON n.id = m.src WHERE n.is_active
  ) OR EXISTS (
    SELECT 1 FROM taxonomy_batch_tree t JOIN public.taxonomy_nodes n ON n.id = t.id
    WHERE n.is_active AND NOT EXISTS (SELECT 1 FROM taxonomy_batch_plan p WHERE p.existing_id = t.id)
  ) OR EXISTS (
    SELECT 1 FROM taxonomy_batch_card_plan p JOIN public.feed_cards f ON f.id = p.id
    WHERE f.primary_node_id IS DISTINCT FROM CASE WHEN p.moves THEN p.dst ELSE p.src END
  ) OR EXISTS (
    SELECT 1 FROM public.feed_cards f LEFT JOIN public.taxonomy_nodes n ON n.id = f.primary_node_id
    WHERE n.id IS NULL OR NOT n.is_active
  ) OR EXISTS (
    SELECT 1 FROM public.feed_cards f JOIN taxonomy_batch_merge m
      ON m.src = f.primary_node_id OR m.src = ANY(f.secondary_node_ids)
  ) OR EXISTS (
    SELECT 1 FROM public.user_card_interactions i JOIN taxonomy_batch_merge m ON i.node_id = m.src
  ) OR EXISTS (
    SELECT 1 FROM taxonomy_batch_replay r
    JOIN public.user_card_interactions i ON i.user_id = r.user_id AND i.node_id = r.dst
    JOIN public.feed_cards f ON f.id = i.card_id
    WHERE i.node_id IS DISTINCT FROM f.primary_node_id
  ) THEN
    RAISE EXCEPTION 'Falha na validação dos tópicos ou dos vínculos migrados';
  END IF;

  IF EXISTS (
    SELECT 1 FROM taxonomy_batch_before b
    WHERE b.cards <> (SELECT count(*) FROM public.feed_cards)
      OR b.interactions <> (SELECT count(*) FROM public.user_card_interactions)
      OR b.card_fingerprint IS DISTINCT FROM (
        SELECT md5(string_agg(md5((to_jsonb(f) - ARRAY[
          'primary_node_id', 'secondary_node_ids', 'discipline_id', 'updated_at'
        ])::text), '' ORDER BY f.id)) FROM public.feed_cards f
      ) OR b.event_fingerprint IS DISTINCT FROM (
        SELECT md5(string_agg(md5((to_jsonb(i) - ARRAY[
          'node_id', 'analytics_topic', 'is_proficiency_counted'
        ])::text), '' ORDER BY i.id)) FROM public.user_card_interactions i
      )
  ) THEN
    RAISE EXCEPTION 'Houve perda ou alteração inesperada de cards ou interações';
  END IF;
END $$;
