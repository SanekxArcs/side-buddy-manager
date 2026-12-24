import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './ui/button';
import { X } from 'lucide-react';

const HOLD_MS = 1500;

/** A short click keeps the normal action; a completed hold consumes that click. */
export function HoldToCloseButton({
  onHold,
  onClick,
  children,
  ...props
}: ComponentProps<typeof Button> & { onHold?: () => void }) {
  const frame = useRef<number | undefined>(undefined);
  const suppressClick = useRef(false);
  const action = useRef(onHold);
  action.current = onHold;
  const [ring, setRing] = useState<{ x: number; y: number; progress: number }>();

  const stop = () => {
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
    setRing(undefined);
  };
  const cancel = () => {
    if (frame.current !== undefined) suppressClick.current = true;
    stop();
  };
  useEffect(() => {
    const cancelHidden = () => {
      if (document.hidden) cancel();
    };
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', cancelHidden);
    return () => {
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', cancelHidden);
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, []);

  return (
    <>
      <Button
        {...props}
        onPointerDown={(event) => {
          suppressClick.current = false;
          if (
            !onHold ||
            event.button !== 0 ||
            !event.isPrimary ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
          )
            return;
          event.stopPropagation();
          const started = performance.now();
          setRing({ x: event.clientX, y: event.clientY, progress: 0 });
          const tick = () => {
            const progress = Math.min((performance.now() - started) / HOLD_MS, 1);
            if (progress === 1) {
              suppressClick.current = true;
              stop();
              action.current?.();
              return;
            }
            setRing((current) => current && { ...current, progress });
            frame.current = requestAnimationFrame(tick);
          };
          frame.current = requestAnimationFrame(tick);
        }}
        onPointerMove={(event) => {
          const { clientX: x, clientY: y } = event;
          if (frame.current !== undefined) setRing((current) => current && { ...current, x, y });
        }}
        onPointerUp={stop}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onBlur={cancel}
        onContextMenu={cancel}
        onClick={(event) => {
          // Only the pointer click that ends a hold is consumed; keyboard clicks have detail 0.
          const suppress = suppressClick.current && event.detail !== 0;
          suppressClick.current = false;
          if (suppress) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          onClick?.(event);
        }}
      >
        {ring ? <X className="size-3.5 text-destructive-text" /> : children}
      </Button>
      {ring &&
        createPortal(
          <svg
            data-hold-close-progress
            aria-hidden="true"
            width="44"
            height="44"
            viewBox="0 0 44 44"
            className="pointer-events-none fixed z-[10000] text-destructive-text"
            style={{ left: ring.x - 22, top: ring.y - 22 }}
          >
            <circle cx="22" cy="22" r="18" fill="none" stroke="var(--background)" strokeWidth="6" />
            <circle cx="22" cy="22" r="18" fill="none" stroke="var(--border)" strokeWidth="3" />
            <circle
              cx="22"
              cy="22"
              r="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={1 - ring.progress}
              strokeLinecap="round"
              transform="rotate(-90 22 22)"
            />
          </svg>,
          document.body,
        )}
    </>
  );
}
