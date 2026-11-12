import { cn } from '../../lib/utils';
import { iconId } from '../../lib/task-icons';

/** A task's emoji or uploaded picture; nothing when it has neither. */
export function TaskIcon({
  icon,
  icons,
  className,
}: {
  icon?: string;
  icons: Record<string, string>;
  className?: string;
}) {
  if (!icon) return null;
  const id = iconId(icon);
  if (!id)
    return (
      <span
        aria-hidden="true"
        className={cn('inline-flex shrink-0 items-center justify-center leading-none', className)}
      >
        {icon}
      </span>
    );
  const data = icons[id];
  return data ? (
    <img src={data} alt="" className={cn('shrink-0 rounded-md object-cover', className)} />
  ) : (
    <span aria-hidden="true" className={cn('shrink-0 rounded-md bg-muted', className)} />
  );
}
