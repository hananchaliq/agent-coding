import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export const maxDuration = 60;
import {
  encodeSSE,
  generateTextWithAI,
  resolveUserAIConfig,
} from '@/lib/ai/provider';
import { buildArtifactPrompt } from '@/lib/ai/prompts';
import { FALLBACK_TEMPLATES } from '@/lib/templates-fallback';
import type {
  AgentSkill,
  ArtifactType,
  Message,
  Project,
  ProjectArtifact,
  StepperAnswer,
  TaskItem,
  TemplateItem,
} from '@/types/database';

const ARTIFACT_ORDER: { type: ArtifactType; label: string }[] = [
  { type: 'prd', label: 'Menyusun PRD (Product Requirements Document)...' },
  { type: 'db_schema', label: 'Merancang Schema DB & ERD Mermaid...' },
  { type: 'logic_flow', label: 'Menyusun Alur Logic & Kontrak API...' },
  { type: 'ui_design', label: 'Merancang Desain UI & Responsif Mobile...' },
  { type: 'tasks', label: 'Menyusun Daftar Task Implementasi...' },
  {
    type: 'master_prompt',
    label: 'Menggabungkan Master Prompt Induk + Skill Aktif...',
  },
];

const postSchema = z.object({
  action: z.enum(['generate_all', 'regenerate_one']).default('generate_all'),
  type: z
    .enum([
      'prd',
      'db_schema',
      'logic_flow',
      'ui_design',
      'tasks',
      'master_prompt',
    ])
    .optional(),
});

const patchSchema = z.object({
  type: z.enum([
    'prd',
    'db_schema',
    'logic_flow',
    'ui_design',
    'tasks',
    'master_prompt',
  ]),
  content_md: z.string().optional(),
  structured_data: z.record(z.string(), z.unknown()).optional(),
});

