import { useActivity } from '../lib/use-activity';
import { projectDuration } from '../core/activity-review';
import { formatActivity } from '../core/activity';
import { ancestors, type State } from '../core/model';
import { t, errorText } from '../lib/i18n';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

export function ProjectFocus({ state }: { state: State }) {
  const { data, act, busy, error } = useActivity();
  const folders = state.nodes.filter((n) => n.type === 'folder');
  const selected = folders.some((n) => n.id === data?.settings.activeProjectId)
    ? data?.settings.activeProjectId
    : null;
  const totals = new Map(
    folders.map((folder) => [folder.id, projectDuration(state, data?.rows ?? [], folder.id)]),
  );
  return (
    <section className="min-w-0 space-y-1" aria-label={t('Project timing')}>
      <label className="flex min-w-0 items-center gap-2 text-[10px]">
        <span className="shrink-0 text-muted-foreground">{t('Working on')}</span>
        <Select
          value={selected ?? 'automatic'}
          disabled={!data || busy}
          onValueChange={(id) =>
            void act({
              type: 'trackerSettings',
              settings: { ...data!.settings, activeProjectId: id === 'automatic' ? null : id },
            })
          }
        >
          <SelectTrigger
            aria-label={t('Working on')}
            className="compact-select min-w-0 flex-1 text-[10px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-64 max-w-[calc(100vw-24px)]" position="popper">
            <SelectItem value="automatic">{t('Automatic · tab folder')}</SelectItem>
            {folders.map((folder) => {
              const name = ancestors(state, folder.id)
                .reverse()
                .map((n) => n.title)
                .join(' / ');
              return (
                <SelectItem key={folder.id} value={folder.id}>
                  <span className="block max-w-60 truncate">
                    {name} · {formatActivity(totals.get(folder.id) ?? 0)}
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </label>
      {data && (
        <p className="text-[9px] text-muted-foreground">
          {!data.settings.enabled
            ? t('Tracking paused')
            : selected
              ? t('Shared tabs count toward this project until you switch back to Automatic.')
              : t('Time follows each tab’s project folder.')}{' '}
          {selected && formatActivity(totals.get(selected) ?? 0)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-[10px] text-destructive">
          {errorText(error)}
        </p>
      )}
    </section>
  );
}

export function ProjectTime({ state, folderId }: { state: State; folderId: string }) {
  const { data } = useActivity();
  const total = projectDuration(state, data?.rows ?? [], folderId);
  return (
    <div className="rounded border bg-muted/30 p-2 text-[10px]">
      <div className="flex justify-between gap-2">
        <span>{t('Today in this project')}</span>
        <strong>{formatActivity(total)}</strong>
      </div>
      <p className="mt-1 text-[9px] text-muted-foreground">
        {t('Observed foreground browser time only.')}
      </p>
    </div>
  );
}
