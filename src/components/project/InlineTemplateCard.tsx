'use client';

import { Check, Layers, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { AgentSkill, TemplateRecommendation } from '@/types/database';

interface InlineTemplateCardProps {
  recommendation: TemplateRecommendation;
  recommendedSkillSlugs?: string[];
  allSkills?: AgentSkill[];
  selectedSkillIds?: string[];
  onToggleSkill?: (skillId: string) => void;
  onContinueWithoutTemplate: () => void;
  onUseTemplate: (slug: string) => void;
  onGenerateArtifacts?: () => void;
  busy?: boolean;
  templateConfirmed?: boolean;
}

export function InlineTemplateCard({
  recommendation,
  recommendedSkillSlugs = [],
  allSkills = [],
  selectedSkillIds = [],
  onToggleSkill,
  onContinueWithoutTemplate,
  onUseTemplate,
  onGenerateArtifacts,
  busy = false,
  templateConfirmed = false,
}: InlineTemplateCardProps) {
  const matchedSkills = allSkills.filter((s) =>
    recommendedSkillSlugs.includes(s.slug)
  );

  return (
    <div className="space-y-3">
      {recommendedSkillSlugs.length > 0 && (
        <div className="rounded-xl bg-[#111933] border border-white/8 px-3.5 py-2.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#CBD5E1]">
            <Sparkles className="h-3.5 w-3.5 text-[#F95E1B]" />
            Rekomendasi Skill (.agents):
          </span>

          {matchedSkills.length > 0
            ? matchedSkills.map((skill) => {
                const active = selectedSkillIds.includes(skill.id);
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => onToggleSkill?.(skill.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-mono transition-colors cursor-pointer',
                      active
                        ? 'bg-[#F95E1B]/20 border-[#F95E1B] text-[#FDBA74]'
                        : 'bg-[#151E3D] border-white/10 text-[#94A3B8] hover:text-white'
                    )}
                  >
                    {active && <Check className="h-3 w-3 text-[#F95E1B]" />}
                    {skill.slug}
                  </button>
                );
              })
            : recommendedSkillSlugs.map((slug) => (
                <span
                  key={slug}
                  className="rounded-full bg-[#151E3D] border border-white/10 px-2.5 py-0.5 text-[11px] font-mono text-[#FDBA74]"
                >
                  {slug}
                </span>
              ))}
        </div>
      )}

      <div className="rounded-2xl bg-[#241818]/70 border border-[#F95E1B]/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Layers className="h-4 w-4 text-[#F95E1B] shrink-0" />
            <span>Template {recommendation.templateName}</span>
          </div>
          <p className="mt-1 text-xs text-[#CBD5E1] leading-relaxed">
            {recommendation.rationale}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
          {templateConfirmed && onGenerateArtifacts ? (
            <Button
              size="sm"
              className="rounded-full px-4"
              disabled={busy}
              onClick={onGenerateArtifacts}
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Susun 6 Artefak
            </Button>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={onContinueWithoutTemplate}
                className="text-xs font-medium text-[#CBD5E1] hover:text-white px-2.5 py-1.5 cursor-pointer disabled:opacity-50"
              >
                Lanjut tanpa template
              </button>
              <Button
                size="sm"
                className="rounded-full px-4"
                disabled={busy}
                onClick={() => onUseTemplate(recommendation.templateSlug)}
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Pakai template ini
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
