import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export const maxDuration = 60;
import { FALLBACK_TEMPLATES } from '@/lib/templates-fallback';
import {
  encodeSSE,
  generateTextWithAI,
  resolveUserAIConfig,
  streamTextWithAI,
} from '@/lib/ai/provider';
import {
  buildClarificationPrompt,
  buildSummaryAndRecommendationPrompt,
  SYSTEM_BASE_PROMPT,
} from '@/lib/ai/prompts';
import type {
  AgentSkill,
  Message,
  Project,
  SkillIndex,
  StepperAnswer,
  StepperQuestion,
  TemplateItem,
  TemplateRecommendation,
} from '@/types/database';

const chatRequestSchema = z.object({
  projectId: z.string().uuid(),
  action: z.enum(['init', 'answer_stepper', 'confirm_template', 'message']),
  content: z.string().max(12000).optional(),
  stepperAnswers: z
    .array(
      z.object({
        step: z.number().int().min(1).max(3),
        question: z.string(),
        answer: z.string(),
      })
    )
    .optional(),
  templateSlug: z.string().nullable().optional(),
  selectedSkillIds: z.array(z.string().uuid()).optional(),
});

function parseJSONSafe<T>(raw: string): T | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = raw.indexOf('{');
    const lastBrace = raw.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(raw.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response(JSON.stringify({ error: 'Belum masuk' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'JSON tidak valid' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({
        error: parsed.error.issues[0]?.message || 'Permintaan tidak valid',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const {
    projectId,
    action,
    content,
    stepperAnswers,
    templateSlug,
    selectedSkillIds,
  } = parsed.data;

  const { data: projectData, error: projErr } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single();

  if (projErr || !projectData) {
    return new Response(JSON.stringify({ error: 'Proyek tidak ditemukan' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const project = projectData as Project;

  const [messagesRes, templatesRes, indexesRes, skillsRes] = await Promise.all([
    supabase
      .from('messages')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true }),
    supabase.from('templates').select('*'),
    supabase.from('skill_indexes').select('*'),
    supabase.from('agent_skills').select('*').eq('is_active', true),
  ]);

  const history = (messagesRes.data as Message[] | null) ?? [];
  const templates: TemplateItem[] =
    templatesRes.data && templatesRes.data.length > 0
      ? (templatesRes.data as TemplateItem[])
      : FALLBACK_TEMPLATES;
  const skillIndexes = (indexesRes.data as SkillIndex[] | null) ?? [];
  const activeSkills = (skillsRes.data as AgentSkill[] | null) ?? [];
  const currentTemplate =
    templates.find((t) => t.id === project.template_id) ?? null;
  const initialIdea =
    history.find((m) => m.role === 'user')?.content || project.title;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const aiConfig = await resolveUserAIConfig(user.id, 'fast');

        if (action === 'init') {
          const prompt = buildClarificationPrompt(
            initialIdea,
            project.mode,
            currentTemplate
          );
          const raw = await generateTextWithAI(
            aiConfig,
            SYSTEM_BASE_PROMPT,
            prompt,
            { jsonMode: true, temperature: 0.35 }
          );

          const json = parseJSONSafe<{
            intent?: 'casual' | 'project';
            reply?: string;
            intro?: string;
            questions?: StepperQuestion[];
          }>(raw);

          if (json?.intent === 'casual') {
            const replyText =
              json.reply?.trim() ||
              'Konek kok. Ceritakan saja ide aplikasi atau fitur yang mau kamu rancang hari ini.';
            controller.enqueue(encodeSSE({ type: 'chunk', text: replyText }));
            const { data: savedMsg } = await supabase
              .from('messages')
              .insert({
                project_id: projectId,
                role: 'assistant',
                content: replyText,
                metadata: {},
              })
              .select()
              .single();

            controller.enqueue(
              encodeSSE({ type: 'done', message: savedMsg })
            );
            controller.close();
            return;
          }

          const intro =
            json?.intro?.trim() ||
            `Oke, ide ${project.title} ini menarik. Jawab 3 pertanyaan singkat di bawah biar spesifikasinya pas.`;
          const questions: StepperQuestion[] =
            json?.questions && json.questions.length === 3
              ? json.questions
              : [
                  {
                    step: 1,
                    topic: 'Target Pengguna',
                    question: 'Siapa yang paling utama memakai aplikasi ini?',
                    options: [
                      {
                        id: 'o1',
                        label: 'Pengguna umum / pelanggan langsung',
                        recommended: true,
                      },
                      {
                        id: 'o2',
                        label: 'Tim internal / admin operasional',
                        recommended: false,
                      },
                      {
                        id: 'o3',
                        label: 'Guru / mentor / pengelola konten',
                        recommended: false,
                      },
                      {
                        id: 'o4',
                        label: 'Dua sisi sekaligus: pengelola dan pengguna akhir',
                        recommended: false,
                      },
                    ],
                  },
                  {
                    step: 2,
                    topic: 'Alur Inti',
                    question:
                      'Hal pertama yang harus berhasil saat aplikasi dibuka?',
                    options: [
                      {
                        id: 'o1',
                        label:
                          'Menjalankan fitur utama secara langsung tanpa proses rumit',
                        recommended: true,
                      },
                      {
                        id: 'o2',
                        label: 'Login lalu masuk ke dashboard status & riwayat',
                        recommended: false,
                      },
                      {
                        id: 'o3',
                        label: 'Membuat data/sesi lalu membagikan tautannya',
                        recommended: false,
                      },
                      {
                        id: 'o4',
                        label: 'Mencari katalog lalu melakukan transaksi/aksi',
                        recommended: false,
                      },
                    ],
                  },
                  {
                    step: 3,
                    topic: 'Skala MVP',
                    question:
                      'Seberapa besar versi pertamanya dan preferensi arsitekturnya?',
                    options: [
                      {
                        id: 'o1',
                        label:
                          'Sederhana (MVP fokus fitur inti + login + database)',
                        recommended: true,
                      },
                      {
                        id: 'o2',
                        label: 'Menengah (multi-role, analitik, ekspor laporan)',
                        recommended: false,
                      },
                      {
                        id: 'o3',
                        label: 'Skala penuh dengan otomasi & integrasi AI',
                        recommended: false,
                      },
                      {
                        id: 'o4',
                        label: 'Mobile-first ringan dengan antarmuka kartu',
                        recommended: false,
                      },
                    ],
                  },
                ];

          controller.enqueue(encodeSSE({ type: 'chunk', text: intro }));

          const { data: savedMsg } = await supabase
            .from('messages')
            .insert({
              project_id: projectId,
              role: 'assistant',
              content: intro,
              metadata: { stepper: questions },
            })
            .select()
            .single();

          controller.enqueue(
            encodeSSE({
              type: 'done',
              message: savedMsg,
            })
          );
          controller.close();
          return;
        }

        if (action === 'answer_stepper') {
          const answers: StepperAnswer[] = stepperAnswers ?? [];

          // Simpan kartu jawaban user
          const { data: userAnswerMsg } = await supabase
            .from('messages')
            .insert({
              project_id: projectId,
              role: 'user',
              content: answers
                .map((a) => `${a.step}. ${a.answer}`)
                .join('\n'),
              metadata: { answers_summary: answers },
            })
            .select()
            .single();

          const prompt = buildSummaryAndRecommendationPrompt({
            idea: initialIdea,
            mode: project.mode,
            answers,
            templates,
            currentTemplate,
            skillIndexes,
            activeSkills,
          });

          const raw = await generateTextWithAI(
            aiConfig,
            SYSTEM_BASE_PROMPT,
            prompt,
            { jsonMode: true, temperature: 0.45 }
          );

          const parsedSum = parseJSONSafe<{
            summary_markdown: string;
            recommended_template: TemplateRecommendation;
            recommended_skill_slugs: string[];
          }>(raw);

          const fallbackTpl = currentTemplate || templates[0];
          const summaryMd =
            parsedSum?.summary_markdown ||
            `Arah aplikasi **${project.title}** sudah sangat jelas. Dengan kombinasi alur inti yang kamu pilih, versi pertama dapat langsung berfokus pada pengalaman pengguna yang cepat, login aman, serta penyimpanan data yang terstruktur.\n\nApakah kamu ingin memakai template rekomendasi agar struktur awal langsung siap, atau lanjut menyusun 6 artefak lengkap sekarang?`;

          const recSlug =
            parsedSum?.recommended_template?.templateSlug || fallbackTpl.slug;
          const matchedTpl =
            templates.find((t) => t.slug === recSlug) ?? fallbackTpl;

          const templateRecommendation: TemplateRecommendation = {
            templateSlug: matchedTpl.slug,
            templateName: matchedTpl.name,
            rationale:
              parsedSum?.recommended_template?.rationale ||
              `${matchedTpl.description.slice(0, 110)}... Gratis.`,
            isFree: true,
          };

          const recommendedSlugs = (
            parsedSum?.recommended_skill_slugs ?? []
          ).filter((slug) => activeSkills.some((s) => s.slug === slug));

          const autoSkillIds = activeSkills
            .filter((s) => recommendedSlugs.includes(s.slug))
            .map((s) => s.id);

          const mergedSkillIds = Array.from(
            new Set([...(project.selected_skill_ids ?? []), ...autoSkillIds])
          );

          await supabase
            .from('projects')
            .update({
              selected_skill_ids: mergedSkillIds,
              status: 'recommending',
              updated_at: new Date().toISOString(),
            })
            .eq('id', projectId);

          controller.enqueue(encodeSSE({ type: 'chunk', text: summaryMd }));

          const { data: assistantMsg } = await supabase
            .from('messages')
            .insert({
              project_id: projectId,
              role: 'assistant',
              content: summaryMd,
              metadata: {
                template_recommendation: templateRecommendation,
                recommended_skill_slugs: recommendedSlugs,
                ready_for_artifacts: true,
              },
            })
            .select()
            .single();

          controller.enqueue(
            encodeSSE({
              type: 'done',
              userMessage: userAnswerMsg,
              message: assistantMsg,
              autoSkillIds: mergedSkillIds,
            })
          );
          controller.close();
          return;
        }

        if (action === 'confirm_template') {
          const chosenTpl = templateSlug
            ? templates.find((t) => t.slug === templateSlug) ?? null
            : null;

          await supabase
            .from('projects')
            .update({
              template_id: chosenTpl ? chosenTpl.id : null,
              ...(selectedSkillIds ? { selected_skill_ids: selectedSkillIds } : {}),
              status: 'ready_artifacts',
              updated_at: new Date().toISOString(),
            })
            .eq('id', projectId);

          const confirmationText = chosenTpl
            ? `Oke, proyek ini sekarang menggunakan template **${chosenTpl.name} (${chosenTpl.version})**. Tech stack dan struktur database mengikuti template tersebut.\n\nSeluruh 6 artefak (PRD, Schema DB, Alur Logic, Desain UI, Daftar Task, dan Master Prompt Induk) siap dibuat sekarang tanpa batasan.`
            : `Oke, proyek ini dilanjutkan **tanpa template** (arsitektur custom dari nol).\n\nSeluruh 6 artefak (PRD, Schema DB, Alur Logic, Desain UI, Daftar Task, dan Master Prompt Induk) siap dibuat sekarang tanpa batasan.`;

          controller.enqueue(
            encodeSSE({ type: 'chunk', text: confirmationText })
          );

          const { data: assistantMsg } = await supabase
            .from('messages')
            .insert({
              project_id: projectId,
              role: 'assistant',
              content: confirmationText,
              metadata: { ready_for_artifacts: true },
            })
            .select()
            .single();

          controller.enqueue(
            encodeSSE({
              type: 'done',
              message: assistantMsg,
              template: chosenTpl,
            })
          );
          controller.close();
          return;
        }

        // action === 'message' (free-form chat follow-up)
        const userText = (content || '').trim();
        if (!userText) {
          controller.enqueue(
            encodeSSE({ type: 'error', message: 'Pesan tidak boleh kosong' })
          );
          controller.close();
          return;
        }

        const { data: savedUserMsg } = await supabase
          .from('messages')
          .insert({
            project_id: projectId,
            role: 'user',
            content: userText,
            metadata: {},
          })
          .select()
          .single();

        const hasStepperAlready = history.some(
          (m) => Array.isArray(m.metadata?.stepper) && m.metadata.stepper.length > 0
        );

        // Jika belum pernah masuk segmen proyek (tadi baru obrolan casual), cek apakah pesan baru ini sudah berupa ide proyek
        if (!hasStepperAlready) {
          const checkPrompt = buildClarificationPrompt(
            userText,
            project.mode,
            currentTemplate
          );
          const rawCheck = await generateTextWithAI(
            aiConfig,
            SYSTEM_BASE_PROMPT,
            checkPrompt,
            { jsonMode: true, temperature: 0.35 }
          );
          const parsedCheck = parseJSONSafe<{
            intent?: 'casual' | 'project';
            reply?: string;
            intro?: string;
            questions?: StepperQuestion[];
          }>(rawCheck);

          if (
            parsedCheck?.intent === 'project' &&
            parsedCheck.questions &&
            parsedCheck.questions.length === 3
          ) {
            const introText =
              parsedCheck.intro?.trim() ||
              'Siap, mari kita rancang aplikasinya. Jawab 3 pertanyaan singkat ini dulu ya.';
            const shortTitle =
              userText.length > 64 ? `${userText.slice(0, 61).trim()}...` : userText;
            await supabase
              .from('projects')
              .update({ title: shortTitle, updated_at: new Date().toISOString() })
              .eq('id', projectId)
              .eq('user_id', user.id);

            controller.enqueue(encodeSSE({ type: 'chunk', text: introText }));
            const { data: savedAssistantMsg } = await supabase
              .from('messages')
              .insert({
                project_id: projectId,
                role: 'assistant',
                content: introText,
                metadata: { stepper: parsedCheck.questions },
              })
              .select()
              .single();

            controller.enqueue(
              encodeSSE({
                type: 'done',
                userMessage: savedUserMsg,
                message: savedAssistantMsg,
              })
            );
            controller.close();
            return;
          }
        }

        const recentHistory = history
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'User' : 'Asisten'}: ${m.content}`)
          .join('\n\n');

        const prompt = `Konteks proyek "${project.title}" (mode: ${project.mode}):
${currentTemplate ? `Template aktif: ${currentTemplate.name} (${currentTemplate.tech_stack.join(', ')})` : 'Tanpa template khusus.'}

Riwayat percakapan terakhir:
${recentHistory}

Pesan terbaru pengguna:
${userText}

Aturan respons:
- Jawab singkat, padat, dan langsung ke inti (maksimal 2-4 kalimat untuk obrolan/tanya jawab ringan; jangan boros teks).
- Hanya berikan penjelasan teknis panjang jika pengguna memang meminta detail arsitektur, alur, atau perubahan spesifikasi.
- Gunakan Bahasa Indonesia natural tanpa emoji.`;

        const fullReply = await streamTextWithAI(
          aiConfig,
          SYSTEM_BASE_PROMPT,
          prompt,
          (delta) => {
            controller.enqueue(encodeSSE({ type: 'chunk', text: delta }));
          }
        );

        const { data: savedAssistantMsg } = await supabase
          .from('messages')
          .insert({
            project_id: projectId,
            role: 'assistant',
            content: fullReply,
            metadata: {},
          })
          .select()
          .single();

        controller.enqueue(
          encodeSSE({
            type: 'done',
            userMessage: savedUserMsg,
            message: savedAssistantMsg,
          })
        );
        controller.close();
      } catch (err) {
        controller.enqueue(
          encodeSSE({
            type: 'error',
            message:
              err instanceof Error
                ? err.message
                : 'Terjadi kesalahan saat memproses AI.',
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
}
