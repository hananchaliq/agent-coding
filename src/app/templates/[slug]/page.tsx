import { notFound } from 'next/navigation';
import { getShellData } from '@/lib/server-data';
import { TemplateDetailClient } from '@/components/templates/TemplateDetailClient';

export const dynamic = 'force-dynamic';

export default async function TemplateDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, { user, projects, templates, stats }] = await Promise.all([
    params,
    getShellData(),
  ]);

  const template = templates.find((t) => t.slug === slug);
  if (!template) {
    notFound();
  }

  return (
    <TemplateDetailClient
      user={user}
      initialProjects={projects}
      template={template}
      stats={stats}
    />
  );
}
