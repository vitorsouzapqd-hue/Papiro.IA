# Auditoria Completa do Catálogo por Matérias e Assuntos

Diagnóstico somente leitura extraído diretamente do Supabase (`taxonomy_nodes` e `feed_cards`), ignorando `exam_templates` e `exam_template_nodes`.

---

## 1. Inspeção da Estrutura Taxonômica

- **Tabela única de taxonomia:** não existe tabela `disciplines` separada. Toda a hierarquia (matérias, módulos e assuntos folha) fica em `public.taxonomy_nodes` (colunas `id`, `parent_id`, `level`, `name`, `slug`, `handle`, `avatar_url`, `sort_order`, `is_active`, `created_at`).
- **Totais da árvore (`359` nós, 100% `is_active = true`):**
  - `level = 1` (`parent_id IS NULL`): **10 disciplinas raiz**.
  - `level = 2` (`depth = 2`): **297 nós**, sendo **289 assuntos folha sem filhos** e **8 módulos intermediários**.
  - `level = 3` (`depth = 3`): **8 submódulos intermediários** (todos com filhos).
  - `level = 4` (`depth = 4`): **44 assuntos folha sem filhos** vinculados aos submódulos de nível 3.
  - **Total de assuntos folha sem filhos:** **`333`** (`289` no nível 2 + `44` no nível 4).
- **Vínculo de `feed_cards` (`894` cards com `status = 'aprovado'`):**
  - Todos os `894` cards possuem `discipline_id` e `primary_node_id` preenchidos (`0` nulos).
  - Distribuição por tipo: **`591`** `question`, **`174`** `carousel`, **`97`** `short_post`, **`26`** `poll` e **`6`** `photo_post` (total: **`894`**).
  - **`884` cards** apontam para assuntos folha sem filhos (`55` nós completos, com `>= 6` questões e `>= 9` cards totais cada).
  - **`10` cards** legados apontam para nós não-folha (que possuem filhos): `Direito Administrativo` (`level 1`, `1` `question`), `Direito Constitucional` (`level 1`, `1` `question`), `Direitos e Garantias Fundamentais` (`level 2`, `5` cards: `carousel, poll, question, short_post`), `Direitos Individuais e Coletivos (Art. 5º)` (`level 3`, `1` `question`) e `Pontuação, Crase e Concordância` (`level 3`, `2` cards: `carousel, question`).

---

## 2. Tabela 1 · Raio-X Consolidado por Matéria (10 Disciplinas no Banco)

Ordenada do menor percentual de assuntos folha completos (`>= 6` questões e `>= 9` cards totais) para o maior:

| Matéria | `slug` / `id` | Folhas | Zeradas (`0`) | Incompletas (`<6Q` ou `<9`) | Completas (`>=6Q` e `>=9`) | % Cobertura | `Q` | `C` | `T` | `P` | `Photo` | Total Aprovados |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Processo Civil** | `processo-civil` (`8de3a291-f110-4bc5-ab4c-8f9d6f87a544`) | 62 | 61 | 0 | 1 | 1,61% | 6 | 2 | 1 | 0 | 0 | **9** |
| **Administração** | `administracao` (`aac8208a-a3ce-4c61-a789-93d4c8027805`) | 32 | 30 | 0 | 2 | 6,25% | 12 | 4 | 2 | 0 | 0 | **18** |
| **Direito Penal** | `direito-penal` (`e62e34a2-a287-457a-823c-52179121e3c9`) | 51 | 45 | 0 | 6 | 11,76% | 73 | 21 | 13 | 4 | 1 | **112** |
| **Direito Constitucional** | `direito-constitucional` (`40a7f1bd-0020-44a4-9089-86f944c9e6e6`) | 56 | 48 | 0 | 8 | 14,29% | 88 | 24 | 14 | 5 | 1 | **132** |
| **Direito Administrativo** | `direito-administrativo` (`c94822a2-0a15-44cc-b882-3cb50b7c279d`) | 54 | 46 | 0 | 8 | 14,81% | 100 | 30 | 16 | 4 | 0 | **150** |
| **Processo Penal** | `processo-penal` (`89dbc4c6-3801-44d6-82bb-8ded8e96832c`) | 31 | 25 | 0 | 6 | 19,35% | 87 | 26 | 15 | 4 | 2 | **134** |
| **Língua Portuguesa** | `lingua-portuguesa` (`63f6275e-95cb-4cbe-8b97-1f9591477901`) | 31 | 23 | 0 | 8 | 25,81% | 129 | 35 | 20 | 4 | 1 | **189** |
| **Contabilidade Geral** | `contabilidade-geral` (`8b8b18de-686f-4de3-9814-03b1b8eb59a6`) | 5 | 0 | 0 | 5 | 100,00% | 30 | 10 | 5 | 1 | 1 | **47** |
| **Direito Tributário** | `direito-tributario` (`529a49fb-b227-48a1-94ea-401970d521fd`) | 5 | 0 | 0 | 5 | 100,00% | 30 | 10 | 5 | 2 | 0 | **47** |
| **Raciocínio Lógico** | `raciocinio-logico` (`b69bd313-7bcf-4c10-968c-9b7b47311481`) | 6 | 0 | 0 | 6 | 100,00% | 36 | 12 | 6 | 2 | 0 | **56** |
| **TOTAL GERAL** | **10 disciplinas raiz** | **333** | **278** | **0** | **55** | **16,52%** | **591** | **174** | **97** | **26** | **6** | **894** |

> Observação: na coluna `Total Aprovados`, os `10` cards em nós não-folha já estão contabilizados pelo `discipline_id` da respectiva matéria.

---

## 3. Tabela 2 · Inventário Completo de Assuntos Zerados ou Incompletos (`278` assuntos)

Todos os `278` assuntos folha pendentes estão atualmente **zerados (`0 / 0 / 0 / 0`)**; não há nenhum assunto folha na faixa intermediária incompleta (`> 0` e `< 6Q` ou `< 9` cards).

### Processo Civil (61 assuntos zerados)

