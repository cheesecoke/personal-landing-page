import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { Button, HandoffLink, TextLink } from '../../primitives';
import { onDomUntil } from '../../storyWaits';
import { SiteNav } from '../SiteNav/SiteNav';
import { NextStepHint } from './NextStepHint';

/*
 * Stories rest for `IDLE` ms instead of four seconds (`debugIdleMs`, stories only): each play lasts
 * IDLE and the next step comes IDLE after it, so the tests run in about a second.
 */
const IDLE = 250;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Waits until the hint's listeners are on the page. They load with a dynamic import, which on a
 * busy machine can take longer than any fixed budget: this resolves the moment the cue is marked
 * ready, with no budget and no delay (the rest is timed from that moment).
 */
const ready = (canvasElement: HTMLElement) =>
  onDomUntil(canvasElement, () =>
    expect(canvasElement.querySelector('[data-next-step-cue]')).toHaveAttribute('data-ready'),
  );

/** Counts the plays on an element: each time `attribute` is set to `play`. */
function countPlays(element: Element, attribute: string) {
  const count = { plays: 0 };
  if (element.getAttribute(attribute) === 'play') count.plays += 1;
  new MutationObserver(() => {
    if (element.getAttribute(attribute) === 'play') count.plays += 1;
  }).observe(element, { attributes: true, attributeFilter: [attribute] });
  return count;
}

const target = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole('link', { name: 'See the projects' });

/** The Home hero pair, the primary action marked as the next step. */
function HeroPair() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button href="#projects" arrow nextStep>
        See the projects
      </Button>
      <Button href="#contact" variant="quiet">
        Get in touch
      </Button>
    </div>
  );
}

const meta = {
  title: 'Layout/NextStepHint',
  component: NextStepHint,
  args: { debugIdleMs: IDLE },
  render: (args) => (
    <>
      <HeroPair />
      <NextStepHint {...args} />
    </>
  ),
} satisfies Meta<typeof NextStepHint>;

export default meta;
type Story = StoryObj<typeof meta>;

/** As shipped: rest four seconds and the primary action's arrow eases forward under a light. */
export const Default: Story = { args: { debugIdleMs: undefined } };

/** After a rest the marked action plays its hint once, then rests. */
export const PlaysAfterRest: Story = {
  play: async ({ canvasElement }) => {
    const link = target(canvasElement);
    await expect(link).toHaveAttribute('data-next-step');
    // The rest is timed from when the listeners load: wait for them before timing it.
    await ready(canvasElement);
    await waitFor(() => expect(link).toHaveAttribute('data-next-step-hint', 'play'), {
      timeout: IDLE * 6,
    });
    await waitFor(() => expect(link).not.toHaveAttribute('data-next-step-hint'), {
      timeout: IDLE * 4,
    });
  },
};

/**
 * Moving the pointer keeps restarting the rest; the hint waits for a full rest after it. The rest
 * here is a whole second against moves every eighth of one, so a timer that fires late on a busy
 * machine cannot open a real gap between moves.
 */
export const ActivityResets: Story = {
  args: { debugIdleMs: 1000 },
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    const link = target(canvasElement);
    const count = countPlays(link, 'data-next-step-hint');
    for (let step = 0; step < 12; step += 1) {
      window.dispatchEvent(new PointerEvent('pointermove'));
      await pause(125);
    }
    await expect(count.plays).toBe(0);
    await onDomUntil(link, () => expect(count.plays).toBe(1));
  },
};

/** One pass: a page with one step hints it once, then is quiet. */
export const OnePass: Story = {
  play: async ({ canvasElement }) => {
    const count = countPlays(target(canvasElement), 'data-next-step-hint');
    await waitFor(() => expect(count.plays).toBe(1), { timeout: IDLE * 6 });
    await pause(IDLE * 8);
    await expect(count.plays).toBe(1);
  },
};

/**
 * Several steps: they hint in page order, one per rest, each once. Moving the pointer pauses the
 * walk; it carries on with the next step.
 */
