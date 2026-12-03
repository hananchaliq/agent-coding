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
        {/* Inner glass squircle matching reference icon */}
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
        {/* Spec & Code blueprint card */}
        <rect x="16" y="15" width="32" height="34" rx="5" fill="#F1F5F9" />
        {/* Emerald left spine */}
        <path
          d="M16 20C16 17.2386 18.2386 15 21 15H23V49H21C18.2386 49 16 46.7614 16 44V20Z"
          fill="#059669"
        />
        {/* Emerald bookmark ribbon */}
        <path d="M38 15H44V26L41 23.5L38 26V15Z" fill="#10B981" />
        {/* Primary dark emerald spec bar */}
        <rect x="27" y="24" width="13" height="3.5" rx="1.75" fill="#064E3B" />
        {/* Secondary slate spec/code bars */}
        <rect x="27" y="31" width="15" height="3.5" rx="1.75" fill="#94A3B8" />
        <rect x="27" y="38" width="10" height="3.5" rx="1.75" fill="#94A3B8" />
      </svg>
    </span>
  );
}
