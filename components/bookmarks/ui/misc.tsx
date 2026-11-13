import { useState, type ReactNode } from 'react';
import { Switch as SwitchPrimitive } from 'radix-ui';
import { Globe, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/bookmarks/utils';

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-4 animate-spin text-muted-foreground', className)} />;
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-[18px] shrink-0 items-center rounded px-1.5 text-2xs font-medium',
        tone === 'neutral' && 'bg-muted text-muted-foreground',
        tone === 'accent' && 'bg-primary/10 text-primary',
        tone === 'success' && 'bg-success/12 text-success',
        tone === 'warning' && 'bg-warning/12 text-warning',
        tone === 'danger' && 'bg-destructive/12 text-destructive',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded border border-border bg-card px-1 font-sans text-2xs text-muted-foreground">
      {children}
    </kbd>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  id,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  id?: string;
}) {
  return (
    <SwitchPrimitive.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      className="relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full bg-border-strong transition-colors data-[state=checked]:bg-primary"
    >
      <SwitchPrimitive.Thumb className="block size-3.5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-4 data-[state=checked]:bg-primary-fg" />
    </SwitchPrimitive.Root>
  );
}

const faviconBase = (browser.runtime.getURL as (path: string) => string)('/_favicon/');

/** Site icon from the browser's own favicon cache (no third-party requests). */
export function Favicon({
  url,
  size = 16,
  className,
}: {
  url: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed || !/^https?:/.test(url)) {
    return (
      <Globe
        className={cn('shrink-0 text-muted-foreground', className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <img
      src={`${faviconBase}?pageUrl=${encodeURIComponent(url)}&size=${size * 2}`}
      width={size}
      height={size}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('shrink-0 rounded-sm', className)}
    />
  );
}

export function EmptyState({
  icon,
  title,
  children,
  className,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}
    >
      {icon ? <div className="mb-3 text-muted-foreground [&_svg]:size-5">{icon}</div> : null}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {children ? (
        <div className="mt-1 max-w-xs text-xs text-muted-foreground">{children}</div>
      ) : null}
    </div>
  );
}

export function Callout({
  tone = 'neutral',
  icon,
  children,
  action,
  actionBelow,
}: {
  tone?: 'neutral' | 'danger' | 'warning';
  icon?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  /** Put the action under the text instead of beside it (for worded buttons). */
  actionBelow?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs',
        tone === 'neutral' && 'border-border bg-card text-muted-foreground',
        tone === 'warning' && 'border-warning/25 bg-warning/8 text-foreground',
        tone === 'danger' && 'border-destructive/25 bg-destructive/8 text-foreground',
      )}
    >
      {icon ? (
        <span
          className={cn(
            'mt-0.5 [&_svg]:size-3.5',
            tone === 'danger'
              ? 'text-destructive'
              : tone === 'warning'
                ? 'text-warning'
                : 'text-muted-foreground',
          )}
        >
          {icon}
        </span>
      ) : null}
      <div className="min-w-0 flex-1 leading-[1.125rem]">
        {children}
        {actionBelow && action ? <div className="mt-2">{action}</div> : null}
      </div>
      {actionBelow ? null : action}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  wrap,
  label,
  ...rest
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: ReactNode }[];
  className?: string;
  /** Separate chips that wrap onto a second line, so no option is ever cut off. */
  wrap?: boolean;
  /** Accessible name of the group. */
  label?: string;
} & { [data: `data-${string}`]: unknown }) {
  return (
    <div
      {...rest}
      role="radiogroup"
      aria-label={label}
      className={cn(
        'max-w-full justify-start',
        wrap
          ? 'flex flex-wrap gap-1.5'
          : 'inline-flex flex-nowrap gap-0.5 overflow-x-auto rounded-lg border border-border bg-card p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const at = options.findIndex((o) => o.value === value);
        const next =
          options[(at + (e.key === 'ArrowRight' ? 1 : options.length - 1)) % options.length]!;
        onChange(next.value);
        e.currentTarget.querySelector<HTMLElement>(`[data-seg="${next.value}"]`)?.focus();
      }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          data-seg={o.value}
          aria-checked={value === o.value}
          tabIndex={value === o.value ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex h-7 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground [&_svg]:size-3.5',
            wrap
              ? cn(
                  'rounded-full border border-border',
                  value === o.value && 'border-transparent bg-accent text-foreground',
                )
              : cn(
                  'rounded-md',
                  value === o.value &&
                    'bg-background text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.06)]',
                ),
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
