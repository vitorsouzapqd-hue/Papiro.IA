# Metodologia Pedagógica Canônica · Papiragram

Este documento formaliza as diretrizes pedagógicas oficiais que governam a expansão do catálogo, a carga cognitiva das questões, a escala de proficiência e o motor de ranqueamento adaptativo do **Papiragram**. Ele é a fonte única da verdade para criação de lotes, contratos (`core/papiragram-contracts.js`), motor de fila (`core/papiragram-feed-engine.js`) e validadores.

---

## 1. Expansão Guiada por Matérias (`taxonomy_nodes`), Nunca por Editais (`exam_templates`)

* A árvore completa de disciplinas (`level = 1`) e assuntos folha (`level = 2` ou folhas terminais) em `public.taxonomy_nodes` é a **única referência oficial** para planejamento, produção e cobertura de catálogo.
* `exam_templates` e `exam_template_nodes` são apenas recortes e filtros de visualização para o aluno e **nunca** devem limitar, bloquear ou ditar a prioridade de criação de conteúdo.
* **Piso padrão por assunto folha:** **9 cards aprovados**, compostos por:
  * `6 question` (seguindo a proporção obrigatória da Seção 3);
  * `2 carousel` de 8 a 10 telas (seguindo os arquétipos de `docs/METODOLOGIA-CARROSSEIS.md`);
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

## 4. Proficiência v2 por assunto

A escala acompanha cada par de aluno e assunto folha (`user_id, node_id`). A cadência prevê cerca de 1 hora de estudo por dia, distribuída em micro-sessões de cerca de 85 cards no total.

| Estágio | Tentativas válidas | Dias locais distintos | Intervalo da primeira à última prática | Questões diferentes do catálogo aprovado (`N`) | Acerto recente para subir | Acerto recente para manter |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Novo | 0 | 0 | 0 | 0 | | |
| Descoberta | 1 | 1 | 0 | Primeiro contato, inclusive com flashcard | | |
| Consolidação | 15 | 3 | 5 dias | 50% de `N`, arredondados para cima, até 8 | 65% | 65% |
| Dominado | 30 | 7 | 14 dias | 75% de `N`, arredondados para cima, até 18 | 80% | 70% |
| Perito | 50 | 12 | 30 dias | 80% de `N`, arredondados para cima, até 25 | 85% | 75% |

- O motor testa os estágios do mais alto ao mais baixo e exige todas as condições. A janela usa as últimas 20 tentativas válidas ou todas as disponíveis quando houver menos.
- Os tetos de cobertura permitem ampliar o catálogo por fases. Para manter um estágio confirmado, vale o menor limite entre a meta já cumprida e a meta atual, desde que as questões continuem contabilizadas no assunto.
- Em Consolidação ou acima, questões objetivas precisam ocupar 70% da janela, com arredondamento para cima. Em catálogos menores, a exigência fica limitada ao número de questões aprovadas, com pelo menos uma tentativa objetiva.
- Com cinco ou mais questões aprovadas de nível 2 ou 3 no assunto, Perito também exige pelo menos três tentativas desses níveis na janela e 75% de acerto nelas. A trava fica suspensa abaixo de cinco questões desses níveis.
- Após cair abaixo de 75%, Perito pode manter Dominado a partir de 70%, desde que cumpra as demais metas. Abaixo de 70%, Dominado pode manter Consolidação a partir de 65%.
- O alerta de risco aparece a partir de cinco tentativas quando a precisão recente fica abaixo de 65%.

### Cota diária e Treino Livre

Até 12 tentativas por assunto no dia local do perfil contam para volume, janela, cobertura, dias distintos, maturação e revisão. As demais preservam XP, ofensiva, cooldown e, nas questões objetivas, Caderno de Erros.

O feed principal desconta 350 pontos dos assuntos com a cota preenchida enquanto houver assuntos do ciclo com cota aberta. Quando todas as cotas fecham, o Treino Livre mantém a cadência e o espaçamento. A Story da matéria e o Modo Foco continuam disponíveis e mostram a meta concluída quando as cotas do recorte se esgotam.

Flashcards contam para XP, ofensiva, Descoberta e volume válido. As exigências de questões objetivas valem para os estágios superiores. Carrosséis, micro-checks, enquetes e posts ficam fora da proficiência e do Caderno de Erros.

### Revisão por assunto

Em Dominado ou Perito, o selo **Revisar** aparece quando a data do FSRS vence. Se ainda não houver registro FSRS, valem 14 dias sem prática para P1, 21 para P2 e 30 para P3.

Após o vencimento, acerte pelo menos duas das três tentativas válidas da micro-revisão. Com menos de quatro questões aprovadas, um acerto objetivo confirma a revisão. A conclusão atualiza o FSRS, e tentativas acima da cota continuam em Treino Livre.

Progresso, Montar meu feed e Stories mostram assuntos com questões objetivas aprovadas e disciplinas com pelo menos um assunto disponível. O Studio mantém acesso à árvore completa para produzir os próximos lotes.

A tela [Progresso por Assunto](arquitetura-progresso.md) apresenta os cinco estágios por matéria do ciclo ativo. A pílula do card abre o assunto em Progresso, e a linha do assunto abre o recorte correspondente no Modo Foco.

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

O contrato aceita `card_type: 'flashcard'` e o formato legado `card_type: 'question'` com `content_payload.formato: 'flashcard'`. O app normaliza ambos para a autoavaliação e usa a mesma RPC de tentativa.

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

## 6. Contestação e curadoria

O aluno pode ocultar da sessão o card que contestou. O reporte registra o motivo, o contexto da tentativa e uma cópia do card para a revisão editorial.

Reportes de convidados continuam na fila do Studio. A quarentena automática exige soma de pelo menos 4 pontos em reportes críticos de dois ou mais alunos identificados com tentativa registrada, usando o gabarito e o estágio apurados no servidor.

Quando o card entra em quarentena ou é anulado, o banco invalida suas tentativas antigas, retira as pendências do Caderno de Erros e reconstrói os assuntos afetados pela ordem das respostas restantes. O histórico é preservado para auditoria. Se o card corrigido voltar ao catálogo, as respostas novas passam a contar normalmente.
