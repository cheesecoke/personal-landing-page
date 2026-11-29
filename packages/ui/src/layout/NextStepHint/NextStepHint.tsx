import { useEffect, useRef } from 'react';

import styles from './NextStepHint.module.css';

export interface NextStepHintProps {
  /**
   * Stories and tests only: rest this long (ms) instead of the token's four seconds. The gap
   * between steps and the play lengths scale with it. The site never passes it.
   */
  debugIdleMs?: number;
  /**
   * Changes with the page (the pathname). Rendered once in a persistent shell, the hint starts
   * afresh on each page with that page's steps.
   */
  pageKey?: string;
  /**
   * With `leadTo`: once the visitor has seen another page whose path starts with `leadSection` this
   * session, the step to `leadTo` leads this page's walk (unless `leadTo` was seen too).
   */
  leadSection?: string;
  leadTo?: string;
}

/**
 * The page's next steps, hinted in order when the visitor rests. Mark the actions with `nextStep`
 * (Button, HandoffLink, TextLink; `nextSteps` on SiteNav for header links) and render this once,
 * in the shell. After about four seconds without a pointer, key, wheel, scroll or touch, the first
 * step plays its hint; while the visitor keeps resting the next follows four seconds after it ends.
 * Each step hints once, then the page is quiet. Hovering, focusing or using a step takes it out of
 * the walk. Steps to a page already visited this session go last.
 *
 * A step below the fold draws a quiet scroll cue instead: a thin line and chevron at the bottom
 * centre that fades in, drifts down a few pixels and fades out. It is decoration (`aria-hidden`)
 * and never takes a click. A step that is not on screen at all (a header link inside the closed
 * phone menu) is passed over.
 *
 * Nothing plays under reduced motion, while the tab is hidden, while a dialog (the phone menu, the
 * Portal dive) is open, during a page transition, or while a keyboard reader's focus is showing.
 * Focus never moves and nothing is announced.
 */
export function NextStepHint({ debugIdleMs, pageKey, leadSection, leadTo }: NextStepHintProps) {
  const cueRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // The clock and listeners load after hydration: nothing of them is in the page's first JS.
    let stop: (() => void) | undefined;
    let gone = false;
    void import('./start').then(({ startNextStepHint }) => {
      if (!gone && cueRef.current) {
        const lead = leadSection && leadTo ? { section: leadSection, to: leadTo } : undefined;
        stop = startNextStepHint(cueRef.current, debugIdleMs, lead);
      }
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [debugIdleMs, pageKey, leadSection, leadTo]);

  return (
    <span ref={cueRef} aria-hidden="true" data-next-step-cue="" className={styles.cue}>
      <svg width="12" height="34" viewBox="0 0 12 34" fill="none" className={styles.cueArt}>
        <path d="M6 1v30" className={styles.cueLine} />
        <path d="M1.5 27.5 6 32l4.5-4.5" className={styles.cueHead} />
      </svg>
    </span>
  );
}
