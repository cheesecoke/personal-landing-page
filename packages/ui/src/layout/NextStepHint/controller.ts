/**
 * The next-step hint's clock, without the DOM: it walks the page's next steps in order, one hint
 * per rest. The page feeds it the visitor's activity; it asks the page, at the moment it would
 * play, whether a hint is welcome and where each step is.
 *
 * Rules
 * - Resting: no activity for `idle` ms. Any activity restarts that clock.
 * - The steps play in order, one pass: the first after a rest; while the visitor keeps resting,
 *   the next `gap` ms after the last one ended. Activity in between pauses the walk; it carries on
 *   with the next step after the next rest. After the last step the page is quiet.
 * - A step on screen plays its in-place hint. A step below the fold plays the scroll cue, once, if
 *   the page can scroll and the visitor has not scrolled for `cueQuiet` ms (until then it waits).
 *   The cue keeps the step: scrolled into view, it hints in place on the next turn; still below
 *   the fold on its next turn, it is passed over. A step out of reach (hidden, inside a closed
 *   menu, scrolled past) is skipped at once and the next plays in its place.
 * - Nothing plays while `canHint()` says no (hidden tab, open dialog, reduced motion, a page
 *   transition, keyboard focus being read): the walk waits.
 * - A step the visitor has hovered, focused or used (`engage`) leaves the walk; the rest go on.
 * - No timer runs while the page is hidden; showing it again starts a fresh rest.
 */

export type NextStepKind = 'hint' | 'cue';

/** Where a step is: on screen, below the fold, or neither (above, hidden, absent). */
export type NextStepPlacement = 'inView' | 'below' | 'away';

export interface NextStepTimings {
  /** Rest before a hint. */
  idle: number;
  /** While the visitor keeps resting: from the end of one hint to the start of the next. */
  gap: number;
  /** No scroll for this long before the scroll cue may play. */
  cueQuiet: number;
  /** How long the in-place hint plays. */
  hint: number;
  /** How long the scroll cue plays. */
  cue: number;
}

export interface NextStepEnv {
  /** Whether a hint is welcome right now. */
  canHint(): boolean;
  placement(step: string): NextStepPlacement;
  /** Whether the page can scroll (the cue points at somewhere you can go). */
  canScroll(): boolean;
  play(kind: NextStepKind, step: string): void;
  stop(kind: NextStepKind, step: string): void;
}

export interface NextStepController {
  /** The visitor did something. `scroll` also counts as a recent scroll and ends a cue. */
  activity(kind?: 'scroll' | 'other'): void;
  /** The visitor hovered, focused or used this step: it leaves the walk. */
  engage(step: string): void;
  /** The page was hidden (`true`) or shown again (`false`). */
  hidden(isHidden: boolean): void;
  /** Stop for good (unmount). */
  destroy(): void;
}

/**
 * The steps in page order, with the ones whose destination was already visited moved to the back
 * (their order kept). `visited` holds step ids.
 */
export function visitedLast(steps: readonly string[], visited: Iterable<string>): string[] {
  const seen = new Set(visited);
  return [...steps.filter((step) => !seen.has(step)), ...steps.filter((step) => seen.has(step))];
}

/** Walks `steps` (ids, in the order to hint them) once. */
export function createNextStepController(
  env: NextStepEnv,
  timings: NextStepTimings,
  steps: readonly string[],
  startHidden = false,
): NextStepController {
  const queue = [...steps];
  // Steps the scroll cue has already pointed at: it points once per step.
  const cued = new Set<string>();
  let lastActivity = Date.now();
  let lastScroll = -Infinity;
  let lastEnd = -Infinity;
  let isHidden = startHidden;
  let playing: { kind: NextStepKind; step: string } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;

  const clear = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  const stopPlaying = () => {
    clearTimeout(stopTimer);
    stopTimer = undefined;
    if (playing) {
      env.stop(playing.kind, playing.step);
      lastEnd = Date.now();
    }
    playing = null;
  };

  function schedule(at = Math.max(lastActivity + timings.idle, lastEnd + timings.gap)) {
    clear();
    if (queue.length === 0 || isHidden || playing) return;
    timer = setTimeout(tick, Math.max(0, at - Date.now()));
  }

  function play(kind: NextStepKind, step: string) {
    // A hint uses its step up. A cue does not: the step hints in place once it is scrolled to.
    if (kind === 'hint') queue.shift();
    else cued.add(step);
    playing = { kind, step };
    env.play(kind, step);
    stopTimer = setTimeout(() => {
      stopPlaying();
      schedule();
    }, timings[kind]);
  }

  function tick() {
    timer = undefined;
    const now = Date.now();
    // Activity since the timer was set: wait for the rest of the new rest.
    if (now < lastActivity + timings.idle || now < lastEnd + timings.gap) return schedule();
    if (!env.canHint()) return schedule(now + timings.idle);
    // Out-of-reach steps are skipped at once: the next one in reach plays in their place.
    while (queue.length > 0) {
      const step = queue[0]!;
      const placement = env.placement(step);
      if (placement === 'inView') return play('hint', step);
      if (placement === 'below' && env.canScroll() && !cued.has(step)) {
        if (now >= lastScroll + timings.cueQuiet) return play('cue', step);
        return schedule(lastScroll + timings.cueQuiet);
      }
      // Out of reach, or still below the fold after its cue: on to the next step.
      queue.shift();
    }
  }

  schedule();

  function end() {
    queue.length = 0;
    clear();
    stopPlaying();
  }

  return {
    activity(kind = 'other') {
      lastActivity = Date.now();
      if (kind === 'scroll') {
        lastScroll = lastActivity;
        if (playing?.kind === 'cue') stopPlaying();
      }
      // The pending timer re-checks the clock when it fires; only start one if none is pending.
      if (timer === undefined) schedule();
    },
    engage(step) {
      const index = queue.indexOf(step);
      if (index >= 0) queue.splice(index, 1);
      if (playing?.step === step) {
        stopPlaying();
        schedule();
      }
      if (queue.length === 0) clear();
    },
    hidden(next) {
      isHidden = next;
      if (next) {
        clear();
        stopPlaying();
      } else {
        lastActivity = Date.now();
        schedule();
      }
    },
    destroy: end,
  };
}
