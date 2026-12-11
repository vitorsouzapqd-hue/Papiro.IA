-- Atualiza as cinco matérias cadastradas. Direito Eleitoral não possui raiz no inventário.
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
  ('direito-penal', 1, 'dp-top-principios-do-direito-penal', 'Princípios do Direito Penal', 'direito-penal'),
  ('direito-penal', 2, 'dp-top-lei-penal-arts-1-a-12', 'Lei penal (arts. 1º a 12)', 'direito-penal'),
  ('direito-penal', 3, 'dp-top-tipicidade-elementos-do-fato-tipico-e-caminho-do-crime-arts-13-a-22', 'Tipicidade, elementos do fato típico e caminho do crime (arts. 13 a 22)', 'direito-penal'),
  ('direito-penal', 4, 'dp-top-ilicitude-ou-antijuridicidade-e-suas-excludentes-arts-23-a-25', 'Ilicitude (ou antijuridicidade) e suas excludentes (arts. 23 a 25)', 'direito-penal'),
  ('direito-penal', 5, 'dp-top-culpabilidade-e-imputabilidade-penal-arts-26-e-28', 'Culpabilidade e imputabilidade penal (arts. 26 a 28)', 'direito-penal'),
  ('direito-penal', 6, 'dp-top-concurso-de-pessoas', 'Concurso de pessoas', 'direito-penal'),
  ('direito-penal', 7, 'dp-top-especies-de-pena-arts-32-ao-58', 'Espécies de pena (arts. 32 ao 58)', 'direito-penal'),
  ('direito-penal', 8, 'dp-top-aplicacao-da-pena-e-concurso-de-crimes-arts-59-ao-76', 'Aplicação da pena e concurso de crimes (arts. 59 ao 76)', 'direito-penal'),
  ('direito-penal', 9, 'dp-top-suspensao-condicional-da-pena-arts-77-a-82', 'Suspensão condicional da pena (arts. 77 a 82)', 'direito-penal'),
  ('direito-penal', 10, 'dp-top-livramento-condicional-arts-83-a-90', 'Livramento condicional (arts. 83 a 90)', 'direito-penal'),
  ('direito-penal', 11, 'dp-top-efeitos-da-condenacao-arts-91-a-92', 'Efeitos da condenação (arts. 91 a 92)', 'direito-penal'),
  ('direito-penal', 12, 'dp-top-reabilitacao-arts-93-a-95', 'Reabilitação (arts. 93 a 95)', 'direito-penal'),
  ('direito-penal', 13, 'dp-top-medidas-de-seguranca-arts-96-a-99', 'Medidas de segurança (arts. 96 a 99)', 'direito-penal'),
  ('direito-penal', 14, 'dp-top-acao-penal-arts-100-a-106', 'Ação penal (arts. 100 a 106)', 'direito-penal'),
  ('direito-penal', 15, 'dp-top-extincao-da-punibilidade-arts-107-a-120', 'Extinção da punibilidade (arts. 107 a 120)', 'direito-penal'),
  ('direito-penal', 16, 'dp-top-crimes-contra-a-pessoa-arts-121-a-154-b', 'Crimes contra a Pessoa (arts. 121 a 154-B)', 'direito-penal'),
  ('direito-penal', 17, 'dp-top-crimes-contra-o-patrimonio-arts-155-a-183', 'Crimes contra o Patrimônio (arts. 155 a 183)', 'direito-penal'),
  ('direito-penal', 18, 'dp-top-crimes-contra-a-propriedade-imaterial-arts-184-a-186', 'Crimes contra a Propriedade Imaterial (arts. 184 a 186)', 'direito-penal'),
  ('direito-penal', 19, 'dp-top-crimes-contra-o-sentimento-religioso-e-contra-o-respeito-aos-mortos-arts', 'Crimes contra o Sentimento Religioso e contra o Respeito aos Mortos (arts. 208 a 212)', 'direito-penal'),
  ('direito-penal', 20, 'dp-top-crimes-contra-a-dignidade-sexual-arts-213-a-234-c', 'Crimes contra a Dignidade Sexual (arts. 213 a 234-C)', 'direito-penal'),
  ('direito-penal', 21, 'dp-top-crimes-contra-a-familia-arts-235-a-249', 'Crimes contra a Família (arts. 235 a 249)', 'direito-penal'),
  ('direito-penal', 22, 'dp-top-crimes-contra-a-incolumidade-publica-arts-250-a-285', 'Crimes contra a Incolumidade Pública (arts. 250 a 285)', 'direito-penal'),
  ('direito-penal', 23, 'dp-top-crimes-contra-a-paz-publica-arts-286-a-288-a', 'Crimes contra a Paz Pública (arts. 286 a 288-A)', 'direito-penal'),
  ('direito-penal', 24, 'dp-top-crimes-contra-a-fe-publica-arts-289-a-311-a', 'Crimes contra a Fé Pública (arts. 289 a 311-A)', 'direito-penal'),
  ('direito-penal', 25, 'dp-top-crimes-contra-a-administracao-publica-arts-312-a-359-h', 'Crimes contra a Administração Pública (arts. 312 a 359-H)', 'direito-penal'),
  ('direito-penal', 26, 'dp-top-crimes-contra-o-estado-democratico-de-direito-arts-359-i-a-359-t', 'Crimes contra o Estado Democrático de Direito (arts. 359-I a 359-T)', 'direito-penal'),
  ('direito-penal', 27, 'dp-top-lei-n-1-079-crimes-de-responsabilidade', 'Lei nº 1.079 - Crimes de responsabilidade', 'direito-penal'),
  ('direito-penal', 28, 'dp-top-lei-n-7-716-preconceito-de-raca-ou-cor', 'Lei nº 7.716 - Preconceito de raça ou cor', 'direito-penal'),
  ('direito-penal', 29, 'dp-top-lei-n-8-069-estatuto-da-crianca-e-do-adolescente-crimes-e-atos-infracion', 'Lei nº 8.069 - Estatuto da Criança e do Adolescente (crimes e atos infracionais)', NULL),
  ('direito-penal', 30, 'dp-top-lei-n-8-072-crimes-hediondos', 'Lei nº 8.072 - Crimes hediondos', 'direito-penal'),
  ('direito-penal', 31, 'dp-top-lei-n-8-137-crimes-contra-a-ordem-tributaria', 'Lei nº 8.137 - Crimes contra a ordem tributária', 'direito-penal'),
  ('direito-penal', 32, 'dp-top-lei-n-9-455-crimes-de-tortura', 'Lei nº 9.455 - Crimes de tortura', 'direito-penal'),
  ('direito-penal', 33, 'dp-top-lei-n-9-503-crimes-de-transito', 'Lei nº 9.503 - Crimes de trânsito', 'direito-penal'),
  ('direito-penal', 34, 'dp-top-lei-n-9-613-lavagem-de-dinheiro', 'Lei nº 9.613 - Lavagem de dinheiro', 'direito-penal'),
  ('direito-penal', 35, 'dp-top-lei-n-10-741-estatuto-da-pessoa-idosa-crimes-em-especie', 'Lei nº 10.741 - Estatuto da Pessoa Idosa (crimes em espécie)', NULL),
  ('direito-penal', 36, 'dp-top-lei-n-10-826-estatuto-do-desarmamento', 'Lei nº 10.826 - Estatuto do desarmamento', 'direito-penal'),
  ('direito-penal', 37, 'dp-top-lei-n-11-340-violencia-contra-a-mulher-lei-maria-da-penha', 'Lei nº 11.340 - Violência contra a mulher (Lei Maria da Penha)', 'direito-penal'),
  ('direito-penal', 38, 'dp-top-lei-n-11-343-lei-de-drogas', 'Lei nº 11.343 - Lei de drogas', 'direito-penal'),
  ('direito-penal', 39, 'dp-top-lei-n-12-850-crime-organizado', 'Lei nº 12.850 - Crime organizado', 'direito-penal'),
  ('direito-penal', 40, 'dp-top-lei-n-13-431-escuta-especializada-e-depoimento-especial', 'Lei nº 13.431 - Escuta especializada e depoimento especial', 'direito-penal'),
  ('direito-penal', 41, 'dp-top-lei-n-13-869-abuso-de-autoridade', 'Lei nº 13.869 - Abuso de autoridade', 'direito-penal'),
  ('direito-penal', 42, 'dp-top-lei-n-14-344-violencia-domestica-e-familiar-contra-a-crianca-e-o-adolesc', 'Lei nº 14.344 - Violência doméstica e familiar contra a criança e o adolescente', 'direito-penal'),
  ('processo-penal', 1, 'dpp-top-introducao-e-principios-processuais-penais', 'Introdução e princípios processuais penais', 'processo-penal'),
  ('processo-penal', 2, 'dpp-top-disposicoes-preliminares-arts-1-ao-3-f', 'Disposições preliminares (arts. 1º ao 3º-F)', 'processo-penal'),
  ('processo-penal', 3, 'dpp-top-inquerito-policial-arts-4-ao-23', 'Inquérito policial (arts. 4º ao 23)', 'processo-penal'),
  ('processo-penal', 4, 'dpp-top-acao-penal-arts-24-a-62', 'Ação penal (arts. 24 a 62)', 'processo-penal'),
  ('processo-penal', 5, 'dpp-top-acao-civil-ex-delicto-arts-63-a-68', 'Ação civil ex delicto (arts. 63 a 68)', 'processo-penal'),
  ('processo-penal', 6, 'dpp-top-competencia-processual-penal-arts-69-a-91', 'Competência processual penal (arts. 69 a 91)', 'processo-penal'),
  ('processo-penal', 7, 'dpp-top-questoes-e-processos-incidentes-arts-92-a-154', 'Questões e processos incidentes (arts. 92 a 154)', 'processo-penal'),
  ('processo-penal', 8, 'dpp-top-prova-arts-155-a-250', 'Prova (arts. 155 a 250)', 'processo-penal'),
  ('processo-penal', 9, 'dpp-top-sujeitos-do-processo-penal-arts-251-a-281', 'Sujeitos do processo penal (arts. 251 a 281)', 'processo-penal'),
  ('processo-penal', 10, 'dpp-top-prisao-medidas-cautelares-e-liberdade-provisoria-arts-282-a-350', 'Prisão, medidas cautelares e liberdade provisória (arts. 282 a 350)', 'processo-penal'),
  ('processo-penal', 11, 'dpp-top-comunicacao-dos-atos-processuais-citacoes-e-intimacoes-arts-351-a-372', 'Comunicação dos atos processuais, citações e intimações (arts. 351 a 372)', 'processo-penal'),
  ('processo-penal', 12, 'dpp-top-sentenca-arts-381-a-393', 'Sentença (arts. 381 a 393)', 'processo-penal'),
  ('processo-penal', 13, 'dpp-top-processo-comum-instrucao-criminal-e-tribunal-do-juri-arts-394-a-497', 'Processo comum, instrução criminal e Tribunal do Júri (arts. 394 a 497)', 'processo-penal'),
  ('processo-penal', 14, 'dpp-top-processos-especiais-arts-513-a-555', 'Processos especiais (arts. 513 a 555)', 'processo-penal'),
  ('processo-penal', 15, 'dpp-top-nulidades-arts-563-a-573', 'Nulidades (arts. 563 a 573)', 'processo-penal'),
  ('processo-penal', 16, 'dpp-top-recursos-apelacao-e-revisao-arts-574-a-646', 'Recursos, apelação e revisão (arts. 574 a 646)', 'processo-penal'),
  ('processo-penal', 17, 'dpp-top-habeas-corpus-arts-647-a-667', 'Habeas Corpus (arts. 647 a 667)', 'processo-penal'),
  ('processo-penal', 18, 'dpp-top-disposicoes-gerais-arts-791-a-811', 'Disposições gerais (arts. 791 a 811)', 'processo-penal'),
  ('processo-penal', 19, 'dpp-top-lei-n-7-210-lei-de-execucao-penal', 'Lei nº 7.210 - Lei de Execução Penal', 'processo-penal'),
  ('processo-penal', 20, 'dpp-top-lei-n-8-038-acao-penal-originaria-dos-tribunais', 'Lei nº 8.038 - Ação penal originária dos tribunais', 'processo-penal'),
  ('processo-penal', 21, 'dpp-top-lei-n-9-099-juizados-especiais-criminais', 'Lei nº 9.099 - Juizados Especiais Criminais', 'processo-penal'),
  ('processo-penal', 22, 'dpp-top-lei-n-9-296-interceptacao-telefonica', 'Lei nº 9.296 - Interceptação telefônica', 'processo-penal'),
  ('processo-penal', 23, 'dpp-top-lei-n-9-807-protecao-a-testemunhas', 'Lei nº 9.807 - Proteção a testemunhas', 'processo-penal'),
  ('direito-tributario', 1, 'dt-top-normas-gerais-de-direito-tributario-fontes-vigencia-e-aplicacao', 'Normas gerais de Direito Tributário, fontes, vigência e aplicação', NULL),
  ('direito-tributario', 2, 'dt-especies-tributarias', 'Tributo, natureza jurídica e espécies (impostos, taxas e contribuições de melhoria)', 'dt-principios-trib'),
  ('direito-tributario', 3, 'dt-principios-trib', 'Limitações ao poder de tributar, princípios e imunidades', 'dt-sistema-tributario'),
  ('direito-tributario', 4, 'dt-top-competencia-tributaria', 'Competência tributária', NULL),
  ('direito-tributario', 5, 'dt-top-tributos-federais-estaduais-e-municipais', 'Tributos federais, estaduais e municipais', NULL),
  ('direito-tributario', 6, 'dt-top-reparticao-das-receitas-tributarias', 'Repartição das receitas tributárias', NULL),
  ('direito-tributario', 7, 'dt-lancamento-tributario', 'Obrigação tributária, fato gerador, sujeitos e responsabilidade tributária', 'dt-principios-trib'),
  ('direito-tributario', 8, 'dt-top-credito-tributario-lancamento-suspensao-extincao-exclusao-garantias-e-pr', 'Crédito tributário, lançamento, suspensão, extinção, exclusão, garantias e privilégios', NULL),
  ('direito-tributario', 9, 'dt-top-administracao-tributaria', 'Administração tributária', NULL),
  ('direito-previdenciario', 1, 'prev-seguridade-principios', 'Seguridade Social: conceito, organização, origem, evolução e princípios', 'direito-previdenciario'),
  ('direito-previdenciario', 2, 'prev-top-previdencia-social-na-constituicao-federal', 'Previdência Social na Constituição Federal', NULL),
  ('direito-previdenciario', 3, 'prev-bpc-acumulacao', 'Lei nº 8.742 (Lei Orgânica da Assistência Social)', 'direito-previdenciario'),
  ('direito-previdenciario', 4, 'prev-custeio-contribuicoes', 'Custeio da Seguridade Social (Lei nº 8.212): organização, segurados e contribuições (arts. 1º a 27)', 'direito-previdenciario'),
  ('direito-previdenciario', 5, 'prev-salario-contribuicao-beneficio', 'Custeio da Seguridade Social (Lei nº 8.212): salário-de-contribuição, arrecadação e recolhimento (arts. 28 e seguintes)', 'direito-previdenciario'),
  ('direito-previdenciario', 6, 'prev-rgps-segurados', 'Benefícios da Previdência Social (Lei nº 8.213): segurados, dependentes, carência e cálculo (arts. 1º a 41)', 'direito-previdenciario'),
  ('direito-previdenciario', 7, 'prev-beneficios-risco', 'Benefícios da Previdência Social (Lei nº 8.213): benefícios em espécie e serviços previdenciários (arts. 42 e seguintes)', 'direito-previdenciario'),
  ('direito-previdenciario', 8, 'prev-dependentes-filiacao', 'Regulamento da Previdência Social (Decreto nº 3.048): seguridade social, segurados e dependentes (arts. 1º a 24)', 'direito-previdenciario'),
  ('direito-previdenciario', 9, 'prev-carencia-aposentadorias', 'Regulamento da Previdência Social (Decreto nº 3.048): carência, cálculo e benefícios em espécie (arts. 25 a 120)', 'direito-previdenciario'),
  ('direito-previdenciario', 10, 'prev-top-regulamento-da-previdencia-social-decreto-n-3-048-abono-anual-tempo-de-c', 'Regulamento da Previdência Social (Decreto nº 3.048): abono anual, tempo de contribuição, contagem recíproca e serviços (arts. 121 a 193)', NULL),
  ('direito-previdenciario', 11, 'prev-top-regulamento-da-previdencia-social-decreto-n-3-048-financiamento-e-salari', 'Regulamento da Previdência Social (Decreto nº 3.048): financiamento e salário-de-contribuição (arts. 194 a 215)', NULL),
  ('direito-previdenciario', 12, 'prev-top-regulamento-da-previdencia-social-decreto-n-3-048-arrecadacao-fiscalizac', 'Regulamento da Previdência Social (Decreto nº 3.048): arrecadação, fiscalização, infrações e recursos (arts. 216 e seguintes)', NULL),
  ('direito-previdenciario', 13, 'prev-top-lei-n-9-717-regimes-proprios-dos-servidores-publicos', 'Lei nº 9.717 (Regimes próprios dos servidores públicos)', NULL),
  ('direito-previdenciario', 14, 'prev-top-lei-complementar-n-108-previdencia-complementar', 'Lei Complementar nº 108 (Previdência complementar)', NULL),
  ('direito-previdenciario', 15, 'prev-top-lei-complementar-n-109-previdencia-complementar', 'Lei Complementar nº 109 (Previdência complementar)', NULL),
  ('direito-previdenciario', 16, 'prev-top-lei-n-12-618-previdencia-complementar', 'Lei nº 12.618 (Previdência complementar)', NULL),
  ('direito-ambiental', 1, 'amb-constituicao-principios', 'Direito Ambiental Constitucional - Sustentabilidade - Princípios - Competências', 'direito-ambiental'),
  ('direito-ambiental', 2, 'amb-top-objetivos-de-desenvolvimento-sustentavel-onu-agenda-2030', 'Objetivos de Desenvolvimento Sustentável - ONU (Agenda 2030)', NULL),
  ('direito-ambiental', 3, 'amb-top-lei-n-12-187-politica-nacional-sobre-mudanca-do-clima', 'Lei nº 12.187 - Política Nacional sobre Mudança do Clima', NULL),
  ('direito-ambiental', 4, 'amb-top-resolucao-cnj-n-433-politica-do-judiciario-para-o-clima-e-meio-ambiente', 'Resolução CNJ nº 433 - Política do Judiciário para o Clima e Meio Ambiente', NULL),
  ('direito-ambiental', 5, 'amb-top-resolucao-cjf-n-709-politica-de-sustentabilidade-da-justica-federal', 'Resolução CJF nº 709 - Política de Sustentabilidade da Justiça Federal', NULL),
  ('direito-ambiental', 6, 'amb-pnma-sisnama', 'Lei nº 6.938 - Política Nacional do Meio Ambiente e Sistema Nacional do Meio Ambiente (SISNAMA)', 'direito-ambiental'),
  ('direito-ambiental', 7, 'amb-competencias', 'Lei Complementar nº 140 - Cooperação federativa ambiental', 'direito-ambiental'),
  ('direito-ambiental', 8, 'amb-licenciamento-eia', 'Resolução CONAMA nº 237 - Licenciamento ambiental', 'direito-ambiental'),
  ('direito-ambiental', 9, 'amb-top-resolucao-conama-n-1-estudo-de-impacto-ambiental-eia-e-relatorio-de-impa', 'Resolução CONAMA nº 1 - Estudo de Impacto Ambiental (EIA) e Relatório de Impacto Ambiental (RIMA)', NULL),
  ('direito-ambiental', 10, 'amb-responsabilidade', 'Responsabilidade ambiental e tutela processual', 'direito-ambiental'),
  ('direito-ambiental', 11, 'amb-crimes-ambientais', 'Lei nº 9.605 - Crimes ambientais', 'direito-ambiental'),
  ('direito-ambiental', 12, 'amb-codigo-florestal', 'Lei nº 12.651 - Código Florestal', 'direito-ambiental'),
  ('direito-ambiental', 13, 'amb-snuc', 'Lei nº 9.985 - Sistema Nacional de Unidades de Conservação da Natureza (SNUC)', 'direito-ambiental'),
  ('direito-ambiental', 14, 'amb-residuos-agua', 'Lei nº 9.433 - Recursos hídricos', 'direito-ambiental'),
  ('direito-ambiental', 15, 'amb-top-resolucoes-conama-n-302-e-303-areas-de-preservacao-permanente-app', 'Resoluções CONAMA nº 302 e 303 - Áreas de Preservação Permanente (APP)', NULL),
  ('direito-ambiental', 16, 'amb-top-decreto-n-99-274-sistema-nacional-do-meio-ambiente-sisnama', 'Decreto nº 99.274 - Sistema Nacional do Meio Ambiente (SISNAMA)', NULL),
  ('direito-ambiental', 17, 'amb-top-lei-n-11-284-gestao-de-florestas-publicas', 'Lei nº 11.284 - Gestão de florestas públicas', NULL),
  ('direito-ambiental', 18, 'amb-sustentabilidade-cnj', 'Resolução CNJ nº 400 - Política de Sustentabilidade do Poder Judiciário', 'direito-ambiental');

