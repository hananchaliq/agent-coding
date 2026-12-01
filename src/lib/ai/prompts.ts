import type {
  AgentSkill,
  ArtifactType,
  ProjectMode,
  SkillIndex,
  StepperAnswer,
  TemplateItem,
} from '@/types/database';
import { isWebOrUiProject } from '@/lib/default-skills';

export const SYSTEM_BASE_PROMPT = `
Kamu adalah agentCoding, Senior Software Architect & Product Manager AI berbahasa Indonesia (id_ID).
Aturan ketat yang WAJIB dipatuhi:
1. Selalu gunakan Bahasa Indonesia (id_ID) yang natural, tajam, spesifik terhadap domain aplikasi pengguna, dan langsung dapat dieksekusi oleh developer. Dilarang menjawab dalam bahasa lain.
2. DILARANG KERAS menggunakan emoji apa pun dalam teks, judul, daftar, atau kode.
3. Jangan membuat jawaban generik atau mengulang template kosong; setiap poin harus mencerminkan ide aplikasi pengguna secara konkret.
4. Untuk diagram Mermaid: selalu bungkus label node dengan tanda kutip ganda \`A["Label"]\` dan gunakan nama entitas ASCII sederhana di \`erDiagram\` agar 100% valid dirender.
`.trim();

export function buildClarificationPrompt(
  idea: string,
  mode: ProjectMode,
  template: TemplateItem | null
): string {
  const templateCtx = template
    ? `Pengguna memilih template awal: ${template.name} (${template.version}) dengan tech stack [${template.tech_stack.join(', ')}].`
    : 'Pengguna belum memilih template khusus.';

  return `Analisis dulu pesan pengguna berikut dengan cermat sebelum menjawab:
Pesan pengguna: "${idea}"
Mode kerja: ${mode === 'design' ? 'Desain & UI Spec' : 'Plan (6 Artefak Lengkap)'}
${templateCtx}

LANGKAH 1 — Klasifikasi Niat:
- Jika pesan pengguna HANYA sapaan, tes koneksi, candaan, atau pertanyaan umum yang BELUM menyebutkan ide aplikasi/website/sistem/fitur (contoh: "tes", "halo", "bro konek ga sih", "lagi apa", "bisa apa aja"), maka intent = "casual".
- Jika pesan pengguna SUDAH menyebutkan ide aplikasi, website, sistem, produk, atau fitur yang ingin dibuat (contoh: "aplikasi booking barbershop", "web evaluasi pembelajaran", "kasir umkm"), maka intent = "project".

LANGKAH 2 — Output JSON VALID (tanpa teks di luar JSON):
Jika intent = "casual":
{
  "intent": "casual",
  "reply": "Jawab singkat, natural, dan santai (maksimal 2 kalimat Bahasa Indonesia, jangan boros teks). Contoh untuk tes koneksi: jawab bahwa koneksi aman, lalu tanya ide aplikasi apa yang mau dirancang.",
  "questions": []
}

Jika intent = "project":
{
  "intent": "project",
  "intro": "1-2 kalimat singkat dan padat (maksimal 35 kata) mengapresiasi ide spesifik ini dan bilang butuh 3 jawaban cepat.",
  "questions": [
    {
      "step": 1,
      "topic": "Target pengguna utama",
      "question": "Siapa yang paling utama memakai aplikasi ini?",
      "options": [
        { "id": "opt-1a", "label": "Opsi paling spesifik & umum untuk ide ini", "recommended": true },
        { "id": "opt-1b", "label": "Opsi segmen pengguna kedua", "recommended": false },
        { "id": "opt-1c", "label": "Opsi segmen pengguna ketiga", "recommended": false },
        { "id": "opt-1d", "label": "Dua sisi sekaligus (pengelola dan pengguna)", "recommended": false }
      ]
    },
    {
      "step": 2,
      "topic": "Alur inti pertama",
      "question": "Hal pertama yang harus berhasil saat aplikasi dibuka?",
      "options": [
        { "id": "opt-2a", "label": "Alur inti paling krusial untuk MVP ide ini", "recommended": true },
        { "id": "opt-2b", "label": "Alternatif alur inti kedua", "recommended": false },
        { "id": "opt-2c", "label": "Alternatif alur inti ketiga", "recommended": false },
        { "id": "opt-2d", "label": "Kombinasi alur end-to-end", "recommended": false }
      ]
    },
    {
      "step": 3,
      "topic": "Skala MVP & arsitektur",
      "question": "Seberapa besar versi pertamanya dan preferensi arsitekturnya?",
      "options": [
        { "id": "opt-3a", "label": "Sederhana & cepat rilis (MVP fokus fitur inti + auth dasar)", "recommended": true },
        { "id": "opt-3b", "label": "Menengah (multi-role, dashboard analitik, notifikasi)", "recommended": false },
        { "id": "opt-3c", "label": "Skala penuh (multi-tenant, integrasi pihak ketiga, otomasi)", "recommended": false },
        { "id": "opt-3d", "label": "Mobile-first / PWA ringan", "recommended": false }
      ]
    }
  ]
}`;
}

