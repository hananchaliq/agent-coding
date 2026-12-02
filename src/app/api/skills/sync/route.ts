import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { scanAgentsDirectory } from '@/lib/skills-scanner';

const syncPayloadSchema = z.object({
  mode: z.enum(['payload', 'rescan_local']).default('payload'),
  indexes: z
    .array(
      z.object({
        category_slug: z.string(),
        content_md: z.string(),
        mapped_skill_slugs: z.array(z.string()),
        content_hash: z.string(),
      })
    )
    .optional(),
  skills: z
    .array(
      z.object({
        slug: z.string(),
        name: z.string(),
        categories: z.array(z.string()),
        description: z.string(),
        content_md: z.string(),
        supplementary_files: z.array(
          z.object({
            path: z.string(),
            title: z.string(),
            size_bytes: z.number(),
          })
        ),
        file_path: z.string(),
        content_hash: z.string(),
      })
    )
    .optional(),
  activeSkillSlugs: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  try {
    const syncSecretHeader = request.headers.get('x-sync-secret');
    const expectedSecret = process.env.SKILLS_SYNC_SECRET;
    const isWatcherAuthorized =
      Boolean(expectedSecret) && syncSecretHeader === expectedSecret;

    let isUserAuthorized = false;
    if (!isWatcherAuthorized) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isUserAuthorized = Boolean(user);
    }

    if (!isWatcherAuthorized && !isUserAuthorized) {
      return NextResponse.json(
        { error: 'Tidak memiliki otorisasi sinkronisasi skill' },
        { status: 401 }
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = syncPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Payload sync tidak valid' },
        { status: 400 }
      );
    }

    let indexes = parsed.data.indexes ?? [];
    let skills = parsed.data.skills ?? [];
    let activeSkillSlugs = parsed.data.activeSkillSlugs;

    if (parsed.data.mode === 'rescan_local') {
      const scanned = await scanAgentsDirectory();
      if (scanned.skills.length === 0 && scanned.indexes.length === 0) {
        return NextResponse.json(
          {
            error: `Folder lokal (${scanned.rootPath}) tidak ditemukan di server ini. Jika memakai web produksi Vercel, jalankan "pnpm sync:skills" dari terminal PC Anda.`,
          },
          { status: 400 }
        );
      }
      indexes = scanned.indexes;
      skills = scanned.skills;
      activeSkillSlugs = scanned.activeSkillSlugs;
    }

    const admin = createAdminClient();
    const now = new Date().toISOString();

    if (indexes.length > 0) {
      const indexRows = indexes.map((idx) => ({
        category_slug: idx.category_slug,
        content_md: idx.content_md,
        mapped_skill_slugs: idx.mapped_skill_slugs,
        content_hash: idx.content_hash,
        last_synced_at: now,
      }));
      const { error: idxErr } = await admin
        .from('skill_indexes')
        .upsert(indexRows, { onConflict: 'category_slug' });
      if (idxErr) {
        return NextResponse.json({ error: idxErr.message }, { status: 500 });
      }
    }

    if (skills.length > 0) {
      // Upsert bertahap agar payload besar tidak melebihi batas request
      for (let i = 0; i < skills.length; i += 25) {
        const chunk = skills.slice(i, i + 25).map((s) => ({
          slug: s.slug,
          name: s.name,
          categories: s.categories,
          description: s.description,
          content_md: s.content_md,
          supplementary_files: s.supplementary_files,
          file_path: s.file_path,
          content_hash: s.content_hash,
          is_active: true,
          source: 'local_sync' as const,
          last_synced_at: now,
          updated_at: now,
        }));
        const { error: skillErr } = await admin
          .from('agent_skills')
          .upsert(chunk, { onConflict: 'slug' });
        if (skillErr) {
          return NextResponse.json({ error: skillErr.message }, { status: 500 });
        }
      }
    }

    // Tandai skill lokal yang sudah dihapus di folder sebagai non-aktif
    // Jangan pernah menonaktifkan seluruh skill jika daftar aktif kosong (mencegah wipe tidak sengaja)
    if (Array.isArray(activeSkillSlugs) && activeSkillSlugs.length > 0) {
      const activeSet = new Set(activeSkillSlugs);
      const { data: existingLocal } = await admin
        .from('agent_skills')
        .select('id, slug, is_active')
        .eq('source', 'local_sync');

      const toDeactivate = (existingLocal ?? [])
        .filter((row) => row.is_active && !activeSet.has(row.slug))
        .map((row) => row.id);

      if (toDeactivate.length > 0) {
        await admin
          .from('agent_skills')
          .update({ is_active: false, updated_at: now })
          .in('id', toDeactivate);
      }
    }

    return NextResponse.json({
      syncedIndexes: indexes.length,
      syncedSkills: skills.length,
      totalActiveLocal: activeSkillSlugs?.length ?? skills.length,
      syncedAt: now,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal sinkronisasi skill' },
      { status: 500 }
    );
  }
}
