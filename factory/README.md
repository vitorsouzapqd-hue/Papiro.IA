# Fábrica de conteúdo · Release 1

Use Node 22.13 ou mais recente e rode `npm ci` na raiz. Para consultar o MRP e enviar rascunhos, configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` no `.env.local` ou no ambiente local.

1. No Studio, abra **MRP Editorial** e copie o comando do assunto. A ordem grava `00-order.json` com metas, saldos e ângulos ativos.
2. Selecione um intervalo parcial. Exemplo: `npm run factory:ingest -- --pdf "Direito Administrativo.pdf" --pages 4-7 --node <UUID>`.
3. Execute as quatro skills na ordem dos checkpoints. Confira o dossiê e marque `status: "aprovado"` antes de planejar os ângulos.
4. Rode `npm run factory:validate -- --node <UUID>` e confira `06-validation-report.json`.
5. Rode `npm run factory:push -- --node <UUID>`. O envio é atômico e mantém os IDs quando os mesmos checkpoints são reenviados.
6. Abra **Fila de revisão**. Confira cada card com alerta, revise a amostra do lote limpo e publique pelo Studio.

| Skill | Checkpoint |
| --- | --- |
| [Extrair dossiê](skills/01-extrator-dossie.md) | `02-dossier.json` |
| [Planejar ângulos](skills/02-arquiteto-angulos.md) | `03-angles.json` |
| [Gerar questões](skills/03-fabrica-questoes.md) | `04-questions.json` |
| [Gerar retenção](skills/04-fabrica-retencao.md) | `05-retention.json` |

O MRP usa novos cards aprovados e pendentes para calcular a necessidade de produção. O arquivamento exige novos cards aprovados em todos os formatos, conforme a meta de cada assunto.

Assuntos seguem a régua M por padrão. Administradores podem configurar densidade, prioridade e metas por UUID em `editorial_mrp_targets`. Para a régua G, planeje nos subassuntos.

Os PDFs ficam em `fontes/`. Os blocos sanitizados, as imagens e os checkpoints ficam em `local-factory/workspaces/<UUID>/`. Envie pelo CLI apenas o dossiê estruturado e os cards originais.
