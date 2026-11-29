import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BELL_DWELL_MS, BELL_GAP_MS, BELL_REPEAT_MS, createBellGate } from './useNodeCue';

function setup() {
  const ring = vi.fn();
  const gate = createBellGate({ ring, now: () => Date.now() });
  return { ring, gate };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the tree bell gate', () => {
  it('limits: a dwell of about 150 ms, a gap of 700 to 900 ms, a repeat of a few seconds', () => {
    expect(BELL_DWELL_MS).toBe(150);
    expect(BELL_GAP_MS).toBeGreaterThanOrEqual(700);
    expect(BELL_GAP_MS).toBeLessThanOrEqual(900);
    expect(BELL_REPEAT_MS).toBeGreaterThanOrEqual(2000);
  });

  it('rings a node rested on, promptly: once it has stayed lit for the dwell', () => {
    const { ring, gate } = setup();
    gate.lit('pas', 2);
    vi.advanceTimersByTime(BELL_DWELL_MS - 1);
    expect(ring).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(ring).toHaveBeenCalledExactlyOnceWith(2);
  });

  it('rings nothing for a node the pointer only passes over', () => {
    const { ring, gate } = setup();
    gate.lit('pas', 0);
    vi.advanceTimersByTime(BELL_DWELL_MS - 50);
    gate.lit(null);
    vi.advanceTimersByTime(1000);
    expect(ring).not.toHaveBeenCalled();
  });

  it('a fast sweep across eight nodes rings at most one bell per gap', () => {
    const { ring, gate } = setup();
    // 60 ms on each node: shorter than the dwell, so none rings.
    for (let i = 0; i < 8; i += 1) {
      gate.lit(`n${i}`, i);
      vi.advanceTimersByTime(60);
    }
    gate.lit(null);
    vi.advanceTimersByTime(2000);
    expect(ring).not.toHaveBeenCalled();
    // A slower sweep (200 ms a node, past the dwell): about one bell per gap, not eight.
    for (let i = 0; i < 8; i += 1) {
      gate.lit(`m${i}`, i);
      vi.advanceTimersByTime(200);
    }
    gate.lit(null);
    expect(ring.mock.calls.length).toBeLessThanOrEqual(Math.ceil((8 * 200) / BELL_GAP_MS));
    expect(ring.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it('keeps the gap: a node rested on inside it rings when the gap ends, if still lit', () => {
    const { ring, gate } = setup();
    gate.lit('a', 0);
    vi.advanceTimersByTime(BELL_DWELL_MS);
    expect(ring).toHaveBeenCalledTimes(1);
    gate.lit('b', 1);
    vi.advanceTimersByTime(BELL_DWELL_MS);
    expect(ring).toHaveBeenCalledTimes(1);
    // The first bell rang at the end of its dwell; the gap runs from there.
    vi.advanceTimersByTime(BELL_GAP_MS - BELL_DWELL_MS - 1);
    expect(ring).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(ring).toHaveBeenLastCalledWith(1);
    // Left before the gap ended: no late bell.
    gate.lit('c', 2);
    vi.advanceTimersByTime(BELL_DWELL_MS + 10);
    gate.lit(null);
    vi.advanceTimersByTime(BELL_GAP_MS);
    expect(ring).toHaveBeenCalledTimes(2);
  });

  it('does not ring the same node twice in a row within a few seconds', () => {
    const { ring, gate } = setup();
    gate.lit('a', 0);
    vi.advanceTimersByTime(BELL_DWELL_MS);
    gate.lit(null);
    vi.advanceTimersByTime(BELL_GAP_MS);
    gate.lit('a', 0);
    vi.advanceTimersByTime(BELL_DWELL_MS);
    expect(ring).toHaveBeenCalledTimes(1);
    gate.lit(null);
    vi.advanceTimersByTime(BELL_REPEAT_MS);
    gate.lit('a', 0);
    vi.advanceTimersByTime(BELL_DWELL_MS);
    expect(ring).toHaveBeenCalledTimes(2);
  });

  it('a waiting bell is cancelled on dispose', () => {
    const { ring, gate } = setup();
    gate.lit('a', 0);
    gate.dispose();
    vi.advanceTimersByTime(1000);
    expect(ring).not.toHaveBeenCalled();
  });
});
