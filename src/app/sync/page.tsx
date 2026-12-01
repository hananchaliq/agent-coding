import { redirect } from 'next/navigation';
import { getShellData } from '@/lib/server-data';
import { SyncCodebaseClient } from '@/components/sync/SyncCodebaseClient';

export const dynamic = 'force-dynamic';

export default async function SyncPage() {
  const { user, projects, stats } = await getShellData();

  if (!user) {
    redirect('/login?next=/sync');
  }

  return (
    <SyncCodebaseClient
      user={user}
      initialProjects={projects}
      stats={stats}
    />
  );
}
