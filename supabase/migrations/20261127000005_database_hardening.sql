create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.assign_published_tasks_to_new_member() from public, anon, authenticated;
revoke all on function public.protect_profile_privileged_fields() from public, anon, authenticated;

create index submissions_reviewed_by_idx on public.submissions(reviewed_by);
create index submissions_task_id_idx on public.submissions(task_id);
create index submissions_user_id_idx on public.submissions(user_id);
create index tasks_created_by_idx on public.tasks(created_by);
create index user_badges_badge_id_idx on public.user_badges(badge_id);
create index verification_attempts_submission_id_idx on public.verification_attempts(submission_id);
