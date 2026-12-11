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
  ('raciocinio-logico', 1, 'rlm-top-conjuntos-numericos-e-operacoes-basicas', 'Conjuntos numéricos e operações básicas', NULL),
  ('raciocinio-logico', 2, 'rlm-top-multiplos-e-divisores-mmc-e-mdc', 'Múltiplos e divisores - MMC e MDC', NULL),
  ('raciocinio-logico', 3, 'rlm-top-fracoes-e-numeros-decimais', 'Frações e números decimais', NULL),
  ('raciocinio-logico', 4, 'rlm-top-equacoes-do-1-grau-e-sistema-de-equacoes-do-1-grau', 'Equações do 1º grau e sistema de equações do 1º grau', NULL),
  ('raciocinio-logico', 5, 'rlm-top-equacoes-do-2-grau-e-formula-de-bhaskara', 'Equações do 2º grau e fórmula de Bhaskara', NULL),
  ('raciocinio-logico', 6, 'rlm-top-proporcionalidade-e-regra-de-tres-simples', 'Proporcionalidade e regra de três simples', NULL),
  ('raciocinio-logico', 7, 'rlm-top-regra-de-tres-composta', 'Regra de três composta', NULL),
  ('raciocinio-logico', 8, 'rlm-top-porcentagem', 'Porcentagem', NULL),
  ('raciocinio-logico', 9, 'rlm-top-juros-simples', 'Juros simples', NULL),
  ('raciocinio-logico', 10, 'rlm-top-estatistica-descritiva-media-mediana-moda-amplitude-desvio-e-variancia', 'Estatística descritiva (média, mediana, moda, amplitude, desvio e variância)', NULL),
  ('raciocinio-logico', 11, 'rlm-top-interpretacao-de-graficos-e-tabelas', 'Interpretação de gráficos e tabelas', NULL),
  ('raciocinio-logico', 12, 'rlm-top-unidades-de-medida-comprimento-massa-capacidade-tempo', 'Unidades de medida (comprimento, massa, capacidade, tempo)', NULL),
  ('raciocinio-logico', 13, 'rlm-top-perimetro-area-volume-angulo-e-teorema-de-pitagoras', 'Perímetro, área, volume, ângulo e teorema de Pitágoras', NULL),
  ('raciocinio-logico', 14, 'rlm-logica-proposicional', 'Raciocínio lógico proposicional - Tabela-verdade - Negação - Equivalência', 'raciocinio-logico'),
  ('raciocinio-logico', 15, 'rlm-top-logica-geral-e-associacao-de-informacoes', 'Lógica geral e associação de informações', NULL),
  ('raciocinio-logico', 16, 'rlm-top-diagramas-logicos', 'Diagramas lógicos', NULL),
  ('raciocinio-logico', 17, 'rlm-top-analise-combinatoria', 'Análise combinatória', NULL),
  ('raciocinio-logico', 18, 'rlm-top-probabilidade', 'Probabilidade', NULL),
  ('informatica', 1, 'inf-sistemas-operacionais', 'Windows, arquivos e pastas', 'informatica'),
  ('informatica', 2, 'inf-top-microsoft-365', 'Microsoft 365', NULL),
  ('informatica', 3, 'inf-editores-texto', 'Word', 'informatica'),
  ('informatica', 4, 'inf-planilhas-eletronicas', 'Excel', 'informatica'),
  ('informatica', 5, 'inf-top-google-workspace', 'Google Workspace', NULL),
  ('informatica', 6, 'inf-redes-internet', 'Redes de computadores, internet, intranet, protocolos e computação em nuvem', 'informatica'),
  ('informatica', 7, 'inf-navegadores-email', 'Navegadores', 'informatica'),
  ('informatica', 8, 'inf-top-pesquisa-na-internet-redes-sociais-e-grupos-de-discussao', 'Pesquisa na internet, redes sociais e grupos de discussão', NULL),
  ('informatica', 9, 'inf-seguranca-informacao', 'Segurança da informação (malwares, antivírus, firewall e backup)', 'informatica'),
  ('informatica', 10, 'inf-top-nocoes-de-hardware', 'Noções de Hardware', NULL),
  ('informatica', 11, 'inf-banco-dados-ia', 'Inteligência artificial e aprendizado de máquina', 'informatica'),
  ('informatica', 12, 'inf-top-protecao-de-dados-e-lgpd-enfoque-tecnico-e-seguranca-da-informacao', 'Proteção de dados e LGPD (enfoque técnico e segurança da informação)', NULL),
  ('administracao', 1, 'adm-top-conceitos-introdutorios', 'Conceitos introdutórios', 'administracao'),
  ('administracao', 2, 'adm-top-teorias-de-administracao', 'Teorias de administração', 'administracao'),
  ('administracao', 3, 'adm-top-funcoes-da-administracao', 'Funções da administração', 'administracao'),
  ('administracao', 4, 'adm-top-missao-visao-valores-swot-bsc-e-okr', 'Planejamento estratégico (Missão, Visão, Valores, SWOT, BSC e OKR)', 'administracao'),
  ('administracao', 5, 'adm-top-estrategia-5-forcas-matriz-bcg-e-aliancas', 'Estratégia, 5 Forças, Matriz BCG e Alianças', 'administracao'),
  ('administracao', 6, 'adm-top-organizacao-estrutura-e-departamentalizacao', 'Organização, estrutura e departamentalização', 'administracao'),
  ('administracao', 7, 'adm-top-comportamento-cultura-clima-e-mudanca-organizacional', 'Comportamento, cultura, clima e mudança organizacional', 'administracao'),
  ('administracao', 8, 'adm-top-lideranca', 'Liderança', 'administracao'),
  ('administracao', 9, 'adm-top-motivacao', 'Motivação', 'administracao'),
  ('administracao', 10, 'adm-top-controle', 'Controle', 'administracao'),
  ('administracao', 11, 'adm-top-gestao-da-qualidade', 'Gestão da qualidade', 'administracao'),
  ('administracao', 12, 'adm-top-evolucao-da-administracao-publica-no-brasil', 'Evolução da Administração Pública no Brasil', 'administracao'),
  ('administracao', 13, 'adm-top-convergencias-e-diferencas-gestao-publica-x-gestao-privada', 'Convergências e diferenças (gestão pública x gestão privada)', 'administracao'),
  ('administracao', 14, 'adm-top-excelencia-nos-servicos-publicos-e-gestao-por-resultados', 'Excelência nos serviços públicos e gestão por resultados', 'administracao'),
  ('administracao', 15, 'adm-top-governabilidade-governanca-e-accountability', 'Governabilidade, governança e accountability', 'administracao'),
  ('administracao', 16, 'adm-top-gestao-de-contratos', 'Gestão de contratos', 'administracao'),
  ('administracao', 17, 'adm-top-gestao-de-pessoas', 'Gestão de pessoas', 'administracao'),
  ('administracao', 18, 'adm-top-gestao-de-desempenho', 'Gestão de desempenho', 'administracao'),
  ('administracao', 19, 'adm-top-gestao-por-competencias', 'Gestão por competências', 'administracao'),
  ('administracao', 20, 'adm-top-gestao-do-conhecimento', 'Gestão do conhecimento', 'administracao'),
  ('administracao', 21, 'adm-top-gestao-de-conflitos', 'Gestão de conflitos', 'administracao'),
  ('administracao', 22, 'adm-top-equipes-e-grupos-de-trabalho', 'Equipes e grupos de trabalho', 'administracao'),
  ('administracao', 23, 'adm-top-gestao-de-processos', 'Gestão de processos', 'administracao'),
  ('administracao', 24, 'adm-top-gestao-de-projetos-e-gestao-de-riscos', 'Gestão de projetos e gestão de riscos', 'administracao'),
  ('administracao', 25, 'adm-top-comunicacao', 'Comunicação', 'administracao'),
  ('administracao', 26, 'adm-top-processo-decisorio', 'Processo decisório', 'administracao'),
  ('administracao', 27, 'adm-top-atendimento-ao-publico', 'Atendimento ao público', 'administracao'),
  ('administracao', 28, 'adm-top-nocoes-de-gestao-de-materiais', 'Noções de Gestão de materiais', 'administracao'),
  ('administracao', 29, 'adm-top-nocoes-de-arquivologia', 'Noções de Arquivologia', 'administracao'),
  ('administracao', 30, 'adm-top-decreto-n-1-171-etica', 'Decreto nº 1.171 - Ética', 'administracao'),
  ('administracao', 31, 'adm-top-decreto-n-9-094-simplificacao-do-atendimento', 'Decreto nº 9.094 - Simplificação do atendimento', 'administracao'),
  ('orcamento-publico', 1, 'afo-conceito-especies', 'Introdução ao Orçamento Público (atividade financeira do Estado, conceito, tipos e técnicas)', 'orcamento-publico'),
  ('orcamento-publico', 2, 'afo-principios-orcamentarios', 'Princípios orçamentários', 'orcamento-publico'),
  ('orcamento-publico', 3, 'afo-top-orcamento-na-constituicao-federal-arts-165-a-169', 'Orçamento na Constituição Federal (arts. 165 a 169)', NULL),
  ('orcamento-publico', 4, 'afo-ppa-ldo-loa', 'Instrumentos orçamentários (PPA, LDO e LOA)', 'orcamento-publico'),
  ('orcamento-publico', 5, 'afo-ciclo-orcamentario', 'Ciclo orçamentário', 'orcamento-publico'),
  ('orcamento-publico', 6, 'afo-receita-publica', 'Receita pública', 'orcamento-publico'),
  ('orcamento-publico', 7, 'afo-despesa-publica', 'Despesa pública', 'orcamento-publico'),
  ('orcamento-publico', 8, 'afo-top-programacao-e-execucao-orcamentaria-e-financeira', 'Programação e execução orçamentária e financeira', NULL),
  ('orcamento-publico', 9, 'afo-creditos-adicionais', 'Créditos adicionais', 'orcamento-publico'),
  ('orcamento-publico', 10, 'afo-rap-dea', 'Restos a pagar', 'orcamento-publico'),
  ('orcamento-publico', 11, 'afo-top-despesas-de-exercicios-anteriores', 'Despesas de exercícios anteriores', NULL),
  ('orcamento-publico', 12, 'afo-top-suprimento-de-fundos', 'Suprimento de fundos', NULL),
  ('orcamento-publico', 13, 'afo-top-divida-ativa', 'Dívida ativa', NULL),
  ('orcamento-publico', 14, 'afo-top-sistemas-de-informacao', 'Sistemas de informação', NULL),
  ('orcamento-publico', 15, 'afo-top-mcasp-procedimentos-contabeis-orcamentarios', 'MCASP - Procedimentos Contábeis Orçamentários', NULL),
  ('orcamento-publico', 16, 'afo-top-mcasp-demonstracoes-contabeis-aplicadas-ao-setor-publico', 'MCASP - Demonstrações Contábeis Aplicadas ao Setor Público', NULL),
  ('orcamento-publico', 17, 'afo-top-lei-n-4-320-normas-gerais-de-direito-financeiro', 'Lei nº 4.320 (Normas Gerais de Direito Financeiro)', NULL),
  ('orcamento-publico', 18, 'afo-lrf-planejamento', 'Lei Complementar nº 101 (LRF): planejamento, receita e despesa pública (arts. 1º a 24)', 'orcamento-publico'),
  ('orcamento-publico', 19, 'afo-lrf-pessoal-divida', 'Lei Complementar nº 101 (LRF): transferências, dívida, patrimônio e transparência (arts. 25 a 75)', 'orcamento-publico'),
  ('direitos-humanos', 1, 'dh-teoria-geral', 'Conceito, classificação e características dos Direitos Humanos', 'direitos-humanos'),
  ('direitos-humanos', 2, 'dh-top-evolucao-historica-dos-direitos-humanos', 'Evolução histórica dos Direitos Humanos', NULL),
  ('direitos-humanos', 3, 'dh-top-dimensoes-dos-direitos-humanos', 'Dimensões dos Direitos Humanos', NULL),
  ('direitos-humanos', 4, 'dh-incorporacao-tratados', 'Direitos Humanos e Constituição Federal', 'direitos-humanos'),
  ('direitos-humanos', 5, 'dh-top-acesso-a-justica-e-garantias-processuais', 'Acesso à justiça e garantias processuais', NULL),
  ('direitos-humanos', 6, 'dh-dudh-1948', 'Declaração Universal dos Direitos Humanos - DUDH', 'direitos-humanos'),
  ('direitos-humanos', 7, 'dh-pidcp', 'Pacto Internacional dos Direitos Civis e Políticos - PIDCP', 'direitos-humanos'),
  ('direitos-humanos', 8, 'dh-pidesc', 'Pacto Internacional dos Direitos Econômicos Sociais e Culturais - PIDESC', 'direitos-humanos'),
  ('direitos-humanos', 9, 'dh-pacto-san-jose', 'Convenção Americana sobre Direitos Humanos - CADH (Pacto de São José da Costa Rica)', 'direitos-humanos'),
  ('direitos-humanos', 10, 'dh-top-protocolo-adicional-a-convencao-americana-sobre-direitos-humanos-proto', 'Protocolo adicional à Convenção Americana sobre Direitos Humanos (Protocolo de San Salvador)', NULL),
  ('direitos-humanos', 11, 'dh-top-grupos-vulneraveis-e-minorias', 'Grupos vulneráveis e minorias', NULL),
  ('direitos-humanos', 12, 'dh-top-convencao-sobre-a-eliminacao-de-todas-as-formas-de-discriminacao-racia', 'Convenção sobre a eliminação de todas as formas de discriminação racial', NULL),
  ('direitos-humanos', 13, 'dh-top-convencao-sobre-a-eliminacao-de-todas-as-formas-de-discriminacao-contr', 'Convenção sobre a eliminação de todas as formas de discriminação contra a mulher', NULL),
  ('direitos-humanos', 14, 'dh-top-convencao-sobre-os-direitos-da-crianca', 'Convenção sobre os direitos da criança', NULL),
  ('direitos-humanos', 15, 'pcd-convencao-onu', 'Convenção sobre os direitos da pessoa com deficiência', 'direitos-pcd'),
  ('direitos-humanos', 16, 'dh-top-declaracao-das-nacoes-unidas-sobre-os-direitos-dos-povos-indigenas', 'Declaração das Nações Unidas sobre os direitos dos povos indígenas', NULL),
  ('direitos-humanos', 17, 'dh-top-programa-de-equidade-resolucao-csjt-n-368', 'Programa de Equidade (Resolução CSJT nº 368)', NULL),
  ('direitos-humanos', 18, 'dh-top-perspectiva-de-genero-comite-de-incentivo-a-participacao-feminina-reso', 'Perspectiva de Gênero - Comitê de Incentivo à Participação Feminina (Resolução CNJ nº 492)', NULL),
  ('direitos-humanos', 19, 'dh-sistema-interamericano', 'Mecanismos de proteção aos Direitos Humanos', 'direitos-humanos'),
  ('direitos-humanos', 20, 'dh-top-convencao-relativa-a-protecao-do-patrimonio-declaracao-de-estocolmo', 'Convenção relativa à proteção do patrimônio (Declaração de Estocolmo)', NULL),
  ('direitos-humanos', 21, 'dh-top-convencao-sobre-a-diversidade-biologica', 'Convenção sobre a diversidade biológica', NULL),
  ('direitos-humanos', 22, 'dh-top-declaracao-americana-dos-direitos-e-deveres-do-homem', 'Declaração Americana dos Direitos e Deveres do Homem', NULL),
  ('direitos-humanos', 23, 'dh-top-tribunal-penal-internacional-estatuto-de-roma-decreto-n-4-388', 'Tribunal Penal Internacional - Estatuto de Roma (Decreto nº 4.388)', NULL),
  ('direitos-humanos', 24, 'dh-top-carta-das-nacoes-unidas-estatuto-da-corte-internacional-de-justica-dec', 'Carta das Nações Unidas - Estatuto da Corte Internacional de Justiça (Decreto nº 19.841)', NULL),
  ('direitos-humanos', 25, 'dh-pndh-3', 'Política Nacional de Direitos Humanos - PNDH', 'direitos-humanos'),
  ('direitos-humanos', 26, 'dh-top-protocolos-para-atuacao-e-julgamento-na-justica-do-trabalho', 'Protocolos para Atuação e Julgamento na Justiça do Trabalho', NULL),
  ('direitos-humanos', 27, 'dh-top-decreto-n-6-040-politica-nacional-de-desenvolvimento-sustentavel-dos-p', 'Decreto nº 6.040 - Política Nacional de Desenvolvimento Sustentável dos Povos e Comunidades Tradicionais', NULL),
  ('direitos-humanos', 28, 'dp-top-lei-n-8-069-estatuto-da-crianca-e-do-adolescente', 'Lei nº 8.069 - Estatuto da Criança e do Adolescente', 'direito-penal'),
  ('direitos-humanos', 29, 'dp-top-lei-n-10-741-estatuto-da-pessoa-idosa', 'Lei nº 10.741 - Estatuto da Pessoa Idosa', 'direito-penal'),
  ('direitos-pcd', 1, 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia', 'Lei nº 13.146 (Estatuto da Pessoa com Deficiência)', 'direito-penal'),
  ('direitos-pcd', 2, 'pcd-top-lei-n-11-126-cao-guia', 'Lei nº 11.126 (Cão-guia)', NULL),
  ('direitos-pcd', 3, 'pcd-atendimento-prioritario', 'Lei nº 10.048 (Prioridade de atendimento)', 'direitos-pcd'),
  ('direitos-pcd', 4, 'pcd-top-lei-n-10-098-normas-gerais-de-acessibilidade', 'Lei nº 10.098 (Normas gerais de acessibilidade)', NULL),
  ('direitos-pcd', 5, 'pcd-top-decreto-n-5-296-regulamenta-as-leis-n-10-048-e-n-10-098', 'Decreto nº 5.296 (Regulamenta as Leis nº 10.048 e nº 10.098)', NULL),
  ('direitos-pcd', 6, 'pcd-top-lei-n-7-853-apoio-e-integracao-das-pcd', 'Lei nº 7.853 (Apoio e integração das PCD)', NULL),
  ('direitos-pcd', 7, 'pcd-top-decreto-n-3-298-politica-nacional-para-a-integracao-da-pcd', 'Decreto nº 3.298 (Política Nacional para a Integração da PCD)', NULL),
  ('direitos-pcd', 8, 'pcd-top-lei-n-8-899-passe-livre-no-sistema-de-transporte', 'Lei nº 8.899 (Passe livre no sistema de transporte)', NULL),
  ('direitos-pcd', 9, 'pcd-top-lei-n-8-160-simbolo-internacional-de-surdez', 'Lei nº 8.160 (Símbolo Internacional de Surdez)', NULL),
  ('direitos-pcd', 10, 'pcd-top-resolucao-cnj-n-401-acessibilidade-no-poder-judiciario', 'Resolução CNJ nº 401 (Acessibilidade no Poder Judiciário)', NULL);

CREATE TEMP TABLE taxonomy_batch_merge_spec (
  source_slug text PRIMARY KEY,
  source_parent_slug text NOT NULL,
  target_slug text NOT NULL
) ON COMMIT DROP;

-- Consolidate legacy topics and redirect LAI to its existing Direito Administrativo topic.
INSERT INTO taxonomy_batch_merge_spec VALUES
  ('rlm-conectivos-equiv', 'rlm-logica-proposicional', 'rlm-logica-proposicional'),
  ('rlm-condicional', 'rlm-conectivos-equiv', 'rlm-logica-proposicional'),
  ('rlm-negacao-condicional', 'rlm-conectivos-equiv', 'rlm-logica-proposicional'),
  ('rlm-equiv-condicional', 'rlm-conectivos-equiv', 'rlm-logica-proposicional'),
  ('rlm-de-morgan', 'rlm-conectivos-equiv', 'rlm-logica-proposicional'),
  ('rlm-quantificadores', 'rlm-conectivos-equiv', 'rlm-logica-proposicional'),
  ('rlm-bicondicional', 'rlm-conectivos-equiv', 'rlm-logica-proposicional'),
  ('inf-apresentacoes', 'informatica', 'inf-top-microsoft-365'),
  ('inf-computacao-nuvem', 'informatica', 'inf-redes-internet'),
  ('inf-backup-autenticacao', 'informatica', 'inf-seguranca-informacao'),
  ('dh-sistema-global', 'direitos-humanos', 'dh-sistema-interamericano'),
  ('dh-regras-de-mandela', 'direitos-humanos', 'dh-top-acesso-a-justica-e-garantias-processuais'),
  ('pcd-disposicoes-gerais', 'direitos-pcd', 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia'),
  ('pcd-saude-educacao-moradia', 'direitos-pcd', 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia'),
  ('pcd-trabalho-habilitacao', 'direitos-pcd', 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia'),
  ('pcd-acessibilidade-tecnologia', 'direitos-pcd', 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia'),
  ('pcd-barreiras', 'direitos-pcd', 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia'),
  ('pcd-capacidade-civil', 'direitos-pcd', 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia'),
  ('pcd-acesso-justica', 'direitos-pcd', 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia'),
  ('pcd-crimes-infracoes', 'direitos-pcd', 'dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia'),
  ('adm-top-lei-n-12-527-lei-de-acesso-a-informacao-lai', 'administracao', 'da-top-lei-n-12-527-lei-de-acesso-a-informacao-lai');

CREATE TEMP TABLE taxonomy_batch_plan ON COMMIT DROP AS
SELECT s.*, root.id AS subject_id, topic.id AS existing_id, parent.slug AS actual_parent_slug
FROM taxonomy_batch_spec s
JOIN public.taxonomy_nodes root ON root.slug = s.subject_slug
  AND root.parent_id IS NULL AND root.level = 1 AND root.is_active
LEFT JOIN public.taxonomy_nodes topic ON topic.slug = s.topic_slug
LEFT JOIN public.taxonomy_nodes parent ON parent.id = topic.parent_id;

CREATE TEMP TABLE taxonomy_batch_tree ON COMMIT DROP AS
WITH RECURSIVE descendants AS (
  SELECT DISTINCT subject_id AS id FROM taxonomy_batch_plan
  UNION ALL
  SELECT n.id FROM public.taxonomy_nodes n JOIN descendants d ON d.id = n.parent_id
)
SELECT n.id, n.slug, parent.slug AS parent_slug
FROM descendants d JOIN public.taxonomy_nodes n ON n.id = d.id
JOIN public.taxonomy_nodes parent ON parent.id = n.parent_id;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM taxonomy_batch_plan
    WHERE (existing_id IS NULL) <> (previous_parent_slug IS NULL)
      OR actual_parent_slug IS DISTINCT FROM previous_parent_slug
  ) OR EXISTS (
    SELECT 1 FROM taxonomy_batch_tree t
    LEFT JOIN taxonomy_batch_plan p ON p.existing_id = t.id
    LEFT JOIN taxonomy_batch_merge_spec m ON m.source_slug = t.slug AND m.source_parent_slug = t.parent_slug
    WHERE p.existing_id IS NULL AND m.source_slug IS NULL
  ) THEN
    RAISE EXCEPTION 'O inventário dos tópicos mudou desde a inspeção';
  END IF;

  -- The four cross-discipline canonical UUIDs have no attached records or children.
  IF EXISTS (
    SELECT 1 FROM taxonomy_batch_plan p
    WHERE p.previous_parent_slug <> p.subject_slug
      AND (EXISTS (SELECT 1 FROM public.taxonomy_nodes n WHERE n.parent_id = p.existing_id)
        OR EXISTS (SELECT 1 FROM public.feed_cards f
                   WHERE f.primary_node_id = p.existing_id OR p.existing_id = ANY(f.secondary_node_ids))
        OR EXISTS (SELECT 1 FROM public.user_card_interactions i WHERE i.node_id = p.existing_id)
        OR EXISTS (SELECT 1 FROM public.exam_template_nodes t WHERE t.node_id = p.existing_id)
        OR EXISTS (SELECT 1 FROM public.user_active_nodes t WHERE t.node_id = p.existing_id)
        OR EXISTS (SELECT 1 FROM public.user_node_fsrs t WHERE t.node_id = p.existing_id)
        OR EXISTS (SELECT 1 FROM public.papiragram_topic_progress t WHERE t.node_id = p.existing_id)
        OR EXISTS (SELECT 1 FROM public.editorial_mrp_targets t WHERE t.primary_node_id = p.existing_id)
        OR EXISTS (SELECT 1 FROM public.editorial_dossiers t WHERE t.primary_node_id = p.existing_id))
  ) THEN
    RAISE EXCEPTION 'Mudaram os vínculos dos tópicos que trocam de matéria';
  END IF;
END $$;

INSERT INTO public.taxonomy_nodes (parent_id, level, name, slug, sort_order)
SELECT subject_id, 2, topic_name, topic_slug, topic_order
FROM taxonomy_batch_plan WHERE existing_id IS NULL;

CREATE TEMP TABLE taxonomy_batch_merge ON COMMIT DROP AS
SELECT source.id AS src, target.id AS dst, root.id AS discipline_id
FROM taxonomy_batch_tree source
JOIN taxonomy_batch_merge_spec m ON m.source_slug = source.slug AND m.source_parent_slug = source.parent_slug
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
SELECT source_table, user_id, row_data || jsonb_build_object('_migration', 'reorganize_six_subject_taxonomies')
FROM (
  SELECT 'taxonomy_nodes' AS source_table, NULL::uuid AS user_id, to_jsonb(n) AS row_data
  FROM public.taxonomy_nodes n JOIN taxonomy_batch_affected a ON a.id = n.id
  UNION ALL
  SELECT 'feed_cards', NULL, jsonb_build_object('id', f.id, 'discipline_id', f.discipline_id,
    'primary_node_id', f.primary_node_id, 'secondary_node_ids', f.secondary_node_ids, 'updated_at', f.updated_at)
  FROM public.feed_cards f
  WHERE EXISTS (SELECT 1 FROM taxonomy_batch_merge m WHERE m.src = f.primary_node_id OR m.src = ANY(f.secondary_node_ids))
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
    SELECT 1 FROM public.feed_cards f LEFT JOIN public.taxonomy_nodes n ON n.id = f.primary_node_id
    WHERE n.id IS NULL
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
