-- Return the title of the exam's own template for historical reports and Stories.
create or replace function public.get_papiragram_mock_exams(p_exam_id uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is null then jsonb_build_object('success', false, 'code', 'AUTH_REQUIRED')
    when p_exam_id is not null then coalesce((
      select jsonb_build_object('success', true, 'report', e.report || jsonb_build_object('template_title', t.title))
      from public.papiragram_mock_exams e
      left join public.exam_templates t on t.id = e.template_id
      where e.user_id = (select auth.uid()) and e.id = p_exam_id and e.finished_at is not null
    ), jsonb_build_object('success', false, 'code', 'EXAM_NOT_FOUND'))
    else jsonb_build_object('success', true, 'items', coalesce((
      select jsonb_agg(summary order by finished_at desc, id desc)
      from (
        select e.report - 'questions' || jsonb_build_object('template_title', t.title) as summary, e.finished_at, e.id
        from public.papiragram_mock_exams e
        left join public.exam_templates t on t.id = e.template_id
        where e.user_id = (select auth.uid()) and e.finished_at is not null
        order by e.finished_at desc, e.id desc limit 12
      ) history
    ), '[]'::jsonb)) end;
$$;
revoke execute on function public.get_papiragram_mock_exams(uuid) from public, anon;
grant execute on function public.get_papiragram_mock_exams(uuid) to authenticated;
