/*
 * The next-step hint's wiring to the page: the listeners, what "welcome" means, where the target
 * is. Loaded after hydration (a dynamic import in `NextStepHint`), so none of it is in a page's
 * first JS.
 */
import { duration, nudge } from '@cwc/tokens';

import {
  createNextStepController,
  visitedLast,
  type NextStepEnv,
  type NextStepPlacement,
  type NextStepTimings,
} from './controller';

const TARGET = '[data-next-step]';
const HINT_ATTR = 'data-next-step-hint';

const timingsFor = (debugIdleMs?: number): NextStepTimings =>
  debugIdleMs === undefined
    ? { ...nudge, hint: duration.hint, cue: duration['hint-cue'] }
    : {
        idle: debugIdleMs,
        gap: debugIdleMs,
        cueQuiet: debugIdleMs * 2,
        hint: debugIdleMs,
        cue: debugIdleMs,
      };

/**
 * Whether a hint is welcome: the tab is shown, motion is welcome, no page transition is running, no
 * dialog is open (the phone menu and the Portal dive are dialogs), and no keyboard reader's focus
 * ring is showing (they are reading with Tab).
 */
const welcome = () =>
  !document.hidden &&
  document.documentElement.dataset.motion !== 'reduce' &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches &&
  !(document as Document & { activeViewTransition?: unknown }).activeViewTransition &&
  !document.querySelector('dialog[open],:focus-visible:not(body,#main)');

function placementOf(target: HTMLElement | null): NextStepPlacement {
  if (!target) return 'away';
  const rect = target.getBoundingClientRect();
  if (rect.height === 0 || rect.width === 0) return 'away';
  const viewport = window.innerHeight;
  const shown = Math.min(rect.bottom, viewport) - Math.max(rect.top, 0);
  if (shown >= rect.height * nudge.inView) return 'inView';
  return rect.top > 0 ? 'below' : 'away';
}

const VISITED_KEY = 'cwc-visited';

/** A path as the visited list keeps it: no trailing slash, no query or hash. */
const pathOf = (href: string) => {
  const path = new URL(href, location.href).pathname;
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
};

/**
 * Notes this page in the session's visited list and returns the list. Without storage (private
 * windows, blocked site data) it is this page alone.
 */
function visitPage(): Set<string> {
  const visited = new Set([pathOf(location.href)]);
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(VISITED_KEY) ?? '[]');
    if (Array.isArray(stored)) for (const path of stored) visited.add(String(path));
    sessionStorage.setItem(VISITED_KEY, JSON.stringify([...visited]));
  } catch {
    // No storage: every step keeps its place.
  }
  return visited;
}

/** Starts the hint on the page; returns the clean-up. `cue` is the scroll cue's element. */
export function startNextStepHint(cue: HTMLElement, debugIdleMs?: number): () => void {
  const visited = visitPage();
  // The steps by their place (`data-next-step`), equal places in page order (the sort is stable).
  // A step's id is its index here.
  const targets = [...document.querySelectorAll<HTMLElement>(TARGET)].sort(
    (a, b) => Number(a.dataset.nextStep) - Number(b.dataset.nextStep),
  );
  const idOf = (element: Element | null) => String(targets.indexOf(element as HTMLElement));
  const ids = targets.map((_, index) => String(index));
  // Steps to a page already seen this session go to the back.
  const seen = ids.filter((id) => {
    const href = targets[Number(id)]!.getAttribute('href');
    return href !== null && visited.has(pathOf(href));
  });
  const target = (step: string) => targets[Number(step)] ?? null;
  const env: NextStepEnv = {
    canHint: welcome,
    placement: (step) => {
      const element = target(step);
      // Hovered or focused before the listeners were there: that counts as engaged.
      if (element?.matches(':hover,:focus')) {
        controller.engage(step);
        return 'away';
      }
      return placementOf(element);
    },
    canScroll: () => document.documentElement.scrollHeight - window.innerHeight > 1,
    play: (kind, step) => {
      if (kind === 'cue') cue.setAttribute('data-cue', 'play');
      else target(step)?.setAttribute(HINT_ATTR, 'play');
    },
    stop: (kind, step) => {
      if (kind === 'cue') cue.removeAttribute('data-cue');
      else target(step)?.removeAttribute(HINT_ATTR);
    },
  };
  const controller = createNextStepController(
    env,
    timingsFor(debugIdleMs),
    visitedLast(ids, seen),
    document.hidden,
  );

  const onActivity = () => controller.activity();
  const onScroll = () => controller.activity('scroll');
  const onEngage = (event: Event) => {
    const step = event.target instanceof Element ? event.target.closest(TARGET) : null;
    if (step) controller.engage(idOf(step));
  };
  const onVisibility = () => controller.hidden(document.hidden);

  const options = { passive: true, capture: true } as const;
  const activity = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
  const engage = ['pointerover', 'focusin', 'click'] as const;
  for (const type of activity) window.addEventListener(type, onActivity, options);
  for (const type of engage) document.addEventListener(type, onEngage, options);
  window.addEventListener('scroll', onScroll, options);
  document.addEventListener('visibilitychange', onVisibility);
  // Listening: stories and tests wait for this before they act.
  cue.setAttribute('data-ready', '');

  return () => {
    controller.destroy();
    for (const type of activity) window.removeEventListener(type, onActivity, options);
    for (const type of engage) document.removeEventListener(type, onEngage, options);
    window.removeEventListener('scroll', onScroll, options);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
