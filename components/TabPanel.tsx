import { SideBuddyLogo } from './SideBuddyLogo';
import { NativeTabDrag } from './NativeTabDrag';
import { t, useLanguage, errorText, readLanguage } from '../lib/i18n';
import { TreeLines, rowIndent, treeGuides } from './TreeLines';
import { WindowedList } from './WindowedList';
import { KeyboardTree } from './KeyboardTree';
import { treeIndex } from '../core/tree-index';
import { treeCollision } from '../lib/tree-drop';
import { folderSections, isArchived, type FolderRow } from '../core/folder-archive';
import { PinGrid, PinGridToolbar } from './PinGrid';
import { arrangeTiles, pinLayout, type Tile } from '../core/pin-grid';
import { ActivityTracker } from './ActivityTracker';
import BookmarkManager from './bookmarks/BookmarkManager';
import { ProjectFocus } from './ProjectFocus';
import { WorkdayCard, WorkdayChip } from './workday/WorkdayControl';
import { useMenuPosition } from '../lib/menu-position';
import { useActivity } from '../lib/use-activity';
import { FolderStatusMenu } from './StatusSettings';
import { TasksView } from './tasks/TasksView';
import { TaskStrip } from './tasks/TaskStrip';
import { SHOW_TASK } from '../core/task-service';
import { useTaskIcons } from '../lib/task-icons';
import { TaskEditor, type TaskDraft } from './tasks/TaskEditor';
import { useNow, useTaskListPlace, useTasksEnabled, useTaskStore } from '../lib/use-tasks';
import { dueState, parseTaskStore, taskCounts, TASKS_KEY } from '../core/tasks';
import { formatActivity } from '../core/activity';
import { temporaryHome } from '../core/home';
import { useTheme, isDarkTheme } from '../lib/theme';
import { MenuBar } from './MenuBar';
import { GeneralSettings } from './GeneralSettings';
import { useBookmarkAccess } from '../lib/use-bookmarks';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import {
  DndContext,
  pointerWithin,
  closestCenter,
  DragOverlay,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  AppWindow,
  Archive,
  Bot,
  Volume2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Bookmark,
  Folder,
  FolderPlus,
  FolderUp,
  History,
  HousePlus,
  ListX,
  Lightbulb,
  ListTree,
  ListTodo,
  Check,
  Moon,
  PenLine,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { AITools } from './AITools';
import { UnifiedSearch } from './UnifiedSearch';
import { Library } from './ItemExtras';
import { keepsUndoToast, withoutUndo } from '../lib/panel-toast';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Popover, PopoverContent, PopoverTrigger, PopoverAnchor } from './ui/popover';
import { TooltipProvider } from './ui/tooltip';
import { cn } from '../lib/utils';
import { AnimatePresence, AutoHeight, Collapse, ListItem, Pill, Ticker, m } from './motion';
import {
  COLOR_HEX as colors,
  statusColor as getStatusColor,
  pinEntries,
  children,
  ancestors,
  workspace,
  getNode,
  INBOX,
  mainWindowId,
  type PanelState,
  type State,
  type TreeNode,
} from '../core/model';
import type { Command } from '../core/engine';
import { request } from '../lib/panel-request';
import { useFollowActive } from '../lib/use-follow-active';
import { IconButton, CompactSelect } from './CompactControls';
import { Row, RootDrop, RowPointerSensor, TabFavicon } from './TreeRow';
import { MediaButtons, MediaMenu, PlayerControls } from './MediaControls';
import { useMediaControls, useMediaPanel, useMediaTabs } from '../lib/media';
import { PinnedTab } from './PinnedTab';
import { PinnedFolder, PinFolderView, PinPane } from './PinnedFolder';
import { ItemDetails } from './ItemDetails';
import { ArchiveHints } from './ArchiveHints';
import { WindowsOverview } from './WindowsOverview';
import { TabDown } from './icons';
import { tabsOpenedBy } from '../core/tidy';
import { useOpenMany } from './OpenManyDialog';
import { DeleteContainersDialog, ItemFormDialog, type ItemForm } from './PanelDialogs';
import { containerLabel } from './CompactControls';
import { containerItems, SearchSelect } from './SearchSelect';
import { GuideButton, GuideDialog, GuideWelcome } from './guide/GuideDialog';
import { useGuideWelcome } from '../lib/guide';

/** The confirmation shown after a change the tree can undo. */
function toastFor(command: Command): string | undefined {
  switch (command.type) {
    case 'move':
      return t('Moved.');
    case 'bulk':
      return command.action === 'move'
        ? t('Moved.')
        : command.action === 'deleteFolders'
          ? command.withContents
            ? t('Deleted with contents.')
            : t('Deleted.')
          : command.action === 'removeTabs'
            ? t('Removed.')
            : undefined;
    case 'deleteContainer':
      return command.withContents ? t('Deleted with contents.') : t('Deleted.');
    case 'removeWorkspaces':
      return command.moveTo ? t('Merged.') : t('Deleted with contents.');
    case 'mergeCopies':
    case 'mergeFolders':
      return t('Merged.');
    case 'closeAgentGroups':
      return t('Agent tabs closed.');
    case 'edit':
      return command.archived === undefined
        ? undefined
        : command.archived
          ? t('Archived.')
          : t('Restored from archive.');
    case 'closeRemove':
    case 'remove':
    case 'forgetPlace':
      return t('Removed.');
    case 'ruleUpsert':
      return command.rule.enabled ? t('Rule turned on.') : t('Rule turned off.');
    case 'rulesAdd':
      return t('Rules added: {0}', [command.rules.length]);
    case 'ruleDelete':
      return t('Removed.');
    case 'sort':
      return t('Sorted.');
    case 'snapshot':
      return t('Snapshot saved.');
    case 'import':
      return t('Workspaces imported.');
    case 'undo':
      return t('Undone.');
    case 'redo':
      return t('Redone.');
    default:
      return undefined;
  }
}

/** Where things ended up, for commands whose result cannot be seen from the button. */
function whereTo(command: Command, before: State, after: PanelState): string | undefined {
  if (command.type === 'restoreTrash') {
    const id = before.trash?.find((x) => x.id === command.id)?.node.id;
    const parent = after.nodes.find((n) => n.id === id)?.parentId;
    const place = after.nodes.find((n) => n.id === parent);
    return place && t('Restored in “{0}”.', [place.title]);
  }
  if (
    command.type === 'applyRules' ||
    command.type === 'rulesAdd' ||
    (command.type === 'ruleUpsert' && command.rule.enabled)
  ) {
    const parents = new Map(before.nodes.map((n) => [n.id, n.parentId]));
    const moved = after.nodes.filter(
      (n) => parents.has(n.id) && parents.get(n.id) !== n.parentId,
    ).length;
    if (command.type !== 'applyRules')
      return moved
        ? `${toastFor(command)!.replace(/\.$/, '')} · ${t('Tabs moved: {0}', [moved])}`
        : undefined;
    return moved
      ? t('Tabs moved: {0}', [moved])
      : t('Every tab is already where the rules put it.');
  }
  if (command.type !== 'restoreSnapshot') return undefined;
  const had = new Set(before.nodes.map((n) => n.id));
  const added = after.nodes.filter(
    (n) => !had.has(n.id) && (!n.parentId || had.has(n.parentId)) && n.type !== 'tab',
  );
  return added.length === 1
    ? t('Copy restored as “{0}”.', [added[0]!.title])
    : t('Copies restored: {0}', [added.length]);
}

/** What a batch did, with its count. */
function batchDone(command: Command, before: State, after: PanelState): string | undefined {
  const action =
    command.type === 'openTree'
      ? 'open'
      : command.type === 'saveCloseTree'
        ? 'close'
        : command.type === 'bulk'
          ? command.action
          : undefined;
  const live = (s: State) => new Set(s.bindings.map((b) => b.nodeId));
  const homes = (s: State) => new Set(s.nodes.filter((n) => n.home).map((n) => n.id));
  const added = (from: Set<string>, to: Set<string>) =>
    [...to].filter((id) => !from.has(id)).length;
  const count =
    action === 'open'
      ? added(live(before), live(after))
      : action === 'close'
        ? added(live(after), live(before))
        : action === 'save'
          ? added(homes(before), homes(after))
          : 0;
  if (!count) return undefined;
  return action === 'open'
    ? t('Tabs opened: {0}', [count])
    : action === 'close'
      ? t('Tabs saved and closed: {0}', [count])
      : t('Addresses saved: {0}', [count]);
}

