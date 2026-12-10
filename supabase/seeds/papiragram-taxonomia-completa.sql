-- Taxonomia completa de 7 disciplinas (289 tópicos em level = 2)
-- Disciplinas novas criadas: Administração e Processo Civil
-- Idempotente via ON CONFLICT (slug) DO NOTHING

insert into public.taxonomy_nodes (id, parent_id, level, name, slug, handle, sort_order, is_active)
select x.id, x.parent_id, x.level, x.name, x.slug, x.handle, x.sort_order, true
from jsonb_to_recordset($nodes_json$
[
  {
    "id": "869175a0-c8ac-4491-aef1-767147136b14",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Ortografia",
    "slug": "lp-top-ortografia",
    "handle": null,
    "sort_order": 101
  },
  {
    "id": "d71a2c8b-74ca-4c49-a2df-de10bc3f1265",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Acentuação",
    "slug": "lp-top-acentuacao",
    "handle": null,
    "sort_order": 102
  },
  {
    "id": "7a0b3a77-3c0e-40a6-a4c5-b709b4b36591",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Porquês",
    "slug": "lp-top-porques",
    "handle": null,
    "sort_order": 103
  },
  {
    "id": "438b3864-251e-43e3-a70c-95a43544cdd6",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Hífen",
    "slug": "lp-top-hifen",
    "handle": null,
    "sort_order": 104
  },
  {
    "id": "bafe802b-e8a8-45b2-abf5-736ad5c8b067",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Formação de palavras",
    "slug": "lp-top-formacao-de-palavras",
    "handle": null,
    "sort_order": 105
  },
  {
    "id": "6c813799-6ccb-4d13-aa22-419c568bb2b9",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Substantivo, Artigo, Numeral, Adjetivo, Advérbio, Preposição, Interjeição e Conjunção",
    "slug": "lp-top-substantivo-artigo-numeral-adjetivo-adverbio-preposicao-interjeicao-e-co",
    "handle": null,
    "sort_order": 106
  },
  {
    "id": "2ecd5fe1-a2e0-4faa-a72f-9fe239371d15",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Pronome e colocação pronominal",
    "slug": "lp-top-pronome-e-colocacao-pronominal",
    "handle": null,
    "sort_order": 107
  },
  {
    "id": "0ff046d9-a0b8-4a4f-aaae-598ebe0b0a6d",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Verbo",
    "slug": "lp-top-verbo",
    "handle": null,
    "sort_order": 108
  },
  {
    "id": "bcb8194e-8af7-438f-aa3b-f96132496f27",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Sintaxe",
    "slug": "lp-top-sintaxe",
    "handle": null,
    "sort_order": 109
  },
  {
    "id": "c3f74912-e943-457f-af7f-6adec530ee87",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Período composto (coordenação e subordinação)",
    "slug": "lp-top-periodo-composto-coordenacao-e-subordinacao",
    "handle": null,
    "sort_order": 110
  },
  {
    "id": "83f4cb1a-751d-4915-a4e2-4ac5ac757825",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Pontuação",
    "slug": "lp-top-pontuacao",
    "handle": null,
    "sort_order": 111
  },
  {
    "id": "e3b26dca-b49b-45b0-a569-64a959ca28fb",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Funções do QUE e de outros pronomes",
    "slug": "lp-top-funcoes-do-que-e-de-outros-pronomes",
    "handle": null,
    "sort_order": 112
  },
  {
    "id": "3d626b10-e30f-4460-aead-631ad52ba56a",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Vozes verbais e funções do SE",
    "slug": "lp-top-vozes-verbais-e-funcoes-do-se",
    "handle": null,
    "sort_order": 113
  },
  {
    "id": "1b312fee-0c54-4609-a7c4-62cf6ec84953",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Concordância",
    "slug": "lp-top-concordancia",
    "handle": null,
    "sort_order": 114
  },
  {
    "id": "86cb8698-3909-41fd-a5f7-ed2800bd6c55",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Regência",
    "slug": "lp-top-regencia",
    "handle": null,
    "sort_order": 115
  },
  {
    "id": "ec46b7b1-de11-4831-a9a3-b529f402f6de",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Crase",
    "slug": "lp-top-crase",
    "handle": null,
    "sort_order": 116
  },
  {
    "id": "54600c27-ef52-4016-adea-00b27e65f407",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Interpretação e compreensão textual",
    "slug": "lp-top-interpretacao-e-compreensao-textual",
    "handle": null,
    "sort_order": 117
  },
  {
    "id": "e4e2ce75-3ba2-4891-af40-20133c82e994",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Semântica e significação das palavras",
    "slug": "lp-top-semantica-e-significacao-das-palavras",
    "handle": null,
    "sort_order": 118
  },
  {
    "id": "4b904c78-6a12-492e-a89c-d8f715586808",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Coesão e coerência",
    "slug": "lp-top-coesao-e-coerencia",
    "handle": null,
    "sort_order": 119
  },
  {
    "id": "c0656cda-4635-4d93-a299-a41cf7f6129f",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Tipos e gêneros textuais",
    "slug": "lp-top-tipos-e-generos-textuais",
    "handle": null,
    "sort_order": 120
  },
  {
    "id": "0381a29b-58d9-4295-af07-b128895b83ed",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Análise e reescrita de frases",
    "slug": "lp-top-analise-e-reescrita-de-frases",
    "handle": null,
    "sort_order": 121
  },
  {
    "id": "882b32cc-fa2f-49ac-a710-40c47bee91d2",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Discurso direto e indireto",
    "slug": "lp-top-discurso-direto-e-indireto",
    "handle": null,
    "sort_order": 122
  },
  {
    "id": "ec99e38f-8e78-4d12-a513-20ae41a9ffb4",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Figuras de linguagem",
    "slug": "lp-top-figuras-de-linguagem",
    "handle": null,
    "sort_order": 123
  },
  {
    "id": "45ac7920-a18b-4aa2-ae62-68bf8007f95a",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Elementos da comunicação e funções da linguagem",
    "slug": "lp-top-elementos-da-comunicacao-e-funcoes-da-linguagem",
    "handle": null,
    "sort_order": 124
  },
  {
    "id": "a396720a-14af-4381-ad4b-9f2c77ba002c",
    "parent_id": "63f6275e-95cb-4cbe-8b97-1f9591477901",
    "level": 2,
    "name": "Redação Oficial",
    "slug": "lp-top-redacao-oficial",
    "handle": null,
    "sort_order": 125
  },
  {
    "id": "824cc6c3-bf1b-4fbb-a85c-f811bd873993",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Conceito de Constituição",
    "slug": "dc-top-conceito-de-constituicao",
    "handle": null,
    "sort_order": 101
  },
  {
    "id": "638d4c06-8acf-4657-ad3a-9d79ea5f382f",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Poder Constituinte",
    "slug": "dc-top-poder-constituinte",
    "handle": null,
    "sort_order": 102
  },
  {
    "id": "5c2f5761-1402-4f27-a934-1104ff2f2d0f",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Classificação das Constituições",
    "slug": "dc-top-classificacao-das-constituicoes",
    "handle": null,
    "sort_order": 103
  },
  {
    "id": "7f6b07de-8f4a-4e71-ac9a-f3989494ee32",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Eficácia e aplicabilidade das normas constitucionais",
    "slug": "dc-top-eficacia-e-aplicabilidade-das-normas-constitucionais",
    "handle": null,
    "sort_order": 104
  },
  {
    "id": "0e1bdd17-9847-4618-a530-45e7bea0ec4b",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Interpretação Constitucional",
    "slug": "dc-top-interpretacao-constitucional",
    "handle": null,
    "sort_order": 105
  },
  {
    "id": "5a52d506-b7f0-45fb-a47a-5ac040a0c1b1",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Princípios fundamentais (arts. 1º a 4º)",
    "slug": "dc-top-principios-fundamentais-arts-1-a-4",
    "handle": null,
    "sort_order": 106
  },
  {
    "id": "a9821bb8-f6db-4e59-a1c1-7e80358bf1b3",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Direitos e deveres individuais e coletivos (art. 5º)",
    "slug": "dc-top-direitos-e-deveres-individuais-e-coletivos-art-5",
    "handle": null,
    "sort_order": 107
  },
  {
    "id": "ddb9cda2-ad80-4206-af59-bacc8550f28d",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Direitos sociais (arts. 6º a 11)",
    "slug": "dc-top-direitos-sociais-arts-6-a-11",
    "handle": null,
    "sort_order": 108
  },
  {
    "id": "550d363a-f01c-4e6c-a497-55428c884144",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Nacionalidade (arts. 12 e 13)",
    "slug": "dc-top-nacionalidade-arts-12-e-13",
    "handle": null,
    "sort_order": 109
  },
  {
    "id": "85e818dc-5093-46ea-ac8e-1919a6804e0f",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Direitos políticos (arts. 14 a 16)",
    "slug": "dc-top-direitos-politicos-arts-14-a-16",
    "handle": null,
    "sort_order": 110
  },
  {
    "id": "ec5034c6-a77d-4622-a432-7c5d28d92fc0",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Partidos políticos (art. 17)",
    "slug": "dc-top-partidos-politicos-art-17",
    "handle": null,
    "sort_order": 111
  },
  {
    "id": "d7968889-ad8d-443b-a8f3-ff0272a61bba",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "União, Estados e Municípios (arts. 18 a 31)",
    "slug": "dc-top-uniao-estados-e-municipios-arts-18-a-31",
    "handle": null,
    "sort_order": 112
  },
  {
    "id": "3be6388b-baaf-4bb1-ae29-4ce21c5cdbc5",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Distrito Federal e Territórios (arts. 32 e 33)",
    "slug": "dc-top-distrito-federal-e-territorios-arts-32-e-33",
    "handle": null,
    "sort_order": 113
  },
  {
    "id": "8191c42e-9ea2-4570-aeba-54bb72cab77c",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Intervenção (arts. 34 a 36)",
    "slug": "dc-top-intervencao-arts-34-a-36",
    "handle": null,
    "sort_order": 114
  },
  {
    "id": "81a621d1-6f6b-49ce-ad83-3676105dfb8e",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Administração Pública e servidores públicos (arts. 37 a 41)",
    "slug": "dc-top-administracao-publica-e-servidores-publicos-arts-37-a-41",
    "handle": null,
    "sort_order": 115
  },
  {
    "id": "91d292d9-b428-4f85-ab94-fe505e1c30df",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Militares (art. 42)",
    "slug": "dc-top-militares-art-42",
    "handle": null,
    "sort_order": 116
  },
  {
    "id": "10e5ce68-dc4f-4dc3-a44c-315c188b403f",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Congresso Nacional, Câmara dos Deputados e Senado Federal (arts. 44 a 52)",
    "slug": "dc-top-congresso-nacional-camara-dos-deputados-e-senado-federal-arts-44-a-52",
    "handle": null,
    "sort_order": 117
  },
  {
    "id": "67f78c4f-2e43-4159-a6a1-dcdec499d81b",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Deputados e Senadores (arts. 53 a 56)",
    "slug": "dc-top-deputados-e-senadores-arts-53-a-56",
    "handle": null,
    "sort_order": 118
  },
  {
    "id": "7fc67ece-e147-4952-a601-d6c612c83232",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Reuniões (art. 57)",
    "slug": "dc-top-reunioes-art-57",
    "handle": null,
    "sort_order": 119
  },
  {
    "id": "1c4aacab-1bf7-4d10-a854-c74252d5b318",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Comissões (art. 58)",
    "slug": "dc-top-comissoes-art-58",
    "handle": null,
    "sort_order": 120
  },
  {
    "id": "b2a64ca8-e4c7-4bdf-ab11-dd49c931e08d",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Processo legislativo (arts. 59 a 69)",
    "slug": "dc-top-processo-legislativo-arts-59-a-69",
    "handle": null,
    "sort_order": 121
  },
  {
    "id": "54449bca-e5bb-4638-ae0f-29e9630c1077",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Fiscalização contábil, financeira e orçamentária (arts. 70 a 75)",
    "slug": "dc-top-fiscalizacao-contabil-financeira-e-orcamentaria-arts-70-a-75",
    "handle": null,
    "sort_order": 122
  },
  {
    "id": "932b0906-abb3-4b5a-a7d5-025f3090aae9",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Presidente e Vice-Presidente: atribuições e responsabilidades (arts. 76 a 86)",
    "slug": "dc-top-presidente-e-vice-presidente-atribuicoes-e-responsabilidades-arts-76-a-8",
    "handle": null,
    "sort_order": 123
  },
  {
    "id": "182b955a-45a9-48bb-a055-43dca796d35a",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Ministros de Estado e Conselhos (arts. 87 a 91)",
    "slug": "dc-top-ministros-de-estado-e-conselhos-arts-87-a-91",
    "handle": null,
    "sort_order": 124
  },
  {
    "id": "c21f1fd4-5200-401f-a833-4cf868497f6c",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Poder Judiciário: disposições gerais (arts. 92 a 100)",
    "slug": "dc-top-poder-judiciario-disposicoes-gerais-arts-92-a-100",
    "handle": null,
    "sort_order": 125
  },
  {
    "id": "eba70e46-f53f-4c01-a8ad-7150a8fffd42",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Supremo Tribunal Federal - STF (arts. 101 a 103-A)",
    "slug": "dc-top-supremo-tribunal-federal-stf-arts-101-a-103-a",
    "handle": null,
    "sort_order": 126
  },
  {
    "id": "bb58d42c-8350-479e-a55b-608bbb28bf69",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Conselho Nacional de Justiça - CNJ (art. 103-B)",
    "slug": "dc-top-conselho-nacional-de-justica-cnj-art-103-b",
    "handle": null,
    "sort_order": 127
  },
  {
    "id": "60d87b5f-8cf7-42d0-a950-96046aa0946a",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Superior Tribunal de Justiça - STJ (arts. 104 e 105)",
    "slug": "dc-top-superior-tribunal-de-justica-stj-arts-104-e-105",
    "handle": null,
    "sort_order": 128
  },
  {
    "id": "1a89a61b-040b-4dbf-aea5-e814042a7ea2",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Justiça Federal (arts. 106 a 110)",
    "slug": "dc-top-justica-federal-arts-106-a-110",
    "handle": null,
    "sort_order": 129
  },
  {
    "id": "32fbfa67-bd54-4fa2-aba6-d371dde422a8",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Justiça do Trabalho (arts. 111 a 117)",
    "slug": "dc-top-justica-do-trabalho-arts-111-a-117",
    "handle": null,
    "sort_order": 130
  },
  {
    "id": "bfb69278-451d-4c37-aa37-605595f8ffe2",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Justiça Eleitoral (arts. 118 a 121)",
    "slug": "dc-top-justica-eleitoral-arts-118-a-121",
    "handle": null,
    "sort_order": 131
  },
  {
    "id": "8eeb2fdf-76d8-4a21-a7fb-0cddee52db97",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Justiça Militar (arts. 122 a 124)",
    "slug": "dc-top-justica-militar-arts-122-a-124",
    "handle": null,
    "sort_order": 132
  },
  {
    "id": "f7601d5d-c3e5-4b67-ae53-67622f74b473",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Justiça Estadual (arts. 125 e 126)",
    "slug": "dc-top-justica-estadual-arts-125-e-126",
    "handle": null,
    "sort_order": 133
  },
  {
    "id": "8676f1b6-2248-430c-a007-edbd75c9720d",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Funções essenciais à Justiça (arts. 127 a 135)",
    "slug": "dc-top-funcoes-essenciais-a-justica-arts-127-a-135",
    "handle": null,
    "sort_order": 134
  },
  {
    "id": "7ea32cac-03fe-4e38-a69c-f0c5e39964ce",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Controle de constitucionalidade",
    "slug": "dc-top-controle-de-constitucionalidade",
    "handle": null,
    "sort_order": 135
  },
  {
    "id": "0c0270b6-faa1-447e-a533-10b97c367227",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Defesa do Estado e das instituições democráticas (arts. 136 a 144)",
    "slug": "dc-top-defesa-do-estado-e-das-instituicoes-democraticas-arts-136-a-144",
    "handle": null,
    "sort_order": 136
  },
  {
    "id": "16496088-4e02-4d21-a568-537d0ff288a1",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Sistema Tributário Nacional (arts. 145 a 162)",
    "slug": "dc-top-sistema-tributario-nacional-arts-145-a-162",
    "handle": null,
    "sort_order": 137
  },
  {
    "id": "cf7d18a6-2464-450a-a8f1-720fd05d8b5a",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Finanças Públicas e Orçamentos (arts. 163 a 169)",
    "slug": "dc-top-financas-publicas-e-orcamentos-arts-163-a-169",
    "handle": null,
    "sort_order": 138
  },
  {
    "id": "a7e7c00e-f61d-43c7-a3cc-8418dc536071",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Princípios Gerais da Atividade Econômica (arts. 170 a 181)",
    "slug": "dc-top-principios-gerais-da-atividade-economica-arts-170-a-181",
    "handle": null,
    "sort_order": 139
  },
  {
    "id": "058863cb-8efc-4534-a568-2684185b8364",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Política urbana, agrária e fundiária (arts. 182 a 192)",
    "slug": "dc-top-politica-urbana-agraria-e-fundiaria-arts-182-a-192",
    "handle": null,
    "sort_order": 140
  },
  {
    "id": "e7752100-cacd-4675-abec-6a0dc2a981b4",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Seguridade Social (arts. 193 a 195)",
    "slug": "dc-top-seguridade-social-arts-193-a-195",
    "handle": null,
    "sort_order": 141
  },
  {
    "id": "94b00fb4-8dc4-43fb-aa33-8c0832bad236",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Saúde (arts. 196 a 200)",
    "slug": "dc-top-saude-arts-196-a-200",
    "handle": null,
    "sort_order": 142
  },
  {
    "id": "e974ca06-b0d5-4520-a562-3b9c83c08b88",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Previdência Social (arts. 201 e 202)",
    "slug": "dc-top-previdencia-social-arts-201-e-202",
    "handle": null,
    "sort_order": 143
  },
  {
    "id": "47150fc7-4807-4680-a242-11f410a8594b",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Assistência Social (arts. 203 e 204)",
    "slug": "dc-top-assistencia-social-arts-203-e-204",
    "handle": null,
    "sort_order": 144
  },
  {
    "id": "3f68af60-19e8-48f9-a34d-a53df58353e7",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Educação, cultura e desporto (arts. 205 a 217)",
    "slug": "dc-top-educacao-cultura-e-desporto-arts-205-a-217",
    "handle": null,
    "sort_order": 145
  },
  {
    "id": "f8677db9-9115-42ab-ad0c-df96f4596b94",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Ciência, tecnologia e inovação (arts. 218 e 219)",
    "slug": "dc-top-ciencia-tecnologia-e-inovacao-arts-218-e-219",
    "handle": null,
    "sort_order": 146
  },
  {
    "id": "4bd5cb99-5f8a-426f-aac6-6eb64d44cde2",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Comunicação social (arts. 220 a 224)",
    "slug": "dc-top-comunicacao-social-arts-220-a-224",
    "handle": null,
    "sort_order": 147
  },
  {
    "id": "2db0fde5-8312-4eb5-aa5f-1021eba259e3",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Meio ambiente (art. 225)",
    "slug": "dc-top-meio-ambiente-art-225",
    "handle": null,
    "sort_order": 148
  },
  {
    "id": "66aa1228-8d73-4f05-a3ee-e7de80fa81aa",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Família, criança, adolescente e idoso (arts. 226 a 230)",
    "slug": "dc-top-familia-crianca-adolescente-e-idoso-arts-226-a-230",
    "handle": null,
    "sort_order": 149
  },
  {
    "id": "0a8d21bc-279c-48b3-a340-ec70e7dca8ca",
    "parent_id": "40a7f1bd-0020-44a4-9089-86f944c9e6e6",
    "level": 2,
    "name": "Índios (arts. 231 e 232)",
    "slug": "dc-top-indios-arts-231-e-232",
    "handle": null,
    "sort_order": 150
  },
  {
    "id": "68d887f0-2673-49dc-a728-df97a871f71f",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Conceitos e princípios explícitos e implícitos",
    "slug": "da-top-conceitos-e-principios-explicitos-e-implicitos",
    "handle": null,
    "sort_order": 101
  },
  {
    "id": "6b2ca933-e814-44b6-aafa-dc1ddd0c61bf",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Administração Direta e Indireta, órgãos e entidades, descentralização e desconcentração",
    "slug": "da-top-administracao-direta-e-indireta-orgaos-e-entidades-descentralizacao-e-de",
    "handle": null,
    "sort_order": 102
  },
  {
    "id": "febd20ae-1acc-4231-aaf0-5a4287fd32f7",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Agências Reguladoras e Agências Executivas",
    "slug": "da-top-agencias-reguladoras-e-agencias-executivas",
    "handle": null,
    "sort_order": 103
  },
  {
    "id": "d7af599a-0d74-4550-a9bf-a0689e7786a3",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Consórcios públicos (Lei nº 11.107)",
    "slug": "da-top-consorcios-publicos-lei-n-11-107",
    "handle": null,
    "sort_order": 104
  },
  {
    "id": "4fc899f3-8098-4818-a6e7-0d07e1887384",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Decreto nº 6.017 - Regulamenta a Lei de Consórcios",
    "slug": "da-top-decreto-n-6-017-regulamenta-a-lei-de-consorcios",
    "handle": null,
    "sort_order": 105
  },
  {
    "id": "9d922de5-00ee-4cca-a2fb-2dada2946665",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Paraestatais",
    "slug": "da-top-paraestatais",
    "handle": null,
    "sort_order": 106
  },
  {
    "id": "ffd39a7b-bc18-4ef8-ae5d-d608cec7acd0",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Lei nº 9.637 - Organizações Sociais",
    "slug": "da-top-lei-n-9-637-organizacoes-sociais",
    "handle": null,
    "sort_order": 107
  },
  {
    "id": "d3a177e3-2943-409f-ae11-c87a3dd184f8",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Lei nº 9.790 - Organizações da Sociedade Civil de Interesse Público",
    "slug": "da-top-lei-n-9-790-organizacoes-da-sociedade-civil-de-interesse-publico",
    "handle": null,
    "sort_order": 108
  },
  {
    "id": "5bddfefd-11a1-4da4-a9a0-277c62d92a9d",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Poderes administrativos",
    "slug": "da-top-poderes-administrativos",
    "handle": null,
    "sort_order": 109
  },
  {
    "id": "5f5f50dc-8f15-4b49-a5fa-009fb3b15d8c",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Atos administrativos (parte 1)",
    "slug": "da-top-atos-administrativos-parte-1",
    "handle": null,
    "sort_order": 110
  },
  {
    "id": "0f6ad589-c397-4c9e-a2c3-ab8e92a2c6da",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Atos administrativos (parte 2)",
    "slug": "da-top-atos-administrativos-parte-2",
    "handle": null,
    "sort_order": 111
  },
  {
    "id": "67ec5161-7167-4bce-ac67-96698066fe9d",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Controle da Administração Pública",
    "slug": "da-top-controle-da-administracao-publica",
    "handle": null,
    "sort_order": 112
  },
  {
    "id": "7bb80be3-22c5-44dd-a4ef-fd58d210a1b0",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Controle externo e procedimentos de tomada de contas",
    "slug": "da-top-controle-externo-e-procedimentos-de-tomada-de-contas",
    "handle": null,
    "sort_order": 113
  },
  {
    "id": "0cca9566-f511-4de4-a558-da85253f09f8",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Responsabilidade civil do Estado",
    "slug": "da-top-responsabilidade-civil-do-estado",
    "handle": null,
    "sort_order": 114
  },
  {
    "id": "9d8c4b12-e7dc-426a-ace8-11c7fe1928f1",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Intervenção do Estado na propriedade",
    "slug": "da-top-intervencao-do-estado-na-propriedade",
    "handle": null,
    "sort_order": 115
  },
  {
    "id": "d6ba71fe-ce04-4a20-a028-17a82b286a7b",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Bens públicos",
    "slug": "da-top-bens-publicos",
    "handle": null,
    "sort_order": 116
  },
  {
    "id": "4dc7aee4-4b32-4df6-aea3-ffb6921d5507",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Agentes públicos",
    "slug": "da-top-agentes-publicos",
    "handle": null,
    "sort_order": 117
  },
  {
    "id": "5e44596f-2447-446e-aad8-0c0798dbbdb3",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Regime dos servidores públicos (Lei nº 8.112) - arts. 1º a 39",
    "slug": "da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-1-a-39",
    "handle": null,
    "sort_order": 118
  },
  {
    "id": "7c8b7abb-ef17-4621-a48c-6404f41e7fc9",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Regime dos servidores públicos (Lei nº 8.112) - arts. 40 a 80",
    "slug": "da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-40-a-80",
    "handle": null,
    "sort_order": 119
  },
  {
    "id": "7f6f201c-6182-4caa-a829-44c6f7a5ab61",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Regime dos servidores públicos (Lei nº 8.112) - arts. 81 a 115",
    "slug": "da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-81-a-115",
    "handle": null,
    "sort_order": 120
  },
  {
    "id": "b63c0e08-7ae4-4ef9-ac77-33500466102a",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Regime dos servidores públicos (Lei nº 8.112) - arts. 116 a 142",
    "slug": "da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-116-a-142",
    "handle": null,
    "sort_order": 121
  },
  {
    "id": "28bbf870-dfdf-465d-a8a8-6ea989b681e4",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Regime dos servidores públicos (Lei nº 8.112) - arts. 143 a 253",
    "slug": "da-top-regime-dos-servidores-publicos-lei-n-8-112-arts-143-a-253",
    "handle": null,
    "sort_order": 122
  },
  {
    "id": "75d18295-ac63-465f-a301-2a0c50e01a06",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Licitações (Lei nº 14.133) - arts. 1º a 17",
    "slug": "da-top-licitacoes-lei-n-14-133-arts-1-a-17",
    "handle": null,
    "sort_order": 123
  },
  {
    "id": "d52632a7-9e9a-4449-ac67-f212ce82e448",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Licitações (Lei nº 14.133) - arts. 18 a 71",
    "slug": "da-top-licitacoes-lei-n-14-133-arts-18-a-71",
    "handle": null,
    "sort_order": 124
  },
  {
    "id": "0cd8c4a3-e0ee-4e79-a7fa-7b834e76eb61",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Licitações (Lei nº 14.133) - arts. 72 a 88",
    "slug": "da-top-licitacoes-lei-n-14-133-arts-72-a-88",
    "handle": null,
    "sort_order": 125
  },
  {
    "id": "6c01d9cb-455c-4727-a336-aa82b3ff8f9a",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Contratos Administrativos (Lei nº 14.133) - arts. 89 a 154",
    "slug": "da-top-contratos-administrativos-lei-n-14-133-arts-89-a-154",
    "handle": null,
    "sort_order": 126
  },
  {
    "id": "764632bf-41f9-4757-a0ed-3191fcc49121",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Contratos Administrativos (Lei nº 14.133) - arts. 155 a 194",
    "slug": "da-top-contratos-administrativos-lei-n-14-133-arts-155-a-194",
    "handle": null,
    "sort_order": 127
  },
  {
    "id": "28dfca47-c3a1-467e-a3e7-5d5fb685a0af",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Decreto nº 10.024 - Pregão Eletrônico",
    "slug": "da-top-decreto-n-10-024-pregao-eletronico",
    "handle": null,
    "sort_order": 128
  },
  {
    "id": "8673a175-a7ba-4f80-a5c6-068a0e9e98cf",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Gestão e fiscalização de contratos (Decreto nº 11.246)",
    "slug": "da-top-gestao-e-fiscalizacao-de-contratos-decreto-n-11-246",
    "handle": null,
    "sort_order": 129
  },
  {
    "id": "6daee80b-feec-455b-a9ff-6186f46cce80",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Sistema de Registro de Preços (Decreto nº 11.462)",
    "slug": "da-top-sistema-de-registro-de-precos-decreto-n-11-462",
    "handle": null,
    "sort_order": 130
  },
  {
    "id": "a8715d58-b067-4329-a647-b8bfcc097207",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Convênios (Decreto nº 11.531)",
    "slug": "da-top-convenios-decreto-n-11-531",
    "handle": null,
    "sort_order": 131
  },
  {
    "id": "151eb68f-c3f2-48db-a724-efd471effcdc",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Credenciamento (Decreto nº 11.878)",
    "slug": "da-top-credenciamento-decreto-n-11-878",
    "handle": null,
    "sort_order": 132
  },
  {
    "id": "ceb02009-9592-4f13-a89d-f8a5878696fc",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Parcerias com as organizações da sociedade civil (Lei nº 13.019)",
    "slug": "da-top-parcerias-com-as-organizacoes-da-sociedade-civil-lei-n-13-019",
    "handle": null,
    "sort_order": 133
  },
  {
    "id": "c2f9f7d4-ccfd-4583-a12c-7b716cbaa7d7",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Prorrogação e relicitação dos contratos de parceria (Lei nº 13.448)",
    "slug": "da-top-prorrogacao-e-relicitacao-dos-contratos-de-parceria-lei-n-13-448",
    "handle": null,
    "sort_order": 134
  },
  {
    "id": "56eccdfd-2a93-4b86-a354-e6a175505518",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Resolução CNJ nº 347 - Política de Governança das Contratações",
    "slug": "da-top-resolucao-cnj-n-347-politica-de-governanca-das-contratacoes",
    "handle": null,
    "sort_order": 135
  },
  {
    "id": "b8784593-063d-4996-aacc-70a337772548",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Serviços públicos (Lei nº 8.987)",
    "slug": "da-top-servicos-publicos-lei-n-8-987",
    "handle": null,
    "sort_order": 136
  },
  {
    "id": "78d1e44d-ebc1-4dd5-aacc-02d2ef0d499c",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Parcerias público-privadas (Lei nº 11.079)",
    "slug": "da-top-parcerias-publico-privadas-lei-n-11-079",
    "handle": null,
    "sort_order": 137
  },
  {
    "id": "8bf700de-6cbf-4971-ab4f-1ba604202e31",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Direitos dos usuários de serviços públicos (Lei nº 13.460)",
    "slug": "da-top-direitos-dos-usuarios-de-servicos-publicos-lei-n-13-460",
    "handle": null,
    "sort_order": 138
  },
  {
    "id": "3e5392c2-1938-4a06-a01c-62073785314a",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Processo administrativo federal (Lei nº 9.784)",
    "slug": "da-top-processo-administrativo-federal-lei-n-9-784",
    "handle": null,
    "sort_order": 139
  },
  {
    "id": "02610bc4-b191-4f53-ad90-d0d1f13db8fa",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Improbidade administrativa (Lei nº 8.429)",
    "slug": "da-top-improbidade-administrativa-lei-n-8-429",
    "handle": null,
    "sort_order": 140
  },
  {
    "id": "acc22cce-f5c6-4b01-ad4d-6516fdf37c98",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Decreto-Lei nº 4.657 - Lei de Introdução às Normas do Direito Brasileiro (LINDB)",
    "slug": "da-top-decreto-lei-n-4-657-lei-de-introducao-as-normas-do-direito-brasileiro-li",
    "handle": null,
    "sort_order": 141
  },
  {
    "id": "82894ad6-95b8-4b62-abf4-7dc2ff31590c",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Decreto nº 9.830 - Regulamenta a LINDB",
    "slug": "da-top-decreto-n-9-830-regulamenta-a-lindb",
    "handle": null,
    "sort_order": 142
  },
  {
    "id": "3b41c0ea-d4d4-429a-add2-bef77d2f81ac",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Lei nº 11.416 - Plano de Carreira no Judiciário Federal",
    "slug": "da-top-lei-n-11-416-plano-de-carreira-no-judiciario-federal",
    "handle": null,
    "sort_order": 143
  },
  {
    "id": "d1a90b4c-8ba9-4c87-aa9c-c841721c0d98",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Lei nº 12.527 - Lei de Acesso à Informação (LAI)",
    "slug": "da-top-lei-n-12-527-lei-de-acesso-a-informacao-lai",
    "handle": null,
    "sort_order": 144
  },
  {
    "id": "f3f89125-1530-49f8-ab11-3f81038eab6b",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Lei Anticorrupção (Lei nº 12.846)",
    "slug": "da-top-lei-anticorrupcao-lei-n-12-846",
    "handle": null,
    "sort_order": 145
  },
  {
    "id": "35c11d05-e436-492e-a3ad-4de78ee8715a",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Lei Geral de Proteção de Dados - LGPD (Lei nº 13.709)",
    "slug": "da-top-lei-geral-de-protecao-de-dados-lgpd-lei-n-13-709",
    "handle": null,
    "sort_order": 146
  },
  {
    "id": "f3b8f9ce-62f7-4fe6-a320-bf8f07d0c37f",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Desburocratização e simplificação (Lei nº 13.726)",
    "slug": "da-top-desburocratizacao-e-simplificacao-lei-n-13-726",
    "handle": null,
    "sort_order": 147
  },
  {
    "id": "c2696433-92cc-4433-aba9-3cf3003d2219",
    "parent_id": "c94822a2-0a15-44cc-b882-3cb50b7c279d",
    "level": 2,
    "name": "Lei nº 13.869 - Abuso de autoridade",
    "slug": "da-top-lei-n-13-869-abuso-de-autoridade",
    "handle": null,
    "sort_order": 148
  },
  {
    "id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "parent_id": null,
    "level": 1,
    "name": "Administração",
    "slug": "administracao",
    "handle": "@papiro.administracao",
    "sort_order": 9
  },
  {
    "id": "ab7141c1-bcfc-4ecf-a492-1bd4382e82fd",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Conceitos introdutórios",
    "slug": "adm-top-conceitos-introdutorios",
    "handle": null,
    "sort_order": 101
  },
  {
    "id": "5cebc25f-c481-476c-a6bc-6abd1ae5b722",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Teorias de administração",
    "slug": "adm-top-teorias-de-administracao",
    "handle": null,
    "sort_order": 102
  },
  {
    "id": "72a28bb3-94d7-411d-a3e2-304c2836f950",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Funções da administração",
    "slug": "adm-top-funcoes-da-administracao",
    "handle": null,
    "sort_order": 103
  },
  {
    "id": "1a7196cf-f9eb-4370-aab4-78eff17e18dc",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Missão, Visão, Valores, SWOT, BSC e OKR",
    "slug": "adm-top-missao-visao-valores-swot-bsc-e-okr",
    "handle": null,
    "sort_order": 104
  },
  {
    "id": "ca2be315-4a2d-4107-a459-25fa658cc4c2",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Estratégia, 5 Forças, Matriz BCG e Alianças",
    "slug": "adm-top-estrategia-5-forcas-matriz-bcg-e-aliancas",
    "handle": null,
    "sort_order": 105
  },
  {
    "id": "c1c05278-3cdd-4108-ad6a-6a0725e22e16",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Organização, estrutura e departamentalização",
    "slug": "adm-top-organizacao-estrutura-e-departamentalizacao",
    "handle": null,
    "sort_order": 106
  },
  {
    "id": "5fa6ed69-7f0c-427c-ab85-79dcaa1b29cb",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Comportamento, cultura, clima e mudança organizacional",
    "slug": "adm-top-comportamento-cultura-clima-e-mudanca-organizacional",
    "handle": null,
    "sort_order": 107
  },
  {
    "id": "109ea6d7-d3f8-4e25-a0c4-6eec08d4d5cf",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Liderança",
    "slug": "adm-top-lideranca",
    "handle": null,
    "sort_order": 108
  },
  {
    "id": "c2ab0a3f-78e3-493c-a227-836fb43c0488",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Motivação",
    "slug": "adm-top-motivacao",
    "handle": null,
    "sort_order": 109
  },
  {
    "id": "cc66a8c7-d42a-497d-ae99-97e26a690f62",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Controle",
    "slug": "adm-top-controle",
    "handle": null,
    "sort_order": 110
  },
  {
    "id": "e74e8b68-5e9c-42b2-ae3c-fa7bda701445",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão da qualidade",
    "slug": "adm-top-gestao-da-qualidade",
    "handle": null,
    "sort_order": 111
  },
  {
    "id": "f6cbd86b-a857-4c2f-abf1-4bb377039996",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Evolução da Administração Pública no Brasil",
    "slug": "adm-top-evolucao-da-administracao-publica-no-brasil",
    "handle": null,
    "sort_order": 112
  },
  {
    "id": "a9ad1c64-dd70-44d3-acf6-1da54f9ae818",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Convergências e diferenças (gestão pública x gestão privada)",
    "slug": "adm-top-convergencias-e-diferencas-gestao-publica-x-gestao-privada",
    "handle": null,
    "sort_order": 113
  },
  {
    "id": "22ec9830-61f6-4b55-a323-496b1e4b36f1",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Excelência nos serviços públicos e gestão por resultados",
    "slug": "adm-top-excelencia-nos-servicos-publicos-e-gestao-por-resultados",
    "handle": null,
    "sort_order": 114
  },
  {
    "id": "af993f9e-2342-40c6-a4da-ee2842969208",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Governabilidade, governança e accountability",
    "slug": "adm-top-governabilidade-governanca-e-accountability",
    "handle": null,
    "sort_order": 115
  },
  {
    "id": "aa8e9ec9-991e-4b7d-a5d4-3e10e01e0077",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão de contratos",
    "slug": "adm-top-gestao-de-contratos",
    "handle": null,
    "sort_order": 116
  },
  {
    "id": "a7441c38-6798-4ba8-ac98-7a2783992c1d",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão de pessoas",
    "slug": "adm-top-gestao-de-pessoas",
    "handle": null,
    "sort_order": 117
  },
  {
    "id": "a9acd1d1-850a-4a4b-a77f-4bdbd1f3b712",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão de desempenho",
    "slug": "adm-top-gestao-de-desempenho",
    "handle": null,
    "sort_order": 118
  },
  {
    "id": "97d08f79-fb50-4e24-a1ee-6f2b8709c2c5",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão por competências",
    "slug": "adm-top-gestao-por-competencias",
    "handle": null,
    "sort_order": 119
  },
  {
    "id": "57b159a4-4159-4d91-a0ae-aa6791620cde",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão do conhecimento",
    "slug": "adm-top-gestao-do-conhecimento",
    "handle": null,
    "sort_order": 120
  },
  {
    "id": "178d6184-7789-42f0-a8eb-31ab16a8755c",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão de conflitos",
    "slug": "adm-top-gestao-de-conflitos",
    "handle": null,
    "sort_order": 121
  },
  {
    "id": "5a254dbc-b167-477f-a05a-65a46b5cbca8",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Equipes e grupos de trabalho",
    "slug": "adm-top-equipes-e-grupos-de-trabalho",
    "handle": null,
    "sort_order": 122
  },
  {
    "id": "91eababb-c015-40fe-ab65-e01b5afa5550",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão de processos",
    "slug": "adm-top-gestao-de-processos",
    "handle": null,
    "sort_order": 123
  },
  {
    "id": "58fa4d36-2e23-4afd-a7d4-b07412db9b64",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Gestão de projetos e gestão de riscos",
    "slug": "adm-top-gestao-de-projetos-e-gestao-de-riscos",
    "handle": null,
    "sort_order": 124
  },
  {
    "id": "79a4cea4-f1f7-44e4-a51d-4ef0d3bc1312",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Comunicação",
    "slug": "adm-top-comunicacao",
    "handle": null,
    "sort_order": 125
  },
  {
    "id": "2378c7ed-6eee-4a5c-a195-1e9a65bfac23",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Processo decisório",
    "slug": "adm-top-processo-decisorio",
    "handle": null,
    "sort_order": 126
  },
  {
    "id": "c615300c-9b43-460d-a42f-0c42a2241f43",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Atendimento ao público",
    "slug": "adm-top-atendimento-ao-publico",
    "handle": null,
    "sort_order": 127
  },
  {
    "id": "a2d051dc-04f8-47bd-a21e-0dc5f0e465e2",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Noções de Gestão de materiais",
    "slug": "adm-top-nocoes-de-gestao-de-materiais",
    "handle": null,
    "sort_order": 128
  },
  {
    "id": "14761be1-fe05-4a85-abaf-3d6550b278b8",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Noções de Arquivologia",
    "slug": "adm-top-nocoes-de-arquivologia",
    "handle": null,
    "sort_order": 129
  },
  {
    "id": "b3c643fa-f803-4d35-a0b1-804bdee3c8fa",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Decreto nº 1.171 - Ética",
    "slug": "adm-top-decreto-n-1-171-etica",
    "handle": null,
    "sort_order": 130
  },
  {
    "id": "bb686d15-59b5-493d-ae06-b5f6de3b6ddc",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Decreto nº 9.094 - Simplificação do atendimento",
    "slug": "adm-top-decreto-n-9-094-simplificacao-do-atendimento",
    "handle": null,
    "sort_order": 131
  },
  {
    "id": "55bcc3b9-9f32-4533-a280-715e5e4ffef3",
    "parent_id": "aac8208a-a3ce-4c61-a789-93d4c8027805",
    "level": 2,
    "name": "Lei nº 12.527 - Lei de Acesso à Informação (LAI)",
    "slug": "adm-top-lei-n-12-527-lei-de-acesso-a-informacao-lai",
    "handle": null,
    "sort_order": 132
  },
  {
    "id": "94262e24-86d6-4754-ad90-a5df6d7ce91e",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Introdução e princípios processuais penais",
    "slug": "dpp-top-introducao-e-principios-processuais-penais",
    "handle": null,
    "sort_order": 101
  },
  {
    "id": "48cc8c6f-8bd8-4e89-acdb-5333fda120eb",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Disposições preliminares (arts. 1º ao 3º-F)",
    "slug": "dpp-top-disposicoes-preliminares-arts-1-ao-3-f",
    "handle": null,
    "sort_order": 102
  },
  {
    "id": "f50bdb8e-3c7a-4597-add1-41deb682610a",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Inquérito policial (arts. 4º ao 23)",
    "slug": "dpp-top-inquerito-policial-arts-4-ao-23",
    "handle": null,
    "sort_order": 103
  },
  {
    "id": "d2b09e7d-ca8f-4148-aa44-4510e03550bc",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Ação penal (arts. 24 a 62)",
    "slug": "dpp-top-acao-penal-arts-24-a-62",
    "handle": null,
    "sort_order": 104
  },
  {
    "id": "43e7995d-e8c2-4060-a988-9aacaefd02e8",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Ação civil ex delicto (arts. 63 a 68)",
    "slug": "dpp-top-acao-civil-ex-delicto-arts-63-a-68",
    "handle": null,
    "sort_order": 105
  },
  {
    "id": "3e37e223-d450-4dc8-a3ca-51b9cd410a5c",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Competência processual penal (arts. 69 a 91)",
    "slug": "dpp-top-competencia-processual-penal-arts-69-a-91",
    "handle": null,
    "sort_order": 106
  },
  {
    "id": "b46260b7-16a0-4597-a7b8-910629b646bc",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Questões e processos incidentes (arts. 92 a 154)",
    "slug": "dpp-top-questoes-e-processos-incidentes-arts-92-a-154",
    "handle": null,
    "sort_order": 107
  },
  {
    "id": "a62b0e21-8069-4644-aa67-f267bff1a553",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Prova (arts. 155 a 250)",
    "slug": "dpp-top-prova-arts-155-a-250",
    "handle": null,
    "sort_order": 108
  },
  {
    "id": "aebe8c6d-68b5-465e-a0fe-0192b40fa0a5",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Sujeitos do processo penal (arts. 251 a 281)",
    "slug": "dpp-top-sujeitos-do-processo-penal-arts-251-a-281",
    "handle": null,
    "sort_order": 109
  },
  {
    "id": "6aa6a292-3ea4-413f-a099-d4d7fc66aafd",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Prisão, medidas cautelares e liberdade provisória (arts. 282 a 350)",
    "slug": "dpp-top-prisao-medidas-cautelares-e-liberdade-provisoria-arts-282-a-350",
    "handle": null,
    "sort_order": 110
  },
  {
    "id": "3e33b03b-99f3-45d8-a5ae-798a0d59ca2e",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Comunicação dos atos processuais, citações e intimações (arts. 351 a 372)",
    "slug": "dpp-top-comunicacao-dos-atos-processuais-citacoes-e-intimacoes-arts-351-a-372",
    "handle": null,
    "sort_order": 111
  },
  {
    "id": "130fc97c-c87b-444e-ae36-37eb5bf6d4b4",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Sentença (arts. 381 a 393)",
    "slug": "dpp-top-sentenca-arts-381-a-393",
    "handle": null,
    "sort_order": 112
  },
  {
    "id": "4449afd3-5338-458a-ac33-c88374a430d4",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Processo comum, instrução criminal e Tribunal do Júri (arts. 394 a 497)",
    "slug": "dpp-top-processo-comum-instrucao-criminal-e-tribunal-do-juri-arts-394-a-497",
    "handle": null,
    "sort_order": 113
  },
  {
    "id": "35021531-5243-4f2d-a69a-f5df4dabdf63",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Processos especiais (arts. 513 a 555)",
    "slug": "dpp-top-processos-especiais-arts-513-a-555",
    "handle": null,
    "sort_order": 114
  },
  {
    "id": "6576aa36-d8ef-430c-a162-85a77fde33cd",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Nulidades (arts. 563 a 573)",
    "slug": "dpp-top-nulidades-arts-563-a-573",
    "handle": null,
    "sort_order": 115
  },
  {
    "id": "460acf0f-2421-4458-aba9-e7cd6aee5c5c",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Recursos, apelação e revisão (arts. 574 a 646)",
    "slug": "dpp-top-recursos-apelacao-e-revisao-arts-574-a-646",
    "handle": null,
    "sort_order": 116
  },
  {
    "id": "2b141870-f194-4bf7-a85f-675e95e62223",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Habeas Corpus (arts. 647 a 667)",
    "slug": "dpp-top-habeas-corpus-arts-647-a-667",
    "handle": null,
    "sort_order": 117
  },
  {
    "id": "6b12ee97-4da5-4837-a8a1-2617cdf31385",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Disposições gerais (arts. 791 a 811)",
    "slug": "dpp-top-disposicoes-gerais-arts-791-a-811",
    "handle": null,
    "sort_order": 118
  },
  {
    "id": "589720bd-f7b4-41fd-a3f8-6a47fc553b52",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Lei nº 7.210 - Lei de Execução Penal",
    "slug": "dpp-top-lei-n-7-210-lei-de-execucao-penal",
    "handle": null,
    "sort_order": 119
  },
  {
    "id": "929f2e1d-caeb-447c-a745-ee681ab4e03c",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Lei nº 8.038 - Ação penal originária dos tribunais",
    "slug": "dpp-top-lei-n-8-038-acao-penal-originaria-dos-tribunais",
    "handle": null,
    "sort_order": 120
  },
  {
    "id": "d8a8647f-2fc8-461b-a0a6-c68091470a3e",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Lei nº 9.099 - Juizados Especiais Criminais",
    "slug": "dpp-top-lei-n-9-099-juizados-especiais-criminais",
    "handle": null,
    "sort_order": 121
  },
  {
    "id": "d9d8871b-d183-4468-ab23-1f78268f9963",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Lei nº 9.296 - Interceptação telefônica",
    "slug": "dpp-top-lei-n-9-296-interceptacao-telefonica",
    "handle": null,
    "sort_order": 122
  },
  {
    "id": "10a501c5-9b28-4a0d-a4ca-72e2f8962d09",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Lei nº 9.613 - Lavagem de dinheiro",
    "slug": "dpp-top-lei-n-9-613-lavagem-de-dinheiro",
    "handle": null,
    "sort_order": 123
  },
  {
    "id": "5c8ff584-ee89-4fe7-af2c-7ba7aad4d165",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Lei nº 9.807 - Proteção a testemunhas",
    "slug": "dpp-top-lei-n-9-807-protecao-a-testemunhas",
    "handle": null,
    "sort_order": 124
  },
  {
    "id": "0bd236e7-df45-4192-aa94-2520c727c0c2",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Lei nº 10.259 - Juizados Especiais Federais",
    "slug": "dpp-top-lei-n-10-259-juizados-especiais-federais",
    "handle": null,
    "sort_order": 125
  },
  {
    "id": "92c0c369-e329-445b-ac22-d8694b061ee1",
    "parent_id": "89dbc4c6-3801-44d6-82bb-8ded8e96832c",
    "level": 2,
    "name": "Lei nº 12.016 - Mandado de Segurança",
    "slug": "dpp-top-lei-n-12-016-mandado-de-seguranca",
    "handle": null,
    "sort_order": 126
  },
  {
    "id": "62c52c69-4e36-4a99-aceb-ffadecf9dff7",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Princípios do Direito Penal",
    "slug": "dp-top-principios-do-direito-penal",
    "handle": null,
    "sort_order": 101
  },
  {
    "id": "6468de5f-c822-470b-a45c-f3820fa66358",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei penal (arts. 1º a 12)",
    "slug": "dp-top-lei-penal-arts-1-a-12",
    "handle": null,
    "sort_order": 102
  },
  {
    "id": "c853b75a-20ba-4185-adb2-38e5faf5eb43",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Tipicidade, elementos do fato típico e caminho do crime (arts. 13 a 22)",
    "slug": "dp-top-tipicidade-elementos-do-fato-tipico-e-caminho-do-crime-arts-13-a-22",
    "handle": null,
    "sort_order": 103
  },
  {
    "id": "4593f736-1949-4aee-aefc-bf561f0c4de8",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Ilicitude (ou antijuridicidade) e suas excludentes (arts. 23 a 25)",
    "slug": "dp-top-ilicitude-ou-antijuridicidade-e-suas-excludentes-arts-23-a-25",
    "handle": null,
    "sort_order": 104
  },
  {
    "id": "da364e1a-217a-44d3-ad60-32b4ee136384",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Culpabilidade e imputabilidade penal (arts. 26 e 28)",
    "slug": "dp-top-culpabilidade-e-imputabilidade-penal-arts-26-e-28",
    "handle": null,
    "sort_order": 105
  },
  {
    "id": "b6c0ab28-741c-4c76-ab3b-3ddd338d7782",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Concurso de pessoas",
    "slug": "dp-top-concurso-de-pessoas",
    "handle": null,
    "sort_order": 106
  },
  {
    "id": "0cc6e52b-1f55-4f8f-aa87-50c3c1ce357b",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Espécies de pena (arts. 32 ao 58)",
    "slug": "dp-top-especies-de-pena-arts-32-ao-58",
    "handle": null,
    "sort_order": 107
  },
  {
    "id": "d193b924-7035-40ff-ab10-b7ad5e3a0694",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Aplicação da pena e concurso de crimes (arts. 59 ao 76)",
    "slug": "dp-top-aplicacao-da-pena-e-concurso-de-crimes-arts-59-ao-76",
    "handle": null,
    "sort_order": 108
  },
  {
    "id": "ae9a6b49-f738-4a89-a132-31be7fb16ee3",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Suspensão condicional da pena (arts. 77 a 82)",
    "slug": "dp-top-suspensao-condicional-da-pena-arts-77-a-82",
    "handle": null,
    "sort_order": 109
  },
  {
    "id": "34a4ccee-89f3-4a56-abaf-43f703aa8b69",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Livramento condicional (arts. 83 a 90)",
    "slug": "dp-top-livramento-condicional-arts-83-a-90",
    "handle": null,
    "sort_order": 110
  },
  {
    "id": "fa40be7c-6de8-4564-ae78-9e9e279a24b6",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Efeitos da condenação (arts. 91 a 92)",
    "slug": "dp-top-efeitos-da-condenacao-arts-91-a-92",
    "handle": null,
    "sort_order": 111
  },
  {
    "id": "c8247739-02a8-4c97-a322-e943955729db",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Reabilitação (arts. 93 a 95)",
    "slug": "dp-top-reabilitacao-arts-93-a-95",
    "handle": null,
    "sort_order": 112
  },
  {
    "id": "9dcdc315-25dd-4be1-ae1c-f61d063e8b51",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Medidas de segurança (arts. 96 a 99)",
    "slug": "dp-top-medidas-de-seguranca-arts-96-a-99",
    "handle": null,
    "sort_order": 113
  },
  {
    "id": "0302f293-33c2-4cfb-a5e4-84d52dfa2a0b",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Ação penal (arts. 100 a 106)",
    "slug": "dp-top-acao-penal-arts-100-a-106",
    "handle": null,
    "sort_order": 114
  },
  {
    "id": "6855d505-3987-4c06-aa14-9c208edb4e08",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Extinção da punibilidade (arts. 107 a 120)",
    "slug": "dp-top-extincao-da-punibilidade-arts-107-a-120",
    "handle": null,
    "sort_order": 115
  },
  {
    "id": "0332a052-14b0-4efc-a7b7-2f443cab28f1",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra a Pessoa (arts. 121 a 154-B)",
    "slug": "dp-top-crimes-contra-a-pessoa-arts-121-a-154-b",
    "handle": null,
    "sort_order": 116
  },
  {
    "id": "94a72ebd-dcc1-4dce-acc1-e6a1bfa42dc6",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra o Patrimônio (arts. 155 a 183)",
    "slug": "dp-top-crimes-contra-o-patrimonio-arts-155-a-183",
    "handle": null,
    "sort_order": 117
  },
  {
    "id": "318fe47d-a186-4e4e-a058-32e09f40ace0",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra a Propriedade Imaterial (arts. 184 a 186)",
    "slug": "dp-top-crimes-contra-a-propriedade-imaterial-arts-184-a-186",
    "handle": null,
    "sort_order": 118
  },
  {
    "id": "d2f605bd-d9de-407d-aa70-67d16db68b69",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra o Sentimento Religioso e contra o Respeito aos Mortos (arts. 208 a 212)",
    "slug": "dp-top-crimes-contra-o-sentimento-religioso-e-contra-o-respeito-aos-mortos-arts",
    "handle": null,
    "sort_order": 119
  },
  {
    "id": "aedd2ced-b34d-4e71-a415-5e866ec75036",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra a Dignidade Sexual (arts. 213 a 234-C)",
    "slug": "dp-top-crimes-contra-a-dignidade-sexual-arts-213-a-234-c",
    "handle": null,
    "sort_order": 120
  },
  {
    "id": "1b8da831-f223-434d-af46-f2224058d564",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra a Família (arts. 235 a 249)",
    "slug": "dp-top-crimes-contra-a-familia-arts-235-a-249",
    "handle": null,
    "sort_order": 121
  },
  {
    "id": "b9aa9e4b-72be-4d8b-a769-c480e886f9de",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra a Incolumidade Pública (arts. 250 a 285)",
    "slug": "dp-top-crimes-contra-a-incolumidade-publica-arts-250-a-285",
    "handle": null,
    "sort_order": 122
  },
  {
    "id": "a26d038e-2f74-4a78-a7c2-6ad40c8ea1dc",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra a Paz Pública (arts. 286 a 288-A)",
    "slug": "dp-top-crimes-contra-a-paz-publica-arts-286-a-288-a",
    "handle": null,
    "sort_order": 123
  },
  {
    "id": "ca572dd7-ed96-44de-a890-d732f147565e",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra a Fé Pública (arts. 289 a 311-A)",
    "slug": "dp-top-crimes-contra-a-fe-publica-arts-289-a-311-a",
    "handle": null,
    "sort_order": 124
  },
  {
    "id": "9e51961d-6899-4394-ab40-3e5c9172923b",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra a Administração Pública (arts. 312 a 359-H)",
    "slug": "dp-top-crimes-contra-a-administracao-publica-arts-312-a-359-h",
    "handle": null,
    "sort_order": 125
  },
  {
    "id": "1e2e65cf-8e7b-487e-af76-783b6e177fdd",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Crimes contra o Estado Democrático de Direito (arts. 359-I a 359-T)",
    "slug": "dp-top-crimes-contra-o-estado-democratico-de-direito-arts-359-i-a-359-t",
    "handle": null,
    "sort_order": 126
  },
  {
    "id": "62221c59-c146-49de-acbc-c498a0cf82ab",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 1.079 - Crimes de responsabilidade",
    "slug": "dp-top-lei-n-1-079-crimes-de-responsabilidade",
    "handle": null,
    "sort_order": 127
  },
  {
    "id": "b168df9c-126b-4d31-a3ad-75b0ca6d6c15",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 7.210 - Lei de Execução Penal",
    "slug": "dp-top-lei-n-7-210-lei-de-execucao-penal",
    "handle": null,
    "sort_order": 128
  },
  {
    "id": "a6338ebc-fd53-4d49-a648-4e8e848c63db",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 7.716 - Preconceito de raça ou cor",
    "slug": "dp-top-lei-n-7-716-preconceito-de-raca-ou-cor",
    "handle": null,
    "sort_order": 129
  },
  {
    "id": "3194de90-191a-4894-a6fd-b81da0ec60ef",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 8.069 - Estatuto da Criança e do Adolescente",
    "slug": "dp-top-lei-n-8-069-estatuto-da-crianca-e-do-adolescente",
    "handle": null,
    "sort_order": 130
  },
  {
    "id": "022c7d64-cdb2-4374-a7e8-521599a9373b",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 8.072 - Crimes hediondos",
    "slug": "dp-top-lei-n-8-072-crimes-hediondos",
    "handle": null,
    "sort_order": 131
  },
  {
    "id": "c3e82c1c-249c-4ca7-ab61-8cc84c8d8090",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 8.137 - Crimes contra a ordem tributária",
    "slug": "dp-top-lei-n-8-137-crimes-contra-a-ordem-tributaria",
    "handle": null,
    "sort_order": 132
  },
  {
    "id": "2618c50a-5f71-43c1-a1ef-bfdce3b4e214",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 9.296 - Interceptação telefônica",
    "slug": "dp-top-lei-n-9-296-interceptacao-telefonica",
    "handle": null,
    "sort_order": 133
  },
  {
    "id": "f544cc0b-34ed-4b0f-af2b-9e63a766c96f",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 9.455 - Crimes de tortura",
    "slug": "dp-top-lei-n-9-455-crimes-de-tortura",
    "handle": null,
    "sort_order": 134
  },
  {
    "id": "ac59a3d2-9d38-416e-abed-5f9aff0910a5",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 9.503 - Crimes de trânsito",
    "slug": "dp-top-lei-n-9-503-crimes-de-transito",
    "handle": null,
    "sort_order": 135
  },
  {
    "id": "dbc3e1c0-92c8-41cc-a29e-94b1bcba37a3",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 9.605 - Crimes ambientais",
    "slug": "dp-top-lei-n-9-605-crimes-ambientais",
    "handle": null,
    "sort_order": 136
  },
  {
    "id": "7f66e278-5def-4de8-ac66-a3b458334f99",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 9.613 - Lavagem de dinheiro",
    "slug": "dp-top-lei-n-9-613-lavagem-de-dinheiro",
    "handle": null,
    "sort_order": 137
  },
  {
    "id": "b661c833-7611-4831-a154-1ad43fb22a98",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 10.741 - Estatuto da Pessoa Idosa",
    "slug": "dp-top-lei-n-10-741-estatuto-da-pessoa-idosa",
    "handle": null,
    "sort_order": 138
  },
  {
    "id": "e9f78f33-6d7b-4ae2-acbf-e36ea3887c5d",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 10.826 - Estatuto do desarmamento",
    "slug": "dp-top-lei-n-10-826-estatuto-do-desarmamento",
    "handle": null,
    "sort_order": 139
  },
  {
    "id": "0efbab69-910f-451d-a386-c120e8f6cc8a",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 11.340 - Violência contra a mulher (Lei Maria da Penha)",
    "slug": "dp-top-lei-n-11-340-violencia-contra-a-mulher-lei-maria-da-penha",
    "handle": null,
    "sort_order": 140
  },
  {
    "id": "216a6942-e61e-4769-a078-f73aad30cdfc",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 11.343 - Lei de drogas",
    "slug": "dp-top-lei-n-11-343-lei-de-drogas",
    "handle": null,
    "sort_order": 141
  },
  {
    "id": "d8a9f0fa-b5ce-48aa-a75e-c01b3a141c4e",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 12.850 - Crime organizado",
    "slug": "dp-top-lei-n-12-850-crime-organizado",
    "handle": null,
    "sort_order": 142
  },
  {
    "id": "d9e3701b-1054-4776-aac6-8cb357951350",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 13.146 - Estatuto da Pessoa com Deficiência",
    "slug": "dp-top-lei-n-13-146-estatuto-da-pessoa-com-deficiencia",
    "handle": null,
    "sort_order": 143
  },
  {
    "id": "690f79db-8c9f-43aa-ad83-c1f8dc7c91f1",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 13.431 - Escuta especializada e depoimento especial",
    "slug": "dp-top-lei-n-13-431-escuta-especializada-e-depoimento-especial",
    "handle": null,
    "sort_order": 144
  },
  {
    "id": "091e9242-7350-4bb4-ad8a-6b14239ab51d",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 13.869 - Abuso de autoridade",
    "slug": "dp-top-lei-n-13-869-abuso-de-autoridade",
    "handle": null,
    "sort_order": 145
  },
  {
    "id": "d5e82ca4-0ea6-450e-af0e-7c668189dabb",
    "parent_id": "e62e34a2-a287-457a-823c-52179121e3c9",
    "level": 2,
    "name": "Lei nº 14.344 - Violência doméstica e familiar contra a criança e o adolescente",
    "slug": "dp-top-lei-n-14-344-violencia-domestica-e-familiar-contra-a-crianca-e-o-adolesc",
    "handle": null,
    "sort_order": 146
  },
  {
    "id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "parent_id": null,
    "level": 1,
    "name": "Processo Civil",
    "slug": "processo-civil",
    "handle": "@papiro.processocivil",
    "sort_order": 10
  },
  {
    "id": "0738366a-99a7-4541-a10e-22b96a9ebc01",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Conceito de Direito Processual Civil",
    "slug": "cpc-top-conceito-de-direito-processual-civil",
    "handle": null,
    "sort_order": 101
  },
  {
    "id": "c2b3a722-1385-4b3e-a015-36117869a00a",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Princípios e aplicação das normas processuais (arts. 1º ao 15)",
    "slug": "cpc-top-principios-e-aplicacao-das-normas-processuais-arts-1-ao-15",
    "handle": null,
    "sort_order": 102
  },
  {
    "id": "709e4132-179a-4306-a544-75eaea153df6",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Jurisdição e Ação (arts. 16 a 41)",
    "slug": "cpc-top-jurisdicao-e-acao-arts-16-a-41",
    "handle": null,
    "sort_order": 103
  },
  {
    "id": "c49b9f0c-f501-4233-a76e-0d0a3c7a5fc0",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Competência (arts. 42 a 69)",
    "slug": "cpc-top-competencia-arts-42-a-69",
    "handle": null,
    "sort_order": 104
  },
  {
    "id": "47ca75fe-239f-4273-a6a1-3ac9a86d59e8",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Sujeitos do processo, pressupostos, capacidade, partes, procuradores e gratuidade",
    "slug": "cpc-top-sujeitos-do-processo-pressupostos-capacidade-partes-procuradores-e-gratu",
    "handle": null,
    "sort_order": 105
  },
  {
    "id": "4b83118e-7ff8-44db-aa33-390bc501ec1e",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Litisconsórcio (arts. 113 a 118)",
    "slug": "cpc-top-litisconsorcio-arts-113-a-118",
    "handle": null,
    "sort_order": 106
  },
  {
    "id": "dd35c7d2-8dc8-476d-acd4-9f7736756ed5",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Intervenção de terceiros (arts. 119 a 138)",
    "slug": "cpc-top-intervencao-de-terceiros-arts-119-a-138",
    "handle": null,
    "sort_order": 107
  },
  {
    "id": "70af4111-95e8-4e4e-a0db-cdf182b19bfb",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Juiz, impedimento e suspeição, auxiliares da justiça, mediação e conciliação",
    "slug": "cpc-top-juiz-impedimento-e-suspeicao-auxiliares-da-justica-mediacao-e-conciliaca",
    "handle": null,
    "sort_order": 108
  },
  {
    "id": "71b745c2-bd24-4a6a-a18a-f4ddc67210a8",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ministério Público, Advocacia Pública e Defensoria Pública (arts. 176 a 187)",
    "slug": "cpc-top-ministerio-publico-advocacia-publica-e-defensoria-publica-arts-176-a-187",
    "handle": null,
    "sort_order": 109
  },
  {
    "id": "372207e1-7c20-4322-a626-75611122c5a2",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Atos processuais, forma, tempo, lugar e prazos (arts. 188 a 235)",
    "slug": "cpc-top-atos-processuais-forma-tempo-lugar-e-prazos-arts-188-a-235",
    "handle": null,
    "sort_order": 110
  },
  {
    "id": "e0746d41-534d-45c4-af15-c1c5355a2aa6",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Comunicação dos atos processuais (arts. 236 a 275)",
    "slug": "cpc-top-comunicacao-dos-atos-processuais-arts-236-a-275",
    "handle": null,
    "sort_order": 111
  },
  {
    "id": "d4d8124f-33aa-4c71-a48e-2dc2bf20e045",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Nulidades, distribuição, registro e valor da causa (arts. 276 a 293)",
    "slug": "cpc-top-nulidades-distribuicao-registro-e-valor-da-causa-arts-276-a-293",
    "handle": null,
    "sort_order": 112
  },
  {
    "id": "59ec254a-a99c-4bdc-ad5a-944ab5d4c4be",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Tutela provisória (arts. 294 a 311)",
    "slug": "cpc-top-tutela-provisoria-arts-294-a-311",
    "handle": null,
    "sort_order": 113
  },
  {
    "id": "5755d8a6-1b33-40d7-aa0b-26fb56864573",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Formação, suspensão e extinção do processo (arts. 312 a 317)",
    "slug": "cpc-top-formacao-suspensao-e-extincao-do-processo-arts-312-a-317",
    "handle": null,
    "sort_order": 114
  },
  {
    "id": "b20dbb2b-3894-4ebb-a989-9bec0c131244",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Processo de conhecimento, procedimento comum, petição inicial, contestação e saneamento",
    "slug": "cpc-top-processo-de-conhecimento-procedimento-comum-peticao-inicial-contestacao-",
    "handle": null,
    "sort_order": 115
  },
  {
    "id": "faef65b7-2c02-428c-a1e1-a0b850ae03b5",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Provas (arts. 369 a 484)",
    "slug": "cpc-top-provas-arts-369-a-484",
    "handle": null,
    "sort_order": 116
  },
  {
    "id": "b7d2cd77-e87a-4fc4-abc0-57e56d8bb8d5",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Sentença, coisa julgada e liquidação de sentença (arts. 485 a 512)",
    "slug": "cpc-top-sentenca-coisa-julgada-e-liquidacao-de-sentenca-arts-485-a-512",
    "handle": null,
    "sort_order": 117
  },
  {
    "id": "94785ff2-b556-42ae-a087-4e4706f21bd7",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Cumprimento de sentença (arts. 513 a 538)",
    "slug": "cpc-top-cumprimento-de-sentenca-arts-513-a-538",
    "handle": null,
    "sort_order": 118
  },
  {
    "id": "805ba0de-9304-41cb-a062-b1c560bbfeee",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ação de consignação em pagamento (arts. 539 a 549)",
    "slug": "cpc-top-acao-de-consignacao-em-pagamento-arts-539-a-549",
    "handle": null,
    "sort_order": 119
  },
  {
    "id": "afff19e7-0ea9-4f62-a1b1-0f717f9c4085",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ação de exigir contas (arts. 550 a 553)",
    "slug": "cpc-top-acao-de-exigir-contas-arts-550-a-553",
    "handle": null,
    "sort_order": 120
  },
  {
    "id": "e501a761-cb0d-4b14-a3d3-1d7ca68e1a67",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ações possessórias (arts. 554 a 568)",
    "slug": "cpc-top-acoes-possessorias-arts-554-a-568",
    "handle": null,
    "sort_order": 121
  },
  {
    "id": "68bbae0e-31ea-4dad-ae19-a5e39b881ce4",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ação de divisão e demarcação de terras particulares (arts. 569 a 598)",
    "slug": "cpc-top-acao-de-divisao-e-demarcacao-de-terras-particulares-arts-569-a-598",
    "handle": null,
    "sort_order": 122
  },
  {
    "id": "329f1926-0d79-4179-afab-0a552b42af65",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ação de dissolução parcial de sociedade (arts. 599 a 609)",
    "slug": "cpc-top-acao-de-dissolucao-parcial-de-sociedade-arts-599-a-609",
    "handle": null,
    "sort_order": 123
  },
  {
    "id": "2931b81b-53ce-48f6-a2a0-5adaabbf86ff",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Inventário e partilha (arts. 610 a 673)",
    "slug": "cpc-top-inventario-e-partilha-arts-610-a-673",
    "handle": null,
    "sort_order": 124
  },
  {
    "id": "a1eb75af-c7e8-4cc1-a01c-d31ed0acbc4e",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Embargos de terceiro (arts. 674 a 681)",
    "slug": "cpc-top-embargos-de-terceiro-arts-674-a-681",
    "handle": null,
    "sort_order": 125
  },
  {
    "id": "61afc570-4c55-4955-a3a4-0fb8091b0fcc",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Oposição (arts. 682 a 686)",
    "slug": "cpc-top-oposicao-arts-682-a-686",
    "handle": null,
    "sort_order": 126
  },
  {
    "id": "76bc14e8-c1cf-4e9a-aa92-ec3390f6adb5",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Habilitação (arts. 687 a 692)",
    "slug": "cpc-top-habilitacao-arts-687-a-692",
    "handle": null,
    "sort_order": 127
  },
  {
    "id": "af84265f-f5c9-46c1-acc6-ea913439d095",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ações de família (arts. 693 a 699)",
    "slug": "cpc-top-acoes-de-familia-arts-693-a-699",
    "handle": null,
    "sort_order": 128
  },
  {
    "id": "71c93261-0e77-45e0-a097-f73b52f88bd2",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ação monitória (arts. 700 a 702)",
    "slug": "cpc-top-acao-monitoria-arts-700-a-702",
    "handle": null,
    "sort_order": 129
  },
  {
    "id": "3a849cce-aec7-44e1-aecc-fa237f284da3",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Homologação do penhor legal (arts. 703 a 706)",
    "slug": "cpc-top-homologacao-do-penhor-legal-arts-703-a-706",
    "handle": null,
    "sort_order": 130
  },
  {
    "id": "67930702-2bd3-4e62-a897-d1633153b649",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Restauração de autos (arts. 712 a 718)",
    "slug": "cpc-top-restauracao-de-autos-arts-712-a-718",
    "handle": null,
    "sort_order": 131
  },
  {
    "id": "ee537faf-b4da-4737-aed7-b511f2cf7ede",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Procedimentos especiais de jurisdição voluntária (arts. 719 a 770)",
    "slug": "cpc-top-procedimentos-especiais-de-jurisdicao-voluntaria-arts-719-a-770",
    "handle": null,
    "sort_order": 132
  },
  {
    "id": "93760937-e437-4d4a-a62d-2327f79224ff",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Execução em geral, espécies e embargos à execução (arts. 771 a 925)",
    "slug": "cpc-top-execucao-em-geral-especies-e-embargos-a-execucao-arts-771-a-925",
    "handle": null,
    "sort_order": 133
  },
  {
    "id": "b37d18b4-7efc-4ade-ad52-3a4330b5d24c",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ordem dos processos no tribunal (arts. 926 a 946)",
    "slug": "cpc-top-ordem-dos-processos-no-tribunal-arts-926-a-946",
    "handle": null,
    "sort_order": 134
  },
  {
    "id": "a651fe7a-8924-43b3-a76f-2f3e1a1cc0c7",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Incidente de assunção de competência (art. 947)",
    "slug": "cpc-top-incidente-de-assuncao-de-competencia-art-947",
    "handle": null,
    "sort_order": 135
  },
  {
    "id": "11374e3e-76fe-4532-a47f-6bef39e5edea",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Incidente de arguição de inconstitucionalidade (arts. 948 a 950)",
    "slug": "cpc-top-incidente-de-arguicao-de-inconstitucionalidade-arts-948-a-950",
    "handle": null,
    "sort_order": 136
  },
  {
    "id": "44bebb5d-1af7-4dc7-a8d0-e98264c6e513",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Conflito de competência (arts. 951 a 959)",
    "slug": "cpc-top-conflito-de-competencia-arts-951-a-959",
    "handle": null,
    "sort_order": 137
  },
  {
    "id": "987b2add-16ff-4dda-a77e-f1a05ea3842f",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Homologação de decisão estrangeira e concessão do exequatur à carta rogatória",
    "slug": "cpc-top-homologacao-de-decisao-estrangeira-e-concessao-do-exequatur-a-carta-roga",
    "handle": null,
    "sort_order": 138
  },
  {
    "id": "33060391-9c5b-4290-a13b-9b3c906a6275",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Ação rescisória (arts. 966 a 975)",
    "slug": "cpc-top-acao-rescisoria-arts-966-a-975",
    "handle": null,
    "sort_order": 139
  },
  {
    "id": "9aa1e1bb-641d-4d49-ad14-fe32e864a061",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Incidente de resolução de demandas repetitivas (arts. 976 a 987)",
    "slug": "cpc-top-incidente-de-resolucao-de-demandas-repetitivas-arts-976-a-987",
    "handle": null,
    "sort_order": 140
  },
  {
    "id": "4b101545-cc16-4648-a524-0e50f2d88273",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Reclamação (arts. 988 a 993)",
    "slug": "cpc-top-reclamacao-arts-988-a-993",
    "handle": null,
    "sort_order": 141
  },
  {
    "id": "d0882914-c41d-4e64-a2f3-fdd79dd97bc2",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Recursos: disposições gerais (arts. 994 a 1.008)",
    "slug": "cpc-top-recursos-disposicoes-gerais-arts-994-a-1-008",
    "handle": null,
    "sort_order": 142
  },
  {
    "id": "66fcca6a-4d2c-4cf8-aa46-8c6db6ece5db",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Apelação (arts. 1.009 a 1.014)",
    "slug": "cpc-top-apelacao-arts-1-009-a-1-014",
    "handle": null,
    "sort_order": 143
  },
  {
    "id": "504859c9-6887-430c-a3f0-b4c59eb36eb7",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Agravo de instrumento (arts. 1.015 a 1.020)",
    "slug": "cpc-top-agravo-de-instrumento-arts-1-015-a-1-020",
    "handle": null,
    "sort_order": 144
  },
  {
    "id": "1dd354ad-127d-43de-ab62-d837a6977d6b",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Agravo interno (art. 1.021)",
    "slug": "cpc-top-agravo-interno-art-1-021",
    "handle": null,
    "sort_order": 145
  },
  {
    "id": "c9f99650-c3fb-40ed-a4ee-6944a54db869",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Embargos de declaração (arts. 1.022 a 1.026)",
    "slug": "cpc-top-embargos-de-declaracao-arts-1-022-a-1-026",
    "handle": null,
    "sort_order": 146
  },
  {
    "id": "40cb71a5-735d-4677-aedd-5a434408283b",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Recursos para o STF e STJ (arts. 1.027 a 1.044)",
    "slug": "cpc-top-recursos-para-o-stf-e-stj-arts-1-027-a-1-044",
    "handle": null,
    "sort_order": 147
  },
  {
    "id": "1d61cda8-9f61-47eb-aa21-db4c52a55e2f",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Decreto-Lei nº 3.365 - Desapropriação",
    "slug": "cpc-top-decreto-lei-n-3-365-desapropriacao",
    "handle": null,
    "sort_order": 148
  },
  {
    "id": "460d5a84-f7d0-4f37-aacc-a4074ab03546",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 4.717 - Ação Popular",
    "slug": "cpc-top-lei-n-4-717-acao-popular",
    "handle": null,
    "sort_order": 149
  },
  {
    "id": "2ecb9b40-4c34-4a5a-a5db-af9a9e65e501",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 6.830 - Cobrança judicial da Dívida Ativa (Lei de Execução Fiscal)",
    "slug": "cpc-top-lei-n-6-830-cobranca-judicial-da-divida-ativa-lei-de-execucao-fiscal",
    "handle": null,
    "sort_order": 150
  },
  {
    "id": "bd59a4f9-8af7-479a-ab54-66e7728b8ced",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 7.347 - Ação Civil Pública",
    "slug": "cpc-top-lei-n-7-347-acao-civil-publica",
    "handle": null,
    "sort_order": 151
  },
  {
    "id": "ec2c5120-19ca-4b15-a0b7-3d3195874311",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 8.437 - Medidas cautelares contra atos do Poder Público",
    "slug": "cpc-top-lei-n-8-437-medidas-cautelares-contra-atos-do-poder-publico",
    "handle": null,
    "sort_order": 152
  },
  {
    "id": "7f51328f-70e0-493e-a1d7-fbd9ef3bf31b",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 9.099 - Juizados Especiais Cíveis",
    "slug": "cpc-top-lei-n-9-099-juizados-especiais-civeis",
    "handle": null,
    "sort_order": 153
  },
  {
    "id": "1e720b0d-f11d-4540-abd1-573d4f431d0f",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 9.507 - Habeas Data",
    "slug": "cpc-top-lei-n-9-507-habeas-data",
    "handle": null,
    "sort_order": 154
  },
  {
    "id": "5efd6b65-1564-4c49-ab81-a07fce615564",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 9.868 - Ação Direta de Inconstitucionalidade (ADI) e ADC",
    "slug": "cpc-top-lei-n-9-868-acao-direta-de-inconstitucionalidade-adi-e-adc",
    "handle": null,
    "sort_order": 155
  },
  {
    "id": "b9442a29-46c2-47ad-a36c-316c23cca1a2",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 9.882 - Arguição de Descumprimento de Preceito Fundamental (ADPF)",
    "slug": "cpc-top-lei-n-9-882-arguicao-de-descumprimento-de-preceito-fundamental-adpf",
    "handle": null,
    "sort_order": 156
  },
  {
    "id": "c324353a-2e32-4fd8-a48f-e2b9a1b1409c",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 10.259 - Juizados Especiais Federais",
    "slug": "cpc-top-lei-n-10-259-juizados-especiais-federais",
    "handle": null,
    "sort_order": 157
  },
  {
    "id": "cda7287f-941c-4959-a159-04e4bb739f98",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 11.419 - Informatização do processo judicial",
    "slug": "cpc-top-lei-n-11-419-informatizacao-do-processo-judicial",
    "handle": null,
    "sort_order": 158
  },
  {
    "id": "845c8c23-42ef-452d-a7bf-f692ddbc054c",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 12.016 - Mandado de Segurança",
    "slug": "cpc-top-lei-n-12-016-mandado-de-seguranca",
    "handle": null,
    "sort_order": 159
  },
  {
    "id": "08177717-ca41-495a-afff-480ef391937d",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 12.153 - Juizados Especiais da Fazenda Pública",
    "slug": "cpc-top-lei-n-12-153-juizados-especiais-da-fazenda-publica",
    "handle": null,
    "sort_order": 160
  },
  {
    "id": "dd09c2c4-bb71-48e6-a763-2ceaa83cb364",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 13.140 - Mediação",
    "slug": "cpc-top-lei-n-13-140-mediacao",
    "handle": null,
    "sort_order": 161
  },
  {
    "id": "7387b5b5-509a-4741-a59b-a7412a212766",
    "parent_id": "8de3a291-f110-4bc5-ab4c-8f9d6f87a544",
    "level": 2,
    "name": "Lei nº 13.300 - Mandado de Injunção",
    "slug": "cpc-top-lei-n-13-300-mandado-de-injuncao",
    "handle": null,
    "sort_order": 162
  }
]
$nodes_json$::jsonb) as x(id uuid, parent_id uuid, level smallint, name text, slug text, handle text, sort_order int)
on conflict (slug) do nothing;
