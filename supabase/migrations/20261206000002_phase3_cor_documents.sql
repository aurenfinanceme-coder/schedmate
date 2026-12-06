-- Phase 3: COR documents, extracted subjects, status lifecycle, and strict RLS

create table if not exists public.cor_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  file_type text not null,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'pending', 'needs_correction', 'approved', 'replaced', 'archived')),
  student_name text,
  student_number text,
  school text,
  course text,
  year_level text,
  academic_term text,
  raw_ocr_text text,
  overall_confidence numeric(5,2),
  replaced_by_id uuid references public.cor_documents(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cor_documents_user_id on public.cor_documents(user_id);

alter table public.cor_documents enable row level security;

create policy "Users can view own COR documents"
  on public.cor_documents for select
  using (auth.uid() = user_id);

create policy "Users can insert own COR documents"
  on public.cor_documents for insert
  with check (auth.uid() = user_id);

create policy "Users can update own COR documents"
  on public.cor_documents for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own COR documents"
  on public.cor_documents for delete
  using (auth.uid() = user_id);

drop trigger if exists trg_cor_documents_updated_at on public.cor_documents;
create trigger trg_cor_documents_updated_at
  before update on public.cor_documents
  for each row
  execute function public.set_updated_at();

create table if not exists public.cor_subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cor_document_id uuid not null references public.cor_documents(id) on delete cascade,
  subject_code text not null default '',
  subject_description text not null default '',
  class_days text[] not null default '{}',
  raw_days text,
  start_time text,
  end_time text,
  room text,
  modality text,
  instructor text,
  confidence numeric(5,2),
  needs_verification boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cor_subjects_user_id on public.cor_subjects(user_id);
create index if not exists idx_cor_subjects_doc_id on public.cor_subjects(cor_document_id);

alter table public.cor_subjects enable row level security;

create policy "Users can view own COR subjects"
  on public.cor_subjects for select
  using (auth.uid() = user_id);

create policy "Users can insert own COR subjects"
  on public.cor_subjects for insert
  with check (auth.uid() = user_id);

create policy "Users can update own COR subjects"
  on public.cor_subjects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own COR subjects"
  on public.cor_subjects for delete
  using (auth.uid() = user_id);

drop trigger if exists trg_cor_subjects_updated_at on public.cor_subjects;
create trigger trg_cor_subjects_updated_at
  before update on public.cor_subjects
  for each row
  execute function public.set_updated_at();
