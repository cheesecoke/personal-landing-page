import type { PagePath } from '../paths';
import { pageTitle, siteName } from '../shell/PlaceholderPage';

/** Where the site is served. The bare domain redirects here. */
export const siteOrigin = 'https://www.chasewcole.com';

/** A page's address on the live site. */
export const pageUrl = (path: PagePath) => `${siteOrigin}${path === '/' ? '/' : path}`;

/**
 * A page's head, for a route's `meta` export: its `<title>`, description, canonical address and
 * the tags a link preview reads. The words come from the page's hand content: pass its `title`,
 * and its lead as the description when it has one.
 */
export function pageMeta({
  path,
  title,
  description,
}: {
  path: PagePath;
  title?: string;
  description?: string;
}) {
  const fullTitle = pageTitle(title);
  const url = pageUrl(path);
  return [
    { title: fullTitle },
    ...(description ? [{ name: 'description', content: description }] : []),
    { tagName: 'link', rel: 'canonical', href: url },
    { property: 'og:type', content: 'website' },
    { property: 'og:site_name', content: siteName },
    { property: 'og:title', content: fullTitle },
    ...(description ? [{ property: 'og:description', content: description }] : []),
    { property: 'og:url', content: url },
    { name: 'twitter:card', content: 'summary_large_image' },
  ];
}

/** The link-preview image, as hand content gives it (`site.json`). */
export interface ShareImage {
  src: string;
  width: number;
  height: number;
  alt: string;
}

/**
 * The tags that put the share image on a link preview. Every page carries them: the root layout
 * renders them after the page's own head, since a route's `meta` replaces its parent's.
 */
export function shareImageMeta({ src, width, height, alt }: ShareImage) {
  const url = new URL(src, siteOrigin).href;
  return [
    { property: 'og:image', content: url },
    { property: 'og:image:width', content: String(width) },
    { property: 'og:image:height', content: String(height) },
    { property: 'og:image:alt', content: alt },
    { name: 'twitter:image', content: url },
    { name: 'twitter:image:alt', content: alt },
  ];
}

/** The head of a page that is not part of the site (the 404 page): a title, and no indexing. */
export function strayPageMeta(title: string) {
  return [{ title: pageTitle(title) }, { name: 'robots', content: 'noindex' }];
}
