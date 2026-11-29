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
import { leadApplies, leadWith, pathOf, visitPage, type NextStepLead } from './visited';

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

/** Starts the hint on the page; returns the clean-up. `cue` is the scroll cue's element. */
export function startNextStepHint(
  cue: HTMLElement,
  debugIdleMs?: number,
  lead?: NextStepLead,
): () => void {
  const visited = visitPage();
  // The steps by their place (`data-next-step`), equal places in page order (the sort is stable),
  // one per destination: a later step to the same page (the header's Contact after a hand-off to
  // Contact) is left out. A step's id is its index here.
  // A destination is the page and any anchor on it (`/about`, `/projects#index`).
  const dest = (element: Element) => {
    const href = element.getAttribute('href') ?? '';
    return pathOf(href) + new URL(href, location.href).hash;
  };
  const targets: HTMLElement[] = [];
  for (const element of [...document.querySelectorAll<HTMLElement>(TARGET)].sort(
    (a, b) => Number(a.dataset.nextStep) - Number(b.dataset.nextStep),
  )) {
    if (!targets.some((kept) => dest(kept) === dest(element))) targets.push(element);
  }
  // Engaging any marked link to a step's page engages that step.
  const idOf = (element: Element) =>
    String(targets.findIndex((kept) => dest(kept) === dest(element)));
  const ids = targets.map((_, index) => String(index));
  // Steps to a page already seen this session go to the back.
  const seen = ids.filter((id) =>
    visited.has(pathOf(targets[Number(id)]!.getAttribute('href') ?? '')),
  );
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
    // The page's lead rule can then move one step to the front.
    leadWith(
      visitedLast(ids, seen),
      leadApplies(lead, visited, pathOf(location.href))
        ? ids.find((id) => pathOf(targets[Number(id)]!.getAttribute('href') ?? '') === lead!.to)
        : undefined,
    ),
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
