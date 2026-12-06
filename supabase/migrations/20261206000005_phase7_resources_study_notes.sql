-- Phase 7: Subject resources and study notes for retrieval-based Study Assistant

create table if not exists public.subject_resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  rule_id uuid references public.schedule_rules(id) on delete set null,
  subject_code text not null,
  title text not null,
  resource_type text not null default 'note' check (resource_type in ('note', 'link', 'study_material')),
  url text,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subject_resources_user_subj on public.subject_resources(user_id, subject_code);

alter table public.subject_resources enable row level security;

create policy "Users can view own subject resources"
  on public.subject_resources for select using (auth.uid() = user_id);
create policy "Users can insert own subject resources"
  on public.subject_resources for insert with check (auth.uid() = user_id);
create policy "Users can update own subject resources"
  on public.subject_resources for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own subject resources"
  on public.subject_resources for delete using (auth.uid() = user_id);

drop trigger if exists trg_subject_resources_updated_at on public.subject_resources;
create trigger trg_subject_resources_updated_at
  before update on public.subject_resources
  for each row execute function public.set_updated_at();
