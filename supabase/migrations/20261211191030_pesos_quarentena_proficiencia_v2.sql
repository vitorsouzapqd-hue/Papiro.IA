-- Preserve the editorial quarantine threshold with evidence from recorded attempts.
create or replace function public.fn_evaluate_card_report_quarantine()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_reporters integer;
  v_weight numeric;
begin
  if new.status <> 'aberto' or new.user_id is null
    or new.reason not in ('gabarito_errado', 'desatualizada', 'enunciado_ambiguo', 'assunto_trocado') then
    return new;
  end if;

  select count(*), coalesce(sum(case
    when answer.is_correct then 3.0
    when s.analytics_topic->>'stage' in ('dominado', 'perito') then 2.0
    when s.analytics_topic->>'stage' = 'consolidacao' then 1.0
    else 0.5 end), 0)
  into v_reporters, v_weight
  from (
    select distinct r.user_id from public.card_reports r
    where r.card_id = new.card_id and r.status = 'aberto' and r.user_id is not null
      and r.reason in ('gabarito_errado', 'desatualizada', 'enunciado_ambiguo', 'assunto_trocado')
  ) reporters
  cross join lateral (
    select i.is_correct, i.node_id from public.user_card_interactions i
    where i.user_id = reporters.user_id and i.card_id = new.card_id
      and i.is_correct is not null and i.invalidated_at is null
    order by i.answered_at desc, i.analytics_order desc limit 1
  ) answer
  left join public.papiragram_topic_progress s on s.user_id = reporters.user_id and s.node_id = answer.node_id;

  if v_weight >= 4 and v_reporters >= 2 then
    update public.feed_cards set status = 'revisao' where id = new.card_id and status = 'aprovado';
  end if;
  return new;
end;
$$;
revoke execute on function public.fn_evaluate_card_report_quarantine() from public, anon, authenticated;

alter function public.compute_topic_proficiency(jsonb,integer,integer,integer,text,boolean,timestamptz,timestamptz,jsonb,integer)
  set timezone to 'UTC';
