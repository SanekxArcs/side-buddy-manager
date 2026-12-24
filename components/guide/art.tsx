import type { CSSProperties, ReactNode } from 'react';
import { ArrowDown, ArrowRight, ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Building blocks for the guide illustrations: small copies of the real interface, drawn from
 * the same theme tokens so they follow the chosen theme, accent and language. The drawings are
 * decorative; the numbered list under each one carries the meaning for screen readers.
 */

/** The drawing surface: looks like a piece of the panel. */
export function Art({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'guide-art relative flex min-h-36 flex-col justify-center gap-1.5 overflow-hidden rounded-xl bg-background p-3 text-[11px] leading-4 ring-1 ring-foreground/10 select-none',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** The numbered pin that ties a spot in the drawing to a line of the list below it. */
export function Num({ n, className }: { n: number; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-[9px] leading-none font-bold text-primary-foreground tabular-nums ring-2 ring-background',
        className,
      )}
    >
      {n}
    </span>
  );
}

const corners = {
  tr: '-top-2 -right-2',
  tl: '-top-2 -left-2',
  br: '-right-2 -bottom-2',
  bl: '-bottom-2 -left-2',
} as const;

/** Outlines a piece of the drawing and hangs a numbered pin on its corner. */
export function Spot({
  n,
  at = 'tr',
  children,
  className,
}: {
  n: number;
  at?: keyof typeof corners;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'relative inline-flex min-w-0 items-center rounded-md outline-1 outline-offset-2 outline-primary/60 outline-dashed',
        className,
      )}
    >
      {children}
      <Num n={n} className={cn('absolute z-10', corners[at])} />
    </span>
  );
}

/** A site icon: a coloured square with a letter, so no image is loaded. */
export function Fav({
  letter,
  color,
  dim,
  live,
  className,
}: {
  letter: string;
  color: string;
  dim?: boolean;
  /** The small dot the tree puts on an open tab. */
  live?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <span
        className={cn(
          'flex size-3.5 items-center justify-center rounded-[4px] text-[8px] leading-none font-bold text-white',
          dim && 'opacity-45 saturate-50',
        )}
        style={{ backgroundColor: color }}
      >
        {letter}
      </span>
      {live && (
        <span className="absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full bg-primary ring-1 ring-background" />
      )}
    </span>
  );
}

/** A folder row of the tree: arrow, counter and a bold name. */
export function FolderRow({
  title,
  count,
  closed,
  end,
  className,
  tone = 'var(--primary)',
}: {
  title: string;
  count?: number;
  closed?: boolean;
  end?: ReactNode;
  className?: string;
  tone?: string;
}) {
  const Arrow = closed ? ChevronRight : ChevronDown;
  return (
    <div className={cn('flex h-6 min-w-0 items-center gap-1.5 rounded-md px-1', className)}>
      <Arrow className="size-3 shrink-0 text-muted-foreground" />
      {count !== undefined && (
        <span
          className="flex h-3.5 min-w-4 shrink-0 items-center justify-center rounded-[4px] px-0.5 text-[8px] leading-none font-bold"
          style={{
            color: tone,
            backgroundColor: `color-mix(in oklch, ${tone} 22%, transparent)`,
          }}
        >
          {count}
        </span>
      )}
      <span className="min-w-0 truncate font-semibold">{title}</span>
      {end && <span className="ml-auto flex shrink-0 items-center gap-1">{end}</span>}
    </div>
  );
}

/** A tab row: bright with a dot while the tab is open, dimmed when it is a saved link. */
export function TabRow({
  title,
  letter,
  color,
  saved,
  active,
  hover,
  end,
  className,
}: {
  title: string;
  letter: string;
  color: string;
  saved?: boolean;
  /** The tab Chrome is showing now. */
  active?: boolean;
  hover?: boolean;
  end?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative flex h-6 min-w-0 items-center gap-1.5 rounded-md px-1',
        active && 'bg-primary/10',
        hover && 'bg-card ring-1 ring-foreground/[0.06]',
        className,
      )}
    >
      {active && <span className="absolute top-1 bottom-1 left-0 w-0.5 rounded-full bg-primary" />}
      <Fav letter={letter} color={color} dim={saved} live={!saved} />
      <span className={cn('min-w-0 truncate', saved && 'text-muted-foreground')}>{title}</span>
      {end && <span className="ml-auto flex shrink-0 items-center gap-1">{end}</span>}
    </div>
  );
}

