'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, KeyRound, Loader2, Mail, User } from 'lucide-react';
import { z } from 'zod';
import { BrandMark } from '@/components/ui/BrandMark';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

const emailSchema = z.string().trim().email('Format email tidak valid');
const nameSchema = z.string().trim().min(2, 'Nama minimal 2 karakter');

interface OtpAuthFormProps {
  mode: 'login' | 'register';
}

function OtpAuthFormInner({ mode }: OtpAuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const nextPath = searchParams.get('next') || '/';
  const safeNext = nextPath.startsWith('/') ? nextPath : '/';

  const [step, setStep] = React.useState<'email' | 'code'>('email');
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [code, setCode] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function requestCode() {
    setErrorMsg(null);

    const emailParsed = emailSchema.safeParse(email);
    if (!emailParsed.success) {
      setErrorMsg(emailParsed.error.issues[0]?.message || 'Email tidak valid');
      return false;
    }
    if (mode === 'register') {
      const nameParsed = nameSchema.safeParse(fullName);
      if (!nameParsed.success) {
        setErrorMsg(nameParsed.error.issues[0]?.message || 'Nama tidak valid');
        return false;
      }
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailParsed.data,
          ...(mode === 'register' ? { fullName: fullName.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.retryAfter) setCooldown(data.retryAfter);
        setErrorMsg(data.error || 'Gagal mengirim kode.');
        return false;
      }
      setCooldown(data.cooldown ?? 45);
      showToast('Kode verifikasi dikirim ke email kamu', 'success');
      return true;
    } catch {
      setErrorMsg('Gagal menghubungi server.');
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await requestCode();
    if (ok) {
      setCode('');
      setStep('code');
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!/^\d{6}$/.test(code)) {
      setErrorMsg('Masukkan 6 digit kode dari email.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Kode tidak valid.');
        return;
      }
      showToast('Berhasil masuk ke agentCoding', 'success');
      router.push(safeNext);
      router.refresh();
    } catch {
      setErrorMsg('Gagal memverifikasi kode.');
    } finally {
      setLoading(false);
    }
  }

  const isLogin = mode === 'login';
  const altHref = `${isLogin ? '/register' : '/login'}${
    safeNext !== '/' ? `?next=${encodeURIComponent(safeNext)}` : ''
  }`;

  return (
    <div className="min-h-screen bg-[#0A1128] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke beranda
        </Link>

        <div className="rounded-2xl bg-[#111933] border border-white/10 p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <BrandMark size="lg" />
            <div>
              <h1 className="text-xl font-bold text-white">
                {isLogin ? 'Masuk ke agentCoding' : 'Daftar Akun Baru'}
              </h1>
              <p className="text-xs text-[#94A3B8]">
                {step === 'email'
                  ? 'Kami kirim kode verifikasi ke email kamu'
                  : `Kode dikirim ke ${email.trim()}`}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200 leading-relaxed">
              {errorMsg}
            </div>
          )}

          {step === 'email' ? (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {!isLogin && (
                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nama panggilan atau lengkap"
                      className="w-full rounded-xl bg-[#0A1128] border border-white/10 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
                  <input
                    type="email"
                    required
                    autoFocus={isLogin}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-xl bg-[#0A1128] border border-white/10 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#F95E1B] focus:outline-none"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full justify-center" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Kirim Kode Verifikasi
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Kode 6 Digit
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full rounded-xl bg-[#0A1128] border border-white/10 pl-10 pr-3.5 py-3 text-center font-mono text-xl tracking-[0.5em] text-white placeholder:text-[#475569] focus:border-[#F95E1B] focus:outline-none"
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full justify-center"
                disabled={loading || code.length !== 6}
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Verifikasi &amp; Masuk
              </Button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setErrorMsg(null);
                  }}
                  className="text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  Ganti email
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={() => void requestCode()}
                  className="text-[#F95E1B] hover:underline disabled:text-[#64748B] disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                >
                  {cooldown > 0 ? `Kirim ulang (${cooldown}d)` : 'Kirim ulang kode'}
                </button>
              </div>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-[#94A3B8]">
            {isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
            <Link href={altHref} className="text-[#F95E1B] hover:underline font-medium">
              {isLogin ? 'Daftar sekarang' : 'Masuk di sini'}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export function OtpAuthForm(props: OtpAuthFormProps) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#0A1128] flex items-center justify-center text-[#94A3B8] text-sm">
          Memuat...
        </div>
      }
    >
      <OtpAuthFormInner {...props} />
    </React.Suspense>
  );
}
