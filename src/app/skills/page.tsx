import { createClient } from '@/lib/supabase/server';
import { getShellData } from '@/lib/server-data';
import { SkillsHubClient } from '@/components/skills/SkillsHubClient';
import type { AgentSkill, SkillIndex } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function SkillsPage() {
  const supabase = await createClient();
  const [{ user, projects, stats }, skillsRes, indexesRes] = await Promise.all([
    getShellData(),
    supabase
      .from('agent_skills')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true }),
    supabase
      .from('skill_indexes')
      .select('*')
      .order('category_slug', { ascending: true }),
  ]);

  return (
    <SkillsHubClient
      user={user}
      initialProjects={projects}
      initialSkills={(skillsRes.data as AgentSkill[] | null) ?? []}
      initialIndexes={(indexesRes.data as SkillIndex[] | null) ?? []}
      stats={stats}
    />
  );
}
