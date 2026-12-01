'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

interface CodeBlockProps {
  code: string;
  language?: string;
}

export function CodeBlock({ code, language = 'text' }: CodeBlockProps) {
  const { showToast } = useToast();
  const [html, setHtml] = React.useState<string>('');
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const normalizedLang = language.toLowerCase() || 'text';
    const supported = [
      'sql',
      'typescript',
      'ts',
      'tsx',
      'javascript',
      'js',
      'json',
      'markdown',
      'md',
      'bash',
      'sh',
      'yaml',
      'css',
      'html',
    ];
    const lang = supported.includes(normalizedLang) ? normalizedLang : 'text';

    (async () => {
      try {
        const { codeToHtml } = await import('shiki');
        const highlighted = await codeToHtml(code, {
          lang,
          theme: 'github-dark',
        });
        if (active) setHtml(highlighted);
      } catch {
        // Gunakan fallback plain <pre>
      }
    })();

    return () => {
      active = false;
    };
  }, [code, language]);

  async function handleCopy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    showToast('Kode berhasil disalin', 'success');
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="my-3.5 rounded-xl border border-white/10 bg-[#0A1128] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/8 bg-[#111933]">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#94A3B8]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-[#CBD5E1] hover:bg-white/8 hover:text-white cursor-pointer"
        >
          {copied ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
          {copied ? 'Tersalin' : 'Salin'}
        </button>
      </div>

      {html ? (
        <div
          className="overflow-x-auto text-xs font-mono [&>pre]:!bg-transparent [&>pre]:p-3.5 [&>pre]:m-0"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="overflow-x-auto p-3.5 text-xs font-mono text-[#E2E8F0]">
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}
