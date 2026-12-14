# Ligas Semanais e Desafio de Fim de Semana

> **Status do Documento:** Especificação oficial da feature de Ligas do Papiragram. Este documento separa explicitamente o que já existe hoje no repositório e no banco do que está aprovado para a Fase 1 e do que fica reservado para a Fase 2.

---

## 1. Tese Central e Objetivo Pedagógico

As Ligas existem para resolver a quebra de consistência semanal do concurseiro sem transformar o estudo em uma corrida de cliques vazios ("farm" de volume sem leitura).

O sistema premia a constância diária e os modos de maior esforço cognitivo (Caderno de Erros, Desafio de Fim de Semana e cumprimento da Meta Diária), sem punir o aluno que erra matéria nova durante a aprendizagem.

- **Constância acima de maratonas:** estudar ao menos 4 dias na semana vale bônus relevante de fechamento, enquanto excessos diários sofrem rendimento decrescente.
- **Esforço real acima de atalhos:** revisar erros e encarar o Desafio de Fim de Semana pesam mais do que repetir questões fáceis em série.
- **Aprendizagem segura:** errar no Feed ou no treino diário não reduz o XP da Liga, preservando o foco na assimilação pelo Protocolo Sanduíche e pelo FSRS-J.

---

## 2. Estado Atual Verificado (Repositório e Banco)

Esta seção registra exclusivamente o que já está implementado hoje no código e no banco de dados antes da execução da Fase 1.

### 2.1 Banco de Dados e RPCs Existentes

- **`public.leagues`:** possui 4 linhas ativas (`Liga Bronze`, `Liga Prata`, `Liga Ouro` e `Liga Diamante`), identificadas por `tier_level` e `is_private`.
- **`public.league_members`:** vincula `league_id` e `user_id` (alunos novos são inseridos automaticamente na liga pública de `tier_level = 1` ao criar perfil).
- **View `public.league_leaderboard`:** criada com `security_invoker = true`, sem acesso para `anon`, retornando `league_id`, `user_id`, `display_name`, `avatar_url`, `weekly_xp`, `tier_level`, `is_private`, `equipped_frame`, `equipped_title` e `equipped_badge` a partir da função `public.papiragram_league_leaderboard_rows()`.
- **RPC `join_private_league(p_invite_code)`:** já existe no banco para entrada em ligas privadas por código de convite.
- **Colunas de perfil em `public.papiragram_profiles`:** `weekly_xp`, `is_league_private`, `equipped_frame`, `equipped_title` e `equipped_badge`.

### 2.2 Interface e Regras Atuais no Código

- **Módulo `core/papiragram-leagues.js` (tela `ligas.html`):**
  - Carrega o perfil, as ligas e os vínculos via `core/papiragram-api.js` (`listLeagues`, `listLeagueMemberships`, `listLeagueLeaderboard`).
  - Exibe pódio para o Top 3, divisores visuais de zona de promoção (Top 20%) e rebaixamento (últimos 15%, com exceção para Bronze) e `equipped_frame` / `equipped_title` / `equipped_badge`.
  - **Divergência atual (legado mensal):** `updateSeasonStrip()` ainda calcula os dias restantes até o último dia do mês corrente, operando na interface sob o conceito antigo de ciclo mensal, e `divisionMeta()` mapeia 4 divisões terminando em `Elite`.
  - **Privacidade atual (`is_league_private`):** tanto `papiragram_league_leaderboard_rows()` quanto `core/papiragram-leagues.js` apenas filtram ou mascaram a linha (exibindo `Participante` ou `Participante privado`), mantendo o aluno visível na estrutura do ranking.
- **Desafio de Fim de Semana (`feed_source = 'weekend_challenge'`):**
  - Já opera em `core/papiragram-leagues.js` e `submit_card_answer` entre sexta-feira `18h00` e domingo `22h00`, nos padrões **CEBRASPE** (10 itens Certo/Errado, erro desconta 1 ponto) e **FGV** (10 questões de múltipla escolha com cronômetro de 90s por questão).
