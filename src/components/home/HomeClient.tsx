'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowRight,
  ArrowUp,
  CheckSquare,
  Code2,
  Database,
  FileText,
  GitBranch,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Palette,
  Paperclip,
  Plus,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { Navbar, type NavbarUser } from '@/components/layout/Navbar';
import { WorkspaceSidebar } from '@/components/layout/WorkspaceSidebar';
import { TemplatePickerModal } from '@/components/templates/TemplatePickerModal';
import { AutoResizeTextarea } from '@/components/ui/AutoResizeTextarea';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import type { Project, ProjectMode, TemplateItem } from '@/types/database';

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface AttachmentMeta {
  name: string;
  type: string;
  size: number;
}

interface HomeClientProps {
  user: NavbarUser | null;
  initialProjects: Project[];
  templates: TemplateItem[];
  stats: { totalProjects: number; totalPrd: number; totalSkills: number };
  initialTemplateSlug?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const BLUEPRINT_ITEMS = [
  { id: 'prd', num: '01', title: 'PRD & Prioritas', desc: 'Problem statement, persona, user story, P0/P1/P2', icon: FileText, color: 'var(--accent)' },
  { id: 'db', num: '02', title: 'Schema DB + ERD', desc: 'SQL migrasi PostgreSQL, RLS policy & diagram ERD', icon: Database, color: 'var(--accent-2)' },
  { id: 'logic', num: '03', title: 'Alur Logic & API', desc: 'Flowchart sistem & kontrak endpoint tervalidasi Zod', icon: GitBranch, color: 'var(--accent-3)' },
  { id: 'ui', num: '04', title: 'Desain UI & Tokens', desc: 'Sitemap, hierarki komponen & layout kartu mobile', icon: Palette, color: 'var(--accent)' },
  { id: 'tasks', num: '05', title: 'Daftar Task', desc: 'Checklist fase Setup hingga Deploy tersimpan di DB', icon: CheckSquare, color: 'var(--accent-2)' },
  { id: 'prompt', num: '06', title: 'Master Prompt Induk', desc: 'Siap eksekusi + injeksi skill lokal .agents', icon: Terminal, color: 'var(--accent-3)' },
];

const QUICK_IDEAS = [
  'Aplikasi kasir UMKM dengan laporan harian dan stok',
  'Portal evaluasi pembelajaran guru dan siswa',
  'Sistem booking klinik dengan antrean real-time',
];

export function HomeClient({
  user,
  initialProjects,
  templates,
  stats,
  initialTemplateSlug,
}: HomeClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const pageRef = React.useRef<HTMLDivElement>(null);

  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [projects, setProjects] = React.useState<Project[]>(initialProjects);
  const [mode, setMode] = React.useState<ProjectMode>('plan');
  const [idea, setIdea] = React.useState('');
  const [selectedTemplate, setSelectedTemplate] =
    React.useState<TemplateItem | null>(() => {
      if (!initialTemplateSlug) return null;
      return templates.find((t) => t.slug === initialTemplateSlug) ?? null;
    });
  const [templateModalOpen, setTemplateModalOpen] = React.useState(false);
  const [attachments, setAttachments] = React.useState<AttachmentMeta[]>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [activeBlueprint, setActiveBlueprint] = React.useState('prd');

  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null);

