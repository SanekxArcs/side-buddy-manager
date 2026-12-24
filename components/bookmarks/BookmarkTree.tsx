import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AppWindow,
  Camera,
  KeyRound,
  ArrowDownAZ,
  ArrowUpRight,
  BookmarkPlus,
  CheckSquare,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardCopy,
  ExternalLink,
  FolderInput,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { BookmarkIndex } from '../../lib/bookmarks/bookmarks';
import {
  activeBookmarkableTab,
  createBookmark,
  isBookmarkable,
  readable,
} from '../../lib/bookmarks/bookmarks';
import {
  bookmarksInScope,
  deleteNodes,
  descendants,
  isWritable,
  moveNodes,
  saveNode,
  sortFolder,
} from '../../lib/bookmarks/mutations';
import { sortBookmarks, type Move } from '../../lib/bookmarks/ai';
import { useActiveTab, useOpenTabs } from '../../lib/bookmarks/hooks';
import { Snapshots } from './Snapshots';
import type { SnapshotPage } from '../../lib/bookmarks/snapshots';
import { treeRows, type TreeRow } from '../../lib/bookmarks/tree';
import type { Settings } from '../../lib/bookmarks/settings';
import { Input as FieldInput, Textarea } from './ui/field';
import { Button as SheetButton } from './ui/button';
import { Favicon, Callout } from './ui/misc';
import { ConfirmDialog, Sheet } from './ui/dialog';
import { FolderPicker } from './folder-picker';
import { ProposalReview } from './proposal-review';
import { moveWithUndo } from './actions';
import { toast } from './toaster';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '../ui/popover';
import { IconButton } from '../CompactControls';
import { FolderGlyph } from '../TreeRow';
import { useOpenMany } from '../OpenManyDialog';
import { TreeLines, rowIndent, treeGuides } from '../TreeLines';
import { WindowedList } from '../WindowedList';
import { cn } from '../../lib/utils';
import { errorOf, t } from '../../lib/i18n';

/** Above this many rows the tree renders only what is near the viewport, without motion. */
const BOOKMARK_WINDOW_THRESHOLD = 200;
const MIME = 'application/x-nested-bookmarks';
const EXPANDED_KEY = 'nested-bookmark-expanded';
type Drop = { id: string; mode: 'inside' | 'before' | 'after' };
type Menu = { id: string; x?: number; y?: number; element: HTMLElement };
type Editor = { id?: string; title: string; url?: string; parentId: string };

function readExpanded(index: BookmarkIndex) {
  try {
    const saved = JSON.parse(localStorage.getItem(EXPANDED_KEY) ?? 'null');
    if (Array.isArray(saved)) return new Set<string>(saved);
  } catch {
    /* fall through to the default */
  }
  return new Set(index.roots.map((f) => f.id));
}

