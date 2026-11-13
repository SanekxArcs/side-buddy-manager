import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Expand,
  Minimize2,
  Pause,
  Play,
  Plus,
  Minus,
  LocateFixed,
  RotateCcw,
  X,
} from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { t, readLanguage } from '../lib/i18n';
import { useFullTab } from '../lib/full-tab';
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import {
  formatActivity,
  type ActivityHop,
  type ActivityInterval,
  type AmbientInterval,
  type HopKind,
} from '../core/activity';
import {
  HUB,
  backgroundOnly,
  buildMap,
  layoutMap,
  pathRuns,
  type MapEdge,
  type MapNode,
} from '../lib/activity-map';

const KIND_LABEL: Record<HopKind, string> = {
  link: 'Followed a link',
  opened: 'Opened in a new tab',
  switch: 'Switched tabs',
  typed: 'Started fresh',
  search: 'Searched',
  bookmark: 'From a bookmark',
  back: 'Went back',
};
const favicon = (url: string, domain: string) => {
  const page = /^https?:/.test(url) ? url : `https://${domain}/`;
  return `${chrome.runtime.getURL('/_favicon/')}?pageUrl=${encodeURIComponent(page)}&size=32`;
};
const clock = (at: number) =>
  new Date(at).toLocaleTimeString(readLanguage(), { hour: 'numeric', minute: '2-digit' });
const label = (id: string) =>
  id === HUB ? t('New tab') : id.length > 18 ? id.slice(0, 17) + '…' : id;