| # | `node_id` | Assunto Folha (`level`) | Contagem (`Q / C / T / P`) |
| :---: | :--- | :--- | :---: |
| 1 | `805ba0de-9304-41cb-a062-b1c560bbfeee` | Ação de consignação em pagamento (arts. 539 a 549) (`L2`) | `0 / 0 / 0 / 0` |
| 2 | `329f1926-0d79-4179-afab-0a552b42af65` | Ação de dissolução parcial de sociedade (arts. 599 a 609) (`L2`) | `0 / 0 / 0 / 0` |
| 3 | `68bbae0e-31ea-4dad-ae19-a5e39b881ce4` | Ação de divisão e demarcação de terras particulares (arts. 569 a 598) (`L2`) | `0 / 0 / 0 / 0` |
| 4 | `afff19e7-0ea9-4f62-a1b1-0f717f9c4085` | Ação de exigir contas (arts. 550 a 553) (`L2`) | `0 / 0 / 0 / 0` |
| 5 | `71c93261-0e77-45e0-a097-f73b52f88bd2` | Ação monitória (arts. 700 a 702) (`L2`) | `0 / 0 / 0 / 0` |
| 6 | `33060391-9c5b-4290-a13b-9b3c906a6275` | Ação rescisória (arts. 966 a 975) (`L2`) | `0 / 0 / 0 / 0` |
| 7 | `af84265f-f5c9-46c1-acc6-ea913439d095` | Ações de família (arts. 693 a 699) (`L2`) | `0 / 0 / 0 / 0` |
| 8 | `e501a761-cb0d-4b14-a3d3-1d7ca68e1a67` | Ações possessórias (arts. 554 a 568) (`L2`) | `0 / 0 / 0 / 0` |
| 9 | `504859c9-6887-430c-a3f0-b4c59eb36eb7` | Agravo de instrumento (arts. 1.015 a 1.020) (`L2`) | `0 / 0 / 0 / 0` |
| 10 | `1dd354ad-127d-43de-ab62-d837a6977d6b` | Agravo interno (art. 1.021) (`L2`) | `0 / 0 / 0 / 0` |
| 11 | `66fcca6a-4d2c-4cf8-aa46-8c6db6ece5db` | Apelação (arts. 1.009 a 1.014) (`L2`) | `0 / 0 / 0 / 0` |
| 12 | `372207e1-7c20-4322-a626-75611122c5a2` | Atos processuais, forma, tempo, lugar e prazos (arts. 188 a 235) (`L2`) | `0 / 0 / 0 / 0` |
| 13 | `c49b9f0c-f501-4233-a76e-0d0a3c7a5fc0` | Competência (arts. 42 a 69) (`L2`) | `0 / 0 / 0 / 0` |
| 14 | `e0746d41-534d-45c4-af15-c1c5355a2aa6` | Comunicação dos atos processuais (arts. 236 a 275) (`L2`) | `0 / 0 / 0 / 0` |
| 15 | `0738366a-99a7-4541-a10e-22b96a9ebc01` | Conceito de Direito Processual Civil (`L2`) | `0 / 0 / 0 / 0` |
| 16 | `44bebb5d-1af7-4dc7-a8d0-e98264c6e513` | Conflito de competência (arts. 951 a 959) (`L2`) | `0 / 0 / 0 / 0` |
| 17 | `94785ff2-b556-42ae-a087-4e4706f21bd7` | Cumprimento de sentença (arts. 513 a 538) (`L2`) | `0 / 0 / 0 / 0` |
| 18 | `1d61cda8-9f61-47eb-aa21-db4c52a55e2f` | Decreto-Lei nº 3.365 - Desapropriação (`L2`) | `0 / 0 / 0 / 0` |
| 19 | `c9f99650-c3fb-40ed-a4ee-6944a54db869` | Embargos de declaração (arts. 1.022 a 1.026) (`L2`) | `0 / 0 / 0 / 0` |
| 20 | `a1eb75af-c7e8-4cc1-a01c-d31ed0acbc4e` | Embargos de terceiro (arts. 674 a 681) (`L2`) | `0 / 0 / 0 / 0` |
| 21 | `93760937-e437-4d4a-a62d-2327f79224ff` | Execução em geral, espécies e embargos à execução (arts. 771 a 925) (`L2`) | `0 / 0 / 0 / 0` |
| 22 | `5755d8a6-1b33-40d7-aa0b-26fb56864573` | Formação, suspensão e extinção do processo (arts. 312 a 317) (`L2`) | `0 / 0 / 0 / 0` |
| 23 | `76bc14e8-c1cf-4e9a-aa92-ec3390f6adb5` | Habilitação (arts. 687 a 692) (`L2`) | `0 / 0 / 0 / 0` |
| 24 | `987b2add-16ff-4dda-a77e-f1a05ea3842f` | Homologação de decisão estrangeira e concessão do exequatur à carta rogatória (`L2`) | `0 / 0 / 0 / 0` |
| 25 | `3a849cce-aec7-44e1-aecc-fa237f284da3` | Homologação do penhor legal (arts. 703 a 706) (`L2`) | `0 / 0 / 0 / 0` |
| 26 | `11374e3e-76fe-4532-a47f-6bef39e5edea` | Incidente de arguição de inconstitucionalidade (arts. 948 a 950) (`L2`) | `0 / 0 / 0 / 0` |
| 27 | `a651fe7a-8924-43b3-a76f-2f3e1a1cc0c7` | Incidente de assunção de competência (art. 947) (`L2`) | `0 / 0 / 0 / 0` |
| 28 | `9aa1e1bb-641d-4d49-ad14-fe32e864a061` | Incidente de resolução de demandas repetitivas (arts. 976 a 987) (`L2`) | `0 / 0 / 0 / 0` |
| 29 | `dd35c7d2-8dc8-476d-acd4-9f7736756ed5` | Intervenção de terceiros (arts. 119 a 138) (`L2`) | `0 / 0 / 0 / 0` |
| 30 | `2931b81b-53ce-48f6-a2a0-5adaabbf86ff` | Inventário e partilha (arts. 610 a 673) (`L2`) | `0 / 0 / 0 / 0` |
| 31 | `70af4111-95e8-4e4e-a0db-cdf182b19bfb` | Juiz, impedimento e suspeição, auxiliares da justiça, mediação e conciliação (`L2`) | `0 / 0 / 0 / 0` |
| 32 | `709e4132-179a-4306-a544-75eaea153df6` | Jurisdição e Ação (arts. 16 a 41) (`L2`) | `0 / 0 / 0 / 0` |
| 33 | `c324353a-2e32-4fd8-a48f-e2b9a1b1409c` | Lei nº 10.259 - Juizados Especiais Federais (`L2`) | `0 / 0 / 0 / 0` |
| 34 | `cda7287f-941c-4959-a159-04e4bb739f98` | Lei nº 11.419 - Informatização do processo judicial (`L2`) | `0 / 0 / 0 / 0` |
| 35 | `845c8c23-42ef-452d-a7bf-f692ddbc054c` | Lei nº 12.016 - Mandado de Segurança (`L2`) | `0 / 0 / 0 / 0` |
| 36 | `08177717-ca41-495a-afff-480ef391937d` | Lei nº 12.153 - Juizados Especiais da Fazenda Pública (`L2`) | `0 / 0 / 0 / 0` |
| 37 | `dd09c2c4-bb71-48e6-a763-2ceaa83cb364` | Lei nº 13.140 - Mediação (`L2`) | `0 / 0 / 0 / 0` |
| 38 | `7387b5b5-509a-4741-a59b-a7412a212766` | Lei nº 13.300 - Mandado de Injunção (`L2`) | `0 / 0 / 0 / 0` |
| 39 | `460d5a84-f7d0-4f37-aacc-a4074ab03546` | Lei nº 4.717 - Ação Popular (`L2`) | `0 / 0 / 0 / 0` |
| 40 | `2ecb9b40-4c34-4a5a-a5db-af9a9e65e501` | Lei nº 6.830 - Cobrança judicial da Dívida Ativa (Lei de Execução Fiscal) (`L2`) | `0 / 0 / 0 / 0` |
| 41 | `bd59a4f9-8af7-479a-ab54-66e7728b8ced` | Lei nº 7.347 - Ação Civil Pública (`L2`) | `0 / 0 / 0 / 0` |
| 42 | `ec2c5120-19ca-4b15-a0b7-3d3195874311` | Lei nº 8.437 - Medidas cautelares contra atos do Poder Público (`L2`) | `0 / 0 / 0 / 0` |
| 43 | `7f51328f-70e0-493e-a1d7-fbd9ef3bf31b` | Lei nº 9.099 - Juizados Especiais Cíveis (`L2`) | `0 / 0 / 0 / 0` |
| 44 | `1e720b0d-f11d-4540-abd1-573d4f431d0f` | Lei nº 9.507 - Habeas Data (`L2`) | `0 / 0 / 0 / 0` |
| 45 | `5efd6b65-1564-4c49-ab81-a07fce615564` | Lei nº 9.868 - Ação Direta de Inconstitucionalidade (ADI) e ADC (`L2`) | `0 / 0 / 0 / 0` |
| 46 | `b9442a29-46c2-47ad-a36c-316c23cca1a2` | Lei nº 9.882 - Arguição de Descumprimento de Preceito Fundamental (ADPF) (`L2`) | `0 / 0 / 0 / 0` |
| 47 | `4b83118e-7ff8-44db-aa33-390bc501ec1e` | Litisconsórcio (arts. 113 a 118) (`L2`) | `0 / 0 / 0 / 0` |
| 48 | `71b745c2-bd24-4a6a-a18a-f4ddc67210a8` | Ministério Público, Advocacia Pública e Defensoria Pública (arts. 176 a 187) (`L2`) | `0 / 0 / 0 / 0` |
| 49 | `d4d8124f-33aa-4c71-a48e-2dc2bf20e045` | Nulidades, distribuição, registro e valor da causa (arts. 276 a 293) (`L2`) | `0 / 0 / 0 / 0` |
| 50 | `61afc570-4c55-4955-a3a4-0fb8091b0fcc` | Oposição (arts. 682 a 686) (`L2`) | `0 / 0 / 0 / 0` |
| 51 | `b37d18b4-7efc-4ade-ad52-3a4330b5d24c` | Ordem dos processos no tribunal (arts. 926 a 946) (`L2`) | `0 / 0 / 0 / 0` |
| 52 | `ee537faf-b4da-4737-aed7-b511f2cf7ede` | Procedimentos especiais de jurisdição voluntária (arts. 719 a 770) (`L2`) | `0 / 0 / 0 / 0` |
| 53 | `b20dbb2b-3894-4ebb-a989-9bec0c131244` | Processo de conhecimento, procedimento comum, petição inicial, contestação e saneamento (`L2`) | `0 / 0 / 0 / 0` |
| 54 | `faef65b7-2c02-428c-a1e1-a0b850ae03b5` | Provas (arts. 369 a 484) (`L2`) | `0 / 0 / 0 / 0` |
| 55 | `4b101545-cc16-4648-a524-0e50f2d88273` | Reclamação (arts. 988 a 993) (`L2`) | `0 / 0 / 0 / 0` |
| 56 | `40cb71a5-735d-4677-aedd-5a434408283b` | Recursos para o STF e STJ (arts. 1.027 a 1.044) (`L2`) | `0 / 0 / 0 / 0` |
| 57 | `d0882914-c41d-4e64-a2f3-fdd79dd97bc2` | Recursos: disposições gerais (arts. 994 a 1.008) (`L2`) | `0 / 0 / 0 / 0` |
| 58 | `67930702-2bd3-4e62-a897-d1633153b649` | Restauração de autos (arts. 712 a 718) (`L2`) | `0 / 0 / 0 / 0` |
| 59 | `b7d2cd77-e87a-4fc4-abc0-57e56d8bb8d5` | Sentença, coisa julgada e liquidação de sentença (arts. 485 a 512) (`L2`) | `0 / 0 / 0 / 0` |
| 60 | `47ca75fe-239f-4273-a6a1-3ac9a86d59e8` | Sujeitos do processo, pressupostos, capacidade, partes, procuradores e gratuidade (`L2`) | `0 / 0 / 0 / 0` |
| 61 | `59ec254a-a99c-4bdc-ad5a-944ab5d4c4be` | Tutela provisória (arts. 294 a 311) (`L2`) | `0 / 0 / 0 / 0` |

