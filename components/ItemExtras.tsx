import { useState } from 'react';
import { Home, BookmarkCheck, Copy, RotateCcw } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Switch } from './ui/switch';
import { uid, type State, type TreeNode } from '../core/model';
import type { Command } from '../core/engine';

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
  const edit = (value: Partial<Extract<Command, { type: 'edit' }>>) =>
    void run({ type: 'edit', id: n.id, ...value });
  return (
    <div className="space-y-2 border-t pt-2 text-[11px]">
      <label className="block text-muted-foreground">
        Icon or emoji
        <Input
          aria-label="Custom icon"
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
        Upload icon
        <input
          aria-label="Upload custom icon"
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
          Reset icon
        </Button>
      )}
      {n.type === 'tab' && (
        <>
          <label className="block text-muted-foreground">
            Custom name
            <Input
              key={n.id}
              defaultValue={n.customTitle ?? n.title}
              className="mt-1 h-7 text-xs!"
              maxLength={500}
              onBlur={(e) => {
                if (e.target.value.trim() !== n.title) edit({ title: e.target.value });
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
              {n.home ? 'Update home' : 'Save home'}
            </Button>
            {n.home && (
              <Button
                size="xs"
                variant="secondary"
                onClick={() => void run({ type: 'returnHome', id: n.id })}
              >
                <Home className="size-3" />
                Go home
              </Button>
            )}
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void run({ type: 'duplicate', id: n.id })}
            >
              <Copy className="size-3" />
              Duplicate
            </Button>
          </div>
          {n.home && (
            <div className="rounded bg-muted/60 p-2 text-[10px]">
              <span className="font-medium">
                {!state.bindings.some((b) => b.nodeId === n.id)
                  ? 'Saved home'
                  : n.url !== n.home.url
                    ? 'Away from home'
                    : 'At home'}
              </span>
              <p className="mt-1 break-all text-muted-foreground">{n.home.url}</p>
              <p className="mt-1 text-muted-foreground">
                Kept when this tab or Chrome group closes.
              </p>
              <Button
                size="xs"
                variant="ghost"
                className="mt-1 h-5 px-0 text-[10px] text-destructive"
                onClick={() => void run({ type: 'forgetPlace', id: n.id })}
              >
                Forget saved place
              </Button>
            </div>
          )}
          <label className="flex items-center justify-between gap-2">
            Automatic routing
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
              Open all
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() => void run({ type: 'saveCloseTree', id: n.id })}
            >
              Save & close all
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void run({ type: 'snapshot', id: n.id })}
            >
              Snapshot
            </Button>
          </div>
          <label className="block text-muted-foreground">
            Project notes
            <textarea
              key={`notes-${n.id}`}
              defaultValue={n.notes ?? ''}
              maxLength={10000}
              onBlur={(e) => edit({ notes: e.target.value })}
              className="mt-1 min-h-14 w-full rounded border bg-background p-2 text-foreground"
            />
          </label>
          <div className="flex gap-1">
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void run({ type: 'sort', id: n.id, by: 'title' })}
            >
              Sort A–Z
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => void run({ type: 'sort', id: n.id, by: 'domain' })}
            >
              By domain
            </Button>
          </div>
        </>
      )}
      <label className="flex items-center justify-between">
        Favorite
        <Switch size="sm" checked={!!n.favorite} onCheckedChange={(v) => edit({ favorite: v })} />
      </label>
      {n.type === 'folder' && (
        <div className="space-y-2 border-t pt-2">
          <p className="font-medium">Auto-routing rules</p>
          <p className="text-[10px] text-muted-foreground">
            New tabs and changed URLs, across windows. Saved homes and manually moved tabs stay put.
          </p>
          {(state.rules ?? [])
            .filter((r) => r.folderId === n.id)
            .map((r) => (
              <div key={r.id} className="flex items-center gap-1">
                <Switch
                  aria-label={`Enable ${r.pattern}`}
                  size="sm"
                  checked={r.enabled}
                  onCheckedChange={(v) =>
                    void run({ type: 'ruleUpsert', rule: { ...r, enabled: v } })
                  }
                />
                <span className="min-w-0 flex-1 truncate" title={r.pattern}>
                  {r.kind}: {r.pattern}
                </span>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Delete rule ${r.pattern}`}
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
              if (
                await run({
                  type: 'ruleUpsert',
                  rule: { id: uid(), folderId: n.id, kind, pattern, enabled: true, priority: 0 },
                })
              )
                setPattern('');
            }}
          >
            <select
              aria-label="Rule match type"
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
              className="h-7 w-full rounded border bg-background px-2"
            >
              <option value="domain">Domain + subdomains</option>
              <option value="url">URL contains</option>
            </select>
            <Input
              aria-label="Routing pattern"
              className="h-7 text-xs!"
              placeholder={kind === 'domain' ? 'youtube.com' : '/projects/client-a/'}
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              required
            />
            <div className="flex gap-1">
              <Button size="xs" variant="outline">
                Add rule
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => void run({ type: 'applyRules' })}
              >
                <RotateCcw className="size-3" />
                Apply rules now
              </Button>
            </div>
          </form>
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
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
          Undo tree change
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={!state.redo?.length}
          onClick={() => void run({ type: 'redo' })}
        >
          Redo
        </Button>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Undo restores organization. It does not close or reopen Chrome tabs.
      </p>
      <h3 className="font-medium">Snapshots</h3>
      <p className="text-[10px] text-muted-foreground">
        Restore creates a saved copy. Current projects stay intact.
      </p>
      {!state.snapshots?.length && (
        <p className="text-muted-foreground">Save a snapshot from a folder or workspace menu.</p>
      )}
      {state.snapshots?.map((x) => (
        <div key={x.id} className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate">{x.title}</p>
            <p className="text-[10px] text-muted-foreground">
              {new Date(x.at).toLocaleString()} · {x.nodes.filter((n) => n.type === 'tab').length}{' '}
              tabs
            </p>
          </div>
          <Button
            size="xs"
            variant="outline"
            onClick={() => void run({ type: 'restoreSnapshot', id: x.id })}
          >
            Restore copy
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={`Delete snapshot ${x.title}`}
            onClick={() => void run({ type: 'deleteSnapshot', id: x.id })}
          >
            ×
          </Button>
        </div>
      ))}
      <h3 className="font-medium">Recently removed · 30 days</h3>
      {!state.trash?.length && <p className="text-muted-foreground">Nothing removed.</p>}
      {state.trash?.map((x) => (
        <div key={x.id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate">{x.node.title}</span>
          <Button
            size="xs"
            variant="outline"
            onClick={() => void run({ type: 'restoreTrash', id: x.id })}
          >
            Restore
          </Button>
        </div>
      ))}
    </div>
  );
}
