create or replace function public.submit_portswigger_extension_claim(
  p_assignment_id uuid,
  p_evidence_path text,
  p_lab_name text,
  p_page_url text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.current_profile_id();
  v_task public.tasks%rowtype;
  v_submission_id uuid;
begin
  if v_user_id is null or not exists (
    select 1
    from public.profiles
    where id = v_user_id and account_status = 'active'
  ) then
    raise exception 'active authentication required';
  end if;

  if coalesce(length(btrim(p_lab_name)), 0) < 3
    or length(btrim(p_lab_name)) > 200
  then
    raise exception 'invalid lab title';
  end if;

  if p_page_url is null or (
    p_page_url !~* '^https://portswigger\.net/web-security/all-labs(/|$)'
    and p_page_url !~* '^https://([a-z0-9-]+\.)*web-security-academy\.net(/|$)'
  )
  then
    raise exception 'unsupported PortSwigger page URL';
  end if;

  select task.* into v_task
  from public.task_assignments assignment
  join public.tasks task on task.id = assignment.task_id
  where assignment.id = p_assignment_id
    and assignment.user_id = v_user_id;

  if not found or v_task.platform <> 'portswigger' then
    raise exception 'PortSwigger assignment not found';
  end if;

  v_submission_id := public.submit_challenge(
    p_assignment_id,
    'manual'::public.verification_method,
    p_evidence_path
  );

  insert into public.verification_attempts (
    submission_id,
    provider,
    method,
    result,
    status
  )
  values (
    v_submission_id,
    'portswigger',
    'manual',
    jsonb_build_object(
      'source', 'chrome_extension',
      'lab_name', btrim(p_lab_name),
      'page_url', p_page_url
    ),
    'pending'
  );

  return v_submission_id;
end;
$$;

revoke all on function public.submit_portswigger_extension_claim(uuid, text, text, text)
  from public, anon;
grant execute on function public.submit_portswigger_extension_claim(uuid, text, text, text)
  to authenticated;
