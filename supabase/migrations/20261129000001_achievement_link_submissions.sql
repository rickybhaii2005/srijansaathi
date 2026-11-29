alter table public.submissions
  add column if not exists evidence_url text;

alter table public.submissions
  drop constraint if exists submission_evidence_required;

alter table public.submissions
  add constraint submission_evidence_required
  check (
    verification_method = 'automatic'
    or evidence_path is not null
    or evidence_url is not null
  );

create or replace function public.require_external_lab_evidence()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1
    from public.tasks
    where id = new.task_id
      and platform in ('hackthebox', 'portswigger')
  ) and (
    new.verification_method <> 'manual'
    or (
      nullif(btrim(new.evidence_path), '') is null
      and nullif(btrim(new.evidence_url), '') is null
    )
  ) then
    raise exception 'HTB and PortSwigger submissions require a share link or uploaded evidence';
  end if;

  return new;
end;
$$;

drop trigger if exists require_external_lab_evidence_on_update
  on public.submissions;
create trigger require_external_lab_evidence_on_update
  before update of task_id, verification_method, evidence_path, evidence_url
  on public.submissions
  for each row execute function public.require_external_lab_evidence();

create or replace function public.submit_challenge_link(
  p_assignment_id uuid,
  p_evidence_url text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.current_profile_id();
  v_assignment public.task_assignments%rowtype;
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

  if p_evidence_url is null
    or length(p_evidence_url) > 2048
    or (
      p_evidence_url !~* '^https://([a-z0-9-]+\.)*tryhackme\.com(:443)?/[^/?#]'
      and p_evidence_url !~* '^https://([a-z0-9-]+\.)*hackthebox\.com(:443)?/[^/?#]'
      and p_evidence_url !~* '^https://([a-z0-9-]+\.)*portswigger\.net(:443)?/[^/?#]'
    )
  then
    raise exception 'a supported HTTPS platform link is required';
  end if;

  select * into v_assignment
  from public.task_assignments assignment
  where assignment.id = p_assignment_id
    and assignment.user_id = v_user_id;

  if not found then
    raise exception 'assignment not found';
  end if;

  if v_assignment.status = 'verified' then
    raise exception 'challenge is already verified';
  end if;

  select * into v_task
  from public.tasks
  where id = v_assignment.task_id;

  if not found then
    raise exception 'assigned challenge was not found';
  end if;

  if (
    (v_task.platform = 'tryhackme' and p_evidence_url !~* '^https://([a-z0-9-]+\.)*tryhackme\.com(:443)?/[^/?#]')
    or (v_task.platform = 'hackthebox' and p_evidence_url !~* '^https://([a-z0-9-]+\.)*hackthebox\.com(:443)?/[^/?#]')
    or (v_task.platform = 'portswigger' and p_evidence_url !~* '^https://([a-z0-9-]+\.)*portswigger\.net(:443)?/[^/?#]')
  ) then
    raise exception 'achievement link must belong to the assigned platform';
  end if;

  select id into v_submission_id
  from public.submissions
  where assignment_id = p_assignment_id
  order by submitted_at desc
  limit 1;

  if v_submission_id is not null then
    update public.submissions
    set evidence_path = null,
        evidence_url = p_evidence_url,
        verification_method = 'manual',
        status = 'pending_review',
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
      evidence_url,
      verification_method,
      status
    )
    values (
      v_assignment.task_id,
      p_assignment_id,
      v_user_id,
      p_evidence_url,
      'manual',
      'pending_review'
    )
    returning id into v_submission_id;
  end if;

  update public.task_assignments
  set status = 'pending_review'
  where id = p_assignment_id;

  return v_submission_id;
end;
$$;

revoke all on function public.submit_challenge_link(uuid, text)
  from public, anon;
grant execute on function public.submit_challenge_link(uuid, text)
  to authenticated;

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

  if v_decision = 'approved'
    and v_submission.evidence_path is null
    and v_submission.evidence_url is null
  then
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

grant execute on function public.review_submission(uuid, text, text)
  to authenticated;
revoke execute on function public.review_submission(uuid, text, text)
  from public, anon;