### Administração (30 assuntos zerados)

| # | `node_id` | Assunto Folha (`level`) | Contagem (`Q / C / T / P`) |
| :---: | :--- | :--- | :---: |
| 1 | `c615300c-9b43-460d-a42f-0c42a2241f43` | Atendimento ao público (`L2`) | `0 / 0 / 0 / 0` |
| 2 | `5fa6ed69-7f0c-427c-ab85-79dcaa1b29cb` | Comportamento, cultura, clima e mudança organizacional (`L2`) | `0 / 0 / 0 / 0` |
| 3 | `79a4cea4-f1f7-44e4-a51d-4ef0d3bc1312` | Comunicação (`L2`) | `0 / 0 / 0 / 0` |
| 4 | `ab7141c1-bcfc-4ecf-a492-1bd4382e82fd` | Conceitos introdutórios (`L2`) | `0 / 0 / 0 / 0` |
| 5 | `cc66a8c7-d42a-497d-ae99-97e26a690f62` | Controle (`L2`) | `0 / 0 / 0 / 0` |
| 6 | `a9ad1c64-dd70-44d3-acf6-1da54f9ae818` | Convergências e diferenças (gestão pública x gestão privada) (`L2`) | `0 / 0 / 0 / 0` |
| 7 | `b3c643fa-f803-4d35-a0b1-804bdee3c8fa` | Decreto nº 1.171 - Ética (`L2`) | `0 / 0 / 0 / 0` |
| 8 | `bb686d15-59b5-493d-ae06-b5f6de3b6ddc` | Decreto nº 9.094 - Simplificação do atendimento (`L2`) | `0 / 0 / 0 / 0` |
| 9 | `5a254dbc-b167-477f-a05a-65a46b5cbca8` | Equipes e grupos de trabalho (`L2`) | `0 / 0 / 0 / 0` |
| 10 | `ca2be315-4a2d-4107-a459-25fa658cc4c2` | Estratégia, 5 Forças, Matriz BCG e Alianças (`L2`) | `0 / 0 / 0 / 0` |
| 11 | `22ec9830-61f6-4b55-a323-496b1e4b36f1` | Excelência nos serviços públicos e gestão por resultados (`L2`) | `0 / 0 / 0 / 0` |
| 12 | `e74e8b68-5e9c-42b2-ae3c-fa7bda701445` | Gestão da qualidade (`L2`) | `0 / 0 / 0 / 0` |
| 13 | `178d6184-7789-42f0-a8eb-31ab16a8755c` | Gestão de conflitos (`L2`) | `0 / 0 / 0 / 0` |
| 14 | `aa8e9ec9-991e-4b7d-a5d4-3e10e01e0077` | Gestão de contratos (`L2`) | `0 / 0 / 0 / 0` |
| 15 | `a9acd1d1-850a-4a4b-a77f-4bdbd1f3b712` | Gestão de desempenho (`L2`) | `0 / 0 / 0 / 0` |
| 16 | `a7441c38-6798-4ba8-ac98-7a2783992c1d` | Gestão de pessoas (`L2`) | `0 / 0 / 0 / 0` |
| 17 | `91eababb-c015-40fe-ab65-e01b5afa5550` | Gestão de processos (`L2`) | `0 / 0 / 0 / 0` |
| 18 | `58fa4d36-2e23-4afd-a7d4-b07412db9b64` | Gestão de projetos e gestão de riscos (`L2`) | `0 / 0 / 0 / 0` |
| 19 | `57b159a4-4159-4d91-a0ae-aa6791620cde` | Gestão do conhecimento (`L2`) | `0 / 0 / 0 / 0` |
| 20 | `97d08f79-fb50-4e24-a1ee-6f2b8709c2c5` | Gestão por competências (`L2`) | `0 / 0 / 0 / 0` |
| 21 | `af993f9e-2342-40c6-a4da-ee2842969208` | Governabilidade, governança e accountability (`L2`) | `0 / 0 / 0 / 0` |
| 22 | `55bcc3b9-9f32-4533-a280-715e5e4ffef3` | Lei nº 12.527 - Lei de Acesso à Informação (LAI) (`L2`) | `0 / 0 / 0 / 0` |
| 23 | `109ea6d7-d3f8-4e25-a0c4-6eec08d4d5cf` | Liderança (`L2`) | `0 / 0 / 0 / 0` |
| 24 | `1a7196cf-f9eb-4370-aab4-78eff17e18dc` | Missão, Visão, Valores, SWOT, BSC e OKR (`L2`) | `0 / 0 / 0 / 0` |
| 25 | `c2ab0a3f-78e3-493c-a227-836fb43c0488` | Motivação (`L2`) | `0 / 0 / 0 / 0` |
| 26 | `14761be1-fe05-4a85-abaf-3d6550b278b8` | Noções de Arquivologia (`L2`) | `0 / 0 / 0 / 0` |
| 27 | `a2d051dc-04f8-47bd-a21e-0dc5f0e465e2` | Noções de Gestão de materiais (`L2`) | `0 / 0 / 0 / 0` |
| 28 | `c1c05278-3cdd-4108-ad6a-6a0725e22e16` | Organização, estrutura e departamentalização (`L2`) | `0 / 0 / 0 / 0` |
| 29 | `2378c7ed-6eee-4a5c-a195-1e9a65bfac23` | Processo decisório (`L2`) | `0 / 0 / 0 / 0` |
| 30 | `5cebc25f-c481-476c-a6bc-6abd1ae5b722` | Teorias de administração (`L2`) | `0 / 0 / 0 / 0` |

### Direito Penal (45 assuntos zerados)

