# Fábrica de conteúdo · Release 1

Roteiro para produzir, revisar e publicar um lote de um assunto antes da Release 2.

## 1. Gerar a ordem no terminal

Use Node 22.13 ou mais recente e rode `npm ci` na raiz se as dependências ainda precisarem ser instaladas. Configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no `.env.local` da raiz ou no ambiente local.

Abra `studio.html`, entre em **MRP Editorial** e selecione **Copiar comando local** na linha do assunto. Execute o comando copiado na raiz e use o mesmo UUID nas etapas seguintes.

```powershell
$nodeId = 'COLE_O_UUID_DO_ASSUNTO'
npm run factory:mrp -- --node $nodeId
```

O comando grava `local-factory/workspaces/<UUID_DO_ASSUNTO>/00-order.json` com as metas, lacunas e ângulos em uso. Para assuntos de densidade G, selecione um subassunto.

## 2. Extrair o intervalo do PDF

Ajuste o arquivo e as páginas ao assunto escolhido. O exemplo usa o intervalo do piloto de Direito Administrativo.

```powershell
npm run factory:ingest -- --pdf "Direito Administrativo.pdf" --pages 4-7 --node $nodeId
```

Os blocos ficam em `01-sanitized/block-XX.md`. Quando houver referências `[VISUAL_PAGE]`, confira também as imagens em `01-sanitized/visual-pages/`.

## 3. Gerar e validar os cards no Antigravity

Abra um chat limpo no nível **Alto**. Substitua `<UUID_DO_ASSUNTO>` pelo UUID copiado do Studio antes de colar o prompt.

```text
Opere a Fábrica de Conteúdo em @local-factory/workspaces/<UUID_DO_ASSUNTO>.

1. Leia @factory/skills/01-extrator-dossie.md. Use 01-sanitized/block-XX.md e as imagens referenciadas para gravar 02-dossier.json com status "gerado_ia". Pause para o operador conferir os fatos atômicos e marcar o dossiê como "aprovado".
2. Após a aprovação, leia @factory/skills/02-arquiteto-angulos.md e gere 03-angles.json com base nas metas, lacunas e ângulos em uso de 00-order.json.
3. Leia @factory/skills/03-fabrica-questoes.md e gere 04-questions.json. Confira qualquer transcrição em normative_basis contra o bloco sanitizado do tópico.
4. Leia @factory/skills/04-fabrica-retencao.md e @core/papiragram-contracts.js. Gere 05-retention.json com carrosséis de 8 a 10 telas, contando a capa e o micro-check final, além de flashcards, pílulas e enquetes conforme a ordem. Escreva sem travessões.
5. Rode npm run factory:validate -- --node <UUID_DO_ASSUNTO>. Corrija os checkpoints e rode novamente até 06-validation-report.json ter blocking_errors vazio. Leve os alertas restantes à Fila de revisão.
```

| Skill | Checkpoint |
| --- | --- |
| [Extrair dossiê](skills/01-extrator-dossie.md) | `02-dossier.json` |
| [Planejar ângulos](skills/02-arquiteto-angulos.md) | `03-angles.json` |
| [Gerar questões](skills/03-fabrica-questoes.md) | `04-questions.json` |
| [Gerar retenção](skills/04-fabrica-retencao.md) | `05-retention.json` |

## 4. Enviar os rascunhos, publicar e testar

Com `blocking_errors` vazio, envie os rascunhos. Se editar algum checkpoint depois da validação, gere o relatório novamente antes de enviar.

```powershell
npm run factory:push -- --node $nodeId
```

O envio é atômico e mantém os IDs quando os mesmos checkpoints são reenviados. Em `studio.html`, abra **Fila de revisão**, confira cada card com alerta, revise a amostra do lote limpo e publique o lote pelo Studio.

Abra `reels.html?node=<UUID_DO_ASSUNTO>&foco=1` no navegador e no celular. Confira a navegação pelas 8 a 10 telas dos carrosséis e o feedback do micro-check final. Verifique que o micro-check preserva a barra de proficiência e que ela reflete as respostas às questões que pontuam.

## 5. Iniciar a Release 2

Depois de publicar o primeiro lote real e conferir o feed nos dois dispositivos, abra um chat limpo no nível **Médio**. Execute o **Comando 3 (Release 2)** e, em seguida, o **Comando de Auditoria de Segurança**.

O MRP usa novos cards aprovados e pendentes para calcular a necessidade de produção. O arquivamento exige novos cards aprovados em todos os formatos, conforme a meta de cada assunto.

Assuntos seguem a régua M por padrão. Administradores podem configurar densidade, prioridade e metas por UUID em `editorial_mrp_targets`. Para a régua G, planeje nos subassuntos.

Os PDFs ficam em `fontes/`. Os blocos sanitizados, as imagens e os checkpoints ficam em `local-factory/workspaces/<UUID>/`. Envie pelo CLI apenas o dossiê estruturado e os cards originais.
