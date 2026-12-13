# Extrair dossiê

No workspace do `batch_id` de `00-order.json`, leia `01-sanitized/block-XX.md` e inspecione cada referência `[VISUAL_PAGE]` localmente. Preserve títulos, artigos e a relação entre colunas e exceções de fontes PDF, Markdown ou texto.

Use o material entregue como fonte factual. Registre lacunas do edital e pontos que exigem conferência normativa. Remova identificação de compradores, avisos de licença e trechos copiados da apostila.

Distinga transcrições oficiais de paráfrases da apostila. A etapa de questões consulta o bloco sanitizado para conferir a redação exata antes de incluir uma base normativa no feedback.

Grave `02-dossier.json` com `primary_node_id` (UUID de `00-order.json`), `block_slug` (slug estável), `source_title`, `page_range` (ex. `4-7`) e `status: "gerado_ia"`. O operador confere os fatos antes de marcar `status: "aprovado"`.

Para Markdown ou texto, use a numeração de `Trecho` no `page_range`, como `1` ou `1-2`. Mantenha o mesmo `block_slug` ao corrigir o lote. A quantidade de questões vem de `batch_plan` na ordem.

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

Aplique o [Filtro Anti-IA](../../docs/BRAND_AND_VOICE.md#6-filtro-anti-ia-fala-de-gente-vs-fala-de-robô) nos textos de autoria própria.