| # | `node_id` | Assunto Folha (`level`) | Contagem (`Q / C / T / P`) |
| :---: | :--- | :--- | :---: |
| 1 | `0302f293-33c2-4cfb-a5e4-84d52dfa2a0b` | Ação penal (arts. 100 a 106) (`L2`) | `0 / 0 / 0 / 0` |
| 2 | `d193b924-7035-40ff-ab10-b7ad5e3a0694` | Aplicação da pena e concurso de crimes (arts. 59 ao 76) (`L2`) | `0 / 0 / 0 / 0` |
| 3 | `b6c0ab28-741c-4c76-ab3b-3ddd338d7782` | Concurso de pessoas (`L2`) | `0 / 0 / 0 / 0` |
| 4 | `9e51961d-6899-4394-ab40-3e5c9172923b` | Crimes contra a Administração Pública (arts. 312 a 359-H) (`L2`) | `0 / 0 / 0 / 0` |
| 5 | `aedd2ced-b34d-4e71-a415-5e866ec75036` | Crimes contra a Dignidade Sexual (arts. 213 a 234-C) (`L2`) | `0 / 0 / 0 / 0` |
| 6 | `1b8da831-f223-434d-af46-f2224058d564` | Crimes contra a Família (arts. 235 a 249) (`L2`) | `0 / 0 / 0 / 0` |
| 7 | `ca572dd7-ed96-44de-a890-d732f147565e` | Crimes contra a Fé Pública (arts. 289 a 311-A) (`L2`) | `0 / 0 / 0 / 0` |
| 8 | `b9aa9e4b-72be-4d8b-a769-c480e886f9de` | Crimes contra a Incolumidade Pública (arts. 250 a 285) (`L2`) | `0 / 0 / 0 / 0` |
| 9 | `a26d038e-2f74-4a78-a7c2-6ad40c8ea1dc` | Crimes contra a Paz Pública (arts. 286 a 288-A) (`L2`) | `0 / 0 / 0 / 0` |
| 10 | `0332a052-14b0-4efc-a7b7-2f443cab28f1` | Crimes contra a Pessoa (arts. 121 a 154-B) (`L2`) | `0 / 0 / 0 / 0` |
| 11 | `318fe47d-a186-4e4e-a058-32e09f40ace0` | Crimes contra a Propriedade Imaterial (arts. 184 a 186) (`L2`) | `0 / 0 / 0 / 0` |
| 12 | `1e2e65cf-8e7b-487e-af76-783b6e177fdd` | Crimes contra o Estado Democrático de Direito (arts. 359-I a 359-T) (`L2`) | `0 / 0 / 0 / 0` |
| 13 | `94a72ebd-dcc1-4dce-acc1-e6a1bfa42dc6` | Crimes contra o Patrimônio (arts. 155 a 183) (`L2`) | `0 / 0 / 0 / 0` |
| 14 | `d2f605bd-d9de-407d-aa70-67d16db68b69` | Crimes contra o Sentimento Religioso e contra o Respeito aos Mortos (arts. 208 a 212) (`L2`) | `0 / 0 / 0 / 0` |
| 15 | `da364e1a-217a-44d3-ad60-32b4ee136384` | Culpabilidade e imputabilidade penal (arts. 26 e 28) (`L2`) | `0 / 0 / 0 / 0` |
| 16 | `fa40be7c-6de8-4564-ae78-9e9e279a24b6` | Efeitos da condenação (arts. 91 a 92) (`L2`) | `0 / 0 / 0 / 0` |
| 17 | `0cc6e52b-1f55-4f8f-aa87-50c3c1ce357b` | Espécies de pena (arts. 32 ao 58) (`L2`) | `0 / 0 / 0 / 0` |
| 18 | `6855d505-3987-4c06-aa14-9c208edb4e08` | Extinção da punibilidade (arts. 107 a 120) (`L2`) | `0 / 0 / 0 / 0` |
| 19 | `4593f736-1949-4aee-aefc-bf561f0c4de8` | Ilicitude (ou antijuridicidade) e suas excludentes (arts. 23 a 25) (`L2`) | `0 / 0 / 0 / 0` |
| 20 | `62221c59-c146-49de-acbc-c498a0cf82ab` | Lei nº 1.079 - Crimes de responsabilidade (`L2`) | `0 / 0 / 0 / 0` |
| 21 | `b661c833-7611-4831-a154-1ad43fb22a98` | Lei nº 10.741 - Estatuto da Pessoa Idosa (`L2`) | `0 / 0 / 0 / 0` |
| 22 | `e9f78f33-6d7b-4ae2-acbf-e36ea3887c5d` | Lei nº 10.826 - Estatuto do desarmamento (`L2`) | `0 / 0 / 0 / 0` |
| 23 | `0efbab69-910f-451d-a386-c120e8f6cc8a` | Lei nº 11.340 - Violência contra a mulher (Lei Maria da Penha) (`L2`) | `0 / 0 / 0 / 0` |
| 24 | `216a6942-e61e-4769-a078-f73aad30cdfc` | Lei nº 11.343 - Lei de drogas (`L2`) | `0 / 0 / 0 / 0` |
| 25 | `d8a9f0fa-b5ce-48aa-a75e-c01b3a141c4e` | Lei nº 12.850 - Crime organizado (`L2`) | `0 / 0 / 0 / 0` |
| 26 | `d9e3701b-1054-4776-aac6-8cb357951350` | Lei nº 13.146 - Estatuto da Pessoa com Deficiência (`L2`) | `0 / 0 / 0 / 0` |
| 27 | `690f79db-8c9f-43aa-ad83-c1f8dc7c91f1` | Lei nº 13.431 - Escuta especializada e depoimento especial (`L2`) | `0 / 0 / 0 / 0` |
| 28 | `091e9242-7350-4bb4-ad8a-6b14239ab51d` | Lei nº 13.869 - Abuso de autoridade (`L2`) | `0 / 0 / 0 / 0` |
| 29 | `d5e82ca4-0ea6-450e-af0e-7c668189dabb` | Lei nº 14.344 - Violência doméstica e familiar contra a criança e o adolescente (`L2`) | `0 / 0 / 0 / 0` |
| 30 | `b168df9c-126b-4d31-a3ad-75b0ca6d6c15` | Lei nº 7.210 - Lei de Execução Penal (`L2`) | `0 / 0 / 0 / 0` |
| 31 | `a6338ebc-fd53-4d49-a648-4e8e848c63db` | Lei nº 7.716 - Preconceito de raça ou cor (`L2`) | `0 / 0 / 0 / 0` |
| 32 | `3194de90-191a-4894-a6fd-b81da0ec60ef` | Lei nº 8.069 - Estatuto da Criança e do Adolescente (`L2`) | `0 / 0 / 0 / 0` |
| 33 | `022c7d64-cdb2-4374-a7e8-521599a9373b` | Lei nº 8.072 - Crimes hediondos (`L2`) | `0 / 0 / 0 / 0` |
| 34 | `c3e82c1c-249c-4ca7-ab61-8cc84c8d8090` | Lei nº 8.137 - Crimes contra a ordem tributária (`L2`) | `0 / 0 / 0 / 0` |
| 35 | `2618c50a-5f71-43c1-a1ef-bfdce3b4e214` | Lei nº 9.296 - Interceptação telefônica (`L2`) | `0 / 0 / 0 / 0` |
| 36 | `f544cc0b-34ed-4b0f-af2b-9e63a766c96f` | Lei nº 9.455 - Crimes de tortura (`L2`) | `0 / 0 / 0 / 0` |
| 37 | `ac59a3d2-9d38-416e-abed-5f9aff0910a5` | Lei nº 9.503 - Crimes de trânsito (`L2`) | `0 / 0 / 0 / 0` |
| 38 | `dbc3e1c0-92c8-41cc-a29e-94b1bcba37a3` | Lei nº 9.605 - Crimes ambientais (`L2`) | `0 / 0 / 0 / 0` |
| 39 | `7f66e278-5def-4de8-ac66-a3b458334f99` | Lei nº 9.613 - Lavagem de dinheiro (`L2`) | `0 / 0 / 0 / 0` |
| 40 | `34a4ccee-89f3-4a56-abaf-43f703aa8b69` | Livramento condicional (arts. 83 a 90) (`L2`) | `0 / 0 / 0 / 0` |
| 41 | `9dcdc315-25dd-4be1-ae1c-f61d063e8b51` | Medidas de segurança (arts. 96 a 99) (`L2`) | `0 / 0 / 0 / 0` |
| 42 | `62c52c69-4e36-4a99-aceb-ffadecf9dff7` | Princípios do Direito Penal (`L2`) | `0 / 0 / 0 / 0` |
| 43 | `c8247739-02a8-4c97-a322-e943955729db` | Reabilitação (arts. 93 a 95) (`L2`) | `0 / 0 / 0 / 0` |
| 44 | `ae9a6b49-f738-4a89-a132-31be7fb16ee3` | Suspensão condicional da pena (arts. 77 a 82) (`L2`) | `0 / 0 / 0 / 0` |
| 45 | `c853b75a-20ba-4185-adb2-38e5faf5eb43` | Tipicidade, elementos do fato típico e caminho do crime (arts. 13 a 22) (`L2`) | `0 / 0 / 0 / 0` |

