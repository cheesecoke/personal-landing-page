import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { Portrait } from './Portrait';
import { cyberLook, normalLook, portraitCopy } from './Portrait.fixtures';

/**
 * The portrait with its Cyberware switch. Hover the switch: he glances at it. Click it: the
 * transformation plays and the other look takes over. The stories use stand-in stills and clips
 * (blocks of colour with two moving bars); the site passes the real media.
 */
const meta = {
  title: 'Sections/Pages/Portrait',
  component: Portrait,
  args: { normal: normalLook, cyber: cyberLook, ...portraitCopy },
  decorators: [
    (Story) => (
      <div className="w-full max-w-[400px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Portrait>;

export default meta;
type Story = StoryObj<typeof meta>;

const shown = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLVideoElement>('video[data-shown]')].map(
    (video) => video.dataset.clip,
  );
const clip = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLVideoElement>(`video[data-clip="${name}"]`)!;
const wait = { timeout: 8000 };
/**
 * Records every change of the clip on show, from now on. A clip can be on show for less than one
 * polling interval (a short transformation on a busy machine), so a poll can miss it; this cannot.
 */
const recordShown = (root: HTMLElement) => {
  const seen: (string | undefined)[][] = [];
  const note = () => {
    const now = shown(root);
    if (JSON.stringify(now) !== JSON.stringify(seen.at(-1))) seen.push(now);
  };
  new MutationObserver(note).observe(root, {
    attributes: true,
    attributeFilter: ['data-shown'],
    subtree: true,
  });
  return seen;
};
/** The clips the browser may fetch ahead of playing them. */
const warm = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLVideoElement>('video[preload="auto"]')].map(
    (video) => video.dataset.clip,
  );

/**
 * Idle: the six clips are mounted over the still and the idle loop for the look plays. Only the
 * idle loop is fetched ahead; the rest wait until they are about to play.
 */
export const Idle: Story = {
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll('video').length).toBe(6), wait);
    await waitFor(() => expect(shown(canvasElement)).toEqual(['normalIdle']), wait);
    await expect(warm(canvasElement)).toEqual(['normalIdle']);
    await expect(clip(canvasElement, 'normalIdle').paused).toBe(false);
    await expect(clip(canvasElement, 'normalIdle').loop).toBe(true);
    // Every clip has the look's still as its poster.
    await expect(clip(canvasElement, 'cyberIdle').poster).toContain('data:image/svg+xml');
  },
};

/** Hover or focus the switch: the glance clip plays down to the hold and stops there. */
export const Glance: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: /Cyberware/ });
    await waitFor(() => expect(shown(canvasElement)).toEqual(['normalIdle']), wait);
    await userEvent.hover(button);
    // Reaching for the switch fetches what it plays next: the glance and the transformation.
    await waitFor(
      () => expect(warm(canvasElement)).toEqual(['normalIdle', 'normalGlance', 'toCyber']),
      wait,
    );
    await waitFor(() => expect(shown(canvasElement)).toEqual(['normalGlance']), wait);
    const glance = clip(canvasElement, 'normalGlance');
    await waitFor(() => expect(glance.paused).toBe(true), wait);
    await expect(glance.currentTime).toBeGreaterThanOrEqual(1);
    // Leaving brings the eyes back up, then the idle loop takes over again.
    await userEvent.unhover(button);
    await waitFor(() => expect(shown(canvasElement)).toEqual(['normalIdle']), wait);
  },
};

/**
 * Click the switch: the transformation plays, then the cyberware idle loop takes over. The page
 * hears the change as animated (it times a sound to the clip).
 */
export const Transform: Story = {
  args: { onLookChange: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: /Cyberware/ });
    await waitFor(() => expect(shown(canvasElement)).toEqual(['normalIdle']), wait);
    const seen = recordShown(canvasElement);
    const transform = clip(canvasElement, 'toCyber');
    const played = new Promise<void>((resolve) =>
      transform.addEventListener('playing', () => resolve(), { once: true }),
    );
    await userEvent.click(button);
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(args.onLookChange).toHaveBeenCalledTimes(1);
    await expect(args.onLookChange).toHaveBeenCalledWith('cyber', true);
    // The transformation plays, then the cyberware idle loop takes over.
    await played;
    await waitFor(() => expect(shown(canvasElement)).toEqual(['cyberIdle']), wait);
    // Some clip is on show the whole way: the still underneath never flashes through.
    await expect(seen.map((clips) => clips.join())).not.toContain('');
    await waitFor(() => expect(warm(canvasElement)).toContain('cyberIdle'), wait);
    await expect(
      within(canvasElement).getByRole('img', { name: /with cyberware/ }),
    ).toBeInTheDocument();
  },
};

/** The cyberware look from the start. */
export const Cyberware: Story = {
  args: { defaultCyber: true },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(shown(canvasElement)).toEqual(['cyberIdle']), wait);
    await expect(warm(canvasElement)).toEqual(['cyberIdle']);
  },
};

/** Reduced motion: no video at all. The switch swaps the two stills (heard as not animated). */
export const Reduced: Story = {
  globals: { motion: 'reduce' },
  args: { onLookChange: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: /Cyberware/ });
    await expect(canvasElement.querySelectorAll('video').length).toBe(0);
    const frame = canvasElement.querySelector('[data-cyber]')!;
    await expect(frame).toHaveAttribute('data-cyber', 'off');
    await userEvent.click(button);
    await expect(frame).toHaveAttribute('data-cyber', 'on');
    await expect(args.onLookChange).toHaveBeenLastCalledWith('cyber', false);
    await userEvent.click(button);
    await expect(args.onLookChange).toHaveBeenLastCalledWith('normal', false);
    await userEvent.click(button);
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(canvasElement.querySelectorAll('video').length).toBe(0);
  },
};

/** No clips passed: stills only, whatever the motion setting. */
export const StillsOnly: Story = {
  args: {
    normal: { still: normalLook.still, alt: normalLook.alt },
    cyber: { still: cyberLook.still, alt: cyberLook.alt },
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('video').length).toBe(0);
  },
};

/** Below the fold: nothing but the stills is loaded until the portrait comes near the viewport. */
export const LazyLoad: Story = {
  decorators: [
    (Story) => (
      <div>
        <div className="type-label flex h-[1600px] items-start">Scroll down</div>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    window.scrollTo(0, 0);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect(canvasElement.querySelectorAll('video').length).toBe(0);
    canvasElement.querySelector('figure')!.scrollIntoView();
    await waitFor(() => expect(canvasElement.querySelectorAll('video').length).toBe(6), wait);
    await waitFor(() => expect(shown(canvasElement)).toEqual(['normalIdle']), wait);
  },
};

export const Phone: Story = { globals: { viewport: { value: 'phone' } } };
