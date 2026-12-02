import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-accent text-accent-foreground',
        neutral: 'border-border bg-secondary text-secondary-foreground',
        success:
          'border-[var(--status-success)]/25 bg-[var(--status-success-bg)] text-[var(--status-success)]',
        warning:
          'border-[var(--status-warning)]/25 bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
        error:
          'border-[var(--status-error)]/25 bg-[var(--status-error-bg)] text-[var(--status-error)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
