create type public.app_role as enum ('member', 'admin');
create type public.account_status as enum ('active', 'suspended');
create type public.platform_type as enum ('tryhackme', 'hackthebox', 'portswigger');
create type public.task_status as enum ('draft', 'published', 'archived');
create type public.assignment_status as enum ('not_started', 'submitted', 'verifying', 'pending_review', 'verified', 'rejected', 'failed');
create type public.verification_method as enum ('automatic', 'manual');
create type public.ownership_status as enum ('pending', 'verified', 'rejected');
create type public.verification_status as enum ('verified', 'not_verified', 'unavailable', 'pending', 'rejected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  username text unique,
  avatar_url text,
  role public.app_role not null default 'member',
  account_status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_email_lowercase check (email = lower(email))
);
create table public.platform_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform public.platform_type not null,
  external_username text not null,
  external_user_id text,
  ownership_status public.ownership_status not null default 'pending',
  linked_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, platform),
  unique (platform, external_user_id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  platform public.platform_type not null,
  external_lab_id text not null,
  lab_url text not null,
  difficulty text not null,
  category text not null,
  points integer not null check (points >= 0),
  deadline timestamptz,
  status public.task_status not null default 'draft',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  status public.assignment_status not null default 'not_started',
  completed_at timestamptz,
  unique (task_id, user_id)
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id),
  assignment_id uuid not null references public.task_assignments(id),
  user_id uuid not null references public.profiles(id),
  evidence_path text,
  verification_method public.verification_method not null,
  status public.assignment_status not null default 'submitted',
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_notes text,
  constraint submission_evidence_required
    check (verification_method = 'automatic' or evidence_path is not null)
);

create table public.verification_attempts (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  provider text not null,
  method public.verification_method not null,
  result jsonb not null default '{}'::jsonb,
  status public.verification_status not null,
  checked_at timestamptz not null default now()
);

create table public.points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  submission_id uuid references public.submissions(id),
  points integer not null,
  reason text not null,
  created_at timestamptz not null default now(),
  unique (submission_id)
);

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null,
  icon text,
  criteria jsonb not null default '{}'::jsonb
);

create table public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_id uuid not null references public.badges(id) on delete cascade,
  awarded_at timestamptz not null default now(),
  unique (user_id, badge_id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index profiles_account_status_idx on public.profiles(account_status);
create index tasks_status_idx on public.tasks(status);
create index task_assignments_user_status_idx on public.task_assignments(user_id, status);
create index submissions_status_idx on public.submissions(status);
create index points_ledger_user_idx on public.points_ledger(user_id);
create index audit_logs_actor_idx on public.audit_logs(actor_id);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    updated_at = now();
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute procedure public.set_updated_at();
create trigger platform_accounts_updated_at before update on public.platform_accounts
  for each row execute procedure public.set_updated_at();
create trigger tasks_updated_at before update on public.tasks
  for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.platform_accounts enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.verification_attempts enable row level security;
alter table public.points_ledger enable row level security;
alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_read_own_or_admin"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "profiles_update_own_safe_fields"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select role from public.profiles where id = auth.uid())
    and account_status = (select account_status from public.profiles where id = auth.uid())
  );

create policy "admins_manage_profiles"
  on public.profiles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "platform_accounts_owner"
  on public.platform_accounts for all
  to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy "published_tasks_read"
  on public.tasks for select
  to authenticated
  using (status = 'published' or public.is_admin());

create policy "published_tasks_public_read"
  on public.tasks for select
  to anon
  using (status = 'published');

create policy "admins_manage_tasks"
  on public.tasks for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "assignments_owner_or_admin"
  on public.task_assignments for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "admins_manage_assignments"
  on public.task_assignments for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "submissions_owner_or_admin"
  on public.submissions for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "submissions_member_create"
  on public.submissions for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.task_assignments a
      where a.id = assignment_id
        and a.user_id = auth.uid()
        and a.task_id = task_id
    )
  );

create policy "submissions_member_readonly_status"
  on public.submissions for update
  to authenticated
  using (false);

create policy "admins_manage_submissions"
  on public.submissions for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "verification_owner_or_admin"
  on public.verification_attempts for select
  to authenticated
  using (
    exists (
      select 1 from public.submissions s
      where s.id = submission_id and (s.user_id = auth.uid() or public.is_admin())
    )
  );

create policy "ledger_read_own_or_admin"
  on public.points_ledger for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "badges_read"
  on public.badges for select
  to authenticated
  using (true);

create policy "user_badges_read_own_or_admin"
  on public.user_badges for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy "audit_admin_read"
  on public.audit_logs for select
  to authenticated
  using (public.is_admin());

insert into storage.buckets (id, name, public)
values ('submission-evidence', 'submission-evidence', false)
on conflict (id) do nothing;

create policy "submission_evidence_upload_owner"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'submission-evidence'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "submission_evidence_read_owner_or_admin"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'submission-evidence'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

create policy "submission_evidence_delete_owner"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'submission-evidence'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );
