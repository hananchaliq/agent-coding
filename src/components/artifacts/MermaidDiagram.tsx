'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Check,
  Code,
  Copy,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

interface MermaidDiagramProps {
  chart: string;
}

export function MermaidDiagram({ chart }: MermaidDiagramProps) {
  const { showToast } = useToast();
  const [svg, setSvg] = React.useState<string>('');
  const [error, setError] = React.useState<string | null>(null);
  const [zoom, setZoom] = React.useState<number>(1);
  const [showRaw, setShowRaw] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const idRef = React.useRef(
    `mmd-${Math.random().toString(36).slice(2, 10)}`
  );

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        const mermaid = (await import('mermaid')).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: 'dark',
          securityLevel: 'loose',
          themeVariables: {
            primaryColor: '#151E3D',
            primaryTextColor: '#F8FAFC',
            primaryBorderColor: '#F95E1B',
            lineColor: '#94A3B8',
            secondaryColor: '#111933',
            tertiaryColor: '#0A1128',
            background: '#0A1128',
          },
        });
        const uniqueId = `${idRef.current}-${Date.now()}`;
        const { svg: rendered } = await mermaid.render(uniqueId, chart.trim());
        if (active) {
          setSvg(rendered);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Diagram Mermaid tidak dapat dirender otomatis'
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [chart]);

  async function handleCopy() {
    await navigator.clipboard.writeText(chart);
    setCopied(true);
    showToast('Kode Mermaid disalin', 'success');
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="my-4 rounded-2xl border border-white/10 bg-[#0A1128] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b border-white/8 bg-[#111933]">
        <span className="text-[11px] font-mono font-semibold text-[#FDBA74]">
          Diagram Interaktif Mermaid
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/8 hover:text-white cursor-pointer"
            title="Perkecil"
            aria-label="Perkecil diagram"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="text-[11px] font-mono text-[#94A3B8] min-w-[42px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/8 hover:text-white cursor-pointer"
            title="Perbesar"
            aria-label="Perbesar diagram"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/8 hover:text-white cursor-pointer"
            title="Reset zoom"
            aria-label="Reset zoom"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/8 hover:text-white cursor-pointer"
            title="Lihat kode Mermaid"
            aria-label="Lihat kode Mermaid"
          >
            <Code className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[#CBD5E1] hover:bg-white/8 hover:text-white cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            Salin
          </button>
        </div>
      </div>

      {error || showRaw ? (
        <div className="p-4 space-y-2">
          {error && (
            <div className="flex items-center gap-2 text-xs text-amber-300 mb-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Menampilkan sumber Mermaid karena sintaks perlu penyesuaian.
              </span>
            </div>
          )}
          <pre className="overflow-x-auto rounded-xl bg-[#0D142B] p-3 text-xs font-mono text-[#E2E8F0]">
            {chart}
          </pre>
        </div>
      ) : svg ? (
        <div className="overflow-auto p-4 max-h-[480px]">
          <div
            style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
            className="inline-block min-w-full transition-transform duration-150"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      ) : (
        <div className="p-6 text-center text-xs text-[#94A3B8]">
          Merender diagram Mermaid...
        </div>
      )}
    </div>
  );
}
