import { useEffect, useRef, useState } from 'react';

/** Which ends of a sideways strip have more to scroll to. */
export function useEdgeFade<T extends HTMLElement>(deps: unknown[]) {
  const ref = useRef<T>(null);
  const [fade, setFade] = useState({ start: false, end: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      setFade((old) => {
        const start = el.scrollLeft > 1;
        const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
        return old.start === start && old.end === end ? old : { start, end };
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, deps);
  return [ref, fade] as const;
}
/** Fades the ends of a strip that has more to scroll to. */
export const fadeMask = ({ start, end }: { start: boolean; end: boolean }) => {
  if (!start && !end) return undefined;
  const mask = `linear-gradient(to right, ${start ? 'transparent, #000 24px' : '#000'}, ${end ? '#000 calc(100% - 24px), transparent' : '#000'})`;
  return { maskImage: mask, WebkitMaskImage: mask };
};