export function buildSummaryAndRecommendationPrompt(params: {
  idea: string;
  mode: ProjectMode;
  answers: StepperAnswer[];
  templates: TemplateItem[];
  currentTemplate: TemplateItem | null;
  skillIndexes: SkillIndex[];
  activeSkills: AgentSkill[];
}): string {
  const answerLines = params.answers
    .map((a) => `${a.step}. ${a.question} => ${a.answer}`)
    .join('\n');

  const templateList = params.templates
    .map(
      (t) =>
        `- slug: "${t.slug}" | nama: "${t.name}" | stack: [${t.tech_stack.join(', ')}] | cocok untuk: ${t.suitable_for}`
    )
    .join('\n');

  const indexList = params.skillIndexes
    .map(
      (idx) =>
        `- kategori "${idx.category_slug}": [${idx.mapped_skill_slugs.slice(0, 20).join(', ')}]`
    )
    .join('\n');

  const skillSlugList = params.activeSkills
    .slice(0, 50)
    .map((s) => s.slug)
    .join(', ');

  return `Tugasmu sekarang adalah Fase 2: Menyimpulkan arah aplikasi secara konkret, memilih template paling cocok, dan merekomendasikan skill yang relevan.

Ide awal: "${params.idea}"
Mode: ${params.mode}
Template yang sudah dipilih user (jika ada): ${params.currentTemplate ? `${params.currentTemplate.name} (${params.currentTemplate.slug})` : 'Belum dipilih'}

Jawaban klarifikasi user:
${answerLines}

Daftar template tersedia (semua Gratis):
${templateList}

Daftar indeks kategori skill dari .agents/skills-index:
${indexList || '(Belum ada index tersinkronisasi)'}

Daftar slug skill aktif:
${skillSlugList || '(Belum ada skill aktif)'}

Kembalikan JSON VALID saja dengan format:
{
  "summary_markdown": "Tulis 3 paragraf singkat Bahasa Indonesia seperti mentor produk: (1) apresiasi pilihan user + contoh skenario konkret nyata di lapangan, (2) ringkasan arah aplikasi dalam satu kalimat tajam, (3) ajakan konfirmasi apakah template & skill rekomendasi sudah oke untuk langsung menyusun 6 artefak lengkap.",
  "recommended_template": {
    "templateSlug": "pilih satu slug dari daftar template di atas",
    "templateName": "nama template sesuai daftar",
    "rationale": "1 kalimat alasan kenapa template tersebut cocok untuk kasus ini (akhiri dengan: Gratis.)",
    "isFree": true
  },
  "recommended_skill_slugs": ["maksimal 5 slug skill yang paling relevan dari daftar slug skill aktif di atas"]
}`;
}

