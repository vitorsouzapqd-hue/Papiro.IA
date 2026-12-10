# Módulo de Progresso do Papiragram

## 1. Progressão em 3 Velocidades
* **Micro:** meta diária, abertura do Cofre (30 questões no *Para Você*) e ofensiva diária.
* **Meso:** 4 slots da Janela de Foco por edital e disputa semanal nas Ligas.
* **Macro:** Nível Geral por `total_xp` e Termômetro do Edital.

## 2. Curva do Nível Geral (`total_xp`)
* Níveis 1 a 5: `150 XP` por nível.
* Níveis 6 a 15: `400 XP` por nível.
* Níveis 16 a 30: `800 XP` por nível.
* Níveis 31+: `1.500 XP` por nível.

## 3. Precedência Estrita do Termômetro do Edital
A soma dos 4 estados é sempre igual a `total_nodes` do edital ativo (`exam_template_nodes`):
1. `consolidated`: `stability >= 7` AND `last_sandwich_failed = FALSE`.
2. `in_focus`: presente em `user_active_nodes` para `(user_id, active_exam_template_id)` (máximo 4), exceto se já classificado em 1.
3. `critical`: fora de 1 e 2, com `(attempts_count >= 3 AND correct_count / attempts_count < 0.60)` OR `last_sandwich_failed = TRUE` OR `(reps > 0 AND stability < 7 AND lapses > 0 AND correct_count / GREATEST(attempts_count, 1) < 0.60)`.
4. `unseen`: restante dos nós folha do edital ativo.

* **Regra de não-regressão visual:** quando um tópico consolidado vence `due_date`, exibe aviso suave **"Manutenção"** sem regredir visualmente o status de consolidado.

## 4. Tradução de Sinais Humanos
É proibido expor `stability`, `difficulty` ou `ms` crus na interface:
* **Maturação:** `0%` a `100%` (`LEAST(100, ROUND((stability / 7.0) * 100))`).
* **Fluidez:**
  * **Automático:** `< 20s`
  * **Seguro:** `20s a 45s`
  * **Hesitante:** `> 45s`

## 5. Ordem Oficial dos 6 Blocos Mobile (`max-width: 480px`)
1. Identidade e Ofensiva (`identity`)
2. Janela de Foco (`focus_window`)
3. Termômetro do Edital (`edital_thermometer`)
4. Pontos Críticos e Qualidade Cognitiva (`critical_topics` + `cognitive_quality`)
5. Heatmap 60 dias e Evolução Temporal (`heatmap_60d` + `timeline_series`)
6. Radar por Disciplina com tópicos expansíveis (`disciplines_breakdown`)

## 6. Contrato JSON de `get_user_analytics_dashboard(p_days, p_tz)`
Retorna:
* `identity`: `{ total_xp, daily_goal, today_for_you_questions, streak_count, longest_streak, freeze_fragments, active_shields, active_exam_id, active_exam_name }`
* `focus_window`: array (máx. 4) com `{ node_id, name, discipline_id, discipline_name, stability, maturity_pct, due_date, needs_maintenance, accuracy_pct, attempts_count }`
* `edital_thermometer`: `{ consolidated, in_focus, critical, unseen, total_nodes }`
* `critical_topics`: até 3 itens com `{ node_id, name, discipline_name, accuracy_pct, attempts_count, in_focus }`
* `cognitive_quality`: `{ sandwich_recovered, sandwich_total, sandwich_rate_pct, avg_correct_response_ms }`
* `heatmap_60d`: array de 60 dias `{ date, questions, correct, accuracy_pct }`
* `timeline_series`: série diária de `p_days` (`7`, `30`, `90`, `365`)
* `disciplines_breakdown`: array de disciplinas com `{ discipline_id, name, total_nodes, consolidated_nodes, accuracy_pct, attempts_count, nodes: [...] }`
* Campos legados mantidos para retrocompatibilidade até a Fase 3: `summary`, `heatmap`, `sandwich_index`, `discipline_radar`, `bottleneck`.
