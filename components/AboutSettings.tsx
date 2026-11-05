import { BookOpen, Bug, ExternalLink, Heart } from 'lucide-react';
import { t } from '../lib/i18n';
import { Button } from './ui/button';
import { BUILD_VERSION } from '../shared/protocol';

/** Project and author links. Edit here when the repository or support page moves. */
export const ABOUT_LINKS = {
  repository: 'https://github.com/SanekxArcs/tabs-manager',
  issues: 'https://github.com/SanekxArcs/tabs-manager/issues',
  changelog: 'https://github.com/SanekxArcs/tabs-manager/blob/main/CHANGELOG.md',
  author: 'https://github.com/SanekxArcs',
  support: 'https://tunerfest.app/support',
} as const;

function GitHubMark(props: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor" className={props.className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

function LinkRow(props: { href: string; icon: React.ReactNode; label: string; hint: string }) {
  return (
    <a
      href={props.href}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2.5 rounded-lg border px-3 py-2 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        {props.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{props.label}</span>
        <span className="block text-[10px] text-muted-foreground">{props.hint}</span>
      </span>
      <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
    </a>
  );
}

export function AboutSettings() {
  return (
    <section aria-label={t('About Nested Tab Manager')} className="space-y-4">
      <div className="flex items-center gap-3">
        <img
          src="/icons/icon-48.png"
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-xl"
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold">Nested Tab Manager</p>
          <p className="text-[11px] text-muted-foreground">
            {t('Version {0}', [BUILD_VERSION])} {t('· Stored locally')}
          </p>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {t(
          'A local home for your tabs, projects and saved links. No account, no server, no tracking: everything stays in this browser profile.',
        )}
      </p>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold">{t('Open source')}</h3>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {t(
            'The full source code is public on GitHub under the MIT licence. Anyone can download it, build it, study it and modify it for free. Bug reports and focused pull requests are welcome.',
          )}
        </p>
        <div className="space-y-1.5">
          <LinkRow
            href={ABOUT_LINKS.repository}
            icon={<GitHubMark className="size-3.5" />}
            label={t('Source code on GitHub')}
            hint="github.com/SanekxArcs/tabs-manager"
          />
          <LinkRow
            href={ABOUT_LINKS.issues}
            icon={<Bug className="size-3.5" />}
            label={t('Report a bug or request a feature')}
            hint={t('GitHub issues')}
          />
          <LinkRow
            href={ABOUT_LINKS.changelog}
            icon={<BookOpen className="size-3.5" />}
            label={t('What changed in each version')}
            hint={t('Changelog')}
          />
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold">{t('About the author')}</h3>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {t(
            'Made by Oleksandr Dzisiak (SanekxArcs), a front-end developer from Ukraine who builds small tools that make everyday work calmer. This extension started as a personal fix for tab overload and grew into a project shared with everyone.',
          )}
        </p>
        <LinkRow
          href={ABOUT_LINKS.author}
          icon={<GitHubMark className="size-3.5" />}
          label={t('More projects by the author')}
          hint="github.com/SanekxArcs"
        />
      </div>

      <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold">
          <Heart className="size-3.5 text-primary" />
          {t('Support the project')}
        </h3>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {t(
            'The extension is free and will stay free. If it saves you time, you can support further development with a small contribution. Thank you!',
          )}
        </p>
        <Button asChild size="sm" className="w-full">
          <a href={ABOUT_LINKS.support} target="_blank" rel="noreferrer">
            <Heart className="size-3.5" />
            {t('Support the author')}
          </a>
        </Button>
        <p className="text-center text-[11px] text-muted-foreground">tunerfest.app/support</p>
      </div>
    </section>
  );
}
