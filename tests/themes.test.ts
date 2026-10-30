import { describe, expect, it } from 'vitest';
import {
  accentColor,
  accentHex,
  darkThemeIds,
  isAccent,
  isDarkTheme,
  lightThemeIds,
  themeIds,
} from '../core/themes';
import { preferencesSchema } from '../core/full-backup-format';

const base = {
  theme: 'dark',
  language: 'en',
  workspace: null,
  trackerDay: null,
  archiveExpanded: {},
} as const;

describe('themes and accents', () => {
  it('splits every theme into exactly one of dark and light', () => {
    expect(new Set(themeIds).size).toBe(themeIds.length);
    expect([...darkThemeIds, ...lightThemeIds].sort()).toEqual([...themeIds].sort());
    expect(isDarkTheme('solarized')).toBe(true);
    expect(isDarkTheme('solarized-light')).toBe(false);
  });
  it('accepts presets and #rrggbb accents only', () => {
    expect(isAccent('theme')).toBe(true);
    expect(isAccent('violet')).toBe(true);
    expect(isAccent('#A1b2C3')).toBe(true);
    expect(isAccent('#abc')).toBe(false);
    expect(isAccent('red; color: x')).toBe(false);
    expect(accentHex('theme')).toBeUndefined();
    expect(accentHex('azure')).toBe('#3b82f6');
    expect(accentHex('#123456')).toBe('#123456');
    expect(accentColor('#123456', true)).not.toBe(accentColor('#123456', false));
  });
  it('keeps the accent in full backups and still reads backups without it', () => {
    expect(preferencesSchema.parse(base).accent).toBeUndefined();
    expect(
      preferencesSchema.parse({ ...base, theme: 'lavender', accent: '#ff00aa' }),
    ).toMatchObject({ theme: 'lavender', accent: '#ff00aa' });
    expect(() => preferencesSchema.parse({ ...base, accent: 'url(x)' })).toThrow();
    expect(() => preferencesSchema.parse({ ...base, lightTheme: 'midnight' })).toThrow();
  });
});
