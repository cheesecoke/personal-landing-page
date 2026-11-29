import { afterEach, describe, expect, it, vi } from 'vitest';

import { leadApplies, leadWith, pathOf, visitPage, VISITED_KEY } from './visited';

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

describe('leadApplies', () => {
  const lead = { section: '/projects/', to: '/about' };

  it('applies once another page in the section was seen', () => {
    const visited = new Set(['/', '/projects', '/projects/pas', '/projects/duo-decide']);
    expect(leadApplies(lead, visited, '/projects/duo-decide')).toBe(true);
  });

  it('does not apply on the first page of the section', () => {
    const visited = new Set(['/', '/projects', '/projects/pas']);
    expect(leadApplies(lead, visited, '/projects/pas')).toBe(false);
  });

  it('does not apply once the lead destination was seen (it stays at the back)', () => {
    const visited = new Set(['/projects/pas', '/about', '/projects/duo-decide']);
    expect(leadApplies(lead, visited, '/projects/duo-decide')).toBe(false);
  });

  it('does not apply without storage, where only the page in view is known', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    window.history.replaceState(null, '', '/projects/duo-decide');
    expect(leadApplies(lead, visitPage(), '/projects/duo-decide')).toBe(false);
  });

  it('does nothing without a rule', () => {
    expect(leadApplies(undefined, new Set(['/projects/a', '/projects/b']), '/projects/b')).toBe(
      false,
    );
  });
});

describe('leadWith', () => {
  it('moves the step to the front and keeps the rest in order', () => {
    expect(leadWith(['0', '1', '2'], '1')).toEqual(['1', '0', '2']);
  });

  it('leaves the order alone for no step or an unknown one', () => {
    expect(leadWith(['0', '1'], undefined)).toEqual(['0', '1']);
    expect(leadWith(['0', '1'], '7')).toEqual(['0', '1']);
  });
});
