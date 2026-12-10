# Progresso por Assunto

`progresso.html` apresenta três blocos. O cabeçalho mantém os atalhos de volta ao Feed, ajuda e tema. O resumo e os filtros ficam antes da lista de matérias em acordeão.

## Dados e ciclo

- `core/papiragram-progresso.js` carrega os nós ativos de `taxonomy_nodes` e chama `analytics.loadTopicProgress()`. A taxonomia fornece rótulos, avatares e vínculo hierárquico. A proficiência agrupada pelo servidor usa `discipline.id` e `topic.node_id`.
- `get_user_analytics_snapshot(p_template_id, p_days, p_include_catalog)` compartilha a agregação histórica do feed e permite consultar assuntos folha fora do edital ativo. A assinatura de dois parâmetros mantém o recorte original. A leitura dos acumuladores usa as buscas indexadas já existentes.
- A preferência de matérias vem de `Papiragram.cycle.getIds(userId)`. Um ciclo personalizado preserva seus IDs, inclusive quando vazio. Sem preferência, a tela mostra as matérias ativas que contêm assuntos no snapshot.
- Cada assunto usa `proficiency_level`, `total_attempts`, `accuracy_pct` e `needs_review` retornados pelo servidor. As barras apenas contam os assuntos por estágio e dividem pelo total. `Dominado` e `Perito` compõem o total de assuntos dominados.
- Os filtros mantêm o resumo do ciclo integral e afetam as linhas exibidas. `Revisar` usa `needs_review` e `Em andamento` inclui `descoberta` e `consolidacao`.

## Estágios

O botão de ajuda usa os critérios de `Papiragram.analytics.levels` e mantém os mesmos patamares do snapshot.

| Estágio | Critério |
| --- | --- |
| Novo | Zero tentativas |
| Descoberta | Uma tentativa |
| Consolidação | Oito tentativas em dois dias distintos |
| Dominado | 15 tentativas em três dias, 75% de cobertura e 80% de acerto recente |
| Perito | 25 tentativas em cinco dias, intervalo de 14 dias, 80% de cobertura e 85% de acerto recente |

Os patamares são mínimos. Acerto recente usa até as últimas dez tentativas. `needs_review` indica falta de prática em um assunto Dominado ou Perito, após 14 dias para P1, 21 para P2 e 30 para P3. Fora do edital, a prioridade padrão é P3.

## Navegação e estados

- A proficiência do card aponta para `progresso.html?discipline=<uuid>&node=<uuid>`. A aba XP e Níveis oferece um atalho sem parâmetros. O tópico válido do ciclo abre seu acordeão, recebe destaque temporário e entra na área visível. IDs inválidos são ignorados. Um tópico fora do ciclo não altera o recorte.
- A linha do assunto aponta para `reels.html?node=<uuid>&foco=1`. O boot usa o Modo Foco do Para Você e o catálogo resolve o nome. O botão Limpar retira os parâmetros da URL e volta ao feed normal. O desafio compartilhado mantém prioridade se ambos estiverem presentes.
- O carregamento exibe três esqueletos. Uma falha de leitura pode ser repetida. Sessão ausente abre um convite para o modal de autenticação do Papiragram. A tela recarrega os dados depois do evento `mh-auth-changed`.
- Um ciclo sem assuntos exibe estado vazio. Um filtro sem resultados oferece retorno a `Todos`.
