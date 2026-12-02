'use client';

import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Archive,
  Check,
  CheckSquare,
  Copy,
  Database,
  Download,
  FileText,
  GitBranch,
  Loader2,
  Palette,
  Pencil,
  RefreshCw,
  Save,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { MermaidDiagram } from '@/components/artifacts/MermaidDiagram';
import { CodeBlock } from '@/components/artifacts/CodeBlock';
import { InteractiveTaskList } from '@/components/artifacts/InteractiveTaskList';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import type { ArtifactType, ProjectArtifact, TaskItem } from '@/types/database';

const TABS: {
  type: ArtifactType;
  label: string;
  fileName: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  accentColor: string;
}[] = [
  { type: 'prd', label: 'PRD', fileName: '01-PRD.md', icon: FileText, accentColor: 'var(--accent)' },
  {
    type: 'db_schema',
    label: 'Schema DB',
    fileName: '02-SCHEMA-DB.md',
    icon: Database,
    accentColor: 'var(--accent-2)',
  },
  {
    type: 'logic_flow',
    label: 'Alur Logic',
    fileName: '03-ALUR-LOGIC.md',
    icon: GitBranch,
    accentColor: 'var(--accent-3)',
  },
  {
    type: 'ui_design',
    label: 'Desain UI',
    fileName: '04-DESAIN-UI.md',
    icon: Palette,
    accentColor: 'var(--accent)',
  },
  {
    type: 'tasks',
    label: 'Daftar Task',
    fileName: '05-DAFTAR-TASK.md',
    icon: CheckSquare,
    accentColor: 'var(--accent-2)',
  },
  {
    type: 'master_prompt',
    label: 'Master Prompt Induk',
    fileName: '06-MASTER-PROMPT-INDUK.md',
    icon: Terminal,
    accentColor: 'var(--accent-3)',
  },
];

interface ArtifactWorkspaceProps {
  projectId: string;
  projectTitle: string;
  artifacts: ProjectArtifact[];
  generating: boolean;
  generatingStage?: string;
  onArtifactsChange: (artifacts: ProjectArtifact[]) => void;
  onGenerateAll: () => Promise<void>;
  onRegenerateOne: (type: ArtifactType) => Promise<void>;
}

