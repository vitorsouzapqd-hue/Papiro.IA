# Metodologia e Engenharia de Carrosséis de Alta Densidade · Papiragram

## 1. Diagnóstico e Regras Obrigatórias
Carrosséis curtos de 3 telas com parágrafos genéricos falham em três pontos: parecem blocos de texto estáticos (e não carrosséis nativos), entregam conteúdo raso e deixam de fora exatamente o que derruba o candidato na prova (exceções, prazos, jurisprudência e pegadinhas de banca).

Todo carrossel do Papiragram (`card_type = 'carousel'`) deve obedecer a **4 regras obrigatórias**:
1. **Extensão Padrão (5 a 7 telas):** Proibido gerar carrosséis de 2 ou 3 telas. Cada tela cumpre um papel específico na retenção.
2. **Zero Furos de Conteúdo:** Nenhuma regra pode ser apresentada isolada. Exige base legal/normativa, contraste com institutos parecidos, exceções cobradas em prova e aplicação real.
3. **Arquétipo Definido (`archetype`):** Todo carrossel declara um dos 7 arquétipos pedagógicos no `content_payload` para guiar o roteiro das telas e o selo visual da capa.
4. **Renderização Segura e Consumo Real:** Todo texto vindo do Supabase é montado via DOM seguro (`textContent` + parser restrito de `**negrito**`, sem `innerHTML` bruto), e o XP (`+3 XP`) só é concedido quando o aluno chega à última tela.

---

## 2. Estrutura Obrigatória de 5 a 7 Telas

| Tela | Papel Pedagógico | O que precisa conter |
| :---: | :--- | :--- |
| **1 (Capa)** | **Gancho + Alerta de Banca** | Selo do arquétipo + disciplina, título direto, a **pegadinha clássica** que derruba 80% dos candidatos e dica de deslize. |
| **2** | **Regra Geral + Base Legal** | O conceito central sem enrolação + **fundamento normativo exato** (artigo da CF/lei, súmula ou regra gramatical). |
| **3** | **Contraste / Estrutura** | Diferenciação visual lado a lado (`Vs`), fases de um procedimento ou grupos numéricos. |
| **4** | **As Exceções (Onde Moram os Furos)** | As ressalvas da lei, limites do STF/STJ e o que **não** entra na regra geral. |
| **5** | **Aplicação Real de Prova** | Questão curta no estilo Cebraspe/FGV mostrando como aquela exceção é cobrada e o porquê do gabarito. |
| **6 (Fechamento)** | **Bizu / Síntese de Bolso + CTA** | Regra rápida de memorização + botão de conclusão (`Dominei o conteúdo • Validar agora`). |

*(Temas muito densos podem usar **7 telas** dividindo a Tela 4 em duas telas de exceções/jurisprudência).*

---

## 3. Os 7 Arquétipos Oficiais (`archetype`)

| Arquétipo (`archetype`) | Selo na Capa | Quando Usar | Roteiro das 5 a 7 Telas |
| :--- | :--- | :--- | :--- |
| **`versus`** | `DUELO DE BANCA` | Dois institutos parecidos que a banca troca no enunciado (*Anulação × Revogação*, *Haver × Existir*). | 1. Capa + Pegadinha → 2. Conceito A + Base → 3. Conceito B + Base → 4. Tabela `Vs` (`comparison`) → 5. Exceções que derrubam → 6. Exemplo + Síntese. |
| **`exceptions`** | `BLINDAGEM DE EXCEÇÕES` | Regra geral simples onde o examinador cobra só as ressalvas (*Art. 5º, XI*, *Crase*, *Vírgula*). | 1. Capa + Alerta → 2. Regra Geral + Base → 3. Exceção 1 → 4. Exceção 2 → 5. Exceção 3 / Limite STF-STJ → 6. Exemplo + Bizu. |
| **`trap_autopsy`** | `AUTÓPSIA DE PEGADINHA` | Questões com >70% de erro (ideal para o Protocolo Sanduíche). | 1. Capa ("Por que 80% erram?") → 2. Enunciado-armadilha → 3. Palavra/estrutura que muda tudo → 4. Fundamento → 5. Como a banca repete o golpe → 6. Antídoto. |
| **`process_flow`** | `FLUXO E FASES` | Procedimentos com ordem cronológica ou fases obrigatórias (*PAD*, *Processo Legislativo*). | 1. Capa → 2. Visão macro → 3. Fase 1 → 4. Fase 2 → 5. Fase 3 → 6. Ponto de nulidade / prazo fatal. |
| **`numbers_map`** | `PRAZOS E QUÓRUNS` | Prazos, idades, porcentagens e quóruns constitucionais/legais. | 1. Capa → 2. Regra-base → 3. Grupo 1 → 4. Grupo 2 → 5. Grupo 3 / Exceção numérica → 6. Tabela-resumo de bolso. |
| **`case_law`** | `JURISPRUDÊNCIA DECODIFICADA` | Súmulas e teses do STF/STJ escritas em juridiquês. | 1. Capa + Súmula → 2. Texto oficial → 3. Tradução direta → 4. Quando NÃO se aplica (*distinguishing*) → 5. Pegadinha → 6. Síntese. |
| **`mnemonic_deep`** | `MNEMÔNICO SEM FUROS` | Listas clássicas (`CO-FI-FO-M-OB`, `LIMPE`, `MP3.COM`) aprofundadas sem rasura. | 1. Capa + Mnemônico → 2. Itens 1–2 + pegadinha → 3. Itens 3–4 + pegadinha → 4. Restante → 5. Exceção fora do mnemônico → 6. Fechamento. |

