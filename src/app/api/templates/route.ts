import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { FALLBACK_TEMPLATES } from '@/lib/templates-fallback';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('templates')
      .select('*')
      .order('usage_count', { ascending: false });

    if (error || !data || data.length === 0) {
      return NextResponse.json({ templates: FALLBACK_TEMPLATES, source: 'fallback' });
    }

    return NextResponse.json({ templates: data, source: 'database' });
  } catch {
    return NextResponse.json({ templates: FALLBACK_TEMPLATES, source: 'fallback' });
  }
}
