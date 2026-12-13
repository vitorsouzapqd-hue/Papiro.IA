# Fábrica de Conteúdo v2

Guia para produzir o primeiro lote real no Codex, revisar os rascunhos no Studio e conferir os cards aprovados no feed do Papiragram.

## Pré-requisitos

Use Node 22.13 ou mais recente e rode `npm ci` na raiz de `D:\Papiro.IA` se as dependências ainda precisarem ser instaladas. Acesse `studio.html` com uma conta administradora.

Configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no `.env.local` da raiz ou no ambiente local. Mantenha a chave de serviço no ambiente local, fora do chat e do Git.

Guarde os PDFs originais em `fontes/` e os recortes, imagens e checkpoints em `local-factory/workspaces/<UUID_DO_ASSUNTO>/<BATCH_ID>/`. Ambos os diretórios são ignorados pelo Git. O CLI envia ao banco somente o dossiê estruturado e os cards de redação original.

O ambiente usado pelo CLI precisa ter a migration `20261213140841_factory_batch_matrix.sql`.

## 1. Escolher o subassunto e gerar a ordem

Escolha uma folha ativa em **MRP Editorial**. A lacuna desconta os cards novos aprovados e os que estão em revisão. Nós agrupadores direcionam a produção aos subassuntos.

Na linha escolhida, selecione **Copiar comando local**. Copie o UUID que aparece depois de `--node` e use o mesmo valor no terminal e no chat do Codex. Execute o comando copiado na raiz ou use o equivalente abaixo.

Para folhas G, obtenha o UUID pelo parâmetro `node` do link **Catálogo** da linha e use o comando abaixo. A interface atual omite **Copiar comando local** para a densidade G.

```powershell
$nodeId = 'COLE_O_UUID_DO_ASSUNTO'
npm run factory:mrp -- --node $nodeId --quantity 20
```

O comando gera um `batch_id` único e imprime os comandos seguintes já com esse ID. Para nomear o lote na criação, passe `--batch lote-01`. Cada lote tem um dossiê próprio e guarda a receita em `batch_plan` de `00-order.json`.

**Estoque por folha.** A matriz 40/40/20 substitui a curva anterior de 60/30/10 e as metas antigas de P/M/G. As metas automáticas são P = 25 (10/10/5), M = 50 (20/20/10) e G = 100 (40/40/20) questões objetivas. M é a densidade padrão. Os demais formatos têm meta automática zero. Metas manuais em `editorial_mrp_targets` prevalecem.

**Receita do lote.** `--quantity` aceita 10, 20 ou 25 e usa 20 por padrão. Cada tripla representa N1/N2/N3.

| Questões | Papiragram (C/E) | CEBRASPE (C/E) | FGV (A–E) | FCC (A–E) | Total |
| --- | --- | --- | --- | --- | --- |
| 10 | 3/0/0 | 1/1/1 | 0/1/1 | 0/2/0 | 4/4/2 |
| 20 | 6/0/0 | 1/3/1 | 0/3/2 | 1/2/1 | 8/8/4 |
| 25 | 8/0/0 | 1/3/2 | 0/4/2 | 1/3/1 | 10/10/5 |

Se a lacuna for menor, a ordem calcula exatamente a quantidade restante. Cada vaga entra no par com maior lacuna relativa ao estoque-alvo, calculado pelo produto da participação do nível (40/40/20) e do estilo (30/25/25/20, na ordem da tabela). Empates favorecem o maior peso, depois a ordem dos estilos da tabela e dos níveis, de N1 a N3.

A receita exige aderência exata por padrão. `--partial-tolerance` autoriza remanejar até uma questão entre pares de nível e estilo, somente em lote reduzido e mantendo a contagem exata.

O lote padrão usa `05-retention.json` igual a `[]`. Se o operador incluir cards de retenção, planeje-os dentro das lacunas de metas manuais da ordem. A quantidade da receita continua contando apenas questões objetivas.

## 2. Ingerir PDF, Markdown ou texto

Use o ID exibido na ordem e escolha uma fonte. Para PDF, selecione um intervalo parcial do arquivo em `fontes/`.

```powershell
$batchId = 'COLE_O_BATCH_ID_DA_ORDEM'
npm run factory:ingest -- --node $nodeId --batch $batchId --pdf "Direito Administrativo.pdf" --pages 4-7
npm run factory:ingest -- --node $nodeId --batch $batchId --md "fontes/trecho.md"
npm run factory:ingest -- --node $nodeId --batch $batchId --text "fontes/trecho.txt"
```

Confira `01-sanitized/block-XX.md` e abra as imagens nas referências `[VISUAL_PAGE]`. Markdown e texto usam trechos numerados e preservam títulos e referências normativas. Uma nova ingestão substitui os blocos e recortes do lote informado.

## 3. Aprovar o dossiê, planejar os ângulos e gerar os cards

Abra um chat executor do Codex com o repositório `D:\Papiro.IA` selecionado. Substitua `<UUID_DO_ASSUNTO>` e `<BATCH_ID>` pelos identificadores da ordem e cole o prompt.

