import { ActivityService } from '../core/activity-service';
import { Engine, type Command } from '../core/engine';
import { Database } from '../db/database';
import { BUILD_VERSION, PROTOCOL_VERSION } from '../shared/protocol';
import { featureCommand, isFeature } from '../core/features';
import { mountPalette } from '../core/page-palette';

export default defineBackground(() => {
  const engine = new Engine(chrome, new Database());
  const activity = new ActivityService(engine);
  const activityReady = activity.initialize();
  const track = () => {
    const now = Date.now();
    void activityReady
      .then(() => activity.capture(now))
      .catch((e) => console.error('Activity tracker:', e));
  };
  chrome.tabs.onActivated.addListener(() => track());
  chrome.tabs.onUpdated.addListener((_id, info, tab) => {
    if (tab.active && (info.url || info.title || info.status === 'complete')) track();
  });
  chrome.tabs.onRemoved.addListener(() => track());
  chrome.windows.onFocusChanged.addListener(() => track());
  chrome.idle.onStateChanged.addListener(() => track());
  chrome.runtime.onStartup.addListener(() => track());
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'activity-checkpoint') track();
  });
  void chrome.alarms.create('activity-checkpoint', { periodInMinutes: 1 });
  track();
  const notify = () => {
    void chrome.runtime.sendMessage({ type: 'stateChanged' }).catch(() => {});
  };
  let scheduled: ReturnType<typeof setTimeout> | undefined;
  const reconcile = () => {
    clearTimeout(scheduled);
    scheduled = setTimeout(() => {
      void engine
        .execute({ type: 'reconcile' })
        .then(notify)
        .catch((e) => {
          console.error('Reconciliation:', e);
          notify();
        });
    }, 120);
  };
  // Register listeners synchronously, before any asynchronous initialization.
  chrome.tabs.onActivated.addListener(reconcile);
  chrome.tabs.onCreated.addListener(reconcile);
  chrome.tabs.onUpdated.addListener(reconcile);
  chrome.tabs.onRemoved.addListener(reconcile);
  chrome.tabs.onMoved.addListener(reconcile);
  chrome.tabs.onAttached.addListener(reconcile);
  chrome.tabs.onDetached.addListener(reconcile);
  chrome.tabs.onReplaced.addListener((added, removed) => {
    void engine.execute({ type: 'replace', added, removed }).then(notify).catch(console.error);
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
    if (message.command.type === 'handshake') {
      sendResponse({ ok: true, value: { version: BUILD_VERSION, protocol: PROTOCOL_VERSION } });
      return;
    }
    if (message.command.type.startsWith('tracker')) {
      void activityReady
        .then(() => activity.command(message.command))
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
      void featureCommand(message.command, engine)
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
    void engine
      .execute(message.command as Command)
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
          args: [chrome.runtime.getURL('/palette.html')],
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
