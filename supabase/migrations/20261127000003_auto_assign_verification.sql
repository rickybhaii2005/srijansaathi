create or replace function public.create_task_and_assign(p_task jsonb)
returns table (task_id uuid, assignments_created integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task_id uuid;
  v_assignments integer;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'administrator access required';
  end if;

  if p_task->>'status' <> 'published' then
    raise exception 'tasks must be published to auto-assign';
  end if;

  insert into public.tasks (
    title,
    description,
    platform,
    external_lab_id,
    lab_url,
    difficulty,
    category,
    points,
    deadline,
    status,
    created_by
  )
  values (
    p_task->>'title',
    p_task->>'description',
    (p_task->>'platform')::public.platform_type,
    p_task->>'external_lab_id',
    p_task->>'lab_url',
    p_task->>'difficulty',
    p_task->>'category',
    (p_task->>'points')::integer,
    nullif(p_task->>'deadline', '')::timestamptz,
    'published',
    auth.uid()
  )
  returning id into v_task_id;

  insert into public.task_assignments (task_id, user_id)
  select v_task_id, profiles.id
  from public.profiles
  where profiles.role = 'member'
    and profiles.account_status = 'active'
  on conflict (task_id, user_id) do nothing;

  get diagnostics v_assignments = row_count;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    auth.uid(),
    'task_created_and_assigned',
    'task',
    v_task_id,
    jsonb_build_object('assignments_created', v_assignments)
  );

  return query select v_task_id, v_assignments;
end;
$$;

grant execute on function public.create_task_and_assign(jsonb) to authenticated;
revoke execute on function public.create_task_and_assign(jsonb) from public, anon;

create or replace function public.assign_published_tasks_to_new_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'member' and new.account_status = 'active' then
    insert into public.task_assignments (task_id, user_id)
    select tasks.id, new.id
    from public.tasks
    where tasks.status = 'published'
    on conflict (task_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger assign_published_tasks_after_profile_create
  after insert on public.profiles
  for each row execute procedure public.assign_published_tasks_to_new_member();

drop policy if exists "submissions_member_create" on public.submissions;
revoke insert, update, delete on public.submissions from authenticated, anon;

create or replace function public.system_verify_submission(p_submission_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_submission public.submissions%rowtype;
  v_task public.tasks%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role required';
  end if;

  select * into v_submission
  from public.submissions
  where id = p_submission_id
  for update;

  if not found then
    raise exception 'submission not found';
  end if;

  if v_submission.status = 'verified' then
    return true;
  end if;

  if v_submission.status <> 'verifying' then
    raise exception 'submission is not awaiting automatic verification';
  end if;

  select * into v_task from public.tasks where id = v_submission.task_id;

  update public.submissions
  set status = 'verified',
      reviewed_by = null,
      reviewed_at = now(),
      review_notes = 'Verified by authorized platform API.'
  where id = p_submission_id;

  update public.task_assignments
  set status = 'verified',
      completed_at = now()
  where id = v_submission.assignment_id;

  insert into public.points_ledger (user_id, submission_id, points, reason)
  values (
    v_submission.user_id,
    p_submission_id,
    v_task.points,
    'Verified challenge completion: ' || v_task.title
  )
  on conflict (submission_id) do nothing;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    null,
    'submission_automatically_verified',
    'submission',
    p_submission_id,
    jsonb_build_object('provider', v_task.platform)
  );

  return true;
end;
$$;

revoke all on function public.system_verify_submission(uuid) from public, anon, authenticated;
grant execute on function public.system_verify_submission(uuid) to service_role;

create or replace function public.system_set_verification_status(
  p_submission_id uuid,
  p_status public.assignment_status
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_submission public.submissions%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role required';
  end if;

  if p_status not in ('pending_review', 'failed') then
    raise exception 'invalid system verification status';
  end if;

  select * into v_submission
  from public.submissions
  where id = p_submission_id
  for update;

  if not found then
    raise exception 'submission not found';
  end if;

  if v_submission.status <> 'verifying' then
    raise exception 'submission is not awaiting automatic verification';
  end if;

  update public.submissions
  set status = p_status
  where id = p_submission_id;

  update public.task_assignments
  set status = p_status
  where id = v_submission.assignment_id;

  return true;
end;
$$;

revoke all on function public.system_set_verification_status(uuid, public.assignment_status) from public, anon, authenticated;
grant execute on function public.system_set_verification_status(uuid, public.assignment_status) to service_role;
