'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, Search, Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import { isDefaultSkillSlug } from '@/lib/default-skills';
import type { AgentSkill } from '@/types/database';

interface SkillSelectorModalProps {
  open: boolean;
  onClose: () => void;
  skills: AgentSkill[];
  selectedIds: string[];
  onSave: (ids: string[]) => Promise<void>;
}

export function SkillSelectorModal({
  open,
  onClose,
  skills,
  selectedIds,
  onSave,
}: SkillSelectorModalProps) {
  const [draftIds, setDraftIds] = React.useState<string[]>(selectedIds);
  const [query, setQuery] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) setDraftIds(selectedIds);
  }, [open, selectedIds]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.categories.some((c) => c.toLowerCase().includes(q))
    );
  }, [skills, query]);

  function toggleSkill(id: string) {
    setDraftIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(draftIds);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pilih Skill Aktif Proyek"
      subtitle="Instruksi SKILL.md dan path file pendukung dari skill terpilih akan otomatis disuntikkan ke Master Prompt Induk."
      maxWidthClass="sm:max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#94A3B8]">
              {draftIds.length} skill dipilih
            </span>
            <button
              type="button"
              onClick={() => {
                const defaultIds = skills
                  .filter((s) => isDefaultSkillSlug(s.slug))
                  .map((s) => s.id);
                setDraftIds((prev) => Array.from(new Set([...prev, ...defaultIds])));
              }}
              className="text-xs font-medium text-[#F95E1B] hover:underline cursor-pointer"
            >
              + Aktifkan Default
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Batal
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Skill Aktif'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari skill berdasarkan nama, slug, atau kategori..."
            className="w-full rounded-xl bg-[#0A1128] border border-white/10 pl-10 pr-4 py-2 text-xs sm:text-sm text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
          />
        </div>

        {skills.length === 0 ? (
          <div className="rounded-xl bg-[#0A1128] border border-white/8 p-5 text-center text-xs text-[#94A3B8]">
            <Sparkles className="h-6 w-6 text-[#F95E1B] mx-auto mb-2" />
            <p className="mb-3">
              Belum ada skill tersinkronisasi di database. Jalankan sinkronisasi
              folder lokal atau tambah skill manual di halaman Skills.
            </p>
            <Link href="/skills" onClick={onClose}>
              <Button size="sm" variant="secondary">
                Buka Agent Skills Hub
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
            {filtered.map((skill) => {
              const checked = draftIds.includes(skill.id);
              return (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => toggleSkill(skill.id)}
                  className={cn(
                    'text-left rounded-xl border p-3 transition-all cursor-pointer',
                    checked
                      ? 'bg-[#F95E1B]/12 border-[#F95E1B]'
                      : 'bg-[#0A1128] border-white/8 hover:border-white/20'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {skill.name}
                      </div>
                      <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                        {skill.slug}
                      </div>
                    </div>
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
                        checked
                          ? 'bg-[#F95E1B] border-[#F95E1B] text-white'
                          : 'border-white/20'
                      )}
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#94A3B8] line-clamp-2">
                    {skill.description || 'Tidak ada deskripsi singkat.'}
                  </p>
                  { (skill.categories.length > 0 || isDefaultSkillSlug(skill.slug)) && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {isDefaultSkillSlug(skill.slug) && (
                        <Badge variant="accent" className="text-[10px] px-2 py-0">
                          Default
                        </Badge>
                      )}
                      {skill.categories.slice(0, 2).map((cat) => (
                        <Badge key={cat} variant="muted" className="text-[10px] px-2 py-0">
                          {cat}
                        </Badge>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