export const WalksInOrder: Story = {
  render: (args) => (
    <div className="flex flex-col items-start gap-6">
      <Button href="#projects" arrow nextStep>
        See the projects
      </Button>
      <TextLink href="#about" size="body" nextStep>
        About
      </TextLink>
      <TextLink href="#contact" size="body" nextStep>
        Contact
      </TextLink>
      <NextStepHint {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const order: string[] = [];
    const steps = ['See the projects', 'About', 'Contact'].map((name) => {
      const link = canvas.getByRole('link', { name });
      new MutationObserver(() => {
        if (link.getAttribute('data-next-step-hint') === 'play') order.push(name);
      }).observe(link, { attributes: true, attributeFilter: ['data-next-step-hint'] });
      return link;
    });
    await ready(canvasElement);
    await waitFor(() => expect(order).toEqual(['See the projects']), { timeout: IDLE * 6 });
    window.dispatchEvent(new PointerEvent('pointermove'));
    await waitFor(() => expect(order).toEqual(['See the projects', 'About']), {
      timeout: IDLE * 8,
    });
    await waitFor(() => expect(order).toEqual(['See the projects', 'About', 'Contact']), {
      timeout: IDLE * 8,
    });
    await pause(IDLE * 8);
    await expect(order).toHaveLength(3);
    await expect(steps.every((link) => !link.hasAttribute('data-next-step-hint'))).toBe(true);
  },
};

/** Hovering one step takes it out of the walk; the others still hint. */
export const EngagedStepLeaves: Story = {
  render: WalksInOrder.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const order: string[] = [];
    for (const name of ['See the projects', 'About', 'Contact']) {
      const link = canvas.getByRole('link', { name });
      new MutationObserver(() => {
        if (link.getAttribute('data-next-step-hint') === 'play') order.push(name);
      }).observe(link, { attributes: true, attributeFilter: ['data-next-step-hint'] });
    }
    await ready(canvasElement);
    const about = canvas.getByRole('link', { name: 'About' });
    await userEvent.hover(about);
    await userEvent.unhover(about);
    await waitFor(() => expect(order).toEqual(['See the projects', 'Contact']), {
      timeout: IDLE * 12,
    });
  },
};

/** Once the visitor has hovered the action it is never hinted again. */
export const NotAfterHover: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    const link = target(canvasElement);
    const count = countPlays(link, 'data-next-step-hint');
    await userEvent.hover(link);
    await userEvent.unhover(link);
    await pause(IDLE * 6);
    await expect(count.plays).toBe(0);
  },
};

/** Nor after it has had focus, even once focus has gone. */
export const NotAfterFocus: Story = {
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    const link = target(canvasElement);
    const count = countPlays(link, 'data-next-step-hint');
    link.focus();
    link.blur();
    await pause(IDLE * 6);
    await expect(count.plays).toBe(0);
  },
};

