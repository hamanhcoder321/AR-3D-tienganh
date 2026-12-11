'use client';

import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils/cn';

interface ChipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  variant?: 'default' | 'tab';
}

export default function ChipButton({
  active = false,
  variant = 'default',
  className,
  type = 'button',
  ...props
}: ChipButtonProps) {
  const baseClass =
    variant === 'tab'
      ? 'min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors'
      : 'min-h-[34px] shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors';

  const stateClass = active
    ? 'bg-cyan-400 text-slate-950 shadow-sm shadow-cyan-400/40'
    : variant === 'tab'
      ? 'border border-slate-800 bg-slate-900 text-slate-300 active:bg-slate-800'
      : 'bg-slate-800/90 text-slate-300 active:bg-slate-700';

  return <button type={type} className={cn(baseClass, stateClass, className)} {...props} />;
}