### Direito Constitucional (48 assuntos zerados)

| # | `node_id` | Assunto Folha (`level`) | Contagem (`Q / C / T / P`) |
| :---: | :--- | :--- | :---: |
| 1 | `81a621d1-6f6b-49ce-ad83-3676105dfb8e` | Administração Pública e servidores públicos (arts. 37 a 41) (`L2`) | `0 / 0 / 0 / 0` |
| 2 | `47150fc7-4807-4680-a242-11f410a8594b` | Assistência Social (arts. 203 e 204) (`L2`) | `0 / 0 / 0 / 0` |
| 3 | `f8677db9-9115-42ab-ad0c-df96f4596b94` | Ciência, tecnologia e inovação (arts. 218 e 219) (`L2`) | `0 / 0 / 0 / 0` |
| 4 | `5c2f5761-1402-4f27-a934-1104ff2f2d0f` | Classificação das Constituições (`L2`) | `0 / 0 / 0 / 0` |
| 5 | `1c4aacab-1bf7-4d10-a854-c74252d5b318` | Comissões (art. 58) (`L2`) | `0 / 0 / 0 / 0` |
| 6 | `4bd5cb99-5f8a-426f-aac6-6eb64d44cde2` | Comunicação social (arts. 220 a 224) (`L2`) | `0 / 0 / 0 / 0` |
| 7 | `824cc6c3-bf1b-4fbb-a85c-f811bd873993` | Conceito de Constituição (`L2`) | `0 / 0 / 0 / 0` |
| 8 | `10e5ce68-dc4f-4dc3-a44c-315c188b403f` | Congresso Nacional, Câmara dos Deputados e Senado Federal (arts. 44 a 52) (`L2`) | `0 / 0 / 0 / 0` |
| 9 | `bb58d42c-8350-479e-a55b-608bbb28bf69` | Conselho Nacional de Justiça - CNJ (art. 103-B) (`L2`) | `0 / 0 / 0 / 0` |
| 10 | `7ea32cac-03fe-4e38-a69c-f0c5e39964ce` | Controle de constitucionalidade (`L2`) | `0 / 0 / 0 / 0` |
| 11 | `0c0270b6-faa1-447e-a533-10b97c367227` | Defesa do Estado e das instituições democráticas (arts. 136 a 144) (`L2`) | `0 / 0 / 0 / 0` |
| 12 | `67f78c4f-2e43-4159-a6a1-dcdec499d81b` | Deputados e Senadores (arts. 53 a 56) (`L2`) | `0 / 0 / 0 / 0` |
| 13 | `a9821bb8-f6db-4e59-a1c1-7e80358bf1b3` | Direitos e deveres individuais e coletivos (art. 5º) (`L2`) | `0 / 0 / 0 / 0` |
| 14 | `ddb9cda2-ad80-4206-af59-bacc8550f28d` | Direitos sociais (arts. 6º a 11) (`L2`) | `0 / 0 / 0 / 0` |
| 15 | `3be6388b-baaf-4bb1-ae29-4ce21c5cdbc5` | Distrito Federal e Territórios (arts. 32 e 33) (`L2`) | `0 / 0 / 0 / 0` |
| 16 | `3f68af60-19e8-48f9-a34d-a53df58353e7` | Educação, cultura e desporto (arts. 205 a 217) (`L2`) | `0 / 0 / 0 / 0` |
| 17 | `7f6b07de-8f4a-4e71-ac9a-f3989494ee32` | Eficácia e aplicabilidade das normas constitucionais (`L2`) | `0 / 0 / 0 / 0` |
| 18 | `66aa1228-8d73-4f05-a3ee-e7de80fa81aa` | Família, criança, adolescente e idoso (arts. 226 a 230) (`L2`) | `0 / 0 / 0 / 0` |
| 19 | `cf7d18a6-2464-450a-a8f1-720fd05d8b5a` | Finanças Públicas e Orçamentos (arts. 163 a 169) (`L2`) | `0 / 0 / 0 / 0` |
| 20 | `54449bca-e5bb-4638-ae0f-29e9630c1077` | Fiscalização contábil, financeira e orçamentária (arts. 70 a 75) (`L2`) | `0 / 0 / 0 / 0` |
| 21 | `8676f1b6-2248-430c-a007-edbd75c9720d` | Funções essenciais à Justiça (arts. 127 a 135) (`L2`) | `0 / 0 / 0 / 0` |
| 22 | `0a8d21bc-279c-48b3-a340-ec70e7dca8ca` | Índios (arts. 231 e 232) (`L2`) | `0 / 0 / 0 / 0` |
| 23 | `0e1bdd17-9847-4618-a530-45e7bea0ec4b` | Interpretação Constitucional (`L2`) | `0 / 0 / 0 / 0` |
| 24 | `8191c42e-9ea2-4570-aeba-54bb72cab77c` | Intervenção (arts. 34 a 36) (`L2`) | `0 / 0 / 0 / 0` |
| 25 | `32fbfa67-bd54-4fa2-aba6-d371dde422a8` | Justiça do Trabalho (arts. 111 a 117) (`L2`) | `0 / 0 / 0 / 0` |
| 26 | `bfb69278-451d-4c37-aa37-605595f8ffe2` | Justiça Eleitoral (arts. 118 a 121) (`L2`) | `0 / 0 / 0 / 0` |
| 27 | `f7601d5d-c3e5-4b67-ae53-67622f74b473` | Justiça Estadual (arts. 125 e 126) (`L2`) | `0 / 0 / 0 / 0` |
| 28 | `1a89a61b-040b-4dbf-aea5-e814042a7ea2` | Justiça Federal (arts. 106 a 110) (`L2`) | `0 / 0 / 0 / 0` |
| 29 | `8eeb2fdf-76d8-4a21-a7fb-0cddee52db97` | Justiça Militar (arts. 122 a 124) (`L2`) | `0 / 0 / 0 / 0` |
| 30 | `2db0fde5-8312-4eb5-aa5f-1021eba259e3` | Meio ambiente (art. 225) (`L2`) | `0 / 0 / 0 / 0` |
| 31 | `91d292d9-b428-4f85-ab94-fe505e1c30df` | Militares (art. 42) (`L2`) | `0 / 0 / 0 / 0` |
| 32 | `182b955a-45a9-48bb-a055-43dca796d35a` | Ministros de Estado e Conselhos (arts. 87 a 91) (`L2`) | `0 / 0 / 0 / 0` |
| 33 | `550d363a-f01c-4e6c-a497-55428c884144` | Nacionalidade (arts. 12 e 13) (`L2`) | `0 / 0 / 0 / 0` |
| 34 | `ec5034c6-a77d-4622-a432-7c5d28d92fc0` | Partidos políticos (art. 17) (`L2`) | `0 / 0 / 0 / 0` |
| 35 | `638d4c06-8acf-4657-ad3a-9d79ea5f382f` | Poder Constituinte (`L2`) | `0 / 0 / 0 / 0` |
| 36 | `c21f1fd4-5200-401f-a833-4cf868497f6c` | Poder Judiciário: disposições gerais (arts. 92 a 100) (`L2`) | `0 / 0 / 0 / 0` |
| 37 | `058863cb-8efc-4534-a568-2684185b8364` | Política urbana, agrária e fundiária (arts. 182 a 192) (`L2`) | `0 / 0 / 0 / 0` |
| 38 | `932b0906-abb3-4b5a-a7d5-025f3090aae9` | Presidente e Vice-Presidente: atribuições e responsabilidades (arts. 76 a 86) (`L2`) | `0 / 0 / 0 / 0` |
| 39 | `e974ca06-b0d5-4520-a562-3b9c83c08b88` | Previdência Social (arts. 201 e 202) (`L2`) | `0 / 0 / 0 / 0` |
| 40 | `a7e7c00e-f61d-43c7-a3cc-8418dc536071` | Princípios Gerais da Atividade Econômica (arts. 170 a 181) (`L2`) | `0 / 0 / 0 / 0` |
| 41 | `b2a64ca8-e4c7-4bdf-ab11-dd49c931e08d` | Processo legislativo (arts. 59 a 69) (`L2`) | `0 / 0 / 0 / 0` |
| 42 | `7fc67ece-e147-4952-a601-d6c612c83232` | Reuniões (art. 57) (`L2`) | `0 / 0 / 0 / 0` |
| 43 | `94b00fb4-8dc4-43fb-aa33-8c0832bad236` | Saúde (arts. 196 a 200) (`L2`) | `0 / 0 / 0 / 0` |
| 44 | `e7752100-cacd-4675-abec-6a0dc2a981b4` | Seguridade Social (arts. 193 a 195) (`L2`) | `0 / 0 / 0 / 0` |
| 45 | `16496088-4e02-4d21-a568-537d0ff288a1` | Sistema Tributário Nacional (arts. 145 a 162) (`L2`) | `0 / 0 / 0 / 0` |
| 46 | `60d87b5f-8cf7-42d0-a950-96046aa0946a` | Superior Tribunal de Justiça - STJ (arts. 104 e 105) (`L2`) | `0 / 0 / 0 / 0` |
| 47 | `eba70e46-f53f-4c01-a8ad-7150a8fffd42` | Supremo Tribunal Federal - STF (arts. 101 a 103-A) (`L2`) | `0 / 0 / 0 / 0` |
| 48 | `d7968889-ad8d-443b-a8f3-ff0272a61bba` | União, Estados e Municípios (arts. 18 a 31) (`L2`) | `0 / 0 / 0 / 0` |

