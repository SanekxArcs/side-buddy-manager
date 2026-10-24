import { t, errorText, readLanguage } from '../lib/i18n';
import { HomeEditor } from './HomeEditor';
import { useMemo, useState } from 'react';
import { Home, BookmarkCheck, Copy, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { uid, type State, type TreeNode } from '../core/model';
import type { Command } from '../core/engine';
import { normalizePattern, previewRules, routingFingerprint } from '../core/rules';
import type { FolderRule } from '../core/model';

export function ItemExtras({
  node: n,
  state,
  run,
}: {
  node: TreeNode;
  state: State;
  run: (c: Command) => Promise<boolean>;
}) {
  const [pattern, setPattern] = useState('');
  const [kind, setKind] = useState<'domain' | 'url'>('domain');
  const [error, setError] = useState('');
  const currentRouting = useMemo(() => routingFingerprint(state), [state]);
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
  const edit = (value: Partial<Extract<Command, { type: 'edit' }>>) =>
    void run({ type: 'edit', id: n.id, ...value });
  return (
    <div className="space-y-2 border-t pt-2 text-[11px]">
      <label className="block text-muted-foreground">
        {t('Icon or emoji')}
        <Input
          aria-label={t('Custom icon')}
          key={`icon-${n.id}`}
          defaultValue={n.icon?.startsWith('data:') ? '' : (n.icon ?? '')}
          maxLength={16}
          className="mt-1 h-7 text-xs!"
          placeholder={n.type === 'tab' ? '⭐' : '📁'}
          onBlur={(e) => {
            if (e.target.value || !n.icon?.startsWith('data:')) edit({ icon: e.target.value });
          }}
        />
      </label>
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
      {n.icon && (
        <Button variant="ghost" size="xs" onClick={() => edit({ icon: '' })}>
          {t('Reset icon')}
        </Button>
      )}
      {n.type === 'tab' && (
        <>
          <HomeEditor key={`${n.id}:${n.home?.at}`} node={n} run={run} />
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
          <div className="flex flex-wrap gap-1">
            <Button
              size="xs"
              variant="outline"
              onClick={() => void run({ type: 'savePlace', id: n.id })}
            >
              <BookmarkCheck className="size-3" />
              {n.home ? t('Update home') : t('Save home')}
            </Button>
            {n.home && (
              <Button
                size="xs"
                variant="secondary"
                onClick={() => void run({ type: 'returnHome', id: n.id })}
              >
                <Home className="size-3" />
                {t('Go home')}
              </Button>
            )}
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void run({ type: 'duplicate', id: n.id })}
            >
              <Copy className="size-3" />
              {t('Duplicate')}
            </Button>
          </div>
          {n.home && (
            <div className="rounded bg-muted/60 p-2 text-[10px]">
              <span className="font-medium">
                {!state.bindings.some((b) => b.nodeId === n.id)
                  ? t('Saved home')
                  : n.url !== n.home.url
                    ? t('Away from home')
                    : t('At home')}
              </span>
              <p className="mt-1 break-all text-muted-foreground">{n.home.url}</p>
              <p className="mt-1 text-muted-foreground">
                {t('Kept when this tab or Chrome group closes.')}
              </p>
              <Button
                size="xs"
                variant="ghost"
                className="mt-1 h-5 px-0 text-[10px] text-destructive"
                onClick={() => void run({ type: 'forgetPlace', id: n.id })}
              >
                {t('Forget saved place')}
              </Button>
            </div>
          )}
          <label className="flex items-center justify-between gap-2">
            {t('Automatic routing')}
            <Switch
              size="sm"
              checked={!n.autoRouteDisabled}
              onCheckedChange={(v) => edit({ autoRouteDisabled: !v })}
            />
          </label>
        </>
      )}
      {n.type !== 'tab' && (
        <>
          <div className="flex flex-wrap gap-1">
            <Button
              size="xs"
              variant="secondary"
              onClick={() => void run({ type: 'openTree', id: n.id })}
            >
              {t('Open all')}
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() => void run({ type: 'saveCloseTree', id: n.id })}
            >
              {t('Save & close all')}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void run({ type: 'snapshot', id: n.id })}
            >
              {t('Snapshot')}
            </Button>
          </div>
          <label className="block text-muted-foreground">
            {t('Project notes')}
            <textarea
              key={`notes-${n.id}`}
              defaultValue={n.notes ?? ''}
              maxLength={10000}
              onBlur={(e) => {
                if (e.target.value !== (n.notes ?? '')) edit({ notes: e.target.value });
              }}
              className="mt-1 min-h-14 w-full rounded border bg-background p-2 text-foreground"
            />
          </label>
          <div className="flex gap-1">
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void run({ type: 'sort', id: n.id, by: 'title' })}
            >
              {t('Sort A–Z')}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void run({ type: 'sort', id: n.id, by: 'domain' })}
            >
              {t('By domain')}
            </Button>
          </div>
        </>
      )}
      <label className="flex items-center justify-between">
        {t('Favorite')}
        <Switch size="sm" checked={!!n.favorite} onCheckedChange={(v) => edit({ favorite: v })} />
      </label>
      {n.type === 'folder' && (
        <div className="space-y-2 border-t pt-2">
          <p className="font-medium">{t('Auto-routing rules')}</p>
          <p className="text-[10px] text-muted-foreground">
            {t(
              'New tabs and changed URLs, across windows. Saved homes and manually moved tabs stay put.',
            )}
          </p>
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
              <p className="text-[10px] text-muted-foreground">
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
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}

export function Library({ state, run }: { state: State; run: (c: Command) => Promise<boolean> }) {
  return (
    <div className="space-y-4 text-xs">
      <div className="flex gap-1">
        <Button
          size="xs"
          variant="outline"
          disabled={!state.history?.length}
          onClick={() => void run({ type: 'undo' })}
        >
          {t('Undo tree change')}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={!state.redo?.length}
          onClick={() => void run({ type: 'redo' })}
        >
          {t('Redo')}
        </Button>
      </div>
      <p className="text-[10px] text-muted-foreground">
        {t('Undo restores organization. It does not close or reopen Chrome tabs.')}
      </p>
      <h3 className="font-medium">{t('Snapshots')}</h3>
      <p className="text-[10px] text-muted-foreground">
        {t('Restore creates a saved copy. Current projects stay intact.')}
      </p>
      {!state.snapshots?.length && (
        <p className="text-muted-foreground">
          {t('Save a snapshot from a folder or workspace menu.')}
        </p>
      )}
      {state.snapshots?.map((x) => (
        <div key={x.id} className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate">{x.title}</p>
            <p className="text-[10px] text-muted-foreground">
              {new Date(x.at).toLocaleString(readLanguage())} ·{' '}
              {x.nodes.filter((n) => n.type === 'tab').length} {t('tabs')}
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
