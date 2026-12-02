import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ProgressProps extends React.ProgressHTMLAttributes<HTMLProgressElement> {
  value: number;
  max?: number;
  label?: string;
}

export function Progress({ value, max = 100, label, className, ...props }: ProgressProps) {
  const clamped = Math.max(0, Math.min(max, value));

  return (
    <progress
      value={clamped}
      max={max}
      aria-label={label ?? 'Progress'}
      className={cn(
        'h-2 w-full appearance-none overflow-hidden rounded-full bg-muted',
        '[&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-muted',
        '[&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary [&::-webkit-progress-value]:transition-all [&::-webkit-progress-value]:duration-150',
        '[&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-primary',
        className,
      )}
      {...props}
    />
  );
}
