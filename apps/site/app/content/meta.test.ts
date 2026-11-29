import { describe, expect, it } from 'vitest';

import { pageMeta, pageUrl, shareImageMeta, strayPageMeta } from './meta';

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

describe('shareImageMeta', () => {
  it('gives the share image an absolute address, its size and its alt text', () => {
    const meta = shareImageMeta({
      src: '/media/share/share.jpg',
      width: 1200,
      height: 630,
      alt: 'A preview.',
    });
    const url = 'https://www.chasewcole.com/media/share/share.jpg';
    expect(meta).toEqual([
      { property: 'og:image', content: url },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: 'A preview.' },
      { name: 'twitter:image', content: url },
      { name: 'twitter:image:alt', content: 'A preview.' },
    ]);
  });

  it('pairs with the large-image card on every page', () => {
    expect(pageMeta({ path: '/' })).toContainEqual({
      name: 'twitter:card',
      content: 'summary_large_image',
    });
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
