-- agentCoding Database Schema & Initial Seed
-- Jalankan SQL ini di Supabase SQL Editor

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles dapat dibaca pemilik"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Profiles dapat diperbarui pemilik"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Profiles dapat dibuat pemilik"
  on public.profiles for insert
  with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, 'user'), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(excluded.full_name, public.profiles.full_name),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill user yang sudah terlanjur terdaftar sebelum migrasi dijalankan
insert into public.profiles (id, email, full_name, avatar_url)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', split_part(coalesce(u.email, 'user'), '@', 1)),
  u.raw_user_meta_data ->> 'avatar_url'
from auth.users u
on conflict (id) do nothing;

-- 2. User Settings
create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  ai_provider text not null default 'gemini' check (ai_provider in ('gemini', 'openai')),
  gemini_api_key_enc text,
  openai_api_key_enc text,
  openai_base_url text,
  default_model text not null default 'gemini-2.5-flash',
  github_token_enc text,
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

create policy "User settings milik sendiri"
  on public.user_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Templates
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  version text not null default 'v1.0.0',
  description text not null,
  suitable_for text not null,
  tech_stack jsonb not null default '[]'::jsonb,
  preview_images jsonb not null default '[]'::jsonb,
  features jsonb not null default '[]'::jsonb,
  starter_prompt text not null,
  usage_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.templates enable row level security;

create policy "Templates dapat dibaca publik"
  on public.templates for select
  using (true);

-- 4. Skill Indexes
create table if not exists public.skill_indexes (
  id uuid primary key default gen_random_uuid(),
  category_slug text not null unique,
  content_md text not null,
  mapped_skill_slugs text[] not null default '{}',
  content_hash text not null,
  last_synced_at timestamptz not null default now()
);

alter table public.skill_indexes enable row level security;

create policy "Skill indexes dapat dibaca publik"
  on public.skill_indexes for select
  using (true);

-- 5. Agent Skills
create table if not exists public.agent_skills (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  categories text[] not null default '{}',
  description text not null default '',
  content_md text not null,
  supplementary_files jsonb not null default '[]'::jsonb,
  file_path text not null default '',
  content_hash text not null,
  is_active boolean not null default true,
  source text not null default 'local_sync' check (source in ('local_sync', 'manual')),
  last_synced_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.agent_skills enable row level security;

create policy "Agent skills dapat dibaca publik"
  on public.agent_skills for select
  using (true);

create policy "Pengguna terautentikasi dapat menambah skill manual"
  on public.agent_skills for insert
  to authenticated
  with check (source = 'manual');

create policy "Pengguna terautentikasi dapat memperbarui skill manual"
  on public.agent_skills for update
  to authenticated
  using (source = 'manual')
  with check (source = 'manual');

-- 6. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  mode text not null default 'plan' check (mode in ('plan', 'design')),
  template_id uuid references public.templates(id) on delete set null,
  repo_url text,
  selected_skill_ids uuid[] not null default '{}',
  status text not null default 'clarifying',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_user_id on public.projects(user_id);

alter table public.projects enable row level security;

create policy "Projects milik sendiri"
  on public.projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_project_id on public.messages(project_id, created_at);

alter table public.messages enable row level security;

create policy "Messages milik pemilik project"
  on public.messages for all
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

-- 8. Project Artifacts
create table if not exists public.project_artifacts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  type text not null check (type in ('prd', 'db_schema', 'logic_flow', 'ui_design', 'tasks', 'master_prompt')),
  content_md text not null default '',
  structured_data jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (project_id, type)
);

create index if not exists idx_artifacts_project_id on public.project_artifacts(project_id);

alter table public.project_artifacts enable row level security;

create policy "Artifacts milik pemilik project"
  on public.project_artifacts for all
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