/** One action per row, the same look as the tab menu. */
function MenuAction({
  icon,
  label,
  tone,
  onClick,
  disabled,
}: {
  icon: ReactNode;
  label: string;
  tone?: 'primary' | 'destructive';
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={cn(
        'menu-action',
        tone === 'primary' && 'menu-action-primary',
        tone === 'destructive' && 'menu-action-destructive',
      )}
      onClick={onClick}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

async function activeTab() {
  const tab = await activeBookmarkableTab();
  if (!tab?.url || !isBookmarkable(tab.url))
    throw Error(t('Open a web page first, then save it here.'));
  return { title: tab.title || tab.url, url: tab.url };
}

/** Highlights the first match of the filter, so a result is visible in a long title. */
function Highlighted({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="rounded-[2px] bg-primary/20 text-foreground">
        {text.slice(at, at + query.length)}
      </mark>
      {text.slice(at + query.length)}
    </>
  );
}

export function BookmarkTree({
  index,
  settings,
  onOpenSettings,
}: {
  index: BookmarkIndex;
  settings: Settings;
  onOpenSettings?: () => void;
}) {
  const [expanded, setExpanded] = useState(() => readExpanded(index));
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [anchor, setAnchor] = useState<string>();
  const [focus, setFocus] = useState<string>();
  const [lastFolder, setLastFolder] = useState<string>();
  const [editor, setEditor] = useState<Editor>();
  const [confirmDelete, setConfirmDelete] = useState<string[]>();
  const [toolsOpen, setToolsOpen] = useState(false);
  // A delete confirm names what goes, and mentions folder contents only when a folder is in it.
  const deleteTitle = (ids: string[]) => {
    const folders = ids.filter((id) => index.folderById.has(id));
    const marks = ids.length - folders.length;
    if (ids.length === 1) {
      const folder = index.folderById.get(ids[0]!);
      const title = folder?.title ?? index.bookmarkById.get(ids[0]!)?.title ?? '';
      return folder ? t('Delete folder “{0}”?', [title]) : t('Delete “{0}”?', [title]);
    }
    if (!folders.length) return t('Delete {0} bookmarks?', [marks]);
    if (!marks) return t('Delete {0} folders?', [folders.length]);
    return t('Delete {0} items?', [ids.length]);
  };
  const deleteDescription = (ids: string[]) => {
    const inside = ids.reduce((sum, id) => sum + (index.folderById.get(id)?.bookmarkCount ?? 0), 0);
    if (!inside) return t('You can undo right after.');
    // One folder: "its"; several: "inside them". Singular and plural each get their own string.
    if (ids.length === 1)
      return inside === 1
        ? t('The bookmark inside goes too. You can undo right after.')
        : t('Its {0} bookmarks go too. You can undo right after.', [inside]);
    return inside === 1
      ? t('1 bookmark inside them goes too. You can undo right after.')
      : t('{0} bookmarks inside them go too. You can undo right after.', [inside]);
  };
  const folderLabel = useId();
  const [busy, setBusy] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [snapshotPage, setSnapshotPage] = useState<SnapshotPage | null | undefined>();
  const [sortScope, setSortScope] = useState<{ ids?: string[]; title: string }>();
  const [sortNote, setSortNote] = useState('');
  const [sortProgress, setSortProgress] = useState('');
  const sortAbort = useRef<AbortController | null>(null);
  useEffect(() => () => sortAbort.current?.abort(), []);
  const [review, setReview] = useState<Move[] | null>(null);
  const [reviewSelected, setReviewSelected] = useState(new Set<string>());
  const [drop, setDrop] = useState<Drop>();
  const [menu, setMenu] = useState<Menu>();
  const tree = useRef<HTMLDivElement>(null);
  /** A row to scroll into the window when it is not rendered (large, windowed trees). */
  const [reveal, setReveal] = useState<{ id: string; token: string }>();
  /** Focus waiting for that row to render. */
  const pendingFocus = useRef<string>(undefined);
  const menuRef = useRef<HTMLDivElement>(null);
  const openTabs = useOpenTabs();
  const current = useActiveTab();

  useEffect(() => {
    try {
      localStorage.setItem(EXPANDED_KEY, JSON.stringify([...expanded]));
    } catch {
      /* storage is a convenience */
    }
  }, [expanded]);

  // An existing item saves only once something changed; a new one once it has a name.
  const [editorDirty, setEditorDirty] = useState(false);
  useEffect(() => {
    if (!editor) setEditorDirty(false);
  }, [editor]);
  const changeEditor = (next: Editor) => {
    setEditor(next);
    setEditorDirty(true);
  };
  const editorReady =
    !!editor?.title.trim() &&
    (editor.url === undefined || !!editor.url.trim()) &&
    (!editor.id || editorDirty);

  const rows = useMemo(
    () =>
      treeRows(index, {
        expanded,
        query,
        foldersFirst: settings.foldersFirst,
        order: settings.order,
      }),
    [index, expanded, query, settings.foldersFirst, settings.order],
  );
  const guides = useMemo(() => treeGuides(rows), [rows]);
  // A–Z is a view, so dropping "between" two rows would mean nothing; drops go into folders then.
  const ordered = settings.order === 'manual';
  const selectedIds = [...selected].filter((id) => isWritable(index, id));
  const writableRoot = index.roots.find((f) => !f.locked)?.id;
  // Keep using the folder the user last opened or selected as the destination for "+".
  const recentFolder =
    lastFolder && index.folderById.get(lastFolder)?.locked === false ? lastFolder : undefined;
  const preferred =
    selectedIds.find((id) => index.folderById.has(id)) ??
    index.bookmarkById.get(selectedIds[0] ?? '')?.parentId ??
    recentFolder ??
    writableRoot;

  /** Root folders cannot be moved or renamed, but new bookmarks can go into them. */
  const canAddInto = (id: string) => {
    const f = index.folderById.get(id);
    return !!f && !f.locked;
  };
  const toggle = (id: string, open?: boolean) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (open ?? !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });

  // Bulk actions and deletes remove the control that had focus, so focus moves to one that stays.
  const selectToggle = useRef<HTMLSpanElement>(null);
  const selectAllButton = useRef<HTMLButtonElement>(null);
  const survivor = (ids: string[]) => {
    const gone = new Set(ids);
    const isGone = (row: TreeRow) => {
      if (gone.has(row.id)) return true;
      for (let p = row.parentId ?? null; p; p = index.folderById.get(p)?.parentId ?? null)
        if (gone.has(p)) return true;
      return false;
    };
    const real = rows.filter((r) => r.kind !== 'empty');
    const first = real.findIndex((r) => gone.has(r.id));
    if (first < 0) return undefined;
    const after = real.slice(first + 1).find((r) => !isGone(r));
    const before = real
      .slice(0, first)
      .reverse()
      .find((r) => !isGone(r));
    return (after ?? before)?.id;
  };
  const perform = async (
    action: () => Promise<() => Promise<unknown>>,
    label: string,
    focusFrom?: string[],
  ) => {
    setBusy(true);
    setMenu(undefined);
    const next = focusFrom && !selectionMode ? survivor(focusFrom) : undefined;
    try {
      const undo = await action();
      toast.success(label, { action: { label: t('Undo'), onClick: undo } });
      setSelected(new Set());
      setEditor(undefined);
      if (focusFrom) {
        if (selectionMode) requestAnimationFrame(() => selectAllButton.current?.focus());
        else focusRow(next);
      }
    } catch (e) {
      toast.error(errorOf(e));
    } finally {
      setBusy(false);
    }
  };

  const choose = (id: string, range = false) => {
    const next = new Set(selected);
    if (range && anchor) {
      const a = rows.findIndex((r) => r.id === anchor),
        b = rows.findIndex((r) => r.id === id);
      for (const row of rows.slice(Math.min(a, b), Math.max(a, b) + 1))
        if (row.kind !== 'empty' && isWritable(index, row.id)) next.add(row.id);
    } else {
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setAnchor(id);
    }
    setSelected(next);
  };

  /** Switches to the bookmark's tab when it is already open, instead of opening a copy. */
  const open = async (url: string, how: 'here' | 'background' | 'window' = 'here') => {
    const tab = openTabs.get(url);
    if (how === 'here' && tab) {
      await browser.tabs.update(tab.tabId, { active: true });
      await browser.windows.update(tab.windowId, { focused: true });
    } else if (how === 'window') await browser.windows.create({ url });
    else await browser.tabs.create({ url, active: how === 'here' });
  };
  const openMany = useOpenMany();
  const openAll = async (folderId: string) => {
    const urls = index.bookmarks.filter((b) => b.parentId === folderId).map((b) => b.url);
    if (!(await openMany.confirm(urls.length))) return;
    try {
      for (const url of urls) await browser.tabs.create({ url, active: false });
      toast.success(urls.length === 1 ? t('Opened 1 tab') : t('Opened {0} tabs', [urls.length]));
    } catch (e) {
      toast.error(errorOf(e));
    }
  };
  const saveCurrentHere = (folderId: string) =>
    perform(
      async () => {
        const page = await activeTab();
        const created = await createBookmark({ parentId: folderId, ...page });
        return async () => {
          await browser.bookmarks.remove(created.id);
        };
      },
      t('Page saved to {0}', [index.folderById.get(folderId)?.title ?? '']),
    );

  const askSort = (id?: string) => {
    setMenu(undefined);
    setSortNote('');
    setSortProgress('');
    setSortScope({
      ids: id ? [id] : selectedIds.length ? [...selectedIds] : undefined,
      title: id
        ? (index.bookmarkById.get(id)?.title ?? index.folderById.get(id)?.title ?? '')
        : selectedIds.length
          ? t('Selected bookmarks')
          : t('All bookmarks'),
    });
  };
  const runSort = async () => {
    if (busy) return;
    setMenu(undefined);
    if (!settings.apiKey) {
      toast.error(t('AI sort needs a Gemini key.'));
      return;
    }
    if (!sortScope) return;
    const items = bookmarksInScope(index, sortScope.ids);
    const controller = new AbortController();
    sortAbort.current = controller;
    const signal = controller.signal;
    setBusy(true);
    setSorting(true);
    try {
      const moves = await sortBookmarks(
        { index, settings, signal },
        items,
        (done, total) => setSortProgress(t('Reviewed {0} of {1}', [done, total])),
        sortNote,
      );
      if (signal.aborted) return;
      setSortScope(undefined);
      if (!moves.length) toast(t('Already well organized'));
      else {
        setReview(moves);
        setReviewSelected(new Set(moves.map((m) => m.bookmarkId)));
      }
    } catch (e) {
      if (!signal.aborted) toast.error(errorOf(e));
    } finally {
      setBusy(false);
      setSorting(false);
    }
  };

  const dropInto = (e: React.DragEvent, row: TreeRow) => {
    const mode = drop?.id === row.id ? drop.mode : 'inside';
    setDrop(undefined);
    // In A–Z view a drop between rows has no meaning, and dropping onto a bookmark
    // would silently file it into the parent folder. Only folders accept drops there.
    if (!ordered && !(row.kind === 'folder' && mode === 'inside')) return;
    const parent = row.kind === 'folder' && mode === 'inside' ? row.id : row.parentId;
    if (!parent) return;
    const position =
      mode === 'inside' || !ordered ? undefined : row.index + (mode === 'after' ? 1 : 0);
    if (e.dataTransfer.types.includes(MIME)) {
      try {
        const ids = JSON.parse(e.dataTransfer.getData(MIME));
        if (Array.isArray(ids) && ids.every((id) => typeof id === 'string'))
          void perform(() => moveNodes(ids, parent, position), t('Moved'));
      } catch (error) {
        toast.error(errorOf(error));
      }
      return;
    }
    // A link dragged in from a page or the address bar becomes a bookmark here.
    const url = e.dataTransfer
      .getData('text/uri-list')
      .split('\n')
      .find((l) => l && !l.startsWith('#'));
    if (url && isBookmarkable(url)) {
      const title = e.dataTransfer.getData('text/plain').trim();
      void perform(async () => {
        const created = await createBookmark({
          parentId: parent,
          title: title && title !== url ? title : url,
          url,
          ...(position !== undefined ? { index: position } : {}),
        });
        return async () => {
          await browser.bookmarks.remove(created.id);
        };
      }, t('Bookmark saved'));
    }
  };

  const rowElement = (id: string) =>
    tree.current?.querySelector<HTMLElement>(`[data-bookmark-row="${CSS.escape(id)}"]`);
  const focusRow = (id: string | undefined) => {
    if (!id) return;
    setFocus(id);
    const element = rowElement(id);
    if (element) {
      pendingFocus.current = undefined;
      element.focus();
      return;
    }
    // Windowed out: scroll it in, then focus it once it renders.
    pendingFocus.current = id;
    setReveal({ id, token: String(performance.now()) });
  };
  useEffect(() => {
    const id = pendingFocus.current;
    const element = id && rowElement(id);
    if (!element) return;
    pendingFocus.current = undefined;
    element.focus();
    setReveal(undefined);
  });
  const onKey = (e: React.KeyboardEvent, row: TreeRow) => {
    const real = rows.filter((r) => r.kind !== 'empty');
    const at = real.findIndex((r) => r.id === row.id);
    const folder = row.kind === 'folder';
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      focusRow(
        real[Math.max(0, Math.min(real.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]?.id,
      );
    } else if (e.key === 'ArrowRight' && folder) {
      e.preventDefault();
      if (!expanded.has(row.id)) toggle(row.id, true);
      else focusRow(real[at + 1]?.parentId === row.id ? real[at + 1]!.id : undefined);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (folder && expanded.has(row.id)) toggle(row.id, false);
      else focusRow(row.parentId ?? undefined);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (row.url) void open(row.url, e.ctrlKey || e.metaKey ? 'background' : 'here');
      else {
        setLastFolder(row.id);
        toggle(row.id);
      }
    } else if (e.key === ' ' && isWritable(index, row.id)) {
      e.preventDefault();
      choose(row.id, e.shiftKey);
    } else if (e.key === 'Delete' && isWritable(index, row.id)) {
      e.preventDefault();
      setConfirmDelete(selected.has(row.id) ? selectedIds : [row.id]);
    } else if (e.key === 'F2' && isWritable(index, row.id)) {
      e.preventDefault();
      setEditor({ id: row.id, title: row.title, url: row.url, parentId: row.parentId! });
    } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault();
      setMenu({ id: row.id, element: e.currentTarget as HTMLElement });
    }
  };

  const menuRow = menu && rows.find((r) => r.id === menu.id);
  const menuIds =
    menuRow && selected.has(menuRow.id) && selectedIds.length > 1
      ? selectedIds
      : menuRow
        ? [menuRow.id]
        : [];
  const menuBookmarks = menuIds.filter((id) => index.bookmarkById.has(id)).length;
  const tabFocus = focus && rows.some((r) => r.id === focus) ? focus : rows[0]?.id;

  const renderRow = (row: TreeRow) => {
    if (row.kind === 'empty')
      return (
        <div
          className="relative flex min-h-7 flex-wrap items-center gap-x-1.5 gap-y-0.5 py-0.5 text-[11px] text-muted-foreground"
          style={{ paddingLeft: rowIndent(row.depth) + 20 }}
        >
          <TreeLines guide={guides.get(row.id)} long />
          <span className="italic">{t('Empty folder')}</span>
          {canAddInto(row.parentId!) && (
            <button
              type="button"
              className="menu-chip menu-chip-quiet max-w-full"
              onClick={() => void saveCurrentHere(row.parentId!)}
            >
              <BookmarkPlus />
              {t('Save current page here')}
            </button>
          )}
        </div>
      );
    const writable = isWritable(index, row.id);
    const folder = row.kind === 'folder';
    const isOpen = folder && (expanded.has(row.id) || !!query);
    const tab = row.url ? openTabs.get(row.url) : undefined;
    const here = !!row.url && current?.url === row.url;
    const over = drop?.id === row.id ? drop.mode : undefined;
    const checked = selected.has(row.id);
    return (
      <div
        role="treeitem"
        tabIndex={row.id === tabFocus ? 0 : -1}
        aria-level={row.depth + 1}
        aria-selected={checked}
        aria-expanded={folder ? isOpen : undefined}
        aria-label={row.title || row.url}
        data-bookmark-row={row.id}
        className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        onFocus={(e) => {
          if (e.target === e.currentTarget) setFocus(row.id);
        }}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget) onKey(e, row);
        }}
      >
        <div
          draggable={writable && !busy}
          onDragStart={(e) => {
            e.dataTransfer.setData(MIME, JSON.stringify(checked ? selectedIds : [row.id]));
            if (row.url) e.dataTransfer.setData('text/uri-list', row.url);
            e.dataTransfer.effectAllowed = 'copyMove';
          }}
          onDragEnd={() => setDrop(undefined)}
          onDragOver={(e) => {
            const ours = e.dataTransfer.types.includes(MIME);
            if (!ours && !e.dataTransfer.types.includes('text/uri-list')) return;
            if (!ordered && !folder) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = ours ? 'move' : 'copy';
            const rect = e.currentTarget.getBoundingClientRect();
            const y = (e.clientY - rect.top) / rect.height;
            const mode = !ordered
              ? 'inside'
              : folder && y > 0.25 && y < 0.75
                ? 'inside'
                : y < 0.5
                  ? 'before'
                  : 'after';
            if (over !== mode || drop?.id !== row.id) setDrop({ id: row.id, mode });
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
              setDrop((d) => (d?.id === row.id ? undefined : d));
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            dropInto(e, row);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setFocus(row.id);
            if (folder) setLastFolder(row.id);
            // Under the row, at the pointer: the row it belongs to stays readable.
            const box = e.currentTarget.getBoundingClientRect();
            setMenu({ id: row.id, x: e.clientX, y: box.bottom, element: e.currentTarget });
          }}
          onAuxClick={(e) => {
            if (e.button === 1 && row.url) {
              e.preventDefault();
              void open(row.url, 'background');
            }
          }}
          onClick={(e) => {
            if ((e.target as Element).closest('button:not([data-row-main]),input')) return;
            setFocus(row.id);
            if (selectionMode && writable) {
              choose(row.id, e.shiftKey);
              return;
            }
            // Outside selection mode Ctrl/Cmd keeps the browser habit of opening in the background.
            if ((e.ctrlKey || e.metaKey) && row.url) {
              void open(row.url, 'background');
              return;
            }
            if (row.url) void open(row.url).catch((error) => toast.error(errorOf(error)));
            else {
              setLastFolder(row.id);
              toggle(row.id);
            }
          }}
          className={cn(
            'tree-row group select-none',
            folder && isOpen && 'open-folder',
            (checked || menu?.id === row.id) && 'selected',
            here && 'active-tab',
            over === 'inside' && 'drop-in',
          )}
          style={{ paddingLeft: rowIndent(row.depth) }}
        >
          <TreeLines guide={guides.get(row.id)} long={!folder} />
          {over === 'before' && (
            <span className="pointer-events-none absolute -top-px right-0 left-0 z-20 h-0.5 rounded bg-primary" />
          )}
          {over === 'after' && (
            <span className="pointer-events-none absolute right-0 -bottom-px left-0 z-20 h-0.5 rounded bg-primary" />
          )}
          {(selectionMode || selected.size > 0) && writable && (
            <label className="-ml-0.5 flex h-7 w-5 shrink-0 items-center justify-center">
              <input
                type="checkbox"
                aria-label={t('Select {0}', [row.title])}
                checked={checked}
                onChange={() => choose(row.id)}
                className="select-check size-3.5"
                tabIndex={-1}
              />
            </label>
          )}
          {folder ? (
            <button
              type="button"
              tabIndex={-1}
              className="-ml-0.5 flex h-7 w-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:text-foreground"
              aria-label={isOpen ? t('Collapse folder') : t('Expand folder')}
              onClick={() => {
                setLastFolder(row.id);
                toggle(row.id);
              }}
            >
              <ChevronRight
                className={cn('size-3 transition-transform duration-150', isOpen && 'rotate-90')}
              />
            </button>
          ) : (
            <span aria-hidden="true" className="-ml-0.5 w-5 shrink-0" />
          )}
          <button
            type="button"
            data-row-main
            tabIndex={-1}
            title={row.url ?? index.folderById.get(row.id)?.path}
            className={cn(
              'row-title',
              folder
                ? 'font-medium text-foreground'
                : tab
                  ? 'text-foreground'
                  : 'text-foreground/85',
            )}
          >
            {folder ? (
              <span className="flex h-4 min-w-4 shrink-0 items-center justify-center">
                <FolderGlyph
                  color="var(--primary)"
                  count={query ? 0 : row.total}
                  title={row.total === 1 ? t('1 bookmark') : t('{0} bookmarks', [row.total])}
                />
              </span>
            ) : (
              <span
                className="relative mr-0.5 flex size-4 shrink-0 items-center justify-center"
                title={tab ? t('Open in a tab · click to switch') : undefined}
              >
                <Favicon url={row.url!} size={14} />
                {tab && (
                  <span className="absolute -right-0.5 bottom-0 size-1.5 rounded-full border border-background bg-primary" />
                )}
              </span>
            )}
            <span className="truncate">
              <Highlighted text={row.title || row.url || ''} query={query} />
            </span>
          </button>
          {!(selectionMode || selected.size > 0) && (
            <span
              data-row-actions
              className={cn(
                'row-actions flex shrink-0 items-center',
                menu?.id === row.id && 'row-actions-open',
              )}
            >
              {folder && canAddInto(row.id) && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  tabIndex={-1}
                  className="text-muted-foreground hover:text-primary"
                  aria-label={t('Save current page to {0}', [row.title])}
                  title={t('Save current page here')}
                  onClick={() => void saveCurrentHere(row.id)}
                >
                  <BookmarkPlus className="size-3.5" />
                </Button>
              )}
              {row.url && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  tabIndex={-1}
                  className="text-muted-foreground hover:text-primary"
                  aria-label={t('Open {0} in a new tab', [row.title])}
                  title={t('Open in a background tab')}
                  onClick={() => void open(row.url!, 'background')}
                >
                  <ArrowUpRight className="size-3.5" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-xs"
                tabIndex={-1}
                className="text-muted-foreground hover:text-foreground"
                aria-label={t('Menu for {0}', [row.title])}
                title={t('Menu for {0}', [row.title])}
                onClick={(e) =>
                  setMenu(
                    menu?.id === row.id
                      ? undefined
                      : {
                          id: row.id,
                          element: e.currentTarget.closest('.tree-row') as HTMLElement,
                        },
                  )
                }
              >
                <MoreHorizontal className="size-3.5" />
              </Button>
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && query) setQuery('');
      }}
    >
      <div className="flex shrink-0 items-center gap-0.5 px-2 pt-2 pb-1.5">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={t('Filter bookmarks')}
            placeholder={t('Filter bookmarks')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQuery('');
            }}
            className="h-7 pr-7 pl-7 text-xs"
          />
          {query && (
            <button
              type="button"
              aria-label={t('Clear filter')}
              title={t('Clear filter')}
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-1 grid size-5 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <IconButton
          label={t('New folder')}
          disabled={!preferred || busy}
          onClick={() => setEditor({ title: '', parentId: preferred! })}
        >
          <FolderPlus className="size-4" />
        </IconButton>
        <IconButton
          label={t('New bookmark')}
          disabled={!preferred || busy}
          onClick={() =>
            setEditor({
              title: current?.url && isBookmarkable(current.url) ? current.title || '' : '',
              url: current?.url && isBookmarkable(current.url) ? current.url : 'https://',
              parentId: preferred!,
            })
          }
        >
          <Plus className="size-4" />
        </IconButton>
        <Popover open={toolsOpen} onOpenChange={setToolsOpen}>
          <span ref={selectToggle} className="contents">
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                className={cn('text-muted-foreground', sorting && 'animate-pulse text-primary')}
                aria-label={t('More tools')}
                title={busy ? t('Working…') : t('More tools')}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </PopoverTrigger>
          </span>
          <PopoverContent align="end" collisionPadding={8} className="w-56 p-1">
            <MenuAction
              icon={<CheckSquare />}
              label={selectionMode ? t('Stop selecting') : t('Select bookmarks')}
              onClick={() => {
                setToolsOpen(false);
                setSelectionMode(!selectionMode);
                setSelected(new Set());
              }}
            />
            <MenuAction
              icon={<Sparkles />}
              label={t('AI sort')}
              disabled={busy || !index.bookmarks.length}
              onClick={() => {
                setToolsOpen(false);
                askSort();
              }}
            />
            <MenuAction
              icon={<Camera />}
              label={t('Page snapshots')}
              onClick={() => {
                setToolsOpen(false);
                setSnapshotPage(null);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      {query ? (
        <p className="flex shrink-0 items-center gap-2 px-2 pb-1.5 text-[11px] text-muted-foreground">
          <span>
            {rows.filter((r) => r.url).length === 1
              ? t('1 match')
              : t('{0} matches', [rows.filter((r) => r.url).length])}
          </span>
        </p>
      ) : null}
      {(selectionMode || selectedIds.length > 0) && (
        <div className="flex shrink-0 flex-wrap items-center gap-1 px-2 pb-1.5 text-[11px]">
          <span className="mr-auto text-xs text-muted-foreground">
            {t('{0} selected', [selectedIds.length])}
          </span>
          {selectionMode && (
            <Button
              ref={selectAllButton}
              size="xs"
              variant="ghost"
              onClick={() =>
                setSelected(
                  new Set(
                    rows
                      .filter((r) => r.kind !== 'empty' && isWritable(index, r.id))
                      .map((r) => r.id),
                  ),
                )
              }
            >
              {t('Select all')}
            </Button>
          )}
          {selectedIds.length > 0 && (
            <>
              <FolderPicker
                index={index}
                exclude={selectedIds.flatMap((id) => [...descendants(index, id)])}
                onSelect={(target) => {
                  if (target.type === 'existing')
                    void perform(
                      () => moveNodes(selectedIds, target.folderId),
                      t('Moved'),
                      selectedIds,
                    );
                }}
                trigger={
                  <Button size="xs" variant="ghost" disabled={busy}>
                    {t('Move')}
                  </Button>
                }
              />
              <Button
                size="xs"
                variant="ghost"
                className="text-destructive-text hover:text-destructive-text"
                disabled={busy}
                onClick={() => setConfirmDelete(selectedIds)}
              >
                {t('Delete')}
              </Button>
            </>
          )}
          {/* Always the way out: in select mode it ends the mode; for a ctrl-click selection it clears it. */}
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={selectionMode ? t('Stop selecting') : t('Clear selection')}
            title={selectionMode ? t('Stop selecting') : t('Clear selection')}
            onClick={() => {
              setSelectionMode(false);
              setSelected(new Set());
              // The bar goes away with its buttons: back to the Select toggle, or to the row a ctrl-click started from.
              if (selectionMode)
                requestAnimationFrame(() => selectToggle.current?.querySelector('button')?.focus());
              else focusRow(tabFocus);
            }}
          >
            <X />
          </Button>
        </div>
      )}
      <div
        ref={tree}
        data-bookmark-tree-scroll
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-2"
        role="tree"
        aria-label={t('Bookmarks tree')}
        aria-multiselectable
      >
        {!rows.length && (
          <p className="p-4 text-center text-xs text-muted-foreground">
            {query ? t('No bookmarks match “{0}”.', [query]) : t('No bookmarks found.')}
          </p>
        )}
        <WindowedList
          items={rows}
          itemKey={(row) => row.id}
          render={renderRow}
          threshold={BOOKMARK_WINDOW_THRESHOLD}
          scrollParent="[data-bookmark-tree-scroll]"
          focusKey={reveal?.id}
          focusToken={reveal?.token}
        />
      </div>

      <Popover
        open={!!menuRow}
        onOpenChange={(value) => {
          if (!value) setMenu(undefined);
        }}
      >
        <PopoverAnchor
          virtualRef={{
            current: {
              getBoundingClientRect: () =>
                menu?.x !== undefined
                  ? new DOMRect(menu.x, menu.y, 0, 0)
                  : (menu?.element.getBoundingClientRect() ?? new DOMRect()),
            },
          }}
        />
        {menuRow && (
          <PopoverContent
            ref={menuRef}
            align={menu?.x !== undefined ? 'start' : 'end'}
            sideOffset={3}
            collisionPadding={{ top: 8, right: 8, bottom: 12, left: 8 }}
            className="w-60 space-y-0.5 overflow-y-auto p-2"
            style={{ maxHeight: 'min(460px, var(--radix-popover-content-available-height))' }}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              menuRef.current?.querySelector<HTMLElement>('.menu-action:not([disabled])')?.focus();
            }}
            onKeyDown={(e) => {
              if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
              const items = [
                ...(menuRef.current?.querySelectorAll<HTMLElement>(
                  '.menu-action:not([disabled])',
                ) ?? []),
              ];
              if (!items.length) return;
              e.preventDefault();
              const at = items.indexOf(document.activeElement as HTMLElement);
              const next =
                e.key === 'Home'
                  ? items[0]
                  : e.key === 'End'
                    ? items[items.length - 1]
                    : e.key === 'ArrowDown'
                      ? items[(at + 1) % items.length]
                      : items[(at - 1 + items.length) % items.length];
              next?.focus();
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              focusRow(menuRow.id);
            }}
          >
            <div className="px-1.5 pt-0.5 pb-1.5">
              <p className="truncate text-xs font-medium">
                {menuIds.length > 1
                  ? t('{0} selected', [menuIds.length])
                  : menuRow.title || menuRow.url}
              </p>
              {menuIds.length === 1 && (
                <p className="truncate text-[11px] text-muted-foreground">
                  {menuRow.url ? readable(menuRow.url) : index.folderById.get(menuRow.id)?.path}
                </p>
              )}
            </div>
            {menuIds.length > 1 ? (
              <>
                {/* Only bookmarks open; a folders-only selection has nothing to open. */}
                {menuBookmarks > 0 ? (
                  <MenuAction
                    icon={<ExternalLink />}
                    label={
                      menuBookmarks === 1
                        ? t('Open 1 bookmark')
                        : t('Open {0} bookmarks', [menuBookmarks])
                    }
                    tone="primary"
                    onClick={() => {
                      setMenu(undefined);
                      for (const id of menuIds) {
                        const b = index.bookmarkById.get(id);
                        if (b) void browser.tabs.create({ url: b.url, active: false });
                      }
                      // They open in the background, so say that something happened.
                      toast.success(
                        menuBookmarks === 1
                          ? t('Opened 1 tab')
                          : t('Opened {0} tabs', [menuBookmarks]),
                      );
                    }}
                  />
                ) : null}
                <FolderPicker
                  index={index}
                  exclude={menuIds.flatMap((id) => [...descendants(index, id)])}
                  onSelect={(target) => {
                    if (target.type === 'existing')
                      void perform(() => moveNodes(menuIds, target.folderId), t('Moved'), menuIds);
                  }}
                  trigger={<MenuAction icon={<FolderInput />} label={t('Move to…')} />}
                />
                <MenuAction
                  icon={<Sparkles />}
                  label={t('AI sort selection')}
                  disabled={busy}
                  onClick={() => askSort()}
                />
                <MenuAction
                  icon={<Trash2 />}
                  label={t('Delete')}
                  tone="destructive"
                  onClick={() => {
                    setMenu(undefined);
                    setConfirmDelete(menuIds);
                  }}
                />
              </>
            ) : menuRow.url ? (
              <>
                <MenuAction
                  icon={<ExternalLink />}
                  label={openTabs.has(menuRow.url) ? t('Switch to tab') : t('Open')}
                  tone="primary"
                  onClick={() => {
                    setMenu(undefined);
                    void open(menuRow.url!);
                  }}
                />
                <MenuAction
                  icon={<ArrowUpRight />}
                  label={t('Open in a background tab')}
                  onClick={() => {
                    setMenu(undefined);
                    void open(menuRow.url!, 'background');
                  }}
                />
                <MenuAction
                  icon={<AppWindow />}
                  label={t('Open in new window')}
                  onClick={() => {
                    setMenu(undefined);
                    void open(menuRow.url!, 'window');
                  }}
                />
                <MenuAction
                  icon={<ClipboardCopy />}
                  label={t('Copy link')}
                  onClick={() => {
                    setMenu(undefined);
                    void navigator.clipboard
                      .writeText(menuRow.url!)
                      .then(() => toast(t('Link copied')))
                      .catch((e) => toast.error(errorOf(e)));
                  }}
                />
              </>
            ) : (
              <>
                {index.bookmarks.some((b) => b.parentId === menuRow.id) && (
                  <MenuAction
                    icon={<ExternalLink />}
                    label={t('Open all')}
                    tone="primary"
                    onClick={() => {
                      setMenu(undefined);
                      void openAll(menuRow.id);
                    }}
                  />
                )}
                {canAddInto(menuRow.id) ? (
                  <>
                    <MenuAction
                      icon={<BookmarkPlus />}
                      label={t('Save current page here')}
                      onClick={() => void saveCurrentHere(menuRow.id)}
                    />
                    <MenuAction
                      icon={<Plus />}
                      label={t('New bookmark here')}
                      onClick={() => {
                        setMenu(undefined);
                        setEditor({ title: '', url: 'https://', parentId: menuRow.id });
                      }}
                    />
                    <MenuAction
                      icon={<FolderPlus />}
                      label={t('New folder here')}
                      onClick={() => {
                        setMenu(undefined);
                        setEditor({ title: '', parentId: menuRow.id });
                      }}
                    />
                    <MenuAction
                      icon={<ArrowDownAZ />}
                      label={t('Sort A–Z (folders first)')}
                      onClick={() => void perform(() => sortFolder(menuRow.id), t('Folder sorted'))}
                    />
                    <MenuAction
                      icon={<Sparkles />}
                      label={t('AI sort this folder')}
                      disabled={busy}
                      onClick={() => askSort(menuRow.id)}
                    />
                  </>
                ) : null}
              </>
            )}
            {menuIds.length === 1 && menuRow.url && (
              <div className="mt-1 space-y-0.5 border-t border-border/60 pt-1">
                {/^https?:\/\//i.test(menuRow.url) && (
                  <MenuAction
                    icon={<Camera />}
                    label={t('Page snapshots')}
                    onClick={() => {
                      setSnapshotPage({
                        id: menuRow.id,
                        title: menuRow.title,
                        url: menuRow.url!,
                      });
                      setMenu(undefined);
                    }}
                  />
                )}
                {isWritable(index, menuRow.id) && (
                  <MenuAction
                    icon={<Sparkles />}
                    label={t('AI sort this bookmark')}
                    disabled={busy}
                    onClick={() => askSort(menuRow.id)}
                  />
                )}
              </div>
            )}
            {menuIds.length === 1 && !menuRow.url && (
              <div className="mt-1 space-y-0.5 border-t border-border/60 pt-1">
                <MenuAction
                  icon={<ChevronsDownUp />}
                  label={t('Collapse all folders')}
                  onClick={() => {
                    setMenu(undefined);
                    setQuery('');
                    setExpanded(new Set());
                  }}
                />
                <MenuAction
                  icon={<ChevronsUpDown />}
                  label={t('Expand all folders')}
                  onClick={() => {
                    setMenu(undefined);
                    setQuery('');
                    setExpanded(new Set(index.folders.map((folder) => folder.id)));
                  }}
                />
              </div>
            )}
            {menuIds.length === 1 && isWritable(index, menuRow.id) && (
              <div className="mt-1 space-y-0.5 border-t border-border/60 pt-1">
                <MenuAction
                  icon={<Pencil />}
                  label={menuRow.url ? t('Edit') : t('Rename')}
                  onClick={() => {
                    setMenu(undefined);
                    setEditor({
                      id: menuRow.id,
                      title: menuRow.title,
                      url: menuRow.url,
                      parentId: menuRow.parentId!,
                    });
                  }}
                />
                <FolderPicker
                  index={index}
                  exclude={[...descendants(index, menuRow.id)]}
                  onSelect={(target) => {
                    if (target.type === 'existing')
                      void perform(() => moveNodes([menuRow.id], target.folderId), t('Moved'));
                  }}
                  trigger={<MenuAction icon={<FolderInput />} label={t('Move to…')} />}
                />
                <MenuAction
                  icon={<Trash2 />}
                  label={t('Delete')}
                  tone="destructive"
                  onClick={() => {
                    setMenu(undefined);
                    setConfirmDelete([menuRow.id]);
                  }}
                />
              </div>
            )}
          </PopoverContent>
        )}
      </Popover>

      {snapshotPage !== undefined && (
        <Snapshots page={snapshotPage} onClose={() => setSnapshotPage(undefined)} />
      )}
      <Sheet
        open={!!sortScope}
        onOpenChange={(open) => {
          if (!open) {
            sortAbort.current?.abort();
            setSortScope(undefined);
          }
        }}
        title={t('AI sort')}
        description={sortScope?.title}
      >
        <form
          className="flex flex-col gap-4 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void runSort();
          }}
        >
          {!settings.apiKey ? (
            // Same key prompt as Save page: the button sits in the callout, primary because AI sort needs it.
            <Callout
              icon={<KeyRound />}
              actionBelow
              action={
                onOpenSettings ? (
                  <SheetButton
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      sortAbort.current?.abort();
                      setSortScope(undefined);
                      onOpenSettings();
                    }}
                  >
                    {t('Add Gemini key')}
                  </SheetButton>
                ) : undefined
              }
            >
              {t('AI sort needs a Gemini key. Titles and links are sent to Gemini.')}
            </Callout>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                {/* A single bookmark is already named in the sheet header, so only the promise is left. */}
                {sortScope?.ids?.length === 1 && index.bookmarkById.has(sortScope.ids[0]!)
                  ? t('You review the move before it is applied.')
                  : bookmarksInScope(index, sortScope?.ids).length === 1
                    ? t(
                        '1 bookmark, including subfolders. You review the move before it is applied.',
                      )
                    : t(
                        '{0} bookmarks, including subfolders. You review every move before it is applied.',
                        [bookmarksInScope(index, sortScope?.ids).length],
                      )}
              </p>
              <label className="flex flex-col gap-2 text-xs">
                {t('What do you want to achieve? (optional)')}
                <Textarea
                  value={sortNote}
                  disabled={busy}
                  maxLength={2000}
                  onChange={(e) => setSortNote(e.target.value)}
                  placeholder={t(
                    'For example: group tutorials by topic and separate work from personal reading.',
                  )}
                />
              </label>
              <p className="text-xs text-muted-foreground">
                {t(
                  'AI can suggest existing or new folders across your library. Titles, links and your note are sent to Gemini.',
                )}
              </p>
              <p
                role="status"
                className={cn('text-xs text-muted-foreground', !sortProgress && 'sr-only')}
              >
                {sortProgress}
              </p>
              <div className="flex gap-2">
                <SheetButton
                  type="submit"
                  variant="primary"
                  loading={busy}
                  disabled={!settings.apiKey || !bookmarksInScope(index, sortScope?.ids).length}
                  className="flex-1"
                >
                  {t('Suggest organization')}
                </SheetButton>
                {busy && (
                  <SheetButton onClick={() => sortAbort.current?.abort()}>{t('Stop')}</SheetButton>
                )}
              </div>
            </>
          )}
        </form>
      </Sheet>
      <Sheet
        open={!!editor}
        onOpenChange={(value) => {
          if (!value) setEditor(undefined);
        }}
        title={
          editor?.id
            ? editor.url !== undefined
              ? t('Edit bookmark')
              : t('Rename folder')
            : editor?.url !== undefined
              ? t('New bookmark')
              : t('New folder')
        }
      >
        {editor && (
          <form
            className="space-y-3 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!editorReady) return;
              void perform(
                () => saveNode(editor),
                editor.id
                  ? t('Saved')
                  : editor.url !== undefined
                    ? t('Bookmark saved')
                    : t('Folder created'),
              );
            }}
          >
            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-foreground">{t('Name')}</span>
              <FieldInput
                autoFocus
                value={editor.title}
                onChange={(e) => changeEditor({ ...editor, title: e.target.value })}
                required
                maxLength={500}
              />
            </label>
            {editor.url !== undefined && (
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-foreground">{t('URL')}</span>
                <FieldInput
                  value={editor.url}
                  onChange={(e) => changeEditor({ ...editor, url: e.target.value })}
                  required
                />
              </label>
            )}
            <div role="group" aria-labelledby={folderLabel} className="space-y-1.5 text-xs">
              <span id={folderLabel} className="font-medium text-foreground">
                {t('Folder')}
              </span>
              <FolderPicker
                index={index}
                value={editor.parentId}
                exclude={editor.id ? [...descendants(index, editor.id)] : []}
                onSelect={(target) => {
                  if (target.type === 'existing')
                    changeEditor({ ...editor, parentId: target.folderId });
                }}
              />
            </div>
            <SheetButton
              type="submit"
              variant="primary"
              loading={busy}
              disabled={!editorReady}
              className="w-full"
            >
              {t('Save')}
            </SheetButton>
          </form>
        )}
      </Sheet>
      <ConfirmDialog
        open={!!confirmDelete}
        onOpenChange={(value) => {
          if (!value) setConfirmDelete(undefined);
        }}
        title={deleteTitle(confirmDelete ?? [])}
        description={deleteDescription(confirmDelete ?? [])}
        destructive
        confirmLabel={t('Delete')}
        onConfirm={() => {
          const ids = confirmDelete ?? [];
          setConfirmDelete(undefined);
          void perform(() => deleteNodes(ids), t('Deleted'), ids);
        }}
      />
      <Sheet
        open={review !== null}
        onOpenChange={(value) => {
          if (!value) setReview(null);
        }}
        title={t('Review AI moves')}
        description={t('Choose which suggestions to apply. You can change any destination.')}
        footer={
          <SheetButton
            variant="primary"
            loading={busy}
            disabled={!reviewSelected.size}
            onClick={async () => {
              setBusy(true);
              try {
                await moveWithUndo(
                  (review ?? []).filter((m) => reviewSelected.has(m.bookmarkId)),
                  index,
                  settings,
                );
                setReview(null);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('Apply selected moves')}
          </SheetButton>
        }
      >
        {review && (
          <ProposalReview
            moves={review}
            index={index}
            settings={settings}
            selected={reviewSelected}
            onSelectedChange={setReviewSelected}
            onRetarget={(id, target) =>
              setReview(
                (moves) => moves?.map((m) => (m.bookmarkId === id ? { ...m, target } : m)) ?? null,
              )
            }
          />
        )}
      </Sheet>
      {openMany.dialog}
    </div>
  );
}
