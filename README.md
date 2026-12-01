# agentCoding — AI Spec, Architecture & Prompt Architect

Aplikasi web full-stack berbasis Next.js App Router, Supabase, Google Gemini SDK, dan OpenAI SDK untuk merancang **PRD, Schema DB + ERD Mermaid, Alur Logic, Desain UI/UX, Daftar Task Interaktif, dan Master Prompt Induk** secara lengkap tanpa paywall, terintegrasi real-time dengan folder skill lokal `C:\Users\USER\.agents`.

## Fitur Utama

- **Alur Plan & Desain (Unlocked Penuh)**:
  - Landing Page dengan mode `Plan` dan `Desain`, lampiran referensi, pemilih template, dan dikte suara Web Speech API (`id-ID`).
  - **Interactive 3-Step Clarification Stepper**: 3 pertanyaan klarifikasi bertahap dengan 4 opsi radio + input bebas.
  - **Ringkasan & Rekomendasi Inline**: Kartu *"Jawaban kamu"*, rekomendasi skill otomatis dari `.agents/skills-index`, dan rekomendasi template.
- **Workspace 6 Artefak + Export**:
  1. `PRD`
  2. `Schema DB` (SQL migrasi + RLS + diagram **ERD Mermaid** interaktif)
  3. `Alur Logic` (Flowchart **Mermaid** + kontrak API)
  4. `Desain UI` (Sitemap, Design Tokens, hierarki komponen, aturan mobile)
  5. `Daftar Task` (Checklist interaktif per fase tersimpan di database)
  6. `Master Prompt Induk` (Menggabungkan spesifikasi proyek + instruksi skill aktif dan path referensi lokal)
  - Mendukung Copy, Edit Manual, Regenerate per tab, Download `.md`, dan Export All `.zip`.
- **Auto-Sync `.agents` (`/skills`)**:
  - Watcher lokal `scripts/watch-skills.ts` memantau `skills-index/*.md` dan `skills/<slug>/` dengan hash SHA-256 cerdas.
  - Mendukung tambah `SKILL.md` manual untuk akses saat deploy di Vercel.
- **Sync Codebase GitHub (`/sync`) & Pengaturan (`/settings`)**:
  - Analisis repositori GitHub publik/privat untuk melanjutkan perencanaan proyek existing.
  - API key pengguna dienkripsi **AES-256-GCM** di server.

## Persiapan Database (Supabase)

1. Buka SQL Editor di dashboard Supabase proyek Anda.
2. Salin seluruh isi file `supabase/migrations/001_init.sql` dan jalankan.
3. Aktifkan provider Email/Password dan (opsional) Google OAuth pada menu Authentication Supabase.

## Menjalankan Secara Lokal (`pnpm`)

Pastikan `pnpm` terpasang (store bersama di `F:\.pnpm-store\v11`).

```powershell
# Install dependensi
pnpm install

# Jalankan Next.js dev server + auto-watcher .agents bersamaan
pnpm dev:all
```

Atau jalankan sinkronisasi skill satu kali secara manual:

```powershell
pnpm sync:skills
```

## Deploy ke Vercel

1. Hubungkan repositori ke Vercel.
2. Tambahkan seluruh environment variable dari `.env.example` di Vercel Project Settings (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_SECRET`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `SKILLS_SYNC_SECRET`).
3. Jalankan `pnpm sync:skills` dari komputer lokal dengan `NEXT_PUBLIC_APP_URL` diarahkan ke URL Vercel agar seluruh skill lokal tersinkronisasi ke database cloud, atau gunakan tombol **Tambah SKILL.md Manual** di halaman `/skills`.
