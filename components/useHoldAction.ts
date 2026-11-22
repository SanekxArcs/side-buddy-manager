import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';

/** Pointer travel that turns a hold into a drag. */
const MOVE_TOLERANCE = 5;

/**
 * Press and hold to run an action. Nothing shows for the first `delay` ms, so a plain
 * click never flashes the hold feedback; after that `progress` runs from 0 to 1 until the
 * action fires at `duration` ms. The click that ends a completed hold is consumed.
 */
export function useHoldAction(
  onHold: (() => void) | undefined,
  { delay = 300, duration = 1000 }: { delay?: number; duration?: number } = {},
) {
  const frame = useRef<number | undefined>(undefined);
  const origin = useRef<{ x: number; y: number } | undefined>(undefined);
  const suppressClick = useRef(false);
  const action = useRef(onHold);
  action.current = onHold;
  /** Undefined while no hold feedback is shown. */
  const [progress, setProgress] = useState<number>();

  const stop = () => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    origin.current = undefined;
    setProgress(undefined);
  };
  useEffect(() => {
    const stopHidden = () => {
      if (document.hidden) stop();
    };
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stopHidden);
    return () => {
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stopHidden);
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, []);
  // Turning the action off mid-hold (edit mode, tab closed elsewhere) ends the hold.
  const enabled = !!onHold;
  useEffect(() => {
    if (!enabled) stop();
  }, [enabled]);

  const handlers = {
    onPointerDown: (event: PointerEvent) => {
      suppressClick.current = false;
      stop();
      if (
        !action.current ||
        event.button !== 0 ||
        !event.isPrimary ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      origin.current = { x: event.clientX, y: event.clientY };
      const started = performance.now();
      const tick = () => {
        const elapsed = performance.now() - started;
        if (elapsed >= duration) {
          suppressClick.current = true;
          stop();
          action.current?.();
          return;
        }
        if (elapsed >= delay) setProgress((elapsed - delay) / (duration - delay));
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    },
    onPointerMove: (event: PointerEvent) => {
      const start = origin.current;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_TOLERANCE)
        stop();
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
  };
  /** True for the pointer click that ends a completed hold; keyboard clicks have detail 0. */
  const consumeClick = (event: MouseEvent) => {
    const consume = suppressClick.current && event.detail !== 0;
    suppressClick.current = false;
    return consume;
  };
  return { progress, handlers, stop, consumeClick };
}
