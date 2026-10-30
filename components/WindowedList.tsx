import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, ListItem } from './motion';

/** Shared default so the offsets memo is not invalidated by a fresh arrow on every render. */
const defaultSize = () => 28;

export function WindowedList<T>({
  items,
  itemKey,
  render,
  size = defaultSize,
  focusKey,
  focusToken,
}: {
  items: T[];
  itemKey: (item: T) => string;
  render: (item: T) => ReactNode;
  size?: (item: T) => number;
  focusKey?: string;
  focusToken?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ top: 0, height: 800 });
  const offsets = useMemo(() => {
    const out = [0];
    for (const item of items) out.push(out[out.length - 1]! + size(item));
    return out;
  }, [items, size]);
  const virtual = items.length > 300;
  useLayoutEffect(() => {
    const element = host.current,
      parent = element?.closest<HTMLElement>('[data-testid="tab-list-scroll"]');
    if (!element || !parent || !virtual) return;
    let frame = 0;
    const update = () => {
      const offset =
        element.getBoundingClientRect().top - parent.getBoundingClientRect().top + parent.scrollTop;
      const next = { top: Math.max(0, parent.scrollTop - offset), height: parent.clientHeight };
      setViewport((old) => (old.top === next.top && old.height === next.height ? old : next));
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    parent.addEventListener('scroll', schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(parent);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      parent.removeEventListener('scroll', schedule);
    };
  }, [virtual, items]);
  useLayoutEffect(() => {
    if (!virtual || !focusKey) return;
    const index = items.findIndex((item) => itemKey(item) === focusKey);
    const element = host.current,
      parent = element?.closest<HTMLElement>('[data-testid="tab-list-scroll"]');
    if (index < 0 || !element || !parent) return;
    const origin =
      element.getBoundingClientRect().top - parent.getBoundingClientRect().top + parent.scrollTop;
    parent.scrollTop = origin + offsets[index]!;
    setViewport({ top: offsets[index]!, height: parent.clientHeight });
    // A new snapshot must not continually pull the user's scroll back to a previous reveal.
  }, [virtual, focusKey, focusToken]);
  const find = (at: number) => {
    let lo = 0,
      hi = items.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (offsets[mid + 1]! <= at) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const start = virtual ? Math.max(0, find(viewport.top) - 10) : 0;
  const end = virtual
    ? Math.min(items.length, find(viewport.top + viewport.height) + 11)
    : items.length;
  return (
    <div ref={host} data-windowed={virtual ? 'true' : undefined}>
      {virtual && <div aria-hidden="true" style={{ height: offsets[start] }} />}
      {virtual ? (
        items.slice(start, end).map((item) => <div key={itemKey(item)}>{render(item)}</div>)
      ) : (
        // Small enough to animate: opened, closed and moved rows ease into place.
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <ListItem key={itemKey(item)}>{render(item)}</ListItem>
          ))}
        </AnimatePresence>
      )}
      {virtual && (
        <div aria-hidden="true" style={{ height: offsets[items.length]! - offsets[end]! }} />
      )}
    </div>
  );
}