export function ArtifactWorkspace({
  projectId,
  artifacts,
  generating,
  generatingStage,
  onArtifactsChange,
  onGenerateAll,
  onRegenerateOne,
}: ArtifactWorkspaceProps) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = React.useState<ArtifactType>('prd');
  const [editing, setEditing] = React.useState(false);
  const [draftMd, setDraftMd] = React.useState('');
  const [savingEdit, setSavingEdit] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const currentTabMeta = TABS.find((t) => t.type === activeTab) ?? TABS[0];
  const currentArtifact = artifacts.find((a) => a.type === activeTab);

  React.useEffect(() => {
    setEditing(false);
    setDraftMd(currentArtifact?.content_md || '');
  }, [activeTab, currentArtifact?.content_md]);

  async function handleCopy() {
    if (!currentArtifact?.content_md) return;
    await navigator.clipboard.writeText(currentArtifact.content_md);
    setCopied(true);
    showToast(`${currentTabMeta.label} disalin ke clipboard`, 'success');
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadMd() {
    if (!currentArtifact?.content_md) return;
    const blob = new Blob([currentArtifact.content_md], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentTabMeta.fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveManualEdit() {
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/artifacts`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: activeTab,
          content_md: draftMd,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan perubahan');
      const updated = data.artifact as ProjectArtifact;
      const next = artifacts.some((a) => a.type === updated.type)
        ? artifacts.map((a) => (a.type === updated.type ? updated : a))
        : [...artifacts, updated];
      onArtifactsChange(next);
      setEditing(false);
      showToast('Perubahan disimpan ke database', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan edit',
        'error'
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSaveTasks(nextTasks: TaskItem[]) {
    try {
      const res = await fetch(`/api/projects/${projectId}/artifacts`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'tasks',
          structured_data: { tasks: nextTasks },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan task');
      const updated = data.artifact as ProjectArtifact;
      const next = artifacts.map((a) =>
        a.type === 'tasks' ? updated : a
      );
      onArtifactsChange(next);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memperbarui daftar task',
        'error'
      );
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#0B122B]">
      {/* Bar Tab + Aksi Global Export ZIP */}
      <div className="border-b border-white/8 bg-[#0D142B] px-3 sm:px-5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const hasContent = artifacts.some((a) => a.type === tab.type);
            const active = activeTab === tab.type;
            return (
              <button
                key={tab.type}
                type="button"
                onClick={() => setActiveTab(tab.type)}
                style={active ? { borderColor: tab.accentColor } : undefined}
                className={cn(
                  'relative z-10 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border',
                  active
                    ? 'text-white btn-on-accent'
                    : hasContent
                    ? 'bg-[var(--surface-1)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="artifact-active-tab"
                    transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                    style={{ backgroundColor: tab.accentColor }}
                    className="absolute inset-0 rounded-xl -z-10"
                  />
                )}
                <Icon
                  className="h-3.5 w-3.5"
                  style={!active ? { color: tab.accentColor } : undefined}
                />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={`/api/projects/${projectId}/export`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent-2)]/35 bg-[var(--accent-2-soft)] hover:opacity-90 px-3 py-1.5 text-xs font-medium text-[var(--accent-2-text)] transition-opacity"
          >
            <Archive className="h-3.5 w-3.5 text-[var(--accent-2)]" />
            Export All (.zip)
          </a>
        </div>
      </div>

      {/* Progress Banner saat generating */}
      {generating && (
        <div className="border-b border-[#F95E1B]/30 bg-[#F95E1B]/10 px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#FDBA74]">
          <Loader2 className="h-4 w-4 animate-spin text-[#F95E1B] shrink-0" />
          <span>{generatingStage || 'Menyusun artefak proyek...'}</span>
        </div>
      )}

      {/* Toolbar Per Tab */}
      {currentArtifact && (
        <div className="border-b border-white/8 bg-[#111933]/70 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <span className="font-semibold text-white">
              {currentTabMeta.label}
            </span>
            <span>&middot;</span>
            <span className="font-mono">v{currentArtifact.version}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="h-7 px-2.5 text-[11px]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Copy
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDownloadMd}
              className="h-7 px-2.5 text-[11px]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .md
            </Button>
            {!editing ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditing(true)}
                className="h-7 px-2.5 text-[11px]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Manual
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  onClick={handleSaveManualEdit}
                  disabled={savingEdit}
                  className="h-7 px-2.5 text-[11px]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setEditing(false);
                    setDraftMd(currentArtifact.content_md);
                  }}
                  className="h-7 px-2 text-[11px]"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            <Button
              variant="secondary"
              size="sm"
              disabled={generating}
              onClick={() => onRegenerateOne(activeTab)}
              className="h-7 px-2.5 text-[11px]"
            >
              <RefreshCw
                className={cn('h-3 w-3', generating && 'animate-spin')}
              />
              Regenerate tab ini
            </Button>
          </div>
        </div>
      )}

      {/* Konten Tab */}
      <div data-lenis-prevent className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="mx-auto max-w-4xl"
          >
          {!currentArtifact ? (
            <div className="rounded-2xl bg-[var(--surface-1)] border border-[var(--border-subtle)] p-8 text-center space-y-4 shadow-xl">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent-3)]/35 bg-[var(--accent-3-soft)]">
                <Sparkles className="h-6 w-6 text-[var(--accent-3)]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {currentTabMeta.label} belum disusun
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
                  Klik tombol di bawah untuk menyusun seluruh 6 artefak atau
                  khusus tab ini menggunakan AI.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  size="sm"
                  disabled={generating}
                  onClick={onGenerateAll}
                  className="rounded-full"
                >
                  {generating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Generate 6 Artefak Lengkap
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={generating}
                  onClick={() => onRegenerateOne(activeTab)}
                  className="rounded-full border-[var(--accent-2)]/40 bg-[var(--accent-2-soft)] text-[var(--accent-2-text)] hover:opacity-90"
                >
                  Buat {currentTabMeta.label} Saja
                </Button>
              </div>
            </div>
          ) : editing ? (
            <textarea
              value={draftMd}
              onChange={(e) => setDraftMd(e.target.value)}
              rows={24}
              className="w-full rounded-2xl bg-[#0A1128] border border-white/15 p-4 font-mono text-xs sm:text-sm text-[#F8FAFC] focus:border-[#F95E1B] focus:outline-none leading-relaxed"
            />
          ) : activeTab === 'tasks' &&
            Array.isArray(currentArtifact.structured_data?.tasks) &&
            currentArtifact.structured_data.tasks.length > 0 ? (
            <InteractiveTaskList
              tasks={currentArtifact.structured_data.tasks}
              onSaveTasks={handleSaveTasks}
            />
          ) : (
            <div className="prose-agent">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ className, children }) {
                    const match = /language-(\w+)/.exec(className || '');
                    const rawCode = String(children).replace(/\n$/, '');
                    if (match) {
                      const lang = match[1].toLowerCase();
                      if (lang === 'mermaid') {
                        return <MermaidDiagram chart={rawCode} />;
                      }
                      return <CodeBlock code={rawCode} language={lang} />;
                    }
                    return <code className={className}>{children}</code>;
                  },
                }}
              >
                {currentArtifact.content_md}
              </ReactMarkdown>
            </div>
          )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
