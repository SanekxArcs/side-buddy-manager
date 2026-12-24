import { type ReactNode } from 'react';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { cn } from '../lib/utils';
import { ancestors, type State, type TreeNode } from '../core/model';
import { t } from '../lib/i18n';

export function IconButton({
  label,
  children,
  onClick,
  disabled,
  className,
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          className={cn('text-muted-foreground', className)}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="px-2 py-1 text-[10px]">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
export function CompactSelect({
  label,
  value,
  onChange,
  items,
  disabled,
  className,
  prefix,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  items: { id: string; label: string }[];
  disabled?: boolean;
  className?: string;
  /** Drawn before the value, such as a workspace colour dot. */
  prefix?: ReactNode;
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label={label} className={cn('compact-select min-w-0', className)}>
        {prefix}
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="end"
        collisionPadding={8}
        className="max-h-60 min-w-36 min-w-(--radix-select-trigger-width)"
      >
        <div className="max-w-[max(16rem,var(--radix-select-trigger-width))]">
          {items.map((item) => (
            <SelectItem
              key={item.id}
              value={item.id}
              data-value={item.id}
              className="min-h-7 rounded-md py-1 text-xs"
            >
              <span className="truncate">{item.label}</span>
            </SelectItem>
          ))}
        </div>
      </SelectContent>
    </Select>
  );
}

/** Full path label for a container: "Workspace · Workspace root" or "Parent / Child". */
export function containerLabel(state: State, n: TreeNode): string {
  return n.type === 'workspace'
    ? `${n.title} · ${t('Workspace root')}`
    : ancestors(state, n.id)
        .reverse()
        .map((p) => p.title)
        .join(' / ');
}
