import { Check, Pipette } from 'lucide-react';
import { t } from '../lib/i18n';
import { cn } from '../lib/utils';
import { accents, isDarkTheme, themes, useAccent, type Theme } from '../lib/theme';
import { accentColor, accentHex, CUSTOM_ACCENT } from '../core/themes';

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
    // Swatches are light on dark themes and deep on light ones.
    mark = dark ? 'text-black/70' : 'text-white';
  return (
    <>
      <div>
        <h3 className="font-medium">{t('Theme')}</h3>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {t('Applied instantly to the panel and search. Saved on this browser.')}
        </p>
      </div>
      {([true, false] as const).map((group) => (
        <div key={String(group)} className="space-y-1.5">
          <h4 className="text-[10px] font-medium text-muted-foreground uppercase">
            {t(group ? 'Dark themes' : 'Light themes')}
          </h4>
          <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-3">
            {themes
              .filter((item) => item.dark === group)
              .map((item) => (
                <button
                  key={item.id}
                  aria-label={t('Theme {0}', [t(item.name)])}
                  aria-pressed={theme === item.id}
                  onClick={() => onThemeChange(item.id)}
                  className={cn(
                    'min-w-0 rounded-lg border p-1.5 text-left transition-colors hover:bg-muted/50',
                    theme === item.id && 'border-primary bg-accent',
                  )}
                >
                  <span
                    className="mb-1.5 flex h-8 items-center gap-1 rounded border px-2"
                    style={{ backgroundColor: item.background }}
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: hex ? accentColor(hex, item.dark) : item.accent }}
                    />
                    <span
                      className="h-1 w-6 rounded"
                      style={{
                        backgroundColor: hex ? accentColor(hex, item.dark) : item.accent,
                        opacity: 0.65,
                      }}
                    />
                  </span>
                  <span className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="truncate">{t(item.name)}</span>
                    {theme === item.id && <Check className="size-3 shrink-0 text-primary" />}
                  </span>
                </button>
              ))}
          </div>
        </div>
      ))}
      <div>
        <h3 className="font-medium">{t('Accent color')}</h3>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {t('Buttons, highlights and the active tab. Kept when you switch themes.')}
        </p>
      </div>
      <div
        role="group"
        aria-label={t('Accent color')}
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          aria-label={t('Theme default')}
          title={t('Theme default')}
          aria-pressed={accent === 'theme'}
          onClick={() => setAccent('theme')}
          className={cn(
            'flex h-6 items-center gap-1 rounded-full border px-2 text-[10px] transition-colors hover:bg-muted/50',
            accent === 'theme' && 'border-primary bg-accent',
          )}
        >
          <span className="size-2.5 rounded-full" style={{ backgroundColor: own }} />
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
              'flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition-transform hover:scale-110',
              accent === item.id && 'ring-2 ring-foreground/70',
            )}
            style={{ backgroundColor: accentColor(item.color, dark) }}
          >
            {accent === item.id && <Check className={cn('size-3', mark)} />}
          </button>
        ))}
        <label
          title={t('Custom accent color')}
          className={cn(
            'relative flex size-6 cursor-pointer items-center justify-center rounded-full border ring-offset-2 ring-offset-background transition-transform hover:scale-110',
            custom && 'ring-2 ring-foreground/70',
          )}
          style={
            custom
              ? { backgroundColor: accentColor(accent, dark) }
              : {
                  background:
                    'conic-gradient(#ef4444, #f59e0b, #84cc16, #14b8a6, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
                }
          }
        >
          <Pipette className={cn('size-3', custom ? mark : 'text-white drop-shadow')} />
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
