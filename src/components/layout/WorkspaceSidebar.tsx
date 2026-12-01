'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Check,
  Code2,
  FolderKanban,
  LayoutGrid,
  LogOut,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandMark } from '@/components/ui/BrandMark';
import { useToast } from '@/components/ui/Toast';
import { cn, formatRelativeTimeID } from '@/lib/utils';
import type { Project } from '@/types/database';
import type { NavbarUser } from '@/components/layout/Navbar';

interface WorkspaceSidebarProps {
  open: boolean;
  onClose: () => void;
  user: NavbarUser | null;
  projects: Project[];
  onProjectsChange?: (projects: Project[]) => void;
}

export function WorkspaceSidebar({
  open,
  onClose,
  user,
  projects,
  onProjectsChange,
}: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();

  const [query, setQuery] = React.useState('');
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingTitle, setEditingTitle] = React.useState('');
  const [localProjects, setLocalProjects] = React.useState<Project[]>(projects);

  React.useEffect(() => {
    setLocalProjects(projects);
  }, [projects]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return localProjects;
    return localProjects.filter((p) => p.title.toLowerCase().includes(q));
  }, [localProjects, query]);

  async function saveRename(id: string) {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmed }),
      });
      if (!res.ok) throw new Error('Gagal mengubah judul');
      const next = localProjects.map((p) =>
        p.id === id ? { ...p, title: trimmed } : p
      );
      setLocalProjects(next);
      onProjectsChange?.(next);
      showToast('Judul proyek diperbarui', 'success');
    } catch {
      showToast('Gagal memperbarui judul proyek', 'error');
    } finally {
      setEditingId(null);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus');
      const next = localProjects.filter((p) => p.id !== id);
      setLocalProjects(next);
      onProjectsChange?.(next);
      showToast('Proyek dihapus', 'info');
      if (pathname === `/project/${id}`) {
        router.push('/');
      }
    } catch {
      showToast('Gagal menghapus proyek', 'error');
    }
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/');
    router.refresh();
  }

  const navItems = [
    { href: '/templates', label: 'Templates', icon: LayoutGrid },
    { href: '/skills', label: 'Agent Skills', icon: Sparkles },
    { href: '/sync', label: 'Sync Codebase', icon: Code2 },
    { href: '/settings', label: 'Pengaturan', icon: Settings },
  ];

  const sidebarContent = (
    <aside className="flex h-full w-72 flex-col bg-[#0D142B] border-r border-white/8 text-[#F8FAFC]">
      <div className="flex items-center justify-between px-4 h-14 border-b border-white/8">
        <Link href="/" className="flex items-center gap-2.5" onClick={onClose}>
          <BrandMark size="sm" />
          <span className="text-sm font-bold tracking-tight">agentCoding</span>
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/8 hover:text-white cursor-pointer"
          aria-label="Tutup sidebar"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3">
        <Link
          href="/"
          onClick={onClose}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F95E1B] hover:bg-[#EA580C] px-3.5 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          <Plus className="h-4 w-4" />
          Ide baru
        </Link>
      </div>

      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari riwayat proyek..."
            className="w-full rounded-xl bg-[#111933] border border-white/8 pl-8 pr-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#F95E1B]/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1">
        <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
          Riwayat Proyek
        </div>

        {!user ? (
          <div className="rounded-xl bg-[#111933] border border-white/8 p-3 text-xs text-[#94A3B8]">
            <p className="mb-2">Masuk untuk menyimpan dan melihat riwayat proyekmu.</p>
            <Link
              href="/login"
              className="text-[#F95E1B] font-semibold hover:underline"
            >
              Masuk sekarang
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <p className="px-2 py-4 text-xs text-[#64748B]">
            {query ? 'Proyek tidak ditemukan.' : 'Belum ada proyek tersimpan.'}
          </p>
        ) : (
          filtered.map((project) => {
            const active = pathname === `/project/${project.id}`;
            const isEditing = editingId === project.id;

            return (
              <div
                key={project.id}
                className={cn(
                  'group flex items-center gap-2 rounded-xl px-2.5 py-2 transition-colors',
                  active
                    ? 'bg-[#151E3D] border border-[#F95E1B]/40 text-white'
                    : 'hover:bg-white/5 text-[#CBD5E1]'
                )}
              >
                <FolderKanban className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                {isEditing ? (
                  <div className="flex flex-1 items-center gap-1 min-w-0">
                    <input
                      autoFocus
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveRename(project.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="w-full rounded bg-[#0A1128] px-2 py-0.5 text-xs text-white border border-white/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => saveRename(project.id)}
                      className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      aria-label="Simpan judul"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="text-[#94A3B8] hover:text-white cursor-pointer"
                      aria-label="Batal ubah"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <Link
                      href={`/project/${project.id}`}
                      onClick={onClose}
                      className="flex-1 min-w-0"
                    >
                      <div className="truncate text-xs font-medium">
                        {project.title}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {project.mode === 'design' ? 'Desain' : 'Plan'} &middot;{' '}
                        {formatRelativeTimeID(project.updated_at)}
                      </div>
                    </Link>
                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(project.id);
                          setEditingTitle(project.title);
                        }}
                        className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
                        aria-label="Ubah nama proyek"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(project.id)}
                        className="p-1 text-[#94A3B8] hover:text-red-400 cursor-pointer"
                        aria-label="Hapus proyek"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-white/8 p-2.5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors',
                active
                  ? 'bg-[#151E3D] text-white'
                  : 'text-[#94A3B8] hover:bg-white/5 hover:text-white'
              )}
            >
              <Icon className="h-4 w-4 text-[#F95E1B]" />
              {item.label}
            </Link>
          );
        })}
      </div>

      {user && (
        <div className="border-t border-white/8 p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              {user.fullName || 'Pengguna'}
            </p>
            <p className="truncate text-[11px] text-[#94A3B8">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg p-2 text-[#94A3B8] hover:bg-red-500/15 hover:text-red-300 transition-colors cursor-pointer"
            aria-label="Keluar"
            title="Keluar"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  );

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 left-0 z-50 lg:static lg:z-auto">
        {sidebarContent}
      </div>
    </>
  );
}
