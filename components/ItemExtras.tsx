import { t, errorText, readLanguage } from '../lib/i18n';
import { HomeEditor } from './HomeEditor';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Home, BookmarkCheck, RotateCcw, X, Upload } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { uid, type PanelState, type State, type TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { normalizePattern, previewRules, routingFingerprint } from '../core/rules';
import { suggestRules } from '../core/rule-suggestions';
import type { FolderRule } from '../core/model';

type Run = (c: Command) => Promise<boolean>;
const editor = (n: TreeNode, run: Run) => (value: Partial<Extract<Command, { type: 'edit' }>>) =>
  void run({ type: 'edit', id: n.id, ...value });

/** Emoji or uploaded image shown instead of the favicon or folder icon. */
export function IconFields({ node: n, run }: { node: TreeNode; run: Run }) {
  const [error, setError] = useState('');
  const upload = useRef<HTMLInputElement>(null);
  const edit = editor(n, run);
  return (
    <>
      <div className="space-y-1">
        <label htmlFor={`icon-${n.id}`} className="menu-label block">
          {t('Icon or emoji')}
        </label>
        <div className="flex items-center gap-1 rounded-md border border-input bg-input/30 px-1 focus-within:ring-1 focus-within:ring-ring">
          {n.icon?.startsWith('data:') && (
            <img src={n.icon} alt="" className="size-5 shrink-0 object-contain" />
          )}
          <Input
            id={`icon-${n.id}`}
            aria-label={t('Custom icon')}
            key={`icon-${n.id}-${n.icon ?? ''}`}
            defaultValue={n.icon?.startsWith('data:') ? '' : (n.icon ?? '')}
            maxLength={16}
            className="menu-input min-w-0 flex-1 border-0 bg-transparent shadow-none focus-visible:ring-0"
            placeholder={n.icon?.startsWith('data:') ? '' : n.type === 'tab' ? '⭐' : '📁'}
            onBlur={(e) => {
              if (e.target.value || !n.icon?.startsWith('data:')) edit({ icon: e.target.value });
            }}
          />
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label={t('Upload icon')}
            title={t('Upload icon')}
            onClick={() => upload.current?.click()}
          >
            <Upload className="size-3.5" />
          </Button>
          {n.icon && (
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label={t('Reset icon')}
              title={t('Reset icon')}
              onClick={() => edit({ icon: '' })}
            >
              <RotateCcw className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
      <input
        ref={upload}
        aria-label={t('Upload custom icon')}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            if (file.size > 5 * 1024 * 1024) throw Error('Choose an image smaller than 5 MB.');
            const image = await createImageBitmap(file);
            const canvas = document.createElement('canvas');
            canvas.width = 64;
            canvas.height = 64;
            const ctx = canvas.getContext('2d')!;
            const scale = Math.min(64 / image.width, 64 / image.height);
            ctx.drawImage(
              image,
              (64 - image.width * scale) / 2,
              (64 - image.height * scale) / 2,
              image.width * scale,
              image.height * scale,
            );
            image.close();
            edit({ icon: canvas.toDataURL('image/png') });
            setError('');
          } catch (err) {
            setError(String(err));
          }
        }}
      />
      {error && (
        <p role="alert" className="text-[11px] text-destructive">
          {errorText(error)}
        </p>
      )}
    </>
  );
}

