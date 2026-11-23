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
    </>
  );
}

/**
 * Where the menu bar sits, as two drawings of the panel: the bar with the views, search and
 * settings at the top or at the bottom. Shown right after the language.
 */
export function MenuPositionSetting() {
  const [menuPosition, setMenuPosition] = useMenuPosition();
  return (
    <div className="space-y-1.5">
      <div className="space-y-0.5 px-1">
        <h3 className="text-xs font-medium">{t('Menu position')}</h3>
        <p className="text-[11px] leading-snug text-muted-foreground">
          {t('Where the bar with views, search and settings sits in the panel.')}{' '}
          {t('You can also right-click the bar to move it.')}
        </p>
      </div>
      <div role="group" aria-label={t('Menu position')} className="grid grid-cols-2 gap-2">
        {(['top', 'bottom'] as MenuPosition[]).map((position) => {
          const on = menuPosition === position;
          const bar = (
            <span className="flex h-4 shrink-0 items-center gap-0.5 rounded-[5px] bg-muted px-1">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={cn(
                    'h-1.5 rounded-full',
                    i === 0 ? 'w-3 bg-primary' : 'w-2 bg-muted-foreground/40',
                  )}
                />
              ))}
              <span className="ml-auto size-2 rounded-full bg-muted-foreground/40" />
            </span>
          );
          return (
            <button
              key={position}
              aria-pressed={on}
              aria-label={t(position === 'top' ? 'Top' : 'Bottom')}
              aria-describedby={`menu-position-${position}`}
              onClick={() => setMenuPosition(position)}
              className={cn(
                'group min-w-0 rounded-xl p-1.5 text-left transition-[background-color,box-shadow] duration-150',
                on
                  ? 'bg-primary/[0.06] ring-2 ring-primary'
                  : 'bg-card ring-1 ring-foreground/[0.08] hover:ring-foreground/20',
              )}
            >
              <span
                aria-hidden="true"
                className="flex h-24 flex-col gap-1 rounded-lg bg-background p-1.5 ring-1 ring-foreground/10"
              >
                {position === 'top' && bar}
                <span className="flex flex-1 flex-col gap-1 pt-0.5">
                  {[70, 90, 55, 80, 65].map((width, i) => (
                    <span key={i} className="flex items-center gap-1">
                      <span className="size-1.5 shrink-0 rounded-[2px] bg-muted-foreground/40" />
                      <span
                        className="h-1 rounded-full bg-muted-foreground/25"
                        style={{ width: width + '%' }}
                      />
                    </span>
                  ))}
                </span>
                {position === 'bottom' && bar}
              </span>
              <span
                className={cn(
                  'mt-1.5 block px-0.5 text-xs leading-tight font-medium',
                  on ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {t(position === 'top' ? 'Top' : 'Bottom')}
              </span>
              <span
                id={`menu-position-${position}`}
                className="mt-0.5 block px-0.5 text-[10.5px] leading-snug text-muted-foreground"
              >
                {t(
                  position === 'top'
                    ? 'Views and search above the tree, like a browser toolbar.'
                    : 'Views and search under the tree, close to the thumb on a touch screen.',
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
