import { getShellData } from '@/lib/server-data';
import { HomeClient } from '@/components/home/HomeClient';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const [{ user, projects, templates, stats }, params] = await Promise.all([
    getShellData(),
    searchParams,
  ]);

  return (
    <HomeClient
      user={user}
      initialProjects={projects}
      templates={templates}
      stats={stats}
      initialTemplateSlug={params.template}
    />
  );
}
