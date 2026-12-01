import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { resolveDefaultSkillIdsForProject } from '@/lib/default-skills';

const createProjectSchema = z.object({
  title: z.string().trim().min(1, 'Judul atau ide aplikasi wajib diisi').max(200),
  idea: z.string().trim().min(1, 'Ide aplikasi wajib diisi').max(8000).optional(),
  mode: z.enum(['plan', 'design']).default('plan'),
  templateId: z.string().uuid().nullable().optional(),
  repoUrl: z.string().url().nullable().optional(),
  attachments: z
    .array(
      z.object({
        name: z.string(),
        type: z.string(),
        size: z.number(),
      })
    )
    .optional(),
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

    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ projects: data ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat proyek' },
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
      return NextResponse.json(
        { error: 'Silakan masuk terlebih dahulu untuk membuat proyek.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Payload tidak valid' },
        { status: 400 }
      );
    }

    const { title, idea, mode, templateId, repoUrl, attachments } = parsed.data;
    const rawIdea = (idea || title).trim();
    const shortTitle =
      title.length > 64 ? `${title.slice(0, 61).trim()}...` : title;

    const { data: activeSkills } = await supabase
      .from('agent_skills')
      .select('id, slug')
      .eq('is_active', true);

    const defaultSkillIds = resolveDefaultSkillIdsForProject(
      activeSkills ?? [],
      { mode, idea: rawIdea }
    );

    const { data: project, error } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        title: shortTitle,
        mode,
        template_id: templateId ?? null,
        repo_url: repoUrl ?? null,
        selected_skill_ids: defaultSkillIds,
        status: 'clarifying',
      })
      .select()
      .single();

    if (error || !project) {
      return NextResponse.json(
        { error: error?.message || 'Gagal membuat proyek baru' },
        { status: 500 }
      );
    }

    // Simpan pesan ide awal milik user
    await supabase.from('messages').insert({
      project_id: project.id,
      role: 'user',
      content: rawIdea,
      metadata: attachments?.length ? { attachments } : {},
    });

    // Naikkan usage_count jika memilih template
    if (templateId) {
      try {
        const admin = createAdminClient();
        const { data: tpl } = await admin
          .from('templates')
          .select('usage_count')
          .eq('id', templateId)
          .single();
        if (tpl) {
          await admin
            .from('templates')
            .update({ usage_count: (tpl.usage_count ?? 0) + 1 })
            .eq('id', templateId);
        }
      } catch {
        // Non-blocking
      }
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Terjadi kesalahan server' },
      { status: 500 }
    );
  }
}
