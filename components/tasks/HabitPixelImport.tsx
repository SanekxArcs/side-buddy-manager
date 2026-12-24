import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '../ui/button';
import { errorOf, t } from '../../lib/i18n';
import { setHabitView, taskRequest } from '../../lib/use-tasks';
import { parseHabitPixel } from '../../core/habitpixel';
import { CATEGORY_LIMIT, parseHabitView, HABIT_VIEW_KEY } from '../../core/habit-view';

/**
 * Brings habits and their history from a HabitPixel export file. Importing the same file again
 * only adds the days that are new.
 */
export function HabitPixelImport({ className }: { className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const load = async (file: File) => {
    setBusy(true);
    setMessage(undefined);
    try {
      let raw: unknown;
      try {
        raw = JSON.parse(await file.text());
      } catch {
        throw Error('This is not a HabitPixel export.');
      }
      const result = parseHabitPixel(raw, Date.now());
      if (!result.habits.length) throw Error('The file has no habits to import.');
      await taskRequest({ type: 'taskImport', tasks: result.habits });
      if (result.categories.length) {
        const stored = await chrome.storage.local.get(HABIT_VIEW_KEY);
        const view = parseHabitView(stored[HABIT_VIEW_KEY]);
        const missing = result.categories
          .filter((name) => !view.categories.some((c) => c.name === name))
          .map((name) => ({ name }));
        if (missing.length)
          await setHabitView({
            categories: [...view.categories, ...missing].slice(0, CATEGORY_LIMIT),
          });
      }
      const days = result.habits.reduce((sum, h) => sum + Object.keys(h.log ?? {}).length, 0);
      const skipped = result.skipped.deleted + result.skipped.negative + result.skipped.invalid;
      setMessage({
        text:
          t('Imported {0} habits with {1} marked days.', [
            String(result.habits.length),
            String(days),
          ]) + (skipped ? ' ' + t('Skipped: {0}.', [String(skipped)]) : ''),
      });
    } catch (e) {
      setMessage({ text: errorOf(e), error: true });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={className} data-habitpixel-import>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void load(file);
        }}
      />
      <Button
        variant="outline"
        size="sm"
        className="h-7 gap-1 px-3 text-xs"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <Upload className="size-3.5" />
        {t('Import from HabitPixel')}
      </Button>
      {message && (
        <p
          role="status"
          className={
            'pt-1 text-[10px] leading-snug ' +
            (message.error ? 'text-destructive-text' : 'text-muted-foreground')
          }
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
