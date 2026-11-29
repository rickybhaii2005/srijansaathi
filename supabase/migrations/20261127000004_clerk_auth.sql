alter table public.profiles
  add column if not exists clerk_user_id text;

alter table public.profiles
  drop constraint if exists profiles_id_fkey;

create unique index if not exists profiles_clerk_user_id_uidx
  on public.profiles(clerk_user_id)
  where clerk_user_id is not null;

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (
      select profiles.id
      from public.profiles
      where profiles.id::text = auth.jwt()->>'userId'
      limit 1
    ),
    (
      select profiles.id
      from public.profiles
      where profiles.clerk_user_id = auth.jwt()->>'sub'
      limit 1
    ),
    (
      select profiles.id
      from public.profiles
      where profiles.id::text = auth.jwt()->>'sub'
      limit 1
    )
  );
$$;

revoke all on function public.current_profile_id() from public, anon;
grant execute on function public.current_profile_id() to authenticated, service_role;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = public.current_profile_id()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = public.current_profile_id() or public.is_admin());

drop policy if exists "profiles_update_own_safe_fields" on public.profiles;
create policy "profiles_update_own_safe_fields"
  on public.profiles for update
  to authenticated
  using (id = public.current_profile_id())
  with check (
    id = public.current_profile_id()
    and role = (
      select profiles.role
      from public.profiles
      where profiles.id = public.current_profile_id()
    )
    and account_status = (
      select profiles.account_status
      from public.profiles
      where profiles.id = public.current_profile_id()
    )
    and clerk_user_id is not distinct from (
      select profiles.clerk_user_id
      from public.profiles
      where profiles.id = public.current_profile_id()
    )
    and email = (
      select profiles.email
      from public.profiles
      where profiles.id = public.current_profile_id()
    )
  );

drop policy if exists "platform_accounts_owner" on public.platform_accounts;
create policy "platform_accounts_owner"
  on public.platform_accounts for all
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin())
  with check (user_id = public.current_profile_id() or public.is_admin());

drop policy if exists "assignments_owner_or_admin" on public.task_assignments;
create policy "assignments_owner_or_admin"
  on public.task_assignments for select
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin());

drop policy if exists "submissions_owner_or_admin" on public.submissions;
create policy "submissions_owner_or_admin"
  on public.submissions for select
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin());

drop policy if exists "submissions_member_create" on public.submissions;

drop policy if exists "verification_owner_or_admin" on public.verification_attempts;
create policy "verification_owner_or_admin"
  on public.verification_attempts for select
  to authenticated
  using (
    exists (
      select 1
      from public.submissions as submission
      where submission.id = verification_attempts.submission_id
        and (
          submission.user_id = public.current_profile_id()
          or public.is_admin()
        )
    )
  );

drop policy if exists "ledger_read_own_or_admin" on public.points_ledger;
create policy "ledger_read_own_or_admin"
  on public.points_ledger for select
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin());

drop policy if exists "user_badges_read_own_or_admin" on public.user_badges;
create policy "user_badges_read_own_or_admin"
  on public.user_badges for select
  to authenticated
  using (user_id = public.current_profile_id() or public.is_admin());

drop policy if exists "submission_evidence_upload_owner" on storage.objects;
create policy "submission_evidence_upload_owner"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'submission-evidence'
    and (storage.foldername(name))[1] = public.current_profile_id()::text
  );

drop policy if exists "submission_evidence_read_owner_or_admin" on storage.objects;
create policy "submission_evidence_read_owner_or_admin"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'submission-evidence'
    and (
      (storage.foldername(name))[1] = public.current_profile_id()::text
      or public.is_admin()
    )
  );

drop policy if exists "submission_evidence_delete_owner" on storage.objects;
create policy "submission_evidence_delete_owner"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'submission-evidence'
    and (
      (storage.foldername(name))[1] = public.current_profile_id()::text
      or public.is_admin()
    )
  );

create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.current_profile_id() is not null
    and not public.is_admin()
    and (
      new.role is distinct from old.role
      or new.account_status is distinct from old.account_status
      or new.clerk_user_id is distinct from old.clerk_user_id
      or new.email is distinct from old.email
    )
  then
    raise exception 'role, account status, email, and Clerk identity can only be changed by administrators';
  end if;
  return new;
end;
$$;