/** A curve from a to b, bent to one side so both directions between two sites stay apart. */
function curve(a: { x: number; y: number; r: number }, b: { x: number; y: number; r: number }) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len,
    ny = dx / len;
  const bend = Math.min(40, len * 0.18);
  const cx = (a.x + b.x) / 2 + nx * bend,
    cy = (a.y + b.y) / 2 + ny * bend;
  // Start and stop at the circle edges.
  const sa = Math.atan2(cy - a.y, cx - a.x),
    sb = Math.atan2(cy - b.y, cx - b.x);
  const x1 = a.x + Math.cos(sa) * (a.r + 2),
    y1 = a.y + Math.sin(sa) * (a.r + 2);
  const x2 = b.x + Math.cos(sb) * (b.r + 4),
    y2 = b.y + Math.sin(sb) * (b.r + 4);
  // Arrow at the middle of the curve, along its tangent.
  const mx = 0.25 * x1 + 0.5 * cx + 0.25 * x2,
    my = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return { d: `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`, mx, my, angle };
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const w = Math.round(entry!.contentRect.width);
      if (w > 0) setWidth((old) => (Math.abs(old - w) > 8 ? w : old));
    });
    observer.observe(el);
    setWidth(Math.round(el.clientWidth) || 340);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function ActivityMap({
  day,
  rows,
  hops: recorded,
  ambient = [],
  recordPaths,
  onOptions,
}: {
  day: string;
  rows: ActivityInterval[];
  hops?: ActivityHop[];
  ambient?: AmbientInterval[];
  recordPaths: boolean;
  onOptions: () => void;
}) {
  const [ref, width] = useWidth();
  const fullTab = useFullTab('tracker-map');
  const height = Math.round(Math.min(720, Math.max(320, width * (width > 600 ? 0.62 : 1.08))));
  const full = useMemo(() => buildMap(rows, recorded, ambient), [rows, recorded, ambient]);
  const placed = useMemo(() => {
    // Keep the initial overview clear of the floating zoom controls.
    const positions = layoutMap(full, width, height - 44);
    for (const point of positions.values()) point.y += 44;
    return positions;
  }, [full, width, height]);
  const [selected, setSelected] = useState<string>();
  const [step, setStep] = useState<number>();
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean }>(undefined);
  const hops = full.hops;
  const until = step === undefined ? Infinity : (hops[step]?.at ?? Infinity);
  const shown = useMemo(
    () => (step === undefined ? full : buildMap(rows, recorded, ambient, until)),
    [step, full, rows, recorded, ambient, until],
  );
  const visible = new Set(shown.nodes.map((n) => n.id));
  const current = step === undefined ? undefined : hops[step];
  const currentEdge = current
    ? `${current.from ? current.from.domain.replace(/^www\./, '') : HUB}>${current.to.domain.replace(/^www\./, '')}`
    : undefined;
  const max = Math.max(1, ...full.nodes.map((n) => n.ms));
  useEffect(() => {
    setSelected(undefined);
    setStep(undefined);
    setPlaying(false);
    setView({ x: 0, y: 0, k: 1 });
  }, [day]);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setStep((s) => {
        const next = (s ?? -1) + 1;
        if (next >= hops.length - 1) {
          setPlaying(false);
          return hops.length - 1;
        }
        return next;
      });
    }, 650);
    return () => clearInterval(timer);
  }, [playing, hops.length]);
  const node = selected ? shown.nodes.find((n) => n.id === selected) : undefined;
  const linked = (e: MapEdge) => !selected || e.from === selected || e.to === selected;
  const runs = useMemo(() => pathRuns(hops).slice(0, 30), [hops]);
  const background = useMemo(() => backgroundOnly(rows, ambient), [rows, ambient]);
  const totalAudio = ambient
    .filter((a) => a.reason === 'audio')
    .reduce((s, a) => s + a.end - a.start, 0);
  const zoomAt = (factor: number, px: number, py: number) => {
    setView((v) => {
      const k = Math.min(8, Math.max(0.35, v.k * factor));
      return { k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k };
    });
  };
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // React wheel listeners are passive: a native listener is required to stop page scroll.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const box = element.getBoundingClientRect();
      const delta =
        event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
      zoomAt(
        Math.exp(-Math.max(-120, Math.min(120, delta)) * 0.002),
        ((event.clientX - box.left) / box.width) * width,
        ((event.clientY - box.top) / box.height) * height,
      );
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  }, [width, height]);
  const project = (id: string) => {
    const p = placed.get(id);
    if (!p) return undefined;
    const n =
      shown.nodes.find((node) => node.id === id) ?? full.nodes.find((node) => node.id === id);
    return {
      x: p.x * view.k + view.x,
      y: p.y * view.k + view.y,
      r: id === HUB ? p.r : 7 + Math.sqrt((n?.ms ?? 0) / max) * 15,
    };
  };
  return (
    <div role="group" className="space-y-2" aria-label={t('Map of the day')}>
      <div className="flex items-center gap-1">
        <Button
          size="icon-xs"
          variant="ghost"
          disabled={hops.length < 2}
          aria-label={playing ? t('Pause replay') : t('Replay the day')}
          title={playing ? t('Pause replay') : t('Replay the day')}
          onClick={() => {
            if (!playing && (step === undefined || step >= hops.length - 1)) setStep(0);
            setPlaying(!playing);
          }}
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </Button>
        <input
          type="range"
          min={0}
          max={Math.max(0, hops.length - 1)}
          value={step ?? Math.max(0, hops.length - 1)}
          disabled={hops.length < 2}
          aria-label={t('Replay position')}
          aria-valuetext={
            current ? clock(current.at) : hops.length ? clock(hops[hops.length - 1]!.at) : undefined
          }
          className="h-1 min-w-0 flex-1 accent-[var(--primary)]"
          onChange={(e) => {
            setPlaying(false);
            const v = Number(e.target.value);
            setStep(v >= hops.length - 1 ? undefined : v);
          }}
        />
        <span className="shrink-0 whitespace-nowrap text-right text-[10px] tabular-nums text-muted-foreground">
          {current ? clock(current.at) : hops.length ? clock(hops[hops.length - 1]!.at) : ''}
        </span>
        {(step !== undefined || view.k !== 1 || view.x !== 0 || view.y !== 0) && (
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t('Show the whole day')}
            title={t('Show the whole day')}
            onClick={() => {
              setPlaying(false);
              setStep(undefined);
              setView({ x: 0, y: 0, k: 1 });
            }}
          >
            <RotateCcw className="size-3.5" />
          </Button>
        )}
        {!fullTab.inside && (
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={fullTab.isOpen ? t('Close the map tab') : t('Open the map in a tab')}
            title={fullTab.isOpen ? t('Close the map tab') : t('Open the map in a tab')}
            className={fullTab.isOpen ? 'text-primary' : undefined}
            onClick={() => void (fullTab.isOpen ? fullTab.close() : fullTab.open())}
          >
            {fullTab.isOpen ? <Minimize2 className="size-3.5" /> : <Expand className="size-3.5" />}
          </Button>
        )}
      </div>
      <div ref={ref} className="relative overflow-hidden rounded-lg border bg-muted/20">
        <svg
          role="group"
          aria-label={t('{0} sites, {1} moves', [
            full.nodes.filter((n) => n.id !== HUB).length,
            hops.length,
          ])}
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          height={height}
          className="block touch-none select-none"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || !e.buttons) return;
            const box = e.currentTarget.getBoundingClientRect();
            const sx = width / box.width;
            if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4) d.moved = true;
            if (d.moved)
              setView((v) => ({
                ...v,
                x: d.vx + (e.clientX - d.x) * sx,
                y: d.vy + (e.clientY - d.y) * sx,
              }));
          }}
          onPointerCancel={() => {
            drag.current = undefined;
          }}
          onPointerLeave={() => {
            drag.current = undefined;
          }}
          onPointerUp={() => {
            if (drag.current && !drag.current.moved) setSelected(undefined);
            drag.current = undefined;
          }}
        >
          <g data-map-viewport>
            {full.edges.map((e) => {
              const a = project(e.from),
                b = project(e.to);
              if (!a || !b) return null;
              const live = shown.edges.find((s) => s.id === e.id);
              const { d, mx, my, angle } = curve(a, b);
              const hot = e.id === currentEdge;
              const fresh = e.from === HUB;
              const faded = !live || !linked(e);
              return (
                <g
                  key={e.id}
                  className="transition-opacity duration-300"
                  opacity={!live ? 0.06 : faded ? 0.15 : 1}
                >
                  <title>
                    {`${label(e.from)} → ${label(e.to)} · ${Object.entries(e.kinds)
                      .map(([k, n]) => `${t(KIND_LABEL[k as HopKind])} ×${n}`)
                      .join(', ')}`}
                  </title>
                  <path
                    d={d}
                    fill="none"
                    stroke={
                      hot
                        ? 'var(--primary)'
                        : e.kind === 'switch' || fresh
                          ? 'var(--muted-foreground)'
                          : 'var(--primary)'
                    }
                    strokeOpacity={hot ? 1 : e.kind === 'switch' || fresh ? 0.45 : 0.6}
                    strokeWidth={(hot ? 1.5 : 0.8) + Math.log2((live?.count ?? e.count) + 1) * 0.9}
                    strokeDasharray={e.kind === 'switch' ? '4 3' : fresh ? '1.5 3' : undefined}
                    strokeLinecap="round"
                  />
                  <path
                    d="M-3.5,-3 L3,0 L-3.5,3 Z"
                    transform={`translate(${mx},${my}) rotate(${angle})`}
                    fill={
                      hot || (e.kind !== 'switch' && !fresh)
                        ? 'var(--primary)'
                        : 'var(--muted-foreground)'
                    }
                    opacity={0.8}
                  />
                </g>
              );
            })}
            {full.nodes.map((n) => {
              const p = project(n.id);
              if (!p) return null;
              const on = visible.has(n.id);
              const live = shown.nodes.find((s) => s.id === n.id) ?? n;
              const isHub = n.id === HUB;
              const near =
                !selected ||
                selected === n.id ||
                full.edges.some(
                  (e) =>
                    (e.from === selected && e.to === n.id) ||
                    (e.to === selected && e.from === n.id),
                );
              const target = current?.to.domain.replace(/^www\./, '') === n.id;
              const r = isHub ? p.r : 7 + Math.sqrt(live.ms / max) * 15;
              return (
                <g
                  key={n.id}
                  data-map-node={n.id}
                  role="button"
                  tabIndex={0}
                  aria-label={
                    isHub
                      ? t('New tab: {0} fresh starts', [n.visits])
                      : t('{0}: {1} focused', [n.id, formatActivity(live.ms)])
                  }
                  aria-pressed={selected === n.id}
                  className="cursor-pointer outline-none transition-opacity duration-300 [&:focus-visible>circle.ring]:stroke-[var(--ring)] [&:focus-visible>circle.ring]:[stroke-width:2]"
                  opacity={!on ? 0.08 : near ? 1 : 0.3}
                  transform={`translate(${p.x},${p.y})`}
                  onPointerUp={(e) => {
                    if (drag.current?.moved) return;
                    e.stopPropagation();
                    drag.current = undefined;
                    setSelected(selected === n.id ? undefined : n.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelected(selected === n.id ? undefined : n.id);
                    }
                  }}
                >
                  <title>{isHub ? t('New tab') : `${n.id} · ${formatActivity(live.ms)}`}</title>
                  {live.audioMs > 0 && (
                    <circle
                      r={r + 4}
                      fill="none"
                      stroke="var(--warning)"
                      strokeWidth={2}
                      strokeDasharray="2 2.5"
                      opacity={
                        0.5 + Math.min(0.5, live.audioMs / Math.max(1, live.ms + live.audioMs))
                      }
                    />
                  )}
                  {live.visibleMs > 0 && !live.audioMs && (
                    <circle
                      r={r + 4}
                      fill="none"
                      stroke="var(--muted-foreground)"
                      strokeWidth={1}
                      strokeDasharray="1 2"
                    />
                  )}
                  {target && (
                    <circle
                      r={r + 7}
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth={1.5}
                      className="map-pulse"
                    />
                  )}
                  <circle
                    className="ring transition-[r] duration-300"
                    r={r}
                    fill={isHub ? 'var(--muted)' : 'var(--card)'}
                    stroke={selected === n.id ? 'var(--primary)' : 'var(--border)'}
                    strokeWidth={selected === n.id ? 2 : 1}
                    strokeDasharray={isHub ? '3 2' : undefined}
                  />
                  {isHub ? (
                    <Plus x={-6} y={-6} width={12} height={12} className="text-muted-foreground" />
                  ) : (
                    <image
                      href={favicon(n.url, n.id)}
                      x={-Math.min(8, r * 0.75)}
                      y={-Math.min(8, r * 0.75)}
                      width={Math.min(16, r * 1.5)}
                      height={Math.min(16, r * 1.5)}
                    />
                  )}
                  <text
                    y={r + 10}
                    textAnchor="middle"
                    className="fill-foreground text-[10px]"
                    style={{
                      paintOrder: 'stroke',
                      stroke: 'var(--background)',
                      strokeWidth: 4,
                      strokeLinejoin: 'round',
                    }}
                  >
                    {label(n.id)}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
        <div
          role="group"
          className="absolute top-2 right-2 flex items-center gap-0.5 rounded-md border bg-background p-0.5"
          aria-label={t('Map controls')}
        >
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t('Zoom out')}
            title={t('Zoom out')}
            disabled={view.k <= 0.35}
            onClick={() => zoomAt(1 / 1.3, width / 2, height / 2)}
          >
            <Minus className="size-3.5" />
          </Button>
          <span className="min-w-9 text-center text-[10px] tabular-nums text-muted-foreground">
            {Math.round(view.k * 100)}%
          </span>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t('Zoom in')}
            title={t('Zoom in')}
            disabled={view.k >= 8}
            onClick={() => zoomAt(1.3, width / 2, height / 2)}
          >
            <Plus className="size-3.5" />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t('Reset map view')}
            title={t('Reset map view')}
            onClick={() => {
              drag.current = undefined;
              setView({ x: 0, y: 0, k: 1 });
            }}
          >
            <LocateFixed className="size-3.5" />
          </Button>
        </div>
        <AnimatePresence>
          {current && (
            <m.p
              key={current.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute inset-x-2 bottom-2 truncate rounded-md bg-background/90 px-2 py-1 text-[10px] shadow-sm"
            >
              {clock(current.at)} · {t(KIND_LABEL[current.kind])}:{' '}
              <strong>
                {current.from ? label(current.from.domain.replace(/^www\./, '')) : t('New tab')}
              </strong>{' '}
              → <strong>{label(current.to.domain.replace(/^www\./, ''))}</strong>
            </m.p>
          )}
        </AnimatePresence>
      </div>
      <Legend
        derived={full.derived}
        recordPaths={recordPaths}
        sound={full.nodes.some((n) => n.audioMs > 0)}
        onOptions={onOptions}
      />
      <AnimatePresence initial={false}>
        {node && (
          <m.section
            key={node.id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <NodeCard
              node={node}
              edges={shown.edges}
              onClose={() => setSelected(undefined)}
              onPick={setSelected}
            />
          </m.section>
        )}
      </AnimatePresence>
      {background.length > 0 && (
        <section className="space-y-1.5 text-[11px]">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            {t('In the background')}
            {/* With one site the row already says it; the total only helps with several. */}
            {background.length > 1 && (
              <span className="ml-auto text-[10px] font-normal text-muted-foreground tabular-nums">
                {t('{0} of sound', [formatActivity(totalAudio)])}
              </span>
            )}
          </h3>
          <p className="text-[11px] text-muted-foreground">
            {t('Playing or on screen while you worked elsewhere. Not counted as focused time.')}
          </p>
          <ul className="divide-y rounded-lg border">
            {background.slice(0, 6).map((b) => (
              <li key={b.domain} className="flex items-center gap-2 px-2.5 py-1.5 text-xs">
                <img src={favicon(b.url, b.domain)} alt="" className="size-3.5 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{b.domain}</span>
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                  {b.audioMs ? formatActivity(b.audioMs) : ''}
                  {b.audioMs && b.visibleMs ? ' · ' : ''}
                  {b.visibleMs ? t('seen {0}', [formatActivity(b.visibleMs)]) : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {runs.length > 0 && (
        <section className="space-y-1.5" aria-labelledby="tracker-paths-title">
          <h3 id="tracker-paths-title" className="text-sm font-semibold">
            {t('Paths')}
          </h3>
          <ul className="divide-y overflow-hidden rounded-lg border">
            {runs.map((run) => (
              <li key={run.first}>
                <button
                  type="button"
                  aria-current={
                    step !== undefined && step >= run.first && step <= run.last ? 'step' : undefined
                  }
                  className={cn(
                    'flex w-full min-w-0 items-start gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-muted/40 focus-visible:-outline-offset-2',
                    step !== undefined && step >= run.first && step <= run.last && 'bg-primary/10',
                  )}
                  onClick={() => {
                    setPlaying(false);
                    setStep(run.last);
                  }}
                >
                  <span className="shrink-0 whitespace-nowrap text-[11px] tabular-nums text-muted-foreground">
                    {clock(run.start)}
                  </span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {run.sites.map((s, i) => (
                      <span key={i}>
                        {i > 0 && <span className="text-muted-foreground"> → </span>}
                        {s}
                      </span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Legend({
  derived,
  recordPaths,
  sound,
  onOptions,
}: {
  derived: boolean;
  recordPaths: boolean;
  sound: boolean;
  onOptions: () => void;
}) {
  return (
    <div className="space-y-1 text-[10px] text-muted-foreground">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-1">
          <svg width="18" height="6" aria-hidden>
            <line x1="1" y1="3" x2="17" y2="3" stroke="var(--primary)" strokeWidth="2" />
          </svg>
          {t('link or new tab')}
        </span>
        <span className="flex items-center gap-1">
          <svg width="18" height="6" aria-hidden>
            <line
              x1="1"
              y1="3"
              x2="17"
              y2="3"
              stroke="var(--muted-foreground)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
          </svg>
          {t('tab switch')}
        </span>
        {/* Only explain the sound ring when the map draws one. */}
        {sound && (
          <span className="flex items-center gap-1">
            <svg width="12" height="12" aria-hidden>
              <circle
                cx="6"
                cy="6"
                r="4.5"
                fill="none"
                stroke="var(--warning)"
                strokeWidth="1.5"
                strokeDasharray="2 2"
              />
            </svg>
            {t('played sound')}
          </span>
        )}
      </p>
      <p>{t('Circle size is focused time. Drag, zoom or click a site.')}</p>
      {(derived || !recordPaths) && (
        <p className="rounded-md bg-muted/60 px-2 py-1">
          {derived
            ? t('This day was recorded before paths: moves follow the order of visits.')
            : t('Path recording is off.')}{' '}
          <button type="button" className="underline underline-offset-2" onClick={onOptions}>
            {t('Options')}
          </button>
        </p>
      )}
    </div>
  );
}

function NodeCard({
  node,
  edges,
  onClose,
  onPick,
}: {
  node: MapNode;
  edges: MapEdge[];
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  const incoming = edges.filter((e) => e.to === node.id).sort((a, b) => b.count - a.count);
  const outgoing = edges.filter((e) => e.from === node.id).sort((a, b) => b.count - a.count);
  const isHub = node.id === HUB;
  const Link = ({ id, count }: { id: string; count: number }) => (
    <button
      type="button"
      className="inline-flex max-w-full items-center gap-1 rounded-full border px-1.5 py-0.5 hover:bg-accent"
      onClick={() => onPick(id)}
    >
      <span className="truncate">{label(id)}</span>
      <span className="text-muted-foreground tabular-nums">×{count}</span>
    </button>
  );
  return (
    <div className="space-y-2 rounded-lg border p-2 text-[11px]">
      <div className="flex items-center gap-2">
        {isHub ? (
          <Plus className="size-4 text-muted-foreground" />
        ) : (
          <img src={favicon(node.url, node.id)} alt="" className="size-4" />
        )}
        <strong className="min-w-0 flex-1 truncate">{isHub ? t('New tab') : node.id}</strong>
        <Button size="icon-xs" variant="ghost" aria-label={t('Close')} onClick={onClose}>
          <X className="size-3" />
        </Button>
      </div>
      {isHub ? (
        <p className="text-muted-foreground">
          {t('{0} fresh starts: typed addresses, searches, bookmarks and new tabs.', [node.visits])}
        </p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
          <dt className="text-muted-foreground">{t('Focused')}</dt>
          <dd className="tabular-nums">
            {formatActivity(node.ms)} · {t('{0} visits', [node.visits])}
          </dd>
          {node.audioMs > 0 && (
            <>
              <dt className="text-muted-foreground">{t('Sound in background')}</dt>
              <dd className="tabular-nums">{formatActivity(node.audioMs)}</dd>
            </>
          )}
          {node.visibleMs > 0 && (
            <>
              <dt className="text-muted-foreground">{t('On screen, not focused')}</dt>
              <dd className="tabular-nums">{formatActivity(node.visibleMs)}</dd>
            </>
          )}
          {node.inner > 0 && (
            <>
              <dt className="text-muted-foreground">{t('Links inside')}</dt>
              <dd className="tabular-nums">{node.inner}</dd>
            </>
          )}
        </dl>
      )}
      {incoming.length > 0 && (
        <div className="space-y-1">
          <p className="text-muted-foreground">{t('Came from')}</p>
          <div className="flex flex-wrap gap-1">
            {incoming.slice(0, 6).map((e) => (
              <Link key={e.id} id={e.from} count={e.count} />
            ))}
          </div>
        </div>
      )}
      {outgoing.length > 0 && (
        <div className="space-y-1">
          <p className="text-muted-foreground">{t('Went to')}</p>
          <div className="flex flex-wrap gap-1">
            {outgoing.slice(0, 8).map((e) => (
              <Link key={e.id} id={e.to} count={e.count} />
            ))}
          </div>
        </div>
      )}
      {node.pages.length > 0 && (
        <div className="space-y-0.5">
          <p className="text-muted-foreground">{t('Pages')}</p>
          {node.pages.slice(0, 5).map((p) => (
            <button
              key={p.url}
              type="button"
              title={p.url}
              className="flex w-full min-w-0 items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-accent"
              onClick={() => void chrome.tabs.create({ url: p.url })}
            >
              <span className="min-w-0 flex-1 truncate">{p.title || p.url}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatActivity(p.ms)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
