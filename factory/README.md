# Fábrica de Conteúdo v2

Guia para produzir o primeiro lote real no Codex, revisar os rascunhos no Studio e conferir os cards aprovados no feed do Papiragram.

## Pré-requisitos

Use Node 22.13 ou mais recente e rode `npm ci` na raiz de `D:\Papiro.IA` se as dependências ainda precisarem ser instaladas. Acesse `studio.html` com uma conta administradora.

Configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no `.env.local` da raiz ou no ambiente local. Mantenha a chave de serviço no ambiente local, fora do chat e do Git.

Guarde os PDFs originais em `fontes/` e os recortes, imagens e checkpoints em `local-factory/workspaces/<UUID_DO_ASSUNTO>/`. Ambos os diretórios são ignorados pelo Git. O CLI envia ao banco somente o dossiê estruturado e os cards de redação original.

## 1. Escolher o subassunto e gerar a ordem

Em **MRP Editorial**, escolha um subassunto com lacuna líquida seguindo a prioridade exibida. A lacuna desconta os cards novos aprovados e os que estão em revisão. Para temas de densidade G, trabalhe nos subassuntos.

Na linha escolhida, selecione **Copiar comando local**. Copie o UUID que aparece depois de `--node` e use o mesmo valor no terminal e no chat do Codex. Execute o comando copiado na raiz ou use o equivalente abaixo.

```powershell
$nodeId = 'COLE_O_UUID_DO_ASSUNTO'
npm run factory:mrp -- --node $nodeId
```

O comando grava `00-order.json` com metas, lacunas por formato, lacunas de questões por estilo e nível, e ângulos em uso. Se a ordem indicar lacuna para ambos os formatos, um piloto pode ter **8 a 10 questões e 1 carrossel**, ajustados às lacunas e prioridades do MRP.

Os assuntos seguem a régua M por padrão. Administradores podem ajustar densidade, prioridade e metas por UUID em **Configurar meta** (`editorial_mrp_targets`).

## 2. Ingerir o intervalo do PDF local

Escolha um intervalo parcial que cubra o subassunto. Troque o nome do arquivo e as páginas do exemplo pelos valores do seu lote.

```powershell
npm run factory:ingest -- --pdf "Direito Administrativo.pdf" --pages 4-7 --node $nodeId
```

Confira os arquivos `01-sanitized/block-XX.md` e abra as imagens em `01-sanitized/visual-pages/` nas referências `[VISUAL_PAGE]`. O diretório de trabalho é fixo por UUID, e uma nova ingestão pode substituir blocos e imagens e remover recortes do intervalo anterior. Mantenha um lote em andamento por assunto.

## 3. Aprovar o dossiê, planejar os ângulos e gerar os cards

Abra um chat executor do Codex com o repositório `D:\Papiro.IA` selecionado. Substitua `<UUID_DO_ASSUNTO>` pelo UUID da ordem e cole o prompt.

```text
Atue como executor da Fábrica de Conteúdo v2 na raiz de D:\Papiro.IA.
Siga AGENTS.md e leia core/papiragram-contracts.js.
Use local-factory/workspaces/<UUID_DO_ASSUNTO>/ nos passos abaixo.

1. Leia factory/skills/01-extrator-dossie.md. Use os blocos em 01-sanitized/ e confira as imagens referenciadas. Grave 02-dossier.json com status "gerado_ia". Pause para eu conferir os fatos atômicos, as referências, a vigência e as divergências aplicáveis. Aguarde minha aprovação explícita para registrar status "aprovado".
2. Com o dossiê aprovado, leia factory/skills/02-arquiteto-angulos.md. Gere 03-angles.json seguindo as lacunas, as metas e os ângulos em uso de 00-order.json. Se houver lacuna nos dois formatos, use 8 a 10 questões e 1 carrossel como sugestão de volume para o piloto, ajustada à ordem.
3. Leia factory/skills/03-fabrica-questoes.md e grave 04-questions.json. Confira qualquer transcrição em normative_basis contra a redação oficial presente no material ingerido do tópico.
4. Leia factory/skills/04-fabrica-retencao.md e grave 05-retention.json conforme a ordem. Cada carrossel tem de 8 a 10 telas, incluindo a capa e o micro-check final. Grave [] no checkpoint de questões ou de retenção se o lote não tiver cards daquele grupo. Escreva sem travessões.
5. Rode npm run factory:validate -- --node <UUID_DO_ASSUNTO>. Corrija os erros bloqueantes, rode novamente e me apresente 06-validation-report.json com blocking_errors vazio e os alertas para revisão. Pare antes do envio.
```

## 4. Validar e enviar os rascunhos

Na raiz, rode a validação após gerar ou corrigir os checkpoints.

```powershell
npm run factory:validate -- --node $nodeId
```

O validador confere a estrutura dos checkpoints, o dossiê aprovado, os vínculos entre fatos, ângulos e cards, e os contratos de conteúdo. `06-validation-report.json` registra os erros bloqueantes e os alertas (`warnings`). A decisão editorial cabe ao operador, inclusive para cards sem alerta.

Envie somente com `blocking_errors` igual a `[]`. Rode `factory:validate` novamente se editar qualquer checkpoint após a validação.

```powershell
npm run factory:push -- --node $nodeId
```

O envio é atômico e mantém os IDs no reenvio dos mesmos checkpoints. Confira no terminal quantos cards foram registrados como novos, revisados ou já existentes e localize o lote na **Fila de revisão**.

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

Volte a `local-factory/workspaces/<UUID_DO_ASSUNTO>/`, preserve os checkpoints e retome na etapa pendente. Use os blocos e as imagens já ingeridos para manter a referência do lote.

Para uma devolução, consulte **Cards devolvidos** no MRP. Se precisar atualizar a ordem, `factory:mrp` também mostra o motivo e regrava `00-order.json`. Localize o card nos checkpoints pelo `sub_angle` e corrija o conteúdo conforme o motivo.

Mantenha o mesmo UUID do assunto, o `block_slug` de `02-dossier.json` e o `sub_angle` do card no plano e no checkpoint de cards. Esses valores determinam a identidade do card no reenvio.

Rode `factory:validate` com o mesmo UUID e confirme `blocking_errors` vazio. Reenvie com `factory:push` e volte à **Fila de revisão** para conferir a correção.

## 6. Conferir o lote no feed

Depois da aprovação, abra `reels.html?node=<UUID_DO_ASSUNTO>&foco=1` no navegador do computador e no celular, substituindo o UUID pelo do subassunto. Localize os cards do piloto e confira a apresentação, a resposta e o feedback dos formatos produzidos.

Percorra as 8 a 10 telas do carrossel até o micro-check. Toque ou clique em **Certo** ou **Errado** uma vez e confira o feedback imediato e o bloqueio dos botões após a resposta.

Confirme que o micro-check não altera a barra de proficiência nem cria item no Caderno de Erros. Responda também a uma questão que pontua e confira o feedback e a atualização da proficiência.

O MRP inclui os novos cards aprovados e pendentes no cálculo da lacuna. **Arquivar legado do assunto** exige novos cards aprovados suficientes para cobrir as metas de todos os formatos previstos para o assunto.
