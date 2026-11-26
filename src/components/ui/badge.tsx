import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

const estilos = cva('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', {
  variants: {
    variant: {
      neutral: 'bg-muted text-foreground/80',
      success: 'bg-success/10 text-success',
      warning: 'bg-warning/15 text-warning',
      danger: 'bg-danger/10 text-danger',
      info: 'bg-primary/10 text-primary',
    },
  },
  defaultVariants: { variant: 'neutral' },
});

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof estilos> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(estilos({ variant }), className)} {...props} />;
}