export function buildArtifactPrompt(params: {
  type: ArtifactType;
  idea: string;
  mode: ProjectMode;
  answers: StepperAnswer[];
  template: TemplateItem | null;
  selectedSkills: AgentSkill[];
  repoSummary?: string | null;
  prdContext?: string | null;
  dbSchemaContext?: string | null;
}): { systemPrompt: string; userPrompt: string } {
  const answersText = params.answers.length
    ? params.answers
        .map((a) => `${a.step}. ${a.question}\n   Jawaban: ${a.answer}`)
        .join('\n')
    : 'Belum ada jawaban klarifikasi tambahan.';

  const templateText = params.template
    ? `Template Terpilih: ${params.template.name} (${params.template.version})\nTech Stack: ${params.template.tech_stack.join(', ')}\nInstruksi Starter: ${params.template.starter_prompt}`
    : 'Dibangun dari awal (tanpa template starter khusus).';

  const skillsSummary = params.selectedSkills.length
    ? params.selectedSkills
        .map((s) => `- ${s.name} (slug: ${s.slug}): ${s.description}`)
        .join('\n')
    : 'Tidak ada skill khusus terpilih.';

  const repoText = params.repoSummary
    ? `\nKonteks Codebase Existing:\n${params.repoSummary}`
    : '';

  const isWebUi = isWebOrUiProject({
    mode: params.mode,
    idea: params.idea,
    template: params.template,
  });

  const defaultPolicyBlock = `Standar Global Default Skills (Always-On):
- Umum (Semua Tugas): superpowers (alur terstruktur & verifikasi nyata), graphify (pemahaman arsitektur & relasi file), ponytail (YAGNI, perubahan sekecil mungkin, tanpa over-engineering), dan caveman (komunikasi ringkas, padat, langsung ke inti).${isWebUi ? '\n- Khusus Web & UI: ui-ux-pro-max, frontend-design, dan motion-ui (desain visual terarah, responsif mobile-first, dan animasi GPU-only dengan reduced-motion).' : ''}`;

  const baseContext = `
Ide Aplikasi: ${params.idea}
Mode: ${params.mode === 'design' ? 'Fokus Desain UI/UX Spec' : 'Full Plan & Architecture'}
${templateText}
${repoText}

Jawaban Klarifikasi:
${answersText}

${defaultPolicyBlock}

Skill Aktif Terhubung:
${skillsSummary}
`.trim();

  if (params.type === 'prd') {
    return {
      systemPrompt: SYSTEM_BASE_PROMPT,
      userPrompt: `Susun dokumen **PRD (Product Requirements Document)** lengkap dalam format Markdown Bahasa Indonesia untuk proyek berikut:\n\n${baseContext}\n\nWajib mencakup bagian:\n1. Ringkasan Eksekutif & Visi Produk\n2. Problem Statement & Solusi\n3. Target Pengguna & Persona\n4. User Stories Utama\n5. Daftar Fitur Berprioritas (P0 Inti MVP, P1 Penting, P2 Lanjutan) dengan kriteria penerimaan jelas\n6. Non-Functional Requirements (Keamanan, Performa, Responsivitas Mobile, Skalabilitas)\n7. Metrik Keberhasilan.`,
    };
  }

  if (params.type === 'db_schema') {
    return {
      systemPrompt: SYSTEM_BASE_PROMPT,
      userPrompt: `Susun dokumen **Schema Database PostgreSQL / Supabase** lengkap untuk proyek berikut:\n\n${baseContext}\n${params.prdContext ? `\nRingkasan PRD:\n${params.prdContext.slice(0, 2200)}` : ''}\n\nWajib mencakup:\n1. Penjelasan singkat entitas & relasi\n2. Diagram ERD dalam blok \`\`\`mermaid (gunakan sintaks \`erDiagram\` yang valid tanpa karakter aneh di nama relasi)\n3. Script SQL migrasi lengkap dalam blok \`\`\`sql berisi CREATE TABLE, foreign key, index performa, serta **Row Level Security (RLS)** ENABLE dan CREATE POLICY untuk setiap tabel.`,
    };
  }

  if (params.type === 'logic_flow') {
    return {
      systemPrompt: SYSTEM_BASE_PROMPT,
      userPrompt: `Susun dokumen **Alur Logic & Kontrak API** untuk proyek berikut:\n\n${baseContext}\n${params.dbSchemaContext ? `\nReferensi Schema DB:\n${params.dbSchemaContext.slice(0, 1800)}` : ''}\n\nWajib mencakup:\n1. Flowchart alur sistem utama dalam blok \`\`\`mermaid (gunakan \`flowchart TD\` dengan label node dalam tanda kutip ganda \`A["Label"]\` agar aman diparse)\n2. User Journey langkah demi langkah dari membuka aplikasi hingga aksi utama selesai\n3. Kontrak API / Route Handler (Method, Endpoint, Request Schema, Response, Status Error) serta aturan validasi bisnis & edge case.`,
    };
  }

  if (params.type === 'ui_design') {
    return {
      systemPrompt: SYSTEM_BASE_PROMPT,
      userPrompt: `Susun dokumen **Desain UI/UX, Design Tokens & Wireframe** untuk proyek berikut:\n\n${baseContext}\n\n${params.mode === 'design' ? 'PERHATIAN: Proyek ini berada dalam Mode Desain — berikan detail visual yang ekstra mendalam, interaktif, dan terstruktur!' : ''}\nWajib mencakup:\n1. Sitemap & Daftar Route/Halaman\n2. Design Tokens (Palet warna hex, skala tipografi, radius, spacing, elevation)\n3. Hierarki Komponen per halaman utama\n4. Wireframe struktur layout (ASCII/Markdown terstruktur)\n5. Aturan Responsif Mobile Wajib (mengubah daftar tabel menjadi kartu 2 kolom ringkas, penggunaan bottom-sheet modal di HP, touch target minimal 44px).`,
    };
  }

  if (params.type === 'tasks') {
    return {
      systemPrompt: SYSTEM_BASE_PROMPT,
      userPrompt: `Susun **Daftar Task Implementasi** berurutan dari Fase 1 (Setup & Fondasi), Fase 2 (Database & Auth), Fase 3 (Core Backend & API), Fase 4 (UI & Mobile Polish), hingga Fase 5 (Testing & Deploy) untuk proyek berikut:\n\n${baseContext}\n\nFormatkan output sebagai Markdown yang rapi dengan daftar task per fase menggunakan checkbox \`- [ ] [P0] Judul Task: deskripsi singkat\`, DAN di bagian paling bawah sertakan blok JSON array valid dalam tag \`\`\`json-tasks ... \`\`\` berisi array objek:\n[{"id":"t1","phase":"Fase 1: Setup","title":"...","description":"...","priority":"P0","completed":false}]`,
    };
  }

  const skillDetails = params.selectedSkills.length
    ? params.selectedSkills
        .map((skill) => {
          const suppList =
            skill.supplementary_files && skill.supplementary_files.length > 0
              ? skill.supplementary_files
                  .map((f) => `  - ${f.title}: \`${f.path}\``)
                  .join('\n')
              : '  - (Tidak ada file pendukung tambahan)';
          return `### Skill: ${skill.name} (\`${skill.slug}\`)
Path Lokal Utama: \`${skill.file_path || 'Manual / Cloud'}\`
File Pendukung (baca on-demand jika relevan):
${suppList}

Instruksi Utama (\`SKILL.md\`):
${skill.content_md.slice(0, 3500)}`;
        })
        .join('\n\n---\n\n')
    : 'Belum ada skill aktif dari .agents yang dipilih. Terapkan praktik terbaik TypeScript strict, validasi Zod, dan arsitektur modular.';

  return {
    systemPrompt: SYSTEM_BASE_PROMPT,
    userPrompt: `Susun **Master Prompt Induk** final yang siap langsung disalin-tempel ke AI Coding Agent (Antigravity, Cursor, OpenCode, atau Claude Code) untuk mengeksekusi pembangunan proyek berikut dari awal hingga production-ready.\n\n${baseContext}\n${params.prdContext ? `\nRingkasan PRD:\n${params.prdContext.slice(0, 1800)}` : ''}\n${params.dbSchemaContext ? `\nRingkasan Schema DB:\n${params.dbSchemaContext.slice(0, 1800)}` : ''}\n\nINSTRUKSI SKILL AKTIF YANG WAJIB DISERTAKAN KE DALAM MASTER PROMPT:\n${skillDetails}\n\nSusun Master Prompt Induk dalam satu dokumen Markdown terstruktur dengan bagian:\n1. Peran & Tujuan Eksekusi\n2. Stack Teknologi & Aturan Arsitektur Ketat\n3. Ringkasan Spesifikasi Fitur & Schema DB\n4. Aturan UI/UX & Mobile Viewport\n5. Panduan & Path Skill Aktif (.agents) yang harus dipatuhi agent\n6. Urutan Eksekusi Bertahap & Verification Gate (tsc --noEmit & build).`,
  };
}
