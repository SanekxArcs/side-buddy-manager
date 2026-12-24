import { useEffect, useRef, useState } from 'react';
import { CircleQuestionMark, Compass, X } from 'lucide-react';
import {
  closeGuide,
  dismissWelcome,
  openGuide,
  useGuideWelcome,
  useOpenGuide,
  type GuideId,
} from '../../lib/guide';
import { t } from '../../lib/i18n';
import { cn } from '../../lib/utils';
import { IconButton } from '../CompactControls';
import { Collapse, Pill, m } from '../motion';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { Num } from './art';
import { buildGuide, GUIDE_ORDER, guideMeta } from './guides';

/** The "?" at the top of a view: opens the illustrated guide for that view. */
export function GuideButton({ guide, className }: { guide: GuideId; className?: string }) {
  return (
    <IconButton
      label={t('How this view works')}
      className={className}
      onClick={() => openGuide(guide)}
    >
      <CircleQuestionMark className="size-3.5" />
    </IconButton>
  );
}

/** Shown to a newcomer in the Tabs view until dismissed or until a guide was opened. */
export function GuideWelcome() {
  const pending = useGuideWelcome();
  return (
    <Collapse open={pending} className="shrink-0">
      <div
        data-guide-welcome
        className="panel-card mx-2 mb-1.5 flex items-start gap-2 px-2.5 py-2 text-2xs leading-snug"
      >
        <Compass className="mt-px size-3.5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{t('New here?')}</span>{' '}
            {t('See what Side Buddy is for and how to use it, in pictures.')}
          </p>
          <Button size="xs" className="h-6" onClick={() => openGuide('start')}>
            {t('Show me')}
          </Button>
        </div>
        <button
          className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
          aria-label={t('Dismiss')}
          onClick={dismissWelcome}
        >
          <X className="size-3.5" />
        </button>
      </div>
    </Collapse>
  );
}

/** One dialog for every guide; any view opens it through openGuide(). */
export function GuideDialog() {
  const requested = useOpenGuide();
  // The last guide stays rendered while the dialog fades out.
  const [id, setId] = useState<GuideId>(requested ?? 'start');
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const body = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!requested) return;
    setId(requested);
    setStep(0);
    setDirection(1);
  }, [requested]);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [id, step]);

  const guide = buildGuide(id);
  const at = Math.min(step, guide.steps.length - 1);
  const current = guide.steps[at]!;
  const last = at === guide.steps.length - 1;
  const nextGuide = GUIDE_ORDER[GUIDE_ORDER.indexOf(id) + 1];
  const go = (to: number) => {
    setDirection(to > at ? 1 : -1);
    setStep(to);
  };
  const forward = () => {
    if (!last) go(at + 1);
    else if (nextGuide) openGuide(nextGuide);
    else closeGuide();
  };
  const back = () => {
    if (at > 0) go(at - 1);
  };

  return (
    <Dialog open={!!requested} onOpenChange={(open) => !open && closeGuide()}>
      <DialogContent
        data-guide={id}
        // One height for every step, so Back and Next stay under the pointer.
        className="flex h-[min(40rem,calc(100dvh-16px))] w-[calc(100%-16px)]! max-w-md! flex-col gap-0 overflow-hidden p-0"
        // Focus starts on Next, so Enter and the arrow keys walk the guide straight away.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          nextButton.current?.focus();
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') forward();
          else if (event.key === 'ArrowLeft') back();
        }}
      >
        <div className="shrink-0 space-y-2 px-4 pt-3.5 pb-2.5">
          <DialogTitle className="pr-7">{t('How it works')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('An illustrated guide to the extension, view by view.')}
          </DialogDescription>
          <nav
            aria-label={t('Guides')}
            className="scrollbar-none flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-0.5"
          >
            {GUIDE_ORDER.map((entry) => {
              const { name, icon: Icon } = guideMeta[entry];
              const active = entry === id;
              return (
                <Button
                  key={entry}
                  size="xs"
                  variant="ghost"
                  aria-label={name()}
                  title={name()}
                  aria-pressed={active}
                  className="relative isolate h-7 shrink-0 gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-transparent hover:text-foreground aria-pressed:text-foreground"
                  onClick={() => openGuide(entry)}
                >
                  {active && <Pill id="guide-tab" />}
                  <Icon className="size-3.5" />
                  <span className={active ? undefined : 'sr-only'}>{name()}</span>
                </Button>
              );
            })}
          </nav>
        </div>

        <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3">
          <m.div
            key={`${id}-${at}`}
            data-guide-step={at + 1}
            className="space-y-2.5"
            initial={{ opacity: 0, x: 10 * direction }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
          >
            {current.art}
            <div className="space-y-1">
              <p className="text-[10px] font-medium tracking-wide text-primary uppercase tabular-nums">
                {t('Step {0} of {1}', [at + 1, guide.steps.length])}
              </p>
              <h3 className="text-sm leading-snug font-semibold text-balance">{current.title}</h3>
              <p className="text-xs leading-relaxed text-foreground-secondary">{current.text}</p>
            </div>
            {current.points && (
              <ol className="space-y-1.5">
                {current.points.map((point, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs leading-relaxed">
                    <Num n={i + 1} className="mt-0.5 ring-0" />
                    <span className="min-w-0">{point}</span>
                  </li>
                ))}
              </ol>
            )}
            {current.bullets && (
              <ul className="space-y-1.5 rounded-lg bg-muted/60 px-2.5 py-2">
                {current.bullets.map((bullet, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-2xs leading-relaxed text-foreground-secondary"
                  >
                    <span className="mt-[0.45rem] size-1 shrink-0 rounded-full bg-primary" />
                    <span className="min-w-0">{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </m.div>
        </div>

        <div className="flex shrink-0 items-center gap-2 border-t px-4 py-2.5">
          <div
            className="flex min-w-0 flex-1 flex-wrap items-center gap-1"
            role="group"
            aria-label={t('Steps')}
          >
            {guide.steps.map((entry, i) => (
              <button
                key={i}
                type="button"
                aria-label={`${t('Step {0} of {1}', [i + 1, guide.steps.length])}: ${entry.title}`}
                aria-current={i === at ? 'step' : undefined}
                className="group flex h-4 items-center"
                onClick={() => go(i)}
              >
                <span
                  className={cn(
                    'h-1.5 rounded-full transition-[width,background-color] duration-200',
                    i === at
                      ? 'w-4 bg-primary'
                      : 'w-1.5 bg-muted-foreground/40 group-hover:bg-muted-foreground',
                  )}
                />
              </button>
            ))}
          </div>
          {at > 0 && (
            <Button size="xs" variant="ghost" className="h-7 px-2.5" onClick={back}>
              {t('Back')}
            </Button>
          )}
          <Button ref={nextButton} size="xs" className="h-7 max-w-[60%] px-3" onClick={forward}>
            <span className="truncate">
              {!last
                ? t('Next step')
                : nextGuide
                  ? t('Next: {0}', [guideMeta[nextGuide].name()])
                  : t('Done')}
            </span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
