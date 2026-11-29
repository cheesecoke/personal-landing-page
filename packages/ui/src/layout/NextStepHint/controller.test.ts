import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createNextStepController,
  visitedLast,
  type NextStepEnv,
  type NextStepPlacement,
} from './controller';

const timings = { idle: 6000, gap: 6000, cueQuiet: 12000, hint: 1600, cue: 2000 };

function setup(
  steps: readonly string[] = ['projects', 'about', 'contact'],
  options: { canHint?: boolean; canScroll?: boolean } = {},
) {
  const state = { canHint: true, canScroll: true, ...options };
  const placements: Record<string, NextStepPlacement> = {};
  const plays: string[] = [];
  const stops: string[] = [];
  const env: NextStepEnv = {
    canHint: () => state.canHint,
    placement: (step) => placements[step] ?? 'inView',
    canScroll: () => state.canScroll,
    play: (kind, step) => plays.push(`${kind}:${step}`),
    stop: (kind, step) => stops.push(`${kind}:${step}`),
  };
  const controller = createNextStepController(env, timings, steps);
  return { controller, plays, stops, state, placements };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createNextStepController', () => {
  it('plays the first step once the visitor has rested for the idle time, then stops it', () => {
    const { plays, stops } = setup();
    vi.advanceTimersByTime(5999);
    expect(plays).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(plays).toEqual(['hint:projects']);
    vi.advanceTimersByTime(1600);
    expect(stops).toEqual(['hint:projects']);
  });

  it('walks the steps in order, a gap after each hint ends, one pass, then is quiet', () => {
    const { controller, plays } = setup();
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual(['hint:projects']);
    // The hint ends at 7.6s; the next starts 6s later.
    vi.advanceTimersByTime(1600 + 5999);
    expect(plays).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(plays).toEqual(['hint:projects', 'hint:about']);
    vi.advanceTimersByTime(1600 + 6000);
    expect(plays).toEqual(['hint:projects', 'hint:about', 'hint:contact']);
    vi.advanceTimersByTime(120_000);
    controller.activity();
    vi.advanceTimersByTime(120_000);
    expect(plays).toHaveLength(3);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('restarts the idle clock on any activity, and carries on with the next step', () => {
    const { controller, plays } = setup();
    vi.advanceTimersByTime(5000);
    controller.activity();
    vi.advanceTimersByTime(5999);
    expect(plays).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(plays).toEqual(['hint:projects']);
    // Activity after the first hint: the second waits for a full rest after it.
    vi.advanceTimersByTime(4000);
    controller.activity();
    vi.advanceTimersByTime(5999);
    expect(plays).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(plays).toEqual(['hint:projects', 'hint:about']);
  });

  it('takes an engaged step out of the walk and keeps the others', () => {
    const { controller, plays } = setup();
    controller.engage('about');
    vi.advanceTimersByTime(6000);
    vi.advanceTimersByTime(1600 + 6000);
    expect(plays).toEqual(['hint:projects', 'hint:contact']);
  });

  it('stops a step engaged while it plays, and the walk goes on after the gap', () => {
    const { controller, plays, stops } = setup();
    vi.advanceTimersByTime(6500);
    controller.engage('projects');
    expect(stops).toEqual(['hint:projects']);
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual(['hint:projects', 'hint:about']);
  });

  it('is quiet once every step is engaged', () => {
    const { controller, plays } = setup(['projects']);
    controller.engage('projects');
    vi.advanceTimersByTime(60_000);
    expect(plays).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('skips a step out of reach and plays the next in its place', () => {
    const { plays, placements } = setup();
    placements.projects = 'away';
    placements.about = 'away';
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual(['hint:contact']);
    vi.advanceTimersByTime(60_000);
    expect(plays).toHaveLength(1);
  });

  it('shows the scroll cue for a step below the fold, ends it on scroll, then hints in place', () => {
    const { controller, plays, stops, placements } = setup();
    placements.projects = 'below';
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual(['cue:projects']);
    vi.advanceTimersByTime(500);
    controller.activity('scroll');
    expect(stops).toEqual(['cue:projects']);
    // Scrolled into view: after a rest the same step hints in place, then the walk goes on.
    placements.projects = 'inView';
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual(['cue:projects', 'hint:projects']);
    vi.advanceTimersByTime(1600 + 6000);
    expect(plays).toEqual(['cue:projects', 'hint:projects', 'hint:about']);
  });

  it('points the cue at a step once: still below the fold on its next turn, it is passed over', () => {
    const { plays, placements } = setup();
    placements.projects = 'below';
    vi.advanceTimersByTime(6000);
    vi.advanceTimersByTime(2000 + 6000);
    expect(plays).toEqual(['cue:projects', 'hint:about']);
  });

  it('holds the cue back while the visitor has scrolled recently', () => {
    const { controller, plays, placements } = setup();
    placements.projects = 'below';
    vi.advanceTimersByTime(1000);
    controller.activity('scroll');
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual([]);
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual(['cue:projects']);
  });

  it('skips a step below the fold on a page that cannot scroll', () => {
    const { plays, placements } = setup(['projects', 'about'], { canScroll: false });
    placements.projects = 'below';
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual(['hint:about']);
  });

  it('waits while a hint is unwelcome, without skipping, and plays after a rest once it is', () => {
    const { plays, state } = setup();
    state.canHint = false;
    vi.advanceTimersByTime(30_000);
    expect(plays).toEqual([]);
    state.canHint = true;
    vi.advanceTimersByTime(6000);
    expect(plays).toEqual(['hint:projects']);
  });

  it('runs no timers while hidden and starts a fresh rest when shown', () => {
    const { controller, plays } = setup();
    vi.advanceTimersByTime(3000);
    controller.hidden(true);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(plays).toEqual([]);
    controller.hidden(false);
    vi.advanceTimersByTime(5999);
    expect(plays).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(plays).toEqual(['hint:projects']);
  });

  it('does nothing without steps', () => {
    const { plays } = setup([]);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(plays).toEqual([]);
  });

  it('clears every timer on destroy', () => {
    const { controller } = setup();
    vi.advanceTimersByTime(6000);
    controller.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('visitedLast', () => {
  it('moves the visited steps to the back and keeps both orders', () => {
    expect(visitedLast(['projects', 'about', 'contact'], ['projects'])).toEqual([
      'about',
      'contact',
      'projects',
    ]);
    expect(visitedLast(['a', 'b', 'c', 'd'], new Set(['c', 'a']))).toEqual(['b', 'd', 'a', 'c']);
  });

  it('keeps page order when nothing was visited', () => {
    expect(visitedLast(['a', 'b'], [])).toEqual(['a', 'b']);
  });
});
