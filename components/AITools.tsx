import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { AISettings } from './AISettings';
import { groupingInput, type AIPlan } from '../core/ai';
import { displayPath, type State } from '../core/model';
import { featureRequest } from '../shared/features';
export function AITools({ state, onState }: { state: State; onState: (s: State) => void }) {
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
  const count = groupingInput(state).tabs.length;
  return (
    <>
      <Button
        size="xs"
        variant="ghost"
        className="h-5 px-1.5 text-[10px] text-primary"
        onClick={() => setOpen(true)}
      >
        <Sparkles className="size-3" />
        AI group
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="compact-dialog max-h-[90vh] overflow-x-hidden overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">AI grouping</DialogTitle>
            <DialogDescription className="text-[11px]">
              Organize open tabs across all normal windows.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-1">
            <Button
              size="xs"
              variant={tab === 'group' ? 'secondary' : 'ghost'}
              onClick={() => setTab('group')}
            >
              Group tabs
            </Button>
            <Button
              size="xs"
              variant={tab === 'settings' ? 'secondary' : 'ghost'}
              onClick={() => setTab('settings')}
            >
              AI settings
            </Button>
          </div>
          {tab === 'settings' ? (
            <AISettings />
          ) : (
            <div className="min-w-0 space-y-3 text-xs">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {count} open web tabs. Gemini reads their titles, URLs and current folder metadata.
                It proposes existing or new groups; nothing moves until you apply the selection.
                Page contents are not read.
              </p>
              <label className="flex items-center justify-between gap-2">
                Create routing rules
                <Switch
                  aria-label="Create AI routing rules"
                  size="sm"
                  checked={rules}
                  onCheckedChange={setRules}
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                Create Chrome tab groups
                <Switch
                  aria-label="Create AI Chrome groups"
                  size="sm"
                  checked={native}
                  onCheckedChange={setNative}
                />
              </label>
              <p className="text-[10px] text-muted-foreground">
                Chrome groups are created separately per window. Pinned tabs keep their pin and only
                move in the logical tree. Saved home addresses stay intact.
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
                    });
                    setPlan(result);
                    setChosen(new Set(result.groups.map((g) => g.id)));
                    setExcluded(new Set());
                  } catch (e) {
                    setError(String(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Sparkles className="size-3" />
                {busy ? 'Working…' : plan ? 'Analyze again' : 'Analyze open tabs'}
              </Button>
              {plan && (
                <div className="min-w-0 space-y-2">
                  <p className="text-[10px] text-muted-foreground">
                    {plan.tabCount} analyzed · {plan.groups.length} proposed groups
                    {plan.omitted ? ` · ${plan.omitted} left unchanged` : ''}. Closed, navigated or
                    manually moved tabs are skipped when applying.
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
                            className="mt-0.5 size-3 shrink-0 accent-emerald-500"
                            aria-label={`Apply AI group ${g.title}`}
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
                                {g.folderId ? 'Existing' : 'New'}
                              </span>
                            </span>
                            <span
                              title={dest ? displayPath(state, dest.id) : undefined}
                              className="block truncate text-[10px] text-muted-foreground"
                            >
                              {dest ? displayPath(state, dest.id) : 'Destination no longer exists'}
                            </span>
                          </span>
                        </label>
                        <p className="text-[10px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                          {g.reason}
                        </p>
                        <details className="min-w-0 max-w-full">
                          <summary className="cursor-pointer text-[10px] text-primary">
                            {g.tabIds.filter((id) => !excluded.has(id)).length} / {g.tabIds.length}{' '}
                            tabs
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
                                    className="mt-0.5 size-3 shrink-0 accent-emerald-500"
                                    aria-label={`Include AI tab ${n?.title ?? id}`}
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
                                    {n?.title ?? 'Closed tab'}
                                    {n?.home ? ' · saved home' : ''}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </details>
                        {rules && g.rules.length > 0 && (
                          <p className="break-all text-[10px] text-muted-foreground">
                            Rules: {g.rules.map((r) => `${r.kind}: ${r.pattern}`).join(', ')}
                          </p>
                        )}
                      </section>
                    );
                  })}
                  <Button
                    size="xs"
                    disabled={busy || !chosen.size}
                    onClick={async () => {
                      setBusy(true);
                      setError('');
                      try {
                        const s = await featureRequest<State>({
                          type: 'aiApplyProposal',
                          planId: plan.id,
                          groupIds: [...chosen],
                          excludedTabIds: [...excluded],
                          createRules: rules,
                          nativeGroups: native,
                        });
                        onState(s);
                        const r = s.lastAIReport!;
                        setReport(
                          `Moved ${r.moved} tabs · ${r.folders} new folders · ${r.rules} rules · ${r.skipped} changed/closed tabs skipped.`,
                        );
                        setPlan(undefined);
                      } catch (e) {
                        setError(String(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Apply selected groups
                  </Button>
                  <p className="text-[10px] text-muted-foreground">
                    Organization can be undone from Snapshots & recovery.
                  </p>
                </div>
              )}
              {report && (
                <p role="status" className="rounded-md bg-primary/10 p-2 text-[11px] text-primary">
                  {report}
                </p>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="break-words text-[11px] text-destructive">
              {error}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
