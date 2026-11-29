import { describe, expect, it } from 'vitest';

import { pagePaths } from '../paths';
import { pageMeta, pageUrl, siteOrigin, strayPageMeta } from './meta';

// Production serves the www host; the bare domain redirects to it. The canonical link, og:url and
// the sitemap (written from the canonical links) must all name the host that answers with a 200.
describe('siteOrigin', () => {
  it('is the www host over https', () => {
    expect(siteOrigin).toBe('https://www.chasewcole.com');
  });

  it('is where every page says it lives', () => {
    for (const path of pagePaths) {
      const meta = pageMeta({ path });
      const url = `${siteOrigin}${path}`;
      expect(meta).toContainEqual({ tagName: 'link', rel: 'canonical', href: url });
      expect(meta).toContainEqual({ property: 'og:url', content: url });
    }
  });
});

describe('pageMeta', () => {
  it('gives a page its title, description, canonical address and preview tags', () => {
    const meta = pageMeta({ path: '/about', title: 'About', description: 'Who I am.' });
    expect(meta).toContainEqual({ title: 'About · Chase Cole' });
    expect(meta).toContainEqual({ name: 'description', content: 'Who I am.' });
    expect(meta).toContainEqual({
      tagName: 'link',
      rel: 'canonical',
      href: 'https://www.chasewcole.com/about',
    });
    expect(meta).toContainEqual({ property: 'og:title', content: 'About · Chase Cole' });
    expect(meta).toContainEqual({ property: 'og:description', content: 'Who I am.' });
    expect(meta).toContainEqual({
      property: 'og:url',
      content: 'https://www.chasewcole.com/about',
    });
  });

  it('titles Home with the site name alone and leaves out a missing description', () => {
    const meta = pageMeta({ path: '/' });
    expect(meta).toContainEqual({ title: 'Chase Cole' });
    expect(meta.some((tag) => 'name' in tag && tag.name === 'description')).toBe(false);
    expect(meta.some((tag) => 'property' in tag && tag.property === 'og:description')).toBe(false);
    expect(pageUrl('/')).toBe('https://www.chasewcole.com/');
  });
});

describe('strayPageMeta', () => {
  it('keeps the 404 page out of search', () => {
    expect(strayPageMeta('Page not found')).toEqual([
      { title: 'Page not found · Chase Cole' },
      { name: 'robots', content: 'noindex' },
    ]);
  });
});
