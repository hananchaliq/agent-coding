import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getShellData } from '@/lib/server-data';
import { ProjectWorkspaceClient } from '@/components/project/ProjectWorkspaceClient';
import type {
  AgentSkill,
  Message,
  Project,
  ProjectArtifact,
} from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, projects, templates } = await getShellData();

  if (!user) {
    redirect(`/login?next=/project/${id}`);
  }

  const supabase = await createClient();
  const { data: projectData } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (!projectData) {
    notFound();
  }

  const project = projectData as Project;

  const [messagesRes, artifactsRes, skillsRes] = await Promise.all([
    supabase
      .from('messages')
      .select('*')
      .eq('project_id', id)
      .order('created_at', { ascending: true }),
    supabase.from('project_artifacts').select('*').eq('project_id', id),
    supabase
      .from('agent_skills')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true }),
  ]);

  const activeTemplate =
    templates.find((t) => t.id === project.template_id) ?? null;

  return (
    <ProjectWorkspaceClient
      user={user}
      initialProject={project}
      initialProjects={projects}
      initialTemplate={activeTemplate}
      initialMessages={(messagesRes.data as Message[] | null) ?? []}
      initialArtifacts={(artifactsRes.data as ProjectArtifact[] | null) ?? []}
      allSkills={(skillsRes.data as AgentSkill[] | null) ?? []}
    />
  );
}
