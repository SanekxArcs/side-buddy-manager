import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({ plugins: [tailwindcss()] }),
  manifest: {
    name: '__MSG_extensionName__',
    default_locale: 'en',
    description: '__MSG_extensionDescription__',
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
      'contextMenus',
      'debugger',
      // Records a voice search for the on-page overlay; shows no permission warning.
      'offscreen',
    ],
    // nativeMessaging: Share with AI agents talks to the agent bridge on this computer.
    optional_permissions: ['bookmarks', 'notifications', 'webNavigation', 'nativeMessaging'],
    // Sites stay off-limits until Media controls is turned on and Chrome asks the user.
    optional_host_permissions: [
      'https://generativelanguage.googleapis.com/*',
      'http://*/*',
      'https://*/*',
    ],
    // Only search ships with a key; bind the rest in chrome://extensions/shortcuts.
    commands: {
      'search-projects': {
        suggested_key: { default: 'Alt+Shift+K' },
        description: 'Search workspaces, folders and tabs',
      },
      'open-panel': { description: 'Open the side panel' },
      'save-close-tab': { description: 'Save & close the current tab' },
      'sleep-window': { description: 'Sleep the other tabs in this window' },
      'jump-to-active': { description: 'Show the current tab in the tree' },
      'next-workspace': { description: 'Next workspace' },
      'previous-workspace': { description: 'Previous workspace' },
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
      default_title: '__MSG_actionTitle__',
      default_icon: { 16: 'icons/icon-16.png', 24: 'icons/icon-24.png', 32: 'icons/icon-32.png' },
    },
  },
});
