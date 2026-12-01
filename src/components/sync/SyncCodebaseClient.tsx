'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  History,
  Loader2,
  MoreHorizontal,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { Navbar, type NavbarUser } from '@/components/layout/Navbar';
import { WorkspaceSidebar } from '@/components/layout/WorkspaceSidebar';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import type { Project, ProjectMode } from '@/types/database';

interface SyncCodebaseClientProps {
  user: NavbarUser;
  initialProjects: Project[];
  stats: { totalProjects: number; totalPrd: number; totalSkills: number };
}

interface CodingAgentOption {
  id: string;
  name: string;
  renderIcon: () => React.ReactNode;
}

const CODING_AGENTS: CodingAgentOption[] = [
  {
    id: 'claude',
    name: 'Claude Code',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-orange-400" fill="currentColor">
        <path d="M12 2l1.8 6.2L20 6l-4.2 4.8L22 12l-6.2 1.8L20 18l-6.2-2.2L12 22l-1.8-6.2L4 18l4.2-4.2L2 12l6.2-1.8L4 6l6.2 2.2z" />
      </svg>
    ),
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-sky-400" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5l5 5M14.5 9.5l-5 5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cursor',
    name: 'Cursor',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-[var(--text-primary)]" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
        <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
      </svg>
    ),
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-indigo-400" fill="currentColor">
        <path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10z" />
      </svg>
    ),
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 4L4.5 20h3.6l3.9-8.5L15.9 20h3.6L12 4z" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-teal-400" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 8l4.5 9 4.5-6 4.5 6L21 8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M8 9l3 3-3 3M13 15h3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'cline',
    name: 'Cline / Roo',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-purple-400" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="6" y="3" width="12" height="18" rx="3" />
        <circle cx="12" cy="17" r="1" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'other',
    name: 'Lainnya',
    renderIcon: () => <MoreHorizontal className="h-5 w-5 text-[var(--text-secondary)]" />,
  },
];

