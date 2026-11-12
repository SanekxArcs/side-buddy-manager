import { gainToPosition, positionToGain } from './perceptual-volume';

/**
 * Maps the volume bar's position to a page volume and back.
 *
 * The bar works in "units" from 0 to 100, the number shown next to it:
 * - Linear: units are the volume in percent, spread evenly over the bar.
 * - Custom (fine low end): units are the volume in percent; the left half of the bar covers
 *   0–10 %, the right half 10–100 %, so quiet volumes are easy to set precisely.
 * - Perceptual: units are the slider position in percent (perceived loudness); the volume
 *   follows a decibel curve, see `perceptual-volume.ts`.
 *
 * With snapping the bar only stops at marks: 0, 1 and every 5 when linear or perceptual;
 * every 1 up to 10 and then every 10 with Custom. Without snapping, Linear and Custom stop
 * on every whole percent and Perceptual moves smoothly in 0.1 steps. With `tenths` every
 * mode moves in 0.1 steps, keys included (snapping, if also set, wins).
 */
export type VolumeMode = 'linear' | 'fine' | 'perceptual';
export type VolumeScale = { snap: boolean; mode: VolumeMode; tenths?: boolean };

export const VOLUME_MODES: VolumeMode[] = ['linear', 'fine', 'perceptual'];

/** Positions on the range input (a step of 0.001 of the bar). */
export const VOLUME_TRACK = 1000;

const HALF = VOLUME_TRACK / 2;

/** The number shown for a page gain (0–1). */
export function volumeUnit(gain: number, mode: VolumeMode) {
  const g = Math.min(1, Math.max(0, gain));
  return mode === 'perceptual' ? gainToPosition(g) * 100 : g * 100;
}

/** The page gain (0–1) for a shown number. */
export function unitGain(unit: number, mode: VolumeMode) {
  const u = Math.min(100, Math.max(0, unit));
  return mode === 'perceptual' ? positionToGain(u / 100) : u / 100;
}

/** Units at a bar position, before snapping. */
function rawUnit(position: number, mode: VolumeMode) {
  if (mode !== 'fine') return (position / VOLUME_TRACK) * 100;
  return position <= HALF ? (position / HALF) * 10 : 10 + ((position - HALF) / HALF) * 90;
}

/** Bar position of a number of units. */
export function volumePosition(unit: number, scale: VolumeScale) {
  const v = Math.min(100, Math.max(0, unit));
  if (scale.mode !== 'fine') return (v / 100) * VOLUME_TRACK;
  return v <= 10 ? (v / 10) * HALF : HALF + ((v - 10) / 90) * HALF;
}

/** Every number of units the bar can stop at with the keyboard, ascending. */
export function volumeStops(scale: VolumeScale): number[] {
  if (!scale.snap && scale.tenths) return Array.from({ length: 1001 }, (_, i) => i / 10);
  const all = Array.from({ length: 101 }, (_, i) => i);
  if (!scale.snap) return all;
  if (scale.mode === 'fine') return all.filter((v) => v <= 10 || v % 10 === 0);
  return all.filter((v) => v <= 1 || v % 5 === 0);
}

/** Whether the bar moves in tenths: 0.1 steps on, or smooth Perceptual, without snapping. */
export const inTenths = (scale: VolumeScale) =>
  !scale.snap && (!!scale.tenths || scale.mode === 'perceptual');

/** Units at a bar position: the nearest stop, or the nearest tenth when moving in tenths. */
export function volumeAt(position: number, scale: VolumeScale) {
  const raw = rawUnit(position, scale.mode);
  if (inTenths(scale)) return Math.round(raw * 10) / 10;
  let best = 0;
  let distance = Infinity;
  for (const stop of volumeStops(scale)) {
    const d = Math.abs(volumePosition(stop, scale) - volumePosition(raw, scale));
    if (d < distance) {
      best = stop;
      distance = d;
    }
  }
  return best;
}

/** The stop `steps` stops away (negative goes down), clamped to 0–100. */
export function stepVolume(unit: number, steps: number, scale: VolumeScale): number {
  if (steps === 0) return unit;
  const stops = steps > 0 ? volumeStops(scale) : volumeStops(scale).reverse();
  const ahead = stops.filter((v) => (steps > 0 ? v > unit + 1e-9 : v < unit - 1e-9));
  return ahead[Math.min(ahead.length, Math.abs(steps)) - 1] ?? (steps > 0 ? 100 : 0);
}

/** Marks drawn on the ruler under the bar while dragging, and the ones that get a number. */
export function volumeRuler(scale: VolumeScale): { ticks: number[]; labels: number[] } {
  if (scale.mode === 'fine')
    return { ticks: volumeStops({ snap: true, mode: 'fine' }), labels: [0, 5, 10, 50, 100] };
  return {
    ticks: scale.snap ? volumeStops(scale) : volumeStops(scale).filter((v) => v % 5 === 0),
    labels: [0, 25, 50, 75, 100],
  };
}

/** The number shown next to the bar: one decimal with 0.1 steps (100 stays short). */
export function volumeLabel(unit: number, scale: VolumeScale) {
  if (!scale.tenths || scale.snap) return String(Math.round(unit));
  const tenth = Math.round(unit * 10) / 10;
  return tenth >= 100 ? '100' : tenth.toFixed(1);
}
