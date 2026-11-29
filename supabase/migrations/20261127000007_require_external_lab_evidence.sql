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
    or nullif(btrim(new.evidence_path), '') is null
  ) then
    raise exception 'HTB and PortSwigger submissions require evidence-based review';
  end if;

  return new;
end;
$$;

revoke all on function public.require_external_lab_evidence() from public, anon, authenticated;

create trigger require_external_lab_evidence_on_insert
  before insert on public.submissions
  for each row execute function public.require_external_lab_evidence();

create trigger require_external_lab_evidence_on_update
  before update of task_id, verification_method, evidence_path on public.submissions
  for each row execute function public.require_external_lab_evidence();
