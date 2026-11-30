/*
 * Waits for stories (play functions only; nothing here ships).
 *
 * Much of what the stories check only changes when the browser renders a frame: a transition
 * starting, an IntersectionObserver reporting, a scroll handler throttled to animation frames. On a
 * busy machine frames can be far apart, so `waitFor`'s fixed time budget (1 s) races the renderer.
 * These waits count frames instead of milliseconds.
 */

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Runs `assertion` once per rendered frame until it passes. After `maxFrames` frames (ten seconds
 * at 60 fps; longer on a slow machine, since it counts frames) it throws the assertion's own error.
 */
export async function eachFrameUntil(assertion: () => unknown, maxFrames = 600): Promise<void> {
  for (let frame = 0; ; frame += 1) {
    try {
      await assertion();
      return;
    } catch (error) {
      if (frame >= maxFrames) throw error;
    }
    await nextFrame();
  }
}

/**
 * Resolves as soon as `assertion` passes, checking now and then on every DOM change under `root`
 * (attributes, children, text). For state the page writes to the DOM from script, on its own
 * schedule (a lazy module that loads, a timer that fires): no time budget, and no frame of delay.
 */
export function onDomUntil(root: Node, assertion: () => unknown): Promise<void> {
  return new Promise((resolve) => {
    const passes = () => {
      try {
        assertion();
        return true;
      } catch {
        return false;
      }
    };
    if (passes()) return resolve();
    const observer = new MutationObserver(() => {
      if (!passes()) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(root, {
      attributes: true,
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
}

/**
 * Resolves once `element` has no running animations or transitions. A transition that is replaced
 * by a new one (its target changed) is cancelled, and its `finished` promise rejects with an
 * AbortError: that is not a failure, so it is skipped and the replacement is waited for instead.
 */
export async function settled(element: Element): Promise<void> {
  while (element.getAnimations().some((animation) => animation.playState === 'running')) {
    await Promise.all(
      element.getAnimations().map((animation) => animation.finished.catch(() => {})),
    );
  }
}