---

## 4. Contrato JSONB Rico (`feed_cards.content_payload`)

Cada item do array `slides` declara um `layout` tipado (`cover`, `standard`, `comparison`, `example`, `summary`), mantendo compatibilidade retroativa com slides antigos `{ heading, body }` e `{ ordem, titulo, corpo }`:

```json
{
  "archetype": "versus",
  "title": "Anulação vs. Revogação",
  "subtitle": "O limite entre legalidade e mérito administrativo",
  "legal_basis": "Súmula 473 STF • Art. 53 da Lei 9.784/99",
  "slides": [
    {
      "layout": "cover",
      "badge": "DIREITO ADMINISTRATIVO • DUELO DE BANCA",
      "heading": "O Judiciário pode revogar um ato do Executivo?",
      "highlight": "Se você respondeu que sim quando o ato é inconveniente, caiu na pegadinha clássica do Cebraspe.",
      "footer_hint": "Deslize ou toque à direita (6 telas) para dominar sem furos →"
    },
    {
      "layout": "standard",
      "heading": "1. A Regra de Ouro",
      "bullets": [
        "**Anulação:** ocorre quando o ato nasce **ilegal** (vício de competência, forma, finalidade, motivo ou objeto).",
        "**Revogação:** ocorre quando o ato é **legal**, mas tornou-se **inconveniente ou inoportuno** (juízo de mérito)."
      ],
      "callout": {
        "type": "law",
        "text": "Súmula 473 STF: A Administração pode anular seus próprios atos ilegais e revogá-los por conveniência ou oportunidade."
      }
    },
    {
      "layout": "comparison",
      "heading": "2. Duelo Direto: Quem faz e quais os efeitos?",
      "left": {
        "title": "ANULAÇÃO",
        "items": [
          "Motivo: Ilegalidade",
          "Quem faz: Administração OU Judiciário",
          "Efeitos: Ex tunc (retroage à origem)"
        ]
      },
      "right": {
        "title": "REVOGAÇÃO",
        "items": [
          "Motivo: Mérito (conveniência)",
          "Quem faz: SOMENTE a Administração",
          "Efeitos: Ex nunc (daqui para frente)"
        ]
      }
    },
    {
      "layout": "standard",
      "heading": "3. Os 3 Furos que Derrubam na Prova",
      "bullets": [
        "**Poder Judiciário:** na função jurisdicional típica, **nunca revoga** ato do Executivo (só anula ilegalidade).",
        "**Atos vinculados:** **não podem ser revogados** (não há margem de conveniência em ato vinculado).",
        "**Atos consumados ou com direito adquirido:** também são **irrevogáveis**."
      ],
      "callout": {
        "type": "trap",
        "text": "Pegadinha: O Judiciário pode revogar seus PRÓPRIOS atos administrativos (função atípica), mas nunca os de outro Poder."
      }
    },
    {
      "layout": "example",
      "heading": "4. Como cai na questão",
      "statement": "“Ato administrativo vinculado pode ser revogado pela Administração por razões de interesse público superveniente.”",
      "verdict": "ERRADO",
      "reason": "Ato vinculado não possui mérito administrativo; admite apenas anulação (se ilegal), jamais revogação."
    },
    {
      "layout": "summary",
      "heading": "5. Mapa Mental de Bolso",
      "bullets": [
        "**A**nulação = **A**fronta à lei (Administração + Judiciário | *Ex tunc*).",
        "**R**evogação = **R**azões de mérito (Só Administração | *Ex nunc*).",
        "**Proibidos de revogar:** atos ilegais, vinculados, consumados ou com direito adquirido."
      ],
      "cta_label": "Dominei o conteúdo • Validar agora"
    }
  ]
}
```

---

## 5. Engenharia de Interface (`reels.html` e `core/papiragram-official.js`)
1. **Barra de Progresso Segmentada (estilo Stories):** Traços horizontais no topo do card divididos pelo total de telas (`slides.length`), preenchendo conforme a navegação.
2. **Navegação Dupla Mobile:** Swipe horizontal + toque rápido nos **25% esquerdos** (tela anterior) e **75% direitos** (próxima tela), sem conflitar com o scroll vertical do feed.
3. **Selo por Arquétipo:** Etiqueta visual na capa identificando o tipo (`Duelo de Banca`, `Blindagem de Exceções`, `Autópsia de Pegadinha`, `Fluxo e Fases`, `Prazos e Quóruns`, `Jurisprudência Decodificada`, `Mnemônico Sem Furos`).
4. **Bloqueio de Conclusão Prematura:** O disparo de `submit_card_answer` (`+3 XP`) e a liberação da questão de validação no Protocolo Sanduíche ocorrem apenas quando o aluno alcança a última tela.
5. **Compatibilidade Retroativa:** Slides antigos com `{ heading, body }` ou `{ ordem, titulo, corpo }` são convertidos automaticamente para o layout `standard` pelo normalizador em `core/papiragram-contracts.js`.
