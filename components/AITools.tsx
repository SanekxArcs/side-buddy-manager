import { t, errorText } from '../lib/i18n';
import { useEffect, useMemo, useState } from 'react';
import { treeIndex } from '../core/tree-index';
import { Sparkles } from 'lucide-react';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { AISettings } from './AISettings';
import { groupingInput, type AIPlan } from '../core/ai';
import { duplicateExtras } from '../core/duplicates';
import { displayPath, type PanelState, type State } from '../core/model';
import { featureRequest } from '../shared/features';
export function AITools({
  state,
  onState,
  workspaceId,
}: {
  state: State;
  onState: (s: PanelState) => void;
  workspaceId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'group' | 'settings'>('group');
  const [rules, setRules] = useState(false);
  const [native, setNative] = useState(true);
  const [plan, setPlan] = useState<AIPlan>();
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState('');
  const [scope, setScope] = useState(workspaceId ?? 'all');
  const [beforeExcluded, setBeforeExcluded] = useState<Set<string>>(new Set());
  const [closeDuplicates, setCloseDuplicates] = useState(true);
  const [keptDuplicates, setKeptDuplicates] = useState<Set<string>>(new Set());
  const [includeSaved, setIncludeSaved] = useState(true);
  // Exact-address copies among the tabs that will be applied; the background rechecks them.
  const duplicates = useMemo(
    () =>
      plan
        ? duplicateExtras(
            state,
            plan.groups
              .filter((g) => chosen.has(g.id))
              .flatMap((g) => g.tabIds.filter((id) => !excluded.has(id))),
          )
        : [],
    [plan, chosen, excluded, state],
  );
  // The background removes at most 100 copies per apply, the size of Recently removed.
  const removing = closeDuplicates
    ? duplicates.filter((d) => !keptDuplicates.has(d.id)).slice(0, 100)
    : [];
  const input = useMemo(() => (open ? groupingInput(state) : undefined), [open, state]);
  const index = useMemo(() => (open ? treeIndex(state) : undefined), [open, state]);
  const inputTabs = input?.tabs ?? [];
  const candidates = inputTabs.filter(
    (t) =>
      (includeSaved || t.open) &&
      (scope === 'all' ||
        (scope.startsWith('window:')
          ? t.windowId === Number(scope.slice(7))
          : index?.workspace.get(t.id) === scope)),
  );
  const sentTabs = candidates.filter((t) => !beforeExcluded.has(t.id));
  const count = sentTabs.length;
  const changeScope = (value: string) => {
    setScope(value);
    setBeforeExcluded(new Set());
    setPlan(undefined);
  };
  useEffect(() => changeScope(workspaceId ?? 'all'), [workspaceId]);
  return (
    <>
      <Button
        size="xs"
        variant="ghost"
        className="h-5 px-1.5 text-[10px] text-primary"
        onClick={() => setOpen(true)}
      >
        <Sparkles className="size-3" />
        {t('AI group')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="compact-dialog flex max-h-[90vh] flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle className="text-sm">{t('AI grouping')}</DialogTitle>
            <DialogDescription className="text-[11px]">
              {t('Organize open tabs and saved links in your workspaces.')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 min-w-0 flex-col gap-3 overflow-x-hidden overflow-y-auto">
            <div className="flex shrink-0 gap-1">
              <Button
                size="xs"
                variant={tab === 'group' ? 'secondary' : 'ghost'}
                onClick={() => setTab('group')}
              >
                {t('Group tabs')}
              </Button>
              <Button
                size="xs"
                variant={tab === 'settings' ? 'secondary' : 'ghost'}
                onClick={() => setTab('settings')}
              >
                {t('AI settings')}
              </Button>
            </div>
            {tab === 'settings' ? (
              <AISettings />
            ) : (
              <div className="min-w-0 space-y-3 text-xs">
                <label className="block space-y-1">
                  <span>{t('Tabs to send to Gemini')}</span>
                  <select
                    aria-label={t('AI grouping scope')}
                    className="h-8 w-full rounded border bg-background px-2"
                    value={scope}
                    disabled={busy}
                    onChange={(e) => changeScope(e.target.value)}
                  >
                    <option value="all">{t('All workspaces and windows')}</option>
                    {state.nodes
                      .filter((n) => n.type === 'workspace')
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title}
                        </option>
                      ))}
                    {[
                      ...new Set(
                        inputTabs.flatMap((t) => (t.windowId === null ? [] : [t.windowId])),
                      ),
                    ].map((id) => (
                      <option key={id} value={`window:${id}`}>
                        {t('Window {0}', [id])}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2">
                  {t('Include saved links')}
                  <Switch
                    aria-label={t('Include saved links in AI grouping')}
                    size="sm"
                    disabled={busy}
                    checked={includeSaved}
                    onCheckedChange={(value) => {
                      setIncludeSaved(value);
                      setPlan(undefined);
                    }}
                  />
                </label>
                <details>
                  <summary className="cursor-pointer text-primary">
                    {t('Review titles and URLs before sending ({0})', [count])}
                  </summary>
                  <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                    {candidates.map((tab) => (
                      <label key={tab.id} className="flex min-w-0 items-start gap-2 text-[10px]">
                        <input
                          type="checkbox"
                          aria-label={t('Send tab {0}', [tab.title])}
                          disabled={busy}
                          checked={!beforeExcluded.has(tab.id)}
                          onChange={() => {
                            setBeforeExcluded((old) => {
                              const next = new Set(old);
                              next.has(tab.id) ? next.delete(tab.id) : next.add(tab.id);
                              return next;
                            });
                            setPlan(undefined);
                          }}
                        />
                        <span className="min-w-0 break-all">
                          <span className="block font-medium">
                            {tab.open ? tab.title : t('{0} · saved link', [tab.title])}
                          </span>
                          {tab.url}
                        </span>
                      </label>
                    ))}
                  </div>
                </details>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {t(
                    '{0} selected tabs and saved links. Gemini reads their titles, URLs and folder metadata in the selected workspaces. Saved links move without opening. Nothing moves until you apply the selection. Page contents are not read.',
                    [count],
                  )}
                </p>
                <label className="flex items-center justify-between gap-2">
                  {t('Create routing rules')}
                  <Switch
                    aria-label={t('Create AI routing rules')}
                    size="sm"
                    checked={rules}
                    onCheckedChange={setRules}
                  />
                </label>
                <label className="flex items-center justify-between gap-2">
                  {t('Create Chrome tab groups')}
                  <Switch
                    aria-label={t('Create AI Chrome groups')}
                    size="sm"
                    checked={native}
                    onCheckedChange={setNative}
                  />
                </label>
                <p className="text-[10px] text-muted-foreground">
                  {t(
                    'Chrome groups are created separately per window. Pinned tabs keep their pin and only move in the logical tree. Saved home addresses stay intact.',
                  )}
                </p>
                <Button
                  size="xs"
                  disabled={busy || count === 0}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    setReport('');
                    try {
                      const result = await featureRequest<AIPlan>({
                        type: 'aiPropose',
                        createRules: rules,
                        tabIds: sentTabs.map((t) => t.id),
                        workspaceIds:
                          scope === 'all'
                            ? state.nodes.filter((n) => n.type === 'workspace').map((n) => n.id)
                            : scope.startsWith('window:')
                              ? [...new Set(sentTabs.map((tab) => index!.workspace.get(tab.id)!))]
                              : [scope],
                      });
                      setPlan(result);
                      setChosen(new Set(result.groups.map((g) => g.id)));
                      setExcluded(new Set());
                      setKeptDuplicates(new Set());
                    } catch (e) {
                      setError(String(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Sparkles className="size-3" />
                  {busy ? t('Working…') : plan ? t('Analyze again') : t('Analyze tabs')}
                </Button>
                {plan && (
                  <div className="min-w-0 space-y-2">
                    <p className="text-[10px] text-muted-foreground">
                      {plan.omitted
                        ? t(
                            '{0} analyzed · {1} proposed groups · {2} left unchanged. Closed, navigated or manually moved tabs are skipped when applying.',
                            [plan.tabCount, plan.groups.length, plan.omitted],
                          )
                        : t(
                            '{0} analyzed · {1} proposed groups. Closed, navigated or manually moved tabs are skipped when applying.',
                            [plan.tabCount, plan.groups.length],
                          )}
                    </p>
                    {plan.groups.map((g) => {
                      const dest = state.nodes.find((n) => n.id === (g.folderId ?? g.parentId));
                      return (
                        <section
                          key={g.id}
                          className="min-w-0 max-w-full space-y-1 overflow-hidden rounded-md border p-2"
                        >
                          <label className="flex min-w-0 items-start gap-2">
                            <input
                              type="checkbox"
                              className="mt-0.5 size-3 shrink-0 accent-primary"
                              aria-label={t('Apply AI group {0}', [g.title])}
                              checked={chosen.has(g.id)}
                              onChange={() =>
                                setChosen((old) => {
                                  const next = new Set(old);
                                  next.has(g.id) ? next.delete(g.id) : next.add(g.id);
                                  return next;
                                })
                              }
                            />
                            <span className="min-w-0 flex-1">
                              <span className="flex min-w-0 items-center gap-1 font-medium">
                                <span
                                  className="min-w-0 truncate"
                                  title={g.folderId ? dest?.title : g.title}
                                >
                                  {g.folderId ? dest?.title : g.title}
                                </span>
                                <span className="shrink-0 text-[9px] text-primary">
                                  {g.folderId ? t('Existing') : t('New')}
                                </span>
                              </span>
                              <span
                                title={dest ? displayPath(state, dest.id) : undefined}
                                className="block truncate text-[10px] text-muted-foreground"
                              >
                                {dest
                                  ? displayPath(state, dest.id)
                                  : t('Destination no longer exists')}
                              </span>
                            </span>
                          </label>
                          <p className="text-[10px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                            {g.reason}
                          </p>
                          <details className="min-w-0 max-w-full">
                            <summary className="cursor-pointer text-[10px] text-primary">
                              {t('{0} / {1} tabs', [
                                g.tabIds.filter((id) => !excluded.has(id)).length,
                                g.tabIds.length,
                              ])}
                            </summary>
                            <div className="mt-1 min-w-0 max-w-full max-h-32 space-y-1 overflow-x-hidden overflow-y-auto">
                              {g.tabIds.map((id) => {
                                const n = state.nodes.find((n) => n.id === id);
                                return (
                                  <label
                                    key={id}
                                    className="flex w-full min-w-0 items-start gap-1.5 text-[10px]"
                                  >
                                    <input
                                      type="checkbox"
                                      className="mt-0.5 size-3 shrink-0 accent-primary"
                                      aria-label={t('Include AI tab {0}', [n?.title ?? id])}
                                      checked={!excluded.has(id)}
                                      onChange={() =>
                                        setExcluded((old) => {
                                          const next = new Set(old);
                                          next.has(id) ? next.delete(id) : next.add(id);
                                          return next;
                                        })
                                      }
                                    />
                                    <span
                                      className="block min-w-0 flex-1 truncate"
                                      title={n ? `${n.title} — ${n.url ?? ''}` : undefined}
                                    >
                                      {n?.home
                                        ? t('{0} · saved home', [n.title])
                                        : (n?.title ?? t('Closed tab'))}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </details>
                          {rules && g.rules.length > 0 && (
                            <p className="break-all text-[10px] text-muted-foreground">
                              {t('Rules: {0}', [
                                g.rules.map((r) => `${r.kind}: ${r.pattern}`).join(', '),
                              ])}
                            </p>
                          )}
                        </section>
                      );
                    })}
                    {duplicates.length > 0 && (
                      <section className="min-w-0 space-y-1 rounded-md border p-2">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="ai-close-duplicates" className="font-medium">
                            {t('Remove duplicates ({0})', [removing.length])}
                          </label>
                          <Switch
                            id="ai-close-duplicates"
                            size="sm"
                            checked={closeDuplicates}
                            onCheckedChange={setCloseDuplicates}
                          />
                        </div>
                        <p className="text-[10px] leading-relaxed text-muted-foreground">
                          {t(
                            'These open tabs and saved links repeat an address that another copy keeps. Removed copies go to Recently removed; open ones are closed. Active, pinned, playing and annotated copies are kept.',
                          )}
                        </p>
                        <details className="min-w-0">
                          <summary className="cursor-pointer text-[10px] text-primary">
                            {t('Show duplicates')}
                          </summary>
                          <div className="mt-1 max-h-32 space-y-1 overflow-y-auto text-[10px]">
                            {duplicates.map(({ id, open }) => {
                              const n = state.nodes.find((n) => n.id === id);
                              const title = n?.title ?? id;
                              return (
                                <label key={id} className="flex min-w-0 items-start gap-1.5">
                                  <input
                                    type="checkbox"
                                    className="mt-0.5 size-3 shrink-0 accent-primary"
                                    aria-label={t('Remove duplicate {0}', [title])}
                                    disabled={!closeDuplicates}
                                    checked={closeDuplicates && !keptDuplicates.has(id)}
                                    onChange={() =>
                                      setKeptDuplicates((old) => {
                                        const next = new Set(old);
                                        next.has(id) ? next.delete(id) : next.add(id);
                                        return next;
                                      })
                                    }
                                  />
                                  <span
                                    className="min-w-0 flex-1 truncate"
                                    title={
                                      n ? `${n.title} — ${n.home?.url ?? n.url ?? ''}` : undefined
                                    }
                                  >
                                    {open ? title : t('{0} · saved link', [title])}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </details>
                      </section>
                    )}
                    <Button
                      size="xs"
                      disabled={busy || !chosen.size}
                      onClick={async () => {
                        setBusy(true);
                        setError('');
                        try {
                          const s = await featureRequest<PanelState>({
                            type: 'aiApplyProposal',
                            planId: plan.id,
                            groupIds: [...chosen],
                            excludedTabIds: [...excluded],
                            createRules: rules,
                            nativeGroups: native,
                            closeDuplicateIds: removing.map((d) => d.id),
                          });
                          onState(s);
                          const r = s.lastAIReport!;
                          setReport(
                            `Moved ${r.moved} tabs · ${r.folders} new folders · ${r.rules} rules · ${r.skipped} changed/closed tabs skipped.` +
                              (r.duplicates ? ` Removed ${r.duplicates} duplicates.` : ''),
                          );
                          setPlan(undefined);
                        } catch (e) {
                          setError(String(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {t('Apply selected groups')}
                    </Button>
                    <p className="text-[10px] text-muted-foreground">
                      {t('Organization can be undone from Snapshots & recovery.')}
                    </p>
                  </div>
                )}
                {report && (
                  <p
                    role="status"
                    className="rounded-md bg-primary/10 p-2 text-[11px] text-primary"
                  >
                    {errorText(report)}
                  </p>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="break-words text-[11px] text-destructive">
                {errorText(error)}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
