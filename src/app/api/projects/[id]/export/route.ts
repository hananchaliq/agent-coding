import JSZip from 'jszip';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { ArtifactType, ProjectArtifact } from '@/types/database';

const FILE_MAP: Record<ArtifactType, string> = {
  prd: '01-PRD.md',
  db_schema: '02-SCHEMA-DB.md',
  logic_flow: '03-ALUR-LOGIC.md',
  ui_design: '04-DESAIN-UI.md',
  tasks: '05-DAFTAR-TASK.md',
  master_prompt: '06-MASTER-PROMPT-INDUK.md',
};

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
      .select('id, title')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (!project) {
      return NextResponse.json(
        { error: 'Proyek tidak ditemukan' },
        { status: 404 }
      );
    }

    const { data: artifacts } = await supabase
      .from('project_artifacts')
      .select('*')
      .eq('project_id', id);

    const list = (artifacts as ProjectArtifact[] | null) ?? [];
    const zip = new JSZip();

    const safeSlug = project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'proyek-agentcoding';

    zip.file(
      'README.md',
      `# ${project.title}\n\nDiekspor dari **agentCoding** pada ${new Date().toLocaleString('id-ID')}.\n\nDokumen tersedia:\n${list
        .map((a) => `- ${FILE_MAP[a.type] || `${a.type}.md`}`)
        .join('\n')}\n`
    );

    for (const item of list) {
      const fileName = FILE_MAP[item.type] || `${item.type}.md`;
      let content = item.content_md || '';

      if (
        item.type === 'tasks' &&
        Array.isArray(item.structured_data?.tasks) &&
        item.structured_data.tasks.length > 0
      ) {
        const grouped = new Map<string, typeof item.structured_data.tasks>();
        for (const t of item.structured_data.tasks) {
          const arr = grouped.get(t.phase) ?? [];
          arr.push(t);
          grouped.set(t.phase, arr);
        }
        const renderedLines: string[] = ['# Daftar Task Implementasi\n'];
        for (const [phase, tasks] of grouped.entries()) {
          renderedLines.push(`## ${phase}`);
          for (const task of tasks) {
            renderedLines.push(
              `- [${task.completed ? 'x' : ' '}] [${task.priority}] **${task.title}**${task.description ? `: ${task.description}` : ''}`
            );
          }
          renderedLines.push('');
        }
        content = renderedLines.join('\n');
      }

      zip.file(fileName, content);
    }

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });

    return new Response(new Uint8Array(zipBuffer), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${safeSlug}-artefak.zip"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal membuat file ZIP' },
      { status: 500 }
    );
  }
}
