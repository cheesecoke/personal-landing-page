import { afterEach, describe, expect, it, vi } from 'vitest';

import { pathOf, visitPage, VISITED_KEY } from './visited';

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('visitPage', () => {
  it('adds the page in view to the session list and returns every page seen', () => {
    sessionStorage.setItem(VISITED_KEY, JSON.stringify(['/']));
    window.history.replaceState(null, '', '/projects/');
    expect([...visitPage()].sort()).toEqual(['/', '/projects']);
    expect(JSON.parse(sessionStorage.getItem(VISITED_KEY)!)).toEqual(
      expect.arrayContaining(['/', '/projects']),
    );
  });

  it('counts only the page in view when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    window.history.replaceState(null, '', '/about');
    expect([...visitPage()]).toEqual(['/about']);
  });

  it('starts again from the page in view when the stored list is not a list', () => {
    sessionStorage.setItem(VISITED_KEY, '{"oops":1');
    window.history.replaceState(null, '', '/contact');
    expect([...visitPage()]).toEqual(['/contact']);
  });
});

describe('pathOf', () => {
  it('keeps the path only, without a trailing slash', () => {
    window.history.replaceState(null, '', '/projects/pas/');
    expect(pathOf('/about/?x=1#top')).toBe('/about');
    expect(pathOf('atti')).toBe('/projects/pas/atti');
    expect(pathOf('/')).toBe('/');
  });
});
