'use client';

import * as React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error('[GlobalError]', error);
  }, [error]);

  return (
    <html lang="id" data-theme="emerald" className="dark">
      <body className="min-h-screen flex items-center justify-center bg-[#090B0E] text-[#F8FAFC] px-4 font-sans">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#11161D] p-6 text-center space-y-4 shadow-2xl">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#8B5CF6]/35 bg-[#8B5CF6]/15">
            <AlertTriangle className="h-6 w-6 text-[#8B5CF6]" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold">Aplikasi perlu dimuat ulang</h2>
            <p className="text-xs sm:text-sm text-[#94A3B8]">
              {error.message || 'Terjadi kesalahan sistem. Klik tombol di bawah untuk memulihkan sesi.'}
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] hover:bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang Aplikasi
          </button>
        </div>
      </body>
    </html>
  );
}
