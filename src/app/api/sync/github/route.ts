import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export const maxDuration = 60;
import { decryptSecret } from '@/lib/crypto';
import { generateTextWithAI, resolveUserAIConfig } from '@/lib/ai/provider';
import { SYSTEM_BASE_PROMPT } from '@/lib/ai/prompts';
import { resolveDefaultSkillIdsForProject } from '@/lib/default-skills';

const syncGithubSchema = z.object({
  repoUrl: z
    .string()
    .trim()
    .url('URL GitHub tidak valid')
    .refine(
      (val) => /github\.com\/[^/]+\/[^/]+/i.test(val),
      'URL harus mengarah ke repositori GitHub (github.com/owner/repo)'
    ),
  goal: z.string().trim().max(2000).optional(),
});

function parseGitHubRepo(url: string): { owner: string; repo: string } | null {
  const match = url.match(/github\.com\/([^/]+)\/([^/#?]+)/i);
  if (!match) return null;
  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/i, ''),
  };
}

async function fetchGitHubFileContent(
  owner: string,
  repo: string,
  filePath: string,
  headers: Record<string, string>
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${encodeURIComponent(filePath)}`,
      { headers }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: string; encoding?: string };
    if (data.content && data.encoding === 'base64') {
      return Buffer.from(data.content, 'base64').toString('utf8');
    }
    return null;
  } catch {
    return null;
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
        { error: 'Silakan masuk terlebih dahulu' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = syncGithubSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Input tidak valid' },
        { status: 400 }
      );
    }

    const repoInfo = parseGitHubRepo(parsed.data.repoUrl);
    if (!repoInfo) {
      return NextResponse.json(
        { error: 'Format URL repositori GitHub tidak dikenali' },
        { status: 400 }
      );
    }

    const { data: settings } = await supabase
      .from('user_settings')
      .select('github_token_enc')
      .eq('user_id', user.id)
      .maybeSingle();

    const ghToken = decryptSecret(settings?.github_token_enc);
    const ghHeaders: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'agentCoding-Codebase-Sync',
      ...(ghToken ? { Authorization: `Bearer ${ghToken}` } : {}),
    };

    const repoRes = await fetch(
      `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}`,
      { headers: ghHeaders }
    );

    if (!repoRes.ok) {
      return NextResponse.json(
        {
          error:
            repoRes.status === 404
              ? 'Repositori tidak ditemukan atau bersifat privat. Tambahkan GitHub Token di Pengaturan jika privat.'
              : `GitHub API error (${repoRes.status})`,
        },
        { status: 400 }
      );
    }

    const repoMeta = (await repoRes.json()) as {
      full_name: string;
      description: string | null;
      default_branch: string;
      language: string | null;
    };

    const branch = repoMeta.default_branch || 'main';
    const treeRes = await fetch(
      `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}/git/trees/${branch}?recursive=1`,
      { headers: ghHeaders }
    );

    let filePaths: string[] = [];
    if (treeRes.ok) {
      const treeData = (await treeRes.json()) as {
        tree?: Array<{ path: string; type: string }>;
      };
      filePaths = (treeData.tree ?? [])
        .filter((item) => item.type === 'blob')
        .map((item) => item.path)
        .slice(0, 180);
    }

    const interestingTargets = filePaths.filter((p) =>
      /^(package\.json|tsconfig\.json|README\.md|prisma\/schema\.prisma|drizzle\.config\..+|supabase\/migrations\/.+\.sql|src\/db\/.+)$/i.test(
        p
      )
    );

    const fileSnippets: string[] = [];
    for (const targetPath of interestingTargets.slice(0, 5)) {
      const content = await fetchGitHubFileContent(
        repoInfo.owner,
        repoInfo.repo,
        targetPath,
        ghHeaders
      );
      if (content) {
        fileSnippets.push(
          `--- FILE: ${targetPath} ---\n${content.slice(0, 2200)}`
        );
      }
    }

    const repoDigest = `
Repositori: ${repoMeta.full_name} (branch: ${branch}, bahasa utama: ${repoMeta.language || 'Tidak diketahui'})
Deskripsi: ${repoMeta.description || '-'}
Tujuan lanjutan pengguna: ${parsed.data.goal || 'Analisis arsitektur existing dan lanjutkan pengembangan fitur baru.'}

Struktur File (maks 120 file):
${filePaths.slice(0, 120).join('\n')}

Cuplikan File Konfigurasi & Schema:
${fileSnippets.join('\n\n') || '(Tidak ada file konfigurasi standar ditemukan)'}
`.trim();

    let aiAnalysis = '';
    try {
      const aiConfig = await resolveUserAIConfig(user.id, 'heavy');
      aiAnalysis = await generateTextWithAI(
        aiConfig,
        SYSTEM_BASE_PROMPT,
        `Analisis codebase GitHub berikut dalam Bahasa Indonesia secara terstruktur (Stack saat ini, Struktur Folder, Schema/Model Data yang ada, dan Rekomendasi Pengembangan Lanjutan). Akhiri dengan ajakan untuk langsung menyusun 6 artefak lanjutan.\n\n${repoDigest}`,
        { temperature: 0.35 }
      );
    } catch {
      aiAnalysis = `Berhasil menyinkronkan repositori **${repoMeta.full_name}** (${filePaths.length} file terindeks).\n\nStack utama terdeteksi: ${repoMeta.language || 'Web/Fullstack'}. Kamu bisa langsung melanjutkan obrolan atau menyusun 6 artefak pengembangan lanjutan.`;
    }

    const { data: activeSkills } = await supabase
      .from('agent_skills')
      .select('id, slug')
      .eq('is_active', true);

    const defaultSkillIds = resolveDefaultSkillIdsForProject(
      activeSkills ?? [],
      { mode: 'plan', idea: repoDigest }
    );

    const { data: project, error: projErr } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        title: `Sync: ${repoMeta.full_name}`,
        mode: 'plan',
        repo_url: parsed.data.repoUrl,
        selected_skill_ids: defaultSkillIds,
        status: 'ready_artifacts',
      })
      .select()
      .single();

    if (projErr || !project) {
      return NextResponse.json(
        { error: projErr?.message || 'Gagal menyimpan proyek sync' },
        { status: 500 }
      );
    }

    await supabase.from('messages').insert([
      {
        project_id: project.id,
        role: 'user',
        content: `Analisis Codebase GitHub: ${parsed.data.repoUrl}\n\n${parsed.data.goal ? `Fokus pengembangan: ${parsed.data.goal}\n\n` : ''}Ringkasan file terdeteksi (${filePaths.length} file):\n${filePaths.slice(0, 40).join(', ')}`,
        metadata: {},
      },
      {
        project_id: project.id,
        role: 'assistant',
        content: aiAnalysis,
        metadata: { ready_for_artifacts: true },
      },
    ]);

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal sinkronisasi GitHub' },
      { status: 500 }
    );
  }
}
