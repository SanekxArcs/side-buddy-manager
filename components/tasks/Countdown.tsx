import { useState } from 'react';

/** When a ticked entry was ticked and when it leaves the list, in epoch milliseconds. */
export interface Leaving {
  from: number;
  until: number;
}

/**
 * A ring around a ticked box that runs out as the entry's time in the list does. The parent
 * must be positioned. With "reduce motion" the ring stays whole until the entry leaves.
 */
export function Countdown({
  leaving,
  color,
  square,
}: {
  leaving: Leaving;
  color: string;
  /** Follows a rounded square box instead of a round one. */
  square?: boolean;
}) {
  // Read once: a ring shown again after a list switch or a fold goes on from where it was.
  const [delay] = useState(() => leaving.from - Date.now());
  const shape = {
    d: square
      ? 'M11 1H15A6 6 0 0 1 21 7V15A6 6 0 0 1 15 21H7A6 6 0 0 1 1 15V7A6 6 0 0 1 7 1Z'
      : 'M11 1A10 10 0 0 1 11 21A10 10 0 0 1 11 1Z',
    pathLength: 1,
  };
  return (
    <svg
      viewBox="0 0 22 22"
      aria-hidden="true"
      data-countdown
      className="pointer-events-none absolute top-1/2 left-1/2 size-[22px] -translate-1/2"
      fill="none"
      stroke={color}
      strokeWidth={2}
    >
      <path {...shape} opacity={0.2} />
      <path
        {...shape}
        className="countdown-ring"
        style={{
          animationDuration: `${leaving.until - leaving.from}ms`,
          animationDelay: `${delay}ms`,
        }}
      />
    </svg>
  );
}
