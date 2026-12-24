import { useRef, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import type { PanelState, TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { containerItems, SearchSelect } from './SearchSelect';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';

export type ItemForm = {
  kind: 'workspace' | 'folder' | 'tab' | 'edit';
  parentId?: string;
  id?: string;
  title: string;
  url: string;
};

/** Create a workspace, folder or saved link, or rename an item. */
export function ItemFormDialog({
  form,
  onChange,
  state,
  defaultParentId,
  busy,
  run,
  error,
}: {
  form?: ItemForm;
  onChange: (form?: ItemForm) => void;
  state: PanelState;
  /** Container used when the form has no explicit parent. */
  defaultParentId: string;
  busy: boolean;
  run: (command: Command) => Promise<boolean>;
  error: ReactNode;
}) {
  return (
    <Dialog
      open={!!form}
      onOpenChange={(open) => {
        if (!open) onChange(undefined);
      }}
    >
      <DialogContent className="compact-dialog">
        <DialogHeader className="gap-1 text-left">
          <DialogTitle className="text-sm">
            {form?.kind === 'edit'
              ? t('Rename')
              : form?.kind === 'tab'
                ? t('New saved link')
                : form?.kind === 'folder'
                  ? t('New folder')
                  : t('New workspace')}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {form?.kind === 'workspace'
              ? t('A separate space for your next project.')
              : t('Keep your tree organized, one item at a time.')}
          </DialogDescription>
        </DialogHeader>
        {form && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await run(
                form.kind === 'edit'
                  ? { type: 'edit', id: form.id!, title: form.title }
                  : {
                      type: 'create',
                      kind: form.kind,
                      parentId: form.parentId,
                      title: form.title,
                      url: form.url,
                    },
              );
              if (ok) onChange(undefined);
            }}
          >
            <label className="dialog-label">
              {t('Name')}
              <Input
                autoFocus
                required
                maxLength={500}
                className="dialog-input"
                value={form.title}
                onChange={(e) => onChange({ ...form, title: e.target.value })}
              />
            </label>
            {(form.kind === 'folder' || form.kind === 'tab') && (
              <label className="dialog-label">
                {t('Create in')}
                <SearchSelect
                  label={t('Create in')}
                  value={form.parentId ?? defaultParentId}
                  onChange={(parentId) => onChange({ ...form, parentId })}
                  className="w-full"
                  items={containerItems(
                    state,
                    state.nodes.filter((n) => n.type !== 'tab'),
                  )}
                />
                {form.kind === 'folder' &&
                  state.nodes.some(
                    (n) =>
                      n.type === 'folder' &&
                      n.parentId === form.parentId &&
                      n.title.trim().toLowerCase() === form.title.trim().toLowerCase(),
                  ) && (
                    <p role="status" className="text-warning-text">
                      {t('A folder with this name already exists here.')}
                    </p>
                  )}
              </label>
            )}
            {form.kind === 'tab' && (
              <label className="dialog-label">
                {t('URL')}
                <Input
                  required
                  type="url"
                  placeholder="https://"
                  className="dialog-input"
                  value={form.url}
                  onChange={(e) => onChange({ ...form, url: e.target.value })}
                />
              </label>
            )}
            {error}
            <div className="flex justify-end gap-1.5 pt-1">
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="h-7 px-2"
                onClick={() => onChange(undefined)}
              >
                {t('Cancel')}
              </Button>
              <Button
                size="xs"
                className="h-7 px-3"
                disabled={busy || !form.title.trim() || (form.kind === 'tab' && !form.url.trim())}
              >
                {form.kind === 'edit' ? t('Save') : t('Create')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Confirm deleting one container or the selected folders; their contents are kept. */
export function DeleteContainersDialog({
  open,
  folders: many,
  hasContents: contents,
  target: current,
  main,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  /** Deleting the multi-selected folders rather than one container. */
  folders: boolean;
  hasContents: boolean;
  /** The one folder or workspace being deleted. */
  target?: TreeNode;
  /** The main workspace's name, where contents without a parent go. */
  main: string;
  busy: boolean;
  error: ReactNode;
  onCancel: () => void;
  /** `withContents` also closes the open tabs inside and removes links, folders and rules. */
  onConfirm: (withContents: boolean) => Promise<void>;
}) {
  // Kept while the dialog fades out, when the panel has already forgotten what it was about.
  const shown = useRef({ target: current, hasContents: contents, folders: many });
  if (open) shown.current = { target: current, hasContents: contents, folders: many };
  const { target, hasContents, folders } = shown.current;
  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent className="compact-dialog">
        <DialogHeader className="text-left">
          <DialogTitle className="text-sm">
            {folders ? t('Delete selected folders?') : t('Delete “{0}”?', [target?.title ?? ''])}
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            {folders
              ? t(
                  'Tabs, links and unselected folders move one level up or to {0}. Open tabs stay open. Routing rules of deleted folders are removed. You can undo this.',
                  [main],
                )
              : hasContents
                ? target?.type === 'workspace'
                  ? t('Its folders and tabs move to {0}. Open tabs and saved links are kept.', [
                      main,
                    ])
                  : t('Its folders and tabs move one level up. Open tabs and saved links are kept.')
                : t('There is nothing inside.')}
            {(folders || hasContents) && (
              <>
                {' '}
                {t(
                  'Delete with contents also closes the open tabs inside and removes saved links, nested folders and rules. Undo restores the tree, but closed Chrome tabs stay closed.',
                )}
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        {error}
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button size="xs" variant="outline" onClick={onCancel}>
            {t('Cancel')}
          </Button>
          {(folders || hasContents) && (
            <Button
              size="xs"
              variant="destructive"
              disabled={busy}
              onClick={() => void onConfirm(true)}
            >
              {t('Delete with contents')}
            </Button>
          )}
          <Button size="xs" disabled={busy} onClick={() => void onConfirm(false)}>
            {folders || hasContents ? t('Delete & keep contents') : t('Delete')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
