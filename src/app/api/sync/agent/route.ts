import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { resolveDefaultSkillIdsForProject } from '@/lib/default-skills';

const agentSyncSchema = z.object({
  workspaceName: z.string().trim().min(1).max(120),
  agentType: z.string().trim().max(40).default('claude'),
  mode: z.enum(['plan', 'design']).default('plan'),
  files: z
    .array(
      z.object({
        path: z.string().trim().min(1).max(300),
        summary: z.string().trim().max(1000).default(''),
      })
    )
    .min(1)
    .max(500),
});

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const bearer = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    if (!bearer) {
      return NextResponse.json(
        { error: 'Token otorisasi Bearer diperlukan' },
        { status: 401 }
      );
    }

    const tokenHash = crypto.createHash('sha256').update(bearer).digest('hex');
    const admin = createAdminClient();

    const { data: tokenRow, error: tokErr } = await admin
      .from('sync_tokens')
      .select('id, user_id')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (tokErr || !tokenRow) {
      return NextResponse.json(
        { error: 'Token sync tidak valid atau sudah kedaluwarsa' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = agentSyncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Payload sync tidak valid' },
        { status: 400 }
      );
    }

    const { workspaceName, agentType, mode, files } = parsed.data;
    const now = new Date().toISOString();

    await admin
      .from('sync_tokens')
      .update({ last_used_at: now, agent_type: agentType })
      .eq('id', tokenRow.id);

    const { data: activeSkills } = await admin
      .from('agent_skills')
      .select('id, slug')
      .eq('is_active', true);

    const defaultSkillIds = resolveDefaultSkillIdsForProject(
      activeSkills ?? [],
      { mode, idea: `${workspaceName} ${files.map((f) => f.path).join(' ')}` }
    );

    const { data: project, error: projErr } = await admin
      .from('projects')
      .insert({
        user_id: tokenRow.user_id,
        title: `Sync: ${workspaceName}`,
        mode,
        selected_skill_ids: defaultSkillIds,
        status: 'ready_artifacts',
      })
      .select()
      .single();

    if (projErr || !project) {
      return NextResponse.json(
        { error: projErr?.message || 'Gagal membuat proyek sync' },
        { status: 500 }
      );
    }

    const fileRows = files.map((f) => ({
      project_id: project.id,
      file_path: f.path,
      summary: f.summary,
      updated_at: now,
    }));

    await admin
      .from('project_synced_files')
      .upsert(fileRows, { onConflict: 'project_id,file_path' });

    const digest = files
      .slice(0, 60)
      .map((f) => `- \`${f.path}\`${f.summary ? `: ${f.summary}` : ''}`)
      .join('\n');

    await admin.from('messages').insert([
      {
        project_id: project.id,
        role: 'user',
        content: `Sync Codebase via ${agentType} (${files.length} file dari workspace ${workspaceName}):\n\n${digest}`,
        metadata: {},
      },
      {
        project_id: project.id,
        role: 'assistant',
        content: `Workspace **${workspaceName}** berhasil tersambung (${files.length} ringkasan file diterima dari **${agentType}** tanpa mengunggah kode sumber). Kamu bisa langsung menyusun 6 artefak lanjutan atau bertanya tentang arsitektur proyek ini.`,
        metadata: { ready_for_artifacts: true },
      },
    ]);

    const baseUrl = (
      process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    ).replace(/\/$/, '');

    return NextResponse.json({
      projectId: project.id,
      fileCount: files.length,
      url: `${baseUrl}/project/${project.id}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memproses sync agent' },
      { status: 500 }
    );
  }
}
