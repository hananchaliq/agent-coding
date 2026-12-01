import * as React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'accent' | 'success' | 'muted' | 'outline';
}

export function Badge({
  className,
  variant = 'default',
  ...props
}: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[#151E3D] text-[#E2E8F0] border border-white/10',
    accent: 'bg-[#F95E1B]/15 text-[#FB923C] border border-[#F95E1B]/35',
    success: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
    muted: 'bg-white/5 text-[#94A3B8] border border-white/8',
    outline: 'bg-transparent text-[#94A3B8] border border-white/12',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
