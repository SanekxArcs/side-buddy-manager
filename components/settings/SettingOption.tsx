import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { Collapse } from '../motion';

/**
 * A setting that says what each choice does instead of hiding it behind "Learn more": two
 * cards, Off and On, each with an optional small drawing of the panel. The card that matches
 * the current value is outlined.
 */
export function SettingOption({
  id,
  label,
  control,
  summary,
  off,
  on,
  onLabel,
  active,
  preview,
  children,
}: {
  id: string;
  label: string;
  control: ReactNode;
  summary?: string;
  /** What happens while the setting is off. */
  off?: string;
  /** What happens while it is on (or set to a time). */
  on?: string;
  /** Title of the "on" card when the control is a choice of times rather than a switch. */
  onLabel?: string;
  /** Whether the setting is on now; outlines the matching card. */
  active?: boolean;
  /** Small drawings of the panel for each state. */
  preview?: { off: ReactNode; on: ReactNode; legend?: LegendItem[] };
  children?: ReactNode;
}) {
  return (
    <div className="settings-row space-y-2" data-setting={id}>
      <div className="space-y-1">
        <div className="setting-line">
          <label htmlFor={id} className="text-xs leading-tight font-medium">
            {label}
          </label>
          <div className="setting-control">{control}</div>
        </div>
        {summary && <p className="text-2xs leading-snug text-muted-foreground">{summary}</p>}
      </div>
      {(off || on) && (
        <div className="grid grid-cols-1 gap-1.5 min-[300px]:grid-cols-2">
          {(
            [
              [false, t('Off'), off, preview?.off],
              [true, onLabel ?? t('On'), on, preview?.on],
            ] as const
          ).map(([state, title, text, art]) => {
            const current = active === state;
            return (
              <div
                key={String(state)}
                className={cn(
                  'setting-state min-w-0 space-y-1.5 rounded-lg p-1.5 transition-[box-shadow,background-color] duration-150',
                  current
                    ? 'bg-primary/[0.06] ring-1 ring-primary/50'
                    : 'ring-1 ring-foreground/[0.07]',
                )}
              >
                <p className="flex items-center gap-1.5 text-[10px] leading-none font-semibold tracking-wide uppercase">
                  <span
                    aria-hidden
                    className={cn(
                      'size-1.5 rounded-full',
                      state ? 'bg-primary' : 'bg-muted-foreground/50',
                    )}
                  />
                  <span
                    className={cn(
                      'min-w-min [overflow-wrap:break-word]',
                      current ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {title}
                  </span>
                  {current && (
                    <span className="ml-auto shrink-0 text-[9px] font-medium tracking-normal text-primary normal-case">
                      {t('Now')}
                    </span>
                  )}
                </p>
                {art && <MiniArt>{art}</MiniArt>}
                {text && <p className="text-[10.5px] leading-snug text-muted-foreground">{text}</p>}
              </div>
            );
          })}
        </div>
      )}
      {preview?.legend && <Legend items={preview.legend} />}
      {children}
    </div>
  );
}

/** One icon of a drawing and what it does in the real panel. */
export type LegendItem = { icon: ReactNode; label: string; text: string };

/** "What the icons mean": the drawings use the panel's real icons, so name each one. */
export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <div className="space-y-1 rounded-lg bg-muted/40 px-2 py-1.5">
      <p className="text-[10px] leading-none font-semibold tracking-wide text-muted-foreground uppercase">
        {t('What the icons mean')}
      </p>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.label} className="flex items-start gap-1.5 text-[10.5px] leading-snug">
            <span
              aria-hidden
              className="mt-px flex size-4 shrink-0 items-center justify-center rounded text-foreground [&_svg]:size-3"
            >
              {item.icon}
            </span>
            <span className="min-w-0">
              <span className="font-medium">{item.label}</span>
              <span className="text-muted-foreground"> — {item.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The drawing surface of a state card: a small piece of the panel. */
export function MiniArt({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex min-h-16 flex-col justify-center gap-0.5 overflow-hidden rounded-md bg-background p-1.5 text-[10px] leading-4 ring-1 ring-foreground/10 select-none',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * One accordion section of the Behaviour page: an icon, a title, a line about what is inside
 * and how many of its settings are on. Several can be open at once; the choice is remembered.
 */
export function SettingsSection({
  id,
  icon,
  title,
  description,
  enabled,
  total,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  description: string;
  /** How many of the section's settings are on. */
  enabled?: number;
  total?: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(() => readOpen().includes(id));
  const toggle = () => {
    setOpen(!open);
    writeOpen(id, !open);
  };
  const body = `settings-section-${id}`;
  return (
    <section className="settings-card overflow-hidden" aria-labelledby={body + '-title'}>
      <h3 className="m-0">
        <button
          id={body + '-title'}
          aria-expanded={open}
          aria-controls={body}
          onClick={toggle}
          className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left max-[260px]:gap-1.5 transition-colors duration-150 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-3.5">
            {icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs leading-tight font-semibold">{title}</span>
            <span className="mt-0.5 block text-2xs leading-snug font-normal text-muted-foreground">
              {description}
            </span>
          </span>
          {total !== undefined && enabled !== undefined && (
            <span
              className={cn(
                'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] leading-none font-medium tabular-nums',
                enabled ? 'bg-primary/12 text-foreground' : 'bg-muted text-muted-foreground',
              )}
              title={t('{0} of {1} on', [enabled, total])}
            >
              <span aria-hidden>
                {enabled}/{total}
              </span>
              <span className="sr-only">{t('{0} of {1} on', [enabled, total])}</span>
            </span>
          )}
          <ChevronDown
            aria-hidden
            className={cn(
              'size-3.5 shrink-0 text-muted-foreground transition-transform duration-200',
              open && 'rotate-180',
            )}
          />
        </button>
      </h3>
      <Collapse open={open}>
        <div id={body} className="settings-section-body">
          {children}
        </div>
      </Collapse>
    </section>
  );
}

const OPEN_KEY = 'nested-settings-open';
function readOpen(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}
function writeOpen(id: string, open: boolean) {
  try {
    const rest = readOpen().filter((v) => v !== id);
    localStorage.setItem(OPEN_KEY, JSON.stringify(open ? [...rest, id] : rest));
  } catch {
    // Remembering open sections is a convenience; the page works without it.
  }
}
