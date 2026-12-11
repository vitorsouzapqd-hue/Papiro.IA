# Metodologia de carrosséis de alta densidade · Papiragram

Cada carrossel novo tem **8 a 10 telas**, incluindo a capa e o micro-check. Agrupe duas ou três regras irmãs, situe a base legal quando aplicável e use uma ideia por tela.

## Roteiro

| Posição | Conteúdo |
| --- | --- |
| Primeira | Gancho curto, com uma pergunta ou contraste de prova. Use capa explícita. |
| Intermediárias | Regra geral, fundamento, contraste e exceção ou pegadinha. Separe regras em telas distintas. |
| Aplicação | Inclua um exemplo prático e até dois exemplos leves. A consequência jurídica continua precisa. |
| Penúltima | Síntese de bolso ou mnemônico, com destaque para a regra que resolve a questão. |
| Última | Micro-check Certo/Errado. Um clique revela a explicação curta. |

Use até duas frases por bloco, listas com `•` ou `1.` e até dois termos em caixa alta por bloco. Escreva em PT-BR e use pontos, vírgulas ou parênteses no lugar de travessões.

## Arquétipos

| `archetype` | Quando usar |
| --- | --- |
| `versus` | Comparação de institutos que a banca costuma trocar. |
| `exceptions` | Regra geral com ressalvas, limites ou exceções cobradas. |
| `trap_autopsy` | Uma palavra ou circunstância muda o gabarito. |
| `process_flow` | Procedimento com etapas, prazos ou condições de avanço. |
| `numbers_map` | Prazos, idades, porcentagens ou quóruns. |
| `case_law` | Súmula ou tese, com aplicação e distinções. |
| `mnemonic_deep` | Mnemônico aplicado, com os limites do macete. |

## Contrato e interface

Use `card_type: "carousel"`, com `title`, `archetype` e `slides` em `content_payload`. O primeiro slide usa `layout: "cover"`. Os demais usam `standard`, `comparison`, `example` ou `summary`.

Os slides usam `heading`, `body` e, conforme o layout, `bullets`, `left`/`right`, `statement`, `verdict` e `reason`. Use `callout: { "type": "law", "text": "..." }` para uma síntese e `"trap"` para uma ressalva. A fábrica usa o campo `slide_type` para validar o papel pedagógico de cada tela.

O slide final usa `layout: "standard"`, com `heading` e `micro_check`:

```json
{
  "layout": "standard",
  "heading": "Teste rápido",
  "micro_check": {
    "question": "O Judiciário pode revogar ato do Executivo por conveniência?",
    "correct_option": "E",
    "feedback_short": "Na função jurisdicional, o Judiciário pode anular por ilegalidade."
  }
}
```

O renderizador mostra o progresso de todas as telas e aceita deslize, toque nas laterais e navegação pelos controles. Monta texto com o parser compartilhado e elementos nativos.

Ao responder, o aluno recebe feedback e o feed registra a conclusão normal do carrossel. A alternativa marcada no micro-check fica na interface e não entra na proficiência nem no Caderno de Erros.

Carrosséis legados continuam aceitando `{ heading, body }` ou `{ ordem, titulo, corpo }`, com a conclusão de leitura já usada pelo feed.
