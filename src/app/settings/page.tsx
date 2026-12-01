import { redirect } from 'next/navigation';
import { getShellData } from '@/lib/server-data';
import { SettingsClient } from '@/components/settings/SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const { user, projects, stats } = await getShellData();

  if (!user) {
    redirect('/login?next=/settings');
  }

  return (
    <SettingsClient
      user={user}
      initialProjects={projects}
      stats={stats}
    />
  );
}
