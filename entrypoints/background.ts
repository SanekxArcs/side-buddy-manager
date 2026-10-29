import { WorkBuddySync } from '../core/workbuddy-sync';
import { ActivityService } from '../core/activity-service';
import { Engine } from '../core/engine';
import type { State } from '../core/model';
import { Database } from '../db/database';
import { BUILD_VERSION, PROTOCOL_VERSION } from '../shared/protocol';
import { featureCommand, isFeature } from '../core/features';
import { mountPalette } from '../core/page-palette';
import { FullBackupService, isFullBackupCommand } from '../core/full-backup-service';

export default defineBackground(() => {
  const repository = new Database();
  const engine = new Engine(chrome, repository);
  const activity = new ActivityService(engine);
  const workBuddy = new WorkBuddySync(activity, undefined, () => engine.workBuddyProjects());
  const backup = new FullBackupService(engine, activity, repository);
  const activityReady = backup.recover().then(() => activity.initialize());
  const track = () => {
    const now = Date.now();
    void activityReady
      .then(() => activity.capture(now))
      .catch((e) => console.error('Activity tracker:', e));
  };
  chrome.tabs.onActivated.addListener(() => track());
  chrome.tabs.onUpdated.addListener((id, info, tab) => {
    if (!tab.incognito && (tab.pendingUrl || info.url))
      engine.observeTabUrl(id, tab.pendingUrl || info.url!);
    if (tab.active && (info.url || info.title || info.status === 'complete')) track();
  });
  chrome.tabs.onRemoved.addListener(() => track());
  chrome.windows.onFocusChanged.addListener(() => track());
  chrome.idle.onStateChanged.addListener(() => track());
  chrome.runtime.onStartup.addListener(() => track());
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'workbuddy-sync')
      void activityReady.then(() => workBuddy.sync()).catch(console.error);
    if (alarm.name === 'activity-checkpoint') track();
  });
  void chrome.alarms.create('workbuddy-sync', { periodInMinutes: 1 });
  void activityReady.then(() => workBuddy.sync()).catch(console.error);
  void chrome.alarms.create('activity-checkpoint', { periodInMinutes: 1 });
  track();
  let lastNotifiedRevision: number | undefined;
  const notify = (state?: State | string) => {
    const revision = typeof state === 'object' ? state.revision : undefined;
    if (revision !== undefined && revision === lastNotifiedRevision) return;
    if (revision !== undefined) lastNotifiedRevision = revision;
    void chrome.runtime.sendMessage({ type: 'stateChanged' }).catch(() => {});
  };
  let scheduled: ReturnType<typeof setTimeout> | undefined;
  const reconcile = () => {
    engine.invalidate();
    clearTimeout(scheduled);
    scheduled = setTimeout(() => {
      void activityReady
        .then(() => engine.execute({ type: 'reconcile' }))
        .then(notify)
        .catch((e) => {
          console.error('Reconciliation:', e);
          notify();
        });
    }, 120);
  };
  // Register listeners synchronously, before any asynchronous initialization.
  chrome.tabs.onActivated.addListener(reconcile);
  chrome.tabs.onCreated.addListener((tab) => {
    if (!tab.incognito && tab.id != null && (tab.pendingUrl || tab.url))
      engine.observeTabUrl(tab.id, tab.pendingUrl || tab.url!);
    if (!tab.incognito && tab.id != null) engine.observeOpener(tab.id, tab.openerTabId);
    reconcile();
  });
  chrome.tabs.onUpdated.addListener(reconcile);
  chrome.tabs.onRemoved.addListener((id) => {
    engine.forgetTab(id);
    reconcile();
  });
  chrome.tabs.onMoved.addListener(reconcile);
  chrome.tabs.onAttached.addListener(reconcile);
  chrome.tabs.onDetached.addListener(reconcile);
  chrome.tabs.onReplaced.addListener((added, removed) => {
    engine.invalidate();
    void activityReady
      .then(() => engine.execute({ type: 'replace', added, removed }))
      .then(notify)
      .catch(console.error);
  });
  chrome.tabGroups.onCreated.addListener(reconcile);
  chrome.tabGroups.onUpdated.addListener(reconcile);
  chrome.tabGroups.onRemoved.addListener(reconcile);
  chrome.tabGroups.onMoved.addListener(reconcile);
  chrome.windows.onRemoved.addListener(reconcile);
  chrome.windows.onFocusChanged.addListener(reconcile);
  chrome.runtime.onStartup.addListener(reconcile);
  chrome.runtime.onInstalled.addListener(() => {
    void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
    void chrome.alarms.create('reconcile', { periodInMinutes: 1 });
    reconcile();
  });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'reconcile') reconcile();
  });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (
      sender.id !== chrome.runtime.id ||
      message?.channel !== 'nested-tabs' ||
      typeof message.command?.type !== 'string'
    )
      return;
    if (message.command.type.startsWith('workBuddy')) {
      if (sender.url?.split(/[?#]/)[0] !== chrome.runtime.getURL('/sidepanel.html')) {
        sendResponse({ ok: false, error: 'Open the Work Buddy connection in the side panel.' });
        return;
      }
      void activityReady
        .then(async () => {
          if (message.command.type === 'workBuddyProjects')
            return workBuddy.projects(message.command.refresh !== false);
          if (message.command.type === 'workBuddyProjectLink')
            return workBuddy.linkProject(message.command.link);
          if (message.command.type === 'workBuddyStatus') return workBuddy.status();
          if (message.command.type === 'workBuddyConfigure')
            return workBuddy.configure(message.command.config);
          if (message.command.type === 'workBuddyConfigureLocal')
            return workBuddy.configureLocal(message.command.config);
          if (message.command.type === 'workBuddySync') {
            await workBuddy.sync(true);
            return workBuddy.status();
          }
          throw Error('Unknown Work Buddy command');
        })
        .then((value) => sendResponse({ ok: true, value }))
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      return true;
    }
    if (message.command.type === 'handshake') {
      sendResponse({ ok: true, value: { version: BUILD_VERSION, protocol: PROTOCOL_VERSION } });
      return;
    }
    if (isFullBackupCommand(message.command.type)) {
      if (sender.url?.split(/[?#]/)[0] !== chrome.runtime.getURL('/sidepanel.html')) {
        sendResponse({ ok: false, error: 'Open backup settings in the side panel.' });
        return;
      }
      void activityReady
        .then(() => backup.command(message.command))
        .then((value) => {
          sendResponse({ ok: true, value });
          if (message.command.type === 'fullBackupRestore') notify();
        })
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      return true;
    }
    if (message.command.type.startsWith('tracker')) {
      void activityReady
        .then(() => activity.command(message.command))
        .then(async (value) => {
          if (
            ['trackerSettings', 'trackerDeleteDay', 'trackerDeleteAll'].includes(
              message.command.type,
            )
          ) {
            // Settings/deletions must be re-uploaded after a possibly stale in-flight run.
            await workBuddy.resync();
          }
          return value;
        })
        .then((value) => sendResponse({ ok: true, value }))
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      return true;
    }
    if (isFeature(message.command.type)) {
      void activityReady
        .then(() => featureCommand(message.command, engine))
        .then((value) => {
          sendResponse({ ok: true, value });
          if (message.command.type === 'aiApplyProposal' || message.command.type === 'openBookmark')
            notify();
        })
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      return true;
    }
    if (message.command.type === 'aiApply') {
      sendResponse({ ok: false, error: 'Apply proposals from the AI review screen.' });
      return;
    }
    // Call in the originating click gesture, before any asynchronous tree work.
    if (message.command.type === 'reveal' && sender.tab?.windowId != null) {
      void chrome.sidePanel.open({ windowId: sender.tab.windowId }).catch(console.error);
    }
    void activityReady
      .then(() => engine.executeForPanel(message.command))
      .then((value) => {
        sendResponse({ ok: true, value });
        if (message.command.type !== 'read' && message.command.type !== 'export') notify();
      })
      .catch((e) => sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) }));
    return true;
  });
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command !== 'search-projects') return;
    const show = async () => {
      try {
        if (!tab?.id) throw Error('No active page');
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: mountPalette,
          args: [chrome.runtime.getURL('/palette.html'), 'chrome-extension://' + chrome.runtime.id],
        });
      } catch {
        await chrome.windows.create({
          url: chrome.runtime.getURL('/palette.html'),
          type: 'popup',
          width: 580,
          height: 500,
          focused: true,
        });
      }
    };
    void show().catch(console.error);
  });
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
  void chrome.alarms.create('reconcile', { periodInMinutes: 1 });
  reconcile();
});
