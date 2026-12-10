# Metodologia Pedagógica Canônica · Papiragram

Este documento formaliza as **5 diretrizes pedagógicas oficiais** que governam a expansão do catálogo, a carga cognitiva das questões, a escala de proficiência e o motor de ranqueamento adaptativo do **Papiragram**. Ele é a fonte única da verdade para criação de lotes, contratos (`core/papiragram-contracts.js`), motor de fila (`core/papiragram-feed-engine.js`) e validadores.

---

## 1. Expansão Guiada por Matérias (`taxonomy_nodes`), Nunca por Editais (`exam_templates`)

* A árvore completa de disciplinas (`level = 1`) e assuntos folha (`level = 2` ou folhas terminais) em `public.taxonomy_nodes` é a **única referência oficial** para planejamento, produção e cobertura de catálogo.
* `exam_templates` e `exam_template_nodes` são apenas recortes e filtros de visualização para o aluno e **nunca** devem limitar, bloquear ou ditar a prioridade de criação de conteúdo.
* **Piso padrão por assunto folha:** **9 cards aprovados**, compostos por:
  * `6 question` (seguindo a proporção obrigatória da Seção 3);
  * `2 carousel` de 5 a 7 telas (seguindo os arquétipos de `docs/METODOLOGIA-CARROSSEIS.md`);
  * `1 short_post` com até `280` caracteres e `0` travessões (`—`).

---

## 2. Taxonomia de Complexidade das Questões em 3 Níveis (Controle de Carga Cognitiva)

Toda questão do catálogo segue uma classificação explícita de carga cognitiva (`cognitive_tier` / `difficulty_tier`):

| Nível | Nome Oficial | Metadados Aceitos | Faixa do Enunciado | Características Pedagógicas |
| :--- | :--- | :--- | :--- | :--- |
| **Nível 1** | **Fixação Rápida** (`memorizacao`) | `letra_lei`, `facil`, `memorizacao` | `70` a `200` caracteres (classificação automática `<= 200`) | Direto ao ponto (prazos, competências, exceções literais, regras gramaticais diretas, sem histórias ou personagens fictícios). Alternativas curtas (`1` a `6` palavras quando A–D), projetado para leitura e resposta em **10 a 15 segundos** no celular. |
| **Nível 2** | **Atenção e Pegadinha** (`atencao`) | `cebraspe`, `lei_seca_modificada`, `media`, `atencao`, `fcc_outras` | `201` a `400` caracteres | Cobra distinções normativas, exceções clássicas e inversões sutis típicas de banca. |
| **Nível 3** | **Caso Concreto e Alta Complexidade** (`caso_concreto`) | `fgv`, `dificil`, `caso_concreto` | `> 400` caracteres | Situação hipotética aplicada, jurisprudência e interpretação integrada. |

> **Precedência na classificação automática:** questões marcadas com `fgv`, `dificil`, `caso_concreto` ou enunciado `> 400` caracteres são classificadas como **Nível 3**; caso contrário, `letra_lei`, `facil`, `memorizacao` ou enunciado `<= 200` caracteres são **Nível 1**; os demais casos intermediários são **Nível 2**.

---

## 3. Proporção Obrigatória de Produção nos Lotes

Para manter o estudo leve no celular e favorecer a memorização ativa, cada bloco de **6 questões** de um assunto folha deve obedecer à seguinte distribuição:

* **4 questões Nível 1 (Fixação Rápida):** ~67% do bloco.
* **1 questão Nível 2 (Atenção e Pegadinha):** ~17% do bloco.
* **1 questão Nível 3 (Caso Concreto e Alta Complexidade):** ~16% do bloco.

Lotes maiores (ex.: 9 ou 12 questões em assuntos extensos) devem manter essa mesma razão de **4 : 1 : 1** sempre que possível.

---

## 4. Escala Oficial de Proficiência em 5 Níveis

O domínio de cada tópico folha (`node_id`) pelo aluno é medido em **5 estágios progressivos**:

| Estágio | Critério Matemático | Significado Pedagógico |
| :--- | :--- | :--- |
| **`novo`** | `0` tentativas | Assunto ainda não iniciado pelo aluno. |
| **`descoberta`** | `>= 1` tentativa | Contato inicial com o tópico, ainda sem repetição espaçada consolidada. |
| **`consolidacao`** | `>= 8` tentativas em `>= 2` dias distintos | Fase de fixação ativa e redução de erros recorrentes. |
| **`dominado`** | `>= 15` tentativas em `>= 3` dias distintos, `>= 75%` de cobertura única do tópico e `>= 80%` de acerto nas últimas 10 tentativas | Domínio consistente com boa amplitude de questões inéditas. |
| **`perito`** | `>= 25` tentativas em `>= 5` dias distintos, janela mínima de `>= 14` dias entre primeira e última prática, `>= 80%` de cobertura única e `>= 85%` de acerto nas últimas 10 tentativas | Retenção de longo prazo comprovada em múltiplas sessões espaçadas. |

### Alertas Transversais
* **`is_at_risk`:** `>= 5` tentativas no tópico e taxa de acerto recente `< 65%`.
* **`needs_review`:** tópico em estágio `dominado` ou `perito` sem prática há `14 dias` (P1), `21 dias` (P2) ou `30 dias` (P3).

A tela [Progresso por Assunto](arquitetura-progresso.md) apresenta os cinco estágios por matéria do ciclo ativo. A pílula do card abre `progresso.html?discipline=<uuid>&node=<uuid>`. A linha do assunto abre `reels.html?node=<uuid>&foco=1` para treinar nesse recorte.

