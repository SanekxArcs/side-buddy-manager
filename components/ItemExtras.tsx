import { t, errorText, readLanguage } from '../lib/i18n';
import { HomeEditor } from './HomeEditor';
import { useMemo, useState } from 'react';
import { Home, BookmarkCheck, RotateCcw } from 'lucide-react';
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
  const edit = editor(n, run);
  return (
    <>
      <div className="space-y-1">
        <label htmlFor={`icon-${n.id}`} className="block text-muted-foreground">
          {t('Icon or emoji')}
        </label>
        <div className="flex items-center gap-1">
          <Input
            id={`icon-${n.id}`}
            aria-label={t('Custom icon')}
            key={`icon-${n.id}`}
            defaultValue={n.icon?.startsWith('data:') ? '' : (n.icon ?? '')}
            maxLength={16}
            className="h-7 min-w-0 flex-1 text-xs!"
            placeholder={n.type === 'tab' ? '⭐' : '📁'}
            onBlur={(e) => {
              if (e.target.value || !n.icon?.startsWith('data:')) edit({ icon: e.target.value });
            }}
          />
          {n.icon && (
            <Button variant="ghost" size="xs" onClick={() => edit({ icon: '' })}>
              {t('Reset icon')}
            </Button>
          )}
        </div>
      </div>
      <label className="block cursor-pointer text-primary">
        {t('Upload icon')}
        <input
          aria-label={t('Upload custom icon')}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="mt-1 block w-full text-[10px] text-muted-foreground"
          onChange={async (e) => {
            const file = e.target.files?.[0];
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
      </label>
      {error && (
        <p role="alert" className="text-destructive">
          {errorText(error)}
        </p>
      )}
    </>
  );
}

export function TabName({ node: n, run }: { node: TreeNode; run: Run }) {
  const edit = editor(n, run);
  return (
    <label className="block text-muted-foreground">
      {t('Custom name')}
      <Input
        key={n.id}
        defaultValue={n.customTitle ?? n.title}
        className="mt-1 h-7 text-xs!"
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
      <p className="text-[11px] text-muted-foreground">
        {n.home ? (
          <span className="break-all">{n.home.url}</span>
        ) : (
          t(
            'A saved address survives closing this tab or its Chrome group, and the tab can return to it.',
          )
        )}
      </p>
      <div className="flex flex-wrap gap-1">
        <Button
          size="xs"
          variant="outline"
          onClick={() => void run({ type: 'savePlace', id: n.id })}
        >
          <BookmarkCheck className="size-3" />
          {n.home ? t('Update address') : t('Save address')}
        </Button>
        {n.home && (
          <Button
            size="xs"
            variant="secondary"
            onClick={() => void run({ type: 'returnHome', id: n.id })}
          >
            <Home className="size-3" />
            {t('Go to saved address')}
          </Button>
        )}
        {n.home && (
          <Button
            size="xs"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive"
            onClick={() => void run({ type: 'forgetPlace', id: n.id })}
          >
            {t('Forget saved address')}
          </Button>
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
      className="min-h-14 w-full rounded border bg-background p-2 text-foreground"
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
      <p className="text-[11px] text-muted-foreground">
        {t(
          'New tabs and changed URLs, across windows. Saved homes and manually moved tabs stay put.',
        )}
      </p>
      {suggestions.length > 0 && (
        <section aria-label={t('Suggested rules')} className="space-y-1 rounded border p-2">
          <p className="font-medium">{t('Suggested rules')}</p>
          <p className="text-[11px] text-muted-foreground">
            {t('Shared by tabs in this folder and by no tab elsewhere. Adding opens a preview.')}
          </p>
          {suggestions.map((x) => (
            <div key={`${x.kind}:${x.pattern}`} className="flex items-center gap-1">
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
          <div key={r.id} className="flex items-center gap-1">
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
            <span className="min-w-0 flex-1 truncate" title={r.pattern}>
              {t(r.kind === 'domain' ? 'Domain' : 'URL contains')}: {r.pattern}
            </span>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={t('Delete rule {0}', [r.pattern])}
              onClick={() => void run({ type: 'ruleDelete', id: r.id })}
            >
              ×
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
          className="h-7 w-full rounded border bg-background px-2"
        >
          <option value="domain">{t('Domain + subdomains')}</option>
          <option value="url">{t('URL contains')}</option>
        </select>
        <Input
          aria-label={t('Routing pattern')}
          className="h-7 text-xs!"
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
        <section aria-label={t('Routing preview')} className="space-y-2 rounded border p-2">
          <h4 className="font-medium">{t('Routing preview')}</h4>
          <p>
            {t('{0} moves · {1} conflicts', [
              preview.rows.filter((r) => r.moves).length,
              preview.rows.filter((r) => r.matches.length > 1).length,
            ])}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {t(
              'Lower priority number wins, then the longest pattern, then rule ID. Saved homes and manual routing overrides stay put.',
            )}
          </p>
          <div className="max-h-48 space-y-2 overflow-y-auto">
            {preview.rows.slice(0, 100).map((r) => (
              <div key={r.node.id} className="break-words text-[10px]">
                <p className="font-medium">{r.node.title}</p>
                <p>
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
                <p>
                  {t('Winning rule: ')}
                  {r.winner.pattern} ({r.winner.priority})
                </p>
                {r.matches.length > 1 && (
                  <p>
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
            <p role="alert">{t('Routing changed. Preview again before applying.')}</p>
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
        <p role="alert" className="text-destructive">
          {errorText(error)}
        </p>
      )}
    </>
  );
}

export function Library({
  state,
  run,
}: {
  state: PanelState;
  run: (c: Command) => Promise<boolean>;
}) {
  return (
    <div className="space-y-4 text-xs">
      <div className="flex gap-1">
        <Button
          size="xs"
          variant="outline"
          disabled={!state.historyCount}
          onClick={() => void run({ type: 'undo' })}
        >
          {t('Undo tree change')}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={!state.redoCount}
          onClick={() => void run({ type: 'redo' })}
        >
          {t('Redo')}
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {t('Undo restores organization. It does not close or reopen Chrome tabs.')}
      </p>
      <h3 className="font-medium">{t('Snapshots')}</h3>
      <p className="text-[11px] text-muted-foreground">
        {t('Restore creates a saved copy. Current folders stay intact.')}
      </p>
      {!state.savedCopies.some((x) => !x.automatic) && (
        <p className="text-muted-foreground">
          {t('Save a snapshot from a folder or workspace menu.')}
        </p>
      )}
      {state.savedCopies
        .filter((x) => !x.automatic)
        .map((x) => (
          <div key={x.id} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate">{x.title}</p>
              <p className="text-[11px] text-muted-foreground">
                {new Date(x.at).toLocaleString(readLanguage())} · {x.tabs} {t('tabs')}
              </p>
            </div>
            <Button
              size="xs"
              variant="outline"
              onClick={() => void run({ type: 'restoreSnapshot', id: x.id })}
            >
              {t('Restore copy')}
            </Button>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={t('Delete snapshot {0}', [x.title])}
              onClick={() => void run({ type: 'deleteSnapshot', id: x.id })}
            >
              ×
            </Button>
          </div>
        ))}
      <h3 className="font-medium">{t('Automatic snapshots')}</h3>
      <p className="text-[11px] text-muted-foreground">
        {t(
          'The whole library is copied every 15 minutes when something changed; the last 8 copies are kept. Restoring adds the copy next to your current workspaces.',
        )}
      </p>
      {!state.savedCopies.some((x) => x.automatic) && (
        <p className="text-muted-foreground">{t('No automatic snapshot yet.')}</p>
      )}
      {state.savedCopies
        .filter((x) => x.automatic)
        .map((x) => (
          <div key={x.id} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate">
                {new Date(x.at).toLocaleString(readLanguage())} · {x.tabs} {t('tabs')}
              </p>
            </div>
            <Button
              size="xs"
              variant="outline"
              onClick={() => void run({ type: 'restoreSnapshot', id: x.id })}
            >
              {t('Restore copy')}
            </Button>
          </div>
        ))}
      <h3 className="font-medium">{t('Recently removed · 30 days')}</h3>
      {!state.trash?.length && <p className="text-muted-foreground">{t('Nothing removed.')}</p>}
      {state.trash?.map((x) => (
        <div key={x.id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate">{x.node.title}</span>
          <Button
            size="xs"
            variant="outline"
            onClick={() => void run({ type: 'restoreTrash', id: x.id })}
          >
            {t('Restore')}
          </Button>
        </div>
      ))}
    </div>
  );
}