/** Indents its rows under a folder, with the guide line the tree draws. */
export function Nest({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('ml-[9px] min-w-0 border-l border-border pl-1.5', className)}>
      {children}
    </div>
  );
}

/** A small icon button as it sits in a toolbar or on a row. */
export function Tool({
  children,
  on,
  className,
}: {
  children: ReactNode;
  on?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground [&_svg]:size-3',
        on && 'bg-primary/15 text-primary',
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A segment of a switcher (footer views, bookmark tools, tracker views). */
export function Seg({
  children,
  on,
  className,
}: {
  children: ReactNode;
  on?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-[10px] leading-none whitespace-nowrap text-muted-foreground [&_svg]:size-3',
        on && 'active-fill font-medium text-foreground',
        className,
      )}
    >
      {children}
    </span>
  );
}

/** The rounded strip that holds segments. */
export function SegBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex min-w-0 items-center gap-0.5 rounded-lg bg-muted p-0.5',
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A status or kind badge. */
export function Tag({
  children,
  tone = 'var(--muted-foreground)',
  className,
}: {
  children: ReactNode;
  tone?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-4 shrink-0 items-center gap-1 rounded-full px-1.5 text-[9px] leading-none font-medium whitespace-nowrap',
        className,
      )}
      style={{
        color: `color-mix(in oklab, ${tone} 55%, var(--foreground))`,
        backgroundColor: `color-mix(in oklch, ${tone} 18%, transparent)`,
      }}
    >
      {children}
    </span>
  );
}

/** Small grey explanation inside a drawing. */
export function Note({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('text-[10px] leading-snug text-muted-foreground', className)}>
      {children}
    </span>
  );
}

/** An arrow with words on it: what happens between two states. */
export function Flow({
  children,
  down,
  className,
}: {
  children?: ReactNode;
  down?: boolean;
  className?: string;
}) {
  const Arrow = down ? ArrowDown : ArrowRight;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] leading-tight font-medium text-primary',
        className,
      )}
    >
      <Arrow className="size-3.5 shrink-0" strokeWidth={2.5} />
      {children}
    </span>
  );
}

/** A lifted card inside a drawing (a menu, a search box, a task). */
export function Card({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn('min-w-0 rounded-lg bg-card p-1.5 ring-1 ring-foreground/[0.08]', className)}
      style={style}
    >
      {children}
    </div>
  );
}

/** A key cap, for shortcuts. */
export function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] border border-border bg-muted px-1 font-sans text-[9px] leading-none font-medium text-foreground">
      {children}
    </kbd>
  );
}

/** One tab of a Chrome tab strip. */
export function StripTab({ color, wide }: { color: string; wide?: boolean }) {
  return (
    <span
      className={cn(
        'flex h-4 min-w-0 items-center rounded-t-[4px] bg-muted px-[3px]',
        wide ? 'w-9 shrink-0 gap-1' : 'flex-1',
      )}
    >
      <span className="size-1.5 shrink-0 rounded-[2px]" style={{ backgroundColor: color }} />
      {wide && <span className="h-0.5 flex-1 rounded-full bg-muted-foreground/40" />}
    </span>
  );
}

/** Site colours used across the drawings. */
export const site = {
  github: '#57606a',
  figma: '#f24e1e',
  notion: '#37352f',
  docs: '#4285f4',
  youtube: '#e62117',
  jira: '#2684ff',
  gmail: '#d93025',
  slack: '#611f69',
  mdn: '#0d7a5f',
  wiki: '#7a7f87',
  spotify: '#1db954',
} as const;
