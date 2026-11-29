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
