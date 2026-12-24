import { t, errorText } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Eye, EyeOff, RotateCcw, ShieldAlert, Undo2 } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { DEFAULT_AI, AI_ORIGIN, type AISettings as Settings } from '../core/ai';
import { featureRequest } from '../shared/features';
import { cn } from '../lib/utils';

const ORIGINS = { origins: [AI_ORIGIN + '/*'] };
const same = (a: Settings, b: Settings) =>
  a.apiKey.trim() === b.apiKey.trim() &&
  a.model === b.model &&
  (a.recapLanguage ?? 'uk') === (b.recapLanguage ?? 'uk');

/**
 * Gemini settings. Every change is saved as it is made (the key once typing pauses), so there
 * is no Save button; Undo changes goes back to what was set when the page opened and Reset
 * restores the default model and recap language.
 */
export function AISettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_AI);
  /** What was stored when the page opened: the target of Undo changes. */
  const [initial, setInitial] = useState<Settings>();
  const [models, setModels] = useState<{ id: string; name: string }[]>([]);
  const [message, setNote] = useState('');
  const [failed, setFailed] = useState(false);
  const setMessage = (text: string, bad = false) => {
    setNote(text);
    setFailed(bad);
  };
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [granted, setGranted] = useState<boolean>();
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const keyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    chrome.storage.local
      .get(['nestedAI', 'nestedAIModels'])
      .then((v) => {
        const stored = { ...DEFAULT_AI, ...((v.nestedAI as Partial<Settings>) ?? {}) };
        setSettings(stored);
        setInitial(stored);
        if (Array.isArray(v.nestedAIModels))
          setModels(
            v.nestedAIModels.filter(
              (m: unknown): m is { id: string; name: string } =>
                !!m &&
                typeof m === 'object' &&
                typeof (m as { id?: unknown }).id === 'string' &&
                typeof (m as { name?: unknown }).name === 'string',
            ),
          );
      })
      .catch((e) => setMessage(e instanceof Error ? e.message : String(e), true))
      .finally(() => setLoaded(true));
    void chrome.permissions
      .contains(ORIGINS)
      .then(setGranted)
      .catch(() => setGranted(false));
    return () => clearTimeout(keyTimer.current);
  }, []);
  const options = new Map<string, string>([
    ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite'],
    ['gemini-3.8-flash', 'Gemini 3.8 Flash'],
    ...models.map((m) => [m.id, m.name] as [string, string]),
  ]);
  if (!options.has(settings.model)) options.set(settings.model, settings.model);

  const store = async (next: Settings) => {
    setSaved('saving');
    try {
      await chrome.storage.local.set({
        nestedAI: {
          apiKey: next.apiKey.trim(),
          model: next.model.trim(),
          recapLanguage: next.recapLanguage ?? 'uk',
        },
      });
      setSaved('saved');
    } catch (e) {
      setSaved('idle');
      setMessage(e instanceof Error ? e.message : String(e), true);
    }
  };
  /** Applies a change and saves it; typing in the key field saves once it pauses. */
  const change = (patch: Partial<Settings>, typing = false) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setMessage('');
    clearTimeout(keyTimer.current);
    if (typing) {
      setSaved('saving');
      keyTimer.current = setTimeout(() => void store(next), 600);
    } else void store(next);
  };
  /** Chrome asks once for access to Gemini; it must be asked from a click. */
  const allow = async () => {
    const ok = await chrome.permissions.request(ORIGINS);
    setGranted(ok);
    if (!ok) throw Error('Gemini access was not granted.');
  };
  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await work();
    } catch (e) {
      setMessage(String(e), true);
    } finally {
      setBusy(false);
    }
  };
  const defaults = { ...DEFAULT_AI, apiKey: settings.apiKey };
  const changed = !!initial && !same(settings, initial);
  const atDefaults = same(settings, defaults);
  const hasKey = !!settings.apiKey.trim();

  return (
    <section className="space-y-3 text-xs" aria-label={t('AI settings')}>
      <p className="text-2xs leading-relaxed text-muted-foreground">
        {t(
          'AI sends titles, URLs, folder metadata and your request to Google Gemini. Search can include up to 2,000 selected-source items. Recaps send reviewed activity data. If automatic bookmark filing is enabled, new bookmarks can trigger AI requests without another prompt. Page bodies, cookies and passwords are not sent to Gemini.',
        )}
      </p>
      <div className="settings-card">
        <div className="settings-row space-y-1.5">
          <label htmlFor="gemini-api-key" className="block font-medium">
            {t('Gemini API key')}
          </label>
          <div className="relative">
            <Input
              id="gemini-api-key"
              aria-label={t('Gemini API key')}
              disabled={!loaded}
              type={showKey ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              value={settings.apiKey}
              onChange={(e) => change({ apiKey: e.target.value }, true)}
              className="h-7 pr-14 font-mono text-xs!"
            />
            <div className="absolute inset-y-0 right-0.5 flex items-center gap-0.5">
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                className="size-6 text-muted-foreground hover:text-foreground"
                aria-label={showKey ? t('Hide key') : t('Show key')}
                title={showKey ? t('Hide key') : t('Show key')}
                aria-pressed={showKey}
                disabled={!hasKey}
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </Button>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                className="size-6 text-muted-foreground hover:text-foreground"
                aria-label={t('Copy key')}
                title={t('Copy key')}
                disabled={!hasKey}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(settings.apiKey.trim());
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    setMessage('Could not copy. Please try again.', true);
                  }
                }}
              >
                {copied ? (
                  <Check className="size-3.5 text-primary" />
                ) : (
                  <Copy className="size-3.5" />
                )}
              </Button>
            </div>
          </div>
          <p className="text-2xs leading-snug text-muted-foreground">
            {t('The key stays in this extension and is left out of JSON exports.')}{' '}
            {!hasKey && (
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-2"
              >
                {t('Create a free key in Google AI Studio')}
              </a>
            )}
          </p>
          {hasKey && granted === false && (
            <div className="flex items-center gap-2 rounded-md bg-warning/10 px-2 py-1.5 text-2xs">
              <ShieldAlert className="size-3.5 shrink-0 text-warning" />
              <span className="min-w-0 flex-1 leading-snug">
                {t('Chrome needs your permission to reach Gemini.')}
              </span>
              <Button size="xs" disabled={busy} onClick={() => void attempt(allow)}>
                {t('Allow')}
              </Button>
            </div>
          )}
        </div>
        <div className="settings-row space-y-1">
          <label htmlFor="gemini-model-select" className="block font-medium">
            {t('Model')}
          </label>
          <Select
            value={settings.model}
            onValueChange={(model) => change({ model })}
            disabled={busy || !loaded}
          >
            <SelectTrigger
              id="gemini-model-select"
              aria-label={t('Gemini model')}
              className="compact-select w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              position="popper"
              align="start"
              collisionPadding={8}
              className="max-h-56 w-(--radix-select-trigger-width) min-w-0"
            >
              {Array.from(options, ([id, name]) => (
                <SelectItem key={id} value={id} className="min-h-7 py-1 text-xs">
                  <span className="truncate" title={id}>
                    {name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-start justify-between gap-2">
            <p className="text-2xs leading-snug text-muted-foreground">
              {t(
                'Default: Gemini 3.5 Flash-Lite. Load models to see every model your key can use.',
              )}
            </p>
            <Button
              size="xs"
              variant="outline"
              className="shrink-0"
              disabled={busy || !loaded || !hasKey}
              onClick={() =>
                void attempt(async () => {
                  if (!granted) await allow();
                  // A key typed a moment ago may still be waiting for its save.
                  clearTimeout(keyTimer.current);
                  await store(settings);
                  const list = await featureRequest<{ id: string; name: string }[]>({
                    type: 'aiModels',
                  });
                  setModels(list);
                  await chrome.storage.local.set({ nestedAIModels: list });
                  setMessage(`Loaded ${list.length} available models. Choose one above.`);
                })
              }
            >
              {t('Load models')}
            </Button>
          </div>
        </div>
        <div className="settings-row space-y-1">
          <label htmlFor="gemini-recap-language" className="block font-medium">
            {t('Recap language')}
          </label>
          <Select
            value={settings.recapLanguage ?? 'uk'}
            onValueChange={(recapLanguage) =>
              change({ recapLanguage: recapLanguage as 'en' | 'uk' | 'pl' })
            }
            disabled={!loaded || busy}
          >
            <SelectTrigger
              id="gemini-recap-language"
              aria-label={t('Recap language')}
              className="compact-select w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="uk">Українська</SelectItem>
              <SelectItem value="en">English</SelectItem>
              <SelectItem value="pl">Polski</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-2xs text-muted-foreground">
            {t('Independent of the interface language.')}
          </p>
        </div>
        {/* Changes save themselves; this bar says so and offers the way back. */}
        <div className="flex flex-wrap items-center justify-end gap-x-1 gap-y-1 bg-muted/40 px-3 py-2">
          <span
            role="status"
            className={cn(
              'mr-auto flex min-w-36 items-center gap-1 text-2xs whitespace-nowrap',
              saved === 'saved' ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            {saved === 'saving' ? (
              t('Saving…')
            ) : (
              <>
                <Check className={cn('size-3', saved === 'saved' && 'text-primary')} />
                {t('Changes save automatically')}
              </>
            )}
          </span>
          <Button
            size="xs"
            variant="ghost"
            disabled={busy || !changed}
            title={t('Go back to the settings you had when you opened this page')}
            onClick={() => initial && change(initial)}
          >
            <Undo2 className="size-3" />
            {t('Undo changes')}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            disabled={busy || !loaded || atDefaults}
            title={t('Default model and recap language; the key is kept')}
            onClick={() => change(defaults)}
          >
            <RotateCcw className="size-3" />
            {t('Reset to defaults')}
          </Button>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-2xs leading-snug text-muted-foreground">
          {t('Removes the key from this browser. AI features stop until you add one again.')}
        </p>
        <Button
          size="xs"
          variant="outline"
          className="shrink-0 text-destructive-text"
          disabled={busy || !loaded || !hasKey}
          onClick={() =>
            void attempt(async () => {
              clearTimeout(keyTimer.current);
              const stored = (await chrome.storage.local.get('nestedAI')).nestedAI as
                | Partial<Settings>
                | undefined;
              const { apiKey: _removed, ...rest } = stored ?? {};
              await chrome.storage.local.set({ nestedAI: { ...rest, apiKey: '' } });
              setSettings((old) => ({ ...old, apiKey: '' }));
              setShowKey(false);
              setMessage('API key removed.');
            })
          }
        >
          {t('Forget key')}
        </Button>
      </div>
      {message && (
        <p
          role={failed ? 'alert' : 'status'}
          className={cn(
            'wrap-break-word text-2xs',
            failed ? 'text-destructive-text' : 'text-muted-foreground',
          )}
        >
          {errorText(message)}
        </p>
      )}
    </section>
  );
}