- **Documentação anterior:** `docs/METODOLOGIA-PAPIRAGRAM.md` (seção `Divisões das Ligas`) ainda descrevia fechamento mensal e 6 divisões terminando em `Mestre / Elite`.

---

## 3. Especificação Aprovada (Fase 1): Estrutura de Ciclo e Elos

Na Fase 1, o ciclo passa oficialmente a ser semanal, alinhado ao acumulador `weekly_xp` do perfil e à rotina real de estudo de segunda a domingo.

### 3.1 Ciclo Semanal

- **Janela oficial:** segunda-feira `00h00` até domingo `23h59` (horário de Brasília, `America/Sao_Paulo`).
- **Substituição do modelo anterior:** o ciclo semanal substitui definitivamente a definição antiga de Ligas Mensais na interface, na comunicação e no fechamento automático.

### 3.2 Os 6 Elos (Sem Subdivisões)

Não há subdivisões I, II ou III na Fase 1. Todos os alunos iniciam no elo **Bronze**, sem partidas de calibração (MD5) e sem bots ou perfis fictícios para preencher tabela.

| Ordem | Elo | Regra de Entrada / Permanência |
| :--- | :--- | :--- |
| 1 | **Bronze** | Porta de entrada universal. Isento de rebaixamento. |
| 2 | **Prata** | Promoção a partir do Bronze. Sujeito a promoção e rebaixamento. |
| 3 | **Ouro** | Promoção a partir do Prata. Sujeito a promoção e rebaixamento. |
| 4 | **Platina** | Promoção a partir do Ouro. Sujeito a promoção e rebaixamento. |
| 5 | **Diamante** | Promoção a partir do Platina. Exige regra especial para subir ao topo. |
| 6 | **Desafiante** | Elo máximo da Liga. Sujeito a rebaixamento para o Diamante em caso de queda. |

### 3.3 Ranking Único por Elo e Zonas Proporcionais

- **Ranking único por elo na Fase 1:** cada elo compartilha uma tabela única de classificação durante a semana, sem fatiamento em salas fechadas.
- **Zonas proporcionais:** o fechamento usa percentuais proporcionais para **Zona de Promoção** e **Zona de Rebaixamento**, mantendo a isenção total de rebaixamento no elo **Bronze**.
- **Regra especial para entrar no `Desafiante`:** fechar a semana dentro da zona de promoção do elo **Diamante** **e** concluir o **Desafio de Fim de Semana** do ciclo com aproveitamento mínimo de `>= 70%`. Quem fechar na zona de promoção do Diamante sem cumprir o requisito do Desafio permanece no Diamante na semana seguinte.

---

## 4. Especificação Aprovada (Fase 1): Economia de XP Anti-"Farm" e Proteção

O XP contabilizado na Liga mede esforço válido de estudo, com regras próprias de peso, teto e proteção contra cliques mecânicos.

### 4.1 Tabela de Pesos por Modo

| Origem do Estudo | Pontuação na Liga | Observação |
| :--- | :--- | :--- |
| **Questão no Feed ou Treinar** | Acerto `~10 XP` / Erro `~3 XP` | Sujeito ao rendimento decrescente diário e ao filtro de tempo mínimo. |
| **Revisão no Caderno de Erros** | Acerto `~18 XP` | Valoriza a superação de lacunas reais de conteúdo. |
| **Marcos no Até Errar** | `+25 XP` a cada 5 acertos seguidos | Premia sequência limpa sem chutar. |
| **Meta Diária batida** | `+40 XP` (1x por dia) | Incentiva fechar o objetivo diário mínimo. |
| **Desafio de Fim de Semana** | `+150 XP` com piso de acurácia `>= 60%` | Bônus de conclusão concedido apenas com aproveitamento mínimo de 60%. |
| **Constância Semanal (fechamento)** | `+100 XP` para `>= 4` dias ativos na semana | Creditado no fechamento para quem manteve regularidade. |

### 4.2 Simulado Livre vs. Prova Oficial

