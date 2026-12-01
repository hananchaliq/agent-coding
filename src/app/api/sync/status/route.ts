import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const tokenId = searchParams.get('tokenId');

    const [tokensRes, projectsRes] = await Promise.all([
      tokenId
        ? supabase
            .from('sync_tokens')
            .select('id, agent_type, last_used_at')
            .eq('id', tokenId)
            .eq('user_id', user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from('projects')
        .select('id, title, created_at')
        .eq('user_id', user.id)
        .ilike('title', 'Sync:%')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    return NextResponse.json({
      connected: Boolean(tokensRes.data?.last_used_at),
      lastUsedAt: tokensRes.data?.last_used_at ?? null,
      latestSyncProject: projectsRes.data ?? null,
    });
  } catch {
    return NextResponse.json({
      connected: false,
      lastUsedAt: null,
      latestSyncProject: null,
    });
  }
}
