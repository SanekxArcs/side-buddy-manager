import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import { pinsHeight } from './WindowedList';

/** Keep a keyboard entry point when virtualization unmounts the roving row. */
export function KeyboardTree({ children, ...props }: ComponentProps<'div'>) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = host.current!;
    const update = () => {
      const next = element.querySelector('[role="treeitem"][tabindex="0"]') ? -1 : 0;
      if (element.tabIndex !== next) element.tabIndex = next;
    };
    const observer = new MutationObserver(update);
    observer.observe(element, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['tabindex'],
    });
    update();
    return () => observer.disconnect();
  }, []);
  return (
    <div
      {...props}
      ref={host}
      role="tree"
      tabIndex={-1}
      onFocus={(event) => {
        if (event.target !== event.currentTarget) return;
        const rows = [
          ...event.currentTarget.querySelectorAll<HTMLElement>('[data-node-id][role="treeitem"]'),
        ];
        const list = event.currentTarget.closest('[data-testid="tab-list-scroll"]');
        const bounds = list?.getBoundingClientRect();
        const top = list ? bounds!.top + pinsHeight(list) : 0;
        const row =
          rows.find((row) => {
            const rect = row.getBoundingClientRect();
            return !bounds || (rect.top >= top && rect.bottom <= bounds.bottom);
          }) ?? rows[0];
        row?.focus({ preventScroll: true });
      }}
    >
      {children}
    </div>
  );
}
