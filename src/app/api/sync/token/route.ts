import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const tokenSchema = z.object({
  agentType: z.string().trim().min(1).max(40).default('claude'),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = tokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Input tidak valid' }, { status: 400 });
    }

    const rawToken = `agcd_${crypto.randomBytes(24).toString('hex')}`;
    const tokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');
    const tokenPrefix = `${rawToken.slice(0, 10)}...`;

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('sync_tokens')
      .insert({
        user_id: user.id,
        token_hash: tokenHash,
        token_prefix: tokenPrefix,
        agent_type: parsed.data.agentType,
      })
      .select('id, token_prefix, agent_type, created_at')
      .single();

    if (error) {
      return NextResponse.json(
        {
          error: error.message.includes('sync_tokens')
            ? 'Tabel sync_tokens belum dibuat. Jalankan supabase/migrations/003_agent_sync.sql di Supabase SQL Editor.'
            : error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      token: rawToken,
      tokenId: data.id,
      tokenPrefix: data.token_prefix,
      agentType: data.agent_type,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membuat token sync' },
      { status: 500 }
    );
  }
}