create or replace function public.submit_challenge(
  p_assignment_id uuid,
  p_method public.verification_method,
  p_evidence_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.current_profile_id();
  v_assignment public.task_assignments%rowtype;
  v_submission_id uuid;
begin
  if v_user_id is null then
    raise exception 'authentication required';
  end if;

  select * into v_assignment
  from public.task_assignments
  where id = p_assignment_id and user_id = v_user_id;

  if not found then
    raise exception 'assignment not found';
  end if;

  if v_assignment.status = 'verified' then
    raise exception 'challenge is already verified';
  end if;

  if p_method = 'manual' and coalesce(btrim(p_evidence_path), '') = '' then
    raise exception 'evidence is required for manual verification';
  end if;

  if p_method = 'manual'
    and p_evidence_path not like v_user_id::text || '/%'
  then
    raise exception 'evidence must belong to the authenticated member';
  end if;

  if p_method = 'manual' and not exists (
    select 1
    from storage.objects
    where bucket_id = 'submission-evidence'
      and name = p_evidence_path
  ) then
    raise exception 'evidence file was not found in private storage';
  end if;

  select id into v_submission_id
  from public.submissions
  where assignment_id = p_assignment_id
  order by submitted_at desc
  limit 1;

  if v_submission_id is not null then
    update public.submissions
    set evidence_path = p_evidence_path,
        verification_method = p_method,
        status = case when p_method = 'automatic' then 'verifying' else 'pending_review' end,
        submitted_at = now(),
        reviewed_by = null,
        reviewed_at = null,
        review_notes = null
    where id = v_submission_id;
  else
    insert into public.submissions (
      task_id,
      assignment_id,
      user_id,
      evidence_path,
      verification_method,
      status
    )
    values (
      v_assignment.task_id,
      p_assignment_id,
      v_user_id,
      p_evidence_path,
      p_method,
      case when p_method = 'automatic' then 'verifying' else 'pending_review' end
    )
    returning id into v_submission_id;
  end if;

  update public.task_assignments
  set status = case when p_method = 'automatic' then 'verifying' else 'pending_review' end
  where id = p_assignment_id;

  return v_submission_id;
end;
$$;

grant execute on function public.submit_challenge(uuid, public.verification_method, text) to authenticated;
revoke execute on function public.submit_challenge(uuid, public.verification_method, text) from public, anon;

create or replace function public.review_submission(
  p_submission_id uuid,
  p_decision text,
  p_review_notes text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := public.current_profile_id();
  v_submission public.submissions%rowtype;
  v_task public.tasks%rowtype;
  v_decision text := lower(trim(p_decision));
begin
  if v_actor_id is null or not public.is_admin() then
    raise exception 'administrator access required';
  end if;

  if v_decision not in ('approved', 'rejected') then
    raise exception 'decision must be approved or rejected';
  end if;

  if v_decision = 'rejected' and coalesce(btrim(p_review_notes), '') = '' then
    raise exception 'rejection requires review notes';
  end if;

  select * into v_submission
  from public.submissions
  where id = p_submission_id
  for update;

  if not found then
    raise exception 'submission not found';
  end if;

  if v_submission.status = 'verified' then
    raise exception 'submission is already verified';
  end if;

  if v_decision = 'approved' and v_submission.evidence_path is null then
    raise exception 'manual approval requires submitted evidence';
  end if;

  select * into v_task
  from public.tasks
  where id = v_submission.task_id;

  if v_decision = 'approved' then
    update public.submissions
    set status = 'verified',
        reviewed_by = v_actor_id,
        reviewed_at = now(),
        review_notes = p_review_notes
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
  else
    update public.submissions
    set status = 'rejected',
        reviewed_by = v_actor_id,
        reviewed_at = now(),
        review_notes = p_review_notes
    where id = p_submission_id;

    update public.task_assignments
    set status = 'rejected'
    where id = v_submission.assignment_id;
  end if;

  insert into public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  values (
    v_actor_id,
    'submission_' || v_decision,
    'submission',
    p_submission_id,
    jsonb_build_object('notes', p_review_notes)
  );

  return true;
end;
$$;

grant execute on function public.review_submission(uuid, text, text) to authenticated;
revoke execute on function public.review_submission(uuid, text, text) from public, anon;

create or replace function public.create_task_and_assign(p_task jsonb)
returns table (task_id uuid, assignments_created integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_id uuid := public.current_profile_id();
  v_task_id uuid;
  v_assignments integer;
begin
  if v_actor_id is null or not public.is_admin() then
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
    v_actor_id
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
    v_actor_id,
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
