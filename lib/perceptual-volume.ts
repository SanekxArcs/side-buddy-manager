/**
 * Perceptual volume: the slider moves evenly in decibels, the way loudness is heard, instead
 * of evenly in gain. Position p runs 0–1; gain is what the page's player gets (0–1).
 */

/** Quietest audible step of the slider, in dB. Anything lower is the p = 0 silence. */
export const MIN_DB = -70;

/**
 * Loudest point of the slider, in dB. 0 dB is gain 1 (100 %), the most a page player takes.
 * A boost above 100 % would raise this (200 % ≈ +6 dB) instead of multiplying linearly.
 */
export const MAX_DB = 0;

/** Gain for a slider position. p = 0 is true silence; p = 1 is MAX_DB. */
export function positionToGain(p: number): number {
  if (!(p > 0)) return 0;
  const db = MIN_DB + Math.min(1, p) * (MAX_DB - MIN_DB);
  return 10 ** (db / 20);
}

/** Slider position for a gain, clamped to 0–1. Silence (gain 0 or less) is position 0. */
export function gainToPosition(gain: number): number {
  if (!(gain > 0)) return 0;
  const p = (20 * Math.log10(gain) - MIN_DB) / (MAX_DB - MIN_DB);
  return Math.min(1, Math.max(0, p));
}
