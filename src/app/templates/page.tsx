import { getShellData } from '@/lib/server-data';
import { TemplatesCatalogClient } from '@/components/templates/TemplatesCatalogClient';

export const dynamic = 'force-dynamic';

export default async function TemplatesPage() {
  const { user, projects, templates, stats } = await getShellData();

  return (
    <TemplatesCatalogClient
      user={user}
      initialProjects={projects}
      templates={templates}
      stats={stats}
    />
  );
}
