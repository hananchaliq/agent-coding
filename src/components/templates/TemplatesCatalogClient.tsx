'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronRight,
  Filter,
  Search,
  Users,
} from 'lucide-react';
import { Navbar, type NavbarUser } from '@/components/layout/Navbar';
import { WorkspaceSidebar } from '@/components/layout/WorkspaceSidebar';
import { getTemplateIcon } from '@/components/templates/TemplatePickerModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import type { Project, TemplateItem } from '@/types/database';

interface TemplatesCatalogClientProps {
  user: NavbarUser | null;
  initialProjects: Project[];
  templates: TemplateItem[];
  stats: { totalProjects: number; totalPrd: number; totalSkills: number };
}

const CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'fullstack', label: 'Fullstack Web' },
  { id: 'saas', label: 'SaaS' },
  { id: 'mobile', label: 'Mobile App' },
  { id: 'ai', label: 'AI Agent' },
  { id: 'ecommerce', label: 'UMKM & Toko' },
];

function matchCategory(tpl: TemplateItem, cat: string): boolean {
  if (cat === 'all') return true;
  const hay = `${tpl.slug} ${tpl.name} ${tpl.description} ${tpl.tech_stack.join(' ')}`.toLowerCase();
  if (cat === 'fullstack') return hay.includes('next.js') || hay.includes('tanstack');
  if (cat === 'saas') return hay.includes('saas');
  if (cat === 'mobile') return hay.includes('mobile') || hay.includes('flutter') || hay.includes('expo');
  if (cat === 'ai') return hay.includes('ai') || hay.includes('gemini') || hay.includes('openai');
  if (cat === 'ecommerce') return hay.includes('umkm') || hay.includes('commerce');
  return true;
}

export function TemplatesCatalogClient({
  user,
  initialProjects,
  templates,
  stats,
}: TemplatesCatalogClientProps) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [projects, setProjects] = React.useState(initialProjects);
  const [category, setCategory] = React.useState('all');
  const [query, setQuery] = React.useState('');
  const [filterSheetOpen, setFilterSheetOpen] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (!matchCategory(tpl, category)) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.suitable_for.toLowerCase().includes(q) ||
        tpl.tech_stack.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [templates, category, query]);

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
          stats={stats}
        />

        <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-10">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              Template
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#94A3B8]">
              Mulai dengan kode, PRD, dan roadmap yang sudah tersedia. Hemat
              token AI dan fokus mengembangkan fitur yang kamu butuhkan.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari template atau tech stack..."
                className="w-full rounded-xl bg-[#111933] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
              />
            </div>

            <div className="flex sm:hidden">
              <Button
                variant="secondary"
                className="w-full justify-center"
                onClick={() => setFilterSheetOpen(true)}
              >
                <Filter className="h-4 w-4 text-[#F95E1B]" />
                Kategori:{' '}
                {CATEGORIES.find((c) => c.id === category)?.label || 'Semua'}
              </Button>
            </div>

            <div className="hidden sm:flex flex-wrap items-center gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer border',
                    category === cat.id
                      ? 'bg-[#F95E1B] border-[#F95E1B] text-white'
                      : 'bg-[#111933] border-white/10 text-[#94A3B8] hover:text-white'
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {filtered.map((tpl) => {
              const Icon = getTemplateIcon(tpl.slug);
              return (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-2xl bg-[#111933] border border-white/10 hover:border-white/20 p-3.5 sm:p-5 transition-all"
                >
                  <div>
                    <div className="relative mb-3.5 h-24 sm:h-32 rounded-xl bg-[#0A1128] border border-white/6 flex items-center justify-center overflow-hidden">
                      <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#151E3D]/90 border border-white/10 px-2 py-0.5 text-[10px] sm:text-xs text-[#CBD5E1]">
                        <Users className="h-3 w-3 text-[#94A3B8]" />
                        {tpl.usage_count}
                      </span>
                      <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[#151E3D] border border-white/10 shadow-lg">
                        <Icon className="h-6 w-6 sm:h-7 sm:w-7 text-[#F95E1B]" />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1 mb-2.5">
                      {(tpl.tech_stack || []).slice(0, 3).map((tech) => (
                        <span
                          key={tech}
                          className="rounded-full bg-[#151E3D] border border-white/8 px-2 py-0.5 text-[10px] sm:text-[11px] text-[#CBD5E1]"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>

                    <h2 className="text-sm sm:text-base font-bold text-white line-clamp-1">
                      {tpl.name}
                    </h2>
                    <p className="mt-1 text-[11px] sm:text-xs text-[#94A3B8] line-clamp-2">
                      {tpl.description}
                    </p>

                    <p className="mt-2.5 hidden sm:block text-[11px] text-[#94A3B8]">
                      <span className="font-semibold text-[#CBD5E1]">
                        Cocok untuk:
                      </span>{' '}
                      {tpl.suitable_for}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/8 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="success">Gratis</Badge>
                      <Button
                        size="sm"
                        className="rounded-full px-3 text-[11px] sm:text-xs"
                        onClick={() => router.push(`/?template=${tpl.slug}`)}
                      >
                        Pakai template
                      </Button>
                    </div>

                    <Link
                      href={`/templates/${tpl.slug}`}
                      className="flex items-center justify-center gap-1 w-full rounded-xl border border-white/10 bg-[#0D142B] hover:bg-[#151E3D] py-2 text-[11px] sm:text-xs font-medium text-[#CBD5E1] transition-colors"
                    >
                      Lihat detail
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>

      <Modal
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter Kategori Template"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setCategory(cat.id);
                setFilterSheetOpen(false);
              }}
              className={cn(
                'rounded-xl px-3 py-3 text-xs font-semibold border text-left transition-colors cursor-pointer',
                category === cat.id
                  ? 'bg-[#F95E1B]/15 border-[#F95E1B] text-white'
                  : 'bg-[#0A1128] border-white/10 text-[#CBD5E1]'
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