---

## 5. Progressão Adaptativa do Feed e Cadência Anti-Fadiga

O motor de ranqueamento do feed **Para Você** (`core/papiragram-feed-engine.js`) consome as constantes canônicas de `core/papiragram-contracts.js` para adaptar o ritmo à proficiência do aluno:

* **Tópicos `novo` ou `descoberta`:** prioriza **Nível 1 (Fixação Rápida)** e carrosséis, aplicando penalidade forte nas questões **Nível 3** para deixá-las para depois.
* **Tópicos `consolidacao`:** aplica mix equilibrado de **50% Nível 1**, **35% Nível 2** e **15% Nível 3**.
* **Tópicos `dominado` ou `perito`:** libera integralmente **Nível 2** e **Nível 3**, mantendo **Nível 1** para revisão rápida.
* **Trava de ritmo (Anti-Exaustão):**
  1. Nunca agendar duas questões **Nível 3** consecutivas no feed principal.
  2. Em cada janela de **5 cards** no feed, garantir pelo menos **3 cards de baixo atrito** (questão Nível 1, `carousel`, `short_post`, `poll` ou `flashcard`).
* **Selo de Ritmo no Card:** questões classificadas como **Nível 1 (Fixação Rápida)** exibem a tag discreta **`Fixação rápida`** no cabeçalho do card.

### Flashcard de recuperação ativa (`flashcard`)

Use o formato para recuperar de memória um **conceito, prazo, mnemônico ou fórmula**. Priorize fundamentos de Direito e de Raciocínio Lógico-Matemático que o aluno consiga enunciar em até **10 segundos**.

| Campo | Regra editorial |
| --- | --- |
| `front` (ou `enunciado`) | Um estímulo direto, com até **80 caracteres** e **duas linhas** no card. Escreva uma única pergunta ou peça uma fórmula específica. |
| `back` (ou `ponto_chave` / `comentario`) | Resposta direta de até **140 caracteres**. Destaque o núcleo com **negrito**, como o prazo, a condição decisiva ou a própria fórmula. |
| `explanation` (ou `explicacao`) | Opcional, com até **160 caracteres**. Use para uma ressalva, a leitura das variáveis ou um exemplo curto. |
| `timer_seconds` | Fixo em **10**. O valor padrão é aplicado quando o campo está ausente. |

Em `feed_cards`, grave `card_type: 'question'` com `content_payload.formato: 'flashcard'`. O app normaliza a peça para o tipo de exibição `flashcard` e reutiliza a RPC de tentativa das questões, incluindo XP, Ofensiva, proficiência, revisão espaçada e Caderno de Erros.

O payload dispensa alternativas e gabarito de múltipla escolha. Use `enunciado` quando a frente precisar aparecer na busca textual do Modo Foco e preencha `concept_key` para vincular o card ao tema em estudo.

```json
{
  "formato": "flashcard",
  "enunciado": "Qual é a negação de P → Q?",
  "back": "**P ∧ ¬Q**",
  "explanation": "A implicação é falsa quando P é verdadeira e Q é falsa.",
  "timer_seconds": 10
}
```

No **Protocolo Sanduíche**, use o flashcard como recuperação rápida entre questões objetivas. Quando houver candidatos na fila, a cadência intercala um flashcard após duas questões objetivas seguidas e intercala outra peça após cada flashcard.

A sequência de correção e validação do Sanduíche tem prioridade. Em recortes formados só por flashcards, a fila continua com os cards disponíveis.

A tentativa é registrada na autoavaliação. **Lembrei** conta como acerto e **Esqueci** conta como erro.

---

## 6. Contestação, Quarentena Ponderada e Curadoria (`card_reports`)

Para manter a qualidade editorial sem prejudicar o aluno diante de eventuais erros de gabarito ou desatualização legislativa:

* **Tabela e Unicidade:** reportes ficam registrados em `public.card_reports` (`UNIQUE (card_id, reporter_key)`), com snapshot imutável do card (`card_snapshot`) e contexto da tentativa (`reporter_context`).
* **Pesos de Credibilidade (`core/papiragram-reports.js`):**
  * Aluno acertou a questão e mesmo assim sinalizou (`was_correct === true`): **`3.0`**;
  * Tópico em **`dominado`** ou **`perito`**: **`2.0`**;
  * Tópico em **`consolidacao`**: **`1.0`**;
  * Tópico em **`novo`**, **`descoberta`** ou sem tentativa prévia: **`0.5`**.
* **Quarentena Automática Ponderada:** o trigger `fn_evaluate_card_report_quarantine()` soma os pesos abertos nos motivos críticos (`gabarito_errado`, `desatualizada`, `enunciado_ambiguo`, `assunto_trocado`) e altera `feed_cards.status` para `'revisao'` quando `soma_pesos >= 4.00` **e** `distinct_reporters >= 2`.
* **Proteção de Métricas e Expurgo Retroativo:** tentativas contestadas por erro de gabarito ou desatualização recebem `disputed = true` em `Papiragram.analytics` (não entram em Erros 2.0 nem reduzem a precisão/proficiência) e o card é ocultado imediatamente da sessão pelo `Papiragram.feedEngine`. Quando o reporte é resolvido como `corrigido` ou `anulado`, o app expurga o `card_id` do Caderno de Erros local e exibe o selo **Curador** no Painel.
