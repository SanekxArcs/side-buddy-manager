import { describe, expect, it } from 'vitest';
import {
  VOLUME_TRACK,
  stepVolume,
  volumeAt,
  volumePosition,
  volumeRuler,
  volumeStops,
  volumeUnit,
  volumeLabel,
  unitGain,
  VOLUME_MODES,
} from '../lib/volume-scale';
import { positionToGain } from '../lib/perceptual-volume';

const perceptualSnap = { snap: true, mode: 'perceptual' as const };
const perceptualFree = { snap: false, mode: 'perceptual' as const };

const linearSnap = { snap: true, mode: 'linear' as const };
const linearFree = { snap: false, mode: 'linear' as const };
const fineSnap = { snap: true, mode: 'fine' as const };
const fineFree = { snap: false, mode: 'fine' as const };

describe('volume scale', () => {
  it('linear with snapping stops at 0, 1 and every 5 %', () => {
    expect(volumeStops(linearSnap)).toEqual([0, 1, ...Array.from({ length: 20 }, (_, i) => (i + 1) * 5)]);
    expect(volumeAt(VOLUME_TRACK * 0.37, linearSnap)).toBe(35);
    expect(volumeAt(VOLUME_TRACK * 0.38, linearSnap)).toBe(40);
    expect(volumeAt(VOLUME_TRACK * 0.012, linearSnap)).toBe(1);
    expect(volumeAt(VOLUME_TRACK * 0.004, linearSnap)).toBe(0);
    expect(volumeAt(VOLUME_TRACK * 0.035, linearSnap)).toBe(5);
  });

  it('linear without snapping stops on every percent', () => {
    expect(volumeAt(VOLUME_TRACK * 0.37, linearFree)).toBe(37);
    expect(volumePosition(50, linearFree)).toBe(VOLUME_TRACK / 2);
  });

  it('fine low end gives 0–10 % the left half of the bar', () => {
    expect(volumePosition(10, fineFree)).toBe(VOLUME_TRACK / 2);
    expect(volumePosition(100, fineFree)).toBe(VOLUME_TRACK);
    expect(volumeAt(VOLUME_TRACK * 0.25, fineFree)).toBe(5);
    expect(volumeAt(VOLUME_TRACK * 0.75, fineFree)).toBe(55);
    expect(volumeAt(VOLUME_TRACK * 0.76, fineSnap)).toBe(60);
    expect(volumeAt(VOLUME_TRACK * 0.74, fineSnap)).toBe(50);
    expect(volumeStops(fineSnap)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  });

  it('round-trips every stop', () => {
    for (const scale of [linearSnap, linearFree, fineSnap, fineFree, perceptualSnap, perceptualFree])
      for (const v of volumeStops(scale)) expect(volumeAt(volumePosition(v, scale), scale)).toBe(v);
  });

  it('keys move one stop, also from a volume between stops', () => {
    expect(stepVolume(35, 1, linearSnap)).toBe(40);
    expect(stepVolume(35, -1, linearSnap)).toBe(30);
    expect(stepVolume(1, 1, linearSnap)).toBe(5);
    expect(stepVolume(5, -1, linearSnap)).toBe(1);
    expect(stepVolume(37, 1, linearSnap)).toBe(40);
    expect(stepVolume(37, -1, linearSnap)).toBe(35);
    expect(stepVolume(10, 1, fineSnap)).toBe(20);
    expect(stepVolume(10, -1, fineSnap)).toBe(9);
    expect(stepVolume(100, 1, fineSnap)).toBe(100);
    expect(stepVolume(0, -1, fineSnap)).toBe(0);
    expect(stepVolume(42, 1, linearFree)).toBe(43);
    expect(stepVolume(5, 3, fineSnap)).toBe(8);
  });

  it('ruler marks follow the scale and every label is a mark', () => {
    expect(volumeRuler(linearFree).ticks).toEqual(volumeStops(linearSnap).filter((v) => v !== 1));
    expect(volumeRuler(linearSnap).ticks).toEqual(volumeStops(linearSnap));
    expect(volumeRuler(fineFree).ticks).toEqual(volumeStops(fineSnap));
    for (const scale of [linearSnap, linearFree, fineSnap, fineFree, perceptualSnap, perceptualFree]) {
      const { ticks, labels } = volumeRuler(scale);
      for (const v of labels) expect(ticks).toContain(v);
    }
  });

  it('Linear and Custom show the gain in percent', () => {
    expect(volumeUnit(0.37, 'linear')).toBeCloseTo(37, 9);
    expect(volumeUnit(0.37, 'fine')).toBeCloseTo(37, 9);
    expect(unitGain(37, 'linear')).toBe(0.37);
    expect(unitGain(37, 'fine')).toBe(0.37);
  });

  it('Perceptual shows the slider position and moves smoothly', () => {
    expect(volumeUnit(0, 'perceptual')).toBe(0);
    expect(volumeUnit(1, 'perceptual')).toBe(100);
    expect(unitGain(0, 'perceptual')).toBe(0);
    expect(unitGain(50, 'perceptual')).toBeCloseTo(positionToGain(0.5), 12);
    // Half way along the bar is -35 dB, far quieter than half the gain.
    expect(unitGain(50, 'perceptual')).toBeLessThan(0.02);
    expect(volumeAt(1, perceptualFree)).toBe(0.1);
    expect(volumeAt(VOLUME_TRACK * 0.4567, perceptualFree)).toBe(45.7);
    expect(volumeAt(VOLUME_TRACK * 0.37, perceptualSnap)).toBe(35);
    expect(volumeRuler(perceptualSnap)).toEqual(volumeRuler(linearSnap));
  });

  it('switching modes keeps the gain', () => {
    for (const gain of [0, 0.0005, 0.01, 0.12, 0.37, 0.5, 0.8, 1])
      for (const mode of VOLUME_MODES)
        expect(unitGain(volumeUnit(gain, mode), mode)).toBeCloseTo(gain, 9);
  });

  it('0.1 % steps move every mode in tenths unless snapping', () => {
    const linearTenths = { snap: false, mode: 'linear' as const, tenths: true };
    const fineTenths = { snap: false, mode: 'fine' as const, tenths: true };
    expect(volumeAt(374, linearTenths)).toBe(37.4);
    expect(unitGain(37.4, 'linear')).toBeCloseTo(0.374, 12);
    expect(volumeAt(VOLUME_TRACK * 0.123, fineTenths)).toBe(2.5);
    expect(stepVolume(37.4, 1, linearTenths)).toBe(37.5);
    expect(stepVolume(37.4, -1, linearTenths)).toBe(37.3);
    expect(stepVolume(0.1, -1, fineTenths)).toBe(0);
    expect(stepVolume(99.9, 3, linearTenths)).toBe(100);
    expect(volumeLabel(37.44, linearTenths)).toBe('37.4');
    expect(volumeLabel(37, linearTenths)).toBe('37.0');
    expect(volumeLabel(100, linearTenths)).toBe('100');
    expect(volumeLabel(37.44, linearFree)).toBe('37');
    // Snapping wins if both are set.
    expect(volumeAt(VOLUME_TRACK * 0.37, { ...linearSnap, tenths: true })).toBe(35);
    for (const v of volumeStops(linearTenths)) expect(volumeAt(volumePosition(v, linearTenths), linearTenths)).toBe(v);
  });
});
