import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import {
  AnimatePresence,
  LazyMotion,
  MotionConfig,
  domMax,
  m,
  useIsPresent,
  useReducedMotion,
  type Transition,
} from 'motion/react';
import { cn } from '../lib/utils';

export { AnimatePresence, m, useIsPresent };

/** Short and calm: the panel is a work tool, motion only explains what changed. */
export const quick: Transition = { duration: 0.16, ease: [0.2, 0, 0, 1] };
/** Snappy, no overshoot: rows and tiles settling into a new place. */
export const settle: Transition = { type: 'spring', stiffness: 520, damping: 42, mass: 0.7 };

/** One feature bundle for the whole panel; honours the OS "reduce motion" setting. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user" transition={quick}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

/**
 * Height in and out. Clipping only lasts while it moves, so focus rings, drop lines
 * and the active-tab bar are not cut off at rest. "Reduce motion" keeps only the fade.
 */
const grow = {
  initial: { height: 0, opacity: 0, overflow: 'hidden' },
  animate: { height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } },
  exit: { height: 0, opacity: 0, overflow: 'hidden' },
} as const;
const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } as const;
const useGrow = () => (useReducedMotion() ? fade : grow);

/** Opens and closes its content by height. Mounts nothing while closed, like `open && …`. */
export function Collapse({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const motion = useGrow();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <m.div key="collapse" className={className} {...motion}>
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}

/**
 * A list entry that grows in, slides when the order changes and shrinks out.
 * Use inside `<AnimatePresence initial={false}>`; a leaving entry is inert so focus
 * and clicks only reach live rows.
 */
export function ListItem({ className, children, ...props }: ComponentProps<typeof m.div>) {
  const present = useIsPresent();
  const motion = useGrow();
  return (
    <m.div
      layout="position"
      className={className}
      {...motion}
      transition={{ ...quick, layout: settle }}
      inert={!present}
      data-exiting={present ? undefined : true}
      {...props}
    >
      {children}
    </m.div>
  );
}

/** `ListItem` for a `<ul>`. Padding belongs on the content: on the row it would not shrink. */
export function ListRow({ children, ...props }: ComponentProps<typeof m.li>) {
  const present = useIsPresent();
  const motion = useGrow();
  return (
    <m.li {...motion} inert={!present} data-exiting={present ? undefined : true} {...props}>
      {children}
    </m.li>
  );
}

/** A changing number eases in from above; the first value shows without motion. */
export function Ticker({ value, className }: { value: ReactNode; className?: string }) {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  return (
    <m.span
      key={String(value)}
      className={cn('inline-block', className)}
      initial={mounted.current ? { y: -4, opacity: 0 } : false}
      animate={{ y: 0, opacity: 1 }}
    >
      {value}
    </m.span>
  );
}

/** Background that slides between the buttons of one group: put it in the active button. */
export function Pill({ id, className }: { id: string; className?: string }) {
  return (
    <m.span
      layoutId={id}
      aria-hidden="true"
      className={cn('active-fill absolute inset-0 -z-10 rounded-md', className)}
      transition={settle}
    />
  );
}

/**
 * Eases its height to fit the content, so swapping what is inside (the pinned grid for
 * an opened folder) does not jump the list below. Clips only while it moves.
 */
export function AutoHeight({ children, className }: { children: ReactNode; className?: string }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | 'auto'>('auto');
  const [moving, setMoving] = useState(false);
  useLayoutEffect(() => {
    const element = inner.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <m.div
      className={cn(moving && 'overflow-hidden', className)}
      initial={false}
      animate={{ height }}
      transition={settle}
      onAnimationStart={() => setMoving(true)}
      onAnimationComplete={() => setMoving(false)}
    >
      <div ref={inner} className="relative">
        {children}
      </div>
    </m.div>
  );
}
