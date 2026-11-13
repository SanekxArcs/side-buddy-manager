import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/** A bookmark tool page. The tool switcher above already names it, so the title is for screen readers. */
export function Page({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-4xl px-2 pt-3 pb-6">
      <h1 className="sr-only">{title}</h1>
      {description || actions ? (
        <div className="mb-3 flex items-start justify-between gap-3">
          {description ? (
            // With an action beside it, the first line sits on the button's midline.
            <p
              className={cn(
                'min-w-0 text-xs text-pretty text-muted-foreground',
                actions && 'pt-1.5',
              )}
            >
              {description}
            </p>
          ) : null}
          {actions}
        </div>
      ) : null}
      {children}
    </div>
  );
}

/** "How does this work" panel with concrete examples, folded so it never pushes results away. */
export function Explainer({
  title,
  examples,
  children,
}: {
  title: string;
  examples: { label: ReactNode; text: ReactNode }[];
  children?: ReactNode;
}) {
  return (
    <details className="group text-xs text-muted-foreground">
      <summary className="flex h-7 w-fit cursor-pointer list-none items-center gap-1.5 rounded-md font-medium transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-3.5 transition-transform duration-150 group-open:rotate-90"
        />
        {title}
      </summary>
      {children ? <div className="pt-1 pl-5 leading-relaxed">{children}</div> : null}
      <ul className="mt-2 space-y-1.5 pl-5">
        {examples.map((e, i) => (
          <li key={i} className="flex flex-wrap gap-x-2 gap-y-0.5 leading-snug">
            <span className="shrink-0 font-medium text-foreground">{e.label}</span>
            <span className="min-w-0 basis-48 flex-1">{e.text}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
