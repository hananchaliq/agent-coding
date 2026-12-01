-- Tabel kode OTP login (hanya diakses lewat service role dari server)
create table if not exists public.auth_otps (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  full_name text,
  attempts integer not null default 0,
  used boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_otps_email_created
  on public.auth_otps(email, created_at desc);

-- RLS aktif tanpa policy: anon dan authenticated tidak bisa membaca/menulis.
alter table public.auth_otps enable row level security;

-- Muat ulang schema cache PostgREST
notify pgrst, 'reload schema';