### Direito Administrativo (46 assuntos zerados)

| # | `node_id` | Assunto Folha (`level`) | Contagem (`Q / C / T / P`) |
| :---: | :--- | :--- | :---: |
| 1 | `febd20ae-1acc-4231-aaf0-5a4287fd32f7` | Agências Reguladoras e Agências Executivas (`L2`) | `0 / 0 / 0 / 0` |
| 2 | `4dc7aee4-4b32-4df6-aea3-ffb6921d5507` | Agentes públicos (`L2`) | `0 / 0 / 0 / 0` |
| 3 | `5f5f50dc-8f15-4b49-a5fa-009fb3b15d8c` | Atos administrativos (parte 1) (`L2`) | `0 / 0 / 0 / 0` |
| 4 | `0f6ad589-c397-4c9e-a2c3-ab8e92a2c6da` | Atos administrativos (parte 2) (`L2`) | `0 / 0 / 0 / 0` |
| 5 | `d6ba71fe-ce04-4a20-a028-17a82b286a7b` | Bens públicos (`L2`) | `0 / 0 / 0 / 0` |
| 6 | `68d887f0-2673-49dc-a728-df97a871f71f` | Conceitos e princípios explícitos e implícitos (`L2`) | `0 / 0 / 0 / 0` |
| 7 | `d7af599a-0d74-4550-a9bf-a0689e7786a3` | Consórcios públicos (Lei nº 11.107) (`L2`) | `0 / 0 / 0 / 0` |
| 8 | `764632bf-41f9-4757-a0ed-3191fcc49121` | Contratos Administrativos (Lei nº 14.133) - arts. 155 a 194 (`L2`) | `0 / 0 / 0 / 0` |
| 9 | `6c01d9cb-455c-4727-a336-aa82b3ff8f9a` | Contratos Administrativos (Lei nº 14.133) - arts. 89 a 154 (`L2`) | `0 / 0 / 0 / 0` |
| 10 | `67ec5161-7167-4bce-ac67-96698066fe9d` | Controle da Administração Pública (`L2`) | `0 / 0 / 0 / 0` |
| 11 | `7bb80be3-22c5-44dd-a4ef-fd58d210a1b0` | Controle externo e procedimentos de tomada de contas (`L2`) | `0 / 0 / 0 / 0` |
| 12 | `a8715d58-b067-4329-a647-b8bfcc097207` | Convênios (Decreto nº 11.531) (`L2`) | `0 / 0 / 0 / 0` |
| 13 | `151eb68f-c3f2-48db-a724-efd471effcdc` | Credenciamento (Decreto nº 11.878) (`L2`) | `0 / 0 / 0 / 0` |
| 14 | `28dfca47-c3a1-467e-a3e7-5d5fb685a0af` | Decreto nº 10.024 - Pregão Eletrônico (`L2`) | `0 / 0 / 0 / 0` |
| 15 | `4fc899f3-8098-4818-a6e7-0d07e1887384` | Decreto nº 6.017 - Regulamenta a Lei de Consórcios (`L2`) | `0 / 0 / 0 / 0` |
| 16 | `82894ad6-95b8-4b62-abf4-7dc2ff31590c` | Decreto nº 9.830 - Regulamenta a LINDB (`L2`) | `0 / 0 / 0 / 0` |
| 17 | `acc22cce-f5c6-4b01-ad4d-6516fdf37c98` | Decreto-Lei nº 4.657 - Lei de Introdução às Normas do Direito Brasileiro (LINDB) (`L2`) | `0 / 0 / 0 / 0` |
| 18 | `f3b8f9ce-62f7-4fe6-a320-bf8f07d0c37f` | Desburocratização e simplificação (Lei nº 13.726) (`L2`) | `0 / 0 / 0 / 0` |
| 19 | `8bf700de-6cbf-4971-ab4f-1ba604202e31` | Direitos dos usuários de serviços públicos (Lei nº 13.460) (`L2`) | `0 / 0 / 0 / 0` |
| 20 | `8673a175-a7ba-4f80-a5c6-068a0e9e98cf` | Gestão e fiscalização de contratos (Decreto nº 11.246) (`L2`) | `0 / 0 / 0 / 0` |
| 21 | `02610bc4-b191-4f53-ad90-d0d1f13db8fa` | Improbidade administrativa (Lei nº 8.429) (`L2`) | `0 / 0 / 0 / 0` |
| 22 | `9d8c4b12-e7dc-426a-ace8-11c7fe1928f1` | Intervenção do Estado na propriedade (`L2`) | `0 / 0 / 0 / 0` |
| 23 | `f3f89125-1530-49f8-ab11-3f81038eab6b` | Lei Anticorrupção (Lei nº 12.846) (`L2`) | `0 / 0 / 0 / 0` |
| 24 | `35c11d05-e436-492e-a3ad-4de78ee8715a` | Lei Geral de Proteção de Dados - LGPD (Lei nº 13.709) (`L2`) | `0 / 0 / 0 / 0` |
| 25 | `3b41c0ea-d4d4-429a-add2-bef77d2f81ac` | Lei nº 11.416 - Plano de Carreira no Judiciário Federal (`L2`) | `0 / 0 / 0 / 0` |
| 26 | `d1a90b4c-8ba9-4c87-aa9c-c841721c0d98` | Lei nº 12.527 - Lei de Acesso à Informação (LAI) (`L2`) | `0 / 0 / 0 / 0` |
| 27 | `c2696433-92cc-4433-aba9-3cf3003d2219` | Lei nº 13.869 - Abuso de autoridade (`L2`) | `0 / 0 / 0 / 0` |
| 28 | `ffd39a7b-bc18-4ef8-ae5d-d608cec7acd0` | Lei nº 9.637 - Organizações Sociais (`L2`) | `0 / 0 / 0 / 0` |
| 29 | `d3a177e3-2943-409f-ae11-c87a3dd184f8` | Lei nº 9.790 - Organizações da Sociedade Civil de Interesse Público (`L2`) | `0 / 0 / 0 / 0` |
| 30 | `d52632a7-9e9a-4449-ac67-f212ce82e448` | Licitações (Lei nº 14.133) - arts. 18 a 71 (`L2`) | `0 / 0 / 0 / 0` |
| 31 | `75d18295-ac63-465f-a301-2a0c50e01a06` | Licitações (Lei nº 14.133) - arts. 1º a 17 (`L2`) | `0 / 0 / 0 / 0` |
| 32 | `0cd8c4a3-e0ee-4e79-a7fa-7b834e76eb61` | Licitações (Lei nº 14.133) - arts. 72 a 88 (`L2`) | `0 / 0 / 0 / 0` |
| 33 | `9d922de5-00ee-4cca-a2fb-2dada2946665` | Paraestatais (`L2`) | `0 / 0 / 0 / 0` |
| 34 | `ceb02009-9592-4f13-a89d-f8a5878696fc` | Parcerias com as organizações da sociedade civil (Lei nº 13.019) (`L2`) | `0 / 0 / 0 / 0` |
| 35 | `78d1e44d-ebc1-4dd5-aacc-02d2ef0d499c` | Parcerias público-privadas (Lei nº 11.079) (`L2`) | `0 / 0 / 0 / 0` |
| 36 | `5bddfefd-11a1-4da4-a9a0-277c62d92a9d` | Poderes administrativos (`L2`) | `0 / 0 / 0 / 0` |
| 37 | `3e5392c2-1938-4a06-a01c-62073785314a` | Processo administrativo federal (Lei nº 9.784) (`L2`) | `0 / 0 / 0 / 0` |
| 38 | `c2f9f7d4-ccfd-4583-a12c-7b716cbaa7d7` | Prorrogação e relicitação dos contratos de parceria (Lei nº 13.448) (`L2`) | `0 / 0 / 0 / 0` |
| 39 | `b63c0e08-7ae4-4ef9-ac77-33500466102a` | Regime dos servidores públicos (Lei nº 8.112) - arts. 116 a 142 (`L2`) | `0 / 0 / 0 / 0` |
| 40 | `28bbf870-dfdf-465d-a8a8-6ea989b681e4` | Regime dos servidores públicos (Lei nº 8.112) - arts. 143 a 253 (`L2`) | `0 / 0 / 0 / 0` |
| 41 | `5e44596f-2447-446e-aad8-0c0798dbbdb3` | Regime dos servidores públicos (Lei nº 8.112) - arts. 1º a 39 (`L2`) | `0 / 0 / 0 / 0` |
| 42 | `7c8b7abb-ef17-4621-a48c-6404f41e7fc9` | Regime dos servidores públicos (Lei nº 8.112) - arts. 40 a 80 (`L2`) | `0 / 0 / 0 / 0` |
| 43 | `7f6f201c-6182-4caa-a829-44c6f7a5ab61` | Regime dos servidores públicos (Lei nº 8.112) - arts. 81 a 115 (`L2`) | `0 / 0 / 0 / 0` |
| 44 | `56eccdfd-2a93-4b86-a354-e6a175505518` | Resolução CNJ nº 347 - Política de Governança das Contratações (`L2`) | `0 / 0 / 0 / 0` |
| 45 | `b8784593-063d-4996-aacc-70a337772548` | Serviços públicos (Lei nº 8.987) (`L2`) | `0 / 0 / 0 / 0` |
| 46 | `6daee80b-feec-455b-a9ff-6186f46cce80` | Sistema de Registro de Preços (Decreto nº 11.462) (`L2`) | `0 / 0 / 0 / 0` |