-- Seed 6 Template Gratis Realistis
insert into public.templates (slug, name, version, description, suitable_for, tech_stack, preview_images, features, starter_prompt, usage_count)
values
(
  'starter-nextjs-fullstack',
  'Starter Next.js Fullstack',
  'v1.0.0',
  'Template Fullstack application modern dengan Next.js App Router, Supabase Auth, Row Level Security, Tailwind CSS, dan validasi TypeScript strict.',
  'Aplikasi web fullstack, portal sekolah/kampus, sistem booking, MVP cepat',
  '["Next.js", "Supabase", "Tailwind CSS", "TypeScript"]'::jsonb,
  '[{"title":"Dashboard & Autentikasi","caption":"Struktur App Router dengan login Supabase dan proteksi middleware"},{"title":"Skema Database & RLS","caption":"Migrasi SQL siap pakai dengan kebijakan Row Level Security"},{"title":"Komponen UI Modular","caption":"Design system gelap dan responsif mobile-first"}]'::jsonb,
  '["Autentikasi Email & Google OAuth siap pakai","Konfigurasi Supabase SSR + Middleware proteksi rute","Struktur Route Handler API tervalidasi Zod","Layout responsif desktop & mobile-first"]'::jsonb,
  'Gunakan arsitektur Starter Next.js Fullstack (Next.js App Router, TypeScript strict, Supabase Auth + PostgreSQL + RLS, Tailwind CSS, validasi Zod). Pastikan seluruh endpoint API berada di app/api dan komponen mobile menghindari tabel lebar.',
  238
),
(
  'saas-boilerplate-modern',
  'SaaS Boilerplate Modern',
  'v1.2.0',
  'Fondasi SaaS multi-tenant siap pakai dengan autentikasi peran, manajemen workspace tim, audit log, billing-ready webhook, dan konfigurasi Docker.',
  'Produk SaaS B2B/B2C, dashboard analitik berlangganan, platform manajemen tim',
  '["Next.js", "PostgreSQL", "Auth", "Billing-ready", "Docker"]'::jsonb,
  '[{"title":"Landing Page & Pricing","caption":"Halaman konversi dengan bagian fitur dan paket layanan"},{"title":"Workspace Multi-Tenant","caption":"Isolasi data berbasis organisasi dan manajemen anggota"},{"title":"Webhook & Audit Log","caption":"Siap integrasi payment gateway dan pelacakan aktivitas"}]'::jsonb,
  '["Arsitektur multi-tenant dengan isolasi workspace","Role-based access control (Owner, Admin, Member)","Struktur webhook idempoten untuk langganan","Dockerfile multi-stage siap deploy container"]'::jsonb,
  'Bangun aplikasi di atas fondasi SaaS Boilerplate Modern: multi-tenant workspace, RBAC, audit logging, kesiapan billing webhook, dan Docker deployment dengan PostgreSQL + RLS.',
  142
),
(
  'starter-mobile-app',
  'Starter Mobile App',
  'v1.1.0',
  'Starter aplikasi HP Android & iOS siap dikembangkan dengan AI: mendukung pola Expo React Native / Flutter, REST API terstruktur, dan autentikasi token.',
  'Aplikasi HP Android & iOS, aplikasi kurir/lapangan, MVP mobile kasir atau edukasi',
  '["Expo React Native", "Flutter", "REST API", "Auth"]'::jsonb,
  '[{"title":"Navigasi Tab & Stack","caption":"Pola navigasi native dengan bottom tab dan modal sheet"},{"title":"Sinkronisasi Offline & API","caption":"Klien REST API dengan retry dan penyimpanan token aman"},{"title":"Desain Adaptif Mobile","caption":"Komponen sentuh 44px+ dan gesture swipe"}]'::jsonb,
  '["Navigasi mobile native (Bottom Tabs & Stack)","Autentikasi JWT/Session dengan secure storage","Integrasi REST API tervalidasi dan error state","Panduan build EAS / Flutter release"]'::jsonb,
  'Rancang arsitektur menggunakan Starter Mobile App (Expo React Native / Flutter) dengan navigasi native, secure token storage, integrasi REST API terstruktur, dan UX mobile-first.',
  96
),
(
  'starter-express-tanstack',
  'Starter Express + TanStack',
  'v1.0.4',
  'Template monorepo terpisah antara frontend TanStack Start dan backend Express REST API dengan Drizzle ORM untuk performa tinggi dan kontrol penuh API.',
  'Aplikasi dashboard berat, sistem ERP internal, API microservice dengan monorepo',
  '["Monorepo", "Express API", "TanStack Start", "Drizzle ORM"]'::jsonb,
  '[{"title":"Struktur Monorepo","caption":"Pemisahan apps/web, apps/api, dan packages/shared"},{"title":"Express + Drizzle ORM","caption":"Query type-safe PostgreSQL dengan migrasi terkelola"},{"title":"TanStack Router & Query","caption":"Caching data klien dan optimistik UI update"}]'::jsonb,
  '["Monorepo pnpm workspace dengan shared Zod schemas","Backend Express terstruktur dengan middleware auth & rate limit","Drizzle ORM type-safe untuk PostgreSQL","TanStack Start SSR dengan data loader cepat"]'::jsonb,
  'Gunakan arsitektur Monorepo Express API + TanStack Start + Drizzle ORM + shared Zod contracts agar frontend dan backend memiliki type-safety menyeluruh.',
  64
),
(
  'ai-agent-dashboard-starter',
  'AI Agent & Dashboard Starter',
  'v1.3.0',
  'Template aplikasi AI modern dengan server-side SSE streaming, dukungan multi-provider Gemini & OpenAI, manajemen riwayat percakapan, dan panel artefak.',
  'Asisten AI khusus domain, platform automasi konten, copilot analisis data',
  '["Next.js", "Gemini SDK", "OpenAI SDK", "Streaming UI"]'::jsonb,
  '[{"title":"Streaming Chat SSE","caption":"Respons AI real-time dengan Server-Sent Events aman di server"},{"title":"Multi-Provider Switcher","caption":"Abstraksi Gemini & OpenAI tanpa ekspos API key"},{"title":"Workspace Split-View","caption":"Panel obrolan berdampingan dengan hasil terstruktur"}]'::jsonb,
  '["Streaming SSE server-side untuk Gemini & OpenAI","Enkripsi API key AES-256-GCM per pengguna","Riwayat chat dan metadata terstruktur di database","Render Markdown, diagram Mermaid, dan blok kode"]'::jsonb,
  'Bangun di atas AI Agent & Dashboard Starter: pemanggilan AI wajib di Route Handler server-side dengan SSE streaming, dukungan Gemini + OpenAI SDK, dan UI split-view responsif.',
  189
),
(
  'umkm-ecommerce-starter',
  'UMKM & E-Commerce Starter',
  'v1.0.2',
  'Starter toko online & katalog UMKM lengkap dengan manajemen produk, varian, keranjang belanja persisten, alur checkout, dan pelacakan pesanan.',
  'Toko online UMKM, pemesanan makanan/minuman, katalog jasa dan reservasi',
  '["Next.js", "Catalog", "Cart", "Checkout Flow"]'::jsonb,
  '[{"title":"Katalog & Filter Cepat","caption":"Grid produk 2 kolom optimal untuk layar HP pembeli"},{"title":"Keranjang & Varian","caption":"State keranjang persisten dengan perhitungan ongkir/diskon"},{"title":"Dashboard Pesanan","caption":"Pemantauan status bayar, proses, hingga kirim"}]'::jsonb,
  '["Katalog produk dengan kategori, pencarian, dan stok","Keranjang belanja responsif dengan bottom-sheet di HP","Alur checkout tervalidasi dan ringkasan invoice","Panel admin kelola produk dan status pesanan"]'::jsonb,
  'Gunakan arsitektur UMKM & E-Commerce Starter: katalog produk responsif (grid 2 kolom di mobile), keranjang belanja persisten, alur checkout aman, dan panel pengelolaan pesanan.',
  115
)
on conflict (slug) do update set
  name = excluded.name,
  version = excluded.version,
  description = excluded.description,
  suitable_for = excluded.suitable_for,
  tech_stack = excluded.tech_stack,
  preview_images = excluded.preview_images,
  features = excluded.features,
  starter_prompt = excluded.starter_prompt;
