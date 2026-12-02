import type { AgentSkill, ProjectMode, TemplateItem } from '@/types/database';

export const DEFAULT_GENERAL_SKILL_SLUGS = [
  'using-superpowers',
  'brainstorming',
  'writing-plans',
  'systematic-debugging',
  'verification-before-completion',
  'graphify',
  'ponytail',
  'ponytail-review',
  'caveman',
] as const;

export const DEFAULT_WEB_UI_SKILL_SLUGS = [
  'unslop',
  'ui-ux-pro-max',
  'frontend-design',
  'motion-ui',
] as const;

export const ALL_DEFAULT_SKILL_SLUGS = new Set<string>([
  ...DEFAULT_GENERAL_SKILL_SLUGS,
  ...DEFAULT_WEB_UI_SKILL_SLUGS,
]);

export function isDefaultSkillSlug(slug: string): boolean {
  return ALL_DEFAULT_SKILL_SLUGS.has(slug);
}

export function getDefaultSkillTier(slug: string): 'general' | 'web_ui' | null {
  if ((DEFAULT_GENERAL_SKILL_SLUGS as readonly string[]).includes(slug)) {
    return 'general';
  }
  if ((DEFAULT_WEB_UI_SKILL_SLUGS as readonly string[]).includes(slug)) {
    return 'web_ui';
  }
  return null;
}

export function isWebOrUiProject(params: {
  mode: ProjectMode;
  idea: string;
  template?: TemplateItem | null;
}): boolean {
  if (params.mode === 'design') return true;
  const hay = `${params.idea} ${params.template?.slug ?? ''} ${params.template?.name ?? ''} ${(params.template?.tech_stack ?? []).join(' ')}`.toLowerCase();
  return /(web|website|next|react|tailwind|ui|ux|landing|dashboard|saas|ecommerce|portal|toko|admin|html|css|frontend)/.test(
    hay
  );
}

export function resolveDefaultSkillIdsForProject(
  activeSkills: Pick<AgentSkill, 'id' | 'slug'>[],
  params: {
    mode: ProjectMode;
    idea: string;
    template?: TemplateItem | null;
  }
): string[] {
  const includeWebUi = isWebOrUiProject(params);
  const targetSlugs = new Set<string>([
    ...DEFAULT_GENERAL_SKILL_SLUGS,
    ...(includeWebUi ? DEFAULT_WEB_UI_SKILL_SLUGS : []),
  ]);

  return activeSkills
    .filter((s) => targetSlugs.has(s.slug))
    .map((s) => s.id);
}
