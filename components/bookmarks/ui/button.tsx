import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../../lib/bookmarks/utils';

const variants = {
  // Disabled primary reads as off, as everywhere else in the panel: outline, muted text.
  primary:
    'bg-primary text-primary-foreground hover:bg-primary/90 disabled:border disabled:border-border disabled:bg-transparent disabled:text-muted-foreground',
  secondary:
    'border border-border bg-background text-foreground hover:bg-muted disabled:opacity-50',
  ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40',
  danger:
    'border border-border bg-background text-destructive-text hover:bg-destructive/10 disabled:opacity-50',
};

const sizes = {
  sm: 'h-7 gap-1.5 rounded-md px-2.5 text-xs',
  md: 'h-7 gap-2 rounded-md px-3 text-xs',
  lg: 'h-9 gap-2 rounded-lg px-4 text-sm',
};

const iconSizes = {
  sm: 'size-7 rounded-md',
  md: 'size-7 rounded-md',
  lg: 'size-9 rounded-lg',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  icon?: boolean;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    icon,
    loading,
    disabled,
    className,
    children,
    type = 'button',
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors select-none [&_svg]:size-4 [&_svg]:shrink-0',
        variants[variant],
        icon ? iconSizes[size] : sizes[size],
        size === 'sm' && '[&_svg]:size-3.5',
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="animate-spin" /> : null}
      {loading && icon ? null : children}
    </button>
  );
});