export function TabName({ node: n, run }: { node: TreeNode; run: Run }) {
  const edit = editor(n, run);
  return (
    <label className="menu-label block">
      {t('Custom name')}
      <Input
        key={n.id}
        defaultValue={n.customTitle ?? n.title}
        className="menu-input mt-1"
        maxLength={500}
        onBlur={(e) => {
          const value = e.target.value.trim();
          if (!value) {
            e.target.value = n.customTitle ?? n.title;
            return;
          }
          if (value !== n.title) edit({ title: e.target.value });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </label>
  );
}

/** Where the tab is compared with its saved home, for the section header. */
export function homeState(n: TreeNode, state: State) {
  if (!n.home) return t('Not saved');
  if (!state.bindings.some((b) => b.nodeId === n.id)) return t('Saved');
  return n.url !== n.home.url ? t('Away from saved address') : t('At saved address');
}

export function HomeFields({ node: n, run }: { node: TreeNode; run: Run }) {
  return (
    <>
      <p className="menu-note">
        {n.home ? (
          <span className="break-all">{n.home.url}</span>
        ) : (
          t(
            'A saved address survives closing this tab or its Chrome group, and the tab can return to it.',
          )
        )}
      </p>
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          className="menu-chip"
          onClick={() => void run({ type: 'savePlace', id: n.id })}
        >
          <BookmarkCheck />
          {n.home ? t('Update address') : t('Save address')}
        </button>
        {n.home && (
          <button
            type="button"
            className="menu-chip"
            onClick={() => void run({ type: 'returnHome', id: n.id })}
          >
            <Home />
            {t('Go to saved address')}
          </button>
        )}
        {n.home && (
          <button
            type="button"
            className="menu-chip menu-chip-destructive"
            onClick={() => void run({ type: 'forgetPlace', id: n.id })}
          >
            {t('Forget saved address')}
          </button>
        )}
      </div>
      <HomeEditor key={`${n.id}:${n.home?.at}`} node={n} run={run} />
    </>
  );
}

export function NotesField({ node: n, run }: { node: TreeNode; run: Run }) {
  const edit = editor(n, run);
  return (
    <textarea
      aria-label={t('Notes')}
      key={`notes-${n.id}`}
      defaultValue={n.notes ?? ''}
      maxLength={10000}
      onBlur={(e) => {
        if (e.target.value !== (n.notes ?? '')) edit({ notes: e.target.value });
      }}
      className="menu-textarea"
    />
  );
}

export function RoutingRules({ node: n, state, run }: { node: TreeNode; state: State; run: Run }) {
  const [pattern, setPattern] = useState('');
  const [kind, setKind] = useState<'domain' | 'url'>('domain');
  const [error, setError] = useState('');
  const currentRouting = useMemo(() => routingFingerprint(state), [state]);
  const suggestions = useMemo(() => suggestRules(state, n.id), [state, n.id]);
  const [preview, setPreview] = useState<{
    rule?: FolderRule;
    fingerprint: string;
    rows: ReturnType<typeof previewRules>;
  }>();
  const review = (rule?: FolderRule) => {
    try {
      const draft = rule
        ? { ...rule, pattern: normalizePattern(rule.kind, rule.pattern) }
        : undefined;
      setPreview({
        rule: draft,
        fingerprint: currentRouting,
        rows: previewRules(state, draft),
      });
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <>
      <p className="menu-note">
        {t(
          'New tabs and changed URLs, across windows. Saved homes and manually moved tabs stay put.',
        )}
      </p>
      {suggestions.length > 0 && (
        <section aria-label={t('Suggested rules')} className="menu-card">
          <p className="font-medium">{t('Suggested rules')}</p>
          <p className="menu-note">
            {t('Shared by tabs in this folder and by no tab elsewhere. Adding opens a preview.')}
          </p>
          {suggestions.map((x) => (
            <div key={`${x.kind}:${x.pattern}`} className="flex min-h-7 items-center gap-1">
              <span className="min-w-0 flex-1 truncate" title={x.pattern}>
                {t(x.kind === 'domain' ? 'Domain' : 'URL contains')}: {x.pattern}
                <span className="text-muted-foreground"> · {t('{0} tabs', [x.covers])}</span>
              </span>
              <Button
                size="xs"
                variant="outline"
                onClick={() =>
                  review({
                    id: uid(),
                    folderId: n.id,
                    kind: x.kind,
                    pattern: x.pattern,
                    enabled: true,
                    priority: 0,
                  })
                }
              >
                {t('Add')}
              </Button>
            </div>
          ))}
        </section>
      )}
      {(state.rules ?? [])
        .filter((r) => r.folderId === n.id)
        .map((r) => (
          <div key={r.id} className="flex min-h-7 items-center gap-2">
            <Switch
              aria-label={t('Enable {0}', [r.pattern])}
              size="sm"
              checked={r.enabled}
              onCheckedChange={(v) =>
                v
                  ? review({ ...r, enabled: true })
                  : void run({ type: 'ruleUpsert', rule: { ...r, enabled: false } })
              }
            />
            <span
              className={`min-w-0 flex-1 truncate ${r.enabled ? '' : 'text-muted-foreground'}`}
              title={r.pattern}
            >
              {t(r.kind === 'domain' ? 'Domain' : 'URL contains')}: {r.pattern}
            </span>
            <Button
              size="icon-xs"
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              aria-label={t('Delete rule {0}', [r.pattern])}
              onClick={() => void run({ type: 'ruleDelete', id: r.id })}
            >
              <X className="size-3.5" />
            </Button>
          </div>
        ))}
      <form
        className="space-y-1"
        onSubmit={async (e) => {
          e.preventDefault();
          review({ id: uid(), folderId: n.id, kind, pattern, enabled: true, priority: 0 });
        }}
      >
        <select
          aria-label={t('Rule match type')}
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
          className="menu-select"
        >
          <option value="domain">{t('Domain + subdomains')}</option>
          <option value="url">{t('URL contains')}</option>
        </select>
        <Input
          aria-label={t('Routing pattern')}
          className="menu-input"
          placeholder={kind === 'domain' ? 'youtube.com' : '/projects/client-a/'}
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          required
        />
        <div className="flex gap-1">
          <Button size="xs" variant="outline">
            {t('Add rule')}
          </Button>
          <Button type="button" size="xs" variant="ghost" onClick={() => review()}>
            <RotateCcw className="size-3" />
            {t('Apply rules now')}
          </Button>
        </div>
      </form>
      {preview && (
        <section aria-label={t('Routing preview')} className="menu-card">
          <h4 className="font-medium">{t('Routing preview')}</h4>
          <p className="tabular-nums">
            {t('{0} moves · {1} conflicts', [
              preview.rows.filter((r) => r.moves).length,
              preview.rows.filter((r) => r.matches.length > 1).length,
            ])}
          </p>
          <p className="menu-note">
            {t(
              'Lower priority number wins, then the longest pattern, then rule ID. Saved homes and manual routing overrides stay put.',
            )}
          </p>
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {preview.rows.slice(0, 100).map((r) => (
              <div key={r.node.id} className="break-words text-[11px]">
                <p className="font-medium text-foreground">{r.node.title}</p>
                <p className="text-muted-foreground">
                  {r.protected
                    ? t('Protected — unchanged')
                    : r.moves
                      ? t('Move to')
                      : t('Already in')}
                  :{' '}
                  {
                    state.nodes.find(
                      (n) => n.id === (r.protected ? r.node.parentId : r.winner.folderId),
                    )?.title
                  }
                </p>
                <p className="text-muted-foreground">
                  {t('Winning rule: ')}
                  {r.winner.pattern} ({r.winner.priority})
                </p>
                {r.matches.length > 1 && (
                  <p className="text-muted-foreground">
                    {t('Other matches: ')}
                    {r.matches
                      .slice(1)
                      .map((m) => `${m.pattern} (${m.priority})`)
                      .join(', ')}
                  </p>
                )}
              </div>
            ))}
            {preview.rows.length > 100 && <p>{t('Showing the first 100 matches.')}</p>}
            {!preview.rows.length && <p>{t('No matching tabs.')}</p>}
          </div>
          {preview.fingerprint !== currentRouting && (
            <p role="alert" className="text-warning">
              {t('Routing changed. Preview again before applying.')}
            </p>
          )}
          <div className="flex flex-wrap gap-1">
            <Button
              size="xs"
              disabled={preview.fingerprint !== currentRouting}
              onClick={async () => {
                const command: Command = preview.rule
                  ? {
                      type: 'ruleUpsert',
                      rule: preview.rule,
                      expectedRouting: preview.fingerprint,
                    }
                  : { type: 'applyRules', expectedRouting: preview.fingerprint };
                if (await run(command)) {
                  setPreview(undefined);
                  setPattern('');
                }
              }}
            >
              {t('Confirm routing')}
            </Button>
            <Button size="xs" variant="outline" onClick={() => review(preview.rule)}>
              {t('Refresh preview')}
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setPreview(undefined)}>
              {t('Cancel')}
            </Button>
          </div>
        </section>
      )}
      {error && (
        <p role="alert" className="text-[11px] text-destructive">
          {errorText(error)}
        </p>
      )}
    </>
  );
}

export function Library({
  state,
  run,
  busy,
  error,
}: {
  state: PanelState;
  run: (c: Command) => Promise<boolean>;
  /** A panel command is running; a double click must not restore or undo twice. */
  busy: boolean;
  error?: React.ReactNode;
}) {
  // Deleting a snapshot cannot be undone, so it takes a second click.
  const [confirmDelete, setConfirmDelete] = useState<string>();
  useEffect(() => setConfirmDelete(undefined), [state.savedCopies.length]);
  const row = (title: string, meta: string, actions: React.ReactNode) => (
    <div className="flex min-h-9 items-center gap-2 px-2.5 py-1">
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs">{title}</p>
        <p className="truncate text-[11px] tabular-nums text-muted-foreground">{meta}</p>
      </div>
      {actions}
    </div>
  );
  return (
    <div className="space-y-4 text-xs">
      {error}
      <div className="flex gap-1">
        <Button
          size="xs"
          variant="outline"
          disabled={busy || !state.historyCount}
          onClick={() => void run({ type: 'undo' })}
        >
          {t('Undo tree change')}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={busy || !state.redoCount}
          onClick={() => void run({ type: 'redo' })}
        >
          {t('Redo')}
        </Button>
      </div>
      <p className="menu-note">
        {t('Undo restores organization. It does not close or reopen Chrome tabs.')}
      </p>
      <section className="space-y-1.5">
        <h3 className="text-[13px] font-semibold">{t('Snapshots')}</h3>
        <p className="menu-note">
          {t('Restore creates a saved copy. Current folders stay intact.')}
        </p>
        {!state.savedCopies.some((x) => !x.automatic) && (
          <p className="text-muted-foreground">
            {t('Save a snapshot from a folder or workspace menu.')}
          </p>
        )}
        {state.savedCopies.some((x) => !x.automatic) && (
          <div className="pref-group">
            {state.savedCopies
              .filter((x) => !x.automatic)
              .map((x) => (
                <div key={x.id}>
                  {row(
                    x.title,
                    `${new Date(x.at).toLocaleString(readLanguage())} · ${t('{0} tabs', [x.tabs])}`,
                    <>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void run({ type: 'restoreSnapshot', id: x.id })}
                      >
                        {t('Restore copy')}
                      </Button>
                      {confirmDelete === x.id ? (
                        <Button
                          size="xs"
                          variant="destructive"
                          autoFocus
                          disabled={busy}
                          onBlur={() => setConfirmDelete(undefined)}
                          onClick={() => {
                            setConfirmDelete(undefined);
                            void run({ type: 'deleteSnapshot', id: x.id });
                          }}
                        >
                          {t('Delete snapshot?')}
                        </Button>
                      ) : (
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={t('Delete snapshot {0}', [x.title])}
                          disabled={busy}
                          onClick={() => setConfirmDelete(x.id)}
                        >
                          <X className="size-3.5" />
                        </Button>
                      )}
                    </>,
                  )}
                </div>
              ))}
          </div>
        )}
      </section>
      <section className="space-y-1.5">
        <h3 className="text-[13px] font-semibold">{t('Automatic snapshots')}</h3>
        <p className="menu-note">
          {t(
            'The whole library is copied every 15 minutes when something changed; the last 8 copies are kept. Restoring adds the copy next to your current workspaces.',
          )}
        </p>
        {!state.savedCopies.some((x) => x.automatic) && (
          <p className="text-muted-foreground">{t('No automatic snapshot yet.')}</p>
        )}
        {state.savedCopies.some((x) => x.automatic) && (
          <div className="pref-group">
            {state.savedCopies
              .filter((x) => x.automatic)
              .map((x) => (
                <div key={x.id} className="flex min-h-9 items-center gap-2 px-2.5 py-1">
                  <p className="min-w-0 flex-1 truncate text-xs tabular-nums">
                    {new Date(x.at).toLocaleString(readLanguage())} · {t('{0} tabs', [x.tabs])}
                  </p>
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void run({ type: 'restoreSnapshot', id: x.id })}
                  >
                    {t('Restore copy')}
                  </Button>
                </div>
              ))}
          </div>
        )}
      </section>
      <section className="space-y-1.5">
        <h3 className="text-[13px] font-semibold">{t('Recently removed · 30 days')}</h3>
        {!state.trash?.length && <p className="text-muted-foreground">{t('Nothing removed.')}</p>}
        {!!state.trash?.length && (
          <div className="pref-group">
            {state.trash.map((x) => (
              <div key={x.id} className="flex min-h-9 items-center gap-2 px-2.5 py-1">
                <span className="min-w-0 flex-1 truncate text-xs">{x.node.title}</span>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void run({ type: 'restoreTrash', id: x.id })}
                >
                  {t('Restore')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
