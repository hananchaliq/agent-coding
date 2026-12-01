import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const admin = createAdminClient();
    const [projectsRes, prdRes, skillsRes] = await Promise.all([
      admin.from('projects').select('id', { count: 'exact', head: true }),
      admin
        .from('project_artifacts')
        .select('id', { count: 'exact', head: true })
        .eq('type', 'prd'),
      admin
        .from('agent_skills')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true),
    ]);

    return NextResponse.json({
      totalProjects: projectsRes.count ?? 0,
      totalPrd: prdRes.count ?? 0,
      totalSkills: skillsRes.count ?? 0,
    });
  } catch {
    return NextResponse.json({
      totalProjects: 0,
      totalPrd: 0,
      totalSkills: 0,
    });
  }
}
