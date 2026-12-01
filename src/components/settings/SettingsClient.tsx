'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Cpu,
  FolderSync,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Navbar, type NavbarUser } from '@/components/layout/Navbar';
import { WorkspaceSidebar } from '@/components/layout/WorkspaceSidebar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { cn, formatRelativeTimeID } from '@/lib/utils';
import type { AIProvider, Project } from '@/types/database';

interface SettingsClientProps {
  user: NavbarUser;
  initialProjects: Project[];
  stats: { totalProjects: number; totalPrd: number; totalSkills: number };
}

const GEMINI_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Ringan & Cepat — Tugas Sederhana)' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (Seimbang)' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (Kuat — 6 Artefak & Analisis Berat)' },
];

const OPENAI_MODELS = [
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini (Ringan — Butuh API Key Berkredit)' },
  { id: 'gpt-4o', label: 'GPT-4o (Tugas Berat — Butuh API Key Berkredit)' },
];

export function SettingsClient({
  user,
  initialProjects,
  stats,
}: SettingsClientProps) {
  const { showToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [projects, setProjects] = React.useState(initialProjects);

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [syncingWatcher, setSyncingWatcher] = React.useState(false);

  const [aiProvider, setAiProvider] = React.useState<AIProvider>('gemini');
  const [defaultModel, setDefaultModel] = React.useState('gemini-3.6-flash');
  const [openaiBaseUrl, setOpenaiBaseUrl] = React.useState('');

  const [geminiKeyInput, setGeminiKeyInput] = React.useState('');
  const [openaiKeyInput, setOpenaiKeyInput] = React.useState('');
  const [githubTokenInput, setGithubTokenInput] = React.useState('');

  const [statusFlags, setStatusFlags] = React.useState({
    hasGeminiKey: false,
    geminiKeyMasked: '',
    hasServerGeminiFallback: false,
    hasOpenaiKey: false,
    openaiKeyMasked: '',
    hasServerOpenaiFallback: false,
    hasGithubToken: false,
    githubTokenMasked: '',
  });

  const [watcherInfo, setWatcherInfo] = React.useState({
    agentsRootPath: 'C:/Users/USER/.agents',
    syncedSkillsCount: 0,
    lastSyncedAt: null as string | null,
  });

  const loadSettings = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (res.ok && data.settings) {
        setAiProvider(data.settings.ai_provider);
        setDefaultModel(data.settings.default_model);
        setOpenaiBaseUrl(data.settings.openai_base_url || '');
        setStatusFlags({
          hasGeminiKey: Boolean(data.settings.hasGeminiKey),
          geminiKeyMasked: data.settings.geminiKeyMasked || '',
          hasServerGeminiFallback: Boolean(data.settings.hasServerGeminiFallback),
          hasOpenaiKey: Boolean(data.settings.hasOpenaiKey),
          openaiKeyMasked: data.settings.openaiKeyMasked || '',
          hasServerOpenaiFallback: Boolean(data.settings.hasServerOpenaiFallback),
          hasGithubToken: Boolean(data.settings.hasGithubToken),
          githubTokenMasked: data.settings.githubTokenMasked || '',
        });
      }
      if (res.ok && data.watcher) {
        setWatcherInfo(data.watcher);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  function handleProviderSwitch(provider: AIProvider) {
    setAiProvider(provider);
    if (provider === 'gemini' && !defaultModel.startsWith('gemini-3')) {
      setDefaultModel('gemini-3.6-flash');
    } else if (provider === 'openai' && defaultModel.startsWith('gemini-')) {
      setDefaultModel('gpt-4o-mini');
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ai_provider: aiProvider,
          default_model: defaultModel,
          openai_base_url: openaiBaseUrl,
          ...(geminiKeyInput.trim() ? { gemini_api_key: geminiKeyInput.trim() } : {}),
          ...(openaiKeyInput.trim() ? { openai_api_key: openaiKeyInput.trim() } : {}),
          ...(githubTokenInput.trim() ? { github_token: githubTokenInput.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan');
      setGeminiKeyInput('');
      setOpenaiKeyInput('');
      setGithubTokenInput('');
      await loadSettings();
      showToast('Pengaturan & API key terenkripsi disimpan', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan',
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  async function clearSecret(field: 'clear_gemini_key' | 'clear_openai_key' | 'clear_github_token') {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ai_provider: aiProvider,
        default_model: defaultModel,
        [field]: true,
      }),
    });
    if (res.ok) {
      await loadSettings();
      showToast('Key pengguna dihapus', 'info');
    }
  }

  async function handleTriggerSync() {
    setSyncingWatcher(true);
    try {
      const res = await fetch('/api/skills/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'rescan_local' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal sync');
      await loadSettings();
      showToast(
        `Sync berhasil (${data.totalActiveLocal} skill aktif)`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyinkronkan .agents',
        'error'
      );
    } finally {
      setSyncingWatcher(false);
    }
  }

  const modelChoices = aiProvider === 'gemini' ? GEMINI_MODELS : OPENAI_MODELS;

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
          showSidebarToggle
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          stats={stats}
        />

        <main className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-8 space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Pengaturan AI, API Key &amp; Local Watcher
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#94A3B8]">
              Seluruh API key dienkripsi AES-256-GCM di server dan tidak pernah
              terekspos ke browser.
            </p>
          </div>

          {/* Kartu Status Local Watcher */}
          <section className="rounded-2xl bg-[#111933] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FolderSync className="h-4 w-4 text-[#F95E1B]" />
                <span className="text-sm font-bold text-white">
                  Local Watcher (.agents)
                </span>
                <Badge variant="success">
                  {watcherInfo.syncedSkillsCount} Skill Aktif
                </Badge>
              </div>
              <p className="text-xs font-mono text-[#94A3B8]">
                Path: {watcherInfo.agentsRootPath}
              </p>
              <p className="text-xs text-[#94A3B8]">
                Sync terakhir:{' '}
                {watcherInfo.lastSyncedAt
                  ? formatRelativeTimeID(watcherInfo.lastSyncedAt)
                  : 'Belum ada data sync'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link href="/skills">
                <Button variant="secondary" size="sm">
                  Lihat Skills
                </Button>
              </Link>
              <Button
                size="sm"
                onClick={handleTriggerSync}
                disabled={syncingWatcher}
              >
                {syncingWatcher ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Sync Sekarang
              </Button>
            </div>
          </section>

          {loading ? (
            <div className="rounded-2xl bg-[#111933] border border-white/10 p-8 text-center text-xs text-[#94A3B8]">
              Memuat pengaturan akun...
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-6">
              {/* Pilihan Provider & Model */}
              <section className="rounded-2xl bg-[#111933] border border-white/10 p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Cpu className="h-4 w-4 text-[#F95E1B]" />
                  Provider AI Default
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleProviderSwitch('gemini')}
                    className={cn(
                      'rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                      aiProvider === 'gemini'
                        ? 'bg-[#F95E1B]/12 border-[#F95E1B]'
                        : 'bg-[#0A1128] border-white/10 hover:border-white/25'
                    )}
                  >
                    <div className="text-xs sm:text-sm font-bold text-white">
                      Google Gemini
                    </div>
                    <div className="mt-1 text-[11px] text-[#94A3B8]">
                      gemini-2.5-flash &amp; gemini-2.5-pro
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleProviderSwitch('openai')}
                    className={cn(
                      'rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                      aiProvider === 'openai'
                        ? 'bg-[#F95E1B]/12 border-[#F95E1B]'
                        : 'bg-[#0A1128] border-white/10 hover:border-white/25'
                    )}
                  >
                    <div className="text-xs sm:text-sm font-bold text-white">
                      OpenAI Langsung
                    </div>
                    <div className="mt-1 text-[11px] text-[#94A3B8]">
                      gpt-4o-mini, gpt-4o, o3-mini (+ custom base URL)
                    </div>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Model Default
                  </label>
                  <select
                    value={defaultModel}
                    onChange={(e) => setDefaultModel(e.target.value)}
                    className="w-full rounded-xl bg-[#0A1128] border border-white/12 px-3.5 py-2.5 text-sm text-white focus:border-[#F95E1B] focus:outline-none"
                  >
                    {modelChoices.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </section>

              {/* API Keys Terenkripsi */}
              <section className="rounded-2xl bg-[#111933] border border-white/10 p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <KeyRound className="h-4 w-4 text-[#F95E1B]" />
                    API Keys &amp; Token (AES-256-GCM)
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Terenkripsi Server
                  </span>
                </div>

                {/* Gemini Key */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#CBD5E1]">
                      GEMINI_API_KEY
                    </label>
                    <div className="flex items-center gap-2">
                      {statusFlags.hasGeminiKey ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-mono">
                            <CheckCircle2 className="h-3 w-3" />
                            {statusFlags.geminiKeyMasked}
                          </span>
                          <button
                            type="button"
                            onClick={() => clearSecret('clear_gemini_key')}
                            className="text-red-300 hover:text-red-200 cursor-pointer"
                            title="Hapus Gemini key pribadi"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : statusFlags.hasServerGeminiFallback ? (
                        <span className="text-[11px] text-[#94A3B8]">
                          Menggunakan fallback server (.env.local)
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <input
                    type="password"
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    placeholder="Isi untuk mengganti atau menambah Gemini API key..."
                    className="w-full rounded-xl bg-[#0A1128] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
                  />
                </div>

                {/* OpenAI Key + Custom Base URL */}
                <div className="space-y-3 pt-2 border-t border-white/8">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#CBD5E1]">
                        OPENAI_API_KEY
                      </label>
                      <div className="flex items-center gap-2">
                        {statusFlags.hasOpenaiKey ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-mono">
                              <CheckCircle2 className="h-3 w-3" />
                              {statusFlags.openaiKeyMasked}
                            </span>
                            <button
                              type="button"
                              onClick={() => clearSecret('clear_openai_key')}
                              className="text-red-300 hover:text-red-200 cursor-pointer"
                              title="Hapus OpenAI key pribadi"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : statusFlags.hasServerOpenaiFallback ? (
                          <span className="text-[11px] text-[#94A3B8]">
                            Menggunakan fallback server (.env.local)
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <input
                      type="password"
                      value={openaiKeyInput}
                      onChange={(e) => setOpenaiKeyInput(e.target.value)}
                      placeholder="sk-..."
                      className="w-full rounded-xl bg-[#0A1128] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                      Custom Base URL OpenAI-Compatible (Opsional)
                    </label>
                    <input
                      type="url"
                      value={openaiBaseUrl}
                      onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                      placeholder="https://api.openai.com/v1"
                      className="w-full rounded-xl bg-[#0A1128] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
                    />
                  </div>
                </div>

                {/* GitHub Token */}
                <div className="space-y-1.5 pt-2 border-t border-white/8">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#CBD5E1]">
                      GITHUB_TOKEN (Opsional untuk Repo Privat di /sync)
                    </label>
                    {statusFlags.hasGithubToken && (
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-mono">
                          <CheckCircle2 className="h-3 w-3" />
                          {statusFlags.githubTokenMasked}
                        </span>
                        <button
                          type="button"
                          onClick={() => clearSecret('clear_github_token')}
                          className="text-red-300 hover:text-red-200 cursor-pointer"
                          title="Hapus GitHub token"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    type="password"
                    value={githubTokenInput}
                    onChange={(e) => setGithubTokenInput(e.target.value)}
                    placeholder="ghp_... atau github_pat_..."
                    className="w-full rounded-xl bg-[#0A1128] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
                  />
                </div>
              </section>

              <div className="flex justify-end">
                <Button type="submit" size="lg" disabled={saving}>
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Simpan Pengaturan
                </Button>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
