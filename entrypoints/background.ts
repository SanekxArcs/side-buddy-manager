import {
  startBookmarkAutomation,
  saveSuggestedBookmark,
  recordFiling,
} from '../lib/bookmarks/automation';
import { removeWorkBuddy } from '../lib/remove-work-buddy';
import { ActivityService } from '../core/activity-service';
import { AgentShare } from '../core/agent-share';
import { Engine } from '../core/engine';
import type { State } from '../core/model';
import { Database } from '../db/database';
import { BUILD_VERSION, PROTOCOL_VERSION } from '../shared/protocol';
import { featureCommand, isFeature } from '../core/features';
import { mountPalette } from '../core/page-palette';
import { FullBackupService, isFullBackupCommand } from '../core/full-backup-service';
import { ancestors, INBOX } from '../core/model';
import { trackMediaTabs } from '../lib/media';
import { registerSnapshotCapture } from '../lib/bookmarks/snapshot-capture';
import { ensureAlarms } from '../lib/alarms';
import { createBlankTabSweeper } from '../lib/blank-tab-sweeper';
import { SHOW_TASK, TaskService } from '../core/task-service';
import { isTaskCommand } from '../core/tasks';
import { WorkdayService } from '../core/workday-service';
import { isWorkdayCommand, type SoundKind } from '../core/workday';
import { trackerGroup } from '../core/activity';
import { WORKDAY_SOUND, type SoundMessage } from '../lib/workday-sound';
import { currentLanguage, t } from '../lib/i18n-core';
import { languageReady, startWorkerLanguage } from '../lib/worker-language';
import { createMenuScheduler, MENU_ROOT } from '../lib/context-menus';
import {
  MARK_SELF_CREATED,
  markSelfCreatedCommand,
  ownSelfCreatedStore,
  storeSelfCreated,
} from '../lib/bookmarks/self-created';