```text
Atue como executor da Fábrica de Conteúdo v2 na raiz de D:\Papiro.IA.
Siga AGENTS.md e leia core/papiragram-contracts.js.
Use local-factory/workspaces/<UUID_DO_ASSUNTO>/<BATCH_ID>/ nos passos abaixo.

1. Leia factory/skills/01-extrator-dossie.md. Use os blocos em 01-sanitized/ e confira as imagens referenciadas. Grave 02-dossier.json com status "gerado_ia". Pause para eu conferir os fatos atômicos, as referências, a vigência e as divergências aplicáveis. Aguarde minha aprovação explícita para registrar status "aprovado".
2. Com o dossiê aprovado, leia factory/skills/02-arquiteto-angulos.md. Gere 03-angles.json com a quantidade e a receita de batch_plan em 00-order.json e respeite os ângulos em uso.
3. Leia factory/skills/03-fabrica-questoes.md e grave 04-questions.json. Confira qualquer transcrição em normative_basis contra a redação oficial presente no material ingerido do tópico.
4. Leia factory/skills/04-fabrica-retencao.md e grave 05-retention.json como []. Aplique o Filtro Anti-IA de docs/BRAND_AND_VOICE.md.
5. Rode npm run factory:validate -- --node <UUID_DO_ASSUNTO> --batch <BATCH_ID>. Corrija os erros bloqueantes, rode novamente e me apresente 06-validation-report.json com blocking_errors vazio e os alertas para revisão. Pare antes do envio.
```

## 4. Validar e enviar os rascunhos

Na raiz, rode a validação após gerar ou corrigir os checkpoints.

```powershell
npm run factory:validate -- --node $nodeId --batch $batchId
```

O validador confere a estrutura dos checkpoints, o dossiê aprovado, os vínculos entre fatos, ângulos e cards, e os contratos de conteúdo. `06-validation-report.json` registra os erros bloqueantes e os alertas (`warnings`). A decisão editorial cabe ao operador, inclusive para cards sem alerta.

Os níveis aparecem como `N1 ↔ memorizacao`, `N2 ↔ atencao` e `N3 ↔ caso_concreto`. O payload exige os valores canônicos. `banca` é derivada de `style` em maiúsculas ou conferida quando já preenchida. FGV e FCC exigem cinco alternativas A–E. O binário recebe alerta fora de 40% a 60%. A partir de dez questões A–E, uma letra acima de 40% bloqueia o lote.

Envie somente com `blocking_errors` igual a `[]`. Rode `factory:validate` novamente se editar qualquer checkpoint após a validação.

```powershell
npm run factory:push -- --node $nodeId --batch $batchId
```

O CLI exibe o host de `SUPABASE_URL` e verifica a versão do MRP no destino antes do envio atômico. Confira no terminal quantos cards foram registrados como novos, revisados ou já existentes e localize o lote na **Fila de revisão**.

## 5. Revisar e aprovar no Studio

Em **Fila de revisão**, selecione o lote. Confira cada card em **Revisão obrigatória** e use **Aprovar card** quando o conteúdo estiver correto ou **Devolver card** com o motivo da correção.

No **Lote limpo**, confira a **Amostra obrigatória (15%)**, o procedimento normal para cards sem alerta. Para o primeiro piloto, revise **100% dos cards** antes de aprovar e abra **Demais cards sem alerta** quando a seção estiver disponível.

- Confira a fonte, a vigência e a aplicação ao caso quando couber.
- Confirme que cada questão tem um único gabarito defensável.
- Leia a explicação e confirme que ela justifica o gabarito e esclarece a pegadinha.
- Compare os cards entre si e confirme que cada ângulo explora um aspecto distinto.
- Após a aprovação, confira a leitura, a navegação e o feedback no feed.

Quando os cards estiverem prontos, marque **Conferi os cards da amostra** e use **Aprovar lote limpo** para publicar os cards sem alerta daquele lote.

### Retomar um lote ou corrigir uma devolução

Volte a `local-factory/workspaces/<UUID_DO_ASSUNTO>/<BATCH_ID>/` e retome na etapa pendente. Use os blocos e as imagens já ingeridos para manter a referência do lote.

Para uma devolução, consulte **Cards devolvidos** no MRP. `factory:mrp -- --node $nodeId --batch $batchId` reabre a ordem salva com a receita original. Localize o card nos checkpoints pelo `sub_angle` e corrija o conteúdo conforme o motivo.

Mantenha o mesmo UUID do assunto, o `block_slug` de `02-dossier.json` e o `sub_angle` do card no plano e no checkpoint de cards. Esses valores determinam a identidade do card no reenvio.

Rode `factory:validate` com o mesmo UUID e `--batch` e confirme `blocking_errors` vazio. A correção mantém o UUID do card e muda o fingerprint do payload. Reenvie com `factory:push` e volte à **Fila de revisão** para conferir a correção.

## 6. Conferir o lote no feed

Depois da aprovação, abra `reels.html?node=<UUID_DO_ASSUNTO>&foco=1` no navegador do computador e no celular, substituindo o UUID pelo do subassunto. Localize os cards do piloto e confira a apresentação, a resposta e o feedback dos formatos produzidos.

Responda a uma questão do lote e confira o feedback e a atualização da proficiência.

O MRP inclui os novos cards aprovados e pendentes no cálculo da lacuna. **Arquivar legado do assunto** exige novos cards aprovados suficientes para cobrir as metas de todos os formatos previstos para o assunto.
