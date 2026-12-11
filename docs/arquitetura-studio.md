# Studio Editorial do Papiragram

O Studio abre em `/studio`, com reescrita para `studio.html` na Vercel. O perfil acrescenta o atalho em **Sua conta** após a resposta positiva de `is_papiragram_admin()` para a sessão atual.

## Fluxo desktop-first

- **Catálogo.** Exibe disciplinas e caminhos de assuntos da taxonomia. Os filtros trabalham sobre os agregados já recebidos e a simulação começa em 50 cards por assunto folha. O piso editorial oficial continua definido pela matriz P1/P2/P3.
- **Matriz P1/P2/P3.** Carrega os editais ativos e seus assuntos com paginação. Aplica a régua de cada vínculo aos contadores de aprovados, com a mesma convenção de tipo armazenado usada pelo motor.
- **Importador JSON.** Valida os contratos vigentes, monta a prévia com o renderizador do feed e grava o lote como `gerado_ia` ou `aprovado`. Flashcards escritos como tipo `flashcard` são gravados como `question` com `content_payload.formato = 'flashcard'`.
- **Radar & Curadoria.** Filtra por status, denúncias e trechos da chave ou das referências legais. Mantém a seleção entre páginas do mesmo filtro e permite editar, aprovar ou arquivar cards. A aprovação do filtro inclui páginas ainda não abertas.

## Contrato de dados e acesso

- `get_studio_catalog_summary()` retorna um objeto JSON com KPIs e os nós da taxonomia, inclusive os vazios. O PostgreSQL agrupa `feed_cards` por nó, status, formato, faixa e nível antes de responder. A resposta escalar evita o teto de linhas da API.
- `get_studio_curate_page(p_status, p_query, p_reports, p_limit, p_offset)` retorna as linhas da página, o total filtrado e a quantidade de rascunhos. A fila agrupa as denúncias abertas ou em revisão por card e por motivo, contando cada denúncia uma vez.
- `studio_batch_update_card_status(p_card_ids, p_new_status)` altera os cartões de uma vez. Os estados `approved`, `draft` e `archived` correspondem a `aprovado`, `gerado_ia` e `arquivado`. O retorno é o número de linhas com status alterado.
- `studio_approve_filtered_drafts(p_node_id, p_query, p_reports, p_expected_count)` bloqueia as linhas candidatas e compara a quantidade com a exibida na confirmação. Uma diferença cancela a operação e a tela recarrega o recorte.

As RPCs operam com `SECURITY DEFINER`, verificam `is_papiragram_admin()` logo na entrada e têm execução concedida ao papel `authenticated`. A fila de denúncias fica acessível pela RPC administrativa. A importação e a edição individual continuam protegidas pelas políticas RLS de `feed_cards`.

A distribuição por níveis e a contagem de gabaritos C/E excluem flashcards. Os alertas avaliam os cards aprovados. Na matriz, flashcards contam na coluna Questões porque esse é o tipo persistido no banco, conforme a contagem do motor.

## Exportações

- **Exportar CSV.** Gera UTF-8 com BOM e escape RFC 4180. Inclui totais de todos os estados por assunto e a distribuição do recorte ativo por tipo, faixa e nível. Nomes que se parecem com fórmulas de planilha recebem um prefixo de texto.
- **Copiar lacunas (MD).** Copia os assuntos folha com déficit no recorte ativo, agrupados por disciplina. Inclui data e hora, filtros, meta, `node_id`, contagens e alertas.

## Publicação

A migration `20261211141425_studio_editorial.sql` prepara as RPCs antes da publicação do frontend. O build da PWA gera as revisões do HTML, do JavaScript e do CSS. O service worker usa o mesmo documento para `/studio` e `/studio.html`, inclusive no fallback offline.
