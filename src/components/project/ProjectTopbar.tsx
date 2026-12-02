'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  Check,
  FileCode2,
  Layers,
  Menu,
  MessageSquare,
  Moon,
  Palette,
  Pencil,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { THEME_OPTIONS, useTheme } from '@/components/providers/ThemeProvider';
import { cn } from '@/lib/utils';
import type { Project, TemplateItem } from '@/types/database';

interface ProjectTopbarProps {
  project: Project;
  template: TemplateItem | null;
  activeSkillsCount: number;
  activeView: 'chat' | 'artifacts';
  artifactsCount: number;
  onToggleSidebar: () => void;
  onRenameProject: (title: string) => Promise<void>;
  onDetachTemplate: () => Promise<void>;
  onOpenSkillSelector: () => void;
  onSwitchView: (view: 'chat' | 'artifacts') => void;
}

export function ProjectTopbar({
  project,
  template,
  activeSkillsCount,
  activeView,
  artifactsCount,
  onToggleSidebar,
  onRenameProject,
  onDetachTemplate,
  onOpenSkillSelector,
  onSwitchView,
}: ProjectTopbarProps) {
  const { theme, setTheme } = useTheme();
  const [editing, setEditing] = React.useState(false);
  const [titleDraft, setTitleDraft] = React.useState(project.title);
  const [themeOpen, setThemeOpen] = React.useState(false);
  const themeRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  React.useEffect(() => {
    setTitleDraft(project.title);
  }, [project.title]);

  async function submitTitle() {
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === project.title) {
      setEditing(false);
      setTitleDraft(project.title);
      return;
    }
    await onRenameProject(trimmed);
    setEditing(false);
  }

  return (
    <header className="sticky top-0 z-20 border-b border-white/8 bg-[#0A1128]/90 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5">
        {/* Kiri: Sidebar + Brand + Judul + Badge Template */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/8 hover:text-white cursor-pointer shrink-0"
            aria-label="Buka sidebar"
          >
            <Menu className="h-4 w-4" />
          </button>

          <Link href="/" className="shrink-0" title="Kembali ke beranda">
            <BrandMark size="sm" />
          </Link>

          {editing ? (
            <div className="flex items-center gap-1 min-w-0">
              <input
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitTitle();
                  if (e.key === 'Escape') {
                    setEditing(false);
                    setTitleDraft(project.title);
                  }
                }}
                className="rounded-lg bg-[#111933] border border-white/20 px-2.5 py-1 text-xs sm:text-sm text-white focus:outline-none max-w-[200px]"
              />
              <button
                type="button"
                onClick={submitTitle}
                className="p-1 text-emerald-400 hover:text-emerald-300 cursor-pointer"
                aria-label="Simpan judul"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="group flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
              title="Klik untuk ubah nama proyek"
            >
              <span className="truncate text-xs sm:text-sm font-semibold text-white max-w-[160px] sm:max-w-[260px]">
                {project.title}
              </span>
              <Pencil className="h-3 w-3 text-[#64748B] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          )}

          {template && (
            <div className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-2-soft)] border border-[var(--accent-2)]/35 px-2.5 py-1 text-[11px] text-[var(--accent-2-text)] shrink-0">
              <Layers className="h-3 w-3 text-[var(--accent-2)]" />
              <span>
                {template.name} {template.version}
              </span>
              <button
                type="button"
                onClick={onDetachTemplate}
                className="ml-1 inline-flex items-center gap-0.5 text-[var(--accent-2-text)] hover:text-[var(--text-primary)] cursor-pointer"
                title="Lepas template"
              >
                <X className="h-3 w-3" />
                <span>Lepas template</span>
              </button>
            </div>
          )}
        </div>

        {/* Kanan: Light/Dark + Tema + Skill Aktif + Switcher Obrolan / 6 Artefak */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTheme(theme === 'ivory' ? 'emerald' : 'ivory')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            aria-label={theme === 'ivory' ? 'Mode Gelap' : 'Mode Terang'}
            title={theme === 'ivory' ? 'Mode Gelap' : 'Mode Terang'}
          >
            {theme === 'ivory' ? (
              <Moon className="h-3.5 w-3.5 text-[var(--accent-4)]" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[var(--accent-3)]" />
            )}
          </button>

          <div className="relative" ref={themeRef}>
            <button
              type="button"
              onClick={() => setThemeOpen((v) => !v)}
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              title="Pilih Tema"
            >
              <Palette className="h-3.5 w-3.5 text-[var(--accent-2)]" />
            </button>
            {themeOpen && (
              <div className="absolute right-0 mt-2 w-44 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-1.5 shadow-2xl z-50">
                {THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTheme(opt.id);
                      setThemeOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs transition-colors cursor-pointer',
                      theme === opt.id
                        ? 'bg-[var(--surface-2)] font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-2)]'
                    )}
                  >
                    <span className="inline-flex items-center -space-x-1">
                      {opt.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-2.5 w-2.5 rounded-full border border-[var(--surface-1)]"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenSkillSelector}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-3)]/35 bg-[var(--accent-3-soft)] hover:border-[var(--accent-3)] px-3 py-1.5 text-xs font-medium text-[var(--accent-3-text)] transition-colors cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-3)]" />
            <span className="hidden sm:inline">Skill Aktif</span>
            <span className="rounded-full bg-[var(--accent-3)]/25 px-1.5 py-0.2 text-[10px] font-bold text-[var(--accent-3-text)]">
              {activeSkillsCount}
            </span>
          </button>

          <div className="relative inline-flex rounded-full bg-[var(--surface-1)] border border-[var(--border-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => onSwitchView('chat')}
              className={cn(
                'relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                activeView === 'chat'
                  ? 'text-white btn-on-accent'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {activeView === 'chat' && (
                <motion.span
                  layoutId="workspace-view-pill"
                  transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                  className="absolute inset-0 rounded-full bg-[var(--accent-2)] -z-10"
                />
              )}
              <MessageSquare className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Obrolan</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchView('artifacts')}
              className={cn(
                'relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                activeView === 'artifacts'
                  ? 'text-white'
                  : 'text-[#94A3B8] hover:text-white'
              )}
            >
              {activeView === 'artifacts' && (
                <motion.span
                  layoutId="workspace-view-pill"
                  transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                  className="absolute inset-0 rounded-full bg-[#F95E1B] -z-10"
                />
              )}
              <FileCode2 className="h-3.5 w-3.5" />
              <span>6 Artefak</span>
              {artifactsCount > 0 && (
                <span className="rounded-full bg-black/25 px-1.5 text-[10px]">
                  {artifactsCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Template pill di mobile */}
      {template && (
        <div className="md:hidden px-3 pb-2 flex items-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F95E1B]/12 border border-[#F95E1B]/35 px-2.5 py-0.5 text-[11px] text-[#FDBA74]">
            <Layers className="h-3 w-3 text-[#F95E1B]" />
            <span>
              {template.name} {template.version}
            </span>
            <button
              type="button"
              onClick={onDetachTemplate}
              className="ml-1 inline-flex items-center gap-0.5 hover:text-white cursor-pointer"
            >
              <X className="h-3 w-3" />
              <span>Lepas template</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
