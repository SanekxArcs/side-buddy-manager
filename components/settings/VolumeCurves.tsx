import { useState } from 'react';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { positionToGain } from '../../lib/perceptual-volume';
import type { VolumeMode } from '../../lib/volume-scale';

/** Volume (0–100 %) the page gets at a bar position (0–1) in each mode. */
const curves: Record<VolumeMode, (p: number) => number> = {
  linear: (p) => p * 100,
  // Custom gives the left half of the bar to 0–10 %.
  fine: (p) => (p <= 0.5 ? (p / 0.5) * 10 : 10 + ((p - 0.5) / 0.5) * 90),
  perceptual: (p) => positionToGain(p) * 100,
};
const NAMES: Record<VolumeMode, string> = {
  linear: 'Linear',
  fine: 'Custom',
  perceptual: 'Perceptual',
};
/** The other modes are told apart by dashes, not only by colour. */
const DASH: Record<VolumeMode, string | undefined> = {
  linear: '5 3',
  fine: '1.5 2.5',
  perceptual: '8 2 2 2',
};
const ORDER: VolumeMode[] = ['linear', 'fine', 'perceptual'];

const W = 220,
  H = 112,
  L = 24,
  R = 6,
  T = 6,
  B = 16;
const x = (p: number) => L + p * (W - L - R);
const y = (v: number) => T + (1 - v / 100) * (H - T - B);
const path = (f: (p: number) => number) =>
  Array.from({ length: 101 }, (_, i) => i / 100)
    .map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(f(p)).toFixed(1)}`)
    .join('');
const percent = (v: number) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) + ' %';

/**
 * How far along the bar gives how much volume, for the three modes. The chosen mode is drawn
 * in the accent colour; pointing at the chart reads all three at that spot of the bar.
 */
export function VolumeCurves({ mode }: { mode: VolumeMode }) {
  const [at, setAt] = useState(0.5);
  return (
    <figure className="space-y-1.5 rounded-lg bg-muted/40 p-2">
      <figcaption className="text-[10px] leading-none font-semibold tracking-wide text-muted-foreground uppercase">
        {t('Volume at each point of the bar')}
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-none select-none"
        role="img"
        aria-label={t('Chart: volume along the bar for Linear, Custom and Perceptual')}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const p = ((e.clientX - box.left) / box.width) * W;
          setAt(Math.min(1, Math.max(0, (p - L) / (W - L - R))));
        }}
        onPointerLeave={() => setAt(0.5)}
      >
        {/* Recessive grid: 0, 50 and 100 % of volume; the middle of the bar. */}
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line
              x1={L}
              x2={W - R}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--border)"
              strokeWidth={v ? 0.5 : 1}
            />
            <text
              x={L - 3}
              y={y(v) + 3}
              textAnchor="end"
              fontSize="7"
              fill="var(--muted-foreground)"
            >
              {v}
            </text>
          </g>
        ))}
        <text x={L} y={H - 4} fontSize="7" fill="var(--muted-foreground)">
          {t('Start of bar')}
        </text>
        <text x={W - R} y={H - 4} fontSize="7" textAnchor="end" fill="var(--muted-foreground)">
          {t('End')}
        </text>
        <line
          x1={x(at)}
          x2={x(at)}
          y1={T}
          y2={H - B}
          stroke="var(--muted-foreground)"
          strokeWidth="0.75"
          strokeDasharray="2 2"
        />
        {ORDER.filter((m) => m !== mode)
          .concat(mode)
          .map((m) => (
            <path
              key={m}
              d={path(curves[m])}
              fill="none"
              stroke={m === mode ? 'var(--primary)' : 'var(--muted-foreground)'}
              strokeOpacity={m === mode ? 1 : 0.75}
              strokeWidth={m === mode ? 2 : 1.25}
              strokeDasharray={m === mode ? undefined : DASH[m]}
              strokeLinecap="round"
            />
          ))}
        {ORDER.map((m) => (
          <circle
            key={m}
            cx={x(at)}
            cy={y(curves[m](at))}
            r={m === mode ? 3 : 2.25}
            fill={m === mode ? 'var(--primary)' : 'var(--muted-foreground)'}
            stroke="var(--background)"
            strokeWidth="1.25"
          />
        ))}
      </svg>
      <p className="text-[10px] leading-none text-muted-foreground">
        {t('At {0} of the bar:', [Math.round(at * 100) + ' %'])}
      </p>
      <ul className="grid grid-cols-3 gap-1">
        {ORDER.map((m) => (
          <li
            key={m}
            className={cn(
              'min-w-0 rounded-md px-1.5 py-1',
              m === mode ? 'bg-primary/10 ring-1 ring-primary/40' : 'bg-background/60',
            )}
          >
            <span className="flex items-center gap-1 text-[10px] leading-tight">
              <svg aria-hidden viewBox="0 0 14 4" className="h-1 w-3.5 shrink-0">
                <line
                  x1="0"
                  x2="14"
                  y1="2"
                  y2="2"
                  stroke={m === mode ? 'var(--primary)' : 'var(--muted-foreground)'}
                  strokeWidth={m === mode ? 2.5 : 1.5}
                  strokeDasharray={m === mode ? undefined : DASH[m]}
                />
              </svg>
              <span className={cn('truncate', m === mode && 'font-medium')}>{t(NAMES[m])}</span>
            </span>
            <span className="mt-0.5 block text-[11px] font-semibold text-foreground tabular-nums">
              {percent(curves[m](at))}
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
