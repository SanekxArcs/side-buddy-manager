import { Pipette } from 'lucide-react';
import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import { accents, isDarkTheme, themes, useAccent, type Theme } from '../lib/theme';
import { accentColor, accentHex, CUSTOM_ACCENT } from '../core/themes';
import { useMenuPosition, type MenuPosition } from '../lib/menu-position';

/** Theme cards in dark and light groups, then the accent colour that works with any of them. */
export function AppearanceSettings({
  theme,
  onThemeChange,
}: {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
}) {
  const [accent, setAccent] = useAccent();
  const [menuPosition, setMenuPosition] = useMenuPosition();
  const hex = accentHex(accent),
    dark = isDarkTheme(theme),
    custom = accent.startsWith('#'),
    own = themes.find((item) => item.id === theme)!.accent,
    // The pipette is light on a deep custom colour and dark on a pale one.
    mark = dark ? 'text-black/70' : 'text-white';
  return (
    <>
      <div className="space-y-0.5 px-1">
        <h3 className="text-xs font-medium">{t('Theme')}</h3>
        <p className="text-[11px] leading-snug text-muted-foreground">
          {t('Applied instantly to the panel and search. Saved on this browser.')}
        </p>
      </div>
      {([true, false] as const).map((group) => (
        <div key={String(group)} className="space-y-1.5">
          <h4 className="px-1 text-[11px] font-medium text-muted-foreground">
            {t(group ? 'Dark themes' : 'Light themes')}
          </h4>
          <div className="grid grid-cols-2 gap-2 min-[300px]:grid-cols-3">
            {themes
              .filter((item) => item.dark === group)
              .map((item) => {
                const dot = hex ? accentColor(hex, item.dark) : item.accent;
                return (
                  <button
                    key={item.id}
                    aria-label={t('Theme {0}', [t(item.name)])}
                    aria-pressed={theme === item.id}
                    onClick={() => onThemeChange(item.id)}
                    className={cn(
                      'group min-w-0 rounded-lg p-1 text-left transition-[background-color] duration-150 hover:bg-card',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-10 items-end justify-between rounded-md px-2 pb-1.5',
                        theme === item.id && 'outline-2 outline-offset-2 outline-primary',
                      )}
                      style={{
                        backgroundColor: item.background,
                        color: item.foreground,
                        boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${item.foreground} 14%, transparent)`,
                      }}
                    >
                      <span aria-hidden="true" className="text-xs leading-none font-medium">
                        Aa
                      </span>
                      <span className="size-2 rounded-full" style={{ backgroundColor: dot }} />
                    </span>
                    <span
                      className={cn(
                        'mt-1 block truncate px-0.5 text-[11px] leading-tight',
                        theme === item.id ? 'text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {t(item.name)}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      ))}
      <div className="space-y-0.5 px-1">
        <h3 className="text-xs font-medium">{t('Accent color')}</h3>
        <p className="text-[11px] leading-snug text-muted-foreground">
          {t('Buttons, highlights and the active tab. Kept when you switch themes.')}
        </p>
      </div>
      <div
        role="group"
        aria-label={t('Accent color')}
        className="flex flex-wrap items-center gap-2 px-1 py-0.5"
      >
        <button
          aria-label={t('Theme default')}
          title={t('Theme default')}
          aria-pressed={accent === 'theme'}
          onClick={() => setAccent('theme')}
          className={cn(
            'flex h-6 items-center gap-1.5 rounded-full bg-card pr-2.5 pl-1 text-[11px] ring-offset-2 ring-offset-background transition-[color,box-shadow] duration-150 hover:text-foreground',
            accent === 'theme' ? 'text-foreground ring-2 ring-primary' : 'text-muted-foreground',
          )}
        >
          <span className="size-4 rounded-full" style={{ backgroundColor: own }} />
          {t('Theme default')}
        </button>
        {accents.map((item) => (
          <button
            key={item.id}
            aria-label={t('Accent {0}', [t(item.name)])}
            title={t(item.name)}
            aria-pressed={accent === item.id}
            onClick={() => setAccent(item.id)}
            className={cn(
              'size-6 rounded-full ring-offset-2 ring-offset-background transition-[transform,box-shadow] duration-150 hover:scale-110',
              accent === item.id && 'ring-2 ring-primary',
            )}
            style={{ backgroundColor: accentColor(item.color, dark) }}
          />
        ))}
        <label
          title={t('Custom accent color')}
          className={cn(
            'relative flex size-6 cursor-pointer items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-[transform,box-shadow] duration-150 hover:scale-110',
            custom
              ? 'ring-2 ring-primary'
              : 'bg-card text-muted-foreground ring-1 ring-border ring-offset-0',
          )}
          style={custom ? { backgroundColor: accentColor(accent, dark) } : undefined}
        >
          <Pipette className={cn('size-3', custom && mark)} />
          <input
            type="color"
            aria-label={t('Custom accent color')}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            value={custom ? accent : (hex ?? '#3b82f6')}
            onChange={(e) => {
              if (CUSTOM_ACCENT.test(e.target.value)) setAccent(e.target.value as `#${string}`);
            }}
          />
        </label>
      </div>
      <div className="space-y-0.5 px-1">
        <h3 className="text-xs font-medium">{t('Menu position')}</h3>
        <p className="text-[11px] leading-snug text-muted-foreground">
          {t('Where the bar with views, search and settings sits in the panel.')}{' '}
          {t('You can also right-click the bar to move it.')}
        </p>
      </div>
      <div
        role="group"
        aria-label={t('Menu position')}
        className="mx-1 flex w-fit items-center gap-0.5 rounded-lg bg-muted p-0.5"
      >
        {(['top', 'bottom'] as MenuPosition[]).map((position) => (
          <button
            key={position}
            aria-pressed={menuPosition === position}
            onClick={() => setMenuPosition(position)}
            className={cn(
              'h-7 rounded-md px-3 text-xs transition-[background-color,color] duration-150',
              menuPosition === position
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(position === 'top' ? 'Top' : 'Bottom')}
          </button>
        ))}
      </div>
    </>
  );
}
