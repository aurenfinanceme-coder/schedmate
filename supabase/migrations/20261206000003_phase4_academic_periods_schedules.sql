-- Phase 4: Academic periods, schedule rules, exceptions, and generated occurrences with strict RLS

create table if not exists public.academic_terms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cor_document_id uuid references public.cor_documents(id) on delete set null,
  name text not null,
  academic_level text not null check (academic_level in ('jhs', 'shs', 'college')),
  first_class_date date not null,
  expected_end_date date not null,
  actual_completion_date date,
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'archived')),
  rotation_enabled boolean not null default false,
  rotation_start_modality text check (rotation_start_modality in ('Online', 'F2F')),
  online_duration_days integer not null default 7 check (online_duration_days > 0),
  f2f_duration_days integer not null default 7 check (f2f_duration_days > 0),
  default_modality text check (default_modality in ('Online', 'F2F', 'Hybrid')),
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_academic_terms_user_id on public.academic_terms(user_id);

alter table public.academic_terms enable row level security;

create policy "Users can view own academic terms"
  on public.academic_terms for select using (auth.uid() = user_id);
create policy "Users can insert own academic terms"
  on public.academic_terms for insert with check (auth.uid() = user_id);
create policy "Users can update own academic terms"
  on public.academic_terms for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own academic terms"
  on public.academic_terms for delete using (auth.uid() = user_id);

drop trigger if exists trg_academic_terms_updated_at on public.academic_terms;
create trigger trg_academic_terms_updated_at
  before update on public.academic_terms
  for each row execute function public.set_updated_at();

create table if not exists public.schedule_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  cor_subject_id uuid references public.cor_subjects(id) on delete set null,
  subject_code text not null,
  subject_description text not null default '',
  class_days text[] not null default '{}',
  start_time text not null,
  end_time text not null,
  room text not null default '',
  instructor text,
  explicit_modality text,
  recurrence_pattern text not null default 'weekly' check (recurrence_pattern in ('weekly', 'alternating', 'flexible')),
  interval_weeks integer not null default 1 check (interval_weeks >= 1),
  color_hex text not null default '#2563EB',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_schedule_rules_term_id on public.schedule_rules(term_id);
create index if not exists idx_schedule_rules_user_id on public.schedule_rules(user_id);

alter table public.schedule_rules enable row level security;

create policy "Users can view own schedule rules"
  on public.schedule_rules for select using (auth.uid() = user_id);
create policy "Users can insert own schedule rules"
  on public.schedule_rules for insert with check (auth.uid() = user_id);
create policy "Users can update own schedule rules"
  on public.schedule_rules for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own schedule rules"
  on public.schedule_rules for delete using (auth.uid() = user_id);

drop trigger if exists trg_schedule_rules_updated_at on public.schedule_rules;
create trigger trg_schedule_rules_updated_at
  before update on public.schedule_rules
  for each row execute function public.set_updated_at();

create table if not exists public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  rule_id uuid references public.schedule_rules(id) on delete cascade,
  exception_date date not null,
  exception_type text not null check (exception_type in ('cancelled', 'modality_override', 'room_override', 'time_override')),
  override_modality text,
  override_room text,
  override_start_time text,
  override_end_time text,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_schedule_exceptions_term_id on public.schedule_exceptions(term_id);

alter table public.schedule_exceptions enable row level security;

create policy "Users can view own schedule exceptions"
  on public.schedule_exceptions for select using (auth.uid() = user_id);
create policy "Users can insert own schedule exceptions"
  on public.schedule_exceptions for insert with check (auth.uid() = user_id);
create policy "Users can update own schedule exceptions"
  on public.schedule_exceptions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own schedule exceptions"
  on public.schedule_exceptions for delete using (auth.uid() = user_id);

create table if not exists public.class_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  term_id uuid not null references public.academic_terms(id) on delete cascade,
  rule_id uuid not null references public.schedule_rules(id) on delete cascade,
  occurrence_date date not null,
  subject_code text not null,
  subject_description text not null default '',
  start_time text not null,
  end_time text not null,
  room text not null default '',
  modality text not null,
  is_cancelled boolean not null default false,
  is_override boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  constraint uq_class_occurrence unique (term_id, rule_id, occurrence_date, start_time)
);

create index if not exists idx_class_occurrences_term_date on public.class_occurrences(term_id, occurrence_date);
create index if not exists idx_class_occurrences_user_id on public.class_occurrences(user_id);

alter table public.class_occurrences enable row level security;

create policy "Users can view own class occurrences"
  on public.class_occurrences for select using (auth.uid() = user_id);
create policy "Users can insert own class occurrences"
  on public.class_occurrences for insert with check (auth.uid() = user_id);
create policy "Users can update own class occurrences"
  on public.class_occurrences for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own class occurrences"
  on public.class_occurrences for delete using (auth.uid() = user_id);
