import { t, errorText } from '../lib/i18n';
import { useEffect, useMemo, useState } from 'react';
import { treeIndex } from '../core/tree-index';
import { KeyRound, Sparkles } from 'lucide-react';
import { Button } from './ui/button';
import { Pill } from './motion';
import { Switch } from './ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { AISettings } from './AISettings';
import { Callout } from './bookmarks/ui/misc';
import { groupingInput, type AIPlan, type AIRuleSuggestion } from '../core/ai';
import { duplicateExtras } from '../core/duplicates';
import { displayPath, uid, type FolderRule, type PanelState, type State } from '../core/model';
import { featureRequest } from '../shared/features';
import { cn } from '../lib/utils';
import type { Command } from '../core/engine';
import { DuplicateManager } from './DuplicateManager';
import { FolderCopies } from './FolderCopies';
import { LooseTabs } from './LooseTabs';
import { suggestRules, type RuleSuggestion } from '../core/rule-suggestions';

/** Every routing rule in the library, grouped by folder, with its switch and a delete. */
function ActiveRules({ state, onState }: { state: State; onState: (s: PanelState) => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const rules = (state.rules ?? []).filter((r) => state.nodes.some((n) => n.id === r.folderId));
  const byFolder = new Map<string, FolderRule[]>();
  for (const r of rules) byFolder.set(r.folderId, [...(byFolder.get(r.folderId) ?? []), r]);
  const send = async (command: Record<string, unknown>) => {
    setBusy(true);
    setMessage('');
    try {
      onState(await featureRequest<PanelState>(command));
    } catch (e) {
      setMessage(errorText(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };
  const active = rules.filter((r) => r.enabled).length;
  return (
    <div className="min-w-0 space-y-3 text-xs">
      <p className="text-[11px] text-muted-foreground">
        {t('{0} active of {1} rules. Lower priority number wins, then the longest pattern.', [
          active,
          rules.length,
        ])}
      </p>
      {[...byFolder].map(([folderId, items]) => (
        <section key={folderId} aria-label={displayPath(state, folderId)} className="space-y-1">
          <p className="truncate font-medium" title={displayPath(state, folderId)}>
            {displayPath(state, folderId)}
          </p>
          {items.map((r) => (
            <div key={r.id} className="flex items-center gap-2">
              <Switch
                aria-label={t('Enable {0}', [r.pattern])}
                size="sm"
                disabled={busy}
                checked={r.enabled}
                onCheckedChange={(enabled) =>
                  void send({ type: 'ruleUpsert', rule: { ...r, enabled } })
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
                className="text-muted-foreground hover:text-destructive-text"
                aria-label={t('Delete rule {0}', [r.pattern])}
                disabled={busy}
                onClick={() => void send({ type: 'ruleDelete', id: r.id })}
              >
                ×
              </Button>
            </div>
          ))}
        </section>
      ))}
      {rules.some((r) => r.enabled) && (
        <Button
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={() => void send({ type: 'applyRules' })}
        >
          {t('Apply rules now')}
        </Button>
      )}
      {message && (
        <p role="alert" className="text-[11px] text-destructive-text">
          {message}
        </p>
      )}
    </div>
  );
}

/** Whether no Gemini key is saved; false until that is known, so nothing flashes. */
function useKeyMissing() {
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const read = () =>
      void chrome.storage.local
        .get('nestedAI')
        .then((v) => setMissing(!(v.nestedAI as { apiKey?: string } | undefined)?.apiKey));
    read();
    chrome.storage.onChanged.addListener(read);
    return () => chrome.storage.onChanged.removeListener(read);
  }, []);
  return missing;
}

/**
 * Rules the library implies, across every folder: a domain or address part that two or more
 * tabs of one folder share and no tab elsewhere uses. Local, instant, no key needed.
 */
function RuleSuggestions({ state, onState }: { state: State; onState: (s: PanelState) => void }) {
  const [ai, setAI] = useState<AIRuleSuggestion[]>([]);
  const local = useMemo(() => suggestRules(state), [state]);
  const keyMissing = useKeyMissing();
  type Suggestion = RuleSuggestion & {
    reason?: string;
    brings?: number;
    status: AIRuleSuggestion['status'];
  };
  const key = (x: Pick<RuleSuggestion, 'folderId' | 'kind' | 'pattern'>) =>
    `${x.folderId}|${x.kind}|${x.pattern}`;
  // Local patterns first, then what Gemini adds. Gemini's repeats of existing rules stay,
  // marked; a new one the user has just added drops out.
  const suggestions = useMemo((): Suggestion[] => {
    const have = new Set(local.map(key));
    const added = new Set((state.rules ?? []).map(key));
    return [
      ...local.map((x) => ({ ...x, status: 'new' as const })),
      ...ai.filter((x) => !have.has(key(x)) && !(x.status === 'new' && added.has(key(x)))),
    ];
  }, [local, ai, state.rules]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [message, setMessage] = useState('');
  const chosen = suggestions.filter((x) => x.status === 'new' && !skipped.has(key(x)));
  const statusLabel = (x: Suggestion) =>
    x.status === 'exists'
      ? t('Already exists')
      : x.status === 'covered'
        ? t('Repeats a rule this folder has')
        : t('New rule');
  const askAI = async () => {
    setThinking(true);
    setMessage('');
    try {
      const result = await featureRequest<AIRuleSuggestion[]>({ type: 'aiProposeRules' });
      setAI(result);
      const fresh = result.filter((x) => x.status === 'new').length;
      setMessage(
        fresh
          ? t('Gemini suggested {0} new rules and repeated {1} you already have.', [
              fresh,
              result.length - fresh,
            ])
          : result.length
            ? t('Gemini only repeated rules you already have. Nothing new to add.')
            : t('Gemini found no safe rules to add.'),
      );
    } catch (e) {
      setMessage(errorText(e instanceof Error ? e.message : String(e)));
    } finally {
      setThinking(false);
    }
  };
  const byFolder = new Map<string, Suggestion[]>();
  for (const x of suggestions) byFolder.set(x.folderId, [...(byFolder.get(x.folderId) ?? []), x]);
  const apply = async () => {
    setBusy(true);
    setMessage('');
    try {
      let last: PanelState | undefined;
      for (const x of chosen)
        last = await featureRequest<PanelState>({
          type: 'ruleUpsert',
          rule: {
            id: uid(),
            folderId: x.folderId,
            kind: x.kind,
            pattern: x.pattern,
            enabled: true,
            priority: 0,
          },
        });
      if (last) onState(last);
      setMessage(t('Added {0} rules.', [chosen.length]));
    } catch (e) {
      setMessage(errorText(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="min-w-0 space-y-3 text-xs">
      <p className="text-[11px] text-muted-foreground">
        {t(
          'Taken from tabs you already keep together. Saved addresses and tabs you moved by hand stay put.',
        )}
      </p>
      {!keyMissing && (
        <>
          <Button
            size="xs"
            variant="outline"
            disabled={busy || thinking}
            onClick={() => void askAI()}
          >
            <Sparkles className="size-3" />
            {thinking ? t('Working…') : t('Suggest rules with AI')}
          </Button>
          <p className="text-[11px] text-muted-foreground">
            {t(
              'Gemini reads folder names and the titles and addresses of their tabs, and proposes rules for each folder. A rule is shown only if it matches tabs of its folder and none in another folder.',
            )}
          </p>
        </>
      )}
      {!suggestions.length && (
        <p className="text-muted-foreground">
          {t(
            'No suggestions right now. They appear when two or more tabs in one folder share a domain or address part no other folder uses.',
          )}
        </p>
      )}
      {[...byFolder].map(([folderId, items]) => (
        <section key={folderId} aria-label={displayPath(state, folderId)} className="space-y-1">
          <p className="truncate font-medium" title={displayPath(state, folderId)}>
            {displayPath(state, folderId)}
          </p>
          {items.map((x) => (
            <label key={key(x)} className="block space-y-0.5">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="select-check size-3.5"
                  aria-label={`${x.pattern} · ${statusLabel(x)}`}
                  checked={x.status === 'new' && !skipped.has(key(x))}
                  disabled={busy || x.status !== 'new'}
                  onChange={(e) =>
                    setSkipped((old) => {
                      const next = new Set(old);
                      if (e.target.checked) next.delete(key(x));
                      else next.add(key(x));
                      return next;
                    })
                  }
                />
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate',
                    x.status !== 'new' && 'text-muted-foreground',
                  )}
                  title={x.pattern}
                >
                  {t(x.kind === 'domain' ? 'Domain' : 'URL contains')}: {x.pattern}
                </span>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {x.brings
                    ? t('{0} tabs · +{1} loose', [x.covers, x.brings])
                    : t('{0} tabs', [x.covers])}
                </span>
              </span>
              {/* A plain new rule needs no label: every row here is one. */}
              {(x.reason !== undefined || x.status !== 'new') && (
                <span className="block pl-5 text-[11px] leading-snug text-muted-foreground">
                  <span className="mr-1 rounded bg-muted px-1">
                    {x.status === 'new'
                      ? t('AI')
                      : `${x.reason !== undefined ? `${t('AI')} · ` : ''}${statusLabel(x)}`}
                  </span>
                  {x.reason}
                </span>
              )}
            </label>
          ))}
        </section>
      ))}
      {suggestions.length > 0 && (
        <Button size="xs" disabled={busy || !chosen.length} onClick={() => void apply()}>
          {t('Add {0} rules and route now', [chosen.length])}
        </Button>
      )}
      {message && (
        <p role="status" className="text-[11px] text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  );
}
export function AITools({
  state,
  onState,
  workspaceId,
  run,
}: {
  state: State;
  onState: (s: PanelState) => void;
  workspaceId?: string;
  run: (c: Command) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'group' | 'rules' | 'duplicates' | 'settings'>('group');
  const suggestionCount = useMemo(() => (open ? suggestRules(state).length : 0), [open, state]);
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
  const keyMissing = useKeyMissing();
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
        className="size-7 p-0 text-muted-foreground hover:text-foreground"
        title={t('Auto group')}
        onClick={() => {
          // Rules and duplicates work without a key; grouping with AI does not.
          if (keyMissing && tab === 'group') setTab('rules');
          setOpen(true);
        }}
      >
        {/* An icon only: the bottom bar has no room for the words next to four views. */}
        <Sparkles className="size-4" />
        <span className="sr-only">{t('Auto group')}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {/* Fills the whole panel, like Settings, so lists and previews get every pixel. */}
        <DialogContent className="top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 shadow-none *:data-[slot=dialog-close]:top-2 *:data-[slot=dialog-close]:right-2 data-[state=closed]:zoom-out-100 data-[state=closed]:slide-out-to-right-4 data-[state=open]:zoom-in-100 data-[state=open]:slide-in-from-right-4 sm:max-w-none">
          <DialogHeader className="shrink-0 gap-0.5 border-b px-3 py-2.5 text-left">
            <DialogTitle className="text-sm">{t('Auto grouping')}</DialogTitle>
            <DialogDescription className="text-[11px]">
              {t(
                'Organize tabs with rules from your folders or with AI, and clear out duplicates.',
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-3 py-3">
            <div className="flex shrink-0 flex-wrap gap-1">
              {(
                [
                  ['rules', t('Rules')],
                  ['group', t('Group tabs')],
                  ['duplicates', t('Duplicates')],
                  ['settings', t('AI')],
                ] as const
              ).map(([id, name]) => (
                <button
                  key={id}
                  type="button"
                  className="pill-tab"
                  aria-pressed={tab === id}
                  onClick={() => setTab(id)}
                >
                  {tab === id && <Pill id="ai-tools-tab" />}
                  {name}
                  {id === 'rules' && suggestionCount > 0 && (
                    <span className="tabular-nums" title={t('Suggested rules')}>
                      {suggestionCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {tab === 'rules' ? (
              <>
                <RuleSuggestions state={state} onState={onState} />
                {(state.rules?.length ?? 0) > 0 && (
                  <section aria-label={t('Active rules')} className="space-y-1.5 border-t pt-3">
                    <h3 className="text-xs font-medium">{t('Active rules')}</h3>
                    <ActiveRules state={state} onState={onState} />
                  </section>
                )}
                <LooseTabs state={state} run={run} />
              </>
            ) : tab === 'duplicates' ? (
              <>
                <FolderCopies state={state} run={run} />
                <DuplicateManager state={state} run={run} />
              </>
            ) : tab === 'settings' ? (
              <AISettings />
            ) : keyMissing ? (
              // Nothing to set up before there is a key: one sentence and the way to add it.
              <Callout
                icon={<KeyRound />}
                actionBelow
                action={
                  <Button size="xs" className="h-7" onClick={() => setTab('settings')}>
                    {t('Add Gemini key')}
                  </Button>
                }
              >
                {t('Grouping with AI needs a Gemini key.')}{' '}
                {t(
                  'Gemini reads titles, addresses and folder names, never page contents. Nothing moves until you apply the result.',
                )}
              </Callout>
            ) : (
              <div className="min-w-0 space-y-3 text-xs">
                <div className="dialog-label">
                  <label htmlFor="ai-grouping-scope">{t('Tabs to send to Gemini')}</label>
                  <Select value={scope} disabled={busy} onValueChange={changeScope}>
                    <SelectTrigger
                      id="ai-grouping-scope"
                      aria-label={t('AI grouping scope')}
                      className="compact-select w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-60">
                      <SelectItem value="all">{t('All workspaces and windows')}</SelectItem>
                      {state.nodes
                        .filter((n) => n.type === 'workspace')
                        .map((n) => (
                          <SelectItem key={n.id} value={n.id}>
                            <span className="truncate">{n.title}</span>
                          </SelectItem>
                        ))}
                      {[
                        ...new Set(
                          inputTabs.flatMap((t) => (t.windowId === null ? [] : [t.windowId])),
                        ),
                      ].map((id) => (
                        <SelectItem key={id} value={`window:${id}`}>
                          {t('Window {0}', [id])}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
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
                <details className="settings-more">
                  <summary className="text-muted-foreground hover:text-foreground">
                    {t('Review titles and URLs before sending ({0})', [count])}
                  </summary>
                  <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                    {candidates.map((tab) => (
                      <label key={tab.id} className="flex min-w-0 items-start gap-2 text-[10px]">
                        <input
                          type="checkbox"
                          className="select-check mt-px size-3.5"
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
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {t(
                    'Gemini reads titles, addresses and folder names, never page contents. Nothing moves until you apply the result.',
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
                <p className="text-[11px] text-muted-foreground">
                  {t(
                    'Groups are made per window. Pinned tabs and saved addresses stay as they are.',
                  )}
                </p>
                <Button
                  size="xs"
                  className="h-7"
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
                    <p className="text-[11px] text-muted-foreground">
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
                              className="select-check mt-px size-3.5"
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
                                <span
                                  className={cn(
                                    'shrink-0 rounded px-1 text-[10px]',
                                    g.folderId
                                      ? 'bg-muted text-muted-foreground'
                                      : 'bg-primary/15 text-primary',
                                  )}
                                >
                                  {g.folderId ? t('Existing folder') : t('New folder')}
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
                          {/* What applying this group does, in words. */}
                          <p className="text-[11px] font-medium">
                            {g.folderId
                              ? t('Moves {0} tabs into this existing folder.', [
                                  g.tabIds.filter((id) => !excluded.has(id)).length,
                                ])
                              : t('Creates this folder and moves {0} tabs into it.', [
                                  g.tabIds.filter((id) => !excluded.has(id)).length,
                                ])}
                          </p>
                          <p className="text-[11px] leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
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
                                      className="select-check mt-px size-3.5"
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
                            <p className="break-all text-[11px]">
                              {t('New rules: {0}', [
                                g.rules.map((r) => `${r.kind}: ${r.pattern}`).join(', '),
                              ])}
                            </p>
                          )}
                          {rules && !!g.knownRules?.length && (
                            <p className="break-all text-[11px] text-muted-foreground">
                              {t('Already in place, not added again: {0}', [
                                g.knownRules
                                  .map(
                                    (r) =>
                                      `${r.kind}: ${r.pattern} (${
                                        r.status === 'exists'
                                          ? t('already exists')
                                          : t('repeats a rule this folder has')
                                      })`,
                                  )
                                  .join(', '),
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
                        <p className="text-[11px] leading-relaxed text-muted-foreground">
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
                                    className="select-check mt-px size-3.5"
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
                            t(
                              'Moved {0} tabs · {1} new folders · {2} rules · {3} changed/closed tabs skipped.',
                              [r.moved, r.folders, r.rules, r.skipped],
                            ) +
                              (r.duplicates
                                ? ' ' + t('Removed {0} duplicates.', [r.duplicates])
                                : ''),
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
                    <p className="text-[11px] text-muted-foreground">
                      {t('Organization can be undone from Snapshots & recovery.')}
                    </p>
                  </div>
                )}
                {report && (
                  <p
                    role="status"
                    className="rounded-md bg-primary/10 p-2 text-[11px] text-primary"
                  >
                    {report}
                  </p>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="break-words text-[11px] text-destructive-text">
                {errorText(error)}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
