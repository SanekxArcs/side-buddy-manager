import type { ReactNode } from 'react';

export function Page({ title, description, actions, children }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-4xl px-3 pt-3 pb-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-sm font-semibold tracking-tight">{title}</h1>
          {description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}

/** "How does this work" panel with concrete examples, folded so it never pushes results away. */
export function Explainer({ title, examples, children }: { title: string; examples: { label: ReactNode; text: ReactNode }[]; children?: ReactNode }) {
  return (
    <details className="settings-more group mb-3 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
      <summary className="cursor-pointer font-medium text-foreground transition-colors">{title}</summary>
      {children ? <div className="pt-2 leading-relaxed">{children}</div> : null}
      <ul className="mt-2 space-y-1.5">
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
