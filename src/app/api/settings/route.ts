import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { decryptSecret, encryptSecret } from '@/lib/crypto';
import { maskSecret } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const updateSettingsSchema = z.object({
  ai_provider: z.enum(['gemini', 'openai']),
  default_model: z.string().trim().min(2).max(80),
  openai_base_url: z.string().trim().max(300).optional().nullable(),
  gemini_api_key: z.string().trim().max(400).optional(),
  openai_api_key: z.string().trim().max(400).optional(),
  github_token: z.string().trim().max(400).optional(),
  clear_gemini_key: z.boolean().optional(),
  clear_openai_key: z.boolean().optional(),
  clear_github_token: z.boolean().optional(),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
    }

    const { data: settings } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    const geminiPlain = decryptSecret(settings?.gemini_api_key_enc);
    const openaiPlain = decryptSecret(settings?.openai_api_key_enc);
    const ghPlain = decryptSecret(settings?.github_token_enc);

    let syncedSkillsCount = 0;
    let lastSyncedAt: string | null = null;
    try {
      const admin = createAdminClient();
      const { data: skillsData, count } = await admin
        .from('agent_skills')
        .select('last_synced_at', { count: 'exact' })
        .eq('is_active', true)
        .order('last_synced_at', { ascending: false })
        .limit(1);
      syncedSkillsCount = count ?? 0;
      lastSyncedAt = skillsData?.[0]?.last_synced_at ?? null;
    } catch {
      // Non-blocking
    }

    return NextResponse.json({
      settings: {
        ai_provider: settings?.ai_provider ?? 'gemini',
        default_model: settings?.default_model ?? 'gemini-3.6-flash',
        openai_base_url: settings?.openai_base_url ?? '',
        hasGeminiKey: Boolean(geminiPlain),
        geminiKeyMasked: geminiPlain ? maskSecret(geminiPlain) : '',
        hasServerGeminiFallback: Boolean(process.env.GEMINI_API_KEY),
        hasOpenaiKey: Boolean(openaiPlain),
        openaiKeyMasked: openaiPlain ? maskSecret(openaiPlain) : '',
        hasServerOpenaiFallback: Boolean(
          process.env.OPENAI_API_KEY || process.env.OPENCODE_API_KEY
        ),
        hasGithubToken: Boolean(ghPlain),
        githubTokenMasked: ghPlain ? maskSecret(ghPlain) : '',
      },
      watcher: {
        agentsRootPath:
          process.env.AGENTS_ROOT_PATH || 'C:/Users/USER/.agents',
        syncedSkillsCount,
        lastSyncedAt,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat pengaturan' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Input pengaturan tidak valid' },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    let geminiEnc = existing?.gemini_api_key_enc ?? null;
    if (parsed.data.clear_gemini_key) geminiEnc = null;
    else if (parsed.data.gemini_api_key)
      geminiEnc = encryptSecret(parsed.data.gemini_api_key);

    let openaiEnc = existing?.openai_api_key_enc ?? null;
    if (parsed.data.clear_openai_key) openaiEnc = null;
    else if (parsed.data.openai_api_key)
      openaiEnc = encryptSecret(parsed.data.openai_api_key);

    let githubEnc = existing?.github_token_enc ?? null;
    if (parsed.data.clear_github_token) githubEnc = null;
    else if (parsed.data.github_token)
      githubEnc = encryptSecret(parsed.data.github_token);

    const { error } = await supabase.from('user_settings').upsert(
      {
        user_id: user.id,
        ai_provider: parsed.data.ai_provider,
        default_model: parsed.data.default_model,
        openai_base_url: parsed.data.openai_base_url?.trim() || null,
        gemini_api_key_enc: geminiEnc,
        openai_api_key_enc: openaiEnc,
        github_token_enc: githubEnc,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ saved: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan' },
      { status: 500 }
    );
  }
}
