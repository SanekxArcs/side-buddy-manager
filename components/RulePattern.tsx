import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import type { FolderRule } from '../core/model';

type Rule = Pick<FolderRule, 'kind' | 'pattern'>;

export const ruleKind = (kind: Rule['kind']) => t(kind === 'domain' ? 'Domain' : 'URL contains');

/** Site and last part, "site.com/…/client-a": rules of one site differ at the end. */
export function shortPattern(pattern: string) {
  const parts = pattern.split('/');
  // A slash at the end belongs to the last part.
  const last = parts.at(-1) ? parts.at(-1)! : `${parts.at(-2) ?? ''}/`;
  const middle = parts.length - (parts.at(-1) ? 2 : 3);
  return parts[0] && middle > 0 && last.length <= 24 && pattern.length > 28
    ? `${parts[0]}/…/${last}`
    : pattern;
}

/** A rule's pattern on one line; its kind is said and shown in the tooltip. */
export function RulePattern({ rule: { kind, pattern }, dim }: { rule: Rule; dim?: boolean }) {
  return (
    <span
      className={cn('min-w-0 flex-1 truncate', dim && 'text-muted-foreground')}
      title={`${ruleKind(kind)}: ${pattern}`}
    >
      <span className="sr-only">{ruleKind(kind)}: </span>
      {shortPattern(pattern)}
    </span>
  );
}
