import { t, errorText } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { DEFAULT_AI, AI_ORIGIN, type AISettings as Settings } from '../core/ai';
import { featureRequest } from '../shared/features';
export function AISettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_AI);
  const [models, setModels] = useState<{ id: string; name: string }[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    chrome.storage.local
      .get(['nestedAI', 'nestedAIModels'])
      .then((v) => {
        setSettings({
          ...DEFAULT_AI,
          ...((v.nestedAI as Partial<Settings>) ?? {}),
        });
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
      .catch((e) => setMessage(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoaded(true));
  }, []);
  const options = new Map<string, string>([
    ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite'],
    ['gemini-3.8-flash', 'Gemini 3.8 Flash'],
    ...models.map((m) => [m.id, m.name] as [string, string]),
  ]);
  if (!options.has(settings.model)) options.set(settings.model, settings.model);
  const save = async () => {
    if (!settings.apiKey.trim()) throw Error('Enter your Gemini API key.');
    const granted = await chrome.permissions.request({
      origins: [AI_ORIGIN + '/*'],
    });
    if (!granted) throw Error('Gemini access was not granted.');
    await chrome.storage.local.set({
      nestedAI: {
        apiKey: settings.apiKey.trim(),
        model: settings.model.trim(),
        recapLanguage: settings.recapLanguage ?? 'uk',
      },
    });
  };
  return (
    <section className="space-y-3 text-xs" aria-label={t('AI settings')}>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t(
          'AI sends titles, URLs, folder metadata and your request to Google Gemini. Search can include up to 2,000 selected-source items. Recaps send reviewed activity data. If automatic bookmark filing is enabled, new bookmarks can trigger AI requests without another prompt. Page bodies, cookies and passwords are not sent to Gemini.',
        )}
      </p>
      <label className="block space-y-1">
        {t('Gemini API key')}
        <Input
          aria-label={t('Gemini API key')}
          disabled={!loaded}
          type="password"
          autoComplete="off"
          value={settings.apiKey}
          onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
          className="h-7 text-xs!"
        />
      </label>
      <div className="space-y-1">
        <label htmlFor="gemini-model-select">{t('Model')}</label>
        <Select
          value={settings.model}
          onValueChange={(model) => setSettings({ ...settings, model })}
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
        <p className="text-[11px] text-muted-foreground">
          {t(
            'Default: Gemini 3.5 Flash-Lite. Load models to add other choices, then save your selection.',
          )}
        </p>
      </div>
      <label className="block space-y-1">
        {t('Recap language')}
        <Select
          value={settings.recapLanguage ?? 'uk'}
          onValueChange={(recapLanguage) =>
            setSettings({ ...settings, recapLanguage: recapLanguage as 'en' | 'uk' | 'pl' })
          }
          disabled={!loaded || busy}
        >
          <SelectTrigger aria-label={t('Recap language')} className="compact-select w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="uk">Українська</SelectItem>
            <SelectItem value="en">English</SelectItem>
            <SelectItem value="pl">Polski</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-[11px] text-muted-foreground">
          {t('Independent of the interface language.')}
        </p>
      </label>
      <div className="flex flex-wrap gap-1">
        <Button
          size="xs"
          disabled={busy || !loaded}
          onClick={async () => {
            setBusy(true);
            setMessage('');
            try {
              await save();
              setMessage('AI settings saved.');
            } catch (e) {
              setMessage(String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Save AI settings')}
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={busy || !loaded}
          onClick={async () => {
            setBusy(true);
            setMessage('');
            try {
              await save();
              const list = await featureRequest<{ id: string; name: string }[]>({
                type: 'aiModels',
              });
              setModels(list);
              await chrome.storage.local.set({ nestedAIModels: list });
              setMessage(`Loaded ${list.length} available models. Choose one above.`);
            } catch (e) {
              setMessage(String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Load models')}
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={busy || !loaded}
          onClick={async () => {
            setBusy(true);
            setMessage('');
            try {
              const stored = (await chrome.storage.local.get('nestedAI')).nestedAI as
                | Partial<Settings>
                | undefined;
              const { apiKey: _removed, ...rest } = stored ?? {};
              await chrome.storage.local.set({ nestedAI: { ...rest, apiKey: '' } });
              setSettings((old) => ({ ...old, apiKey: '' }));
              setMessage('API key removed.');
            } catch (e) {
              setMessage(String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {t('Forget key')}
        </Button>
      </div>
      {message && (
        <p role="status" className="wrap-break-word text-[11px] text-muted-foreground">
          {errorText(message)}
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">
        {t(
          "The key stays in this extension's local settings and is excluded from project exports. Bookmark Helper remains independent.",
        )}
      </p>
    </section>
  );
}
