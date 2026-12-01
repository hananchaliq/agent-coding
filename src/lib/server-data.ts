import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { FALLBACK_TEMPLATES } from '@/lib/templates-fallback';
import type { NavbarUser } from '@/components/layout/Navbar';
import type { Project, TemplateItem } from '@/types/database';

export async function getShellData(): Promise<{
  user: NavbarUser | null;
  projects: Project[];
  templates: TemplateItem[];
  stats: { totalProjects: number; totalPrd: number; totalSkills: number };
}> {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let user: NavbarUser | null = null;
  let projects: Project[] = [];

  if (authUser) {
    const [profileRes, projectsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, avatar_url')
        .eq('id', authUser.id)
        .maybeSingle(),
      supabase
        .from('projects')
        .select('*')
        .eq('user_id', authUser.id)
        .order('updated_at', { ascending: false }),
    ]);

    user = {
      id: authUser.id,
      email: authUser.email || '',
      fullName:
        profileRes.data?.full_name ||
        (authUser.user_metadata?.full_name as string | undefined) ||
        null,
      avatarUrl: profileRes.data?.avatar_url || null,
    };

    projects = (projectsRes.data as Project[] | null) ?? [];
  }

  let templates = FALLBACK_TEMPLATES;
  try {
    const { data: tplData } = await supabase
      .from('templates')
      .select('*')
      .order('usage_count', { ascending: false });
    if (tplData && tplData.length > 0) {
      templates = tplData as TemplateItem[];
    }
  } catch {
    templates = FALLBACK_TEMPLATES;
  }

  let stats = { totalProjects: 0, totalPrd: 0, totalSkills: 0 };
  try {
    const admin = createAdminClient();
    const [pCount, prdCount, sCount] = await Promise.all([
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
    stats = {
      totalProjects: pCount.count ?? 0,
      totalPrd: prdCount.count ?? 0,
      totalSkills: sCount.count ?? 0,
    };
  } catch {
    // Gunakan default 0 jika migrasi belum dijalankan
  }

  return { user, projects, templates, stats };
}
