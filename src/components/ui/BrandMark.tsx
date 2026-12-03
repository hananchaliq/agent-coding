import { cn } from '@/lib/utils';

export function BrandMark({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'h-7 w-7',
    md: 'h-8 w-8',
    lg: 'h-10 w-10',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center shrink-0',
        sizes[size],
        className
      )}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className="h-full w-full drop-shadow-sm"
        aria-hidden="true"
      >
        {/* Inner glass squircle matching reference style */}
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="16"
          fill="#1B4D3E"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1.5"
        />
        {/* Minimalist computer monitor frame */}
        <rect x="13" y="14" width="38" height="27" rx="5" fill="#F1F5F9" />
        <rect x="16" y="17" width="32" height="21" rx="3" fill="#0B3527" />
        {/* Monitor stand */}
        <rect x="29" y="41" width="6" height="5" fill="#CBD5E1" />
        <rect x="23" y="46" width="18" height="3.5" rx="1.75" fill="#F1F5F9" />

        {/* Layered 3D Hexagon inside screen */}
        {/* Back/bottom layer */}
        <polygon
          points="32,21 41,25.5 41,33.5 32,38 23,33.5 23,25.5"
          fill="#059669"
        />
        {/* 3D Top face */}
        <polygon points="32,19 39.5,23 32,27 24.5,23" fill="#34D399" />
        {/* 3D Left face */}
        <polygon points="24.5,23 32,27 32,35.5 24.5,31.5" fill="#10B981" />
        {/* 3D Right face */}
        <polygon points="39.5,23 32,27 32,35.5 39.5,31.5" fill="#047857" />
        {/* Center core highlight */}
        <polygon points="32,24 35.5,26 32,28 28.5,26" fill="#F1F5F9" />
      </svg>
    </span>
  );
}
