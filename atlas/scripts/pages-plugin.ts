import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import type { Plugin } from 'vite';
import { PREFECTURES, REGIONS } from '../src/regions';
import { buildSocialPage, socialRoot } from './social-preview';

export function normalizePagesBase(value: string): string {
  if (!/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(value) || value.split('/').some(p => p === '.' || p === '..')) {
    throw new Error('Pages base must be / or a slash-delimited path such as /repository/.');
  }
  return value;
}

export const pagesRoutes = () => ['prefecture-map', 'history', 'heritage', 'castles', 'mascots', 'phrasebook', 'mountains', ...REGIONS.map(r => `map/${r.id}`), 'map/all', ...PREFECTURES.map(p => `places/${p.code}`)];

/** Rewrite URL-bearing literals, not source files or browser globals. The known
 * local roots avoid changing external providers' pathname checks (e.g. /watch).
 * photos/images are reserved even when the first asset has not been added yet. */
export function scopePagesSource(code: string, filename: string, base: string, roots: string[]): string {
  if (base === '/') return code;
  const local = new Set(['map', 'places', 'prefecture-map', 'history', 'heritage', 'castles', 'mascots', 'phrasebook', 'mountains', 'photo-credits.html', 'index.html', 'photos', 'images', ...roots]);
  const scope = (path: string) => {
    if (!path.startsWith('/') || path.startsWith('//')) return path;
    const first = path.slice(1).split(/[/?#]/)[0];
    return (!first || local.has(first)) ? base + path.slice(1) : path;
  };
  // HTML fragments within JS templates/strings and CSS href attribute selectors.
  const attributes = (text: string) => text.replace(/\b(href|src|poster|action)=(['"])(\/[^'"\s<>]*)/g,
    (_all, attr: string, quote: string, path: string) => `${attr}=${quote}${scope(path)}`);
  if (filename.endsWith('.css')) return attributes(code);
  const file = ts.createSourceFile(filename, code, ts.ScriptTarget.Latest, true,
    filename.endsWith('.json') ? ts.ScriptKind.JSON : ts.ScriptKind.TS);
  const changes: { start: number; end: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const start = node.getStart(file), end = node.getEnd();
      const raw = code.slice(start, end);
      // Preserve delimiters and escapes, including ${...} template boundaries.
      const lead = raw.slice(0, 1), tail = raw.endsWith('${') ? '${' : raw.slice(-1);
      let body = raw.slice(1, raw.length - tail.length);
      const parent = node.parent;
      const separator = ts.isCallExpression(parent) && ts.isPropertyAccessExpression(parent.expression)
        && ['split', 'join', 'startsWith', 'endsWith', 'includes'].includes(parent.expression.name.text);
      // A slash after ${...} is a continuation, not a new root-relative URL.
      // Rewriting it broke external thumbnail URLs and the gallery's 01/14 counter.
      const continuation = ts.isTemplateMiddle(node) || ts.isTemplateTail(node);
      if (!separator && !continuation) body = scope(body);
      body = attributes(body).replace(/url\((['"]?)(\/[^'"\s)]*)/g,
        (_all, quote: string, path: string) => `url(${quote}${scope(path)}`);
      const replacement = lead + body + tail;
      if (replacement !== raw) changes.push({start, end, text: replacement});
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  for (const change of changes.sort((a, b) => b.start - a.start)) code = code.slice(0, change.start) + change.text + code.slice(change.end);
  return code;
}

export function pagesPlugin(): Plugin {
  let base = '/', root = '', outDir = '', enabled = false, roots: string[] = [];
  return {
    name: 'portable-github-pages', enforce: 'pre', apply: 'build',
    configResolved(config) {
      enabled = process.env.PAGES_RELEASE === '1' || config.base !== '/';
      if (!enabled) return;
      base = normalizePagesBase(config.base);
      root = config.root; outDir = resolve(root, config.build.outDir);
      roots = readdirSync(resolve(root, 'public'));
    },
    transform(code, id) {
      if (!enabled || !id.startsWith(resolve(root, 'src') + '/') || !/\.(ts|json|css)$/.test(id)) return;
      if (id.endsWith('/pages-path.ts')) return;
      return {code: scopePagesSource(code, id, base, roots), map: null};
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!enabled || base === '/') return html;
        // Vite handles module scripts and public asset links; only navigation needs help.
        return html.replace(/\bhref=(['"])(\/(?:[?#][^'"\s]*)?)\1/g, (_m, q, path) => `href=${q}${base}${path.slice(1)}${q}`);
      },
    },
    closeBundle() {
      if (!enabled) return;
      const html = readFileSync(resolve(outDir, 'index.html'), 'utf8');
      const publicRoot = socialRoot(base, process.env.PAGES_PUBLIC_ORIGIN);
      writeFileSync(resolve(outDir, 'index.html'), buildSocialPage(html, '', publicRoot));
      const credits = resolve(outDir, 'photo-credits.html');
      writeFileSync(credits, buildSocialPage(readFileSync(credits, 'utf8'), 'photo-credits.html', publicRoot));
      for (const route of pagesRoutes()) {
        const directory = resolve(outDir, route);
        mkdirSync(directory, {recursive: true});
        writeFileSync(resolve(directory, 'index.html'), buildSocialPage(html, route, publicRoot));
      }
      // Unknown paths retain the address/query/hash and render the SPA missing page.
      writeFileSync(resolve(outDir, '404.html'), buildSocialPage(html, '404', null));
      writeFileSync(resolve(outDir, '.nojekyll'), '');
    },
  };
}
