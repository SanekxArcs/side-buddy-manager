import { applyTheme, readTheme, useTheme } from '../../lib/theme';
import { t, useLanguage } from '../../lib/i18n';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { UnifiedSearch } from '../../components/UnifiedSearch';
import { MotionProvider } from '../../components/motion';
import '../sidepanel/theme.css';
import { hydrateBackupPreferences } from '../../lib/backup-preferences';
await hydrateBackupPreferences().catch(() => undefined);
applyTheme(readTheme());
const close = () => {
  if (window.parent !== window) window.parent.postMessage({ type: 'nested-palette-close' }, '*');
  else window.close();
};
function Palette() {
  useTheme();
  const [language] = useLanguage();
  useEffect(() => {
    document.title = t('Find in Side Buddy Manager');
  }, [language]);
  return (
    <main
      role="dialog"
      aria-label={t('Search everything')}
      className="flex h-dvh min-h-0 flex-col overflow-hidden rounded-xl border bg-background text-foreground shadow-2xl"
    >
      <UnifiedSearch onClose={close} onOpened={close} />
    </main>
  );
}
createRoot(document.getElementById('root')!).render(
  <MotionProvider>
    <Palette />
  </MotionProvider>,
);
