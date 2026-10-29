import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: 'Nested Tab Manager',
    description:
      'A local home for your tabs. Nested folders, global workspaces, and optional Chrome groups.',
    minimum_chrome_version: '116',
    permissions: [
      'tabs',
      'tabGroups',
      'sidePanel',
      'storage',
      'alarms',
      'idle',
      'favicon',
      'activeTab',
      'scripting',
    ],
    optional_permissions: ['bookmarks'],
    optional_host_permissions: [
      'https://generativelanguage.googleapis.com/*',
      'https://*.convex.site/*',
      'http://127.0.0.1:49837/*',
    ],
    commands: {
      'search-projects': {
        suggested_key: { default: 'Alt+Shift+K' },
        description: 'Search projects, folders and tabs',
      },
    },
    web_accessible_resources: [
      {
        resources: ['palette.html', 'assets/*'],
        matches: ['http://*/*', 'https://*/*', 'file:///*'],
        use_dynamic_url: true,
      },
    ],
    icons: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
    action: {
      default_title: 'Open Nested Tabs',
      default_icon: { 16: 'icons/icon-16.png', 24: 'icons/icon-24.png', 32: 'icons/icon-32.png' },
    },
  },
});
