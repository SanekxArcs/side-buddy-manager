// Theme and accent catalogue. Colours of each theme live in entrypoints/sidepanel/theme.css;
// `background`, `foreground` and `accent` here only draw its preview card.
export const themes = [
  { id: 'dark', name: 'Dark', dark: true, background: '#0e1311', foreground: '#e2e7e3', accent: '#79c498' },
  { id: 'amoled', name: 'AMOLED', dark: true, background: '#000000', foreground: '#ededed', accent: '#b5f0ce' },
  { id: 'black', name: 'Black', dark: true, background: '#181818', foreground: '#ededed', accent: '#dddddd' },
  { id: 'blue', name: 'Blue', dark: true, background: '#101b30', foreground: '#e4edff', accent: '#88b7ff' },
  { id: 'red', name: 'Red', dark: true, background: '#251416', foreground: '#ffe7e7', accent: '#ff9b9b' },
  { id: 'slate', name: 'Slate', dark: true, background: '#2e3440', foreground: '#e5e9f0', accent: '#88c0d0' },
  { id: 'midnight', name: 'Midnight', dark: true, background: '#0d0f1e', foreground: '#e3e6ff', accent: '#9aa5ff' },
  { id: 'purple', name: 'Purple', dark: true, background: '#1c1626', foreground: '#ece6f7', accent: '#c4a3ff' },
  { id: 'forest', name: 'Forest', dark: true, background: '#141a14', foreground: '#e3ecdc', accent: '#a8d58a' },
  { id: 'coffee', name: 'Coffee', dark: true, background: '#1f1813', foreground: '#f0e6dc', accent: '#e0b585' },
  { id: 'solarized', name: 'Solarized', dark: true, background: '#002b36', foreground: '#eee8d5', accent: '#35b5ab' },
  { id: 'petrol', name: 'Petrol', dark: true, background: '#025a6c', foreground: '#e8f7fa', accent: '#8ff0e4' },
  { id: 'light', name: 'Light', dark: false, background: '#fbfdfc', foreground: '#2d3532', accent: '#206040' },
  { id: 'beige', name: 'Beige', dark: false, background: '#f4ecdf', foreground: '#352b24', accent: '#886143' },
  { id: 'paper', name: 'Paper', dark: false, background: '#f5f5f4', foreground: '#1c1c1c', accent: '#3f3f46' },
  { id: 'sky', name: 'Sky', dark: false, background: '#f2f7fd', foreground: '#182a42', accent: '#2563b8' },
  { id: 'mint', name: 'Mint', dark: false, background: '#f0f8f4', foreground: '#16302a', accent: '#1f7a5c' },
  { id: 'lavender', name: 'Lavender', dark: false, background: '#f6f3fc', foreground: '#2a2140', accent: '#6b47c2' },
  { id: 'rose', name: 'Rose', dark: false, background: '#fcf3f4', foreground: '#3d1f26', accent: '#b23a5a' },
  {
    id: 'solarized-light',
    name: 'Solarized light',
    dark: false,
    background: '#fdf6e3', foreground: '#073642',
    accent: '#268bd2',
  },
] as const;
export type Theme = (typeof themes)[number]['id'];
export const themeIds = themes.map((t) => t.id) as [Theme, ...Theme[]];
export const darkThemeIds = themes.filter((t) => t.dark).map((t) => t.id) as [Theme, ...Theme[]];
export const lightThemeIds = themes.filter((t) => !t.dark).map((t) => t.id) as [Theme, ...Theme[]];
export const isDarkTheme = (theme: Theme) => themes.find((t) => t.id === theme)?.dark ?? true;

/** Accent presets: one hue each, lightened for dark themes and deepened for light ones. */
export const accents = [
  { id: 'green', name: 'Green', color: '#22a06b' },
  { id: 'teal', name: 'Teal', color: '#14b8a6' },
  { id: 'cyan', name: 'Cyan', color: '#06b6d4' },
  { id: 'azure', name: 'Azure', color: '#3b82f6' },
  { id: 'indigo', name: 'Indigo', color: '#6366f1' },
  { id: 'violet', name: 'Violet', color: '#8b5cf6' },
  { id: 'pink', name: 'Pink', color: '#ec4899' },
  { id: 'crimson', name: 'Crimson', color: '#e11d48' },
  { id: 'orange', name: 'Orange', color: '#f97316' },
  { id: 'amber', name: 'Amber', color: '#f59e0b' },
  { id: 'lime', name: 'Lime', color: '#84cc16' },
  { id: 'gray', name: 'Gray', color: '#8a8f98' },
] as const;
export type AccentPreset = (typeof accents)[number]['id'];
/** `theme` keeps the theme's own accent; otherwise a preset id or a custom `#rrggbb`. */
export type Accent = 'theme' | AccentPreset | `#${string}`;
export const accentIds = accents.map((a) => a.id) as [AccentPreset, ...AccentPreset[]];
export const CUSTOM_ACCENT = /^#[0-9a-f]{6}$/i;
export const isAccent = (value: unknown): value is Accent =>
  value === 'theme' ||
  accentIds.includes(value as AccentPreset) ||
  (typeof value === 'string' && CUSTOM_ACCENT.test(value));
export const accentHex = (accent: Accent) =>
  accent === 'theme' ? undefined : (accents.find((a) => a.id === accent)?.color ?? accent);

/**
 * CSS colour for an accent on a dark or light theme. Keeps the hue and chroma and clamps
 * the lightness, so any chosen colour stays readable as text and as a fill.
 */
export const accentColor = (hex: string, dark: boolean) =>
  dark
    ? `oklch(from ${hex} clamp(0.72, l, 0.84) c h)`
    : `oklch(from ${hex} clamp(0.42, l, 0.55) c h)`;
