-- Phase 6: Tasks, assignments, reminders, recurrence, and strict RLS

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  term_id uuid references public.academic_terms(id) on delete set null,
  rule_id uuid references public.schedule_rules(id) on delete set null,
  subject_code text,
  title text not null,
  topic text,
  instructions text,
  deadline_date date not null,
  deadline_time text, -- Optional; null when user does not specify a time
  reminder_enabled boolean not null default false,
  reminder_minutes_before integer not null default 60,
  recurrence text not null default 'none' check (recurrence in ('none', 'weekly', 'biweekly', 'monthly')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  completed_at timestamptz,
  source text not null default 'manual' check (source in ('manual', 'classroom')),
  classroom_url text,
  classroom_coursework_id text,
  sync_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_deadline on public.tasks(user_id, deadline_date);
create index if not exists idx_tasks_rule_id on public.tasks(rule_id);

alter table public.tasks enable row level security;

create policy "Users can view own tasks"
  on public.tasks for select using (auth.uid() = user_id);
create policy "Users can insert own tasks"
  on public.tasks for insert with check (auth.uid() = user_id);
create policy "Users can update own tasks"
  on public.tasks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own tasks"
  on public.tasks for delete using (auth.uid() = user_id);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();
