import { applyTheme, readTheme } from '../../lib/theme';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '../../components/TabPanel';
import './theme.css';

applyTheme(readTheme());

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