- **Simulado Livre:** simulados montados ou configurados pelo aluno pontuam apenas o XP por questão respondida, sem bônus fixo de conclusão e sem validade para promoção ao **Desafiante**. Essa trava impede brechas com filtros curtos ou fáceis demais.
- **Prova Oficial (Desafio de Fim de Semana):** único evento ranqueado com formato travado pelo sistema (sexta `18h00` a domingo `22h00`, padrão CEBRASPE ou FGV). É a única prova que libera o bônus de `+150 XP` (com `>= 60%`) e valida o acesso ao **Desafiante** (com `>= 70%`).

### 4.3 Travas Anti-Gaming e Isolamento de Boost

- **Rendimento decrescente diário no Feed (O(1) via `user_daily_stats`):**
  - `100%` do XP de questão até **60 questões** no dia.
  - `40%` do XP da **61ª à 120ª questão** no dia.
  - `10%` do XP **acima de 120 questões** no dia.
- **Filtro de clique mecânico:** respostas enviadas com tempo inferior a `3 segundos` (`< 3s`) não somam XP na Liga.
- **Isolamento de `double_xp_15m` (Loja):** o consumível de dobro de XP por 15 minutos multiplica apenas o `total_xp` de progressão do Perfil, **nunca** o XP da Liga.

### 4.4 Modo Foco (`is_league_private`)

- O aluno pode ativar o **Modo Foco** (`is_league_private = true`) para estudar sem exposição pública nem exibição da tabela de ranking.
- Isso evolui o comportamento atual de apenas mascarar o nome na lista.
- **Regra antimanipulação:** a entrada ou saída do Modo Foco só entra em vigor na virada da semana seguinte, impedindo que o participante alterne a visibilidade perto do fechamento para proteger posição ou esconder pontuação.

---

## 5. Recompensas, Arquitetura de Dados Enxuta e Fechamento Semanal

### 5.1 Recompensas de Ciclo

- **Top 3 de cada elo:** recebem pacote de moedas + títulos ou molduras cosméticas no perfil (`equipped_frame`, `equipped_title`, `equipped_badge`).
- **Zona de manutenção:** quem permanece no elo sem cair recebe bônus menor de moedas pela consistência semanal.

### 5.2 Modelo de Dados Planejado (Leitura e Escrita O(1))

Para manter as leituras do ranking e do fechamento em tempo constante sem varrer históricos de interação:

- **Proibido consultar `xp_ledger` por clique em tempo de leitura:** toda contabilização de Liga deve ser acumulada de forma incremental na escrita, apoiada em `user_daily_stats`.
- **`league_cycles`:** tabela de ciclos semanais com `id`, `starts_at`, `ends_at` e `status`.
- **Evolução de `league_members` para `league_cycle_entries`:** registros por ciclo contendo `league_xp`, `questions_count`, `correct_count`, `active_days_count`, `final_rank` e `outcome` (promoção, manutenção ou rebaixamento).

### 5.3 Fechamento Semanal Idempotente

- **RPC de fechamento:** `papiragram_private.close_weekly_league_cycle()`, executada de forma transacional e idempotente para aplicar o bônus semanal de constância (`+100 XP` para `>= 4` dias ativos), consolidar `final_rank` e `outcome`, distribuir recompensas, movimentar os elos e abrir o novo ciclo.
- **Agendamento:** execução automática toda segunda-feira às `00h05` (horário de Brasília) via `pg_cron` no Postgres, com rota de Vercel Cron como fallback operacional.

---

## 6. Escopo Reservado para Fase 2 (Não Implementar na Fase 1)

Os itens abaixo ficam explicitamente fora do escopo da Fase 1 e só devem ser ativados após ganho de escala e validação do ciclo semanal:

1. **Salas fechadas (coortes de 20 a 30 alunos por elo):** divisão dinâmica em grupos menores, ativada apenas quando um elo atingir massa crítica estimada entre 60 e 100 participantes ativos na semana.
2. **Escudo de Manutenção:** item resgatável com moedas (limite de 1 vez por mês) para evitar um rebaixamento semanal.
3. **Imunidade de 1 semana pós-promoção:** proteção automática contra queda na primeira semana após subir de elo.
4. **Temporada de 90 dias ("Vitorioso"):** ciclo trimestral consolidando o desempenho das semanas em uma recompensa permanente da edição (moldura ou título exclusivo).
