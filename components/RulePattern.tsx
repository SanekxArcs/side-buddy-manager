import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import type { FolderRule } from '../core/model';

/** A rule's kind and pattern. The middle gives way first: rules of one site differ at the end. */
export function RulePattern({
  rule: { kind, pattern },
  dim,
}: {
  rule: Pick<FolderRule, 'kind' | 'pattern'>;
  dim?: boolean;
}) {
  const cut = pattern.replace(/\/$/, '').lastIndexOf('/');
  // A very long last part would leave no room for the site, so it is cut like any text.
  const at = cut > 0 && pattern.length - cut <= 24 ? cut : pattern.length;
  return (
    <span className={cn('flex min-w-0 flex-1', dim && 'text-muted-foreground')} title={pattern}>
      <span className="mr-1 shrink-0 text-muted-foreground">
        {t(kind === 'domain' ? 'Domain' : 'URL contains')}:
      </span>
      <span className="min-w-0 truncate">{pattern.slice(0, at)}</span>
      {at < pattern.length && <span className="shrink-0">{pattern.slice(at)}</span>}
    </span>
  );
}