### Processo Penal (25 assuntos zerados)

| # | `node_id` | Assunto Folha (`level`) | Contagem (`Q / C / T / P`) |
| :---: | :--- | :--- | :---: |
| 1 | `43e7995d-e8c2-4060-a988-9aacaefd02e8` | Ação civil ex delicto (arts. 63 a 68) (`L2`) | `0 / 0 / 0 / 0` |
| 2 | `3e37e223-d450-4dc8-a3ca-51b9cd410a5c` | Competência processual penal (arts. 69 a 91) (`L2`) | `0 / 0 / 0 / 0` |
| 3 | `3e33b03b-99f3-45d8-a5ae-798a0d59ca2e` | Comunicação dos atos processuais, citações e intimações (arts. 351 a 372) (`L2`) | `0 / 0 / 0 / 0` |
| 4 | `6b12ee97-4da5-4837-a8a1-2617cdf31385` | Disposições gerais (arts. 791 a 811) (`L2`) | `0 / 0 / 0 / 0` |
| 5 | `48cc8c6f-8bd8-4e89-acdb-5333fda120eb` | Disposições preliminares (arts. 1º ao 3º-F) (`L2`) | `0 / 0 / 0 / 0` |
| 6 | `2b141870-f194-4bf7-a85f-675e95e62223` | Habeas Corpus (arts. 647 a 667) (`L2`) | `0 / 0 / 0 / 0` |
| 7 | `f50bdb8e-3c7a-4597-add1-41deb682610a` | Inquérito policial (arts. 4º ao 23) (`L2`) | `0 / 0 / 0 / 0` |
| 8 | `94262e24-86d6-4754-ad90-a5df6d7ce91e` | Introdução e princípios processuais penais (`L2`) | `0 / 0 / 0 / 0` |
| 9 | `0bd236e7-df45-4192-aa94-2520c727c0c2` | Lei nº 10.259 - Juizados Especiais Federais (`L2`) | `0 / 0 / 0 / 0` |
| 10 | `92c0c369-e329-445b-ac22-d8694b061ee1` | Lei nº 12.016 - Mandado de Segurança (`L2`) | `0 / 0 / 0 / 0` |
| 11 | `589720bd-f7b4-41fd-a3f8-6a47fc553b52` | Lei nº 7.210 - Lei de Execução Penal (`L2`) | `0 / 0 / 0 / 0` |
| 12 | `929f2e1d-caeb-447c-a745-ee681ab4e03c` | Lei nº 8.038 - Ação penal originária dos tribunais (`L2`) | `0 / 0 / 0 / 0` |
| 13 | `d8a8647f-2fc8-461b-a0a6-c68091470a3e` | Lei nº 9.099 - Juizados Especiais Criminais (`L2`) | `0 / 0 / 0 / 0` |
| 14 | `d9d8871b-d183-4468-ab23-1f78268f9963` | Lei nº 9.296 - Interceptação telefônica (`L2`) | `0 / 0 / 0 / 0` |
| 15 | `10a501c5-9b28-4a0d-a4ca-72e2f8962d09` | Lei nº 9.613 - Lavagem de dinheiro (`L2`) | `0 / 0 / 0 / 0` |
| 16 | `5c8ff584-ee89-4fe7-af2c-7ba7aad4d165` | Lei nº 9.807 - Proteção a testemunhas (`L2`) | `0 / 0 / 0 / 0` |
| 17 | `6576aa36-d8ef-430c-a162-85a77fde33cd` | Nulidades (arts. 563 a 573) (`L2`) | `0 / 0 / 0 / 0` |
| 18 | `6aa6a292-3ea4-413f-a099-d4d7fc66aafd` | Prisão, medidas cautelares e liberdade provisória (arts. 282 a 350) (`L2`) | `0 / 0 / 0 / 0` |
| 19 | `4449afd3-5338-458a-ac33-c88374a430d4` | Processo comum, instrução criminal e Tribunal do Júri (arts. 394 a 497) (`L2`) | `0 / 0 / 0 / 0` |
| 20 | `35021531-5243-4f2d-a69a-f5df4dabdf63` | Processos especiais (arts. 513 a 555) (`L2`) | `0 / 0 / 0 / 0` |
| 21 | `a62b0e21-8069-4644-aa67-f267bff1a553` | Prova (arts. 155 a 250) (`L2`) | `0 / 0 / 0 / 0` |
| 22 | `b46260b7-16a0-4597-a7b8-910629b646bc` | Questões e processos incidentes (arts. 92 a 154) (`L2`) | `0 / 0 / 0 / 0` |
| 23 | `460acf0f-2421-4458-aba9-e7cd6aee5c5c` | Recursos, apelação e revisão (arts. 574 a 646) (`L2`) | `0 / 0 / 0 / 0` |
| 24 | `130fc97c-c87b-444e-ae36-37eb5bf6d4b4` | Sentença (arts. 381 a 393) (`L2`) | `0 / 0 / 0 / 0` |
| 25 | `aebe8c6d-68b5-465e-a0fe-0192b40fa0a5` | Sujeitos do processo penal (arts. 251 a 281) (`L2`) | `0 / 0 / 0 / 0` |

