import { type ReactNode } from 'react';
import { AppWindow, Archive, FolderPlus, Moon, Pin, X } from 'lucide-react';
import { t } from '../lib/i18n';
import {
  COLOR_HEX as colors,
  INBOX,
  reopenable,
  subtree,
  type Color,
  type PanelState,
  type TreeNode,
} from '../core/model';
import type { Command } from '../core/engine';
import { temporaryHome } from '../core/home';
import { CompactSelect, containerLabel } from './CompactControls';
import { ItemExtras } from './ItemExtras';
import { PinTileSettings } from './PinGrid';
import { ProjectTime } from './ProjectFocus';
import { FolderStatusPicker } from './StatusSettings';
import { Button } from './ui/button';
import { Separator } from './ui/separator';
import { Switch } from './ui/switch';

/** The item menu (right-click or Shift+F10) for a tab, folder or workspace. */
export function ItemDetails({
  node: n,
  state,
  busy,
  run,
  pinTile,
  error,
  onClose,
  onManageStatuses,
  onMoveBack,
  onRename,
  onNewFolder,
  onDelete,
}: {
  node: TreeNode;
  state: PanelState;
  busy: boolean;
  run: (command: Command) => Promise<boolean>;
  /** The node is a tile in the pinned grid. */
  pinTile: boolean;
  error: ReactNode;
  onClose: () => void;
  onManageStatuses: () => void;
  /** Present when the tab lives outside the main window. */
  onMoveBack?: () => void;
  onRename: () => void;
  onNewFolder: () => void;
  onDelete: () => void;
}) {
  const live = state.bindings.find((b) => b.nodeId === n.id);
  const excluded = new Set(subtree(state, n.id).map((a) => a.id));
  const awake = state.bindings.filter(
    (b) => excluded.has(b.nodeId) && !b.discarded && !b.active && !b.audible,
  ).length;
  const sleep =
    awake > 0 ? (
      <Button
        size="xs"
        variant="outline"
        disabled={busy}
        title={t(
          'Chrome unloads the page to free memory. The tab stays open and reloads when you switch to it.',
        )}
        onClick={async () => {
          if (await run({ type: 'sleep', id: n.id })) onClose();
        }}
      >
        <Moon className="size-3" />
        {n.type === 'tab' ? t('Sleep') : t('Sleep all tabs ({0})', [awake])}
      </Button>
    ) : null;
  // The tabs Open in new window takes along, as the background chooses them.
  const windowTabs =
    n.type === 'folder'
      ? subtree(state, n.id).filter((a) => {
          const b = state.bindings.find((b) => b.nodeId === a.id);
          const url = a.home?.url ?? a.url ?? '';
          return (
            a.type === 'tab' &&
            !a.pending &&
            !(b?.pinned ?? a.home?.pinned) &&
            (!!b || (reopenable(url) && (!temporaryHome(url) || !!a.home?.allowTemporary)))
          );
        }).length
      : 0;
  return (
    <section aria-label={t('Selected item')} className="space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-xs font-semibold">{n.title}</h2>
          <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
            {n.type === 'tab'
              ? n.url
              : n.type === 'workspace'
                ? t('Workspace · all windows')
                : t('Folder settings')}
          </p>
        </div>
        <Button
          size="icon-xs"
          variant="ghost"
          className="size-4 text-muted-foreground"
          aria-label={t('Close item details')}
          onClick={() => onClose()}
        >
          <X className="size-3" />
        </Button>
      </div>
      {n.type !== 'tab' && (
        <FolderStatusPicker node={n} state={state} run={run} onManage={onManageStatuses} />
      )}
      <div className="flex flex-wrap gap-1">
        {n.type === 'tab' ? (
          <>
            <Button
              size="xs"
              variant="secondary"
              disabled={busy}
              onClick={() => void run({ type: 'open', id: n.id })}
            >
              {live ? t('Switch to tab ↗') : t('Open link ↗')}
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run({ type: 'pin', id: n.id, pinned: !(live?.pinned ?? n.home?.pinned) })
              }
            >
              <Pin className="size-3" />
              {(live?.pinned ?? n.home?.pinned) ? t('Unpin') : t('Pin')}
            </Button>
            {onMoveBack && (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  onClose();
                  onMoveBack();
                }}
              >
                <AppWindow className="size-3" />
                {t('Move back to main window')}
              </Button>
            )}
            {sleep}
            {live ? (
              <>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void run({ type: 'saveClose', id: n.id })}
                >
                  {t('Save & close')}
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void run({ type: 'close', id: n.id })}
                >
                  {t('Close')}
                </Button>
              </>
            ) : (
              <Button
                size="xs"
                variant="ghost"
                disabled={busy}
                onClick={() => void run({ type: n.home ? 'forgetPlace' : 'remove', id: n.id })}
              >
                {t('Remove')}
              </Button>
            )}
          </>
        ) : (
          <>
            <Button size="xs" variant="outline" onClick={onRename}>
              {t('Rename')}
            </Button>
            <Button size="xs" variant="ghost" onClick={onNewFolder}>
              <FolderPlus />
              {t('Folder')}
            </Button>
            {sleep}
            {windowTabs > 0 && (
              <Button
                size="xs"
                variant="ghost"
                disabled={busy}
                title={t('Open tabs move into a new window; saved links open there.')}
                onClick={async () => {
                  if (await run({ type: 'openWindow', id: n.id })) onClose();
                }}
              >
                <AppWindow className="size-3" />
                {t('Open in new window ({0})', [windowTabs])}
              </Button>
            )}
            {n.type === 'folder' && (
              <Button
                size="xs"
                variant="ghost"
                disabled={busy}
                onClick={async () => {
                  if (await run({ type: 'edit', id: n.id, archived: !n.archived })) onClose();
                }}
              >
                <Archive className="size-3" />
                {n.archived ? t('Restore folder') : t('Archive folder')}
              </Button>
            )}
            {n.id !== INBOX && (
              <Button
                size="xs"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                disabled={busy}
                onClick={onDelete}
              >
                {t('Delete')}
              </Button>
            )}
          </>
        )}
      </div>
      <Separator />
      {n.type !== 'workspace' && (
        <div className="flex items-center justify-between gap-2">
          <span className="shrink-0 text-[11px] text-muted-foreground">{t('Move to')}</span>
          <CompactSelect
            label={t('Move selected item to')}
            value={n.parentId ?? INBOX}
            className="max-w-40"
            disabled={busy}
            onChange={(parentId) => void run({ type: 'move', id: n.id, parentId })}
            items={state.nodes
              .filter((a) => a.type !== 'tab' && !excluded.has(a.id))
              .map((a) => ({ id: a.id, label: containerLabel(state, a) }))}
          />
        </div>
      )}
      {n.type === 'folder' && (
        <>
          <ProjectTime state={state} folderId={n.id} />
          <div className="flex items-center justify-between">
            <label htmlFor={`native-${n.id}`} className="text-[11px]">
              {t('Chrome groups')}
            </label>
            <Switch
              id={`native-${n.id}`}
              size="sm"
              disabled={busy}
              checked={n.nativeEnabled}
              onCheckedChange={(enabled) => void run({ type: 'native', id: n.id, enabled })}
            />
          </div>
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            {t('Direct live tabs. One group per window.')}
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">{t('Color')}</span>
            <CompactSelect
              label={t('Folder color')}
              value={n.color}
              disabled={busy}
              onChange={(color) => void run({ type: 'edit', id: n.id, color: color as Color })}
              items={Object.keys(colors).map((color) => ({ id: color, label: t(color) }))}
            />
          </div>
        </>
      )}
      {n.type === 'workspace' && (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">{t('On close')}</span>
            <CompactSelect
              label={t('When a tab closes')}
              value={n.closePolicy}
              disabled={busy}
              onChange={(closePolicy) =>
                void run({
                  type: 'edit',
                  id: n.id,
                  closePolicy: closePolicy as 'ask' | 'save' | 'remove',
                })
              }
              items={[
                { id: 'ask', label: t('Ask every time') },
                { id: 'save', label: t('Save link') },
                { id: 'remove', label: t('Remove entry') },
              ]}
            />
          </div>
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            {t('Ask keeps closed links in Pending until you decide.')}
          </p>
        </>
      )}
      {pinTile && <PinTileSettings node={n} state={state} run={run} />}
      <ItemExtras key={n.id} node={n} state={state} run={run} />
      {error}
    </section>
  );
}
