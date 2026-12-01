import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  generateOtpCode,
  hashOtp,
  normalizeEmail,
  sendOtpEmail,
} from '@/lib/otp';

const requestSchema = z.object({
  email: z.string().trim().email('Format email tidak valid').max(200),
  fullName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Input tidak valid' },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const admin = createAdminClient();

    const { data: last, error: lastErr } = await admin
      .from('auth_otps')
      .select('created_at')
      .eq('email', email)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastErr) {
      return NextResponse.json(
        {
          error: lastErr.message.includes('auth_otps')
            ? 'Tabel auth_otps belum dibuat. Jalankan supabase/migrations/002_auth_otp.sql di Supabase SQL Editor.'
            : lastErr.message,
        },
        { status: 500 }
      );
    }

    if (last) {
      const elapsed = Date.now() - new Date(last.created_at).getTime();
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        const wait = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
        return NextResponse.json(
          { error: `Tunggu ${wait} detik sebelum meminta kode baru.`, retryAfter: wait },
          { status: 429 }
        );
      }
    }

    const code = generateOtpCode();
    const { error: insertErr } = await admin.from('auth_otps').insert({
      email,
      code_hash: hashOtp(email, code),
      full_name: parsed.data.fullName ?? null,
      expires_at: new Date(Date.now() + OTP_TTL_MS).toISOString(),
    });

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    try {
      await sendOtpEmail(email, code);
    } catch (mailErr) {
      return NextResponse.json(
        {
          error:
            mailErr instanceof Error
              ? `Gagal mengirim email: ${mailErr.message}`
              : 'Gagal mengirim email kode OTP.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      sent: true,
      cooldown: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal meminta kode OTP' },
      { status: 500 }
    );
  }
}
