import { navItems } from '../paths';

/**
 * The shell's own words: the accessible names it needs on every page. The name, role, copyright
 * and address come from hand content (`site.json`), through the root loader.
 * TODO(content): these have no home in hand content yet.
 */
export const site = {
  navLabel: 'Site',
  skipLabel: 'Skip to content',
  lastUpdateLabel: 'Last update',
  /** Read out with the nav's release ring, so colour is not the only signal. */
  releaseRingLabel: 'New release',
  /** The phone menu: its open and close buttons, and the Home row at the top of its list. */
  menu: { open: 'Menu', close: 'Close', home: 'Home' },
  /** The header's sound button: a fixed name with `aria-pressed`; the tooltip says how it is now. */
  sound: { label: 'Sound', on: 'Sound on', off: 'Sound off', unavailable: 'Sound unavailable' },
} as const;

/** The key that turns the site's sound on and off from anywhere (not while typing). */
export const SOUND_SHORTCUT = 'm';

/** Pages that are not open yet are set quieter in the nav and footer. */
const quiet: ReadonlySet<string> = new Set(['/beyond']);

export const shellLinks = navItems.map((item) => ({
  label: item.label,
  href: item.to,
  quiet: quiet.has(item.to),
}));

const ringedLinks = shellLinks.map((link) =>
  link.href === '/projects' ? { ...link, ring: { label: site.releaseRingLabel } } : link,
);

/** The header nav's items: with the release ring after Projects while a release is new. */
export const navLinks = (releaseRing: boolean) => (releaseRing ? ringedLinks : shellLinks);

/** About, then Contact, after the page's own step: the way on from the work. */
const toAboutThenContact = { '/about': 2, '/contact': 3 } as const;

/** Projects in the header, after the page's hand-off to Contact. */
const toProjects = { '/projects': 2 } as const;

/** A page that is not on the site: the site name, home, is the way on. */
const toHome = { '/': 1 } as const;

/**
 * The header links that are a page's next steps, by `href`, with their place in the page's order.
 * The page's own step (its main action) is first; these follow.
 */
export function navSteps(pathname: string): Readonly<Record<string, number>> | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/' || path === '') return toAboutThenContact;
  // Projects, every project page and the job page.
  if (path === '/projects' || path.startsWith('/projects/') || path.startsWith('/work/')) {
    return toAboutThenContact;
  }
  if (path === '/about' || path === '/beyond') return toProjects;
  // Contact's step is its portal, in the page.
  if (path === '/contact') return undefined;
  // Any other path is the 404 page.
  return currentNavHref(path) === undefined ? toHome : undefined;
}

/**
 * A page's lead rule for the walk: on a project page, once the visitor has seen another project
 * page this session, About leads and the next-project hand-off follows. Elsewhere, none.
 */
export function navLead(pathname: string): { section: string; to: string } | undefined {
  const path = pathname.replace(/\/+$/, '');
  return path.startsWith('/projects/') ? { section: '/projects/', to: '/about' } : undefined;
}

/**
 * Which nav item a URL belongs to: Home for `/`, Projects for every project page, About for the
 * job page (it is reached from About, as its breadcrumb says), the item itself for About, Beyond
 * and Contact. Anything else (the 404 page) has none.
 */
export function currentNavHref(pathname: string): string | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/' || path === '') return '/';
  if (path.startsWith('/work/')) return '/about';
  return navItems.find((item) => path === item.to || path.startsWith(`${item.to}/`))?.to;
}

/** A date as the footer shows it ("20 Nov 2026"), from an ISO date or datetime. */
export function formatLastUpdate(iso: string): { date: string; dateTime: string } {
  const dateTime = iso.slice(0, 10);
  const date = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dateTime}T00:00:00Z`));
  return { date, dateTime };
}