/** Nor after it has been used. */
export const NotAfterClick: Story = {
  render: (args) => (
    <>
      <Button arrow nextStep>
        Back to the map
      </Button>
      <NextStepHint {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    const button = within(canvasElement).getByRole('button', { name: 'Back to the map' });
    const count = countPlays(button, 'data-next-step-hint');
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await pause(IDLE * 6);
    await expect(count.plays).toBe(0);
  },
};

/** Under reduced motion there is no hint at all. */
export const Reduced: Story = {
  globals: { motion: 'reduce' },
  play: async ({ canvasElement }) => {
    const count = countPlays(target(canvasElement), 'data-next-step-hint');
    await pause(IDLE * 6);
    await expect(count.plays).toBe(0);
  },
};

/** Nothing plays while a dialog is open (the phone menu and the Portal dive are dialogs too). */
export const NotWhileDialogOpen: Story = {
  render: (args) => (
    <>
      <HeroPair />
      {/* Open without taking focus, so only the open dialog holds the hint back. */}
      <dialog open aria-label="A dialog over the page" className="bg-surface p-6 text-primary">
        A dialog over the page.
      </dialog>
      <NextStepHint {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const link = canvasElement.querySelector('[data-next-step]')!;
    const count = countPlays(link, 'data-next-step-hint');
    await pause(IDLE * 6);
    await expect(count.plays).toBe(0);
  },
};

/**
 * The action below the fold: a quiet line and chevron at the bottom centre fades in and drifts
 * down. Scrolling ends it; once the action is on screen, the in-place hint takes over.
 */
export const ScrollCue: Story = {
  parameters: { layout: 'fullscreen' },
  render: (args) => (
    <>
      <div style={{ height: '160vh' }} />
      <div className="px-6 pb-16">
        <HandoffLink href="#next" label="Next" variant="page" nextStep>
          Contact
        </HandoffLink>
      </div>
      <NextStepHint {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    await ready(canvasElement);
    window.scrollTo(0, 0);
    const cue = canvasElement.querySelector('[data-next-step-cue]')!;
    const link = within(canvasElement).getByRole('link', { name: 'Contact' });
    await expect(cue).toHaveAttribute('aria-hidden', 'true');
    await waitFor(() => expect(cue).toHaveAttribute('data-cue', 'play'), { timeout: IDLE * 6 });
    link.scrollIntoView({ block: 'center' });
    await waitFor(() => expect(cue).not.toHaveAttribute('data-cue'));
    await waitFor(() => expect(link).toHaveAttribute('data-next-step-hint', 'play'), {
      timeout: IDLE * 8,
    });
    window.scrollTo(0, 0);
  },
};

/** No cue when the action is already on screen: the hint plays in place. */
export const NoCueInView: Story = {
  play: async ({ canvasElement }) => {
    const cue = countPlays(canvasElement.querySelector('[data-next-step-cue]')!, 'data-cue');
    const hint = countPlays(target(canvasElement), 'data-next-step-hint');
    await waitFor(() => expect(hint.plays).toBe(1), { timeout: IDLE * 6 });
    await expect(cue.plays).toBe(0);
  },
};

/** The hand-off link as the next step: its long arrow reaches further. */
export const OnHandoffLink: Story = {
  render: (args) => (
    <>
      <HandoffLink href="#projects" label="Next" variant="home" nextStep>
        Projects
      </HandoffLink>
      <NextStepHint {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'Projects' });
    await waitFor(() => expect(link).toHaveAttribute('data-next-step-hint', 'play'), {
      timeout: IDLE * 6,
    });
  },
};

/** A text link as the next step: only its arrow moves. */
export const OnTextLink: Story = {
  render: (args) => (
    <>
      <TextLink href="#about" size="body">
        More about the work
      </TextLink>
      <br />
      <TextLink href="#projects" size="body" nextStep>
        All projects
      </TextLink>
      <NextStepHint {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'All projects' });
    await waitFor(() => expect(link).toHaveAttribute('data-next-step-hint', 'play'), {
      timeout: IDLE * 6,
    });
  },
};

/** A page like Home: its own action first, then two header links, in the order the marks give. */
function HeaderAndPage(args: { debugIdleMs?: number }) {
  return (
    <>
      <SiteNav
        name="Chase Cole"
        label="Site"
        menu={{ open: 'Menu', close: 'Close', home: 'Home' }}
        items={[
          { label: 'Projects', href: '/projects' },
          { label: 'About', href: '/about' },
          { label: 'Contact', href: '/contact' },
        ]}
        current="/"
        nextSteps={{ '/about': 2, '/contact': 3 }}
      />
      <div className="p-6">
        <Button href="/projects" arrow nextStep={1}>
          See the projects
        </Button>
      </div>
      <NextStepHint {...args} />
    </>
  );
}

/** Records the order steps hint in, by link text. */
function recordOrder(canvasElement: HTMLElement) {
  const order: string[] = [];
  for (const step of canvasElement.querySelectorAll('[data-next-step]')) {
    new MutationObserver(() => {
      if (step.getAttribute('data-next-step-hint') === 'play') order.push(step.textContent ?? '');
    }).observe(step, { attributes: true, attributeFilter: ['data-next-step-hint'] });
  }
  return order;
}

const VISITED = 'cwc-visited';
const setVisited = (paths: string[] | null) => {
  try {
    if (paths) sessionStorage.setItem(VISITED, JSON.stringify(paths));
    else sessionStorage.removeItem(VISITED);
  } catch {
    // No storage in this browser: the stories below still run in page order.
  }
};

/**
 * The page's action, then About and Contact in the header: the order comes from the marks (1, 2,
 * 3), not from where they sit on the page.
 */
export const HeaderSteps: Story = {
  parameters: { layout: 'fullscreen' },
  globals: { viewport: { value: 'desktop' } },
  render: (args) => <HeaderAndPage {...args} />,
  beforeEach: () => {
    setVisited(null);
    return () => setVisited(null);
  },
  play: async ({ canvasElement }) => {
    const order = recordOrder(canvasElement);
    await ready(canvasElement);
    await waitFor(() => expect(order).toEqual(['See the projects', 'About', 'Contact']), {
      timeout: IDLE * 14,
    });
  },
};

/** A destination already visited this session goes to the back of the walk. */
export const VisitedGoLast: Story = {
  ...HeaderSteps,
  beforeEach: () => {
    setVisited(['/about']);
    return () => setVisited(null);
  },
  play: async ({ canvasElement }) => {
    const order = recordOrder(canvasElement);
    await ready(canvasElement);
    await waitFor(() => expect(order).toEqual(['See the projects', 'Contact', 'About']), {
      timeout: IDLE * 14,
    });
  },
};

/** On a phone the header links sit in the closed menu: they are passed over, and only the page's own action hints. */
export const HeaderStepsOnPhone: Story = {
  ...HeaderSteps,
  globals: { viewport: { value: 'phone' } },
  play: async ({ canvasElement }) => {
    const order = recordOrder(canvasElement);
    await ready(canvasElement);
    await waitFor(() => expect(order).toEqual(['See the projects']), { timeout: IDLE * 6 });
    await pause(IDLE * 10);
    await expect(order).toEqual(['See the projects']);
  },
};

/**
 * One step per destination: a hand-off to Contact (1) with Contact also marked in the header (3).
 * The header's Contact is left out; the walk is the hand-off, then About.
 */
export const OneStepPerDestination: Story = {
  ...HeaderSteps,
  render: (args) => (
    <>
      <SiteNav
        name="Chase Cole"
        label="Site"
        menu={{ open: 'Menu', close: 'Close', home: 'Home' }}
        items={[
          { label: 'Projects', href: '/projects' },
          { label: 'About', href: '/about' },
          { label: 'Contact', href: '/contact' },
        ]}
        current="/about"
        nextSteps={{ '/about': 2, '/contact': 3 }}
      />
      <div className="p-6">
        <HandoffLink href="/contact" label="Next" variant="project" nextStep={1}>
          Get in touch
        </HandoffLink>
      </div>
      <NextStepHint {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const order = recordOrder(canvasElement);
    await ready(canvasElement);
    await waitFor(() => expect(order).toEqual(['Get in touch', 'About']), { timeout: IDLE * 10 });
    await pause(IDLE * 8);
    await expect(order).toEqual(['Get in touch', 'About']);
  },
};

/**
 * A lead rule, as on a project page: another project was already seen this session, so About
 * leads and the page's own step (the hero here) follows.
 */
export const LeadAfterSection: Story = {
  ...HeaderSteps,
  args: { debugIdleMs: IDLE, leadSection: '/projects/', leadTo: '/about' },
  beforeEach: () => {
    setVisited(['/projects/pas']);
    return () => setVisited(null);
  },
  play: async ({ canvasElement }) => {
    const order = recordOrder(canvasElement);
    await ready(canvasElement);
    await waitFor(() => expect(order).toEqual(['About', 'See the projects', 'Contact']), {
      timeout: IDLE * 14,
    });
  },
};
