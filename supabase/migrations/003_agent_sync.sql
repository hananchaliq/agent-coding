-- Tabel token sync CLI agent dan ringkasan file tersinkronisasi
create table if not exists public.sync_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token_hash text not null unique,
  token_prefix text not null,
  agent_type text not null default 'claude',
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.sync_tokens enable row level security;

create policy "Sync tokens milik sendiri"
  on public.sync_tokens for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.project_synced_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  file_path text not null,
  summary text not null default '',
  updated_at timestamptz not null default now(),
  unique (project_id, file_path)
);

alter table public.project_synced_files enable row level security;

create policy "Synced files milik pemilik project"
  on public.project_synced_files for all
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

notify pgrst, 'reload schema';
