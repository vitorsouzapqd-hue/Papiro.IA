# Extrair dossiê

Leia `01-sanitized/block-XX.md` e inspecione cada referência `[VISUAL_PAGE]` localmente. Preserve a relação entre colunas, títulos e exceções ao interpretar tabelas e diagramas.

Use o material entregue como fonte factual. Registre lacunas do edital e pontos que exigem conferência normativa. Remova identificação de compradores, avisos de licença e trechos copiados da apostila.

Distinga transcrições oficiais de paráfrases da apostila. A etapa de questões consulta o bloco sanitizado para conferir a redação exata antes de incluir uma base normativa no feedback.

Grave `02-dossier.json` com `primary_node_id` (UUID de `00-order.json`), `block_slug` (slug estável), `source_title`, `page_range` (ex. `4-7`) e `status: "gerado_ia"`. O operador confere os fatos antes de marcar `status: "aprovado"`.

| Campo | Chaves por item |
| --- | --- |
| `atomic_facts` | `id` (slug), `topic`, `rule`, `exceptions` (lista), `deadlines` (lista), `legal_ref` (texto ou `null`), `is_divergent` (booleano) |
| `normative_conflicts` | `legal_ref`, `literal_text`, `status`, `current_exam_rule` |
| `divergences` | `topic`, `positions` (lista de `author_or_court` e `thesis`) |
| `mnemonics` | `acronym`, `meaning`, `applies_to` |
| `jurisprudence` | `ref`, `summary`, `binding` (booleano) |
| `exam_insights` | `point_tested` e `banca_ref` opcional |
| `missing_gaps` | Lista de textos |

Use `superado_constitucionalmente`, `tacitamente_revogado` ou `atualizado_por_decreto` para conflitos da fonte. Em divergências, registre as posições e sinalize o fato. Use `[]` nas listas sem ocorrências.

Em PT-BR, escreva até duas frases por bloco, uma ideia por bloco e até dois termos em caixa alta. Escreva sem travessões. Para listas use `•` ou `1.`.