export default function TabPanel() {
  const [theme, setTheme, toggleTheme] = useTheme();
  const [archiveExpanded, setArchiveExpanded] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('nested-archive-expanded') ?? '{}');
    } catch {
      return {};
    }
  });
  useEffect(() => {
    localStorage.setItem('nested-archive-expanded', JSON.stringify(archiveExpanded));
  }, [archiveExpanded]);
  const [panelView, setPanelView] = useState<'tabs' | 'tracker' | 'bookmarks' | 'tasks'>(() =>
    location.hash.startsWith('#bookmarks')
      ? 'bookmarks'
      : location.hash.startsWith('#tracker')
        ? 'tracker'
        : location.hash.startsWith('#tasks')
          ? 'tasks'
          : 'tabs',
  );
  // Tasks: an optional feature with its own view, a badge on folders and a list in the tree.
  const tasksEnabled = useTasksEnabled();
  const taskPlace = useTaskListPlace();
  const taskStore = useTaskStore();
  const taskNow = useNow();
  const [taskRequest, setTaskRequest] = useState<{ draft: TaskDraft; at: number }>();
  /** A task added from an item's menu, written over the tree it belongs to. */
  const [newTask, setNewTask] = useState<TaskDraft>();
  const taskIcons = useTaskIcons(taskStore.tasks);
  // A task picked in search, here or in the on-page overlay, opens in its editor.
  useEffect(() => {
    const show = async () => {
      const raw = (await chrome.storage.session.get(SHOW_TASK))[SHOW_TASK] as
        | { id?: string; at?: number }
        | undefined;
      if (!raw?.id || Date.now() - (raw.at ?? 0) > 15000) return;
      await chrome.storage.session.remove(SHOW_TASK);
      const task = parseTaskStore(
        (await chrome.storage.local.get(TASKS_KEY))[TASKS_KEY],
      ).tasks.find((entry) => entry.id === raw.id);
      if (!task) return;
      setTaskRequest({ at: Date.now(), draft: { kind: task.kind, task } });
      setPanelView('tasks');
    };
    void show().catch(() => {});
    const changed = (changes: Record<string, unknown>, area: string) => {
      if (area === 'session' && SHOW_TASK in changes) void show().catch(() => {});
    };
    chrome.storage.onChanged.addListener(changed);
    return () => chrome.storage.onChanged.removeListener(changed);
  }, []);
  const taskBadges = useMemo(
    () =>
      tasksEnabled
        ? taskCounts(taskStore.tasks, taskNow)
        : new Map<string, { open: number; overdue: number }>(),
    [tasksEnabled, taskStore, taskNow],
  );
  // What needs attention now: overdue and due-today tasks. Habits have their own count in the card.
  const tasksDue = useMemo(
    () =>
      taskStore.tasks.filter(
        (task) =>
          task.kind === 'task' &&
          !task.doneAt &&
          ['overdue', 'today'].includes(dueState(task, taskNow)),
      ).length,
    [taskStore, taskNow],
  );
  const tasksOverdue = useMemo(
    () =>
      taskStore.tasks.some(
        (task) => task.kind === 'task' && !task.doneAt && dueState(task, taskNow) === 'overdue',
      ),
    [taskStore, taskNow],
  );
  const tasksSeen = useRef(false);
  useEffect(() => {
    // The stored switch arrives a moment after mount; only a later turn-off leaves the view.
    if (tasksEnabled) tasksSeen.current = true;
    else if (tasksSeen.current && panelView === 'tasks') setPanelView('tabs');
  }, [tasksEnabled, panelView]);
  // Without bookmark access the menu bar has no Bookmarks view; turn it on in Settings.
  const bookmarkAccess = useBookmarkAccess();
  useEffect(() => {
    if (bookmarkAccess === false && panelView === 'bookmarks') setPanelView('tabs');
  }, [bookmarkAccess, panelView]);
  const [state, setState] = useState<PanelState>();
  const [active, setActive] = useState(() => localStorage.getItem('nested-workspace') || INBOX);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const multi = checked.size > 0;
  const { data: todayActivity } = useActivity();
  const [menuPosition] = useMenuPosition();
  const trackedMs = (todayActivity?.rows ?? []).reduce(
    (sum, row) => sum + Math.max(0, row.end - row.start),
    0,
  );
  const trackedClock = `${Math.floor(trackedMs / 3600000)}:${String(Math.floor(trackedMs / 60000) % 60).padStart(2, '0')}`;
  const showClock = !!todayActivity && (todayActivity.settings.enabled || trackedMs > 0);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [dragPin, setDragPin] = useState<string>();
  /** Pinned grid edit mode: drag, resize and unpin tiles without opening their menu. */
  const [editPins, setEditPins] = useState(false);
  /** The layout shown after a tile is dropped or resized, until the saved one arrives. */
  const [pendingPins, setPendingPins] = useState<Map<string, Tile>>();
  // Esc leaves edit mode wherever focus is (a toolbar button that turned disabled drops it
  // to the page), unless a dialog, menu or field is handling it.
  useEffect(() => {
    if (!editPins) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const target = event.target as HTMLElement;
      if (target.closest?.('[role=dialog], [role=menu], [role=listbox], input, textarea')) return;
      if (document.querySelector('[data-slot=popover-content], [role=dialog]')) return;
      setEditPins(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editPins]);
  const [nativePinTarget, setNativePinTarget] = useState<string>();
  const [dragRow, setDragRow] = useState<string>();
  const [statusRequest, setStatusRequest] = useState(0);
  const [backupRequest, setBackupRequest] = useState(0);
  const [sectionRequest, setSectionRequest] = useState<{ section: string; at: number }>();
  const [incomingFullFile, setIncomingFullFile] = useState<File>();
  // A short confirmation after a tree change, with Undo while the change can be undone.
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    undo: boolean;
    historyCount?: number;
  }>();
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 6000);
    return () => clearTimeout(timer);
  }, [toast?.id]);
  // Shown until the item menu has been opened once, or dismissed.
  const [menuHint, setMenuHint] = useState(() => localStorage.getItem('nested-hint-menu') !== '1');
  const dismissMenuHint = () => {
    setMenuHint(false);
    localStorage.setItem('nested-hint-menu', '1');
  };
  // The newcomer card comes first; the menu hint waits until it is gone.
  const guideWelcome = useGuideWelcome();
  const focusToken = useRef(localStorage.getItem('nested-focus-token') ?? '');
  useEffect(() => {
    localStorage.setItem('nested-workspace', active);
    setChecked(new Set());
  }, [active]);
  // The first state decides where the panel opens: the chosen start workspace, else the one
  // any panel used last. After that, switching here tells the background, so new tabs land in
  // this workspace and the next panel opens on it.
  const opened = useRef(false);
  const sentWorkspace = useRef<string | undefined>(undefined);
  const shownWorkspace = useRef(active);
  const sendWorkspace = (id: string) => {
    sentWorkspace.current = id;
    void request({ type: 'setActiveWorkspace', id }).catch(() => {});
  };
  useEffect(() => {
    if (!state) return;
    const isWorkspace = (id?: string) =>
      !!id && state.nodes.some((n) => n.id === id && n.type === 'workspace');
    if (!opened.current) {
      opened.current = true;
      const start = isWorkspace(state.startWorkspace)
        ? state.startWorkspace!
        : isWorkspace(active)
          ? active
          : isWorkspace(state.activeWorkspace)
            ? state.activeWorkspace!
            : INBOX;
      shownWorkspace.current = start;
      if (start !== active) {
        setActive(start);
        return;
      }
    }
    // Only this panel's own switches are sent; another window's panel may show another one.
    const shown = isWorkspace(active) ? active : INBOX;
    shownWorkspace.current = shown;
    if (sentWorkspace.current !== shown && state.activeWorkspace !== shown) sendWorkspace(shown);
    else sentWorkspace.current = shown;
  }, [state?.session, active]);
  // Coming back to this window's panel makes its workspace the current one again.
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === 'visible' && opened.current)
        sendWorkspace(shownWorkspace.current);
    };
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  /** The pinned folder opened in place of the grid, then any folders opened inside it. */
  const [pinPath, setPinPath] = useState<string[]>([]);
  /** The pinned grid folded to its heading; remembered between openings. */
  const [pinsFolded, setPinsFolded] = useState(
    () => localStorage.getItem('nested-pins-folded') === '1',
  );
  const foldPins = (value: boolean) => {
    localStorage.setItem('nested-pins-folded', value ? '1' : '0');
    setPinsFolded(value);
    if (value) setEditPins(false);
  };
  useEffect(() => {
    const f = state?.focusRequest;
    if (!state || !f || focusToken.current === f.token || !state.nodes.some((n) => n.id === f.id))
      return;
    focusToken.current = f.token;
    localStorage.setItem('nested-focus-token', f.token);
    // Following Chrome's active tab stays in this workspace unless the user asked otherwise.
    if (
      f.follow &&
      !state.followAcrossWorkspaces &&
      workspace(state, f.id).id !== shownWorkspace.current
    )
      return;
    setKeyboardFocus(undefined);
    setActive(workspace(state, f.id).id);
    setSelected(f.id);
    // An item inside a pinned folder has no row in the list: open the folder in the grid.
    if (!isArchived(state, f.id)) {
      const chain: TreeNode[] = [];
      for (let n = getNode(state, f.id); n.parentId; ) {
        n = getNode(state, n.parentId);
        if (n.type === 'folder') chain.unshift(n);
      }
      const target = getNode(state, f.id);
      if (target.type === 'folder') chain.push(target);
      const root = chain.findIndex((n) => n.pinnedFolder);
      // A pinned folder itself is already its tile; only what is inside opens the folder.
      // Following Chrome's active tab leaves a folded grid folded; asking to see an item opens it.
      const pinned = root >= 0 || (target.type === 'tab' && gridLayout.tiles.has(target.id));
      if (pinned && pinsFolded && !f.follow) foldPins(false);
      if (root >= 0 && !(pinsFolded && f.follow))
        setPinPath(chain[root] === target ? [] : chain.slice(root).map((n) => n.id));
    }
    if (isArchived(state, f.id))
      setArchiveExpanded((old) => ({
        ...old,
        [workspace(state, f.id).id]: true,
        ...Object.fromEntries(
          ancestors(state, f.id)
            .filter((n) => n.type === 'folder')
            .map((n) => [`path:${n.id}`, true]),
        ),
        ...Object.fromEntries(
          ancestors(state, f.id)
            .filter((n) => n.type === 'folder' && n.archived && n.parentId)
            .map((n) => [n.parentId!, true]),
        ),
      }));
    const timer = setTimeout(() => {
      const element = [
        ...document.querySelectorAll<HTMLElement>('[data-node-id], [data-pinned-node-id]'),
      ].find((el) => el.dataset.nodeId === f.id || el.dataset.pinnedNodeId === f.id);
      element?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, 100);
    return () => clearTimeout(timer);
  }, [state?.focusRequest?.token]);
  const [selected, setSelected] = useState<string>();
  useLanguage();
  // Rows revealed by scrolling stop below the pins, which stay in view (tree.css).
  const pinsHost = useCallback((element: HTMLDivElement | null) => {
    const list = element?.parentElement;
    if (!element || !list) return;
    const observer = new ResizeObserver(() =>
      list.style.setProperty('--pins-height', `${element.offsetHeight}px`),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const [keyboardFocus, setKeyboardFocus] = useState<{ id: string; view: string; token: string }>();
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    if (!keyboardFocus) return;
    let frame = 0,
      attempts = 0;
    const focus = () => {
      const element = [
        ...document.querySelectorAll<HTMLElement>('[data-node-id][data-tree-view]'),
      ].find(
        (el) =>
          el.dataset.nodeId === keyboardFocus.id && el.dataset.treeView === keyboardFocus.view,
      );
      if (element) {
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'nearest' });
      } else if (++attempts < 120) frame = requestAnimationFrame(focus);
    };
    frame = requestAnimationFrame(focus);
    return () => cancelAnimationFrame(frame);
  }, [keyboardFocus]);
  const [detailsId, setDetailsId] = useState<string>();
  useEffect(() => {
    if (detailsId && menuHint) dismissMenuHint();
  }, [detailsId]);
  const [detailsView, setDetailsView] = useState('main');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<ItemForm>();
  const [deleteId, setDeleteId] = useState<string>();
  const [deleteFolderIds, setDeleteFolderIds] = useState<string[]>();
  // A mixed selection offers each removal for its own kind: tabs and links, or folders.
  const selectedOf = (type: TreeNode['type']) =>
    [...checked].filter((id) => state?.nodes.some((n) => n.id === id && n.type === type));
  const selectedTabs = selectedOf('tab');
  const selectedFolders = selectedOf('folder');
  // Only the batch actions that would change something are offered.
  const [canOpen, canSave, canClose] = useMemo(() => {
    if (!state || !checked.size) return [false, false, false];
    const index = treeIndex(state);
    const tabs = [...checked]
      .filter((id) => index.byId.has(id))
      .flatMap((id) => index.descendants(id))
      .filter((n) => n.type === 'tab');
    return [
      tabs.some((n) => !index.bindings.has(n.id)),
      tabs.some((n) => !n.home),
      tabs.some((n) => index.bindings.has(n.id) && !n.keepOpen),
    ];
  }, [state, checked]);
  // Removing closes open tabs, so it asks for a second click.
  const [confirmRemove, setConfirmRemove] = useState(false);
  useEffect(() => setConfirmRemove(false), [checked]);
  useEffect(() => {
    if (!state) return;
    const ids = new Set(state.nodes.map((n) => n.id));
    setChecked((old) =>
      [...old].every((id) => ids.has(id)) ? old : new Set([...old].filter((id) => ids.has(id))),
    );
  }, [state]);
  const deleteHasContents = state?.nodes.some((n) => n.parentId === deleteId) ?? false;
  const [pendingOpen, setPendingOpen] = useState(false);
  const [emptyMenu, setEmptyMenu] = useState<{ x: number; y: number }>();
  const [recentOpen, setRecentOpen] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);
  /** The always-open sound panel folded to its heading; remembered between openings. */
  const [soundFolded, setSoundFolded] = useState(
    () => localStorage.getItem('nested-sound-folded') === '1',
  );
  const mediaControls = useMediaControls();
  const mediaTabs = useMediaTabs();
  const mediaPanel = useMediaPanel();
  const mediaError = (message: string) => setToast({ id: Date.now(), message, undo: false });
  const actionQueue = useRef<Promise<unknown>>(Promise.resolve());
  const pendingActions = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  /**
   * Responses can arrive out of order. The newer revision wins; a reveal does not bump the
   * revision, so the newest focus request (by its timestamp) is kept whichever state wins.
   */
  const applyState = useCallback((value: PanelState) => {
    setState((old) => {
      if (!old || old.revision === undefined || old.session !== value.session) return value;
      const base = old.revision > (value.revision ?? 0) ? old : value;
      const focus =
        (value.focusRequest?.at ?? 0) >= (old.focusRequest?.at ?? 0)
          ? value.focusRequest
          : old.focusRequest;
      if (base === old && focus === old.focusRequest) return old;
      return base.focusRequest === focus ? base : { ...base, focusRequest: focus };
    });
  }, []);
  const refresh = useCallback(async () => {
    try {
      const value = (await request({ type: 'read' })) as PanelState;
      applyState(value);
      if (value.error) setError(value.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [applyState]);
  useEffect(() => {
    void refresh();
    const listener = (m: { type?: string; direction?: number }) => {
      if (m.type === 'stateChanged') void refresh();
      // Keyboard commands "Next/previous workspace" arrive from the background.
      if (m.type === 'switchWorkspace' && typeof m.direction === 'number')
        setState((current) => {
          if (!current) return current;
          const list = children(current, null);
          const at = Math.max(
            0,
            list.findIndex((n) => n.id === (localStorage.getItem('nested-workspace') || INBOX)),
          );
          const next = list[(at + m.direction! + list.length) % list.length];
          if (next) {
            setActive(next.id);
            setSelected(undefined);
            setDetailsId(undefined);
          }
          return current;
        });
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [refresh]);
  // The hourly stale-tab sweep reports what it closed, once per sweep.
  useEffect(() => {
    const last = state?.lastAutoClose;
    if (!last || localStorage.getItem('nested-auto-close-seen') === String(last.at)) return;
    localStorage.setItem('nested-auto-close-seen', String(last.at));
    setToast({
      id: last.at,
      message: last.agents
        ? t('{0} agent tabs were closed. They are in Recently removed.', [last.count])
        : t('{0} unused tabs were saved and closed.', [last.count]),
      undo: false,
    });
  }, [state?.lastAutoClose?.at]);
  const { focusedWindowId, locateActive } = useFollowActive(applyState);
  const openMany = useOpenMany();
  const run = async (command: Command) => {
    if (state && !(await openMany.confirm(tabsOpenedBy(state, command)))) return false;
    if ((command.type === 'open' || command.type === 'returnHome') && state) {
      const node = state.nodes.find((n) => n.id === command.id);
      if (
        node?.home &&
        temporaryHome(node.home.url) &&
        !node.home.allowTemporary &&
        (command.type === 'returnHome' || !state.bindings.some((b) => b.nodeId === node.id))
      ) {
        setDetailsId(node.id);
        setDetailsView('main');
        setError('Review this sign-in address in the saved address settings before reopening it.');
        return false;
      }
    }
    pendingActions.current++;
    setBusy(true);
    const task = actionQueue.current.then(async () => {
      setError('');
      setAnnouncement('');
      try {
        const value = await request(command);
        if (typeof value !== 'string') applyState(value);
        if (!['read', 'reconcile', 'reveal'].includes(command.type))
          setAnnouncement(
            `${t('Action completed.')} ${new Date().toLocaleTimeString(readLanguage())}`,
          );
        const batch =
          state && typeof value !== 'string'
            ? batchDone(command, state, value as PanelState)
            : undefined;
        const restored =
          state && typeof value !== 'string'
            ? whereTo(command, state, value as PanelState)
            : undefined;
        const message = batch ?? restored ?? toastFor(command);
        if (message)
          setToast({
            id: Date.now(),
            message,
            undo:
              // Undo cannot reopen or close Chrome tabs, and a snapshot changes nothing.
              (!batch || (command.type === 'bulk' && command.action === 'save')) &&
              command.type !== 'snapshot' &&
              restored !== t('Every tab is already where the rules put it.') &&
              command.type !== 'undo' &&
              command.type !== 'redo' &&
              typeof value !== 'string' &&
              (value as PanelState).historyCount > 0,
            historyCount:
              typeof value !== 'string' ? (value as PanelState).historyCount : undefined,
          });
        // A later change without its own toast must not leave Undo pointing at it.
        else if (!keepsUndoToast(command)) setToast(withoutUndo);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        // A partly applied command may still have recorded history.
        if (!keepsUndoToast(command)) setToast(withoutUndo);
        await refresh();
        return false;
      } finally {
        pendingActions.current--;
        setBusy(pendingActions.current > 0);
      }
    });
    actionQueue.current = task.catch(() => undefined);
    return task;
  };
  /** Acts on everything ticked, then ends the selection: the work it was for is done. */
  const runBulk = async (
    what: { action: 'save' | 'open' | 'close' } | { action: 'move'; parentId: string },
  ) => {
    if (await run({ type: 'bulk', ids: [...checked], ...what })) setChecked(new Set());
  };
  const sensors = useSensors(
    useSensor(RowPointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const indexed = useMemo(() => (state ? treeIndex(state) : undefined), [state]);
  const workspaceId = indexed?.byId.get(active)?.type === 'workspace' ? active : INBOX;
  // A different workspace starts on its main pins, unless a reveal just opened a folder there.
  useEffect(
    () =>
      setPinPath((path) =>
        path.length && indexed?.workspace.get(path[0]!) === workspaceId ? path : [],
      ),
    [workspaceId],
  );
  const sectionCache = useMemo(
    () =>
      state && indexed ? folderSections(state, workspaceId, archiveExpanded, indexed) : undefined,
    [state, indexed, workspaceId, archiveExpanded],
  );
  const guideSize = useCallback(
    (g: { id: string }) =>
      g.id.startsWith('archive:')
        ? 28 * (1 + (sectionCache?.localRows.get(`local:${g.id.slice(8)}`)?.length ?? 0))
        : 28,
    [sectionCache],
  );
  const layoutCache = useMemo(
    () =>
      state && indexed
        ? {
            scope: indexed.descendants(workspaceId),
            pinned: pinEntries(state).filter(
              (n) => indexed.workspace.get(n.id) === workspaceId && !indexed.archived.has(n.id),
            ),
            grid: pinLayout(state, workspaceId, undefined, indexed),
          }
        : undefined,
    [state, indexed, workspaceId],
  );
  if (!state)
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 p-5">
        <SideBuddyLogo className="size-12" />
        <h1 className="text-sm font-semibold">Side Buddy Manager</h1>
        <p role="status" className="text-center text-xs text-muted-foreground">
          {errorText(error) || t('Finding your tabs…')}
        </p>
        {error && (
          <Button variant="outline" size="xs" onClick={() => void refresh()}>
            {t('Try again')}
          </Button>
        )}
      </main>
    );
  const current =
    state.nodes.find((n) => n.id === active && n.type === 'workspace') ?? getNode(state, INBOX);
  const chosen = state.nodes.find((n) => n.id === selected);
  // Also handed to Settings, whose full-screen dialog covers the panel.
  const toastBar = (
    <Collapse open={!!toast} className="shrink-0">
      <div
        role="status"
        className="panel-card mx-2 mb-1.5 flex items-center gap-2 px-2.5 py-1.5 text-2xs"
      >
        <span className="min-w-0 flex-1 truncate">{toast?.message}</span>
        {toast?.undo && state.historyCount === toast.historyCount && (
          <Button
            size="xs"
            variant="outline"
            className="h-6"
            disabled={busy}
            onClick={() => void run({ type: 'undo' })}
          >
            <Undo2 className="size-3" />
            {t('Undo')}
          </Button>
        )}
        <button
          className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground"
          aria-label={t('Dismiss')}
          onClick={() => setToast(undefined)}
        >
          <X className="size-3.5" />
        </button>
      </div>
    </Collapse>
  );
  const destination =
    chosen && chosen.type !== 'tab' ? chosen.id : (chosen?.parentId ?? current.id);
  const scope = layoutCache!.scope;
  const bindings = indexed!.bindings;
  const mainWindow = mainWindowId(state);
  const moveBack = (id: string) => {
    const live = bindings.get(id);
    if (!live || mainWindow === undefined || live.windowId === mainWindow) return undefined;
    return () =>
      void run({
        type: 'transferTab',
        id,
        expectedWindowId: live.windowId,
        windowId: mainWindow,
      });
  };
  const separated =
    mainWindow === undefined ? 0 : state.bindings.filter((b) => b.windowId !== mainWindow).length;
  /** Open tabs inside a folder or workspace that sit in another window. */
  const separatedInside = (id: string) =>
    mainWindow === undefined
      ? 0
      : indexed!
          .descendants(id)
          .filter(
            (n) => n.type === 'tab' && (bindings.get(n.id)?.windowId ?? mainWindow) !== mainWindow,
          ).length;
  /** The pin a folder was made for, while that entry is still pinned. */
  const pinSourceOf = (n: TreeNode) => {
    if (n.type !== 'folder' || !n.pinSource) return undefined;
    const pin = indexed!.byId.get(n.pinSource);
    if (!pin || !(bindings.get(pin.id)?.pinned ?? pin.home?.pinned)) return undefined;
    return { title: pin.title, onOpen: () => void run({ type: 'open', id: pin.id }) };
  };
  const moveBackTree = (id: string) => {
    if (!separatedInside(id)) return undefined;
    return () => void run({ type: 'returnSeparated', id });
  };
  /** Open tabs playing sound in any workspace, so a hidden player is one click away. */
  const playing = state.bindings
    .filter((b) => b.audible)
    .map((b) => indexed!.byId.get(b.nodeId))
    .filter((n): n is TreeNode => !!n);
  /**
   * Playing tabs plus paused players, listed in the header with their controls. Muted tabs
   * stay listed so they can be unmuted from there.
   */
  const players = state.bindings
    .filter((b) => b.audible || b.muted || (mediaControls && mediaTabs.has(b.tabId)))
    .map((b) => ({ n: indexed!.byId.get(b.nodeId), b }))
    .filter((p): p is { n: TreeNode; b: (typeof state.bindings)[number] } => !!p.n);
  /** The player the header controls: the one playing, else the last one paused. */
  const lead = players.find((p) => p.b.audible) ?? players.at(-1);
  const goToSound = (id: string) => {
    setSoundOpen(false);
    void run({ type: 'reveal', id }).then(() => run({ type: 'open', id }));
  };
  /** Each player with its buttons, mute and volume: in the speaker popover or kept open. */
  const soundList = (quiet: boolean) =>
    players.map(({ n, b }) => (
      <PlayerControls
        key={b.tabId}
        tabId={b.tabId}
        title={n.title}
        playing={!!b.audible}
        muted={b.muted}
        controls={mediaControls}
        quiet={quiet}
        onError={mediaError}
      >
        <Button
          variant="ghost"
          size="xs"
          className="h-auto min-w-0 flex-1 justify-start gap-2 py-1 text-2xs"
          onClick={() => goToSound(n.id)}
        >
          <TabFavicon node={n} />
          <span className="min-w-0 flex-1 truncate text-left">{n.title}</span>
          {/* Only sound from another workspace says where it plays. */}
          {workspace(state, n.id).id !== workspaceId && (
            <span className="max-w-[40%] shrink-0 truncate text-[10px] text-muted-foreground">
              {workspace(state, n.id).title}
            </span>
          )}
        </Button>
      </PlayerControls>
    ));
  const pending = state.nodes.filter((n) => n.pending);
  const liveCount = scope.filter((n) => bindings.has(n.id)).length;
  const recentFolders = scope
    .filter((n) => n.type === 'folder' && !isArchived(state, n.id))
    .map((folder) => ({
      folder,
      recent: (indexed!.byParent.get(folder.id) ?? []).reduce(
        (last, n) => (n.type === 'tab' ? Math.max(last, n.lastAccessed ?? 0) : last),
        0,
      ),
    }))
    .filter((item) => item.recent > 0)
    .sort((a, b) => b.recent - a.recent)
    .slice(0, 6);
  const savedCount = scope.filter(
    (n) => n.type === 'tab' && !n.pending && !bindings.has(n.id),
  ).length;
  const pinned = layoutCache!.pinned;
  const pinnedTabs = pinned.filter((n) => n.type === 'tab');
  const gridLayout = layoutCache!.grid;
  // The opened pinned folder and the folders opened inside it; a step that is no longer
  // valid (unpinned, moved, archived, deleted) closes it and everything below.
  const openPath: TreeNode[] = [];
  for (const id of pinPath) {
    const n = indexed!.byId.get(id);
    if (
      n?.type !== 'folder' ||
      indexed!.archived.has(id) ||
      indexed!.workspace.get(id) !== workspaceId ||
      (openPath.length ? n.parentId !== openPath.at(-1)!.id : !n.pinnedFolder)
    )
      break;
    openPath.push(n);
  }
  const openFolder = openPath.at(-1);
  const folderItems = openFolder
    ? (indexed!.byParent.get(openFolder.id) ?? []).filter((n) => !indexed!.archived.has(n.id))
    : [];
  const navigatePins = (depth: number) => {
    const leaving = openPath[depth + 1]?.id;
    setDetailsId(undefined);
    setPinPath(openPath.slice(0, depth + 1).map((n) => n.id));
    // Focus returns to the tile the folder closed into.
    if (leaving)
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLElement>(
              `[data-pinned-folder="${CSS.escape(leaving)}"] [data-drag-surface]`,
            )
            ?.focus({ preventScroll: true }),
        ),
      );
  };
  const folderLists = sectionCache!;
  const normalGuides = treeGuides(folderLists.guides);
  const globalGuides = treeGuides(
    folderLists.archived.map((r) => ({ id: `global:${r.n.id}`, depth: r.depth })),
  );
  const agentsKey = `agents:${current.id}`;
  const agentGuides = treeGuides(
    folderLists.agents.map((r) => ({ id: `agents:${r.n.id}`, depth: r.depth })),
  );
  // Per agent group: how many of its tabs an agent took from your folders.
  const borrowedIn = new Map<string, number>();
  for (const n of state.nodes) {
    if (!n.borrowedFrom) continue;
    for (let p = n.parentId; p; p = indexed!.byId.get(p)?.parentId ?? null)
      borrowedIn.set(p, (borrowedIn.get(p) ?? 0) + 1);
  }
  const listOf = (view = 'main') =>
    view === 'global'
      ? folderLists.archived
      : view === 'agents'
        ? folderLists.agents
        : folderLists.normal;
  const uniqueRows = new Set<string>();
  const rows = [
    ...folderLists.normal,
    ...(archiveExpanded[agentsKey] ? folderLists.agents : []),
    ...(archiveExpanded[current.id] ? folderLists.archived : []),
  ].filter((item) => {
    if (item.context || uniqueRows.has(item.n.id)) return false;
    uniqueRows.add(item.n.id);
    return true;
  });
  const newItem = (kind: ItemForm['kind']) => {
    setDetailsId(undefined);
    setForm({ kind, parentId: kind === 'folder' ? current.id : destination, title: '', url: '' });
  };
  const navigate = (event: ReactKeyboardEvent<HTMLElement>, row: FolderRow) => {
    const target = event.target as HTMLElement;
    if (
      target !== event.currentTarget &&
      !target.classList.contains('row-title') &&
      !(row.context && target.tagName === 'BUTTON')
    )
      return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { n, view = 'main', context } = row;
    const list = listOf(view);
    const at = list.findIndex((r) => r.n.id === n.id && (r.view ?? 'main') === view);
    const focus = (next?: FolderRow) => {
      if (!next) return;
      setSelected(next.n.id);
      setKeyboardFocus({
        id: next.n.id,
        view: next.view ?? 'main',
        token: String(performance.now()),
      });
    };
    const expanded = context ? (archiveExpanded[`path:${n.id}`] ?? true) : n.expanded;
    const toggle = (value: boolean) =>
      context
        ? setArchiveExpanded((old) => ({ ...old, [`path:${n.id}`]: value }))
        : void run({ type: 'edit', id: n.id, expanded: value });
    if (event.key === 'ArrowDown') focus(list[Math.min(list.length - 1, at + 1)]);
    else if (event.key === 'ArrowUp') focus(list[Math.max(0, at - 1)]);
    else if (event.key === 'Home') focus(list[0]);
    else if (event.key === 'End') focus(list[list.length - 1]);
    else if (event.key === 'ArrowRight') {
      if (n.type === 'folder') {
        if (!expanded) toggle(true);
        else if (list[at + 1]?.n.parentId === n.id) focus(list[at + 1]);
      }
    } else if (event.key === 'ArrowLeft') {
      if (n.type === 'folder' && expanded) toggle(false);
      else focus(list.find((r) => r.n.id === n.parentId));
    } else if (event.key === 'Enter') {
      if (n.type === 'tab') void run({ type: 'open', id: n.id });
      else toggle(!expanded);
    } else if (event.key === ' ' && !context) {
      setChecked((old) => {
        const next = new Set(old);
        next.has(n.id) ? next.delete(n.id) : next.add(n.id);
        return next;
      });
    } else if (
      (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) &&
      !context
    ) {
      setSelected(n.id);
      setDetailsId(n.id);
      setDetailsView(view);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const rowTabIndex = (row: FolderRow) => {
    const list = listOf(row.view);
    const selectedRow = list.find((r) => r.n.id === selected) ?? list[0];
    return selectedRow === row ? 0 : -1;
  };
  const stillSaving = () =>
    setToast({
      id: Date.now(),
      message: t('Still saving. Try the move again in a moment.'),
      undo: false,
    });
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const target = String(e.over.id);
    const id = String(e.active.data.current?.nodeId ?? e.active.id),
      targetId = String(e.over.data.current?.nodeId ?? target.slice(target.indexOf(':') + 1));
    // Not queued: the move is worked out from the state on screen (siblings, pinned layout),
    // which the command still saving is about to replace, and a second pinned-grid preview
    // would be cleared by the first one's save. Say so instead of dropping it silently.
    if (busy) {
      if (id !== targetId) stillSaving();
      return;
    }
    moveDraggedTab(id, target, targetId);
  };
  /**
   * Saves a moved or resized tile together with the layout the grid previewed, and keeps
   * showing that layout until the saved state arrives, so nothing jumps on drop.
   */
  const placePin = async (id: string, tile: Tile) => {
    const arranged = arrangeTiles(gridLayout.tiles, gridLayout.columns, id, tile);
    setPendingPins(arranged);
    try {
      return await run({ type: 'pinTile', id, tile, layout: Object.fromEntries(arranged) });
    } finally {
      setPendingPins(undefined);
    }
  };
  const moveDraggedTab = (id: string, target: string, targetId: string) => {
    if (target.startsWith('pin-cell:')) {
      const tile = gridLayout.tiles.get(id);
      const [x, y] = target.slice(9).split(':').map(Number);
      if (tile) void placePin(id, { ...tile, x: Math.min(x!, gridLayout.columns - tile.w), y: y! });
      // A row dropped onto the grid is pinned right where it landed.
      else if (state.nodes.some((n) => n.id === id && n.type !== 'workspace'))
        void run({
          type: 'pin',
          id,
          pinned: true,
          cell: { x: Math.min(x!, gridLayout.columns - 1), y: y! },
        });
      return;
    }
    // A tile dragged out of the grid into the tree is unpinned and put where it was dropped.
    const fromGrid = gridLayout.tiles.has(id);
    const several = multi && checked.has(id) && !fromGrid;
    if (target.startsWith('inside:')) {
      if (id === targetId) return;
      if (several)
        void run({ type: 'bulk', ids: [...checked], action: 'move', parentId: targetId });
      else void run({ type: 'move', id, parentId: targetId, ...(fromGrid && { unpin: true }) });
    } else if (target.startsWith('before:') || target.startsWith('after:')) {
      const destination = getNode(state, targetId);
      if (!destination.parentId || id === targetId) return;
      const moving = several ? new Set(checked) : new Set([id]);
      if (moving.has(destination.id)) return;
      const siblings = children(state, destination.parentId),
        index = siblings.findIndex((n) => n.id === targetId);
      const beforeId = target.startsWith('before:')
        ? targetId
        : siblings.slice(index + 1).find((n) => !moving.has(n.id))?.id;
      if (moving.size > 1)
        void run({
          type: 'bulk',
          ids: [...moving],
          action: 'move',
          parentId: destination.parentId,
          beforeId,
        });
      else
        void run({
          type: 'move',
          id,
          parentId: destination.parentId,
          beforeId,
          ...(fromGrid && { unpin: true }),
        });
    }
  };
  const exportFile = async (id?: string) => {
    try {
      const text = (await request({ type: 'export', ...(id ? { id } : {}) })) as string;
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `nested-tabs-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(String(e));
    }
  };
  const openAISettings = () => setSectionRequest({ section: 'AI', at: Date.now() });
  /** Today's tasks inside the tabs view, placed before or after the pinned grid. */
  const taskStrip = (afterPins: boolean) => (
    <TaskStrip
      afterPins={afterPins}
      state={state}
      workspaceId={current.id}
      onOpen={() => setPanelView('tasks')}
      onAddKey={openAISettings}
      onError={(message) => setToast({ id: Date.now(), message, undo: false })}
    />
  );
  const errorMessage = error && (
    <div
      role="alert"
      className="flex items-start justify-between gap-2 rounded-md bg-destructive/5 px-2 py-1.5 text-2xs text-destructive-text"
    >
      <span className="min-w-0 break-words">{errorText(error)}</span>
      <button aria-label={t('Dismiss error')} onClick={() => setError('')}>
        <X className="size-3" />
      </button>
    </div>
  );
  /** Tabs playing sound, or paused players with Media controls on. */
  const isPlayer = (n: TreeNode) => {
    const b = bindings.get(n.id);
    return !!b && (!!b.audible || (mediaControls && mediaTabs.has(b.tabId)));
  };
  /** The item menu opens with media controls for a player, on rows and pinned tiles alike. */
  const menu = (n: TreeNode) =>
    details(
      n,
      isPlayer(n) ? (
        <MediaMenu
          key={bindings.get(n.id)!.tabId}
          tabId={bindings.get(n.id)!.tabId}
          title={n.title}
          playing={!!bindings.get(n.id)!.audible}
          controls={mediaControls}
          onError={mediaError}
        />
      ) : undefined,
    );
  const details = (n: TreeNode, media?: ReactNode) => (
    <ItemDetails
      node={n}
      media={media}
      state={state}
      busy={busy}
      run={run}
      pinTile={gridLayout.tiles.has(n.id)}
      error={errorMessage}
      onClose={() => setDetailsId(undefined)}
      onAddTask={
        tasksEnabled
          ? () => {
              setDetailsId(undefined);
              // A task hung on a tab also remembers the page, so it can reopen it.
              setNewTask({
                kind: 'task',
                nodeId: n.id,
                ...(n.type === 'tab' && n.url
                  ? { links: [{ url: n.url, title: (n.customTitle || n.title).slice(0, 500) }] }
                  : {}),
              });
            }
          : undefined
      }
      onManageStatuses={() => {
        setDetailsId(undefined);
        setStatusRequest((value) => value + 1);
      }}
      onManageWorkspaces={() => {
        setDetailsId(undefined);
        setSectionRequest({ section: 'Workspaces', at: Date.now() });
      }}
      onMoveBack={n.type === 'tab' ? moveBack(n.id) : moveBackTree(n.id)}
      onRename={() => {
        setDetailsId(undefined);
        setForm({ kind: 'edit', id: n.id, title: n.title, url: '' });
      }}
      onNewFolder={() => {
        setSelected(n.id);
        setDetailsId(undefined);
        setForm({ kind: 'folder', parentId: n.id, title: '', url: '' });
      }}
      onSelect={() => {
        setDetailsId(undefined);
        setChecked((old) => new Set(old).add(n.id));
      }}
      onDelete={async () => {
        setDetailsId(undefined);
        if (state.nodes.some((child) => child.parentId === n.id)) setDeleteId(n.id);
        else if (await run({ type: 'deleteContainer', id: n.id })) setSelected(undefined);
      }}
    />
  );
  const checkToggle = (id: string) =>
    setChecked((old) => {
      const next = new Set(old);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  // Folders and tabs inside an opened folder also have a row in the list; their tile menu
  // is its own view so the row's menu does not open (and dismiss) alongside it.
  const tileView = (n: TreeNode, inner: boolean) => (inner || n.type === 'folder' ? 'pin' : 'main');
  const openDetails = (id: string, view: string) => (open: boolean) => {
    setDetailsId(open ? id : undefined);
    if (open) {
      setSelected(id);
      setDetailsView(view);
    }
  };
  const tileMenuOpen = (n: TreeNode, inner: boolean) =>
    detailsId === n.id && detailsView === tileView(n, inner);
  /** A pinned tab in the grid, or a tab tile inside an opened pinned folder. */
  const pinTabTile = (n: TreeNode, tile: Tile, inner = false, delay = 0) => (
    <PinnedTab
      key={n.id}
      node={n}
      tile={tile}
      dragDisabled={inner}
      enterDelay={delay}
      selection={
        multi ? (
          <input
            type="checkbox"
            aria-label={t('Select pinned {0}', [n.title])}
            checked={checked.has(n.id)}
            onChange={() => checkToggle(n.id)}
            className="select-check pin-check absolute top-0.5 right-0.5 z-20 size-4"
          />
        ) : undefined
      }
      onDuplicate={() => void run({ type: 'duplicate', id: n.id })}
      onCheck={() => checkToggle(n.id)}
      windowId={bindings.get(n.id)?.windowId}
      activeTab={!!bindings.get(n.id)?.active && bindings.get(n.id)?.windowId === focusedWindowId}
      live={bindings.has(n.id)}
      open={tileMenuOpen(n, inner)}
      onDetails={openDetails(n.id, tileView(n, inner))}
      onOpen={() => void run({ type: 'open', id: n.id })}
      onSaveClose={n.keepOpen ? undefined : () => void run({ type: 'saveClose', id: n.id })}
      details={tileMenuOpen(n, inner) ? menu(n) : null}
      audible={!!bindings.get(n.id)?.audible}
    />
  );
  /** A pinned folder in the grid, or a folder tile inside an opened pinned folder. */
  const folderTile = (n: TreeNode, tile: Tile, inner = false) => {
    const direct = (indexed!.byParent.get(n.id) ?? []).filter((x) => x.type === 'tab');
    const preview = direct.length
      ? direct.slice(0, 4)
      : indexed!
          .descendants(n.id)
          .filter((x) => x.type === 'tab')
          .slice(0, 4);
    const within = (id: string) => {
      for (
        let p = indexed!.byId.get(id);
        p;
        p = p.parentId ? indexed!.byId.get(p.parentId) : undefined
      )
        if (p.id === n.id) return true;
      return false;
    };
    const activeInside =
      (indexed!.live.get(n.id) ?? 0) > 0 &&
      state.bindings.some((b) => b.active && b.windowId === focusedWindowId && within(b.nodeId));
    return (
      <PinnedFolder
        key={n.id}
        node={n}
        tile={tile}
        preview={preview}
        tabs={indexed!.kept.get(n.id) ?? 0}
        live={indexed!.live.get(n.id) ?? 0}
        activeInside={!!activeInside}
        dragDisabled={inner}
        open={tileMenuOpen(n, inner)}
        onDetails={openDetails(n.id, tileView(n, inner))}
        details={tileMenuOpen(n, inner) ? menu(n) : null}
        onOpen={() => {
          setDetailsId(undefined);
          setPinPath([...(inner ? openPath.map((p) => p.id) : []), n.id]);
        }}
        onCheck={inner ? undefined : () => checkToggle(n.id)}
        selection={
          multi && !inner ? (
            <input
              type="checkbox"
              aria-label={t('Select pinned {0}', [n.title])}
              checked={checked.has(n.id)}
              onChange={() => checkToggle(n.id)}
              className="select-check pin-check absolute top-0.5 right-0.5 z-20 size-4"
            />
          ) : undefined
        }
      />
    );
  };
  const renderRow = (row: FolderRow) => {
    const { n, depth, view = 'main', context } = row;
    const guide = (
      view === 'global' ? globalGuides : view === 'agents' ? agentGuides : normalGuides
    ).get(`${view}:${n.id}`);
    if (context)
      return (
        <div
          key={`context:${n.id}`}
          role="treeitem"
          tabIndex={rowTabIndex(row)}
          data-node-id={n.id}
          data-tree-view={view}
          aria-label={n.title}
          onFocus={(e) => {
            if (e.target === e.currentTarget) setSelected(n.id);
          }}
          onKeyDown={(e) => navigate(e, row)}
          className="rounded outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
          data-archive-context-id={n.id}
          aria-level={depth + 1}
          aria-expanded={archiveExpanded[`path:${n.id}`] ?? true}
        >
          <button
            type="button"
            tabIndex={-1}
            onClick={() =>
              setArchiveExpanded((old) => ({
                ...old,
                [`path:${n.id}`]: !(old[`path:${n.id}`] ?? true),
              }))
            }
            className="relative flex h-7 w-full min-w-0 items-center gap-1.5 rounded pr-2 text-left text-xs text-muted-foreground hover:bg-muted/50"
            style={{ paddingLeft: rowIndent(depth) + 1 }}
          >
            <TreeLines guide={guide} />
            <ChevronRight
              className={cn(
                'size-3 shrink-0 transition-transform duration-200',
                (archiveExpanded[`path:${n.id}`] ?? true) && 'rotate-90',
              )}
            />
            <Folder className="size-3.5 shrink-0" />
            <span className="truncate">{n.title}</span>
          </button>
        </div>
      );
    return (
      <Row
        key={`${view}:${n.id}`}
        node={n}
        showCloseButton={state.showCloseButton === true}
        tabIndex={rowTabIndex(row)}
        onNavigate={(e) => navigate(e, row)}
        view={view}
        context={context}
        guide={guide}
        depth={depth}
        nested={
          !!state.nestByOpener &&
          !!n.openedFrom &&
          indexed!.byId.get(n.openedFrom)?.parentId === n.parentId
        }
        pinSource={pinSourceOf(n)}
        multi={multi}
        checked={checked.has(n.id)}
        activeTab={!!bindings.get(n.id)?.active && bindings.get(n.id)?.windowId === focusedWindowId}
        onGesture={(range) => {
          setChecked((old) => {
            const next = new Set(old);
            const start = rows.findIndex((r) => r.n.id === selected);
            const end = rows.findIndex((r) => r.n.id === n.id);
            if (range && start >= 0) {
              for (const r of rows.slice(Math.min(start, end), Math.max(start, end) + 1))
                next.add(r.n.id);
            } else next.has(n.id) ? next.delete(n.id) : next.add(n.id);
            return next;
          });
          setSelected(n.id);
        }}
        onCheck={() =>
          setChecked((old) => {
            const next = new Set(old);
            next.has(n.id) ? next.delete(n.id) : next.add(n.id);
            return next;
          })
        }
        onHome={() => void run({ type: 'returnHome', id: n.id })}
        onDuplicate={() => void run({ type: 'duplicate', id: n.id })}
        onSaveClose={() =>
          run({
            type: n.type === 'tab' ? 'saveClose' : 'saveCloseTree',
            id: n.id,
          })
        }
        onOpenTree={() => void run({ type: 'openTree', id: n.id })}
        onNewTab={
          n.type === 'folder' ? () => void run({ type: 'newTab', parentId: n.id }) : undefined
        }
        liveCount={n.type === 'folder' ? (indexed!.live.get(n.id) ?? 0) : 0}
        live={bindings.has(n.id)}
        windowId={bindings.get(n.id)?.windowId}
        onMoveBack={n.type === 'tab' ? moveBack(n.id) : moveBackTree(n.id)}
        separated={n.type === 'tab' ? 0 : separatedInside(n.id)}
        borrowed={view === 'agents' ? (borrowedIn.get(n.id) ?? 0) : 0}
        onReturnBorrowed={
          view === 'agents' && depth === 0
            ? () => void run({ type: 'closeAgentGroups', id: n.id })
            : undefined
        }
        sleeping={!!bindings.get(n.id)?.discarded}
        audible={indexed!.audible.get(n.id) ?? 0}
        tabId={bindings.get(n.id)?.tabId}
        mediaControls={mediaControls}
        tasksOpen={taskBadges.get(n.id)?.open ?? 0}
        tasksOverdue={taskBadges.get(n.id)?.overdue ?? 0}
        mediaButtons={
          mediaControls &&
          !!bindings.get(n.id) &&
          (!!bindings.get(n.id)!.audible || mediaTabs.has(bindings.get(n.id)!.tabId))
        }
        onMediaError={mediaError}
        selected={selected === n.id}
        detailsOpen={detailsId === n.id && detailsView === view}
        statusTint={n.status ? colors[getStatusColor(state, n.status) ?? n.color] : undefined}
        count={n.type === 'folder' ? (indexed!.kept.get(n.id) ?? 0) : 0}
        statusMenu={(close) => (
          <FolderStatusMenu
            node={n}
            state={state}
            run={run}
            onManage={() => {
              setDetailsId(undefined);
              setStatusRequest((value) => value + 1);
            }}
            onClose={close}
          />
        )}
        onSelect={() => setSelected(n.id)}
        onDetails={(open) => {
          setDetailsId(open ? n.id : undefined);
          if (open) {
            setSelected(n.id);
            setDetailsView(view);
          }
        }}
        onToggle={() => void run({ type: 'edit', id: n.id, expanded: !n.expanded })}
        onOpen={() => (n.type === 'tab' ? void run({ type: 'open', id: n.id }) : setSelected(n.id))}
        onClose={() =>
          void run({
            type: n.home && !bindings.has(n.id) ? 'forgetPlace' : 'closeRemove',
            id: n.id,
          })
        }
        details={detailsId === n.id && detailsView === view ? menu(n) : null}
      />
    );
  };
  const normalByKey = new Map(
    folderLists.normal.filter((r) => r.view === 'main').map((r) => [`main:${r.n.id}`, r]),
  );
  const normalItems = folderLists.guides.filter(
    (g) => normalByKey.has(g.id) || g.id.startsWith('archive:'),
  );
  const focusId = keyboardFocus?.id ?? state.focusRequest?.id;
  const listFocusToken = keyboardFocus?.token ?? state.focusRequest?.token;
  const focusRow = focusId ? folderLists.normal.find((r) => r.n.id === focusId) : undefined;
  const mainFocusKey = focusRow?.view?.startsWith('local:')
    ? `archive:${focusRow.view.slice(6)}`
    : focusId
      ? `main:${focusId}`
      : undefined;
  const renderArchive = ({ id, depth }: { id: string; depth: number }) => {
    const n = indexed!.byId.get(id.slice(8))!;
    const local = folderLists.localRows.get(`local:${n.id}`) ?? [];
    const archivedChildren = (indexed!.byParent.get(n.id) ?? []).filter(
      (c) => c.type === 'folder' && c.archived,
    );
    return (
      <div data-local-archive={n.id}>
        <button
          type="button"
          style={{ paddingLeft: rowIndent(depth) }}
          aria-label={t('Toggle archive in {0}', [n.title])}
          aria-expanded={!!archiveExpanded[n.id]}
          onClick={() => setArchiveExpanded((old) => ({ ...old, [n.id]: !old[n.id] }))}
          className="tree-row w-full text-2xs! text-muted-foreground"
        >
          <TreeLines guide={normalGuides.get(id)} />
          <span className="-ml-0.5 grid size-5 shrink-0 place-items-center">
            <ChevronRight
              className={cn(
                'size-3 transition-transform duration-200',
                archiveExpanded[n.id] && 'rotate-90',
              )}
            />
          </span>
          <span className="grid min-w-[22px] shrink-0 place-items-center">
            <Archive className="size-3" />
          </span>
          <span className="ml-px">{t('Archive')}</span>
          <span
            className="text-[10px] tabular-nums"
            title={t('Folders: {0}', [archivedChildren.length])}
          >
            {archivedChildren.reduce((sum, c) => sum + (indexed!.tabs.get(c.id) ?? 0), 0)}
          </span>
        </button>
        {archiveExpanded[n.id] && (
          <div role="group" aria-label={t('Archive in {0}', [n.title])}>
            <WindowedList
              items={local}
              itemKey={(r) => r.n.id}
              render={renderRow}
              focusKey={focusId}
              focusToken={listFocusToken}
            />
          </div>
        )}
      </div>
    );
  };
  return (
    <TooltipProvider delayDuration={450}>
      <NativeTabDrag
        state={state}
        busy={busy}
        run={run}
        onMove={moveDraggedTab}
        onTarget={setNativePinTarget}
        onBusy={stillSaving}
        onActive={(id) => {
          setDetailsId(undefined);
          setDragPin(id && gridLayout.tiles.has(id) ? id : undefined);
          setDragRow(id && !gridLayout.tiles.has(id) ? id : undefined);
        }}
      />
      <main
        aria-busy={busy}
        className="flex h-dvh min-w-0 flex-col overflow-hidden"
        onKeyDown={(event) => {
          const target = event.target as HTMLElement;
          if (
            (event.ctrlKey || event.metaKey) &&
            !event.altKey &&
            !event.defaultPrevented &&
            !target.closest('input, textarea, select, [contenteditable=true], [role=dialog]')
          ) {
            const key = event.key.toLowerCase();
            if (key === 'z' && !event.shiftKey) {
              event.preventDefault();
              if (state.historyCount) void run({ type: 'undo' });
              else setToast({ id: Date.now(), message: t('Nothing to undo.'), undo: false });
              return;
            }
            if ((key === 'z' && event.shiftKey) || key === 'y') {
              event.preventDefault();
              if (state.redoCount) void run({ type: 'redo' });
              return;
            }
          }
          if (
            event.key === 'Escape' &&
            multi &&
            !event.defaultPrevented &&
            !(event.target as HTMLElement).closest(
              '[role=dialog], [role=listbox], [data-slot=popover-content]',
            )
          ) {
            setChecked(new Set());
            event.preventDefault();
          }
        }}
      >
        <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {announcement}
        </p>
        <p id="tree-keyboard-help" className="sr-only">
          {t(
            'Arrow keys navigate. Enter opens or expands. Space selects. Shift+F10 opens actions.',
          )}
        </p>

        {panelView === 'bookmarks' ? (
          <m.div
            key="bookmarks"
            className="flex min-h-0 flex-1 flex-col"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <BookmarkManager
              onOpenSettings={(section) => setSectionRequest({ section, at: Date.now() })}
            />
          </m.div>
        ) : panelView === 'tracker' ? (
          <m.div
            key="tracker"
            className="flex min-h-0 flex-1 flex-col"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
          >
            {/* One group, "what I am doing now", with one line under it. */}
            <div className="shrink-0 space-y-1.5 border-b px-2 py-2">
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <ProjectFocus state={state} />
                </div>
                <GuideButton guide="tracker" />
              </div>
              <WorkdayCard />
            </div>
            <ActivityTracker onAddKey={openAISettings} />
          </m.div>
        ) : panelView === 'tasks' ? (
          <m.div
            key="tasks"
            className="flex min-h-0 flex-1 flex-col"
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <TasksView
              state={state}
              request={taskRequest}
              workspaceId={current.id}
              onAddKey={openAISettings}
            />
          </m.div>
        ) : (
          <m.div
            key="tabs"
            className="flex min-h-0 flex-1 flex-col"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <section className="shrink-0 space-y-1 px-2 pt-2 pb-1.5">
              {state.showWorkspacePicker !== false && (
                <div className="flex items-center gap-0.5">
                  <CompactSelect
                    label={t('Workspace')}
                    value={current.id}
                    className="h-8! min-w-0 flex-1 border-border bg-transparent pl-2 text-sm! font-medium hover:bg-card"
                    prefix={
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: colors[current.color] }}
                      />
                    }
                    items={children(state, null).map((n) => ({ id: n.id, label: n.title }))}
                    onChange={(id) => {
                      setActive(id);
                      setSelected(undefined);
                      setDetailsId(undefined);
                    }}
                  />
                  <Popover
                    open={detailsId === current.id}
                    onOpenChange={(open) => {
                      setDetailsId(open ? current.id : undefined);
                      if (open) setDetailsView('main');
                      if (open) setSelected(current.id);
                    }}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('Workspace settings')}
                        title={t('Workspace settings')}
                        className="text-muted-foreground"
                      >
                        <SlidersHorizontal className="size-3.5" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      collisionPadding={8}
                      className="w-80 max-w-[calc(100vw-16px)] scroll-py-14 overflow-y-auto px-3 py-0"
                      style={{
                        maxHeight: 'min(75vh, var(--radix-popover-content-available-height))',
                      }}
                    >
                      {detailsId === current.id ? details(current) : null}
                    </PopoverContent>
                  </Popover>
                  <WindowsOverview
                    state={state}
                    busy={busy}
                    focusedWindowId={focusedWindowId}
                    run={run}
                  />
                  <IconButton label={t('New workspace')} onClick={() => newItem('workspace')}>
                    <Plus className="size-3.5" />
                  </IconButton>
                </div>
              )}

              <div className="flex items-center gap-1 pl-2">
                <span
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-2xs tabular-nums text-muted-foreground"
                  aria-live="off"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="truncate">
                    {t('{0} live', [liveCount])}
                    {savedCount > 0 && `, ${t('{0} saved', [savedCount])}`}
                  </span>
                </span>
                {state.showWorkspacePicker === false && (
                  <WindowsOverview
                    state={state}
                    busy={busy}
                    focusedWindowId={focusedWindowId}
                    run={run}
                  />
                )}
                {players.length > 0 && !mediaPanel && (
                  <span className="media-host flex shrink-0 items-center">
                    {mediaControls && lead && (
                      <MediaButtons
                        key={lead.b.tabId}
                        tabId={lead.b.tabId}
                        playing={!!lead.b.audible}
                        onError={mediaError}
                      />
                    )}
                    <Popover open={soundOpen} onOpenChange={setSoundOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="ghost"
                          size="xs"
                          className={cn(
                            'shrink-0 gap-1 px-1.5',
                            playing.length ? 'text-primary' : 'text-muted-foreground',
                          )}
                          title={
                            playing.length === 1
                              ? t('Playing sound: {0}', [playing[0]!.title])
                              : playing.length
                                ? t('{0} tabs are playing sound', [playing.length])
                                : t('Paused players')
                          }
                          aria-label={t('Show tabs playing sound')}
                          onClick={(e) => {
                            // Without controls to show, a single source is one click away.
                            if (mediaControls || playing.length !== 1 || players.length !== 1)
                              return;
                            e.preventDefault();
                            goToSound(playing[0]!.id);
                          }}
                        >
                          <Volume2 className={cn('size-3.5', playing.length > 0 && 'sound-wave')} />
                          {players.length > 1 && (
                            <span className="text-2xs tabular-nums">{players.length}</span>
                          )}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="end"
                        collisionPadding={8}
                        className="flex max-h-[min(28rem,var(--radix-popover-content-available-height))] w-72 flex-col gap-1 overflow-y-auto p-2"
                      >
                        <p className="text-2xs font-medium">{t('Playing sound')}</p>
                        {soundList(false)}
                      </PopoverContent>
                    </Popover>
                  </span>
                )}
                <ArchiveHints
                  state={state}
                  workspaceId={current.id}
                  index={indexed!}
                  busy={busy}
                  run={run}
                  onReveal={(id) => void run({ type: 'reveal', id })}
                />
                {recentFolders.length > 0 && (
                  <Popover open={recentOpen} onOpenChange={setRecentOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        size="xs"
                        variant="ghost"
                        title={t('Recent folders')}
                        className="h-6 shrink-0 px-1.5 text-2xs text-muted-foreground hover:text-foreground"
                      >
                        <History className="size-3.5 min-[375px]:hidden" />
                        <span className="max-[374px]:sr-only">{t('Recent folders')}</span>
                        <ChevronDown className="size-3" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      align="end"
                      collisionPadding={8}
                      className="max-h-[65vh] w-64 space-y-0.5 overflow-y-auto p-1.5"
                    >
                      {recentFolders.map(({ folder }) => {
                        const nodes = indexed!
                          .descendants(folder.id)
                          .filter((n) => n.type === 'tab');
                        const live = nodes.filter((n) => bindings.has(n.id)).length;
                        return (
                          <Button
                            key={folder.id}
                            variant="ghost"
                            size="xs"
                            className="h-7 w-full justify-between gap-2 text-xs"
                            onClick={() => {
                              setRecentOpen(false);
                              void run({ type: 'reveal', id: folder.id });
                            }}
                          >
                            <span className="truncate">{folder.title}</span>
                            <span className="shrink-0 text-[10px] font-normal text-muted-foreground">
                              {t('{0} live', [live])}
                              {nodes.length > live && `, ${t('{0} saved', [nodes.length - live])}`}
                            </span>
                          </Button>
                        );
                      })}
                    </PopoverContent>
                  </Popover>
                )}
                <GuideButton guide="tabs" className="shrink-0" />
              </div>
              {/* Settings → Media panel keeps the sound list open here while anything plays. */}
              <Collapse open={mediaPanel && players.length > 0} className="shrink-0">
                <div
                  role="region"
                  aria-label={t('Playing sound')}
                  className="mx-2 mt-1 rounded-md border bg-muted/40 p-1"
                >
                  <div className="flex h-6 items-center gap-1">
                    <button
                      type="button"
                      data-sound-toggle
                      aria-expanded={!soundFolded}
                      className="flex h-6 min-w-0 flex-1 items-center gap-1.5 rounded px-1 text-left text-2xs text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        localStorage.setItem('nested-sound-folded', soundFolded ? '0' : '1');
                        setSoundFolded(!soundFolded);
                      }}
                    >
                      <ChevronRight
                        aria-hidden="true"
                        className={cn(
                          'size-3 shrink-0 transition-transform duration-200',
                          !soundFolded && 'rotate-90',
                        )}
                      />
                      <Volume2
                        aria-hidden="true"
                        className={cn('size-3 shrink-0', playing.length > 0 && 'text-primary')}
                      />
                      {/* Folded, the heading names what is playing. */}
                      <span className="min-w-0 truncate">
                        {soundFolded && lead ? lead.n.title : t('Sound')}
                      </span>
                      {players.length > 1 && (
                        <span className="shrink-0 text-[10px] tabular-nums">{players.length}</span>
                      )}
                    </button>
                    {soundFolded && mediaControls && lead && (
                      <MediaButtons
                        key={lead.b.tabId}
                        tabId={lead.b.tabId}
                        playing={!!lead.b.audible}
                        onError={mediaError}
                      />
                    )}
                  </div>
                  <Collapse open={!soundFolded}>
                    <div className="flex max-h-48 flex-col gap-0.5 overflow-y-auto">
                      {soundList(true)}
                    </div>
                  </Collapse>
                </div>
              </Collapse>
            </section>

            <GuideWelcome />
            <Collapse open={menuHint && !guideWelcome && rows.length > 0} className="shrink-0">
              <div className="panel-card mx-2 mb-1.5 flex items-start gap-2 px-2.5 py-2 text-2xs leading-snug">
                <Lightbulb className="mt-px size-3.5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 text-muted-foreground">
                  {t(
                    'Right-click any item, or press its ⋯ button, for pin, notes, rules and more.',
                  )}
                </span>
                <button
                  className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  aria-label={t('Dismiss hint')}
                  onClick={dismissMenuHint}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </Collapse>

            <Collapse open={!!error && !form && !deleteId && !detailsId} className="shrink-0">
              <div className="mx-2 my-1">{errorMessage}</div>
            </Collapse>
            <Collapse open={pending.length > 0} className="shrink-0">
              <section className="mx-2 mb-1 overflow-hidden rounded-md border border-warning/40 bg-warning/10">
                <button
                  className="flex h-7 w-full items-center gap-1.5 px-2 text-2xs text-warning-text"
                  aria-expanded={pendingOpen}
                  onClick={() => setPendingOpen(!pendingOpen)}
                >
                  <Clock3 className="size-3" />
                  {t('Closed tabs to review')}
                  <Badge
                    variant="secondary"
                    className="h-4 rounded bg-warning/15 px-1 text-[10px] text-warning-text"
                  >
                    <Ticker value={pending.length} />
                  </Badge>
                  <ChevronDown
                    className={cn(
                      'ml-auto size-3 transition-transform duration-200',
                      pendingOpen && 'rotate-180',
                    )}
                  />
                </button>
                <Collapse open={pendingOpen}>
                  <div className="max-h-44 overflow-y-auto border-t border-warning/30 p-1.5">
                    <p className="px-0.5 pb-1 text-2xs text-warning-text">
                      {t('This workspace asks on every close. Keep each link, or remove it.')}
                    </p>
                    <AnimatePresence initial={false}>
                      {pending.map((n) => (
                        <ListItem key={n.id} className="flex items-center gap-1 py-0.5">
                          <span className="min-w-0 flex-1 truncate text-2xs" title={n.url}>
                            {n.title}
                          </span>
                          <Button
                            variant="ghost"
                            size="xs"
                            className="h-5 px-1.5 text-[10px]"
                            disabled={busy}
                            onClick={() =>
                              void run({ type: 'resolve', id: n.id, decision: 'save' })
                            }
                          >
                            {t('Save')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="xs"
                            className="h-5 px-1.5 text-[10px] text-muted-foreground"
                            disabled={busy}
                            onClick={() =>
                              void run({ type: 'resolve', id: n.id, decision: 'remove' })
                            }
                          >
                            {t('Remove')}
                          </Button>
                        </ListItem>
                      ))}
                    </AnimatePresence>
                  </div>
                </Collapse>
              </section>
            </Collapse>
            <div
              className="flex min-h-0 flex-1 flex-col overflow-hidden pb-2"
              onContextMenu={(event) => {
                if (
                  (event.target as HTMLElement).closest(
                    '[data-node-id], [data-pinned-node-id], button, input, [role=dialog]',
                  )
                )
                  return;
                event.preventDefault();
                setEmptyMenu({ x: event.clientX, y: event.clientY });
              }}
            >
              <DndContext
                sensors={sensors}
                // Starting a drag shows the grid's spare rows, which pushes the tree down:
                // keep measuring while the pointer moves, so a drop lands on the row under it.
                measuring={{ droppable: { frequency: 120 } }}
                // A dragged pin stays over the grid: the list under it must not run away.
                autoScroll={
                  dragPin
                    ? {
                        canScroll: (element) =>
                          element.getAttribute('data-testid') !== 'tab-list-scroll',
                      }
                    : true
                }
                collisionDetection={(args) => {
                  const fromGrid = gridLayout.tiles.has(
                    String(args.active.data.current?.nodeId ?? args.active.id),
                  );
                  const cells = args.droppableContainers.filter((c) =>
                    String(c.id).startsWith('pin-cell:'),
                  );
                  // Rows can be dropped on the grid too (that pins them), but only on cells
                  // in view: ones scrolled out of the grid still have a rect under the tree.
                  const p = args.pointerCoordinates;
                  const view = document
                    .querySelector('[data-pin-grid]')
                    ?.parentElement?.getBoundingClientRect();
                  if (
                    p &&
                    view &&
                    pinned.length > 0 &&
                    p.x >= view.left &&
                    p.x <= view.right &&
                    p.y >= view.top &&
                    p.y <= view.bottom
                  ) {
                    const hits = pointerWithin({ ...args, droppableContainers: cells });
                    if (hits.length) return hits;
                  }
                  if (fromGrid && !p) return closestCenter({ ...args, droppableContainers: cells });
                  return treeCollision(args);
                }}
                onDragStart={(e) => {
                  setDetailsId(undefined);
                  const nodeId = String(e.active.data.current?.nodeId ?? e.active.id);
                  const isPin = gridLayout.tiles.has(nodeId);
                  setDragPin(isPin ? nodeId : undefined);
                  setDragRow(isPin || !getNode(state, nodeId) ? undefined : nodeId);
                }}
                onDragCancel={() => {
                  setDragPin(undefined);
                  setDragRow(undefined);
                }}
                onDragEnd={(e) => {
                  setDragPin(undefined);
                  setDragRow(undefined);
                  onDragEnd(e);
                }}
              >
                <m.div
                  layoutScroll
                  data-testid="tab-list-scroll"
                  className="min-h-0 flex-1 overflow-y-auto"
                >
                  {tasksEnabled && taskPlace === 'before' && taskStrip(false)}
                  {/* The task card scrolls away with the tree; the pins stay at hand above it. */}
                  <div ref={pinsHost} data-pins-bar className="sticky top-0 z-30 bg-background">
                    <Collapse open={pinned.length > 0}>
                      <section
                        aria-label={t('Pinned tabs')}
                        className="group/pinned mx-2 mb-1 pb-1"
                      >
                        <AutoHeight>
                          {/* The grid and an opened folder swap in place; the folder's surface
                            grows out of its tile and shrinks back into it. */}
                          <AnimatePresence mode="popLayout" initial={false}>
                            {openFolder ? (
                              <PinPane key={`folder:${openFolder.id}`} initial={false}>
                                <PinFolderView
                                  path={openPath}
                                  columns={gridLayout.columns}
                                  keepAspect={gridLayout.keepAspect}
                                  count={folderItems.length}
                                  onNavigate={navigatePins}
                                >
                                  <AnimatePresence>
                                    {folderItems.map((n, i) => {
                                      const tile = {
                                        x: i % gridLayout.columns,
                                        y: Math.floor(i / gridLayout.columns),
                                        w: 1,
                                        h: 1,
                                      };
                                      const delay = 0.05 + Math.min(i, 12) * 0.018;
                                      return n.type === 'folder'
                                        ? folderTile(n, tile, true)
                                        : pinTabTile(n, tile, true, delay);
                                    })}
                                  </AnimatePresence>
                                </PinFolderView>
                              </PinPane>
                            ) : (
                              <PinPane key="pinned-grid">
                                <div className="flex h-6 items-center gap-1 pr-1 pl-[7px] text-2xs font-medium text-muted-foreground">
                                  <button
                                    type="button"
                                    data-pins-fold
                                    aria-expanded={!pinsFolded}
                                    className="flex h-6 items-center gap-1 rounded pr-1 hover:text-foreground"
                                    onClick={() => foldPins(!pinsFolded)}
                                  >
                                    <ChevronRight
                                      aria-hidden="true"
                                      className={cn(
                                        'size-3 shrink-0 transition-transform duration-200',
                                        !pinsFolded && 'rotate-90',
                                      )}
                                    />
                                    {t('Pinned tabs')}
                                    <span className="ml-0.5 font-normal tabular-nums">
                                      <Ticker value={pinned.length} />
                                    </span>
                                  </button>
                                  <span
                                    className={cn(
                                      'ml-auto flex items-center gap-0.5 transition-opacity duration-150 group-focus-within/pinned:opacity-100 group-hover/pinned:opacity-100 has-[[data-state=open]]:opacity-100',
                                      !editPins && 'opacity-0',
                                    )}
                                  >
                                    {editPins ? (
                                      <Button
                                        size="xs"
                                        variant="default"
                                        className="h-5 gap-1 px-2 text-2xs"
                                        onClick={() => setEditPins(false)}
                                      >
                                        <Check className="size-3" />
                                        {t('Done')}
                                      </Button>
                                    ) : (
                                      !pinsFolded && (
                                        <IconButton
                                          label={t('Edit pinned layout')}
                                          onClick={() => {
                                            setDetailsId(undefined);
                                            setEditPins(true);
                                          }}
                                        >
                                          <PenLine className="size-3.5" />
                                        </IconButton>
                                      )
                                    )}
                                    {!editPins &&
                                      pinnedTabs.some(
                                        (n) => (indexed!.awake.get(n.id) ?? 0) > 0,
                                      ) && (
                                        <IconButton
                                          label={t('Sleep all pinned')}
                                          disabled={busy}
                                          onClick={() =>
                                            void run({
                                              type: 'bulk',
                                              ids: pinnedTabs.map((n) => n.id),
                                              action: 'sleep',
                                            })
                                          }
                                        >
                                          <Moon className="size-3.5" />
                                        </IconButton>
                                      )}
                                    {!editPins &&
                                      pinnedTabs.some((n) => bindings.has(n.id) && !n.keepOpen) && (
                                        <IconButton
                                          label={t('Save & close all pinned')}
                                          disabled={busy}
                                          onClick={() =>
                                            void run({
                                              type: 'bulk',
                                              ids: pinnedTabs.map((n) => n.id),
                                              action: 'close',
                                            })
                                          }
                                        >
                                          <TabDown className="size-3.5" />
                                        </IconButton>
                                      )}
                                  </span>
                                </div>
                                <Collapse open={editPins}>
                                  <PinGridToolbar node={current} run={run} busy={busy} />
                                </Collapse>
                                {/* Keyed by workspace: switching swaps the grid instead of popping every tile. */}
                                <Collapse open={!pinsFolded}>
                                  <PinGrid
                                    key={current.id}
                                    state={state}
                                    workspaceId={current.id}
                                    dragging={!!dragPin || !!dragRow}
                                    draggedId={dragPin ?? dragRow}
                                    nativeTarget={nativePinTarget}
                                    editing={editPins}
                                    pending={pendingPins}
                                    onPlace={placePin}
                                    onUnpin={(id) => void run({ type: 'pin', id, pinned: false })}
                                  >
                                    <AnimatePresence initial={false}>
                                      {pinned.map((n) =>
                                        n.type === 'folder'
                                          ? folderTile(n, gridLayout.tiles.get(n.id)!)
                                          : pinTabTile(n, gridLayout.tiles.get(n.id)!),
                                      )}
                                    </AnimatePresence>
                                  </PinGrid>
                                </Collapse>
                              </PinPane>
                            )}
                          </AnimatePresence>
                        </AutoHeight>
                      </section>
                    </Collapse>
                  </div>
                  {tasksEnabled && taskPlace === 'after' && taskStrip(true)}
                  <m.div
                    key={current.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <KeyboardTree
                      className="tree px-2"
                      role="tree"
                      data-selecting={multi || undefined}
                      aria-describedby="tree-keyboard-help"
                      aria-label={t('Workspace folders and tabs')}
                    >
                      <WindowedList
                        items={normalItems}
                        itemKey={(g) => g.id}
                        size={guideSize}
                        render={(g) =>
                          g.id.startsWith('archive:')
                            ? renderArchive(g)
                            : renderRow(normalByKey.get(g.id)!)
                        }
                        focusKey={mainFocusKey}
                        focusToken={listFocusToken}
                      />
                      {folderLists.normal.length === 0 &&
                        folderLists.roots.length === 0 &&
                        folderLists.agentRoots.length === 0 &&
                        pinned.length === 0 && (
                          <m.div
                            className="flex flex-col items-center gap-2 px-6 py-12 text-center"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.05 }}
                          >
                            <Folder className="size-7 stroke-1 text-muted-foreground/30" />
                            <h2 className="text-xs font-medium">{t('A fresh workspace')}</h2>
                            <p className="max-w-52 text-2xs leading-snug text-muted-foreground">
                              {t('Add a folder to start. Your open tabs are in {0}.', [
                                getNode(state, INBOX).title,
                              ])}
                            </p>
                            <p className="max-w-52 text-2xs leading-snug text-muted-foreground">
                              {t(
                                'Right-click any item, or press its ⋯ button, for pin, notes, rules and more.',
                              )}
                            </p>
                          </m.div>
                        )}
                    </KeyboardTree>
                  </m.div>
                  {folderLists.agentRoots.length > 0 && (
                    <section
                      aria-label={t('Agent tab groups')}
                      data-testid="agent-groups"
                      className="mx-2 mt-3 border-t pt-1"
                    >
                      <div className="group/agents flex h-8 items-center rounded text-2xs text-muted-foreground hover:bg-muted/50">
                        <button
                          type="button"
                          aria-label={t('Toggle agent tab groups')}
                          aria-expanded={!!archiveExpanded[agentsKey]}
                          aria-controls="agent-groups-tree"
                          onClick={() =>
                            setArchiveExpanded((old) => ({ ...old, [agentsKey]: !old[agentsKey] }))
                          }
                          className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded pr-2 pl-[7px] text-left"
                        >
                          <ChevronRight
                            className={cn(
                              'size-3 transition-transform duration-200',
                              archiveExpanded[agentsKey] && 'rotate-90',
                            )}
                          />
                          <Bot className="size-3" />
                          <span>{t('Agents')}</span>
                          <span className="text-[10px] tabular-nums">
                            <Ticker value={folderLists.agentRoots.length} />
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          title={t('Close agent tabs and clear the list')}
                          aria-label={t('Close agent tabs and clear the list')}
                          onClick={() => void run({ type: 'closeAgentGroups', id: current.id })}
                          className="mr-1 grid size-6 shrink-0 place-items-center rounded hover:bg-muted hover:text-foreground"
                        >
                          <ListX className="size-3.5" />
                        </button>
                      </div>
                      <Collapse open={!!archiveExpanded[agentsKey]}>
                        <KeyboardTree
                          id="agent-groups-tree"
                          role="tree"
                          aria-label={t('Agent tab groups')}
                          className="tree"
                        >
                          <WindowedList
                            items={folderLists.agents}
                            itemKey={(r) => r.n.id}
                            render={renderRow}
                            focusKey={focusId}
                            focusToken={listFocusToken}
                          />
                        </KeyboardTree>
                      </Collapse>
                    </section>
                  )}
                  {folderLists.roots.length > 0 && (
                    <section aria-label={t('Folder archive')} className="mx-2 mt-3 border-t pt-1">
                      <button
                        type="button"
                        aria-label={t('Toggle folder archive')}
                        aria-expanded={!!archiveExpanded[current.id]}
                        aria-controls="folder-archive-tree"
                        onClick={() =>
                          setArchiveExpanded((old) => ({ ...old, [current.id]: !old[current.id] }))
                        }
                        className="flex h-8 w-full min-w-0 items-center gap-1.5 rounded pr-2 pl-[7px] text-left text-2xs text-muted-foreground hover:bg-muted/50"
                      >
                        <ChevronRight
                          className={cn(
                            'size-3 transition-transform duration-200',
                            archiveExpanded[current.id] && 'rotate-90',
                          )}
                        />
                        <Archive className="size-3" />
                        <span>{t('Archive')}</span>
                        <span
                          className="text-[10px] tabular-nums"
                          title={t('Folders: {0}', [folderLists.roots.length])}
                        >
                          <Ticker
                            value={folderLists.roots.reduce(
                              (sum, n) => sum + (indexed!.tabs.get(n.id) ?? 0),
                              0,
                            )}
                          />
                        </span>
                      </button>
                      <Collapse open={!!archiveExpanded[current.id]}>
                        <KeyboardTree
                          id="folder-archive-tree"
                          role="tree"
                          aria-label={t('Archived folders')}
                          className="tree"
                        >
                          <WindowedList
                            items={folderLists.archived}
                            itemKey={(r) => r.n.id}
                            render={renderRow}
                            focusKey={focusId}
                            focusToken={listFocusToken}
                          />
                        </KeyboardTree>
                      </Collapse>
                    </section>
                  )}
                </m.div>
                {/* Kept outside the scroll area so New tab / New folder stay reachable at the bottom. */}
                <div className="shrink-0 bg-background">
                  {(!multi || !!dragPin || !!dragRow) && (
                    <RootDrop
                      dragging={!!dragPin || !!dragRow}
                      id={current.id}
                      busy={busy}
                      onNewTab={() => void run({ type: 'newTab', parentId: current.id })}
                      onNewFolder={() => newItem('folder')}
                    />
                  )}
                  {/* In place of the two buttons, so the rows being ticked do not move. */}
                  <Collapse open={multi} className="shrink-0">
                    <div
                      role="group"
                      aria-label={t('Selection controls')}
                      className="panel-card mx-2 mt-1 space-y-1.5 p-2"
                    >
                      <div className="flex h-6 items-center gap-1">
                        <span className="min-w-0 flex-1 truncate px-2.5 text-xs font-medium">
                          {t('{0} selected', [checked.size])}
                        </span>
                        <Button
                          size="xs"
                          variant="ghost"
                          className="h-6 px-1.5 text-2xs text-muted-foreground hover:text-foreground"
                          onClick={() => setChecked(new Set(rows.map((r) => r.n.id)))}
                        >
                          {t('Select all in the list')}
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="-mr-0.5 text-muted-foreground hover:text-foreground"
                          aria-label={t('Clear selection')}
                          title={t('Clear selection')}
                          onClick={() => {
                            setChecked(new Set());
                          }}
                        >
                          <X className="size-3.5" />
                        </Button>
                      </div>
                      <SearchSelect
                        label={t('Move selected items to')}
                        placeholder={t('Move to…')}
                        value=""
                        disabled={busy}
                        className="w-full"
                        items={containerItems(
                          state,
                          state.nodes.filter((n) => n.type !== 'tab' && !checked.has(n.id)),
                        )}
                        onChange={(parentId) => void runBulk({ action: 'move', parentId })}
                      />
                      <div className="grid grid-cols-2 gap-1">
                        {(['save', 'open', 'close'] as const)
                          .filter(
                            (action) => ({ save: canSave, open: canOpen, close: canClose })[action],
                          )
                          .map((action) => (
                            <Button
                              key={action}
                              size="xs"
                              variant="ghost"
                              className="h-7 min-w-0 justify-start gap-1.5 px-2.5 font-normal has-[>svg]:px-2.5"
                              onClick={() => void runBulk({ action })}
                            >
                              {action === 'close' ? (
                                <TabDown className="size-3.5 text-muted-foreground" />
                              ) : action === 'save' ? (
                                <HousePlus className="size-3.5 text-muted-foreground" />
                              ) : (
                                <FolderUp className="size-3.5 text-muted-foreground" />
                              )}
                              <span className="truncate">
                                {action === 'close'
                                  ? t('Save & close')
                                  : action === 'save'
                                    ? t('Save addresses')
                                    : t('Open all')}
                              </span>
                            </Button>
                          ))}
                        {selectedTabs.length > 0 && (
                          <Button
                            size="xs"
                            variant="ghost"
                            onBlur={() => setConfirmRemove(false)}
                            className={cn(
                              'h-7 justify-start gap-1.5 px-2.5 font-normal has-[>svg]:px-2.5',
                              confirmRemove
                                ? 'bg-destructive/15 text-destructive-text hover:bg-destructive/25 hover:text-destructive-text'
                                : 'hover:bg-destructive/10 hover:text-destructive-text',
                            )}
                            disabled={busy}
                            title={t(
                              'Open tabs close; tabs and saved links go to Recently removed. Kept-open tabs stay.',
                            )}
                            onClick={async () => {
                              if (!confirmRemove) return setConfirmRemove(true);
                              if (
                                await run({ type: 'bulk', ids: selectedTabs, action: 'removeTabs' })
                              ) {
                                setChecked(
                                  (old) =>
                                    new Set([...old].filter((id) => !selectedTabs.includes(id))),
                                );
                                setSelected(undefined);
                              }
                            }}
                          >
                            <Trash2
                              className={cn('size-3.5', !confirmRemove && 'text-muted-foreground')}
                            />
                            {confirmRemove
                              ? t('Remove {0}? Click again', [selectedTabs.length])
                              : t('Remove tabs ({0})', [selectedTabs.length])}
                          </Button>
                        )}
                        {selectedFolders.length > 0 && (
                          <Button
                            size="xs"
                            variant="ghost"
                            className="h-7 justify-start gap-1.5 px-2.5 font-normal has-[>svg]:px-2.5 hover:bg-destructive/10 hover:text-destructive-text"
                            disabled={busy}
                            title={t('Delete selected folders; keep their tabs and links.')}
                            onClick={async () => {
                              const folders = new Set(selectedFolders);
                              if (
                                state.nodes.some((n) => n.parentId && folders.has(n.parentId)) ||
                                state.rules?.some((r) => folders.has(r.folderId))
                              ) {
                                setDeleteFolderIds(selectedFolders);
                                return;
                              }
                              if (
                                await run({
                                  type: 'bulk',
                                  ids: selectedFolders,
                                  action: 'deleteFolders',
                                })
                              ) {
                                setChecked(
                                  (old) => new Set([...old].filter((id) => !folders.has(id))),
                                );
                                setSelected(undefined);
                              }
                            }}
                          >
                            <Trash2 className="size-3.5 text-muted-foreground" />
                            {t('Delete folders ({0})', [selectedFolders.length])}
                          </Button>
                        )}
                      </div>
                    </div>
                  </Collapse>
                </div>
                <DragOverlay dropAnimation={null}>
                  {dragPin &&
                    (() => {
                      const n = getNode(state, dragPin);
                      return (
                        <m.div
                          className="pointer-events-none flex size-full items-center justify-center overflow-hidden rounded-lg border border-primary bg-popover/95 shadow-xl"
                          initial={{ scale: 1, rotate: 0 }}
                          animate={{ scale: 1.06, rotate: -2 }}
                        >
                          {n.icon ? (
                            n.icon.startsWith('data:') ? (
                              <img
                                alt=""
                                src={n.icon}
                                className="size-8 max-h-[75%] max-w-[75%] object-contain"
                              />
                            ) : (
                              <span className="text-2xl">{n.icon}</span>
                            )
                          ) : (
                            <TabFavicon node={n} className="size-5" />
                          )}
                        </m.div>
                      );
                    })()}
                  {!dragPin &&
                    dragRow &&
                    (() => {
                      const n = getNode(state, dragRow);
                      return (
                        <m.div
                          className="tree-row pointer-events-none w-max max-w-[220px] gap-1.5 border-primary/40 bg-popover/95 px-2 shadow-xl"
                          initial={{ scale: 1, opacity: 0.6 }}
                          animate={{ scale: 1.03, opacity: 1 }}
                        >
                          {n.type === 'tab' ? (
                            <TabFavicon node={n} />
                          ) : (
                            <Folder className="size-3.5 shrink-0 text-primary/80" />
                          )}
                          <span className="truncate text-xs leading-none">{n.title}</span>
                        </m.div>
                      );
                    })()}
                </DragOverlay>
              </DndContext>
            </div>
          </m.div>
        )}

        {toastBar}
        <MenuBar>
          <nav aria-label={t('Panel views')} className="flex h-10 shrink-0 items-center gap-1 px-2">
            <div className="flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
              <Button
                size="xs"
                variant="ghost"
                className="relative isolate h-7 gap-1.5 rounded-md px-2 text-xs hover:bg-transparent aria-pressed:text-foreground"
                aria-pressed={panelView === 'tabs'}
                title={panelView === 'tabs' ? undefined : t('Tabs')}
                onClick={() => {
                  setPanelView('tabs');
                  void locateActive(true).catch(() => {});
                }}
              >
                {panelView === 'tabs' && <Pill id="panel-view" />}
                <ListTree className="size-3.5" />
                {panelView === 'tabs' ? t('Tabs') : <span className="sr-only">{t('Tabs')}</span>}
              </Button>
              {bookmarkAccess && (
                <Button
                  size="xs"
                  variant="ghost"
                  className="relative isolate h-7 gap-1.5 rounded-md px-2 text-xs hover:bg-transparent aria-pressed:text-foreground"
                  aria-pressed={panelView === 'bookmarks'}
                  title={panelView === 'bookmarks' ? undefined : t('Bookmarks')}
                  onClick={() => setPanelView('bookmarks')}
                >
                  {panelView === 'bookmarks' && <Pill id="panel-view" />}
                  <Bookmark className="size-3.5" />
                  <span className={panelView === 'bookmarks' ? undefined : 'sr-only'}>
                    {t('Bookmarks')}
                  </span>
                </Button>
              )}
              <Button
                size="xs"
                variant="ghost"
                className="relative isolate h-7 gap-1.5 rounded-md px-2 text-xs hover:bg-transparent aria-pressed:text-foreground aria-pressed:[--muted-foreground:var(--foreground)]"
                aria-label={t('Tracker')}
                aria-pressed={panelView === 'tracker'}
                title={panelView === 'tracker' ? undefined : t('Tracker')}
                aria-describedby="tracker-tracked-today"
                onClick={() => setPanelView('tracker')}
              >
                {panelView === 'tracker' && <Pill id="panel-view" />}
                <Clock3 className="size-3.5" />
                <span className={panelView === 'tracker' ? undefined : 'sr-only'}>
                  {t('Tracker')}
                </span>
                {showClock && (
                  <span
                    className="text-[10px] tabular-nums text-muted-foreground"
                    aria-label={t('Tracked today')}
                    title={`${t('Tracked today')}: ${formatActivity(trackedMs)}`}
                  >
                    {trackedClock}
                  </span>
                )}
                <span id="tracker-tracked-today" className="sr-only">
                  {`${t('Tracked today')}: ${formatActivity(trackedMs)}`}
                </span>
              </Button>
              {tasksEnabled && (
                <Button
                  size="xs"
                  variant="ghost"
                  className="relative isolate h-7 gap-1.5 rounded-md px-2 text-xs hover:bg-transparent aria-pressed:text-foreground aria-pressed:[--muted-foreground:var(--foreground)]"
                  aria-label={t('Tasks')}
                  aria-pressed={panelView === 'tasks'}
                  title={panelView === 'tasks' ? undefined : t('Tasks')}
                  onClick={() => setPanelView('tasks')}
                >
                  {panelView === 'tasks' && <Pill id="panel-view" />}
                  <ListTodo className="size-3.5" />
                  <span className={panelView === 'tasks' ? undefined : 'sr-only'}>
                    {t('Tasks')}
                  </span>
                  {tasksDue > 0 && (
                    <span
                      data-tasks-due
                      className={cn(
                        'text-[10px] tabular-nums',
                        tasksOverdue
                          ? 'font-semibold text-destructive-text'
                          : 'text-muted-foreground',
                      )}
                      title={t('{0} to do today', [tasksDue])}
                    >
                      {tasksDue}
                    </span>
                  )}
                </Button>
              )}
            </div>
            {/* The tracker shows the whole card, so the chip would only repeat it. */}
            {panelView !== 'tracker' && (
              <WorkdayChip side={menuPosition === 'top' ? 'bottom' : 'top'} />
            )}
            {/* Said, not shown: text coming and going here would push the buttons around. */}
            <span role="status" className="sr-only">
              {busy ? t('Saving…') : ''}
            </span>
            <div className="ml-auto flex shrink-0 items-center gap-0.5">
              <AITools
                state={state}
                onState={applyState}
                onMoved={(count, after) =>
                  setToast({
                    id: Date.now(),
                    message: t('Tabs moved: {0}', [count]),
                    undo: count > 0 && after.historyCount > 0,
                    historyCount: after.historyCount,
                  })
                }
                workspaceId={current.id}
                run={run}
                error={errorMessage}
                toast={toastBar}
              />
              <IconButton
                label={t('Search everything · Alt+Shift+K')}
                className="size-7"
                onClick={() => setGlobalSearchOpen(true)}
              >
                <Search className="size-4" />
              </IconButton>
              <IconButton
                label={isDarkTheme(theme) ? t('Switch to light theme') : t('Switch to dark theme')}
                className="size-7"
                onClick={toggleTheme}
              >
                <m.span
                  key={isDarkTheme(theme) ? 'sun' : 'moon'}
                  className="flex"
                  initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
                >
                  {isDarkTheme(theme) ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </m.span>
              </IconButton>
              <GeneralSettings
                backupRequest={backupRequest}
                sectionRequest={sectionRequest}
                incomingFullFile={incomingFullFile}
                onIncomingConsumed={() => setIncomingFullFile(undefined)}
                statusRequest={statusRequest}
                state={state}
                run={run}
                theme={theme}
                onThemeChange={setTheme}
                activeWorkspace={current.id}
                onSwitchWorkspace={(id) => {
                  setActive(id);
                  setSelected(undefined);
                  setDetailsId(undefined);
                }}
                onImport={() => fileRef.current?.click()}
                onExport={(id) => void exportFile(id)}
                onRecovery={() => setLibraryOpen(true)}
                error={errorMessage}
                onError={setError}
                toast={toastBar}
              />
            </div>
          </nav>
        </MenuBar>
        <Popover
          open={!!emptyMenu}
          onOpenChange={(open) => {
            if (!open) setEmptyMenu(undefined);
          }}
        >
          <PopoverAnchor asChild>
            <span
              className="pointer-events-none fixed size-px"
              style={{ left: emptyMenu?.x ?? 0, top: emptyMenu?.y ?? 0 }}
            />
          </PopoverAnchor>
          <PopoverContent align="start" side="top" className="w-48 p-1" collisionPadding={8}>
            <Button
              variant="ghost"
              size="xs"
              className="w-full justify-start"
              onClick={() => {
                setEmptyMenu(undefined);
                newItem('folder');
              }}
            >
              <FolderPlus className="size-3" />
              {t('New folder at root')}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              className="w-full justify-start"
              onClick={() => {
                setEmptyMenu(undefined);
                setForm({ kind: 'tab', parentId: current.id, title: '', url: '' });
              }}
            >
              {t('New saved link')}
            </Button>
          </PopoverContent>
        </Popover>
        <Dialog open={globalSearchOpen} onOpenChange={setGlobalSearchOpen}>
          <DialogContent className="compact-dialog wide flex max-h-[min(600px,85vh)] flex-col gap-0 p-0 [&>button]:hidden">
            <DialogHeader className="sr-only">
              <DialogTitle>{t('Search everything')}</DialogTitle>
              <DialogDescription>
                {t('Ranked local search and optional AI across tabs, folders and bookmarks.')}
              </DialogDescription>
            </DialogHeader>
            <UnifiedSearch
              onClose={() => setGlobalSearchOpen(false)}
              onOpened={() => setGlobalSearchOpen(false)}
            />
          </DialogContent>
        </Dialog>
        <GuideDialog />
        <TaskEditor
          draft={newTask}
          state={state}
          icons={taskIcons}
          onClose={() => setNewTask(undefined)}
        />
        <Dialog open={libraryOpen} onOpenChange={setLibraryOpen}>
          <DialogContent className="compact-dialog max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t('Snapshots & recovery')}</DialogTitle>
              <DialogDescription>{t('Local history and saved copies.')}</DialogDescription>
            </DialogHeader>
            <Library state={state} run={run} busy={busy} error={errorMessage} />
            {/* Sticks to the bottom edge: the list behind it can be long. */}
            {toast && (
              <div className="sticky -bottom-4 z-10 -mx-2 -mb-4 bg-popover pt-1 pb-2">
                {toastBar}
              </div>
            )}
          </DialogContent>
        </Dialog>
        <input
          ref={fileRef}
          hidden
          type="file"
          accept="application/json,.json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            if (file.size > 256 * 1024 * 1024) {
              setError('Full backup exceeds 256 MB.');
              return;
            }
            const text = await file.text();
            try {
              if (JSON.parse(text)?.kind === 'nested-tabs-full-backup') {
                setIncomingFullFile(file);
                setBackupRequest((n) => n + 1);
                return;
              }
            } catch {
              /* The legacy importer displays its validation error. */
            }
            await run({ type: 'import', text });
          }}
        />
        <ItemFormDialog
          form={form}
          onChange={setForm}
          state={state}
          defaultParentId={current.id}
          busy={busy}
          run={run}
          error={errorMessage}
        />
        {openMany.dialog}
        <DeleteContainersDialog
          open={!!deleteId || !!deleteFolderIds}
          folders={!!deleteFolderIds}
          hasContents={deleteHasContents}
          main={getNode(state, INBOX).title}
          target={state.nodes.find((n) => n.id === deleteId)}
          busy={busy}
          error={errorMessage}
          onCancel={() => {
            setDeleteId(undefined);
            setDeleteFolderIds(undefined);
          }}
          onConfirm={async (withContents) => {
            if (deleteFolderIds) {
              if (
                await run({
                  type: 'bulk',
                  ids: deleteFolderIds,
                  action: 'deleteFolders',
                  withContents,
                })
              ) {
                setDeleteFolderIds(undefined);
                setChecked(new Set());
                setSelected(undefined);
              }
              return;
            }
            if (deleteId && (await run({ type: 'deleteContainer', id: deleteId, withContents }))) {
              setDeleteId(undefined);
              setSelected(undefined);
            }
          }}
        />
      </main>
    </TooltipProvider>
  );
}