### Língua Portuguesa (23 assuntos zerados)

| # | `node_id` | Assunto Folha (`level`) | Contagem (`Q / C / T / P`) |
| :---: | :--- | :--- | :---: |
| 1 | `0381a29b-58d9-4295-af07-b128895b83ed` | Análise e reescrita de frases (`L2`) | `0 / 0 / 0 / 0` |
| 2 | `4b904c78-6a12-492e-a89c-d8f715586808` | Coesão e coerência (`L2`) | `0 / 0 / 0 / 0` |
| 3 | `1b312fee-0c54-4609-a7c4-62cf6ec84953` | Concordância (`L2`) | `0 / 0 / 0 / 0` |
| 4 | `ec46b7b1-de11-4831-a9a3-b529f402f6de` | Crase (`L2`) | `0 / 0 / 0 / 0` |
| 5 | `882b32cc-fa2f-49ac-a710-40c47bee91d2` | Discurso direto e indireto (`L2`) | `0 / 0 / 0 / 0` |
| 6 | `45ac7920-a18b-4aa2-ae62-68bf8007f95a` | Elementos da comunicação e funções da linguagem (`L2`) | `0 / 0 / 0 / 0` |
| 7 | `ec99e38f-8e78-4d12-a513-20ae41a9ffb4` | Figuras de linguagem (`L2`) | `0 / 0 / 0 / 0` |
| 8 | `bafe802b-e8a8-45b2-abf5-736ad5c8b067` | Formação de palavras (`L2`) | `0 / 0 / 0 / 0` |
| 9 | `e3b26dca-b49b-45b0-a569-64a959ca28fb` | Funções do QUE e de outros pronomes (`L2`) | `0 / 0 / 0 / 0` |
| 10 | `438b3864-251e-43e3-a70c-95a43544cdd6` | Hífen (`L2`) | `0 / 0 / 0 / 0` |
| 11 | `54600c27-ef52-4016-adea-00b27e65f407` | Interpretação e compreensão textual (`L2`) | `0 / 0 / 0 / 0` |
| 12 | `869175a0-c8ac-4491-aef1-767147136b14` | Ortografia (`L2`) | `0 / 0 / 0 / 0` |
| 13 | `c3f74912-e943-457f-af7f-6adec530ee87` | Período composto (coordenação e subordinação) (`L2`) | `0 / 0 / 0 / 0` |
| 14 | `83f4cb1a-751d-4915-a4e2-4ac5ac757825` | Pontuação (`L2`) | `0 / 0 / 0 / 0` |
| 15 | `7a0b3a77-3c0e-40a6-a4c5-b709b4b36591` | Porquês (`L2`) | `0 / 0 / 0 / 0` |
| 16 | `a396720a-14af-4381-ad4b-9f2c77ba002c` | Redação Oficial (`L2`) | `0 / 0 / 0 / 0` |
| 17 | `86cb8698-3909-41fd-a5f7-ed2800bd6c55` | Regência (`L2`) | `0 / 0 / 0 / 0` |
| 18 | `e4e2ce75-3ba2-4891-af40-20133c82e994` | Semântica e significação das palavras (`L2`) | `0 / 0 / 0 / 0` |
| 19 | `bcb8194e-8af7-438f-aa3b-f96132496f27` | Sintaxe (`L2`) | `0 / 0 / 0 / 0` |
| 20 | `6c813799-6ccb-4d13-aa22-419c568bb2b9` | Substantivo, Artigo, Numeral, Adjetivo, Advérbio, Preposição, Interjeição e Conjunção (`L2`) | `0 / 0 / 0 / 0` |
| 21 | `c0656cda-4635-4d93-a299-a41cf7f6129f` | Tipos e gêneros textuais (`L2`) | `0 / 0 / 0 / 0` |
| 22 | `0ff046d9-a0b8-4a4f-aaae-598ebe0b0a6d` | Verbo (`L2`) | `0 / 0 / 0 / 0` |
| 23 | `3d626b10-e30f-4460-aead-631ad52ba56a` | Vozes verbais e funções do SE (`L2`) | `0 / 0 / 0 / 0` |

---

## 4. Checagem das 21 Matérias do Catálogo Base

Conferência explícita entre a lista das 21 frentes do catálogo base e o que existe hoje em `taxonomy_nodes` (`level = 1`):

| # | Frente do Catálogo Base | Status no Banco | Disciplina Correspondente (`slug`) | Folhas (Completas / Total) | Total de Cards |
| :---: | :--- | :--- | :--- | :---: | :---: |
| 1 | Português | Presente | `Língua Portuguesa` (`lingua-portuguesa`) | 8 / 31 | 189 |
| 2 | Matemática e Raciocínio Lógico | Parcial (apenas RLM) | `Raciocínio Lógico` (`raciocinio-logico`) · falta frente de Matemática | 6 / 6 | 56 |
| 3 | Informática | Ausente | Não cadastrada em `taxonomy_nodes` | 0 / 0 | 0 |
| 4 | Direitos Humanos | Ausente | Não cadastrada como matéria em `taxonomy_nodes` | 0 / 0 | 0 |
| 5 | Direitos das Pessoas com Deficiência | Ausente como matéria | Não há matéria própria (existe apenas `Lei nº 13.146` em Direito Penal) | 0 / 0 | 0 |
| 6 | Direito Constitucional | Presente | `Direito Constitucional` (`direito-constitucional`) | 8 / 56 | 132 |
| 7 | Direito Administrativo | Presente | `Direito Administrativo` (`direito-administrativo`) | 8 / 54 | 150 |
| 8 | Direito do Trabalho | Ausente | Não cadastrada em `taxonomy_nodes` | 0 / 0 | 0 |
| 9 | Direito Processual do Trabalho | Ausente | Não cadastrada em `taxonomy_nodes` | 0 / 0 | 0 |
| 10 | Administração | Presente | `Administração` (`administracao`) | 2 / 32 | 18 |
| 11 | Orçamento Público | Ausente | Não cadastrada como matéria em `taxonomy_nodes` | 0 / 0 | 0 |
| 12 | Direito Civil | Ausente | Não cadastrada em `taxonomy_nodes` | 0 / 0 | 0 |
| 13 | Direito Processual Civil | Presente | `Processo Civil` (`processo-civil`) | 1 / 62 | 9 |
| 14 | Direito Penal | Presente | `Direito Penal` (`direito-penal`) | 6 / 51 | 112 |
| 15 | Direito Processual Penal | Presente | `Processo Penal` (`processo-penal`) | 6 / 31 | 134 |
| 16 | Direito Tributário | Presente | `Direito Tributário` (`direito-tributario`) | 5 / 5 | 47 |
| 17 | Direito Previdenciário | Ausente | Não cadastrada em `taxonomy_nodes` | 0 / 0 | 0 |
| 18 | Direito Ambiental e Sustentabilidade | Ausente como matéria | Não cadastrada como matéria (existem apenas `Lei nº 9.605` em Penal e `Meio ambiente (art. 225)` em Const.) | 0 / 0 | 0 |
| 19 | Legislação Interna (TRT-8) | Ausente | Não cadastrada em `taxonomy_nodes` | 0 / 0 | 0 |
| 20 | Legislação Interna (TRT-4) | Ausente | Não cadastrada em `taxonomy_nodes` | 0 / 0 | 0 |
| 21 | Redação Imbatível | Ausente como matéria | Não cadastrada como matéria (há apenas o assunto `Redação Oficial` em Língua Portuguesa) | 0 / 0 | 0 |

**Disciplina extra presente no banco (fora da lista das 21):** `Contabilidade Geral` (`contabilidade-geral`), com `5 / 5` assuntos folha completos e `47` cards aprovados.