function parseTasksFromMarkdown(md: string): TaskItem[] {
  const jsonMatch = md.match(/```json-tasks\s*([\s\S]*?)```/i);
  if (jsonMatch?.[1]) {
    try {
      const arr = JSON.parse(jsonMatch[1].trim());
      if (Array.isArray(arr)) {
        return arr.map((item, idx) => ({
          id: String(item.id || `t-${idx + 1}`),
          phase: String(item.phase || 'Fase Implementasi'),
          title: String(item.title || 'Task'),
          description: String(item.description || ''),
          priority:
            item.priority === 'P1' || item.priority === 'P2'
              ? item.priority
              : 'P0',
          completed: Boolean(item.completed),
        }));
      }
    } catch {
      // Lanjut fallback regex
    }
  }

  const tasks: TaskItem[] = [];
  let currentPhase = 'Fase 1: Setup & Fondasi';
  const lines = md.split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^#{2,3}\s+/.test(line)) {
      currentPhase = line.replace(/^#{2,3}\s+/, '').trim();
      continue;
    }
    const checkMatch = line.match(/^-\s*\[([ xX])\]\s*(.+)$/);
    if (checkMatch) {
      const completed = checkMatch[1].toLowerCase() === 'x';
      let body = checkMatch[2].trim();
      let priority: 'P0' | 'P1' | 'P2' = 'P0';
      const prioMatch = body.match(/^\[(P[012])\]\s*/i);
      if (prioMatch) {
        priority = prioMatch[1].toUpperCase() as 'P0' | 'P1' | 'P2';
        body = body.slice(prioMatch[0].length);
      }
      const [titlePart, ...descParts] = body.split(':');
      tasks.push({
        id: `task-${tasks.length + 1}`,
        phase: currentPhase,
        title: titlePart.replace(/\*\*/g, '').trim(),
        description: descParts.join(':').trim(),
        priority,
        completed,
      });
    }
  }

  return tasks;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
    }

    const { data: project } = await supabase
      .from('projects')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!project) {
      return NextResponse.json(
        { error: 'Proyek tidak ditemukan' },
        { status: 404 }
      );
    }

    const { data: artifacts, error } = await supabase
      .from('project_artifacts')
      .select('*')
      .eq('project_id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ artifacts: artifacts ?? [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat artefak' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Permintaan tidak valid' },
        { status: 400 }
      );
    }

    const { action, type } = parsed.data;
    if (action === 'regenerate_one' && !type) {
      return NextResponse.json(
        { error: 'Tipe artefak wajib disertakan' },
        { status: 400 }
      );
    }

    const { data: projectData, error: projErr } = await supabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (projErr || !projectData) {
      return NextResponse.json(
        { error: 'Proyek tidak ditemukan' },
        { status: 404 }
      );
    }

    const project = projectData as Project;
    const aiConfig = await resolveUserAIConfig(user.id, 'heavy');

    const [messagesRes, templatesRes, existingArtifactsRes, skillsRes] =
      await Promise.all([
        supabase
          .from('messages')
          .select('*')
          .eq('project_id', id)
          .order('created_at', { ascending: true }),
        supabase.from('templates').select('*'),
        supabase.from('project_artifacts').select('*').eq('project_id', id),
        project.selected_skill_ids && project.selected_skill_ids.length > 0
          ? supabase
              .from('agent_skills')
              .select('*')
              .in('id', project.selected_skill_ids)
          : Promise.resolve({ data: [] }),
      ]);

    const messages = (messagesRes.data as Message[] | null) ?? [];
    const templates =
      templatesRes.data && templatesRes.data.length > 0
        ? (templatesRes.data as TemplateItem[])
        : FALLBACK_TEMPLATES;
    const activeTemplate =
      templates.find((t) => t.id === project.template_id) ?? null;
    const existingArtifacts =
      (existingArtifactsRes.data as ProjectArtifact[] | null) ?? [];
    const selectedSkills = (skillsRes.data as AgentSkill[] | null) ?? [];

    const firstIdea =
      messages.find((m) => m.role === 'user')?.content || project.title;
    const stepperAnswers: StepperAnswer[] =
      messages.find((m) => Array.isArray(m.metadata?.answers_summary))?.metadata
        ?.answers_summary ?? [];
    const repoMsg = messages.find((m) =>
      m.content.includes('Analisis Codebase GitHub:')
    );

    const targets =
      action === 'regenerate_one' && type
        ? ARTIFACT_ORDER.filter((item) => item.type === type)
        : ARTIFACT_ORDER;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          let prdContext =
            existingArtifacts.find((a) => a.type === 'prd')?.content_md ?? null;
          let dbSchemaContext =
            existingArtifacts.find((a) => a.type === 'db_schema')?.content_md ??
            null;
          const savedList: ProjectArtifact[] = [...existingArtifacts];

          for (const target of targets) {
            controller.enqueue(
              encodeSSE({
                type: 'progress',
                artifactType: target.type,
                label: target.label,
              })
            );

            const { systemPrompt, userPrompt } = buildArtifactPrompt({
              type: target.type,
              idea: firstIdea,
              mode: project.mode,
              answers: stepperAnswers,
              template: activeTemplate,
              selectedSkills,
              repoSummary: repoMsg?.content ?? null,
              prdContext,
              dbSchemaContext,
            });

            const generatedMd = await generateTextWithAI(
              aiConfig,
              systemPrompt,
              userPrompt,
              { temperature: 0.35 }
            );

            let cleanMd = generatedMd.trim();
            let structuredData: Record<string, unknown> = {};

            if (target.type === 'tasks') {
              const parsedTasks = parseTasksFromMarkdown(cleanMd);
              structuredData = { tasks: parsedTasks };
              cleanMd = cleanMd.replace(/```json-tasks[\s\S]*?```/gi, '').trim();
            }

            if (target.type === 'prd') prdContext = cleanMd;
            if (target.type === 'db_schema') dbSchemaContext = cleanMd;

            const prev = existingArtifacts.find((a) => a.type === target.type);
            const nextVersion = prev ? prev.version + 1 : 1;

            const { data: savedArtifact, error: upsertErr } = await supabase
              .from('project_artifacts')
              .upsert(
                {
                  project_id: id,
                  type: target.type,
                  content_md: cleanMd,
                  structured_data: structuredData,
                  version: nextVersion,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: 'project_id,type' }
              )
              .select()
              .single();

            if (upsertErr || !savedArtifact) {
              throw new Error(
                upsertErr?.message || `Gagal menyimpan artefak ${target.type}`
              );
            }

            const typed = savedArtifact as ProjectArtifact;
            const idx = savedList.findIndex((a) => a.type === typed.type);
            if (idx >= 0) savedList[idx] = typed;
            else savedList.push(typed);

            controller.enqueue(
              encodeSSE({ type: 'artifact', artifact: typed })
            );
          }

          await supabase
            .from('projects')
            .update({
              status: 'completed',
              updated_at: new Date().toISOString(),
            })
            .eq('id', id)
            .eq('user_id', user.id);

          controller.enqueue(
            encodeSSE({ type: 'done', artifacts: savedList })
          );
          controller.close();
        } catch (err) {
          controller.enqueue(
            encodeSSE({
              type: 'error',
              message:
                err instanceof Error
                  ? err.message
                  : 'Gagal menyusun artefak proyek',
            })
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyusun artefak' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Input edit tidak valid' },
        { status: 400 }
      );
    }

    const { data: project } = await supabase
      .from('projects')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!project) {
      return NextResponse.json(
        { error: 'Proyek tidak ditemukan' },
        { status: 404 }
      );
    }

    const { data: existing } = await supabase
      .from('project_artifacts')
      .select('*')
      .eq('project_id', id)
      .eq('type', parsed.data.type)
      .maybeSingle();

    const updatePayload: Record<string, unknown> = {
      project_id: id,
      type: parsed.data.type,
      updated_at: new Date().toISOString(),
      version: existing ? existing.version + 1 : 1,
    };

    if (parsed.data.content_md !== undefined) {
      updatePayload.content_md = parsed.data.content_md;
    } else if (existing) {
      updatePayload.content_md = existing.content_md;
    }

    if (parsed.data.structured_data !== undefined) {
      updatePayload.structured_data = parsed.data.structured_data;
    } else if (existing) {
      updatePayload.structured_data = existing.structured_data;
    }

    const { data: saved, error } = await supabase
      .from('project_artifacts')
      .upsert(updatePayload, { onConflict: 'project_id,type' })
      .select()
      .single();

    if (error || !saved) {
      return NextResponse.json(
        { error: error?.message || 'Gagal menyimpan perubahan artefak' },
        { status: 400 }
      );
    }

    return NextResponse.json({ artifact: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memperbarui artefak' },
      { status: 500 }
    );
  }
}
