import { applyTheme, readTheme } from '../../lib/theme';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../../components/TabPanel';
import { MotionProvider } from '../../components/motion';
import './theme.css';
import { hydrateBackupPreferences } from '../../lib/backup-preferences';

await hydrateBackupPreferences().catch(() => undefined);
applyTheme(readTheme());

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MotionProvider>
      <App />
    </MotionProvider>
  </React.StrictMode>,
);
