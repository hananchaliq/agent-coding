'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Bot,
  Globe,
  Layers,
  Server,
  ShoppingBag,
  Smartphone,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import type { TemplateItem } from '@/types/database';

interface TemplatePickerModalProps {
  open: boolean;
  onClose: () => void;
  templates: TemplateItem[];
  selectedId?: string | null;
  onSelect: (template: TemplateItem) => void;
}

export function getTemplateIcon(slug: string) {
  if (slug.includes('mobile')) return Smartphone;
  if (slug.includes('ai-agent')) return Bot;
  if (slug.includes('ecommerce') || slug.includes('umkm')) return ShoppingBag;
  if (slug.includes('express') || slug.includes('tanstack')) return Server;
  if (slug.includes('saas')) return Layers;
  return Globe;
}

export function TemplatePickerModal({
  open,
  onClose,
  templates,
  selectedId,
  onSelect,
}: TemplatePickerModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mulai dari template"
      subtitle="Aplikasi dasar yang sudah jadi. Agent tinggal menambah fitur di atasnya, jadi lebih cepat dan lebih hemat."
      maxWidthClass="sm:max-w-lg"
      footer={
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#94A3B8]">
            Bahasa pemrograman dan database ikut template.
          </span>
          <Link
            href="/templates"
            onClick={onClose}
            className="inline-flex items-center gap-1 font-medium text-[#E2E8F0] hover:text-[#F95E1B] transition-colors"
          >
            Lihat detail
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      }
    >
      <div className="space-y-3">
        {templates.map((tpl) => {
          const Icon = getTemplateIcon(tpl.slug);
          const isSelected = selectedId === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onSelect(tpl);
                onClose();
              }}
              className={`w-full text-left flex items-start gap-3.5 rounded-xl p-3.5 border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#151E3D] border-[#F95E1B]/70'
                  : 'bg-[#0D142B]/70 border-white/8 hover:bg-[#151E3D] hover:border-white/15'
              }`}
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#151E3D] border border-white/10 text-white">
                <Icon className="h-5 w-5 text-[#F95E1B]" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-white">
                    {tpl.name}
                  </span>
                  <Badge variant="success">Gratis</Badge>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8] line-clamp-2">
                  {tpl.description}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(tpl.tech_stack || []).map((tech) => (
                    <span
                      key={tech}
                      className="rounded-md bg-white/5 border border-white/8 px-2 py-0.5 text-[11px] text-[#CBD5E1]"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
