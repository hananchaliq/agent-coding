'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useToast } from '@/components/ui/Toast';

interface CodeBlockProps {
  code: string;
  language?: string;
}

export function CodeBlock({ code, language = 'text' }: CodeBlockProps) {
  const { theme } = useTheme();
  const { showToast } = useToast();
  const [html, setHtml] = React.useState<string>('');
  const [copied, setCopied] = React.useState(false);
  const isLight = theme === 'ivory';

  React.useEffect(() => {
    let active = true;
    const normalizedLang = language.toLowerCase() || 'text';
    const supported = [
      'sql',
      'typescript',
      'ts',
      'tsx',
      'jsx',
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
      'python',
      'py',
      'prisma',
    ];
    const lang = supported.includes(normalizedLang) ? normalizedLang : 'text';

    (async () => {
      try {
        const { codeToHtml } = await import('shiki');
        const highlighted = await codeToHtml(code, {
          lang,
          theme: isLight ? 'github-light' : 'github-dark',
        });
        if (active) setHtml(highlighted);
      } catch {
        // Gunakan fallback plain <pre>
      }
    })();

    return () => {
      active = false;
    };
  }, [code, language, isLight]);

  async function handleCopy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    showToast('Kode berhasil disalin', 'success');
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className={
        isLight
          ? 'my-3.5 rounded-xl border border-[var(--border-strong)] bg-[#F1F5F9] overflow-hidden shadow-xs'
          : 'my-3.5 rounded-xl border border-[var(--border-subtle)] bg-[#0D1117] overflow-hidden'
      }
    >
      <div
        className={
          isLight
            ? 'flex items-center justify-between px-3.5 py-2 border-b border-[var(--border-subtle)] bg-[var(--surface-1)]'
            : 'flex items-center justify-between px-3.5 py-2 border-b border-white/10 bg-[#161B22]'
        }
      >
        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          {copied ? (
            <Check className="h-3 w-3 text-[var(--accent)]" />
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
        <pre
          className={
            isLight
              ? 'overflow-x-auto p-3.5 text-xs font-mono text-[#0F172A]'
              : 'overflow-x-auto p-3.5 text-xs font-mono text-[#E2E8F0]'
          }
        >
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}