CREATE TEMP TABLE taxonomy_batch_merge_spec (
  source_slug text PRIMARY KEY,
  source_parent_slug text NOT NULL,
  target_slug text NOT NULL
) ON COMMIT DROP;

-- Redireciona tópicos excedentes e duplicatas para os destinos canônicos.
INSERT INTO taxonomy_batch_merge_spec VALUES
  ('dp-teoria-crime', 'direito-penal', 'dp-top-tipicidade-elementos-do-fato-tipico-e-caminho-do-crime-arts-13-a-22'),
  ('dp-elementos-crime', 'dp-teoria-crime', 'dp-top-tipicidade-elementos-do-fato-tipico-e-caminho-do-crime-arts-13-a-22'),
  ('dp-dolo-culpa', 'dp-elementos-crime', 'dp-top-tipicidade-elementos-do-fato-tipico-e-caminho-do-crime-arts-13-a-22'),
  ('dp-iter-criminis', 'dp-elementos-crime', 'dp-top-tipicidade-elementos-do-fato-tipico-e-caminho-do-crime-arts-13-a-22'),
  ('dp-excludentes-ilicitude', 'dp-elementos-crime', 'dp-top-ilicitude-ou-antijuridicidade-e-suas-excludentes-arts-23-a-25'),
  ('dp-erro-tipo-proibicao', 'dp-elementos-crime', 'dp-top-tipicidade-elementos-do-fato-tipico-e-caminho-do-crime-arts-13-a-22'),
  ('dp-crimes-adm-publica', 'dp-elementos-crime', 'dp-top-crimes-contra-a-administracao-publica-arts-312-a-359-h'),
  ('dp-top-lei-n-7-210-lei-de-execucao-penal', 'direito-penal', 'dpp-top-lei-n-7-210-lei-de-execucao-penal'),
  ('dp-top-lei-n-9-296-interceptacao-telefonica', 'direito-penal', 'dpp-top-lei-n-9-296-interceptacao-telefonica'),
  ('dp-top-lei-n-9-605-crimes-ambientais', 'direito-penal', 'amb-crimes-ambientais'),
  ('dpp-inquerito-prisoes', 'processo-penal', 'dpp-top-inquerito-policial-arts-4-ao-23'),
  ('dpp-ip-flagrante', 'dpp-inquerito-prisoes', 'dpp-top-inquerito-policial-arts-4-ao-23'),
  ('dpp-caracteristicas-ip', 'dpp-ip-flagrante', 'dpp-top-inquerito-policial-arts-4-ao-23'),
  ('dpp-arquivamento-ip', 'dpp-ip-flagrante', 'dpp-top-inquerito-policial-arts-4-ao-23'),
  ('dpp-especies-flagrante', 'dpp-ip-flagrante', 'dpp-top-prisao-medidas-cautelares-e-liberdade-provisoria-arts-282-a-350'),
  ('dpp-preventiva-temporaria', 'dpp-ip-flagrante', 'dpp-top-prisao-medidas-cautelares-e-liberdade-provisoria-arts-282-a-350'),
  ('dpp-provas-ilicitas', 'dpp-ip-flagrante', 'dpp-top-prova-arts-155-a-250'),
  ('dpp-top-lei-n-9-613-lavagem-de-dinheiro', 'processo-penal', 'dp-top-lei-n-9-613-lavagem-de-dinheiro'),
  ('dpp-top-lei-n-10-259-juizados-especiais-federais', 'processo-penal', 'cpc-top-lei-n-10-259-juizados-especiais-federais'),
  ('dpp-top-lei-n-12-016-mandado-de-seguranca', 'processo-penal', 'cpc-top-lei-n-12-016-mandado-de-seguranca'),
  ('dt-sistema-tributario', 'direito-tributario', 'dt-top-normas-gerais-de-direito-tributario-fontes-vigencia-e-aplicacao'),
  ('dt-legalidade-tributaria', 'dt-principios-trib', 'dt-principios-trib'),
  ('dt-anterioridade', 'dt-principios-trib', 'dt-principios-trib'),
  ('dt-imunidades', 'dt-principios-trib', 'dt-principios-trib'),
  ('prev-legislacao-fontes', 'direito-previdenciario', 'prev-seguridade-principios'),
  ('prev-qualidade-segurado', 'direito-previdenciario', 'prev-rgps-segurados');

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
  IF (SELECT count(*) FROM taxonomy_batch_plan) <> (SELECT count(*) FROM taxonomy_batch_spec)
    OR EXISTS (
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

-- Os cards sobre lançamento e erros na execução seguem os recortes específicos.
CREATE TEMP TABLE taxonomy_batch_card_route ON COMMIT DROP AS
SELECT f.id, target.id AS dst, target.parent_id AS discipline_id, source.slug AS source_slug
FROM public.feed_cards f
JOIN public.taxonomy_nodes source ON source.id = f.primary_node_id
JOIN public.taxonomy_nodes target ON target.slug = CASE source.slug
  WHEN 'dp-erro-tipo-proibicao' THEN 'dp-top-aplicacao-da-pena-e-concurso-de-crimes-arts-59-ao-76'
  WHEN 'dt-lancamento-tributario' THEN 'dt-top-credito-tributario-lancamento-suspensao-extincao-exclusao-garantias-e-pr'
END AND target.is_active
WHERE (source.slug = 'dp-erro-tipo-proibicao' AND f.concept_key IN (
    'dp-erro-tipo-proibicao-resultado-culpa',
    'dp-erro-tipo-proibicao-acidental-sempre',
    'dp-erro-tipo-proibicao-dano-depende',
    'dp-erro-tipo-proibicao-concurso-resultado',
    'dp-erro-tipo-proibicao-meio-execucao',
    'aberratio-ictus-duplo-resultado-concurso-formal',
    'dp-erro-tipo-proibicao-resultado-diverso',
    'dp-erro-tipo-proibicao-resultado-excecao'
  )) OR (source.slug = 'dt-lancamento-tributario' AND f.legal_refs && ARRAY[
    'CTN, art. 142, caput',
    'CTN, arts. 114 e 142',
    'CTN, art. 146',
    'CTN, art. 147, caput',
    'CTN, arts. 142, 145, I a III, 149, VIII e parágrafo único',
    'CTN, art. 145, I'
  ]::text[]);

DO $$
BEGIN
  IF (SELECT count(*) FROM taxonomy_batch_card_route WHERE source_slug = 'dp-erro-tipo-proibicao') <> 8
    OR (SELECT count(*) FROM taxonomy_batch_card_route WHERE source_slug = 'dt-lancamento-tributario') <> 6
    OR EXISTS (
      SELECT 1 FROM taxonomy_batch_card_route r
      JOIN public.feed_cards f ON f.id = r.id
      WHERE f.dossier_id IS NOT NULL
        OR EXISTS (SELECT 1 FROM public.user_card_interactions i WHERE i.card_id = r.id)
    )
  THEN
    RAISE EXCEPTION 'Os cards dos recortes ou o histórico mudaram desde a inspeção';
  END IF;
END $$;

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

-- Confere a preservação dos cards e eventos, exceto pelos campos recalculados.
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
SELECT source_table, user_id, row_data || jsonb_build_object('_migration', 'reorganize_penal_previdenciario_tributario_ambiental_taxonomies')
FROM (
  SELECT 'taxonomy_nodes' AS source_table, NULL::uuid AS user_id, to_jsonb(n) AS row_data
  FROM public.taxonomy_nodes n JOIN taxonomy_batch_affected a ON a.id = n.id
  UNION ALL
  SELECT 'feed_cards', NULL, jsonb_build_object('id', f.id, 'discipline_id', f.discipline_id,
    'primary_node_id', f.primary_node_id, 'secondary_node_ids', f.secondary_node_ids, 'updated_at', f.updated_at)
  FROM public.feed_cards f
  WHERE EXISTS (SELECT 1 FROM taxonomy_batch_merge m WHERE m.src = f.primary_node_id OR m.src = ANY(f.secondary_node_ids))
    OR EXISTS (SELECT 1 FROM taxonomy_batch_card_route r WHERE r.id = f.id)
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
SET primary_node_id = r.dst, discipline_id = r.discipline_id
FROM taxonomy_batch_card_route r WHERE f.id = r.id;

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

-- Mantém o agendamento no destino ou parte do mais recente entre as origens.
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

-- O snapshot preserva os agregados antigos. Os registros diários seguem a remoção do agregado.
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
    WHERE n.id IS NULL OR NOT n.is_active
  ) OR EXISTS (
    SELECT 1 FROM taxonomy_batch_card_route r JOIN public.feed_cards f ON f.id = r.id
    WHERE f.primary_node_id IS DISTINCT FROM r.dst OR f.discipline_id IS DISTINCT FROM r.discipline_id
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
