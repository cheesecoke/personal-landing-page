/*
 * The pages seen this session, for putting steps to them last. Kept in sessionStorage; without it
 * (a private window, blocked site data) only the page in view counts as seen.
 */

export const VISITED_KEY = 'cwc-visited';

/** A path as the visited list keeps it: no trailing slash, no query or hash. */
export const pathOf = (href: string) => {
  const path = new URL(href, location.href).pathname;
  return path.length > 1 ? path.replace(/\/+$/, '') : path;
};

/**
 * Notes this page in the session's visited list and returns the list. Without storage (private
 * windows, blocked site data) it is this page alone.
 */
export function visitPage(): Set<string> {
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

/**
 * A page's lead rule: once the session has seen another page under `section`, the step to `to`
 * leads the walk (on project pages: after one project, About comes before the next project).
 */
export interface NextStepLead {
  /** A path prefix (`/projects/`). */
  section: string;
  /** The destination that then leads (`/about`). */
  to: string;
}

/**
 * Whether `lead` applies on the page at `current`: another page under its section was seen this
 * session, and its destination was not (a visited page stays at the back). Without storage only
 * the page in view is known, so it never applies.
 */
export function leadApplies(
  lead: NextStepLead | undefined,
  visited: ReadonlySet<string>,
  current: string,
): boolean {
  if (!lead || visited.has(lead.to)) return false;
  return [...visited].some((path) => path !== current && path.startsWith(lead.section));
}

/** `order` with `step` moved to the front (unchanged when it is not there). */
export function leadWith(order: readonly string[], step: string | undefined): string[] {
  if (step === undefined || !order.includes(step)) return [...order];
  return [step, ...order.filter((id) => id !== step)];
}
