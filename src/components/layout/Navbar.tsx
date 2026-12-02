'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Check,
  Download,
  GitBranch,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Palette,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { THEME_OPTIONS, useTheme } from '@/components/providers/ThemeProvider';
import { usePwa } from '@/components/providers/PwaProvider';
import { cn } from '@/lib/utils';

export interface NavbarUser {
  id: string;
  email: string;
  fullName?: string | null;
  avatarUrl?: string | null;
}

interface NavbarProps {
  user: NavbarUser | null;
  onToggleSidebar?: () => void;
  showSidebarToggle?: boolean;
  stats?: {
    totalProjects: number;
    totalPrd: number;
    totalSkills: number;
  };
}

export function Navbar({
  user,
  onToggleSidebar,
  showSidebarToggle = false,
  stats: initialStats,
}: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { canInstall, promptInstall } = usePwa();

  const [menuOpen, setMenuOpen] = React.useState(false);
  const [themeOpen, setThemeOpen] = React.useState(false);
  const [stats, setStats] = React.useState(
    initialStats ?? { totalProjects: 0, totalPrd: 0, totalSkills: 0 }
  );

  const menuRef = React.useRef<HTMLDivElement>(null);
  const themeRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (initialStats) {
      setStats(initialStats);
      return;
    }
    let mounted = true;
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (mounted && data) {
          setStats({
            totalProjects: data.totalProjects ?? 0,
            totalPrd: data.totalPrd ?? 0,
            totalSkills: data.totalSkills ?? 0,
          });
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [initialStats]);

  React.useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setMenuOpen(false);
    router.push('/');
    router.refresh();
  }

  const initials = (user?.fullName || user?.email || 'U')
    .slice(0, 2)
    .toUpperCase();

  const navLinks = [
    { href: '/templates', label: 'Templates', icon: LayoutGrid, activeBg: 'bg-[var(--accent-2)]' },
    { href: '/skills', label: `Skills (${stats.totalSkills})`, icon: Sparkles, activeBg: 'bg-[var(--accent-3)]' },
    { href: '/sync', label: 'Sync Agent', icon: GitBranch, activeBg: 'bg-[var(--accent)]' },
  ];

  return (
    <header className="sticky top-0 z-30 w-full border-b border-[var(--border-subtle)] bg-[var(--bg-main)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Kiri: Brand */}
        <div className="flex items-center gap-2.5">
          {showSidebarToggle && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Buka atau tutup sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <Link href="/" className="flex items-center gap-2.5 group">
            <BrandMark size="md" />
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                agentCoding
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                AI Spec &amp; Prompt Architect
              </div>
            </div>
          </Link>
        </div>

        {/* Tengah: Navigasi Ringkas */}
        <nav className="hidden md:flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] p-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? `${item.activeBg} text-white btn-on-accent`
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)]'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Kanan: Install PWA + Multi-Theme + Akun */}
        <div className="flex items-center gap-2">
          {canInstall && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Install App
            </button>
          )}

          {/* Tombol Cepat Light / Dark */}
          <button
            type="button"
            onClick={() => setTheme(theme === 'ivory' ? 'emerald' : 'ivory')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            aria-label={theme === 'ivory' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}
            title={theme === 'ivory' ? 'Mode Gelap' : 'Mode Terang'}
          >
            {theme === 'ivory' ? (
              <Moon className="h-3.5 w-3.5 text-[var(--accent-4)]" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[var(--accent-3)]" />
            )}
          </button>

          {/* Switcher Multi-Theme */}
          <div className="relative" ref={themeRef}>
            <button
              type="button"
              onClick={() => setThemeOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              aria-label="Ganti tema warna"
              title="Ganti tema warna"
            >
              <Palette className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span className="hidden sm:inline">Tema</span>
            </button>

            {themeOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-1.5 shadow-2xl z-50">
                {THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTheme(opt.id);
                      setThemeOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors cursor-pointer',
                      theme === opt.id
                        ? 'bg-[var(--surface-2)] font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    <span className="flex items-center gap-2">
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
                    </span>
                    {theme === opt.id && (
                      <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!user ? (
            <Link href="/login">
              <Button size="sm" className="rounded-full px-4 text-xs">
                Masuk
              </Button>
            </Link>
          ) : (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-1)] p-1 pr-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                aria-label="Menu akun"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-text)]">
                  {initials}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate text-xs font-medium text-[var(--text-primary)]">
                  {user.fullName || user.email}
                </span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-1.5 shadow-2xl z-50">
                  <div className="px-3 py-2 border-b border-[var(--border-subtle)] mb-1">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {user.fullName || 'Pengguna'}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">
                      {user.email}
                    </p>
                  </div>
                  <Link
                    href="/skills"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
                  >
                    <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                    Agent Skills Hub
                  </Link>
                  <Link
                    href="/sync"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
                  >
                    <GitBranch className="h-4 w-4 text-[var(--text-secondary)]" />
                    Sync Agent
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
                  >
                    <Settings className="h-4 w-4 text-[var(--text-secondary)]" />
                    Pengaturan AI &amp; API
                  </Link>
                  <Link
                    href="/templates"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
                  >
                    <LayoutGrid className="h-4 w-4 text-[var(--text-secondary)]" />
                    Katalog Template
                  </Link>
                  <div className="my-1 border-t border-[var(--border-subtle)]" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Keluar
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
