import type { TemplateItem } from '@/types/database';

export const FALLBACK_TEMPLATES: TemplateItem[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    slug: 'starter-nextjs-fullstack',
    name: 'Starter Next.js Fullstack',
    version: 'v1.0.0',
    description:
      'Template Fullstack application modern dengan Next.js App Router, Supabase Auth, Row Level Security, Tailwind CSS, dan validasi TypeScript strict.',
    suitable_for:
      'Aplikasi web fullstack, portal sekolah/kampus, sistem booking, MVP cepat',
    tech_stack: ['Next.js', 'Supabase', 'Tailwind CSS', 'TypeScript'],
    preview_images: [
      {
        title: 'Dashboard & Autentikasi',
        caption: 'Struktur App Router dengan login Supabase dan proteksi middleware',
      },
      {
        title: 'Skema Database & RLS',
        caption: 'Migrasi SQL siap pakai dengan kebijakan Row Level Security',
      },
      {
        title: 'Komponen UI Modular',
        caption: 'Design system gelap dan responsif mobile-first',
      },
    ],
    features: [
      'Autentikasi Email & Google OAuth siap pakai',
      'Konfigurasi Supabase SSR + Middleware proteksi rute',
      'Struktur Route Handler API tervalidasi Zod',
      'Layout responsif desktop & mobile-first',
    ],
    starter_prompt:
      'Gunakan arsitektur Starter Next.js Fullstack (Next.js App Router, TypeScript strict, Supabase Auth + PostgreSQL + RLS, Tailwind CSS, validasi Zod). Pastikan seluruh endpoint API berada di app/api dan komponen mobile menghindari tabel lebar.',
    usage_count: 238,
    created_at: '2026-12-01T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    slug: 'saas-boilerplate-modern',
    name: 'SaaS Boilerplate Modern',
    version: 'v1.2.0',
    description:
      'Fondasi SaaS multi-tenant siap pakai dengan autentikasi peran, manajemen workspace tim, audit log, billing-ready webhook, dan konfigurasi Docker.',
    suitable_for:
      'Produk SaaS B2B/B2C, dashboard analitik berlangganan, platform manajemen tim',
    tech_stack: ['Next.js', 'PostgreSQL', 'Auth', 'Billing-ready', 'Docker'],
    preview_images: [
      {
        title: 'Landing Page & Pricing',
        caption: 'Halaman konversi dengan bagian fitur dan paket layanan',
      },
      {
        title: 'Workspace Multi-Tenant',
        caption: 'Isolasi data berbasis organisasi dan manajemen anggota',
      },
      {
        title: 'Webhook & Audit Log',
        caption: 'Siap integrasi payment gateway dan pelacakan aktivitas',
      },
    ],
    features: [
      'Arsitektur multi-tenant dengan isolasi workspace',
      'Role-based access control (Owner, Admin, Member)',
      'Struktur webhook idempoten untuk langganan',
      'Dockerfile multi-stage siap deploy container',
    ],
    starter_prompt:
      'Bangun aplikasi di atas fondasi SaaS Boilerplate Modern: multi-tenant workspace, RBAC, audit logging, kesiapan billing webhook, dan Docker deployment dengan PostgreSQL + RLS.',
    usage_count: 142,
    created_at: '2026-12-01T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    slug: 'starter-mobile-app',
    name: 'Starter Mobile App',
    version: 'v1.1.0',
    description:
      'Starter aplikasi HP Android & iOS siap dikembangkan dengan AI: mendukung pola Expo React Native / Flutter, REST API terstruktur, dan autentikasi token.',
    suitable_for:
      'Aplikasi HP Android & iOS, aplikasi kurir/lapangan, MVP mobile kasir atau edukasi',
    tech_stack: ['Expo React Native', 'Flutter', 'REST API', 'Auth'],
    preview_images: [
      {
        title: 'Navigasi Tab & Stack',
        caption: 'Pola navigasi native dengan bottom tab dan modal sheet',
      },
      {
        title: 'Sinkronisasi Offline & API',
        caption: 'Klien REST API dengan retry dan penyimpanan token aman',
      },
      {
        title: 'Desain Adaptif Mobile',
        caption: 'Komponen sentuh 44px+ dan gesture swipe',
      },
    ],
    features: [
      'Navigasi mobile native (Bottom Tabs & Stack)',
      'Autentikasi JWT/Session dengan secure storage',
      'Integrasi REST API tervalidasi dan error state',
      'Panduan build EAS / Flutter release',
    ],
    starter_prompt:
      'Rancang arsitektur menggunakan Starter Mobile App (Expo React Native / Flutter) dengan navigasi native, secure token storage, integrasi REST API terstruktur, dan UX mobile-first.',
    usage_count: 96,
    created_at: '2026-12-01T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    slug: 'starter-express-tanstack',
    name: 'Starter Express + TanStack',
    version: 'v1.0.4',
    description:
      'Template monorepo terpisah antara frontend TanStack Start dan backend Express REST API dengan Drizzle ORM untuk performa tinggi dan kontrol penuh API.',
    suitable_for:
      'Aplikasi dashboard berat, sistem ERP internal, API microservice dengan monorepo',
    tech_stack: ['Monorepo', 'Express API', 'TanStack Start', 'Drizzle ORM'],
    preview_images: [
      {
        title: 'Struktur Monorepo',
        caption: 'Pemisahan apps/web, apps/api, dan packages/shared',
      },
      {
        title: 'Express + Drizzle ORM',
        caption: 'Query type-safe PostgreSQL dengan migrasi terkelola',
      },
      {
        title: 'TanStack Router & Query',
        caption: 'Caching data klien dan optimistik UI update',
      },
    ],
    features: [
      'Monorepo pnpm workspace dengan shared Zod schemas',
      'Backend Express terstruktur dengan middleware auth & rate limit',
      'Drizzle ORM type-safe untuk PostgreSQL',
      'TanStack Start SSR dengan data loader cepat',
    ],
    starter_prompt:
      'Gunakan arsitektur Monorepo Express API + TanStack Start + Drizzle ORM + shared Zod contracts agar frontend dan backend memiliki type-safety menyeluruh.',
    usage_count: 64,
    created_at: '2026-12-01T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    slug: 'ai-agent-dashboard-starter',
    name: 'AI Agent & Dashboard Starter',
    version: 'v1.3.0',
    description:
      'Template aplikasi AI modern dengan server-side SSE streaming, dukungan multi-provider Gemini & OpenAI, manajemen riwayat percakapan, dan panel artefak.',
    suitable_for:
      'Asisten AI khusus domain, platform automasi konten, copilot analisis data',
    tech_stack: ['Next.js', 'Gemini SDK', 'OpenAI SDK', 'Streaming UI'],
    preview_images: [
      {
        title: 'Streaming Chat SSE',
        caption: 'Respons AI real-time dengan Server-Sent Events aman di server',
      },
      {
        title: 'Multi-Provider Switcher',
        caption: 'Abstraksi Gemini & OpenAI tanpa ekspos API key',
      },
      {
        title: 'Workspace Split-View',
        caption: 'Panel obrolan berdampingan dengan hasil terstruktur',
      },
    ],
    features: [
      'Streaming SSE server-side untuk Gemini & OpenAI',
      'Enkripsi API key AES-256-GCM per pengguna',
      'Riwayat chat dan metadata terstruktur di database',
      'Render Markdown, diagram Mermaid, dan blok kode',
    ],
    starter_prompt:
      'Bangun di atas AI Agent & Dashboard Starter: pemanggilan AI wajib di Route Handler server-side dengan SSE streaming, dukungan Gemini + OpenAI SDK, dan UI split-view responsif.',
    usage_count: 189,
    created_at: '2026-12-01T00:00:00.000Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    slug: 'umkm-ecommerce-starter',
    name: 'UMKM & E-Commerce Starter',
    version: 'v1.0.2',
    description:
      'Starter toko online & katalog UMKM lengkap dengan manajemen produk, varian, keranjang belanja persisten, alur checkout, dan pelacakan pesanan.',
    suitable_for:
      'Toko online UMKM, pemesanan makanan/minuman, katalog jasa dan reservasi',
    tech_stack: ['Next.js', 'Catalog', 'Cart', 'Checkout Flow'],
    preview_images: [
      {
        title: 'Katalog & Filter Cepat',
        caption: 'Grid produk 2 kolom optimal untuk layar HP pembeli',
      },
      {
        title: 'Keranjang & Varian',
        caption: 'State keranjang persisten dengan perhitungan ongkir/diskon',
      },
      {
        title: 'Dashboard Pesanan',
        caption: 'Pemantauan status bayar, proses, hingga kirim',
      },
    ],
    features: [
      'Katalog produk dengan kategori, pencarian, dan stok',
      'Keranjang belanja responsif dengan bottom-sheet di HP',
      'Alur checkout tervalidasi dan ringkasan invoice',
      'Panel admin kelola produk dan status pesanan',
    ],
    starter_prompt:
      'Gunakan arsitektur UMKM & E-Commerce Starter: katalog produk responsif (grid 2 kolom di mobile), keranjang belanja persisten, alur checkout aman, dan panel pengelolaan pesanan.',
    usage_count: 115,
    created_at: '2026-12-01T00:00:00.000Z',
  },
];