  // GSAP ScrollTrigger + Hero entrance dengan cleanup otomatis useGSAP
  useGSAP(
    () => {
      const reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      if (reduceMotion) return;

      gsap.from('.hero-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
      });

      ScrollTrigger.batch('.scroll-card', {
        start: 'top 86%',
        once: true,
        onEnter: (batch) => {
          gsap.from(batch, {
            y: 22,
            opacity: 0,
            duration: 0.6,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          });
        },
      });
    },
    { scope: pageRef }
  );

  React.useEffect(() => {
    try {
      const saved = sessionStorage.getItem('agentcoding_pending_idea');
      if (saved) {
        const parsed = JSON.parse(saved) as {
          idea?: string;
          mode?: ProjectMode;
          templateId?: string | null;
        };
        if (parsed.idea) setIdea(parsed.idea);
        if (parsed.mode) setMode(parsed.mode);
        if (parsed.templateId) {
          const found = templates.find((t) => t.id === parsed.templateId);
          if (found) setSelectedTemplate(found);
        }
        sessionStorage.removeItem('agentcoding_pending_idea');
      }
    } catch {
      // Abaikan
    }
  }, [templates]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const next: AttachmentMeta[] = Array.from(files).map((file) => ({
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
    }));
    setAttachments((prev) => [...prev, ...next]);
    showToast(`${next.length} file referensi dilampirkan`, 'info');
    e.target.value = '';
  }

  function toggleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      showToast('Browser ini belum mendukung input suara Web Speech API.', 'error');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'id-ID';
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setIdea((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setListening(false);
      showToast('Gagal merekam suara. Pastikan izin mikrofon aktif.', 'error');
    };
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = idea.trim();
    if (!trimmed) {
      textareaRef.current?.focus();
      return;
    }

    if (!user) {
      try {
        sessionStorage.setItem(
          'agentcoding_pending_idea',
          JSON.stringify({
            idea: trimmed,
            mode,
            templateId: selectedTemplate?.id ?? null,
          })
        );
      } catch {
        // Abaikan
      }
      showToast('Silakan masuk untuk mulai merancang proyek', 'info');
      router.push('/login?next=/');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmed,
          idea: trimmed,
          mode,
          templateId: selectedTemplate?.id ?? null,
          attachments,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat proyek');
      }

      router.push(`/project/${data.project.id}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membuat proyek baru',
        'error'
      );
      setSubmitting(false);
    }
  }

  return (
    <div
      ref={pageRef}
      className="min-h-screen flex bg-[var(--bg-main)] text-[var(--text-primary)] bg-architect-grid"
    >
      <WorkspaceSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
        projects={projects}
        onProjectsChange={setProjects}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          user={user}
          showSidebarToggle={Boolean(user)}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          stats={stats}
        />

        <main className="mx-auto w-full max-w-7xl px-4 sm:px-6 pt-10 sm:pt-14 pb-16 space-y-16">
          {/* Split Asymmetric Workbench Hero */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Kiri: Editorial Title + Command Workbench */}
            <div className="lg:col-span-7 space-y-6">
              <div className="hero-reveal space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 py-1 text-xs text-[var(--text-secondary)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                  <span>{stats.totalProjects} Proyek</span>
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-2)]" />
                  <span>{stats.totalPrd} PRD</span>
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-3)]" />
                  <span>{stats.totalSkills} Skill Lokal</span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.1]">
                  Rancang arsitektur aplikasi sebelum menulis baris kode pertama.
                </h1>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                  Ubah ide mentah atau repo yang sudah berjalan menjadi PRD,
                  Schema DB + ERD Mermaid, Alur Logic, Desain UI, Daftar Task,
                  dan Master Prompt Induk siap eksekusi.
                </p>
              </div>

              {/* Kotak Input Utama */}
              <form
                onSubmit={handleSubmit}
                className="hero-reveal rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-1)] shadow-2xl p-4 sm:p-5 space-y-3"
              >
                {/* Mode Switcher + Template Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                  <div className="relative inline-flex rounded-xl bg-[var(--surface-2)] p-1 border border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => setMode('plan')}
                      className={cn(
                        'relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                        mode === 'plan'
                          ? 'text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      )}
                    >
                      {mode === 'plan' && (
                        <motion.span
                          layoutId="home-mode-pill"
                          transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                          className="absolute inset-0 rounded-lg bg-[var(--accent)] -z-10"
                        />
                      )}
                      <FileText className="h-3.5 w-3.5" />
                      Plan Lengkap
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode('design')}
                      className={cn(
                        'relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                        mode === 'design'
                          ? 'text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      )}
                    >
                      {mode === 'design' && (
                        <motion.span
                          layoutId="home-mode-pill"
                          transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                          className="absolute inset-0 rounded-lg bg-[var(--accent-3)] -z-10"
                        />
                      )}
                      <Palette className="h-3.5 w-3.5" />
                      Desain UI
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTemplateModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-2)]/35 bg-[var(--accent-2-soft)] hover:border-[var(--accent-2)] px-3 py-1.5 text-xs font-medium text-[var(--accent-2-text)] transition-colors cursor-pointer"
                  >
                    <Layers className="h-3.5 w-3.5 text-[var(--accent-2)]" />
                    {selectedTemplate ? selectedTemplate.name : 'Pilih Template'}
                  </button>
                </div>

                {/* Chip Template & Lampiran */}
                {(selectedTemplate || attachments.length > 0) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedTemplate && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/40 px-2.5 py-1 text-xs text-[var(--accent-text)]">
                        <Layers className="h-3 w-3" />
                        {selectedTemplate.name} {selectedTemplate.version}
                        <button
                          type="button"
                          onClick={() => setSelectedTemplate(null)}
                          className="ml-0.5 hover:opacity-75 cursor-pointer"
                          aria-label="Lepas template"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    )}
                    {attachments.map((file, idx) => (
                      <span
                        key={`${file.name}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                      >
                        <Paperclip className="h-3 w-3" />
                        <span className="max-w-[140px] truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="hover:text-[var(--text-primary)] cursor-pointer"
                          aria-label="Hapus lampiran"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <AutoResizeTextarea
                  ref={textareaRef}
                  minHeight={88}
                  maxHeight={240}
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit();
                    }
                  }}
                  placeholder={
                    mode === 'design'
                      ? 'Ceritakan halaman, design tokens, dan alur UI yang ingin kamu rancang...'
                      : 'Ceritakan ide aplikasimu, misalnya sistem booking barbershop dengan jadwal kapster...'
                  }
                  className="text-sm sm:text-base text-[var(--text-primary)]"
                />

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/*,.md,.txt,.json,.pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span className="hidden sm:inline">Lampirkan file</span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs transition-colors cursor-pointer',
                        listening
                          ? 'bg-red-500/15 text-red-400 animate-pulse'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]'
                      )}
                    >
                      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      <span className="hidden sm:inline">Dikte</span>
                    </button>
                  </div>

                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.95 }}
                    disabled={submitting || !idea.trim()}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:cursor-not-allowed',
                      idea.trim()
                        ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white shadow-lg'
                        : 'bg-[var(--surface-2)] text-[var(--text-muted)]'
                    )}
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowUp className="h-4 w-4" />
                    )}
                    Mulai Rancang
                  </motion.button>
                </div>
              </form>

              {/* Quick-Start Idea Chips */}
              <div className="hero-reveal flex flex-wrap items-center gap-2">
                <span className="text-xs text-[var(--text-muted)]">Coba cepat:</span>
                {QUICK_IDEAS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setIdea(sample);
                      textareaRef.current?.focus();
                    }}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] hover:border-[var(--accent)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {/* Kanan: Live 6-Artefak Blueprint Rail */}
            <aside className="hero-reveal lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    Output 6 Artefak Terstruktur
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Terbuka penuh + siap export .md &amp; .zip
                  </p>
                </div>
                <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-text)]">
                  Unlocked
                </span>
              </div>

              <div className="space-y-2">
                {BLUEPRINT_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeBlueprint === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveBlueprint(item.id)}
                      className={cn(
                        'w-full text-left flex items-start gap-3 rounded-xl border p-3 transition-all cursor-pointer',
                        active
                          ? 'bg-[var(--surface-2)] border-[var(--accent)]'
                          : 'bg-transparent border-[var(--border-subtle)] hover:bg-[var(--surface-2)]/60'
                      )}
                    >
                      <span
                        style={{
                          backgroundColor: active ? item.color : undefined,
                          borderColor: active ? item.color : undefined,
                          color: active ? '#ffffff' : item.color,
                        }}
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors',
                          !active && 'bg-[var(--surface-2)] border-[var(--border-subtle)]'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-[var(--accent-text)]">
                            {item.num}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>
          </section>

          {/* Section 2: Jalur Kerja & Akses Cepat (ScrollTrigger Batch) */}
          <section className="space-y-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                  Ekosistem Kerja Terhubung
                </h2>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  Mulai dari template gratis, sinkronkan skill lokal `.agents`, atau lanjutkan repo yang sudah berjalan.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link
                href="/templates"
                className="scroll-card group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] hover:border-[var(--accent)] p-5 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Layers className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Katalog Template Gratis
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                    6 starter arsitektur (Next.js, SaaS, Mobile, Express + TanStack, AI Agent, UMKM) siap pakai.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  Jelajahi template
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                </span>
              </Link>

              <Link
                href="/skills"
                className="scroll-card group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] hover:border-[var(--accent)] p-5 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Agent Skills Hub ({stats.totalSkills})
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                    Tersinkronisasi real-time dengan folder `.agents` termasuk Default Skills (`superpowers`, `caveman`, `ponytail`, `graphify`).
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  Kelola skills
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                </span>
              </Link>

              <Link
                href="/sync"
                className="scroll-card group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] hover:border-[var(--accent)] p-5 transition-colors flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Code2 className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Sync Codebase &amp; Agent CLI
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                    Sambungkan Claude Code, Codex, Cursor, Gemini CLI, atau Antigravity ke proyek Anda tanpa upload kode rahasia.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  Hubungkan agent
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                </span>
              </Link>
            </div>
          </section>
        </main>

        <footer className="mt-auto py-5 px-4 border-t border-[var(--border-subtle)] flex items-center justify-between max-w-7xl mx-auto w-full text-xs text-[var(--text-secondary)]">
          <span>agentCoding &mdash; Product by Hanx</span>
          <span>Obsidian Emerald &bull; Midnight Cobalt &bull; Warm Ivory</span>
        </footer>
      </div>

      <TemplatePickerModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        templates={templates}
        selectedId={selectedTemplate?.id ?? null}
        onSelect={(tpl) => setSelectedTemplate(tpl)}
      />
    </div>
  );
}
