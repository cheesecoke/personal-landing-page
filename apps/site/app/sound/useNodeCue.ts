import { useCallback, useEffect, useRef } from 'react';

import type { CanopySelection } from '@cwc/canopy';

import { siteCue } from './site';

/** A node must stay lit this long before it rings: passing over one rings nothing. */
export const BELL_DWELL_MS = 150;
/** At most one bell in this long, however many nodes light up. */
export const BELL_GAP_MS = 800;
/** The same node does not ring again within this long. */
export const BELL_REPEAT_MS = 3000;

export interface BellGate {
  /** A node lit up (its id and note), or nothing is lit (`null`). */
  lit: (id: string | null, note?: number) => void;
  /** Cancels a bell that is waiting. */
  dispose: () => void;
}

export interface BellGateOptions {
  ring: (note: number) => void;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
}

/**
 * Which node lightings ring. A node rings once it has stayed lit for `BELL_DWELL_MS`; then no
 * other bell for `BELL_GAP_MS` (a node rested on inside the gap rings when the gap ends, if it is
 * still lit), and the same node not again for `BELL_REPEAT_MS`. A sweep across the tree gives an
 * occasional bell, not a run of them.
 */
export function createBellGate({
  ring,
  now = () => performance.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
}: BellGateOptions): BellGate {
  let lastAt = -Infinity;
  let lastId: string | null = null;
  let timer: unknown = null;

  const cancel = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
  };

  const tryRing = (id: string, note: number) => {
    timer = null;
    const t = now();
    if (id === lastId && t - lastAt < BELL_REPEAT_MS) return;
    const wait = lastAt + BELL_GAP_MS - t;
    if (wait > 0) {
      timer = setTimer(() => tryRing(id, note), wait);
      return;
    }
    lastAt = t;
    lastId = id;
    ring(note);
  };

  return {
    lit: (id, note = 0) => {
      cancel();
      if (id) timer = setTimer(() => tryRing(id, note), BELL_DWELL_MS);
    },
    dispose: cancel,
  };
}

/**
 * For `<Canopy onSelectionChange>`: a node lighting up (hovered, focused or opened) may ring its
 * own note, the node's place in the tree picking it, through the bell gate above.
 */
export function useNodeCue(nodes: readonly { id: string }[]) {
  const shown = useRef<string | null>(null);
  const order = useRef(nodes);
  const gate = useRef<BellGate | null>(null);
  useEffect(() => {
    order.current = nodes;
  }, [nodes]);
  useEffect(() => {
    const g = createBellGate({ ring: (note) => siteCue('node', note) });
    gate.current = g;
    return () => {
      g.dispose();
      gate.current = null;
    };
  }, []);
  return useCallback((selection: CanopySelection) => {
    const id = selection.hover ?? selection.active;
    if (id === shown.current) return;
    shown.current = id;
    const note = Math.max(
      0,
      order.current.findIndex((node) => node.id === id),
    );
    gate.current?.lit(id, note);
  }, []);
}
