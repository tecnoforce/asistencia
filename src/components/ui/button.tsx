import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

const estilos = cva(
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-fg hover:bg-primary/90',
        secondary: 'bg-muted text-foreground hover:bg-muted/70',
        outline: 'border border-border bg-surface hover:bg-muted',
        danger: 'bg-danger text-danger-fg hover:bg-danger/90',
        ghost: 'hover:bg-muted',
      },
      size: {
        sm: 'px-3 text-sm',
        md: 'px-4 text-sm',
        lg: 'px-6 text-base',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof estilos> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(estilos({ variant, size }), className)} {...props} />;
}
