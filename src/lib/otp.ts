import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 45 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

function otpSecret(): string {
  return (
    process.env.ENCRYPTION_SECRET ||
    process.env.SKILLS_SYNC_SECRET ||
    'agent-coding-otp-fallback'
  );
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function generateOtpCode(): string {
  return crypto.randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, '0');
}

export function hashOtp(email: string, code: string): string {
  return crypto
    .createHash('sha256')
    .update(`${normalizeEmail(email)}:${code}:${otpSecret()}`)
    .digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Pengiriman email belum dikonfigurasi (SMTP_USER dan SMTP_PASS).'
      );
    }
    console.warn(
      `[auth-otp] SMTP belum dikonfigurasi. Kode OTP untuk ${to}: ${code}`
    );
    return;
  }

  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const from =
    process.env.SMTP_FROM || `agentCoding <${process.env.SMTP_USER}>`;
  const minutes = Math.round(OTP_TTL_MS / 60000);

  await transporter.sendMail({
    from,
    to,
    subject: `Kode masuk agentCoding: ${code}`,
    text: `Kode verifikasi agentCoding kamu: ${code}\n\nKode berlaku ${minutes} menit. Jangan bagikan kode ini ke siapa pun. Abaikan email ini jika kamu tidak meminta kode.`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;background:#0A1128;padding:32px;color:#F8FAFC">
        <div style="max-width:420px;margin:0 auto;background:#111933;border:1px solid rgba(255,255,255,0.08);border-radius:16px;padding:28px">
          <div style="font-size:18px;font-weight:700;margin-bottom:6px">agentCoding</div>
          <div style="font-size:13px;color:#94A3B8;margin-bottom:22px">Kode verifikasi masuk</div>
          <div style="font-size:34px;letter-spacing:10px;font-weight:700;color:#F95E1B;text-align:center;background:#0A1128;border-radius:12px;padding:16px 0">${code}</div>
          <p style="font-size:13px;color:#CBD5E1;margin:20px 0 0;line-height:1.6">Kode berlaku ${minutes} menit. Jangan bagikan kode ini ke siapa pun. Abaikan email ini jika kamu tidak meminta kode.</p>
        </div>
      </div>`,
  });
}
