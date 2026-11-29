create unique index submissions_assignment_active_uidx
  on public.submissions (assignment_id)
  where status in ('submitted', 'verifying', 'pending_review', 'verified');

create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
    and not public.is_admin()
    and (new.role is distinct from old.role
      or new.account_status is distinct from old.account_status)
  then
    raise exception 'role and account status can only be changed by administrators';
  end;
  return new;
end;
$$;

create trigger protect_profile_privileged_fields
  before update on public.profiles
  for each row execute procedure public.protect_profile_privileged_fields();

create policy "verification_admin_manage"
  on public.verification_attempts for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.submit_challenge(
  p_assignment_id uuid,
  p_method public.verification_method,
  p_evidence_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assignment public.task_assignments%rowtype;
  v_submission_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select * into v_assignment
  from public.task_assignments
  where id = p_assignment_id and user_id = auth.uid();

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
    and p_evidence_path not like auth.uid()::text || '/%'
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
      auth.uid(),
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
set search_path = public
as $$
declare
  v_submission public.submissions%rowtype;
  v_task public.tasks%rowtype;
  v_decision text := lower(trim(p_decision));
begin
  if auth.uid() is null or not public.is_admin() then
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
        reviewed_by = auth.uid(),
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
        reviewed_by = auth.uid(),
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
    auth.uid(),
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

create or replace function public.leaderboard_rows(p_limit integer default 100)
returns table (
  rank bigint,
  user_id uuid,
  full_name text,
  avatar_url text,
  total_points bigint,
  completed_challenges bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    row_number() over (order by coalesce(sum(p.points), 0) desc, pr.full_name asc) as rank,
    pr.id,
    pr.full_name,
    pr.avatar_url,
    coalesce(sum(p.points), 0)::bigint,
    count(distinct p.submission_id)::bigint
  from public.profiles pr
  left join public.points_ledger p on p.user_id = pr.id
  where pr.account_status = 'active'
  group by pr.id, pr.full_name, pr.avatar_url
  order by coalesce(sum(p.points), 0) desc, pr.full_name asc
  limit greatest(1, least(coalesce(p_limit, 100), 250));
$$;

grant execute on function public.leaderboard_rows(integer) to anon, authenticated;

create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

create policy "platform_settings_admin_manage"
  on public.platform_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into public.platform_settings (key, value)
values
  ('leaderboard_visible', '{"enabled":true}'::jsonb),
  ('automatic_verification', '{"enabled":true}'::jsonb),
  ('public_registration', '{"enabled":true}'::jsonb)
on conflict (key) do nothing;

insert into public.badges (name, description, icon, criteria)
values
  ('First Capture', 'Verify your first challenge', 'award', '{"verified_challenges":1}'::jsonb),
  ('Web Explorer', 'Complete 5 web security labs', 'globe', '{"web_challenges":5}'::jsonb),
  ('On a Streak', 'Complete 3 challenges in one week', 'flame', '{"weekly_challenges":3}'::jsonb),
  ('Elite Operator', 'Earn 3,000 verified points', 'trophy', '{"points":3000}'::jsonb)
on conflict (name) do nothing;
