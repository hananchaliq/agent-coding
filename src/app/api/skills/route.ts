import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import matter from 'gray-matter';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const manualSkillSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-_]+$/i, 'Slug hanya boleh huruf, angka, tanda hubung'),
  name: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().max(50).optional(),
  content_md: z.string().trim().min(10, 'Konten SKILL.md terlalu pendek'),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const [skillsRes, indexesRes] = await Promise.all([
      supabase
        .from('agent_skills')
        .select('*')
        .eq('is_active', true)
        .order('name', { ascending: true }),
      supabase
        .from('skill_indexes')
        .select('*')
        .order('category_slug', { ascending: true }),
    ]);

    const skills = skillsRes.data ?? [];
    const indexes = indexesRes.data ?? [];
    const latestSync =
      skills.reduce<string | null>((latest, item) => {
        if (!item.last_synced_at) return latest;
        if (!latest || item.last_synced_at > latest) return item.last_synced_at;
        return latest;
      }, null) ?? null;

    return NextResponse.json({
      skills,
      indexes,
      lastSyncedAt: latestSync,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memuat daftar skill' },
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
        { error: 'Silakan masuk untuk menambah skill manual' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = manualSkillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Input skill tidak valid' },
        { status: 400 }
      );
    }

    const { slug, name: customName, category, content_md } = parsed.data;
    let parsedName = customName || slug;
    let parsedDesc = '';

    try {
      const gm = matter(content_md);
      if (typeof gm.data?.name === 'string' && gm.data.name.trim()) {
        parsedName = gm.data.name.trim();
      }
      if (
        typeof gm.data?.description === 'string' &&
        gm.data.description.trim()
      ) {
        parsedDesc = gm.data.description.trim();
      }
    } catch {
      // Gunakan fallback
    }

    if (!parsedDesc) {
      parsedDesc = content_md
        .replace(/^---[\s\S]*?---/, '')
        .replace(/^#.*$/gm, '')
        .trim()
        .slice(0, 240);
    }

    const hash = crypto.createHash('sha256').update(content_md).digest('hex');
    const now = new Date().toISOString();

    const { data: saved, error } = await supabase
      .from('agent_skills')
      .upsert(
        {
          slug: slug.toLowerCase(),
          name: parsedName,
          categories: category ? [category.toLowerCase()] : ['manual'],
          description: parsedDesc,
          content_md,
          supplementary_files: [],
          file_path: `manual://${slug.toLowerCase()}/SKILL.md`,
          content_hash: hash,
          is_active: true,
          source: 'manual',
          last_synced_at: now,
          updated_at: now,
        },
        { onConflict: 'slug' }
      )
      .select()
      .single();

    if (error || !saved) {
      return NextResponse.json(
        { error: error?.message || 'Gagal menyimpan skill manual' },
        { status: 400 }
      );
    }

    return NextResponse.json({ skill: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal menyimpan skill' },
      { status: 500 }
    );
  }
}
