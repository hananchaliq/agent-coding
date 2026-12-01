import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  hashOtp,
  normalizeEmail,
  safeEqualHex,
} from '@/lib/otp';

const verifySchema = z.object({
  email: z.string().trim().email('Format email tidak valid').max(200),
  code: z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Kode harus ${OTP_LENGTH} digit angka`),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Input tidak valid' },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const admin = createAdminClient();

    const { data: otp } = await admin
      .from('auth_otps')
      .select('*')
      .eq('email', email)
      .eq('used', false)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!otp) {
      return NextResponse.json(
        { error: 'Kode tidak ditemukan atau sudah kedaluwarsa. Minta kode baru.' },
        { status: 400 }
      );
    }

    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      return NextResponse.json(
        { error: 'Terlalu banyak percobaan salah. Minta kode baru.' },
        { status: 429 }
      );
    }

    await admin
      .from('auth_otps')
      .update({ attempts: otp.attempts + 1 })
      .eq('id', otp.id);

    if (!safeEqualHex(otp.code_hash, hashOtp(email, parsed.data.code))) {
      const left = OTP_MAX_ATTEMPTS - (otp.attempts + 1);
      return NextResponse.json(
        {
          error:
            left > 0
              ? `Kode salah. Sisa percobaan: ${left}.`
              : 'Kode salah. Percobaan habis, minta kode baru.',
        },
        { status: 400 }
      );
    }

    await admin.from('auth_otps').update({ used: true }).eq('id', otp.id);

    // Buat akun jika belum ada (email otomatis terkonfirmasi karena sudah diverifikasi OTP)
    const { error: createErr } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: otp.full_name ? { full_name: otp.full_name } : {},
    });
    if (
      createErr &&
      !/already|registered|exists/i.test(createErr.message)
    ) {
      return NextResponse.json({ error: createErr.message }, { status: 500 });
    }

    // Terbitkan sesi lewat token hash sekali pakai, lalu tukar menjadi cookie sesi
    const { data: linkData, error: linkErr } =
      await admin.auth.admin.generateLink({ type: 'magiclink', email });
    const tokenHash = linkData?.properties?.hashed_token;
    if (linkErr || !tokenHash) {
      return NextResponse.json(
        { error: linkErr?.message || 'Gagal menerbitkan sesi login' },
        { status: 500 }
      );
    }

    const supabase = await createClient();
    const { data: session, error: verifyErr } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'email',
    });
    if (verifyErr || !session.user) {
      return NextResponse.json(
        { error: verifyErr?.message || 'Gagal membuat sesi login' },
        { status: 500 }
      );
    }

    const meta = session.user.user_metadata as Record<string, unknown>;
    await admin.from('profiles').upsert(
      {
        id: session.user.id,
        email,
        full_name:
          otp.full_name ||
          (typeof meta?.full_name === 'string' ? meta.full_name : null) ||
          email.split('@')[0],
      },
      { onConflict: 'id' }
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal memverifikasi kode' },
      { status: 500 }
    );
  }
}