export default defineBackground(() => {
  // Loaded before menus and notifications; a change in the panel retitles the menus.
  startWorkerLanguage(() => rebuildMenus());
  // Registered first so a paused player keeps its controls in the panel.
  trackMediaTabs();
  registerSnapshotCapture();
  // The worker alone writes the auto-sort bypass marks; panels ask it by message.
  ownSelfCreatedStore();
  startBookmarkAutomation();
  // Tasks keep their own store and a single alarm for the next reminder.
  const tasks = new TaskService();
  tasks.start();
  // One offscreen page serves both the voice recorder and the work day's sounds.
  const offscreenPage = () =>
    chrome.offscreen.hasDocument().then((open) =>
      open
        ? undefined
        : chrome.offscreen.createDocument({
            url: 'recorder.html',
            reasons: [chrome.offscreen.Reason.USER_MEDIA, chrome.offscreen.Reason.AUDIO_PLAYBACK],
            justification:
              'Records a spoken search phrase when the user presses the microphone, and plays the work day reminder sound.',
          }),
    );
  // The work day keeps its own store; the worker has no audio, so the offscreen page plays.
  const playSound = async (kind: SoundKind, volume: number) => {
    await offscreenPage();
    // The page may still be loading: no listener means no answer yet.
    for (let attempt = 0; attempt < 10; attempt++) {
      const answer = await chrome.runtime
        .sendMessage({ target: WORKDAY_SOUND, kind, volume } satisfies SoundMessage)
        .catch(() => undefined);
      if (answer) return;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  };
  const repository = new Database();
  const engine = new Engine(chrome, repository);
  const activity = new ActivityService(engine);
  const backup = new FullBackupService(engine, activity, repository);
  // The work day keeps its own store; its hours per project come from what the tracker saw.
  const workday = new WorkdayService(chrome, Date.now, playSound, (day) =>
    storageReady().then(
      () =>
        activity.withBackup(
          async (data) =>
            data.intervals
              .filter((row) => row.day === day)
              .map((row) => ({
                start: row.start,
                end: row.end,
                name: trackerGroup(row, 'project', []),
                chosen: !!row.project,
              })),
          day,
        ),
      () => undefined,
    ),
  );
  workday.start();
  // Startup recovery must never take the whole worker down: tree commands keep working and
  // the activity/backup features report the storage problem instead of a raw Dexie error.
  let startupError: string | undefined;
  const activityReady = backup
    .recover()
    .then(() => activity.initialize())
    .catch((e) => {
      console.error('Startup recovery:', e);
      startupError =
        'Local activity storage could not be opened (' +
        (e instanceof Error ? e.message : String(e)) +
        '). Restart Chrome; if this persists, export a backup from Settings → Data.';
    });
  const storageReady = () =>
    activityReady.then(() => {
      if (startupError) throw Error(startupError);
    });
  // Mirrors activity to the agent bridge on this computer while Share with AI agents is on.
  const agents = new AgentShare((fromDay) =>
    storageReady().then(() =>
      // Always the light read (no paths or background rows); '0000-01-01' means every day.
      activity
        .withBackup(async (data) => data, fromDay ?? '0000-01-01')
        .then(async (data) => ({ ...data, workday: await workday.read() })),
    ),
  );
  agents.start();
  // Open panels re-read the tracker on this signal instead of polling quickly.
  const trackerChanged = () =>
    void chrome.runtime.sendMessage({ type: 'trackerChanged' }).catch(() => {});
  const track = () => {
    const now = Date.now();
    void storageReady()
      .then(() => activity.capture(now))
      .then(trackerChanged)
      .catch((e) => console.error('Activity tracker:', e));
  };
  chrome.tabs.onActivated.addListener(() => track());
  chrome.tabs.onUpdated.addListener((id, info, tab) => {
    if (!tab.incognito && (tab.pendingUrl || info.url))
      engine.observeTabUrl(id, tab.pendingUrl || info.url!);
    if (!tab.incognito && info.url) activity.noteUrl(id);
    // A tab starting or stopping sound starts or ends background listening.
    if (info.audible !== undefined || info.mutedInfo) track();
    // Title-only updates (players, chats, timers) do not change the visit; the checkpoint
    // alarm and the panel's reads pick up new titles without a capture per tick.
    if (tab.active && (info.url || info.status === 'complete')) track();
  });
  chrome.tabs.onRemoved.addListener((id) => {
    activity.forgetTab(id);
    track();
  });
  chrome.tabs.onCreated.addListener((tab) => {
    if (!tab.incognito && tab.id != null) activity.noteCreated(tab.id, tab.openerTabId);
  });
  // Detailed paths (typed, search, bookmark, back) with the optional webNavigation permission.
  let navigationWatched = false;
  const watchNavigation = () => {
    if (!chrome.webNavigation) return;
    engine.watchLinkTargets(true);
    if (navigationWatched) return;
    navigationWatched = true;
    // Only pages that opened a tab count as its opener, not apps outside Chrome.
    chrome.webNavigation.onCreatedNavigationTarget.addListener((d) => {
      engine.observeLinkTarget(d.tabId, d.sourceTabId);
    });
    chrome.webNavigation.onCommitted.addListener((d) => {
      if (d.frameId === 0)
        activity.noteNavigation(d.tabId, d.transitionType, d.transitionQualifiers);
    });
  };
  watchNavigation();
  chrome.permissions.onAdded.addListener(watchNavigation);
  chrome.permissions.onRemoved.addListener((p) => {
    if (p.permissions?.includes('webNavigation')) engine.watchLinkTargets(false);
  });
  chrome.windows.onFocusChanged.addListener(() => track());
  chrome.idle.onStateChanged.addListener(() => track());
  chrome.runtime.onStartup.addListener(() => track());
  track();
  let lastNotifiedRevision: number | undefined;
  const notify = (state?: State | string) => {
    const revision = typeof state === 'object' ? state.revision : undefined;
    if (revision !== undefined && revision === lastNotifiedRevision) return;
    if (revision !== undefined) lastNotifiedRevision = revision;
    void chrome.runtime.sendMessage({ type: 'stateChanged' }).catch(() => {});
    rebuildMenus();
  };
  let scheduled: ReturnType<typeof setTimeout> | undefined;
  let settling: ReturnType<typeof setTimeout> | undefined;
  const sweepBlankTabs = createBlankTabSweeper();
  const reconcile = () => {
    engine.invalidate();
    clearTimeout(scheduled);
    scheduled = setTimeout(() => {
      void activityReady
        .then(() => engine.execute({ type: 'reconcile' }))
        .then((state) => {
          notify(state);
          if (typeof state === 'object') void sweepBlankTabs(state);
          // A new tab that may still join an agent's group is checked once that is settled.
          const wait = engine.recheckIn();
          clearTimeout(settling);
          if (wait !== undefined) settling = setTimeout(reconcile, wait);
        })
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
    // Tabs restored or created asleep are not new pages the user just asked for.
    if (!tab.incognito && tab.id != null && !tab.discarded) engine.observeNewTab(tab.id, tab);
    reconcile();
  });
  chrome.tabs.onUpdated.addListener(reconcile);
  chrome.tabs.onRemoved.addListener((id, info) => {
    engine.forgetTab(id, info.isWindowClosing);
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
  chrome.runtime.onInstalled.addListener(reconcile);
  // Timer housekeeping: each engine command returns untouched when its setting is off.
  const housekeeping = (type: 'autoSleep' | 'autoSaveClose' | 'autoSnapshot' | 'autoCloseAgents') =>
    void activityReady
      .then(() => engine.execute({ type }))
      .then((value) => {
        if (type !== 'autoSnapshot') notify(value);
      })
      .catch((e) => console.error(type + ':', e));
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === 'reconcile') reconcile();
    if (alarm.name === 'activity-checkpoint') track();
    if (alarm.name === 'auto-sleep') housekeeping('autoSleep');
    if (alarm.name === 'stale-tabs') housekeeping('autoSaveClose');
    if (alarm.name === 'agent-groups') housekeeping('autoCloseAgents');
    if (alarm.name === 'auto-snapshot') housekeeping('autoSnapshot');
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
    if (message.command.type === MARK_SELF_CREATED) {
      // Acknowledged only once the marks are persisted, so the panel creates after that.
      void Promise.resolve()
        .then(() => storeSelfCreated(markSelfCreatedCommand.parse(message.command).urls))
        .then(() => sendResponse({ ok: true, value: null }))
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      return true;
    }
    const answer = (work: Promise<unknown>) =>
      void work
        .then((value) => sendResponse({ ok: true, value: value ?? null }))
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
    // A task picked in search: the panel opens inside the click and shows it in its editor.
    if (message.command.type === 'showTask') {
      if (sender.tab?.windowId != null)
        void chrome.sidePanel.open({ windowId: sender.tab.windowId }).catch(console.error);
      answer(
        chrome.storage.session.set({
          [SHOW_TASK]: { id: String(message.command.id), at: Date.now() },
        }),
      );
      return true;
    }
    // The page that records a voice search for the on-page overlay.
    if (message.command.type === 'voiceRecorder') {
      answer(offscreenPage());
      return true;
    }
    if (message.command.type === 'workdayImport') {
      answer(workday.importWorkBuddy(message.command.file));
      return true;
    }
    if (isWorkdayCommand(message.command.type)) {
      answer(workday.command(message.command));
      return true;
    }
    if (isTaskCommand(message.command.type)) {
      void tasks
        .command(message.command)
        .then((value) => sendResponse({ ok: true, value }))
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      return true;
    }
    if (isFullBackupCommand(message.command.type)) {
      if (sender.url?.split(/[?#]/)[0] !== chrome.runtime.getURL('/sidepanel.html')) {
        sendResponse({ ok: false, error: 'Open backup settings in the side panel.' });
        return;
      }
      void storageReady()
        .then(() => backup.command(message.command))
        .then((value) => {
          sendResponse({ ok: true, value });
          if (message.command.type === 'fullBackupRestore') {
            notify();
            // Restored tasks bring their own reminders.
            void tasks.tick().catch((e) => console.error('Tasks:', e));
            void workday.tick().catch((e) => console.error('Work day:', e));
          }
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
      void storageReady()
        .then(() => activity.command(message.command))
        .then((value) => {
          if (!['trackerRead', 'trackerSummaryPreview'].includes(message.command.type))
            trackerChanged();
          // Deleted days, a shorter retention or new exclusions must reach the agents' copy too.
          if (
            ['trackerDeleteDay', 'trackerDeleteAll', 'trackerSettings'].includes(
              message.command.type,
            )
          ) {
            agents.invalidate();
            void agents.sync(true).catch(() => {});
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
          if (['aiApplyProposal', 'openBookmark', 'openUrl'].includes(message.command.type))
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
        // Reveals are broadcast too: the search dialog and the on-page overlay rely on it
        // to focus the row, and a clean re-read costs no Chrome query and no save.
        if (message.command.type !== 'read' && message.command.type !== 'export') notify();
      })
      .catch((e) => sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) }));
    return true;
  });
  /** The tree entry of a Chrome tab, if the tab is tracked. */
  const nodeOfTab = async (tabId: number | undefined) => {
    if (tabId == null) return undefined;
    await activityReady;
    const s = (await engine.execute({ type: 'read' })) as State;
    return s.bindings.find((b) => b.tabId === tabId)?.nodeId;
  };
  const openPanel = (windowId: number | undefined) =>
    windowId == null
      ? Promise.resolve()
      : chrome.sidePanel.open({ windowId }).catch((e) => console.error('Side panel:', e));
  chrome.commands.onCommand.addListener((command, tab) => {
    // Every command other than search is unbound until the user picks a key.
    if (command === 'open-panel') {
      void openPanel(tab?.windowId);
      return;
    }
    if (command === 'save-close-tab') {
      void nodeOfTab(tab?.id)
        .then((id) => (id ? engine.execute({ type: 'saveClose', id }) : undefined))
        .then((value) => value && notify(value))
        .catch((e) => console.error('Save & close:', e));
      return;
    }
    if (command === 'sleep-window') {
      if (tab?.windowId == null) return;
      const windowId = tab.windowId;
      void activityReady
        .then(() => engine.execute({ type: 'sleepWindow', windowId }))
        .then(notify)
        .catch((e) => console.error('Sleep window:', e));
      return;
    }
    if (command === 'jump-to-active') {
      // Opening the panel must stay inside the key gesture; the reveal follows.
      void openPanel(tab?.windowId);
      void nodeOfTab(tab?.id)
        .then((id) => (id ? engine.execute({ type: 'reveal', id }) : undefined))
        .then((value) => value && notify(value))
        .catch((e) => console.error('Jump to active:', e));
      return;
    }
    if (command === 'next-workspace' || command === 'previous-workspace') {
      void openPanel(tab?.windowId);
      void chrome.runtime
        .sendMessage({
          type: 'switchWorkspace',
          direction: command === 'next-workspace' ? 1 : -1,
        })
        .catch(() => {});
      return;
    }
    if (command !== 'search-projects') return;
    const show = async () => {
      try {
        if (!tab?.id) throw Error('No active page');
        await languageReady();
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: mountPalette,
          args: [
            chrome.runtime.getURL('/palette.html'),
            'chrome-extension://' + chrome.runtime.id,
            t('Side Buddy Manager search'),
          ],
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
  // Right-click a page or a link to file it in a folder without opening the panel.
  // Builds are debounced and serialized: one finishes before the next reads state and rebuilds.
  const menus = createMenuScheduler({
    compute: async () => {
      await Promise.all([activityReady, languageReady()]);
      const s = (await engine.execute({ type: 'read' })) as State;
      const archived = new Set<string>();
      for (const n of s.nodes)
        if ((n.type === 'folder' && n.archived) || (n.parentId && archived.has(n.parentId)))
          archived.add(n.id);
      const recent = (id: string) =>
        Math.max(
          0,
          ...s.nodes
            .filter((n) => n.parentId === id && n.type === 'tab')
            .map((n) => n.lastAccessed ?? n.updatedAt),
        );
      const folders = s.nodes
        .filter((n) => n.type === 'folder' && !archived.has(n.id))
        .sort((a, b) => recent(b.id) - recent(a.id))
        .slice(0, 8)
        .map((n) => ({
          id: n.id,
          title: ancestors(s, n.id)
            .slice(0, -1)
            .reverse()
            .map((p) => p.title)
            .join(' / ')
            .slice(0, 80),
        }));
      const targets = [{ id: INBOX, title: 'Inbox' }, ...folders];
      // The language is part of the signature, so a language change rebuilds the titles.
      return { signature: JSON.stringify([currentLanguage(), targets]), targets };
    },
  });
  const rebuildMenus = menus.schedule;
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    const id = String(info.menuItemId);
    if (id === 'bookmark-save-page' || id === 'bookmark-save-link') {
      const url = id === 'bookmark-save-link' ? info.linkUrl : info.pageUrl;
      if (url)
        void saveSuggestedBookmark(
          url,
          (id === 'bookmark-save-link' ? info.selectionText : tab?.title) || url,
        ).catch((e) => recordFiling({ title: 'Could not save bookmark', message: String(e) }));
      return;
    }
    if (!id.startsWith(MENU_ROOT + ':')) return;
    const [, kind, parentId] = id.split(':');
    if (!parentId) return;
    const action = async () => {
      if (kind === 'link') {
        if (!info.linkUrl) return;
        return engine.execute({
          type: 'create',
          kind: 'tab',
          parentId,
          title: (info.selectionText || info.linkUrl).slice(0, 500),
          url: info.linkUrl,
        });
      }
      const nodeId = await nodeOfTab(tab?.id);
      if (!nodeId) throw Error('This page is not tracked by the extension.');
      return engine.execute({ type: 'move', id: nodeId, parentId });
    };
    void activityReady
      .then(action)
      .then((value) => value && notify(value))
      .catch((e) => console.error('Save to folder:', e));
  });
  chrome.runtime.onInstalled.addListener(rebuildMenus);
  chrome.runtime.onStartup.addListener(rebuildMenus);
  rebuildMenus();
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
  // Existing alarms are kept: re-creating one on every worker start would reset its timer.
  void ensureAlarms(chrome.alarms, {
    reconcile: 1,
    'activity-checkpoint': 1,
    'auto-sleep': 5,
    'stale-tabs': 60,
    'agent-groups': 1,
    'auto-snapshot': 15,
  }).catch(console.error);
  // Work Buddy sync was removed: drop its alarm, stored connection and site access.
  void removeWorkBuddy().catch(console.error);
  reconcile();
});
