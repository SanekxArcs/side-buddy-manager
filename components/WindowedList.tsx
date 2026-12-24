import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, ListItem } from './motion';
import { rowOffsets, shouldWindow, windowRange, WINDOW_THRESHOLD } from '../lib/windowing';

/** Shared default so the offsets memo is not invalidated by a fresh arrow on every render. */
const defaultSize = () => 28;
const TAB_LIST_SCROLL = '[data-testid="tab-list-scroll"]';

/** Room taken at the top of the scroller by the pins, which stay in view. */
export const pinsHeight = (list: Element) =>
  parseFloat(getComputedStyle(list).getPropertyValue('--pins-height')) || 0;

export function WindowedList<T>({
  items,
  itemKey,
  render,
  size = defaultSize,
  focusKey,
  focusToken,
  threshold = WINDOW_THRESHOLD,
  scrollParent = TAB_LIST_SCROLL,
}: {
  items: T[];
  itemKey: (item: T) => string;
  render: (item: T) => ReactNode;
  size?: (item: T) => number;
  focusKey?: string;
  focusToken?: string;
  /** Longer lists are windowed; shorter ones render every row with motion. */
  threshold?: number;
  /** Selector of the scrolling ancestor the window follows. */
  scrollParent?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ top: 0, height: 800 });
  const offsets = useMemo(() => rowOffsets(items, size), [items, size]);
  const virtual = shouldWindow(items.length, threshold);
  useLayoutEffect(() => {
    const element = host.current,
      parent = element?.closest<HTMLElement>(scrollParent);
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
    // What sits above the list in the same scroller (the task card, the pins) can grow or fold.
    for (const child of parent.children) observer.observe(child);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      parent.removeEventListener('scroll', schedule);
    };
  }, [virtual, items, scrollParent]);
  useLayoutEffect(() => {
    if (!virtual || !focusKey) return;
    const index = items.findIndex((item) => itemKey(item) === focusKey);
    const element = host.current,
      parent = element?.closest<HTMLElement>(scrollParent);
    if (index < 0 || !element || !parent) return;
    const origin =
      element.getBoundingClientRect().top - parent.getBoundingClientRect().top + parent.scrollTop;
    parent.scrollTop = origin + offsets[index]! - pinsHeight(parent);
    setViewport({ top: offsets[index]!, height: parent.clientHeight });
    // A new snapshot must not continually pull the user's scroll back to a previous reveal.
  }, [virtual, focusKey, focusToken]);
  const { start, end } = virtual
    ? windowRange(offsets, viewport.top, viewport.height)
    : { start: 0, end: items.length };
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
