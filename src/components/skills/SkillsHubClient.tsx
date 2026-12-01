'use client';

import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Clock,
  FileCode2,
  Filter,
  FolderOpen,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { Navbar, type NavbarUser } from '@/components/layout/Navbar';
import { WorkspaceSidebar } from '@/components/layout/WorkspaceSidebar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { cn, formatBytes, formatRelativeTimeID } from '@/lib/utils';
import { getDefaultSkillTier } from '@/lib/default-skills';
import type { AgentSkill, Project, SkillIndex } from '@/types/database';

interface SkillsHubClientProps {
  user: NavbarUser | null;
  initialProjects: Project[];
  initialSkills: AgentSkill[];
  initialIndexes: SkillIndex[];
  stats: { totalProjects: number; totalPrd: number; totalSkills: number };
}

export function SkillsHubClient({
  user,
  initialProjects,
  initialSkills,
  initialIndexes,
  stats,
}: SkillsHubClientProps) {
  const { showToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [projects, setProjects] = React.useState(initialProjects);
  const [skills, setSkills] = React.useState<AgentSkill[]>(initialSkills);
  const [indexes, setIndexes] = React.useState<SkillIndex[]>(initialIndexes);

  const [selectedCategory, setSelectedCategory] = React.useState('all');
  const [query, setQuery] = React.useState('');
  const [syncing, setSyncing] = React.useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = React.useState(false);
  const [detailSkill, setDetailSkill] = React.useState<AgentSkill | null>(null);
  const [manualModalOpen, setManualModalOpen] = React.useState(false);

  // Form tambah manual
  const [manualSlug, setManualSlug] = React.useState('');
  const [manualCategory, setManualCategory] = React.useState('web');
  const [manualContent, setManualContent] = React.useState('');
  const [savingManual, setSavingManual] = React.useState(false);

  const lastSyncedAt = React.useMemo(() => {
    return skills.reduce<string | null>((latest, item) => {
      if (!item.last_synced_at) return latest;
      if (!latest || item.last_synced_at > latest) return item.last_synced_at;
      return latest;
    }, null);
  }, [skills]);

  const categories = React.useMemo(() => {
    const set = new Set<string>();
    for (const idx of indexes) set.add(idx.category_slug);
    for (const s of skills) {
      for (const c of s.categories ?? []) set.add(c);
    }
    return Array.from(set).sort();
  }, [indexes, skills]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills.filter((s) => {
      if (
        selectedCategory !== 'all' &&
        !(s.categories ?? []).includes(selectedCategory)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [skills, selectedCategory, query]);

  async function refreshFromApi() {
    const res = await fetch('/api/skills');
    if (res.ok) {
      const data = await res.json();
      setSkills(data.skills ?? []);
      setIndexes(data.indexes ?? []);
    }
  }

  async function handleSyncNow() {
    if (!user) {
      showToast('Masuk terlebih dahulu untuk menjalankan sinkronisasi', 'info');
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch('/api/skills/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'rescan_local' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync gagal');
      await refreshFromApi();
      showToast(
        `Sinkronisasi selesai: ${data.totalActiveLocal} skill aktif`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyinkronkan folder lokal',
        'error'
      );
    } finally {
      setSyncing(false);
    }
  }

  async function handleAddManual(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      showToast('Silakan masuk untuk menambah skill manual', 'info');
      return;
    }
    setSavingManual(true);
    try {
      const res = await fetch('/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: manualSlug,
          category: manualCategory,
          content_md: manualContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan skill');
      await refreshFromApi();
      setManualSlug('');
      setManualContent('');
      setManualModalOpen(false);
      showToast('Skill manual berhasil ditambahkan', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menambah skill manual',
        'error'
      );
    } finally {
      setSavingManual(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#0A1128] text-[#F8FAFC]">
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
          stats={{ ...stats, totalSkills: skills.length }}
        />

        <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F95E1B]/15 border border-[#F95E1B]/35 px-3 py-1 text-xs font-medium text-[#FDBA74] mb-3">
                <Sparkles className="h-3.5 w-3.5 text-[#F95E1B]" />
                Agent Skills Hub (.agents Auto-Sync)
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                {skills.length} Skill Tersinkronisasi
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[#94A3B8] flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-[#64748B]" />
                <span>
                  Sync terakhir:{' '}
                  {lastSyncedAt
                    ? formatRelativeTimeID(lastSyncedAt)
                    : 'Belum pernah disinkronkan'}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setManualModalOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Tambah SKILL.md Manual
              </Button>
              <Button size="sm" onClick={handleSyncNow} disabled={syncing}>
                {syncing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                Sync Sekarang
              </Button>
            </div>
          </div>

          {/* Search & Kategori */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari skill, slug, atau instruksi..."
                className="w-full rounded-xl bg-[#111933] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
              />
            </div>

            <div className="sm:hidden">
              <Button
                variant="secondary"
                className="w-full justify-center"
                onClick={() => setFilterSheetOpen(true)}
              >
                <Filter className="h-4 w-4 text-[#F95E1B]" />
                Kategori: {selectedCategory === 'all' ? 'Semua' : selectedCategory}
              </Button>
            </div>

            <div className="hidden sm:flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer',
                  selectedCategory === 'all'
                    ? 'bg-[#F95E1B] border-[#F95E1B] text-white'
                    : 'bg-[#111933] border-white/10 text-[#94A3B8] hover:text-white'
                )}
              >
                Semua ({skills.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors cursor-pointer',
                    selectedCategory === cat
                      ? 'bg-[#F95E1B] border-[#F95E1B] text-white'
                      : 'bg-[#111933] border-white/10 text-[#94A3B8] hover:text-white'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Grid Kartu: 2 kolom mobile, 3 kolom desktop */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-[#111933] border border-white/10 p-8 text-center text-sm text-[#94A3B8]">
              <FolderOpen className="h-8 w-8 text-[#F95E1B] mx-auto mb-3" />
              <p className="font-medium text-white mb-1">
                Belum ada skill yang cocok
              </p>
              <p className="text-xs">
                Jalankan{' '}
                <code className="font-mono text-[#FDBA74]">
                  pnpm sync:skills
                </code>{' '}
                atau klik tombol &ldquo;Sync Sekarang&rdquo; untuk membaca{' '}
                <code className="font-mono">C:/Users/USER/.agents</code>.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {filtered.map((skill) => (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => setDetailSkill(skill)}
                  className="text-left flex flex-col justify-between rounded-2xl bg-[#111933] border border-white/10 hover:border-[#F95E1B]/60 p-3.5 sm:p-4 transition-all cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#151E3D] border border-white/10">
                        <FileCode2 className="h-4 w-4 text-[#F95E1B]" />
                      </span>
                      <div className="flex items-center gap-1 flex-wrap justify-end">
                        {getDefaultSkillTier(skill.slug) && (
                          <Badge variant="accent" className="text-[10px]">
                            Always-On
                          </Badge>
                        )}
                        <Badge
                          variant={
                            skill.source === 'manual' ? 'accent' : 'success'
                          }
                          className="text-[10px]"
                        >
                          {skill.source === 'manual' ? 'Manual' : 'Lokal'}
                        </Badge>
                      </div>
                    </div>

                    <h2 className="text-xs sm:text-sm font-bold text-white line-clamp-1">
                      {skill.name}
                    </h2>
                    <div className="text-[10px] sm:text-[11px] font-mono text-[#94A3B8] truncate mb-1.5">
                      {skill.slug}
                    </div>
                    <p className="text-[11px] sm:text-xs text-[#94A3B8] line-clamp-3 leading-relaxed">
                      {skill.description || 'Instruksi skill agent siap pakai.'}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-white/8 flex items-center justify-between gap-1 flex-wrap">
                    <div className="flex flex-wrap gap-1">
                      {(skill.categories ?? []).slice(0, 2).map((cat) => (
                        <span
                          key={cat}
                          className="rounded-md bg-[#0A1128] px-2 py-0.5 text-[10px] text-[#CBD5E1]"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                    {skill.supplementary_files?.length > 0 && (
                      <span className="text-[10px] text-[#FDBA74]">
                        +{skill.supplementary_files.length} ref
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Modal Detail Skill (Bottom-sheet di mobile) */}
      <Modal
        open={Boolean(detailSkill)}
        onClose={() => setDetailSkill(null)}
        title={detailSkill?.name}
        subtitle={detailSkill ? `${detailSkill.slug} • ${detailSkill.file_path}` : undefined}
        maxWidthClass="sm:max-w-3xl"
      >
        {detailSkill && (
          <div className="space-y-5">
            {detailSkill.supplementary_files?.length > 0 && (
              <div className="rounded-xl bg-[#0A1128] border border-white/8 p-3.5">
                <div className="text-xs font-semibold text-white mb-2">
                  File Pendukung (Lazy-Load On-Demand)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detailSkill.supplementary_files.map((file) => (
                    <div
                      key={file.path}
                      className="rounded-lg bg-[#111933] border border-white/6 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#FDBA74] truncate">
                          {file.title}
                        </div>
                        <div className="text-[10px] font-mono text-[#94A3B8] truncate">
                          {file.path}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[#64748B] shrink-0">
                        {formatBytes(file.size_bytes)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="prose-agent text-xs sm:text-sm rounded-xl bg-[#0A1128] border border-white/8 p-4 max-h-[50vh] overflow-y-auto">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {detailSkill.content_md}
              </ReactMarkdown>
            </div>
          </div>
        )}
      </Modal>

      {/* Bottom-Sheet Filter Mobile */}
      <Modal
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter Kategori Skill"
      >
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setFilterSheetOpen(false);
            }}
            className={cn(
              'rounded-xl px-3 py-3 text-xs font-semibold border text-left cursor-pointer',
              selectedCategory === 'all'
                ? 'bg-[#F95E1B]/15 border-[#F95E1B] text-white'
                : 'bg-[#0A1128] border-white/10 text-[#CBD5E1]'
            )}
          >
            Semua ({skills.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setFilterSheetOpen(false);
              }}
              className={cn(
                'rounded-xl px-3 py-3 text-xs font-semibold border text-left cursor-pointer',
                selectedCategory === cat
                  ? 'bg-[#F95E1B]/15 border-[#F95E1B] text-white'
                  : 'bg-[#0A1128] border-white/10 text-[#CBD5E1]'
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </Modal>

      {/* Modal Tambah Skill Manual (untuk Vercel / Cloud) */}
      <Modal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        title="Tambah SKILL.md Manual"
        subtitle="Gunakan fitur ini untuk menambahkan skill secara manual saat deploy di cloud."
        maxWidthClass="sm:max-w-xl"
      >
        <form onSubmit={handleAddManual} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                Slug Skill
              </label>
              <input
                type="text"
                required
                value={manualSlug}
                onChange={(e) => setManualSlug(e.target.value)}
                placeholder="misal: nextjs-security-audit"
                className="w-full rounded-xl bg-[#0A1128] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                Kategori
              </label>
              <input
                type="text"
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value)}
                placeholder="web / app / ai-media"
                className="w-full rounded-xl bg-[#0A1128] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              Isi SKILL.md (termasuk YAML frontmatter opsional)
            </label>
            <textarea
              required
              rows={10}
              value={manualContent}
              onChange={(e) => setManualContent(e.target.value)}
              placeholder={`---\nname: Nama Skill\ndescription: Ringkasan kapan skill ini dipakai\n---\n\n# Panduan Eksekusi\n...`}
              className="w-full rounded-xl bg-[#0A1128] border border-white/10 p-3 font-mono text-xs text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setManualModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" size="sm" disabled={savingManual}>
              {savingManual && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Simpan Skill
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
