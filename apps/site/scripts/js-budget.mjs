// First-load JavaScript budgets. Run by postbuild: the build fails when a page's first visit
// downloads more JS (gzip) than its budget.
//
// "First load" is every script a page's HTML loads up front: its module script and modulepreload
// links, plus anything those import statically. Chunks loaded with `import()` (the three.js core of
// the canopy, the Portal dive game, the next-step hint starter, the site ambience) are not counted.
//
// Each budget is about 9% over what the page measured when it was set, so growth shows up early.
// Raise one on purpose, in the same PR as the change that needs it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

/**
 * Budget per page type, in KB (1024 bytes of gzip at level 9, each file compressed on its own as
 * it is served). The comment is what the page type measured when its budget was set.
 */
export const jsBudgets = {
  Home: 163, // 149.1
  Projects: 157, // 143.5
  'Project page': 159, // 145.7, the largest of the project and work pages
  About: 151, // 137.9
  Beyond: 140, // 128.3
  Contact: 141, // 129.3
  404: 132, // 120.6
};

const pageTypes = {
  '/': 'Home',
  '/projects': 'Projects',
  '/about': 'About',
  '/beyond': 'Beyond',
  '/contact': 'Contact',
  '/404': '404',
};

/** A page's type: one of `jsBudgets`' keys. Every page under /projects/ or /work/ is a project. */
export const pageType = (path) =>
  pageTypes[path] ?? (/^\/(projects|work)\/./.test(path) ? 'Project page' : undefined);

const staticImports = (code) =>
  [...code.matchAll(/(?:\bfrom\s*|\bimport\s*)["']\.\/([^"']+\.js)["']/g)].map((m) => m[1]);

/** The first-load scripts of one page's HTML and their gzip size in bytes. */
export function firstLoadJs(out, html) {
  const entries = [
    ...html.matchAll(/<link rel="modulepreload" href="\/assets\/([^"]+\.js)"/g),
    ...html.matchAll(/\bimport\s*(?:[\w*{}\s,]+from\s*)?"\/assets\/([^"]+\.js)"/g),
  ].map((m) => m[1]);
  const files = new Set();
  const queue = [...entries];
  while (queue.length > 0) {
    const file = queue.pop();
    if (files.has(file)) continue;
    files.add(file);
    queue.push(...staticImports(readFileSync(join(out, 'assets', file), 'utf8')));
  }
  let bytes = 0;
  for (const file of files) {
    bytes += gzipSync(readFileSync(join(out, 'assets', file)), { level: 9 }).length;
  }
  return { files: [...files], bytes };
}

/** Measure every page against its budget; print the table and throw on any overage. */
export function checkJsBudgets(out, pages) {
  const kb = (bytes) => (bytes / 1024).toFixed(1);
  const over = [];
  const rows = pages.map(({ path, file }) => {
    const type = pageType(path);
    const budget = jsBudgets[type];
    if (!budget) throw new Error(`js-budget: ${path} has no first-load JS budget in js-budget.mjs`);
    const { bytes } = firstLoadJs(out, readFileSync(join(out, file), 'utf8'));
    if (bytes > budget * 1024) {
      over.push(
        `${path} (${type}) loads ${kb(bytes)} KB of JS on first visit, ` +
          `${kb(bytes - budget * 1024)} KB over its ${budget} KB budget`,
      );
    }
    return `  ${path.padEnd(28)} ${kb(bytes).padStart(6)} / ${budget} KB  ${type}`;
  });
  console.log(`js-budget: first-load JS, gzip\n${rows.join('\n')}`);
  if (over.length > 0) {
    throw new Error(
      `js-budget: over budget\n  ${over.join('\n  ')}\n` +
        'Make something load lazily, or raise the budget in apps/site/scripts/js-budget.mjs ' +
        'in the same PR and say why.',
    );
  }
}
