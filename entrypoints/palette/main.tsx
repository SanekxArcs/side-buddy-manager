import { applyTheme, readTheme, useTheme } from '../../lib/theme';
import { createRoot } from 'react-dom/client';
import { UnifiedSearch } from '../../components/UnifiedSearch';
import '../sidepanel/theme.css';
applyTheme(readTheme());
const close = () => {
  if (window.parent !== window) window.parent.postMessage({ type: 'nested-palette-close' }, '*');
  else window.close();
};
function Palette() {
  useTheme();
  return (
    <main
      role="dialog"
      aria-label="Search all projects"
      className="flex h-dvh min-h-0 flex-col overflow-hidden rounded-xl border bg-background text-foreground shadow-2xl"
    >
      <UnifiedSearch onClose={close} onOpened={close} />
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<Palette />);