export function SyncCodebaseClient({
  user,
  initialProjects,
  stats,
}: SyncCodebaseClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [projects, setProjects] = React.useState(initialProjects);

  const [mode, setMode] = React.useState<ProjectMode>('plan');
  const [activeStep, setActiveStep] = React.useState<1 | 2 | 3>(1);
  const [selectedAgent, setSelectedAgent] =
    React.useState<CodingAgentOption>(CODING_AGENTS[0]);

  const [token, setToken] = React.useState<string>('');
  const [tokenId, setTokenId] = React.useState<string>('');
  const [generatingToken, setGeneratingToken] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const [connectedProject, setConnectedProject] = React.useState<{
    id: string;
    title: string;
  } | null>(null);

  const [appOrigin, setAppOrigin] = React.useState('http://localhost:3000');
  React.useEffect(() => {
    setAppOrigin(window.location.origin);
  }, []);

  const agentPrompt = React.useMemo(() => {
    const tokenDisplay = token || 'agcd_•••••• (dibuat saat kamu menekan Salin)';
    return `Sync repo ini ke agentCoding (${selectedAgent.name}). Kode tidak di-upload: yang dikirim cuma daftar file dan ringkasan yang kamu tulis.

1. Pindai struktur workspace proyek saat ini (package.json, schema DB, folder src/ atau app/), abaikan node_modules, .git, dan .env.
2. Buat ringkasan singkat tiap file penting (jangan kutip isi kode atau secret).
3. Kirim payload JSON ke:
POST ${appOrigin}/api/sync/agent
Header:
  Authorization: Bearer ${tokenDisplay}
  Content-Type: application/json
Body JSON:
{
  "workspaceName": "<workspace proyekmu>",
  "agentType": "${selectedAgent.id}",
  "mode": "${mode}",
  "files": [
    { "path": "package.json", "summary": "Dependensi dan script proyek" }
  ]
}

4. Laporkan jumlah file dan warning, lalu selesai. Jalankan berurutan tanpa menunggu user.`;
  }, [appOrigin, mode, selectedAgent.id, selectedAgent.name, token]);

  async function ensureToken(): Promise<string | null> {
    if (token) return token;
    setGeneratingToken(true);
    try {
      const res = await fetch('/api/sync/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentType: selectedAgent.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat token sync');
      setToken(data.token);
      setTokenId(data.tokenId);
      return data.token as string;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membuat token sync',
        'error'
      );
      return null;
    } finally {
      setGeneratingToken(false);
    }
  }

  async function handleSelectAgent(agent: CodingAgentOption) {
    setSelectedAgent(agent);
    setActiveStep(2);
    await ensureToken();
  }

  async function handleCopyPrompt() {
    const activeTok = (await ensureToken()) || token;
    if (!activeTok) return;
    const textToCopy = agentPrompt.replace(
      'agcd_•••••• (dibuat saat kamu menekan Salin)',
      activeTok
    );
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    showToast('Prompt sync disalin. Tempelkan ke coding agent kamu.', 'success');
    setActiveStep(3);
    setTimeout(() => setCopied(false), 2000);
  }

  React.useEffect(() => {
    if (activeStep !== 3 || !tokenId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/sync/status?tokenId=${tokenId}`);
        const data = await res.json();
        if (data.connected && data.latestSyncProject) {
          setConnectedProject(data.latestSyncProject);
        }
      } catch {
        // Abaikan error polling sementara
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [activeStep, tokenId]);

  return (
    <div className="min-h-screen flex bg-[var(--bg-main)] text-[var(--text-primary)] bg-architect-grid">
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
          showSidebarToggle
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          stats={stats}
        />

        <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-10">
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
                Sync Codebase via Coding Agent
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Hubungkan workspace lokal Anda tanpa mengunggah kode sumber. Hanya ringkasan arsitektur yang dikirim.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSidebarOpen(true)}
            >
              <History className="h-4 w-4" />
              Lihat riwayat
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Kolom Kiri: Pilih Agent + Salin Prompt */}
            <div className="lg:col-span-7 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-1)] p-5 sm:p-6 shadow-xl space-y-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  1. Pilih Coding Agent &amp; Mode
                </span>

                <div className="relative inline-flex rounded-xl bg-[var(--surface-2)] p-1 border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setMode('plan')}
                    className={cn(
                      'relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer',
                      mode === 'plan' ? 'text-white' : 'text-[var(--text-secondary)]'
                    )}
                  >
                    {mode === 'plan' && (
                      <motion.span
                        layoutId="sync-mode-pill"
                        transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                        className="absolute inset-0 rounded-lg bg-[var(--accent)] -z-10"
                      />
                    )}
                    <FileText className="h-3.5 w-3.5" />
                    Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('design')}
                    className={cn(
                      'relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer',
                      mode === 'design' ? 'text-white' : 'text-[var(--text-secondary)]'
                    )}
                  >
                    {mode === 'design' && (
                      <motion.span
                        layoutId="sync-mode-pill"
                        transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }}
                        className="absolute inset-0 rounded-lg bg-[var(--accent)] -z-10"
                      />
                    )}
                    <Palette className="h-3.5 w-3.5" />
                    Desain
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {CODING_AGENTS.map((agent) => {
                  const isSelected = selectedAgent.id === agent.id;
                  return (
                    <motion.button
                      key={agent.id}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => handleSelectAgent(agent)}
                      className={cn(
                        'flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-[var(--surface-2)] border-[var(--accent)]'
                          : 'bg-[var(--bg-main)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      )}
                    >
                      {agent.renderIcon()}
                      <span className="text-[11px] font-medium text-[var(--text-primary)] truncate max-w-full">
                        {agent.name}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    2. Prompt Koneksi ({selectedAgent.name})
                  </span>
                  <Button
                    size="sm"
                    onClick={handleCopyPrompt}
                    disabled={generatingToken}
                    className="rounded-full px-4"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Tersalin' : 'Salin Prompt'}
                  </Button>
                </div>

                <pre className="overflow-x-auto rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] p-4 text-[11px] font-mono text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                  {agentPrompt}
                </pre>
              </div>
            </div>

            {/* Kolom Kanan: Status Koneksi & Privasi */}
            <aside className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-5 space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  3. Status Koneksi Real-Time
                </div>

                <AnimatePresence mode="wait">
                  {connectedProject ? (
                    <motion.div
                      key="connected"
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                        <div>
                          <div className="text-sm font-bold text-[var(--text-primary)]">
                            {connectedProject.title} tersambung
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            Ringkasan file sudah masuk ke workspace.
                          </div>
                        </div>
                      </div>
                      <Button
                        className="w-full justify-center"
                        onClick={() => router.push(`/project/${connectedProject.id}`)}
                      >
                        Buka Proyek
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="waiting"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] p-4 flex items-start gap-3 text-xs text-[var(--text-secondary)]"
                    >
                      <Loader2
                        className={cn(
                          'h-4 w-4 shrink-0 mt-0.5 text-[var(--accent)]',
                          activeStep === 3 && 'animate-spin'
                        )}
                      />
                      <span>
                        {activeStep === 3
                          ? `Menunggu ${selectedAgent.name} mengirim ringkasan file...`
                          : 'Pilih agent dan klik Salin Prompt, lalu tempelkan ke terminal coding agent Anda.'}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                  <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
                  Privasi Codebase Terjaga
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Token sync di-hash SHA-256 di database. Coding agent hanya mengirim daftar path file dan ringkasan arsitektur tanpa isi kode rahasia atau file `.env`.
                </p>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
