'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Check,
  ChevronLeft,
  Expand,
  FileText,
  Layers,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { Navbar, type NavbarUser } from '@/components/layout/Navbar';
import { WorkspaceSidebar } from '@/components/layout/WorkspaceSidebar';
import { getTemplateIcon } from '@/components/templates/TemplatePickerModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import type { Project, TemplateItem } from '@/types/database';

interface TemplateDetailClientProps {
  user: NavbarUser | null;
  initialProjects: Project[];
  template: TemplateItem;
  stats: { totalProjects: number; totalPrd: number; totalSkills: number };
}

export function TemplateDetailClient({
  user,
  initialProjects,
  template,
  stats,
}: TemplateDetailClientProps) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [projects, setProjects] = React.useState<Project[]>(initialProjects);
  const [activeSlide, setActiveSlide] = React.useState(0);
  const [zoomOpen, setZoomOpen] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'features' | 'howto'>(
    'features'
  );

  const previews =
    template.preview_images && template.preview_images.length > 0
      ? template.preview_images
      : [
          {
            title: template.name,
            caption: template.description,
          },
        ];

  const currentSlide = previews[activeSlide] ?? previews[0];
  const Icon = getTemplateIcon(template.slug);

  function handleStartFromTemplate() {
    router.push(`/?template=${encodeURIComponent(template.slug)}`);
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
          stats={stats}
        />

        <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 flex-1">
          {/* Breadcrumb */}
          <Link
            href="/templates"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#94A3B8] hover:text-white transition-colors mb-5"
          >
            <ChevronLeft className="h-4 w-4" />
            Semua template
          </Link>

          {/* Judul & Versi */}
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              {template.name}
            </h1>
            <Badge variant="accent" className="text-xs px-3 py-1">
              Gratis
            </Badge>
            <span className="text-xs font-mono text-[#94A3B8]">
              {template.version}
            </span>
          </div>

          <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl mb-4">
            {template.description}
          </p>

          {/* Pil Tech Stack */}
          <div className="flex flex-wrap gap-2 mb-8">
            {(template.tech_stack || []).map((tech) => (
              <span
                key={tech}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#111933] border border-white/10 px-3 py-1 text-xs text-[#E2E8F0]"
              >
                <Layers className="h-3 w-3 text-[#F95E1B]" />
                {tech}
              </span>
            ))}
          </div>

          {/* 2-Kolom Konten Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Kiri (2/3): Galeri Preview & Tabs */}
            <div className="lg:col-span-2 space-y-6">
              {/* Preview Utama */}
              <div className="relative rounded-2xl bg-[#111933] border border-white/10 overflow-hidden">
                <div className="aspect-[16/9] bg-gradient-to-br from-[#0D142B] via-[#111933] to-[#151E3D] p-6 sm:p-10 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/6 border border-white/10 px-3 py-1 text-xs text-[#CBD5E1]">
                      <Icon className="h-3.5 w-3.5 text-[#F95E1B]" />
                      {template.name}
                    </span>
                    <span className="text-xs font-mono text-[#94A3B8]">
                      {activeSlide + 1} / {previews.length}
                    </span>
                  </div>

                  <div className="my-auto max-w-lg">
                    <h2 className="text-xl sm:text-2xl font-bold text-white">
                      {currentSlide.title}
                    </h2>
                    <p className="mt-2 text-xs sm:text-sm text-[#94A3B8]">
                      {currentSlide.caption}
                    </p>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#64748B]">
                      Cocok untuk: {template.suitable_for}
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A1128]/90 border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:border-[#F95E1B] transition-colors cursor-pointer"
                    >
                      <Expand className="h-3.5 w-3.5" />
                      Perbesar
                    </button>
                  </div>
                </div>
              </div>

              {/* Thumbnail Strip */}
              <div className="grid grid-cols-3 gap-2.5">
                {previews.map((slide, idx) => (
                  <button
                    key={`${slide.title}-${idx}`}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    className={cn(
                      'rounded-xl p-3 text-left border transition-all cursor-pointer',
                      activeSlide === idx
                        ? 'bg-[#151E3D] border-[#F95E1B]'
                        : 'bg-[#111933] border-white/8 hover:border-white/20'
                    )}
                  >
                    <div className="text-xs font-semibold text-white truncate">
                      {slide.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#94A3B8] line-clamp-1">
                      {slide.caption}
                    </div>
                  </button>
                ))}
              </div>

              {/* Tabs Fitur & Cara Mulai */}
              <div>
                <div className="inline-flex rounded-full bg-[#111933] border border-white/10 p-1 mb-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('features')}
                    className={cn(
                      'rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                      activeTab === 'features'
                        ? 'bg-[#151E3D] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    )}
                  >
                    Fitur
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('howto')}
                    className={cn(
                      'rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                      activeTab === 'howto'
                        ? 'bg-[#151E3D] text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    )}
                  >
                    Cara mulai
                  </button>
                </div>

                <div className="rounded-2xl bg-[#111933] border border-white/10 p-5">
                  {activeTab === 'features' ? (
                    <ul className="space-y-3">
                      {(template.features || []).map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2.5 text-sm text-[#E2E8F0]"
                        >
                          <Check className="h-4 w-4 text-[#F95E1B] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="space-y-4 text-sm text-[#E2E8F0]">
                      <div className="flex items-start gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F95E1B]/20 text-xs font-bold text-[#F95E1B]">
                          1
                        </span>
                        <div>
                          <p className="font-semibold text-white">
                            Klik &ldquo;Bikin plan dari template ini&rdquo;
                          </p>
                          <p className="text-xs text-[#94A3B8] mt-0.5">
                            Template akan otomatis terpasang pada ide aplikasimu di
                            beranda.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F95E1B]/20 text-xs font-bold text-[#F95E1B]">
                          2
                        </span>
                        <div>
                          <p className="font-semibold text-white">
                            Jawab 3 pertanyaan klarifikasi
                          </p>
                          <p className="text-xs text-[#94A3B8] mt-0.5">
                            AI menyesuaikan PRD, Schema DB, dan daftar task dengan
                            stack template ini.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F95E1B]/20 text-xs font-bold text-[#F95E1B]">
                          3
                        </span>
                        <div>
                          <p className="font-semibold text-white">
                            Salin Master Prompt Induk atau Export .zip
                          </p>
                          <p className="text-xs text-[#94A3B8] mt-0.5">
                            Tempelkan ke AI coding agent pilihanmu untuk langsung
                            membangun kode.
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#0A1128] border border-white/8 p-3.5 mt-3">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FDBA74] mb-1.5">
                          <Terminal className="h-3.5 w-3.5" />
                          Starter Prompt Bawaan
                        </div>
                        <p className="text-xs font-mono text-[#CBD5E1] leading-relaxed">
                          {template.starter_prompt}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Kanan (1/3): Kartu Aksi */}
            <aside className="rounded-2xl bg-[#111933] border border-white/10 p-5 sm:p-6 space-y-5 lg:sticky lg:top-20">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#94A3B8]">Akses Template</span>
                  <Badge variant="success">Terbuka Penuh</Badge>
                </div>
                <div className="mt-1.5 text-2xl font-bold text-white">
                  Gratis
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Seluruh fitur PRD, Schema DB, Diagram, dan Master Prompt aktif
                  tanpa batas untuk semua akun.
                </p>
              </div>

              <div className="space-y-2.5">
                <Button
                  size="lg"
                  className="w-full justify-center rounded-full"
                  onClick={handleStartFromTemplate}
                >
                  <FileText className="h-4 w-4" />
                  Bikin plan dari template ini
                </Button>
              </div>

              <div className="border-t border-white/8 pt-4 space-y-2.5 text-xs text-[#CBD5E1]">
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#F95E1B] shrink-0" />
                  <span>Arsitektur &amp; stack siap produksi</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#F95E1B] shrink-0" />
                  <span>PRD, ERD DB, dan roadmap ikut ke proyekmu</span>
                </div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#F95E1B] shrink-0" />
                  <span>Kompatibel dengan Agent Skills lokal (.agents)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#F95E1B] shrink-0" />
                  <span>Export 6 artefak lengkap dalam 1 file .zip</span>
                </div>
              </div>
            </aside>
          </div>
        </main>
      </div>

      {/* Lightbox Perbesar Preview */}
      <Modal
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        title={currentSlide.title}
        subtitle={`${template.name} (${template.version})`}
        maxWidthClass="sm:max-w-3xl"
      >
        <div className="rounded-2xl bg-[#0A1128] border border-white/10 p-8 sm:p-12 space-y-4">
          <div className="flex items-center gap-2 text-xs text-[#FDBA74]">
            <Icon className="h-4 w-4" />
            <span>Pratinjau Arsitektur Template</span>
          </div>
          <h3 className="text-2xl font-bold text-white">{currentSlide.title}</h3>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">
            {currentSlide.caption}
          </p>
          <div className="pt-4 border-t border-white/8 flex flex-wrap gap-2">
            {(template.tech_stack || []).map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
