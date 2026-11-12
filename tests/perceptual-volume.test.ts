import { describe, expect, it } from 'vitest';
import { MAX_DB, MIN_DB, gainToPosition, positionToGain } from '../lib/perceptual-volume';

describe('perceptual volume', () => {
  it('p = 0 is true silence', () => {
    expect(positionToGain(0)).toBe(0);
    expect(gainToPosition(0)).toBe(0);
  });

  it('p = 1 is full gain', () => {
    expect(MAX_DB).toBe(0);
    expect(positionToGain(1)).toBe(1);
    expect(gainToPosition(1)).toBe(1);
  });

  it('moves evenly in decibels', () => {
    expect(20 * Math.log10(positionToGain(0.5))).toBeCloseTo(MIN_DB / 2, 9);
    expect(positionToGain(0.001)).toBeCloseTo(10 ** ((MIN_DB + 0.001 * -MIN_DB) / 20), 12);
  });

  it('round-trips positions and gains', () => {
    for (let i = 1; i <= 1000; i++) {
      const p = i / 1000;
      expect(gainToPosition(positionToGain(p))).toBeCloseTo(p, 9);
    }
    for (const gain of [0.0004, 0.01, 0.05, 0.3, 0.5, 0.99, 1])
      expect(positionToGain(gainToPosition(gain))).toBeCloseTo(gain, 9);
  });

  it('increases monotonically', () => {
    let last = -1;
    for (let i = 0; i <= 1000; i++) {
      const gain = positionToGain(i / 1000);
      expect(gain).toBeGreaterThan(last);
      last = gain;
    }
  });

  it('clamps out-of-range input', () => {
    expect(positionToGain(-0.5)).toBe(0);
    expect(positionToGain(2)).toBe(1);
    expect(gainToPosition(1e-9)).toBe(0);
    expect(gainToPosition(4)).toBe(1);
  });
});
